"""Venue-scoped page layouts. Public reads never select drafts."""
import json

from django.db import IntegrityError, transaction
from django.db.models import Max, OuterRef, Q
from django.http import JsonResponse
from django.views.decorators.cache import never_cache

from hql.tenancy import database, venue
from .domain import Invalid, require
from .home_layout import PAGES, validate
from .models import LayoutRevision
from .roles import venue_admin


def _entries():
    return LayoutRevision.objects.using(database()).filter(venue=venue()['key'])


def live(page):
    published = _entries().filter(page=page, version__isnull=False)
    return published.order_by('-version').values('version', 'layout').first() or {
        'version': 0, 'layout': {},
    }


def live_all():
    pages = {key: {'version': 0, 'layout': {}} for key in PAGES}
    published = _entries().filter(page__in=pages, version__isnull=False)
    latest = published.filter(page=OuterRef('page')).order_by('-version').values('version')[:1]
    for row in published.filter(version=latest).values('page', 'version', 'layout'):
        pages[row.pop('page')] = row
    return pages


def catalog():
    pages = {key: {'version': 0, 'hasDraft': False, 'updatedAt': None} for key in PAGES}
    latest = _entries().filter(page__in=pages).values('page').annotate(
        current=Max('revision'), published=Max('revision', filter=Q(version__isnull=False)),
        number=Max('version'), updated=Max('created_at'),
    )
    for row in latest:
        pages[row['page']] = {
            'version': row['number'] or 0,
            'hasDraft': row['current'] != row['published'],
            'updatedAt': row['updated'].isoformat(),
        }
    return pages


def _state(rows):
    # Read one snapshot, skipping superseded draft bodies.
    latest = rows.order_by('-revision').values('revision')[:1]
    entries = rows.filter(Q(version__isnull=False) | Q(revision=latest)).order_by('-revision')
    head = None
    history = []
    for entry in entries:
        if head is None:
            head = entry
        if entry.version is not None:
            history.append({
                'version': entry.version, 'layout': entry.layout, 'source': entry.source,
                'actor': entry.actor_name, 'time': entry.created_at.isoformat(),
            })
    return {
        'revision': head.revision if head else 0,
        'draft': head.layout if head and head.version is None else None,
        'version': history[0]['version'] if history else 0,
        'layout': history[0]['layout'] if history else {},
        'history': history,
    }


def _conflict():
    return JsonResponse({'error': '页面布局已更新，请刷新后重试'}, status=409)


def _append(rows, page, data, user):
    require(isinstance(data, dict), '请求格式错误')
    action, revision = data.get('action'), data.get('revision')
    require(action in ('draft', 'publish', 'rollback'), '无效操作')
    require(type(revision) is int and revision >= 0, '缺少有效的修订号')
    latest = rows.aggregate(revision=Max('revision'), version=Max('version'))
    if revision != (latest['revision'] or 0):
        return _conflict()

    version = latest['version'] or 0
    source = None
    if action == 'rollback':
        source = data.get('source')
        require(type(source) is int and 0 <= source <= version, '回滚版本不存在')
        # Never trust a client-supplied copy of a published layout.
        layout = rows.get(version=source).layout if source else {}
    else:
        layout = data.get('layout')
    validate(page, layout)

    # An insert and the unique (venue, page, revision) key form a compare-and-swap,
    # including the first write when there is no existing row to lock.
    next_revision = revision + 1
    try:
        with transaction.atomic(using=rows.db):
            rows.create(
                venue=venue()['key'], page=page, revision=next_revision,
                version=None if action == 'draft' else version + 1,
                layout=layout, source=source, actor=user, actor_name=user.get_username(),
            )
    except IntegrityError:
        if rows.filter(revision=next_revision).exists():
            return _conflict()
        raise
    return JsonResponse(_state(rows.filter(revision__lte=next_revision)))


@never_cache
def manage(request, page):
    if not request.user.is_authenticated:
        return JsonResponse({'error': '请先登录'}, status=401)
    if not venue_admin(request.user):
        return JsonResponse({'error': '仅场馆管理员可编排页面'}, status=403)
    if page not in PAGES:
        return JsonResponse({'error': '页面不存在'}, status=404)
    rows = _entries().filter(page=page)
    if request.method == 'GET':
        return JsonResponse(_state(rows))
    if request.method != 'POST':
        return JsonResponse({'error': '不支持该请求方式'}, status=405)
    try:
        return _append(rows, page, json.loads(request.body), request.user)
    except Invalid as exc:
        return JsonResponse({'error': str(exc)}, status=400)
    except (ValueError, RecursionError):
        return JsonResponse({'error': '请求格式错误'}, status=400)
