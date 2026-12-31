from django.urls import path,include
from league import views,media,archive_export,brand,event_brand
urlpatterns=[path("",include("team_draft.urls")),path("brand/logo",brand.logo),path("api/brand/logo/",brand.upload),path("api/rule-templates/",views.rule_templates),path("api/events/<uuid:id>/archive.csv",archive_export.download),path("api/events/<uuid:id>/archive.xlsx",archive_export.download,{"format":"xlsx"}),path("api/events/<uuid:id>/image/",media.upload),path("media/roster/<uuid:id>/<str:name>",media.serve),path('api/history-reviews/<str:key>/import/',views.import_history),path('manage/history/',views.history_page),path('api/history-reviews/',views.history_reviews),path('api/history-reviews/<str:key>/',views.history_reviews),path('',views.index),path('index.html',views.index),path('data.json',views.public_data),path('account/',views.account),path('login/',views.signin),path('logout/',views.signout),path('manage/',views.manage),path('api/events/',views.events),path('api/events/<uuid:id>/',views.event_detail),path('api/events/<uuid:id>/access/',views.access_list),path('api/accounts/',views.create_account),path('assets/<str:name>',views.asset),path('health/',views.health)]

from django.conf import settings
if settings.HISTORY_BACKFILL_ENABLED:
    from league import history_backfill
    urlpatterns += [path('manage/history-backfill/',history_backfill.page),path('manage/history-backfill/review/',views.history_page),path('api/history-backfill/events/',history_backfill.events),path('api/history-backfill/events/<uuid:id>/',history_backfill.detail)]

urlpatterns += [path('brand/events/<uuid:id>/logo',event_brand.logo),path('api/events/<uuid:id>/logo/',event_brand.upload)]

from league import coach_lineups
urlpatterns += [path('coach/lineups/',coach_lineups.page),path('api/coach/lineups/',coach_lineups.events),path('api/coach/lineups/<uuid:id>/',coach_lineups.detail)]

from league import coach_profile
urlpatterns += [path('coach/',coach_profile.page),path('coach/schedule/',coach_profile.page),path('coach/profile/',coach_profile.page),path('api/coach/profile/',coach_profile.events),path('api/coach/profile/<uuid:id>/',coach_profile.detail)]

from league import posters
urlpatterns += [path('manage/posters/',posters.page),path('api/posters/',posters.events),path('api/posters/<uuid:id>/',posters.detail)]

urlpatterns += [path('api/posters/<uuid:id>/daily/',posters.daily)]

from league.brand import settings_api
urlpatterns += [path('api/brand/settings/',settings_api)]

from league import batch_schedule
urlpatterns += [path('manage/events/<uuid:id>/batch-schedule/', batch_schedule.page, name='batch-schedule')]

from league import schedule_excel
urlpatterns += [path('manage/events/<uuid:id>/schedule-excel/', schedule_excel.page, name='schedule-excel')]

from league import highlights
urlpatterns += [
    path('manage/events/<uuid:id>/highlights/', highlights.page),
    path('api/events/<uuid:id>/highlights/', highlights.manage),
    path('media/highlights/<uuid:id>/<str:name>', highlights.serve),
]

if settings.ENV_ROOT.name == 'dev':
    from django.views.generic import TemplateView
    from django.views.decorators.clickjacking import xframe_options_sameorigin
    from league.home_layout import SECTIONS
    component_center = xframe_options_sameorigin(TemplateView.as_view(
        template_name='ui_baseline.html', extra_context={'component_groups': [
            ('观众首页', list(SECTIONS.values())),
            ('赛事浏览', ['比赛日历', '赛果详情', '队伍与个人榜', '队伍与选手档案']),
            ('赛事管理', ['功能总览', '名单与规则', '单场与批量排程', '比分录入', '阶段结算', '首页布局']),
            ('教练与协作', ['教练工作台', '出战名单', '队伍资料', '出战海报', '每日战报', '选人活动']),
        ]}))
    urlpatterns += [path('manage/ui-baseline/', component_center), path('manage/components/', component_center)]

urlpatterns += [path("assets/fonts/5.3.2/<str:name>", views.font_asset)]

from league import home_layout
urlpatterns += [
    path('manage/pages/', home_layout.designer),
    path('manage/pages/<str:page>/', home_layout.designer),
    path('manage/home-layout/preview/', home_layout.preview),
    path('api/page-layouts/<str:page>/', home_layout.manage),
    path('home-layout.json', home_layout.live),
]
