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
    <Screen title={home < 0.5 ? "Öğün ekle" : "Ana Sayfa"} tab={0}>
      <div style={{ position: "absolute", inset: 0, opacity: 1 - home }}>
        <Card style={{ marginTop: 10 }}>
          <div style={{ font: "500 28px Inter", color: C.sub }}>Kalori</div>
          <div style={{ font: "900 96px Inter", letterSpacing: -2 }}>{typed || "0"}<span style={{ font: "500 36px Inter", color: C.sub }}> kcal</span></div>
        </Card>
        <Card style={{ marginTop: 24 }}>
          {[["Protein", 42, 150], ["Karbonhidrat", 70, 250], ["Yağ", 21, 70]].map(([l, v, m]) => (
            <div key={l as string} style={{ marginBottom: 22 }}>
              <div style={{ display: "flex", justifyContent: "space-between", font: "500 30px Inter" }}>
                <span>{l}</span><span>{Math.round((v as number) * macros)} g</span></div>
              <Bar value={((v as number) / (m as number)) * macros} />
            </div>
          ))}
        </Card>
        <Button label="Ekle" pressed={press} style={{ marginTop: 34 }} />
      </div>
      <div style={{ position: "absolute", inset: 0, opacity: home }}>
        <Card style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 40 }}>
          <svg width="230" height="230" viewBox="0 0 230 230">
            <circle cx="115" cy="115" r="96" fill="none" stroke="#eee" strokeWidth="22" />
            <circle cx="115" cy="115" r="96" fill="none" stroke={C.ink} strokeWidth="22" strokeLinecap="round"
              strokeDasharray={603} strokeDashoffset={603 * (1 - kcal / 2300)} transform="rotate(-90 115 115)" />
            <text x="115" y="125" textAnchor="middle" fontFamily="Inter" fontWeight="900" fontSize="44">{kcal.toLocaleString("tr-TR")}</text>
          </svg>
          <div><div style={{ font: "700 38px Inter" }}>Kalori</div><div style={{ font: "500 28px Inter", color: C.sub }}>Hedef 2.300 kcal</div></div>
        </Card>
        <div style={{ margin: "34px 34px 14px", font: "700 34px Inter" }}>Bugün yediklerin</div>
        <Card style={{ padding: 26 }}><Row l="Kahvaltı" r="520 kcal" /></Card>
        <Card style={{ padding: 26, marginTop: 16 }}><Row l="Ara öğün" r="700 kcal" /></Card>
        <Card style={{ padding: 26, marginTop: 16, opacity: item, transform: `translateY(${(1 - item) * 40}px)`, outline: `3px solid ${C.green}` }}>
          <Row l="Öğle yemeği" r="650 kcal" />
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
  const chips = ["Yürüyüş", "Koşu", "Bisiklet", "Yüzme", "Ağırlık", "HIIT"];
  const sel = f > 8 ? 1 : -1;
  const mins = Math.round(30 * ease(f, 14, 36));
  const intensity = f > 38 ? 1 : 0;
  const kcal = Math.round(310 * ease(f, 40, 58));
  const press = f > 58 && f < 64 ? 1 : 0;
  return (
    <Screen title="Egzersiz ekle" tab={1}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, margin: "10px 34px 0" }}>
        {chips.map((c, i) => (
          <div key={c} style={{ height: 80, borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", font: "700 30px Inter",
            background: i === sel ? C.ink : "#e9e9ea", color: i === sel ? "#fff" : C.ink, transform: i === sel ? `scale(${1 + 0.04 * Math.sin(f / 3) * (f < 20 ? 1 : 0)})` : "none" }}>{c}</div>
        ))}
      </div>
      <Card style={{ marginTop: 28 }}>
        <div style={{ font: "500 28px Inter", color: C.sub }}>Süre</div>
        <div style={{ font: "900 84px Inter" }}>{mins}<span style={{ font: "500 34px Inter", color: C.sub }}> dk</span></div>
        <div style={{ display: "flex", gap: 14, marginTop: 18 }}>
          {["Hafif", "Orta", "Yoğun"].map((x, i) => (
            <div key={x} style={{ flex: 1, height: 70, borderRadius: 18, display: "flex", alignItems: "center", justifyContent: "center", font: "700 28px Inter",
              background: intensity && i === 1 ? C.ink : "#e9e9ea", color: intensity && i === 1 ? "#fff" : C.ink }}>{x}</div>
          ))}
        </div>
      </Card>
      <Card style={{ marginTop: 24 }}>
        <div style={{ font: "500 28px Inter", color: C.sub }}>Yakılan kalori</div>
        <div style={{ font: "900 84px Inter", color: kcal ? C.ink : "#bbb" }}>{kcal}<span style={{ font: "500 34px Inter", color: C.sub }}> kcal</span></div>
      </Card>
      <Button label="Ekle" pressed={press} style={{ marginTop: 28 }} />
      <Toast text="✓ Koşu · 30 dk · 310 kcal kaydedildi" at={62} />
    </Screen>
  );
};

export const AiCoach: React.FC = () => {
  const f = useCurrentFrame();
  const q = usePop(2);
  const answer = "Maçtan sonraki ilk saatte protein ve karbonhidrat al, bol su iç, hafif esneme yap ve en az 8 saat uyu.";
  const shown = answer.slice(0, Math.floor(interpolate(f, [24, 66], [0, answer.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
  const dots = f > 12 && f < 24;
  return (
    <Screen title="AI Koç'a sor" tab={2}>
      <div style={{ position: "absolute", top: 10, right: 34, font: "500 22px Inter", color: C.sub, textAlign: "right" }}>Bugün kalan: 3 soru</div>
      <div style={{ display: "flex", justifyContent: "flex-end", margin: "80px 34px 0", opacity: q, transform: `translateY(${(1 - q) * 30}px)` }}>
        <div style={{ background: C.ink, color: "#fff", borderRadius: "30px 30px 8px 30px", padding: "24px 30px", font: "500 32px Inter", maxWidth: 540 }}>
          Maçtan sonra nasıl toparlanırım?</div>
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
        display: "flex", alignItems: "center", padding: "0 34px", font: "500 30px Inter", color: "#aaa" }}>Bir soru yaz...</div>
    </Screen>
  );
};

export const Program: React.FC = () => {
  const f = useCurrentFrame();
  const stage = f < 22 ? 0 : f < 42 ? 1 : 2;
  const prog = ease(f, 22, 42);
  const days = [["1. gün · Üst vücut", "Bench press 4×8 · Row 3×10"], ["2. gün · Alt vücut", "Squat 4×6 · Lunge 3×10"],
    ["3. gün · Kardiyo + core", "Koşu 25 dk · Plank 3×45 sn"], ["4. gün · Tüm vücut", "Deadlift 3×5 · Şınav 3×12"]];
  return (
    <Screen title="Program üret" tab={2}>
      {stage === 0 && (
        <div style={{ margin: "20px 34px" }}>
          <div style={{ font: "900 46px Inter", marginBottom: 30 }}>Haftada kaç gün antrenman yapabilirsin?</div>
          {["2 gün", "3 gün", "4 gün", "5 gün"].map((d, i) => (
            <div key={d} style={{ height: 96, borderRadius: 24, marginBottom: 16, display: "flex", alignItems: "center", padding: "0 30px", font: "700 32px Inter",
              background: i === 2 && f > 8 ? C.ink : C.card, color: i === 2 && f > 8 ? "#fff" : C.ink }}>{d}</div>
          ))}
        </div>
      )}
      {stage === 1 && (
        <div style={{ textAlign: "center", marginTop: 260 }}>
          <div style={{ font: "900 120px Inter", transform: `rotate(${f * 12}deg)`, display: "inline-block" }}>✦</div>
          <div style={{ font: "700 40px Inter", marginTop: 30 }}>Programın hazırlanıyor…</div>
          <div style={{ margin: "30px 120px 0" }}><Bar value={prog} /></div>
        </div>
      )}
      {stage === 2 && (
        <div>
          <Card style={{ marginTop: 10 }}>
            <div style={{ font: "900 40px Inter" }}>✦ Güç ve Kondisyon</div>
            <div style={{ font: "500 26px Inter", color: C.sub, marginTop: 8 }}>4 gün / hafta · 50 dk · Spor salonu</div>
          </Card>
          {days.map(([t, d], i) => {
            const p = ease(f, 44 + i * 5, 54 + i * 5);
            return (
              <Card key={t} style={{ marginTop: 16, padding: 26, opacity: p, transform: `translateY(${(1 - p) * 40}px)` }}>
                <div style={{ font: "700 32px Inter" }}>{t}</div>
                <div style={{ font: "500 26px Inter", color: C.sub, marginTop: 6 }}>{d}</div>
              </Card>
            );
          })}
        </div>
      )}
    </Screen>
  );
};

export const Stats: React.FC = () => {
  const f = useCurrentFrame();
  const bars = [1650, 2100, 1900, 2480, 2050, 2300, 1780];
  const days = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
  const weights = [84.2, 83.9, 83.5, 83.6, 83.1, 82.8, 82.4];
  const line = ease(f, 30, 62);
  const pts = weights.map((w, i) => [40 + i * 90, 20 + (84.4 - w) * 90]);
  const path = pts.map((p, i) => `${i ? "L" : "M"} ${p[0]} ${p[1]}`).join(" ");
  return (
    <Screen title="İstatistikler" tab={3}>
      <Card style={{ marginTop: 10 }}>
        <div style={{ font: "700 32px Inter" }}>Alınan kalori</div>
        <div style={{ font: "500 24px Inter", color: C.sub }}>Son 7 gün · ortalama 2.037 kcal</div>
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
          <div style={{ font: "700 32px Inter" }}>Kilo</div>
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
