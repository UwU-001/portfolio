/* =====================================================================
   RENDER — นำข้อมูลจาก data.js และภาพจาก art.js มาใส่ในหน้าเว็บ
   ===================================================================== */
(() => {
  const D = window.PORTFOLIO;
  const $ = (s) => document.querySelector(s);

  // สร้างแท็กพร้อมข้อความ (ใช้ textContent จึงพิมพ์เครื่องหมายอะไรก็ได้ใน data.js)
  function el(tag, cls, ...kids) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    kids.flat(Infinity).forEach((k) => k != null && k !== false && n.append(k));
    return n;
  }
  const svgIcon = (d) => {
    const s = el("span", "glyph");
    s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    return s;
  };
  // ใส่รูปลงในกรอบ ถ้ายังไม่มีรูปหรือพิมพ์ที่อยู่ผิด จะใช้ภาพแทน (blank) ให้เอง
  function frame(box, item, blank) {
    if (!item.image) { blank(); return box; }
    const img = el("img");
    img.alt = item.title; img.loading = "lazy"; img.decoding = "async";
    img.onerror = () => { console.warn(`หารูปไม่เจอ: ${item.image} (ตรวจที่อยู่ใน js/data.js)`); blank(); };
    img.src = item.image;
    box.append(img);
    return box;
  }

  /* ---------- ข้อความทั่วไป ---------- */
  document.querySelectorAll("[data-bind]").forEach((n) => {
    const v = n.dataset.bind.split(".").reduce((o, k) => (o ? o[k] : undefined), D);
    if (v) n.textContent = v; else n.remove();
  });

  /* ---------- ภาพวาด ---------- */
  $("#compass").innerHTML = ART.compass();
  $("#coin").innerHTML = ART.coin();
  $("#guideArt").innerHTML = ART.guide();
  $("#hammer").innerHTML = ART.hammer();
  LANDS.forEach(({ id, color, glyph }) => {
    const scene = document.getElementById(id);
    scene.style.setProperty("--c", color);
    if (ART.scenes[id]) scene.querySelector(".land__art").innerHTML = ART.scenes[id]();
    const tag = scene.querySelector(".land-head__tag");
    if (tag) tag.prepend(svgIcon(glyph));
  });
  ART.sproutLeaves(document.getElementById("verdelume"));

  /* ---------- 1. ความชอบ ---------- */
  $("#hobbies").append(...D.galemoor.hobbies.map((h) => {
    const media = el("div", "hobby__media");
    frame(media, h, () => media.replaceChildren(el("span", "hobby__icon", h.icon || "✦")));
    return el("article", "hobby", el("div", "hobby__inner", media, el("h3", "", h.title), el("p", "", h.desc)));
  }));

  /* ---------- 2. ประวัติ ---------- */
  const thaiDigit = (n) => String(n).replace(/\d/g, (d) => "๐๑๒๓๔๕๖๗๘๙"[d]);
  const facts = el("dl", "facts");
  D.lanthorn.facts.forEach((f) => facts.append(el("div", "", el("dt", "", f.label), el("dd", "", f.value))));
  const trail = el("ol", "trail", D.lanthorn.timeline.map((t, i) =>
    el("li", "", el("span", "trail__stamp", thaiDigit(i + 1)), el("b", "trail__year", t.year), el("h3", "", t.title), el("p", "", t.desc))));
  $("#scrollTrack").append(facts, trail);

  /* ---------- 3. แรงบันดาลใจ ---------- */
  const half = (n) => el("span", `slash__half slash__half--${n}`, D.thundermere.quote);
  const copy = half("b");
  copy.setAttribute("aria-hidden", "true");
  $("#slash").append(half("a"), copy, el("i", "slash__line"));
  $("#towers").append(...D.thundermere.sparks.map((s) =>
    el("article", "tower", el("span", "tower__orb", el("i", "tower__charge")), el("span", "tower__mast"),
      el("div", "tower__card", el("h3", "", s.title), el("p", "", s.text)))));

  /* ---------- 4. การศึกษา ---------- */
  const V = D.verdelume;
  const sample = (s) => s.sample && el("em", "sample", "ตัวอย่าง");
  const number = (s, cls) => {
    const n = el("b", cls, Number(s.value).toFixed(s.decimals || 0));
    n.dataset.value = s.value; n.dataset.decimals = s.decimals || 0;
    return n;
  };
  $("#disc").innerHTML = ART.woodDisc();
  $("#disc").append(el("div", "disc__text", number(V.gpax, "count disc__num"), el("span", "", V.gpax.label), sample(V.gpax)));
  $("#disc").style.setProperty("--fill", Math.min(100, (V.gpax.value / V.gpax.max) * 100));
  $("#scores").append(...V.scores.map((s) => {
    const n = el("div", "score", number(s, "count"), el("span", "score__label", s.label), el("i", "score__bar", el("i")), sample(s));
    n.style.setProperty("--fill", Math.min(1, s.value / s.max));
    return n;
  }));
  $("#stages").append(...V.stages.map((s) =>
    el("li", "stage-item", el("span", "stage-item__leaf"), el("time", "", s.years), el("h3", "", s.level), el("p", "", [s.school, s.detail].filter(Boolean).join(" · ")))));

  /* ---------- 5–6. เกียรติบัตรและผลงาน ---------- */
  // ภาพแทน: แสดงเมื่อยังไม่ได้ใส่รูป
  const blanks = {
    certificates: `<svg viewBox="0 0 320 226" class="blank"><rect x="8" y="8" width="304" height="210" rx="6" fill="#f5fbff"/><rect x="18" y="18" width="284" height="190" rx="3" fill="none" stroke="#3b8dbf" stroke-width="2"/><rect x="24" y="24" width="272" height="178" rx="2" fill="none" stroke="#3b8dbf" stroke-opacity=".4"/><path d="M106 58h108M76 92h168M92 112h136M112 132h96" stroke="#7fb3d1" stroke-width="5" stroke-linecap="round"/><path d="M54 180h64M202 180h64" stroke="#9cc5dc" stroke-width="2"/><path d="M150 176l-8 28 18-9 18 9-8-28Z" fill="#e8718f"/><circle cx="160" cy="166" r="17" fill="#f2c25f" stroke="#b98228" stroke-width="2"/><circle cx="160" cy="166" r="10" fill="none" stroke="#b98228" stroke-width="1.6"/></svg>`,
    works: `<svg viewBox="0 0 320 200" class="blank"><rect width="320" height="200" fill="#1d1214"/><rect width="320" height="26" fill="#341d1c"/><circle cx="16" cy="13" r="4.5" fill="#ff7a45"/><circle cx="31" cy="13" r="4.5" fill="#ffc05c"/><circle cx="46" cy="13" r="4.5" fill="#8c5a4a"/><rect x="66" y="7" width="180" height="12" rx="6" fill="#1d1214"/><rect x="20" y="46" width="128" height="14" rx="4" fill="#ff8a4f" opacity=".8"/><path d="M20 78h118M20 94h98M20 110h108" stroke="#7a4a40" stroke-width="6" stroke-linecap="round"/><rect x="20" y="130" width="62" height="20" rx="10" fill="#ffb45c"/><rect x="172" y="46" width="128" height="104" rx="8" fill="#341d1c"/><path d="M184 138l32-42 24 26 16-18 34 34Z" fill="#7a4a40"/><circle cx="272" cy="70" r="10" fill="#ffb45c"/><path d="M20 176h280" stroke="#341d1c" stroke-width="8" stroke-linecap="round"/></svg>`,
  };
  window.mediaFor = (kind, item) => {
    const box = el("span", "media");
    return frame(box, item, () => { box.innerHTML = blanks[kind]; });
  };

  const tile = (kind, item, i, meta) => {
    const b = el("button", `tile tile--${kind}`, el("span", "tile__inner", window.mediaFor(kind, item),
      el("span", "tile__text", el("b", "", item.title), el("span", "", meta.filter(Boolean).join(" · ")))));
    b.type = "button";
    b.dataset.kind = kind; b.dataset.index = i;
    b.setAttribute("aria-label", `ดูรายละเอียด ${item.title}`);
    if (kind === "works") b.firstChild.append(el("i", "tile__heat"));
    return b;
  };
  const shelf = (id, kind, items, meta) => {
    $(id).append(...(items.length ? items.map((it, i) => tile(kind, it, i, meta(it))) : [el("p", "empty", "ยังไม่มีรายการ เพิ่มได้ใน js/data.js")]));
  };
  shelf("#certificates", "certificates", D.coralune.certificates, (c) => [c.issuer, c.year]);
  shelf("#works", "works", D.emberholt.works, (w) => [w.type, w.year]);

  /* ---------- ฉากจบ : แผนที่ 6 ดินแดน ---------- */
  const six = LANDS.slice(1, 7);
  const spot = (i) => { const a = ((-90 + i * 60) * Math.PI) / 180; return [50 + Math.cos(a) * 50, 50 + Math.sin(a) * 50]; };
  const web = el("div", "atlas__web");
  web.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50"/><circle cx="50" cy="50" r="46.5" class="dash"/>${six.map((_, i) => { const [x, y] = spot(i), [u, v] = spot((i + 1) % 6); return `<path class="atlas__link" pathLength="1" d="M${x} ${y}L${u} ${v}"/>`; }).join("")}</svg>`;
  $("#atlas").prepend(web);
  six.forEach((l, i) => {
    const [x, y] = spot(i);
    const b = el("button", "atlas__node", svgIcon(l.glyph), el("span", "", D[l.id].name));
    b.type = "button"; b.dataset.go = l.id;
    b.style.cssText = `left:${x}%;top:${y}%;--c:${l.color}`;
    $("#atlas").append(b);
  });
  $("#contacts").append(...D.epilogue.contacts.map((c) => {
    const v = el(c.link ? "a" : "span", "", c.value);
    if (c.link) { v.href = c.link; if (/^https?:/.test(c.link)) { v.target = "_blank"; v.rel = "noopener"; } }
    return el("li", "", el("small", "", c.label), v);
  }));

  /* ---------- แถบนำทาง ---------- */
  $("#waypoints").append(el("i", "waypoints__line", el("i")), ...LANDS.map((l) => {
    const name = l.id === "prologue" ? "Prologue" : D[l.id].name;
    const b = el("button", "wp", svgIcon(l.glyph), el("span", "wp__label", name));
    b.type = "button"; b.dataset.go = l.id;
    b.style.setProperty("--c", l.color);
    b.setAttribute("aria-label", `ไปที่ ${name}`);
    return b;
  }));

  window.el = el;
})();
