"""Event-scoped highlight uploads, audit and public media delivery."""
import copy
import json
import re
import subprocess
import uuid
import warnings
from pathlib import Path
from PIL import Image, ImageOps, UnidentifiedImageError
from django.contrib.auth.decorators import login_required
from django.core.exceptions import PermissionDenied
from django.http import FileResponse, Http404, HttpResponse, JsonResponse, StreamingHttpResponse
from django.shortcuts import get_object_or_404, render
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from hql import tenant_transaction as transaction
from hql.tenancy import storage_root
from .domain import require
from .models import Event, Audit
from .permissions import actions_for, authorize, role_for
from .views import api, allowed, revision_conflict

IMAGE_LIMIT = 15 * 1024 * 1024
VIDEO_LIMIT = 100 * 1024 * 1024


def public_items(document):
    frozen = document.get('archiveRevision') or document.get('archive')
    source = frozen.get('publicPayload', {}) if frozen else document
    return copy.deepcopy(source.get('highlights', []))


@login_required
@ensure_csrf_cookie
def page(request, id):
    event = get_object_or_404(allowed(request.user), pk=id)
    return render(request, 'highlights.html', {'event': event})


def metadata(post):
    title = post.get('title', '').strip()
    description = post.get('description', '').strip()
    require(0 < len(title) <= 80, '请填写80字以内的标题')
    require(len(description) <= 1000, '描述最多1000字')
    return {'title': title, 'description': description}


def save_upload(event, uploaded, paths):
    require(uploaded is not None, '请选择图片或视频')
    require(0 < uploaded.size <= VIDEO_LIMIT, '文件不能为空，视频最多100MB')
    folder = storage_root() / 'uploads' / 'highlights' / str(event.pk)
    folder.mkdir(parents=True, exist_ok=True)
    suffix = Path(uploaded.name).suffix.lower()
    token = uuid.uuid4().hex

    def target(extension):
        path = folder / (token + extension)
        paths.append(path)
        return path

    def url(path):
        return f'/media/highlights/{event.pk}/{path.name}'

    if suffix in ('.png', '.jpg', '.jpeg', '.webp'):
        require(uploaded.size <= IMAGE_LIMIT, '图片最多15MB')
        try:
            with warnings.catch_warnings():
                warnings.simplefilter('error', Image.DecompressionBombWarning)
                with Image.open(uploaded) as raw:
                    require(raw.format in ('PNG', 'JPEG', 'WEBP'), '支持PNG、JPEG、WebP图片')
                    require(raw.width * raw.height <= 32000000, '图片最多3200万像素')
                    im = ImageOps.exif_transpose(raw).convert('RGB')
                    im.thumbnail((2560, 2560))
                    image = target('.webp')
                    im.save(image, 'WEBP', quality=92)
        except (UnidentifiedImageError, OSError, Image.DecompressionBombError, Image.DecompressionBombWarning):
            require(False, '图片无法读取，请换一张图片')
        return {'kind': 'image', 'url': url(image), 'poster': url(image)}

    require(suffix in ('.mp4', '.webm'), '支持PNG、JPEG、WebP图片或MP4、WebM视频')
    video = target(suffix)
    with video.open('wb') as output:
        for chunk in uploaded.chunks():
            output.write(chunk)
    try:
        probe = subprocess.run(
            ['ffprobe', '-v', 'error', '-protocol_whitelist', 'file,pipe',
             '-f', 'mov' if suffix == '.mp4' else 'matroska', '-show_streams', '-show_format', '-of', 'json', str(video)],
            capture_output=True, timeout=30, check=True)
        info = json.loads(probe.stdout)
        streams = info.get('streams', [])
        visual = next((s for s in streams if s.get('codec_type') == 'video'), {})
        codecs = ('h264',) if suffix == '.mp4' else ('vp8', 'vp9', 'av1')
        require(visual.get('codec_name') in codecs, 'MP4视频请使用H.264编码，WebM请使用VP8、VP9或AV1编码')
        audio = ('aac', 'mp3') if suffix == '.mp4' else ('opus', 'vorbis')
        require(all(s.get('codec_name') in audio for s in streams if s.get('codec_type') == 'audio'),
                '音频编码不支持，请导出标准MP4或WebM视频')
        require(0 < visual.get('width', 0) * visual.get('height', 0) <= 3840 * 2160,
                '视频分辨率最高支持4K')
        duration = float(info.get('format', {}).get('duration', 0))
        require(0 < duration < 86400, '视频时长无效')
        poster = target('.jpg')
        subprocess.run(
            ['ffmpeg', '-v', 'error', '-nostdin', '-protocol_whitelist', 'file,pipe',
             '-f', 'mov' if suffix == '.mp4' else 'matroska', '-i', str(video), '-map', '0:v:0', '-frames:v', '1',
             '-vf', 'scale=1280:720:force_original_aspect_ratio=decrease', '-threads', '1',
             str(poster)], capture_output=True, timeout=45, check=True)
    except (OSError, ValueError, subprocess.SubprocessError):
        require(False, '视频无法读取，请使用标准MP4或WebM文件重试')
    require(poster.is_file(), '无法生成视频封面')
    return {'kind': 'video', 'url': url(video), 'poster': url(poster), 'duration': round(duration, 1)}


@api
def manage(request, id):
    event = get_object_or_404(allowed(request.user), pk=id)
    if request.method == 'GET':
        return JsonResponse({'revision': event.revision,
                             'editable': 'highlights' in actions_for(event, request.user),
                             'items': event.document.get('highlights', [])})
    require(request.method == 'POST', '请求方法不支持')
    authorize(event, request.user, 'highlights')
    action = request.POST.get('action')
    require(action in ('create', 'update', 'delete'), '操作不支持')
    fields = metadata(request.POST) if action != 'delete' else {}
    # Validate permission and revision before processing large media.
    if str(event.revision) != request.POST.get('revision'):
        return revision_conflict(event, None)
    paths = []
    try:
        asset = save_upload(event, request.FILES.get('file'), paths) if action == 'create' else None
        for path in paths:
            path.chmod(0o640)
        with transaction.atomic():
            event = get_object_or_404(allowed(request.user).select_for_update(), pk=id)
            authorize(event, request.user, 'highlights')
            if str(event.revision) != request.POST.get('revision'):
                for path in paths:
                    path.unlink(missing_ok=True)
                return revision_conflict(event, None)
            before = copy.deepcopy(event.document)
            document = copy.deepcopy(before)
            items = document.setdefault('highlights', [])
            if action == 'create':
                items.insert(0, {**fields, **asset, 'id': uuid.uuid4().hex,
                                 'createdAt': timezone.now().isoformat()})
            else:
                item = next((x for x in items if x['id'] == request.POST.get('itemId')), None)
                require(item is not None, '名场面不存在，请刷新')
                if action == 'delete':
                    items.remove(item)
                else:
                    item.update(fields)
            event.document = document
            event.revision += 1
            event.save(update_fields=['document', 'revision'])
            Audit.objects.create(event=event, actor=request.user, revision=event.revision,
                                 action='highlight-' + action,
                                 before={'document': before}, after={'document': document})
    except Exception:
        for path in paths:
            path.unlink(missing_ok=True)
        raise
    return JsonResponse({'revision': event.revision, 'items': items})


def serve(request, id, name):
    if request.method not in ('GET', 'HEAD'):
        return HttpResponse(status=405)
    if not re.fullmatch(r'[0-9a-f]{32}\.(webp|jpg|mp4|webm)', name):
        raise Http404
    event = get_object_or_404(Event, pk=id)
    url = f'/media/highlights/{id}/{name}'
    items = public_items(event.document) if event.public else []
    if request.user.is_authenticated:
        try:
            role_for(event, request.user)
            items += event.document.get('highlights', [])
        except PermissionDenied:
            pass
    if not any(url in (x.get('url'), x.get('poster')) for x in items):
        raise Http404
    path = storage_root() / 'uploads' / 'highlights' / str(id) / name
    if not path.is_file():
        raise Http404
    size = path.stat().st_size
    mime = {'.webp': 'image/webp', '.jpg': 'image/jpeg',
            '.mp4': 'video/mp4', '.webm': 'video/webm'}[path.suffix]
    etag = '"' + name + '"'
    header = request.headers.get('Range', '') if request.headers.get('If-Range', etag) == etag else ''
    start, end = 0, size - 1
    if header:
        match = re.fullmatch(r'bytes=(\d*)-(\d*)', header)
        if not match or not any(match.groups()):
            response = HttpResponse(status=416)
            response['Content-Range'] = f'bytes */{size}'
            return response
        left, right = match.groups()
        if left:
            start = int(left)
            end = min(int(right), size - 1) if right else size - 1
        else:
            start = max(0, size - int(right))
        if start > end or start >= size:
            response = HttpResponse(status=416)
            response['Content-Range'] = f'bytes */{size}'
            return response

    def chunks():
        with path.open('rb') as stream:
            stream.seek(start)
            remaining = end - start + 1
            while remaining:
                part = stream.read(min(65536, remaining))
                if not part:
                    break
                remaining -= len(part)
                yield part

    if request.method == 'HEAD':
        response = HttpResponse(content_type=mime, status=206 if header else 200)
    elif header:
        response = StreamingHttpResponse(chunks(), content_type=mime, status=206)
    else:
        response = FileResponse(path.open('rb'), content_type=mime)
    response['Content-Length'] = end - start + 1
    response['Accept-Ranges'] = 'bytes'
    response['ETag'] = etag
    response['Cache-Control'] = 'private, no-cache'
    response['X-Content-Type-Options'] = 'nosniff'
    if header:
        response['Content-Range'] = f'bytes {start}-{end}/{size}'
    return response
