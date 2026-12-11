import React from "react";
import { Composition } from "remotion";
import { CartoonReel } from "./cartoon/CartoonReel";
import { FPS, H, ReelProps, TOTAL, W, timeline } from "./lib";

// Example props for previews; the bot passes real ones with --props.
const blue = { kit: "#1d4ed8", kit2: "#ffffff", hair: "short", outfit: "jersey" };
const red = { kit: "#dc2626", kit2: "#111827", hair: "curly", outfit: "jersey" };
const sample: ReelProps = {
  palette: "ocean",
  topic: "Last-minute final winner",
  hook: { en: "*89th minute.* Final. One shot.", tr: "89. dakika. Final. Tek şut.",
    scene: { set: "stadium", cast: [{ ...blue, action: "kick", number: "9" }], score: "1 - 1" } },
  beats: [
    { en: "The whole stadium *froze*", tr: "Bütün stadyum donup kaldı",
      scene: { set: "living_room", cast: [{ action: "shocked", kit: "#f97316", kit2: "#1f2937", hair: "long", outfit: "hoodie" }, { action: "shocked", kit: "#22c55e", kit2: "#1f2937", hair: "cap", outfit: "hoodie" }], score: "1 - 1" } },
    { en: "Blue City *2–1* Red United", tr: "Blue City 2–1 Red United",
      scene: { set: "stadium", cast: [{ ...blue, action: "celebrate", number: "9" }, { ...red, action: "sad", number: "4" }], score: "2 - 1", badge: "89'" } },
    { en: "His coach: *\"We never stopped believing\"*", tr: "Hocası: \"İnanmayı hiç bırakmadık\"",
      scene: { set: "press", cast: [{ action: "mic", kit: "#111827", kit2: "#dc2626", hair: "short", outfit: "suit" }] } },
    { en: "Blue City are *champions*", tr: "Blue City şampiyon oldu",
      scene: { set: "podium", cast: [{ ...blue, action: "trophy", number: "9" }, { ...blue, action: "cheer", number: "7", hair: "bun" }, { ...blue, action: "clap", number: "5", hair: "headband" }] } },
  ],
  bridge: { en: "Pros track *every sprint.* I track mine too.", tr: "Profesyoneller her sprinti takip eder. Ben de takip ediyorum." },
  feature_title: { en: "Your AI coach answers in seconds", tr: "AI koçun saniyeler içinde cevaplıyor" },
  app_name: "FitnessTracker",
  store: { en: "Now on Google Play Store", tr: "Şimdi Google Play Store'da" },
  app_clip: "app/ai_coach.mp4",
  logo: "app/logo.png",
  music: null,
  music_offset: 40,
};

export const Root: React.FC = () => (
  <Composition id="Reel" component={CartoonReel as unknown as React.FC<Record<string, unknown>>} durationInFrames={TOTAL * FPS} fps={FPS} width={W} height={H}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.round(timeline((props as unknown as ReelProps).app_clip_seconds).total * FPS) })}
    defaultProps={sample as unknown as Record<string, unknown>} />
);
