/* =====================================================================
   JOURNEY — การเลื่อนทั้งหมดของเว็บ (GSAP + ScrollTrigger)

   ทุกฉากซ้อนกันอยู่กับที่ แล้วใช้ไทม์ไลน์เส้นเดียว (master) เล่าเรื่องตามการเลื่อน
   เวลา 1 หน่วย = เลื่อนเมาส์เท่ากับความสูงจอ x PACE

   ถ้าเครื่องตั้งค่าลดการเคลื่อนไหว เปิดด้วย ?motion=off หรือโหลด GSAP ไม่ได้
   เว็บจะแสดงเป็นหน้าเรียงต่อกันธรรมดา อ่านข้อมูลได้ครบเหมือนเดิม
   ===================================================================== */
window.JOURNEY = (() => {
  const PACE = 0.8;   // ระยะเลื่อน: มากขึ้น = ต้องเลื่อนนานขึ้น
  const GATE = 0.85;  // ความยาวของช่วงประตูวาร์ป

  const html = document.documentElement;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const track = $("#track");
  const scenes = LANDS.map((l, i) => ({ ...l, i, el: document.getElementById(l.id) }));
  const byId = (id) => scenes.find((s) => s.id === id);

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches || /[?&]motion=off/.test(location.search);
  const motion = !!(window.gsap && window.ScrollTrigger && window.ScrollToPlugin) && !reduced;
  const watchers = [];
  let current = null, master, trigger, ctx, total = 0, jumping = false, busy = false, measuring = false;
  let builtW = 0, builtH = 0; // ขนาดจอที่ใช้วัดครั้งล่าสุด

  // ตั้งค่าตัวแปรสีและความคืบหน้าเฉพาะชิ้นที่ใช้จริง
  // (ถ้าตั้งที่ <html> เบราว์เซอร์ต้องคำนวณสไตล์ใหม่ทั้งหน้าทุกเฟรม การเลื่อนจะกระตุก)
  const tinted = $$("#veil, #guide, #lightbox"), thread = $(".waypoints__line i");
  const tint = (color) => tinted.forEach((n) => n.style.setProperty("--accent", color));
  const progress = (p) => thread.style.setProperty("--p", p.toFixed(4));

  function setCurrent(s) {
    if (s === current || measuring) return;
    current = s;
    tint(s.color);
    // บางเบราว์เซอร์ไม่ให้แก้ที่อยู่เว็บเมื่อเปิดจากไฟล์ในเครื่อง ข้ามได้ ไม่กระทบการเดินทาง
    try { history.replaceState(null, "", s.i ? `#/${s.id}` : location.pathname + location.search); } catch (e) { /* ข้าม */ }
    watchers.forEach((fn) => fn(s));
  }

  /* =====================================================================
     ตัวช่วยที่หลายฉากใช้ร่วมกัน (tl = ไทม์ไลน์ของฉากนั้น, el = ฉาก)
     ===================================================================== */
  // ชื่อดินแดนลอยขึ้นมาตอนประตูกำลังเปิด
  const headIn = (tl, el) => tl.fromTo($$(".land-head > *", el), { y: 46, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: 0.06, duration: 0.4 }, GATE * 0.6);
  const headOut = (tl, el, at, to) => tl.to($(".land-head", el), { autoAlpha: 0, duration: 0.36, ease: "power1.in", ...to }, at);

  // เนื้อหาสูงกว่าจอ (มักเกิดบนมือถือ) → เลื่อนเนื้อหาขึ้นให้อ่านครบก่อนไปต่อ
  function readThrough(tl, el, at, hold) {
    const body = $(".land__body", el), flow = $(".land__flow", el), css = getComputedStyle(body);
    const over = flow.offsetHeight + parseFloat(css.paddingTop) + parseFloat(css.paddingBottom) - body.clientHeight;
    if (over < 6) return at + hold;
    const d = (over / innerHeight) * 1.15;
    tl.to(flow, { y: -over, duration: d, ease: "none" }, at + 0.12);
    return at + 0.12 + d + hold * 0.6;
  }

  // เอฟเฟกต์ที่ผูกกับจังหวะเลื่อน เล่นเฉพาะตอนเลื่อนลง และไม่เล่นตอนวาร์ป
  const cue = (tl, at, fn) => tl.call(() => { if (!jumping && trigger && trigger.direction > 0) fn(); }, null, at);
  const centre = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  /* =====================================================================
     ฉาก : คืนค่า rest = จุดที่เห็นเนื้อหาครบ (ปลายทางของแถบนำทาง)
                   out  = จุดที่ประตูบานถัดไปเริ่มเปิด
     ===================================================================== */
  const SCENE = {

    // ข้อความจางหาย → เหรียญลอยมากลางจอ → กลายเป็นประตูบานแรก
    prologue(tl, el) {
      const coin = $(".coin", el), compass = $("#compass"), mid = innerHeight / 2;
      const toMid = (n) => mid - (n.offsetTop + n.offsetHeight / 2 + (n === coin ? n.offsetParent.offsetTop : 0));
      tl.to([$(".prologue__hint", el), $(".mouse", el)], { autoAlpha: 0, y: 12, duration: 0.2 }, 0)
        .to($(".prologue__text", el), { y: -80, autoAlpha: 0, duration: 0.5, ease: "power1.in" }, 0.06)
        .to($(".prologue__photo", el), { y: 50, autoAlpha: 0, duration: 0.5, ease: "power1.in" }, 0.06)
        .to(compass, { y: toMid(compass), scale: 1.25, rotation: 100, opacity: 1, duration: 1.1, ease: "power1.inOut" }, 0)
        .to(coin, { y: toMid(coin), scale: 2.3, duration: 0.9, ease: "power1.inOut" }, 0.06)
        .to(coin, { scale: 3.4, duration: 0.7, ease: "power1.in" }, 0.96);
      return { rest: 0, out: 1 };
    },

    // การ์ดปลิวมากับลม แล้วถูกลมพัดออกไป
    galemoor(tl, el) {
      const cards = $$(".hobby", el), n = cards.length, t0 = GATE * 0.88;
      tl.fromTo($$(".gale__far, .gale__mid, .gale__near, .gale__grass", el), { yPercent: (i) => 16 + i * 16 }, { yPercent: 0, duration: 0.9 }, 0.1);
      headIn(tl, el);
      tl.fromTo(cards, { x: innerWidth * 0.75, y: -130, rotation: 28, autoAlpha: 0 }, { x: 0, y: 0, rotation: 0, autoAlpha: 1, duration: 0.55, stagger: 0.1 }, t0);
      const rest = t0 + 0.55 + 0.1 * (n - 1);
      const t = readThrough(tl, el, rest, 0.8);
      tl.to(cards, { x: -innerWidth * 0.8, y: (i) => -90 - i * 24, rotation: -24, autoAlpha: 0, duration: 0.5, stagger: 0.05, ease: "power2.in" }, t);
      headOut(tl, el, t + 0.1, { x: -innerWidth * 0.3 });
      return { rest, out: t + 0.2 };
    },

    // ม้วนกระดาษคลี่ออก เลื่อนอ่าน แล้วม้วนกลับ
    lanthorn(tl, el) {
      const box = $("#scroll"), paper = $(".scroll__paper", el), inner = $("#scrollTrack"), rod = $(".scroll__rod--b", el);
      const tall = innerWidth <= 820, size = tall ? paper.offsetHeight : paper.offsetWidth;
      const over = Math.max(0, (tall ? inner.scrollHeight : inner.scrollWidth) - size);
      const axis = tall ? "y" : "x", shut = tall ? "inset(0% 0% 100% 0%)" : "inset(0% 100% 0% 0%)", t0 = GATE * 0.82;
      headIn(tl, el);
      tl.fromTo(box, { y: 70, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.3 }, t0)
        .fromTo(paper, { clipPath: shut }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.75, ease: "power1.inOut" }, t0 + 0.2)
        .fromTo(rod, { [axis]: -size }, { [axis]: 0, duration: 0.75, ease: "power1.inOut" }, t0 + 0.2);
      const rest = t0 + 1.02;
      const t1 = readThrough(tl, el, rest, 0.22), pan = over / innerHeight;
      if (over) tl.to(inner, { [axis]: -over, duration: pan, ease: "none" }, t1);

      // ตราประทับกับตัวหนังสือปรากฏเมื่อกระดาษคลี่ไปถึง
      $$(".trail li", el).forEach((li) => {
        const pos = tall ? li.offsetTop : li.offsetLeft;
        const at = pos < size * 0.8 ? t0 + 0.2 + 0.75 * Math.max(0.35, pos / size) : t1 + pan * Math.min(1, (pos - size * 0.8) / (over || 1));
        tl.fromTo(li.firstElementChild, { scale: 2.4, rotation: -38, autoAlpha: 0 }, { scale: 1, rotation: -4, autoAlpha: 1, duration: 0.15, ease: "power3.in" }, at)
          .fromTo([...li.children].slice(1), { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.2, stagger: 0.03 }, at + 0.08)
          .fromTo(li, { "--ink": 0 }, { "--ink": 1, duration: 0.26, ease: "power1.inOut" }, at + 0.12);
      });

      const t = t1 + pan + 0.5;
      tl.to(paper, { clipPath: shut, duration: 0.5, ease: "power1.inOut" }, t)
        .to(rod, { [axis]: -size, duration: 0.5, ease: "power1.inOut" }, t)
        .to(box, { y: -120, autoAlpha: 0, duration: 0.3, ease: "power1.in" }, t + 0.42);
      headOut(tl, el, t + 0.2, { y: -60 });
      return { rest, out: t + 0.36 };
    },

    // สายฟ้าผ่าประโยคเปิด แล้วผ่าลงหอทีละหอ
    thundermere(tl, el) {
      const quote = $("#slash"), line = $(".slash__line", el), towers = $$(".tower", el), t0 = GATE * 0.92;
      headIn(tl, el);
      tl.fromTo(line, { scaleX: 0, autoAlpha: 1 }, { scaleX: 1, duration: 0.13, ease: "power2.in" }, t0);
      cue(tl, t0 + 0.12, () => { const r = quote.getBoundingClientRect(); FX.bolt(r.right + 60, -20, r.right, r.top + r.height * 0.38, { width: 2.6, power: 0.9 }); FX.zap(r.right, r.top + r.height * 0.38, 16); });
      tl.fromTo($(".slash__half--a", el), { x: -90, y: -8, autoAlpha: 0 }, { x: 0, y: 0, autoAlpha: 1, duration: 0.32, ease: "power3.out" }, t0 + 0.12)
        .fromTo($(".slash__half--b", el), { x: 90, y: 8, autoAlpha: 0 }, { x: 0, y: 0, autoAlpha: 1, duration: 0.32, ease: "power3.out" }, t0 + 0.12)
        .to(line, { autoAlpha: 0, duration: 0.24 }, t0 + 0.3)
        .fromTo(towers, { y: 170, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.36, stagger: 0.06 }, t0 + 0.3);

      const t1 = t0 + 0.3 + 0.36 + 0.06 * towers.length;
      const end = readThrough(tl, el, t1, 0);
      const gap = Math.max(0.36, (end - t1) / Math.max(1, towers.length));
      towers.forEach((tower, i) => {
        const at = t1 + i * gap;
        cue(tl, at, () => { const [x, y] = centre($(".tower__orb", tower)); FX.bolt(x + (i % 2 ? -1 : 1) * 70, -20, x, y, { width: 3, power: 0.85 }); FX.zap(x, y, 20); });
        tl.fromTo(tower, { "--on": 0 }, { "--on": 1, duration: 0.08, ease: "none" }, at);
      });
      const rest = t1 + gap * (towers.length - 1) + 0.16, t = Math.max(rest, end) + 0.7;
      tl.to(towers, { y: 120, autoAlpha: 0, duration: 0.36, stagger: 0.04, ease: "power2.in" }, t)
        .to(quote, { y: -50, autoAlpha: 0, duration: 0.32, ease: "power1.in" }, t + 0.06);
      headOut(tl, el, t + 0.06, { y: -60 });
      return { rest, out: t + 0.16 };
    },

    // เถาวัลย์งอกตามการเลื่อน วงปีเติมเต็ม ตัวเลขนับขึ้น
    verdelume(tl, el) {
      const t0 = GATE * 0.88, stages = $$(".stage-item", el), meters = [$("#disc"), ...$$(".score", el)];
      headIn(tl, el);
      tl.fromTo($(".growth__right", el), { x: 90, rotation: 3, autoAlpha: 0 }, { x: 0, rotation: 0, autoAlpha: 1, duration: 0.42 }, t0)
        .fromTo(stages, { x: -60, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.34, stagger: 0.12 }, t0 + 0.06);
      meters.forEach((m, i) => {
        const num = $(".count", m), o = { v: 0 }, digits = +num.dataset.decimals, at = t0 + 0.14 + i * 0.1;
        m._fill = m._fill || parseFloat(m.style.getPropertyValue("--fill"));
        num.textContent = (0).toFixed(digits);
        tl.fromTo(m, { "--fill": 0 }, { "--fill": m._fill, duration: 0.6, ease: "power2.out" }, at)
          .fromTo(o, { v: 0 }, { v: +num.dataset.value, duration: 0.6, ease: "power2.out", onUpdate: () => { num.textContent = o.v.toFixed(digits); } }, at);
      });
      const rest = t0 + 0.14 + 0.1 * (meters.length - 1) + 0.6;
      const t = readThrough(tl, el, rest, 0.8);

      const grow = t - 0.4;
      $$(".vine", el).forEach((v) => {
        const len = v.getTotalLength();
        tl.fromTo(v, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: grow, ease: "none" }, 0.3);
      });
      $$(".vine-leaf", el).forEach((leaf) => {
        tl.fromTo(leaf, { scale: 0, svgOrigin: "0 0" }, { scale: 1, duration: 0.16, ease: "back.out(2.4)" }, 0.3 + (leaf.dataset.at / 1000) * grow);
      });

      tl.to($(".growth__right", el), { y: -90, autoAlpha: 0, duration: 0.36, ease: "power1.in" }, t)
        .to(stages, { y: -60, autoAlpha: 0, duration: 0.3, stagger: 0.04, ease: "power1.in" }, t);
      headOut(tl, el, t + 0.08, { y: -60 });
      return { rest, out: t + 0.14 };
    },

    // แผ่นแก้วลอยขึ้นจากก้นทะเล เลื่อนดู แล้วลอยหายไปเหมือนฟองอากาศ
    coralune(tl, el) {
      const { tiles, inner, over, park } = gallery(el), t0 = GATE * 0.86;
      headIn(tl, el);
      tl.fromTo(tiles, { y: innerHeight * 0.75, rotation: (i) => (i % 2 ? -16 : 14), autoAlpha: 0 }, { y: 0, rotation: 0, autoAlpha: 1, duration: 0.62, stagger: 0.08, ease: "back.out(1.3)" }, t0);
      const rest = t0 + 0.62 + 0.08 * Math.min(4, tiles.length - 1);
      const t1 = readThrough(tl, el, rest, over ? 0.25 : 0.6), pan = over / innerHeight;
      if (over) tl.to(inner, { x: -over, duration: pan, ease: "none" }, t1);
      tiles.forEach((tile, i) => { tile._at = t1 + (over ? (park(i) / over) * pan : 0); });
      const t = t1 + pan + 0.55;
      tl.to(tiles, { y: -innerHeight * 0.9, rotation: (i) => (i % 2 ? 12 : -10), autoAlpha: 0, duration: 0.5, stagger: { each: 0.03, from: "end" }, ease: "power2.in" }, t);
      headOut(tl, el, t + 0.1, { y: -60 });
      return { rest, out: t + 0.18 };
    },

    // ก้อนเหล็กร้อนถูกค้อนตีทีละก้อน กลายเป็นผลงาน
    emberholt(tl, el) {
      const { tiles, inner, over, park } = gallery(el), hammer = $("#hammer"), t0 = GATE * 0.86;
      headIn(tl, el);
      tl.fromTo(tiles, { y: 110, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.36, stagger: 0.05 }, t0);
      let t = readThrough(tl, el, t0 + 0.4, 0.06), rest = t;
      if (tiles.length) {
        // จุดที่หัวค้อนกระทบ = กลางแผ่นพอดี
        const hit = (i) => ({ x: tiles[i].offsetLeft + tiles[i].offsetWidth / 2 - park(i) - hammer.offsetWidth * 0.2, y: tiles[i].offsetHeight * 0.46 - hammer.offsetHeight * 0.77 });
        tl.fromTo(hammer, { x: hit(0).x + 260, y: hit(0).y - 220, rotation: 80, autoAlpha: 0 }, { ...hit(0), rotation: 44, autoAlpha: 1, duration: 0.34 }, t - 0.28);
        t += 0.08;
        tiles.forEach((tile, i) => {
          if (i) {
            const d = 0.26 + ((park(i) - park(i - 1)) / innerHeight) * 0.5;
            tl.to(inner, { x: -park(i), duration: d, ease: "sine.inOut" }, t).to(hammer, { x: hit(i).x, rotation: 46, duration: d, ease: "sine.inOut" }, t);
            t += d;
          }
          tl.to(hammer, { rotation: -4, duration: 0.08, ease: "power3.in" }, t);
          t += 0.08;
          cue(tl, t, () => { const [x, y] = centre(tile); FX.sparks(x, y - 10, 46); });
          tl.fromTo($(".tile__heat", tile), { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.22, ease: "power1.out" }, t)
            .fromTo(tile, { scaleX: 0.95, scaleY: 1.05 }, { scaleX: 1, scaleY: 1, duration: 0.12 }, t)
            .to(hammer, { rotation: 34, duration: 0.14, ease: "power2.out" }, t + 0.02);
          t += 0.2;
          tile._at = t + 0.14;
          if (!park(i)) rest = t;
        });
        tl.to(hammer, { y: "-=260", x: "+=160", rotation: 90, autoAlpha: 0, duration: 0.34, ease: "power1.in" }, t);
      }
      t += 0.8;
      tl.to(tiles, { y: 130, rotation: (i) => (i % 2 ? 7 : -7), autoAlpha: 0, duration: 0.42, stagger: 0.04, ease: "power2.in" }, t);
      headOut(tl, el, t + 0.06, { y: -60 });
      return { rest, out: t + 0.16 };
    },

    // แผนที่ 6 ดินแดนเชื่อมกันเป็นกลุ่มดาว
    epilogue(tl, el) {
      const t0 = GATE * 0.6;
      tl.fromTo($(".atlas__web", el), { scale: 0.72, rotation: -40, autoAlpha: 0 }, { scale: 1, rotation: 0, autoAlpha: 1, duration: 0.6 }, t0)
        .fromTo($$(".atlas__link", el), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.2, stagger: 0.09, ease: "none" }, t0 + 0.4)
        .fromTo($$(".atlas__node", el), { scale: 0, rotation: -90, autoAlpha: 0 }, { scale: 1, rotation: 0, autoAlpha: 1, duration: 0.26, stagger: 0.09, ease: "back.out(2)" }, t0 + 0.36)
        .fromTo([...$$(".atlas__text > *", el), $(".credit", el)], { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.34, stagger: 0.07 }, t0 + 0.5);
      return { rest: tl.duration(), out: tl.duration() };
    },
  };

  // ข้อมูลชั้นวางที่เลื่อนแนวนอน: over = ส่วนที่เกินจอ, park(i) = ระยะเลื่อนน้อยที่สุดที่เห็นแผ่นที่ i เต็มแผ่น
  function gallery(el) {
    const shelf = $(".shelf", el), inner = $(".shelf__track", el), tiles = $$(".tile", el);
    const over = Math.max(0, inner.scrollWidth - shelf.clientWidth);
    const park = (i) => Math.max(0, Math.min(over, tiles[i].offsetLeft + tiles[i].offsetWidth * 1.14 - shelf.clientWidth));
    return { inner, tiles, over, park };
  }

  /* =====================================================================
     ต่อทุกฉากเป็นไทม์ไลน์เดียว
     ===================================================================== */
  // จอแคบ: ขยับภาพวาดให้จุดเด่นของดินแดนอยู่กลางจอ โดยไม่ให้ขอบภาพโผล่
  function frameArt() {
    const half = innerWidth / 2 / Math.max(innerWidth / 1440, innerHeight / 900);
    scenes.forEach((s) => {
      const focus = parseFloat(getComputedStyle(s.el).getPropertyValue("--focus")) || 720;
      s.el.style.setProperty("--cx", Math.round(Math.max(720, Math.min(focus, 1470 - half))));
    });
    // วางเหรียญให้อยู่กลางเข็มทิศพอดี
    const coin = $(".coin");
    $("#compass").style.top = `${coin.offsetParent.offsetTop + coin.offsetTop + coin.offsetHeight / 2}px`;
  }

  function build() {
    builtW = innerWidth; builtH = innerHeight;
    frameArt();
    ctx = gsap.context(() => {
      master = gsap.timeline({ paused: true, onUpdate: sync });
      let t = 0;
      scenes.forEach((s, i) => {
        const tl = gsap.timeline({ defaults: { ease: "power2.out" } });
        const { rest, out } = SCENE[s.id](tl, s.el);
        s.start = t; s.open = i ? t + GATE : 0; s.mid = i ? t + GATE * 0.5 : 0; s.rest = t + rest;
        master.add(tl, t);
        t += out;
      });
      total = t;
      master.set({}, {}, total);
    });
    track.style.height = `${(total * PACE + 1) * 100}vh`;
    trigger = ScrollTrigger.create({
      animation: master, trigger: track, start: "top top", end: "bottom bottom", scrub: 0.8,
      onUpdate: (self) => FX.nudge(self.getVelocity()),
    });
    ScrollTrigger.refresh();
    sync();
  }

  // ตัดสินทุกเฟรมว่าฉากไหนแสดงอยู่ ประตูเปิดกว้างแค่ไหน และตอนนี้อยู่ดินแดนใด
  function sync() {
    const t = master.time(), reach = Math.hypot(innerWidth, innerHeight) / 2 + 70;
    let gate = null, here = scenes[0];
    scenes.forEach((s, i) => {
      const next = scenes[i + 1], on = (i === 0 || t > s.start) && (!next || t < next.open);
      if (on !== s.on) {
        s.on = on;
        if (on) ART.paintTextures(s.el);
        s.el.classList.toggle("is-live", on);
        FX.setLive(s.id, on);
      }
      const opening = on && i > 0 && t < s.open;
      if (opening) {
        const p = (t - s.start) / GATE, r = Math.pow(p, 1.75) * reach;
        s.el.style.clipPath = `circle(${r.toFixed(1)}px at 50% 50%)`;
        gate = { id: s.id, color: s.color, p, r };
      } else if (s.opening) s.el.style.clipPath = "";
      s.opening = opening;
      if (t >= s.mid) here = s;
    });
    FX.gate(gate);
    const next = scenes[here.i + 1];
    progress((here.i + (next ? (t - here.mid) / (next.mid - here.mid) : 0)) / (scenes.length - 1));
    setCurrent(here);
  }

  /* =====================================================================
     การเดินทางข้ามดินแดน
     ===================================================================== */
  const yOf = (time) => trigger.start + (time / master.duration()) * (trigger.end - trigger.start);

  // ไปยังจุดเวลานั้นทันที โดยไม่เล่นเอฟเฟกต์ระหว่างทาง
  function jump(time) {
    jumping = true;
    trigger.scroll(yOf(time));
    ScrollTrigger.update();
    const tween = trigger.getTween && trigger.getTween();
    if (tween) tween.progress(1);
    sync();
    jumping = false;
  }
  const glide = (time, rate = 1) => {
    const dist = Math.abs(time - master.time());
    gsap.to(window, { scrollTo: { y: yOf(time), autoKill: true }, duration: gsap.utils.clamp(0.7, 4.5, dist * rate), ease: "sine.inOut", overwrite: true });
  };

  function go(id) {
    const s = byId(id);
    if (!s) return;
    if (!motion) return s.el.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    if (busy) return;
    busy = true;
    gsap.killTweensOf(window);
    tint(s.color);
    gsap.timeline({ onComplete: () => { busy = false; } })
      .set("#veil", { visibility: "visible" })
      .to("#veil", { opacity: 1, duration: 0.3, ease: "power2.in" })
      .call(() => { jump(s.i ? s.open - 0.1 : 0); if (s.i) glide(s.rest); })
      .to("#veil", { opacity: 0, duration: 0.55, ease: "power2.out" }, "+=0.06")
      .set("#veil", { visibility: "hidden" });
  }

  /* ---------- หน้าเว็บแบบเรียงต่อกันธรรมดา ---------- */
  function startStatic() {
    frameArt();
    addEventListener("resize", frameArt);
    scenes.forEach((s) => ART.paintTextures(s.el));
    const seen = new Map();
    const io = new IntersectionObserver((list) => {
      list.forEach((e) => seen.set(e.target.id, e.intersectionRatio * e.boundingClientRect.height));
      const best = [...seen].sort((a, b) => b[1] - a[1])[0];
      if (best && best[1]) setCurrent(byId(best[0]));
      if (!reduced) scenes.forEach((s) => FX.setLive(s.id, (seen.get(s.id) || 0) > 1));
    }, { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] });
    scenes.forEach((s) => io.observe(s.el));
    addEventListener("scroll", () => progress(scrollY / (html.scrollHeight - innerHeight)), { passive: true });
    const s = byId(location.hash.slice(2));
    if (s) s.el.scrollIntoView();
  }

  function start() {
    if (!motion) return startStatic();
    html.classList.add("motion");
    history.scrollRestoration = "manual";
    gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
    gsap.defaults({ lazy: false });
    ScrollTrigger.config({ ignoreMobileResize: true });

    const first = byId(location.hash.slice(2));
    scenes[0].el.classList.add("is-live"); // แสดงหน้าแรกทันทีระหว่างรอฟอนต์
    const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
    Promise.race([fonts, new Promise((r) => setTimeout(r, 2000))]).then(() => {
      scenes[0].el.classList.remove("is-live");
      build();
      if (first) jump(first.rest);

      // เตรียมลายเมฆของฉากถัดไปตอนเครื่องว่าง
      const queue = scenes.slice(1), idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
      const work = () => { const s = queue.shift(); if (s) { ART.paintTextures(s.el); idle(work); } };
      idle(work);
    });

    // จอเปลี่ยนขนาด → วัดใหม่ทั้งหมด แล้วกลับมาที่จุดเดิมของดินแดนเดิม
    // (มือถือ: แถบที่อยู่เว็บที่ซ่อนและโผล่ไม่นับ)
    const slack = matchMedia("(pointer: coarse)").matches ? 150 : 6;
    let held = null, timer;
    addEventListener("resize", () => {
      if (!master || (!held && innerWidth === builtW && Math.abs(innerHeight - builtH) < slack)) return;
      // จำจุดที่ดูอยู่แล้วหยุดไทม์ไลน์ไว้ก่อน ไม่งั้นตำแหน่งเลื่อนเดิมจะไปตกที่ดินแดนอื่น
      if (!held) { held = { s: current, t: master.time() }; gsap.killTweensOf(window); trigger.disable(false); }
      clearTimeout(timer);
      timer = setTimeout(() => {
        // เทียบเป็นสัดส่วนของช่วงก่อนหรือหลังจุดพัก (rest) เพราะแต่ละช่วงยาวไม่เท่ากันในแต่ละขนาดจอ
        const { s, t } = held, early = t <= s.rest + 0.01;
        const part = () => (early ? [s.start, s.rest] : [s.rest, (scenes[s.i + 1] || { start: total }).start]);
        const [a, b] = part(), at = (t - a) / (b - a || 1);
        measuring = true; // ระหว่างวัดใหม่ ไทม์ไลน์จะกลับไปเริ่มที่ 0 ชั่วครู่ ไม่นับว่าเปลี่ยนดินแดน
        trigger.kill(); ctx.revert();
        build();
        measuring = false;
        const [c, d] = part();
        jump(c + at * (d - c));
        held = null;
      }, 260);
    });

    // กด Tab ไปเจอแผ่นที่อยู่นอกจอ → เลื่อนไปให้เห็น
    document.addEventListener("focusin", (e) => {
      const tile = e.target.closest && e.target.closest(".tile");
      if (!tile || tile._at == null || !tile.matches(":focus-visible")) return;
      const r = tile.getBoundingClientRect(), s = byId(tile.closest(".scene").id);
      if (r.left < 60 || r.right > innerWidth - 40) glide(s.start + tile._at);
    });
  }

  return {
    start, go, motion, reduced,
    enter: () => (motion ? glide(scenes[1].rest, 1.5) : go(scenes[1].id)),
    onChange: (fn) => watchers.push(fn),
    get current() { return current && current.id; },
    get debug() { return { master, trigger, scenes, total, jump }; },
  };
})();
