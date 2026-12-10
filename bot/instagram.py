"""Instagram Reels via the Graph API (resumable upload: no public video URL needed).

prepare() uploads and waits until Instagram has processed the video,
publish() makes it public. Splitting them lets the post go live exactly at 18:00.
"""
import logging
import time
from pathlib import Path

import requests

from . import config

log = logging.getLogger(__name__)


def _url(path):
    return f"https://{config.IG_GRAPH_HOST}/{config.IG_GRAPH_VERSION}/{path}"


def _check(response, what):
    if response.status_code != 200:
        raise RuntimeError(f"Instagram {what}: HTTP {response.status_code} {response.text[:400]}")
    return response.json()


def enabled():
    return bool(config.IG_ACCESS_TOKEN)


def refresh_token(session=requests):
    """Instagram Login tokens last 60 days; refreshing daily keeps them alive.
    Returns the new token (the workflow stores it back into the secret), or None."""
    if config.IG_GRAPH_HOST != "graph.instagram.com":
        return None
    response = session.get("https://graph.instagram.com/refresh_access_token", params={
        "grant_type": "ig_refresh_token", "access_token": config.IG_ACCESS_TOKEN}, timeout=30)
    if response.status_code != 200:
        log.warning("Instagram token refresh failed: HTTP %s %s", response.status_code, response.text[:200])
        return None
    token = response.json().get("access_token")
    if token:
        config.IG_ACCESS_TOKEN = token
    return token


def user_id(session=requests):
    if config.IG_USER_ID:
        return config.IG_USER_ID
    me = _check(session.get(_url("me"), params={"fields": "user_id,username",
                                                "access_token": config.IG_ACCESS_TOKEN}, timeout=30), "me")
    config.IG_USER_ID = str(me.get("user_id") or me.get("id"))
    log.info("Instagram account: @%s (%s)", me.get("username"), config.IG_USER_ID)
    return config.IG_USER_ID


def prepare(video_path, caption, session=requests, poll_seconds=10, timeout=900):
    token = config.IG_ACCESS_TOKEN
    container = _check(session.post(_url(f"{user_id(session)}/media"), data={
        "media_type": "REELS", "upload_type": "resumable", "caption": caption,
        "share_to_feed": "true", "access_token": token}, timeout=60), "create container")
    container_id = container["id"]
    upload_uri = container.get("uri") or f"https://rupload.facebook.com/ig-api-upload/{config.IG_GRAPH_VERSION}/{container_id}"

    data = Path(video_path).read_bytes()
    _check(session.post(upload_uri, headers={
        "Authorization": f"OAuth {token}", "offset": "0", "file_size": str(len(data))},
        data=data, timeout=600), "upload")

    deadline = time.time() + timeout
    while True:
        status = _check(session.get(_url(container_id), params={
            "fields": "status_code,status", "access_token": token}, timeout=30), "status")
        code = status.get("status_code")
        if code == "FINISHED":
            return container_id
        if code in ("ERROR", "EXPIRED"):
            raise RuntimeError(f"Instagram processing failed: {status}")
        if time.time() > deadline:
            raise RuntimeError("Instagram processing timed out")
        time.sleep(poll_seconds)


def publish(container_id, session=requests):
    result = _check(session.post(_url(f"{user_id(session)}/media_publish"), data={
        "creation_id": container_id, "access_token": config.IG_ACCESS_TOKEN}, timeout=60), "publish")
    log.info("Instagram reel published: %s", result.get("id"))
    return result.get("id")
