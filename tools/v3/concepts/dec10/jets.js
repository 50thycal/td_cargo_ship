// Concept round 2026-12-10 (dec10), the enemy Strike Jet (threat 'strafer'):
// five airframes in the old jet's footprint (x -31..30, y -22..22, drawn at
// PLANE_SCALE 1.35 like src/v3/ui/vectors.ts). The original the player liked
// (before art round 2) is copied here as ORIGINAL from vectors.ts airframe():
// light grey, a white outline, red roundels. Browser script: window.JETS.
(() => {
  const TAU = Math.PI * 2;
  const poly = (c, p, mirror = false) => {
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    if (mirror) for (let i = p.length - 2; i >= 0; i -= 2) c.lineTo(p[i], -p[i + 1]);
    c.closePath();
  };
  const both = (p) => p.map((v, i) => (i % 2 ? -v : v));
  const fill = (c, p, col, mirror = false) => {
    c.fillStyle = col;
    c.beginPath();
    poly(c, p, mirror);
    c.fill();
  };
  const lines = (c, p, col, w) => {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    for (let i = 0; i < p.length; i += 4) {
      c.moveTo(p[i], p[i + 1]);
      c.lineTo(p[i + 2], p[i + 3]);
    }
    c.stroke();
  };
  const mirrorLines = (p) => [...p, ...both(p)];
  const ell = (c, x, y, rx, ry, col, a = 0) => {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, rx, ry, a, 0, TAU);
    c.fill();
  };
  /** The far (starboard, +y) half a shade darker: light from the upper left. */
  function farHalf(c, path, k = 0.16) {
    c.save();
    c.beginPath();
    path();
    c.clip();
    c.fillStyle = `rgba(0,0,0,${k})`;
    c.fillRect(-40, 0, 80, 30);
    c.restore();
  }
  function roundel(c, x, y, r, { ring = '#f2f4f6' } = {}) {
    ell(c, x, y, r + 0.6, r + 0.6, ring);
    ell(c, x, y, r, r, '#d94a3a');
    ell(c, x - r * 0.3, y - r * 0.3, r * 0.3, r * 0.3, 'rgba(255,255,255,0.35)');
  }
  function canopy(c, x, len, w, { glass = '#9fd3ef', frame = '#26323c' } = {}) {
    ell(c, x, 0, len + 0.9, w + 0.8, frame);
    const g = c.createLinearGradient(x, -w, x, w);
    g.addColorStop(0, '#d9f1ff');
    g.addColorStop(0.45, glass);
    g.addColorStop(1, '#3f7ea3');
    ell(c, x, 0, len, w, g);
    lines(c, [x - len * 0.35, -w, x - len * 0.35, w], frame, 0.55);
    ell(c, x + len * 0.3, -w * 0.38, len * 0.35, w * 0.22, 'rgba(255,255,255,0.85)', -0.08);
  }
  function nozzle(c, x, y, r, glow) {
    ell(c, x, y, r * 0.75, r, '#23272d');
    if (glow > 0) {
      const g = c.createRadialGradient(x - 1, y, 0, x - 1, y, r * 2.4);
      g.addColorStop(0, `rgba(255,236,170,${glow})`);
      g.addColorStop(0.4, `rgba(255,160,70,${glow * 0.8})`);
      g.addColorStop(1, 'rgba(255,120,40,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x - 1, y, r * 2.4, 0, TAU);
      c.fill();
    }
  }

  // --- The original (before art round 2), as it was -----------------------------
  const ORIG = [28, 0, 10, -4, -2, -4, -16, -22, -22, -22, -14, -4, -22, -4, -28, -11, -31, -11, -28, 0];
  function original(c, shadow) {
    c.fillStyle = shadow ? '#000' : '#8f99a3';
    c.strokeStyle = '#f2f4f6';
    c.lineWidth = 2;
    c.lineJoin = 'miter';
    c.beginPath();
    poly(c, ORIG, true);
    c.fill();
    if (shadow) return;
    c.stroke();
    ell(c, 14, 0, 5, 2.5, '#9fd3ef');
    for (const wy of [-14, 14]) ell(c, -12, wy, 3, 3, '#d94a3a');
  }

  // --- A: the original, refitted ----------------------------------------------------
  // Same outline, same light grey, white edge and red roundels; the body
  // rounded with a lit spine, intakes, a framed glass canopy, panel lines on
  // the wings, flaps, a shaded far half and a burner can.
  function refit(c, shadow) {
    const path = () => poly(c, ORIG, true);
    c.lineJoin = 'miter';
    c.fillStyle = shadow ? '#000' : '#8f99a3';
    c.beginPath();
    path();
    c.fill();
    if (shadow) return;
    // Wings a shade lighter than the body, shaded far half.
    farHalf(c, path, 0.17);
    fill(c, [10, -3, 26, -0.7, 26, 0, -26, 0, -26, -2.6, -2, -3], '#a7b0b9');
    c.fillStyle = 'rgba(0,0,0,0.15)';
    c.fillRect(-26, 0.3, 50, 2.8);
    // The intakes either side of the cockpit.
    for (const s of [-1, 1]) {
      fill(c, [6, s * 3.2, 1, s * 4.6, -4, s * 4.6, -4, s * 3.4], '#2a3139');
      lines(c, [6, s * 3.2, -4, s * 3.4], 'rgba(255,255,255,0.4)', 0.4);
    }
    // Panel lines: the wing roots, the flaps, the leading-edge line, a
    // seam behind the cockpit, the tailplanes' hinges.
    lines(
      c,
      mirrorLines([
        -3, -6, -17, -20.4,
        -10.6, -12, -18.5, -12,
        -14.8, -15, -19.2, -21,
        -23, -5.6, -28.4, -10,
        -20, -4, -20, -1.5,
        6, -3.8, 6, -1.4,
      ]),
      'rgba(30,38,46,0.5)',
      0.55,
    );
    lines(c, [20, 0, -26, 0], 'rgba(30,38,46,0.35)', 0.5);
    // Wing-tip rails.
    for (const s of [-1, 1]) fill(c, [-15.4, s * 21.2, -22.6, s * 21.2, -22.2, s * 22.4, -15.8, s * 22.4], '#c9d1d8');
    canopy(c, 14, 5.6, 2.3);
    for (const wy of [-14, 14]) roundel(c, -12, wy, 2.8);
    // A red band on the fin tips: an enemy's.
    for (const s of [-1, 1]) fill(c, [-28.4, s * 9, -30.6, s * 9, -31, s * 11, -28, s * 11], '#d94a3a');
    nozzle(c, -27.6, 0, 2.2, 0.5);
    c.strokeStyle = '#f2f4f6';
    c.lineWidth = 2;
    c.beginPath();
    path();
    c.stroke();
  }

  // --- B: the original, sharpened ---------------------------------------------------
  // The same layout, the lines tightened: a needle nose, wings swept a touch
  // more with a dogtooth, twin fins; a two-tone grey splinter scheme, red
  // wingtips, missiles on the rails and twin burners.
  const SHARP = [30, 0, 22, -1.6, 12, -3.4, 3, -4.4, -2, -4.4, -17, -21.5, -22.5, -21.5, -15, -6, -21, -5, -24, -12.5, -28, -12.5, -27, -4, -30, -3.6, -30, 0];
  function sharp(c, shadow) {
    const path = () => poly(c, SHARP, true);
    c.lineJoin = 'miter';
    c.fillStyle = shadow ? '#000' : '#98a2ac';
    c.beginPath();
    path();
    c.fill();
    if (shadow) return;
    // Splinter camouflage, darker grey.
    c.save();
    c.beginPath();
    path();
    c.clip();
    for (const p of [
      [-4, -4.4, -12, -12, -10, -18, -20, -22, -26, -22, -18, -8],
      [-2, 4.4, -8, 9, -16, 21, -22, 22, -18, 10, -10, 4],
      [8, -3.6, 2, -4.6, -8, 0, 4, 3],
      [-20, -5, -27, -13, -29, -8, -24, 0],
    ])
      fill(c, p, '#6f7984');
    c.restore();
    farHalf(c, path, 0.15);
    fill(c, [22, -0.8, 12, -2.2, -26, -2, -26, 0, 22, 0], 'rgba(255,255,255,0.18)');
    // Intakes under the wing roots.
    for (const s of [-1, 1]) {
      fill(c, [5, s * 4.4, 0, s * 6.2, -6, s * 6.2, -6, s * 4.4], '#252b32');
      lines(c, [5, s * 4.4, -6, s * 4.6], 'rgba(255,255,255,0.35)', 0.4);
    }
    lines(
      c,
      mirrorLines([
        -2, -4.4, -12, -9,
        -12.6, -15.2, -20.8, -15.2,
        -15, -6, -22.6, -21,
        -22, -5, -26, -12,
        16, -2.6, 16, 2.6,
      ]),
      'rgba(28,34,42,0.5)',
      0.5,
    );
    // Red wingtips.
    for (const s of [-1, 1]) fill(c, [-16.2, s * 19.4, -21.8, s * 19.4, -22.5, s * 21.5, -17, s * 21.5], '#d94a3a');
    // A missile on each wingtip rail.
    for (const s of [-1, 1]) {
      c.fillStyle = '#eef1f3';
      c.fillRect(-21, s * 22.6 - 0.7, 11, 1.4);
      fill(c, [-10, s * 22.6 - 0.7, -8.4, s * 22.6, -10, s * 22.6 + 0.7], '#eef1f3');
      c.fillStyle = '#d94a3a';
      c.fillRect(-12.2, s * 22.6 - 0.7, 1, 1.4);
    }
    canopy(c, 15.5, 5.8, 2.1);
    for (const wy of [-12.5, 12.5]) roundel(c, -10.5, wy, 2.6);
    nozzle(c, -29.4, -1.9, 1.7, 0.45);
    nozzle(c, -29.4, 1.9, 1.7, 0.45);
    c.strokeStyle = '#f2f4f6';
    c.lineWidth = 1.8;
    c.beginPath();
    path();
    c.stroke();
  }

  // --- C: Flanker (Su-27) ------------------------------------------------------------
  // Long and lean: a drooped needle nose, a bubble canopy, the big LERX
  // sweeping into a wide cranked wing, two engines wide apart with the
  // tail "sting" between them, twin fins. Pale blue-grey two-tone camo.
  const FLANKER = [30, 0, 24, -1.6, 15, -2.6, 8, -3.2, 1, -6.4, -6, -8, -17, -21, -21, -21, -18.5, -8, -22, -7, -27, -15, -30.5, -15, -28, -6.8, -30, -5.6, -30, -2.2, -27, -1.6, -32.5, -0.8, -32.5, 0];
  function flanker(c, shadow) {
    const path = () => poly(c, FLANKER, true);
    c.lineJoin = 'miter';
    c.fillStyle = shadow ? '#000' : '#a8b6c2';
    c.beginPath();
    path();
    c.fill();
    if (shadow) return;
    c.save();
    c.beginPath();
    path();
    c.clip();
    for (const p of [
      [0, -6.4, -8, -12, -14, -20, -22, -20, -14, -9, -4, -5],
      [-6, 8, -10, 14, -16, 21, -22, 21, -17, 10],
      [-22, -7, -27, -15, -31, -15, -26, -5],
      [6, 3.2, 0, 0, 6, -3],
    ])
      fill(c, p, '#7b8d9c');
    c.restore();
    farHalf(c, path, 0.15);
    // The two engine nacelles under the wing, their spine between.
    for (const s of [-1, 1]) {
      fill(c, [-2, s * 2.6, -2, s * 6, -28, s * 5.6, -28, s * 2.6], 'rgba(0,0,0,0.12)');
      lines(c, [-2, s * 6, -28, s * 5.6], 'rgba(28,34,42,0.45)', 0.5);
    }
    fill(c, [26, -0.6, 14, -1.8, -24, -1.4, -24, 0, 26, 0], 'rgba(255,255,255,0.2)');
    lines(
      c,
      mirrorLines([
        1, -6.4, -18.5, -8,
        -9, -11.5, -18.4, -11.5,
        -13.6, -16.6, -19.6, -16.6,
        -22, -7, -28, -12,
      ]),
      'rgba(28,34,42,0.45)',
      0.5,
    );
    // Twin fins: slim blades over the nacelles.
    for (const s of [-1, 1]) {
      fill(c, [-16, s * 5.6, -24, s * 7.6, -27.4, s * 7.8, -26.4, s * 5.4], s < 0 ? '#cbd6df' : '#6f8191');
      fill(c, [-24.6, s * 7.2, -27.4, s * 7.8, -27, s * 6.6, -24.4, s * 6.4], '#d94a3a');
    }
    canopy(c, 15, 5, 2);
    for (const wy of [-14.5, 14.5]) roundel(c, -12.5, wy, 2.5);
    // A missile under each wingtip.
    for (const s of [-1, 1]) {
      c.fillStyle = '#eef1f3';
      c.fillRect(-21, s * 19 - 0.6, 10, 1.2);
    }
    nozzle(c, -30.4, -3.9, 1.7, 0.45);
    nozzle(c, -30.4, 3.9, 1.7, 0.45);
    c.strokeStyle = '#f2f4f6';
    c.lineWidth = 1.7;
    c.beginPath();
    path();
    c.stroke();
  }

  // --- D: Fulcrum (MiG-29) -----------------------------------------------------------
  // Shorter and stockier: a blunt nose, curved leading-edge root extensions,
  // two intakes slung under them, canted twin fins, a darker grey with a
  // red-tipped nose and tail.
  const FULCRUM = [27, 0, 21, -2, 13, -3, 6, -4, 1, -7, -4, -9.6, -15, -21, -20, -21, -18, -9.4, -21, -8.6, -26.6, -15, -30, -15, -27.6, -7.4, -28.6, -6.4, -28.6, -1.6, -26, 0];
  function fulcrum(c, shadow) {
    const path = () => poly(c, FULCRUM, true);
    c.lineJoin = 'round';
    c.fillStyle = shadow ? '#000' : '#7f8994';
    c.beginPath();
    path();
    c.fill();
    if (shadow) return;
    farHalf(c, path, 0.18);
    // The raised fuselage hump between the engines.
    fill(c, [22, -1, 10, -2.6, -22, -2.4, -24, 0, 22, 0], 'rgba(255,255,255,0.16)');
    // Intakes: two boxes under the LERX, their dark mouths.
    for (const s of [-1, 1]) {
      fill(c, [4, s * 3.6, 4, s * 7.2, -2, s * 7.4, -2, s * 3.6], '#59626c');
      fill(c, [4, s * 3.8, 4, s * 7, 2.6, s * 7, 2.6, s * 3.8], '#1d2228');
      lines(c, [-2, s * 7.4, -26, s * 6.8], 'rgba(28,34,42,0.5)', 0.5);
    }
    lines(
      c,
      mirrorLines([
        -4, -9.6, -18, -9.4,
        -9.8, -14, -17.2, -14,
        -13, -18.4, -19.2, -18.4,
        -21, -8.6, -27.6, -13,
      ]),
      'rgba(28,34,42,0.5)',
      0.5,
    );
    // The two fins, canted out (one lit, one in shade).
    for (const s of [-1, 1]) {
      fill(c, [-14, s * 6.4, -22.6, s * 10, -26, s * 10.6, -25, s * 7], s < 0 ? '#b2bcc6' : '#5d6772');
      fill(c, [-23.2, s * 9.6, -26, s * 10.6, -25.8, s * 9.2, -23.4, s * 8.6], '#d94a3a');
    }
    // A red nose cone.
    fill(c, [27, 0, 24, -1.2, 23, 0, 24, 1.2], '#d94a3a');
    canopy(c, 13.5, 4.8, 2.1);
    for (const wy of [-15, 15]) roundel(c, -12, wy, 2.6);
    nozzle(c, -28.8, -3.6, 2, 0.45);
    nozzle(c, -28.8, 3.6, 2, 0.45);
    c.strokeStyle = '#f2f4f6';
    c.lineWidth = 1.8;
    c.beginPath();
    path();
    c.stroke();
  }

  // --- E: Striker (a heavy strike fighter, Su-34/F-4-ish) -----------------------------
  // Chunky and broad: a wide flat nose with side-by-side seats, big boxy
  // intakes, a wide wing with bombs on pylons, a single broad fin and twin
  // burners. Olive-grey with a sand top. Reads as "the one that hits ships".
  const STRIKER = [29, 0, 26, -3.2, 18, -5, 8, -5.6, 2, -8.4, -5, -9, -15, -21.5, -21.5, -21.5, -18.5, -9, -22, -9, -27.6, -14, -31, -14, -28.6, -6.6, -30.6, -5, -30.6, 0];
  function striker(c, shadow) {
    const path = () => poly(c, STRIKER, true);
    c.lineJoin = 'round';
    c.fillStyle = shadow ? '#000' : '#8b8f7c';
    c.beginPath();
    path();
    c.fill();
    if (shadow) return;
    c.save();
    c.beginPath();
    path();
    c.clip();
    for (const p of [
      [2, -8.4, -6, -14, -12, -21, -18, -21, -12, -9],
      [0, 8, -8, 12, -14, 21, -20, 21, -16, 9],
      [24, -3.4, 18, 0, 24, 3.4, 29, 0],
    ])
      fill(c, p, '#a9a688');
    c.restore();
    farHalf(c, path, 0.17);
    fill(c, [24, -2, 10, -3.6, -26, -2.8, -26, 0, 24, 0], 'rgba(255,255,255,0.14)');
    for (const s of [-1, 1]) {
      fill(c, [6, s * 5.6, 6, s * 9.4, -4, s * 9.4, -4, s * 5.6], '#5a5e4e');
      fill(c, [6, s * 5.8, 6, s * 9.2, 4.4, s * 9.2, 4.4, s * 5.8], '#1d2026');
    }
    lines(
      c,
      mirrorLines([
        -5, -9, -18.5, -9,
        -10.4, -14.2, -18.8, -14.2,
        -22, -9, -28.6, -12.4,
        18, -5, 18, 5,
      ]),
      'rgba(28,30,24,0.5)',
      0.55,
    );
    // Bombs on pylons under each wing.
    for (const s of [-1, 1]) {
      ell(c, -10, s * 15.6, 4.6, 1.6, '#3b3f36');
      fill(c, [-14.6, s * 15.6, -16.2, s * 14, -16.2, s * 17.2], '#3b3f36');
      ell(c, -8.6, s * 15.2, 1.6, 0.45, 'rgba(255,255,255,0.3)');
      c.fillStyle = '#d94a3a';
      c.fillRect(-7.2, s * 15.6 - 1.4, 0.8, 2.8);
    }
    // A broad single fin on the centreline, in shade on its far side.
    fill(c, [-12, 0, -24, -1.6, -29.4, -1.4, -29.4, 0], '#b2b49a');
    fill(c, [-12, 0, -24, 1.6, -29.4, 1.4, -29.4, 0], '#5c604f');
    fill(c, [-26.4, -1.5, -29.4, -1.4, -29.4, 1.4, -26.4, 1.5], '#d94a3a');
    // Side-by-side cockpit: a wide canopy.
    ell(c, 15, 0, 5.4, 3.7, '#26323c');
    const g = c.createLinearGradient(15, -3, 15, 3);
    g.addColorStop(0, '#d9f1ff');
    g.addColorStop(0.45, '#9fd3ef');
    g.addColorStop(1, '#3f7ea3');
    ell(c, 15, 0, 4.6, 3, g);
    lines(c, [13.4, -3, 13.4, 3], '#26323c', 0.6);
    ell(c, 17, -1.6, 1.6, 0.5, 'rgba(255,255,255,0.85)');
    for (const wy of [-17.5, 17.5]) roundel(c, -15, wy, 2.4);
    nozzle(c, -30.6, -2.8, 2.1, 0.5);
    nozzle(c, -30.6, 2.8, 2.1, 0.5);
    c.strokeStyle = '#f2f4f6';
    c.lineWidth = 2;
    c.beginPath();
    path();
    c.stroke();
  }

  const JETS = {
    original: { name: 'The original', paint: original, nozzles: [[-27, 0]] },
    refit: { name: 'Original, refitted', paint: refit, nozzles: [[-28.6, 0]] },
    sharp: { name: 'Original, sharpened', paint: sharp, nozzles: [[-30.4, -1.9], [-30.4, 1.9]] },
    flanker: { name: 'Flanker', paint: flanker, nozzles: [[-31.2, -3.9], [-31.2, 3.9]] },
    fulcrum: { name: 'Fulcrum', paint: fulcrum, nozzles: [[-29.6, -3.6], [-29.6, 3.6]] },
    striker: { name: 'Striker', paint: striker, nozzles: [[-31.4, -2.8], [-31.4, 2.8]] },
  };

  const PLANE_SCALE = 1.35;

  function star(c, x, y, r) {
    c.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      const rr = k % 2 ? r * 0.4 : r;
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
  }

  /** The jet in play, as vectors.ts drawPlane draws a strafer flying +x: the
   *  shadow on the water, the contrails, the guns (tracers to the gun lead),
   *  the engine glow, the airframe, its hit pips. */
  function drawRun(c, id, x, y, { t = 0, firing = true, hp = 3, pips = true } = {}) {
    const J = JETS[id];
    // Shadow far below.
    c.save();
    c.translate(x + 30, y + 50);
    c.scale(PLANE_SCALE * 0.9, PLANE_SCALE * 0.9);
    c.globalAlpha = 0.3;
    J.paint(c, true);
    c.restore();
    // Contrails.
    for (const s of [-1, 1]) {
      const grad = c.createLinearGradient(x, 0, x - 170, 0);
      grad.addColorStop(0, 'rgba(235,240,245,0.55)');
      grad.addColorStop(1, 'rgba(235,240,245,0)');
      c.strokeStyle = grad;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x - 8, y + s * 20 * PLANE_SCALE);
      c.lineTo(x - 170, y + s * 20 * PLANE_SCALE);
      c.stroke();
    }
    if (firing) {
      const nose = 26 * PLANE_SCALE;
      const flick = Math.floor(t * 30) % 2;
      c.save();
      c.strokeStyle = 'rgba(255,224,120,0.9)';
      c.lineWidth = 2;
      c.setLineDash([10, 9]);
      c.lineDashOffset = -t * 400;
      for (const dy of [-6, 6]) {
        c.beginPath();
        c.moveTo(x + nose, y + dy);
        c.lineTo(x + 70, y + dy * 4);
        c.stroke();
      }
      c.setLineDash([]);
      c.fillStyle = flick ? 'rgba(255,240,170,0.95)' : 'rgba(255,190,90,0.9)';
      star(c, x + nose + 4, y, flick ? 9 : 6);
      c.restore();
    }
    c.save();
    c.translate(x, y);
    c.scale(PLANE_SCALE, PLANE_SCALE);
    const glow = 0.6 + 0.4 * Math.sin(t * 40);
    c.fillStyle = `rgba(255,170,80,${glow})`;
    c.beginPath();
    for (const [nx, ny] of J.nozzles) {
      c.moveTo(nx + 2.1, ny);
      c.arc(nx, ny, 2.1, 0, TAU);
    }
    c.fill();
    J.paint(c, false);
    c.restore();
    if (pips) {
      // hpPips: three red bars over it.
      const n = 3, w = 16, gap = 2;
      const tw = n * w + (n - 1) * gap;
      c.fillStyle = 'rgba(10,14,18,0.85)';
      c.fillRect(x - tw / 2 - 2, y - 44 - 2, tw + 4, 10);
      for (let i = 0; i < n; i++) {
        c.fillStyle = i < hp ? '#ff8a73' : 'rgba(255,255,255,0.15)';
        c.fillRect(x - tw / 2 + i * (w + gap), y - 44, w, 6);
      }
    }
  }

  window.JETS = { JETS, drawRun, PLANE_SCALE };
})();
