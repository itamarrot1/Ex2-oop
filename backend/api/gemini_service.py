"""
Lecture recording → English summary, using Google's Gemini API.

Flow (Gemini REST API, no extra Python packages needed):
  1. Upload the audio file to Gemini's Files API (resumable upload).
  2. Wait until Gemini has processed the file (state ACTIVE).
  3. Ask the model to summarize it (the lecture is in Hebrew, the summary in English).
  4. Delete the uploaded file from Gemini.

Configuration (environment variables, e.g. in backend/.env):
  GEMINI_API_KEY  - required. Create one at https://aistudio.google.com
  GEMINI_MODEL    - optional, defaults to DEFAULT_MODEL below.
"""
import json
import mimetypes
import os
import time
import urllib.error
import urllib.request

API_ROOT = 'https://generativelanguage.googleapis.com'
# Lightweight "Lite" model: fast, usually less busy, good enough for summaries.
# Google retires older models over time. If this one stops working, list the available
# models (GET /v1beta/models) and set GEMINI_MODEL in backend/.env.
DEFAULT_MODEL = 'gemini-flash-lite-latest'

# If the chosen model is busy (503), rate-limited (429) or gone (404), try these next.
FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash']
RETRYABLE_STATUS = {404, 429, 500, 503}

# Audio types we accept. Zoom's "Audio only" download is .m4a (AAC in an MP4 container).
AUDIO_MIME_TYPES = {
    '.m4a': 'audio/mp4',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.aac': 'audio/aac',
    '.ogg': 'audio/ogg',
    '.flac': 'audio/flac',
}

SUMMARY_PROMPT = """You are given an audio recording of a university lecture. The lecture is spoken in Hebrew.
Write a summary of the lecture IN ENGLISH for the students who attended or missed it.

Format (Markdown):
- One "### " heading for each main topic, in the order they were taught.
- Under each heading, 2-6 bullet points ("- ") with the key points: definitions, ideas, examples and conclusions.
- Use **bold** for important terms.

Rules:
- Use only what is said in the recording. Do not invent content.
- No introduction or closing sentences, no timestamps, no transcript.
- Skip administrative talk (attendance, breaks, technical problems) unless it is important for students.
{topic_hint}"""


class GeminiError(Exception):
    """A problem talking to Gemini, with a message that can be shown to the lecturer."""

    def __init__(self, message, status=None):
        super().__init__(message)
        self.status = status  # HTTP status from Gemini, if any


def is_supported_audio(filename):
    return os.path.splitext(filename.lower())[1] in AUDIO_MIME_TYPES


def _api_key():
    key = os.environ.get('GEMINI_API_KEY', '').strip()
    if not key:
        raise GeminiError('GEMINI_API_KEY is not set. Add it to backend/.env and restart the server.')
    return key


def _request(method, url, *, headers=None, data=None, timeout=120):
    """Send an HTTP request to Gemini and return (response headers, parsed JSON body)."""
    headers = {'x-goog-api-key': _api_key(), **(headers or {})}
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as res:
            body = res.read()
            return res.headers, (json.loads(body) if body else {})
    except urllib.error.HTTPError as e:
        detail = e.read().decode('utf-8', 'replace')
        try:
            detail = json.loads(detail)['error']['message']
        except (ValueError, KeyError, TypeError):
            pass
        raise GeminiError(f'Gemini returned {e.code}: {detail}', status=e.code) from e
    except urllib.error.URLError as e:
        raise GeminiError(f'Could not reach Gemini: {e.reason}') from e


def _upload_file(path, display_name):
    size = os.path.getsize(path)
    mime = AUDIO_MIME_TYPES.get(os.path.splitext(path.lower())[1]) or mimetypes.guess_type(path)[0] or 'application/octet-stream'

    # Step 1: start a resumable upload and get the URL to send the bytes to
    headers, _ = _request(
        'POST', f'{API_ROOT}/upload/v1beta/files',
        headers={
            'X-Goog-Upload-Protocol': 'resumable',
            'X-Goog-Upload-Command': 'start',
            'X-Goog-Upload-Header-Content-Length': str(size),
            'X-Goog-Upload-Header-Content-Type': mime,
            'Content-Type': 'application/json',
        },
        data=json.dumps({'file': {'display_name': display_name}}).encode(),
    )
    upload_url = headers.get('x-goog-upload-url')
    if not upload_url:
        raise GeminiError('Gemini did not return an upload URL.')

    # Step 2: send the file (streamed from disk, not loaded into memory)
    with open(path, 'rb') as f:
        _, body = _request(
            'POST', upload_url,
            headers={
                'Content-Length': str(size),
                'X-Goog-Upload-Offset': '0',
                'X-Goog-Upload-Command': 'upload, finalize',
            },
            data=f,
            timeout=900,
        )
    return body['file']


def _wait_until_active(file_info, timeout_s=900):
    deadline = time.time() + timeout_s
    while file_info.get('state') == 'PROCESSING':
        if time.time() > deadline:
            raise GeminiError('Gemini took too long to process the recording.')
        time.sleep(5)
        _, file_info = _request('GET', f"{API_ROOT}/v1beta/{file_info['name']}")
    if file_info.get('state') != 'ACTIVE':
        raise GeminiError(f"Gemini could not process the recording (state: {file_info.get('state')}).")
    return file_info


def _delete_file(name):
    try:
        _request('DELETE', f'{API_ROOT}/v1beta/{name}')
    except GeminiError:
        pass  # not critical — Gemini deletes uploaded files automatically after 48 hours


def summarize_lecture_audio(path, display_name, topic=''):
    """
    Summarize a lecture recording. Returns the summary as Markdown.
    Raises GeminiError with a readable message if anything goes wrong.
    """
    preferred = os.environ.get('GEMINI_MODEL', '').strip() or DEFAULT_MODEL
    models = [preferred] + [m for m in FALLBACK_MODELS if m != preferred]

    file_info = _upload_file(path, display_name)
    try:
        file_info = _wait_until_active(file_info)
        topic_hint = f'- The lecture topic is: "{topic}".' if topic else ''
        payload = json.dumps({
            'contents': [{
                'parts': [
                    {'file_data': {'mime_type': file_info['mimeType'], 'file_uri': file_info['uri']}},
                    {'text': SUMMARY_PROMPT.format(topic_hint=topic_hint)},
                ],
            }],
        }).encode()

        # Try the preferred model first; if it's busy or unavailable, move on to the next one.
        for i, model in enumerate(models):
            try:
                _, body = _request(
                    'POST', f'{API_ROOT}/v1beta/models/{model}:generateContent',
                    headers={'Content-Type': 'application/json'},
                    data=payload,
                    timeout=900,
                )
                break
            except GeminiError as e:
                if e.status not in RETRYABLE_STATUS or i == len(models) - 1:
                    raise
                time.sleep(3)
    finally:
        _delete_file(file_info['name'])

    try:
        parts = body['candidates'][0]['content']['parts']
        text = ''.join(p.get('text', '') for p in parts).strip()
    except (KeyError, IndexError, TypeError):
        reason = body.get('promptFeedback', {}).get('blockReason') if isinstance(body, dict) else None
        raise GeminiError(f'Gemini returned no summary{f" ({reason})" if reason else ""}.')
    if not text:
        raise GeminiError('Gemini returned an empty summary.')
    return text
