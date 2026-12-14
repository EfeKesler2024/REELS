import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame, Easing, delayRender, continueRender } from "remotion";

/* Cinematic 2.5D reel: illustrated NPC scenes split into a background plate and a character layer
   that move at different speeds (parallax), fast cuts (every scene <= 2 s), the app answering the
   day's question inside a phone (Sunset theme), and the store line on screen almost all the time.
   English lines with Turkish subtitles. Props come from bot/cinema.py (build_spec). */

export type Line = { en: string; tr: string };
export type Shot = Line & { npc: string; poster?: boolean };
export type CinemaProps = {
  format: "coach" | "meal" | "program" | "meal_log" | "workout_log" | "stats";
  hook: Shot;
  beats: Shot[];
  app: {
    title: Line;
    npc: string;
    question?: string; answer?: string;
    meal?: string; kcal?: number; protein?: number; carbs?: number; fat?: number;
    plan_title?: string; plan_meta?: string; days?: { title: string; detail: string }[];
    meals?: { name: string; items: string; kcal: number }[]; target_kcal?: number;
    workout_title?: string; exercises?: { name: string; sets: string }[];
    week_kcal?: number[]; week_water?: number[]; week_steps?: number[];
  };
  payoff: Shot;
  cta: Line;
  store: Line;
  app_name: string;
  logo: string | null;
  music: string | null;
  music_offset: number;
};

export const FPS = 30;
/* Instagram / TikTok cover the top ~220 px (header), the bottom ~420 px (user name, caption) and a
   ~150 px strip on the right (like / comment / share). Everything important stays out of those zones:
   the store line sits at the top under the header, the big lines sit in the middle-left area. */
const SAFE = { top: 230, bottom: 1500, right: 160 };
const BG = "#1C0F33", ORANGE = "#FF8A3D", LIME = "#B6F03C", CREAM = "#FFE9D6", PINK = "#FF5FA2";
// Timeline in frames
export const T = { hook: 54, beat: 48, app: 156, payoff: 54, end: 66 };
export const cinemaTotal = (beats: number) => T.hook + beats * T.beat + T.app + T.payoff + T.end;

const fonts = `
@font-face { font-family: "ArchX"; src: url("${staticFile("fonts/archivo-black.ttf")}"); unicode-range: U+0000-00FF, U+2000-206F, U+2190-21FF; }
@font-face { font-family: "ArchX"; src: url("${staticFile("fonts/archivo-black-ext.ttf")}"); unicode-range: U+0100-024F; }
@font-face { font-family: "Disp"; src: url("${staticFile("fonts/InterDisplay-Bold.otf")}"); font-weight: 700; }
@font-face { font-family: "Body"; src: url("${staticFile("fonts/Inter-Medium.otf")}"); font-weight: 500; }`;

const c01 = (x: number) => Math.max(0, Math.min(1, x));
const eo = (x: number) => Easing.out(Easing.cubic)(c01(x));
const eb = (x: number) => Easing.out(Easing.back(1.6))(c01(x));
const GRAD: React.CSSProperties = {
  background: `linear-gradient(180deg, #FFD27A 0%, ${ORANGE} 45%, ${PINK} 100%)`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
  filter: "drop-shadow(0 4px 10px rgba(20,9,31,0.85))",
};
const npcFile = (id: string, layer: "fg" | "bg" | "full") =>
  layer === "full" ? staticFile(`npc/${id}.jpg`) : staticFile(`npc/layers/${id}-${layer === "fg" ? "fg.webp" : "bg.jpg"}`);

/* *words* in stars are highlighted */
const Hi: React.FC<{ text: string }> = ({ text }) => (
  <>{text.split(/(\*[^*]+\*)/).map((p, i) => p.startsWith("*") && p.endsWith("*")
    ? <React.Fragment key={i}>{p.slice(1, -1).split(" ").map((w, k) => <React.Fragment key={k}>{k ? " " : ""}<span style={{ ...GRAD, whiteSpace: "nowrap" }}>{w}</span></React.Fragment>)}</React.Fragment> : <span key={i}>{p}</span>)}</>
);
const Sub: React.FC<{ children: React.ReactNode; o?: number; size?: number; mt?: number }> = ({ children, o = 1, size = 42, mt = 14 }) => (
  <div style={{ font: `700 ${size}px Disp`, color: "#fff", marginTop: mt, opacity: o, WebkitTextStroke: "8px rgba(20,9,31,0.85)", paintOrder: "stroke fill" }}>{children}</div>
);

/* ---------- atmosphere ---------- */
const Glow: React.FC<{ f: number; y?: number; o?: number }> = ({ f, y = 24, o = 1 }) => (
  <AbsoluteFill style={{ pointerEvents: "none", opacity: o, mixBlendMode: "screen",
    background: `radial-gradient(70% 38% at ${50 + Math.sin(f / 40) * 6}% ${y}%, rgba(255,150,70,0.5) 0%, rgba(255,95,162,0.22) 40%, rgba(0,0,0,0) 75%)` }} />
);
const Grade: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none", background: "linear-gradient(180deg, rgba(59,42,120,0.3) 0%, rgba(154,67,130,0.05) 40%, rgba(28,15,51,0.92) 100%)" }} />
);
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const MOTES = Array.from({ length: 36 }, (_, i) => ({ x: rnd(i) * 1080, y: rnd(i + 40) * 1920, r: 2 + rnd(i + 80) * 5, v: 8 + rnd(i + 120) * 26 }));
const Motes: React.FC<{ f: number }> = ({ f }) => (
  <svg width={1080} height={1920} style={{ position: "absolute", pointerEvents: "none" }}>
    {MOTES.map((m, i) => <circle key={i} cx={(m.x + Math.sin(f / 25 + i) * 18 + 1080) % 1080} cy={(m.y - f * m.v / 30 + 1920 * 6) % 1920} r={m.r} fill={i % 3 ? "#FFC89A" : "#FF9BD0"} opacity={0.35} />)}
  </svg>
);
const Flash: React.FC<{ f: number; len?: number; o?: number }> = ({ f, len = 5, o = 0.6 }) =>
  f < len ? <AbsoluteFill style={{ background: "#FFD2B0", opacity: o * c01(1 - f / len) }} /> : null;
const Leak: React.FC<{ f: number; at: number }> = ({ f, at }) => {
  const t = (f - at) / 12;
  if (t < 0 || t > 1) return null;
  return <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "screen", opacity: Math.sin(t * Math.PI) * 0.85,
    background: `linear-gradient(100deg, rgba(0,0,0,0) ${t * 120 - 40}%, rgba(255,170,90,0.9) ${t * 120 - 15}%, rgba(255,95,162,0.7) ${t * 120}%, rgba(0,0,0,0) ${t * 120 + 25}%)` }} />;
};

/* Store line shown on almost every scene */
const StoreBar: React.FC<{ store: Line; logo: string | null; name: string; o?: number }> = ({ store, logo, name, o = 1 }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top: SAFE.top, display: "flex", justifyContent: "center", opacity: o }}>
    <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "14px 30px 14px 16px", borderRadius: 999, background: "rgba(28,15,51,0.75)",
      border: "2px solid rgba(255,201,154,0.55)", boxShadow: "0 10px 40px rgba(255,120,80,0.35)" }}>
      {logo ? <Img src={staticFile(logo)} style={{ width: 58, height: 58, borderRadius: 14 }} /> : null}
      <div style={{ whiteSpace: "nowrap" }}>
        <div style={{ font: "700 36px Disp", color: "#fff" }}>{name} <span style={{ color: CREAM, opacity: 0.8 }}>·</span> <span style={{ color: LIME }}>{store.en}</span></div>
        <div style={{ font: "500 27px Body", color: CREAM, marginTop: 2 }}>{store.tr}</div>
      </div>
    </div>
  </div>
);

/* ---------- 2.5D parallax shot ---------- */
type Move = "push" | "pull" | "left" | "right" | "rise" | "still";
const Parallax: React.FC<{ id: string; f: number; dur: number; move: Move; poster?: boolean }> = ({ id, f, dur, move, poster }) => {
  const t = c01(f / dur), e = eo(t);
  if (poster) move = "still";
  // background: slow, opposite direction; character: faster, toward the camera
  const m = {
    push: { bs: [1.16, 1.1], bx: [0, 0], fs: [1.02, 1.12], fx: [0, 0], fy: [30, -10] },
    pull: { bs: [1.08, 1.14], bx: [0, 0], fs: [1.14, 1.04], fx: [0, 0], fy: [-10, 20] },
    left: { bs: [1.14, 1.14], bx: [30, -30], fs: [1.06, 1.1], fx: [-50, 40], fy: [10, 0] },
    right: { bs: [1.14, 1.14], bx: [-30, 30], fs: [1.06, 1.1], fx: [50, -40], fy: [10, 0] },
    rise: { bs: [1.12, 1.16], bx: [0, 0], fs: [1.04, 1.1], fx: [0, 0], fy: [80, 0] },
    still: { bs: [1.0, 1.025], bx: [0, 0], fs: [1, 1], fx: [0, 0], fy: [0, 0] },  // framed posters stay in place
  }[move];
  const L = (a: number[]) => a[0] + (a[1] - a[0]) * e;
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: BG }}>
      <Img src={npcFile(id, "bg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover",
        transform: `translateX(${L(m.bx)}px) scale(${L(m.bs)})`, filter: "blur(1.5px) saturate(1.15)" }} />
      <Img src={npcFile(id, "fg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover",
        transform: `translate(${L(m.fx)}px, ${L(m.fy)}px) scale(${L(m.fs)})`, transformOrigin: "50% 70%",
        filter: "drop-shadow(0 0 18px rgba(255,140,80,0.45)) saturate(1.1) contrast(1.04)" }} />
    </AbsoluteFill>
  );
};

/* ---------- scenes ---------- */
const MOVES: Move[] = ["push", "left", "rise", "right", "pull"];
const TextBlock: React.FC<{ line: Line; f: number; size: number; top: number }> = ({ line, f, size, top }) => (
  <div style={{ position: "absolute", left: 60, right: SAFE.right, top, textAlign: "center" }}>
    <div style={{ font: `${size}px ArchX`, color: "#fff", lineHeight: 1.04, transform: `scale(${eb(f / 6)})`, textShadow: "0 8px 34px rgba(0,0,0,0.65)" }}>
      <Hi text={line.en.toUpperCase()} />
    </div>
    <Sub o={eo((f - 3) / 6)}>{line.tr}</Sub>
  </div>
);

const ShotScene: React.FC<{ shot: Shot; dur: number; move: Move; size?: number; p: CinemaProps; first?: boolean }> = ({ shot, dur, move, size = 92, p, first }) => {
  const f = useCurrentFrame();
  const enter = first ? 1 : eo(f / 5);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <div style={{ position: "absolute", inset: 0, transform: `translateX(${(1 - enter) * (move === "left" ? -160 : 160)}px)` }}>
        <Parallax id={shot.npc} f={f} dur={dur} move={move} poster={shot.poster} />
      </div>
      <Grade />
      <Glow f={f} />
      <Motes f={f} />
      <TextBlock line={shot} f={f} size={shot.poster ? Math.min(size, 76) : Math.min(size, 90)} top={shot.poster ? 1250 : 1000} />
      <StoreBar store={p.store} logo={p.logo} name={p.app_name} />
      <Flash f={f} len={first ? 8 : 4} o={first ? 0.75 : 0.5} />
    </AbsoluteFill>
  );
};

/* ---------- the app inside a phone (Sunset theme, 390 x 844 css px, scaled) ---------- */
const NAV = ["Home", "Workout", "AI Coach", "Stats", "Profile"];
const Nav: React.FC<{ active: number }> = ({ active }) => (
  <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 72, background: "#120826", borderTop: "1px solid #3e2766",
    display: "flex", justifyContent: "space-around", alignItems: "center", font: "500 11px Body", color: "#9d8bbf" }}>
    {NAV.map((n, i) => <div key={n} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, color: i === active ? LIME : "#9d8bbf", fontWeight: i === active ? 800 : 500 }}>
      <div style={{ width: 20, height: 20, borderRadius: 6, border: `2px solid ${i === active ? LIME : "#9d8bbf"}` }} />{n}</div>)}
  </div>
);
const Hero: React.FC<{ npc: string; h: number; title: string; sub?: string }> = ({ npc, h, title, sub }) => (
  <>
    <div style={{ position: "absolute", left: 0, top: 0, width: 390, height: h, backgroundImage: `url(${npcFile(npc, "full")})`, backgroundSize: "cover", backgroundPosition: "50% 22%" }} />
    <div style={{ position: "absolute", left: 0, top: 0, width: 390, height: h, background: "linear-gradient(180deg, rgba(28,15,51,0.7) 0%, rgba(28,15,51,0.05) 30%, rgba(28,15,51,0.2) 62%, #1c0f33 100%)" }} />
    <div style={{ position: "absolute", left: 20, top: 50 }}>
      <div style={{ font: "28px ArchX", color: "#fff", textShadow: "3px 3px 0 #2a0f45" }}>{title}</div>
      {sub ? <div style={{ marginTop: 4, font: "700 13px Disp", color: "#ffd9a8" }}>{sub}</div> : null}
    </div>
  </>
);

const CoachScreen: React.FC<{ p: CinemaProps; f: number }> = ({ p, f }) => {
  const q = p.app.question || "", a = p.app.answer || "";
  const typing = f >= 14 && f < 30;
  const shown = Math.floor(c01((f - 30) / 45) * a.length); // fast typing (~1.5 s)
  return (
    <>
      <Hero npc={p.app.npc} h={360} title="Ask AI Coach" sub="Training, nutrition and recovery" />
      <div style={{ position: "absolute", left: 16, right: 16, top: 270, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ alignSelf: "flex-end", maxWidth: 300, background: LIME, color: "#14091f", padding: "14px 16px", borderRadius: "20px 20px 6px 20px",
          font: "700 17px Disp", lineHeight: 1.4, transform: `scale(${eb(f / 8)})`, transformOrigin: "100% 100%" }}>{q}</div>
        {typing ? <div style={{ alignSelf: "flex-start", display: "flex", gap: 6, background: "#2a1848", border: "2px solid #3e2766", padding: "12px 16px", borderRadius: "6px 20px 20px 20px" }}>
          {[0, 1, 2].map((k) => <span key={k} style={{ width: 8, height: 8, borderRadius: 8, background: ORANGE, opacity: 0.4 + 0.6 * ((Math.floor(f / 3) + k) % 3 === 0 ? 1 : 0) }} />)}
        </div> : null}
        {f >= 30 ? <div style={{ alignSelf: "flex-start", maxWidth: 340, background: "#2a1848", border: "2px solid #3e2766", color: "#fff", padding: "14px 16px",
          borderRadius: "6px 20px 20px 20px", font: "500 17px Body", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{a.slice(0, shown)}</div> : null}
      </div>
      <Nav active={2} />
    </>
  );
};

const Plate: React.FC = () => (
  <svg width="354" height="230" viewBox="0 0 354 230">
    <rect width="354" height="230" fill="#4a2e22" />
    <ellipse cx="177" cy="118" rx="130" ry="92" fill="#ece8f2" /><ellipse cx="177" cy="118" rx="104" ry="70" fill="#f8f6fb" />
    <ellipse cx="140" cy="100" rx="44" ry="26" fill="#f1ead8" /><ellipse cx="216" cy="102" rx="38" ry="30" fill="#c46f2e" />
    <ellipse cx="172" cy="156" rx="46" ry="22" fill="#3e9a48" /><circle cx="160" cy="156" r="9" fill="#e2403c" /><circle cx="182" cy="162" r="7" fill="#e2403c" />
  </svg>
);
const MealScreen: React.FC<{ p: CinemaProps; f: number }> = ({ p, f }) => {
  const done = f >= 34;
  const scanY = 20 + ((f * 9) % 200);
  const n = (v?: number) => Math.round((v || 0) * eo((f - 34) / 20));
  return (
    <>
      <Hero npc={p.app.npc} h={300} title="Photo analysis" />
      <div style={{ position: "absolute", left: 16, right: 16, top: 236, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", gap: 8 }}>
          {["Form check", "Meal photo", "Other"].map((c, i) => <div key={c} style={{ height: 38, padding: "0 14px", borderRadius: 999, display: "flex", alignItems: "center",
            border: `2px solid ${i === 1 ? LIME : "#3e2766"}`, background: i === 1 ? LIME : "rgba(28,15,51,0.85)", color: i === 1 ? "#14091f" : "#fff", font: `${i === 1 ? 800 : 600} 13px Disp` }}>{c}</div>)}
        </div>
        <div style={{ position: "relative", height: 234, borderRadius: 20, border: "2px solid #3e2766", overflow: "hidden" }}>
          <Plate />
          <span style={{ position: "absolute", right: 12, top: 12, padding: "6px 12px", borderRadius: 999, background: done ? LIME : "rgba(20,9,31,0.9)", color: done ? "#14091f" : "#fff", font: "800 13px Disp" }}>
            {done ? "Analysis done ✓" : "Analyzing…"}</span>
          {!done ? <div style={{ position: "absolute", left: 0, right: 0, top: scanY, height: 3, background: LIME, boxShadow: `0 0 16px ${LIME}` }} /> : null}
        </div>
        {done ? <div style={{ background: "rgba(42,24,72,0.95)", border: "2px solid #3e2766", borderRadius: 20, padding: "14px 16px", transform: `translateY(${(1 - eo((f - 34) / 8)) * 40}px)`, opacity: eo((f - 34) / 6) }}>
          <div style={{ font: "16px ArchX", color: "#fff" }}>{p.app.meal}</div>
          <div style={{ font: "500 12px Body", color: "#cdbbe8", marginTop: 2 }}>Estimated values · 1 serving</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 8 }}><span style={{ font: "30px ArchX", color: ORANGE }}>~{n(p.app.kcal)}</span><span style={{ font: "700 14px Disp", color: "#ffd9a8" }}>kcal</span></div>
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            {[["Protein", p.app.protein, PINK], ["Carbs", p.app.carbs, ORANGE], ["Fat", p.app.fat, "#ffd43b"]].map(([k, v, c]) =>
              <div key={k as string} style={{ flex: 1, background: "#24133f", borderRadius: 12, padding: "8px 10px" }}><div style={{ font: "500 11px Body", color: "#bfaee0" }}>{k}</div>
                <div style={{ font: "800 16px Disp", color: c as string }}>{n(v as number)} g</div></div>)}
          </div>
        </div> : null}
      </div>
      <Nav active={2} />
    </>
  );
};

const ProgramScreen: React.FC<{ p: CinemaProps; f: number }> = ({ p, f }) => {
  const days = p.app.days || [];
  return (
    <>
      <Hero npc={p.app.npc} h={340} title="" />
      <div style={{ position: "absolute", left: 20, top: 46 }}>
        <div style={{ font: "800 11px Disp", color: LIME, letterSpacing: 1.2 }}>YOUR PLAN IS READY</div>
        <div style={{ font: "26px ArchX", color: "#fff", lineHeight: 1.1, marginTop: 4, maxWidth: 300, textShadow: "3px 3px 0 #2a0f45" }}>{p.app.plan_title}</div>
        <div style={{ font: "700 12px Disp", color: "#ffd9a8", marginTop: 6 }}>{p.app.plan_meta}</div>
      </div>
      {f < 16 ? <div style={{ position: "absolute", left: 0, right: 0, top: 470, textAlign: "center", font: "800 16px Disp", color: LIME }}>Building your plan{".".repeat(1 + Math.floor(f / 3) % 3)}</div> : null}
      <div style={{ position: "absolute", left: 16, right: 16, top: 330, display: "flex", flexDirection: "column", gap: 10 }}>
        {days.map((d, i) => {
          const t = eo((f - 16 - i * 7) / 8);
          return <div key={i} style={{ background: "rgba(42,24,72,0.95)", border: "2px solid #3e2766", borderRadius: 16, padding: "12px 14px", opacity: t, transform: `translateY(${(1 - t) * 24}px)` }}>
            <div style={{ font: "800 15px Disp", color: "#fff" }}>Day {i + 1} · {d.title}</div>
            <div style={{ font: "500 12px Body", color: "#cdbbe8", marginTop: 2 }}>{d.detail}</div></div>;
        })}
      </div>
      <Nav active={2} />
    </>
  );
};

const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ background: "rgba(42,24,72,0.95)", border: "2px solid #3e2766", borderRadius: 18, padding: "12px 14px", ...style }}>{children}</div>
);

const MealLogScreen: React.FC<{ p: CinemaProps; f: number }> = ({ p, f }) => {
  const meals = p.app.meals || [];
  const shownKcal = meals.reduce((a, m, i) => a + m.kcal * eo((f - 8 - i * 10) / 10), 0);
  const target = p.app.target_kcal || 2200;
  const macros: [string, number, string][] = [["Protein", p.app.protein || 0, PINK], ["Carbs", p.app.carbs || 0, ORANGE], ["Fat", p.app.fat || 0, "#ffd43b"]];
  return (
    <>
      <Hero npc={p.app.npc} h={280} title="My meals" sub="Today" />
      <div style={{ position: "absolute", left: 16, right: 16, top: 220, display: "flex", flexDirection: "column", gap: 10 }}>
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ font: "15px ArchX" }}>Calories</span>
            <span style={{ font: "800 15px Disp", color: ORANGE }}>{Math.round(shownKcal).toLocaleString("en-US")} / {target.toLocaleString("en-US")} kcal</span>
          </div>
          <div style={{ height: 10, borderRadius: 10, background: "#24133f", marginTop: 8, overflow: "hidden" }}>
            <div style={{ width: `${Math.min(100, (shownKcal / target) * 100)}%`, height: "100%", background: `linear-gradient(90deg, ${ORANGE}, ${PINK})` }} />
          </div>
          {macros.map(([k, v, c], i) => <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
            <span style={{ width: 92, font: "500 12px Body", color: "#cdbbe8" }}>{k}</span>
            <div style={{ flex: 1, height: 7, borderRadius: 7, background: "#24133f" }}><div style={{ width: `${Math.min(100, v * eo((f - 10 - i * 4) / 30))}%`, height: "100%", borderRadius: 7, background: c }} /></div>
            <span style={{ width: 44, textAlign: "right", font: "800 12px Disp", color: c }}>{Math.round(v * eo((f - 10) / 30))} g</span></div>)}
        </Card>
        {meals.map((m, i) => {
          const t = eo((f - 8 - i * 10) / 8);
          return <Card key={i} style={{ opacity: t, transform: `translateX(${(1 - t) * 60}px)`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div><div style={{ font: "800 15px Disp" }}>{m.name}</div><div style={{ font: "500 12px Body", color: "#cdbbe8", marginTop: 2 }}>{m.items}</div></div>
            <div style={{ font: "800 15px Disp", color: LIME, whiteSpace: "nowrap" }}>{m.kcal} kcal</div></Card>;
        })}
      </div>
      <Nav active={0} />
    </>
  );
};

const WorkoutLogScreen: React.FC<{ p: CinemaProps; f: number }> = ({ p, f }) => {
  const ex = p.app.exercises || [];
  return (
    <>
      <Hero npc={p.app.npc} h={300} title={p.app.workout_title || "Workout"} sub="Today's workout" />
      <div style={{ position: "absolute", left: 16, right: 16, top: 240, display: "flex", flexDirection: "column", gap: 10 }}>
        {ex.map((e, i) => {
          const done = f > 16 + i * 14;
          const t = eo((f - 4 - i * 5) / 8);
          return <Card key={i} style={{ opacity: t, display: "flex", alignItems: "center", gap: 12, borderColor: done ? "rgba(182,240,60,0.6)" : "#3e2766" }}>
            <div style={{ width: 28, height: 28, borderRadius: 9, border: `2px solid ${done ? LIME : "#76619e"}`, background: done ? LIME : "transparent", color: "#14091f",
              display: "flex", alignItems: "center", justifyContent: "center", font: "900 16px Disp", transform: `scale(${done ? eb((f - 16 - i * 14) / 6) : 1})` }}>{done ? "✓" : ""}</div>
            <div><div style={{ font: "800 15px Disp" }}>{e.name}</div><div style={{ font: "500 12px Body", color: "#cdbbe8", marginTop: 2 }}>{e.sets}</div></div></Card>;
        })}
        <div style={{ textAlign: "center", font: "800 14px Disp", color: LIME, marginTop: 6, opacity: eo((f - 18 - ex.length * 14) / 8) }}>Workout saved ✓</div>
      </div>
      <Nav active={1} />
    </>
  );
};

const Bars: React.FC<{ vals: number[]; color: (i: number) => string; f: number; delay: number; goal?: number }> = ({ vals, color, f, delay, goal }) => {
  const max = Math.max(...vals, goal || 0) || 1;
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return (
    <>
      <div style={{ position: "relative", height: 70, display: "flex", alignItems: "flex-end", gap: 10, marginTop: 8 }}>
        {goal ? <div style={{ position: "absolute", left: 0, right: 0, bottom: (goal / max) * 70, borderTop: "2px dashed rgba(255,255,255,0.35)" }} /> : null}
        {vals.map((v, i) => <div key={i} style={{ flex: 1, height: `${(v / max) * 100 * eo((f - delay - i * 2) / 14)}%`, borderRadius: "7px 7px 3px 3px", background: color(i) }} />)}
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 4, font: "500 10px Body", color: "#bfaee0", textAlign: "center" }}>{days.map((d) => <span key={d} style={{ flex: 1 }}>{d}</span>)}</div>
    </>
  );
};
const StatsScreen: React.FC<{ p: CinemaProps; f: number }> = ({ p, f }) => {
  const kcal = p.app.week_kcal || [2080, 2210, 1960, 2150, 2240, 2010, 2120];
  const water = p.app.week_water || [2500, 1800, 2600, 1900, 2500, 2550, 2200];
  const steps = p.app.week_steps || [7400, 9800, 6900, 11200, 8800, 12500, 8100];
  return (
    <>
      <Hero npc={p.app.npc} h={250} title="Stats" sub="Last 7 days" />
      <div style={{ position: "absolute", left: 16, right: 16, top: 190, display: "flex", flexDirection: "column", gap: 10 }}>
        <Card><div style={{ font: "15px ArchX" }}>Calories eaten</div><div style={{ font: "500 11px Body", color: "#cdbbe8" }}>Dashed line: your daily goal, 2,200 kcal</div>
          <Bars vals={kcal} goal={2200} color={() => ORANGE} f={f} delay={4} /></Card>
        <Card><div style={{ font: "15px ArchX" }}>Water</div><div style={{ font: "500 11px Body", color: "#cdbbe8" }}>Days you hit your goal are green</div>
          <Bars vals={water} goal={2500} color={(i) => (water[i] >= 2500 ? LIME : "#e9e0f7")} f={f} delay={12} /></Card>
        <Card><div style={{ font: "15px ArchX" }}>Steps</div>
          <Bars vals={steps} color={() => PINK} f={f} delay={20} /></Card>
      </div>
      <Nav active={3} />
    </>
  );
};

const AppScene: React.FC<{ p: CinemaProps }> = ({ p }) => {
  const f = useCurrentFrame();
  const PW = 456, SC = PW / 390, PH = Math.round(844 * SC), PY = 585;
  const enter = eo(f / 14), tilt = Math.sin(f / 55) * 4;
  const sf = Math.max(0, f - 10); // screen time starts once the phone is in
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Img src={npcFile(p.app.npc, "bg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1.3 - 0.1 * eo(f / 156)})`, filter: "blur(18px) saturate(1.2)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(59,42,120,0.55), rgba(154,67,130,0.35) 50%, rgba(28,15,51,0.85))" }} />
      <Glow f={f} y={18} />
      <Motes f={f} />
      <div style={{ position: "absolute", left: 40, right: 40, top: 360, textAlign: "center" }}>
        <div style={{ font: `${p.app.title.en.length > 16 ? 52 : 64}px ArchX`, whiteSpace: "nowrap", color: "#fff", lineHeight: 1.02, opacity: eo(f / 8) }}><Hi text={p.app.title.en.toUpperCase()} /></div>
        <Sub size={36} mt={8} o={eo((f - 3) / 8)}>{p.app.title.tr}</Sub>
      </div>
      <div style={{ position: "absolute", left: (1080 - PW) / 2, top: PY, width: PW, height: PH, perspective: 1800 }}>
        <div style={{ position: "absolute", inset: 0, transform: `translateY(${(1 - enter) * 900}px) rotateY(${tilt}deg) rotateX(${2 - tilt / 3}deg)`, transformStyle: "preserve-3d" }}>
          <div style={{ position: "absolute", inset: -18, borderRadius: 84, background: "#0d0618", border: "3px solid rgba(255,201,154,0.6)", boxShadow: "0 0 0 2px #000, 0 40px 120px rgba(255,110,90,0.45), 0 0 90px rgba(154,67,130,0.6)" }} />
          <div style={{ position: "absolute", inset: 0, borderRadius: 68, overflow: "hidden", background: BG }}>
            <div style={{ position: "absolute", left: 0, top: 0, width: 390, height: 844, transform: `scale(${SC})`, transformOrigin: "0 0", color: "#fff" }}>
              {p.format === "coach" ? <CoachScreen p={p} f={sf} /> : p.format === "meal" ? <MealScreen p={p} f={sf} />
                : p.format === "meal_log" ? <MealLogScreen p={p} f={sf} /> : p.format === "workout_log" ? <WorkoutLogScreen p={p} f={sf} />
                : p.format === "stats" ? <StatsScreen p={p} f={sf} /> : <ProgramScreen p={p} f={sf} />}
            </div>
            <div style={{ position: "absolute", inset: 0, background: `linear-gradient(${115 + f}deg, rgba(255,255,255,0) 40%, rgba(255,255,255,0.1) 50%, rgba(255,255,255,0) 60%)` }} />
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", left: (1080 + PW) / 2 + 30, top: PY + 40, width: 150, font: "500 22px Body", lineHeight: 1.3, color: "rgba(255,255,255,0.75)" }}>Temsili görüntü<br />Illustrative footage</div>
      <StoreBar store={p.store} logo={p.logo} name={p.app_name} />
      <Flash f={f} len={5} o={0.45} />
    </AbsoluteFill>
  );
};

const EndScene: React.FC<{ p: CinemaProps }> = ({ p }) => {
  const f = useCurrentFrame();
  const pop = eb((f - 2) / 10);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Img src={npcFile(p.payoff.npc, "bg")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.25)", filter: "blur(16px) saturate(1.2)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(28,15,51,0.35) 0%, rgba(59,42,120,0.6) 40%, rgba(28,15,51,0.95) 85%)" }} />
      <Glow f={f} y={14} />
      <Motes f={f} />
      <div style={{ position: "absolute", left: 60, right: 60, top: 330, textAlign: "center", opacity: eo(f / 6) }}>
        <div style={{ font: "78px ArchX", color: "#fff", lineHeight: 1.05 }}><Hi text={p.cta.en.toUpperCase()} /></div>
        <Sub size={40}>{p.cta.tr}</Sub>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 900, display: "flex", flexDirection: "column", alignItems: "center", transform: `scale(${pop})` }}>
        {p.logo ? <Img src={staticFile(p.logo)} style={{ width: 180, height: 180, borderRadius: 42, boxShadow: "0 20px 80px rgba(255,120,80,0.6)", border: "3px solid rgba(255,201,154,0.7)" }} /> : null}
        <div style={{ font: "100px ArchX", color: "#fff", marginTop: 30, letterSpacing: -2 }}>{p.app_name}</div>
        <div style={{ marginTop: 28, display: "flex", alignItems: "center", gap: 20, background: LIME, borderRadius: 999, padding: "24px 46px", font: "700 46px Disp", color: "#14091F", whiteSpace: "nowrap",
          opacity: eo((f - 12) / 8), boxShadow: "0 16px 50px rgba(182,240,60,0.35)" }}>
          <div style={{ width: 0, height: 0, borderTop: "22px solid transparent", borderBottom: "22px solid transparent", borderLeft: "34px solid #14091F" }} />{p.store.en}
        </div>
        <Sub o={eo((f - 16) / 8)} mt={22}>{p.store.tr}</Sub>
      </div>
      <Flash f={f} len={4} o={0.5} />
    </AbsoluteFill>
  );
};

export const CinemaReel: React.FC<CinemaProps> = (p) => {
  const f = useCurrentFrame();
  const [h] = React.useState(() => delayRender("fonts"));
  React.useEffect(() => {
    const st = document.createElement("style"); st.textContent = fonts; document.head.appendChild(st);
    Promise.all(["90px ArchX", "700 40px Disp", "500 40px Body"].map((x) => document.fonts.load(x, "AİĞŞÜÖÇ abc"))).then(() => continueRender(h), () => continueRender(h));
  }, [h]);
  const starts: number[] = [];
  let t = 0;
  starts.push(t); t += T.hook;
  p.beats.forEach(() => { starts.push(t); t += T.beat; });
  const appAt = t; t += T.app;
  const payoffAt = t; t += T.payoff;
  const endAt = t; t += T.end;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence from={0} durationInFrames={T.hook}><ShotScene shot={p.hook} dur={T.hook} move="push" size={104} p={p} first /></Sequence>
      {p.beats.map((b, i) => <Sequence key={i} from={starts[i + 1]} durationInFrames={T.beat}><ShotScene shot={b} dur={T.beat} move={MOVES[(i + 1) % MOVES.length]} p={p} /></Sequence>)}
      <Sequence from={appAt} durationInFrames={T.app}><AppScene p={p} /></Sequence>
      <Sequence from={payoffAt} durationInFrames={T.payoff}><ShotScene shot={p.payoff} dur={T.payoff} move="pull" size={96} p={p} /></Sequence>
      <Sequence from={endAt} durationInFrames={T.end}><EndScene p={p} /></Sequence>
      {[...starts.slice(1), appAt, payoffAt, endAt].map((a) => <Leak key={a} f={f} at={a - 4} />)}
      {p.music ? <Audio src={staticFile(p.music)} startFrom={Math.round(p.music_offset * FPS)} volume={(x) => 0.9 * c01(x / 10) * c01((t - x) / 36)} /> : null}
    </AbsoluteFill>
  );
};
