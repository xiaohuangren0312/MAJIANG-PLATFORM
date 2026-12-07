import copy
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models.deletion import ProtectedError
from django.http import JsonResponse
from team_draft.models import DraftActivity
from .models import Event, Audit
from .domain import require
from .permissions import authorize

def delete_account(event, actor, payload):
    alias = event._state.db
    with transaction.atomic(using=alias):
        e = Event.objects.using(alias).select_for_update().get(pk=event.pk)
        authorize(e, actor, 'coach-manage')
        if e.revision != payload.get('revision'):
            from .views import revision_conflict
            return revision_conflict(e, payload.get('revision'))
        key = str(payload.get('userId'))
        entry = e.document.get('coachAccounts', {}).get(key)
        require(entry is not None, '该教练账号不属于本赛事')
        user = get_user_model().objects.using(alias).select_for_update().filter(pk=key).first()
        require(user is not None and user.username == entry.get('username'), '账号信息已变化，请刷新')
        require(user.pk != actor.pk and not (user.is_staff or user.is_superuser or user.groups.exists() or user.user_permissions.exists()), '不能删除本人或带有其他权限的账号')
        require(not Event.objects.using(alias).filter(editors=user).exists(), '账号仍有赛事管理权限，不能删除')
        for eid, doc in Event.objects.using(alias).values_list('pk','document'):
            require(key not in doc.get('accessRoles', {}) and (eid == e.pk or key not in doc.get('coachAccounts', {})), '账号仍有其他赛事授权，不能删除')
        require(not any(str(t.get('coachUserId')) == key for d in DraftActivity.objects.using(alias).values_list('document',flat=True) for t in d.get('teams',[])), '账号仍关联选人大会，不能删除')
        before = copy.deepcopy(e.document)
        try:
            count, _ = user.delete(using=alias)
        except ProtectedError:
            require(False, '账号有受保护的历史记录，不能删除；可停用教练授权')
        require(count == 1, '账号仍有关联记录，不能删除；可停用教练授权')
        del e.document['coachAccounts'][key]
        e.revision += 1
        e.save(using=alias,update_fields=['document','revision'])
        Audit.objects.using(alias).create(event=e, actor=actor, revision=e.revision, action='coach-account-delete', before={'document':before}, after={'document':e.document,'deletedUsername':entry['username']})
        return JsonResponse({'revision':e.revision})
