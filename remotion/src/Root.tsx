import React from "react";
import { Composition } from "remotion";
import { Reel } from "./Reel";
import { FPS, H, ReelProps, TOTAL, W } from "./lib";

// Example props for the Remotion Studio preview; the bot passes real ones with --props.
const sample: ReelProps = {
  palette: "ocean",
  topic: "Last-minute final winner",
  hook: { en: "*89th minute.* Final. One shot.", tr: "89. dakika. Final. Tek şut.", visual: { type: "football", skin: "dark", kit: "#1d4ed8", kit2: "#ffffff", number: "9" } },
  beats: [
    { en: "The goal came in the *89th minute*", tr: "Gol 89. dakikada geldi", visual: { type: "timer", minutes: 89, label: "minute of the goal" } },
    { en: "Blue City *2–1* Red United", tr: "Blue City 2–1 Red United", visual: { type: "scoreboard", left: "Blue City", right: "Red United", left_score: 2, right_score: 1, note: "FINAL" } },
    { en: "He sprinted *the full length* to celebrate", tr: "Kutlamak için sahayı boydan boya koştu", visual: { type: "runner", ground: "pitch", finish: false, skin: "dark", kit: "#1d4ed8", kit2: "#ffffff", number: "9" } },
    { en: "Blue City are *champions*", tr: "Blue City şampiyon oldu", visual: { type: "trophy", skin: "dark", kit: "#1d4ed8", kit2: "#ffffff", number: "9" } },
  ],
  bridge: { en: "Pros track every sprint. I track mine with FitnessTracker.", tr: "Profesyoneller her sprinti takip eder. Ben de FitnessTracker ile takip ediyorum." },
  feature_title: { en: "Your AI coach answers in seconds", tr: "AI koçun saniyeler içinde cevaplıyor" },
  app_name: "FitnessTracker",
  store: { en: "Now on Google Play Store", tr: "Şimdi Google Play Store'da" },
  app_clip: "app/ai_coach.mp4",
  logo: "app/logo.png",
  music: null,
  music_offset: 40,
};

export const Root: React.FC = () => (
  <Composition id="Reel" component={Reel as unknown as React.FC<Record<string, unknown>>} durationInFrames={TOTAL * FPS} fps={FPS} width={W} height={H}
    defaultProps={sample as unknown as Record<string, unknown>} />
);
