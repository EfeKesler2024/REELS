import React from "react";
import { Basketball, Dumbbell, Football, INK, Limb, OUT, P, Phone, Sparkle, Trophy, fromAng, ik, luminance, Mic } from "./kit";

/* A posable round-headed cartoon character. Local coordinates: origin = between the feet on the
 * ground, y up is negative, facing +x. Actions are functions of local time t (seconds). */

export const ACTIONS = ["idle", "talk", "point", "wave", "cheer", "celebrate", "clap", "shocked", "sad", "run", "kick",
  "dribble", "shoot", "lift", "trophy", "phone", "mic"] as const;
export type Action = (typeof ACTIONS)[number];
export const HAIRS = ["none", "short", "curly", "long", "bun", "cap", "headband"] as const;
export const OUTFITS = ["jersey", "tank", "suit", "hoodie"] as const;

export type CastMember = {
  action: Action; kit: string; kit2: string; number?: string; hair: (typeof HAIRS)[number]; outfit: (typeof OUTFITS)[number];
};

const HIP_Y = -320, HIP_X = 42, THIGH = 165, SHIN = 160;
const SH_Y = -685, SH_X = 128, UPPER = 150, FORE = 140;
const HEAD_Y = -915, HEAD_R = 135;

type Pref = "out" | "down" | "up" | "fwd" | "back";
type LimbSpec = { to: P; pref: Pref } | { ang: [number, number] };
type Face = {
  eyes: "dot" | "happy" | "wide" | "closed" | "sad";
  brow: number; // -1 raised .. +1 angry
  mouth: "smile" | "big" | "grit" | "o" | "sad" | "talk" | "flat";
  blush?: number; look?: P;
};
type Item = { kind: "football" | "basketball" | "dumbbell" | "trophy" | "phone" | "mic"; x: number; y: number; ang?: number; spin?: number; s?: number };
type Pose = {
  dx: number; dy: number; lean: number; headDy: number; headRot: number;
  armF: LimbSpec; armB: LimbSpec; legF: LimbSpec; legB: LimbSpec; face: Face;
  items?: Item[]; fx?: ("sweat" | "tear" | "speed" | "sparkle" | "shock" | "notes")[];
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (x: number) => { const c = clamp(x); return c * c * (3 - 2 * c); };
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

const base = (t: number): Pose => ({
  dx: 0, dy: 2 * Math.sin(t * 2.2), lean: 0, headDy: 0, headRot: 0,
  armF: { to: [178, -428], pref: "out" }, armB: { to: [-178, -428], pref: "out" },
  legF: { to: [58, -10], pref: "fwd" }, legB: { to: [-58, -10], pref: "fwd" },
  face: { eyes: "dot", brow: 0, mouth: "smile" },
});
const HIP_HAND: LimbSpec = { to: [-150, -470], pref: "out" };

const POSES: Record<Action, (t: number) => Pose> = {
  idle: (t) => base(t),
  talk: (t) => ({ ...base(t), armF: { to: [250 + 25 * Math.sin(t * 5), -560 + 30 * Math.sin(t * 7)], pref: "down" },
    face: { eyes: "dot", brow: -0.3 * Math.max(0, Math.sin(t * 3)), mouth: "talk" } }),
  point: (t) => ({ ...base(t), lean: -3, armF: { to: [440, -770 + 6 * Math.sin(t * 4)], pref: "down" }, armB: HIP_HAND,
    face: { eyes: "dot", brow: 0.3, mouth: "smile", look: [12, -2] } }),
  wave: (t) => ({ ...base(t), armF: { to: [270 + 40 * Math.sin(t * 10), -960], pref: "down" }, face: { eyes: "happy", brow: -0.5, mouth: "big" } }),
  cheer: (t) => {
    const j = Math.abs(Math.sin(Math.PI * t * 1.6));
    return { ...base(t), dy: -80 * j, armF: { to: [245, -1000], pref: "out" }, armB: { to: [-245, -1000], pref: "out" },
      legF: { to: [62, -10 - 40 * j], pref: "fwd" }, legB: { to: [-62, -10 - 40 * j], pref: "fwd" },
      face: { eyes: "happy", brow: -0.8, mouth: "big" }, fx: ["sparkle"] };
  },
  celebrate: (t) => ({ ...base(t), dy: -40 * Math.abs(Math.sin(Math.PI * t * 2)), lean: -4,
    armF: { to: [200, -940 - 90 * Math.sin(t * 10)], pref: "out" }, armB: HIP_HAND,
    face: { eyes: "happy", brow: -0.8, mouth: "big" }, fx: ["sparkle"] }),
  clap: (t) => {
    const c = Math.abs(Math.sin(t * 7));
    return { ...base(t), dy: -10 * c, armF: { to: [22 + 60 * c, -640], pref: "down" }, armB: { to: [-22 - 60 * c, -640], pref: "down" },
      face: { eyes: "happy", brow: -0.5, mouth: "big" } };
  },
  shocked: (t) => ({ ...base(t), dx: 3 * Math.sin(t * 60), lean: -4, armF: { to: [150, -875], pref: "out" }, armB: { to: [-150, -875], pref: "out" },
    face: { eyes: "wide", brow: -1, mouth: "o" }, fx: ["shock"] }),
  sad: (t) => ({ ...base(t), dy: 12, headDy: 24, armF: { to: [140, -405], pref: "out" }, armB: { to: [-140, -405], pref: "out" },
    face: { eyes: "sad", brow: -2, mouth: "sad", look: [0, 8] }, fx: ["tear"] }),
  run: (t) => {
    const ph = t * Math.PI * 2 * 2.2;
    const leg = (p: number): LimbSpec => { const a = 90 - 42 * Math.sin(p); return { ang: [a, a + 20 + 65 * Math.max(0, -Math.cos(p))] }; };
    const arm = (p: number): LimbSpec => { const a = 90 + 50 * Math.sin(p); return { ang: [a, a - 85] }; };
    return { ...base(t), dy: -16 * Math.abs(Math.cos(ph)), lean: 8, legF: leg(ph), legB: leg(ph + Math.PI), armF: arm(ph + Math.PI), armB: arm(ph),
      face: { eyes: "dot", brow: 0.6, mouth: "grit", look: [10, 0] }, fx: ["speed", "sweat"] };
  },
  kick: (t) => {
    const p = (t % 2) / 2;
    let th: number, sh: number;
    if (p < 0.4) { const k = ease(p / 0.4); th = lerp(95, 128, k); sh = lerp(100, 178, k); }
    else if (p < 0.5) { const k = ease((p - 0.4) / 0.1); th = lerp(128, 28, k); sh = lerp(178, 18, k); }
    else if (p < 0.75) { th = 28; sh = 18; }
    else { const k = ease((p - 0.75) / 0.25); th = lerp(28, 95, k); sh = lerp(18, 100, k); }
    const q = (p - 0.46) / 0.54;
    const ball: Item = q < 0 ? { kind: "football", x: 150, y: -44 } : { kind: "football", x: 150 + 1500 * q, y: -44 - 900 * q + 500 * q * q, spin: q * 900 };
    const struck = p > 0.45;
    return { ...base(t), lean: struck && p < 0.8 ? -6 : 0, legF: { ang: [th, sh] }, legB: { to: [-25, -10], pref: "fwd" },
      armF: { to: [235, -620], pref: "out" }, armB: { to: [-265, -830], pref: "out" }, items: [ball],
      face: { eyes: struck ? "happy" : "dot", brow: struck ? -0.6 : 0.8, mouth: struck ? "big" : "grit", look: [12, 6] } };
  },
  dribble: (t) => {
    const b = Math.abs(Math.cos((Math.PI * t) / 0.55));
    return { ...base(t), dy: 18, legF: { to: [80, -10], pref: "fwd" }, legB: { to: [-80, -10], pref: "fwd" },
      armF: { to: [215, -480 + 40 * (1 - b)], pref: "out" }, armB: { to: [-235, -640], pref: "out" },
      items: [{ kind: "basketball", x: 215, y: -46 - 360 * b, spin: t * 200 }],
      face: { eyes: "dot", brow: 0.5, mouth: "flat", look: [8, 6] } };
  },
  shoot: (t) => {
    const p = t % 2.4;
    const rise = ease((p - 0.5) / 0.35), fall = ease((p - 1.7) / 0.6);
    const up = rise * (1 - fall);
    const q = (p - 0.9) / 0.9;
    const ballY = lerp(-650, -1080, up);
    const ball: Item = q < 0 || p > 2.2 ? { kind: "basketball", x: lerp(60, 40, up), y: ballY } : { kind: "basketball", x: 40 + 800 * q, y: -1080 - 900 * q + 420 * q * q, spin: q * 500 };
    return { ...base(t), dy: -60 * Math.sin(Math.PI * clamp((p - 0.7) / 0.5)),
      armF: { to: [lerp(105, 95, up), lerp(-640, -1065, up)], pref: "out" }, armB: { to: [lerp(15, -10, up), lerp(-655, -1075, up)], pref: "out" },
      items: [ball], face: { eyes: q > 0 ? "happy" : "dot", brow: q > 0 ? -0.5 : 0.6, mouth: q > 0 ? "big" : "flat", look: [6, -10] } };
  },
  lift: (t) => {
    const c = (1 - Math.cos((t * Math.PI * 2) / 1.1)) / 2;
    const fore = 80 - 185 * c;
    const el = fromAng([SH_X, SH_Y], 82, UPPER), hand = fromAng(el, fore, FORE);
    return { ...base(t), dy: 5 * c, armF: { ang: [82, fore] }, armB: HIP_HAND, items: [{ kind: "dumbbell", x: hand[0], y: hand[1], ang: fore + 90 }],
      face: { eyes: "dot", brow: 1, mouth: "grit", blush: 0.5 + 0.5 * c }, fx: ["sweat"] };
  },
  trophy: (t) => ({ ...base(t), dy: -30 * Math.abs(Math.sin(Math.PI * t * 1.4)), armF: { to: [128, -985], pref: "out" }, armB: { to: [-128, -985], pref: "out" },
    items: [{ kind: "trophy", x: 0, y: -985, s: 0.88 }], face: { eyes: "happy", brow: -0.8, mouth: "big" }, fx: ["sparkle"] }),
  phone: (t) => ({ ...base(t), headDy: 8, armF: { to: [45, -585], pref: "down" }, armB: { to: [-45, -585], pref: "down" },
    items: [{ kind: "phone", x: 0, y: -600, s: 0.9 }], face: { eyes: "dot", brow: -0.4, mouth: "smile", look: [0, 12] }, fx: ["notes"] }),
  mic: (t) => ({ ...base(t), armF: { to: [95, -690], pref: "down" }, items: [{ kind: "mic", x: 105, y: -780, s: 1.1 }],
    face: { eyes: "dot", brow: -0.3 * Math.max(0, Math.sin(t * 3)), mouth: "talk" } }),
};

function solve(spec: LimbSpec, root: P, l1: number, l2: number, side: number): [P, P] {
  if ("ang" in spec) { const j = fromAng(root, spec.ang[0], l1); return [j, fromAng(j, spec.ang[1], l2)]; }
  const a = ik(root, spec.to, l1, l2, 1), b = ik(root, spec.to, l1, l2, -1);
  const score = (j: P) => spec.pref === "out" ? j[0] * side : spec.pref === "down" ? j[1] : spec.pref === "up" ? -j[1] : spec.pref === "fwd" ? j[0] : -j[0];
  return score(a[0]) >= score(b[0]) ? a : b;
}

/* ---------- head ---------- */
const HairBack: React.FC<{ hair: string; kit: string }> = ({ hair }) =>
  hair === "long" ? <path d="M-140 -20 Q-160 120 -110 170 L-70 120 L70 120 L110 170 Q160 120 140 -20 Z" fill={INK} /> : hair === "bun" ? <circle cx={0} cy={-150} r={48} fill={INK} /> : null;

const HairFront: React.FC<{ hair: string; kit: string; kit2: string }> = ({ hair, kit, kit2 }) => {
  const short = <path d="M-133 -24 A135 135 0 0 1 133 -24 Q104 -66 62 -50 Q22 -78 -18 -54 Q-60 -80 -102 -50 Z" fill={INK} />;
  if (hair === "short" || hair === "long" || hair === "bun") return short;
  if (hair === "curly") return <g fill={INK}>{Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i / 8) * Math.PI; return <circle key={i} cx={Math.cos(a) * 118} cy={Math.sin(a) * 118 - 6} r={36} />; })}</g>;
  if (hair === "cap") return (
    <g stroke={INK} strokeWidth={9} strokeLinejoin="round">
      <path d="M-134 -30 A135 135 0 0 1 134 -30 Z" fill={kit} />
      <path d="M60 -38 Q190 -50 215 -22 Q150 -14 60 -24 Z" fill={kit} />
      <circle cx={0} cy={-132} r={10} fill={kit2} />
    </g>
  );
  if (hair === "headband") return <g>{short}<rect x={-136} y={-74} width={272} height={30} rx={10} fill={kit2} stroke={INK} strokeWidth={8} /></g>;
  return null;
};

const Head: React.FC<{ face: Face; t: number; m: CastMember; fx: Pose["fx"]; seed: number }> = ({ face, t, m, fx, seed }) => {
  const blink = (t + seed * 0.7) % 3.2 < 0.12 && face.eyes === "dot";
  const lx = face.look?.[0] ?? 0, ly = face.look?.[1] ?? 0;
  const eyes = blink ? "closed" : face.eyes;
  const talkOpen = face.mouth === "talk" ? Math.abs(Math.sin(t * 13 + seed)) : 0;
  return (
    <g>
      <HairBack hair={m.hair} kit={m.kit} />
      <ellipse cx={-134} cy={10} rx={18} ry={28} fill="#fff" stroke={INK} strokeWidth={8} />
      <ellipse cx={134} cy={10} rx={18} ry={28} fill="#fff" stroke={INK} strokeWidth={8} />
      <circle r={HEAD_R} fill="#fff" stroke={INK} strokeWidth={OUT} />
      <ellipse cx={-72} cy={45} rx={26} ry={14} fill="#ff8a8a" opacity={0.35 + 0.4 * (face.blush ?? 0)} />
      <ellipse cx={72} cy={45} rx={26} ry={14} fill="#ff8a8a" opacity={0.35 + 0.4 * (face.blush ?? 0)} />
      <g transform={`translate(${lx} ${ly})`}>
        {[-45, 45].map((ex) =>
          eyes === "happy" ? <path key={ex} d={`M${ex - 18} 2 Q${ex} -22 ${ex + 18} 2`} fill="none" stroke={INK} strokeWidth={10} strokeLinecap="round" />
          : eyes === "closed" ? <line key={ex} x1={ex - 16} y1={-4} x2={ex + 16} y2={-4} stroke={INK} strokeWidth={9} strokeLinecap="round" />
          : eyes === "sad" ? <path key={ex} d={`M${ex - 16} -8 Q${ex} 8 ${ex + 16} -8`} fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
          : eyes === "wide" ? <g key={ex}><circle cx={ex} cy={-6} r={24} fill="#fff" stroke={INK} strokeWidth={7} /><circle cx={ex} cy={-6} r={9} fill={INK} /></g>
          : <ellipse key={ex} cx={ex} cy={-5} rx={11} ry={18} fill={INK} />)}
      </g>
      {[-1, 1].map((s) => face.brow <= -1.5
        ? <line key={s} x1={s * 22} y1={-58} x2={s * 70} y2={-40} stroke={INK} strokeWidth={10} strokeLinecap="round" />
        : <line key={s} x1={s * 22} y1={-40 + face.brow * 10 - (face.eyes === "wide" ? 18 : 0)} x2={s * 72} y2={-48 - face.brow * 12 - (face.eyes === "wide" ? 18 : 0)} stroke={INK} strokeWidth={11} strokeLinecap="round" />)}
      {face.mouth === "big" ? (
        <g>
          <path d="M-48 38 Q0 40 48 38 Q44 100 0 104 Q-44 100 -48 38 Z" fill="#7a1f1f" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
          <path d="M-26 86 Q0 70 26 86 Q14 100 0 101 Q-14 100 -26 86 Z" fill="#ff6b6b" />
          <path d="M-42 42 H42 V54 Q0 60 -42 54 Z" fill="#fff" />
        </g>
      ) : face.mouth === "grit" ? (
        <g>
          <rect x={-42} y={38} width={84} height={36} rx={12} fill="#fff" stroke={INK} strokeWidth={8} />
          <line x1={-40} y1={56} x2={40} y2={56} stroke={INK} strokeWidth={5} />
          {[-20, 0, 20].map((tx) => <line key={tx} x1={tx} y1={40} x2={tx} y2={72} stroke={INK} strokeWidth={4} />)}
        </g>
      ) : face.mouth === "o" ? <ellipse cx={0} cy={66} rx={24} ry={32} fill="#7a1f1f" stroke={INK} strokeWidth={8} />
      : face.mouth === "sad" ? <path d="M-34 76 Q0 46 34 76" fill="none" stroke={INK} strokeWidth={10} strokeLinecap="round" />
      : face.mouth === "flat" ? <line x1={-28} y1={62} x2={28} y2={62} stroke={INK} strokeWidth={10} strokeLinecap="round" />
      : face.mouth === "talk" ? <path d={`M-36 50 Q0 ${54 + 40 * talkOpen} 36 50 Q0 ${58 + 10 * talkOpen} -36 50 Z`} fill="#7a1f1f" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
      : <path d="M-40 50 Q0 92 40 50" fill="none" stroke={INK} strokeWidth={10} strokeLinecap="round" />}
      <HairFront hair={m.hair} kit={m.kit} kit2={m.kit2} />
      {fx?.includes("sweat") ? [[-120, -60, 0], [116, -78, 0.5], [130, -10, 0.25]].map(([sx, sy, ph], i) => {
        const k = (t * 1.3 + ph) % 1;
        return <path key={i} transform={`translate(${sx + (sx > 0 ? 18 : -18) * k} ${sy + 70 * k * k}) scale(${1 - 0.3 * k})`} d="M0 -22 Q16 2 0 12 Q-16 2 0 -22 Z" fill="#7dd3fc" stroke={INK} strokeWidth={5} opacity={1 - k * 0.6} />;
      }) : null}
      {fx?.includes("tear") ? (() => { const k = (t * 0.8) % 1; return <path transform={`translate(-52 ${20 + 90 * k})`} d="M0 -18 Q13 2 0 10 Q-13 2 0 -18 Z" fill="#7dd3fc" stroke={INK} strokeWidth={5} opacity={1 - k} />; })() : null}
      {fx?.includes("shock") ? [-1, 1].map((s) => [0, 1, 2].map((k) => {
        const a = (-90 + s * (30 + k * 22)) * Math.PI / 180, r1 = 165 + 6 * Math.sin(t * 30), r2 = 215 + 6 * Math.sin(t * 30);
        return <line key={`${s}${k}`} x1={Math.cos(a) * r1} y1={Math.sin(a) * r1} x2={Math.cos(a) * r2} y2={Math.sin(a) * r2} stroke={INK} strokeWidth={10} strokeLinecap="round" />;
      })) : null}
    </g>
  );
};

const ItemView: React.FC<{ it: Item }> = ({ it }) =>
  it.kind === "football" ? <Football x={it.x} y={it.y} spin={it.spin} />
  : it.kind === "basketball" ? <Basketball x={it.x} y={it.y} spin={it.spin} />
  : it.kind === "dumbbell" ? <Dumbbell x={it.x} y={it.y} ang={it.ang ?? 0} />
  : it.kind === "trophy" ? <Trophy x={it.x} y={it.y} s={it.s} />
  : it.kind === "phone" ? <Phone x={it.x} y={it.y} s={it.s} />
  : <Mic x={it.x} y={it.y} s={it.s} />;

/** One cast member. x, y: ground position on the 1080x1920 canvas; s: scale; facing: 1 right, -1 left. */
export const Character: React.FC<{ m: CastMember; t: number; x: number; y: number; s: number; facing: number; seed?: number }> = ({ m, t, x, y, s, facing, seed = 0 }) => {
  const pose = (POSES[m.action] || POSES.idle)(t + seed * 0.37);
  const shF: P = [SH_X, SH_Y], shB: P = [-SH_X, SH_Y];
  const [elF, haF] = solve(pose.armF, shF, UPPER, FORE, 1);
  const [elB, haB] = solve(pose.armB, shB, UPPER, FORE, -1);
  const [knF, ftF] = solve(pose.legF, [HIP_X, HIP_Y], THIGH, SHIN, 1);
  const [knB, ftB] = solve(pose.legB, [-HIP_X, HIP_Y], THIGH, SHIN, -1);
  const long = m.outfit === "suit" || m.outfit === "hoodie";
  const armFill = long ? m.kit : "#fff";
  const legFill = long ? m.kit2 : "#fff";
  const numColor = luminance(m.kit) > 0.6 ? INK : "#fff";
  const items = pose.items || [];
  const sleeve = (sh: P, el: P) => {
    const d = Math.hypot(el[0] - sh[0], el[1] - sh[1]) || 1;
    return <Limb pts={[sh, [sh[0] + ((el[0] - sh[0]) / d) * 60, sh[1] + ((el[1] - sh[1]) / d) * 60]]} w={68} fill={m.kit} />;
  };
  const shoe = (f: P) => <ellipse cx={f[0] + 16} cy={f[1] + 4} rx={58} ry={28} fill={INK} />;
  const legs = (k: P, f: P, hip: P) => <Limb pts={[hip, k, f]} w={54} fill={legFill} />;
  return (
    <g transform={`translate(${x} ${y}) scale(${facing * s} ${s})`}>
      <ellipse cx={0} cy={4} rx={200} ry={32} fill="#000" opacity={0.28} />
      {pose.fx?.includes("speed") ? [0, 1, 2, 3].map((k) => {
        const off = ((t * 900 + k * 230) % 600);
        return <line key={k} x1={-260 - off} y1={-300 - k * 150} x2={-160 - off * 0.6} y2={-300 - k * 150} stroke={INK} strokeWidth={9} strokeLinecap="round" opacity={0.55} />;
      }) : null}
      <g transform={`translate(${pose.dx} ${pose.dy})`}>
        {legs(knB, ftB, [-HIP_X, HIP_Y])}{shoe(ftB)}
        {legs(knF, ftF, [HIP_X, HIP_Y])}{shoe(ftF)}
        {!long ? <path d="M-98 -460 H98 L106 -300 H18 L0 -380 L-18 -300 H-106 Z" fill={m.kit2} stroke={INK} strokeWidth={OUT} strokeLinejoin="round" /> : null}
        <g transform={`rotate(${pose.lean} 0 ${HIP_Y})`}>
          <path d={`M-140 -690 Q0 -725 140 -690 L106 -425 Q0 -410 -106 -425 Z`} fill={m.kit} stroke={INK} strokeWidth={OUT} strokeLinejoin="round" />
          {m.outfit === "suit" ? (
            <g stroke={INK} strokeWidth={7} strokeLinejoin="round">
              <path d="M-48 -705 L0 -600 L48 -705 Z" fill="#fff" />
              <path d="M-14 -690 L14 -690 L20 -560 L0 -530 L-20 -560 Z" fill={m.kit2} />
            </g>
          ) : m.outfit === "hoodie" ? (
            <path d="M-60 -700 Q0 -640 60 -700" fill="none" stroke={INK} strokeWidth={8} />
          ) : (
            <path d="M-50 -705 Q0 -640 50 -705" fill="#fff" stroke={INK} strokeWidth={8} />
          )}
          {m.outfit === "jersey" && m.number ? (
            <g transform={`translate(0 -520) scale(${facing} 1)`}>
              <text textAnchor="middle" y={30} fontFamily="Display" fontWeight={900} fontSize={96} fill={numColor} stroke={INK} strokeWidth={6} paintOrder="stroke">{String(m.number).slice(0, 2)}</text>
            </g>
          ) : null}
          {items.filter((i) => i.kind === "dumbbell").map((i, k) => <ItemView key={k} it={i} />)}
          <Limb pts={[shB, elB, haB]} w={50} fill={armFill} />
          {m.outfit === "jersey" || m.outfit === "tank" ? (m.outfit === "jersey" ? sleeve(shB, elB) : null) : null}
          <Limb pts={[shF, elF, haF]} w={50} fill={armFill} />
          {m.outfit === "jersey" ? sleeve(shF, elF) : null}
          {items.filter((i) => i.kind === "phone" || i.kind === "basketball" || i.kind === "mic").map((i, k) => <ItemView key={k} it={i} />)}
          <circle cx={haB[0]} cy={haB[1]} r={32} fill="#fff" stroke={INK} strokeWidth={OUT} />
          <circle cx={haF[0]} cy={haF[1]} r={32} fill="#fff" stroke={INK} strokeWidth={OUT} />
          {items.filter((i) => i.kind === "trophy").map((i, k) => <ItemView key={k} it={i} />)}
          <g transform={`translate(0 ${HEAD_Y + pose.headDy}) rotate(${pose.headRot})`}>
            <Head face={pose.face} t={t} m={m} fx={pose.fx} seed={seed} />
          </g>
          {pose.fx?.includes("notes") ? [0, 1].map((k) => {
            const q = (t * 0.6 + k * 0.5) % 1;
            return <text key={k} x={170 + 40 * Math.sin(q * 6)} y={-1000 - 160 * q} fontSize={70} fontFamily="Display" fontWeight={900} fill="#fff" stroke={INK} strokeWidth={6} paintOrder="stroke" opacity={1 - q}
              transform={facing < 0 ? `scale(-1 1) translate(${-2 * (170 + 40 * Math.sin(q * 6))} 0)` : undefined}>♥</text>;
          }) : null}
        </g>
        {items.filter((i) => i.kind === "football").map((i, k) => <ItemView key={k} it={i} />)}
        {pose.fx?.includes("sparkle") ? [[-300, -1050], [300, -1080], [-330, -650], [330, -700], [0, -1250]].map(([sx, sy], i) => (
          <Sparkle key={i} x={sx} y={sy} s={0.6 + 0.4 * Math.sin(t * 9 + i * 1.7)} />
        )) : null}
      </g>
    </g>
  );
};
