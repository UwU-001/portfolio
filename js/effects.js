/* =====================================================================
   FX — ของที่เคลื่อนไหวตลอดเวลา + เอฟเฟกต์ตอนคลิก + วงประตูวาร์ป
   วาดด้วย canvas ทั้งหมด จึงเบา ไม่ต้องโหลดวิดีโอ

   - แต่ละดินแดนมี canvas ของตัวเองอยู่หลังเนื้อหา และทำงานเฉพาะตอนที่อยู่บนจอ
   - canvas #fx อยู่บนสุด ใช้วาดเอฟเฟกต์คลิกและประตูวาร์ป
   - ถ้าเครื่องเริ่มกระตุก ระบบจะลดจำนวนอนุภาคให้เองอัตโนมัติ
   ===================================================================== */
window.FX = (() => {
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const many = (n, make) => Array.from({ length: Math.round(n * env.quality) }, (_, i) => make(i));
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",");

  // ใช้ความกว้างที่ไม่รวมแถบเลื่อน ตำแหน่งคลิกจะได้ตรงพอดี
  const viewW = () => document.documentElement.clientWidth;
  const env = { W: viewW(), H: innerHeight, wind: 1, px: -9999, py: -9999, quality: innerWidth < 820 ? 0.55 : 1, sharp: 1.75 };

  function fit(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, env.sharp);
    canvas.width = env.W * dpr; canvas.height = env.H * dpr;
    const g = canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return g;
  }

  /* ---------- ตัวช่วยวาด ---------- */
  // วาดรูปเก็บไว้ครั้งเดียวแล้วนำมาแปะซ้ำ เร็วกว่าวาดใหม่ทุกเฟรม
  function sprite(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w * 2; c.height = h * 2;
    const g = c.getContext("2d");
    g.scale(2, 2); draw(g);
    return { c, w, h };
  }
  function put(g, s, x, y, scale = 1, rot = 0, alpha = 1) {
    if (alpha <= 0) return;
    g.save();
    g.globalAlpha = Math.min(1, alpha);
    g.translate(x, y);
    if (rot) g.rotate(rot);
    g.drawImage(s.c, (-s.w / 2) * scale, (-s.h / 2) * scale, s.w * scale, s.h * scale);
    g.restore();
  }
  const glowSprite = (color, size = 48, core = 0.16) => sprite(size, size, (g) => {
    const m = size / 2, r = g.createRadialGradient(m, m, 0, m, m, m);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(core, `rgba(${color},.95)`);
    r.addColorStop(0.4, `rgba(${color},.28)`); r.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = r; g.fillRect(0, 0, size, size);
  });
  function glint(g, x, y, s) {
    g.beginPath(); g.moveTo(x, y - s);
    g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s);
    g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s);
    g.fill();
  }

  const SEED = sprite(24, 32, (g) => {
    g.translate(12, 13); g.strokeStyle = g.fillStyle = "#fff"; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 13); g.stroke();
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.38, x = Math.cos(a) * 9, y = Math.sin(a) * 9;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(x, y); g.stroke();
      g.beginPath(); g.arc(x, y, 1, 0, TAU); g.fill();
    }
  });
  const LANTERN = sprite(120, 150, (g) => {
    const r = g.createRadialGradient(60, 86, 4, 60, 80, 60);
    r.addColorStop(0, "rgba(255,200,110,.7)"); r.addColorStop(0.45, "rgba(255,140,50,.2)"); r.addColorStop(1, "rgba(255,120,40,0)");
    g.fillStyle = r; g.fillRect(0, 0, 120, 150);
    g.beginPath(); g.moveTo(41, 106); g.lineTo(36, 60); g.quadraticCurveTo(37, 40, 60, 38); g.quadraticCurveTo(83, 40, 84, 60); g.lineTo(79, 106); g.closePath();
    const b = g.createLinearGradient(0, 38, 0, 108);
    b.addColorStop(0, "#c65a22"); b.addColorStop(0.45, "#ff9d3c"); b.addColorStop(0.85, "#ffe0a0"); b.addColorStop(1, "#fff6d8");
    g.fillStyle = b; g.fill();
    g.strokeStyle = "rgba(130,50,15,.32)"; g.lineWidth = 1.2;
    [-9, 0, 9].forEach((o) => { g.beginPath(); g.moveTo(60 + o * 0.5, 39); g.quadraticCurveTo(60 + o * 1.4, 60, 60 + o * 1.2, 106); g.stroke(); });
    g.fillStyle = "rgba(120,50,20,.85)"; g.fillRect(41, 104, 38, 3);
    g.fillStyle = "#fffbe0"; g.beginPath(); g.ellipse(60, 109, 4, 7, 0, 0, TAU); g.fill();
  });
  const FIREFLY = glowSprite("190,255,120"), EMBER = glowSprite("255,130,40", 40, 0.2), DUST = glowSprite("255,205,120", 24, 0.22), FLAME = glowSprite("255,96,28", 72, 0.1);
  const LEAF = sprite(26, 16, (g) => {
    g.translate(2, 8); g.fillStyle = "#8fd65e";
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(5, -8, 16, -8, 22, 0); g.bezierCurveTo(16, 7, 5, 7, 0, 0); g.fill();
    g.strokeStyle = "rgba(20,80,40,.5)"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(1, 0); g.lineTo(20, 0); g.stroke();
  });
  const BUBBLE = sprite(44, 44, (g) => {
    const r = g.createRadialGradient(22, 22, 8, 22, 22, 20);
    r.addColorStop(0, "rgba(200,240,255,.04)"); r.addColorStop(0.8, "rgba(190,236,255,.22)"); r.addColorStop(1, "rgba(230,250,255,.75)");
    g.fillStyle = r; g.beginPath(); g.arc(22, 22, 20, 0, TAU); g.fill();
    g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 2; g.lineCap = "round"; g.beginPath(); g.arc(22, 22, 14, Math.PI * 1.08, Math.PI * 1.45); g.stroke();
  });

  /* ---------- สายฟ้า ---------- */
  function makeBolt(x0, y0, x1, y1, spread, branches = 3) {
    let pts = [[x0, y0], [x1, y1]];
    for (let i = 0, off = spread; i < 6; i++, off *= 0.54) {
      const next = [pts[0]];
      for (let j = 1; j < pts.length; j++) {
        const [ax, ay] = pts[j - 1], [bx, by] = pts[j], nx = ay - by, ny = bx - ax, len = Math.hypot(nx, ny) || 1, o = rand(-off, off);
        next.push([(ax + bx) / 2 + (nx / len) * o, (ay + by) / 2 + (ny / len) * o], [bx, by]);
      }
      pts = next;
    }
    const twigs = [];
    for (let i = 0; i < branches; i++) {
      const [bx, by] = pts[Math.floor(rand(0.2, 0.75) * pts.length)], len = Math.hypot(x1 - x0, y1 - y0) * rand(0.14, 0.3), a = Math.atan2(y1 - y0, x1 - x0) + pick([-1, 1]) * rand(0.35, 0.9);
      twigs.push(makeBolt(bx, by, bx + Math.cos(a) * len, by + Math.sin(a) * len, spread * 0.3, 0));
    }
    return { pts, twigs };
  }
  function drawBolt(g, b, alpha, width, color = "176,164,255") {
    const line = (p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
    g.lineJoin = g.lineCap = "round";
    for (const [w, a, c] of [[width * 8, 0.1, color], [width * 3.4, 0.3, color], [width, 1, "255,255,255"]]) {
      g.strokeStyle = `rgba(${c},${a * alpha})`;
      g.lineWidth = w; line(b.pts);
      g.lineWidth = w * 0.5; b.twigs.forEach((t) => line(t.pts));
    }
  }

  // แสงวาบหลังเมฆ จำกัดความถี่ไว้ไม่ให้กะพริบรบกวนสายตา
  const flashEl = document.getElementById("stormFlash");
  let lastFlash = -9;
  function flash(x, power = 0.7) {
    const now = performance.now() / 1000;
    if (!flashEl || now - lastFlash < 0.5) return;
    lastFlash = now;
    flashEl.style.setProperty("--fx", `${(x / env.W) * 100}%`);
    flashEl.animate([{ opacity: 0 }, { opacity: power, offset: 0.12 }, { opacity: power * 0.35, offset: 0.3 }, { opacity: power * 0.6, offset: 0.42 }, { opacity: 0 }], { duration: 900, easing: "ease-out" });
  }

  /* =====================================================================
     ของที่ขยับตลอดเวลาในแต่ละดินแดน
     แต่ละฟังก์ชันเตรียมข้อมูลครั้งเดียว แล้วคืนฟังก์ชันวาด (g, เวลา, k)
     k = 1 เมื่อเล่นที่ 60 เฟรมต่อวินาที (จอเร็วกว่านั้นก็เคลื่อนที่เท่ากัน)
     ===================================================================== */
  const STARS = ["255,255,255", "191,230,255", "205,184,255", "255,227,163"];

  function starfield(count, shootChance) {
    const stars = many(count, () => ({ x: Math.random(), y: Math.random(), r: rand(0.4, 1.9), ph: rand(0, TAU), sp: rand(0.6, 2), v: rand(0.03, 0.14), c: pick(STARS) }));
    const shoots = [];
    return (g, t, k) => {
      for (const s of stars) {
        s.y -= (s.v * k) / env.H; if (s.y < -0.01) s.y = 1.01;
        const x = s.x * env.W, y = s.y * env.H;
        g.fillStyle = `rgba(${s.c},${0.3 + 0.7 * Math.abs(Math.sin(t * s.sp + s.ph))})`;
        if (s.r > 1.4) glint(g, x, y, s.r * 3.2); else { g.beginPath(); g.arc(x, y, s.r, 0, TAU); g.fill(); }
      }
      if (Math.random() < shootChance * k) shoots.push({ x: rand(env.W * 0.3, env.W * 1.1), y: rand(-40, env.H * 0.35), vx: -rand(7, 11), vy: rand(2.5, 4), n: rand(14, 22) });
      for (let i = shoots.length - 1; i >= 0; i--) {
        const p = shoots[i]; p.x += p.vx * k; p.y += p.vy * k;
        if (p.x < -260 || p.y > env.H + 200) { shoots.splice(i, 1); continue; }
        const l = g.createLinearGradient(p.x, p.y, p.x - p.vx * p.n, p.y - p.vy * p.n);
        l.addColorStop(0, "rgba(255,255,255,.9)"); l.addColorStop(1, "rgba(143,227,255,0)");
        g.strokeStyle = l; g.lineWidth = 1.6; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * p.n, p.y - p.vy * p.n); g.stroke();
      }
    };
  }

  function windField() {
    const reset = (p, spread) => Object.assign(p, { x: spread ? rand(0, env.W) : rand(-80, -10), y: rand(env.H * 0.05, env.H), vx: rand(0.5, 1.4), ph: rand(0, TAU), s: rand(0.6, 1.3) });
    const seeds = many(38, () => reset({}, true));
    const gust = (p) => Object.assign(p, { x: rand(-120, env.W * 0.5), y: rand(env.H * 0.08, env.H * 0.8), a: rand(-0.12, 0.08), v: rand(4, 7), pts: [], age: rand(-60, 0), max: rand(100, 170), curlAt: Math.random() < 0.55 ? rand(30, 70) : -1, curl: 0 });
    const gusts = many(7, () => gust({}));
    return (g, t, k) => {
      for (const p of seeds) {
        p.x += p.vx * env.wind * k; p.y += (Math.sin(t * 1.3 + p.ph) * 0.5 - 0.18) * k;
        if (p.x > env.W + 40 || p.y < -40) reset(p, false);
        put(g, SEED, p.x, p.y, p.s, Math.sin(t + p.ph) * 0.45, 0.85);
      }
      g.lineCap = "round";
      for (const p of gusts) {
        p.age += k; if (p.age < 0) continue;
        if (p.age > p.max) { gust(p); continue; }
        if (p.curlAt > 0 && p.age > p.curlAt && p.curl < TAU) { p.a -= 0.17 * k; p.curl += 0.17 * k; } else p.a += Math.sin(p.age * 0.05) * 0.015 * k;
        p.x += Math.cos(p.a) * p.v * env.wind * k; p.y += Math.sin(p.a) * p.v * k;
        p.pts.push([p.x, p.y]); if (p.pts.length > 30) p.pts.shift();
        const life = clamp(Math.min(p.age / 15, (p.max - p.age) / 25), 0, 1);
        for (let i = 1; i < p.pts.length; i++) {
          const q = i / p.pts.length;
          g.strokeStyle = `rgba(255,255,255,${q * 0.55 * life})`; g.lineWidth = 0.6 + q * 1.6;
          g.beginPath(); g.moveTo(...p.pts[i - 1]); g.lineTo(...p.pts[i]); g.stroke();
        }
      }
    };
  }

  function lanternSky() {
    const reset = (p, spread) => { const z = Math.pow(Math.random(), 1.7); return Object.assign(p, { z, x: rand(-40, env.W + 40), y: spread ? rand(0, env.H * 1.1) : env.H + rand(60, 260), s: 0.16 + z * 0.74, v: 0.18 + z * 0.62, ph: rand(0, TAU) }); };
    const lamps = many(30, () => reset({}, true)).sort((a, b) => a.z - b.z);
    const dust = many(46, () => ({ x: Math.random(), y: Math.random(), ph: rand(0, TAU), v: rand(0.1, 0.4), s: rand(0.25, 0.8) }));
    return (g, t, k) => {
      g.globalCompositeOperation = "lighter";
      for (const d of dust) {
        d.y -= (d.v * k) / env.H; if (d.y < -0.02) d.y = 1.02;
        put(g, DUST, (d.x + Math.sin(t * 0.3 + d.ph) * 0.012) * env.W, d.y * env.H, d.s, 0, 0.2 + 0.7 * Math.abs(Math.sin(t * 1.1 + d.ph)));
      }
      g.globalCompositeOperation = "source-over";
      for (const p of lamps) {
        p.y -= p.v * k; p.x += (Math.sin(t * 0.45 + p.ph) * 0.22 + 0.06) * k;
        if (p.y < -120) reset(p, false);
        put(g, LANTERN, p.x, p.y, p.s, Math.sin(t * 0.7 + p.ph) * 0.07, (0.5 + p.z * 0.5) * (0.9 + 0.1 * Math.sin(t * 7 + p.ph * 3)));
      }
    };
  }

  function storm() {
    const drops = many(130, () => ({ x: rand(-0.1, 1.2), y: Math.random(), l: rand(12, 30), v: rand(13, 22), a: rand(0.1, 0.34) }));
    let next = rand(1.5, 3), bolt = null, life = 0;
    return (g, t, k) => {
      next -= k / 60;
      if (next <= 0) { // ฟ้าแลบไกล ๆ หลังเมฆ
        const x = rand(env.W * 0.25, env.W * 0.95);
        bolt = makeBolt(x, env.H * 0.05, x + rand(-140, 140), env.H * rand(0.48, 0.62), env.H * 0.07, 2); life = 1; next = rand(3.5, 8);
        flash(x, 0.55);
      }
      if (life > 0) { drawBolt(g, bolt, life * (0.55 + 0.45 * Math.random()) * 0.75, 1.4); life -= 0.05 * k; }
      g.lineWidth = 1.1; g.lineCap = "round";
      for (const d of drops) {
        d.y += (d.v * k) / env.H; d.x -= (d.v * 0.22 * k) / env.W;
        if (d.y > 1.05) { d.y = -0.05; d.x = rand(0, 1.25); }
        const x = d.x * env.W, y = d.y * env.H;
        g.strokeStyle = `rgba(196,200,255,${d.a})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + d.l * 0.22, y - d.l); g.stroke();
      }
    };
  }

  function glowForest() {
    const flies = many(52, () => ({ x: rand(0, env.W), y: rand(env.H * 0.15, env.H), vx: 0, vy: 0, ph: rand(0, TAU), sp: rand(0.7, 1.9), s: rand(0.3, 1) }));
    const leaves = many(9, () => ({ x: rand(0, env.W), y: rand(-env.H, env.H), ph: rand(0, TAU), v: rand(0.35, 0.8), s: rand(0.6, 1.1) }));
    return (g, t, k) => {
      for (const l of leaves) {
        l.y += l.v * k; l.x += Math.sin(t * 0.9 + l.ph) * 0.9 * k;
        if (l.y > env.H + 20) { l.y = -20; l.x = rand(0, env.W); }
        put(g, LEAF, l.x, l.y, l.s, Math.sin(t * 1.1 + l.ph) * 1.2, 0.75);
      }
      g.globalCompositeOperation = "lighter";
      const drag = Math.pow(0.965, k);
      for (const p of flies) {
        p.vx += (rand(-0.07, 0.07) + Math.sin(t * 0.6 + p.ph) * 0.01) * k; p.vy += (rand(-0.07, 0.07) + Math.cos(t * 0.5 + p.ph) * 0.01) * k;
        const dx = env.px - p.x, dy = env.py - p.y, d = Math.hypot(dx, dy); // หิ่งห้อยบินตามเมาส์
        if (d < 330) { const pull = d > 46 ? 0.06 : -0.05; p.vx += (dx / (d || 1)) * pull * k; p.vy += (dy / (d || 1)) * pull * k; }
        p.vx *= drag; p.vy *= drag; p.x += p.vx * k; p.y += p.vy * k;
        if (p.x < -20) p.x = env.W + 20; else if (p.x > env.W + 20) p.x = -20;
        if (p.y < -20) p.y = env.H + 20; else if (p.y > env.H + 20) p.y = -20;
        put(g, FIREFLY, p.x, p.y, p.s, 0, 0.12 + 0.88 * Math.pow(Math.max(0, Math.sin(t * p.sp + p.ph)), 1.6));
      }
      g.globalCompositeOperation = "source-over";
    };
  }

  function seaLife() {
    const kelp = many(20, (i) => { const left = i % 2 === 0; return { x: left ? rand(-0.01, 0.2) : rand(0.76, 1.01), h: rand(0.16, 0.42), ph: rand(0, TAU), w: rand(5, 9), hue: pick(["#1f8f86", "#17737f", "#2aa08a"]) }; });
    const bubbles = many(34, () => ({ x: Math.random(), y: rand(0, 1.1), s: Math.pow(Math.random(), 2) * 0.7 + 0.1, ph: rand(0, TAU) }));
    const school = many(30, () => ({ x: rand(0, env.W), y: rand(env.H * 0.2, env.H * 0.6), vx: 1, vy: 0, ox: rand(-130, 130), oy: rand(-58, 58), ph: rand(0, TAU), s: rand(0.7, 1.3), c: pick(["#ffd58a", "#ffe9c2", "#ffb59a"]) }));
    return (g, t, k) => {
      // สาหร่ายไหวตามน้ำ
      for (const s of kelp) {
        const n = 11, bx = s.x * env.W, by = env.H + 8, h = s.h * env.H, px = (i) => bx + Math.sin(t * 0.8 + i * 0.42 + s.ph) * 26 * Math.pow(i / n, 1.3), py = (i) => by - (h * i) / n;
        g.strokeStyle = g.fillStyle = s.hue; g.lineCap = "round"; g.globalAlpha = 0.82;
        for (let i = 1; i <= n; i++) {
          g.lineWidth = s.w * (1 - (i / n) * 0.7); g.beginPath(); g.moveTo(px(i - 1), py(i - 1)); g.lineTo(px(i), py(i)); g.stroke();
          const side = i % 2 ? 1 : -1; g.beginPath(); g.ellipse(px(i) + side * 10, py(i), 12 * (1 - i / n / 2), 3.6, side * -0.5 + Math.sin(t + i) * 0.14, 0, TAU); g.fill();
        }
      }
      g.globalAlpha = 1;
      // ฝูงปลาว่ายตามกัน และหนีเมาส์
      const cx = env.W * (0.62 + 0.46 * Math.sin(t * 0.13)), cy = env.H * (0.34 + 0.13 * Math.sin(t * 0.29));
      for (const f of school) {
        let ax = (cx + f.ox + Math.sin(t * 0.7 + f.ph) * 26 - f.x) * 0.0016, ay = (cy + f.oy + Math.cos(t * 0.9 + f.ph) * 18 - f.y) * 0.0022;
        const dx = f.x - env.px, dy = f.y - env.py, d = Math.hypot(dx, dy);
        if (d < 170) { ax += (dx / (d || 1)) * (1 - d / 170) * 0.9; ay += (dy / (d || 1)) * (1 - d / 170) * 0.9; }
        f.vx = (f.vx + ax * k) * Math.pow(0.97, k); f.vy = (f.vy + ay * k) * Math.pow(0.95, k);
        const v = Math.hypot(f.vx, f.vy), cap = d < 260 ? 7 : 3; if (v > cap) { f.vx *= cap / v; f.vy *= cap / v; }
        f.x += f.vx * k; f.y += f.vy * k;
        g.save(); g.translate(f.x, f.y); g.rotate(Math.atan2(f.vy, Math.abs(f.vx)) * (f.vx < 0 ? -1 : 1)); g.scale((f.vx < 0 ? -1 : 1) * f.s, f.s);
        g.fillStyle = f.c; g.globalAlpha = 0.88; g.beginPath(); g.ellipse(0, 0, 9, 4.2, 0, 0, TAU); g.fill();
        const wag = Math.sin(t * (7 + v * 2) + f.ph) * 3.4; g.beginPath(); g.moveTo(-7, 0); g.lineTo(-14.5, -4.6 + wag); g.lineTo(-12.4, wag * 0.6); g.lineTo(-14.5, 4.6 + wag); g.closePath(); g.fill();
        g.fillStyle = "#1c2b4a"; g.beginPath(); g.arc(5, -1, 1, 0, TAU); g.fill(); g.restore();
      }
      for (const b of bubbles) {
        b.y -= ((0.4 + b.s * 1.5) * k) / env.H; if (b.y < -0.05) { b.y = 1.06; b.x = Math.random(); }
        put(g, BUBBLE, b.x * env.W + Math.sin(t * 1.4 + b.ph) * 10, b.y * env.H, b.s, 0, 0.85);
      }
    };
  }

  function emberStorm() {
    const reset = (p, spread) => Object.assign(p, { x: rand(0, env.W), y: spread ? rand(0, env.H) : env.H + rand(0, 60), vx: rand(-0.3, 0.5), vy: -rand(0.7, 2.4), ph: rand(0, TAU), s: Math.pow(Math.random(), 2) * 0.75 + 0.14, life: 1 });
    const embers = many(90, () => reset({}, true));
    const spout = []; // ประกายที่พุ่งจากปากภูเขาไฟ (อยู่ที่ 1040, 346 ในภาพวาด)
    const scene = document.getElementById("emberholt");
    return (g, t, k) => {
      const scale = Math.max(env.W / 1440, env.H / 900), cx = parseFloat(scene.style.getPropertyValue("--cx")) || 720;
      const vx = env.W / 2 + (1040 - cx) * scale, vy = env.H - (900 - 346) * scale;
      if (spout.length < 34 * env.quality && Math.random() < 0.35 * k) spout.push({ x: vx + rand(-34, 34) * scale, y: vy, vx: rand(-1.1, 1.1), vy: -rand(2, 4.6), life: 1, s: rand(0.18, 0.5) });
      g.globalCompositeOperation = "lighter";
      for (let i = spout.length - 1; i >= 0; i--) {
        const p = spout[i]; p.vy += 0.045 * k; p.x += p.vx * k; p.y += p.vy * k; p.life -= 0.009 * k;
        if (p.life <= 0) { spout.splice(i, 1); continue; }
        put(g, EMBER, p.x, p.y, p.s, 0, p.life);
      }
      for (const p of embers) {
        const dx = p.x - env.px, dy = p.y - env.py, d = Math.hypot(dx, dy); // สะเก็ดไฟปลิวหลบเมาส์
        if (d < 130) { p.vx += (dx / (d || 1)) * 0.22 * k; p.vy += (dy / (d || 1)) * 0.12 * k; }
        p.vx += (Math.sin(t * 1.4 + p.ph) * 0.03 + (0.15 - p.vx) * 0.02) * k; p.vy += (-1.4 - p.vy) * 0.01 * k;
        p.x += p.vx * k; p.y += p.vy * k; p.life -= 0.0016 * k;
        if (p.y < -20 || p.life <= 0) reset(p, false);
        put(g, EMBER, p.x, p.y, p.s, 0, p.life * (0.55 + 0.45 * Math.sin(t * 6 + p.ph)));
      }
      g.globalCompositeOperation = "source-over";
    };
  }

  const SCENES = {
    prologue: () => starfield(150, 0.005),
    galemoor: windField,
    lanthorn: lanternSky,
    thundermere: storm,
    verdelume: glowForest,
    coralune: seaLife,
    emberholt: emberStorm,
    epilogue: () => starfield(170, 0.008),
  };

  const engines = {};
  document.querySelectorAll(".scene").forEach((s) => { engines[s.id] = { canvas: s.querySelector(".scene__fx"), on: false }; });

  function setLive(id, on) {
    const e = engines[id];
    if (!e || e.on === on) return;
    e.on = on;
    if (on) { e.g = fit(e.canvas); e.draw = e.draw || SCENES[id](); }
    else e.canvas.width = e.canvas.height = 0; // คืนหน่วยความจำเมื่อออกจากดินแดน
  }

  /* =====================================================================
     เอฟเฟกต์ตอนคลิก และเอฟเฟกต์ที่ฉากเลื่อนเรียกใช้
     แต่ละอันเป็นฟังก์ชันวาด คืนค่า false เมื่อเล่นจบ
     ===================================================================== */
  const topCanvas = document.getElementById("fx");
  let top = fit(topCanvas);
  const playing = [];
  const play = (fn) => { if (playing.length < 60) playing.push(fn); };

  const ring = (x, y, color, { speed = 3.2, squash = 1, width = 2, delay = 0, fade = 0.028 } = {}) => {
    let r = 4, v = speed, life = 1, wait = delay;
    play((g, k) => {
      if (wait > 0) { wait -= k; return true; }
      r += v * k; v *= Math.pow(0.965, k); life -= fade * k;
      if (life <= 0) return false;
      g.strokeStyle = `rgba(${color},${life})`; g.lineWidth = width * life + 0.3;
      g.beginPath(); g.ellipse(x, y, r, r * squash, 0, 0, TAU); g.stroke();
      return true;
    });
  };
  const swarm = (list, step) => play((g, k, t) => {
    let alive = false;
    for (const p of list) { if (p.life <= 0) continue; step(p, g, k, t); if (p.life > 0) alive = true; }
    return alive;
  });
  const spray = (n, x, y, v0, v1, extra = () => ({})) => many(n, () => { const a = rand(0, TAU), v = rand(v0, v1); return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, ...extra() }; });

  function bolt(x0, y0, x1, y1, { width = 2.4, power = 0.8 } = {}) {
    const b = makeBolt(x0, y0, x1, y1, Math.hypot(x1 - x0, y1 - y0) * 0.1);
    let life = 1;
    play((g, k) => { drawBolt(g, b, life > 0.8 ? 1 : life * (0.6 + 0.4 * Math.random()), width); life -= 0.045 * k; return life > 0; });
    flash(x1, power);
  }
  function zap(x, y, n = 14) {
    swarm(spray(n, x, y, 2, 7, () => ({ c: pick(["255,255,255", "176,164,255", "255,240,170"]) })), (p, g, k) => {
      const ox = p.x, oy = p.y; p.x += p.vx * k; p.y += p.vy * k; p.vx = p.vx * Math.pow(0.93, k) + rand(-0.5, 0.5); p.vy = p.vy * Math.pow(0.93, k) + rand(-0.5, 0.5) + 0.06 * k; p.life -= 0.035 * k;
      g.strokeStyle = `rgba(${p.c},${Math.max(0, p.life)})`; g.lineWidth = 1.8; g.beginPath(); g.moveTo(ox - p.vx, oy - p.vy); g.lineTo(p.x, p.y); g.stroke();
    });
  }
  // สะเก็ดไฟจากค้อน
  function sparks(x, y, n = 34) {
    swarm(many(n, () => { const a = rand(-Math.PI * 0.96, -Math.PI * 0.04), v = rand(3, 13); return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c: pick(["255,246,200", "255,190,90", "255,120,40"]), w: rand(1, 2.8) }; }), (p, g, k) => {
      const ox = p.x, oy = p.y; p.vy += 0.42 * k; p.vx *= Math.pow(0.985, k); p.x += p.vx * k; p.y += p.vy * k; p.life -= 0.026 * k;
      g.strokeStyle = `rgba(${p.c},${Math.max(0, p.life)})`; g.lineWidth = p.w; g.lineCap = "round"; g.beginPath(); g.moveTo(ox - p.vx * 0.6, oy - p.vy * 0.6); g.lineTo(p.x, p.y); g.stroke();
    });
    ring(x, y, "255,190,110", { speed: 7, squash: 0.36, width: 3, fade: 0.05 });
  }
  function ripples(x, y, big = 1) {
    [0, 9, 18].forEach((d, i) => ring(x, y, i ? "190,236,255" : "255,255,255", { speed: (4.4 - i * 0.6) * big, squash: 0.5, width: 2.6, delay: d, fade: 0.02 }));
    swarm(many(12, () => ({ x: x + rand(-26, 26), y: y + rand(-10, 10), v: rand(0.8, 2.4), s: rand(0.12, 0.42), ph: rand(0, TAU), life: 1 })), (p, g, k, t) => {
      p.y -= p.v * k; p.x += Math.sin(t * 5 + p.ph) * 0.6 * k; p.life -= 0.013 * k; put(g, BUBBLE, p.x, p.y, p.s, 0, p.life);
    });
  }
  function blaze(x, y, n = 30) {
    ring(x, y, "255,170,80", { speed: 5, width: 3, fade: 0.04 });
    const flames = many(n, () => ({ x: x + rand(-12, 12), y: y + rand(-6, 8), vx: rand(-1.6, 1.6), vy: -rand(0.6, 3.4), s: rand(0.45, 1.1), life: rand(0.6, 1) }));
    play((g, k) => {
      let alive = false;
      g.save(); g.globalCompositeOperation = "lighter";
      for (const p of flames) { if (p.life <= 0) continue; alive = true; p.x += p.vx * k; p.y += p.vy * k; p.vx *= Math.pow(0.96, k); p.vy -= 0.03 * k; p.life -= 0.024 * k; put(g, FLAME, p.x, p.y, p.s * (0.35 + p.life * 0.75), 0, p.life * 0.75); }
      g.restore();
      return alive;
    });
    sparks(x, y, 12);
  }

  const BURST = {
    prologue(x, y) {
      ring(x, y, "143,227,255");
      swarm(spray(16, x, y, 1.5, 5.2, () => ({ s: rand(3, 8), c: pick(STARS) })), (p, g, k) => {
        p.x += p.vx * k; p.y += p.vy * k; p.vx *= Math.pow(0.93, k); p.vy *= Math.pow(0.93, k); p.life -= 0.02 * k;
        g.fillStyle = `rgba(${p.c},${Math.max(0, p.life)})`; glint(g, p.x, p.y, p.s * Math.max(0, p.life));
      });
    },
    galemoor(x, y) {
      ring(x, y, "95,224,200", { speed: 2.8, squash: 0.55 }); ring(x, y, "255,255,255", { speed: 1.9, squash: 0.55 });
      swarm(many(22, (i) => ({ a: (i / 22) * TAU, r: rand(2, 8), vr: rand(1, 2.2), va: rand(0.12, 0.18), px: x, py: y, life: 1, c: i % 3 ? "95,224,200" : "255,255,255" })), (p, g, k) => {
        p.a += p.va * k; p.r += p.vr * k; p.va *= Math.pow(0.985, k); p.life -= 0.016 * k;
        const nx = x + Math.cos(p.a) * p.r, ny = y + Math.sin(p.a) * p.r * 0.55 - (1 - p.life) * 40;
        g.strokeStyle = `rgba(${p.c},${Math.max(0, p.life)})`; g.lineWidth = 2 * Math.max(0, p.life) + 0.4; g.beginPath(); g.moveTo(p.px, p.py); g.lineTo(nx, ny); g.stroke(); p.px = nx; p.py = ny;
      });
      swarm(many(5, () => ({ x, y, vx: rand(-1.5, 2.5), vy: rand(-3.2, -1.2), s: rand(0.7, 1.2), ph: rand(0, TAU), life: 1 })), (p, g, k, t) => {
        p.x += p.vx * k; p.y += p.vy * k; p.vy += 0.02 * k; p.vx += 0.03 * k; p.life -= 0.008 * k; put(g, SEED, p.x, p.y, p.s, Math.sin(t * 2 + p.ph) * 0.5, p.life);
      });
      env.wind = Math.max(env.wind, 3);
    },
    lanthorn(x, y) { // ผลึกอำพันแตกกระจาย แล้วโคมลอยขึ้นจากจุดที่คลิก
      ring(x, y, "255,205,120", { speed: 3.4 });
      swarm(spray(13, x, y, 2, 6.4, () => ({ s: rand(5, 12), rot: rand(0, TAU), vr: rand(-0.2, 0.2), c: pick(["255,214,140", "245,166,66", "255,240,200"]) })), (p, g, k) => {
        p.x += p.vx * k; p.y += p.vy * k; p.vy += 0.14 * k; p.vx *= Math.pow(0.97, k); p.rot += p.vr * k; p.life -= 0.02 * k;
        const a = Math.max(0, p.life); g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
        g.fillStyle = `rgba(${p.c},${a})`; g.beginPath(); g.moveTo(0, -p.s); g.lineTo(p.s * 0.5, 0); g.lineTo(0, p.s * 0.8); g.lineTo(-p.s * 0.5, 0); g.fill();
        g.fillStyle = `rgba(255,255,255,${a * 0.5})`; g.beginPath(); g.moveTo(0, -p.s); g.lineTo(p.s * 0.5, 0); g.lineTo(0, 0); g.fill(); g.restore();
      });
      swarm([{ x, y, v: 0.6, s: 0.2, life: 1, ph: rand(0, TAU) }], (p, g, k, t) => {
        p.v = Math.min(2, p.v + 0.02 * k); p.y -= p.v * k; p.x += Math.sin(t * 1.3 + p.ph) * 0.4 * k; p.s = Math.min(0.62, p.s + 0.02 * k); p.life -= 0.0045 * k; put(g, LANTERN, p.x, p.y, p.s, Math.sin(t * 1.4 + p.ph) * 0.09, Math.min(1, p.life * 2.4));
      });
    },
    thundermere(x, y) { bolt(x + rand(-90, 90), -20, x, y); zap(x, y, 18); ring(x, y, "200,190,255", { speed: 4, squash: 0.5 }); },
    verdelume(x, y) { // ดอกไม้บาน
      const turn = rand(0, TAU), tint = pick(["190,255,150", "255,205,235", "255,240,170"]);
      let age = 0;
      play((g, k) => {
        age += k; const life = clamp((78 - age) / 34, 0, 1); if (life <= 0) return false;
        const p = clamp(age / 24, 0, 1), open = 1 + 2.4 * Math.pow(p - 1, 3) + 1.4 * Math.pow(p - 1, 2);
        g.save(); g.translate(x, y); g.rotate(turn + age * 0.006);
        for (const [n, len, w, a] of [[8, 34, 11, 0.5], [6, 23, 8, 0.85]]) for (let i = 0; i < n; i++) { g.rotate(TAU / n); g.fillStyle = `rgba(${tint},${a * life})`; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w, -len * open * 0.4, w * 0.7, -len * open, 0, -len * open); g.bezierCurveTo(-w * 0.7, -len * open, -w, -len * open * 0.4, 0, 0); g.fill(); }
        g.restore(); put(g, FIREFLY, x, y, 0.9 * open, 0, life);
        return true;
      });
      swarm(many(14, () => ({ x, y, vx: rand(-1.6, 1.6), vy: rand(-2.6, -0.3), s: rand(0.2, 0.5), life: 1 })), (p, g, k) => { p.x += p.vx * k; p.y += p.vy * k; p.vx *= Math.pow(0.97, k); p.vy *= Math.pow(0.98, k); p.life -= 0.014 * k; put(g, FIREFLY, p.x, p.y, p.s, 0, p.life); });
    },
    coralune: (x, y) => ripples(x, y),
    emberholt: (x, y) => blaze(x, y),
  };
  BURST.epilogue = BURST.prologue;

  /* ---------- ประตูวาร์ป : วงเข็มทิศที่เปิดออกเป็นดินแดนถัดไป ---------- */
  let gate = null;
  const glyphs = {};
  function drawGate(g, t) {
    const { r, p, color, id } = gate, cx = env.W / 2, cy = env.H / 2, c = rgb(color);
    const near = clamp(1.5 - r / (Math.hypot(cx, cy) * 0.72), 0, 1);
    g.save(); g.translate(cx, cy);
    for (const [w, a] of [[26, 0.1], [12, 0.22], [3.4, 0.95]]) { g.strokeStyle = `rgba(${c},${a})`; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
    g.strokeStyle = `rgba(255,255,255,${0.85 * near})`; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r + 9, 0, TAU); g.stroke();
    g.rotate(p * 2.4);
    for (let i = 0; i < 72; i++) { const big = i % 6 === 0; g.strokeStyle = `rgba(${c},${(big ? 0.95 : 0.5) * near})`; g.lineWidth = big ? 2.4 : 1.1; g.beginPath(); g.moveTo(0, -(r + 13)); g.lineTo(0, -(r + (big ? 27 : 19))); g.stroke(); g.rotate(TAU / 72); }
    g.fillStyle = `rgba(255,255,255,${0.9 * near})`; g.font = "700 19px Cinzel, serif"; g.textAlign = "center"; g.textBaseline = "middle";
    ["N", "E", "S", "W"].forEach((s) => { g.fillText(s, 0, -(r + 42)); g.rotate(TAU / 4); });
    g.restore();
    const a = clamp(Math.min(p / 0.14, (0.62 - p) / 0.26), 0, 1); // ลายประจำดินแดนกลางประตู
    if (a > 0) {
      const size = 3.4 + p * 8; g.save(); g.translate(cx, cy); g.scale(size, size); g.translate(-12, -12); g.lineCap = g.lineJoin = "round";
      glyphs[id] = glyphs[id] || new Path2D(LANDS.find((l) => l.id === id).glyph);
      g.strokeStyle = `rgba(${c},${a * 0.5})`; g.lineWidth = 2.6; g.stroke(glyphs[id]); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 1.2; g.stroke(glyphs[id]); g.restore();
    }
  }

  /* =====================================================================
     วงรอบหลัก
     ===================================================================== */
  let last = performance.now(), dirty = false, slow = 0, cuts = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now;
    if (!(raw > 0)) return;
    const k = Math.min(raw, 0.05) * 60, t = now / 1000;

    // เครื่องช้าต่อเนื่องราว 2 วินาที (ต่ำกว่า 27 เฟรม) → ลดจำนวนอนุภาคและความละเอียดของเอฟเฟกต์ ลดได้ไม่เกิน 2 ครั้ง
    // สะดุดแค่ครั้งเดียวนับไม่เกิน 0.15 วินาที ส่วนช่วงที่แท็บหลับไปเกิน 1 วินาทีไม่นับ
    if (raw < 1) slow = clamp(slow + (raw > 1 / 27 ? Math.min(raw, 0.15) : -raw * 2), 0, 3);
    if (slow > 2 && cuts < 2 && document.hasFocus()) {
      slow = 0; cuts++; env.quality *= 0.6; env.sharp = 1; document.documentElement.classList.add("lite");
      top = fit(topCanvas);
      Object.values(engines).forEach((e) => { if (e.on) e.g = fit(e.canvas); });
      Object.keys(engines).forEach((id) => { engines[id].draw = engines[id].on ? SCENES[id]() : null; });
    }

    env.wind += (1 - env.wind) * (1 - Math.pow(0.97, k));
    for (const id in engines) { const e = engines[id]; if (e.on) { e.g.clearRect(0, 0, env.W, env.H); e.draw(e.g, t, k); } }

    if (dirty || playing.length || gate) {
      top.clearRect(0, 0, env.W, env.H);
      if (gate) drawGate(top, t);
      for (let i = playing.length - 1; i >= 0; i--) if (!playing[i](top, k, t)) playing.splice(i, 1);
      dirty = playing.length > 0 || !!gate;
    }
  }

  addEventListener("resize", () => {
    env.W = viewW(); env.H = innerHeight; top = fit(topCanvas);
    for (const id in engines) if (engines[id].on) engines[id].g = fit(engines[id].canvas);
  });

  return {
    start: () => requestAnimationFrame((n) => { last = n; frame(n + 1); }),
    setLive, bolt, zap, sparks, ripples, blaze,
    burst: (id, x, y) => (BURST[id] || BURST.prologue)(x, y),
    gate: (o) => { gate = o; },
    pointer: (x, y) => { env.px = x; env.py = y; },
    // ลมแรงขึ้นตามความเร็วที่เลื่อนเมาส์
    nudge: (v) => { env.wind = Math.max(env.wind, 1 + Math.min(Math.abs(v) / 1200, 3.5)); },
    get wind() { return env.wind; },
  };
})();
