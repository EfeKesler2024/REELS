import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { Bar, Button, C, Card, Screen, Toast, ease, usePop } from "./ui";

/* All key moments happen in the first ~2.3 s: the reel shows each clip for about 2.4 s. */

export const MealLog: React.FC = () => {
  const f = useCurrentFrame();
  const typed = "650".slice(0, Math.floor(interpolate(f, [4, 22], [0, 3], { extrapolateRight: "clamp" })));
  const macros = ease(f, 22, 42);
  const press = f > 44 && f < 50 ? 1 : 0;
  const home = ease(f, 50, 60);
  const ring = ease(f, 54, 80);
  const item = usePop(62);
  const kcal = Math.round(1220 + 650 * ring);
  return (
    <Screen title={home < 0.5 ? "Add meal" : "Home"} tab={0}>
      <div style={{ position: "absolute", inset: 0, opacity: 1 - home }}>
        <Card style={{ marginTop: 10 }}>
          <div style={{ font: "500 28px Inter", color: C.sub }}>Calories</div>
          <div style={{ font: "900 96px Inter", letterSpacing: -2 }}>{typed || "0"}<span style={{ font: "500 36px Inter", color: C.sub }}> kcal</span></div>
        </Card>
        <Card style={{ marginTop: 24 }}>
          {[["Protein", 42, 150], ["Carbs", 70, 250], ["Fat", 21, 70]].map(([l, v, m]) => (
            <div key={l as string} style={{ marginBottom: 22 }}>
              <div style={{ display: "flex", justifyContent: "space-between", font: "500 30px Inter" }}>
                <span>{l}</span><span>{Math.round((v as number) * macros)} g</span></div>
              <Bar value={((v as number) / (m as number)) * macros} />
            </div>
          ))}
        </Card>
        <Button label="Add" pressed={press} style={{ marginTop: 34 }} />
      </div>
      <div style={{ position: "absolute", inset: 0, opacity: home }}>
        <Card style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 40 }}>
          <svg width="230" height="230" viewBox="0 0 230 230">
            <circle cx="115" cy="115" r="96" fill="none" stroke="#eee" strokeWidth="22" />
            <circle cx="115" cy="115" r="96" fill="none" stroke={C.ink} strokeWidth="22" strokeLinecap="round"
              strokeDasharray={603} strokeDashoffset={603 * (1 - kcal / 2300)} transform="rotate(-90 115 115)" />
            <text x="115" y="125" textAnchor="middle" fontFamily="Inter" fontWeight="900" fontSize="44">{kcal.toLocaleString("en-US")}</text>
          </svg>
          <div><div style={{ font: "700 38px Inter" }}>Calories</div><div style={{ font: "500 28px Inter", color: C.sub }}>Goal 2,300 kcal</div></div>
        </Card>
        <div style={{ margin: "34px 34px 14px", font: "700 34px Inter" }}>Eaten today</div>
        <Card style={{ padding: 26 }}><Row l="Breakfast" r="520 kcal" /></Card>
        <Card style={{ padding: 26, marginTop: 16 }}><Row l="Snack" r="700 kcal" /></Card>
        <Card style={{ padding: 26, marginTop: 16, opacity: item, transform: `translateY(${(1 - item) * 40}px)`, outline: `3px solid ${C.green}` }}>
          <Row l="Lunch" r="650 kcal" />
        </Card>
      </div>
    </Screen>
  );
};

const Row: React.FC<{ l: string; r: string }> = ({ l, r }) => (
  <div style={{ display: "flex", justifyContent: "space-between", font: "700 32px Inter" }}><span>{l}</span><span>{r}</span></div>
);

export const WorkoutLog: React.FC = () => {
  const f = useCurrentFrame();
  const chips = ["Walking", "Running", "Cycling", "Swimming", "Weights", "HIIT"];
  const sel = f > 8 ? 1 : -1;
  const mins = Math.round(30 * ease(f, 14, 36));
  const intensity = f > 38 ? 1 : 0;
  const kcal = Math.round(310 * ease(f, 40, 58));
  const press = f > 58 && f < 64 ? 1 : 0;
  return (
    <Screen title="Add workout" tab={1}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, margin: "10px 34px 0" }}>
        {chips.map((c, i) => (
          <div key={c} style={{ height: 80, borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", font: "700 30px Inter",
            background: i === sel ? C.ink : "#e9e9ea", color: i === sel ? "#fff" : C.ink, transform: i === sel ? `scale(${1 + 0.04 * Math.sin(f / 3) * (f < 20 ? 1 : 0)})` : "none" }}>{c}</div>
        ))}
      </div>
      <Card style={{ marginTop: 28 }}>
        <div style={{ font: "500 28px Inter", color: C.sub }}>Duration</div>
        <div style={{ font: "900 84px Inter" }}>{mins}<span style={{ font: "500 34px Inter", color: C.sub }}> min</span></div>
        <div style={{ display: "flex", gap: 14, marginTop: 18 }}>
          {["Light", "Moderate", "Intense"].map((x, i) => (
            <div key={x} style={{ flex: 1, height: 70, borderRadius: 18, display: "flex", alignItems: "center", justifyContent: "center", font: "700 28px Inter",
              background: intensity && i === 1 ? C.ink : "#e9e9ea", color: intensity && i === 1 ? "#fff" : C.ink }}>{x}</div>
          ))}
        </div>
      </Card>
      <Card style={{ marginTop: 24 }}>
        <div style={{ font: "500 28px Inter", color: C.sub }}>Calories burned</div>
        <div style={{ font: "900 84px Inter", color: kcal ? C.ink : "#bbb" }}>{kcal}<span style={{ font: "500 34px Inter", color: C.sub }}> kcal</span></div>
      </Card>
      <Button label="Add" pressed={press} style={{ marginTop: 28 }} />
      <Toast text="✓ Running · 30 min · 310 kcal saved" at={62} />
    </Screen>
  );
};

export const AiCoach: React.FC = () => {
  const f = useCurrentFrame();
  const q = usePop(2);
  const answer = "In the first hour after the match, have protein and carbs, drink plenty of water, stretch lightly and sleep at least 8 hours.";
  const shown = answer.slice(0, Math.floor(interpolate(f, [24, 66], [0, answer.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
  const dots = f > 12 && f < 24;
  return (
    <Screen title="Ask AI Coach" tab={2}>
      <div style={{ position: "absolute", top: 10, right: 34, font: "500 22px Inter", color: C.sub, textAlign: "right" }}>Left today: 3 questions</div>
      <div style={{ display: "flex", justifyContent: "flex-end", margin: "80px 34px 0", opacity: q, transform: `translateY(${(1 - q) * 30}px)` }}>
        <div style={{ background: C.ink, color: "#fff", borderRadius: "30px 30px 8px 30px", padding: "24px 30px", font: "500 32px Inter", maxWidth: 540 }}>
          How do I recover after a match?</div>
      </div>
      <div style={{ display: "flex", gap: 18, margin: "34px 34px 0", alignItems: "flex-start" }}>
        <div style={{ font: "900 34px Inter", marginTop: 14 }}>✦</div>
        <div style={{ background: C.card, borderRadius: "30px 30px 30px 8px", padding: "24px 30px", font: "500 32px Inter", lineHeight: 1.4, maxWidth: 560,
          boxShadow: "0 6px 28px rgba(0,0,0,.05)", minHeight: 90 }}>
          {dots ? <span style={{ letterSpacing: 6, color: C.sub }}>{"•".repeat(1 + (Math.floor(f / 4) % 3))}</span> : shown}
          {!dots && shown.length < answer.length && f >= 24 ? <span style={{ opacity: f % 10 < 5 ? 1 : 0 }}>▍</span> : null}
        </div>
      </div>
      <div style={{ position: "absolute", left: 34, right: 34, bottom: 30, height: 96, borderRadius: 48, background: C.card, border: `2px solid ${C.line}`,
        display: "flex", alignItems: "center", padding: "0 34px", font: "500 30px Inter", color: "#aaa" }}>Ask a question...</div>
    </Screen>
  );
};

/* Program generation, complete flow (6.8 s): goal -> days -> place -> AI builds -> full plan -> save. */
const Step: React.FC<{ f: number; from: number; to: number; n: number; q: string; options: string[]; pick: number; pickAt: number }> = ({ f, from, to, n, q, options, pick, pickAt }) => {
  const enter = ease(f, from, from + 8), leave = ease(f, to - 8, to);
  if (f < from - 1 || f > to + 1) return null;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: enter * (1 - leave), transform: `translateX(${(1 - enter) * 120 - leave * 120}px)` }}>
      <div style={{ display: "flex", gap: 10, margin: "14px 34px 0" }}>
        {[1, 2, 3].map((k) => <div key={k} style={{ flex: 1, height: 10, borderRadius: 5, background: k <= n ? C.ink : "#ddd" }} />)}
      </div>
      <div style={{ margin: "40px 34px 0", font: "500 26px Inter", color: C.sub }}>Step {n} of 3</div>
      <div style={{ margin: "10px 34px 34px", font: "900 50px Inter", lineHeight: 1.1 }}>{q}</div>
      {options.map((o, i) => {
        const on = i === pick && f >= pickAt;
        const pp = usePopAt(f, from + 4 + i * 3);
        return (
          <div key={o} style={{ height: 104, borderRadius: 26, margin: "0 34px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 32px",
            font: "700 34px Inter", background: on ? C.ink : C.card, color: on ? "#fff" : C.ink, boxShadow: "0 6px 28px rgba(0,0,0,.05)",
            opacity: pp, transform: `translateY(${(1 - pp) * 30}px) scale(${on && f < pickAt + 5 ? 0.97 : 1})` }}>
            <span>{o}</span><span style={{ font: "900 34px Inter" }}>{on ? "✓" : ""}</span>
          </div>
        );
      })}
    </div>
  );
};
const usePopAt = (f: number, at: number) => ease(f, at, at + 8);

export const Program: React.FC = () => {
  const f = useCurrentFrame();
  const gen = f >= 112 && f < 152;
  const res = f >= 150;
  const bar = ease(f, 114, 148);
  const msgs = ["Analyzing your goal…", "Balancing muscle groups…", "Building your week…"];
  const msg = msgs[Math.min(2, Math.floor((f - 112) / 13))];
  const days = [["Day 2 · Lower body", "Squat 4×6 · Romanian deadlift 3×8 · Lunges 3×10 · Leg curl 3×12"],
    ["Day 3 · Push", "Overhead press 4×8 · Dips 3×10 · Lateral raise 3×12 · Triceps pushdown 3×12"],
    ["Day 4 · Pull + core", "Deadlift 3×5 · Pull-ups 3×8 · Face pull 3×12 · Plank 3×45 s"]];
  const day1 = ["Bench press 4×8", "Incline dumbbell press 3×10", "Barbell row 4×10", "Lat pulldown 3×12", "Biceps curl 3×12"];
  const press = f > 186 && f < 192 ? 1 : 0;
  return (
    <Screen title={res ? "Your program" : "Create program"} tab={2}>
      <Step f={f} from={0} to={40} n={1} q="What's your goal?" options={["Build muscle", "Lose fat", "Get stronger", "Improve endurance"]} pick={0} pickAt={16} />
      <Step f={f} from={38} to={76} n={2} q="How many days a week?" options={["2 days", "3 days", "4 days", "5 days"]} pick={2} pickAt={54} />
      <Step f={f} from={74} to={114} n={3} q="Where do you train?" options={["Gym", "Home", "Dumbbells only"]} pick={0} pickAt={90} />
      {gen && (
        <div style={{ position: "absolute", inset: 0, textAlign: "center", paddingTop: 300, opacity: ease(f, 112, 118) * (1 - ease(f, 146, 152)) }}>
          <div style={{ font: "900 130px Inter", transform: `rotate(${f * 12}deg) scale(${1 + 0.08 * Math.sin(f / 3)})`, display: "inline-block" }}>✦</div>
          <div style={{ font: "700 40px Inter", marginTop: 34 }}>{msg}</div>
          <div style={{ margin: "34px 120px 0" }}><Bar value={bar} /></div>
          <div style={{ font: "500 26px Inter", color: C.sub, marginTop: 18 }}>{Math.round(bar * 100)}%</div>
        </div>
      )}
      {res && (
        <div style={{ position: "absolute", inset: 0 }}>
          <Card style={{ marginTop: 10, padding: 28, opacity: ease(f, 150, 158), transform: `translateY(${(1 - ease(f, 150, 158)) * 40}px)` }}>
            <div style={{ font: "900 40px Inter" }}>✦ Muscle Building Plan</div>
            <div style={{ font: "500 26px Inter", color: C.sub, marginTop: 8 }}>4 days / week · 60 min · Gym · Intermediate</div>
          </Card>
          <Card style={{ marginTop: 16, padding: 26, opacity: ease(f, 154, 162), transform: `translateY(${(1 - ease(f, 154, 162)) * 40}px)` }}>
            <div style={{ display: "flex", justifyContent: "space-between", font: "700 32px Inter" }}><span>Day 1 · Upper body</span><span style={{ color: C.sub }}>▾</span></div>
            {day1.map((e, i) => {
              const p = ease(f, 158 + i * 3, 164 + i * 3);
              return (
                <div key={e} style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 12, font: "500 28px Inter", opacity: p, transform: `translateX(${(1 - p) * 30}px)` }}>
                  <div style={{ width: 34, height: 34, borderRadius: 17, background: C.green, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", font: "900 20px Inter" }}>✓</div>
                  {e}
                </div>
              );
            })}
          </Card>
          {days.map(([t, d], i) => {
            const p = ease(f, 166 + i * 4, 174 + i * 4);
            return (
              <Card key={t} style={{ marginTop: 12, padding: "20px 24px", opacity: p, transform: `translateY(${(1 - p) * 40}px)` }}>
                <div style={{ font: "700 30px Inter" }}>{t}</div>
                <div style={{ font: "500 23px Inter", color: C.sub, marginTop: 6, lineHeight: 1.35 }}>{d.split(" · ").map((x, k, arr) => <React.Fragment key={k}><span style={{ whiteSpace: "nowrap" }}>{x}</span>{k < arr.length - 1 ? " · " : ""}</React.Fragment>)}</div>
              </Card>
            );
          })}
          <Button label="Save program" pressed={press} style={{ marginTop: 16, height: 84, opacity: ease(f, 178, 184) }} />
          <Toast text="✓ Program saved · starts Monday" at={190} />
        </div>
      )}
    </Screen>
  );
};

export const Stats: React.FC = () => {
  const f = useCurrentFrame();
  const bars = [1650, 2100, 1900, 2480, 2050, 2300, 1780];
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const weights = [84.2, 83.9, 83.5, 83.6, 83.1, 82.8, 82.4];
  const line = ease(f, 30, 62);
  const pts = weights.map((w, i) => [40 + i * 90, 20 + (84.4 - w) * 90]);
  const path = pts.map((p, i) => `${i ? "L" : "M"} ${p[0]} ${p[1]}`).join(" ");
  return (
    <Screen title="Statistics" tab={3}>
      <Card style={{ marginTop: 10 }}>
        <div style={{ font: "700 32px Inter" }}>Calories eaten</div>
        <div style={{ font: "500 24px Inter", color: C.sub }}>Last 7 days · average 2,037 kcal</div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 20, height: 300, marginTop: 20, position: "relative" }}>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: (2300 / 2600) * 300, borderTop: "3px dashed #bbb" }} />
          {bars.map((b, i) => {
            const p = ease(f, 2 + i * 3, 20 + i * 3);
            return (
              <div key={i} style={{ flex: 1, textAlign: "center" }}>
                <div style={{ height: (b / 2600) * 300 * p, background: b > 2300 ? C.red : C.ink, borderRadius: 12 }} />
                <div style={{ font: "500 22px Inter", color: C.sub, marginTop: 8 }}>{days[i]}</div>
              </div>
            );
          })}
        </div>
      </Card>
      <Card style={{ marginTop: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <div style={{ font: "700 32px Inter" }}>Weight</div>
          <div style={{ font: "900 32px Inter", color: C.green }}>−{(1.8 * line).toFixed(1)} kg</div>
        </div>
        <svg width="600" height="240" viewBox="0 0 600 240" style={{ marginTop: 16 }}>
          <path d={path} fill="none" stroke={C.ink} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={700} strokeDashoffset={700 * (1 - line)} />
          {pts.map((p, i) => (line * 6 >= i ? <circle key={i} cx={p[0]} cy={p[1]} r="10" fill={C.ink} /> : null))}
        </svg>
      </Card>
    </Screen>
  );
};
