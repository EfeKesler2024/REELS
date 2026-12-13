import { Easing, interpolate } from "remotion";

export const W = 1080;
export const H = 1920;
export const FPS = 30;
export const TOTAL = 16;

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
export const easeBack = (x: number) => {
  x = clamp(x);
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const prog = (t: number, from: number, to: number) =>
  interpolate(t, [from, to], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });

export function mix<T extends Record<string, number>>(a: T, b: T, p: number): T {
  const out: Record<string, number> = {};
  for (const k in a) out[k] = lerp(a[k], b[k], p);
  return out as T;
}

export const seeded = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

export const shade = (hex: string, f: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(clamp(v * f, 0, 255)));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
};
export const safeColor = (c: string | undefined, d: string) => (/^#[0-9a-fA-F]{6}$/.test(c || "") ? (c as string) : d);
export const plain = (s: string) => String(s || "").replace(/\*/g, "");

export const PALETTES: Record<string, { bg1: string; bg2: string; accent: string; accent2: string }> = {
  volt: { bg1: "#0b0f14", bg2: "#12241a", accent: "#c6ff00", accent2: "#00e5ff" },
  ocean: { bg1: "#06142e", bg2: "#0b3a5b", accent: "#38bdf8", accent2: "#a78bfa" },
  sunset: { bg1: "#16070f", bg2: "#3b0f1f", accent: "#ff6b35", accent2: "#ffd166" },
  neon: { bg1: "#0d0221", bg2: "#2a0845", accent: "#ff2a6d", accent2: "#05d9e8" },
  gold: { bg1: "#0a0a0a", bg2: "#1f1a0a", accent: "#f5c518", accent2: "#ffffff" },
};

export const SUB = "#ffe14d";

export type CastSpec = { action: string; kit: string; kit2: string; number?: string; hair: string; outfit: string };
export type Scene = { set: string; cast: CastSpec[]; badge?: string; score?: string };
export type Line = { en: string; tr: string; scene?: Scene | null };
export type ReelProps = {
  palette: string;
  topic: string;
  hook: Line;
  beats: Line[];
  bridge: { en: string; tr: string };
  feature_title: { en: string; tr: string };
  app_name: string;
  store: { en: string; tr: string };
  app_clip: string | null; // path under the public dir, e.g. "app/ai_coach.mp4"
  logo: string | null; // e.g. "app/logo.png"
  music: string | null; // e.g. "music/track.mp3"
  music_offset: number; // seconds into the track
  app_clip_seconds?: number; // length of the feature clip
};

// Timeline (seconds): every story scene is SCENE (2 s) long so the reel moves fast; the ad sits in
// the middle unchanged (feature clip, then the store card) and the video ends on the story. The app
// moment grows when the feature clip is longer than 3.3 s (e.g. the full program-builder flow).
export const SCENE = 2;
export function timeline(clipSeconds?: number) {
  const brandAt = Math.max(3.9, 0.6 + (clipSeconds || 3.2));
  const app = brandAt + 2.1;
  const a = 3 * SCENE, b = a + app;
  const slots = [
    { id: "hook", start: 0, end: SCENE },
    { id: "beat0", start: SCENE, end: 2 * SCENE },
    { id: "beat1", start: 2 * SCENE, end: a },
    { id: "app", start: a, end: b },
    { id: "beat2", start: b, end: b + SCENE },
    { id: "beat3", start: b + SCENE, end: b + 2 * SCENE },
  ];
  return { slots, brandAt, total: b + 2 * SCENE };
}
export const SLOTS = timeline().slots;
export const BRAND_AT = timeline().brandAt;
