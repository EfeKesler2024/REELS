import React from "react";
import { AbsoluteFill, Audio, OffthreadVideo, Img, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { SCENES } from "./Scenes";
import { VISUALS } from "./Visuals";
import { BRAND_AT, H, Line, PALETTES, ReelProps, SCREEN, SLOTS, SUB, TOTAL, W, clamp, easeBack, easeOut, plain } from "./lib";

const fonts = `
@font-face { font-family: "Display"; src: url("${staticFile("fonts/InterDisplay-Black.otf")}"); font-weight: 900; }
@font-face { font-family: "Display"; src: url("${staticFile("fonts/InterDisplay-Bold.otf")}"); font-weight: 700; }
@font-face { font-family: "Body"; src: url("${staticFile("fonts/Inter-Medium.otf")}"); font-weight: 500; }`;

/* ---------- text ---------- */
type Word = { w: string; hl: boolean };
function words(text: string): Word[] {
  const out: Word[] = [];
  String(text || "").split(/(\*[^*]+\*)/).filter(Boolean).forEach((part) => {
    const hl = part.startsWith("*") && part.endsWith("*");
    part.replace(/\*/g, "").split(/\s+/).filter(Boolean).forEach((w) => out.push({ w: w.toUpperCase(), hl }));
  });
  return out;
}
/** Largest font size whose greedy line wrap fits the box (uppercase Inter Display Black ≈ 0.64 em per character). */
function fit(ws: Word[], maxSize: number, maxH: number, maxW = 940) {
  for (let size = maxSize; size > 44; size -= 4) {
    const cw = size * 0.64, space = size * 0.28;
    let lines = 1, x = 0, ok = true;
    for (const { w } of ws) {
      const width = w.length * cw;
      if (width > maxW) { ok = false; break; }
      if (x > 0 && x + space + width > maxW) { lines++; x = width; } else x += (x > 0 ? space : 0) + width;
    }
    if (ok && lines * size * 1.06 <= maxH) return { size, lines };
  }
  return { size: 44, lines: Math.ceil(ws.length / 3) };
}

const Headline: React.FC<{ text: string; t: number; top: number; maxH: number; maxSize: number; step?: number }> = ({ text, t, top, maxH, maxSize, step = 0.07 }) => {
  const ws = words(text);
  const { size, lines } = fit(ws, maxSize, maxH);
  return (
    <div style={{ position: "absolute", left: 70, right: 70, top, textAlign: "center", font: `900 ${size}px Display, sans-serif`, lineHeight: 1.04, letterSpacing: -1 }}>
      {ws.map((w, i) => {
        const p = easeBack((t - i * step) / 0.35);
        return (
          <span key={i} style={{ display: "inline-block", whiteSpace: "pre", color: w.hl ? "var(--accent)" : "#fff", opacity: clamp((t - i * step) / 0.2),
            transform: `translateY(${(1 - p) * 50}px) scale(${0.85 + 0.15 * p})` }}>{w.w + (i < ws.length - 1 ? " " : "")}</span>
        );
      })}
      <div data-bottom={top + lines * size * 1.04} />
    </div>
  );
};
const headBottom = (text: string, top: number, maxH: number, maxSize: number) => {
  const { size, lines } = fit(words(text), maxSize, maxH);
  return top + lines * size * 1.04;
};

const Subtitle: React.FC<{ text: string; top: number; opacity: number; size?: number }> = ({ text, top, opacity, size = 44 }) => (
  <div style={{ position: "absolute", left: 90, right: 90, top, textAlign: "center", color: SUB, font: `500 ${size}px Body, sans-serif`, lineHeight: 1.3, opacity }}>
    <span style={{ background: "rgba(0,0,0,.45)", padding: "4px 14px", borderRadius: 10, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>{plain(text)}</span>
  </div>
);

/* ---------- scenes ---------- */
const TextScene: React.FC<{ line: Line }> = ({ line }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const visual = line.visual || null;
  const Illus = visual ? SCENES[visual.type] : undefined;
  const Data = visual ? VISUALS[visual.type] : undefined;
  const layout = Illus ? { top: 190, maxH: 270, size: 92 } : Data ? { top: 220, maxH: 360, size: 104 } : { top: 560, maxH: 560, size: 150 };
  const bottom = headBottom(line.en, layout.top, layout.maxH, layout.size);
  return (
    <AbsoluteFill>
      <Headline text={line.en} t={t} top={layout.top} maxH={layout.maxH} maxSize={layout.size} />
      <Subtitle text={line.tr} top={bottom + 30} opacity={clamp((t - 0.35) / 0.3)} />
      {Illus ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: 610, height: 900, display: "flex", justifyContent: "center", transform: `scale(${1 + 0.07 * clamp(t / 4)})` }}>
          <Illus t={t - 0.3} p={visual as any} />
        </div>
      ) : Data ? (
        <div style={{ position: "absolute", left: 70, right: 70, top: 760, height: 640, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Data t={t - 0.3} v={visual as any} />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

const AppMoment: React.FC<{ props: ReelProps }> = ({ props }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const pad = 18;
  const lift = (1 - easeBack((t - 0.15) / 0.6)) * 900;
  const out = easeOut((t - BRAND_AT) / 0.35) * 1500;
  const bottom = headBottom(props.bridge.en, 150, 220, 76);
  const b = t - BRAND_AT - 0.15;
  const clipFrom = Math.round(0.8 * fps), clipTo = Math.round(BRAND_AT * fps);
  return (
    <AbsoluteFill>
      <Headline text={props.bridge.en} t={t} top={150} maxH={220} maxSize={76} step={0.05} />
      <Subtitle text={props.bridge.tr} top={bottom + 20} opacity={clamp((t - 0.3) / 0.3)} />
      <div style={{ position: "absolute", left: SCREEN.x - pad, top: SCREEN.y - pad, width: SCREEN.w + pad * 2, height: SCREEN.h + pad * 2, borderRadius: 64, background: "#05070a",
        border: "6px solid rgba(255,255,255,.35)", boxShadow: "0 0 120px rgba(0,0,0,.6), 0 0 80px var(--accent)", transform: `translateY(${lift + out}px)` }} />
      <div style={{ position: "absolute", left: SCREEN.x, top: SCREEN.y, width: SCREEN.w, height: SCREEN.h, borderRadius: 14, overflow: "hidden", background: "#000",
        transform: `translateY(${lift + out}px)` }}>
        {props.app_clip ? (
          <Sequence from={clipFrom} durationInFrames={clipTo - clipFrom} layout="none">
            <OffthreadVideo src={staticFile(props.app_clip)} muted style={{ width: "100%", height: "100%", objectFit: "contain" }} />
          </Sequence>
        ) : (
          <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", font: "900 60px Display", color: "var(--accent)" }}>{props.app_name}</div>
        )}
      </div>
      <div style={{ position: "absolute", left: 60, right: 60, top: SCREEN.y + SCREEN.h + pad + 34, textAlign: "center",
        opacity: clamp((t - 0.8) / 0.3) * (1 - clamp((t - BRAND_AT) / 0.2)), transform: `translateY(${(1 - easeOut((t - 0.8) / 0.4)) * 40}px)` }}>
        <div style={{ font: "900 54px Display", color: "var(--accent)", textTransform: "uppercase", lineHeight: 1.1 }}>{props.feature_title.en}</div>
        <div style={{ font: "500 38px Body", color: SUB, marginTop: 10 }}>{props.feature_title.tr}</div>
      </div>
      <div style={{ position: "absolute", left: 60, right: 60, top: 760, display: "flex", flexDirection: "column", alignItems: "center", opacity: clamp(b / 0.2) }}>
        {props.logo ? (
          <Img src={staticFile(props.logo)} style={{ width: 240, height: 240, borderRadius: 56, marginBottom: 50, objectFit: "cover", border: "3px solid rgba(255,255,255,.35)",
            boxShadow: "0 0 70px var(--accent)", transform: `scale(${easeBack(b / 0.4)})` }} />
        ) : null}
        <div style={{ font: "900 124px Display", letterSpacing: -3, whiteSpace: "nowrap", transform: `scale(${0.7 + 0.3 * easeBack((b - 0.05) / 0.4)})` }}>{props.app_name}</div>
        <div style={{ marginTop: 50, display: "inline-flex", alignItems: "center", gap: 22, background: "#fff", color: "#000", borderRadius: 999, padding: "30px 56px",
          font: "900 56px Display", opacity: clamp((b - 0.2) / 0.2), transform: `translateY(${(1 - easeOut((b - 0.2) / 0.35)) * 100}px)` }}>
          <div style={{ width: 0, height: 0, borderTop: "26px solid transparent", borderBottom: "26px solid transparent", borderLeft: "42px solid #000" }} />
          <div>{props.store.en}</div>
        </div>
        <div style={{ marginTop: 34, font: "500 46px Body", color: SUB, opacity: clamp((b - 0.4) / 0.25) }}>{props.store.tr}</div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- background ---------- */
const Background: React.FC<{ t: number; topic: string }> = ({ t, topic }) => (
  <AbsoluteFill>
    <div style={{ position: "absolute", inset: -200, opacity: 0.1, transform: `translate(${(t * 40) % 120}px, ${(t * 60) % 120}px)`,
      backgroundImage: "linear-gradient(var(--accent) 2px, transparent 2px), linear-gradient(90deg, var(--accent) 2px, transparent 2px)", backgroundSize: "120px 120px" }} />
    <div style={{ position: "absolute", width: 700, height: 700, borderRadius: "50%", filter: "blur(120px)", opacity: 0.35, background: "var(--accent)",
      transform: `translate(${-200 + Math.sin(t * 0.6) * 260}px, ${100 + Math.cos(t * 0.5) * 220}px)` }} />
    <div style={{ position: "absolute", width: 700, height: 700, borderRadius: "50%", filter: "blur(120px)", opacity: 0.35, background: "var(--accent2)",
      transform: `translate(${600 + Math.cos(t * 0.45) * 240}px, ${1250 + Math.sin(t * 0.55) * 260}px)` }} />
    <div style={{ position: "absolute", top: 70, left: 60, right: 60, display: "flex", gap: 18, alignItems: "center", zIndex: 40,
      font: "700 34px Display", letterSpacing: 4, textTransform: "uppercase" }}>
      <div style={{ width: 22, height: 22, borderRadius: "50%", background: "#ff3b3b", flex: "none", opacity: 0.6 + 0.4 * Math.abs(Math.sin(t * 3)) }} />
      <div>Trending</div>
      <div style={{ color: "var(--accent)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{plain(topic)}</div>
    </div>
  </AbsoluteFill>
);

const Overlay: React.FC<{ frame: number; t: number }> = ({ frame, t }) => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    <div style={{ position: "absolute", inset: 0, background: "radial-gradient(130% 85% at 50% 45%, transparent 55%, rgba(0,0,0,.65) 100%)" }} />
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity: 0.07, mixBlendMode: "overlay" }}>
      <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={frame % 50} /><feColorMatrix type="saturate" values="0" /></filter>
      <rect width={W} height={H} filter="url(#grain)" />
    </svg>
    <div style={{ position: "absolute", top: 0, left: 0, height: 10, width: `${(t / TOTAL) * 100}%`, background: "var(--accent)" }} />
  </AbsoluteFill>
);

/* ---------- reel ---------- */
const Slot: React.FC<{ start: number; end: number; last: boolean; children: React.ReactNode }> = ({ start, end, last, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const l = frame / fps, dur = end - start;
  const fadeIn = clamp(l / 0.25), fadeOut = last ? 1 : clamp((dur - l) / 0.25);
  return (
    <AbsoluteFill style={{ opacity: Math.min(fadeIn, fadeOut), transform: `translateY(${(1 - easeOut(l / 0.35)) * 60}px) scale(${1 - (1 - fadeOut) * 0.04})` }}>
      {children}
    </AbsoluteFill>
  );
};

export const Reel: React.FC<ReelProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const pal = PALETTES[props.palette] || PALETTES.volt;
  const lines: Record<string, Line> = { hook: props.hook, beat0: props.beats[0], beat1: props.beats[1], beat2: props.beats[2], beat3: props.beats[3] };
  const vars = { "--accent": pal.accent, "--accent2": pal.accent2 } as React.CSSProperties;
  return (
    <AbsoluteFill style={{ ...vars, background: `radial-gradient(120% 80% at 50% 0%, ${pal.bg2} 0%, ${pal.bg1} 70%)`, color: "#fff", fontFamily: "Body, sans-serif", overflow: "hidden" }}>
      <style>{fonts}</style>
      <Background t={t} topic={props.topic} />
      {SLOTS.map((s, i) => (
        <Sequence key={s.id} from={Math.round(s.start * fps)} durationInFrames={Math.round((s.end - s.start) * fps)}>
          <Slot start={s.start} end={s.end} last={i === SLOTS.length - 1}>
            {s.id === "app" ? <AppMoment props={props} /> : <TextScene line={lines[s.id]} />}
          </Slot>
        </Sequence>
      ))}
      <Overlay frame={frame} t={t} />
      {props.music ? (
        <Audio src={staticFile(props.music)} startFrom={Math.round(props.music_offset * fps)}
          volume={(f) => 0.9 * clamp(f / (0.4 * fps)) * clamp((durationInFrames - f) / (1.8 * fps))} />
      ) : null}
    </AbsoluteFill>
  );
};
