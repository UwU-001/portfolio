/* =====================================================================
   ART — ภาพวาดของทุกดินแดน สร้างด้วยโค้ดทั้งหมด (ไม่ต้องโหลดรูป)

   ภาพวาดใช้พิกัดกว้าง 1440 x สูง 900 ยึดขอบล่างเสมอ
   ชิ้นที่ต้องขยับเองใช้คลาส .at แล้วบอกตำแหน่งเป็นพิกัดเดียวกัน
   ===================================================================== */
window.ART = (() => {

  /* ---------- สุ่มแบบมี seed : ภาพจะออกมาเหมือนเดิมทุกครั้งที่เปิด ---------- */
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const ease = (t) => t * t * (3 - 2 * t);
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const noise = (x) => { const i = Math.floor(x); return hash(i) + (hash(i + 1) - hash(i)) * ease(x - i); };
  const f1 = (n) => n.toFixed(1);

  /* ---------- ตัวช่วยจัดชั้นภาพ ---------- */
  const layer = (name, inner, depth = 0, extra = "") =>
    `<div class="layer ${name}" data-depth="${depth}"><svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice">${inner}</svg>${extra}</div>`;

  // วางชิ้นส่วนที่พิกัด (x = กึ่งกลาง, y = ขอบล่าง, w = ความกว้าง)
  const at = (name, x, y, w, inner, style = "") =>
    `<div class="at ${name}" style="--x:${x};--y:${y};--w:${w};${style}">${inner}</div>`;

  const fade = (id, stops, dir = 'x1="0" y1="0" x2="0" y2="1"') =>
    `<linearGradient id="${id}" ${dir}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</linearGradient>`;

  /* ---------- แนวสันเขา ---------- */
  function ridge({ seed, base, amp, freq, sharp = true, octaves = 5, step = 9 }) {
    const y = (x) => {
      let v = 0, a = 1, f = freq, sum = 0;
      for (let o = 0; o < octaves; o++) {
        const n = noise(x * f + seed * 53.7 + o * 19.3);
        v += (sharp ? 1 - Math.abs(n * 2 - 1) : n) * a;
        sum += a; a *= 0.5; f *= 2.03;
      }
      return base - (v / sum) * amp;
    };
    let d = "M-60 960";
    for (let x = -60; x <= 1500; x += step) d += `L${x} ${f1(y(x))}`;
    return { d: `${d}L1500 960Z`, y };
  }

  /* ---------- ลายเมฆ หมอก ควัน (ต่อกันสนิทแนวนอน เลื่อนวนได้ไม่มีรอยต่อ) ---------- */
  function cloudTexture({ w = 400, h = 130, seed = 1, sx = 4, sy = 2, lo = 0.42, hi = 0.78, rgb = [255, 255, 255], top = 0.3, bottom = 0.3, alpha = 1 }) {
    const r = rng(seed * 977 + 13);
    const octaves = [];
    for (let o = 0, f = 1; o < 5; o++, f *= 2) {
      const per = sx * f, rows = sy * f + 2;
      octaves.push({ per, grid: Float32Array.from({ length: per * rows }, r), f });
    }
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d"), img = g.createImageData(w, h), px = img.data;
    for (let y = 0; y < h; y++) {
      const ny = y / h;
      const edge = ease(clamp01(ny / top)) * ease(clamp01((1 - ny) / bottom));
      for (let x = 0; x < w; x++) {
        let v = 0, a = 0.5;
        for (const { per, grid, f } of octaves) {
          const gx = (x / w) * per, gy = ny * sy * f;
          const ix = Math.floor(gx), iy = Math.floor(gy), fx = ease(gx - ix), fy = ease(gy - iy);
          const x0 = ix % per, x1 = (ix + 1) % per, r0 = iy * per, r1 = (iy + 1) * per;
          const t0 = grid[r0 + x0] + (grid[r0 + x1] - grid[r0 + x0]) * fx;
          const t1 = grid[r1 + x0] + (grid[r1 + x1] - grid[r1 + x0]) * fx;
          v += a * (t0 + (t1 - t0) * fy);
          a *= 0.5;
        }
        const i = (y * w + x) * 4;
        px[i] = rgb[0]; px[i + 1] = rgb[1]; px[i + 2] = rgb[2];
        px[i + 3] = 255 * ease(clamp01((v - lo) / (hi - lo))) * edge * alpha;
      }
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL();
  }
  const bank = (name, opts, depth = 0) =>
    `<div class="bank ${name}" data-depth="${depth}" data-cloud='${JSON.stringify(opts)}'></div>`;

  // สร้างลายเมฆจริงตอนที่ใกล้จะใช้ เพื่อให้หน้าแรกเปิดได้เร็ว
  function paintTextures(root) {
    root.querySelectorAll("[data-cloud]").forEach((el) => {
      el.style.backgroundImage = `url(${cloudTexture(JSON.parse(el.dataset.cloud))})`;
      el.removeAttribute("data-cloud");
    });
  }

  /* =====================================================================
     ของที่ใช้ร่วมกัน : เข็มทิศ เหรียญ ไกด์
     ===================================================================== */
  const rosePoint = (len, w, turn, light, dark) =>
    `<g transform="rotate(${turn})"><path d="M0 ${-len}L${w} ${-w}L0 0Z" fill="${light}"/><path d="M0 ${-len}L${-w} ${-w}L0 0Z" fill="${dark}"/></g>`;

  function rose(long, short, w, light, dark) {
    let s = "";
    for (let i = 0; i < 4; i++) s += rosePoint(short, w * 0.72, 45 + i * 90, light, dark);
    for (let i = 0; i < 4; i++) s += rosePoint(long, w, i * 90, light, dark);
    return s;
  }

  function compass() {
    let ticks = "";
    for (let i = 0; i < 72; i++) {
      const big = i % 6 === 0;
      ticks += `<line y1="${big ? -288 : -275}" y2="-262" stroke-width="${big ? 3 : 1.2}" transform="rotate(${i * 5})"/>`;
    }
    return `<svg viewBox="-300 -300 600 600">
      <defs>
        ${fade("roseLight", [[0, "#c8f1ff"], [1, "#7d8cff"]])}
        ${fade("roseDark", [[0, "#8c7cff"], [1, "#3a2b94"]])}
      </defs>
      <g fill="none" stroke="#a9b8ff"><circle r="262" stroke-width="1.5"/><circle r="244" stroke-width=".8"/><circle r="112" stroke-width="1.2"/>${ticks}</g>
      ${rose(240, 150, 38, "url(#roseLight)", "url(#roseDark)")}
    </svg>`;
  }

  function coin() {
    const gems = LANDS.slice(1, 7).map((l, i) =>
      `<path transform="rotate(${i * 60 + 30}) translate(0 -64)" d="M0-7 5 0 0 7-5 0Z" fill="${l.color}" stroke="#7c5216" stroke-width="1.4"/>`).join("");
    let rim = "";
    for (let i = 0; i < 48; i++) rim += `<line y1="-96" y2="-90" transform="rotate(${i * 7.5})"/>`;
    return `<svg viewBox="-100 -100 200 200">
      <defs><radialGradient id="coinGold" cx=".35" cy=".28" r=".85">
        <stop offset="0" stop-color="#fff7d6"/><stop offset=".3" stop-color="#f8da88"/><stop offset=".65" stop-color="#d9a441"/><stop offset="1" stop-color="#8d601c"/>
      </radialGradient></defs>
      <circle r="99" fill="#8a5c18"/><circle r="97" fill="url(#coinGold)"/>
      <g stroke="#8a5c18" stroke-width="2.4" stroke-linecap="round">${rim}</g>
      <circle r="86" fill="none" stroke="#8a5c18" stroke-width="2.2"/><circle r="83" fill="none" stroke="#fff1bd" stroke-opacity=".55" stroke-width="1.4"/>
      ${gems}
      <circle r="51" fill="none" stroke="#8a5c18" stroke-width="1.6"/>
      ${rose(48, 30, 9, "#fff3c4", "#8a5c18")}
      <circle r="5" fill="#fff3c4" stroke="#8a5c18" stroke-width="1.6"/>
    </svg>`;
  }

  // ปุย เมฆนำทาง : ผ้าพันคอเปลี่ยนสีตามดินแดน
  function guide() {
    return `<svg class="pui" viewBox="0 0 150 160">
      <defs><radialGradient id="puiBody" cx=".4" cy=".28" r=".85">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eef1ff"/><stop offset="1" stop-color="#bcc4f0"/>
      </radialGradient></defs>
      <g class="pui__antenna">
        <path d="M76 44C75 34 78 28 85 24" fill="none" stroke="#c3c9f2" stroke-width="3.6" stroke-linecap="round"/>
        <circle cx="90" cy="18" r="9.5" fill="#f2cf7e" stroke="#8a5c18" stroke-width="2"/>
        <path class="pui__needle" d="M90 11.5 92.6 18 90 24.5 87.4 18Z" fill="#7a3b2e"/>
      </g>
      <path class="pui__tail" d="M104 110C120 114 130 128 127 147 118 140 111 139 101 142 107 131 105 122 97 117Z"/>
      <path d="M36 112C16 112 8 94 18 80 12 62 28 48 44 52 50 36 74 30 88 42 104 32 128 44 126 64 142 70 144 94 128 104 122 114 110 116 102 112 90 122 72 122 62 114 54 118 44 118 36 112Z" fill="url(#puiBody)"/>
      <path class="pui__scarf" d="M33 103C56 117 97 117 120 100L124 110C100 130 54 130 31 113Z"/>
      <ellipse cx="47" cy="91" rx="7.5" ry="4.4" fill="#ffabc4" opacity=".7"/><ellipse cx="107" cy="91" rx="7.5" ry="4.4" fill="#ffabc4" opacity=".7"/>
      <g class="pui__eyes" fill="#2d2a5c"><ellipse cx="61" cy="79" rx="6" ry="8.6"/><ellipse cx="94" cy="79" rx="6" ry="8.6"/><circle cx="63.4" cy="75.4" r="2.3" fill="#fff"/><circle cx="96.4" cy="75.4" r="2.3" fill="#fff"/></g>
      <path class="pui__smile" d="M71 89q6.5 6.5 13 0" fill="none" stroke="#2d2a5c" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse class="pui__talk" cx="77.5" cy="92" rx="5" ry="5.4" fill="#7c3450"/>
    </svg>`;
  }

  /* =====================================================================
     1) GALEMOOR — ทุ่งกังหันลมและว่าว
     ===================================================================== */
  function windmill(x, b, s, tower, roof, small) {
    const arm = (a) => `<g transform="rotate(${a})"><rect x="-5" y="-58" width="10" height="50"/><line y1="-58" y2="-8"/></g>`;
    return `<div class="windmill${small ? " windmill--small" : ""}" style="--s:${s};left:${x}%;bottom:${b}%">
      <svg class="windmill__tower" viewBox="0 0 120 200">
        <path d="M44 200 52 78H68L76 200Z" fill="${tower}"/><path d="M44 200 52 78H57L51 200Z" fill="#cbbb99"/>
        <path d="M46 84 60 56 74 84Z" fill="${roof}"/><rect x="55" y="170" width="10" height="30" rx="5" fill="#6b4a33"/><rect x="56" y="118" width="8" height="10" rx="2" fill="#6b4a33"/>
      </svg>
      <svg class="windmill__blades" viewBox="-60 -60 120 120"><g fill="#fbf6e8" stroke="#b9a582">${[0, 90, 180, 270].map(arm).join("")}</g><circle r="6" fill="#6b4a33"/></svg>
    </div>`;
  }

  function kite(cls, a, b) {
    return `<div class="kite ${cls}"><svg viewBox="0 0 160 520">
      <path d="M80 128C88 240 62 380 104 520" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.2"/>
      <path class="kite__tail" d="M80 128C62 150 98 172 80 196S98 240 78 266" fill="none" stroke="${b}" stroke-width="3" stroke-linecap="round"/>
      <path d="M80 6 126 58 80 130Z" fill="${a}"/><path d="M80 6 34 58 80 130Z" fill="${b}"/>
      <path d="M34 58H126M80 6V130" stroke="#4a2c22" stroke-opacity=".45" stroke-width="1.6"/>
    </svg></div>`;
  }

  function galemoor() {
    const small = innerWidth < 820, r = rng(21);
    // หญ้า 6 แถวซ้อนกัน แต่ละแถวไหวคนละจังหวะ (ใบที่อยู่ติดกันอยู่คนละแถว จึงดูเหมือนขยับแยกกันทุกใบ)
    const tips = ["#5fa66b", "#6fb874", "#4e9460", "#7cc47d", "#5fa66b", "#6fb874"], wide = small ? 430 : 1584, n = small ? 96 : 210;
    const grass = tips.map((tip, row) => {
      let d = "", flowers = "";
      for (let i = row; i < n; i += 6) {
        const x = (i / n) * wide + r() * 8, w = 4 + r() * 6, h = 31 + r() * 68;
        d += `M${f1(x)} 138L${f1(x + w / 2)} ${f1(138 - h)}L${f1(x + w)} 138Z`;
      }
      for (let i = 0; i < 3; i++) flowers += `<i class="flower" style="left:${f1(r() * 100)}%;bottom:${f1(1 + r() * 5)}vh"></i>`;
      return `<div class="grass" style="--d:${f1(2.6 + row * 0.33)}s;--dl:${f1(-r() * 4)}s"><svg viewBox="0 0 ${wide} 135" preserveAspectRatio="none">
        <defs>${fade(`grass${row}`, [[0, tip], [0.35, tip], [1, "#1f4f35"]])}</defs><path d="${d}" fill="url(#grass${row})"/></svg>${flowers}</div>`;
    }).join("");
    const hill = (cls, depth, d, extra = "") => `<div class="gale__layer ${cls}" data-depth="${depth}"><svg viewBox="0 0 1440 320" preserveAspectRatio="none"><path d="${d}"/></svg>${extra}</div>`;
    return `<div class="gale__sky"></div><div class="gale__sun" data-depth="4"></div>
      <div class="gale__clouds" data-depth="8"><span class="cloud c1"></span><span class="cloud c2"></span><span class="cloud c3"></span><span class="cloud c4"></span></div>
      <div class="birds"><svg viewBox="0 0 120 40"><path d="M0 10q8-8 16 0 8-8 16 0"/><path d="M40 24q6-6 12 0 6-6 12 0"/><path d="M80 6q7-7 14 0 7-7 14 0"/></svg></div>
      ${hill("gale__far", 12, "M0 200C180 120 320 160 480 130 640 100 760 170 920 140 1080 110 1240 150 1440 120V320H0Z")}
      ${kite("kite--a", "#ff9c6b", "#ffd08a")}${kite("kite--b", "#f3f7ff", "#7fb8e8")}
      ${hill("gale__mid", 24, "M0 250C200 190 380 230 560 200 740 170 900 230 1100 200 1260 180 1360 210 1440 200V320H0Z",
        windmill(80, 28, 1.15, "#efe4cc", "#9c5440") + windmill(69, 36, 0.62, "#e3d6bb", "#8a4a39", true))}
      ${hill("gale__near", 38, "M0 280C240 240 480 270 720 255 960 240 1200 275 1440 250V320H0Z")}
      <div class="gale__grass" data-depth="40">${grass}</div>`;
  }

  /* =====================================================================
     2) LANTHORN — เทือกเขาทะเลหมอกในคืนลอยโคม
     ===================================================================== */
  function lanthorn() {
    const far = ridge({ seed: 5, base: 700, amp: 440, freq: 1 / 340 });
    const mid = ridge({ seed: 9, base: 640, amp: 250, freq: 1 / 420 });
    const near = ridge({ seed: 16, base: 800, amp: 190, freq: 1 / 300 });

    // บ้านใต้ถุนสูงบนสันเขา หน้าต่างมีไฟวูบวาบ
    const house = (x, s, i) => `<g transform="translate(${x} ${f1(mid.y(x) + 8)}) scale(${s})">
      <path d="M-20 2V-17M-7 2V-17M7 2V-17M20 2V-17" stroke="#2a1430" stroke-width="2.6"/>
      <path d="M-25-16H25V-37H-25Z" fill="#331838"/><path d="M-33-34 0-67 33-34Z" fill="#220f2b"/>
      <path d="M-5-61 8-78M5-61-8-78" stroke="#220f2b" stroke-width="3" stroke-linecap="round"/>
      <g class="flicker" style="animation-delay:${-i * 0.7}s" fill="#ffcf73"><rect x="-15" y="-32" width="10" height="10"/><rect x="5" y="-32" width="10" height="10"/></g></g>`;

    // โคมแขวนแปดเหลี่ยมพร้อมหางกระดาษ
    const hung = (i, right, len, s) => `<div class="hung" style="right:${right}%;--len:${len}vh;--s:${s};--i:${i}"><i></i><svg viewBox="0 0 90 190">
      <path d="M45 0V10" stroke="#3a1a26" stroke-width="2"/>
      <path d="M45 8 73 30V66L45 88 17 66V30Z" fill="url(#hungGlow)" stroke="#5a2430" stroke-width="2.4"/>
      <path d="M45 8V88M17 30 73 66M73 30 17 66" stroke="#8a3a2c" stroke-opacity=".55" stroke-width="1.6"/>
      <path d="M17 30H73M17 66H73" stroke="#5a2430" stroke-width="1.8"/>
      <g class="hung__tail" fill="none" stroke-linecap="round" stroke-width="4"><path d="M31 76C28 104 38 124 30 152" stroke="#f7c25f"/><path d="M45 88C41 118 51 142 44 178" stroke="#ff8d5a"/><path d="M59 76C63 104 53 124 60 152" stroke="#f7c25f"/></g>
    </svg></div>`;

    return `<div class="lan__sky"></div><div class="lan__moon" data-depth="5"></div>
      ${layer("lan__far", `<defs>${fade("lanFar", [[0, "#9c5261"], [0.5, "#cf7d5c"], [1, "#f2b877"]])}${fade("lanMid", [[0, "#5d2c4d"], [0.6, "#8f4a55"], [1, "#b9685a"]])}${fade("lanNear", [[0, "#321a3c"], [1, "#4d2545"]])}<radialGradient id="hungGlow"><stop offset="0" stop-color="#fff2c0"/><stop offset=".6" stop-color="#ffbf5e"/><stop offset="1" stop-color="#e8743a"/></radialGradient></defs><path d="${far.d}" fill="url(#lanFar)"/>`, 10)}
      ${bank("lan__mist lan__mist--a", { seed: 4, sx: 3, sy: 2, lo: 0.3, hi: 0.72, rgb: [255, 214, 160], top: 0.5, bottom: 0.5 }, 14)}
      ${layer("lan__mid", `<path d="${mid.d}" fill="url(#lanMid)"/>${[[905, 0.8], [975, 1], [1058, 0.86], [1168, 1.04], [1255, 0.8]].map(([x, s], i) => house(x, s, i)).join("")}`, 20)}
      ${bank("lan__mist lan__mist--b", { seed: 11, sx: 4, sy: 2, lo: 0.32, hi: 0.75, rgb: [255, 196, 150], top: 0.5, bottom: 0.5 }, 26)}
      ${layer("lan__near", `<path d="${near.d}" fill="url(#lanNear)"/>`, 34)}
      <div class="lan__hung" data-depth="46">${hung(0, 5, 9, 1)}${hung(1, 14, 3, 0.72)}${hung(2, 21, 13, 0.56)}</div>`;
  }

  /* =====================================================================
     3) THUNDERMERE — ทะเลพายุกับประภาคาร
     ===================================================================== */
  function wave(seed, amp, peaks, fill) { // หนึ่งรอบกว้าง 1440 จึงเลื่อนวนได้สนิท
    const r = rng(seed), p1 = r() * 6.28, p2 = r() * 6.28;
    let d = "M0 200";
    for (let x = 0; x <= 2880; x += 10) {
      const a = (x / 1440) * Math.PI * 2;
      d += `L${x} ${f1(62 - (1 - Math.abs(Math.sin((a * peaks) / 2 + p1))) * amp - Math.sin(a * (peaks + 2) + p2) * amp * 0.2)}`;
    }
    return `<svg viewBox="0 0 2880 200" preserveAspectRatio="none"><path d="${d}L2880 200Z" fill="${fill}"/></svg>`;
  }

  function crag(x, w, top, seed, fill) {
    const r = rng(seed), L = [], R = [], n = 10;
    for (let i = 0; i <= n; i++) {
      const t = i / n, half = (w / 2) * (0.3 + 0.7 * Math.pow(t, 1.15)), y = top + (905 - top) * t;
      L.push(`${f1(x - half + (r() - 0.5) * w * 0.14)} ${f1(y + (i ? (r() - 0.5) * 18 : 0))}`);
      R.push(`${f1(x + half + (r() - 0.5) * w * 0.14)} ${f1(y + (i ? (r() - 0.5) * 18 : 0))}`);
    }
    return `<path d="M${L.reverse().join("L")}L${R.join("L")}Z" fill="${fill}"/>`;
  }

  function thundermere() {
    return `<div class="sto__sky"></div>
      ${bank("sto__cloud sto__cloud--a", { seed: 7, sx: 4, sy: 2, lo: 0.34, hi: 0.74, rgb: [112, 100, 186], top: 0.05, bottom: 0.45 }, 8)}
      <div class="sto__flash" id="stormFlash"></div>
      ${bank("sto__cloud sto__cloud--b", { seed: 19, sx: 5, sy: 2, lo: 0.4, hi: 0.72, rgb: [26, 23, 64], top: 0.02, bottom: 0.5 }, 16)}
      <div class="sto__sea"></div>
      <div class="sto__beam at" style="--x:1196;--y:318;--w:1"><i></i><i></i></div>
      ${layer("sto__rock", `<defs>${fade("stoRock", [[0, "#3b3570"], [1, "#12102e"]])}${fade("stoTower", [[0, "#cfcaf2"], [1, "#6f68a8"]], 'x1="0" y1="0" x2="1" y2="0"')}</defs>
        ${crag(1060, 150, 590, 4, "#1d1a45")}${crag(1200, 320, 470, 12, "url(#stoRock)")}${crag(1392, 190, 560, 23, "#191640")}
        <g transform="translate(1196 476)">
          <path d="M-30 4-19-136H19L30 4Z" fill="url(#stoTower)"/>
          <path d="M-27.4-30-25.2-58H25.2L27.4-30ZM-22.8-88-20.6-116H20.6L22.8-88Z" fill="#5a3f86"/>
          <path d="M-28-136H28V-144H-28Z" fill="#2c2859"/><path d="M-15-144H15V-172H-15Z" fill="#fff0b3"/><path d="M-15-144V-172M0-144V-172M15-144V-172" stroke="#2c2859" stroke-width="2.6"/>
          <path d="M-21-172H21L0-196Z" fill="#2c2859"/><path d="M0-196V-212" stroke="#2c2859" stroke-width="3"/><rect x="-5" y="-18" width="10" height="22" rx="5" fill="#2c2859"/>
        </g>`, 18)}
      <div class="sto__lamp at" style="--x:1196;--y:390;--w:150"></div>
      <div class="wave wave--1" data-depth="22">${wave(3, 26, 7, "#2a2763")}</div>
      <div class="wave wave--2" data-depth="32">${wave(8, 34, 5, "#1d1b4c")}</div>
      <div class="wave wave--3" data-depth="44">${wave(14, 42, 4, "#121032")}</div>`;
  }

  /* =====================================================================
     4) VERDELUME — ป่าเรืองแสงที่โตตามการเลื่อน
     ===================================================================== */
  function trunk(x, w, lean, fill, branches = true) {
    const top = -60, b = 910;
    const body = `<path d="M${x - w * 1.9} ${b}C${x - w * 0.8} ${b - 90} ${f1(x - w * 0.56 + lean * 0.25)} 560 ${x - w * 0.42 + lean} ${top}H${x + w * 0.42 + lean}C${f1(x + w * 0.56 + lean * 0.25)} 560 ${x + w * 0.8} ${b - 90} ${x + w * 2} ${b}Z" fill="${fill}"/>`;
    if (!branches) return body;
    const arm = (y, dir, len, t) => `<path d="M${f1(x + lean * 0.6)} ${y}C${f1(x + dir * len * 0.4)} ${y - 26} ${f1(x + dir * len * 0.7)} ${y - 74} ${f1(x + dir * len)} ${y - 150}" fill="none" stroke="${fill}" stroke-width="${f1(w * t)}" stroke-linecap="round"/>`;
    return body + arm(330, -1, 150, 0.3) + arm(250, 1, 170, 0.26) + arm(420, 1, 110, 0.18);
  }

  function canopy(seed, y, fill, spots) {
    const r = rng(seed);
    let d = `M1520-80V${y}`, x = 1520, cy = y, dots = "";
    while (x > -80) {
      const q = 34 + r() * 48, ny = y + (r() - 0.5) * 70 - Math.sin(((x + 80) / 1600) * Math.PI) * 60;
      d += `A${f1(q)} ${f1(q * 0.9)} 0 0 1 ${f1(x - q * 1.7)} ${f1(ny)}`;
      for (let i = 0; i < 4; i++) dots += `<ellipse cx="${f1(x - r() * q * 2)}" cy="${f1(cy - 10 - r() * 90)}" rx="${f1(9 + r() * 12)}" ry="${f1(5 + r() * 6)}" transform="rotate(${f1(r() * 180)} ${f1(x)} ${f1(cy)})"/>`;
      x -= q * 1.7; cy = ny;
    }
    return `<path d="${d}V-80Z" fill="${fill}"/><g fill="${spots}" opacity=".5">${dots}</g>`;
  }

  function fern(x, y, h, seed, color) {
    const r = rng(seed);
    let s = "";
    for (let i = 0; i < 5; i++) {
      const lean = (i - 2) * h * 0.42 + (r() - 0.5) * 12, top = h * (1 - Math.abs(i - 2) * 0.16);
      const px = (t) => 2 * (1 - t) * t * lean * 0.12 + t * t * lean, py = (t) => -(2 * (1 - t) * t * top * 0.75 + t * t * top);
      s += `<path d="M0 0Q${f1(lean * 0.12)} ${f1(-top * 0.75)} ${f1(lean)} ${f1(-top)}" stroke-width="2.4"/>`;
      for (let t = 0.22; t < 0.98; t += 0.085) {
        const len = h * 0.24 * Math.pow(1 - t, 0.7) + 3, ax = px(t), ay = py(t);
        s += `<path d="M${f1(ax)} ${f1(ay)}l${f1(len * 0.9)} ${f1(-len * 0.25)}M${f1(ax)} ${f1(ay)}l${f1(-len * 0.9)} ${f1(-len * 0.25)}" stroke-width="2.8"/>`;
      }
    }
    return `<g transform="translate(${x} ${y})"><g class="fern" style="animation-delay:${f1(-r() * 4)}s" fill="none" stroke="${color}" stroke-linecap="round">${s}</g></g>`;
  }

  const shroom = (x, y, s, i) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="shroom" style="animation-delay:${-i * 0.9}s">
      <ellipse cy="-30" rx="62" ry="46" fill="url(#shroomGlow)"/><path d="M-6 0C-4-14-5-22-5-30H5C5-22 4-14 6 0Z" fill="#d8ffe2"/>
      <path d="M-28-26C-27-56 27-56 28-26 14-20-14-20-28-26Z" fill="#8ff0b4"/><circle cx="-10" cy="-38" r="3.4" fill="#eafff0"/><circle cx="8" cy="-42" r="4.2" fill="#eafff0"/><circle cx="16" cy="-31" r="2.6" fill="#eafff0"/></g></g>`;

  function verdelume() {
    const vines = [
      "M-20 880C60 800 10 700 70 620S40 470 110 400 70 260 150 190 130 60 220 10",
      "M1460 900C1370 820 1430 730 1360 650S1410 500 1330 430 1390 290 1300 220 1330 90 1230 30",
      "M560-20C600 60 540 110 590 170S560 260 610 300",
      "M980-20C950 50 1010 90 970 150S1010 220 985 262",
    ];
    return `<div class="ver__sky"></div>
      ${layer("ver__back", `<defs>${fade("verA", [[0, "#1f7a5c"], [1, "#2c9a6f"]])}${fade("verB", [[0, "#0f4a3c"], [1, "#166249"]])}${fade("verC", [[0, "#041a17"], [1, "#0a2c23"]])}<radialGradient id="shroomGlow"><stop offset="0" stop-color="#8ff0b4" stop-opacity=".55"/><stop offset="1" stop-color="#8ff0b4" stop-opacity="0"/></radialGradient></defs>
        <g opacity=".55">${[[210, 26, 30], [372, 20, -22], [520, 30, 18], [690, 18, -14], [834, 26, 26], [1010, 22, -26], [1150, 30, 14], [1296, 20, -20]].map(([x, w, l]) => trunk(x, w, l, "url(#verA)", false)).join("")}</g>`, 8)}
      <div class="rays ver__rays"><i></i><i></i><i></i></div>
      ${layer("ver__mid", `${trunk(300, 44, -36, "url(#verB)")}${trunk(1128, 50, 40, "url(#verB)")}${trunk(778, 30, 22, "url(#verB)")}${canopy(5, 150, "#0c3f33", "#1c6a50")}`, 18)}
      ${layer("ver__ground", `<path d="M-60 910V812C180 770 420 822 720 800S1240 772 1500 818V910Z" fill="#0a3328"/>${fern(250, 842, 96, 3, "#2c8a5c")}${fern(520, 850, 74, 8, "#237a50")}${fern(905, 846, 82, 12, "#2c8a5c")}${fern(1190, 850, 104, 17, "#237a50")}${shroom(404, 846, 0.9, 0)}${shroom(446, 852, 0.6, 1)}${shroom(1050, 848, 1, 2)}${shroom(1092, 854, 0.64, 3)}`, 28)}
      ${layer("ver__front", `${trunk(-6, 96, -30, "url(#verC)")}${trunk(1452, 104, 34, "url(#verC)")}${canopy(9, 66, "#051d18", "#0d3a2e")}<path d="M-60 910V868C260 836 560 880 820 866S1300 846 1500 872V910Z" fill="#051d18"/>${fern(96, 896, 150, 21, "#0f4434")}${fern(1330, 900, 160, 26, "#0f4434")}${fern(690, 905, 92, 31, "#0f4434")}`, 46)}
      ${layer("ver__vines", `<g fill="none" stroke="#7fd45a" stroke-width="5" stroke-linecap="round">${vines.map((d) => `<path class="vine" d="${d}"/>`).join("")}</g><g class="vine-leaves"></g>`, 46)}`;
  }

  // วางใบไม้ตามแนวเถาวัลย์ (เรียกหลังจากใส่ภาพลงหน้าเว็บแล้ว)
  function sproutLeaves(root) {
    const box = root.querySelector(".vine-leaves");
    const r = rng(77);
    root.querySelectorAll(".vine").forEach((v) => {
      const len = v.getTotalLength();
      v.style.setProperty("--len", len);
      for (let d = 40, side = 1; d < len; d += 34 + r() * 22, side *= -1) {
        const p = v.getPointAtLength(d), q = v.getPointAtLength(Math.min(len, d + 4));
        const turn = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI + side * (48 + r() * 24);
        box.insertAdjacentHTML("beforeend",
          `<g transform="translate(${f1(p.x)} ${f1(p.y)}) rotate(${f1(turn)}) scale(${f1(0.8 + r() * 0.8)})"><path class="vine-leaf" data-at="${f1((d / len) * 1000)}" d="M0 0C7-11 22-13 32-2 22 8 8 8 0 0ZM0 0C10-3 20-3 30-2" fill="${r() > 0.5 ? "#9be36a" : "#5fb84f"}"/></g>`);
      }
    });
  }

  // หน้าตัดต้นไม้ที่ใช้เป็นมาตรวัดเกรดเฉลี่ย
  function woodDisc() {
    const ring = (rad, wob, seed) => {
      let d = "";
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2, j = i % 72;
        const q = rad + (noise(j * 0.35 + seed) * (1 - j / 72) + noise((j - 72) * 0.35 + seed) * (j / 72) - 0.5) * wob;
        d += `${i ? "L" : "M"}${f1(Math.cos(a) * q)} ${f1(Math.sin(a) * q)}`;
      }
      return d + "Z";
    };
    let rings = "";
    for (let i = 0; i < 15; i++) rings += `<path d="${ring(62 + i * 5.9, 3 + i * 0.5, i * 9.1)}" stroke-width="${i % 4 === 0 ? 2.2 : 1}"/>`;
    return `<svg viewBox="-190 -190 380 380">
      <defs><radialGradient id="wood"><stop offset="0" stop-color="#5b4426"/><stop offset=".7" stop-color="#8a6538"/><stop offset="1" stop-color="#5a3d20"/></radialGradient></defs>
      <path d="${ring(163, 12, 3)}" fill="#24170d"/><path d="${ring(151, 8, 5)}" fill="url(#wood)"/>
      <g fill="none" stroke="#e3bd7c" stroke-opacity=".38">${rings}</g>
      <circle r="62" fill="#0b231c"/><circle r="62" fill="none" stroke="#e3bd7c" stroke-opacity=".5" stroke-width="1.5"/>
      <circle r="178" fill="none" stroke="#0d3a2e" stroke-opacity=".75" stroke-width="9"/>
      <circle class="disc__arc" r="178" fill="none" stroke="#b6f27a" stroke-width="9" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90)"/>
    </svg>`;
  }

  /* =====================================================================
     5) CORALUNE — แกลเลอรีใต้ทะเล
     ===================================================================== */
  function coral(x, y, len, ang, depth, r, w) {
    if (depth === 0) return "";
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    const bend = (r() - 0.5) * len * 0.35;
    let s = `<path d="M${f1(x)} ${f1(y)}Q${f1((x + x2) / 2 + bend)} ${f1((y + y2) / 2)} ${f1(x2)} ${f1(y2)}" stroke-width="${f1(w)}"/>`;
    const n = depth > 3 ? 3 : 2;
    for (let i = 0; i < n; i++) s += coral(x2, y2, len * (0.68 + r() * 0.16), ang + (i - (n - 1) / 2) * 0.56 + (r() - 0.5) * 0.26, depth - 1, r, w * 0.72);
    return s;
  }
  const reef = (x, y, len, seed, w, color) => `<g fill="none" stroke="${color}" stroke-linecap="round">${coral(x, y, len, -Math.PI / 2, 5, rng(seed), w)}</g>`;
  const tubes = (x, y, seed, color) => {
    const r = rng(seed);
    let s = "";
    for (let i = 0; i < 6; i++) {
      const tx = x + i * 21 + r() * 8, h = 46 + r() * 74;
      s += `<path d="M${f1(tx)} ${y}V${f1(y - h)}" stroke="${color}" stroke-width="17" stroke-linecap="round"/><ellipse cx="${f1(tx)}" cy="${f1(y - h - 3)}" rx="5.6" ry="3.2" fill="#071c3d"/>`;
    }
    return s;
  };

  function coralune() {
    const arch = (x, w, h) => `M${x} 800V${800 - h}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${800 - h}V800Z`;
    let holes = "";
    for (let i = 0; i < 5; i++) holes += arch(742 + i * 132, 92, 176);
    const jelly = `<svg viewBox="0 0 120 200"><g class="jelly__arms" fill="none" stroke="#ffc9dd" stroke-opacity=".55" stroke-linecap="round" stroke-width="2.6">
        <path d="M34 66C24 98 44 118 32 158"/><path d="M48 70C40 108 58 130 46 186"/><path d="M60 72C66 110 50 136 62 194"/><path d="M73 70C82 104 62 130 75 182"/><path d="M87 66C96 96 76 120 89 154"/></g>
        <g class="jelly__bell"><path d="M12 64C10 18 110 18 108 64 100 74 92 62 84 72 76 64 68 76 60 70 52 76 44 64 36 72 28 62 20 74 12 64Z" fill="url(#jellyFill)"/><path d="M26 50C30 30 50 26 60 26" stroke="#fff" stroke-opacity=".6" stroke-width="3.4" fill="none" stroke-linecap="round"/></g></svg>`;
    const whale = `<svg viewBox="0 0 640 230"><path d="M26 118C58 66 168 36 300 46 424 54 506 88 560 96 582 82 600 58 624 48 620 76 608 96 598 108 612 120 628 138 632 162 606 154 584 134 566 118 520 142 430 178 300 180 178 182 66 170 26 118Z" fill="#0d4c86"/><path d="M40 134C120 166 220 178 320 178 220 188 88 184 40 134Z" fill="#2f7fb9" opacity=".6"/><path d="M232 168C246 198 226 222 192 230 198 208 202 190 206 172Z" fill="#0b4176"/><path d="M62 146C130 166 200 172 260 172M78 154C140 172 200 178 250 178" stroke="#0b4176" stroke-width="2" fill="none" opacity=".7"/><circle cx="104" cy="112" r="4" fill="#bfe8ff"/></svg>`;
    return `<div class="sea__water"></div><div class="rays sea__rays"><i></i><i></i><i></i></div>
      <div class="whale">${whale}</div>
      ${layer("sea__ruin", `<defs>${fade("ruin", [[0, "#3f9ac9"], [1, "#134f8c"]])}<radialGradient id="jellyFill" cx=".5" cy=".2" r=".9"><stop offset="0" stop-color="#ffe6f1" stop-opacity=".95"/><stop offset=".6" stop-color="#ff9fc4" stop-opacity=".7"/><stop offset="1" stop-color="#b678ff" stop-opacity=".55"/></radialGradient></defs>
        <path fill-rule="evenodd" d="M700 800V560H724V524H1090L1104 548 1128 532 1142 560H1372V524L1396 540V800Z${holes}" fill="url(#ruin)" opacity=".6"/><path d="M716 560H1130M1150 572H1380" stroke="#8fd6f2" stroke-opacity=".35" stroke-width="3"/>`, 8)}
      ${at("jelly jelly--a", 1180, 470, 92, jelly)}${at("jelly jelly--b", 1010, 320, 58, jelly)}${at("jelly jelly--c", 1330, 360, 48, jelly)}
      ${layer("sea__mid", `<path d="M-60 910V792C200 752 430 806 700 782S1220 760 1500 800V910Z" fill="#0d4379"/>${reef(176, 806, 46, 5, 13, "#1c6aa6")}${reef(1268, 796, 52, 9, 14, "#1c6aa6")}${tubes(860, 800, 6, "#185d97")}${reef(640, 800, 34, 14, 10, "#1a6099")}`, 22)}
      ${layer("sea__near", `<path d="M-60 910V850C240 812 520 866 800 846S1270 820 1500 856V910Z" fill="#06254d"/>${reef(60, 872, 62, 3, 18, "#e8718f")}${reef(1392, 868, 66, 11, 19, "#e8718f")}${reef(1180, 874, 36, 18, 11, "#f59d7f")}${tubes(236, 876, 4, "#b2518f")}`, 44)}`;
  }

  /* =====================================================================
     6) EMBERHOLT — หุบเขาช่างตีเหล็ก
     ===================================================================== */
  function volcano(cx, topW, topY, baseW, seed) {
    const L = [], R = [], n = 30;
    for (let i = 0; i <= n; i++) {
      const t = i / n, half = topW / 2 + (baseW / 2 - topW / 2) * Math.pow(t, 1.5), y = topY + (910 - topY) * t, rough = 22 * Math.min(1, t * 4 + 0.25);
      L.push(`${f1(cx - half + (noise(seed + i * 0.9) - 0.5) * rough)} ${f1(y)}`);
      R.push(`${f1(cx + half + (noise(seed + 50 + i * 0.9) - 0.5) * rough)} ${f1(y)}`);
    }
    return `M${L.reverse().join("L")}L${cx - topW * 0.2} ${topY + 16}L${cx + topW * 0.12} ${topY + 20}L${R.join("L")}Z`;
  }

  function basalt(from, to, topA, topB, seed, light) {
    const r = rng(seed);
    let x = from, s = "";
    while (x < to) {
      const w = 24 + r() * 20, t = (x - from) / (to - from);
      const y = topA + (topB - topA) * t + (noise(x * 0.021 + seed) - 0.5) * 90;
      const g = Math.floor(16 + r() * 16);
      s += `<path d="M${f1(x)} 910V${f1(y)}l${f1(w * 0.3)}-7h${f1(w * 0.4)}l${f1(w * 0.3)} 7V910Z" fill="rgb(${g + 16},${g * 0.6 | 0},${g * 0.66 | 0})"/>` +
        `<path d="M${f1(light > 0 ? x + w - 1.4 : x + 1.4)} 910V${f1(y + 2)}" stroke="#ff7a35" stroke-opacity="${f1(0.15 + r() * 0.4)}" stroke-width="1.8"/>`;
      x += w;
    }
    return s;
  }

  function emberholt() {
    const back = ridge({ seed: 31, base: 780, amp: 230, freq: 1 / 260 });
    const flows = [
      "M1040 352C1030 420 1076 462 1052 540S1104 660 1076 760 1120 860 1106 910",
      "M1010 356C990 440 1004 500 962 580S950 720 900 800 884 870 862 910",
      "M1072 356C1098 420 1118 470 1166 540S1216 680 1290 760",
    ];
    return `<div class="emb__sky"></div>
      ${bank("emb__smoke emb__smoke--a", { seed: 23, sx: 4, sy: 2, lo: 0.36, hi: 0.76, rgb: [120, 38, 24], top: 0.05, bottom: 0.5 }, 6)}
      ${at("emb__crater", 1040, 690, 680, "")}
      ${layer("emb__volcano", `<defs>${fade("volc", [[0, "#5c1f17"], [0.5, "#34110f"], [1, "#1d0a0b"]])}${fade("lava", [[0, "#fff0a8"], [0.35, "#ffa033"], [1, "#e23a12"]])}</defs>
        <path d="${back.d}" fill="#2b0d0d"/><path d="${volcano(1040, 110, 340, 1060, 7)}" fill="url(#volc)"/>
        <g fill="none" stroke-linecap="round"><g stroke="#ff5a1c" stroke-opacity=".28" stroke-width="26">${flows.map((d) => `<path d="${d}"/>`).join("")}</g><g stroke="url(#lava)" stroke-width="9">${flows.map((d) => `<path d="${d}"/>`).join("")}</g></g>`, 10)}
      ${layer("emb__flow", `<g fill="none" stroke="#fff3b8" stroke-linecap="round" stroke-width="4.4">${flows.map((d, i) => `<path class="lava-run" style="animation-delay:${-i * 1.3}s" d="${d}"/>`).join("")}</g>`, 10)}
      ${bank("emb__smoke emb__smoke--b", { seed: 41, sx: 5, sy: 2, lo: 0.42, hi: 0.78, rgb: [22, 7, 8], top: 0.02, bottom: 0.5 }, 14)}
      <div class="emb__glow"></div><div class="emb__river" data-depth="22"><div class="emb__crust bank" data-cloud='{"w":640,"h":110,"seed":52,"sx":18,"sy":2,"lo":0.47,"hi":0.56,"rgb":[44,12,9],"top":0.3,"bottom":0.02}'></div></div>
      ${layer("emb__rock", `${basalt(-60, 300, 400, 930, 3, 1)}${basalt(1190, 1500, 930, 420, 8, -1)}<path d="M-60 910V870C200 846 420 880 700 872S1200 852 1500 876V910Z" fill="#120506"/>`, 34)}
      <div class="emb__heat"></div>`;
  }

  // ค้อนช่างตีเหล็ก (ปลายด้ามอยู่ขวาล่าง หัวค้อนอยู่ซ้าย)
  function hammer() {
    return `<svg viewBox="0 0 260 150"><defs>${fade("steel", [[0, "#d9dbe6"], [0.5, "#7f8396"], [1, "#3c3f50"]])}${fade("shaft", [[0, "#8a5a33"], [1, "#4a2c18"]])}</defs>
      <rect x="62" y="62" width="192" height="18" rx="9" fill="url(#shaft)"/><path d="M200 62h44a9 9 0 0 1 0 18h-44Z" fill="#2a1510"/>
      <path d="M20 26H84L90 36V104L84 116H20L12 104V38Z" fill="url(#steel)"/><path d="M12 104H90L84 116H20Z" fill="#ffb45c"/><path d="M26 34H78" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/><path d="M34 56h34M34 68h34M34 80h34" stroke="#2c2f3e" stroke-opacity=".5" stroke-width="2"/></svg>`;
  }

  return {
    scenes: { galemoor, lanthorn, thundermere, verdelume, coralune, emberholt },
    compass, coin, guide, hammer, woodDisc, sproutLeaves, paintTextures,
  };
})();
