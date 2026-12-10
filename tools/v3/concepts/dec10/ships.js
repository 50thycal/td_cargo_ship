// Concept round 2026-12-10 (dec10): the player's ship as a gunship, how it
// fires, how a weapon pickup changes it, the ammo and healing animations.
// Browser script, no imports (like dec9/carriers.js): it sets window.D10.
// Units are the world's: the player's ship sits in CARRIER's hit area, an
// ellipse of half length 86 by half beam 22, bow to the right (+x), port up
// (-y), so every hull here stays inside today's footprint.
(() => {
  const TAU = Math.PI * 2;
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const rnd = (i, s) => {
    const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const poly = (c, p, mirror = false) => {
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    if (mirror) for (let i = p.length - 2; i >= 0; i -= 2) c.lineTo(p[i], -p[i + 1]);
    c.closePath();
  };
  const fillPoly = (c, p, col, mirror = false) => {
    c.fillStyle = col;
    c.beginPath();
    poly(c, p, mirror);
    c.fill();
  };
  const dot = (c, x, y, r, col) => {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  };
  const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

  /** The game's weapon colours (src/v3/ui/icons.ts ICON_COLOR). */
  const WCOL = { flak: '#fb923c', railgun: '#f472b6', tesla: '#a5b4fc', seeker: '#a3e635', overdrive: '#facc15' };
  const CYAN = '#7fe9ff';

  // --- Hulls -------------------------------------------------------------------

  /** A warship's hull from above: a pointed bow, straight sides, a rounded
   *  transom. */
  function hullPath(c, { bow = 88, stern = -84, B = 17, bowStart = 30, sternStart = -62, transom = 0.45 }) {
    c.moveTo(bow, 0);
    c.bezierCurveTo(bow - 18, -B * 0.32, bowStart + 14, -B, bowStart, -B);
    c.lineTo(sternStart, -B);
    c.bezierCurveTo(stern + 6, -B, stern, -B * 0.75, stern, -B * transom);
    c.lineTo(stern, B * transom);
    c.bezierCurveTo(stern, B * 0.75, stern + 6, B, sternStart, B);
    c.lineTo(bowStart, B);
    c.bezierCurveTo(bowStart + 14, B, bow - 18, B * 0.32, bow, 0);
    c.closePath();
  }

  function hullBase(c, h, { hull = '#56606a', deck = '#8f7353', edge = '#8a96a1', planks = true, deckInset = 2.2 }) {
    // Shadow on the water.
    c.save();
    c.translate(1.8, 2.8);
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath();
    hullPath(c, h);
    c.fill();
    c.restore();
    c.fillStyle = hull;
    c.beginPath();
    hullPath(c, h);
    c.fill();
    // The deck, inset from the side plating.
    const d = { ...h, B: h.B - deckInset, bow: h.bow - deckInset * 1.6, stern: h.stern + deckInset * 0.8, sternStart: h.sternStart + 1 };
    c.fillStyle = deck;
    c.beginPath();
    hullPath(c, d);
    c.fill();
    if (planks) {
      c.save();
      c.clip();
      c.strokeStyle = 'rgba(0,0,0,0.13)';
      c.lineWidth = 0.35;
      c.beginPath();
      for (let y = -h.B; y < h.B; y += 1.6) {
        c.moveTo(h.stern, y);
        c.lineTo(h.bow, y);
      }
      c.stroke();
      c.strokeStyle = 'rgba(0,0,0,0.07)';
      c.beginPath();
      for (let i = 0; i < 70; i++) {
        const x = lerp(h.stern, h.bow, rnd(i, 3));
        const y = -h.B + Math.floor(rnd(i, 4) * (2 * h.B / 1.6)) * 1.6;
        c.moveTo(x, y);
        c.lineTo(x, y + 1.6);
      }
      c.stroke();
      c.restore();
    }
    c.strokeStyle = edge;
    c.lineWidth = 0.9;
    c.beginPath();
    hullPath(c, h);
    c.stroke();
  }

  function block(c, x0, y0, x1, y1, col, { top, chamfer = 1.5, line = 'rgba(15,20,25,0.7)' } = {}) {
    const k = chamfer;
    fillPoly(c, [x0 + k, y0, x1 - k, y0, x1, y0 + k, x1, y1 - k, x1 - k, y1, x0 + k, y1, x0, y1 - k, x0, y0 + k], col);
    c.strokeStyle = line;
    c.lineWidth = 0.5;
    c.stroke();
    // Light from the upper left: a bright edge up top, shade below.
    c.fillStyle = 'rgba(255,255,255,0.14)';
    c.fillRect(x0 + k, y0, x1 - x0 - 2 * k, 0.8);
    c.fillStyle = 'rgba(0,0,0,0.16)';
    c.fillRect(x0 + k, y1 - 1, x1 - x0 - 2 * k, 1);
    if (top) block(c, ...top.box, top.col, { chamfer: top.chamfer ?? 1, line });
  }

  function funnel(c, x, y, rx, ry, col = '#454e57') {
    dot(c, x + 1.2, y + 1.8, 0, 'transparent');
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath();
    c.ellipse(x + 1.5, y + 2.2, rx, ry, 0, 0, TAU);
    c.fill();
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(15,20,25,0.8)';
    c.lineWidth = 0.5;
    c.stroke();
    c.fillStyle = '#15191d';
    c.beginPath();
    c.ellipse(x, y, rx * 0.68, ry * 0.62, 0, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.18)';
    c.lineWidth = 0.4;
    c.beginPath();
    c.ellipse(x, y, rx * 0.88, ry * 0.85, 0, Math.PI, TAU * 0.9);
    c.stroke();
  }

  // --- Mounts ------------------------------------------------------------------

  /** A gun turret from above, turned to `a`: the barbette ring on the deck,
   *  the barrels (each can recoil, 0..1), the gunhouse with its flat face,
   *  rounded back and rangefinder ears. o.glow tints the roof and muzzles. */
  function turret(c, x, y, a, o) {
    const { r, n = 3, len = r * 2.0, bw = r * 0.2, col = '#6c7782', roof = '#86919c', recoil = [], glow = null, ears = true, dark = '#262d34' } = o;
    c.save();
    c.translate(x, y);
    dot(c, 0.6, 1, r * 1.12, 'rgba(0,0,0,0.35)');
    dot(c, 0, 0, r * 1.1, '#3a434c');
    c.rotate(a);
    const gap = n > 1 ? Math.min(bw * 1.9, (r * 1.3) / (n - 1)) : 0;
    for (let i = 0; i < n; i++) {
      const yy = (i - (n - 1) / 2) * gap;
      const k = recoil[i] || 0;
      const x0 = r * 0.4 - k * len * 0.28;
      c.fillStyle = dark;
      c.fillRect(x0, yy - bw / 2, len, bw);
      c.fillStyle = 'rgba(255,255,255,0.18)';
      c.fillRect(x0, yy - bw / 2, len, bw * 0.3);
      c.fillStyle = glow ?? '#1a1f24';
      c.fillRect(x0 + len - bw * 1.1, yy - bw * 0.62, bw * 1.1, bw * 1.24);
    }
    // The gunhouse.
    const f = r * 0.78;
    c.beginPath();
    c.moveTo(f, -r * 0.78);
    c.lineTo(f, r * 0.78);
    c.lineTo(-r * 0.35, r * 0.95);
    c.quadraticCurveTo(-r * 1.12, r * 0.92, -r * 1.12, 0);
    c.quadraticCurveTo(-r * 1.12, -r * 0.92, -r * 0.35, -r * 0.95);
    c.closePath();
    c.fillStyle = col;
    c.fill();
    c.strokeStyle = 'rgba(12,16,20,0.85)';
    c.lineWidth = Math.max(0.5, r * 0.07);
    c.stroke();
    c.beginPath();
    c.moveTo(f - r * 0.18, -r * 0.55);
    c.lineTo(f - r * 0.18, r * 0.55);
    c.lineTo(-r * 0.3, r * 0.66);
    c.quadraticCurveTo(-r * 0.85, r * 0.62, -r * 0.85, 0);
    c.quadraticCurveTo(-r * 0.85, -r * 0.62, -r * 0.3, -r * 0.66);
    c.closePath();
    c.fillStyle = glow ? mix(roof, glow, 0.55) : roof;
    c.fill();
    if (ears) {
      c.fillStyle = col;
      c.fillRect(-r * 0.55, -r * 1.12, r * 0.5, r * 0.3);
      c.fillRect(-r * 0.55, r * 0.82, r * 0.5, r * 0.3);
      c.strokeStyle = 'rgba(12,16,20,0.7)';
      c.lineWidth = 0.35;
      c.strokeRect(-r * 0.55, -r * 1.12, r * 0.5, r * 0.3);
      c.strokeRect(-r * 0.55, r * 0.82, r * 0.5, r * 0.3);
    }
    // Hatches on the roof.
    dot(c, -r * 0.5, -r * 0.3, r * 0.13, 'rgba(15,20,25,0.5)');
    dot(c, -r * 0.5, r * 0.3, r * 0.13, 'rgba(15,20,25,0.5)');
    c.restore();
  }

  function mix(a, b, k) {
    const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const [x, y] = [p(a), p(b)];
    return '#' + x.map((v, i) => Math.round(lerp(v, y[i], k)).toString(16).padStart(2, '0')).join('');
  }

  /** The Mk 45 5-inch gun: a faceted, stealthy gunhouse and one long barrel. */
  function mk45(c, x, y, a, { r = 4.6, recoil = 0, glow = null, col = '#7c8792' } = {}) {
    c.save();
    c.translate(x, y);
    dot(c, 0, 0, r * 1.05, '#3a434c');
    c.rotate(a);
    const len = r * 2.6;
    const x0 = r * 0.3 - recoil * len * 0.25;
    c.fillStyle = '#262d34';
    c.fillRect(x0, -r * 0.13, len, r * 0.26);
    c.fillStyle = glow ?? '#1a1f24';
    c.fillRect(x0 + len - r * 0.3, -r * 0.18, r * 0.3, r * 0.36);
    fillPoly(c, [r * 0.95, -r * 0.4, r * 0.95, r * 0.4, -r * 0.2, r * 0.85, -r * 1, r * 0.6, -r * 1, -r * 0.6, -r * 0.2, -r * 0.85], col);
    c.strokeStyle = 'rgba(12,16,20,0.85)';
    c.lineWidth = 0.45;
    c.stroke();
    fillPoly(c, [r * 0.7, -r * 0.25, r * 0.7, 0, -r * 0.7, 0, -r * 0.7, -r * 0.4, -r * 0.2, -r * 0.6], glow ? mix('#a0aab4', glow, 0.5) : '#a0aab4');
    c.restore();
  }

  /** A Phalanx CIWS: the white radome on its mount. */
  function ciws(c, x, y, a = -Math.PI / 2) {
    c.save();
    c.translate(x, y);
    dot(c, 0.4, 0.7, 2.6, 'rgba(0,0,0,0.3)');
    dot(c, 0, 0, 2.5, '#59636d');
    c.rotate(a);
    c.fillStyle = '#2a3036';
    c.fillRect(1, -0.45, 3.4, 0.9);
    c.fillStyle = '#eef1f3';
    c.beginPath();
    c.ellipse(-0.4, 0, 1.9, 1.6, 0, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(12,16,20,0.6)';
    c.lineWidth = 0.3;
    c.stroke();
    c.restore();
  }

  /** A grid of VLS cells; `open` lists the cells whose hatch is up. */
  function vls(c, x, y, cols, rows, { cell = 2.3, open = [], glow = null } = {}) {
    const w = cols * cell, h = rows * cell;
    c.fillStyle = '#2d343b';
    c.fillRect(x - w / 2 - 0.6, y - h / 2 - 0.6, w + 1.2, h + 1.2);
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const cx = x - w / 2 + i * cell, cy = y - h / 2 + j * cell;
        const isOpen = open.includes(i * rows + j);
        c.fillStyle = isOpen ? '#0c0f12' : glow ? mix('#58626c', glow, 0.35) : '#58626c';
        c.fillRect(cx + 0.25, cy + 0.25, cell - 0.5, cell - 0.5);
        if (isOpen) {
          c.fillStyle = glow ?? '#ffcf7a';
          c.globalAlpha = 0.55;
          c.fillRect(cx + 0.7, cy + 0.7, cell - 1.4, cell - 1.4);
          c.globalAlpha = 1;
          // The hatch flipped up, foreshortened.
          c.fillStyle = '#8e99a3';
          c.fillRect(cx + 0.25, cy - 0.7, cell - 0.5, 0.7);
        }
      }
  }

  // --- Weapon mounts (a weapon pickup's look) ----------------------------------

  /** Flak: a quad 40 mm mount, four short barrels, an open tub. */
  function quadAA(c, x, y, a, { r = 6, recoil = 0, col = WCOL.flak } = {}) {
    c.save();
    c.translate(x, y);
    dot(c, 0.6, 1, r * 1.1, 'rgba(0,0,0,0.35)');
    dot(c, 0, 0, r * 1.05, '#3a434c');
    dot(c, 0, 0, r * 0.95, '#59636d');
    dot(c, 0, 0, r * 0.75, '#2c3339');
    c.rotate(a);
    for (const yy of [-0.6, -0.22, 0.22, 0.6]) {
      const x0 = r * 0.1 - recoil * r * 0.4;
      c.fillStyle = '#20262b';
      c.fillRect(x0, yy * r - r * 0.09, r * 1.55, r * 0.18);
      c.fillStyle = col;
      c.fillRect(x0 + r * 1.3, yy * r - r * 0.12, r * 0.3, r * 0.24);
    }
    fillPoly(c, [r * 0.35, -r * 0.75, r * 0.35, r * 0.75, -r * 0.55, r * 0.55, -r * 0.55, -r * 0.55], '#6f7a85');
    c.strokeStyle = 'rgba(12,16,20,0.8)';
    c.lineWidth = 0.4;
    c.stroke();
    c.fillStyle = col;
    c.fillRect(-r * 0.5, -r * 0.12, r * 0.8, r * 0.24);
    c.restore();
  }

  /** Railgun: two long rails on the turret, coils glowing pink between them. */
  function railMount(c, x, y, a, { r = 8, recoil = 0, col = WCOL.railgun, t = 0 } = {}) {
    c.save();
    c.translate(x, y);
    dot(c, 0.6, 1, r * 1.12, 'rgba(0,0,0,0.35)');
    dot(c, 0, 0, r * 1.1, '#3a434c');
    c.rotate(a);
    const len = r * 3.4;
    const x0 = r * 0.2 - recoil * r * 0.5;
    for (const s of [-1, 1]) {
      c.fillStyle = '#2a3138';
      c.fillRect(x0, s * r * 0.32 - r * 0.12, len, r * 0.24);
      c.fillStyle = '#8f9aa5';
      c.fillRect(x0, s * r * 0.32 - r * 0.12, len, r * 0.07);
    }
    // The bore glow between the rails, brightening along the barrel.
    const g = c.createLinearGradient(x0, 0, x0 + len, 0);
    g.addColorStop(0, col + '30');
    g.addColorStop(1, col);
    c.fillStyle = g;
    c.fillRect(x0, -r * 0.2, len, r * 0.4);
    for (let i = 1; i < 6; i++) {
      c.fillStyle = '#1b2126';
      c.fillRect(x0 + (len * i) / 6.2, -r * 0.48, r * 0.22, r * 0.96);
    }
    const f = r * 0.7;
    fillPoly(c, [f, -r * 0.7, f, r * 0.7, -r * 0.4, r * 0.95, -r * 1.1, r * 0.5, -r * 1.1, -r * 0.5, -r * 0.4, -r * 0.95], '#4e5862');
    c.strokeStyle = 'rgba(12,16,20,0.85)';
    c.lineWidth = 0.6;
    c.stroke();
    fillPoly(c, [f - 1, -r * 0.3, f - 1, r * 0.3, -r * 0.8, r * 0.3, -r * 0.8, -r * 0.3], col);
    c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 12);
    dot(c, -r * 0.25, 0, r * 0.18, '#fff');
    c.globalAlpha = 1;
    c.restore();
  }

  /** Tesla: a coil mast on the turret ring, rings stacked up to a bright ball,
   *  sparks crawling between them. */
  function coilMast(c, x, y, { r = 7, col = WCOL.tesla, t = 0, seed = 1 } = {}) {
    c.save();
    c.translate(x, y);
    dot(c, 0.8, 1.2, r * 1.12, 'rgba(0,0,0,0.35)');
    dot(c, 0, 0, r * 1.1, '#3a434c');
    dot(c, 0, 0, r * 0.95, '#5a646e');
    // Seen from above, the rings stack inwards towards the ball (a slight
    // lean so the mast reads as tall).
    for (let i = 0; i < 4; i++) {
      const k = 1 - i * 0.2;
      c.strokeStyle = i % 2 ? '#c08a4a' : '#d9a35c';
      c.lineWidth = r * 0.16;
      c.beginPath();
      c.arc(-i * 0.5, -i * 0.7, r * 0.78 * k, 0, TAU);
      c.stroke();
    }
    const bx = -2.2, by = -3;
    const halo = c.createRadialGradient(bx, by, 0, bx, by, r * 1.6);
    halo.addColorStop(0, col + 'cc');
    halo.addColorStop(1, col + '00');
    c.fillStyle = halo;
    c.beginPath();
    c.arc(bx, by, r * 1.6, 0, TAU);
    c.fill();
    dot(c, bx, by, r * 0.42, '#eef0ff');
    // Sparks.
    c.strokeStyle = '#eef0ff';
    c.lineWidth = 0.45;
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = rnd(i + Math.floor(t * 14), seed) * TAU;
      let px = bx, py = by;
      c.moveTo(px, py);
      for (let s = 1; s <= 3; s++) {
        px = bx + Math.cos(a + (rnd(i, s + seed) - 0.5) * 0.8) * r * 0.45 * s;
        py = by + Math.sin(a + (rnd(i, s + seed) - 0.5) * 0.8) * r * 0.45 * s;
        c.lineTo(px, py);
      }
    }
    c.stroke();
    c.restore();
  }

  // --- The ships ------------------------------------------------------------------

  /** Each ship: its hull, its mounts (x, y, kind, r, rest angle) in the
   *  order they fire, and paint() for everything that does not turn. */
  const SHIPS = {};

  // (b) The battleship: Iowa-like, three triple 16-inch turrets (two
  // forward, one aft), the tower, two funnels, five-inch mounts either side.
  SHIPS.bb = {
    name: 'Battleship',
    hull: { bow: 88, stern: -84, B: 17, bowStart: 26, sternStart: -60 },
    mounts: [
      { x: 61, y: 0, kind: 'triple', r: 7.2, rest: 0 },
      { x: 44, y: 0, kind: 'triple', r: 8, rest: 0, raised: true },
      { x: -52, y: 0, kind: 'triple', r: 8, rest: Math.PI },
    ],
    paint(c) {
      hullBase(c, this.hull, { hull: '#56606a', deck: '#8c7050' });
      // The breakwater and the anchors on the forecastle.
      c.strokeStyle = '#4f5962';
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(70, -9);
      c.lineTo(74, 0);
      c.lineTo(70, 9);
      c.stroke();
      dot(c, 80, -3, 0.9, '#2b3137');
      dot(c, 80, 3, 0.9, '#2b3137');
      // The superstructure.
      block(c, -40, -9.5, 30, 9.5, '#6f7a85', { chamfer: 3 });
      for (const [x, s] of [[22, -1], [8, -1], [-8, -1], [-24, -1], [22, 1], [8, 1], [-8, 1], [-24, 1]])
        turret(c, x, s * 12.2, s * -Math.PI / 2 + (x > 0 ? 0.5 * -s : -0.5 * -s) * -1, { r: 2.6, n: 2, len: 4, bw: 0.7, ears: false, col: '#78838e', roof: '#909ba6' });
      block(c, 12, -6.5, 32, 6.5, '#7d8893', { chamfer: 2.5, top: { box: [16, -4.5, 29, 4.5], col: '#929da8' } });
      dot(c, 32, 0, 3.6, '#6b7681');
      dot(c, 32, 0, 2.5, '#848f9a');
      // Bridge windows facing forward.
      c.fillStyle = '#1b2530';
      c.fillRect(29, -3.8, 0.9, 7.6);
      // The fire-control director on top.
      dot(c, 23, 0, 2.6, '#a6b0ba');
      c.fillStyle = '#39424b';
      c.fillRect(21.5, -3.6, 1.2, 7.2);
      funnel(c, 4, 0, 5.2, 4.2);
      funnel(c, -15, 0, 5, 4);
      // The mast between the funnels.
      c.strokeStyle = '#2b3137';
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(-5.5, -6.5);
      c.lineTo(-5.5, 6.5);
      c.stroke();
      dot(c, -5.5, 0, 1.4, '#a6b0ba');
      block(c, -36, -6, -26, 6, '#7d8893', { chamfer: 2 });
      dot(c, -31, 0, 2.3, '#a6b0ba');
      // The aircraft crane on the fantail.
      c.strokeStyle = '#3a434c';
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(-78, 0);
      c.lineTo(-70, -5);
      c.stroke();
    },
  };

  // (c) The missile cruiser: Ticonderoga-like, a 5-inch gun at each end,
  // two VLS blocks, the boxy superstructure with its radar faces, CIWS.
  SHIPS.cg = {
    name: 'Cruiser',
    hull: { bow: 88, stern: -84, B: 14, bowStart: 18, sternStart: -66, transom: 0.7 },
    mounts: [
      { x: 68, y: 0, kind: 'mk45', r: 5.8, rest: 0 },
      { x: 48, y: 0, kind: 'vls', cols: 6, rows: 4, cell: 2.4 },
      { x: -71, y: 0, kind: 'mk45', r: 5.6, rest: Math.PI },
      { x: -54, y: 0, kind: 'vls', cols: 6, rows: 4, cell: 2.4 },
    ],
    paint(c) {
      hullBase(c, this.hull, { hull: '#5a646e', deck: '#666f78', planks: false, deckInset: 1.6 });
      // Non-skid patches.
      c.fillStyle = 'rgba(0,0,0,0.07)';
      for (let i = 0; i < 14; i++) c.fillRect(-80 + i * 12, -10, 6, 20);
      // Forward superstructure, its radar faces on the corners.
      block(c, 2, -9.5, 34, 9.5, '#8c97a1', { chamfer: 3.5 });
      for (const [x, y, a] of [[33, -7.5, -0.6], [33, 7.5, 0.6], [4, -9.8, -1.57], [4, 9.8, 1.57]]) {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        c.fillStyle = '#2a323a';
        c.fillRect(-1.2, -4, 2.2, 8);
        c.strokeStyle = 'rgba(150,170,190,0.5)';
        c.lineWidth = 0.3;
        c.strokeRect(-1.2, -4, 2.2, 8);
        c.restore();
      }
      block(c, 14, -6, 32, 6, '#a3adb7', { chamfer: 2.5 });
      c.fillStyle = '#1b2530';
      c.fillRect(30.5, -4.5, 0.9, 9);
      // The mast and its yards.
      c.strokeStyle = '#2a3036';
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(20, -7);
      c.lineTo(20, 7);
      c.moveTo(16, 0);
      c.lineTo(24, 0);
      c.stroke();
      dot(c, 20, 0, 1.6, '#e9edf0');
      // The stacks.
      for (const x of [-2, -20]) {
        block(c, x - 5, -5, x + 5, 5, '#7a858f', { chamfer: 1.5 });
        c.fillStyle = '#15191d';
        for (const s of [-1, 1]) c.fillRect(x - 3.5, s * 2.4 - 1.4, 7, 2.8);
      }
      // Aft superstructure and its radar faces, the hangar.
      block(c, -42, -9, -26, 9, '#8c97a1', { chamfer: 3 });
      for (const [x, y, a] of [[-42, -6.5, 0.6], [-42, 6.5, -0.6]]) {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        c.fillStyle = '#2a323a';
        c.fillRect(-1, -3.8, 2.2, 7.6);
        c.restore();
      }
      // Hull number on the bow.
      c.save();
      c.translate(80, 0);
      c.rotate(Math.PI / 2);
      c.fillStyle = 'rgba(255,255,255,0.7)';
      c.font = 'bold 5px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('52', 0, 0);
      c.restore();
      ciws(c, 37, -6.5);
      ciws(c, -44, 7.5, Math.PI / 2);
      // Harpoon canisters on the fantail.
      c.fillStyle = '#3d464f';
      for (const s of [-1, 1]) c.fillRect(-64, s * 8 - 1.5, 6, 3);
    },
  };

  // (d) The battlecarrier: two triple turrets forward of a bridge tower,
  // a flight deck aft with jets on it.
  SHIPS.bc = {
    name: 'Battlecarrier',
    hull: { bow: 88, stern: -84, B: 18, bowStart: 28, sternStart: -70, transom: 0.8 },
    mounts: [
      { x: 64, y: 0, kind: 'triple', r: 7.2, rest: 0 },
      { x: 47, y: 0, kind: 'triple', r: 8, rest: 0, raised: true },
    ],
    paint(c) {
      hullBase(c, this.hull, { hull: '#56606a', deck: '#8c7050' });
      dot(c, 80, -3, 0.9, '#2b3137');
      dot(c, 80, 3, 0.9, '#2b3137');
      // The flight deck aft: square, overhanging the hull a touch.
      const D = [24, -20, 28, -16, 28, 13, 22, 19, -84, 19, -86, 16, -86, -16, -84, -20];
      c.save();
      c.translate(1.6, 2.6);
      fillPoly(c, D, 'rgba(0,0,0,0.3)');
      c.restore();
      fillPoly(c, D, '#59636e');
      c.strokeStyle = '#2b333b';
      c.lineWidth = 1.6;
      c.stroke();
      c.save();
      c.beginPath();
      poly(c, D);
      c.clip();
      c.fillStyle = 'rgba(0,0,0,0.12)';
      c.fillRect(-86, -8, 114, 15);
      c.strokeStyle = 'rgba(255,255,255,0.6)';
      c.lineWidth = 0.7;
      c.beginPath();
      c.moveTo(-84, -8);
      c.lineTo(20, -8);
      c.moveTo(-84, 7);
      c.lineTo(20, 7);
      c.stroke();
      c.strokeStyle = 'rgba(240,200,70,0.8)';
      c.setLineDash([4, 3]);
      c.beginPath();
      c.moveTo(-82, -0.5);
      c.lineTo(18, -0.5);
      c.stroke();
      c.setLineDash([]);
      c.strokeStyle = 'rgba(20,24,28,0.55)';
      c.lineWidth = 0.5;
      for (const x of [-66, -62, -58]) {
        c.beginPath();
        c.moveTo(x, -7);
        c.lineTo(x, 6);
        c.stroke();
      }
      c.fillStyle = 'rgba(255,255,255,0.7)';
      c.save();
      c.translate(-76, -0.5);
      c.rotate(Math.PI / 2);
      c.font = 'bold 7px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('01', 0, 0);
      c.restore();
      c.restore();
      for (const [jx, jy] of [[-10, 13.5], [-20, 13.5], [-30, 13.5], [-44, -14], [-54, -14]]) jet(c, jx, jy, jy > 0 ? -2.4 : 2.4);
      helo(c, 8, -13, '#8e979f');
      c.strokeStyle = '#8a96a1';
      c.lineWidth = 0.9;
      c.beginPath();
      poly(c, D);
      c.stroke();
      // The bridge tower and funnel between the guns and the deck.
      block(c, 22, -8, 36, 8, '#7d8893', { chamfer: 3, top: { box: [26, -5, 34, 5], col: '#939eaa' } });
      c.fillStyle = '#1b2530';
      c.fillRect(33.6, -3.8, 0.9, 7.6);
      dot(c, 29, 0, 2.2, '#a6b0ba');
      funnel(c, 16, 9, 4, 3.4);
      ciws(c, 26, -14);
      ciws(c, -84, 14, Math.PI);
    },
  };

  // (e) The arcade flagship: chunky, outlined, three big twin turrets and a
  // cyan trim, more toy than warship, built to read at phone size.
  SHIPS.ar = {
    name: 'Flagship',
    hull: { bow: 90, stern: -84, B: 19, bowStart: 20, sternStart: -66, transom: 0.6 },
    mounts: [
      { x: 58, y: 0, kind: 'twin', r: 9.5, rest: 0, toy: true },
      { x: 24, y: 0, kind: 'twin', r: 10.5, rest: 0, toy: true, raised: true },
      { x: -50, y: 0, kind: 'twin', r: 9.5, rest: Math.PI, toy: true },
    ],
    paint(c) {
      const h = this.hull;
      c.save();
      c.translate(2, 3);
      c.fillStyle = 'rgba(0,0,0,0.32)';
      c.beginPath();
      hullPath(c, h);
      c.fill();
      c.restore();
      c.fillStyle = '#34495a';
      c.beginPath();
      hullPath(c, h);
      c.fill();
      c.fillStyle = '#5c7a8f';
      c.beginPath();
      hullPath(c, { ...h, B: h.B - 3.2, bow: h.bow - 6, stern: h.stern + 3 });
      c.fill();
      // The cyan trim round the deck edge, glowing.
      c.save();
      c.shadowColor = '#5fe1ff';
      c.shadowBlur = 4;
      c.strokeStyle = '#5fe1ff';
      c.lineWidth = 1.1;
      c.beginPath();
      hullPath(c, { ...h, B: h.B - 1.6, bow: h.bow - 3, stern: h.stern + 1.5 });
      c.stroke();
      c.restore();
      // Deck panels.
      c.strokeStyle = 'rgba(10,20,30,0.25)';
      c.lineWidth = 0.6;
      c.beginPath();
      for (const x of [-70, -30, -10, 40, 74]) {
        c.moveTo(x, -14);
        c.lineTo(x, 14);
      }
      c.stroke();
      // The command tower behind the middle turret: a chevron with a lit
      // window band.
      fillPoly(c, [10, -10, 2, -12, -26, -12, -32, -7, -32, 7, -26, 12, 2, 12, 10, 10], '#7f9cb0');
      c.strokeStyle = '#0f1a22';
      c.lineWidth = 1.1;
      c.stroke();
      fillPoly(c, [4, -7, -22, -8, -26, -4, -26, 4, -22, 8, 4, 7], '#a9c2d3');
      c.stroke();
      c.fillStyle = '#5fe1ff';
      c.fillRect(1.5, -5.5, 1.6, 11);
      // Two raked stacks.
      for (const s of [-1, 1]) {
        fillPoly(c, [-12, s * 2, -12, s * 5.5, -22, s * 5.5, -20, s * 2], '#22303b');
        c.strokeStyle = '#0f1a22';
        c.lineWidth = 0.8;
        c.stroke();
      }
      c.strokeStyle = '#0f1a22';
      c.lineWidth = 1.6;
      c.beginPath();
      hullPath(c, h);
      c.stroke();
      // Chevrons on the bow.
      c.strokeStyle = 'rgba(255,255,255,0.55)';
      c.lineWidth = 1;
      c.beginPath();
      for (const x of [76, 70]) {
        c.moveTo(x - 4, -5);
        c.lineTo(x, 0);
        c.lineTo(x - 4, 5);
      }
      c.stroke();
    },
  };

  // (a) Today's carrier with guns: as USS Lexington (1927) carried them,
  // twin 8-inch turrets in line with the island, fore and aft of it, and
  // CIWS at the bow and stern corners.
  SHIPS.cv = {
    name: 'Carrier, armed',
    hull: null,
    mounts: [
      { x: 20, y: 12, kind: 'twin', r: 5.4, rest: 0, sponson: true },
      { x: -34, y: 12.5, kind: 'twin', r: 5.4, rest: Math.PI, sponson: true },
      { x: 34, y: 11.2, kind: 'twin', r: 5.4, rest: 0, sponson: true },
      { x: -48, y: 12.8, kind: 'twin', r: 5.4, rest: Math.PI, sponson: true },
    ],
    paint(c) {
      if (window.paintCarrierLook) window.paintCarrierLook(c, 'free-cvn');
      for (const m of this.mounts) {
        dot(c, m.x, m.y, m.r * 1.5, '#4c555e');
        c.strokeStyle = 'rgba(240,200,70,0.8)';
        c.lineWidth = 0.5;
        c.setLineDash([1.2, 1]);
        c.beginPath();
        c.arc(m.x, m.y, m.r * 1.5, 0, TAU);
        c.stroke();
        c.setLineDash([]);
      }
      ciws(c, 86, -9);
      ciws(c, 70, 10, 0.3);
      ciws(c, -82, -15, Math.PI);
    },
  };

  /** Today's carrier as the game draws it (for the Today pictures). */
  SHIPS.today = { name: 'Today', hull: null, mounts: [], paint(c) { if (window.paintCarrierLook) window.paintCarrierLook(c, 'free-cvn'); } };

  function jet(c, x, y, a, fill = '#8e979f') {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(1.2, 1.2);
    c.fillStyle = fill;
    c.beginPath();
    poly(c, [5, 0, 3, -0.9, 0.5, -1.1, -0.6, -3.2, -2, -3.2, -2, -1.1, -3, -1.1, -4.3, -2.4, -5, -2.4, -4.7, -0.5], true);
    c.fill();
    c.strokeStyle = 'rgba(20,24,28,0.7)';
    c.lineWidth = 0.4;
    c.stroke();
    c.fillStyle = '#26323c';
    c.fillRect(1.6, -0.45, 1.8, 0.9);
    c.restore();
  }

  function helo(c, x, y, fill, { rotor = 0, k = 1, a = 0 } = {}) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(k, k);
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(0, 0, 2.8, 1.3, 0, 0, TAU);
    c.fill();
    c.fillRect(-7, -0.4, 5, 0.8);
    c.fillRect(-7.4, -1.4, 0.8, 2.8);
    c.fillStyle = '#26323c';
    c.fillRect(1, -0.7, 1.4, 1.4);
    if (rotor) {
      c.fillStyle = 'rgba(200,210,220,0.18)';
      c.beginPath();
      c.arc(0, 0, 6.5, 0, TAU);
      c.fill();
    }
    c.strokeStyle = 'rgba(20,24,28,0.65)';
    c.lineWidth = 0.6;
    c.beginPath();
    for (const b of [0, Math.PI / 2]) {
      const q = b + rotor;
      c.moveTo(-Math.cos(q) * 6, -Math.sin(q) * 6);
      c.lineTo(Math.cos(q) * 6, Math.sin(q) * 6);
    }
    c.stroke();
    c.restore();
  }

  // --- Aiming and firing ---------------------------------------------------------

  /** Where each mount points: at the aim point (world), slewed `slew` of the
   *  way from its rest angle (1 = on target). */
  function mountAngles(ship, cx, cy, st) {
    return ship.mounts.map((m, i) => {
      if (st.angles && st.angles[i] != null) return st.angles[i];
      if (!st.aim) return m.rest ?? 0;
      const want = Math.atan2(st.aim.y - (cy + m.y), st.aim.x - (cx + m.x));
      const s = st.slew == null ? 1 : Array.isArray(st.slew) ? st.slew[i] : st.slew;
      return m.rest + angDiff(m.rest, want) * s;
    });
  }

  /** A mount's muzzle in world units (the tip of its barrel `b`). */
  function muzzle(ship, i, cx, cy, a, b = null) {
    const m = ship.mounts[i];
    if (m.kind === 'vls') return { x: cx + m.x, y: cy + m.y };
    const n = m.kind === 'triple' ? 3 : m.kind === 'twin' ? 2 : 1;
    const len = m.kind === 'mk45' ? m.r * 2.9 : m.r * 2.4;
    const gap = n > 1 ? Math.min(m.r * 0.2 * 1.9, (m.r * 1.3) / (n - 1)) : 0;
    const yy = b == null ? 0 : (b - (n - 1) / 2) * gap;
    return { x: cx + m.x + Math.cos(a) * len - Math.sin(a) * yy, y: cy + m.y + Math.sin(a) * len + Math.cos(a) * yy };
  }

  function drawMount(c, ship, m, i, a, st) {
    const fire = (st.fire || []).filter((f) => f.i === i);
    const rec = (b) => {
      const f = fire.find((f) => f.b == null || f.b === b);
      return f ? Math.max(0, 1 - f.k * 2.2) : 0;
    };
    const w = (st.mountWeapon && st.mountWeapon[i]) ?? null;
    const glow = st.glow ?? null;
    if (w === 'flak') return quadAA(c, m.x, m.y, a, { r: m.r * 0.85, recoil: rec(null) });
    if (w === 'railgun') return railMount(c, m.x, m.y, a, { r: m.r, recoil: rec(null), t: st.t || 0 });
    if (w === 'tesla') return coilMast(c, m.x, m.y, { r: m.r * 1.1, t: st.t || 0, seed: i + 1 });
    if (m.kind === 'vls') {
      const open = fire.length || w === 'seeker' ? [5, 6, 9, 10, 13, 14].slice(0, w === 'seeker' ? 6 : 2) : [];
      return vls(c, m.x, m.y, m.cols, m.rows, { cell: m.cell, open, glow: w === 'seeker' ? WCOL.seeker : glow });
    }
    if (w === 'seeker') {
      // A box launcher in place of the gun, its tubes lit lime.
      c.save();
      c.translate(m.x, m.y);
      dot(c, 0, 0, m.r * 1.1, '#3a434c');
      c.rotate(a);
      fillPoly(c, [m.r, -m.r * 0.8, m.r, m.r * 0.8, -m.r * 0.9, m.r * 0.8, -m.r * 0.9, -m.r * 0.8], '#56606a');
      c.strokeStyle = 'rgba(12,16,20,0.85)';
      c.lineWidth = 0.5;
      c.stroke();
      for (let j = 0; j < 4; j++) for (let k = 0; k < 2; k++) dot(c, m.r * 0.5 - k * m.r * 0.9, -m.r * 0.5 + j * m.r * 0.34, m.r * 0.14, WCOL.seeker);
      c.restore();
      return;
    }
    if (m.kind === 'mk45') return mk45(c, m.x, m.y, a, { r: m.r, recoil: rec(null), glow });
    if (m.toy) {
      // The arcade turret: bold outline, fat barrels, cyan muzzles.
      c.save();
      c.translate(m.x, m.y);
      dot(c, 1, 1.5, m.r * 1.1, 'rgba(0,0,0,0.35)');
      dot(c, 0, 0, m.r * 1.08, '#0f1a22');
      dot(c, 0, 0, m.r * 0.95, '#22303b');
      c.rotate(a);
      for (const s of [-1, 1]) {
        const k = rec(s < 0 ? 0 : 1);
        const x0 = m.r * 0.3 - k * m.r * 0.6;
        c.fillStyle = '#0f1a22';
        c.fillRect(x0 - 0.6, s * m.r * 0.32 - m.r * 0.18 - 0.6, m.r * 1.9 + 1.2, m.r * 0.36 + 1.2);
        c.fillStyle = '#4b6273';
        c.fillRect(x0, s * m.r * 0.32 - m.r * 0.18, m.r * 1.9, m.r * 0.36);
        c.fillStyle = glow ?? '#5fe1ff';
        c.fillRect(x0 + m.r * 1.6, s * m.r * 0.32 - m.r * 0.18, m.r * 0.3, m.r * 0.36);
      }
      c.beginPath();
      c.moveTo(m.r * 0.75, -m.r * 0.72);
      c.lineTo(m.r * 0.75, m.r * 0.72);
      c.quadraticCurveTo(-m.r * 1.05, m.r * 1.0, -m.r * 1.05, 0);
      c.quadraticCurveTo(-m.r * 1.05, -m.r * 1.0, m.r * 0.75, -m.r * 0.72);
      c.fillStyle = '#a9c2d3';
      c.fill();
      c.strokeStyle = '#0f1a22';
      c.lineWidth = 1.2;
      c.stroke();
      c.fillStyle = glow ? mix('#d3e3ee', glow, 0.6) : '#d3e3ee';
      c.beginPath();
      c.ellipse(-m.r * 0.15, -m.r * 0.2, m.r * 0.45, m.r * 0.3, 0, 0, TAU);
      c.fill();
      c.restore();
      return;
    }
    const n = m.kind === 'triple' ? 3 : 2;
    turret(c, m.x, m.y, a, { r: m.r, n, recoil: [rec(0), rec(1), rec(2)], glow, col: m.raised ? '#727d88' : '#6c7782', roof: m.raised ? '#8e99a4' : '#86919c' });
  }

  function muzzleFlash(c, x, y, a, k, { size = 1, col = '#ffd36b' } = {}) {
    if (k >= 1) return;
    const f = 1 - k;
    c.save();
    c.translate(x, y);
    c.rotate(a);
    // The smoke puff that lingers.
    c.fillStyle = `rgba(210,210,205,${(0.55 * f).toFixed(3)})`;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.arc(3 * size + k * 9 * size + i * 2.2 * size, (rnd(i, 7) - 0.5) * 5 * size * (0.5 + k), (2.6 + k * 4) * size, 0, TAU);
      c.fill();
    }
    if (k < 0.45) {
      const q = 1 - k / 0.45;
      const g = c.createRadialGradient(2 * size, 0, 0, 2 * size, 0, 9 * size);
      g.addColorStop(0, `rgba(255,255,235,${q})`);
      g.addColorStop(0.35, col);
      g.addColorStop(1, 'rgba(255,120,40,0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(5 * size, -4.5 * size * q);
      c.lineTo(12 * size * q + 3 * size, 0);
      c.lineTo(5 * size, 4.5 * size * q);
      c.closePath();
      c.fill();
      dot(c, 2 * size, 0, 3.4 * size * q, `rgba(255,250,220,${q})`);
    }
    c.restore();
    // The blast ring on the water.
    if (k < 0.7) {
      c.strokeStyle = `rgba(255,255,255,${(0.35 * (1 - k / 0.7)).toFixed(3)})`;
      c.lineWidth = 1;
      c.beginPath();
      c.arc(x, y, (4 + k * 18) * size, 0, TAU);
      c.stroke();
    }
  }

  /** A shell in flight, the game's look: a trail and a bright round, in the
   *  weapon's colour when one is loaded. */
  function shell(c, x0, y0, x1, y1, p, col = null, { tracer = false } = {}) {
    if (p < 0 || p > 1) return;
    const x = lerp(x0, x1, p), y = lerp(y0, y1, p);
    const a = Math.atan2(y1 - y0, x1 - x0);
    const tl = Math.min(28, Math.hypot(x - x0, y - y0));
    c.strokeStyle = col ?? 'rgba(127, 233, 255, 0.45)';
    c.globalAlpha = col ? 0.7 : 1;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x - Math.cos(a) * tl, y - Math.sin(a) * tl);
    c.lineTo(x, y);
    c.stroke();
    c.globalAlpha = 1;
    if (tracer) dot(c, x, y, 9, (col ?? CYAN) + '40');
    dot(c, x, y, col ? 6.5 : 5.5, col ?? CYAN);
  }

  /** A VLS missile: up out of its cell, then over onto the target. */
  function missile(c, x0, y0, x1, y1, p, col = '#f4f4ef') {
    if (p < 0 || p > 1) return;
    const cx = x0 + (x1 - x0) * 0.15, cy = Math.min(y0, y1) - 40;
    const at = (q) => ({ x: (1 - q) * (1 - q) * x0 + 2 * (1 - q) * q * cx + q * q * x1, y: (1 - q) * (1 - q) * y0 + 2 * (1 - q) * q * cy + q * q * y1 });
    // The smoke trail.
    for (let i = 0; i < 40; i++) {
      const q = p - i * 0.008;
      if (q < 0) break;
      const s = at(q);
      dot(c, s.x, s.y, 2 + i * 0.12, `rgba(230,230,225,${(0.32 * (1 - i / 40)).toFixed(3)})`);
    }
    const s = at(p), n = at(Math.min(1, p + 0.01));
    const a = Math.atan2(n.y - s.y, n.x - s.x);
    c.save();
    c.translate(s.x, s.y);
    c.rotate(a);
    dot(c, -6, 0, 3.4, 'rgba(255,190,90,0.85)');
    c.fillStyle = col;
    c.fillRect(-5, -1.3, 9, 2.6);
    fillPoly(c, [4, -1.3, 6.5, 0, 4, 1.3], col);
    c.fillStyle = '#c33';
    c.fillRect(-5, -2.6, 2, 5.2);
    c.restore();
    // The launch cloud at the cell.
    if (p < 0.4) {
      const k = p / 0.4;
      for (let i = 0; i < 5; i++) dot(c, x0 + (rnd(i, 9) - 0.5) * 10 * (0.4 + k), y0 + (rnd(i, 10) - 0.5) * 8 * (0.4 + k), 3 + k * 6, `rgba(235,235,230,${(0.5 * (1 - k)).toFixed(3)})`);
    }
  }

  // --- The ship as the game would draw it -----------------------------------------

  /** Today's rack and hull bar (src/v3/ui/render.ts drawCarrier/drawRack), so
   *  each concept shows them as they are; `pop` flashes the newest round. */
  function bars(c, x, y, st) {
    const B = 22;
    const hp = st.hp ?? 1;
    c.fillStyle = 'rgba(0,0,0,0.5)';
    c.fillRect(x - 60, y + B + 8, 120, 6);
    c.fillStyle = hp > 0.5 ? '#5ee08a' : hp > 0.25 ? '#f5c542' : '#ff4d3d';
    c.fillRect(x - 60, y + B + 8, 120 * hp, 6);
    if (st.hpGlow) {
      c.fillStyle = `rgba(120,255,170,${st.hpGlow})`;
      c.fillRect(x - 62, y + B + 6, 124, 10);
    }
    const rack = 6, w = 9, gap = 4;
    const ammo = st.ammo ?? 6;
    const total = rack * w + (rack - 1) * gap;
    const ry = y - B - 8;
    for (let i = 0; i < rack; i++) {
      const rx = x - total / 2 + i * (w + gap);
      c.fillStyle = 'rgba(0,0,0,0.55)';
      c.fillRect(rx, ry - 14, w, 14);
      const fill = clamp(ammo - i);
      c.fillStyle = fill >= 1 ? CYAN : 'rgba(127,233,255,0.35)';
      c.fillRect(rx, ry - 14 * fill, w, 14 * fill);
      const pop = st.pop && st.pop[i];
      if (pop) {
        c.fillStyle = `rgba(255,255,255,${pop})`;
        c.fillRect(rx - 2 * pop, ry - 14 - 2 * pop, w + 4 * pop, 14 + 4 * pop);
      }
    }
    if (st.rackLabel) {
      c.save();
      c.globalAlpha = st.rackLabel.a;
      c.font = '700 20px Inter, sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.lineWidth = 4;
      c.strokeStyle = 'rgba(4,12,18,0.85)';
      c.strokeText(st.rackLabel.text, x + total / 2 + 8, ry - 7 - st.rackLabel.dy);
      c.fillStyle = CYAN;
      c.fillText(st.rackLabel.text, x + total / 2 + 8, ry - 7 - st.rackLabel.dy);
      c.restore();
    }
  }

  function wake(c, ship, t) {
    const h = ship.hull ?? { bow: 92, stern: -86, B: 22, bowStart: 30, sternStart: -70, transom: 0.6 };
    c.strokeStyle = 'rgba(255,255,255,0.07)';
    c.lineWidth = 7;
    c.lineJoin = 'round';
    c.beginPath();
    hullPath(c, h);
    c.stroke();
    const sx = h.stern;
    const g = c.createLinearGradient(sx, 0, sx - 42, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.beginPath();
    poly(c, [sx + 1, -h.B * 0.4, sx - 42, -13, sx - 42, 15, sx + 1, h.B * 0.45]);
    c.fill();
  }

  /** Draw the player's ship `st.ship` at (x, y) with its mounts aimed, the
   *  flashes of the shots just fired, and (unless st.noBars) its bars. */
  function drawShip(c, x, y, st) {
    const ship = SHIPS[st.ship];
    const angles = mountAngles(ship, x, y, st);
    c.save();
    c.translate(x, y);
    if (st.scale) c.scale(st.scale, st.scale);
    if (!st.noWake) wake(c, ship, st.t || 0);
    ship.paint(c, st);
    if (st.module) drawModule(c, ship, st);
    ship.mounts.forEach((m, i) => drawMount(c, ship, m, i, angles[i], st));
    if (st.turretGlow) {
      ship.mounts.forEach((m) => {
        if (m.kind === 'vls') return;
        const g = c.createRadialGradient(m.x, m.y, m.r * 0.6, m.x, m.y, m.r * 2.1);
        g.addColorStop(0, st.turretGlow + '00');
        g.addColorStop(0.55, st.turretGlow + '70');
        g.addColorStop(1, st.turretGlow + '00');
        c.fillStyle = g;
        c.beginPath();
        c.arc(m.x, m.y, m.r * 2.1, 0, TAU);
        c.fill();
      });
    }
    if (st.timer != null) {
      // The weapon's time left: a ring round the mounts that drains.
      ship.mounts.forEach((m) => {
        if (m.kind === 'vls') return;
        c.strokeStyle = 'rgba(0,0,0,0.5)';
        c.lineWidth = 2.2;
        c.beginPath();
        c.arc(m.x, m.y, m.r * 1.45, 0, TAU);
        c.stroke();
        c.strokeStyle = st.turretGlow ?? '#fff';
        c.lineWidth = 1.4;
        c.beginPath();
        c.arc(m.x, m.y, m.r * 1.45, -Math.PI / 2, -Math.PI / 2 + TAU * st.timer);
        c.stroke();
      });
    }
    if (st.stripe) {
      c.save();
      c.globalAlpha = st.stripe.a ?? 1;
      c.strokeStyle = st.stripe.col;
      c.lineWidth = 1.6;
      c.shadowColor = st.stripe.col;
      c.shadowBlur = 5;
      c.beginPath();
      if (ship.hull) hullPath(c, { ...ship.hull, B: ship.hull.B - 0.9, bow: ship.hull.bow - 1.5 });
      c.stroke();
      c.restore();
    }
    if (st.under) st.under(c, ship);
    c.restore();
    // Muzzle flashes, in world units (they lie over neighbouring things).
    for (const f of st.fire || []) {
      const m = ship.mounts[f.i];
      if (!m || m.kind === 'vls') continue;
      const n = m.kind === 'triple' ? 3 : m.kind === 'twin' ? 2 : 1;
      const bs = f.b != null ? [f.b] : [...Array(n).keys()];
      const sc = st.scale ?? 1;
      for (const b of bs) {
        const p = muzzle(ship, f.i, 0, 0, angles[f.i], b);
        muzzleFlash(c, x + p.x * sc, y + p.y * sc, angles[f.i], f.k, { size: Math.max(0.85, m.r / 8) * (n > 1 && bs.length > 1 ? 1 : 1.35) * sc * (f.big ?? 1), col: f.col });
      }
    }
    if (!st.noBars) bars(c, x, y, st);
    return { angles, ship };
  }

  /** A temporary module set on the ship by a weapon pickup (concept pick-module). */
  function drawModule(c, ship, st) {
    const M = st.module;
    const x = M.x ?? -22, y = M.y ?? 0;
    const k = M.k ?? 1;
    // The pallet: dropped from above (big and high while `drop` > 0), its
    // shadow on the deck growing as it comes down; then the module unfolds.
    const drop = M.drop ?? 0;
    c.fillStyle = `rgba(0,0,0,${0.15 + 0.25 * (1 - drop)})`;
    const sh = 10 * (1 - drop * 0.4);
    c.fillRect(x - sh + 1.5, y - sh + 2.4, sh * 2, sh * 2);
    c.save();
    c.translate(x, y - drop * 34);
    c.scale(1 + drop * 0.7, 1 + drop * 0.7);
    fillPoly(c, [-10, -10, 10, -10, 10, 10, -10, 10], '#3f4a3c');
    c.strokeStyle = WCOL[M.w];
    c.lineWidth = 1.2;
    c.stroke();
    c.restore();
    if (k <= 0) return;
    const col = WCOL[M.w];
    c.save();
    c.globalAlpha = Math.min(1, k * 1.4);
    if (M.w === 'flak') {
      for (const [dx, dy] of [[-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5], [4.5, 4.5]]) quadAA(c, x + dx * k, y + dy * k, M.a ?? -1.4, { r: 3.6 * Math.max(0.4, k) });
    } else if (M.w === 'railgun') {
      railMount(c, x, y, M.a ?? -1.4, { r: 7 * Math.max(0.4, k), t: st.t || 0 });
    } else if (M.w === 'tesla') {
      coilMast(c, x, y, { r: 7.5 * Math.max(0.4, k), t: st.t || 0, seed: 4 });
    } else if (M.w === 'seeker') {
      vls(c, x, y, 4, 4, { cell: 3.4, open: k > 0.6 ? [1, 2, 5, 6, 9, 10] : [], glow: col });
    }
    c.restore();
  }

  // --- Healing, ammo, helpers in the water -----------------------------------------

  function spark(c, x, y, t, seed, { n = 9, r = 10, col = '#ffd27a' } = {}) {
    c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const life = (t * 3 + rnd(i, seed)) % 1;
      const a = -Math.PI / 2 + (rnd(i, seed + 1) - 0.5) * 2.6;
      const d = life * r * (0.6 + rnd(i, seed + 2));
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d + life * life * r * 0.6;
      c.strokeStyle = i % 3 ? col : '#fff6d8';
      c.globalAlpha = 1 - life;
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(px - Math.cos(a) * 2.6, py - Math.sin(a) * 2.6);
      c.stroke();
    }
    c.globalAlpha = 1;
    c.lineCap = 'butt';
  }

  function glint(c, x, y, s, a = 1) {
    c.save();
    c.globalAlpha = a;
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(x - s, y);
    c.lineTo(x - s * 0.18, y - s * 0.18);
    c.lineTo(x, y - s);
    c.lineTo(x + s * 0.18, y - s * 0.18);
    c.lineTo(x + s, y);
    c.lineTo(x + s * 0.18, y + s * 0.18);
    c.lineTo(x, y + s);
    c.lineTo(x - s * 0.18, y + s * 0.18);
    c.closePath();
    c.fill();
    const g = c.createRadialGradient(x, y, 0, x, y, s * 0.9);
    g.addColorStop(0, 'rgba(170,220,255,0.9)');
    g.addColorStop(1, 'rgba(170,220,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, s * 0.9, 0, TAU);
    c.fill();
    c.restore();
  }

  /** A wrench (the repair badge), `s` its length. */
  function wrench(c, x, y, s, a, col) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = col;
    c.strokeStyle = 'rgba(4,20,10,0.85)';
    c.lineWidth = s * 0.08;
    c.beginPath();
    c.roundRect(-s * 0.5, -s * 0.09, s * 0.75, s * 0.18, s * 0.05);
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(s * 0.33, 0, s * 0.2, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = 'rgba(4,20,10,0.9)';
    c.fillRect(s * 0.33, -s * 0.07, s * 0.24, s * 0.14);
    c.restore();
  }

  function greenPulse(c, x, y, r, k, { label = '+2', wrenchSize = 18, labelSize = 20 } = {}) {
    if (k < 0 || k > 1) return;
    const f = 1 - k;
    c.strokeStyle = `rgba(94,224,138,${(0.9 * f).toFixed(3)})`;
    c.lineWidth = 3 * f + 1;
    c.beginPath();
    c.arc(x, y, r * (0.4 + k * 0.9), 0, TAU);
    c.stroke();
    const g = c.createRadialGradient(x, y, 0, x, y, r * 1.1);
    g.addColorStop(0, `rgba(94,224,138,${(0.3 * f).toFixed(3)})`);
    g.addColorStop(1, 'rgba(94,224,138,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r * 1.1, 0, TAU);
    c.fill();
    const up = ease(Math.min(1, k * 1.6)) * r * 0.55;
    c.save();
    c.globalAlpha = Math.min(1, f * 2);
    wrench(c, x - labelSize * 0.6, y - r * 0.55 - up, wrenchSize, -0.7, '#5ee08a');
    if (label) {
      c.font = `800 ${labelSize}px Inter, sans-serif`;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.lineWidth = 4;
      c.strokeStyle = 'rgba(4,20,10,0.85)';
      c.strokeText(label, x + 2, y - r * 0.55 - up);
      c.fillStyle = '#7dffa8';
      c.fillText(label, x + 2, y - r * 0.55 - up);
    }
    c.restore();
  }

  /** Battle damage drawn over a hull (local units of that hull): soot, holes,
   *  a lifted plate, smoke rising. `amt` 0..1 fades it all, `snap` (0..1)
   *  lays the plates back down with a bounce and a white edge flash. */
  function damage(c, x, y, L, B, { amt = 1, snap = 0, t = 0, seed = 1, smoke = 1, spots = 3, flash = 0 } = {}) {
    const R = Math.max(B, 11);
    c.save();
    c.translate(x, y);
    for (let i = 0; i < spots; i++) {
      const hx = (rnd(i, seed) - 0.5) * L * 1.3, hy = (rnd(i, seed + 1) - 0.5) * B * 0.9;
      // Soot round the hit.
      c.globalAlpha = amt;
      const g = c.createRadialGradient(hx, hy, 0, hx, hy, R * 0.8);
      g.addColorStop(0, 'rgba(12,10,9,0.95)');
      g.addColorStop(0.5, 'rgba(20,16,14,0.6)');
      g.addColorStop(1, 'rgba(20,16,14,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(hx, hy, R * 0.8, 0, TAU);
      c.fill();
      dot(c, hx, hy, R * 0.2, '#050505');
      // Flames licking out of the hole.
      for (let f = 0; f < 4; f++) {
        const fl = 0.6 + 0.4 * Math.sin(t * 40 + f * 2.1 + i);
        const a = -Math.PI / 2 + (f - 1.5) * 0.5;
        const len = R * 0.42 * fl;
        c.fillStyle = f % 2 ? '#ffb347' : '#ff7a2a';
        c.beginPath();
        c.moveTo(hx + Math.cos(a + 1.4) * R * 0.1, hy + Math.sin(a + 1.4) * R * 0.1);
        c.lineTo(hx + Math.cos(a) * len, hy + Math.sin(a) * len);
        c.lineTo(hx + Math.cos(a - 1.4) * R * 0.1, hy + Math.sin(a - 1.4) * R * 0.1);
        c.fill();
      }
      dot(c, hx, hy - R * 0.05, R * 0.09, '#fff1b0');
      // The plate curled up by the hit, laid back down as `snap` runs (a
      // small bounce), fading as the hull comes good.
      const lift = (1 - ease(snap)) * 0.9 + (snap > 0.6 && snap < 1 ? Math.sin((snap - 0.6) * 25) * 0.12 * (1 - snap) : 0);
      c.globalAlpha = clamp(amt * 0.5 + (1 - ease(snap)) * 0.5);
      c.save();
      c.translate(hx + R * 0.35, hy - R * 0.12);
      c.rotate(-0.6 * lift);
      c.scale(1, 1 - 0.4 * lift);
      c.fillStyle = mix('#6d7780', '#b4bdc5', lift);
      c.fillRect(-R * 0.2, -R * 0.16, R * 0.4, R * 0.32);
      c.strokeStyle = 'rgba(15,20,25,0.8)';
      c.lineWidth = 0.5;
      c.strokeRect(-R * 0.2, -R * 0.16, R * 0.4, R * 0.32);
      c.restore();
      c.globalAlpha = 1;
      if (flash > 0) {
        c.strokeStyle = `rgba(255,255,255,${flash})`;
        c.lineWidth = 1.6;
        c.strokeRect(hx + R * 0.35 - R * 0.28, hy - R * 0.12 - R * 0.24, R * 0.56, R * 0.48);
      }
    }
    c.restore();
    // Smoke, in world units, drifting up and aft.
    if (smoke > 0)
      for (let i = 0; i < spots; i++) {
        const hx = x + (rnd(i, seed) - 0.5) * L * 1.3, hy = y + (rnd(i, seed + 1) - 0.5) * B * 0.9;
        for (let k = 0; k < 5; k++) {
          const p = (t * 0.7 + k / 5 + i * 0.37) % 1;
          dot(c, hx - p * 38 + Math.sin(p * 5 + i) * 3, hy - p * 30, 4 + p * 15, `rgba(78,76,76,${(0.7 * (1 - p) * smoke).toFixed(3)})`);
        }
      }
    c.globalAlpha = 1;
  }

  /** A harbour tug: red hull, black-topped funnel, its fender bow, a monitor
   *  on the wheelhouse spraying `spray` (0..1) at (tx, ty). */
  function tug(c, x, y, a, { spray = 0, tx = 0, ty = 0, t = 0, wakeK = 1 } = {}) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    if (wakeK > 0) {
      c.fillStyle = `rgba(255,255,255,${0.16 * wakeK})`;
      c.beginPath();
      poly(c, [-10, -3, -34, -9, -34, 9, -10, 3]);
      c.fill();
    }
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath();
    c.ellipse(1, 1.6, 13, 5.6, 0, 0, TAU);
    c.fill();
    fillPoly(c, [14, 0, 10, -5, -11, -5, -13, -3, -13, 3, -11, 5, 10, 5], '#b8322a');
    c.strokeStyle = '#1b1f22';
    c.lineWidth = 1.4;
    c.stroke();
    fillPoly(c, [11, 0, 8, -3.6, -10, -3.6, -10, 3.6, 8, 3.6], '#d9d4c7');
    block(c, -2, -3, 6, 3, '#f0ede4', { chamfer: 1 });
    c.fillStyle = '#1b2530';
    c.fillRect(5, -2.4, 0.8, 4.8);
    dot(c, -5, 0, 2.2, '#2a2a2a');
    dot(c, -5, 0, 1.4, '#c33');
    c.restore();
    if (spray > 0) {
      const mx = x + Math.cos(a) * 2, my = y + Math.sin(a) * 2;
      const cx = (mx + tx) / 2, cy = Math.min(my, ty) - 26;
      c.save();
      c.lineCap = 'round';
      for (let j = 0; j < 2; j++) {
        c.strokeStyle = j ? `rgba(255,255,255,${0.85 * spray})` : `rgba(140,200,255,${0.45 * spray})`;
        c.lineWidth = j ? 1.6 : 4.5;
        c.setLineDash(j ? [5, 4] : []);
        c.lineDashOffset = -t * 60;
        c.beginPath();
        c.moveTo(mx, my);
        c.quadraticCurveTo(cx, cy, tx, ty);
        c.stroke();
      }
      c.setLineDash([]);
      for (let i = 0; i < 7; i++) dot(c, tx + (rnd(i, Math.floor(t * 10)) - 0.5) * 12, ty + (rnd(i, 3 + Math.floor(t * 10)) - 0.5) * 8, 2.2, `rgba(230,245,255,${0.7 * spray})`);
      c.restore();
    }
  }

  function crate(c, x, y, s = 8, a = 0, { col = '#6f6a3e', mark = '#e9e2b8' } = {}) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.fillRect(-s / 2 + 1, -s / 2 + 1.6, s, s);
    c.fillStyle = col;
    c.fillRect(-s / 2, -s / 2, s, s);
    c.strokeStyle = 'rgba(20,18,10,0.8)';
    c.lineWidth = 0.6;
    c.strokeRect(-s / 2, -s / 2, s, s);
    c.strokeStyle = mark;
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(-s / 2, -s / 2);
    c.lineTo(s / 2, s / 2);
    c.moveTo(s / 2, -s / 2);
    c.lineTo(-s / 2, s / 2);
    c.stroke();
    c.fillStyle = CYAN;
    c.fillRect(-s * 0.18, -s * 0.18, s * 0.36, s * 0.36);
    c.restore();
  }

  /** A grey supply launch with a deck crane; `swing` 0..1 turns the jib
   *  from its own deck to the ship; the hook carries a crate when `load`. */
  function supplyBoat(c, x, y, { swing = 0, load = true, drop = 0, tx = 0, ty = 0 } = {}) {
    c.save();
    c.translate(x, y);
    c.fillStyle = 'rgba(255,255,255,0.08)';
    c.beginPath();
    poly(c, [-18, -4, -40, -9, -40, 9, -18, 4]);
    c.fill();
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath();
    c.ellipse(1, 1.6, 22, 6.6, 0, 0, TAU);
    c.fill();
    fillPoly(c, [24, 0, 18, -6, -20, -6, -22, -4, -22, 4, -20, 6, 18, 6], '#4a5560');
    c.strokeStyle = '#1b1f22';
    c.lineWidth = 1.2;
    c.stroke();
    fillPoly(c, [20, 0, 16, -4.6, -19, -4.6, -19, 4.6, 16, 4.6], '#6f7b86');
    block(c, -18, -4, -8, 4, '#d9dde0', { chamfer: 1 });
    c.fillStyle = '#1b2530';
    c.fillRect(-9, -3, 0.8, 6);
    if (load) for (const [cx, cy] of [[2, -2], [9, 2], [12, -2]]) crate(c, cx, cy, 5);
    c.restore();
    // The crane: its post on the launch, the jib swung toward the ship.
    const px = x + 4, py = y + 1;
    const a0 = 0.2, a1 = Math.atan2(ty - py, tx - px);
    const a = lerp(a0, a1, ease(swing));
    const len = Math.min(84, Math.hypot(tx - px, ty - py));
    const reach = lerp(14, len, ease(swing));
    const hx = px + Math.cos(a) * reach, hy = py + Math.sin(a) * reach;
    c.strokeStyle = '#e0b83c';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(hx, hy);
    c.stroke();
    c.strokeStyle = '#1b1f22';
    c.lineWidth = 0.5;
    c.stroke();
    dot(c, px, py, 2.4, '#e0b83c');
    if (drop < 1) {
      c.strokeStyle = 'rgba(20,20,20,0.8)';
      c.lineWidth = 0.6;
      c.beginPath();
      c.moveTo(hx, hy);
      c.lineTo(hx, hy + 4);
      c.stroke();
      crate(c, hx, hy + 6 - drop * 2, 7.5 * (1 + 0.25 * (1 - drop)));
    }
  }

  // --- Scenes ------------------------------------------------------------------------

  /** Where things are in the frozen frame of The Strait (seed 7): the ship's
   *  berth, a drone raid up and to the right. */
  const AIM = { x: 905, y: 300 };
  const AIM2 = { x: 640, y: 330 };

  /** Each scene: (t 0..1 through its loop, g) -> { ship state, overlay(c) }. */
  const SCENES = {};

  /** Alternate the mounts in turn, one shot each `per` of the loop. */
  function ripple(order, t, per, { aim = AIM, flight = 0.55, barrels = null } = {}) {
    const fire = [], shots = [];
    order.forEach((i, n) => {
      const k = (t - n * per) / per;
      if (k >= 0 && k < 2.2) fire.push({ i, k: k / 1.4, b: barrels ? barrels[n] : null });
      if (k >= 0) shots.push({ i, p: k * per / flight, b: barrels ? barrels[n] : null });
    });
    return { fire, shots, aim };
  }

  function shipScene(id, t, opts = {}) {
    const ship = SHIPS[id];
    const order = opts.order ?? ship.mounts.map((_, i) => i);
    const per = opts.per ?? 1 / order.length;
    const r = ripple(order, t, per, opts);
    return { ship: id, aim: opts.aim ?? AIM, fire: r.fire, shots: r.shots, t, ammo: 6 - r.shots.length, ...opts.st };
  }

  /** Draw the shells/missiles of a state, from their mounts. */
  function drawShots(c, g, st) {
    if (!st.shots) return;
    const { x, y } = g.map.carrier;
    const ship = SHIPS[st.ship];
    const angles = mountAngles(ship, x, y, st);
    for (const s of st.shots) {
      const m = ship.mounts[s.i];
      const to = s.to ?? st.aim;
      if (m.kind === 'vls') {
        const cell = muzzle(ship, s.i, x, y, 0);
        missile(c, cell.x, cell.y, to.x, to.y, s.p);
        continue;
      }
      const n = m.kind === 'triple' ? 3 : m.kind === 'twin' ? 2 : 1;
      const bs = s.b != null ? [s.b] : s.all ? [...Array(n).keys()] : [Math.floor(n / 2)];
      for (const b of bs) {
        const p = muzzle(ship, s.i, x, y, angles[s.i], b);
        const spread = s.all && n > 1 ? (b - (n - 1) / 2) * 18 * (1 - s.p) : 0;
        shell(c, p.x, p.y, to.x + spread, to.y, s.p, s.col ?? st.shotCol ?? null);
      }
    }
  }

  const API = {
    SHIPS, WCOL, AIM, AIM2, SCENES,
    lerp, clamp, ease, rnd, dot, poly, fillPoly,
    hullPath, turret, mk45, quadAA, railMount, coilMast, vls, ciws,
    drawShip, drawShots, mountAngles, muzzle, muzzleFlash, shell, missile, bars,
    spark, glint, wrench, greenPulse, damage, tug, crate, supplyBoat, helo, jet,
    shipScene, ripple,
  };
  window.D10 = API;
})();
