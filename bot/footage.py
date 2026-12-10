"""Download royalty-free vertical sports clips from Pexels (free for commercial use)."""
import logging
from pathlib import Path

import requests

from . import config

log = logging.getLogger(__name__)
FALLBACK_QUERIES = ["running athlete", "gym workout", "stadium crowd", "football training"]


def best_file(video):
    files = [f for f in video.get("video_files", [])
             if f.get("width") and f.get("height") and f["height"] > f["width"] and f.get("link")]
    if not files:
        return None
    # Closest to 1080x1920 without going far above it.
    return min(files, key=lambda f: abs(f["height"] - config.HEIGHT))


def search(query, session=requests):
    response = session.get(
        "https://api.pexels.com/videos/search",
        headers={"Authorization": config.PEXELS_API_KEY},
        params={"query": query, "orientation": "portrait", "per_page": 15},
        timeout=30,
    )
    if response.status_code != 200:
        log.warning("Pexels %r: HTTP %s", query, response.status_code)
        return []
    return [v for v in response.json().get("videos", []) if v.get("duration", 0) >= 4]


def download(queries, target_dir, count=3, session=requests):
    if not config.PEXELS_API_KEY:
        raise RuntimeError("PEXELS_API_KEY is required")
    target_dir = Path(target_dir)
    target_dir.mkdir(parents=True, exist_ok=True)
    used, paths = set(), []
    for query in list(queries) + FALLBACK_QUERIES:
        if len(paths) >= count:
            break
        for video in search(query, session):
            chosen = best_file(video)
            if not chosen or video["id"] in used:
                continue
            used.add(video["id"])
            path = target_dir / f"clip{len(paths) + 1}.mp4"
            with session.get(chosen["link"], stream=True, timeout=120) as response:
                response.raise_for_status()
                with open(path, "wb") as handle:
                    for chunk in response.iter_content(1 << 20):
                        handle.write(chunk)
            paths.append(path)
            break
    if len(paths) < count:
        raise RuntimeError(f"Only {len(paths)} clips found on Pexels")
    return paths
