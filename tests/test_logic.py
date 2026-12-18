import datetime as dt
import json
import unittest
from unittest import mock
from zoneinfo import ZoneInfo

from bot import config, instagram, main, script, tiktok, trends


class Resp:
    def __init__(self, body, status=200, text=""):
        self.body, self.status_code, self.text = body, status, text or json.dumps(body)

    def json(self):
        return self.body


SCRIPT = {
    "topic": "T", "hook": {"en": "h", "tr": "h"},
    "beats": [{"en": str(i), "tr": str(i)} for i in range(4)],
    "bridge": {"en": "b", "tr": "b"}, "feature": "stats",
    "caption_en": "Hello?", "caption_tr": "Merhaba?",
    "hashtags": ["#fitness", "running man", "sport", "gym", "run"],
}


class TrendTests(unittest.TestCase):
    def test_collect_skips_failing_regions_and_sorts(self):
        def get(url, params, timeout):
            if params["regionCode"] == "XX":
                return Resp({}, 400)
            return Resp({"items": [{"snippet": {"title": f"{params['regionCode']} final", "channelTitle": "c"},
                                    "statistics": {"viewCount": "5" if params["regionCode"] == "US" else "9"}}]})
        session = mock.Mock(get=get)
        items = trends.collect(["US", "XX", "BR"], "key", session)
        self.assertEqual([i["region"] for i in items], ["US", "BR"])
        self.assertTrue(trends.digest(items).startswith("[BR] BR final"))

    def test_no_key_returns_empty(self):
        with mock.patch.object(config, "YOUTUBE_API_KEY", None):
            self.assertEqual(trends.collect(["US"]), [])


class ScriptTests(unittest.TestCase):
    def test_parses_responses_api_output(self):
        body = {"output": [{"type": "reasoning"}, {"type": "message", "content": [
            {"type": "output_text", "text": json.dumps(SCRIPT)}]}]}
        session = mock.Mock(post=mock.Mock(return_value=Resp(body)))
        with mock.patch.object(config, "OPENAI_API_KEY", "k"):
            data = script.generate("digest", ["old"], "program", session)
        self.assertEqual(data["feature"], "program")
        sent = session.post.call_args.kwargs["json"]
        self.assertIn("old", sent["input"])
        self.assertIn(config.FEATURES["program"]["en"], sent["input"])
        self.assertTrue(sent["text"]["format"]["strict"])

    def test_caption_has_both_languages_and_clean_tags(self):
        text = script.caption(SCRIPT)
        self.assertIn("Hello?", text)
        self.assertIn("Merhaba?", text)
        self.assertIn(config.FEATURES["stats"]["en"], text)
        self.assertIn("#fitness #runningman", text)
        self.assertLessEqual(len(text), 2200)

    def test_ai_features_come_twice_as_often(self):
        available = set(config.FEATURES)
        history, shown = [], []
        for _ in range(18):
            feature = script.pick_feature(history, available)
            shown.append(feature)
            history.append({"feature": feature})
        self.assertEqual(shown[:9], config.FEATURE_CYCLE)
        for f in ("ai_coach", "calorie_photo", "program"):
            self.assertEqual(shown.count(f), 4)
        for f in ("meal_log", "workout_log", "stats"):
            self.assertEqual(shown.count(f), 2)
        self.assertTrue(all(a != b for a, b in zip(shown, shown[1:])))
        # Features without a clip are skipped.
        self.assertEqual(script.pick_feature([], {"stats"}), "stats")


class TodayFileTests(unittest.TestCase):
    def test_uses_todays_file_only(self):
        import tempfile, pathlib
        with tempfile.TemporaryDirectory() as tmp:
            path = pathlib.Path(tmp) / "today.json"
            path.write_text(json.dumps(dict(SCRIPT, date="2026-12-11")), encoding="utf-8")
            self.assertEqual(main.load_today_script("2026-12-11", path)["topic"], "T")
            self.assertIsNone(main.load_today_script("2026-12-12", path))
            self.assertIsNone(main.load_today_script("2026-12-11", pathlib.Path(tmp) / "none.json"))

    def test_incomplete_file_is_rejected(self):
        broken = dict(SCRIPT)
        del broken["bridge"]
        with self.assertRaises(ValueError):
            script.validate(broken)


class ScheduleTests(unittest.TestCase):
    tz = ZoneInfo("Europe/Istanbul")

    def test_waits_until_six(self):
        now = dt.datetime(2026, 12, 11, 17, 41, tzinfo=self.tz)
        self.assertEqual(main.seconds_until("18:00", "Europe/Istanbul", now), 19 * 60)

    def test_late_or_manual_runs_post_now(self):
        late = dt.datetime(2026, 12, 11, 18, 5, tzinfo=self.tz)
        early = dt.datetime(2026, 12, 11, 9, 0, tzinfo=self.tz)
        self.assertEqual(main.seconds_until("18:00", "Europe/Istanbul", late), 0)
        self.assertEqual(main.seconds_until("18:00", "Europe/Istanbul", early), 0)
        self.assertEqual(main.seconds_until("now", "Europe/Istanbul", early), 0)


class InstagramTests(unittest.TestCase):
    def test_resumable_upload_then_publish(self):
        calls = []

        def post(url, **kw):
            calls.append(url)
            if url.endswith("/media"):
                return Resp({"id": "C1", "uri": "https://rupload.facebook.com/ig-api-upload/v23.0/C1"})
            if "rupload" in url:
                self.assertEqual(kw["headers"]["offset"], "0")
                self.assertEqual(kw["headers"]["file_size"], "4")
                return Resp({"success": True})
            return Resp({"id": "M1"})
        statuses = iter([Resp({"status_code": "IN_PROGRESS"}), Resp({"status_code": "FINISHED"})])
        session = mock.Mock(post=post, get=lambda *a, **k: next(statuses))
        with mock.patch.object(config, "IG_USER_ID", "U"), mock.patch.object(config, "IG_ACCESS_TOKEN", "T"), \
                mock.patch("builtins.open"), mock.patch("pathlib.Path.read_bytes", return_value=b"abcd"):
            container = instagram.prepare("v.mp4", "cap", session, poll_seconds=0)
            self.assertEqual(instagram.publish(container, session), "M1")
        self.assertTrue(calls[-1].endswith("U/media_publish"))


class InstagramLoginTests(unittest.TestCase):
    def test_refresh_and_lookup_user(self):
        def get(url, params=None, timeout=None):
            if url.endswith("refresh_access_token"):
                return Resp({"access_token": "NEW", "expires_in": 5184000})
            return Resp({"user_id": "1789", "username": "fitnesstracker"})
        session = mock.Mock(get=get)
        with mock.patch.multiple(config, IG_GRAPH_HOST="graph.instagram.com", IG_ACCESS_TOKEN="OLD", IG_USER_ID=None):
            self.assertEqual(instagram.refresh_token(session), "NEW")
            self.assertEqual(config.IG_ACCESS_TOKEN, "NEW")
            self.assertEqual(instagram.user_id(session), "1789")


class TikTokTests(unittest.TestCase):
    def test_unaudited_app_falls_back_to_private(self):
        inits = []

        def post(url, **kw):
            if url.endswith("oauth/token/"):
                return Resp({"access_token": "A", "refresh_token": "R2"})
            if "creator_info" in url:
                return Resp({"data": {"privacy_level_options": ["PUBLIC_TO_EVERYONE", "SELF_ONLY"]},
                             "error": {"code": "ok"}})
            if "video/init" in url:
                inits.append(kw["json"]["post_info"]["privacy_level"])
                self.assertTrue(kw["json"]["post_info"]["brand_organic_toggle"])
                if len(inits) == 1:
                    return Resp({"error": {"code": "unaudited_client_can_only_post_to_private_accounts"}}, 403)
                return Resp({"data": {"publish_id": "P", "upload_url": "https://up"}, "error": {"code": "ok"}})
            return Resp({"data": {"status": "PUBLISH_COMPLETE"}, "error": {"code": "ok"}})
        session = mock.Mock(post=post, put=mock.Mock(return_value=Resp({}, 201)))
        with mock.patch.multiple(config, TIKTOK_CLIENT_KEY="k", TIKTOK_CLIENT_SECRET="s",
                                 TIKTOK_REFRESH_TOKEN="R1", TIKTOK_PRIVACY="PUBLIC_TO_EVERYONE"), \
                mock.patch("pathlib.Path.read_bytes", return_value=b"x" * 10):
            result = tiktok.post("v.mp4", "cap", session, poll_seconds=0)
        self.assertEqual(inits, ["PUBLIC_TO_EVERYONE", "SELF_ONLY"])
        self.assertEqual(result["privacy"], "SELF_ONLY")
        self.assertEqual(result["refresh_token"], "R2")
        headers = session.put.call_args.kwargs["headers"]
        self.assertEqual(headers["Content-Range"], "bytes 0-9/10")


if __name__ == "__main__":
    unittest.main()



class MusicTests(unittest.TestCase):
    def test_offset_skips_intro_but_fills_the_video(self):
        from bot import render
        self.assertEqual(render.music_offset(180, 30, 40), 40)   # long track: start at 0:40
        self.assertEqual(render.music_offset(50, 30, 40), 20)    # short track: latest start that still fills 30 s
        self.assertEqual(render.music_offset(20, 30, 40), 0)     # shorter than the video: from the start (loops)
        self.assertEqual(render.music_offset(0, 30, 40), 0)      # unknown length


class SpecTests(unittest.TestCase):
    def test_spec_cleans_cartoon_scenes(self):
        from bot import render
        hook_scene = {"set": "court", "score": "101 - 99", "badge": "BUZZER BEATER!!",
                      "cast": [{"action": "shoot", "kit": "#ff0000", "kit2": "#000000", "number": "23", "hair": "cap", "outfit": "jersey"}]}
        bad_scene = {"set": "moon", "cast": [{"action": "fly", "kit": "red", "hair": "mohawk", "outfit": "cape"}] * 5}
        data = dict(SCRIPT, hook={"en": "h", "tr": "h", "scene": hook_scene},
                    beats=[{"en": "a", "tr": "a", "scene": bad_scene}] + SCRIPT["beats"][1:])
        clip = config.APP_CLIPS / "stats.mp4"
        spec = render.build_spec(data, today=dt.date(2026, 12, 11), clip=clip, music=None, offset=0)
        hook = spec["hook"]["scene"]
        self.assertEqual((hook["set"], hook["cast"][0]["action"], hook["score"]), ("court", "shoot", "101 - 99"))
        self.assertEqual(hook["badge"], "BUZZER BEATE")  # capped at 12 characters
        bad = spec["beats"][0]["scene"]
        self.assertEqual(bad["set"], "stadium")
        self.assertEqual(len(bad["cast"]), 3)
        self.assertEqual((bad["cast"][0]["action"], bad["cast"][0]["kit"], bad["cast"][0]["hair"], bad["cast"][0]["outfit"]),
                         ("talk", "#2563eb", "short", "jersey"))
        self.assertEqual(spec["beats"][1]["scene"]["cast"][0]["action"], "talk")  # missing scene -> default

        self.assertIn(spec["palette"], render.PALETTES)
        self.assertEqual(spec["feature_title"], config.FEATURES["stats"])
        self.assertEqual(spec["app_clip"], "app/stats.mp4")
        self.assertIsNone(spec["music"])

    def test_longer_feature_clip_extends_the_video(self):
        from bot import render
        self.assertEqual(render.video_length(3.2), 16)
        self.assertAlmostEqual(render.video_length(6.8), 19.5)

class BufferTest(unittest.TestCase):
    def test_upload_then_share_now_on_each_channel(self):
        import base64, tempfile
        from bot import buffer
        calls = []

        class Resp:
            def __init__(self, status, body):
                self.status_code, self._body, self.text = status, body, str(body)
            def json(self):
                return self._body

        class Session:
            def post(self, url, json=None, data=None, headers=None, timeout=None):
                calls.append((url, json, headers))
                if url == buffer.UPLOADS:
                    return Resp(201, {"id": "asset1", "status": "ready"})
                q = json["query"]
                if "organizations" in q:
                    return Resp(200, {"data": {"account": {"organizations": [{"id": "org1", "name": "x"}]}}})
                if "channels" in q:
                    return Resp(200, {"data": {"channels": [
                        {"id": "c1", "service": "tiktok", "name": "fitnesstrackerree", "isDisconnected": False},
                        {"id": "c2", "service": "linkedin", "name": "x", "isDisconnected": False},
                        {"id": "c3", "service": "instagram", "name": "ig", "isDisconnected": True}]}})
                return Resp(200, {"data": {"createPost": {"__typename": "PostActionSuccess", "post": {"id": "p1"}}}})

        s = Session()
        with mock.patch.object(config, "BUFFER_API_KEY", "k"):
            org = buffer.organization_id(session=s)
            chans = buffer.channels(org, session=s)
            self.assertEqual([c["id"] for c in chans], ["c1"])  # only connected TikTok/Instagram
            with tempfile.NamedTemporaryFile(suffix=".mp4") as f:
                f.write(b"video")
                f.flush()
                asset = buffer.upload(f.name, org, session=s)
            self.assertEqual(asset, "asset1")
            up = [c for c in calls if c[0] == buffer.UPLOADS][0][2]
            self.assertEqual(up["Upload-Length"], "5")
            self.assertIn("organizationId " + base64.b64encode(b"org1").decode(), up["Upload-Metadata"])
            self.assertEqual(buffer.publish(chans[0], "caption", asset, session=s), "p1")
            inp = calls[-1][1]["variables"]["input"]
            self.assertEqual((inp["mode"], inp["schedulingType"], inp["assets"]), ("shareNow", "automatic", [{"video": {"id": "asset1"}}]))
            self.assertEqual(inp["metadata"], {"tiktok": {"isBrandOrganic": True}})
            ig = buffer.post_input({"id": "c3", "service": "instagram", "name": "ig"}, "t", "a")
            self.assertEqual(ig["metadata"]["instagram"], {"type": "reel", "shouldShareToFeed": True})


class CoverTest(unittest.TestCase):
    def test_cover_text_and_highlight(self):
        from bot import cover
        self.assertEqual(cover.cover_text({"hook": {"en": "A *b*", "tr": "x"}}), ("A *b*", "x"))
        self.assertEqual(cover.cover_text({"hook": {"en": "h", "tr": "t"}, "cover": {"en": "C", "tr": "K"}}), ("C", "K"))
        self.assertEqual(cover._words("Could *you* run"), [("COULD", False), ("YOU", True), ("RUN", False)])
        self.assertEqual(cover._words("no stars")[-1], ("STARS", True))

    def test_thumbnail_offset_in_post(self):
        from bot import buffer
        video = buffer.post_input({"id": "c", "service": "tiktok"}, "t", "a", 50)["assets"][0]["video"]
        self.assertEqual(video["metadata"], {"thumbnailOffset": 50})
        self.assertNotIn("metadata", buffer.post_input({"id": "c", "service": "tiktok"}, "t", "a")["assets"][0]["video"])


class YoutubeShortsTest(unittest.TestCase):
    def test_title_and_metadata(self):
        from bot import buffer
        t = buffer.youtube_title("How much *protein* do you need?")
        self.assertEqual(t, "How much protein do you need? #Shorts")
        self.assertLessEqual(len(buffer.youtube_title("x " * 80)), 100)
        p = buffer.post_input({"id": "c1", "service": "youtube"}, "caption", "a1", thumbnail_ms=100, title="Hi")
        self.assertEqual(p["metadata"]["youtube"]["title"], "Hi #Shorts")
        self.assertEqual(p["metadata"]["youtube"]["categoryId"], "26")
        self.assertNotIn("metadata", p["assets"][0]["video"])


class BufferNoDoublePostTest(unittest.TestCase):
    def test_timeout_is_not_retried(self):
        from bot import buffer
        calls = []

        def fake_gql(*a, **k):
            calls.append(1)
            return {"createPost": {"__typename": "MutationError", "message": "Buffer error: The operation was aborted due to timeout"}}

        orig = buffer.gql
        buffer.gql = fake_gql
        try:
            self.assertIsNone(buffer.publish({"id": "c", "service": "tiktok", "name": "t"}, "x", "a", pause=0))
        finally:
            buffer.gql = orig
        self.assertEqual(len(calls), 1)


class YoutubeDailyLimitTest(unittest.TestCase):
    def _run(self, results, history):
        import datetime as dt
        from bot import main, buffer
        sleeps, posts = [], []
        now = lambda: dt.datetime(2026, 12, 19, 15, 0, 0, tzinfo=dt.timezone.utc)
        with mock.patch.object(buffer, "publish", side_effect=lambda *a, **k: posts.append(1) or f"p{len(posts)}"), \
             mock.patch.object(buffer, "post_result", side_effect=results):
            entry = {}
            try:
                main.publish_youtube({"service": "youtube"}, "c", "a", "t", history, entry, sleep=sleeps.append, now=now)
                err = None
            except RuntimeError as e:
                err = str(e)
        return sleeps, posts, entry, err

    def test_waits_for_24h_since_last_post(self):
        sleeps, posts, entry, err = self._run([("sent", "2026-12-19T15:00:40Z", None)],
                                              [{"youtube_at": "2026-12-18T15:00:05Z"}])
        self.assertEqual(sleeps, [35.0]); self.assertEqual(entry["youtube_at"], "2026-12-19T15:00:40Z"); self.assertIsNone(err)

    def test_daily_limit_retries_once_after_an_hour(self):
        lim = "The daily posting limit for this channel has been reached!"
        sleeps, posts, entry, err = self._run([("error", None, lim), ("sent", "2026-12-19T16:00:10Z", None)], [])
        self.assertEqual((sleeps, len(posts), err), ([3600], 2, None))
        sleeps, posts, entry, err = self._run([("error", None, lim), ("error", None, lim)], [])
        self.assertEqual(len(posts), 2); self.assertIn("daily posting limit", err); self.assertNotIn("youtube_at", entry)
