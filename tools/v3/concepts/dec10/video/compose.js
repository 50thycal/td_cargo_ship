// Ship poll video, step 2: the compositor. Browser script (after
// ../../dec9/carriers.js and ../ships.js): window.COMPOSE.frame(T) draws the
// video frame at time T (s) on the canvas #c, at either size (1080x1920 or
// 1920x1080), from the plates (real game frames, plates.mjs) and the cards
// drawn here. The look is the game's: dark navy, the CIC cyan (#6fe6ff),
// Inter (the game's system-ui here) and the mono of its HUD labels.
(() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const easeOut = (k) => 1 - Math.pow(1 - clamp(k), 3);
  const lerp = (a, b, k) => a + (b - a) * k;
  const ACCENT = '#6fe6ff';
  const INK = '#eef3f4';
  const MUTED = '#94aab5';
  const BG = '#050b11';
  const SANS = 'Inter, system-ui, sans-serif';
  const MONO = '"DejaVu Sans Mono", ui-monospace, monospace';

  const C = { cv: null };
  let W = 1080, H = 1920, V = true, cfg = null;

  // --- Plates --------------------------------------------------------------------
  const cache = new Map();
  async function plate(id, f) {
    const n = cfg.plateFrames[id];
    f = Math.max(0, Math.min(n - 1, f));
    const key = `${id}/${f}`;
    if (cache.has(key)) return cache.get(key);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = `${cfg.base}/plates/${id}/f${String(f).padStart(4, '0')}.jpg`;
    await img.decode();
    cache.set(key, img);
    if (cache.size > 6) cache.delete(cache.keys().next().value);
    return img;
  }

  /** Draw the plate with the world rect centred on (cx, cy), w units wide. */
  function camera(c, img, cam) {
    const R = cfg.region, P = cfg.P;
    const w = cam.w, h = (w * H) / W;
    let cx = cam.cx, cy = cam.cy;
    cx = clamp(cx, R.x + w / 2, R.x + R.w - w / 2);
    cy = clamp(cy, R.y + h / 2, R.y + R.h - h / 2);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, (cx - w / 2 - R.x) * P, (cy - h / 2 - R.y) * P, w * P, h * P, 0, 0, W, H);
  }
  const camLerp = (a, b, k) => ({ cx: lerp(a.cx, b.cx, k), cy: lerp(a.cy, b.cy, k), w: Math.exp(lerp(Math.log(a.w), Math.log(b.w), k)) });

  // --- Type helpers ----------------------------------------------------------------
  function text(c, s, x, y, { size = 48, weight = 700, font = SANS, col = INK, align = 'left', base = 'alphabetic', spacing = 0, shadow = true, alpha = 1 } = {}) {
    c.save();
    c.globalAlpha *= alpha;
    c.font = `${weight} ${size}px ${font}`;
    c.textAlign = align;
    c.textBaseline = base;
    if (spacing) c.letterSpacing = `${spacing}px`;
    if (shadow) {
      c.shadowColor = 'rgba(0,0,0,0.75)';
      c.shadowBlur = size * 0.35;
      c.shadowOffsetY = size * 0.04;
    }
    c.fillStyle = col;
    c.fillText(s, x, y);
    c.restore();
  }
  function measure(c, s, size, weight = 700, font = SANS, spacing = 0) {
    c.save();
    c.font = `${weight} ${size}px ${font}`;
    if (spacing) c.letterSpacing = `${spacing}px`;
    const w = c.measureText(s).width;
    c.restore();
    return w;
  }
  function panel(c, x, y, w, h, r, { fill = 'rgba(10,22,31,0.82)', stroke = 'rgba(111,230,255,0.35)', lw = 2 } = {}) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = lw;
      c.stroke();
    }
  }
  /** The CIC corner brackets the game puts round its panels. */
  function brackets(c, x, y, w, h, s, col = ACCENT, lw = 4) {
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.lineCap = 'square';
    for (const [px, py, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
      c.beginPath();
      c.moveTo(px, py + dy * s);
      c.lineTo(px, py);
      c.lineTo(px + dx * s, py);
      c.stroke();
    }
  }
  /** A letter tile: the option's letter, big, cyan, in a CIC box. */
  function tile(c, x, y, s, letter, { k = 1, glow = 0, muted = false } = {}) {
    c.save();
    c.translate(x + s / 2, y + s / 2);
    c.scale(k, k);
    c.translate(-s / 2, -s / 2);
    c.shadowColor = `rgba(111,230,255,${0.45 + glow * 0.5})`;
    c.shadowBlur = 24 + glow * 30;
    panel(c, 0, 0, s, s, s * 0.12, { fill: muted ? 'rgba(14,26,36,0.92)' : 'rgba(8,24,34,0.92)', stroke: muted ? 'rgba(148,170,181,0.6)' : ACCENT, lw: Math.max(3, s * 0.03) });
    c.shadowBlur = 0;
    const big = letter.length === 1;
    text(c, letter, s / 2, s / 2 + (big ? s * 0.035 : 0), { size: big ? s * 0.68 : s * 0.24, weight: 800, col: muted ? MUTED : ACCENT, align: 'center', base: 'middle', shadow: false, font: big ? SANS : MONO, spacing: big ? 0 : s * 0.02 });
    c.restore();
  }
  function shade(c, y0, y1, a0, a1) {
    const g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, `rgba(5,11,17,${a0})`);
    g.addColorStop(1, `rgba(5,11,17,${a1})`);
    c.fillStyle = g;
    c.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0));
  }

  // --- The game's mark (ui/chrome.ts MARK_SVG), drawn with its sweep turning ----
  function mark(c, x, y, s, t) {
    c.save();
    c.translate(x, y);
    c.scale(s / 64, s / 64);
    c.translate(-32, -32);
    c.beginPath();
    c.arc(32, 32, 29, 0, TAU);
    c.fillStyle = '#0b1820';
    c.fill();
    c.strokeStyle = 'rgba(127,233,255,0.55)';
    c.lineWidth = 2;
    c.stroke();
    c.beginPath();
    c.arc(32, 32, 19, 0, TAU);
    c.strokeStyle = 'rgba(127,233,255,0.22)';
    c.lineWidth = 1.5;
    c.stroke();
    c.save();
    c.translate(32, 32);
    c.rotate((-t / 4) * TAU);
    const g = c.createLinearGradient(0, 0, 29, 0);
    g.addColorStop(0, 'rgba(127,233,255,0)');
    g.addColorStop(1, 'rgba(127,233,255,0.55)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(29, 0);
    c.arc(0, 0, 29, 0, -Math.PI / 4.2, true);
    c.closePath();
    c.fill();
    c.restore();
    c.fillStyle = '#f4f1e8';
    c.fill(new Path2D('M17 37h30l-5 6H22z'));
    c.fill(new Path2D('M27 31h9v6h-9z'));
    c.beginPath();
    c.arc(45, 19, 2.4, 0, TAU);
    c.fillStyle = '#ff4d3d';
    c.fill();
    c.restore();
  }
  /** The menu's wordmark: STRAITWATCH, 800, 0.2em tracking, a cyan glow. */
  function wordmark(c, x, y, size, alpha = 1) {
    c.save();
    c.globalAlpha = alpha;
    c.font = `800 ${size}px ${SANS}`;
    c.letterSpacing = `${size * 0.2}px`;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.fillStyle = INK;
    c.shadowColor = 'rgba(111,230,255,0.45)';
    c.shadowBlur = size * 0.5;
    // The tracking trails the last letter: shift by half of it to centre.
    c.fillText('STRAITWATCH', x + size * 0.1, y);
    c.shadowColor = 'rgba(0,0,0,0.6)';
    c.shadowBlur = size * 0.3;
    c.fillText('STRAITWATCH', x + size * 0.1, y);
    c.restore();
  }

  // --- The sea (lineup and end card), as the game paints it, roughly ----------------
  function sea(c, t) {
    c.fillStyle = '#0f2738';
    c.fillRect(0, 0, W, H);
    const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(20,52,72,0.5)');
    g.addColorStop(1, 'rgba(3,10,16,0.6)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(120,180,210,0.10)';
    c.lineWidth = 3;
    const dx = (t * 18) % 200;
    for (let y = 40; y < H + 60; y += 90)
      for (let x = ((y / 90) % 2) * 100 - 200 + dx; x < W + 100; x += 200) {
        c.beginPath();
        c.arc(x, y + 30, 56, -2.3, -0.84);
        c.stroke();
      }
  }

  // --- Beats -------------------------------------------------------------------------

  /** Cameras (world units): wide shows the drones and the ship, close the ship. */
  function cams(id) {
    if (V) {
      if (id === 'today') return { a: { cx: 770, cy: 455, w: 500 }, b: { cx: 800, cy: 500, w: 430 } };
      return { a: { cx: 740, cy: 520, w: 430 }, a2: { cx: 760, cy: 540, w: 410 }, b: { cx: 806, cy: 690, w: 228 } };
    }
    if (id === 'today') return { a: { cx: 720, cy: 500, w: 920 }, b: { cx: 740, cy: 510, w: 820 } };
    return { a: { cx: 700, cy: 502, w: 900 }, a2: { cx: 715, cy: 510, w: 860 }, b: { cx: 806, cy: 690, w: 390 } };
  }

  async function hook(c, lt, len) {
    const img = await plate('today', Math.round(lt * cfg.fps));
    const k = ease(lt / len);
    const { a, b } = cams('today');
    camera(c, img, camLerp(a, b, k));
    const lines = ['Which warship', 'should guard', 'the convoy?'];
    if (V) {
      shade(c, 0, 420, 0.7, 0);
      shade(c, 1920, 1500, 0.8, 0);
      const g = c.createLinearGradient(0, 700, 0, 1220);
      g.addColorStop(0, 'rgba(5,11,17,0)');
      g.addColorStop(0.3, 'rgba(5,11,17,0.62)');
      g.addColorStop(0.7, 'rgba(5,11,17,0.62)');
      g.addColorStop(1, 'rgba(5,11,17,0)');
      c.fillStyle = g;
      c.fillRect(0, 700, W, 520);
      lines.forEach((s, i) => {
        const p = easeOut((lt - 0.1 - i * 0.22) / 0.3);
        if (p <= 0) return;
        text(c, s, W / 2, 880 + i * 118 + (1 - p) * 40, { size: 104, weight: 800, align: 'center', alpha: p, col: i === 2 ? ACCENT : INK });
      });
    } else {
      shade(c, 0, 520, 0.9, 0);
      shade(c, 1080, 880, 0.3, 0);
      const ls = ['Which warship should', 'guard the convoy?'];
      ls.forEach((s, i) => {
        const p = easeOut((lt - 0.1 - i * 0.25) / 0.3);
        if (p <= 0) return;
        text(c, s, 96, 170 + i * 112 + (1 - p) * 30, { size: 96, weight: 800, alpha: p, col: i === 1 ? ACCENT : INK });
      });
    }
    // Today's ship, labelled.
    const p = easeOut((lt - 0.7) / 0.3);
    if (p > 0) {
      const label = 'TODAY: THE CARRIER';
      const size = V ? 34 : 30;
      const tw = measure(c, label, size, 700, MONO, size * 0.18);
      const x = V ? W / 2 - tw / 2 - 30 : 96;
      const y = V ? 1560 : 940;
      c.save();
      c.globalAlpha = p;
      panel(c, x, y, tw + 60, size * 2, size, { fill: 'rgba(8,20,29,0.88)', stroke: 'rgba(148,170,181,0.55)' });
      text(c, label, x + 30, y + size * 1.05, { size, weight: 700, font: MONO, col: MUTED, base: 'middle', spacing: size * 0.18, shadow: false });
      c.restore();
    }
  }

  async function option(c, beat, lt, len) {
    const img = await plate(beat.id, Math.round(lt * cfg.fps));
    const { a, a2, b } = cams(beat.id);
    const z0 = 2.0, z1 = 2.75;
    const cam = lt < z0 ? camLerp(a, a2, lt / z0) : camLerp(a2, b, ease((lt - z0) / (z1 - z0)));
    camera(c, img, cam);
    const close = ease((lt - z0) / (z1 - z0));
    // Shade for the type.
    if (V) {
      shade(c, 0, 640, 0.92, 0);
      shade(c, 1920, 1360, 0.9, 0);
    } else {
      shade(c, 0, 420, 0.88, 0);
      const g = c.createLinearGradient(0, 0, 900, 0);
      g.addColorStop(0, 'rgba(5,11,17,0.55)');
      g.addColorStop(1, 'rgba(5,11,17,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 900, H);
    }
    // The letter slams in; the name and the line follow.
    const pk = clamp(lt / 0.28);
    const k = 1 + (1 - easeOut(pk)) * 0.6;
    const ts = V ? 176 : 170;
    const tx = V ? 56 : 80, ty = V ? 272 : 64;
    tile(c, tx, ty, ts, beat.letter, { k, glow: Math.max(0, 1 - lt / 0.5) });
    const pn = easeOut((lt - 0.12) / 0.3);
    const nx = tx + ts + (V ? 36 : 40);
    text(c, `OPTION ${beat.letter}`, nx + (1 - pn) * 60, ty + (V ? 52 : 46), { size: V ? 30 : 28, weight: 700, font: MONO, col: ACCENT, spacing: V ? 7 : 6, alpha: pn });
    // Vertical: the name keeps left of the drones (they start top right).
    const nameSize = V ? Math.min(66, Math.floor((66 * 430) / measure(c, beat.name, 66, 800))) : 84;
    text(c, beat.name, nx + (1 - pn) * 60, ty + (V ? 124 : 136), { size: nameSize, weight: 800, alpha: pn });
    // The firing style, the same for all (the player's pick).
    const pf = easeOut((lt - 0.3) / 0.3);
    text(c, '● TURRETS TRACK YOUR FINGER', nx + (1 - pf) * 60, ty + (V ? 168 : 172), { size: V ? 26 : 26, weight: 700, font: MONO, col: MUTED, spacing: 3, alpha: pf });
    // The caption: one line, in a pill.
    const pc = easeOut((lt - 0.45) / 0.35);
    if (pc > 0) {
      const size = V ? 46 : 46;
      const tw = measure(c, beat.cap, size, 650);
      const pw = tw + 72, ph = size * 1.9;
      const x = V ? (W - pw) / 2 : 80;
      const y = V ? 1530 + (1 - pc) * 30 : 268 + (1 - pc) * 24;
      c.save();
      c.globalAlpha = pc;
      panel(c, x, y, pw, ph, ph / 2, { fill: 'rgba(8,20,29,0.9)', stroke: 'rgba(111,230,255,0.5)' });
      text(c, beat.cap, x + 36, y + ph / 2 + 2, { size, weight: 650, base: 'middle', shadow: false });
      c.restore();
    }
    // The close-up: CIC brackets frame the ship.
    if (close > 0) {
      c.save();
      c.globalAlpha = close * 0.85;
      if (V) brackets(c, 56, 800, W - 112, 470, 64, ACCENT, 5);
      else brackets(c, 450, 372, 1020, 488, 56, ACCENT, 5);
      c.restore();
    }
  }

  const LINE = [['today', 'NOW', 'Today'], ['cv', 'A', 'Carrier, armed'], ['bb', 'B', 'Battleship'], ['cg', 'C', 'Missile cruiser'], ['bc', 'D', 'Battlecarrier'], ['ar', 'E', 'Arcade flagship']];

  function ships(c, lt, { dim = 0 } = {}) {
    const D = window.D10;
    LINE.forEach(([id, letter, name], i) => {
      const p = easeOut((lt - i * 0.07) / 0.35);
      if (p <= 0) return;
      let cx, cy, s, tx, ty, ts, lx, ly;
      if (V) {
        const rh = 204, top = 438 + i * rh;
        cx = 655 + (1 - p) * 300;
        cy = top + rh / 2 + 6;
        s = 2.95;
        ts = 112;
        tx = 52;
        ty = top + (rh - ts) / 2 + 6;
        lx = 655;
        ly = top + 22;
      } else {
        const col = i % 3, row = Math.floor(i / 3);
        const cw = 600, top = 250 + row * 380;
        cx = 60 + col * cw + cw / 2 + (1 - p) * 200;
        cy = top + 150;
        s = 2.85;
        ts = 96;
        tx = 60 + col * cw + 24;
        ty = top + 236;
        lx = tx + ts + 20;
        ly = ty + ts / 2 + 14;
      }
      c.save();
      c.globalAlpha = p * (1 - dim);
      // The turrets all follow one finger that sweeps across.
      const aim = { x: 800 + Math.sin(lt * 1.7 + 0.6) * 150, y: 705 - 130 + Math.cos(lt * 1.3) * 30 };
      c.save();
      c.translate(cx, cy);
      c.scale(s, s);
      c.translate(-800, -705);
      D.drawShip(c, 800, 705, { ship: id, aim, noBars: true, t: lt });
      c.restore();
      tile(c, tx, ty, ts, letter, { muted: id === 'today' });
      if (V) text(c, id === 'today' ? 'Today (the carrier)' : name, lx, ly, { size: 34, weight: 700, align: 'center', col: id === 'today' ? MUTED : INK });
      else text(c, id === 'today' ? 'Today (the carrier)' : name, lx, ly, { size: 40, weight: 700, col: id === 'today' ? MUTED : INK });
      c.restore();
    });
  }

  function lineup(c, lt) {
    sea(c, lt);
    const p = easeOut(lt / 0.3);
    if (V) {
      text(c, 'THE LINE-UP', W / 2, 300, { size: 34, weight: 700, font: MONO, col: ACCENT, align: 'center', spacing: 9, alpha: p });
      text(c, 'Which one gets your vote?', W / 2, 362, { size: 50, weight: 800, align: 'center', alpha: p });
    } else {
      text(c, 'THE LINE-UP', 80, 100, { size: 30, weight: 700, font: MONO, col: ACCENT, spacing: 8, alpha: p });
      text(c, 'Which one gets your vote?', 80, 172, { size: 62, weight: 800, alpha: p });
    }
    ships(c, lt);
  }

  function endCard(c, lt, T) {
    sea(c, lt + 3.5);
    ships(c, 9, { dim: 0.93 });
    c.fillStyle = 'rgba(5,11,17,0.55)';
    c.fillRect(0, 0, W, H);
    const p1 = easeOut(lt / 0.35), p2 = easeOut((lt - 0.25) / 0.35), p3 = easeOut((lt - 0.6) / 0.4);
    const letters = ['A', 'B', 'C', 'D', 'E'];
    if (V) {
      text(c, 'Vote in the comments:', W / 2, 520 + (1 - p1) * 30, { size: 82, weight: 800, align: 'center', alpha: p1 });
      const ts = 150, gap = 30, row = letters.length * ts + (letters.length - 1) * gap;
      letters.forEach((L, i) => {
        const beat = Math.max(0, 1 - Math.abs(((lt * 2.2) % 5) - i) * 1.6);
        c.save();
        c.globalAlpha = p2;
        tile(c, (W - row) / 2 + i * (ts + gap), 600 + (1 - p2) * 30, ts, L, { k: 1 + beat * 0.08, glow: beat });
        c.restore();
      });
      text(c, 'A, B, C, D or E', W / 2, 880, { size: 60, weight: 700, align: 'center', col: ACCENT, alpha: p2 });
      c.save();
      c.globalAlpha = p3;
      mark(c, W / 2, 1150, 150, T);
      c.restore();
      wordmark(c, W / 2, 1345, 86, p3);
      text(c, 'CONVOY DEFENCE · COMBAT INFORMATION CENTRE', W / 2, 1405, { size: 22, weight: 700, font: MONO, col: ACCENT, align: 'center', spacing: 6, alpha: p3 * 0.85 });
    } else {
      text(c, 'Vote in the comments:', W / 2, 250 + (1 - p1) * 30, { size: 84, weight: 800, align: 'center', alpha: p1 });
      const ts = 150, gap = 34, row = letters.length * ts + (letters.length - 1) * gap;
      letters.forEach((L, i) => {
        const beat = Math.max(0, 1 - Math.abs(((lt * 2.2) % 5) - i) * 1.6);
        c.save();
        c.globalAlpha = p2;
        tile(c, (W - row) / 2 + i * (ts + gap), 310 + (1 - p2) * 30, ts, L, { k: 1 + beat * 0.08, glow: beat });
        c.restore();
      });
      text(c, 'A, B, C, D or E', W / 2, 560, { size: 56, weight: 700, align: 'center', col: ACCENT, alpha: p2 });
      c.save();
      c.globalAlpha = p3;
      mark(c, W / 2 - 470, 790, 120, T);
      c.restore();
      wordmark(c, W / 2 + 60, 822, 92, p3);
      text(c, 'CONVOY DEFENCE · COMBAT INFORMATION CENTRE', W / 2 + 60, 885, { size: 24, weight: 700, font: MONO, col: ACCENT, align: 'center', spacing: 6, alpha: p3 * 0.85 });
    }
  }

  // --- The frame -----------------------------------------------------------------------

  async function frame(T) {
    const c = C.cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = BG;
    c.fillRect(0, 0, W, H);
    const beat = cfg.beats.find((b) => T >= b.start && T < b.start + b.len) ?? cfg.beats[cfg.beats.length - 1];
    const lt = T - beat.start;
    if (beat.kind === 'hook') await hook(c, lt, beat.len);
    else if (beat.kind === 'option') await option(c, beat, lt, beat.len);
    else if (beat.kind === 'lineup') lineup(c, lt);
    else endCard(c, lt, T);
    // A quick flash on each cut, and a fade in at the very start.
    if (beat.start > 0 && lt < 0.16) {
      c.fillStyle = `rgba(200,245,255,${(0.32 * (1 - lt / 0.16)).toFixed(3)})`;
      c.fillRect(0, 0, W, H);
    }
    if (T < 0.2) {
      c.fillStyle = `rgba(5,11,17,${(1 - T / 0.2).toFixed(3)})`;
      c.fillRect(0, 0, W, H);
    }
  }

  window.COMPOSE = {
    setup(config) {
      cfg = config;
      W = config.W;
      H = config.H;
      V = H > W;
      C.cv = document.getElementById('c');
      C.cv.width = W;
      C.cv.height = H;
    },
    frame,
  };
})();
