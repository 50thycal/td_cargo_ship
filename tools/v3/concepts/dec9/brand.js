// Concept round 2026-12-09: the app icons, the studio splash and the loading
// screens, drawn in canvas 2D like the game. Browser script, no imports; it
// needs carriers.js loaded first (the icons and screens use its carrier) and
// sets window.BRAND. render.mjs calls BRAND.<fn>(ctx, w, h, ...args) on a
// canvas w x h CSS px; window.IMG holds the current icons and splash as
// images (the "Today" pictures).
//
// The studio's name is a working name (the app id is com.appfarm.straitwatch;
// the player has not confirmed it): every logo takes it from STUDIO below, and
// none of them spells it in its mark, so another name drops straight in.
(() => {
  const STUDIO = { name: 'App Farm', line: 'GAMES' };
  const NAVY = '#070d12';
  const CYAN = '#7fe9ff';
  const RED = '#ff4d3d';
  const CREAM = '#f4f1e8';
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (t) => 1 - Math.pow(1 - clamp(t), 3);
  const span = (t, a, b) => clamp((t - a) / (b - a));
  const poly = (c, p) => {
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.closePath();
  };
  const rgba = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };
  /** Spaced capitals: canvas letterSpacing where there is one. */
  function spaced(c, text, x, y, px) {
    c.letterSpacing = `${px}px`;
    c.fillText(text, x, y);
    c.letterSpacing = '0px';
  }

  // --- Shared pieces ---------------------------------------------------------------

  function navyBg(c, w, h, cx = w / 2, cy = h * 0.42, inner = '#12303d') {
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
    g.addColorStop(0, inner);
    g.addColorStop(0.55, '#0a1820');
    g.addColorStop(1, NAVY);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  function grid(c, w, h, step, a = 0.04) {
    c.strokeStyle = `rgba(127,233,255,${a})`;
    c.lineWidth = 1;
    c.beginPath();
    for (let x = step / 2; x < w; x += step) {
      c.moveTo(x, 0);
      c.lineTo(x, h);
    }
    for (let y = step / 2; y < h; y += step) {
      c.moveTo(0, y);
      c.lineTo(w, y);
    }
    c.stroke();
  }
  /** A radar scope: rings, crosshair, the sweep's wedge ending at angle `a`. */
  function scope(c, cx, cy, r, a, o = {}) {
    const ring = o.ring ?? 0.75;
    c.save();
    c.fillStyle = o.fill ?? 'rgba(11,24,32,0.85)';
    c.beginPath();
    c.arc(cx, cy, r, 0, TAU);
    c.fill();
    c.strokeStyle = rgba(CYAN, 0.16);
    c.lineWidth = Math.max(1, r * 0.008);
    c.beginPath();
    for (const k of [0.33, 0.66]) {
      c.moveTo(cx + r * k, cy);
      c.arc(cx, cy, r * k, 0, TAU);
    }
    c.moveTo(cx - r, cy);
    c.lineTo(cx + r, cy);
    c.moveTo(cx, cy - r);
    c.lineTo(cx, cy + r);
    c.stroke();
    // The sweep: a wedge fading back from its leading edge.
    const wedge = o.wedge ?? 0.9;
    const n = 96;
    for (let i = 0; i < n; i++) {
      const a0 = a - wedge * ((i + 1) / n);
      const a1 = a - wedge * (i / n) + 0.002;
      c.fillStyle = rgba(CYAN, (o.sweep ?? 0.5) * Math.pow(1 - i / n, 2));
      c.beginPath();
      c.moveTo(cx, cy);
      c.arc(cx, cy, r, a0, a1);
      c.closePath();
      c.fill();
    }
    c.strokeStyle = rgba(CYAN, 0.9);
    c.lineWidth = Math.max(1.5, r * 0.012);
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    c.stroke();
    c.strokeStyle = rgba(CYAN, ring);
    c.lineWidth = o.rim ?? Math.max(2, r * 0.03);
    c.beginPath();
    c.arc(cx, cy, r, 0, TAU);
    c.stroke();
    c.restore();
  }
  function blip(c, x, y, r, col, ring = true) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
    if (ring) {
      c.strokeStyle = rgba(col, 0.45);
      c.lineWidth = r * 0.35;
      c.beginPath();
      c.arc(x, y, r * 2, 0, TAU);
      c.stroke();
    }
  }
  /** The game's carrier, top-down, bow along `a`, `len` px long. */
  function carrierTop(c, x, y, len, a, id = 'free-cvn') {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    const k = len / 184;
    c.scale(k, k);
    window.paintCarrierLook(c, id);
    c.restore();
  }
  const BOX = ['#2f7fd1', '#e0702e', '#c8423a', '#3fa66b', '#e3b53b', '#6a7fd0', '#d05a8a'];
  /** A convoy container ship from above, bow along +x, `len` px long. */
  function freighter(c, x, y, len, a = 0, seed = 0) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    const k = len / 50;
    c.scale(k, k);
    c.fillStyle = 'rgba(255,255,255,0.08)';
    c.beginPath();
    c.ellipse(-4, 0, 30, 8.5, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#26303a';
    c.beginPath();
    poly(c, [-25, -6, 16, -6, 25, 0, 16, 6, -25, 6]);
    c.fill();
    c.strokeStyle = '#c9d2d8';
    c.lineWidth = 1.1;
    c.stroke();
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 2; j++) {
        c.fillStyle = BOX[(i * 3 + j * 5 + seed) % BOX.length];
        c.fillRect(-17 + i * 5.2, -4.6 + j * 4.8, 4.6, 4.2);
      }
    c.fillStyle = '#e6eaee';
    c.fillRect(-23, -4, 4, 8);
    c.restore();
  }
  /** The carrier side on, bow right, `len` px long, its waterline at y. */
  function carrierSide(c, x, y, len, fill, o = {}) {
    c.save();
    c.translate(x, y);
    const k = len / 200;
    c.scale(k, k);
    c.fillStyle = fill;
    c.beginPath();
    // Hull and flight deck (overhanging at bow and stern), the island and mast.
    poly(c, [
      -100, -16, 100, -16, 100, -12, 86, -12, 78, 0, -84, 0, -90, -12, -100, -12,
    ]);
    c.fill();
    c.beginPath();
    if (o.bold) poly(c, [2, -16, 2, -34, 10, -34, 10, -44, 16, -44, 16, -56, 20, -56, 20, -44, 28, -44, 28, -34, 38, -34, 38, -16]);
    else poly(c, [8, -16, 8, -30, 14, -30, 14, -38, 17, -38, 17, -46, 19, -46, 19, -38, 22, -38, 22, -30, 30, -30, 30, -16]);
    c.fill();
    if (o.jets) {
      for (const jx of [-80, -66, -52, 50, 64]) {
        c.beginPath();
        poly(c, [jx, -16, jx + 9, -16, jx + 10, -18, jx + 3, -18.5, jx + 1, -21, jx - 1, -21, jx, -18]);
        c.fill();
      }
    }
    if (o.lights) {
      c.fillStyle = o.lights;
      for (let lx = -94; lx <= 94; lx += 9) {
        c.beginPath();
        c.arc(lx, -16.4, 0.9, 0, TAU);
        c.fill();
      }
      c.beginPath();
      c.arc(18, -46.5, 1.2, 0, TAU);
      c.fill();
    }
    c.restore();
  }
  /** A container ship side on, bow right, `len` px long. */
  function freighterSide(c, x, y, len, fill) {
    c.save();
    c.translate(x, y);
    const k = len / 100;
    c.scale(k, k);
    c.fillStyle = fill;
    c.beginPath();
    poly(c, [-50, -10, 44, -10, 50, -14, 46, 0, -46, 0]);
    c.fill();
    for (let i = 0; i < 7; i++) {
      const hgt = 6 + ((i * 7) % 3) * 3;
      c.fillRect(-30 + i * 10.5, -10 - hgt, 9.5, hgt);
    }
    c.fillRect(-46, -26, 10, 16);
    c.fillRect(-44, -30, 3, 4);
    c.restore();
  }
  /** iOS's icon mask (a rounded square close enough to its squircle). */
  function iconClip(c, x, y, s) {
    c.beginPath();
    c.roundRect(x, y, s, s, s * 0.2237);
  }
  function drawIconAt(c, id, x, y, s, shadow = true) {
    const img = ICON_CACHE[id];
    c.save();
    if (shadow) {
      c.shadowColor = 'rgba(0,0,0,0.45)';
      c.shadowBlur = s * 0.08;
      c.shadowOffsetY = s * 0.03;
      iconClip(c, x, y, s);
      c.fillStyle = '#000';
      c.fill();
      c.shadowColor = 'transparent';
    }
    iconClip(c, x, y, s);
    c.clip();
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, x, y, s, s);
    c.restore();
  }

  // --- The app icons (1024 x 1024, full bleed: iOS rounds the corners) -----------------

  const ICONS = {
    /** Today: the iOS icon (the old white boat on the radar). */
    'icon-base'(c) {
      c.drawImage(window.IMG.ios, 0, 0, 1024, 1024);
    },
    /** A: the best match for the game: the carrier on the scope, its
     *  interceptor meeting an incoming missile over the convoy. */
    'icon-a'(c) {
      navyBg(c, 1024, 1024, 560, 430, '#143849');
      grid(c, 1024, 1024, 64, 0.05);
      scope(c, 512, 512, 430, -0.62, { fill: 'rgba(8,20,28,0.55)', ring: 0.55, rim: 14, sweep: 0.42, wedge: 1.1 });
      // The convoy in column to starboard, heading the same way as the carrier.
      const a = -0.55;
      const dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
      const cx0 = 440, cy0 = 590;
      [-150, 0, 150].forEach((t, i) => freighter(c, cx0 + nx * 190 + dx * t, cy0 + ny * 190 + dy * t, 128, a, i * 2));
      // The carrier, large, bow up and right, lifted off the water by a glow.
      c.save();
      c.shadowColor = 'rgba(127,233,255,0.55)';
      c.shadowBlur = 40;
      carrierTop(c, cx0, cy0, 700, a);
      c.restore();
      carrierTop(c, cx0, cy0, 700, a);
      // Incoming: a red missile streaking in from the top right.
      const bx = 760, by = 250;
      const tr = c.createLinearGradient(1010, 20, bx, by);
      tr.addColorStop(0, 'rgba(255,77,61,0)');
      tr.addColorStop(1, 'rgba(255,77,61,0.95)');
      c.strokeStyle = tr;
      c.lineWidth = 16;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(1010, 20);
      c.lineTo(bx + 26, by - 26);
      c.stroke();
      // Its interceptor: a cyan arc up from the deck.
      const it = c.createLinearGradient(600, 430, bx, by);
      it.addColorStop(0, 'rgba(127,233,255,0)');
      it.addColorStop(1, 'rgba(127,233,255,1)');
      c.strokeStyle = it;
      c.lineWidth = 14;
      c.beginPath();
      c.moveTo(610, 450);
      c.quadraticCurveTo(640, 280, bx - 18, by + 12);
      c.stroke();
      // The burst where they meet.
      const g = c.createRadialGradient(bx, by, 0, bx, by, 150);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.18, 'rgba(255,230,160,0.95)');
      g.addColorStop(0.45, 'rgba(255,140,60,0.45)');
      g.addColorStop(1, 'rgba(255,120,40,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(bx, by, 150, 0, TAU);
      c.fill();
      c.fillStyle = '#fff';
      c.beginPath();
      for (let i = 0; i < 16; i++) {
        const r = i % 2 ? 26 : 86;
        const q = (i / 16) * TAU + 0.2;
        c.lineTo(bx + Math.cos(q) * r, by + Math.sin(q) * r);
      }
      c.closePath();
      c.fill();
    },
    /** B: today's iOS icon, slightly changed: the boat is now the carrier
     *  (side on: flight deck, island, mast), the sweep has a bright edge, the
     *  contact pings, and a faint waterline sits under the ship. */
    'icon-b'(c) {
      navyBg(c, 1024, 1024, 512, 430, '#0f2a37');
      const cx = 512, cy = 512;
      c.fillStyle = '#0c1a22';
      c.beginPath();
      c.arc(cx, cy, 352, 0, TAU);
      c.fill();
      c.strokeStyle = 'rgba(108,201,223,0.22)';
      c.lineWidth = 14;
      c.beginPath();
      c.arc(cx, cy, 225, 0, TAU);
      c.stroke();
      // The sweep, as before, plus a bright leading edge.
      const sw = c.createLinearGradient(cx, cy, cx + 352, cy - 150);
      sw.addColorStop(0, 'rgba(127,233,255,0)');
      sw.addColorStop(1, 'rgba(127,233,255,0.6)');
      c.fillStyle = sw;
      c.beginPath();
      c.moveTo(cx, cy);
      c.arc(cx, cy, 352, -Math.PI / 4, 0);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(160,240,255,0.95)';
      c.lineWidth = 10;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + Math.cos(-Math.PI / 4) * 345, cy + Math.sin(-Math.PI / 4) * 345);
      c.stroke();
      c.strokeStyle = '#6cc9df';
      c.lineWidth = 38;
      c.beginPath();
      c.arc(cx, cy, 352, 0, TAU);
      c.stroke();
      // The waterline.
      const wl = c.createLinearGradient(240, 0, 784, 0);
      wl.addColorStop(0, 'rgba(127,233,255,0)');
      wl.addColorStop(0.5, 'rgba(127,233,255,0.55)');
      wl.addColorStop(1, 'rgba(127,233,255,0)');
      c.fillStyle = wl;
      c.fillRect(220, 668, 584, 8);
      // The carrier, side on, where the boat was (drawn taller than to
      // scale, so it keeps the boat's weight).
      c.save();
      c.translate(512, 668);
      c.scale(1, 1.6);
      carrierSide(c, 0, 0, 540, '#f3f0e8', { bold: true });
      c.restore();
      // The contact: the same red dot, now pinging.
      blip(c, 680, 345, 44, '#ff4d3d');
      c.strokeStyle = 'rgba(255,77,61,0.2)';
      c.lineWidth = 8;
      c.beginPath();
      c.arc(680, 345, 128, 0, TAU);
      c.stroke();
    },
    /** C: off the cuff: the strait is an eye. Its two shores are the lids,
     *  the radar is the iris, the carrier's contact glints in the pupil. */
    'icon-c'(c) {
      // The two banks, as on the game's maps: brown above, green below.
      c.fillStyle = '#3d2b22';
      c.fillRect(0, 0, 1024, 512);
      c.fillStyle = '#26362a';
      c.fillRect(0, 512, 1024, 512);
      // Roads on the land (the game's tan roads).
      c.strokeStyle = 'rgba(150,120,80,0.55)';
      c.lineWidth = 16;
      c.beginPath();
      c.moveTo(0, 120);
      c.bezierCurveTo(260, 60, 420, 190, 620, 110);
      c.bezierCurveTo(780, 50, 900, 130, 1024, 90);
      c.stroke();
      c.strokeStyle = 'rgba(120,150,100,0.35)';
      c.beginPath();
      c.moveTo(0, 930);
      c.bezierCurveTo(300, 980, 600, 880, 1024, 950);
      c.stroke();
      // The water: an almond between the shores.
      const eye = new Path2D();
      eye.moveTo(30, 520);
      eye.bezierCurveTo(250, 150, 774, 150, 994, 520);
      eye.bezierCurveTo(774, 880, 250, 880, 30, 520);
      eye.closePath();
      const wg = c.createLinearGradient(0, 260, 0, 780);
      wg.addColorStop(0, '#14405a');
      wg.addColorStop(0.5, '#0c2a3d');
      wg.addColorStop(1, '#123a52');
      c.fillStyle = wg;
      c.fill(eye);
      c.save();
      c.clip(eye);
      // Swell lines on the water.
      c.strokeStyle = 'rgba(255,255,255,0.06)';
      c.lineWidth = 5;
      for (let y = 300; y < 760; y += 52)
        for (let x = 60 + ((y / 52) % 2) * 60; x < 980; x += 120) {
          c.beginPath();
          c.arc(x, y + 40, 40, -2.3, -0.84);
          c.stroke();
        }
      // The iris: the scope.
      scope(c, 512, 512, 232, -0.5, { fill: '#08151d', ring: 0.95, rim: 22, sweep: 0.6, wedge: 1.3 });
      // The pupil.
      c.fillStyle = '#03080c';
      c.beginPath();
      c.arc(512, 512, 92, 0, TAU);
      c.fill();
      carrierTop(c, 512, 516, 150, -0.5);
      // A glint (the light catching the eye), and a contact on the sweep.
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.beginPath();
      c.ellipse(430, 420, 34, 22, -0.6, 0, TAU);
      c.fill();
      blip(c, 650, 400, 22, RED);
      // The convoy in the eye's corners.
      freighter(c, 150, 520, 92, 0, 1);
      freighter(c, 860, 520, 92, 0, 3);
      c.restore();
      // The shoreline: the game's cream edge, thick, like a lid's line.
      c.strokeStyle = '#d9cfa6';
      c.lineWidth = 18;
      c.stroke(eye);
    },
  };
  const ICON_CACHE = {};
  async function makeIcon(id) {
    if (ICON_CACHE[id]) return ICON_CACHE[id];
    const cv = document.createElement('canvas');
    cv.width = cv.height = 1024;
    ICONS[id](cv.getContext('2d'));
    ICON_CACHE[id] = cv;
    return cv;
  }

  const ICON_NAMES = {
    'icon-base': 'Today (iOS)',
    'icon-a': 'A · Intercept',
    'icon-b': 'B · Today, refitted',
    'icon-c': 'C · The eye of the strait',
  };

  function label(c, text, x, y, o = {}) {
    c.fillStyle = o.color ?? '#c3d6de';
    c.font = o.font ?? '500 18px Inter, sans-serif';
    c.textAlign = o.align ?? 'left';
    c.textBaseline = 'alphabetic';
    c.fillText(text, x, y);
  }

  // --- Studio splash (1.5 s; t in seconds) --------------------------------------------

  /** In, hold, out: the splash fades to black from 1.25 s. */
  const fadeOut = (t) => 1 - span(t, 1.25, 1.5);
  const STUDIOS = {
    /** A: the barn made of app tiles, its door a rounded app icon. */
    'studio-a'(c, w, h, t) {
      c.fillStyle = '#14100e';
      c.fillRect(0, 0, w, h);
      const g = c.createRadialGradient(w * 0.38, h / 2, 0, w * 0.38, h / 2, h * 0.8);
      g.addColorStop(0, 'rgba(224,82,63,0.16)');
      g.addColorStop(1, 'rgba(224,82,63,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.globalAlpha = fadeOut(t);
      const cx = w * 0.32, base = h * 0.76, s = 34, gap = 5;
      // The barn: tiles rising in, row by row (body 4 x 3, then the roof).
      const rows = [
        { y: 0, xs: [0, 1, 2, 3] },
        { y: 1, xs: [0, 1, 2, 3] },
        { y: 2, xs: [0, 1, 2, 3] },
      ];
      let n = 0;
      for (const r of rows)
        for (const ix of r.xs) {
          const k = ease(span(t, 0.05 + n * 0.03, 0.3 + n * 0.03));
          n++;
          if (k <= 0) continue;
          const x = cx + (ix - 2) * (s + gap);
          const y = base - (r.y + 1) * (s + gap) + (1 - k) * 40;
          const door = r.y < 2 && (ix === 1 || ix === 2);
          if (door) continue;
          c.globalAlpha = fadeOut(t) * k;
          c.fillStyle = r.y >= 3 ? '#b8392c' : '#e0523f';
          c.beginPath();
          c.roundRect(x, y, s, s, 8);
          c.fill();
          c.fillStyle = 'rgba(255,255,255,0.12)';
          c.beginPath();
          c.roundRect(x + 3, y + 3, s - 6, 6, 3);
          c.fill();
        }
      // The roof: a gambrel, dropping on, with a hayloft tile in it.
      const rk2 = ease(span(t, 0.38, 0.6));
      if (rk2 > 0) {
        const L = cx - 2 * (s + gap) - 8, R = cx + 2 * (s + gap) + 3, B = base - 3 * (s + gap) - 2;
        const mid = (L + R) / 2;
        c.save();
        c.globalAlpha = fadeOut(t) * rk2;
        c.translate(0, (1 - rk2) * -30);
        c.fillStyle = '#b8392c';
        c.lineJoin = 'round';
        c.strokeStyle = '#b8392c';
        c.lineWidth = 10;
        c.beginPath();
        poly(c, [L, B, L + 22, B - 46, mid, B - 72, R - 22, B - 46, R, B]);
        c.fill();
        c.stroke();
        c.strokeStyle = CREAM;
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(L - 4, B + 2);
        c.lineTo(L + 20, B - 48);
        c.lineTo(mid, B - 75);
        c.lineTo(R - 20, B - 48);
        c.lineTo(R + 4, B + 2);
        c.stroke();
        c.fillStyle = CREAM;
        c.beginPath();
        c.roundRect(mid - 15, B - 44, 30, 30, 8);
        c.fill();
        c.fillStyle = '#b8392c';
        c.beginPath();
        c.roundRect(mid - 9, B - 38, 18, 18, 4);
        c.fill();
        c.restore();
      }
      // The door: one big app tile with the barn's white X.
      const dk = ease(span(t, 0.5, 0.75));
      if (dk > 0) {
        const ds = 2 * s + gap;
        const dx = cx + (1 - 2) * (s + gap), dy = base - 2 * (s + gap);
        c.globalAlpha = fadeOut(t);
        c.save();
        c.translate(dx + ds / 2, dy + ds / 2);
        c.scale(0.6 + 0.4 * dk, 0.6 + 0.4 * dk);
        c.fillStyle = CREAM;
        c.beginPath();
        c.roundRect(-ds / 2, -ds / 2, ds, ds, 16);
        c.fill();
        c.strokeStyle = '#e0523f';
        c.lineWidth = 7;
        c.lineCap = 'round';
        c.beginPath();
        c.roundRect(-ds / 2 + 10, -ds / 2 + 10, ds - 20, ds - 20, 8);
        c.moveTo(-ds / 2 + 12, -ds / 2 + 12);
        c.lineTo(ds / 2 - 12, ds / 2 - 12);
        c.moveTo(ds / 2 - 12, -ds / 2 + 12);
        c.lineTo(-ds / 2 + 12, ds / 2 - 12);
        c.stroke();
        c.restore();
      }
      // The ground line.
      c.globalAlpha = fadeOut(t) * ease(span(t, 0, 0.3));
      c.fillStyle = 'rgba(244,241,232,0.25)';
      c.fillRect(cx - 120, base + 4, 240 * ease(span(t, 0, 0.4)), 3);
      // The name.
      const tk = ease(span(t, 0.6, 1));
      c.globalAlpha = fadeOut(t) * tk;
      c.fillStyle = CREAM;
      c.font = '900 64px "Inter Display", Inter, sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      spaced(c, STUDIO.name.toUpperCase(), w * 0.5 + (1 - tk) * 24, h * 0.53, 2);
      c.fillStyle = '#e0523f';
      c.font = '600 15px "JetBrains Mono", monospace';
      spaced(c, STUDIO.line, w * 0.5 + 3 + (1 - tk) * 24, h * 0.53 + 34, 9);
      c.globalAlpha = 1;
    },
    /** B: a sprout growing out of an app tile. */
    'studio-b'(c, w, h, t) {
      c.fillStyle = '#0a120d';
      c.fillRect(0, 0, w, h);
      c.globalAlpha = fadeOut(t);
      const cx = w / 2, cy = h * 0.4, s = 128;
      const tk = ease(span(t, 0, 0.3));
      // The tile.
      c.save();
      c.translate(cx, cy);
      c.scale(0.85 + 0.15 * tk, 0.85 + 0.15 * tk);
      c.globalAlpha = fadeOut(t) * tk;
      const tg = c.createLinearGradient(0, -s / 2, 0, s / 2);
      tg.addColorStop(0, '#173a24');
      tg.addColorStop(1, '#0f2617');
      c.fillStyle = tg;
      c.beginPath();
      c.roundRect(-s / 2, -s / 2, s, s, s * 0.2237);
      c.fill();
      c.strokeStyle = '#5bd38a';
      c.lineWidth = 4;
      c.stroke();
      // Soil: three furrows at the bottom.
      c.strokeStyle = 'rgba(91,211,138,0.45)';
      c.lineWidth = 4;
      c.lineCap = 'round';
      for (const [y, x0, x1] of [[30, -40, 40], [42, -30, 30]]) {
        c.beginPath();
        c.moveTo(x0, y);
        c.lineTo(x1, y);
        c.stroke();
      }
      // The sprout: the stem climbs, then the leaves open.
      const sk = ease(span(t, 0.25, 0.65));
      const top = 22 - 70 * sk;
      c.strokeStyle = '#7ef0a6';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(0, 24);
      c.quadraticCurveTo(-4, (24 + top) / 2, 0, top);
      c.stroke();
      const lk = ease(span(t, 0.55, 0.9));
      if (lk > 0) {
        c.fillStyle = '#7ef0a6';
        for (const sd of [-1, 1]) {
          c.save();
          c.translate(0, top + 10);
          c.rotate(sd * (0.35 + 0.5 * (1 - lk)));
          c.scale(sd * lk, lk);
          c.beginPath();
          c.moveTo(0, 0);
          c.bezierCurveTo(8, -20, 30, -22, 40, -16);
          c.bezierCurveTo(32, -2, 14, 6, 0, 0);
          c.fill();
          c.restore();
        }
      }
      c.restore();
      // The name, lower case, letter by letter.
      const name = STUDIO.name.toLowerCase();
      c.font = '700 46px Inter, sans-serif';
      c.textBaseline = 'alphabetic';
      c.textAlign = 'left';
      const full = c.measureText(name).width;
      let x = cx - full / 2;
      for (let i = 0; i < name.length; i++) {
        const k = ease(span(t, 0.55 + i * 0.04, 0.8 + i * 0.04));
        c.globalAlpha = fadeOut(t) * k;
        c.fillStyle = '#eef7f0';
        c.fillText(name[i], x, h * 0.83 + (1 - k) * 10);
        x += c.measureText(name[i]).width;
      }
      c.globalAlpha = 1;
    },
    /** C: a badge: the sun rising over ploughed furrows. */
    'studio-c'(c, w, h, t) {
      const bg = c.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0d1420');
      bg.addColorStop(1, '#0a0f17');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
      c.globalAlpha = fadeOut(t);
      const cx = w * 0.3, cy = h / 2, r = 110;
      const rk = ease(span(t, 0, 0.35));
      c.save();
      c.beginPath();
      c.arc(cx, cy, r, 0, TAU);
      c.clip();
      // Sky, warming as the sun comes up.
      const sky = c.createLinearGradient(0, cy - r, 0, cy + 10);
      sky.addColorStop(0, '#1c2440');
      sky.addColorStop(1, rgba('#ff9a4d', 0.25 + 0.45 * ease(span(t, 0.2, 0.9))));
      c.fillStyle = sky;
      c.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      // The sun.
      const sy = cy + 10 - 60 * ease(span(t, 0.15, 0.85));
      c.fillStyle = '#ffb347';
      c.beginPath();
      c.arc(cx, sy, 44, 0, TAU);
      c.fill();
      // The field: furrows running to the horizon.
      c.fillStyle = '#1f3a26';
      c.fillRect(cx - r, cy + 6, 2 * r, r);
      const fk = ease(span(t, 0.25, 0.8));
      c.strokeStyle = '#6fbf73';
      c.lineWidth = 5;
      c.lineCap = 'round';
      for (let i = -4; i <= 4; i++) {
        const x0 = cx + i * 54;
        c.beginPath();
        c.moveTo(x0, cy + r);
        c.lineTo(x0 + (cx - x0) * 0.92 * fk, cy + r - (r - 8) * fk);
        c.stroke();
      }
      c.restore();
      c.strokeStyle = rgba('#ffb347', rk);
      c.lineWidth = 5;
      c.beginPath();
      c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + TAU * rk);
      c.stroke();
      c.strokeStyle = rgba('#ffb347', 0.35 * rk);
      c.lineWidth = 2;
      c.beginPath();
      c.arc(cx, cy, r + 12, 0, TAU);
      c.stroke();
      // The name, tracking in.
      const tk = ease(span(t, 0.55, 1));
      c.globalAlpha = fadeOut(t) * tk;
      c.fillStyle = '#f6efe2';
      c.font = '800 58px "Inter Display", Inter, sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      spaced(c, STUDIO.name.toUpperCase(), w * 0.52, h * 0.52, 4 + 14 * (1 - tk));
      c.fillStyle = '#ffb347';
      c.fillRect(w * 0.52 + 2, h * 0.52 + 18, 240 * tk, 3);
      c.fillStyle = '#c9b99d';
      c.font = '600 15px "JetBrains Mono", monospace';
      spaced(c, STUDIO.line, w * 0.52 + 2, h * 0.52 + 48, 10);
      c.globalAlpha = 1;
    },
  };

  // --- Loading screens (874 x 402; p: progress 0..1, null for the static launch) --------

  const TIP = 'TIP  Keep the convoy afloat to wave 10 to clear a map.';
  function wordmark(c, x, y, size, align = 'left') {
    c.fillStyle = '#ffffff';
    c.font = `800 ${size}px "Inter Display", Inter, sans-serif`;
    c.textAlign = align;
    c.textBaseline = 'alphabetic';
    spaced(c, 'STRAITWATCH', x, y, size * 0.18);
  }
  function smallCaps(c, text, x, y, o = {}) {
    c.fillStyle = o.color ?? rgba(CYAN, 0.85);
    c.font = `600 ${o.size ?? 10}px "JetBrains Mono", monospace`;
    c.textAlign = o.align ?? 'left';
    c.textBaseline = 'alphabetic';
    spaced(c, text, x, y, o.track ?? 3);
  }
  const LOADERS = {
    /** Today: the iOS launch image (the radar mark, small), and nothing
     *  after it until the menu. */
    'load-base': {
      edge: [NAVY, NAVY],
      draw(c, w, h) {
        const s = w;
        c.drawImage(window.IMG.splash, 0, (h - s) / 2, s, s);
      },
    },
    /** A: the CIC boots: the scope sweeps and finds the convoy, the systems
     *  come up line by line, a segmented bar fills. */
    'load-a': {
      edge: ['#0a1820', NAVY],
      draw(c, w, h, p) {
        navyBg(c, w, h, w * 0.3, h * 0.5, '#123241');
        grid(c, w, h, 32, 0.045);
        const cx = 250, cy = 201, r = 150;
        const a = p == null ? -0.7 : -0.7 + p * 9;
        scope(c, cx, cy, r, a, { ring: 0.8, rim: 3, sweep: 0.45, wedge: 1.2 });
        // The range numbers.
        smallCaps(c, '10 NM', cx + r * 0.33 + 4, cy - 4, { size: 8, track: 1, color: rgba(CYAN, 0.4) });
        smallCaps(c, '20 NM', cx + r * 0.66 + 4, cy - 4, { size: 8, track: 1, color: rgba(CYAN, 0.4) });
        // The carrier in the middle, the convoy and a contact.
        carrierTop(c, cx - 6, cy + 4, 70, -0.25);
        if (p == null || p > 0.15) for (const [x, y] of [[-70, 40], [-56, 62], [-90, 58], [-76, 80]]) blip(c, cx + x, cy + y, 4, '#4fe39a', false);
        if (p == null || p > 0.4) blip(c, cx + 88, cy - 76, 6, RED);
        // Right: the name and the boot list.
        const x0 = 450;
        wordmark(c, x0, 96, 40);
        smallCaps(c, 'CONVOY DEFENCE · COMBAT INFORMATION CENTRE', x0 + 2, 120, { size: 9.5, track: 2.4 });
        const steps = [
          ['RADAR', 'ONLINE', 0.1],
          ['CONVOY LINK', '4 SHIPS', 0.3],
          ['INTERCEPTORS', 'ARMED', 0.5],
          ['STRAIT CHART', 'LOADING', 0.62],
          ['WEAPONS', 'FREE', 0.9],
        ];
        c.font = '500 12.5px "JetBrains Mono", monospace';
        steps.forEach(([k, v, at], i) => {
          if (p == null) return;
          const y = 166 + i * 24;
          const done = p >= at + 0.02;
          const now = !done && p >= at - 0.2;
          if (!done && !now) return;
          c.textAlign = 'left';
          c.fillStyle = done ? 'rgba(195,214,222,0.9)' : rgba(CYAN, 1);
          c.fillText(`▸ ${k}`, x0 + 2, y);
          c.fillStyle = 'rgba(127,233,255,0.25)';
          c.fillText('.'.repeat(Math.max(3, 18 - k.length)), x0 + 22 + k.length * 7.6, y);
          c.textAlign = 'right';
          c.fillStyle = done ? '#4fe39a' : CYAN;
          c.fillText(done ? v : `${v}_`, w - 52, y);
        });
        // The bar: 24 segments.
        if (p != null) {
          const bx = x0 + 2, by = 296, bw = w - 52 - bx, n = 24, gap = 3;
          const sw = (bw - gap * (n - 1)) / n;
          for (let i = 0; i < n; i++) {
            const on = i < Math.floor(p * n);
            const lead = i === Math.floor(p * n);
            c.fillStyle = on ? CYAN : lead ? rgba(CYAN, 0.45) : 'rgba(127,233,255,0.12)';
            c.fillRect(bx + i * (sw + gap), by, sw, 12);
          }
          smallCaps(c, 'LOADING', bx, by + 32, { size: 10, color: 'rgba(195,214,222,0.8)' });
          smallCaps(c, `${Math.round(p * 100)}%`, w - 52, by + 32, { size: 10, align: 'right', color: CYAN });
          c.fillStyle = 'rgba(195,214,222,0.55)';
          c.font = '500 12px Inter, sans-serif';
          c.textAlign = 'left';
          c.fillText(TIP, bx, h - 24);
        }
      },
    },
    /** B: the convoy runs the strait: the ships are the progress bar,
     *  steaming from left to right between the game's two shores. */
    'load-b': {
      edge: ['#3a2a21', '#263428'],
      draw(c, w, h, p) {
        const top = 92, bot = 330;
        const wg = c.createLinearGradient(0, top, 0, bot);
        wg.addColorStop(0, '#12364c');
        wg.addColorStop(0.5, '#0c2738');
        wg.addColorStop(1, '#113247');
        c.fillStyle = wg;
        c.fillRect(0, 0, w, h);
        // Swell.
        c.strokeStyle = 'rgba(255,255,255,0.05)';
        c.lineWidth = 1.5;
        for (let y = top + 20; y < bot; y += 26)
          for (let x = ((y / 26) % 2) * 30; x < w; x += 60) {
            c.beginPath();
            c.arc(x, y + 16, 16, -2.3, -0.84);
            c.stroke();
          }
        // The shores: brown with a road above, green below; cream edges.
        const shore = (y0, sgn, fill) => {
          c.fillStyle = fill;
          c.beginPath();
          c.moveTo(0, sgn < 0 ? 0 : h);
          for (let x = 0; x <= w; x += 10) c.lineTo(x, y0 + Math.sin(x / 90 + (sgn < 0 ? 0 : 2)) * 7 + Math.sin(x / 37) * 2);
          c.lineTo(w, sgn < 0 ? 0 : h);
          c.closePath();
          c.fill();
          c.strokeStyle = '#d8cfa8';
          c.lineWidth = 2;
          c.beginPath();
          for (let x = 0; x <= w; x += 10) c.lineTo(x, y0 + Math.sin(x / 90 + (sgn < 0 ? 0 : 2)) * 7 + Math.sin(x / 37) * 2);
          c.stroke();
        };
        shore(top, -1, '#3a2a21');
        shore(bot, 1, '#263428');
        c.strokeStyle = 'rgba(150,120,80,0.6)';
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(0, 52);
        c.bezierCurveTo(200, 40, 300, 70, 480, 54);
        c.bezierCurveTo(640, 40, 760, 64, w, 50);
        c.stroke();
        // The title on the brown shore.
        wordmark(c, w / 2, 40, 28, 'center');
        smallCaps(c, 'CONVOY DEFENCE', w / 2, 62, { size: 9, align: 'center', track: 4, color: 'rgba(216,207,168,0.8)' });
        const k = p == null ? 0 : p;
        const lane = 211;
        const x0 = 70, x1 = w - 110;
        const fx = x0 + (x1 - x0) * k;
        // The route: done (solid cyan) behind the convoy, to go (dashed) ahead.
        c.strokeStyle = rgba(CYAN, 0.9);
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x0 - 40, lane + 70);
        c.lineTo(fx, lane + 70);
        c.stroke();
        c.strokeStyle = rgba(CYAN, 0.35);
        c.setLineDash([6, 6]);
        c.beginPath();
        c.moveTo(fx, lane + 70);
        c.lineTo(x1 + 60, lane + 70);
        c.stroke();
        c.setLineDash([]);
        c.fillStyle = CYAN;
        c.beginPath();
        c.arc(fx, lane + 70, 5, 0, TAU);
        c.fill();
        // The harbour mark at the end.
        c.strokeStyle = 'rgba(216,207,168,0.9)';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(x1 + 60, lane + 70, 9, 0, TAU);
        c.stroke();
        smallCaps(c, 'HARBOUR', x1 + 60, lane + 94, { size: 8.5, align: 'center', track: 2, color: 'rgba(216,207,168,0.9)' });
        // Wakes behind, then the convoy (2 x 2) and its carrier.
        const ships = [[0, -34], [-58, -34], [0, 0], [-58, 0]];
        for (const [dx, dy] of ships) {
          const wk = c.createLinearGradient(fx + dx - 120, 0, fx + dx - 20, 0);
          wk.addColorStop(0, 'rgba(255,255,255,0)');
          wk.addColorStop(1, 'rgba(255,255,255,0.18)');
          c.fillStyle = wk;
          c.beginPath();
          c.moveTo(fx + dx - 20, lane + dy - 5);
          c.lineTo(fx + dx - 120, lane + dy - 12);
          c.lineTo(fx + dx - 120, lane + dy + 12);
          c.lineTo(fx + dx - 20, lane + dy + 5);
          c.fill();
        }
        ships.forEach(([dx, dy], i) => freighter(c, fx + dx, lane + dy, 50, 0, i * 2));
        carrierTop(c, fx - 40, lane + 42, 86, 0);
        // The readout.
        if (p != null) {
          smallCaps(c, `LOADING THE STRAIT · ${Math.round(p * 100)}%`, 24, h - 24, { size: 10.5, color: 'rgba(238,244,228,0.9)' });
          c.fillStyle = 'rgba(238,244,228,0.7)';
          c.font = '500 12px Inter, sans-serif';
          c.textAlign = 'right';
          c.fillText('Keep the convoy afloat to wave 10 to clear a map.', w - 24, h - 24);
        }
      },
    },
    /** C: dusk on the horizon: the carrier and the convoy side on, the
     *  radar's beam turning; the progress runs along the horizon. */
    'load-c': {
      edge: ['#0b1426', '#05090d'],
      draw(c, w, h, p) {
        const hz = 262;
        const sky = c.createLinearGradient(0, 0, 0, hz);
        sky.addColorStop(0, '#0b1426');
        sky.addColorStop(0.6, '#15304a');
        sky.addColorStop(1, '#2c5a6e');
        c.fillStyle = sky;
        c.fillRect(0, 0, w, hz);
        // The last light on the horizon.
        const glow = c.createRadialGradient(w * 0.7, hz, 0, w * 0.7, hz, 360);
        glow.addColorStop(0, 'rgba(255,170,110,0.35)');
        glow.addColorStop(1, 'rgba(255,170,110,0)');
        c.fillStyle = glow;
        c.fillRect(0, 0, w, hz);
        // Stars.
        c.fillStyle = 'rgba(255,255,255,0.7)';
        for (let i = 0; i < 60; i++) {
          const x = (i * 137.5) % w;
          const y = (i * 53.7) % (hz * 0.6);
          c.globalAlpha = 0.25 + ((i * 7) % 10) / 14;
          c.fillRect(x, y, 1.3, 1.3);
        }
        c.globalAlpha = 1;
        // The sea.
        const sea = c.createLinearGradient(0, hz, 0, h);
        sea.addColorStop(0, '#0d2230');
        sea.addColorStop(1, '#05090d');
        c.fillStyle = sea;
        c.fillRect(0, hz, w, h - hz);
        c.strokeStyle = 'rgba(255,180,120,0.18)';
        c.lineWidth = 1;
        for (let i = 0; i < 18; i++) {
          const y = hz + 6 + i * i * 0.45;
          const x = w * 0.7 + Math.sin(i * 2.1) * 30;
          c.beginPath();
          c.moveTo(x - 50 + i * 2, y);
          c.lineTo(x + 50 - i * 2, y);
          c.stroke();
        }
        // The radar's beam from the carrier's mast.
        const mx = 170 + 18 * 1.5, my = hz + 2 - 46 * 1.5;
        const a = p == null ? -2.2 : -2.2 - p * 0.4;
        const beam = c.createRadialGradient(mx, my, 0, mx, my, 520);
        beam.addColorStop(0, rgba(CYAN, 0.35));
        beam.addColorStop(1, rgba(CYAN, 0));
        c.fillStyle = beam;
        c.beginPath();
        c.moveTo(mx, my);
        c.arc(mx, my, 520, a - 0.06, a + 0.06);
        c.closePath();
        c.fill();
        // Silhouettes on the horizon: the carrier, then the convoy.
        const ink = '#060b10';
        carrierSide(c, 170, hz + 2, 300, ink, { jets: true, lights: 'rgba(255,90,80,0.9)' });
        for (const [x, l] of [[480, 130], [620, 118], [744, 124]]) freighterSide(c, x, hz + 1, l, ink);
        // Lights on the convoy.
        c.fillStyle = 'rgba(127,233,255,0.9)';
        for (const x of [520, 655, 784]) c.fillRect(x, hz - 31, 2, 2);
        // The title above.
        wordmark(c, w / 2, 86, 42, 'center');
        smallCaps(c, 'CONVOY DEFENCE · COMBAT INFORMATION CENTRE', w / 2, 110, { size: 9.5, align: 'center', track: 2.6 });
        // The progress: a cyan line along the horizon with a bright head.
        if (p != null) {
          const y = hz + 34;
          c.fillStyle = 'rgba(127,233,255,0.14)';
          c.fillRect(40, y, w - 80, 2);
          const ex = 40 + (w - 80) * p;
          const pg = c.createLinearGradient(40, 0, ex, 0);
          pg.addColorStop(0, rgba(CYAN, 0.2));
          pg.addColorStop(1, rgba(CYAN, 1));
          c.fillStyle = pg;
          c.fillRect(40, y, ex - 40, 2);
          const hg = c.createRadialGradient(ex, y + 1, 0, ex, y + 1, 14);
          hg.addColorStop(0, 'rgba(255,255,255,0.95)');
          hg.addColorStop(1, rgba(CYAN, 0));
          c.fillStyle = hg;
          c.beginPath();
          c.arc(ex, y + 1, 14, 0, TAU);
          c.fill();
          smallCaps(c, `${Math.round(p * 100)}%`, ex, y + 26, { size: 10, align: 'center', color: CYAN });
          c.fillStyle = 'rgba(195,214,222,0.6)';
          c.font = '500 12px Inter, sans-serif';
          c.textAlign = 'center';
          c.fillText('Keep the convoy afloat to wave 10 to clear a map.', w / 2, h - 22);
        }
      },
    },
  };

  /** The launch image (2732 square): the loading screen's still first frame,
   *  its content kept in the band a landscape phone shows. */
  function launchInto(c, S, id) {
    const L = LOADERS[id];
    if (id === 'load-base') {
      c.drawImage(window.IMG.splash, 0, 0, S, S);
      return;
    }
    const k = S / 874;
    const bandH = 402 * k;
    const y0 = (S - bandH) / 2;
    c.fillStyle = L.edge[0];
    c.fillRect(0, 0, S, S / 2);
    c.fillStyle = L.edge[1];
    c.fillRect(0, S / 2, S, S / 2);
    c.save();
    c.translate(0, y0);
    c.scale(k, k);
    L.draw(c, 874, 402, null);
    c.restore();
  }

  window.BRAND = {
    STUDIO,
    async icon(c, w, h, id) {
      ICONS[id](c);
    },
    /** The icon big, then at 180, 120 and 60 px, on dark and light wallpaper. */
    async iconSheet(c, w, h, id) {
      navyBg(c, w, h, w * 0.3, h * 0.45, '#0f2531');
      const ids = id === 'icon-base' ? ['icon-base', 'web'] : [id];
      if (id === 'icon-base') {
        ICON_CACHE.web = window.IMG.web;
        await makeIcon('icon-base');
        drawIconAt(c, 'icon-base', 60, 150, 420);
        drawIconAt(c, 'web', 520, 150, 420);
        label(c, 'iOS app (AppIcon-1024)', 60, 620, { font: '600 22px Inter, sans-serif', color: '#e8f4f8' });
        label(c, 'Web (icons/icon-512)', 520, 620, { font: '600 22px Inter, sans-serif', color: '#e8f4f8' });
        for (const [k, x] of [[0, 1010], [1, 1130]]) {
          const n = ids[k];
          drawIconAt(c, n, x, 160, 60);
          drawIconAt(c, n, x + 15, 250, 29, false);
        }
        label(c, '60 px', 1070, 145, { align: 'center', font: '500 15px Inter, sans-serif' });
        label(c, '29 px', 1070, 300, { align: 'center', font: '500 15px Inter, sans-serif' });
        return;
      }
      await makeIcon(id);
      drawIconAt(c, id, 60, 90, 620);
      label(c, ICON_NAMES[id], 60, 760, { font: '700 26px Inter, sans-serif', color: '#e8f4f8' });
      // The small sizes, on the dark and on a light wallpaper.
      const col = 760;
      label(c, '180 px', col, 92, { font: '500 15px Inter, sans-serif' });
      drawIconAt(c, id, col, 104, 180);
      label(c, '120', col + 210, 92, { font: '500 15px Inter, sans-serif' });
      drawIconAt(c, id, col + 210, 104, 120);
      label(c, '60', col + 360, 92, { font: '500 15px Inter, sans-serif' });
      drawIconAt(c, id, col + 360, 104, 60);
      label(c, '29', col + 360, 196, { font: '500 15px Inter, sans-serif' });
      drawIconAt(c, id, col + 360, 206, 29, false);
      // A light wallpaper.
      const lg = c.createLinearGradient(col - 20, 330, col + 480, 700);
      lg.addColorStop(0, '#f2d6c9');
      lg.addColorStop(1, '#bcd6ea');
      c.fillStyle = lg;
      c.beginPath();
      c.roundRect(col - 20, 330, 500, 380, 24);
      c.fill();
      drawIconAt(c, id, col + 10, 360, 180);
      drawIconAt(c, id, col + 220, 360, 120);
      drawIconAt(c, id, col + 370, 360, 60);
      drawIconAt(c, id, col + 370, 452, 29, false);
      label(c, 'On a light wallpaper', col + 10, 680, { font: '500 16px Inter, sans-serif', color: '#30404a' });
    },
    /** A phone's home screen, the icon in a row of others at 60 px. */
    async homeScreen(c, w, h, id) {
      const own = id === 'icon-base' ? 'icon-base' : id;
      await makeIcon(own);
      const bg = c.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#1d2a44');
      bg.addColorStop(0.5, '#3a2f52');
      bg.addColorStop(1, '#1f4a5a');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
      // Wallpaper blobs.
      for (const [x, y, r, col] of [[200, 180, 260, 'rgba(255,140,120,0.25)'], [1000, 620, 320, 'rgba(90,200,220,0.25)'], [700, 120, 200, 'rgba(160,120,255,0.2)']]) {
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
      }
      const cols = ['#34c759', '#0a84ff', '#ff9f0a', '#ff375f', '#5e5ce6', '#64d2ff', '#30d158', '#bf5af2', '#ffd60a', '#ff453a', '#8e8e93', '#40c8e0'];
      const names = ['Messages', 'Mail', 'Notes', 'Music', 'Puzzle', 'Weather', 'Maps', 'Podcasts', 'Photos', 'News', 'Settings', 'Files'];
      /** A grid of icons at scale S, ours at slot `at`. */
      const icons = (S, left, top, colW, rowH, n, at, font) => {
        let k = 0;
        for (let i = 0; i < n; i++) {
          const icon = 60 * S;
          const x = left + (i % 4) * colW + (colW - icon) / 2;
          const y = top + Math.floor(i / 4) * rowH;
          let name;
          if (i === at) {
            drawIconAt(c, own, x, y, icon);
            name = 'Straitwatch';
          } else {
            const col = cols[k % cols.length];
            name = names[k % names.length];
            k++;
            c.save();
            c.shadowColor = 'rgba(0,0,0,0.35)';
            c.shadowBlur = 5 * S;
            c.shadowOffsetY = 2 * S;
            const g = c.createLinearGradient(0, y, 0, y + icon);
            g.addColorStop(0, col);
            g.addColorStop(1, rgba(col, 0.75));
            c.fillStyle = g;
            iconClip(c, x, y, icon);
            c.fill();
            c.restore();
            c.fillStyle = 'rgba(255,255,255,0.92)';
            c.beginPath();
            c.roundRect(x + icon * 0.28, y + icon * 0.28, icon * 0.44, icon * 0.44, icon * 0.1);
            c.fill();
          }
          label(c, name, x + icon / 2, y + icon + 15 * S, { align: 'center', color: '#fff', font: `500 ${font}px Inter, sans-serif` });
        }
      };
      // Left: the phone at its real size (390 pt wide, 60 pt icons).
      const px = 40, py = 16, pw = 390, ph = 730;
      c.save();
      c.fillStyle = '#0b0b0d';
      c.beginPath();
      c.roundRect(px - 10, py - 10, pw + 20, ph + 30, 54);
      c.fill();
      c.beginPath();
      c.roundRect(px, py, pw, ph + 10, 46);
      c.clip();
      const pg = c.createLinearGradient(px, py, px + pw, py + ph);
      pg.addColorStop(0, '#2a3358');
      pg.addColorStop(0.55, '#4a3560');
      pg.addColorStop(1, '#1f5466');
      c.fillStyle = pg;
      c.fillRect(px, py, pw, ph + 10);
      label(c, '9:41', px + 52, py + 34, { color: '#fff', font: '600 16px Inter, sans-serif' });
      c.fillStyle = '#000';
      c.beginPath();
      c.roundRect(px + pw / 2 - 62, py + 12, 124, 34, 17);
      c.fill();
      icons(1, px + 14, py + 76, (pw - 28) / 4, 104, 20, 5, 11.5);
      // The dock.
      c.fillStyle = 'rgba(255,255,255,0.18)';
      c.beginPath();
      c.roundRect(px + 12, py + ph - 100, pw - 24, 90, 30);
      c.fill();
      icons(1, px + 14, py + ph - 85, (pw - 28) / 4, 0, 4, -1, 0.01);
      c.restore();
      label(c, 'Real size: 60 pt icons', px, h - 12, { color: 'rgba(255,255,255,0.75)', font: '500 14px Inter, sans-serif' });
      // Right: one row at 2x, to read the detail.
      icons(2, 520, 150, 180, 0, 4, 1, 22);
      label(c, 'The same row at 2x', 520, 110, { color: 'rgba(255,255,255,0.75)', font: '500 18px Inter, sans-serif' });
      // And at 29 pt, as in Settings and Spotlight.
      c.fillStyle = 'rgba(28,28,30,0.92)';
      c.beginPath();
      c.roundRect(520, 470, 700, 200, 18);
      c.fill();
      ['Straitwatch', 'Notifications', 'Sounds'].forEach((t, i) => {
        const y = 490 + i * 60;
        if (i === 0) drawIconAt(c, own, 540, y + 7, 29 * 1.5, false);
        else {
          c.fillStyle = cols[i + 3];
          iconClip(c, 540, y + 7, 43.5);
          c.fill();
        }
        label(c, t, 600, y + 37, { color: '#fff', font: '500 21px Inter, sans-serif' });
        if (i < 2) {
          c.fillStyle = 'rgba(255,255,255,0.12)';
          c.fillRect(600, y + 58, 600, 1);
        }
      });
      label(c, 'In Settings (29 pt, here 1.5x)', 520, 700, { color: 'rgba(255,255,255,0.75)', font: '500 16px Inter, sans-serif' });
    },
    /** The three new icons beside today's two, at 180, 60 and 29 px. */
    async iconCompare(c, w, h, ids) {
      ICON_CACHE.web = window.IMG.web;
      for (const id of ids) await makeIcon(id);
      navyBg(c, w, h, w / 2, h * 0.4, '#0f2531');
      const list = ['icon-base', 'web', 'icon-a', 'icon-b', 'icon-c'];
      const nm = { 'icon-base': 'Today (iOS)', web: 'Today (web)', 'icon-a': 'A', 'icon-b': 'B', 'icon-c': 'C' };
      const colW = w / list.length;
      list.forEach((id, i) => {
        const cx = i * colW + colW / 2;
        drawIconAt(c, id, cx - 90, 70, 180);
        drawIconAt(c, id, cx - 30, 360, 60);
        drawIconAt(c, id, cx - 14.5, 470, 29, false);
        label(c, nm[id], cx, 290, { align: 'center', font: '700 24px Inter, sans-serif', color: i < 2 ? '#8aa6b3' : '#e8f4f8' });
      });
      label(c, '180 px', 20, 60, { font: '500 15px Inter, sans-serif' });
      label(c, '60 px', 20, 350, { font: '500 15px Inter, sans-serif' });
      label(c, '29 px (Settings, Spotlight)', 20, 460, { font: '500 15px Inter, sans-serif' });
    },
    async studio(c, w, h, id, t) {
      STUDIOS[id](c, w, h, t);
    },
    /** The 1.5 s as five frames and a timeline. */
    async studioStrip(c, w, h, id) {
      c.fillStyle = '#05080a';
      c.fillRect(0, 0, w, h);
      const ts = [0.15, 0.4, 0.65, 0.95, 1.4];
      const fw = 272, fh = fw * (402 / 874), gx = 12, gy = 20;
      const x0 = (w - 3 * fw - 2 * gx) / 2;
      ts.forEach((t, i) => {
        const x = x0 + (i % 3) * (fw + gx);
        const y = 22 + Math.floor(i / 3) * (fh + gy + 14);
        c.save();
        c.beginPath();
        c.roundRect(x, y, fw, fh, 6);
        c.clip();
        c.translate(x, y);
        c.scale(fw / 874, fh / 402);
        STUDIOS[id](c, 874, 402, t);
        c.restore();
        c.strokeStyle = 'rgba(255,255,255,0.15)';
        c.lineWidth = 1;
        c.beginPath();
        c.roundRect(x, y, fw, fh, 6);
        c.stroke();
        label(c, `${t.toFixed(2)} s`, x + 4, y + fh + 14, { font: '600 11px "JetBrains Mono", monospace', color: '#8aa6b3' });
      });
      // The sixth cell: the timeline.
      const x = x0 + 2 * (fw + gx), y = 22 + fh + gy + 14;
      c.fillStyle = '#0c1820';
      c.beginPath();
      c.roundRect(x, y, fw, fh, 6);
      c.fill();
      const tl = (a, b, col, txt, row) => {
        const px = x + 14 + ((fw - 28) * a) / 1.5;
        const pw = ((fw - 28) * (b - a)) / 1.5;
        c.fillStyle = col;
        c.fillRect(px, y + 30 + row * 26, pw, 10);
        label(c, txt, px, y + 26 + row * 26, { font: '500 10px Inter, sans-serif', color: '#c3d6de' });
      };
      tl(0, 0.6, '#5fe1ff', 'mark builds', 0);
      tl(0.55, 1.0, '#ffc857', 'name in', 1);
      tl(1.25, 1.5, '#ff6b5a', 'fade', 2);
      label(c, '0', x + 14, y + fh - 10, { font: '500 10px "JetBrains Mono", monospace', color: '#8aa6b3' });
      label(c, '1.5 s → loading', x + fw - 14, y + fh - 10, { align: 'right', font: '500 10px "JetBrains Mono", monospace', color: '#8aa6b3' });
    },
    async loading(c, w, h, id, p) {
      LOADERS[id].draw(c, w, h, p);
    },
    async launch(c, w, h, id) {
      launchInto(c, w, id);
    },
    /** The launch image (square) beside how a landscape phone shows it. */
    async launchSheet(c, w, h, id) {
      c.fillStyle = '#05080a';
      c.fillRect(0, 0, w, h);
      const S = 300, sx = 26, sy = 62;
      const cv = document.createElement('canvas');
      cv.width = cv.height = 900;
      launchInto(cv.getContext('2d'), 900, id);
      c.drawImage(cv, sx, sy, S, S);
      const band = S * (402 / 874);
      c.strokeStyle = CYAN;
      c.setLineDash([5, 4]);
      c.lineWidth = 1.5;
      c.strokeRect(sx + 0.5, sy + (S - band) / 2, S - 1, band);
      c.setLineDash([]);
      label(c, 'Launch image, 2732 × 2732 (still; iOS shows it)', sx, 40, { font: '600 13px Inter, sans-serif', color: '#e8f4f8' });
      label(c, 'dashed: what a landscape phone shows', sx, sy + S + 22, { font: '500 11.5px Inter, sans-serif', color: rgba(CYAN, 0.9) });
      // The phone, landscape.
      const pw = 470, ph = pw * (402 / 874), px = 376, py = 120;
      c.fillStyle = '#111';
      c.beginPath();
      c.roundRect(px - 12, py - 12, pw + 24, ph + 24, 30);
      c.fill();
      c.save();
      c.beginPath();
      c.roundRect(px, py, pw, ph, 20);
      c.clip();
      const k = pw / 900;
      c.drawImage(cv, 0, (900 - 900 * (402 / 874)) / 2, 900, 900 * (402 / 874), px, py, pw, ph);
      c.restore();
      label(c, 'On the phone, while the game starts', px, 96, { font: '600 13px Inter, sans-serif', color: '#e8f4f8' });
      label(c, id === 'load-base' ? 'then straight to the menu' : 'then the loading screen picks up from this frame', px, py + ph + 40, { font: '500 11.5px Inter, sans-serif', color: '#8aa6b3' });
    },
  };
})();
