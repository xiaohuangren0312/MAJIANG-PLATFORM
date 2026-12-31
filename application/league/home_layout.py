"""Venue page schema shared by the designer, validation and spectator grid."""
from django.contrib.auth.decorators import login_required
from django.core.exceptions import PermissionDenied
from django.http import JsonResponse, Http404
from django.shortcuts import render
from django.views.decorators.cache import never_cache
from django.views.decorators.clickjacking import xframe_options_sameorigin
from django.views.decorators.http import require_GET

from .domain import require
from .roles import venue_admin

PAGES = {
    'home': '赛事首页', 'schedule': '赛程', 'results': '赛果', 'teams': '队伍榜',
    'players': '个人榜', 'result': '对局详情', 'team': '队伍详情', 'player': '选手详情',
    'header': '公共页头',
}
# Each entry defines the key, display name and minimum desktop span.
ZONES = {
    'home': [('focus','赛事焦点',5),('schedule','下一比赛日',5),('results','最近赛果',5),
             ('ranking','实时排行',3),('spotlight','选手聚焦',3),('highlights','赛事名场面',4)],
    'schedule': [('toolbar','赛事与月份',5),('filters','比赛日与筛选',6),('fixtures','比赛日程',6)],
    'results': [('toolbar','赛事与月份',5),('dates','比赛日',4),('filters','赛果筛选',4),('matches','赛果列表',5)],
    'teams': [('toolbar','队伍榜与阶段',6),('filters','队伍筛选',4),('progress','阶段进度与晋级线',5),
              ('leader','领先队伍',4),('standings','队伍排名',6),('eliminated','已止步队伍',4)],
    'players': [('toolbar','个人榜与阶段',6),('filters','选手筛选',4),('leader','领先选手',4),('standings','个人排名',6)],
    'result': [('heading','对局信息',4),('scores','计分明细',6),('events','役满与事件',4),('resources','视频与牌谱',3)],
    'team': [('identity','队伍资料',5),('controls','阶段与导航',5),('records','队伍内容与战绩',6)],
    'player': [('identity','选手资料',5),('controls','阶段与导航',5),('records','对局与统计',6)],
    'header': [('navigation','品牌与主导航',8),('banner','赛事横幅',5),('context','赛事切换',4)],
}
SECTIONS = {key: label for key, label, _ in ZONES['home']}
ESSENTIAL = {
    'schedule':['fixtures'], 'results':['matches'], 'teams':['standings'],
    'players':['standings'], 'team':['records'], 'player':['records'],
    'result':['scores'], 'header':['navigation','context'],
}


def validate(page, layout):
    require(page in ZONES and type(layout) is dict and layout.keys() <= {'desktop','mobile'}, '布局格式错误')
    spans = {key: span for key, _, span in ZONES[page]}
    for device, items in layout.items():
        require(type(items) is list and 0 < len(items) <= len(spans), '分区数量无效')
        cols = 4 if device == 'mobile' else 12
        seen = set()
        bounds = []
        for item in items:
            require(type(item) is dict and item.keys() == {'id','x','y','w','h'}, '分区格式错误')
            key = item['id']
            require(type(key) is str and key in spans and key not in seen, '分区无效或重复')
            seen.add(key)
            x,y,w,h = (item[k] for k in ('x','y','w','h'))
            require(all(type(n) is int for n in (x,y,w,h)), '分区坐标应为整数')
            require(x >= 0 and x+w <= cols and w >= (4 if cols == 4 else spans[key])
                    and y >= 0 and 0 < h and y+h <= 100000, '分区尺寸超出范围')
            require(not any(x < r and x+w > l and y < b and y+h > t
                            for l,t,r,b in bounds), '分区不能重叠')
            bounds.append((x,y,x+w,y+h))
        require(set(ESSENTIAL.get(page, ())) <= seen, '请保留页面主要内容')
        if page == 'home':
            require(bool(seen & {'results','ranking','spotlight'}), '请保留赛果、排行或选手聚焦之一')


@login_required
@never_cache
@require_GET
def designer(request, page=None):
    if not venue_admin(request.user):
        raise PermissionDenied
    if page is None:
        from .layout_versions import catalog
        summary = catalog()
        pages = [dict(id=k, title=v, group='公共区域' if k=='header' else '详情页'
                      if k in ('team','player','result') else '主页面',
                      description='、'.join(z[1] for z in ZONES[k]),
                      **summary.get(k,dict(version=0,hasDraft=False,updatedAt=None)))
                 for k,v in PAGES.items()]
        return render(request, 'layout_catalog.html', {'pages':pages})
    if page not in PAGES:
        raise Http404
    return render(request, 'home_layout.html', {'page_key':page, 'title':PAGES[page],
                   'options':dict(page=page, zones=ZONES[page], required=ESSENTIAL.get(page, []))})


@login_required
@never_cache
@require_GET
@xframe_options_sameorigin
def preview(request):
    if not venue_admin(request.user):
        raise PermissionDenied
    return render(request, 'public.html', {'layout_preview':True})


@require_GET
@never_cache
def live(request):
    from .layout_versions import live_all
    return JsonResponse(live_all())


def manage(request, page):
    from .layout_versions import manage as handler
    return handler(request, page)
