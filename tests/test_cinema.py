import json
import unittest

from bot import cinema


def sample(fmt="coach"):
    app = {
        "coach": {"npc": "npc04-kettlebell-woman", "question": "Kaç gram protein?", "answer": "Kilogram başına 1,6–2,2 g."},
        "meal": {"npc": "npc04-kettlebell-woman", "meal": "Tavuk, pilav", "kcal": 520, "protein": 40, "carbs": 55, "fat": 14},
        "program": {"npc": "npc04-kettlebell-woman", "plan_title": "Kas kazanma", "plan_meta": "4 gün",
                    "days": [{"title": "Üst vücut", "detail": "6 hareket"}] * 4},
    }[fmt]
    shot = lambda npc: {"en": "Line", "tr": "Satır", "npc": npc}
    return {"style": "cinema", "date": "2026-12-15", "topic": "t", "format": fmt,
            "hook": shot("npc08-dumbbell-smile-man"), "beats": [shot("npc13-mealprep-eat-man"), shot("npc13-mealprep-eat-man"), shot("nope")],
            "payoff": shot("npc16-cooking-woman"), "cta": {"en": "You?", "tr": "Sen?"}, "app": app,
            "caption_en": "c", "caption_tr": "c", "hashtags": ["fitness"]}


class CinemaTest(unittest.TestCase):
    def test_every_shot_uses_a_different_known_npc(self):
        d = cinema.validate(sample())
        ids = [d["hook"]["npc"], *[b["npc"] for b in d["beats"]], d["payoff"]["npc"], d["app"]["npc"]]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertTrue(set(ids) <= set(cinema.npc_ids()))
        self.assertEqual(d["feature"], "ai_coach")

    def test_formats(self):
        self.assertEqual(cinema.validate(sample("meal"))["app"]["kcal"], 520)
        self.assertEqual(len(cinema.validate(sample("program"))["app"]["days"]), 4)
        bad = sample("meal"); bad["app"]["kcal"] = "lots"
        with self.assertRaises(ValueError):
            cinema.validate(bad)

    def test_new_formats_and_rotation(self):
        d = sample("coach")
        d.update(format="meal_log", app={"npc": "npc04-kettlebell-woman", "meals": [{"name": "Kahvaltı", "items": "Yumurta", "kcal": 400}] * 3})
        self.assertEqual(cinema.validate(d)["feature"], "meal_log")
        d.update(format="workout_log", app={"npc": "npc04-kettlebell-woman", "exercises": [{"name": "Squat", "sets": "4x8"}] * 4})
        self.assertEqual(len(cinema.validate(d)["app"]["exercises"]), 4)
        d.update(format="stats", app={"npc": "npc04-kettlebell-woman"})
        self.assertEqual(cinema.validate(d)["feature"], "stats")
        formats = [cinema.format_for([None] * n) for n in range(9)]
        self.assertEqual(formats.count("coach"), 2)
        self.assertEqual(set(formats), set(cinema.FORMATS))

    def test_posters_never_in_the_phone(self):
        d = sample()
        d["app"]["npc"] = "npc43-poster-hiit"
        d["hook"]["npc"] = "npc43-poster-hiit"
        v = cinema.validate(d)
        self.assertTrue(v["hook"]["poster"])
        self.assertNotIn(v["app"]["npc"], cinema.poster_ids())

    def test_layers_exist_for_every_npc(self):
        for n in cinema.npc_ids():
            self.assertTrue((cinema.NPC_DIR / "layers" / f"{n}-fg.webp").exists(), n)
            self.assertTrue((cinema.NPC_DIR / "layers" / f"{n}-bg.jpg").exists(), n)

    def test_spec_and_length(self):
        spec = cinema.build_spec(cinema.validate(sample()))
        self.assertEqual(spec["store"]["en"], "Now on Google Play Store")
        self.assertAlmostEqual(cinema.video_length(3), 15.8, places=1)
        json.dumps(spec)


if __name__ == "__main__":
    unittest.main()


class SeasonalNpcTest(unittest.TestCase):
    def test_christmas_set_only_inside_its_window(self):
        from bot import cinema
        xmas = cinema.npc_ids("2026-12-24")
        self.assertTrue(xmas and all("xmas" in n for n in xmas))
        normal = cinema.npc_ids("2026-12-26")
        self.assertFalse(any("xmas" in n for n in normal))
        self.assertIn("npc01-barbell-man", normal)
        self.assertEqual(cinema.npc_ids("2026-12-22"), normal)
