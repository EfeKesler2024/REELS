"""Publish through Buffer (public posting on TikTok and Instagram without our own audited apps).

Buffer API: GraphQL at https://api.buffer.com, media uploads at https://uploads.buffer.com.
Auth: personal API key (BUFFER_API_KEY) as a Bearer token.
"""
import base64
import logging
import time
from pathlib import Path

import requests

from . import config

log = logging.getLogger(__name__)
API = "https://api.buffer.com"
UPLOADS = "https://uploads.buffer.com/uploads"
SERVICES = ("tiktok", "instagram", "youtube")
YOUTUBE_CATEGORY = "26"  # Howto & Style (fitness tips)


def enabled():
    return bool(config.BUFFER_API_KEY)


def _headers():
    return {"Authorization": f"Bearer {config.BUFFER_API_KEY}"}


def gql(query, variables=None, session=requests):
    response = session.post(API, json={"query": query, "variables": variables or {}},
                            headers=_headers(), timeout=60)
    if response.status_code != 200:
        raise RuntimeError(f"Buffer HTTP {response.status_code}: {response.text[:300]}")
    body = response.json()
    if body.get("errors"):
        raise RuntimeError(f"Buffer error: {body['errors'][0].get('message')}")
    return body["data"]


def organization_id(session=requests):
    orgs = gql("query { account { organizations { id name } } }", session=session)["account"]["organizations"]
    if not orgs:
        raise RuntimeError("Buffer account has no organization")
    return orgs[0]["id"]


def channels(org_id, session=requests):
    """Connected TikTok / Instagram / YouTube channels: [{id, service, name}]."""
    data = gql("query Channels($org: OrganizationId!) { channels(input: {organizationId: $org}) "
               "{ id service name isDisconnected } }", {"org": org_id}, session=session)
    return [c for c in data["channels"] if c["service"] in SERVICES and not c.get("isDisconnected")]


def upload(path, org_id, session=requests):
    """Upload the video file (single request, < 100 MB); returns the asset id."""
    path = Path(path)
    data = path.read_bytes()
    meta = ",".join(f"{k} {base64.b64encode(v.encode()).decode()}"
                    for k, v in (("filename", path.name), ("organizationId", org_id)))
    response = session.post(UPLOADS, data=data, timeout=300, headers={
        **_headers(), "Tus-Resumable": "1.0.0", "Content-Type": "application/offset+octet-stream",
        "Upload-Length": str(len(data)), "Upload-Metadata": meta})
    if response.status_code not in (200, 201):
        raise RuntimeError(f"Buffer upload HTTP {response.status_code}: {response.text[:300]}")
    asset = response.json()
    asset_id = asset.get("id") or (asset.get("asset") or {}).get("id")
    if not asset_id:
        raise RuntimeError(f"Buffer upload returned no asset id: {str(asset)[:300]}")
    log.info("Uploaded video to Buffer (asset %s, status %s)", asset_id, asset.get("status"))
    return asset_id


CREATE = """mutation Create($input: CreatePostInput!) {
  createPost(input: $input) {
    __typename
    ... on PostActionSuccess { post { id } }
    ... on MutationError { message }
  }
}"""


def post_input(channel, text, asset_id, thumbnail_ms=None, title=None):
    metadata = {}
    video = {"id": asset_id}
    if thumbnail_ms is not None and channel["service"] != "youtube":  # Shorts: no custom cover via Buffer
        # Cover = the frame at this offset (Instagram / TikTok); our designed cover is baked in there.
        video["metadata"] = {"thumbnailOffset": int(thumbnail_ms)}
    if channel["service"] == "instagram":
        metadata["instagram"] = {"type": "reel", "shouldShareToFeed": True}
    elif channel["service"] == "tiktok":
        # We promote our own app in the middle of the video: disclose it as "Your brand".
        metadata["tiktok"] = {"isBrandOrganic": True}
    elif channel["service"] == "youtube":
        metadata["youtube"] = {"title": youtube_title(title or text), "categoryId": YOUTUBE_CATEGORY,
                               "type": "short", "privacy": "public", "madeForKids": False}
    return {"channelId": channel["id"], "text": text, "schedulingType": "automatic", "mode": "shareNow",
            "needsApproval": False, "assets": [{"video": video}], "metadata": metadata}


def youtube_title(text):
    """Shorts title: one line, max 100 characters, ends with #Shorts."""
    line = " ".join(str(text).replace("*", "").split())
    tag = " #Shorts"
    return (line[: 100 - len(tag) - 1].rstrip() + "…" if len(line) + len(tag) > 100 else line) + tag


POST_STATUS = "query P($id: PostId!) { post(input: {id: $id}) { status sentAt error { message } } }"


def post_result(post_id, session=requests, timeout=300, poll=15):
    """Wait until Buffer has sent the post or failed it. Returns (status, sentAt, error message)."""
    deadline = time.time() + timeout
    while True:
        post = gql(POST_STATUS, {"id": post_id}, session=session).get("post") or {}
        status = post.get("status")
        if status in ("sent", "error") or time.time() >= deadline:
            return status, post.get("sentAt"), (post.get("error") or {}).get("message")
        time.sleep(poll)


def is_daily_limit(message):
    return "daily posting limit" in (message or "").lower()


def _maybe_sent(message):
    m = (message or "").lower()
    return any(k in m for k in ("timeout", "timed out", "aborted", "gateway", "502", "503", "504"))


def publish(channel, text, asset_id, session=requests, attempts=6, pause=20, thumbnail_ms=None, title=None):
    """Share now on one channel. Retries while the uploaded video is still processing."""
    last = None
    for attempt in range(attempts):
        try:
            result = gql(CREATE, {"input": post_input(channel, text, asset_id, thumbnail_ms, title)}, session=session)["createPost"]
            if result.get("__typename") == "PostActionSuccess":
                post_id = (result.get("post") or {}).get("id")
                log.info("Buffer: shared on %s (%s), post %s", channel["service"], channel["name"], post_id)
                return post_id
            last = result.get("message") or str(result)
        except RuntimeError as error:
            last = str(error)
        if _maybe_sent(last):
            # A timeout can come back although Buffer already created and sent the post. Retrying
            # then posts the same video twice, so stop here and treat it as sent.
            log.warning("Buffer %s: %s; not retrying (the post may already be live)", channel["service"], last)
            return None
        if attempt < attempts - 1:
            log.info("Buffer %s not ready yet (%s); retrying in %ss", channel["service"], last, pause)
            time.sleep(pause)
    raise RuntimeError(f"Buffer {channel['service']}: {last}")
