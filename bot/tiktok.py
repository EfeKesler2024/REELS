"""TikTok Content Posting API (direct post, single-chunk file upload).

Until TikTok audits the developer app, posts can only be private (SELF_ONLY);
the bot detects that and falls back automatically.
"""
import logging
import time
from pathlib import Path

import requests

from . import config

log = logging.getLogger(__name__)
API = "https://open.tiktokapis.com/v2"


def enabled():
    return bool(config.TIKTOK_CLIENT_KEY and config.TIKTOK_CLIENT_SECRET and config.TIKTOK_REFRESH_TOKEN)


def refresh_access_token(session=requests):
    response = session.post(f"{API}/oauth/token/", data={
        "client_key": config.TIKTOK_CLIENT_KEY, "client_secret": config.TIKTOK_CLIENT_SECRET,
        "grant_type": "refresh_token", "refresh_token": config.TIKTOK_REFRESH_TOKEN}, timeout=30)
    body = response.json()
    if response.status_code != 200 or "access_token" not in body:
        raise RuntimeError(f"TikTok token refresh failed: {body}")
    return body["access_token"], body.get("refresh_token")


def _post(session, path, token, payload):
    response = session.post(f"{API}/{path}", headers={
        "Authorization": f"Bearer {token}", "Content-Type": "application/json; charset=UTF-8"},
        json=payload, timeout=60)
    body = response.json()
    error = body.get("error", {})
    if response.status_code != 200 or error.get("code") not in (None, "ok"):
        raise TikTokError(error.get("code"), f"TikTok {path}: {response.status_code} {body}")
    return body.get("data", {})


class TikTokError(RuntimeError):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def _init(session, token, title, privacy, size):
    return _post(session, "post/publish/video/init/", token, {
        "post_info": {
            "title": title[:2200], "privacy_level": privacy,
            "disable_comment": False, "disable_duet": False, "disable_stitch": False,
            "video_cover_timestamp_ms": 1000,
            # The video promotes our own app: TikTok requires the "Your brand" label.
            "brand_content_toggle": False, "brand_organic_toggle": True,
        },
        "source_info": {"source": "FILE_UPLOAD", "video_size": size,
                        "chunk_size": size, "total_chunk_count": 1},
    })


def post(video_path, caption, session=requests, poll_seconds=5, timeout=600):
    token, new_refresh = refresh_access_token(session)
    info = _post(session, "post/publish/creator_info/query/", token, {})
    options = info.get("privacy_level_options") or ["SELF_ONLY"]
    privacy = config.TIKTOK_PRIVACY if config.TIKTOK_PRIVACY in options else "SELF_ONLY"

    data = Path(video_path).read_bytes()
    try:
        init = _init(session, token, caption, privacy, len(data))
    except TikTokError as error:
        if privacy != "SELF_ONLY" and "unaudited" in (error.code or ""):
            log.warning("TikTok app not audited yet: posting as private (SELF_ONLY)")
            privacy = "SELF_ONLY"
            init = _init(session, token, caption, privacy, len(data))
        else:
            raise

    upload = session.put(init["upload_url"], headers={
        "Content-Type": "video/mp4", "Content-Length": str(len(data)),
        "Content-Range": f"bytes 0-{len(data) - 1}/{len(data)}"}, data=data, timeout=600)
    if upload.status_code not in (200, 201):
        raise RuntimeError(f"TikTok upload: HTTP {upload.status_code} {upload.text[:300]}")

    deadline = time.time() + timeout
    while True:
        status = _post(session, "post/publish/status/fetch/", token, {"publish_id": init["publish_id"]})
        state = status.get("status")
        if state == "PUBLISH_COMPLETE":
            log.info("TikTok video published (%s)", privacy)
            return {"publish_id": init["publish_id"], "privacy": privacy, "refresh_token": new_refresh}
        if state == "FAILED":
            raise RuntimeError(f"TikTok publishing failed: {status}")
        if time.time() > deadline:
            # Upload went through; TikTok may still finish processing on its side.
            log.warning("TikTok still processing after %ss: %s", timeout, status)
            return {"publish_id": init["publish_id"], "privacy": privacy, "refresh_token": new_refresh}
        time.sleep(poll_seconds)
