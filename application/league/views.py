from django.views.decorators.cache import never_cache
from .roles import venue_admin
from .rule_presets import ML_RULE, ML_TEMPLATE_ID, builtin_templates, resolve_rule
from .projection import rank_metrics
from .domain import optional_note
import json,hashlib,datetime
from functools import wraps
from pathlib import Path
from django.conf import settings
from django.contrib.auth import authenticate,login,logout
from django.contrib.auth.decorators import login_required
from django.core import signing
from django.core.exceptions import PermissionDenied,ValidationError
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from .permissions import role_for,actions_for,authorize,ROLES
import copy
from hql import tenant_transaction as transaction
from django.db.models import F
from django.http import JsonResponse,FileResponse,Http404
from django.shortcuts import render,redirect,get_object_or_404
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET,require_POST
from .models import Event,Audit,HistoricalArchive,LoginAttempt
from .domain import initial,apply,Invalid,require,label
from .projection import public_event,settlement_preview,settle
from .lifecycle import archive_preview,archive_event,cleanup_preview,cleanup_event

def coach_account(user):
    from team_draft.models import DraftActivity
    return Event.objects.filter(document__coachAccounts__has_key=str(user.pk)).exists() or (settings.DRAFT_ENABLED and DraftActivity.objects.filter(document__teams__contains=[{'coachUserId':user.pk}]).exists())

def allowed(user):
    return Event.objects.all() if venue_admin(user) else Event.objects.filter(editors=user)
def api(fn):
    @wraps(fn)
    def wrapper(request,*a,**kw):
        if not request.user.is_authenticated:return JsonResponse({'error':'请先登录'},status=401)
        try:return fn(request,*a,**kw)
        except PermissionDenied as e:return JsonResponse({'error':str(e)},status=403)
        except (Invalid,ValueError,TypeError,KeyError,signing.BadSignature) as e:return JsonResponse({'error':str(e) if isinstance(e,Invalid) else '请求格式错误或预览已失效'},status=400)
    return wrapper
def body(request):
    value=json.loads(request.body);require(isinstance(value,dict),'请求必须为对象');return value
def summary(e,user=None):return dict(id=str(e.id),name=e.name,kind=e.kind,public=e.public,revision=e.revision,createdAt=e.created_at.isoformat(),isTest=e.is_test,archived=bool(e.document.get('archive') or e.document.get('archiveRevision')),**({'role':role_for(e,user),'actions':actions_for(e,user)} if user else {}))

@ensure_csrf_cookie
@never_cache
def signin(request):
    error=''
    if request.method=='POST':
        name=request.POST.get('username','')[:150]
        key=hashlib.sha256((request.META.get('REMOTE_ADDR','')+':'+name).encode()).hexdigest()
        attempt,_=LoginAttempt.objects.get_or_create(key=key)
        if attempt.failures>=8 and attempt.updated_at>timezone.now()-datetime.timedelta(minutes=15):error='尝试次数过多，请15分钟后重试'
        else:
            user=authenticate(request,username=name,password=request.POST.get('password',''))
            if user:
                LoginAttempt.objects.filter(key=key).delete();login(request,user)
                # Absolute expiry prevents session writes from extending the login.
                request.session.set_expiry(timezone.now()+datetime.timedelta(seconds=settings.SESSION_COOKIE_AGE))
                return redirect('/manage/' if venue_admin(user) or allowed(user).exists() else '/coach/lineups/' if coach_account(user) else '/')
            if attempt.updated_at<timezone.now()-datetime.timedelta(minutes=15):attempt.failures=0
            attempt.failures+=1;attempt.save();error='用户名或密码不正确'
    return render(request,'login.html',{'error':error,'username':request.POST.get('username','')[:150] if request.method=='POST' else ''})

@require_POST
def signout(request):logout(request);return redirect('/login/')

@login_required
@ensure_csrf_cookie
def manage(request):
    if not venue_admin(request.user) and not allowed(request.user).exists():return redirect('/')
    return render(request,'manage.html',{'history_backfill_enabled':settings.HISTORY_BACKFILL_ENABLED})

from django.views.decorators.gzip import gzip_page

@gzip_page
@require_GET
def public_data(request):
    from .public_feed import response
    return response(request)

@api
def events(request):
    if request.method=='GET':return JsonResponse({'events':[summary(e,request.user) for e in allowed(request.user)],'canCreateEvent':venue_admin(request.user),'canManageAccounts':venue_admin(request.user)})
    require(request.method=='POST','请求方法不支持')
    b=body(request);kind=b.get('kind');require(kind in ['team','personal'],'赛事类型错误')
    # Only total administrators create tournaments and assign event managers.

    if not venue_admin(request.user):raise PermissionDenied('只有场馆管理员可以创建赛事')
    require(type(b.get('isTest',False)) is bool,'测试赛事标记错误')
    with transaction.atomic():
        d=apply(initial(),kind,'stage',{'name':'常规赛'})
        if b.get('ruleTemplateId'):
            from .models import RuleTemplate
            rule=resolve_rule(b['ruleTemplateId'])
            if b['ruleTemplateId'] != ML_TEMPLATE_ID:d=apply(d,kind,'rule',rule)
        e=Event.objects.create(name=label(b.get('name')),kind=kind,is_test=b.get('isTest',False),document=d);e.editors.add(request.user)
        Audit.objects.create(event=e,actor=request.user,revision=1,action='create',before={},after=e.document)
    return JsonResponse(summary(e),status=201)

def revision_conflict(e, requested_revision):
    latest=Audit.objects.filter(event=e,revision__gt=requested_revision if type(requested_revision) is int else 0).select_related('actor').order_by('-revision').first()
    fields=[]
    labels={'tables':'赛事桌名','matches':'对局 / 名单 / 比分 / 解说资料','matchResources':'本场解说 / 视频 / 牌谱','teams':'队伍资料','players':'选手资料','stages':'比赛阶段','rules':'计分规则','settlements':'阶段结算','tableLive':'桌次直播','eventLogo':'赛事 Logo','coachAccounts':'赛事授权'}
    if latest:
        before=latest.before.get('document',latest.before);after=latest.after.get('document',latest.after)
        fields=[label for key,label in labels.items() if before.get(key)!=after.get(key)]
        if latest.before.get('public')!=latest.after.get('public'):fields.append('公开状态')
    actions={'tables-update':'修改赛事桌名','stage-update':'修改阶段设置','score':'保存比分','correct':'更正比分','publish':'发布赛果','match-resources':'保存对局资料','lineup':'更新出战名单'}
    return JsonResponse({'error':'数据已更新，你的输入已保留，请核对最新版','conflict':{'revision':e.revision,'actor':latest.actor.get_username() if latest else '', 'at':latest.created_at.isoformat() if latest else '', 'action':actions.get(latest.action,'更新赛事') if latest else '', 'fields':fields}},status=409)

@api
@transaction.atomic
def event_detail(request,id):
    e=get_object_or_404(allowed(request.user),pk=id)
    if request.method=='GET':
        from .management_projection import document_for
        from .coach_lineups import team_ids, writable
        coach_tools = writable(e) and bool(team_ids(e, request.user))
        return JsonResponse({**summary(e,request.user),'coachTools':coach_tools,'document':e.document,'managementDocument':document_for(e),'completed':bool(e.document.get('historySnapshot')),**({'historyDisplay':public_event(e)} if e.document.get('historySnapshot') else {})})
    require(request.method=='POST','请求方法不支持');b=body(request)
    action=b.get('action');authorize(e,request.user,action,backfill=getattr(request,'history_backfill',False))
    if b.get('revision')!=e.revision:return revision_conflict(e,b.get('revision'))
    if action=='coach-manage' and b.get('deleteAccount') is True:
        from .coach_deletion import delete_account
        return delete_account(e,request.user,b)
    old=e.document;old_public=e.public;grant_user=None
    if action in ['team-delete','player-delete','history-roster-delete','coach-manage']:
        linked_activities=list(e.draft_activities.select_for_update())
        fresh=Event.objects.select_for_update().get(pk=e.pk)
        authorize(fresh,request.user,action)
        if fresh.revision!=e.revision:return revision_conflict(fresh,b.get('revision'))
    if action in ['team-delete','player-delete','history-roster-delete']:
        from .roster_delete import referenced
        require(not any(referenced(a.document,b.get('id')) for a in linked_activities),'名单仍被选人大会引用，请先处理关联活动')
    if action=='archive-reopen':
        new=copy.deepcopy(old);new['archiveRevision']=new.pop('archive')
        if new.get('stages'):new['stages'][-1]['locked']=False
    elif action=='history-inverse':
        from .history_correction import effective
        from .paste_scores import inverse
        from .domain import find
        m=find(effective(old)['results'],b.get('id'))
        points=[s.get('points') if s.get('points') is not None else s.get('teamPoints') for s in m['seats']]
        require(all(type(v) is int for v in points),'本场PT不完整，无法反算')
        require(not m.get('penalties'),'本场存在罚分记录，不能按无罚分反算')
        candidates=inverse(dict(start=25000,**{'return':30000},bonuses=[500,100,-100,-300]),points)
        require(candidates,f'这四个PT合计为{sum(points)/10:g}，无法按无罚分ML规则还原，请核对原表；未修改任何数据')
        return JsonResponse({'candidates':candidates})
    if action=='paste-preview':
        from .paste_scores import preview as paste_preview
        p=paste_preview(old,e.kind,b)
        token=signing.dumps(dict(event=str(e.id),revision=e.revision,body={k:b[k] for k in ['id','text','mode'] if k in b}),salt='paste-scores')
        return JsonResponse({'preview':p,'token':token})
    if action=='pairing-preview':
        from .pairing import preview as pairing_preview
        p=pairing_preview(old,e.kind,b);p['sourceRevision']=e.revision
        token=signing.dumps(dict(event=str(e.id),revision=e.revision,preview=p),salt='pairing')
        return JsonResponse({'preview':p,'token':token})
    if action in ['archive-preview','cleanup-preview']:
        preview=archive_preview(e) if action=='archive-preview' else cleanup_preview(e)
        token=signing.dumps(dict(event=str(e.id),revision=e.revision,preview=preview),salt=action)
        return JsonResponse({'preview':preview,'token':token})
    if action=='cleanup-commit':
        # This action is authorized only for total administrators of test events.
        signed=signing.loads(b.get('token'),salt='cleanup-preview',max_age=1800)
        require(signed['event']==str(e.id) and signed['revision']==e.revision,'清理预览已过期')
        try:result=cleanup_event(e.id,e.revision,b.get('confirmName'),b.get('reason'),request.user)
        except OSError:raise Invalid('恢复备份写入失败，测试赛事未清理，请检查数据盘空间')
        return JsonResponse({'deleted':True,'summary':result})
    if action=='history-preview':
        from .history_correction import preview as history_preview
        p,_=history_preview(old,b)
        b['ruleId']=p['rule']['id']
        token=signing.dumps(dict(event=str(e.id),revision=e.revision,body={k:b[k] for k in ['id','seats','reason','scoreMode','confirmNoPenalties','ruleId'] if k in b}),salt='history-correction')
        return JsonResponse({'preview':p,'token':token})
    if action=='settlement-preview':
        preview=settlement_preview(old,e.kind,b)
        token=signing.dumps(dict(event=str(e.id),revision=e.revision,preview=preview),salt='settlement')
        return JsonResponse({'preview':preview,'token':token})
    if action=='archive-reopen':
        pass
    elif action=='grant':
        username=label(b.get('username'));reason=optional_note(b.get('reason'));role=b.get('role')
        require(role in ['admin','revoke'],'授权角色错误')
        grant_user=get_user_model().objects.filter(username=username,is_active=True).first()
        require(grant_user is not None,'账号不存在或已停用，请由场馆管理员先创建账号')
        require(not venue_admin(grant_user),'场馆及总管理员权限不由赛事授权修改')
        new=copy.deepcopy(old);roles=new.setdefault('accessRoles',{})
        # A total administrator retains global access even with no local managers.
        if role=='revoke':roles.pop(str(grant_user.pk),None)
        else:roles[str(grant_user.pk)]=role
    elif action=='history-correct':
        from .history_correction import commit as history_commit
        signed=signing.loads(b.get('token'),salt='history-correction',max_age=1800)
        require(signed['event']==str(e.id) and signed['revision']==e.revision,'更正预览已过期，请重新生成')
        require(b.get('acknowledgeCarry') is True,'请确认原表快照与后续带入分保留不变')
        new=history_commit(old,signed['body']);new['historyCorrections'][-1].update(actor=request.user.username,at=timezone.now().isoformat());b['reason']=optional_note(signed['body'].get('reason'))
    elif action=='schedule-excel':
        from .schedule_excel import SALT, simulate
        eid, rev, groups = signing.loads(b.get('token'), salt=SALT, max_age=1800)
        require(eid == str(e.pk) and rev == e.revision, '预览已过期，请重新上传')
        new = simulate(old, groups)
    elif action=='batch-schedule':
        from .batch_schedule import commit as batch_commit
        new=batch_commit(old,e.kind,b)
    elif action=='pairing-commit':
        from .pairing import commit as pairing_commit
        signed=signing.loads(b.get('token'),salt='pairing',max_age=1800)
        require(signed['event']==str(e.id) and signed['revision']==e.revision,'排程预览已过期，请重新预览')
        new=pairing_commit(old,e.kind,signed['preview'],b.get('tables'),b.get('reason',''))
        new['pairingRounds'][-1].update(actor=request.user.username,at=timezone.now().isoformat())
    elif action=='settlement-commit':
        signed=signing.loads(b.get('token'),salt='settlement',max_age=1800)
        require(signed['event']==str(e.id) and signed['revision']==e.revision,'预览已过期，请重新生成')
        p=signed['preview']
        check=copy.deepcopy(old)
        if p.get('createdStage'):check['stages'].append(p['createdStage'])
        settlement_preview(check,e.kind,dict(source=p['source'],target=p['target'],numerator=p['numerator'],denominator=p['denominator'],roundingMode=p.get('roundingMode','ceil'),ids=[r['id'] for r in p['rows']]))
        new=settle(old,p,b.get('overrides',{}))
    elif action=='archive-commit':
        signed=signing.loads(b.get('token'),salt='archive-preview',max_age=1800)
        require(signed['event']==str(e.id) and signed['revision']==e.revision,'归档预览已过期，请重新预览')
        new=archive_event(e,b.get('reason'),request.user.username);new.pop('archiveRevision',None)
    elif action=='paste-commit':
        from .paste_scores import commit as paste_commit
        signed=signing.loads(b.get('token'),salt='paste-scores',max_age=1800)
        require(signed['event']==str(e.id) and signed['revision']==e.revision,'预览已过期，请重新解析')
        new=paste_commit(old,e.kind,signed['body'],b.get('candidate',0))
    elif action=='rule-select':
        from .models import RuleTemplate
        new=apply(old,e.kind,'rule',resolve_rule(b.get('templateId')))
    elif action=='history-bond-register':
        from .history_bonds import register
        new=register(old,b)
    elif action=='history-stage-update':
        from .history_stages import update
        new=update(old,b)
    elif action=='history-player-add':
        from .history_roster import add_player
        new=add_player(old,b)
    elif action=='coach-manage':
        new=copy.deepcopy(old);entry=new.get('coachAccounts',{}).get(str(b.get('userId')))
        require(entry is not None,'该教练账号不属于本赛事')
        if b.get('remove') is True:
            require(not any(any(str(t.get('coachUserId'))==str(b.get('userId')) for t in a.document.get('teams',[])) for a in linked_activities),'教练仍关联选人大会，请先处理关联或停用')
            new['coachAccounts'].pop(str(b['userId']))
        else:
            if 'teamId' in b:
                from .domain import find
                tid=b.get('teamId') or None
                if tid:
                    from .management_projection import document_for
                    require(e.kind=='team','个人赛不能绑定教练队伍')
                    find(document_for(e)['teams'],tid)
                entry['teamId']=tid
            if 'active' in b:
                require(type(b['active']) is bool,'账号状态错误')
                entry['active']=b['active']
    elif action=='history-roster-delete':
        from .roster_delete import delete_roster
        new=delete_roster(old,b.get('kind'),b.get('id'))
    elif old.get('historySnapshot') and action in ['team-update','player-update']:
        from .management_projection import update_identity
        new=update_identity(old,dict(b,kind=action.split('-')[0]))
    elif old.get('historySnapshot') and action=='stage-update':
        from .history_stages import update
        new=update(old,b)
    elif action=='history-roster':
        from .history_roster import update
        new=update(old,b)
    elif action=='matchday-live':
        from .matchday_live import update
        new=update(old,b)
    elif action=='match-resources':
        from .match_resources import update
        new=update(old,b)
    elif action=='visibility':
        require(type(b.get('public')) is bool,'公开状态错误');new=old;e.public=b['public']
    else:
        if action=='rule' and old.get('historySnapshot'):optional_note(b.get('reason'))
        new=apply(old,e.kind,action,b)
    with transaction.atomic():
        if action=='visibility' and e.public and old.get('historySnapshot'):
            from .models import HistoryImport,HistoryReview
            from .history_review import fingerprint,report
            link=HistoryImport.objects.get(event=e)
            archive=HistoricalArchive.objects.select_for_update().get(pk=link.archive_id)
            require(fingerprint(archive.payload)==link.fingerprint,'来源档案已变化，需重新核对导入版本')
            review=HistoryReview.objects.filter(archive=archive,fingerprint=link.fingerprint).first()
            decisions=review.decisions if review else {}
            require(all(decisions.get(i['id'],{}).get('status')=='retain' for i in report(archive.payload)['issues']),'历史赛事还有待核对项，请由总管理员在导入核对页处理')
            archive.public=False;archive.save(update_fields=['public'])
        changed=Event.objects.filter(id=e.id,revision=e.revision).update(document=new,public=e.public,revision=F('revision')+1)
        if not changed:
            response=revision_conflict(Event.objects.get(pk=e.pk),b.get('revision'))
            transaction.set_rollback(True)
            return response
        if grant_user is not None:
            if b['role']=='revoke':e.editors.remove(grant_user)
            else:e.editors.add(grant_user)
        Audit.objects.create(event=e,actor=request.user,revision=e.revision+1,action=action,reason=b.get('reason',''),before={'document':old,'public':old_public},after={'document':new,'public':e.public,**({'authorization':{'username':grant_user.username,'role':b['role']}} if grant_user is not None else {})})
    return JsonResponse({'revision':e.revision+1})

@require_GET
def font_asset(request, name):
    folder = settings.BASE_DIR / 'static' / 'fonts'
    content_types = {'faces.css': 'text/css; charset=utf-8', 'inter-LICENSE.txt': 'text/plain',
                     'noto-sans-sc-LICENSE.txt': 'text/plain'}
    content_type = content_types.get(name)
    if name.endswith('.woff2') and name.startswith(('inter-', 'noto-sans-sc-')):
        content_type = 'font/woff2'
    if not content_type or Path(name).name != name or not (folder / name).is_file():
        raise Http404
    response = FileResponse((folder / name).open('rb'), content_type=content_type)
    response['Cache-Control'] = 'public, max-age=31536000, immutable'
    return response

@require_GET
def asset(request,name):
    # Deliberate allowlist; no directory traversal or app source exposure.
    require_names={'spectator-stats.js','spectator-stats.css','event-focus.js','event-focus.css','trend-upgrade.js','trend-upgrade.css','team-upgrade.js','team-upgrade.css','typography.css','password-visibility.js','viewer-themes.js','viewer-themes.css','event-tables.js','manager-improvements.js','manager-improvements.css','viewer-design.js','viewer-design.css','coach-navigation.js','manager-workspace.js','manager-workspace.css','manager-resources.js','manager-resources.css','coach-studio.css','daily-poster-renderer.js','daily-posters.js','posters.js','posters.css','coach-profile.js','coach-lineups.js','manager-controls.js','pairing.js','lifecycle.js','public.js','trend-data.js','public.css','history-ui.js','ink-ivory.css','red-white.css','manager.js','manager.css','roster.js','match-editor.js','access.js','history-review.js','history-editor.js'}
    require_names.update({'error-banner.js','error-banner.css','highlights.js','highlights-manager.js','highlights.css','feature-dashboard.js','batch-schedule.js','batch-schedule.css'})
    require_names.update({'schedule-wizard.js','bulma-o-steps-1.1.0.css'})
    require_names.update({
        'admin-mobile.css',
        'admin-mobile.js',
        'admin-overview.js',
        'admin-roster.js',
        'admin-rules.js',
        'admin-schedule.js',
        'admin-score.css',
        'admin-score.js',
        'admin-settlement.js',
        'admin-venue.js',
        'coach-dashboard.js',
        'coach-team.js',
        'coach-image-editor.js',
        'coach-schedule.js',
        'layout-catalog.css','layout-catalog.js','venue-layout.js','venue-layout.css',
        'gridstack-14.2.0.js','gridstack-14.2.0.css','layout-grid.js','layout-grid.css',
        'home-layout.css',
        'home-layout.js',
        'home-zones.js',
        'poster-lineup-renderer.js',
        'poster-workspace.js',
        'ui-core.css',
        'ui-core.js',
        'view-board.js',
        'view-calendar.js',
        'view-filters.js',
        'view-fixtures.js',
        'view-profile.js',
        'view-result.js',
    })
    if name in {'history-editor.js','history-review.js','history-backfill.js'}:
        if not settings.HISTORY_BACKFILL_ENABLED or not request.user.is_authenticated or not request.user.is_superuser:raise Http404
    require_names.update({'night-matchday-ridge.webp','celadon-eaves.webp','team-twill.webp','coach-emboss.webp','highlight-paper.webp','history-backfill.js','material-celadon.jpg','material-wood.jpg','material-cloud.jpg','material-night.jpg','theme-celadon.png','theme-wood.png','theme-cloud.png','theme-night.png','vampire-scene.png','table-landscape-a.png','table-landscape-b.png','poster-drybrush.png','event-ink.png','matchday-landscape.png','wood-report-ornament-v1.png','wood-maple-v2.png','wood-report-autumn-v3.png','wood-mountains-v2.png','team-profile-art.png','player-default.png','leader-flames.png'})
    require_names.update({'yakuman-crystal.svg', 'yakuman-diamond-background.png'})
    require_names.update({'folio-ink.webp','folio-celadon.webp','folio-cloud.webp','folio-night.webp'})
    if settings.ENV_ROOT.name == 'dev':require_names.add('yakuman-facets-preview.html')
    if name not in require_names:raise Http404
    path=settings.BASE_DIR/'static'/name
    response=FileResponse(path.open('rb'),content_type='image/webp' if name.endswith('.webp') else 'image/png' if name == 'yakuman-diamond-background.png' else 'image/svg+xml' if name == 'yakuman-crystal.svg' else 'text/html; charset=utf-8' if name == 'yakuman-facets-preview.html' else 'image/jpeg' if name.endswith('.jpg') else 'image/png' if name in {'material-celadon.jpg','material-wood.jpg','material-cloud.jpg','material-night.jpg','theme-celadon.png','theme-wood.png','theme-cloud.png','theme-night.png','vampire-scene.png','table-landscape-a.png','table-landscape-b.png','poster-drybrush.png','event-ink.png','matchday-landscape.png','wood-report-ornament-v1.png','wood-maple-v2.png','wood-report-autumn-v3.png','wood-mountains-v2.png','team-profile-art.png','player-default.png','leader-flames.png'} else 'text/javascript' if name.endswith('.js') else 'text/css')
    response['Cache-Control']='no-cache';return response

@require_GET
def index(request):return render(request,'public.html',{'preview_result_baseline':settings.ENV_ROOT.name == 'dev'})

@require_GET
def health(request):
    Event.objects.exists();return JsonResponse({'status':'ok','environment':settings.ENV_ROOT.name})


@api
@require_GET
def access_list(request,id):
    e=get_object_or_404(allowed(request.user),pk=id)
    if not venue_admin(request.user):authorize(e,request.user,'coach-manage')
    return JsonResponse({'coaches':[dict(userId=k,**v) for k,v in e.document.get('coachAccounts',{}).items()],'members':[{'username':u.username,'role':role_for(e,u),'active':u.is_active,'platformAdmin':u.is_superuser,'venueAdmin':venue_admin(u)} for u in e.editors.all()]})

@api
@require_POST
def create_account(request):
    b=body(request);role=b.get('role','viewer');require(role in ['viewer','coach','admin'],'账号角色错误')
    e=None
    if b.get('eventId'):
        e=get_object_or_404(allowed(request.user),pk=b['eventId'])
    if not venue_admin(request.user):
        if role!='coach' or e is None:raise PermissionDenied('赛事管理员只能为自己的未归档赛事创建教练账号')
        authorize(e,request.user,'coach-manage')
    if role in ['coach','admin']:require(e is not None,'请选择账号所属赛事')
    username=label(b.get('username'));password=b.get('password','1234@qwer')
    require(isinstance(password,str),'请填写初始密码')
    User=get_user_model();require(not User.objects.filter(username=username).exists(),'用户名已存在')
    user=User(username=username,is_staff=False,is_superuser=False)
    try:
        user.full_clean(exclude=['password'])
        if password!='1234@qwer':validate_password(password,user)
    except ValidationError as error:raise Invalid('；'.join(error.messages))
    with transaction.atomic():
        if e:
            e=Event.objects.select_for_update().get(pk=e.pk)
            if not venue_admin(request.user):authorize(e,request.user,'coach-manage')
            require(b.get('revision')==e.revision,'赛事已更新，请刷新后重试')
        user.set_password(password);user.save()
        if e:
            before=copy.deepcopy(e.document)
            if role=='coach':
                entry={'username':user.username,'active':True}
                if b.get('teamId'):
                    from .domain import find
                    from .management_projection import document_for
                    require(e.kind=='team','个人赛不能绑定教练队伍')
                    find(document_for(e)['teams'],b['teamId']);entry['teamId']=b['teamId']
                e.document.setdefault('coachAccounts',{})[str(user.pk)]=entry
            if role=='admin':
                e.editors.add(user);e.document.setdefault('accessRoles',{})[str(user.pk)]='admin'
            e.revision+=1;e.save(update_fields=['document','revision'])
            Audit.objects.create(event=e,actor=request.user,revision=e.revision,action='account-create',before={'document':before},after={'document':e.document,'username':user.username,'role':role})
    return JsonResponse({'username':user.username,'role':role},status=201)


@login_required
@ensure_csrf_cookie
def account(request):
    from django.contrib.auth.forms import PasswordChangeForm
    from django.contrib.auth import update_session_auth_hash
    from django.views.decorators.debug import sensitive_post_parameters
    # Password fields are never echoed into templates or audit records.
    request.sensitive_post_parameters=('old_password','new_password1','new_password2')
    if request.method not in ['GET','POST']:return JsonResponse({'error':'请求方法不支持'},status=405)
    from hql.auth_backend import VenueBackend
    credentials=VenueBackend.credential_user(request.user)
    form=PasswordChangeForm(credentials,request.POST if request.method=='POST' else None)
    if request.method=='POST' and form.is_valid():
        user=form.save(commit=False);user.save(using=credentials._state.db)
        if user._state.db!=request.user._state.db:
            request.user.password=user.password;request.user.save(using=request.user._state.db,update_fields=['password'])
        update_session_auth_hash(request,request.user)
        return redirect('/account/?changed=1')
    managed=allowed(request.user)
    is_coach=coach_account(request.user)
    role='总管理员' if request.user.is_superuser else '场馆管理员' if venue_admin(request.user) else '赛事管理员' if managed.exists() else '教练' if is_coach else '观众'
    response=render(request,'account.html',{'password_form':form,'account_role':role,'is_coach':is_coach,'managed_events':managed,'can_manage':venue_admin(request.user) or managed.exists(),'changed':request.GET.get('changed')=='1'})
    response['Cache-Control']='no-store'
    return response


@login_required
@ensure_csrf_cookie
def history_page(request):
    if not settings.HISTORY_BACKFILL_ENABLED:raise Http404
    if not request.user.is_superuser:raise PermissionDenied('只有总管理员可以核对历史导入')
    if request.path=='/manage/history/':return redirect('/manage/history-backfill/')
    return render(request,'history-review.html')

@api
def history_reviews(request,key=None):
    if not settings.HISTORY_BACKFILL_ENABLED:raise Http404
    from .models import HistoryReview,HistoryReviewAudit
    from .history_review import fingerprint,report
    if not request.user.is_superuser:raise PermissionDenied('只有总管理员可以核对历史导入')
    if key is None:
        require(request.method=='GET','请求方法不支持')
        return JsonResponse({'archives':[{'id':a.key,'name':a.payload.get('name',a.key)} for a in HistoricalArchive.objects.all()]})
    archive=get_object_or_404(HistoricalArchive,pk=key)
    if request.method=='GET':
        from .models import HistoryImport
        imported=HistoryImport.objects.filter(archive=archive).first()
        digest=fingerprint(archive.payload);review=HistoryReview.objects.filter(archive=archive).first()
        same=review is not None and review.fingerprint==digest
        response=JsonResponse({'importedEvent':str(imported.event_id) if imported else None,'report':report(archive.payload),'fingerprint':digest,'revision':review.revision if review else 0,'decisions':review.decisions if same else {},'sourceChanged':review is not None and not same})
        response['Cache-Control']='no-store';return response
    require(request.method=='POST','请求方法不支持');b=body(request)
    with transaction.atomic():
        archive=HistoricalArchive.objects.select_for_update().get(pk=key)
        digest=fingerprint(archive.payload)
        if b.get('fingerprint')!=digest:return JsonResponse({'error':'原始档案已变化，请重新加载核对'},status=409)
        review,_=HistoryReview.objects.get_or_create(archive=archive,defaults={'fingerprint':digest})
        if type(b.get('revision')) is not int or b['revision']!=review.revision:return JsonResponse({'error':'核对记录已更新，请重新加载'},status=409)
        issue_ids={i['id'] for i in report(archive.payload)['issues']}
        issue=b.get('issue');require(isinstance(issue,str) and issue in issue_ids,'核对项不存在')
        status=b.get('status');require(status in ['pending','retain'],'核对状态错误')
        note=b.get('note','');require(isinstance(note,str) and len(note)<=1000,'备注最多1000字')
        require(status!='retain' or bool(note.strip()),'保留原表时请填写核对依据或缺失说明')
        before=copy.deepcopy(review.decisions)
        decisions=copy.deepcopy(before) if review.fingerprint==digest else {}
        decisions[issue]={'status':status,'note':note.strip(),'actor':request.user.username,'at':timezone.now().isoformat()}
        review.decisions=decisions;review.fingerprint=digest;review.revision+=1;review.save()
        HistoryReviewAudit.objects.create(review=review,actor=request.user,revision=review.revision,before=before,after=decisions)
    return JsonResponse({'revision':review.revision})


@api
@require_POST
def import_history(request,key):
    if not settings.HISTORY_BACKFILL_ENABLED:raise Http404
    from .models import HistoryImport,HistoryReview
    from .history_review import fingerprint,report
    if not request.user.is_superuser:raise PermissionDenied('只有总管理员可以导入历史赛事')
    b=body(request);reason=optional_note(b.get('reason'))
    with transaction.atomic():
        archive=get_object_or_404(HistoricalArchive.objects.select_for_update(),pk=key)
        digest=fingerprint(archive.payload)
        if b.get('fingerprint')!=digest:return JsonResponse({'error':'原始档案已变化，请重新预览'},status=409)
        linked=HistoryImport.objects.filter(archive=archive).first()
        if linked:return JsonResponse({'id':str(linked.event_id),'existing':True})
        review=HistoryReview.objects.filter(archive=archive).first()
        if b.get('revision')!=(review.revision if review else 0):return JsonResponse({'error':'核对记录已变化，请重新预览'},status=409)
        payload=copy.deepcopy(archive.payload);d=initial()
        d.update(season=payload.get('season',''),venue=payload.get('venue','欢雀楼'),historySnapshot=payload,historySource={'key':key,'fingerprint':digest,'reason':reason})
        e=Event.objects.create(name=label(payload['name']),kind=payload.get('type','team'),document=d,public=False)
        e.editors.add(request.user)
        HistoryImport.objects.create(archive=archive,event=e,fingerprint=digest)
        Audit.objects.create(event=e,actor=request.user,revision=1,action='history-import',reason=reason,before={},after={'document':d,'review':review.decisions if review and review.fingerprint==digest else {}})
    return JsonResponse({'id':str(e.id),'existing':False},status=201)


@api
def rule_templates(request):
    from .models import RuleTemplate
    permitted=venue_admin(request.user) or Event.objects.filter(editors=request.user).exists()
    if not permitted:raise PermissionDenied('仅赛事管理员可使用规则库')
    if request.method=='GET':return JsonResponse({'templates':builtin_templates()+[dict(id=str(t.id),name=t.name,rule=t.rule) for t in RuleTemplate.objects.order_by('name')]})
    require(request.method=='POST','请求方法不支持')
    b=body(request);rule=apply(initial(),'personal','rule',b)['rules'][-1]
    require(rule['name'] != ML_RULE['name'] and not RuleTemplate.objects.filter(name=rule['name']).exists(),'规则库已存在同名方案，请使用新名称')
    from django.db import IntegrityError
    try:
        with transaction.atomic():t=RuleTemplate.objects.create(name=rule['name'],rule=rule,creator=request.user)
    except IntegrityError:raise Invalid('规则库已存在同名方案')
    return JsonResponse({'id':str(t.id),'name':t.name},status=201)
