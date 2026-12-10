/* Deterministic 25-second reel animation.
 * setup(spec) builds the scenes once; renderAt(t) draws the frame at time t (seconds).
 * Nothing depends on the wall clock, so every frame can be captured exactly.
 */
(function () {
  const W = 1080;
  const TIMELINE = [
    { id: "hook", start: 0, end: 4 },
    { id: "beat0", start: 4, end: 7.5 },
    { id: "beat1", start: 7.5, end: 11 },
    { id: "app", start: 11, end: 16 },
    { id: "beat2", start: 16, end: 20 },
    { id: "beat3", start: 20, end: 25 },
  ];
  const TOTAL = 25;
  // Inside the app moment: the recording plays first, then the brand card.
  const BRAND_AT = 3.2;
  // Phone screen where the renderer overlays the app recording (keep in sync with render.py).
  const SCREEN = { x: 360, y: 560, w: 360, h: 780 };
  const PALETTES = {
    volt: ["#0b0f14", "#12241a", "#c6ff00", "#00e5ff"],
    ocean: ["#06142e", "#0b3a5b", "#38bdf8", "#a78bfa"],
    sunset: ["#16070f", "#3b0f1f", "#ff6b35", "#ffd166"],
    neon: ["#0d0221", "#2a0845", "#ff2a6d", "#05d9e8"],
    gold: ["#0a0a0a", "#1f1a0a", "#f5c518", "#ffffff"],
  };

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const easeBack = (x) => { x = clamp(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const plain = (s) => String(s || "").replace(/\*/g, "");

  let scenes = [];
  let spec = null;

  /* ---------- text helpers ---------- */
  function headline(text, top, maxH, maxSize) {
    const node = el("div", "headline");
    node.style.top = top + "px";
    const parts = String(text || "").split(/(\*[^*]+\*)/).filter(Boolean);
    const words = [];
    parts.forEach((part) => {
      const hl = part.startsWith("*") && part.endsWith("*");
      part.replace(/\*/g, "").split(/\s+/).filter(Boolean).forEach((w) => words.push({ w, hl }));
    });
    words.forEach((item, i) => {
      const span = el("span", "w" + (item.hl ? " hl" : ""), esc(item.w) + (i < words.length - 1 ? " " : ""));
      node.appendChild(span);
    });
    node._words = Array.from(node.children);
    node._fit = () => {
      let size = maxSize;
      node.style.fontSize = size + "px";
      while ((node.scrollHeight > maxH || node.scrollWidth > W - 140) && size > 44) {
        size -= 4;
        node.style.fontSize = size + "px";
      }
      return node.offsetTop + node.scrollHeight;
    };
    return node;
  }

  function subtitle(text, top) {
    const node = el("div", "sub", "<span>" + esc(plain(text)) + "</span>");
    node.style.top = top + "px";
    return node;
  }

  function revealWords(node, local, delay = 0, step = 0.07) {
    node._words.forEach((w, i) => {
      const p = easeBack((local - delay - i * step) / 0.35);
      w.style.opacity = clamp((local - delay - i * step) / 0.2);
      w.style.transform = `translateY(${(1 - p) * 50}px) scale(${0.85 + 0.15 * p})`;
    });
  }

  /* ---------- visuals ---------- */
  function fmtNumber(v, decimals) {
    return Number(v).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }

  const VISUALS = {
    counter(v) {
      const from = Number(v.from || 0), to = Number(v.to || 0);
      const decimals = Math.min(3, Math.max(0, Number(v.decimals || 0)));
      const box = el("div", "col");
      const num = el("div", "big");
      const label = el("div", "label", esc(v.label || ""));
      box.append(num, label);
      return { node: box, update(l) {
        const p = easeOut((l - 0.2) / 1.6);
        num.innerHTML = esc(v.prefix || "") + fmtNumber(from + (to - from) * p, decimals) +
          (v.suffix ? `<span class="unit">${esc(v.suffix)}</span>` : "");
        num.style.transform = `scale(${0.8 + 0.2 * easeBack(l / 0.5)})`;
        label.style.opacity = clamp((l - 0.6) / 0.4);
      } };
    },
    scoreboard(v) {
      const box = el("div", "col");
      const board = el("div", "board");
      const make = (name, score) => {
        const t = el("div", "team");
        t.append(el("div", "name", esc(name)), el("div", "score", esc(score)));
        return t;
      };
      const a = make(v.left, v.left_score), b = make(v.right, v.right_score);
      board.append(a, b);
      const note = el("div", "note", esc(v.note || "FINAL"));
      box.append(board, note);
      return { node: box, update(l) {
        a.style.transform = `translateX(${(1 - easeOut(l / 0.6)) * -600}px)`;
        b.style.transform = `translateX(${(1 - easeOut((l - 0.1) / 0.6)) * 600}px)`;
        [a, b].forEach((t, i) => { t.querySelector(".score").style.transform = `scale(${easeBack((l - 0.6 - i * 0.15) / 0.4)})`; });
        note.style.opacity = clamp((l - 1.1) / 0.3);
      } };
    },
    bars(v) {
      const items = (v.items || []).slice(0, 4);
      const max = Math.max(1, ...items.map((i) => Number(i.value) || 0));
      const box = el("div", "bars");
      const rows = items.map((item) => {
        const row = el("div", "bar");
        const top = el("div", "top", `<span>${esc(item.label)}</span><span class="v"></span>`);
        const track = el("div", "track"); const fill = el("div", "fill"); track.append(fill);
        row.append(top, track); box.append(row);
        return { item, fill, val: top.querySelector(".v") };
      });
      return { node: box, update(l) {
        rows.forEach((r, i) => {
          const p = easeOut((l - 0.2 - i * 0.18) / 1.0);
          const value = Number(r.item.value) || 0;
          r.fill.style.width = (value / max) * 100 * p + "%";
          r.val.textContent = fmtNumber(value * p, Number(v.decimals || 0)) + (v.suffix || "");
        });
      } };
    },
    timer(v) {
      const minutes = v.minutes != null ? Math.max(0, Number(v.minutes)) : null;
      const seconds = Math.max(0, Number(v.seconds || 0));
      const box = el("div", "col");
      const clock = el("div", "clock");
      box.append(clock, el("div", "label", esc(v.label || "")));
      const fmt = (s) => {
        s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
        const pad = (n) => String(n).padStart(2, "0");
        return h ? `${h}:${pad(m)}:${pad(x)}` : `${pad(m)}:${pad(x)}`;
      };
      return { node: box, update(l) {
        const p = easeOut((l - 0.2) / 2.0);
        // Match minute ("89'") or a clock time ("1:59:40").
        clock.textContent = minutes != null ? Math.round(minutes * p) + "'" : fmt(seconds * p);
      } };
    },
    pulse(v) {
      const bpm = Number(v.bpm || 150);
      const box = el("div", "col");
      const svgNS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(svgNS, "svg");
      svg.setAttribute("width", "900"); svg.setAttribute("height", "260"); svg.setAttribute("viewBox", "0 0 900 260");
      const path = document.createElementNS(svgNS, "path");
      let d = "M0 130";
      for (let x = 0; x < 900; x += 150) d += ` L${x + 50} 130 L${x + 70} 40 L${x + 90} 220 L${x + 110} 130 L${x + 150} 130`;
      path.setAttribute("d", d); path.setAttribute("fill", "none"); path.setAttribute("stroke-width", "12");
      path.setAttribute("stroke-linejoin", "round"); path.style.stroke = "var(--accent)";
      svg.appendChild(path);
      const num = el("div", "big");
      box.append(svg, num, el("div", "label", esc(v.label || "")));
      return { node: box, update(l) {
        const len = 2400; path.style.strokeDasharray = len; path.style.strokeDashoffset = len * (1 - easeOut(l / 1.8));
        num.innerHTML = Math.round(bpm * easeOut((l - 0.2) / 1.2)) + '<span class="unit">BPM</span>';
        const beat = (l * bpm / 60) % 1; num.style.transform = `scale(${1 + 0.06 * Math.exp(-beat * 8)})`;
      } };
    },
    versus(v) {
      const box = el("div", "vs");
      const a = el("div", "side", esc(v.left)), badge = el("div", "badge", "VS"), b = el("div", "side", esc(v.right));
      box.append(a, badge, b);
      return { node: box, update(l) {
        a.style.transform = `translateX(${(1 - easeOut(l / 0.5)) * -500}px)`;
        b.style.transform = `translateX(${(1 - easeOut(l / 0.5)) * 500}px)`;
        badge.style.transform = `scale(${easeBack((l - 0.4) / 0.4)}) rotate(${(1 - easeOut((l - 0.4) / 0.4)) * -90}deg)`;
      } };
    },
    checklist(v) {
      const box = el("div", "check");
      const items = (v.items || []).slice(0, 3).map((text) => {
        const row = el("div", "item"); const mark = el("div", "box", "✓");
        row.append(mark, el("div", "", esc(text))); box.append(row);
        return { row, mark };
      });
      return { node: box, update(l) {
        items.forEach((it, i) => {
          const p = easeOut((l - 0.2 - i * 0.45) / 0.35);
          it.row.style.opacity = p; it.row.style.transform = `translateX(${(1 - p) * 80}px)`;
          const done = clamp((l - 0.5 - i * 0.45) / 0.2);
          it.mark.style.background = done > 0.5 ? "var(--accent)" : "transparent";
          it.mark.style.color = done > 0.5 ? "#000" : "transparent";
        });
      } };
    },
    progress(v) {
      const value = clamp(Number(v.value || 0) / 100);
      const box = el("div", "col");
      const ring = el("div", "ring");
      const svgNS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(svgNS, "svg"); svg.setAttribute("viewBox", "0 0 520 520");
      const mk = (color) => { const c = document.createElementNS(svgNS, "circle"); c.setAttribute("cx", 260); c.setAttribute("cy", 260); c.setAttribute("r", 220);
        c.setAttribute("fill", "none"); c.setAttribute("stroke-width", 44); c.setAttribute("stroke-linecap", "round"); c.style.stroke = color; svg.appendChild(c); return c; };
      mk("rgba(255,255,255,.1)"); const arc = mk("var(--accent)");
      const len = 2 * Math.PI * 220; arc.style.strokeDasharray = len;
      const val = el("div", "val"); ring.append(svg, val);
      box.append(ring, el("div", "label", esc(v.label || "")));
      return { node: box, update(l) {
        const p = easeOut((l - 0.2) / 1.6);
        arc.style.strokeDashoffset = len * (1 - value * p);
        val.textContent = Math.round(Number(v.value || 0) * p) + (v.suffix || "%");
      } };
    },
  };

  /* ---------- scenes ---------- */
  function textScene(line, visual) {
    const node = el("div", "scene");
    const SC = window.REEL_SCENES || {};
    const illus = visual && SC[visual.type];
    const hasVisual = visual && (VISUALS[visual.type] || illus);
    const head = illus ? headline(line.en, 190, 270, 92)
      : headline(line.en, hasVisual ? 220 : 560, hasVisual ? 360 : 560, hasVisual ? 104 : 150);
    const sub = subtitle(line.tr, 0);
    node.append(head, sub);
    let vis = null;
    if (hasVisual) {
      vis = illus ? illus(visual) : VISUALS[visual.type](visual);
      const holder = el("div", illus ? "visual illus" : "visual"); holder.append(vis.node); node.append(holder);
    }
    node._layout = () => { const bottom = head._fit(); sub.style.top = bottom + 30 + "px"; };
    node._update = (l) => {
      revealWords(head, l);
      sub.style.opacity = clamp((l - 0.35) / 0.3);
      if (vis) vis.update(l - 0.3);
      // slow camera push on illustrated scenes
      if (illus) vis.node.style.transform = `scale(${1 + 0.07 * clamp(l / 4)})`;
    };
    return node;
  }

  function appScene() {
    const node = el("div", "scene");
    const head = headline(spec.bridge.en, 150, 220, 76);
    const sub = subtitle(spec.bridge.tr, 0);
    const feature = el("div", "feature", `<div class="en">${esc(spec.feature_title.en)}</div><div class="tr">${esc(spec.feature_title.tr)}</div>`);
    const phone = el("div", "phone");
    const pad = 18;
    Object.assign(phone.style, { left: SCREEN.x - pad + "px", top: SCREEN.y - pad + "px", width: SCREEN.w + pad * 2 + "px", height: SCREEN.h + pad * 2 + "px" });
    const screen = el("div", "screen", spec.has_app_clip ? "" : `<div class="t">${esc(spec.app_name)}</div>`);
    Object.assign(screen.style, { left: SCREEN.x + "px", top: SCREEN.y + "px", width: SCREEN.w + "px", height: SCREEN.h + "px" });
    const brand = el("div", "col");
    brand.style.cssText = "position:absolute;left:60px;right:60px;top:760px;";
    const logo = el("img", "logo"); logo.src = "../../assets/app/logo.png"; logo.onerror = () => logo.remove();
    const name = el("div", "cta-name", esc(spec.app_name));
    const store = el("div", "store", `<div class="play"></div><div>${esc(spec.store.en)}</div>`);
    const storeTr = el("div", "cta-tr", esc(spec.store.tr));
    brand.append(logo, name, store, storeTr);
    node.append(head, sub, phone, screen, feature, brand);
    node._layout = () => {
      const bottom = head._fit(); sub.style.top = bottom + 20 + "px";
      feature.style.top = SCREEN.y + SCREEN.h + pad + 34 + "px";
    };
    node._update = (l) => {
      revealWords(head, l, 0, 0.05);
      sub.style.opacity = clamp((l - 0.3) / 0.3);
      const p = easeBack((l - 0.15) / 0.6);
      // The phone settles before the recording appears (renderer starts the overlay at +0.6 s).
      const lift = (1 - p) * 900;
      const out = easeOut((l - BRAND_AT) / 0.35);
      phone.style.transform = screen.style.transform = `translateY(${lift + out * 1500}px)`;
      feature.style.opacity = clamp((l - 0.8) / 0.3) * (1 - clamp((l - BRAND_AT) / 0.2));
      feature.style.transform = `translateY(${(1 - easeOut((l - 0.8) / 0.4)) * 40}px)`;
      const b = l - BRAND_AT - 0.15;
      brand.style.opacity = clamp(b / 0.2);
      logo.style.transform = `scale(${easeBack(b / 0.4)})`;
      name.style.transform = `scale(${0.7 + 0.3 * easeBack((b - 0.05) / 0.4)})`;
      store.style.transform = `translateY(${(1 - easeOut((b - 0.2) / 0.35)) * 100}px)`;
      store.style.opacity = clamp((b - 0.2) / 0.2);
      storeTr.style.opacity = clamp((b - 0.4) / 0.25);
    };
    return node;
  }

  window.setup = async function (input) {
    spec = input;
    const pal = PALETTES[spec.palette] || PALETTES.volt;
    const root = document.documentElement.style;
    root.setProperty("--bg1", pal[0]); root.setProperty("--bg2", pal[1]);
    root.setProperty("--accent", pal[2]); root.setProperty("--accent2", pal[3]);
    document.getElementById("topic").textContent = plain(spec.topic);
    const holder = document.getElementById("scenes");
    const beats = spec.beats || [];
    const build = {
      hook: () => textScene(spec.hook, spec.hook.visual),
      beat0: () => textScene(beats[0], beats[0].visual), beat1: () => textScene(beats[1], beats[1].visual),
      beat2: () => textScene(beats[2], beats[2].visual), beat3: () => textScene(beats[3], beats[3].visual),
      app: appScene,
    };
    scenes = TIMELINE.map((slot) => { const node = build[slot.id](); holder.appendChild(node); return { slot, node }; });
    await document.fonts.ready;
    scenes.forEach((s) => s.node._layout());
    return { screen: SCREEN, total: TOTAL, appStart: 11, appEnd: 11 + BRAND_AT };
  };

  window.renderAt = function (t) {
    document.getElementById("turb").setAttribute("seed", Math.floor(t * 30) % 50);
    document.getElementById("progress").style.width = (t / TOTAL) * 100 + "%";
    document.getElementById("grid").style.transform = `translate(${(t * 40) % 120}px, ${(t * 60) % 120}px)`;
    const o1 = document.getElementById("orb1"), o2 = document.getElementById("orb2");
    o1.style.transform = `translate(${-200 + Math.sin(t * 0.6) * 260}px, ${100 + Math.cos(t * 0.5) * 220}px)`;
    o2.style.transform = `translate(${600 + Math.cos(t * 0.45) * 240}px, ${1250 + Math.sin(t * 0.55) * 260}px)`;
    scenes.forEach(({ slot, node }) => {
      const l = t - slot.start, dur = slot.end - slot.start;
      if (l < -0.01 || l > dur + 0.01) { node.style.opacity = 0; return; }
      const last = slot === TIMELINE[TIMELINE.length - 1];
      const fadeIn = clamp(l / 0.25), fadeOut = last ? 1 : clamp((dur - l) / 0.25);
      node.style.opacity = Math.min(fadeIn, fadeOut);
      node.style.transform = `translateY(${(1 - easeOut(l / 0.35)) * 60}px) scale(${1 - (1 - fadeOut) * 0.04})`;
      node._update(l);
    });
  };
})();
