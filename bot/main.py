"""Daily run: script (data/today.json) -> render (cinematic 2.5D, or the older cartoon) -> wait until PUBLISH_AT -> post."""
import datetime as dt
import json
import logging
import sys
import time
from zoneinfo import ZoneInfo

from . import buffer, cinema, config, cover, instagram, render, script, tiktok, trends

log = logging.getLogger("reels-bot")


def load_history():
    try:
        return json.loads(config.HISTORY_FILE.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def save_history(history):
    config.HISTORY_FILE.parent.mkdir(parents=True, exist_ok=True)
    config.HISTORY_FILE.write_text(json.dumps(history[-60:], ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


TODAY_FILE = config.DATA_DIR / "today.json"


def local_today():
    return dt.datetime.now(ZoneInfo(config.TIMEZONE)).date().isoformat()


def load_today_script(today, path=TODAY_FILE):
    """Script written by the daily Claude task (data/today.json), if it is for today."""
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return None
    if data.get("date") != today:
        return None
    if data.get("style") == "cinema":
        return cinema.validate(data)
    return script.validate(data)


def seconds_until(publish_at, tz_name, now=None):
    if not publish_at or publish_at.lower() == "now":
        return 0
    tz = ZoneInfo(tz_name)
    now = now or dt.datetime.now(tz)
    hour, minute = map(int, publish_at.split(":"))
    target = now.replace(hour=hour, minute=minute, second=0, microsecond=0)
    wait = (target - now).total_seconds()
    # Only wait for a target later today and at most 60 minutes away;
    # a late or manual run publishes right away.
    return wait if 0 < wait <= 60 * 60 else 0


YOUTUBE_GAP = dt.timedelta(hours=24, seconds=30)  # Buffer allows one YouTube post per rolling 24 h
YOUTUBE_RETRY_S = 60 * 60  # on "daily posting limit": wait an hour, then try once more


def last_youtube_at(history):
    times = [h.get("youtube_at") for h in history if h.get("youtube_at")]
    return max((dt.datetime.fromisoformat(t.replace("Z", "+00:00")) for t in times), default=None)


def publish_youtube(channel, caption, asset_id, title, history, entry, sleep=time.sleep, now=None):
    """Post the Short, keeping 24 h after the last YouTube post, and check that Buffer really sent it."""
    now = now or (lambda: dt.datetime.now(dt.timezone.utc))
    last = last_youtube_at(history)
    if last:
        wait = (last + YOUTUBE_GAP - now()).total_seconds()
        if 0 < wait <= 3 * 60 * 60:
            log.info("YouTube: last post %s; waiting %.0f s for the 24 h limit", last.isoformat(), wait)
            sleep(wait)
    for attempt in range(2):
        post_id = buffer.publish(channel, caption, asset_id, title=title)
        status, sent_at, error = buffer.post_result(post_id) if post_id else ("sent", None, None)
        if status == "sent" or (status not in ("error",) and not error):
            entry["youtube_at"] = sent_at or now().isoformat()
            return
        if attempt == 0 and buffer.is_daily_limit(error):
            log.warning("YouTube: %s; retrying in %d min", error, YOUTUBE_RETRY_S // 60)
            sleep(YOUTUBE_RETRY_S)
            continue
        raise RuntimeError(error or f"post {post_id} status {status}")


def run():
    out = config.OUT_DIR
    out.mkdir(parents=True, exist_ok=True)
    history = load_history()
    recent_topics = [h["topic"] for h in history[-14:]]
    recent_music = [h.get("music") for h in history[-5:]]

    today = local_today()
    # Platforms that already got today's reel ("tiktok:buffer" -> "tiktok").
    done_today = {p.split(":")[0] for h in history if h.get("date") == today for p in h.get("posted") or []}
    if not config.DRY_RUN and done_today and not config.POST_MISSING:
        log.info("Already posted today (%s): nothing to do", today)
        return {"date": today, "skipped": True}, history
    if done_today:
        log.info("Already posted today on %s: posting only to the other platforms", ", ".join(sorted(done_today)))

    available = {p.stem for p in config.APP_CLIPS.glob("*.mp4")}
    data = load_today_script(today)
    if data:
        log.info("Using data/today.json written by the daily Claude task")
    elif config.OPENAI_API_KEY:
        items = trends.collect()
        log.info("Collected %d trending sports videos", len(items))
        feature = script.pick_feature(history, available)
        data = script.generate(trends.digest(items), recent_topics, feature)
    else:
        raise RuntimeError(f"data/today.json for {today} is missing (the daily Claude task did not run?)")
    log.info("Topic: %s | feature: %s", data["topic"], data["feature"])
    caption = script.caption(data)
    (out / "script.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    (out / "caption.txt").write_text(caption, encoding="utf-8")

    music = render.pick_music(recent_music)
    renderer = cinema if data.get("style") == "cinema" else render
    video = renderer.render(data, out / "work", out / "reel.mp4", music)
    log.info("Rendered %s (music: %s)", video, music.name if music else "none")
    has_cover = cover.add_cover(video, data, out / "cover_work") is not None
    thumbnail_ms = cover.THUMBNAIL_OFFSET_MS if has_cover else None

    entry = {"date": today, "topic": data["topic"],
             "feature": data["feature"], "palette": data.get("palette"), "music": music.name if music else None, "posted": []}

    if config.DRY_RUN:
        log.info("DRY_RUN: not publishing. Download the video from the run's artifacts.")
        return entry, history

    # Buffer posts publicly to the TikTok / Instagram / YouTube channels connected there; the direct APIs
    # are only used for a platform that is not connected in Buffer.
    buffer_targets, asset_id = [], None
    if buffer.enabled():
        org = buffer.organization_id()
        buffer_targets = [c for c in buffer.channels(org) if c["service"] not in done_today]
        # YouTube last: it may have to wait for its 24 h limit, the others go out at PUBLISH_AT.
        buffer_targets.sort(key=lambda c: c["service"] == "youtube")
        if buffer_targets:
            asset_id = buffer.upload(video, org)
        log.info("Buffer channels: %s", ", ".join(f"{c['service']}:{c['name']}" for c in buffer_targets) or "none")
    covered = {c["service"] for c in buffer_targets} | done_today

    container = None
    if "instagram" in covered:
        pass
    elif instagram.enabled():
        new_token = instagram.refresh_token()
        if new_token:
            # Picked up by the workflow and stored back into the IG_ACCESS_TOKEN secret.
            (out / "ig_access_token").write_text(new_token)
        container = instagram.prepare(video, caption)
    else:
        log.warning("Instagram secrets missing: skipping Instagram")

    wait = seconds_until(config.PUBLISH_AT, config.TIMEZONE)
    if wait:
        log.info("Waiting %.0f s to publish at %s", wait, config.PUBLISH_AT)
        time.sleep(wait)

    failures = []
    for channel in buffer_targets:
        try:
            title = (data.get("cover") or {}).get("en") or data["hook"]["en"]  # YouTube Shorts title
            if channel["service"] == "youtube":
                publish_youtube(channel, caption, asset_id, title, history, entry)
            else:
                buffer.publish(channel, caption, asset_id, thumbnail_ms=thumbnail_ms, title=title)
            entry["posted"].append(f"{channel['service']}:buffer")
        except Exception as error:  # keep going with the other channels
            failures.append(f"{channel['service']} (buffer): {error}")
    if container:
        try:
            instagram.publish(container)
            entry["posted"].append("instagram")
        except Exception as error:  # keep going so TikTok still posts
            failures.append(f"instagram: {error}")
    if "tiktok" in covered:
        pass
    elif tiktok.enabled():
        try:
            result = tiktok.post(video, caption)
            entry["posted"].append(f"tiktok:{result['privacy']}")
            if result.get("refresh_token") and result["refresh_token"] != config.TIKTOK_REFRESH_TOKEN:
                # Picked up by the workflow and stored back into the repository secret.
                (out / "tiktok_refresh_token").write_text(result["refresh_token"])
        except Exception as error:
            failures.append(f"tiktok: {error}")
    else:
        log.warning("TikTok secrets missing: skipping TikTok")

    history.append(entry)
    save_history(history)
    if failures:
        raise RuntimeError("; ".join(failures))
    return entry, history


def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    try:
        entry, _ = run()
        log.info("Done: %s", entry)
    except Exception:
        log.exception("Run failed")
        sys.exit(1)


if __name__ == "__main__":
    main()
