"""Route-level tests for the coach and poster component boundaries."""
from django.template.loader import render_to_string
from django.test import RequestFactory, SimpleTestCase


class CoachPosterComponentTests(SimpleTestCase):
    def page(self, path, **context):
        template = ('posters' if path.startswith('/manage/') else
                    'coach-lineups' if path == '/coach/lineups/' else 'coach-profile')
        return render_to_string(template + '.html', {
            'request': RequestFactory().get(path), **context
        })

    def test_compose_only_current_coach_workspace(self):
        routes = {
            '/coach/': {'dashboard', 'team', 'profile', 'image-editor'},
            '/coach/schedule/': {'schedule', 'team'},
            '/coach/profile/': {'team', 'profile', 'image-editor'},
            '/coach/lineups/': {'lineups'},
        }
        for route, modules in routes.items():
            with self.subTest(route=route):
                html = self.page(route)
                self.assertIn('/assets/ui-core.js', html)
                self.assertIn('/assets/coach-navigation.js', html)
                for name in set.union(*routes.values()):
                    self.assertEqual(f'/assets/coach-{name}.js' in html, name in modules)
                self.assertEqual('id="lineup-event"' in html, 'lineups' in modules)
                self.assertNotIn('id="lineup-poster-link"', html)

    def test_management_shortcut_requires_permission(self):
        self.assertIn('id="lineup-poster-link"', self.page('/coach/lineups/', header_can_manage=True))

    def test_renderers_do_not_load_together(self):
        for choice in ('', '?type=lineup', '?type=daily'):
            with self.subTest(choice=choice):
                html = self.page('/manage/posters/' + choice)
                self.assertIn('/assets/ui-core.js', html)
                self.assertIn('/assets/poster-workspace.js', html)
                daily = choice == '?type=daily'
                for asset in ('daily-posters', 'daily-poster-renderer'):
                    self.assertEqual(f'/assets/{asset}.js' in html, daily)
                for asset in ('posters', 'poster-lineup-renderer'):
                    self.assertEqual(f'/assets/{asset}.js' in html, not daily)
