import React from "react";
import { clamp, easeBack, easeOut } from "./lib";

/* Data visuals. t = seconds since the visual started. */
type V = { t: number; v: Record<string, any> };
const fmt = (n: number, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

const big: React.CSSProperties = { font: "900 230px Display, sans-serif", letterSpacing: -6, color: "var(--accent)", lineHeight: 1, textAlign: "center" };
const unit: React.CSSProperties = { font: "700 70px Display, sans-serif", color: "#fff", marginLeft: 12, letterSpacing: 0 };
const label: React.CSSProperties = { font: "700 46px Display, sans-serif", textTransform: "uppercase", letterSpacing: 3, opacity: 0.85, textAlign: "center", marginTop: 30 };
const col: React.CSSProperties = { display: "flex", flexDirection: "column", alignItems: "center" };

const Counter: React.FC<V> = ({ t, v }) => {
  const from = Number(v.from || 0), to = Number(v.to || 0), d = Math.min(3, Math.max(0, Number(v.decimals || 0)));
  const p = easeOut((t - 0.2) / 1.6);
  return (
    <div style={col}>
      <div style={{ ...big, transform: `scale(${0.8 + 0.2 * easeBack(t / 0.5)})` }}>
        {v.prefix || ""}{fmt(from + (to - from) * p, d)}{v.suffix ? <span style={unit}>{v.suffix}</span> : null}
      </div>
      <div style={{ ...label, opacity: clamp((t - 0.6) / 0.4) * 0.85 }}>{v.label || ""}</div>
    </div>
  );
};

const Scoreboard: React.FC<V> = ({ t, v }) => {
  const team = (name: string, score: any, i: number) => (
    <div style={{ width: 400, background: "rgba(255,255,255,.07)", border: "3px solid rgba(255,255,255,.18)", borderRadius: 36, padding: "36px 20px", textAlign: "center",
      transform: `translateX(${(1 - easeOut((t - i * 0.1) / 0.6)) * (i ? 600 : -600)}px)` }}>
      <div style={{ font: "900 56px Display, sans-serif", textTransform: "uppercase", overflowWrap: "anywhere" }}>{name}</div>
      <div style={{ font: "900 200px Display, sans-serif", color: "var(--accent)", lineHeight: 1.05, transform: `scale(${easeBack((t - 0.6 - i * 0.15) / 0.4)})` }}>{score}</div>
    </div>
  );
  return (
    <div style={col}>
      <div style={{ display: "flex", gap: 30 }}>{team(v.left, v.left_score, 0)}{team(v.right, v.right_score, 1)}</div>
      <div style={{ font: "700 40px Display, sans-serif", letterSpacing: 6, marginTop: 26, color: "var(--accent2)", opacity: clamp((t - 1.1) / 0.3) }}>{v.note || "FINAL"}</div>
    </div>
  );
};

const Bars: React.FC<V> = ({ t, v }) => {
  const items: any[] = (v.items || []).slice(0, 4);
  const max = Math.max(1, ...items.map((i) => Number(i.value) || 0));
  return (
    <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 34 }}>
      {items.map((it, i) => {
        const p = easeOut((t - 0.2 - i * 0.18) / 1.0), val = Number(it.value) || 0;
        return (
          <div key={i}>
            <div style={{ display: "flex", justifyContent: "space-between", font: "700 44px Display, sans-serif", marginBottom: 12, textTransform: "uppercase" }}>
              <span>{it.label}</span><span>{fmt(val * p, Number(v.decimals || 0))}{v.suffix || ""}</span>
            </div>
            <div style={{ height: 54, borderRadius: 27, background: "rgba(255,255,255,.1)", overflow: "hidden" }}>
              <div style={{ width: `${(val / max) * 100 * p}%`, height: "100%", borderRadius: 27, background: "linear-gradient(90deg, var(--accent2), var(--accent))" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

const Timer: React.FC<V> = ({ t, v }) => {
  const p = easeOut((t - 0.2) / 2.0);
  let text: string;
  if (v.minutes != null) text = Math.round(Number(v.minutes) * p) + "'";
  else {
    const s = Math.round(Math.max(0, Number(v.seconds || 0)) * p);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60, pad = (n: number) => String(n).padStart(2, "0");
    text = h ? `${h}:${pad(m)}:${pad(x)}` : `${pad(m)}:${pad(x)}`;
  }
  return (
    <div style={col}>
      <div style={{ font: "900 190px Display, sans-serif", fontVariantNumeric: "tabular-nums", letterSpacing: -4, color: "var(--accent)" }}>{text}</div>
      <div style={label}>{v.label || ""}</div>
    </div>
  );
};

const Pulse: React.FC<V> = ({ t, v }) => {
  const bpm = Number(v.bpm || 150);
  let d = "M0 130";
  for (let x = 0; x < 900; x += 150) d += ` L${x + 50} 130 L${x + 70} 40 L${x + 90} 220 L${x + 110} 130 L${x + 150} 130`;
  const beat = ((t * bpm) / 60) % 1;
  return (
    <div style={col}>
      <svg width={900} height={260} viewBox="0 0 900 260">
        <path d={d} fill="none" strokeWidth={12} strokeLinejoin="round" style={{ stroke: "var(--accent)" }} strokeDasharray={2400} strokeDashoffset={2400 * (1 - easeOut(t / 1.8))} />
      </svg>
      <div style={{ ...big, transform: `scale(${1 + 0.06 * Math.exp(-beat * 8)})` }}>
        {Math.round(bpm * easeOut((t - 0.2) / 1.2))}<span style={unit}>BPM</span>
      </div>
      <div style={label}>{v.label || ""}</div>
    </div>
  );
};

const Versus: React.FC<V> = ({ t, v }) => {
  const side: React.CSSProperties = { flex: 1, font: "900 72px Display, sans-serif", textTransform: "uppercase", textAlign: "center", overflowWrap: "anywhere" };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 30, width: "100%" }}>
      <div style={{ ...side, transform: `translateX(${(1 - easeOut(t / 0.5)) * -500}px)` }}>{v.left}</div>
      <div style={{ flex: "none", width: 170, height: 170, borderRadius: "50%", background: "var(--accent)", color: "#000", font: "900 76px Display, sans-serif",
        display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${easeBack((t - 0.4) / 0.4)}) rotate(${(1 - easeOut((t - 0.4) / 0.4)) * -90}deg)` }}>VS</div>
      <div style={{ ...side, transform: `translateX(${(1 - easeOut(t / 0.5)) * 500}px)` }}>{v.right}</div>
    </div>
  );
};

const Checklist: React.FC<V> = ({ t, v }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 40, width: "100%" }}>
    {(v.items || []).slice(0, 3).map((text: string, i: number) => {
      const p = easeOut((t - 0.2 - i * 0.45) / 0.35), done = t - 0.5 - i * 0.45 > 0.1;
      return (
        <div key={i} style={{ display: "flex", gap: 30, alignItems: "center", font: "700 52px Display, sans-serif", opacity: p, transform: `translateX(${(1 - p) * 80}px)` }}>
          <div style={{ flex: "none", width: 80, height: 80, borderRadius: 22, border: "5px solid var(--accent)", display: "flex", alignItems: "center", justifyContent: "center",
            background: done ? "var(--accent)" : "transparent", color: done ? "#000" : "transparent", font: "900 54px Display, sans-serif" }}>✓</div>
          <div>{text}</div>
        </div>
      );
    })}
  </div>
);

const Progress: React.FC<V> = ({ t, v }) => {
  const value = clamp(Number(v.value || 0) / 100), p = easeOut((t - 0.2) / 1.6), len = 2 * Math.PI * 220;
  return (
    <div style={col}>
      <div style={{ position: "relative", width: 520, height: 520 }}>
        <svg viewBox="0 0 520 520" style={{ position: "absolute", inset: 0, transform: "rotate(-90deg)" }}>
          <circle cx={260} cy={260} r={220} fill="none" strokeWidth={44} stroke="rgba(255,255,255,.1)" />
          <circle cx={260} cy={260} r={220} fill="none" strokeWidth={44} strokeLinecap="round" style={{ stroke: "var(--accent)" }} strokeDasharray={len} strokeDashoffset={len * (1 - value * p)} />
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", font: "900 150px Display, sans-serif", color: "var(--accent)" }}>
          {Math.round(Number(v.value || 0) * p)}{v.suffix || "%"}
        </div>
      </div>
      <div style={label}>{v.label || ""}</div>
    </div>
  );
};

export const VISUALS: Record<string, React.FC<V>> = { counter: Counter, scoreboard: Scoreboard, bars: Bars, timer: Timer, pulse: Pulse, versus: Versus, checklist: Checklist, progress: Progress };
