import React from "react";

/* Shared drawing kit for the thumbnail-style cartoon: bold ink outlines, white round heads. */
export const INK = "#1a1a1a";
export const OUT = 10;
export type P = readonly [number, number];

export const rad = (d: number) => (d * Math.PI) / 180;
export const fromAng = (p: P, ang: number, len: number): P => [p[0] + Math.cos(rad(ang)) * len, p[1] + Math.sin(rad(ang)) * len];

/** Two-bone IK: joint and end points reaching for `to` (clamped to reach). bend = ±1 picks the elbow/knee side. */
export function ik(from: P, to: P, l1: number, l2: number, bend: number): [P, P] {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const d = Math.max(1, Math.min(Math.hypot(dx, dy), l1 + l2 - 0.5));
  const base = Math.atan2(dy, dx);
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const j: P = [from[0] + Math.cos(base + bend * a) * l1, from[1] + Math.sin(base + bend * a) * l1];
  const e: P = [j[0] + Math.cos(Math.atan2(to[1] - j[1], to[0] - j[0])) * l2, j[1] + Math.sin(Math.atan2(to[1] - j[1], to[0] - j[0])) * l2];
  return [j, e];
}

/** Outlined limb: thick ink stroke under a slightly thinner fill stroke. */
export const Limb: React.FC<{ pts: P[]; w: number; fill?: string }> = ({ pts, w, fill = "#fff" }) => {
  const d = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <polyline points={d} stroke={INK} strokeWidth={w + OUT * 2} />
      <polyline points={d} stroke={fill} strokeWidth={w} />
    </g>
  );
};

export const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};
export const shadeHex = (hex: string, f: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
};

/* ---------- props (items) ---------- */
export const Football: React.FC<{ x: number; y: number; r?: number; spin?: number }> = ({ x, y, r = 44, spin = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${spin})`}>
    <circle r={r} fill="#fff" stroke={INK} strokeWidth={8} />
    <polygon points={[0, 1, 2, 3, 4].map((k) => { const a = rad(k * 72 - 90); return `${Math.cos(a) * r * 0.36},${Math.sin(a) * r * 0.36}`; }).join(" ")} fill={INK} />
    {[0, 1, 2, 3, 4].map((k) => { const a = rad(k * 72 - 90); return <line key={k} x1={Math.cos(a) * r * 0.36} y1={Math.sin(a) * r * 0.36} x2={Math.cos(a) * r * 0.95} y2={Math.sin(a) * r * 0.95} stroke={INK} strokeWidth={5} />; })}
  </g>
);

export const Basketball: React.FC<{ x: number; y: number; r?: number; spin?: number }> = ({ x, y, r = 46, spin = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${spin})`}>
    <circle r={r} fill="#f97316" stroke={INK} strokeWidth={8} />
    <line x1={-r} y1={0} x2={r} y2={0} stroke={INK} strokeWidth={5} />
    <line x1={0} y1={-r} x2={0} y2={r} stroke={INK} strokeWidth={5} />
    <path d={`M${-r * 0.7} ${-r * 0.7} Q${-r * 0.2} 0 ${-r * 0.7} ${r * 0.7}`} fill="none" stroke={INK} strokeWidth={5} />
    <path d={`M${r * 0.7} ${-r * 0.7} Q${r * 0.2} 0 ${r * 0.7} ${r * 0.7}`} fill="none" stroke={INK} strokeWidth={5} />
  </g>
);

export const Dumbbell: React.FC<{ x: number; y: number; ang: number; s?: number }> = ({ x, y, ang, s = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${ang}) scale(${s})`} stroke={INK} strokeWidth={8} strokeLinejoin="round">
    <rect x={-80} y={-9} width={160} height={18} rx={6} fill="#9ca3af" />
    {[-1, 1].map((k) => (
      <g key={k}>
        <rect x={k > 0 ? 44 : -74} y={-46} width={30} height={92} rx={10} fill="#374151" />
        <rect x={k > 0 ? 70 : -92} y={-34} width={22} height={68} rx={8} fill="#4b5563" />
      </g>
    ))}
  </g>
);

export const Trophy: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke={INK} strokeWidth={9} strokeLinejoin="round">
    <path d="M-100 -30 Q-170 -40 -150 -120 Q-140 -160 -95 -150" fill="none" stroke={INK} strokeWidth={26} strokeLinecap="round" />
    <path d="M-100 -30 Q-170 -40 -150 -120 Q-140 -160 -95 -150" fill="none" stroke="#fbbf24" strokeWidth={10} strokeLinecap="round" />
    <path d="M100 -30 Q170 -40 150 -120 Q140 -160 95 -150" fill="none" stroke={INK} strokeWidth={26} strokeLinecap="round" />
    <path d="M100 -30 Q170 -40 150 -120 Q140 -160 95 -150" fill="none" stroke="#fbbf24" strokeWidth={10} strokeLinecap="round" />
    <path d="M-110 -200 H110 Q110 -40 0 -10 Q-110 -40 -110 -200 Z" fill="#fbbf24" />
    <path d="M-70 -180 Q-70 -80 -20 -45" fill="none" stroke="#fff7cc" strokeWidth={14} strokeLinecap="round" />
    <ellipse cx={0} cy={-200} rx={110} ry={20} fill="#f59e0b" />
    <rect x={-22} y={-14} width={44} height={40} fill="#f59e0b" />
    <rect x={-60} y={24} width={120} height={30} rx={6} fill="#92400e" />
  </g>
);

export const Phone: React.FC<{ x: number; y: number; s?: number; glow?: boolean }> = ({ x, y, s = 1, glow = true }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {glow ? <circle r={120} fill="#9be7ff" opacity={0.25} /> : null}
    <rect x={-46} y={-80} width={92} height={160} rx={16} fill="#111827" stroke={INK} strokeWidth={8} />
    <rect x={-36} y={-66} width={72} height={126} rx={8} fill="#38bdf8" />
    <rect x={-26} y={-52} width={52} height={10} rx={5} fill="#fff" opacity={0.85} />
    <rect x={-26} y={-34} width={36} height={10} rx={5} fill="#fff" opacity={0.6} />
    <rect x={-26} y={-6} width={52} height={40} rx={8} fill="#c6ff00" opacity={0.9} />
  </g>
);

export const Mic: React.FC<{ x: number; y: number; s?: number; color?: string }> = ({ x, y, s = 1, color = "#ef4444" }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke={INK} strokeWidth={7}>
    <rect x={-6} y={0} width={12} height={90} fill="#374151" />
    <rect x={-22} y={-30} width={44} height={44} rx={10} fill={color} />
    <ellipse cx={0} cy={-34} rx={20} ry={22} fill="#9ca3af" />
  </g>
);

/* ---------- comic bits ---------- */
export const Burst: React.FC<{ x: number; y: number; s: number; text: string; color?: string; rot?: number }> = ({ x, y, s, text, color = "#ef4444", rot = -10 }) => {
  const size = text.length <= 5 ? 70 : text.length <= 8 ? 54 : 42;
  const pts = Array.from({ length: 24 }, (_, i) => {
    const r = i % 2 ? 125 : 165, a = (i / 24) * Math.PI * 2;
    return `${(Math.cos(a) * r * 1.15).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
  }).join(" ");
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <polygon points={pts} fill={color} stroke={INK} strokeWidth={OUT} strokeLinejoin="round" />
      <text textAnchor="middle" y={size * 0.35} fontFamily="Display" fontWeight={900} fontSize={size} fill="#fff" stroke={INK} strokeWidth={10} paintOrder="stroke" strokeLinejoin="round">{text}</text>
    </g>
  );
};

export const Sparkle: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -40 L10 -10 L40 0 L10 10 L0 40 L-10 10 L-40 0 L-10 -10 Z" fill="#fff59d" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
);

/** Deterministic pseudo-random generator. */
export const rng = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
};
