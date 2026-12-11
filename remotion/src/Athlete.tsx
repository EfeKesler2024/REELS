import React from "react";
import { safeColor, shade } from "./lib";

export const SKIN: Record<string, string> = { light: "#f2c9a8", medium: "#d9a477", tan: "#b9814f", brown: "#8d5524", dark: "#5a3a22" };

export type Pose = {
  lean: number; thighF: number; kneeF: number; thighB: number; kneeB: number;
  armF: number; elbowF: number; armB: number; elbowB: number;
};
export type AthleteParams = { skin?: string; kit?: string; kit2?: string; hair?: string; number?: string | number };

export const STAND: Pose = { lean: 0.03, thighF: 0.04, kneeF: 0.04, thighB: -0.04, kneeB: 0.04, armF: 0.15, elbowF: 0.2, armB: -0.15, elbowB: 0.2 };

export function runPose(phase: number, speed = 1): Pose {
  const s = Math.sin(phase), c = Math.cos(phase);
  return {
    lean: 0.16 * speed,
    thighF: 0.62 * s * speed + 0.12, kneeF: 0.3 + 1.25 * Math.max(0, c) * speed,
    thighB: -0.62 * s * speed + 0.12, kneeB: 0.3 + 1.25 * Math.max(0, -c) * speed,
    armF: -0.75 * s * speed, elbowF: 1.45, armB: 0.75 * s * speed, elbowB: 1.45,
  };
}

const T = 150, L = 112, UA = 86, FA = 80;
const dir = (a: number): [number, number] => [Math.sin(a), Math.cos(a)];

/** Joint positions for a pose; hip at (hx, hy). Angles: 0 = straight down, positive = forward (right). */
export function joints(hx: number, hy: number, q: Pose) {
  const sx = hx + Math.sin(q.lean) * T, sy = hy - Math.cos(q.lean) * T;
  const leg = (th: number, kn: number) => {
    const [a1, b1] = dir(th); const kx = hx + a1 * L, ky = hy + b1 * L;
    const s = th - kn; const [a2, b2] = dir(s); const ax = kx + a2 * L, ay = ky + b2 * L;
    return { th, s, a1, b1, a2, b2, kx, ky, ax, ay };
  };
  const arm = (a: number, e: number) => {
    const [a1, b1] = dir(a); const ex = sx + a1 * UA, ey = sy + b1 * UA;
    const [a2, b2] = dir(a + e); const wx = ex + a2 * FA, wy = ey + b2 * FA;
    return { a1, b1, ex, ey, wx, wy };
  };
  const head = { x: sx + Math.sin(q.lean + 0.1) * 56, y: sy - Math.cos(q.lean + 0.1) * 56 };
  return { hip: { x: hx, y: hy }, shoulder: { x: sx, y: sy }, head, legF: leg(q.thighF, q.kneeF), legB: leg(q.thighB, q.kneeB), armF: arm(q.armF, q.elbowF), armB: arm(q.armB, q.elbowB) };
}

type Seg = [number, number, number, number];
const Ln: React.FC<{ s: Seg; c: string; w: number }> = ({ s, c, w }) => (
  <line x1={s[0]} y1={s[1]} x2={s[2]} y2={s[3]} stroke={c} strokeWidth={w} strokeLinecap="round" />
);

/** Athletic, rim-lit, faceless figure. */
export const Athlete: React.FC<{ hx: number; hy: number; pose: Pose; p: AthleteParams; ghost?: number }> = ({ hx, hy, pose, p, ghost }) => {
  const skin = SKIN[p.skin || "medium"] || SKIN.medium;
  const kit = safeColor(p.kit, "#e11d48"), kit2 = safeColor(p.kit2, "#111827");
  const sk = shade(skin, 0.72), skB = shade(skin, 0.5), kt = shade(kit, 0.85), ktB = shade(kit, 0.55);
  const j = joints(hx, hy, pose);
  const { shoulder: S, legF, legB, armF, armB, head } = j;
  const px = Math.cos(pose.lean), py = Math.sin(pose.lean);
  const torso = `M ${hx - px * 30} ${hy - py * 30} L ${S.x - px * 46} ${S.y - py * 46} Q ${S.x} ${S.y - 14} ${S.x + px * 46} ${S.y + py * 46} L ${hx + px * 30} ${hy + py * 30} Z`;
  const legSegs = (l: ReturnType<typeof joints>["legF"]) => ({
    thigh: [hx, hy, l.kx, l.ky] as Seg, shin: [l.kx, l.ky, l.ax, l.ay] as Seg,
    bulk: [hx + l.a1 * 20, hy + l.b1 * 20, hx + l.a1 * 70, hy + l.b1 * 70] as Seg,
    calf: [l.kx + l.a2 * 18, l.ky + l.b2 * 18, l.kx + l.a2 * 52, l.ky + l.b2 * 52] as Seg,
    shorts: [hx, hy, hx + l.a1 * 48, hy + l.b1 * 48] as Seg,
    shoe: [l.ax - Math.cos(l.s) * 4, l.ay, l.ax + Math.cos(l.s) * 30, l.ay - Math.sin(l.s) * 30] as Seg,
  });
  const armSegs = (a: ReturnType<typeof joints>["armF"]) => ({
    upper: [S.x, S.y, a.ex, a.ey] as Seg, fore: [a.ex, a.ey, a.wx, a.wy] as Seg,
    delt: [S.x, S.y, S.x + a.a1 * 26, S.y + a.b1 * 26] as Seg,
  });
  const F = legSegs(legF), B = legSegs(legB), AF = armSegs(armF), AB = armSegs(armB);
  const hair = p.hair || "short";
  const style: React.CSSProperties = ghost ? { opacity: ghost } : { filter: `drop-shadow(0 0 3px ${kit}) drop-shadow(0 0 26px ${kit}99)` };
  const midX = (hx + S.x) / 2, midY = (hy + S.y) / 2;
  return (
    <g style={style}>
      <Ln s={AB.upper} c={skB} w={28} /><Ln s={AB.fore} c={skB} w={24} /><Ln s={AB.delt} c={ktB} w={40} />
      <Ln s={B.thigh} c={skB} w={34} /><Ln s={B.shin} c={skB} w={28} /><Ln s={B.bulk} c={skB} w={44} /><Ln s={B.calf} c={skB} w={36} />
      <Ln s={B.shorts} c={shade(kit2, 0.5)} w={50} /><Ln s={B.shoe} c="#94a3b8" w={24} />
      <path d={torso} fill={kt} stroke={kt} strokeWidth={18} strokeLinejoin="round" />
      <Ln s={[S.x, S.y, S.x + Math.sin(pose.lean) * 26, S.y - Math.cos(pose.lean) * 26]} c={sk} w={28} />
      {p.number != null && p.number !== "" ? (
        <text x={midX} y={midY + 6} fill="rgba(255,255,255,.85)" fontFamily="Display, sans-serif" fontWeight={900} fontSize={38}
          textAnchor="middle" dominantBaseline="middle" transform={`rotate(${pose.lean * 57.3} ${midX} ${midY})`}>{String(p.number).slice(0, 3)}</text>
      ) : null}
      <Ln s={F.thigh} c={sk} w={36} /><Ln s={F.shin} c={sk} w={30} /><Ln s={F.bulk} c={sk} w={48} /><Ln s={F.calf} c={sk} w={40} />
      <Ln s={F.shorts} c={shade(kit2, 0.8)} w={54} /><Ln s={F.shoe} c="#e2e8f0" w={26} />
      <ellipse cx={head.x} cy={head.y} rx={33} ry={38} fill={sk} transform={`rotate(${pose.lean * 40} ${head.x} ${head.y})`} />
      {hair !== "none" ? (
        <path fill="#0b0806" d={`M ${head.x - 37} ${head.y + 2} A 37 37 0 0 1 ${head.x + 37} ${head.y - 4} Q ${head.x + 8} ${head.y - 24} ${head.x - 37} ${head.y + 2} Z`} />
      ) : null}
      {hair === "bun" ? <circle cx={head.x - 30} cy={head.y - 26} r={16} fill="#0b0806" /> : null}
      {hair === "long" ? <Ln s={[head.x - 28, head.y - 10, head.x - 58, head.y + 36]} c="#0b0806" w={18} /> : null}
      <Ln s={AF.upper} c={sk} w={30} /><Ln s={AF.fore} c={sk} w={26} /><Ln s={AF.delt} c={kt} w={44} />
    </g>
  );
};
