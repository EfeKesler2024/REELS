import React from "react";
import { AbsoluteFill, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";

export const fontFaces = `
@font-face { font-family: "Inter"; src: url("${staticFile("Inter-Medium.otf")}"); font-weight: 500; }
@font-face { font-family: "Inter"; src: url("${staticFile("InterDisplay-Bold.otf")}"); font-weight: 700; }
@font-face { font-family: "Inter"; src: url("${staticFile("InterDisplay-Black.otf")}"); font-weight: 900; }`;

export const C = { bg: "#f6f6f7", card: "#ffffff", ink: "#111111", sub: "#6b6b6b", line: "#ececec", green: "#22c55e", red: "#ef4444" };

export const ease = (f: number, from: number, to: number) =>
  interpolate(f, [from, to], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });

export const usePop = (delay: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping: 14, stiffness: 160 } });
};

export const Screen: React.FC<{ title: string; tab: number; children: React.ReactNode }> = ({ title, tab, children }) => (
  <AbsoluteFill style={{ background: C.bg, fontFamily: "Inter, sans-serif", color: C.ink }}>
    <style>{fontFaces}</style>
    <div style={{ height: 110, display: "flex", alignItems: "center", padding: "0 34px", gap: 24, font: "700 40px Inter" }}>
      <span>←</span><span>{title}</span>
    </div>
    <div style={{ position: "absolute", left: 0, right: 0, top: 110, bottom: 120 }}>{children}</div>
    <TabBar active={tab} />
    <div style={{ position: "absolute", right: 30, bottom: 130, font: "500 22px Inter", color: "#a3a3a3" }}>Temsili görüntü</div>
  </AbsoluteFill>
);

const TABS = ["Ana Sayfa", "Egzersiz", "AI Koç", "İstatistik", "Profil"];
const ICONS = ["⌂", "⇆", "✦", "▮▮", "●"];
const TabBar: React.FC<{ active: number }> = ({ active }) => (
  <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 120, background: C.card, borderTop: `1px solid ${C.line}`,
    display: "flex", justifyContent: "space-around", alignItems: "center" }}>
    {TABS.map((t, i) => (
      <div key={t} style={{ textAlign: "center", font: `${i === active ? 700 : 500} 22px Inter`, color: i === active ? C.ink : "#8a8a8a" }}>
        <div style={{ width: 84, height: 44, margin: "0 auto 6px", borderRadius: 22, background: i === active ? "#e9e9ea" : "transparent",
          display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26 }}>{ICONS[i]}</div>
        {t}
      </div>
    ))}
  </div>
);

export const Card: React.FC<{ style?: React.CSSProperties; children: React.ReactNode }> = ({ style, children }) => (
  <div style={{ background: C.card, borderRadius: 32, padding: 32, margin: "0 34px", boxShadow: "0 6px 28px rgba(0,0,0,.05)", ...style }}>{children}</div>
);

export const Button: React.FC<{ label: string; pressed?: number; style?: React.CSSProperties }> = ({ label, pressed = 0, style }) => (
  <div style={{ background: C.ink, color: "#fff", borderRadius: 24, height: 96, display: "flex", alignItems: "center", justifyContent: "center",
    font: "700 34px Inter", transform: `scale(${1 - 0.05 * pressed})`, margin: "0 34px", ...style }}>{label}</div>
);

export const Bar: React.FC<{ value: number; color?: string }> = ({ value, color = C.ink }) => (
  <div style={{ height: 16, borderRadius: 8, background: "#eee", overflow: "hidden", marginTop: 10 }}>
    <div style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: "100%", background: color, borderRadius: 8 }} />
  </div>
);

export const Toast: React.FC<{ text: string; at: number }> = ({ text, at }) => {
  const p = usePop(at);
  return (
    <div style={{ position: "absolute", left: 60, right: 60, bottom: 40, background: "#1f1f1f", color: "#fff", borderRadius: 20, padding: "26px 30px",
      font: "500 28px Inter", opacity: p, transform: `translateY(${(1 - p) * 40}px)` }}>{text}</div>
  );
};
