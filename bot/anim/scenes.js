/* Illustrated sports scenes with animated, faceless athlete figures.
 * Each scene: (params) => { node, update(localSeconds) }. Deterministic (no Math.random).
 * Common params: skin (light|medium|tan|brown|dark), kit (shirt colour), kit2 (shorts colour),
 * hair (short|long|bun|none), number (shirt number text).
 */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const VW = 940, VH = 780;
  const SKIN = { light: "#f2c9a8", medium: "#d9a477", tan: "#b9814f", brown: "#8d5524", dark: "#5a3a22" };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const lerp = (a, b, p) => a + (b - a) * p;
  const mix = (p1, p2, p) => { const o = {}; for (const k in p1) o[k] = lerp(p1[k], p2[k], p); return o; };
  const rand = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const sv = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const shade = (hex, f) => {
    const n = parseInt(hex.slice(1), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(clamp(v * f, 0, 255)));
    return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
  };
  const safeColor = (c, d) => (/^#[0-9a-fA-F]{6}$/.test(c || "") ? c : d);

  function canvas() {
    const svg = sv("svg", { viewBox: `0 0 ${VW} ${VH}`, width: 1080, height: Math.round(VH * 1080 / VW) });
    svg.style.overflow = "visible";
    return svg;
  }

  /* ---------- the athlete ---------- */
  function figure(parent, p) {
    const skin = SKIN[p.skin] || SKIN.medium;
    const kit = safeColor(p.kit, "#e11d48"), kit2 = safeColor(p.kit2, "#111827");
    const g = sv("g", {}, parent);
    const line = (color, w) => sv("line", { stroke: color, "stroke-width": w, "stroke-linecap": "round" }, g);
    const parts = {
      backArm: [line(shade(skin, 0.8), 30), line(shade(skin, 0.8), 28)],
      backSleeve: line(shade(kit, 0.75), 38),
      backLeg: [line(shade(skin, 0.8), 38), line(shade(skin, 0.8), 34)],
      backShorts: line(shade(kit2, 0.8), 52),
      backShoe: line("#e5e7eb", 26),
      torso: line(kit, 70),
      neck: line(skin, 26),
    };
    const number = sv("text", { fill: "#fff", "font-family": "Display, sans-serif", "font-weight": 900, "font-size": 40, "text-anchor": "middle", "dominant-baseline": "middle" }, g);
    number.textContent = String(p.number || "").slice(0, 3);
    Object.assign(parts, {
      frontLeg: [line(skin, 40), line(skin, 36)],
      frontShorts: line(kit2, 54),
      frontShoe: line("#ffffff", 28),
      head: sv("circle", { r: 36, fill: skin }, g),
    });
    const hairStyle = p.hair || "short";
    parts.hair = hairStyle === "none" ? null : sv("path", { fill: "#1b1310" }, g);
    parts.bun = hairStyle === "bun" ? sv("circle", { r: 16, fill: "#1b1310" }, g) : null;
    parts.pony = hairStyle === "long" ? line("#1b1310", 18) : null;
    parts.frontArm = [line(skin, 32), line(skin, 30)];
    parts.frontSleeve = line(kit, 40);
    const set = (l, x1, y1, x2, y2) => { l.setAttribute("x1", x1); l.setAttribute("y1", y1); l.setAttribute("x2", x2); l.setAttribute("y2", y2); };
    const dir = (a) => [Math.sin(a), Math.cos(a)];

    return {
      g,
      // hip position and joint angles (radians, 0 = straight down, positive = forward/right)
      pose(hx, hy, q) {
        const T = 150, L = 112, UA = 86, FA = 80;
        const sx = hx + Math.sin(q.lean) * T, sy = hy - Math.cos(q.lean) * T;
        set(parts.torso, hx, hy, sx, sy);
        number.setAttribute("x", (hx + sx) / 2); number.setAttribute("y", (hy + sy) / 2 + 6);
        number.setAttribute("transform", `rotate(${q.lean * 57.3} ${(hx + sx) / 2} ${(hy + sy) / 2})`);
        const nx = sx + Math.sin(q.lean) * 26, ny = sy - Math.cos(q.lean) * 26;
        set(parts.neck, sx, sy, nx, ny);
        const cx = sx + Math.sin(q.lean + 0.1) * 56, cy = sy - Math.cos(q.lean + 0.1) * 56;
        parts.head.setAttribute("cx", cx); parts.head.setAttribute("cy", cy);
        if (parts.hair) parts.hair.setAttribute("d", `M ${cx - 37} ${cy + 2} A 37 37 0 0 1 ${cx + 37} ${cy - 4} Q ${cx + 8} ${cy - 24} ${cx - 37} ${cy + 2} Z`);
        if (parts.bun) { parts.bun.setAttribute("cx", cx - 30); parts.bun.setAttribute("cy", cy - 26); }
        if (parts.pony) set(parts.pony, cx - 28, cy - 10, cx - 58 - Math.sin(q.bob || 0) * 8, cy + 36);
        const leg = (seg, shorts, shoe, th, kn) => {
          const [a1, b1] = dir(th), kx = hx + a1 * L, ky = hy + b1 * L;
          const s = th - kn, [a2, b2] = dir(s), ax = kx + a2 * L, ay = ky + b2 * L;
          set(seg[0], hx, hy, kx, ky); set(seg[1], kx, ky, ax, ay);
          set(shorts, hx, hy, hx + a1 * 48, hy + b1 * 48);
          set(shoe, ax - Math.cos(s) * 4, ay, ax + Math.cos(s) * 30, ay - Math.sin(s) * 30);
          return [ax, ay];
        };
        const arm = (seg, sleeve, a, e) => {
          const [a1, b1] = dir(a), ex = sx + a1 * UA, ey = sy + b1 * UA;
          const [a2, b2] = dir(a + e), wx = ex + a2 * FA, wy = ey + b2 * FA;
          set(seg[0], sx, sy, ex, ey); set(seg[1], ex, ey, wx, wy);
          set(sleeve, sx, sy, sx + a1 * 34, sy + b1 * 34);
          return [wx, wy];
        };
        const footB = leg(parts.backLeg, parts.backShorts, parts.backShoe, q.thighB, q.kneeB);
        const footF = leg(parts.frontLeg, parts.frontShorts, parts.frontShoe, q.thighF, q.kneeF);
        const handB = arm(parts.backArm, parts.backSleeve, q.armB, q.elbowB);
        const handF = arm(parts.frontArm, parts.frontSleeve, q.armF, q.elbowF);
        return { footB, footF, handB, handF, head: [cx, cy], shoulder: [sx, sy] };
      },
    };
  }

  const STAND = { lean: 0.03, thighF: 0.04, kneeF: 0.04, thighB: -0.04, kneeB: 0.04, armF: 0.15, elbowF: 0.2, armB: -0.15, elbowB: 0.2 };
  function runPose(phase, speed = 1) {
    const s = Math.sin(phase), c = Math.cos(phase);
    return {
      lean: 0.16 * speed, bob: phase,
      thighF: 0.62 * s * speed + 0.12, kneeF: 0.3 + 1.25 * Math.max(0, c) * speed,
      thighB: -0.62 * s * speed + 0.12, kneeB: 0.3 + 1.25 * Math.max(0, -c) * speed,
      armF: -0.75 * s * speed, elbowF: 1.45, armB: 0.75 * s * speed, elbowB: 1.45,
    };
  }

  /* ---------- shared backgrounds ---------- */
  function crowd(parent, y, rows, seed) {
    const r = rand(seed), dots = [];
    for (let row = 0; row < rows; row++) {
      for (let x = 10 + (row % 2) * 18; x < VW; x += 36) {
        dots.push(sv("circle", { cx: x, cy: y + row * 30, r: 11, fill: `hsl(${Math.floor(r() * 360)},45%,${30 + r() * 25}%)` }, parent));
      }
    }
    return (t) => dots.forEach((d, i) => d.setAttribute("transform", `translate(0 ${Math.sin(t * 9 + i * 1.7) > 0.85 ? -10 : 0})`));
  }
  function lights(parent) {
    const beams = [120, 470, 820].map((x) => sv("path", { d: `M ${x - 30} 0 L ${x + 30} 0 L ${x + 200} 780 L ${x - 200} 780 Z`, fill: "#ffffff", opacity: 0.05 }, parent));
    return (t) => beams.forEach((b, i) => b.setAttribute("opacity", 0.04 + 0.03 * Math.sin(t * 2 + i)));
  }
  function confetti(parent, seed, count = 60) {
    const r = rand(seed), bits = [];
    const colors = ["var(--accent)", "var(--accent2)", "#ffffff", "#ffd166", "#ff3b6b"];
    for (let i = 0; i < count; i++) {
      bits.push({ n: sv("rect", { width: 14, height: 24, rx: 3, fill: colors[i % colors.length] }, parent), x: r() * VW, d: r() * 0.8, sp: 250 + r() * 300, sw: r() * 6, rot: r() * 360 });
    }
    return (t) => bits.forEach((b) => {
      const l = t - b.d;
      b.n.setAttribute("opacity", l > 0 ? 1 : 0);
      const y = -40 + Math.max(0, l) * b.sp, x = b.x + Math.sin(l * 3 + b.sw) * 40;
      b.n.setAttribute("transform", `translate(${x} ${y}) rotate(${b.rot + l * 360})`);
    });
  }
  function ball(parent, kind) {
    const g = sv("g", {}, parent);
    if (kind === "basket") {
      sv("circle", { r: 34, fill: "#f97316" }, g);
      sv("path", { d: "M -34 0 H 34 M 0 -34 V 34 M -24 -24 Q 0 0 -24 24 M 24 -24 Q 0 0 24 24", stroke: "#1f2937", "stroke-width": 4, fill: "none" }, g);
    } else {
      sv("circle", { r: 30, fill: "#ffffff", stroke: "#111", "stroke-width": 3 }, g);
      sv("path", { d: "M 0 -12 L 11 -4 L 7 10 L -7 10 L -11 -4 Z", fill: "#111" }, g);
    }
    return (x, y, rot = 0) => g.setAttribute("transform", `translate(${x} ${y}) rotate(${rot})`);
  }

  /* ---------- scenes ---------- */
  const SCENES = {};

  SCENES.runner = function (p) {
    const svg = canvas();
    const bgLights = lights(svg);
    const crowdT = crowd(svg, 250, 4, 7);
    const pitch = p.ground === "pitch";
    if (pitch) for (let i = 0; i < 6; i++) sv("rect", { x: 0, y: 360 + i * 70, width: VW, height: 70, fill: i % 2 ? "#15803d" : "#16a34a" }, svg);
    else sv("rect", { x: 0, y: 360, width: VW, height: 420, fill: "#b4442f" }, svg);
    const lanes = (pitch ? [700] : [430, 520, 610, 700]).map((y) => sv("line", { x1: -200, y1: y, x2: VW + 200, y2: y, stroke: "#fff", "stroke-width": 5, opacity: pitch ? 0.5 : 0.7 }, svg));
    const marks = [];
    for (let i = 0; i < (pitch ? 0 : 8); i++) marks.push(sv("rect", { y: 580, width: 60, height: 10, fill: "#fff", opacity: 0.85 }, svg));
    const speedLines = [];
    for (let i = 0; i < 6; i++) speedLines.push(sv("line", { y1: 200 + i * 40, y2: 200 + i * 40, stroke: "#fff", "stroke-width": 6, "stroke-linecap": "round", opacity: 0.35 }, svg));
    const tapeL = sv("line", { stroke: "#fff", "stroke-width": 8 }, svg), tapeR = sv("line", { stroke: "#fff", "stroke-width": 8 }, svg);
    const post = sv("rect", { width: 16, height: 300, y: 300, fill: "#e5e7eb" }, svg);
    const fig = figure(svg, p);
    const finish = p.finish !== false;
    const conf = finish ? confetti(svg, 11, 40) : null;
    return { node: svg, update(l) {
      bgLights(l); crowdT(l);
      const speed = 2.6, phase = l * 2 * Math.PI * speed;
      const scroll = (l * 900) % 120;
      marks.forEach((m, i) => m.setAttribute("x", ((i * 160 - l * 900) % (VW + 160) + VW + 160) % (VW + 160) - 80));
      lanes.forEach((ln) => ln.setAttribute("stroke-dasharray", "0"));
      speedLines.forEach((s, i) => { const x = ((i * 190 - l * 1400) % 1200 + 1200) % 1200 - 150; s.setAttribute("x1", x); s.setAttribute("x2", x + 120 + (i % 3) * 40); });
      const q = runPose(phase);
      const hy = 450 - 14 * Math.abs(Math.cos(phase));
      fig.pose(430, hy, q);
      // finish line arrives at 1.6 s and breaks
      const fx = finish ? lerp(VW + 120, 520, ease((l - 0.6) / 1.0)) : -999;
      post.setAttribute("x", fx + 40);
      const broken = finish && l > 1.6;
      if (!broken) { tapeL.setAttribute("x1", fx); tapeL.setAttribute("y1", 380); tapeL.setAttribute("x2", fx + 48); tapeL.setAttribute("y2", 380); tapeR.setAttribute("opacity", 0); }
      else {
        const k = ease((l - 1.6) / 0.6);
        tapeL.setAttribute("x1", 520); tapeL.setAttribute("y1", 380); tapeL.setAttribute("x2", 520 - 160 * k); tapeL.setAttribute("y2", 380 + 80 * k);
        tapeR.setAttribute("opacity", 1); tapeR.setAttribute("x1", 560); tapeR.setAttribute("y1", 380); tapeR.setAttribute("x2", 560 + 120 * k); tapeR.setAttribute("y2", 380 + 120 * k);
      }
      tapeL.setAttribute("opacity", finish ? 1 : 0); post.setAttribute("opacity", finish ? 1 : 0);
      if (conf) conf(l - 1.6);
      void scroll;
    } };
  };

  SCENES.football = function (p) {
    const svg = canvas();
    const bgLights = lights(svg);
    const crowdT = crowd(svg, 160, 4, 3);
    for (let i = 0; i < 6; i++) sv("rect", { x: 0, y: 300 + i * 80, width: VW, height: 80, fill: i % 2 ? "#15803d" : "#16a34a" }, svg);
    sv("line", { x1: 0, y1: 690, x2: VW, y2: 690, stroke: "#fff", "stroke-width": 4, opacity: 0.5 }, svg);
    // goal (right)
    const goal = sv("g", {}, svg);
    const net = sv("g", { opacity: 0.6 }, goal);
    for (let i = 0; i <= 8; i++) sv("line", { x1: 700 + i * 25, y1: 330, x2: 700 + i * 25, y2: 600, stroke: "#fff", "stroke-width": 2 }, net);
    for (let i = 0; i <= 10; i++) sv("line", { x1: 700, y1: 330 + i * 27, x2: 900, y2: 330 + i * 27, stroke: "#fff", "stroke-width": 2 }, net);
    sv("path", { d: "M 700 600 L 700 320 L 900 320 L 900 600", stroke: "#fff", "stroke-width": 14, fill: "none" }, goal);
    const fig = figure(svg, p);
    const setBall = ball(svg, "soccer");
    const conf = confetti(svg, 5, 50);
    return { node: svg, update(l) {
      bgLights(l); crowdT(l);
      const runEnd = 0.9, kick = 0.25;
      let hx, q;
      if (l < runEnd) { const ph = l * 2 * Math.PI * 2.2; hx = lerp(80, 330, l / runEnd); q = runPose(ph, 0.9); }
      else {
        hx = 330; const k = ease((l - runEnd) / kick);
        q = mix({ ...STAND, lean: 0.1, thighF: -0.7, kneeF: 1.3, armF: -0.9, armB: 0.9, elbowF: 0.4, elbowB: 0.4, thighB: 0.1, kneeB: 0.1 },
          { ...STAND, lean: -0.15, thighF: 1.25, kneeF: 0.1, armF: -1.3, armB: 1.2, elbowF: 0.3, elbowB: 0.3, thighB: -0.05, kneeB: 0.15 }, k);
      }
      fig.pose(hx, 470 - (l < runEnd ? 10 * Math.abs(Math.cos(l * 14)) : 0), q);
      const flight = clamp((l - runEnd - kick * 0.6) / 0.55);
      const bx = l < runEnd + kick * 0.6 ? hx + 70 : lerp(410, 820, flight);
      const by = l < runEnd + kick * 0.6 ? 690 : lerp(690, 420, flight) - Math.sin(flight * Math.PI) * 160;
      setBall(bx, by, l * 720);
      const hit = l - runEnd - kick * 0.6 - 0.55;
      net.setAttribute("transform", hit > 0 ? `translate(${Math.sin(hit * 30) * 12 * Math.exp(-hit * 4)} 0)` : "");
      conf(hit);
    } };
  };

  SCENES.basketball = function (p) {
    const svg = canvas();
    const bgLights = lights(svg);
    crowd(svg, 160, 3, 9);
    sv("rect", { x: 0, y: 620, width: VW, height: 160, fill: "#c2853f" }, svg);
    for (let i = 0; i < 12; i++) sv("line", { x1: i * 80, y1: 620, x2: i * 80 - 40, y2: 780, stroke: "#a86f31", "stroke-width": 4 }, svg);
    sv("rect", { x: 860, y: 140, width: 18, height: 480, fill: "#9ca3af" }, svg);
    sv("rect", { x: 770, y: 150, width: 100, height: 150, fill: "#fff", stroke: "#ef4444", "stroke-width": 8 }, svg);
    const rim = sv("ellipse", { cx: 735, cy: 270, rx: 52, ry: 10, fill: "none", stroke: "#f97316", "stroke-width": 8 }, svg);
    const net = sv("path", { d: "M 685 272 L 700 340 L 770 340 L 785 272", fill: "none", stroke: "#fff", "stroke-width": 4, opacity: 0.8 }, svg);
    const fig = figure(svg, p);
    const setBall = ball(svg, "basket");
    const conf = confetti(svg, 13, 40);
    return { node: svg, update(l) {
      bgLights(l);
      const hx = 330, ground = 620 - 224;
      let q, hy = ground, bx, by;
      if (l < 0.9) {
        // dribble
        q = { ...STAND, lean: 0.12, thighF: 0.35, kneeF: 0.6, thighB: 0.05, kneeB: 0.5, armF: 0.75, elbowF: 0.5, armB: -0.3, elbowB: 0.6 };
        hy = ground + 30;
        const d = Math.abs(Math.sin(l * Math.PI * 3.3));
        const pose = fig.pose(hx, hy, q);
        bx = pose.handF[0] + 10; by = lerp(600, pose.handF[1] + 34, d);
      } else {
        const k = (l - 0.9);
        const crouch = clamp(k / 0.25), jump = clamp((k - 0.25) / 0.35);
        const up = Math.sin(clamp((k - 0.25) / 0.9) * Math.PI) * 140;
        q = mix({ ...STAND, lean: 0.1, thighF: 0.7, kneeF: 1.4, thighB: 0.6, kneeB: 1.3, armF: 2.2, elbowF: 0.9, armB: 2.2, elbowB: 0.9 },
          { ...STAND, lean: -0.05, thighF: 0.05, kneeF: 0.15, thighB: -0.05, kneeB: 0.2, armF: 3.0, elbowF: 0.15, armB: 2.9, elbowB: 0.2 }, jump);
        if (crouch < 1) q = mix({ ...STAND, lean: 0.12, thighF: 0.35, kneeF: 0.6, thighB: 0.05, kneeB: 0.5, armF: 0.75, elbowF: 0.5, armB: -0.3, elbowB: 0.6 }, q, crouch);
        hy = ground + 40 * (1 - jump) - up;
        const pose = fig.pose(hx, hy, q);
        const flight = clamp((k - 0.55) / 0.7);
        bx = flight > 0 ? lerp(pose.handF[0], 735, flight) : pose.handF[0];
        by = flight > 0 ? lerp(pose.handF[1] - 30, 280, flight) - Math.sin(flight * Math.PI) * 220 : pose.handF[1] - 30;
        if (flight >= 1) by = 280 + (k - 1.25) * 500;
        const swish = k - 1.25;
        net.setAttribute("transform", swish > 0 && swish < 0.4 ? `translate(0 ${Math.sin(swish * 25) * 6})` : "");
        conf(swish);
      }
      setBall(bx, Math.min(by, 600), l * 400);
      rim.setAttribute("stroke-width", 8);
    } };
  };

  SCENES.lifter = function (p) {
    const svg = canvas();
    const bgLights = lights(svg);
    sv("rect", { x: 0, y: 640, width: VW, height: 140, fill: "#1f2937" }, svg);
    sv("rect", { x: 180, y: 620, width: 580, height: 24, rx: 6, fill: "#7c4a1e" }, svg);
    const fig = figure(svg, p);
    const bar = sv("g", {}, svg);
    sv("line", { x1: -230, y1: 0, x2: 230, y2: 0, stroke: "#d1d5db", "stroke-width": 12, "stroke-linecap": "round" }, bar);
    [-200, -170, 170, 200].forEach((x, i) => sv("rect", { x: x - 12, y: i % 3 === 0 ? -70 : -90, width: 24, height: i % 3 === 0 ? 140 : 180, rx: 6, fill: i % 3 === 0 ? "var(--accent2)" : "var(--accent)" }, bar));
    const reps = sv("text", { x: 470, y: 120, fill: "var(--accent)", "font-family": "Display, sans-serif", "font-weight": 900, "font-size": 110, "text-anchor": "middle" }, svg);
    const label = p.reps_label || "";
    return { node: svg, update(l) {
      bgLights(l);
      const cycle = 1.1, rep = Math.floor(l / cycle), ph = (l % cycle) / cycle;
      const down = ph < 0.5 ? ease(ph / 0.5) : 1 - ease((ph - 0.5) / 0.5);
      const stand = { ...STAND, lean: 0.08, armF: -0.9, elbowF: -1.9, armB: -0.9, elbowB: -1.9 };
      const squat = { lean: 0.55, thighF: 1.35, kneeF: 1.9, thighB: 1.3, kneeB: 1.85, armF: -0.6, elbowF: -2.2, armB: -0.6, elbowB: -2.2 };
      const q = mix(stand, squat, down);
      // keep the feet planted: place the hip from the ankle
      const L = 112, ankleX = 470, ankleY = 610;
      const hx = ankleX - (Math.sin(q.thighF) + Math.sin(q.thighF - q.kneeF)) * L;
      const hy = ankleY - (Math.cos(q.thighF) + Math.cos(q.thighF - q.kneeF)) * L;
      const pose = fig.pose(hx, hy, q);
      bar.setAttribute("transform", `translate(${pose.shoulder[0] - 10} ${pose.shoulder[1] - 6})`);
      const n = Math.min(rep + (ph > 0.5 ? 1 : 0), 99);
      reps.textContent = `${n} ${label || (n === 1 ? "REP" : "REPS")}`;
    } };
  };

  SCENES.trophy = function (p) {
    const svg = canvas();
    const bgLights = lights(svg);
    const crowdT = crowd(svg, 170, 4, 21);
    sv("rect", { x: 290, y: 600, width: 360, height: 180, fill: "#e5e7eb" }, svg);
    sv("text", { x: 470, y: 715, fill: "#111827", "font-family": "Display, sans-serif", "font-weight": 900, "font-size": 96, "text-anchor": "middle" }, svg).textContent = "1";
    const fig = figure(svg, p);
    const cup = sv("g", {}, svg);
    sv("path", { d: "M -60 -150 L 60 -150 L 48 -70 Q 0 -20 -48 -70 Z", fill: "#f5c518" }, cup);
    sv("path", { d: "M -60 -140 Q -105 -120 -55 -85 M 60 -140 Q 105 -120 55 -85", stroke: "#f5c518", "stroke-width": 12, fill: "none" }, cup);
    sv("rect", { x: -10, y: -45, width: 20, height: 40, fill: "#d4a514" }, cup);
    sv("rect", { x: -40, y: -8, width: 80, height: 20, rx: 4, fill: "#d4a514" }, cup);
    const conf = confetti(svg, 17, 80);
    return { node: svg, update(l) {
      bgLights(l); crowdT(l);
      const k = ease((l - 0.3) / 0.6);
      const q = mix({ ...STAND, armF: 0.4, elbowF: 1.2, armB: 0.4, elbowB: 1.2 }, { ...STAND, lean: -0.05, armF: 2.95, elbowF: 0.1, armB: 3.15, elbowB: 0.1 }, k);
      const jump = Math.max(0, Math.sin(clamp((l - 0.9) / 0.5) * Math.PI)) * 40;
      const pose = fig.pose(470, 600 - 224 - jump, q);
      const hx = (pose.handF[0] + pose.handB[0]) / 2, hy = Math.min(pose.handF[1], pose.handB[1]);
      cup.setAttribute("transform", `translate(${hx} ${hy + 10}) scale(${0.9 + 0.1 * k})`);
      conf(l - 0.8);
    } };
  };

  window.REEL_SCENES = SCENES;
})();
