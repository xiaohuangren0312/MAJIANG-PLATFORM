import json
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.models import AnonymousUser, Group
from django.test import RequestFactory, TestCase

from hql import tenancy
from . import layout_versions as layouts
from .models import LayoutRevision
from .roles import VENUE_ADMIN


DESKTOP = {'desktop': [{'id': 'ranking', 'x': 0, 'y': 0, 'w': 6, 'h': 10}]}


class LayoutVersionTests(TestCase):
    def setUp(self):
        self.factory = RequestFactory()
        self.admin = get_user_model().objects.create_user(username='operator')
        self.admin.groups.add(Group.objects.create(name=VENUE_ADMIN))

    def call(self, data=None, *, page='home', user=None, status=200):
        request = self.factory.get('/') if data is None else self.factory.post(
            '/', data, content_type='application/json',
        )
        request.user = self.admin if user is None else user
        response = layouts.manage(request, page)
        self.assertEqual(response.status_code, status, response.content)
        self.assertIn('no-store', response['Cache-Control'])
        body = json.loads(response.content)
        if status != 200:
            self.assertEqual(set(body), {'error'})
        return body

    def test_permissions_and_bad_requests(self):
        viewer = get_user_model().objects.create_user(username='viewer', is_staff=True)
        self.call(user=AnonymousUser(), status=401)
        self.call(user=viewer, status=403)
        self.call({'action': 'publish', 'revision': 0, 'layout': {}}, user=viewer, status=403)
        self.call(page='private', status=404)
        for body in [
            [], {'action': 'delete', 'revision': 0},
            {'action': 'draft', 'revision': False, 'layout': {}},
            {'action': 'publish', 'revision': 0, 'layout': {'desktop': [{}]}},
            {'action': 'rollback', 'revision': 0, 'source': True},
            {'action': 'rollback', 'revision': 0, 'source': 1},
        ]:
            self.call(body, status=400)
        self.assertFalse(LayoutRevision.objects.exists())

    def test_save_publish_rollback_and_audit(self):
        self.assertEqual(self.call(), {
            'revision': 0, 'layout': {}, 'version': 0, 'draft': None, 'history': [],
        })
        self.call({'action': 'draft', 'revision': 0, 'layout': {}})
        draft = self.call({'action': 'draft', 'revision': 1, 'layout': DESKTOP})
        self.assertEqual(draft['draft'], DESKTOP)
        self.assertEqual(draft['history'], [])
        self.assertTrue(layouts.catalog()['home']['hasDraft'])
        self.assertEqual(layouts.live('home'), {'version': 0, 'layout': {}})
        # Publish uses the supplied layout even if a different draft was saved.
        published = self.call({'action': 'publish', 'revision': 2, 'layout': {}})
        self.assertIsNone(published['draft'])
        self.assertEqual(published['layout'], {})
        self.assertEqual(published['version'], 1)
        published = self.call({'action': 'publish', 'revision': 3, 'layout': DESKTOP})
        self.call({'action': 'draft', 'revision': 4, 'layout': {}})
        self.assertEqual(layouts.live('home'), {'version': 2, 'layout': DESKTOP})
        with self.assertNumQueries(1):
            self.assertEqual(layouts.live_all()['home'], {'version': 2, 'layout': DESKTOP})
        restored = self.call({'action': 'rollback', 'revision': 5, 'source': 0})
        self.assertEqual(restored['layout'], {})
        self.assertIsNone(restored['draft'])
        self.admin.username = 'renamed'
        self.admin.save()
        restored = self.call({'action': 'rollback', 'revision': 6, 'source': 2, 'layout': {}})
        self.assertEqual(restored['layout'], DESKTOP)
        self.assertEqual(restored['history'][2:], published['history'])
        self.assertEqual([r['source'] for r in restored['history']], [2, 0, None, None])
        self.assertEqual(restored['history'][0]['actor'], 'renamed')
        self.assertEqual(restored['history'][1]['actor'], 'operator')
        self.assertEqual(restored['version'], 4)
        self.assertEqual(LayoutRevision.objects.filter(actor=self.admin).count(), 7)
        with self.assertNumQueries(1):
            summary = layouts.catalog()['home']
        self.assertEqual(summary, {
            'version': 4, 'hasDraft': False, 'updatedAt': restored['history'][0]['time'],
        })

    def test_page_and_venue_isolation(self):
        self.call({'action': 'publish', 'layout': DESKTOP, 'revision': 0})
        self.call({'action': 'draft', 'layout': {}, 'revision': 0}, page='teams')
        self.assertEqual(self.call(page='teams')['version'], 0)
        self.assertIsNone(self.call()['draft'])
        self.call({'action': 'rollback', 'source': 1, 'revision': 1}, page='teams', status=400)
        token = tenancy._current.set({'database': 'default', 'key': 'another-venue'})
        try:
            self.assertEqual(self.call()['revision'], 0)
            self.assertFalse(layouts.catalog()['teams']['hasDraft'])
            self.assertEqual(layouts.live_all()['home'], {'version': 0, 'layout': {}})
            self.call({'action': 'publish', 'layout': {}, 'revision': 0})
        finally:
            tenancy._current.reset(token)
        self.assertEqual(layouts.live('home')['layout'], DESKTOP)
        token = tenancy._current.set({'database': 'different-db', 'key': 'other'})
        try:
            self.call(status=403)
        finally:
            tenancy._current.reset(token)

    def test_competing_save_after_revision_check(self):
        # Interleave two requests after both have read revision 0.
        validate = layouts.validate

        def interleave(page, layout):
            with patch.object(layouts, 'validate', validate):
                self.call({'action': 'publish', 'revision': 0, 'layout': DESKTOP})
            validate(page, layout)

        with patch.object(layouts, 'validate', interleave):
            self.call({'action': 'draft', 'revision': 0, 'layout': {}}, status=409)
        self.call({'action': 'publish', 'revision': 0, 'layout': {}}, status=409)
        self.assertEqual(LayoutRevision.objects.count(), 1)
        self.assertEqual(self.call()['layout'], DESKTOP)

    def test_all_page_routes_keep_private_history_out_of_public_payload(self):
        from django.urls import resolve
        from .home_layout import PAGES

        for page in PAGES:
            request = self.factory.post('/api/page-layouts/' + page + '/', {
                'action': 'publish', 'layout': {}, 'revision': 0,
            }, content_type='application/json')
            request.user = self.admin
            route = resolve(request.path)
            response = route.func(request, **route.kwargs)
            self.assertEqual(response.status_code, 200, response.content)
        self.call({'action': 'draft', 'layout': DESKTOP, 'revision': 1})
        public = self.factory.get('/home-layout.json')
        public.user = AnonymousUser()
        with self.assertNumQueries(1):
            response = resolve(public.path).func(public)
        self.assertEqual(json.loads(response.content), {
            key: {'version': 1, 'layout': {}} for key in PAGES
        })
