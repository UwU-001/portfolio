/* =====================================================================
   MAIN — ไกด์ แถบนำทาง เพลง เมาส์ และหน้าต่างดูภาพใหญ่
   ===================================================================== */
(() => {
  const D = window.PORTFOLIO;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const { motion, reduced } = JOURNEY;

  /* =====================================================================
     ไกด์ : พูดทีละตัวอักษร ประโยคเปลี่ยนตามดินแดน
     ===================================================================== */
  const guide = $("#guide"), bubble = $("#guideBubble"), typed = $("#guideText"), rest = $("#guideRest");
  let typing, hiding, lineNo = 0;

  // แยกตัวอักษรไทยโดยไม่ให้สระและวรรณยุกต์หลุดจากพยัญชนะ
  const letters = (text) => (window.Intl && Intl.Segmenter
    ? [...new Intl.Segmenter("th", { granularity: "grapheme" }).segment(text)].map((s) => s.segment) : [...text]);

  function speak(text) {
    clearInterval(typing); clearTimeout(hiding);
    const chars = letters(text);
    let n = reduced ? chars.length : 0;
    const show = () => { typed.textContent = chars.slice(0, n).join(""); rest.textContent = chars.slice(n).join(""); };
    $("#guideSay").textContent = text;
    show();
    bubble.classList.add("show");
    if (n < chars.length) {
      guide.classList.add("is-talking");
      typing = setInterval(() => { n++; show(); if (n >= chars.length) { clearInterval(typing); guide.classList.remove("is-talking"); } }, 32);
    }
    hiding = setTimeout(() => bubble.classList.remove("show"), 3600 + chars.length * 75);
  }
  const linesOf = (id) => D.guide.lines[id] || D.guide.lines.prologue;
  $("#guideBtn").addEventListener("click", () => {
    const lines = linesOf(JOURNEY.current);
    speak(lines[++lineNo % lines.length]);
    if (motion) gsap.fromTo("#guideBtn", { y: 0 }, { y: -18, duration: 0.16, yoyo: true, repeat: 1, ease: "power2.out", overwrite: true });
  });

  /* =====================================================================
     แถบนำทาง และปุ่มที่พาไปดินแดนต่าง ๆ
     ===================================================================== */
  const points = $$(".wp");
  let speakSoon;
  JOURNEY.onChange((land) => {
    points.forEach((b) => {
      const on = b.dataset.go === land.id;
      b.classList.toggle("is-active", on);
      if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
    });
    lineNo = 0;
    clearTimeout(speakSoon); // ผ่านหลายดินแดนเร็ว ๆ จะพูดเฉพาะที่สุดท้าย
    speakSoon = setTimeout(() => speak(linesOf(land.id)[0]), 450);
  });
  document.addEventListener("click", (e) => {
    const go = e.target.closest("[data-go]");
    if (go) JOURNEY.go(go.dataset.go);
  });
  $("#entry").addEventListener("click", () => JOURNEY.enter());
  $("#again").addEventListener("click", () => JOURNEY.go("prologue"));

  /* =====================================================================
     เมาส์ : เอฟเฟกต์คลิก ภาพพื้นหลังขยับตาม และสิ่งมีชีวิตตอบสนอง
     ===================================================================== */
  if (!reduced) {
    let lastType = "mouse";
    const burst = (e) => {
      if (document.documentElement.classList.contains("is-viewing") || e.target.closest("button, a")) return;
      FX.burst(JOURNEY.current, e.clientX, e.clientY);
    };
    addEventListener("pointerdown", (e) => { lastType = e.pointerType; if (e.pointerType === "mouse" && e.button === 0) burst(e); });
    addEventListener("click", (e) => { if (lastType !== "mouse" && e.detail) burst(e); }); // จอสัมผัส: นับเฉพาะการแตะ ไม่รวมการปัดเลื่อน

    const layers = $$("[data-depth]").map((el) => ({ el, depth: +el.dataset.depth, scene: el.closest(".scene") }));
    let tx = 0, ty = 0, x = 0, y = 0;
    addEventListener("pointermove", (e) => {
      FX.pointer(e.clientX, e.clientY);
      if (e.pointerType === "mouse") { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; }
    }, { passive: true });
    const away = () => FX.pointer(-9999, -9999);
    document.documentElement.addEventListener("pointerleave", away);
    addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") away(); });
    addEventListener("pointercancel", away);

    const blades = $$(".windmill__blades");
    const tick = () => {
      requestAnimationFrame(tick);
      const dx = tx - x, dy = ty - y;
      if (Math.abs(dx) + Math.abs(dy) > 0.0006) {
        x += dx * 0.06; y += dy * 0.06;
        for (const l of layers) if (!motion || l.scene.classList.contains("is-live")) l.el.style.translate = `${(-x * l.depth).toFixed(2)}px ${(Math.max(0, -y) * l.depth * 0.35).toFixed(2)}px`;
      }
      if (JOURNEY.current === "galemoor") blades.forEach((b) => b.getAnimations().forEach((a) => { a.playbackRate = FX.wind; })); // เลื่อนเร็ว กังหันหมุนแรง
    };
    tick();
  }

  /* =====================================================================
     เพลง
     ===================================================================== */
  const audio = $("#bgm"), music = $("#music");
  const fade = (to, time, done) => {
    if (window.gsap) return gsap.to(audio, { volume: to, duration: time, overwrite: true, onComplete: done });
    audio.volume = to; if (done) done();
  };
  const setMusic = (on) => { music.classList.toggle("playing", on); music.setAttribute("aria-pressed", on); };
  audio.volume = 0;
  music.addEventListener("click", async () => {
    if (music.classList.contains("playing")) { setMusic(false); return fade(0, 0.8, () => audio.pause()); }
    try {
      await audio.play();
      setMusic(true); fade(0.5, 1.6);
    } catch (err) { speak(D.guide.noMusic); }
  });
  // สลับไปแท็บอื่นแล้วเพลงหยุด กลับมาแล้วเล่นต่อ
  document.addEventListener("visibilitychange", () => {
    if (!music.classList.contains("playing")) return;
    if (document.hidden) audio.pause(); else audio.play().catch(() => setMusic(false));
  });

  /* =====================================================================
     หน้าต่างดูภาพใหญ่
     ใต้ทะเล = ภาพโผล่จากวงน้ำ ผิวน้ำไหว / โรงตีเหล็ก = เปลวไฟไล่เผาจนภาพปรากฏ
     ===================================================================== */
  const LISTS = { certificates: D.coralune.certificates, works: D.emberholt.works };
  const box = $("#lightbox"), panel = $(".lightbox__panel"), card = $(".lightbox__card"), burn = $(".lightbox__burn"), info = $("#lbInfo");
  const water = $("#warpWater feDisplacementMap"), fire = $("#warpFire feDisplacementMap");
  let kind = null, index = 0, opener = null, show;

  function fill() {
    const it = LISTS[kind][index], many = LISTS[kind].length > 1;
    box.className = `lightbox lightbox--${kind}`;
    $("#lbPrev").hidden = $("#lbNext").hidden = !many;
    $("#lbMedia").replaceChildren(mediaFor(kind, it));
    const title = el("h3", "", it.title);
    title.id = "lbTitle";
    const body = [title, el("p", "lightbox__meta", (kind === "works" ? [it.type, it.year] : [it.issuer, it.year]).filter(Boolean).join(" · "))];
    if (it.desc) body.push(el("p", "", it.desc));
    if (kind === "works") {
      const rows = [["ปัญหาที่อยากแก้", it.problem], ["สิ่งที่ทำ", it.solution], ["ผลที่ได้", it.result]].filter((r) => r[1]);
      body.push(el("dl", "", rows.map(([k, v]) => [el("dt", "", k), el("dd", "", v)])));
      if (it.tools && it.tools.length) body.push(el("ul", "lightbox__tools", it.tools.map((t) => el("li", "", t))));
      if (it.link) { const a = el("a", "lightbox__link", "ดูผลงานจริง"); a.href = it.link; a.target = "_blank"; a.rel = "noopener"; body.push(a); }
    }
    info.replaceChildren(...body);
    info.scrollTop = 0;
  }

  // เล่นเอฟเฟกต์เปิดภาพ โดยเริ่มจากจุด (x, y) บนจอ
  function reveal(x, y, quick) {
    if (!motion) return;
    if (show) show.progress(1);
    const r = card.getBoundingClientRect(), time = quick ? 0.6 : 1;
    const done = () => gsap.set(card, { clearProps: "filter,clipPath" });
    if (kind === "certificates") {
      const at = `${x - r.left}px ${y - r.top}px`, reach = Math.hypot(r.width, r.height) + Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2);
      show = gsap.timeline({ onComplete: done })
        .set(card, { filter: "url(#warpWater)" })
        .fromTo(card, { clipPath: `circle(0px at ${at})` }, { clipPath: `circle(${reach}px at ${at})`, duration: time, ease: "power2.out" }, 0)
        .fromTo(water, { attr: { scale: quick ? 60 : 120 } }, { attr: { scale: 0 }, duration: time * 1.3, ease: "power2.out" }, 0);
      FX.ripples(x, y, quick ? 1.1 : 1.8);
    } else {
      show = gsap.timeline({ onComplete: done })
        .set(card, { filter: "url(#warpFire)" })
        .fromTo(card, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: time, ease: "power1.inOut" }, 0)
        .fromTo(fire, { attr: { scale: 90 } }, { attr: { scale: 0 }, duration: time * 1.15, ease: "power2.in" }, 0)
        .fromTo(burn, { top: "100%", opacity: 1 }, { top: "0%", duration: time, ease: "power1.inOut" }, 0)
        .to(burn, { opacity: 0, duration: 0.25 }, time * 0.92);
      FX.blaze(x, y, quick ? 18 : 36);
    }
  }

  function open(tile) {
    opener = tile; kind = tile.dataset.kind; index = +tile.dataset.index;
    const r = tile.getBoundingClientRect();
    fill();
    box.hidden = false;
    document.documentElement.classList.add("is-viewing");
    if (motion) gsap.fromTo($(".lightbox__veil"), { opacity: 0 }, { opacity: 1, duration: 0.35 });
    if (motion) gsap.set(panel, { clearProps: "all" });
    reveal(r.left + r.width / 2, r.top + r.height / 2);
    $(".lightbox__btn--close").focus({ preventScroll: true });
  }
  function close() {
    if (box.hidden || box.classList.contains("is-closing")) return;
    const end = () => {
      box.hidden = true; box.classList.remove("is-closing");
      document.documentElement.classList.remove("is-viewing");
      if (opener) opener.focus({ preventScroll: true });
    };
    if (!motion) return end();
    if (show) show.progress(1);
    box.classList.add("is-closing");
    gsap.timeline({ onComplete: end })
      .to(panel, { y: kind === "works" ? 40 : -40, scale: 0.94, opacity: 0, duration: 0.26, ease: "power2.in" })
      .to($(".lightbox__veil"), { opacity: 0, duration: 0.26 }, 0.06);
  }
  function step(d) {
    const n = LISTS[kind].length;
    index = (index + d + n) % n;
    fill();
    const r = card.getBoundingClientRect();
    reveal(r.left + r.width * (d > 0 ? 0.8 : 0.2), r.top + r.height / 2, true);
  }

  document.addEventListener("click", (e) => {
    const tile = e.target.closest(".tile");
    if (tile) return open(tile);
    if (e.target.closest("[data-close]")) close();
  });
  $("#lbPrev").addEventListener("click", () => step(-1));
  $("#lbNext").addEventListener("click", () => step(1));
  addEventListener("keydown", (e) => {
    if (box.hidden) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowRight" && LISTS[kind].length > 1) step(1);
    else if (e.key === "ArrowLeft" && LISTS[kind].length > 1) step(-1);
    else if (e.key === "Tab") { // วนโฟกัสอยู่ในหน้าต่างนี้
      const stops = $$("button:not([hidden]), a, [tabindex='0']", box), i = stops.indexOf(document.activeElement);
      e.preventDefault();
      stops[(i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
    }
  });

  /* ---------- เริ่มต้น ---------- */
  if (!reduced) FX.start();
  JOURNEY.start();
})();
