// Concept round 2026-12-09, carrier looks: eight carriers drawn in code, the
// way src/v3/ui/render.ts paintCarrierDeck draws today's (that function is
// copied here as the 'cvn' hull, so the concepts sit beside the real one).
// Browser script, no imports: it sets window.CARRIER_LOOKS and
// window.paintCarrierLook(ctx, id). Units are the deck's own (CARRIER is a
// collision ellipse of half length 86 by half beam 22; bow to the right,
// port up), so every hull stays inside the same footprint as today's.
(() => {
  // As src/v3/ui/art.ts poly: `mirror` runs back down the other side (y -> -y).
  const poly = (c, p, mirror = false) => {
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    if (mirror) for (let i = p.length - 2; i >= 0; i -= 2) c.lineTo(p[i], -p[i + 1]);
    c.closePath();
  };
  const fillPoly = (c, p, col) => {
    c.fillStyle = col;
    c.beginPath();
    poly(c, p);
    c.fill();
  };

  // --- Paints -----------------------------------------------------------------
  const PAINTS = {
    navy: { deck: '#5b6570', landing: 'rgba(0,0,0,0.12)', edge: '#8a96a1', island: '#6c7681', islandTop: '#808a95', marks: 'rgba(255,255,255,0.62)', lines: 'rgba(240,200,70,0.75)', jets: '#8e979f' },
    haze: { deck: '#55606b', landing: 'rgba(0,0,0,0.14)', edge: '#9aa7b2', island: '#76828d', islandTop: '#8c98a3', marks: 'rgba(255,255,255,0.7)', lines: 'rgba(240,200,70,0.8)', jets: '#a1a9b0', spots: 'rgba(255,214,90,0.85)' },
    pale: { deck: '#6f7a83', landing: 'rgba(0,0,0,0.1)', edge: '#b4bec6', island: '#9aa5ae', islandTop: '#b0bac2', marks: 'rgba(255,255,255,0.75)', lines: 'rgba(240,200,70,0.8)', jets: '#5c6670', ramp: '#9ea9b2' },
    night: { deck: '#2f3640', landing: 'rgba(0,0,0,0.2)', edge: '#4f5a66', island: '#3b434d', islandTop: '#48515c', marks: 'rgba(150,200,255,0.5)', lines: 'rgba(255,90,80,0.7)', jets: '#5b636c' },
    desert: { deck: '#8f8268', landing: 'rgba(60,40,20,0.16)', edge: '#b3a483', island: '#a8996f', islandTop: '#bcae86', marks: 'rgba(255,250,235,0.6)', lines: 'rgba(120,70,30,0.75)', jets: '#6f6a58', spots: 'rgba(255,250,235,0.7)' },
    ghost: { deck: '#262b31', landing: 'rgba(0,0,0,0)', edge: '#4a535c', island: '#30363d', islandTop: '#3a4148', marks: 'rgba(120,220,255,0.35)', lines: 'rgba(255,70,70,0.85)', jets: '#4a525a' },
    teak: { deck: '#9c7b55', landing: 'rgba(0,0,0,0)', edge: '#3b4650', island: '#59656f', islandTop: '#6d7983', marks: 'rgba(255,255,255,0.85)', lines: 'rgba(255,255,255,0.6)', jets: '#4e6a7c', hull: '#3b4650' },
    gold: { deck: '#15181c', landing: 'rgba(255,255,255,0.03)', edge: '#d9b45a', island: '#1e2328', islandTop: '#2a3036', marks: 'rgba(230,190,90,0.85)', lines: 'rgba(95,225,255,0.85)', jets: '#2c3238', glow: '#5fe1ff' },
  };

  // --- Shared bits ---------------------------------------------------------------
  function parkedJet(c, x, y, a, fill, k = 1.2) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(k, k);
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
  /** A helicopter from above: body, tail boom, two crossed rotor blades. */
  function heli(c, x, y, a, fill, k = 1) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(k, k);
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(0.5, 0, 2.8, 1.3, 0, 0, Math.PI * 2);
    c.fill();
    c.fillRect(-5, -0.35, 4, 0.7);
    c.fillRect(-5.4, -1.2, 0.8, 2.4);
    c.strokeStyle = 'rgba(20,24,28,0.75)';
    c.lineWidth = 0.5;
    c.beginPath();
    c.moveTo(-3, -3);
    c.lineTo(4, 3);
    c.moveTo(-3, 3);
    c.lineTo(4, -3);
    c.stroke();
    c.restore();
  }
  /** A tiltrotor parked, rotors folded along the wing. */
  function tilt(c, x, y, a, fill) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = fill;
    c.fillRect(-4.5, -0.9, 8, 1.8);
    c.fillRect(-0.8, -3.6, 1.6, 7.2);
    c.fillRect(-5.2, -1.8, 1.2, 3.6);
    c.strokeStyle = 'rgba(20,24,28,0.6)';
    c.lineWidth = 0.4;
    c.strokeRect(-4.5, -0.9, 8, 1.8);
    c.restore();
  }
  /** A propeller fighter, wings folded (WWII). */
  function propPlane(c, x, y, a, fill) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = fill;
    c.fillRect(-4, -0.7, 8, 1.4);
    c.beginPath();
    poly(c, [1.4, -0.7, 1.4, 0.7, -0.6, 2.6, -1.4, 2.6, -0.6, 0.7, -0.6, -0.7, -1.4, -2.6, -0.6, -2.6]);
    c.fill();
    c.fillRect(-4.2, -1.6, 1, 3.2);
    c.strokeStyle = 'rgba(240,240,230,0.7)';
    c.lineWidth = 0.35;
    c.beginPath();
    c.moveTo(4.3, -1.6);
    c.lineTo(4.3, 1.6);
    c.stroke();
    c.fillStyle = '#e8e4d8';
    c.beginPath();
    c.arc(0.4, 0, 0.45, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  /** A small flying-wing drone (the Ghost's deck). */
  function wingDrone(c, x, y, a, fill) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = fill;
    c.beginPath();
    poly(c, [3.2, 0, -2, 3.6, -1, 1.2, -2.4, 0, -1, -1.2, -2, -3.6]);
    c.fill();
    c.strokeStyle = 'rgba(120,220,255,0.4)';
    c.lineWidth = 0.3;
    c.stroke();
    c.restore();
  }
  function plates(c, step, from = -88, to = 92, y0 = -22, y1 = 22, a = 0.08) {
    c.strokeStyle = `rgba(0,0,0,${a})`;
    c.lineWidth = 0.6;
    c.beginPath();
    for (let px = from; px < to; px += step) {
      c.moveTo(px, y0);
      c.lineTo(px, y1);
    }
    c.stroke();
  }
  function edge(c, outline, col, w = 2) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.lineJoin = 'round';
    c.beginPath();
    poly(c, outline);
    c.stroke();
  }
  function islandBlock(c, S, x, y, w, h, mast = true) {
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath();
    c.roundRect(x + 2, y + 1.5, w + 1, h, 1.5);
    c.fill();
    c.fillStyle = S.island;
    c.beginPath();
    c.roundRect(x, y, w, h, 1.5);
    c.fill();
    c.strokeStyle = 'rgba(20,24,28,0.7)';
    c.lineWidth = 0.6;
    c.stroke();
    c.fillStyle = S.islandTop;
    c.fillRect(x + 1.5, y + 1, w * 0.55, h - 3);
    c.fillStyle = '#1b2530';
    c.fillRect(x + 0.5, y + 0.2, w - 1, 0.9);
    if (mast) {
      c.strokeStyle = '#1b2530';
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(x + w * 0.6, y - 0.5);
      c.lineTo(x + w * 0.6, y + h + 0.5);
      c.moveTo(x + w * 0.42, y + h / 2);
      c.lineTo(x + w * 0.82, y + h / 2);
      c.stroke();
      c.fillStyle = '#d8dde2';
      c.beginPath();
      c.arc(x + w * 0.8, y + h / 2, 1.5, 0, Math.PI * 2);
      c.arc(x + w * 0.3, y + h / 2, 1.1, 0, Math.PI * 2);
      c.fill();
    }
  }

  // --- Hull: the supercarrier (today's, render.ts CARRIER_DECK) ---------------------
  const CVN = [
    -86, -13, -80, -16, -70, -17, -70, -21, -58, -21, -58, -18, -20, -22, 22, -22, 40, -17, 62, -13, 82, -9, 92, -3,
    92, 3, 84, 8, 62, 13, 40, 16, 38, 16, 38, 21, 26, 21, 26, 16, 14, 16, 14, 21, 2, 21, 2, 16,
    -44, 17, -44, 21, -56, 21, -56, 17, -80, 16, -86, 13,
  ];
  function cvn(c, S) {
    c.save();
    c.lineJoin = 'round';
    fillPoly(c, CVN, S.deck);
    c.save();
    c.beginPath();
    poly(c, CVN);
    c.clip();
    if (S.camo) for (const [col, ...pts] of S.camo) fillPoly(c, pts, col);
    plates(c, 8, -78, 92, -22, 22, S.glow ? 0.25 : 0.08);
    const ax = -84, ay = 7, bx = 10, by = -16;
    const len = Math.hypot(bx - ax, by - ay);
    const ux = (bx - ax) / len, uy = (by - ay) / len;
    const nx = -uy, ny = ux;
    const half = 8;
    fillPoly(c, [ax + nx * half, ay + ny * half, bx + nx * half, by + ny * half, bx - nx * half, by - ny * half, ax - nx * half, ay - ny * half], S.landing);
    c.strokeStyle = S.marks;
    c.lineWidth = 0.8;
    c.beginPath();
    for (const s of [-1, 1]) {
      c.moveTo(ax + nx * half * s, ay + ny * half * s);
      c.lineTo(bx + nx * half * s, by + ny * half * s);
    }
    c.stroke();
    c.setLineDash([5, 4]);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(bx, by);
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = 'rgba(20,24,28,0.55)';
    c.lineWidth = 0.6;
    c.beginPath();
    for (const t of [0.16, 0.2, 0.24, 0.28]) {
      const cx = ax + (bx - ax) * t, cy = ay + (by - ay) * t;
      c.moveTo(cx - nx * 7, cy - ny * 7);
      c.lineTo(cx + nx * 7, cy + ny * 7);
    }
    c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.1)';
    c.beginPath();
    c.ellipse(ax + (bx - ax) * 0.36, ay + (by - ay) * 0.36, 9, 2.2, Math.atan2(uy, ux), 0, Math.PI * 2);
    c.fill();
    const cats = [[30, -5, 89, -2.5], [32, 4, 88, 2.5], [-26, -9.5, 16, -19], [-32, -14, 2, -21.5]];
    c.lineCap = 'round';
    for (const [x0, y0, x1, y1] of cats) {
      c.strokeStyle = S.glow ? 'rgba(95,225,255,0.55)' : 'rgba(20,24,28,0.6)';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.3)';
      c.lineWidth = 0.4;
      c.stroke();
      const a = Math.atan2(y1 - y0, x1 - x0);
      c.save();
      c.translate(x0 - Math.cos(a) * 3, y0 - Math.sin(a) * 3);
      c.rotate(a);
      c.fillStyle = S.glow ? '#3a3220' : '#3d454e';
      c.fillRect(-1, -3, 2, 6);
      c.restore();
    }
    c.lineCap = 'butt';
    c.strokeStyle = S.lines;
    c.lineWidth = 0.7;
    c.setLineDash([3, 2]);
    c.beginPath();
    c.moveTo(ax + nx * (half + 3), ay + ny * (half + 3));
    c.lineTo(bx + nx * (half + 3) + ux * 6, by + ny * (half + 3) + uy * 6);
    c.stroke();
    c.setLineDash([]);
    if (S.glow) {
      // Gold: deck-edge lights along the landing area and the bow.
      c.fillStyle = S.glow;
      for (let t = 0; t <= 1.001; t += 0.1) {
        for (const s of [-1, 1]) {
          c.beginPath();
          c.arc(ax + (bx - ax) * t + nx * half * s, ay + (by - ay) * t + ny * half * s, 0.55, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.globalAlpha = 0.35;
      for (let t = 0; t <= 1.001; t += 0.1) {
        c.beginPath();
        c.arc(ax + (bx - ax) * t + nx * half, ay + (by - ay) * t + ny * half, 1.6, 0, Math.PI * 2);
        c.arc(ax + (bx - ax) * t - nx * half, ay + (by - ay) * t - ny * half, 1.6, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    c.restore();
    c.strokeStyle = 'rgba(20,24,28,0.45)';
    c.lineWidth = 0.6;
    for (const [x0, y0, w, h] of [[26, 16, 12, 5], [2, 16, 12, 5], [-56, 17, 12, 4], [-70, -21, 12, 4]]) c.strokeRect(x0, y0, w, h);
    for (const [jx, jy] of [[50, 10.5], [58, 9.5], [66, 8.5], [74, 7]]) parkedJet(c, jx, jy, -2.3, S.jets);
    for (const [jx, jy] of [[-62, 12.5], [-70, 12], [-78, 11]]) parkedJet(c, jx, jy, -2.5, S.jets);
    parkedJet(c, 8, 12.5, -2.4, S.jets);
    heli(c, 46, -12, 0, S.jets);
    islandBlock(c, S, -35, 9, 22, 7.5);
    if (S.glow) {
      // The ensign: a gold star on the island's roof, gold numbers at the bow.
      c.strokeStyle = S.edge;
      c.lineWidth = 1.2;
      c.beginPath();
      for (const x of [64, 70, 76]) {
        c.moveTo(x, -7);
        c.lineTo(x + 5, 0);
        c.lineTo(x, 7);
      }
      c.stroke();
      star(c, -24, 12.7, 2.3, S.edge);
    }
    edge(c, CVN, S.edge, S.glow ? 1.4 : 2);
    if (S.glow) edge(c, CVN, 'rgba(217,180,90,0.25)', 3.5);
    c.restore();
  }
  function star(c, x, y, r, col) {
    c.fillStyle = col;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
  }

  // --- Hull: the amphibious assault ship (a straight deck, helicopters) -------------
  const LHD = [
    -86, -16, 66, -16, 80, -12, 89, -6, 92, -2, 92, 2, 89, 6, 80, 12, 66, 16, 12, 16, 12, 20, -2, 20, -2, 16,
    -28, 16, -28, 21, -50, 21, -50, 16, -86, 16,
  ];
  function lhd(c, S) {
    c.save();
    fillPoly(c, LHD, S.deck);
    c.save();
    c.beginPath();
    poly(c, LHD);
    c.clip();
    if (S.camo) for (const [col, ...pts] of S.camo) fillPoly(c, pts, col);
    plates(c, 9);
    // Non-skid lanes: a slightly lighter strip down the port side.
    c.fillStyle = 'rgba(255,255,255,0.05)';
    c.fillRect(-86, -16, 178, 12);
    // The centreline (straight), and the stern's ramp.
    c.strokeStyle = S.marks;
    c.lineWidth = 0.9;
    c.setLineDash([5, 4]);
    c.beginPath();
    c.moveTo(-84, -4);
    c.lineTo(86, -4);
    c.stroke();
    c.setLineDash([]);
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(-84, -15);
    c.lineTo(64, -15);
    c.stroke();
    // The landing spots down the port side: circles with their numbers.
    c.strokeStyle = S.spots || S.lines;
    c.fillStyle = S.spots || S.lines;
    c.font = 'bold 4px Inter, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    [-70, -46, -22, 2, 26, 50].forEach((x, i) => {
      c.lineWidth = 0.8;
      c.beginPath();
      c.arc(x, -9.5, 4.6, 0, Math.PI * 2);
      c.stroke();
      c.fillText(String(i + 1), x, -9.5);
    });
    c.restore();
    // Lifts: one to starboard aft, one on the stern.
    c.strokeStyle = 'rgba(20,24,28,0.45)';
    c.lineWidth = 0.6;
    c.strokeRect(-50, 15, 22, 6);
    c.strokeRect(-84, -6, 8, 12);
    // Aircraft: two helicopters on their spots, tiltrotors forward to starboard.
    heli(c, -46, -9.5, 0, S.jets, 1.15);
    heli(c, 2, -9.5, 0, S.jets, 1.15);
    for (const [x, y] of [[44, 9], [56, 9], [68, 8]]) tilt(c, x, y, -0.4, S.jets);
    for (const [x, y] of [[-66, 9], [-76, 9]]) heli(c, x, y, Math.PI, S.jets, 0.95);
    // The island: long and narrow, set right out on the starboard edge.
    islandBlock(c, S, -18, 10.5, 26, 7.5);
    edge(c, LHD, S.edge);
    c.restore();
  }

  // --- Hull: the ski-jump carrier (two islands, the ramp on the bow) -----------------
  const CVS = [
    -86, -12, -82, -17, -40, -20, 34, -20, 56, -16, 74, -14, 92, -12, 92, -2, 84, 4, 70, 9, 52, 14, 40, 18, 16, 18,
    10, 20, -36, 20, -40, 16, -80, 15, -86, 11,
  ];
  function cvs(c, S) {
    c.save();
    fillPoly(c, CVS, S.deck);
    c.save();
    c.beginPath();
    poly(c, CVS);
    c.clip();
    plates(c, 8);
    // The ski-jump: the port half of the bow rises, lighter as it climbs.
    const g = c.createLinearGradient(60, 0, 92, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0.5)');
    c.fillStyle = S.ramp || S.deck;
    c.beginPath();
    poly(c, [58, -16, 74, -14, 92, -12, 92, -2, 58, -2]);
    c.fill();
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = 'rgba(20,24,28,0.45)';
    c.lineWidth = 0.55;
    c.beginPath();
    for (const x of [62, 67, 71.5, 75.5, 79, 82, 84.5, 86.8, 88.8, 90.5]) {
      c.moveTo(x, -15.5);
      c.lineTo(x, -2);
    }
    c.stroke();
    // Its sides: the ramp's shadow falls to starboard.
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath();
    poly(c, [58, -2, 92, -2, 92, 1.5, 70, 0.5]);
    c.fill();
    // The take-off run (straight, port side) and its white lines.
    c.strokeStyle = S.marks;
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(-82, -2);
    c.lineTo(92, -2);
    c.moveTo(-82, -16);
    c.lineTo(58, -16);
    c.stroke();
    c.setLineDash([4, 4]);
    c.beginPath();
    c.moveTo(-82, -9);
    c.lineTo(90, -9);
    c.stroke();
    c.setLineDash([]);
    // The vertical landing spots (yellow boxes) down the starboard side aft.
    c.strokeStyle = S.lines;
    c.lineWidth = 0.7;
    for (const x of [-74, -56, -38]) c.strokeRect(x, 2, 12, 10);
    c.restore();
    c.strokeStyle = 'rgba(20,24,28,0.45)';
    c.lineWidth = 0.6;
    c.strokeRect(14, 13, 12, 6);
    c.strokeRect(-34, 14, 10, 6);
    // Jets parked between and behind the islands, one on a spot.
    for (const [x, y] of [[-64, 7], [-46, 7]]) parkedJet(c, x, y, Math.PI, S.jets, 1.25);
    for (const [x, y] of [[36, 12.5], [46, 11]]) parkedJet(c, x, y, -2.4, S.jets);
    heli(c, 40, -9, 0.3, S.jets);
    // Two islands: the forward one drives the ship, the aft one runs the air.
    islandBlock(c, S, 0, 10.5, 12, 7, true);
    islandBlock(c, S, -26, 10.5, 12, 7, true);
    edge(c, CVS, S.edge);
    c.restore();
  }

  // --- Hull: the stealth carrier (faceted, tiles, drones) ------------------------------
  const GHOST = [-86, -12, -76, -21, 30, -21, 64, -12, 92, 0, 64, 12, 30, 21, -76, 21, -86, 12];
  function ghost(c, S) {
    c.save();
    fillPoly(c, GHOST, S.deck);
    c.save();
    c.beginPath();
    poly(c, GHOST);
    c.clip();
    // Facets: the hull's planes catch the light differently.
    fillPoly(c, [-86, -12, -76, -21, 30, -21, 64, -12, 92, 0, -86, 0], 'rgba(255,255,255,0.035)');
    fillPoly(c, [30, -21, 64, -12, 92, 0, 40, 0], 'rgba(255,255,255,0.05)');
    fillPoly(c, [30, 21, 64, 12, 92, 0, 40, 0], 'rgba(0,0,0,0.18)');
    // Tiles (radar-absorbent): a fine diagonal grid.
    c.strokeStyle = 'rgba(0,0,0,0.3)';
    c.lineWidth = 0.35;
    c.beginPath();
    for (let x = -130; x < 130; x += 5) {
      c.moveTo(x, -22);
      c.lineTo(x + 44, 22);
      c.moveTo(x, 22);
      c.lineTo(x + 44, -22);
    }
    c.stroke();
    // The landing strip: one long chevron runway, dim cyan, red end lights.
    c.strokeStyle = S.marks;
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(-80, -6);
    c.lineTo(70, -6);
    c.moveTo(-80, 6);
    c.lineTo(70, 6);
    c.stroke();
    c.lineWidth = 0.6;
    c.beginPath();
    for (let x = -64; x < 70; x += 14) {
      c.moveTo(x - 3, -3);
      c.lineTo(x, 0);
      c.lineTo(x - 3, 3);
    }
    c.stroke();
    c.restore();
    c.fillStyle = S.lines;
    for (const [x, y] of [[-80, -6], [-80, 6], [70, -6], [70, 6], [91, 0]]) {
      c.beginPath();
      c.arc(x, y, 0.9, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 0.3;
    for (const [x, y] of [[-80, -6], [-80, 6], [70, -6], [70, 6]]) {
      c.beginPath();
      c.arc(x, y, 2.4, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
    // Drones parked in rows along both edges.
    for (const x of [-60, -48, -36]) wingDrone(c, x, -14.5, 0, S.jets);
    for (const x of [36, 46]) wingDrone(c, x, -12, 0, S.jets);
    for (const x of [-66, -54]) wingDrone(c, x, 14.5, 0, S.jets);
    // The island: a low faceted pyramid, flush with the starboard edge.
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.beginPath();
    poly(c, [-28, 10, -6, 10, 0, 21, -32, 21]);
    c.fill();
    fillPoly(c, [-30, 9, -8, 9, -2, 20, -34, 20], S.island);
    fillPoly(c, [-30, 9, -8, 9, -14, 14, -24, 14], S.islandTop);
    fillPoly(c, [-8, 9, -2, 20, -14, 14], 'rgba(0,0,0,0.25)');
    c.strokeStyle = 'rgba(120,220,255,0.35)';
    c.lineWidth = 0.4;
    c.beginPath();
    poly(c, [-30, 9, -8, 9, -2, 20, -34, 20]);
    c.stroke();
    edge(c, GHOST, S.edge, 1.4);
    c.restore();
  }

  // --- Hull: the WWII straight-deck carrier (teak planks, dazzle hull) -------------------
  const WW2HULL = [-88, -13, -70, -19, 40, -19, 70, -13, 92, 0, 70, 13, 40, 20, -70, 20, -88, 13];
  const WW2DECK = [-84, -10, -70, -14, 56, -14, 74, -9, 84, -4, 84, 4, 74, 9, 56, 14, -70, 14, -84, 10];
  function ww2(c, S) {
    c.save();
    // The hull below the deck, in dazzle: it shows round the deck's edges.
    fillPoly(c, WW2HULL, S.hull);
    c.save();
    c.beginPath();
    poly(c, WW2HULL);
    c.clip();
    for (const [col, ...pts] of [
      ['#a9b4bb', -90, -22, -66, -22, -90, 2],
      ['#1d242b', -52, -22, -30, -22, -56, 22, -78, 22],
      ['#a9b4bb', -18, -22, -4, -22, -30, 22, -44, 22],
      ['#1d242b', 14, -22, 40, -22, 20, 22, -6, 22],
      ['#a9b4bb', 52, -22, 66, -22, 86, 22, 72, 22],
      ['#1d242b', 78, -22, 96, -22, 96, 10],
    ])
      fillPoly(c, pts, col);
    c.restore();
    // The teak flight deck, planked lengthwise.
    fillPoly(c, WW2DECK, S.deck);
    c.save();
    c.beginPath();
    poly(c, WW2DECK);
    c.clip();
    c.strokeStyle = 'rgba(60,40,20,0.35)';
    c.lineWidth = 0.35;
    c.beginPath();
    for (let y = -15; y < 16; y += 1.6) {
      c.moveTo(-86, y);
      c.lineTo(86, y);
    }
    c.stroke();
    c.strokeStyle = 'rgba(60,40,20,0.22)';
    c.beginPath();
    for (let y = -15, i = 0; y < 16; y += 1.6, i++) {
      for (let x = -86 + (i % 3) * 9; x < 86; x += 27) {
        c.moveTo(x, y);
        c.lineTo(x, y + 1.6);
      }
    }
    c.stroke();
    // A faint wear down the middle where the planes roll.
    c.fillStyle = 'rgba(40,25,10,0.12)';
    c.fillRect(-84, -5, 168, 10);
    // White centreline, the bow's number, the stern's stripes.
    c.strokeStyle = S.marks;
    c.lineWidth = 0.9;
    c.setLineDash([6, 4]);
    c.beginPath();
    c.moveTo(-80, 0);
    c.lineTo(80, 0);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = S.marks;
    c.font = 'bold 13px Inter, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('9', 64, 0.8);
    c.fillStyle = 'rgba(255,255,255,0.6)';
    for (const y of [-12, -6, 0, 6, 12]) c.fillRect(-82, y - 1.2, 5, 2.4);
    c.restore();
    // The lifts, in a darker wood.
    c.strokeStyle = 'rgba(40,25,10,0.5)';
    c.lineWidth = 0.6;
    c.strokeRect(-6, -8, 12, 12);
    c.strokeRect(34, -8, 12, 12);
    // Prop fighters parked aft, wings folded, in rows.
    for (const x of [-72, -64, -56, -48]) for (const y of [-9, -2.5, 4]) propPlane(c, x, y, 0, S.jets);
    // The island and its funnel (with a little smoke stain).
    islandBlock(c, S, -10, 10.5, 24, 7.5);
    c.fillStyle = '#1b2228';
    c.beginPath();
    c.roundRect(2, 11.6, 8, 5, 1.5);
    c.fill();
    c.fillStyle = '#0c1014';
    c.beginPath();
    c.ellipse(6, 14.1, 2.8, 1.6, 0, 0, Math.PI * 2);
    c.fill();
    edge(c, WW2HULL, 'rgba(15,20,25,0.8)', 1.2);
    c.restore();
  }

  const HULLS = { cvn, lhd, cvs, ghost, ww2 };
  const OUTLINES = { cvn: CVN, lhd: LHD, cvs: CVS, ghost: GHOST, ww2: WW2HULL };

  /** The looks of this round, in the picker's order. */
  const LOOKS = {
    'free-cvn': { hull: 'cvn', paint: 'navy', name: 'Supercarrier' },
    'free-lhd': { hull: 'lhd', paint: 'haze', name: 'Assault Ship' },
    'free-cvs': { hull: 'cvs', paint: 'pale', name: 'Ski-Jump' },
    'ch1-night': { hull: 'cvn', paint: 'night', name: 'Night Ops' },
    'ch2-desert': { hull: 'lhd', paint: 'desert', name: 'Sandstorm' },
    'ch3-ghost': { hull: 'ghost', paint: 'ghost', name: 'Ghost' },
    'ch4-ww2': { hull: 'ww2', paint: 'teak', name: 'Pacific 44' },
    'boss-gold': { hull: 'cvn', paint: 'gold', name: 'Admiral' },
  };
  // Sandstorm: a light splinter camo on the assault ship's deck.
  PAINTS.desert = Object.assign({}, PAINTS.desert, {
    camo: [
      ['#7d7059', -86, -16, -60, -16, -72, 0, -86, 4],
      ['#a39577', -40, 16, -20, -4, -4, 4, -18, 16],
      ['#7d7059', 10, -16, 34, -16, 20, 2],
      ['#a39577', 50, 16, 64, 0, 84, 8, 70, 16],
    ],
  });

  window.CARRIER_LOOKS = LOOKS;
  window.CARRIER_OUTLINES = OUTLINES;
  window.paintCarrierLook = (ctx, id) => {
    const L = LOOKS[id];
    HULLS[L.hull](ctx, PAINTS[L.paint]);
  };
})();
