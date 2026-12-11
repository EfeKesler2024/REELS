import React, { useMemo } from "react";
import { Athlete, AthleteParams, Pose, STAND, joints, runPose } from "./Athlete";
import { clamp, easeOut, lerp, mix, seeded } from "./lib";

/* Illustrated sports scenes. Each takes t = seconds since the scene started.
 * Drawn in a 940x780 box, shown full width (1080 x 896). */
const VW = 940, VH = 780;

const Svg: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => (
  <svg width={1080} height={Math.round((VH * 1080) / VW)} viewBox={`0 0 ${VW} ${VH}`} style={{ overflow: "visible" }}>
    <defs>
      <filter id={`${id}-blur`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={9} /></filter>
      <filter id={`${id}-haze`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={60} /></filter>
      <linearGradient id={`${id}-pitch`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b3d1f" /><stop offset="1" stopColor="#061a0e" /></linearGradient>
      <linearGradient id={`${id}-track`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6b2417" /><stop offset="1" stopColor="#2a0d08" /></linearGradient>
      <linearGradient id={`${id}-court`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7a4a1d" /><stop offset="1" stopColor="#2b1708" /></linearGradient>
      <linearGradient id={`${id}-gym`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1f2937" /><stop offset="1" stopColor="#05070a" /></linearGradient>
      <linearGradient id={`${id}-podium`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cbd5e1" /><stop offset="1" stopColor="#334155" /></linearGradient>
    </defs>
    {children}
  </svg>
);

const Lights: React.FC<{ id: string; t: number }> = ({ id, t }) => (
  <g>
    {[120, 470, 820].map((x, i) => (
      <g key={x}>
        <path d={`M ${x - 20} 0 L ${x + 20} 0 L ${x + 260} 780 L ${x - 260} 780 Z`} fill="#fff" opacity={0.05 + 0.035 * Math.sin(t * 2 + i)} filter={`url(#${id}-blur)`} />
        <circle cx={x} cy={10} r={40 + 8 * Math.sin(t * 3 + i)} fill="#fff" opacity={0.5} filter={`url(#${id}-blur)`} />
      </g>
    ))}
    <ellipse cx={VW / 2 + Math.sin(t * 0.7) * 60} cy={360} rx={520} ry={120} fill="#fff" opacity={0.08} filter={`url(#${id}-haze)`} />
  </g>
);

const Crowd: React.FC<{ id: string; t: number; y: number; rows: number; seed: number }> = ({ id, t, y, rows, seed }) => {
  const dots = useMemo(() => {
    const r = seeded(seed);
    return Array.from({ length: rows * 30 }, () => ({ x: r() * VW, y: y + r() * rows * 30, r: 6 + r() * 16, warm: r() < 0.5, k: r() * 10 }));
  }, [y, rows, seed]);
  return (
    <g filter={`url(#${id}-blur)`}>
      <rect x={-50} y={y - 60} width={VW + 100} height={rows * 34 + 90} fill="#05070b" opacity={0.9} />
      {dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={d.warm ? "#ffd8a8" : "#cfe3ff"} opacity={0.12 + 0.3 * Math.abs(Math.sin(t * 1.3 + d.k))} />)}
    </g>
  );
};

const Confetti: React.FC<{ t: number; seed: number; count?: number }> = ({ t, seed, count = 60 }) => {
  const bits = useMemo(() => {
    const r = seeded(seed);
    const colors = ["var(--accent)", "var(--accent2)", "#ffffff", "#ffd166", "#ff3b6b"];
    return Array.from({ length: count }, (_, i) => ({ c: colors[i % colors.length], x: r() * VW, d: r() * 0.8, sp: 250 + r() * 300, sw: r() * 6, rot: r() * 360 }));
  }, [seed, count]);
  if (t <= 0) return null;
  return (
    <g>
      {bits.map((b, i) => {
        const l = t - b.d;
        if (l <= 0) return null;
        const x = b.x + Math.sin(l * 3 + b.sw) * 40, y = -40 + l * b.sp;
        return <rect key={i} width={14} height={24} rx={3} fill={b.c} transform={`translate(${x} ${y}) rotate(${b.rot + l * 360})`} />;
      })}
    </g>
  );
};

const Ball: React.FC<{ kind: "soccer" | "basket"; x: number; y: number; rot: number }> = ({ kind, x, y, rot }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}>
    {kind === "basket" ? (
      <>
        <circle r={34} fill="#f97316" />
        <path d="M -34 0 H 34 M 0 -34 V 34 M -24 -24 Q 0 0 -24 24 M 24 -24 Q 0 0 24 24" stroke="#1f2937" strokeWidth={4} fill="none" />
      </>
    ) : (
      <>
        <circle r={30} fill="#fff" stroke="#111" strokeWidth={3} />
        <path d="M 0 -12 L 11 -4 L 7 10 L -7 10 L -11 -4 Z" fill="#111" />
      </>
    )}
  </g>
);

type SceneProps = { t: number; p: AthleteParams & Record<string, any> };

export const Runner: React.FC<SceneProps> = ({ t, p }) => {
  const id = "run";
  const pitch = p.ground === "pitch";
  const finish = p.finish !== false;
  const phase = t * 2 * Math.PI * 2.6;
  const hy = 450 - 14 * Math.abs(Math.cos(phase));
  const fx = finish ? lerp(VW + 120, 520, easeOut((t - 0.6) / 1.0)) : -999;
  const broken = finish && t > 1.6;
  const k = easeOut((t - 1.6) / 0.6);
  return (
    <Svg id={id}>
      <Lights id={id} t={t} />
      <Crowd id={id} t={t} y={250} rows={4} seed={7} />
      <rect x={0} y={360} width={VW} height={420} fill={`url(#${id}-${pitch ? "pitch" : "track"})`} />
      {pitch
        ? [0, 2, 4].map((i) => <rect key={i} x={0} y={360 + i * 70} width={VW} height={70} fill="#fff" opacity={0.04} />)
        : [430, 520, 610, 700].map((y) => <line key={y} x1={-200} y1={y} x2={VW + 200} y2={y} stroke="#fff" strokeWidth={5} opacity={0.7} />)}
      {!pitch && Array.from({ length: 8 }, (_, i) => {
        const x = ((((i * 160 - t * 900) % (VW + 160)) + VW + 160) % (VW + 160)) - 80;
        return <rect key={i} x={x} y={580} width={60} height={10} fill="#fff" opacity={0.85} />;
      })}
      {Array.from({ length: 6 }, (_, i) => {
        const x = (((i * 190 - t * 1400) % 1200) + 1200) % 1200 - 150;
        return <line key={i} x1={x} y1={200 + i * 40} x2={x + 120 + (i % 3) * 40} y2={200 + i * 40} stroke="#fff" strokeWidth={6} strokeLinecap="round" opacity={0.35} />;
      })}
      {finish && <rect x={fx + 40} y={300} width={16} height={300} fill="#e5e7eb" />}
      {finish && !broken && <line x1={fx} y1={380} x2={fx + 48} y2={380} stroke="#fff" strokeWidth={8} />}
      {broken && (
        <>
          <line x1={520} y1={380} x2={520 - 160 * k} y2={380 + 80 * k} stroke="#fff" strokeWidth={8} />
          <line x1={560} y1={380} x2={560 + 120 * k} y2={380 + 120 * k} stroke="#fff" strokeWidth={8} />
        </>
      )}
      {[2, 1].map((n) => {
        const ph = phase - n * 0.35;
        return <Athlete key={n} hx={430 - n * 46} hy={450 - 14 * Math.abs(Math.cos(ph))} pose={runPose(ph)} p={p} ghost={n === 2 ? 0.12 : 0.22} />;
      })}
      <Athlete hx={430} hy={hy} pose={runPose(phase)} p={p} />
      {finish && <Confetti t={t - 1.6} seed={11} count={40} />}
    </Svg>
  );
};

export const Football: React.FC<SceneProps> = ({ t, p }) => {
  const id = "fb";
  const runEnd = 0.9, kick = 0.25;
  let hx: number, q: Pose;
  if (t < runEnd) {
    hx = lerp(80, 330, t / runEnd);
    q = runPose(t * 2 * Math.PI * 2.2, 0.9);
  } else {
    hx = 330;
    const k = easeOut((t - runEnd) / kick);
    q = mix<Pose>({ ...STAND, lean: 0.1, thighF: -0.7, kneeF: 1.3, armF: -0.9, armB: 0.9, elbowF: 0.4, elbowB: 0.4, thighB: 0.1, kneeB: 0.1 },
      { ...STAND, lean: -0.15, thighF: 1.25, kneeF: 0.1, armF: -1.3, armB: 1.2, elbowF: 0.3, elbowB: 0.3, thighB: -0.05, kneeB: 0.15 }, k);
  }
  const launch = runEnd + kick * 0.6;
  const flight = clamp((t - launch) / 0.55);
  const bx = t < launch ? hx + 70 : lerp(410, 820, flight);
  const by = t < launch ? 690 : lerp(690, 420, flight) - Math.sin(flight * Math.PI) * 160;
  const hit = t - launch - 0.55;
  const shake = hit > 0 ? Math.sin(hit * 30) * 12 * Math.exp(-hit * 4) : 0;
  return (
    <Svg id={id}>
      <Lights id={id} t={t} />
      <Crowd id={id} t={t} y={160} rows={4} seed={3} />
      <rect x={0} y={300} width={VW} height={480} fill={`url(#${id}-pitch)`} />
      {[0, 2, 4].map((i) => <rect key={i} x={0} y={300 + i * 80} width={VW} height={80} fill="#fff" opacity={0.04} />)}
      <line x1={0} y1={690} x2={VW} y2={690} stroke="#fff" strokeWidth={4} opacity={0.5} />
      <g transform={`translate(${shake} 0)`} opacity={0.6}>
        {Array.from({ length: 9 }, (_, i) => <line key={`v${i}`} x1={700 + i * 25} y1={330} x2={700 + i * 25} y2={600} stroke="#fff" strokeWidth={2} />)}
        {Array.from({ length: 11 }, (_, i) => <line key={`h${i}`} x1={700} y1={330 + i * 27} x2={900} y2={330 + i * 27} stroke="#fff" strokeWidth={2} />)}
      </g>
      <path d="M 700 600 L 700 320 L 900 320 L 900 600" stroke="#fff" strokeWidth={14} fill="none" />
      <Athlete hx={hx} hy={470 - (t < runEnd ? 10 * Math.abs(Math.cos(t * 14)) : 0)} pose={q} p={p} />
      <Ball kind="soccer" x={bx} y={by} rot={t * 720} />
      <Confetti t={hit} seed={5} count={50} />
    </Svg>
  );
};

export const Basketball: React.FC<SceneProps> = ({ t, p }) => {
  const id = "bb";
  const hx = 330, ground = 620 - 224;
  const dribble: Pose = { ...STAND, lean: 0.12, thighF: 0.35, kneeF: 0.6, thighB: 0.05, kneeB: 0.5, armF: 0.75, elbowF: 0.5, armB: -0.3, elbowB: 0.6 };
  let q = dribble, hy = ground + 30, bx = 0, by = 0, swish = -1;
  if (t < 0.9) {
    const w = joints(hx, hy, q).armF;
    const d = Math.abs(Math.sin(t * Math.PI * 3.3));
    bx = w.wx + 10; by = lerp(600, w.wy + 34, d);
  } else {
    const k = t - 0.9;
    const crouch = clamp(k / 0.25), jump = clamp((k - 0.25) / 0.35);
    const up = Math.sin(clamp((k - 0.25) / 0.9) * Math.PI) * 140;
    let shot = mix<Pose>({ ...STAND, lean: 0.1, thighF: 0.7, kneeF: 1.4, thighB: 0.6, kneeB: 1.3, armF: 2.2, elbowF: 0.9, armB: 2.2, elbowB: 0.9 },
      { ...STAND, lean: -0.05, thighF: 0.05, kneeF: 0.15, thighB: -0.05, kneeB: 0.2, armF: 3.0, elbowF: 0.15, armB: 2.9, elbowB: 0.2 }, jump);
    if (crouch < 1) shot = mix<Pose>(dribble, shot, crouch);
    q = shot;
    hy = ground + 40 * (1 - jump) - up;
    const w = joints(hx, hy, q).armF;
    const hand = { x: w.wx, y: w.wy };
    const flight = clamp((k - 0.55) / 0.7);
    bx = flight > 0 ? lerp(hand.x, 735, flight) : hand.x;
    by = flight > 0 ? lerp(hand.y - 30, 280, flight) - Math.sin(flight * Math.PI) * 220 : hand.y - 30;
    if (flight >= 1) by = 280 + (k - 1.25) * 500;
    swish = k - 1.25;
  }
  return (
    <Svg id={id}>
      <Lights id={id} t={t} />
      <Crowd id={id} t={t} y={160} rows={3} seed={9} />
      <rect x={0} y={620} width={VW} height={160} fill={`url(#${id}-court)`} />
      {Array.from({ length: 12 }, (_, i) => <line key={i} x1={i * 80} y1={620} x2={i * 80 - 40} y2={780} stroke="#000" strokeWidth={3} opacity={0.25} />)}
      <rect x={860} y={140} width={18} height={480} fill="#9ca3af" />
      <rect x={770} y={150} width={100} height={150} fill="#fff" stroke="#ef4444" strokeWidth={8} />
      <ellipse cx={735} cy={270} rx={52} ry={10} fill="none" stroke="#f97316" strokeWidth={8} />
      <path d="M 685 272 L 700 340 L 770 340 L 785 272" fill="none" stroke="#fff" strokeWidth={4} opacity={0.8}
        transform={swish > 0 && swish < 0.4 ? `translate(0 ${Math.sin(swish * 25) * 6})` : undefined} />
      <Athlete hx={hx} hy={hy} pose={q} p={p} />
      <Ball kind="basket" x={bx} y={Math.min(by, 600)} rot={t * 400} />
      <Confetti t={swish} seed={13} count={40} />
    </Svg>
  );
};

export const Lifter: React.FC<SceneProps> = ({ t, p }) => {
  const id = "lift";
  const cycle = 1.1, rep = Math.floor(t / cycle), ph = (t % cycle) / cycle;
  const down = ph < 0.5 ? easeOut(ph / 0.5) : 1 - easeOut((ph - 0.5) / 0.5);
  const stand: Pose = { ...STAND, lean: 0.08, armF: -0.9, elbowF: -1.9, armB: -0.9, elbowB: -1.9 };
  const squat: Pose = { lean: 0.55, thighF: 1.35, kneeF: 1.9, thighB: 1.3, kneeB: 1.85, armF: -0.6, elbowF: -2.2, armB: -0.6, elbowB: -2.2 };
  const q = mix<Pose>(stand, squat, down);
  const L = 112, ankleX = 470, ankleY = 610;
  const hx = ankleX - (Math.sin(q.thighF) + Math.sin(q.thighF - q.kneeF)) * L;
  const hy = ankleY - (Math.cos(q.thighF) + Math.cos(q.thighF - q.kneeF)) * L;
  const sx = hx + Math.sin(q.lean) * 150, sy = hy - Math.cos(q.lean) * 150;
  const n = Math.min(rep + (ph > 0.5 ? 1 : 0), 99);
  return (
    <Svg id={id}>
      <Lights id={id} t={t} />
      <rect x={0} y={640} width={VW} height={140} fill={`url(#${id}-gym)`} />
      <rect x={180} y={620} width={580} height={24} rx={6} fill="#3b2410" />
      <Athlete hx={hx} hy={hy} pose={q} p={p} />
      <g transform={`translate(${sx - 10} ${sy - 6})`}>
        <line x1={-230} y1={0} x2={230} y2={0} stroke="#d1d5db" strokeWidth={12} strokeLinecap="round" />
        {[-200, -170, 170, 200].map((x, i) => (
          <rect key={x} x={x - 12} y={i % 3 === 0 ? -70 : -90} width={24} height={i % 3 === 0 ? 140 : 180} rx={6} fill={i % 3 === 0 ? "var(--accent2)" : "var(--accent)"} />
        ))}
      </g>
      <text x={470} y={120} fill="var(--accent)" fontFamily="Display, sans-serif" fontWeight={900} fontSize={110} textAnchor="middle">
        {`${n} ${p.reps_label || (n === 1 ? "REP" : "REPS")}`}
      </text>
    </Svg>
  );
};

export const Trophy: React.FC<SceneProps> = ({ t, p }) => {
  const id = "tro";
  const k = easeOut((t - 0.3) / 0.6);
  const q = mix<Pose>({ ...STAND, armF: 0.4, elbowF: 1.2, armB: 0.4, elbowB: 1.2 }, { ...STAND, lean: -0.05, armF: 2.95, elbowF: 0.1, armB: 3.15, elbowB: 0.1 }, k);
  const jump = Math.max(0, Math.sin(clamp((t - 0.9) / 0.5) * Math.PI)) * 40;
  const hy = 600 - 224 - jump;
  const sx = 470 + Math.sin(q.lean) * 150, sy = hy - Math.cos(q.lean) * 150;
  const hand = (a: number, e: number) => ({ x: sx + Math.sin(a) * 86 + Math.sin(a + e) * 80, y: sy + Math.cos(a) * 86 + Math.cos(a + e) * 80 });
  const hf = hand(q.armF, q.elbowF), hb = hand(q.armB, q.elbowB);
  return (
    <Svg id={id}>
      <Lights id={id} t={t} />
      <Crowd id={id} t={t} y={170} rows={4} seed={21} />
      <rect x={290} y={600} width={360} height={180} fill={`url(#${id}-podium)`} />
      <text x={470} y={715} fill="#0f172a" fontFamily="Display, sans-serif" fontWeight={900} fontSize={96} textAnchor="middle">1</text>
      <Athlete hx={470} hy={hy} pose={q} p={p} />
      <g transform={`translate(${(hf.x + hb.x) / 2} ${Math.min(hf.y, hb.y) + 10}) scale(${0.9 + 0.1 * k})`}>
        <path d="M -60 -150 L 60 -150 L 48 -70 Q 0 -20 -48 -70 Z" fill="#f5c518" />
        <path d="M -60 -140 Q -105 -120 -55 -85 M 60 -140 Q 105 -120 55 -85" stroke="#f5c518" strokeWidth={12} fill="none" />
        <rect x={-10} y={-45} width={20} height={40} fill="#d4a514" />
        <rect x={-40} y={-8} width={80} height={20} rx={4} fill="#d4a514" />
      </g>
      <Confetti t={t - 0.8} seed={17} count={80} />
    </Svg>
  );
};

export const SCENES: Record<string, React.FC<SceneProps>> = { runner: Runner, football: Football, basketball: Basketball, lifter: Lifter, trophy: Trophy };
