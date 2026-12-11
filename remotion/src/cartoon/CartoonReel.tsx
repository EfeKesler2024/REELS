import React from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Line, ReelProps, Scene, clamp, easeBack, easeOut, plain, timeline } from "../lib";
import { ACTIONS, Action, CastMember, Character, HAIRS, OUTFITS } from "./character";
import { Burst, INK } from "./kit";
import { SETS, SetBack, SetFront, SetName, spots } from "./sets";

/* The daily 30 s reel in thumbnail-cartoon style. Same structure as before: hook, two beats,
 * the app moment (feature clip, then "FitnessTracker – Now on Google Play Store"), two beats. */

const fonts = `
@font-face { font-family: "Display"; src: url("${staticFile("fonts/InterDisplay-Black.otf")}"); font-weight: 900; }
@font-face { font-family: "Display"; src: url("${staticFile("fonts/InterDisplay-Bold.otf")}"); font-weight: 700; }
@font-face { font-family: "Body"; src: url("${staticFile("fonts/Inter-Medium.otf")}"); font-weight: 500; }`;

const YELLOW = "#ffd43b";
const hex = (c: string | undefined, d: string) => (/^#[0-9a-fA-F]{6}$/.test(c || "") ? (c as string) : d);
const pick = <T extends string>(v: string | undefined, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);

export function cleanScene(scene: Scene | null | undefined): { set: SetName; cast: CastMember[]; badge: string; score: string } {
  const cast = (scene?.cast || []).slice(0, 3).map((c) => ({
    action: pick<Action>(c.action, ACTIONS, "talk"), kit: hex(c.kit, "#2563eb"), kit2: hex(c.kit2, "#111827"),
    number: c.number ? String(c.number).slice(0, 2) : "", hair: pick(c.hair, HAIRS, "short"), outfit: pick(c.outfit, OUTFITS, "jersey"),
  }));
  if (!cast.length) cast.push({ action: "talk", kit: "#2563eb", kit2: "#111827", number: "", hair: "short", outfit: "jersey" });
  return { set: pick<SetName>(scene?.set, SETS, "stadium"), cast, badge: String(scene?.badge || "").slice(0, 12), score: String(scene?.score || "").slice(0, 12) };
}

/* ---------- text ---------- */
type Word = { w: string; hl: boolean };
function words(text: string): Word[] {
  const out: Word[] = [];
  String(text || "").split(/(\*[^*]+\*)/).filter(Boolean).forEach((part) => {
    const hl = part.startsWith("*") && part.endsWith("*");
    part.replace(/\*/g, "").split(/\s+/).filter(Boolean).forEach((w) => out.push({ w: w.toLocaleUpperCase("en"), hl }));
  });
  return out;
}
function fit(ws: Word[], maxSize: number, maxH: number, maxW = 960) {
  for (let size = maxSize; size > 44; size -= 4) {
    const cw = size * 0.66, space = size * 0.28;
    let lines = 1, x = 0, ok = true;
    for (const { w } of ws) {
      const width = w.length * cw;
      if (width > maxW) { ok = false; break; }
      if (x > 0 && x + space + width > maxW) { lines++; x = width; } else x += (x > 0 ? space : 0) + width;
    }
    if (ok && lines * size * 1.08 <= maxH) return size;
  }
  return 44;
}

const Headline: React.FC<{ text: string; t: number; top?: number; maxH?: number; maxSize?: number }> = ({ text, t, top = 120, maxH = 340, maxSize = 112 }) => {
  const ws = words(text);
  const size = fit(ws, maxSize, maxH);
  return (
    <div style={{ position: "absolute", left: 50, right: 50, top, height: maxH, display: "flex", alignItems: "center", justifyContent: "center", transform: "rotate(-2deg)" }}>
      <div style={{ textAlign: "center", font: `900 ${size}px Display, sans-serif`, lineHeight: 1.08, letterSpacing: -1 }}>
        {ws.map((w, i) => {
          const p = easeBack((t - 0.1 - i * 0.06) / 0.3);
          return (
            <span key={i} style={{ display: "inline-block", whiteSpace: "pre", color: w.hl ? YELLOW : "#fff", WebkitTextStroke: `${Math.round(size * 0.16)}px ${INK}`, paintOrder: "stroke fill",
              transform: `scale(${clamp(p, 0, 1.3)})` }}>{w.w + (i < ws.length - 1 ? " " : "")}</span>
          );
        })}
      </div>
    </div>
  );
};

const Subtitle: React.FC<{ text: string; t: number; top?: number }> = ({ text, t, top = 1712 }) => {
  const s = plain(text);
  const size = s.length > 70 ? 40 : s.length > 45 ? 46 : 52;
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top, textAlign: "center", font: `700 ${size}px Display, sans-serif`, lineHeight: 1.2, color: "#fff",
      WebkitTextStroke: `10px ${INK}`, paintOrder: "stroke fill", opacity: clamp((t - 0.3) / 0.25) }}>{s}</div>
  );
};

/* ---------- scene ---------- */
const StoryScene: React.FC<{ line: Line; dur: number; seed: number }> = ({ line, dur, seed }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const sc = cleanScene(line.scene);
  const sp = spots(sc.set, sc.cast.length);
  const allForward = sc.cast.every((c) => c.action === "run" || c.action === "kick");
  const facing = (i: number, n: number) => (allForward || n === 1 ? 1 : n === 2 ? (i === 0 ? 1 : -1) : i === 2 ? -1 : 1);
  const zoom = 1 + 0.06 * clamp(t / dur) + 0.12 * (1 - easeOut(t / 0.3));
  return (
    <AbsoluteFill>
      <svg viewBox="0 0 1080 1920" width={1080} height={1920}>
        <g transform={`translate(540 1300) scale(${zoom}) translate(-540 -1300)`}>
          <SetBack set={sc.set} t={t} score={sc.score} />
          {sc.cast.map((m, i) => {
            const p = sp[i] || sp[0];
            const x = sc.cast.length === 1 && m.action === "kick" ? 400 : p.x;
            return <Character key={i} m={m} t={t} x={x} y={p.y} s={p.s} facing={facing(i, sc.cast.length)} seed={seed + i} />;
          })}
          <SetFront set={sc.set} t={t} score={sc.score} />
        </g>
        {sc.badge ? <Burst x={880} y={720} s={0.85 * clamp(easeBack((t - 0.7) / 0.35), 0, 1.2)} text={sc.badge.toLocaleUpperCase("en")} /> : null}
      </svg>
      <Headline text={line.en} t={t} />
      <Subtitle text={line.tr} t={t} />
    </AbsoluteFill>
  );
};

/* ---------- app moment ---------- */
const AppMoment: React.FC<{ props: ReelProps; host: CastMember; BRAND_AT: number }> = ({ props, host, BRAND_AT }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const pop = easeBack((t - 0.2) / 0.45);
  const away = easeOut((t - BRAND_AT) / 0.3);
  const b = t - BRAND_AT;
  const clipFrom = Math.round(0.6 * fps), clipTo = Math.round(BRAND_AT * fps);
  const SW = 580, SH = 1136, SX = 250, SY = 290; // big and straight so the app screen is readable
  return (
    <AbsoluteFill>
      <svg viewBox="0 0 1080 1920" width={1080} height={1920}>
        <SetBack set="living_room" t={t} />
        <rect width={1080} height={1920} fill="#000" opacity={0.35} />
        {b > 0 ? <Character m={{ ...host, action: "cheer" }} t={b} x={540} y={1900} s={0.5} facing={1} seed={9} /> : null}
      </svg>
      {b < 0.3 ? (
        <>
          <div style={{ position: "absolute", left: SX - 22, top: SY - 22, width: SW + 44, height: SH + 44, borderRadius: 70, background: "#111827", border: `14px solid ${INK}`,
            boxShadow: `16px 16px 0 ${INK}`, boxSizing: "border-box", transform: `translateY(${(1 - clamp(pop, 0, 2)) * 1400 + away * 1700}px)` }} />
          <div style={{ position: "absolute", left: SX, top: SY, width: SW, height: SH, borderRadius: 26, overflow: "hidden", background: "#000",
            transform: `translateY(${(1 - clamp(pop, 0, 2)) * 1400 + away * 1700}px)` }}>
            {props.app_clip ? (
              <Sequence from={clipFrom} durationInFrames={clipTo - clipFrom} layout="none">
                <OffthreadVideo src={staticFile(props.app_clip)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </Sequence>
            ) : null}
          </div>
          <div style={{ position: "absolute", left: 50, right: 50, top: SY + SH + 44, textAlign: "center", opacity: clamp((t - 0.7) / 0.3) * (1 - away) }}>
            <div style={{ font: "900 46px Display", color: YELLOW, WebkitTextStroke: `10px ${INK}`, paintOrder: "stroke fill", lineHeight: 1.1, textTransform: "uppercase" }}>{props.feature_title.en}</div>
            <div style={{ font: "700 36px Display", color: "#fff", WebkitTextStroke: `8px ${INK}`, paintOrder: "stroke fill", marginTop: 6 }}>{props.feature_title.tr}</div>
          </div>
        </>
      ) : null}
      {b > 0 ? (
        <div style={{ position: "absolute", left: 80, right: 80, top: 470, padding: "60px 30px 56px", background: "#fff", border: `12px solid ${INK}`, borderRadius: 56,
          boxShadow: `18px 18px 0 ${INK}`, display: "flex", flexDirection: "column", alignItems: "center", transform: `scale(${clamp(easeBack(b / 0.4), 0, 1.2)}) rotate(-2deg)` }}>
          {props.logo ? <Img src={staticFile(props.logo)} style={{ width: 200, height: 200, borderRadius: 44, border: `8px solid ${INK}`, objectFit: "cover" }} /> : null}
          <div style={{ font: "900 100px Display", color: INK, letterSpacing: -3, marginTop: 30, whiteSpace: "nowrap" }}>{props.app_name}</div>
          <div style={{ marginTop: 34, display: "inline-flex", alignItems: "center", gap: 20, background: YELLOW, border: `8px solid ${INK}`, borderRadius: 999, padding: "24px 44px",
            font: "900 50px Display", color: INK, opacity: clamp((b - 0.2) / 0.2), transform: `translateY(${(1 - easeOut((b - 0.2) / 0.3)) * 60}px)` }}>
            <div style={{ width: 0, height: 0, borderTop: "24px solid transparent", borderBottom: "24px solid transparent", borderLeft: `38px solid ${INK}` }} />
            <div style={{ whiteSpace: "nowrap" }}>{props.store.en}</div>
          </div>
          <div style={{ marginTop: 26, font: "700 44px Display", color: INK, opacity: clamp((b - 0.4) / 0.25) }}>{props.store.tr}</div>
        </div>
      ) : null}
      {b < 0.3 ? <Headline text={props.bridge.en} t={t} top={40} maxH={220} maxSize={66} /> : null}
      <Subtitle text={b < 0 ? props.bridge.tr : ""} t={t} />
    </AbsoluteFill>
  );
};

/* ---------- reel ---------- */
const Flash: React.FC = () => {
  const frame = useCurrentFrame();
  return <AbsoluteFill style={{ background: "#fff", opacity: 0.55 * clamp(1 - frame / 4) }} />;
};

export const CartoonReel: React.FC<ReelProps> = (props) => {
  const { fps, durationInFrames } = useVideoConfig();
  const lines: Record<string, Line> = { hook: props.hook, beat0: props.beats[0], beat1: props.beats[1], beat2: props.beats[2], beat3: props.beats[3] };
  const host = cleanScene(props.hook.scene).cast[0];
  const tl = timeline(props.app_clip_seconds);
  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      <style>{fonts}</style>
      {tl.slots.map((s, i) => (
        <Sequence key={s.id} from={Math.round(s.start * fps)} durationInFrames={Math.round((s.end - s.start) * fps)}>
          {s.id === "app" ? <AppMoment props={props} host={host} BRAND_AT={tl.brandAt} /> : <StoryScene line={lines[s.id]} dur={s.end - s.start} seed={i * 3} />}
          {i > 0 ? <Flash /> : null}
        </Sequence>
      ))}
      {props.music ? (
        <Audio src={staticFile(props.music)} startFrom={Math.round(props.music_offset * fps)}
          volume={(f) => 0.9 * clamp(f / (0.4 * fps)) * clamp((durationInFrames - f) / (1.8 * fps))} />
      ) : null}
    </AbsoluteFill>
  );
};
