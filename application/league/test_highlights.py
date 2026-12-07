import copy
import io
import subprocess
import tempfile
from pathlib import Path
from unittest.mock import patch
from PIL import Image
from django.test import TestCase, override_settings
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from .domain import initial
from .models import Event, Audit
from .projection import public_event


@override_settings(VENUES={})
class HighlightTests(TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(dir='/data/majiang/dev/tmp')
        self.addCleanup(self.temp.cleanup)
        self.settings = override_settings(ENV_ROOT=Path(self.temp.name))
        self.settings.enable()
        self.addCleanup(self.settings.disable)
        users = get_user_model()
        self.admin = users.objects.create_user('highlight-admin', is_superuser=True)
        self.editor = users.objects.create_user('highlight-editor')
        self.viewer = users.objects.create_user('highlight-viewer')
        self.event = Event.objects.create(name='名场面测试', kind='team', public=True, document=initial())
        self.event.editors.add(self.editor)
        self.url = f'/api/events/{self.event.pk}/highlights/'
        self.client.force_login(self.editor)

    def image(self):
        buf = io.BytesIO()
        Image.new('RGB', (64, 32), 'green').save(buf, 'PNG')
        return SimpleUploadedFile('image.png', buf.getvalue(), 'image/png')

    def post(self, **values):
        self.event.refresh_from_db()
        return self.client.post(self.url, {'revision': self.event.revision,
            'action': 'create', 'title': '飞之一杠', **values})

    def test_upload_edit_delete_and_public_projection(self):
        result = self.post(file=self.image(), description='<script>alert(1)</script>')
        self.assertEqual(result.status_code, 200, result.content)
        row = result.json()['items'][0]
        self.event.refresh_from_db()
        self.assertEqual(public_event(self.event)['highlights'][0]['title'], '飞之一杠')
        self.assertEqual(Audit.objects.get(event=self.event).actor, self.editor)
        self.assertEqual(self.client.get(row['url']).status_code, 200)
        result = self.post(action='update', itemId=row['id'], title='新标题', description='')
        self.assertEqual(result.json()['items'][0]['description'], '')
        result = self.post(action='delete', itemId=row['id'])
        self.assertEqual(result.json()['items'], [])
        self.client.logout()
        self.assertEqual(self.client.get(row['url']).status_code, 404)
        self.assertEqual(Audit.objects.filter(event=self.event).count(), 3)

    def test_permissions_privacy_and_foreign_event(self):
        row = self.post(file=self.image()).json()['items'][0]
        self.event.public = False
        self.event.save(update_fields=['public'])
        self.client.logout()
        self.assertEqual(self.client.get(row['url']).status_code, 404)
        self.assertEqual(self.client.get(self.url).status_code, 401)
        self.client.force_login(self.viewer)
        self.assertEqual(self.post(file=self.image()).status_code, 404)
        self.assertEqual(self.client.get(row['url']).status_code, 404)
        other = Event.objects.create(name='其他赛事', kind='team', document=initial())
        self.client.force_login(self.editor)
        self.assertEqual(self.client.get(f'/api/events/{other.pk}/highlights/').status_code, 404)
        self.assertEqual(self.client.get(row['url']).status_code, 200)

    def test_validation_conflict_and_rollback_cleanup(self):
        self.assertEqual(self.post(title='', file=self.image()).status_code, 400)
        self.assertEqual(self.post(file=SimpleUploadedFile('fake.png', b'not an image')).status_code, 400)
        self.assertEqual(self.post(revision=0, file=self.image()).status_code, 409)
        self.assertEqual(self.post(file=SimpleUploadedFile('bad.mp4', b'not video')).status_code, 400)
        folder = Path(self.temp.name) / 'uploads' / 'highlights' / str(self.event.pk)
        self.assertEqual(list(folder.iterdir()), [])
        with patch('league.highlights.Audit.objects.create', side_effect=RuntimeError('rollback')):
            with self.assertRaises(RuntimeError):
                self.post(file=self.image())
        self.event.refresh_from_db()
        self.assertEqual(self.event.revision, 1)
        self.assertEqual(list(folder.iterdir()), [])

    def test_archive_revision_keeps_published_media_until_finalize(self):
        old = self.post(file=self.image()).json()['items'][0]
        self.event.refresh_from_db()
        payload = public_event(self.event)
        self.event.document['archiveRevision'] = {'publicPayload': payload}
        self.event.save()
        self.assertEqual(self.post(file=self.image()).status_code, 403)
        self.client.force_login(self.admin)
        new = self.post(file=self.image()).json()['items'][0]
        self.post(action='delete', itemId=old['id'])
        self.event.refresh_from_db()
        self.assertEqual(public_event(self.event)['highlights'], [old])
        self.client.logout()
        self.assertEqual(self.client.get(new['url']).status_code, 404)
        self.assertEqual(self.client.get(old['url']).status_code, 200)
        self.event.document.pop('archiveRevision')
        final = public_event(self.event)
        self.event.document['archive'] = {'publicPayload': final}
        self.event.save()
        self.assertEqual(self.client.get(old['url']).status_code, 404)
        self.assertEqual(self.client.get(new['url']).status_code, 200)
        self.client.force_login(self.admin)
        self.assertEqual(self.post(file=self.image()).status_code, 403)

    def test_video_preview_stream_ranges_and_head(self):
        path = Path(self.temp.name) / 'fixture.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i',
            'color=c=green:s=160x90:d=1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
            '-threads', '1', str(path)], check=True)
        content = path.read_bytes()
        result = self.post(file=SimpleUploadedFile('clip.mp4', content, 'video/mp4'))
        self.assertEqual(result.status_code, 200, result.content)
        row = result.json()['items'][0]
        self.assertEqual(row['kind'], 'video')
        self.client.logout()
        self.assertEqual(self.client.get(row['poster']).status_code, 200)
        response = self.client.get(row['url'], HTTP_RANGE='bytes=10-29')
        self.assertEqual(response.status_code, 206)
        self.assertEqual(b''.join(response.streaming_content), content[10:30])
        response = self.client.get(row['url'], HTTP_RANGE='bytes=-20')
        self.assertEqual(b''.join(response.streaming_content), content[-20:])
        self.assertEqual(self.client.get(row['url'], HTTP_RANGE='bytes=999999-').status_code, 416)
        self.assertEqual(self.client.head(row['url'])['Content-Length'], str(len(content)))
        self.assertEqual(self.client.get(row['url'], HTTP_RANGE='bytes=-0').status_code, 416)

    def test_legacy_document_page_and_csrf(self):
        self.assertEqual(public_event(self.event)['highlights'], [])
        self.assertContains(self.client.get(f'/manage/events/{self.event.pk}/highlights/'), '描述（选填）')
        from django.test import Client
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.editor)
        self.assertEqual(client.post(self.url, {'action': 'delete', 'revision': 1}).status_code, 403)
