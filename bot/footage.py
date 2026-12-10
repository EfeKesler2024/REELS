"""Download royalty-free sports clips (free for commercial use).

Pixabay is used when PIXABAY_API_KEY is set, otherwise Pexels (PEXELS_API_KEY).
Landscape clips are cropped to 9:16 by the renderer; vertical clips are preferred.
"""
import logging
from pathlib import Path

import requests

from . import config

log = logging.getLogger(__name__)
FALLBACK_QUERIES = ["running", "gym workout", "stadium", "football training", "athlete"]


def _pexels(query, session):
    response = session.get(
        "https://api.pexels.com/videos/search",
        headers={"Authorization": config.PEXELS_API_KEY},
        params={"query": query, "orientation": "portrait", "per_page": 15},
        timeout=30,
    )
    if response.status_code != 200:
        log.warning("Pexels %r: HTTP %s", query, response.status_code)
        return []
    found = []
    for video in response.json().get("videos", []):
        files = [f for f in video.get("video_files", []) if f.get("width") and f.get("height") and f.get("link")]
        if video.get("duration", 0) < 4 or not files:
            continue
        best = min(files, key=lambda f: abs(f["height"] - config.HEIGHT))
        found.append({"id": f"pexels-{video['id']}", "url": best["link"],
                      "width": best["width"], "height": best["height"]})
    return found


def _pixabay(query, session):
    response = session.get(
        "https://pixabay.com/api/videos/",
        params={"key": config.PIXABAY_API_KEY, "q": query[:100], "safesearch": "true",
                "per_page": 30, "order": "popular"},
        timeout=30,
    )
    if response.status_code != 200:
        log.warning("Pixabay %r: HTTP %s", query, response.status_code)
        return []
    found = []
    for hit in response.json().get("hits", []):
        if hit.get("duration", 0) < 4:
            continue
        sizes = hit.get("videos", {})
        # Biggest available rendition keeps the 9:16 crop sharp.
        for name in ("large", "medium"):
            item = sizes.get(name) or {}
            if item.get("url") and item.get("width") and item.get("height"):
                found.append({"id": f"pixabay-{hit['id']}", "url": item["url"],
                              "width": item["width"], "height": item["height"]})
                break
    # Vertical clips first, then the sharpest.
    found.sort(key=lambda v: (v["height"] <= v["width"], -v["height"]))
    return [v for v in found if v["height"] >= 720]


def search(query, session=requests):
    if config.PIXABAY_API_KEY:
        return _pixabay(query, session)
    return _pexels(query, session)


def source_name():
    return "Pixabay" if config.PIXABAY_API_KEY else "Pexels"


def download(queries, target_dir, count=3, session=requests):
    if not (config.PIXABAY_API_KEY or config.PEXELS_API_KEY):
        raise RuntimeError("PIXABAY_API_KEY (or PEXELS_API_KEY) is required")
    target_dir = Path(target_dir)
    target_dir.mkdir(parents=True, exist_ok=True)
    used, paths = set(), []
    for query in list(queries) + FALLBACK_QUERIES:
        if len(paths) >= count:
            break
        for video in search(query, session):
            if video["id"] in used:
                continue
            used.add(video["id"])
            path = target_dir / f"clip{len(paths) + 1}.mp4"
            with session.get(video["url"], stream=True, timeout=180) as response:
                response.raise_for_status()
                with open(path, "wb") as handle:
                    for chunk in response.iter_content(1 << 20):
                        handle.write(chunk)
            paths.append(path)
            break
    if len(paths) < count:
        raise RuntimeError(f"Only {len(paths)} clips found on {source_name()}")
    return paths
