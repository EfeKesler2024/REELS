"""Collect today's most popular sports videos per country from YouTube."""
import logging

import requests

from . import config

log = logging.getLogger(__name__)
SPORTS_CATEGORY = "17"


def fetch_region(region, api_key, session=requests):
    response = session.get(
        "https://www.googleapis.com/youtube/v3/videos",
        params={
            "part": "snippet,statistics",
            "chart": "mostPopular",
            "videoCategoryId": SPORTS_CATEGORY,
            "regionCode": region,
            "maxResults": 20,
            "key": api_key,
        },
        timeout=30,
    )
    if response.status_code != 200:
        # Some countries have no sports chart; skip them.
        log.warning("YouTube trends %s: HTTP %s", region, response.status_code)
        return []
    items = []
    for item in response.json().get("items", []):
        snippet = item.get("snippet", {})
        items.append({
            "region": region,
            "title": snippet.get("title", ""),
            "channel": snippet.get("channelTitle", ""),
            "views": int(item.get("statistics", {}).get("viewCount", 0) or 0),
        })
    return items


def collect(regions=None, api_key=None, session=requests):
    api_key = api_key or config.YOUTUBE_API_KEY
    if not api_key:
        log.warning("YOUTUBE_API_KEY missing: the script will pick an evergreen topic")
        return []
    collected = []
    for region in regions or config.TREND_REGIONS:
        region = region.strip().upper()
        if region:
            collected.extend(fetch_region(region, api_key, session))
    return collected


def digest(items, limit=150):
    """Compact text list for the language model: most viewed first."""
    lines = []
    for item in sorted(items, key=lambda i: i["views"], reverse=True)[:limit]:
        lines.append(f'[{item["region"]}] {item["title"]} ({item["channel"]}, {item["views"]:,} views)')
    return "\n".join(lines)
