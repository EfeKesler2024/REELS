import React from "react";
import { INK, OUT, rng } from "./kit";

/* Backgrounds (1080x1920). Each set draws a back layer, an optional front layer (in front of the
 * cast) and says where up to three cast members stand. */
export const SETS = ["stadium", "court", "gym", "track", "living_room", "press", "podium", "street"] as const;
export type SetName = (typeof SETS)[number];
export type Spot = { x: number; y: number; s: number };
type SetProps = { t: number; score?: string };

const GROUND = 1650;
const defaultSpots = (n: number): Spot[] =>
  n <= 1 ? [{ x: 540, y: GROUND, s: 0.95 }]
  : n === 2 ? [{ x: 300, y: GROUND, s: 0.74 }, { x: 780, y: GROUND, s: 0.74 }]
  : [{ x: 190, y: GROUND, s: 0.6 }, { x: 540, y: GROUND - 20, s: 0.6 }, { x: 890, y: GROUND, s: 0.6 }];

const Crowd: React.FC<{ t: number; y0: number; y1: number; seed: number; dark?: boolean }> = ({ t, y0, y1, seed, dark }) => {
  const r = rng(seed);
  const cols = ["#ef4444", "#3b82f6", "#facc15", "#22c55e", "#f97316", "#a855f7", "#ffffff"];
  const out: React.ReactNode[] = [];
  let row = 0;
  for (let y = y0; y < y1; y += 62, row++) {
    for (let x = -20 + (row % 2) * 35; x < 1100; x += 70) {
      const c = cols[Math.floor(r() * cols.length)], ph = r() * 6, jump = Math.max(0, Math.sin(t * 6 + ph)) * 10;
      out.push(
        <g key={`${x}-${y}`} transform={`translate(${x} ${y - jump})`} opacity={dark ? 0.8 : 1}>
          <rect x={-24} y={6} width={48} height={50} rx={16} fill={c} stroke={INK} strokeWidth={5} />
          <circle r={20} fill={dark ? "#d4d4d8" : "#fff"} stroke={INK} strokeWidth={5} />
        </g>,
      );
    }
  }
  return <g>{out}</g>;
};

const Board: React.FC<{ x: number; y: number; text?: string; w?: number }> = ({ x, y, text, w = 420 }) =>
  text ? (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y={-70} width={w} height={140} rx={18} fill="#111827" stroke={INK} strokeWidth={OUT} />
      <rect x={-w / 2 + 14} y={-56} width={w - 28} height={112} rx={10} fill="#0b1020" />
      <text textAnchor="middle" y={30} fontFamily="Display" fontWeight={900} fontSize={88} fill="#fde047">{text.slice(0, 12)}</text>
    </g>
  ) : null;

const Floodlight: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g>
    <circle cx={x} cy={y} r={170} fill="#fff7c2" opacity={0.18} />
    <rect x={x - 70} y={y - 40} width={140} height={80} rx={10} fill="#e5e7eb" stroke={INK} strokeWidth={8} />
    {[0, 1, 2].map((i) => <circle key={i} cx={x - 40 + i * 40} cy={y} r={14} fill="#fffbe6" />)}
    <rect x={x - 8} y={y + 40} width={16} height={400} fill="#374151" stroke={INK} strokeWidth={6} />
  </g>
);

/* ---------- sets ---------- */
const Stadium: React.FC<SetProps> = ({ t, score }) => (
  <g>
    <defs>
      <linearGradient id="nsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b1430" /><stop offset="1" stopColor="#24346e" /></linearGradient>
    </defs>
    <rect width={1080} height={1920} fill="url(#nsky)" />
    {[[120, 160], [400, 90], [760, 140], [980, 260], [260, 330]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={4} fill="#fff" opacity={0.5 + 0.5 * Math.sin(t * 2 + i)} />)}
    <Floodlight x={130} y={430} />
    <Floodlight x={950} y={430} />
    <rect x={0} y={640} width={1080} height={470} fill="#1e293b" />
    <Crowd t={t} y0={680} y1={1080} seed={3} dark />
    <rect x={0} y={1080} width={1080} height={50} fill="#2563eb" stroke={INK} strokeWidth={8} />
    {[0, 1, 2, 3].map((i) => <rect key={i} x={20 + i * 270} y={1090} width={240} height={30} rx={6} fill={i % 2 ? "#facc15" : "#fff"} opacity={0.9} />)}
    {Array.from({ length: 8 }, (_, i) => <rect key={i} x={0} y={1130 + i * 100} width={1080} height={100} fill={i % 2 ? "#2f9e44" : "#37b24d"} />)}
    <path d="M0 1300 H1080" stroke="#fff" strokeWidth={8} opacity={0.8} />
    <ellipse cx={540} cy={1300} rx={260} ry={70} fill="none" stroke="#fff" strokeWidth={8} opacity={0.8} />
    {/* goal */}
    <g transform="translate(860 1150)">
      <rect x={-130} y={-150} width={260} height={150} fill="#fff" opacity={0.18} />
      {Array.from({ length: 9 }, (_, i) => <line key={i} x1={-130 + i * 32} y1={-150} x2={-130 + i * 32} y2={0} stroke="#fff" strokeWidth={3} opacity={0.6} />)}
      {Array.from({ length: 5 }, (_, i) => <line key={i} x1={-130} y1={-150 + i * 32} x2={130} y2={-150 + i * 32} stroke="#fff" strokeWidth={3} opacity={0.6} />)}
      <path d="M-130 0 V-150 H130 V0" fill="none" stroke="#fff" strokeWidth={14} />
    </g>
    <Board x={540} y={560} text={score} />
  </g>
);

const Court: React.FC<SetProps> = ({ t, score }) => (
  <g>
    <rect width={1080} height={1920} fill="#151a2e" />
    {[200, 540, 880].map((x, i) => <path key={i} d={`M${x - 40} 0 L${x - 220} 1300 L${x + 220} 1300 L${x + 40} 0 Z`} fill="#fff6d5" opacity={0.06 + 0.03 * Math.sin(t * 2 + i)} />)}
    <Crowd t={t} y0={620} y1={1180} seed={11} dark />
    <rect x={0} y={1200} width={1080} height={720} fill="#e3a15f" />
    {Array.from({ length: 12 }, (_, i) => <line key={i} x1={0} y1={1240 + i * 60} x2={1080} y2={1240 + i * 60} stroke="#c9844a" strokeWidth={4} />)}
    <rect x={0} y={1200} width={1080} height={20} fill="#7c2d12" />
    <path d="M760 1300 H1080 V1720 H760 Z" fill="#dc2626" opacity={0.75} stroke="#fff" strokeWidth={8} />
    <path d="M760 1510 m-120 0 a120 120 0 0 0 240 0" fill="none" stroke="#fff" strokeWidth={8} opacity={0.8} />
    {/* hoop */}
    <rect x={985} y={700} width={22} height={560} fill="#4b5563" stroke={INK} strokeWidth={6} />
    <rect x={820} y={680} width={190} height={130} rx={6} fill="#fff" stroke={INK} strokeWidth={OUT} />
    <rect x={870} y={720} width={90} height={60} fill="none" stroke="#ef4444" strokeWidth={7} />
    <ellipse cx={880} cy={830} rx={70} ry={16} fill="none" stroke="#f97316" strokeWidth={12} />
    {Array.from({ length: 6 }, (_, i) => <line key={i} x1={815 + i * 26} y1={836} x2={835 + i * 18} y2={930} stroke="#fff" strokeWidth={4} />)}
    <Board x={400} y={560} text={score} />
  </g>
);

const Gym: React.FC<SetProps> = ({ t }) => (
  <g>
    <defs>
      <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffcf8a" /><stop offset="1" stopColor="#f0954b" /></linearGradient>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6d4aa8" /><stop offset="0.55" stopColor="#ff7a59" /><stop offset="1" stopColor="#ffc46b" /></linearGradient>
      <radialGradient id="lamp" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#fff3c4" stopOpacity="0.85" /><stop offset="1" stopColor="#fff3c4" stopOpacity="0" /></radialGradient>
    </defs>
    <rect width={1080} height={1920} fill="url(#wall)" />
    {Array.from({ length: 9 }, (_, i) => <line key={i} x1={i * 130 - 20} y1={1000} x2={i * 130 - 20} y2={1390} stroke="#d8783a" strokeWidth={6} />)}
    <rect x={0} y={990} width={1080} height={16} fill="#c4682f" />
    <rect x={640} y={520} width={380} height={420} rx={14} fill="url(#sky)" stroke="#5b3a1e" strokeWidth={22} />
    <circle cx={830} cy={820} r={70} fill="#ffe08a" />
    <path d="M652 940 V830 h40 v-60 h50 v90 h30 v-130 h60 v150 h40 v-90 h50 v60 h40 v-40 h46 V940 Z" fill="#4a2c6b" />
    <line x1={830} y1={520} x2={830} y2={940} stroke="#5b3a1e" strokeWidth={14} />
    <g transform="rotate(-4 220 700)">
      <rect x={90} y={560} width={260} height={300} rx={10} fill="#fff7e6" stroke={INK} strokeWidth={OUT} />
      <rect x={110} y={580} width={220} height={180} rx={8} fill="#ef4444" />
      <path d="M170 720 q10 -80 60 -90 q30 -6 40 20 q-30 -4 -40 20 q40 -10 50 30 q-20 30 -110 20 Z" fill="#fff" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
      <text x={220} y={830} textAnchor="middle" fontFamily="Display" fontWeight={900} fontSize={54} fill={INK}>GYM</text>
    </g>
    <circle cx={540} cy={420} r={200} fill="url(#lamp)" opacity={0.7 + 0.1 * Math.sin(t * 3)} />
    <rect x={40} y={1150} width={330} height={24} rx={6} fill="#6b4a2e" stroke={INK} strokeWidth={8} />
    <rect x={40} y={1290} width={330} height={24} rx={6} fill="#6b4a2e" stroke={INK} strokeWidth={8} />
    {[["#ef4444", 1120], ["#f59e0b", 1260]].map(([c, y], r) => [0, 1, 2].map((k) => (
      <g key={`${r}${k}`} transform={`translate(${110 + k * 100} ${y})`} stroke={INK} strokeWidth={6}>
        <rect x={-34} y={-6} width={68} height={12} fill="#9ca3af" />
        <rect x={-44} y={-24} width={20} height={48} rx={6} fill={c as string} />
        <rect x={24} y={-24} width={20} height={48} rx={6} fill={c as string} />
      </g>
    )))}
    <rect x={0} y={1390} width={1080} height={530} fill="#4a3d36" />
    <rect x={0} y={1384} width={1080} height={14} fill="#8a5a33" />
    {Array.from({ length: 11 }, (_, i) => <line key={i} x1={540 + (i - 5) * 110} y1={1398} x2={540 + (i - 5) * 330} y2={1920} stroke="#1f1a17" strokeWidth={5} opacity={0.6} />)}
  </g>
);

const Track: React.FC<SetProps> = ({ t, score }) => (
  <g>
    <defs><linearGradient id="dsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5ec8ff" /><stop offset="1" stopColor="#c8ecff" /></linearGradient></defs>
    <rect width={1080} height={1920} fill="url(#dsky)" />
    {[[160, 260, 1], [780, 200, 1.3], [520, 420, 0.8]].map(([x, y, s], i) => (
      <g key={i} transform={`translate(${((x + t * 20 * (i + 1)) % 1300) - 110} ${y}) scale(${s})`} fill="#fff" stroke={INK} strokeWidth={6}>
        <path d="M-90 20 Q-100 -20 -55 -25 Q-40 -70 10 -55 Q50 -80 75 -35 Q115 -30 105 20 Z" />
      </g>
    ))}
    <rect x={0} y={700} width={1080} height={480} fill="#334155" />
    <Crowd t={t} y0={740} y1={1150} seed={21} />
    <rect x={0} y={1160} width={1080} height={40} fill="#16a34a" stroke={INK} strokeWidth={6} />
    <rect x={0} y={1200} width={1080} height={720} fill="#d9534f" />
    {Array.from({ length: 7 }, (_, i) => <line key={i} x1={0} y1={1240 + i * 100} x2={1080} y2={1240 + i * 100 + i * 20} stroke="#fff" strokeWidth={8} opacity={0.9} />)}
    {Array.from({ length: 14 }, (_, i) => <rect key={i} x={880 + (i % 2) * 40} y={1200 + Math.floor(i / 2) * 103} width={40} height={52} fill={INK} opacity={0.85} />)}
    <Board x={540} y={560} text={score} />
  </g>
);

const LivingRoom: React.FC<SetProps> = ({ t, score }) => (
  <g>
    <rect width={1080} height={1920} fill="#7c5cbf" />
    <rect x={0} y={0} width={1080} height={1920} fill="#8d6bd1" opacity={0.5} />
    {Array.from({ length: 10 }, (_, i) => <rect key={i} x={i * 120} y={0} width={60} height={1300} fill="#9a7be0" opacity={0.35} />)}
    {/* window */}
    <rect x={760} y={480} width={260} height={360} rx={12} fill="#1e2a5a" stroke="#4b2e83" strokeWidth={18} />
    <circle cx={920} cy={580} r={44} fill="#fef3c7" />
    <circle cx={940} cy={565} r={40} fill="#1e2a5a" />
    {/* TV */}
    <rect x={140} y={540} width={560} height={360} rx={20} fill="#111827" stroke={INK} strokeWidth={OUT} />
    <rect x={165} y={565} width={510} height={310} rx={8} fill="#2f9e44" />
    <path d="M420 565 V875" stroke="#fff" strokeWidth={5} opacity={0.7} />
    <circle cx={420} cy={720} r={50} fill="none" stroke="#fff" strokeWidth={5} opacity={0.7} />
    <circle cx={420 + 180 * Math.sin(t * 1.7)} cy={720 + 90 * Math.sin(t * 2.3)} r={12} fill="#fff" stroke={INK} strokeWidth={3} />
    {[0, 1, 2, 3].map((i) => <circle key={i} cx={260 + i * 110 + 30 * Math.sin(t * 2 + i)} cy={660 + (i % 2) * 120} r={14} fill={i % 2 ? "#ef4444" : "#3b82f6"} stroke={INK} strokeWidth={3} />)}
    {score ? <g><rect x={180} y={580} width={170} height={56} rx={8} fill="#111827" /><text x={265} y={622} textAnchor="middle" fontFamily="Display" fontWeight={900} fontSize={40} fill="#fde047">{score.slice(0, 9)}</text></g> : null}
    <rect x={380} y={900} width={80} height={60} fill="#374151" stroke={INK} strokeWidth={8} />
    {/* sofa back */}
    <rect x={40} y={1180} width={1000} height={300} rx={60} fill="#e86a4a" stroke={INK} strokeWidth={OUT} />
    <rect x={0} y={1380} width={1080} height={540} fill="#c08552" />
    <ellipse cx={540} cy={1760} rx={520} ry={120} fill="#e6b980" stroke={INK} strokeWidth={8} />
    {/* lamp */}
    <rect x={930} y={950} width={14} height={300} fill="#374151" />
    <path d="M880 960 L990 960 L960 880 L910 880 Z" fill="#fde68a" stroke={INK} strokeWidth={8} />
    <circle cx={937} cy={960} r={160} fill="#fff3c4" opacity={0.18} />
  </g>
);

const Press: React.FC<SetProps> = ({ t }) => {
  const r = rng(5);
  const flashes = Array.from({ length: 6 }, () => [r() * 1080, 560 + r() * 700, r() * 4] as const);
  return (
    <g>
      <rect width={1080} height={1920} fill="#1d4ed8" />
      {Array.from({ length: 14 }, (_, row) => Array.from({ length: 6 }, (_, col) => (
        <g key={`${row}${col}`} transform={`translate(${90 + col * 180 + (row % 2) * 90} ${520 + row * 110})`} opacity={0.35}>
          <circle r={26} fill="none" stroke="#fff" strokeWidth={7} />
          <path d="M-12 0 L0 -12 L12 0 L0 12 Z" fill="#fff" />
        </g>
      )))}
      {flashes.map(([x, y, ph], i) => {
        const k = Math.max(0, Math.sin(t * 5 + ph * 3));
        return k > 0.9 ? <circle key={i} cx={x} cy={y} r={80 * k} fill="#fff" opacity={(k - 0.9) * 8} /> : null;
      })}
    </g>
  );
};
const PressFront: React.FC<SetProps> = () => (
  <g>
    <rect x={-20} y={1400} width={1120} height={540} fill="#0f172a" stroke={INK} strokeWidth={OUT} />
    <rect x={-20} y={1390} width={1120} height={40} fill="#334155" stroke={INK} strokeWidth={8} />
    {[[380, "#ef4444"], [470, "#22c55e"], [560, "#facc15"], [650, "#3b82f6"]].map(([x, c], i) => (
      <g key={i} transform={`rotate(${(i - 1.5) * 8} ${x} 1400)`}>
        <rect x={(x as number) - 6} y={1300} width={12} height={100} fill="#374151" stroke={INK} strokeWidth={5} />
        <rect x={(x as number) - 22} y={1260} width={44} height={50} rx={10} fill={c as string} stroke={INK} strokeWidth={6} />
      </g>
    ))}
    <rect x={160} y={1340} width={40} height={60} rx={8} fill="#93c5fd" stroke={INK} strokeWidth={6} />
    <rect x={880} y={1340} width={40} height={60} rx={8} fill="#93c5fd" stroke={INK} strokeWidth={6} />
  </g>
);

const Podium: React.FC<SetProps> = ({ t }) => (
  <g>
    <rect width={1080} height={1920} fill="#160d2e" />
    {[[180, -10], [540, 0], [900, 10]].map(([x, a], i) => (
      <path key={i} transform={`rotate(${a as number + 6 * Math.sin(t + i)} ${x} 0)`} d={`M${x - 30} 0 L${(x as number) - 260} 1500 L${(x as number) + 260} 1500 L${(x as number) + 30} 0 Z`} fill="#fff3c4" opacity={0.1} />
    ))}
    <Crowd t={t} y0={700} y1={1180} seed={8} dark />
    <rect x={0} y={1250} width={1080} height={670} fill="#2a1a4a" />
    {[[540, 1380, 1, "#fbbf24"], [240, 1470, 2, "#d1d5db"], [840, 1530, 3, "#d97706"]].map(([x, y, n, c]) => (
      <g key={n as number}>
        <rect x={(x as number) - 150} y={y as number} width={300} height={1920 - (y as number)} fill={c as string} stroke={INK} strokeWidth={OUT} />
        <text x={x as number} y={(y as number) + 150} textAnchor="middle" fontFamily="Display" fontWeight={900} fontSize={120} fill="#fff" stroke={INK} strokeWidth={10} paintOrder="stroke">{n as number}</text>
      </g>
    ))}
    {Array.from({ length: 60 }, (_, i) => {
      const r = rng(i + 1); const x = r() * 1080, sp = 120 + r() * 160, ph = r() * 2000;
      const y = (ph + t * sp) % 1500 + 450;
      return <rect key={i} x={x + 20 * Math.sin(t * 3 + i)} y={y} width={14} height={24} fill={["#facc15", "#ef4444", "#22c55e", "#3b82f6", "#fff"][i % 5]} transform={`rotate(${t * 200 + i * 40} ${x} ${y})`} />;
    })}
  </g>
);

const Street: React.FC<SetProps> = ({ t }) => (
  <g>
    <defs><linearGradient id="ssky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7dd3fc" /><stop offset="1" stopColor="#fde68a" /></linearGradient></defs>
    <rect width={1080} height={1920} fill="url(#ssky)" />
    {[[0, 620, 230, "#f87171"], [210, 520, 260, "#60a5fa"], [450, 700, 200, "#fbbf24"], [630, 560, 240, "#34d399"], [850, 650, 250, "#a78bfa"]].map(([x, y, w, c], i) => (
      <g key={i}>
        <rect x={x as number} y={y as number} width={w as number} height={1400 - (y as number)} fill={c as string} stroke={INK} strokeWidth={OUT} />
        {Array.from({ length: 12 }, (_, k) => (
          <rect key={k} x={(x as number) + 30 + (k % 3) * (((w as number) - 60) / 3)} y={(y as number) + 40 + Math.floor(k / 3) * 150} width={((w as number) - 120) / 3} height={90} rx={6}
            fill="#fef9c3" stroke={INK} strokeWidth={5} opacity={0.9} />
        ))}
      </g>
    ))}
    <rect x={0} y={1390} width={1080} height={120} fill="#d6d3d1" stroke={INK} strokeWidth={8} />
    <rect x={0} y={1510} width={1080} height={410} fill="#57534e" />
    {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={((i * 260 - t * 200) % 1300 + 1300) % 1300 - 120} y={1700} width={140} height={20} fill="#fef08a" />)}
    <g transform="translate(120 1390)">
      <rect x={-12} y={-200} width={24} height={200} fill="#78350f" stroke={INK} strokeWidth={6} />
      <circle cx={0} cy={-260} r={110} fill="#22c55e" stroke={INK} strokeWidth={OUT} />
    </g>
  </g>
);

const BACK: Record<SetName, React.FC<SetProps>> = { stadium: Stadium, court: Court, gym: Gym, track: Track, living_room: LivingRoom, press: Press, podium: Podium, street: Street };
const FRONT: Partial<Record<SetName, React.FC<SetProps>>> = { press: PressFront };

export const SetBack: React.FC<SetProps & { set: SetName }> = ({ set, ...p }) => { const C = BACK[set] || Stadium; return <C {...p} />; };
export const SetFront: React.FC<SetProps & { set: SetName }> = ({ set, ...p }) => { const C = FRONT[set]; return C ? <C {...p} /> : null; };

export function spots(set: SetName, n: number): Spot[] {
  if (set === "podium") return [{ x: 540, y: 1380, s: 0.62 }, { x: 240, y: 1470, s: 0.6 }, { x: 840, y: 1530, s: 0.6 }].slice(0, Math.max(1, n));
  if (set === "press") return (n <= 1 ? [{ x: 540, y: 1700, s: 0.9 }] : n === 2 ? [{ x: 320, y: 1700, s: 0.72 }, { x: 760, y: 1700, s: 0.72 }]
    : [{ x: 200, y: 1700, s: 0.6 }, { x: 540, y: 1700, s: 0.6 }, { x: 880, y: 1700, s: 0.6 }]);
  return defaultSpots(n);
}
