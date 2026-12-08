// Art round 3 (docs/design/v3-art-redraw-r3.md): the assets the player marked
// "fix" in art review round 3, painted for the sprite cache (art.ts `stamp`)
// in the style of rounds 1 and 2: top-down flat vector, panel lines, a few
// shading planes (the light from the upper left, the far half a shade
// darker), small mechanical parts. Each painter draws about its centre,
// nose along +x, inside the footprint of the shape it replaces. What moves
// (props, glows, beacons, the launcher's raise) is drawn live by the callers.
//
//   paintB52          Bomber Wing's bomber (a B-52, our pale blue)
//   paintScreenDrone  Drone Screen's drone (a little delta loitering drone)
//   paintTorpedo      the enemy torpedo (a heavyweight torpedo under water)
//   paintLaunchSub    the enemy launch submarine (a missile boat surfaced)
//   paintMissileTruck the enemy missile truck (an 8x8 TEL)
//   paintRadarPost    your shore radar post (a station with its dish)

import { poly } from './art';
import { farHalf, lines, star5 } from './planes';

const SHADOW = '#000';

// --- Bomber Wing's bomber: a B-52 -------------------------------------------

/** Our heavy bomber's colours: the Air Strike jet's pale blue family, a shade
 *  deeper so the big airframe doesn't glare, the same blue roundels. */
const BUFF = {
  skin: '#bccfe3',
  light: '#d9e6f3',
  dark: '#97adc4',
  edge: '#f4f9ff',
  panel: 'rgba(37,66,104,0.42)',
  blue: '#2563eb',
  pod: '#a9bdd2',
};

/** Footprint: x -47..47, y -53..53 (the old bomber's 92 x 104). */
export const B52_BOX = { w: 100, h: 112, ox: 50, oy: 56 };
// One side, nose to tail: the long slim body (a glazed nose, a slight waist),
// the shoulder wing swept back to its tip, the tailplane.
const B52_BODY = [46, 0, 45, -2, 42.5, -3.6, 37, -4.6, 20, -5, 10, -5, -14, -4.6, -30, -4, -36, -3.6, -46, -2, -46.5, 0];
const B52_WING = [14, -4.8, -20.5, -48.5, -24, -52.5, -29, -52.5, -27.5, -47, -4, -4.8];
const B52_TAILPLANE = [-31.5, -3.8, -41.5, -17.5, -45, -17.5, -44.5, -3];
/** The engine pods a side (two engines each): where each hangs (y), its
 *  intake (x). The callers glow the nozzles at x - 13. */
export const B52_PODS: readonly { y: number; x: number }[] = [
  { y: 15, x: 9.5 },
  { y: 30.5, x: -2.5 },
];
/** The bomb bay (the callers open its doors over the target). */
export const B52_BAY = { x0: -12, x1: 7, y: 3.6 };

const flipY = (pts: readonly number[]) => pts.map((v, i) => (i % 2 ? -v : v));

export function paintB52(c: CanvasRenderingContext2D, shadow: boolean): void {
  const P = BUFF;
  c.lineJoin = 'round';
  // The wings and tailplane first (the body lies over their roots). The
  // near wing (-y, the light's side) lit, the far one a shade darker.
  for (const s of [-1, 1]) {
    const w = s < 0 ? B52_WING : flipY(B52_WING);
    c.fillStyle = shadow ? SHADOW : s < 0 ? P.skin : P.dark;
    c.beginPath();
    poly(c, w);
    c.fill();
    if (!shadow) {
      c.strokeStyle = P.edge;
      c.lineWidth = 1.1;
      c.stroke();
      // The leading edge lit, the flaps and spoilers, the fuel panels.
      c.fillStyle = s < 0 ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.14)';
      c.beginPath();
      poly(c, [14, s * 4.8, -20.5, s * 48.5, -21.8, s * 46, 10.5, s * 6.4]);
      c.fill();
      lines(
        c,
        [
          -3, s * 5.2, -24, s * 38,
          -10.5, s * 5, -26.6, s * 30,
          -16.5, s * 12, -25.4, s * 27,
          -25.5, s * 40, -28.4, s * 49,
          2, s * 12, -10, s * 30,
          8, s * 8, -14.5, s * 41,
        ],
        P.panel,
        0.55,
      );
      // A blue roundel with its white star on each wing.
      c.fillStyle = P.blue;
      c.beginPath();
      c.arc(-19, s * 39.5, 3.6, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffffff';
      star5(c, -19, s * 39.5, 2.7);
    }
    const tp = s < 0 ? B52_TAILPLANE : flipY(B52_TAILPLANE);
    c.fillStyle = shadow ? SHADOW : s < 0 ? P.skin : P.dark;
    c.beginPath();
    poly(c, tp);
    c.fill();
    if (!shadow) {
      c.strokeStyle = P.edge;
      c.lineWidth = 1;
      c.stroke();
      lines(c, [-38.5, s * 4, -43.6, s * 14.5], P.panel, 0.5);
    }
  }
  // The engine pods: two engines side by side on a pylon, the intakes dark,
  // the nozzles sooty.
  for (const s of [-1, 1]) for (const p of B52_PODS) {
    const py = s * p.y;
    c.fillStyle = shadow ? SHADOW : P.pod;
    c.beginPath();
    c.roundRect(p.x - 13, py - 3.6, 14, 7.2, 2.6);
    c.fill();
    if (shadow) continue;
    c.strokeStyle = P.edge;
    c.lineWidth = 0.8;
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.32)';
    c.fillRect(p.x - 12, py - 3, 11, 1.2);
    lines(c, [p.x - 12, py, p.x, py, p.x - 6, py - 3.4, p.x - 6, py + 3.4], P.panel, 0.45);
    for (const e of [-1.7, 1.7]) {
      c.fillStyle = '#1d2733';
      c.beginPath();
      c.ellipse(p.x + 0.2, py + e, 0.9, 1.4, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#4a5562';
      c.beginPath();
      c.ellipse(p.x - 13, py + e, 0.8, 1.3, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
  // The drop tanks near the tips (a blue nose band on each).
  for (const s of [-1, 1]) {
    const ty = s * 43.5;
    c.fillStyle = shadow ? SHADOW : '#e4edf7';
    c.beginPath();
    c.ellipse(-16, ty, 9.5, 1.9, 0, 0, Math.PI * 2);
    c.fill();
    if (shadow) continue;
    c.strokeStyle = P.panel;
    c.lineWidth = 0.5;
    c.stroke();
    c.fillStyle = P.blue;
    c.fillRect(-8.2, ty - 1.3, 1.4, 2.6);
  }
  // The body.
  c.fillStyle = shadow ? SHADOW : P.skin;
  c.beginPath();
  poly(c, B52_BODY, true);
  c.fill();
  if (shadow) return;
  c.beginPath();
  poly(c, B52_BODY, true);
  farHalf(c, 0.14, -48, 48, 6);
  // The spine lit.
  c.fillStyle = P.light;
  c.fillRect(-40, -2.8, 80, 2);
  // Frames along the body, the bomb bay doors, the refuelling slipway.
  const B = B52_BAY;
  lines(
    c,
    [
      30, -4.7, 30, 4.7,
      22, -5, 22, 5,
      -18, -4.4, -18, 4.4,
      -26, -4.2, -26, 4.2,
      B.x1, 0.6, B.x0, 0.6,
      B.x1, B.y, B.x0, B.y,
      B.x1, 0.6, B.x1, B.y,
      B.x0, 0.6, B.x0, B.y,
      (B.x0 + B.x1) / 2, 0.6, (B.x0 + B.x1) / 2, B.y,
    ],
    P.panel,
    0.55,
  );
  c.strokeStyle = 'rgba(37,66,104,0.55)';
  c.lineWidth = 0.6;
  c.beginPath();
  c.rect(26, -1.2, 3, 2.4);
  c.stroke();
  // The fin, edge-on from above: a blade down the tail with the squadron's
  // blue band, and the tail gun's barbette.
  c.fillStyle = P.dark;
  c.beginPath();
  poly(c, [-27, -0.5, -46, -1.4, -46, 1.4, -27, 0.5]);
  c.fill();
  c.fillStyle = P.blue;
  c.fillRect(-44, -1.35, 4, 2.7);
  c.fillStyle = '#4a5562';
  c.beginPath();
  c.arc(-46.4, 0, 1.5, 0, Math.PI * 2);
  c.fill();
  // The cockpit glazing, its frames and a glint; the dark radome.
  c.fillStyle = '#2b3a4a';
  c.beginPath();
  c.ellipse(38.5, 0, 4.6, 3.6, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#7fc1ea';
  c.beginPath();
  c.ellipse(38.8, 0, 3.8, 2.9, 0, 0, Math.PI * 2);
  c.fill();
  lines(c, [38.8, -2.9, 38.8, 2.9, 36.4, -2.3, 41.2, -2.3], 'rgba(30,50,70,0.7)', 0.5);
  c.fillStyle = 'rgba(255,255,255,0.75)';
  c.beginPath();
  c.ellipse(40, -1.3, 1.6, 0.6, -0.3, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#3c4a58';
  c.beginPath();
  poly(c, [46, 0, 45, -2, 43.6, -2.9, 43.6, 2.9, 45, 2]);
  c.fill();
  // Antennas on the spine; a blue band round the nose.
  c.fillStyle = '#4a5562';
  for (const ax of [18, -4, -20]) c.fillRect(ax, -2.4, 1.4, 0.8);
  c.fillStyle = P.blue;
  c.fillRect(32.4, -4.75, 1.6, 9.5);
  c.strokeStyle = P.edge;
  c.lineWidth = 1.2;
  c.beginPath();
  poly(c, B52_BODY, true);
  c.stroke();
}

// --- Drone Screen's drone ---------------------------------------------------

/** A small delta-wing loitering drone in our colours (the old chevron's
 *  cyan): a seeker in the nose, canards, winglets with nav lights, the
 *  pusher prop drawn live at SCREEN_PROP. Footprint: x -10..13, y -10..10
 *  (the old chevron's -8..12 by 18). */
export const SCREEN_BOX = { w: 26, h: 24, ox: 12, oy: 12 };
export const SCREEN_PROP = { x: -9.8, r: 4.6 };
const SCREEN = {
  skin: '#7dd3fc',
  light: '#bae6fd',
  dark: '#38a4d8',
  edge: '#e0f4ff',
  panel: 'rgba(8,47,73,0.5)',
  blue: '#1d4ed8',
};
const SCREEN_WING = [6, -2, -5.5, -9.6, -8, -9.6, -7, -2.4];

function screenBody(p: CanvasPath): void {
  p.moveTo(13, 0);
  p.quadraticCurveTo(12, -2.3, 8, -2.4);
  p.lineTo(-7.5, -2);
  p.quadraticCurveTo(-9, -1.6, -9, 0);
  p.quadraticCurveTo(-9, 1.6, -7.5, 2);
  p.lineTo(8, 2.4);
  p.quadraticCurveTo(12, 2.3, 13, 0);
  p.closePath();
}

export function paintScreenDrone(c: CanvasRenderingContext2D, shadow: boolean): void {
  const P = SCREEN;
  c.lineJoin = 'round';
  for (const s of [-1, 1]) {
    c.fillStyle = shadow ? SHADOW : s < 0 ? P.skin : P.dark;
    c.beginPath();
    poly(c, s < 0 ? SCREEN_WING : flipY(SCREEN_WING));
    c.fill();
    if (shadow) continue;
    c.strokeStyle = P.edge;
    c.lineWidth = 0.7;
    c.stroke();
    // The elevon along the trailing edge, a winglet at the tip with its
    // nav light (red to port, green to starboard).
    lines(c, [-6.4, s * 3, -7.5, s * 8.6], P.panel, 0.5);
    c.fillStyle = '#1e6f99';
    c.fillRect(-8.4, s > 0 ? 8.6 : -9.8, 3.4, 1.2);
    c.fillStyle = s > 0 ? '#4ade80' : '#f87171';
    c.beginPath();
    c.arc(-4.6, s * 9.2, 0.85, 0, Math.PI * 2);
    c.fill();
    // A blue roundel.
    c.fillStyle = P.blue;
    c.beginPath();
    c.arc(-3.4, s * 5.4, 1.35, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(-3.4, s * 5.4, 0.5, 0, Math.PI * 2);
    c.fill();
  }
  // The canards near the nose.
  if (!shadow) {
    c.fillStyle = P.dark;
    for (const s of [-1, 1]) {
      c.beginPath();
      poly(c, [8.5, s * 2, 6.6, s * 4.8, 5.4, s * 4.8, 5.8, s * 2]);
      c.fill();
    }
  }
  c.fillStyle = shadow ? SHADOW : P.light;
  c.beginPath();
  screenBody(c);
  c.fill();
  if (shadow) return;
  c.beginPath();
  screenBody(c);
  farHalf(c, 0.18, -10, 14, 3);
  c.strokeStyle = P.edge;
  c.lineWidth = 0.7;
  c.beginPath();
  screenBody(c);
  c.stroke();
  // Panel lines, the warhead's yellow band, the motor's vents.
  lines(c, [6.5, -2.4, 6.5, 2.4, -2, -2.2, -2, 2.2, -4.6, -1, -7.4, -1, -4.6, 1, -7.4, 1], P.panel, 0.45);
  c.fillStyle = '#facc15';
  c.fillRect(8.2, -2.3, 0.9, 4.6);
  // The seeker: a dark glass dome with a cyan glint.
  c.fillStyle = '#0f2233';
  c.beginPath();
  c.ellipse(11.1, 0, 1.9, 1.5, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#67e8f9';
  c.beginPath();
  c.arc(11.6, -0.5, 0.55, 0, Math.PI * 2);
  c.fill();
  // The prop's hub at the tail.
  c.fillStyle = '#1e3a4f';
  c.beginPath();
  c.arc(-9.2, 0, 1.1, 0, Math.PI * 2);
  c.fill();
}

// --- The enemy torpedo --------------------------------------------------------

/** A heavyweight torpedo just under the surface: a slim steel body with a
 *  dark seeker nose and the enemy's red warhead band, the cruciform fins and
 *  the shroud of the contra-rotating props (drawn live at TORPEDO_PROP), a
 *  pale outline so it reads through the water. Footprint: x -17..15, y -5..5
 *  (the old ellipse's 28 by 8, a little longer for the fins). */
export const TORPEDO_BOX = { w: 36, h: 14, ox: 19, oy: 7 };
export const TORPEDO_PROP = { x: -16.4, r: 3.4 };

function torpedoBody(p: CanvasPath): void {
  p.moveTo(15, 0);
  p.bezierCurveTo(15, -2.9, 12.5, -3.4, 10, -3.4);
  p.lineTo(-9, -3.4);
  p.quadraticCurveTo(-13, -3.2, -15, -1.6);
  p.lineTo(-15, 1.6);
  p.quadraticCurveTo(-13, 3.2, -9, 3.4);
  p.lineTo(10, 3.4);
  p.bezierCurveTo(12.5, 3.4, 15, 2.9, 15, 0);
  p.closePath();
}

export function paintTorpedo(c: CanvasRenderingContext2D, fast: boolean): void {
  c.lineJoin = 'round';
  // The water over it: a soft dark halo.
  c.fillStyle = 'rgba(2,10,18,0.35)';
  c.beginPath();
  c.ellipse(-1, 0, 18, 6, 0, 0, Math.PI * 2);
  c.fill();
  // The fins: two seen flat, the upper one edge-on along the spine.
  c.fillStyle = '#2b3946';
  c.beginPath();
  poly(c, [-10.5, -3.2, -14.2, -6.2, -16, -6.2, -15, -2.6], true);
  c.fill();
  c.strokeStyle = 'rgba(220,235,245,0.55)';
  c.lineWidth = 0.6;
  c.stroke();
  // The body: steel, lit along the top, the far side in shade.
  c.fillStyle = '#4b5a66';
  c.beginPath();
  torpedoBody(c);
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = 'rgba(0,0,0,0.32)';
  c.fillRect(-16, 0.6, 32, 4);
  c.fillStyle = 'rgba(255,255,255,0.22)';
  c.fillRect(-14, -2.6, 25, 1.1);
  // Section joints, the guidance wire's dispenser, the warhead band.
  c.fillStyle = 'rgba(10,16,22,0.55)';
  for (const jx of [-6, 1.5, 6.5]) c.fillRect(jx, -3.5, 0.55, 7);
  c.fillStyle = fast ? '#ffb840' : '#e5483a';
  c.fillRect(7.6, -3.5, 2.2, 7);
  c.restore();
  // The seeker nose: dark, a glint.
  c.fillStyle = '#141c24';
  c.beginPath();
  c.ellipse(13.2, 0, 2.1, 2.7, 0, -Math.PI / 2, Math.PI / 2);
  c.lineTo(12.4, 2.6);
  c.lineTo(12.4, -2.6);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.6)';
  c.beginPath();
  c.ellipse(13.8, -1, 0.8, 0.5, -0.4, 0, Math.PI * 2);
  c.fill();
  // The upper fin edge-on, the prop shroud.
  c.fillStyle = '#22303c';
  c.fillRect(-15.6, -0.5, 5.4, 1);
  c.fillStyle = '#33424f';
  c.beginPath();
  c.roundRect(-16.6, -2, 2, 4, 0.6);
  c.fill();
  // The pale edge that carries it through the water.
  c.strokeStyle = 'rgba(232,244,252,0.85)';
  c.lineWidth = 0.9;
  c.beginPath();
  torpedoBody(c);
  c.stroke();
}

// --- The enemy launch submarine --------------------------------------------

/** A missile submarine surfaced, from above: a long dark hull (the bow round,
 *  the stern tapering to a cross of planes and the rudder), the sail forward
 *  with its planes and masts, the raised missile deck behind it (its hatches
 *  drawn live: LAUNCH_SUB_HATCHES), anechoic tiles, a red star on the sail,
 *  the sea washing over the bow and the stern. Footprint: x -56..52, y -15..15
 *  (the old hull's 100 by 22, plus the planes). */
export const LAUNCH_SUB_BOX = { w: 116, h: 36, ox: 60, oy: 18 };
/** The missile hatches: two rows, in the hull's frame. */
export const LAUNCH_SUB_HATCHES: readonly { x: number; y: number }[] = [-30, -22, -14, -6].flatMap((x) => [{ x, y: -2.9 }, { x, y: 2.9 }]);
const SUBX = {
  hull: '#26302f',
  light: '#38464a',
  dark: '#161d1d',
  edge: '#0a0f0f',
  deck: '#2f3a3b',
  rim: 'rgba(190,215,220,0.5)',
};

function launchHull(p: CanvasPath): void {
  p.moveTo(51, 0);
  p.bezierCurveTo(51, -7, 46, -10.5, 36, -10.5);
  p.lineTo(-24, -10.5);
  p.bezierCurveTo(-38, -10.5, -50, -6, -55, -1.6);
  p.lineTo(-55, 1.6);
  p.bezierCurveTo(-50, 6, -38, 10.5, -24, 10.5);
  p.lineTo(36, 10.5);
  p.bezierCurveTo(46, 10.5, 51, 7, 51, 0);
  p.closePath();
}

export function paintLaunchSub(c: CanvasRenderingContext2D): void {
  const P = SUBX;
  c.lineJoin = 'round';
  // The stern planes and the rudder, out past the hull's taper.
  c.fillStyle = P.dark;
  c.beginPath();
  poly(c, [-42, -6.5, -48, -14.5, -52.5, -14.5, -51, -5], true);
  c.fill();
  c.strokeStyle = P.rim;
  c.lineWidth = 0.7;
  c.stroke();
  c.fillStyle = P.dark;
  c.fillRect(-58, -1, 9, 2);
  // The hull.
  c.fillStyle = P.hull;
  c.beginPath();
  launchHull(c);
  c.fill();
  c.save();
  c.clip();
  // The far side in shade, the near side's light along the curve.
  c.fillStyle = 'rgba(0,0,0,0.3)';
  c.fillRect(-60, 2, 115, 10);
  c.fillStyle = 'rgba(200,225,230,0.08)';
  c.fillRect(-60, -9, 115, 3.5);
  // Anechoic tiles: a faint grid.
  c.strokeStyle = 'rgba(0,0,0,0.22)';
  c.lineWidth = 0.4;
  c.beginPath();
  for (let x = -52; x < 50; x += 4) {
    c.moveTo(x, -11);
    c.lineTo(x, 11);
  }
  for (const y of [-7.5, 7.5]) {
    c.moveTo(-56, y);
    c.lineTo(52, y);
  }
  c.stroke();
  c.restore();
  // The missile deck: a raised turtleback behind the sail, lit on top.
  c.fillStyle = P.deck;
  c.beginPath();
  c.roundRect(-35, -6.4, 34, 12.8, 3);
  c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.5)';
  c.lineWidth = 0.8;
  c.stroke();
  c.fillStyle = 'rgba(210,230,235,0.1)';
  c.fillRect(-34, -6, 32, 2.2);
  // The hatches' rims (the lids are drawn live).
  c.strokeStyle = 'rgba(190,215,220,0.35)';
  c.lineWidth = 0.6;
  for (const h of LAUNCH_SUB_HATCHES) {
    c.beginPath();
    c.arc(h.x, h.y, 2.6, 0, Math.PI * 2);
    c.stroke();
  }
  // Deck fittings: the escape trunks, cleats, a capstan, the towed-array
  // fairing along the far side.
  c.fillStyle = P.light;
  for (const [fx, fy] of [[33, 0], [-40, 0], [24, -6], [24, 6], [-46, -3.4], [-46, 3.4]] as const) {
    c.beginPath();
    c.arc(fx, fy, 1.1, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = 'rgba(0,0,0,0.45)';
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(-50, 8.6);
  c.lineTo(20, 8.6);
  c.stroke();
  // The sail's planes, then the sail: a long teardrop with the bridge
  // cockpit, the masts (periscopes, the radar, the snorkel) and a red star.
  c.fillStyle = P.dark;
  c.beginPath();
  c.roundRect(15, -12.5, 3.6, 25, 1.4);
  c.fill();
  c.strokeStyle = P.rim;
  c.lineWidth = 0.6;
  c.stroke();
  const sail = (p: CanvasPath) => {
    p.moveTo(26, 0);
    p.quadraticCurveTo(26, -4, 19, -4);
    p.lineTo(6, -3.4);
    p.quadraticCurveTo(2, -3, 2, 0);
    p.quadraticCurveTo(2, 3, 6, 3.4);
    p.lineTo(19, 4);
    p.quadraticCurveTo(26, 4, 26, 0);
    p.closePath();
  };
  c.fillStyle = '#1c2424';
  c.beginPath();
  sail(c);
  c.fill();
  c.strokeStyle = P.rim;
  c.lineWidth = 0.9;
  c.stroke();
  c.fillStyle = 'rgba(210,230,235,0.12)';
  c.fillRect(5, -3.2, 19, 1.4);
  c.fillStyle = '#0b1010';
  c.beginPath();
  c.roundRect(19.5, -1.8, 4, 3.6, 1);
  c.fill();
  c.fillStyle = '#56666a';
  for (const [mx, my] of [[15, -1.2], [12.5, 0.8], [10, -0.6], [7.5, 1]] as const) {
    c.beginPath();
    c.arc(mx, my, 0.85, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#c8372b';
  star5(c, 5.6, -1.2, 1.5);
  // Its outline, and the sea washing over the bow and the stern.
  c.strokeStyle = P.edge;
  c.lineWidth = 1.6;
  c.beginPath();
  launchHull(c);
  c.stroke();
  c.strokeStyle = 'rgba(235,248,255,0.55)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(50, -3);
  c.quadraticCurveTo(44, -1, 50, 3);
  c.moveTo(-49, -4);
  c.quadraticCurveTo(-43, 0, -49, 4);
  c.stroke();
}

// --- The enemy missile truck --------------------------------------------------

/** A tactical-ballistic-missile launcher from above: an 8x8 chassis (four
 *  axles, the tyres' tread), the twin cabs either side of the missile's nose,
 *  the engine deck, the launcher bed with the erector rails, stowage, a sand
 *  and olive camouflage, a red star on each cab roof. The missile lying on
 *  the bed is drawn live (it rises). Footprint (before TRUCK_SCALE): x
 *  -24..25, y -12..12 (the old truck's 47 by 22). */
export const MTRUCK_BOX = { w: 54, h: 28, ox: 27, oy: 14 };
const MT = {
  body: '#6f6646',
  light: '#8a8058',
  dark: '#4f4931',
  camo: '#5a6a3f',
  ink: '#1b1a14',
};

export function paintMissileTruck(c: CanvasRenderingContext2D): void {
  const P = MT;
  c.lineJoin = 'round';
  // Eight wheels a side: the tyres, their tread.
  for (const wx of [-17.5, -9.5, 7.5, 15.5]) for (const s of [-1, 1]) {
    c.fillStyle = '#141210';
    c.beginPath();
    c.roundRect(wx - 3.4, s > 0 ? 7.6 : -11.6, 6.8, 4, 1.3);
    c.fill();
    c.fillStyle = 'rgba(120,118,100,0.55)';
    for (let k = 0; k < 4; k++) c.fillRect(wx - 2.8 + k * 1.7, s > 0 ? 8.2 : -11, 0.7, 2.8);
  }
  // The chassis frame and the long bed.
  c.fillStyle = '#2a2a20';
  c.fillRect(-23, -6.4, 46, 12.8);
  c.fillStyle = P.body;
  c.strokeStyle = P.ink;
  c.lineWidth = 1.1;
  c.beginPath();
  c.rect(-23.5, -8.4, 33, 16.8);
  c.fill();
  c.stroke();
  // Camouflage patches over the bed.
  c.save();
  c.beginPath();
  c.rect(-23.5, -8.4, 33, 16.8);
  c.clip();
  c.fillStyle = P.camo;
  for (const [cx, cy, rx, ry, a] of [[-18, -5, 5, 2.6, 0.3], [-7, 5.5, 6, 2.4, -0.2], [3, -6, 4, 2.2, 0.5], [-12, 1, 3, 1.6, 0]] as const) {
    c.beginPath();
    c.ellipse(cx, cy, rx, ry, a, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = 'rgba(0,0,0,0.22)';
  c.fillRect(-24, 3, 34, 6);
  c.restore();
  // The erector's rails and its pivot at the back, the hydraulic rams.
  c.strokeStyle = '#2c2a1e';
  c.lineWidth = 0.9;
  c.beginPath();
  for (const ry of [-4.6, 4.6]) {
    c.moveTo(-22.5, ry);
    c.lineTo(8, ry);
  }
  c.stroke();
  c.fillStyle = '#3a3828';
  for (const ry of [-5.8, 5.8]) c.fillRect(-23.5, ry - 1.2, 3.4, 2.4);
  c.fillStyle = '#8f8a70';
  for (const ry of [-3.4, 3.4]) c.fillRect(-12, ry - 0.5, 14, 1);
  // Stowage boxes and the stabiliser jacks' housings along the sides.
  c.fillStyle = P.dark;
  c.strokeStyle = P.ink;
  c.lineWidth = 0.6;
  for (const [bx, s] of [[-21, -1], [-21, 1], [1.5, -1], [1.5, 1]] as const) {
    c.beginPath();
    c.rect(bx, s > 0 ? 7 : -9, 6, 2);
    c.fill();
    c.stroke();
  }
  // The engine deck between the cabs: louvres.
  c.fillStyle = P.dark;
  c.beginPath();
  c.rect(10, -4, 6, 8);
  c.fill();
  c.stroke();
  c.strokeStyle = 'rgba(15,14,10,0.6)';
  c.lineWidth = 0.5;
  c.beginPath();
  for (let k = 0; k < 4; k++) {
    c.moveTo(10.8 + k * 1.5, -3.4);
    c.lineTo(10.8 + k * 1.5, 3.4);
  }
  c.stroke();
  // The twin cabs, either side of the missile's nose: roof, windscreen,
  // a hatch, a red star; the bumper and the lights.
  for (const s of [-1, 1]) {
    const y0 = s > 0 ? 3 : -11;
    c.fillStyle = P.light;
    c.strokeStyle = P.ink;
    c.lineWidth = 1.1;
    c.beginPath();
    c.roundRect(10, y0, 14.5, 8, 2.2);
    c.fill();
    c.stroke();
    c.fillStyle = '#1e2a33';
    c.fillRect(21.4, y0 + 1.2, 1.8, 5.6);
    c.fillStyle = 'rgba(160,200,230,0.35)';
    c.fillRect(21.9, y0 + 1.6, 0.6, 2);
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.fillRect(11, y0 + 0.8, 9, 2);
    c.strokeStyle = 'rgba(27,26,20,0.6)';
    c.lineWidth = 0.6;
    c.beginPath();
    c.arc(14, y0 + 4, 1.5, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#c0392b';
    star5(c, 18, y0 + 4, 1.6);
  }
  c.fillStyle = '#2c2a20';
  c.fillRect(24.2, -9, 1.4, 18);
}

// --- Your radar post ----------------------------------------------------------

/** The shore radar station from above, in your mint (the shore battery's
 *  look): sandbags round an octagonal concrete pad, the equipment shelter
 *  with its door and cooling unit, a generator, a lattice mast with its
 *  warning light, cable runs to the radar's pedestal. The turning array is
 *  drawn live (RADAR_ARRAY). About (0, 0): the pad, radius 27 with the
 *  sandbags. `up` false: the station knocked out, greyed. */
export const RADAR_BOX = { w: 72, h: 72, ox: 36, oy: 36 };
export const RADAR_ARRAY = { x: 4, y: -4, r: 7 };
const MINT = '#8fe0a2';

export function paintRadarPost(c: CanvasRenderingContext2D, up: boolean): void {
  const line = up ? MINT : '#6b5a50';
  const soft = up ? 'rgba(143,224,162,0.55)' : '#5a4c44';
  c.lineJoin = 'round';
  // Sandbags round the lip.
  c.fillStyle = up ? '#5d5a44' : '#3b3530';
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    c.beginPath();
    c.ellipse(Math.cos(a) * 30, Math.sin(a) * 30, 6.5, 4.2, a + Math.PI / 2, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = 'rgba(0,0,0,0.25)';
  c.lineWidth = 0.6;
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    c.beginPath();
    c.moveTo(Math.cos(a) * 27.5, Math.sin(a) * 27.5);
    c.lineTo(Math.cos(a) * 32.5, Math.sin(a) * 32.5);
    c.stroke();
  }
  // The pad.
  c.fillStyle = up ? '#26332c' : '#2a2421';
  c.strokeStyle = soft;
  c.lineWidth = 2.5;
  c.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    c.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
  }
  c.closePath();
  c.fill();
  c.stroke();
  // Expansion joints in the concrete.
  c.strokeStyle = 'rgba(0,0,0,0.3)';
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(-24, 0);
  c.lineTo(24, 0);
  c.moveTo(0, -24);
  c.lineTo(0, 24);
  c.stroke();
  // Cable runs from the shelter and the generator to the pedestal.
  c.strokeStyle = up ? 'rgba(20,30,24,0.9)' : '#1f1a18';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(-8, 8);
  c.quadraticCurveTo(-2, 4, RADAR_ARRAY.x - 4, RADAR_ARRAY.y + 4);
  c.moveTo(14, 10);
  c.quadraticCurveTo(10, 4, RADAR_ARRAY.x + 4, RADAR_ARRAY.y + 4);
  c.stroke();
  // The equipment shelter: a flat-roofed box, roof seams, a door, the
  // cooling unit's fan.
  c.fillStyle = up ? '#3f5f4b' : '#3a3330';
  c.strokeStyle = line;
  c.lineWidth = 1.5;
  c.beginPath();
  c.rect(-20, 5, 15, 11);
  c.fill();
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.12)';
  c.fillRect(-19, 6, 13, 2.4);
  c.strokeStyle = 'rgba(0,0,0,0.35)';
  c.lineWidth = 0.6;
  c.beginPath();
  for (const sx of [-15, -10]) {
    c.moveTo(sx, 5.5);
    c.lineTo(sx, 15.5);
  }
  c.stroke();
  c.fillStyle = up ? '#1b3324' : '#241f1c';
  c.fillRect(-21.6, 8, 1.6, 5);
  c.fillStyle = up ? '#2f4a3a' : '#332c29';
  c.beginPath();
  c.rect(-17, 16, 6, 3);
  c.fill();
  c.strokeStyle = soft;
  c.lineWidth = 0.6;
  c.stroke();
  c.beginPath();
  c.arc(-14, 17.5, 1.1, 0, Math.PI * 2);
  c.stroke();
  // The generator: a box, its grille and exhaust.
  c.fillStyle = up ? '#33503f' : '#352e2b';
  c.strokeStyle = line;
  c.lineWidth = 1.2;
  c.beginPath();
  c.rect(9, 8, 10, 7);
  c.fill();
  c.stroke();
  c.strokeStyle = 'rgba(0,0,0,0.4)';
  c.lineWidth = 0.5;
  c.beginPath();
  for (let k = 0; k < 4; k++) {
    c.moveTo(10.5 + k * 2, 9);
    c.lineTo(10.5 + k * 2, 14);
  }
  c.stroke();
  c.fillStyle = '#141a16';
  c.beginPath();
  c.arc(17.6, 6.6, 1.2, 0, Math.PI * 2);
  c.fill();
  // The lattice mast: a square of legs, cross-bracing.
  c.strokeStyle = line;
  c.lineWidth = 1;
  c.beginPath();
  c.rect(-19, -19, 7, 7);
  c.moveTo(-19, -19);
  c.lineTo(-12, -12);
  c.moveTo(-12, -19);
  c.lineTo(-19, -12);
  c.stroke();
  // The radar's pedestal: a ring of bolts round the turntable.
  c.fillStyle = up ? '#1b3324' : '#241f1c';
  c.strokeStyle = line;
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(RADAR_ARRAY.x, RADAR_ARRAY.y, RADAR_ARRAY.r + 3, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = soft;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    c.beginPath();
    c.arc(RADAR_ARRAY.x + Math.cos(a) * (RADAR_ARRAY.r + 1), RADAR_ARRAY.y + Math.sin(a) * (RADAR_ARRAY.r + 1), 0.8, 0, Math.PI * 2);
    c.fill();
  }
}

/** The radar's planar array on its pedestal, turned to `aim` (the sweep's
 *  angle): a long panel of elements with its back frame, a feed arm, a
 *  bright edge facing the sweep. */
export function radarArray(c: CanvasRenderingContext2D, x: number, y: number, aim: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(aim);
  c.lineJoin = 'round';
  // The back frame and the drive housing.
  c.fillStyle = '#1b3324';
  c.beginPath();
  c.roundRect(-5.5, -4, 6, 8, 1.5);
  c.fill();
  c.strokeStyle = MINT;
  c.lineWidth = 1.2;
  c.stroke();
  // The panel: across the sweep, its face toward it.
  c.fillStyle = '#3f5f4b';
  c.beginPath();
  c.roundRect(0, -17, 5, 34, 1.2);
  c.fill();
  c.stroke();
  c.strokeStyle = 'rgba(10,30,18,0.7)';
  c.lineWidth = 0.6;
  c.beginPath();
  for (let k = -14; k <= 14; k += 3.5) {
    c.moveTo(0.6, k);
    c.lineTo(4.4, k);
  }
  c.moveTo(2.5, -16.5);
  c.lineTo(2.5, 16.5);
  c.stroke();
  c.fillStyle = '#c9f7d6';
  c.fillRect(4.4, -16, 1.2, 32);
  // The feed arm out in front.
  c.strokeStyle = MINT;
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(5, -6);
  c.lineTo(10, 0);
  c.lineTo(5, 6);
  c.stroke();
  c.fillStyle = MINT;
  c.beginPath();
  c.arc(10, 0, 1.4, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

// --- Battle damage: the cargo ships and the carrier ---------------------------

/** A repeatable pseudo-random 0..1 for item `i` of stream `n`. */
export function rnd(i: number, n: number): number {
  const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** A jagged hole: a ring of points round (x, y), radius r give or take. */
function jag(c: CanvasPath, x: number, y: number, r: number, seed: number, n = 9, rough = 0.45): void {
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const rr = r * (1 - rough / 2 + rough * rnd(seed + k, 31));
    if (k) c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8);
    else c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8);
  }
  c.closePath();
}

/** A hull outline for the damage to stay on: a square stern, a raked bow
 *  (the freighter's; near enough for the tanker). */
function hullClip(c: CanvasPath, L: number, B: number): void {
  c.moveTo(-L, -B);
  c.lineTo(L - 12, -B);
  c.quadraticCurveTo(L - 3, -B + 1, L, 0);
  c.quadraticCurveTo(L - 3, B - 1, L - 12, B);
  c.lineTo(-L, B);
  c.closePath();
}

/** Where a ship's hits landed: three spots along its deck (the house aft
 *  spared), the same for one ship every frame. In its frame, nose +x. */
export function shipHitSpots(L: number, B: number, seed: number): { x: number; y: number }[] {
  return [0, 1, 2].map((k) => ({
    x: L * (-0.42 + 0.42 * k + 0.16 * (rnd(seed, k + 1) - 0.5)),
    y: B * 0.55 * (rnd(seed, k + 7) - 0.5) * 2,
  }));
}

/** A cargo ship's battle damage, by how hurt it is (stage 1: one hit; 2:
 *  half its hull gone; 3: one hit from sinking): soot spreading from each
 *  hit, burnt and toppled containers, holes punched through the deck with
 *  torn plating curled back (glowing inside once it burns), a breach in the
 *  side with rust and soot running down. In the hull's frame. */
export function paintShipDamage(c: CanvasRenderingContext2D, L: number, B: number, stage: number, seed: number): void {
  const spots = shipHitSpots(L, B, seed).slice(0, Math.min(3, stage));
  c.save();
  c.beginPath();
  hullClip(c, L, B);
  c.clip();
  if (stage >= 3) {
    c.fillStyle = 'rgba(10,6,4,0.1)';
    c.fillRect(-L, -B, 2 * L, 2 * B);
  }
  spots.forEach((s, i) => {
    // The soot: a long dark smear, darkest at the hit.
    const r = B * (0.7 + 0.1 * stage);
    const soot = c.createRadialGradient(s.x, s.y, 0.5, s.x, s.y, r);
    soot.addColorStop(0, 'rgba(8,5,4,0.85)');
    soot.addColorStop(0.45, 'rgba(22,14,10,0.42)');
    soot.addColorStop(1, 'rgba(30,20,14,0)');
    c.fillStyle = soot;
    c.save();
    c.translate(s.x, s.y);
    c.scale(1.35, 1);
    c.translate(-s.x, -s.y);
    c.beginPath();
    c.arc(s.x, s.y, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
    // Burnt containers round it: black boxes edged in rust, one knocked
    // askew.
    for (let k = 0; k < 2; k++) {
      const bx = s.x - 6 + k * 4.6 + rnd(i * 5 + k, 3) * 1.5;
      const by = (k % 2 ? 1 : -1) * B * 0.36;
      c.save();
      c.translate(bx, by);
      c.rotate(k === 1 ? 0.5 * (rnd(i, 9) - 0.5) + 0.35 : 0.08 * (rnd(i + k, 4) - 0.5));
      c.fillStyle = k === 1 ? '#3a2018' : '#1d1410';
      c.fillRect(-2.1, -3.4, 4.2, 6.8);
      c.strokeStyle = 'rgba(176,84,40,0.5)';
      c.lineWidth = 0.6;
      c.strokeRect(-2.1, -3.4, 4.2, 6.8);
      c.strokeStyle = 'rgba(0,0,0,0.6)';
      c.beginPath();
      c.moveTo(-2.1, 0);
      c.lineTo(2.1, 0);
      c.stroke();
      c.restore();
    }
    // The hole: torn plating curled back round it (light edges), the dark
    // hole, an ember glow inside once the ship is burning.
    const hr = 2.4 + 0.5 * stage + rnd(i, 11);
    c.fillStyle = '#8b8f94';
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + rnd(i, 12);
      const px = s.x + Math.cos(a) * hr;
      const py = s.y + Math.sin(a) * hr * 0.8;
      c.beginPath();
      c.moveTo(px - Math.sin(a) * 1.1, py + Math.cos(a) * 1.1);
      c.lineTo(px + Math.cos(a) * (0.9 + 1.3 * rnd(k, i + 14)), py + Math.sin(a) * (0.9 + 1.3 * rnd(k, i + 14)));
      c.lineTo(px + Math.sin(a) * 1.1, py - Math.cos(a) * 1.1);
      c.closePath();
      c.fill();
    }
    c.fillStyle = '#050403';
    c.beginPath();
    jag(c, s.x, s.y, hr, i * 13 + seed);
    c.fill();
    if (stage >= 2) {
      const glow = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, hr);
      glow.addColorStop(0, 'rgba(255,170,70,0.9)');
      glow.addColorStop(0.6, 'rgba(200,60,20,0.55)');
      glow.addColorStop(1, 'rgba(120,20,10,0)');
      c.fillStyle = glow;
      c.beginPath();
      jag(c, s.x, s.y, hr * 0.8, i * 13 + seed + 5);
      c.fill();
    }
  });
  // A breach in the side, the hull plating peeled, rust and soot down it.
  if (stage >= 2) {
    const s = spots[1] ?? spots[0];
    const side = s.y >= 0 ? 1 : -1;
    c.fillStyle = 'rgba(120,52,24,0.75)';
    c.fillRect(s.x - 4, side * B - (side > 0 ? 2.4 : 0), 8, 2.4);
    c.fillStyle = '#050403';
    c.beginPath();
    jag(c, s.x + 1, side * B, 2.8, seed + 40, 7, 0.6);
    c.fill();
  }
  c.restore();
  // Dents along the rail: the edge pushed in where the breach is.
  if (stage >= 2) {
    const s = spots[1] ?? spots[0];
    const side = s.y >= 0 ? 1 : -1;
    c.strokeStyle = 'rgba(210,215,220,0.6)';
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(s.x - 5, side * (B - 0.4));
    c.lineTo(s.x - 2, side * (B - 1.6));
    c.lineTo(s.x + 1.5, side * (B - 0.8));
    c.lineTo(s.x + 4.5, side * (B - 1.9));
    c.stroke();
  }
}

/** A fire at (x, y) in the field's frame, `r` its size, `f` (0..1) its
 *  flicker: a glow, three tongues leaning downwind. */
export function flame(c: CanvasRenderingContext2D, x: number, y: number, r: number, f: number): void {
  // The glow on the deck and the water round it.
  const g = c.createRadialGradient(x, y, 0, x, y, r * 2.2);
  g.addColorStop(0, 'rgba(255,170,60,0.5)');
  g.addColorStop(1, 'rgba(255,90,30,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r * 2.2, 0, Math.PI * 2);
  c.fill();
  // Three tongues, each its own height and flicker, leaning downwind (up
  // and to the left, the smoke's way); an orange body, a yellow heart.
  const tongues = [
    [-0.55, 0.75, 1.3],
    [0.1, 1, 0],
    [0.6, 0.7, 2.6],
  ] as const;
  for (const [col, core] of [['rgba(236,72,28,0.9)', 1], ['rgba(255,140,48,0.95)', 0.78], ['rgba(255,236,150,0.95)', 0.45]] as const) {
    c.fillStyle = col;
    c.beginPath();
    for (const [dx, tall, ph] of tongues) {
      const fl = 0.5 + 0.5 * Math.sin(f * 6.283 + ph);
      const h = r * (1.1 + 1.1 * tall * (0.65 + 0.35 * fl)) * core;
      const w = r * 0.55 * core;
      const bx = x + dx * r;
      const tx = bx - h * 0.42;
      const ty = y - h * 0.8;
      c.moveTo(bx - w, y);
      c.quadraticCurveTo(bx - w, y - h * 0.45, tx, ty);
      c.quadraticCurveTo(bx + w * 0.6, y - h * 0.4, bx + w, y);
      c.quadraticCurveTo(bx, y + w * 0.6, bx - w, y);
    }
    c.fill();
  }
}
/** Where the carrier's damage goes, worst first: on the deck (x, y in the
 *  carrier's 86 by 22 frame, before its scale). */
export const CARRIER_HITS: readonly { x: number; y: number; r: number }[] = [
  { x: 30, y: -6, r: 5.5 },
  { x: -40, y: 8, r: 6 },
  { x: -2, y: -11, r: 4.8 },
  { x: 58, y: 4, r: 4.2 },
  { x: -66, y: -4, r: 4.6 },
];

/** The carrier's battle damage over its deck (either paint: the soot is
 *  dark, the torn plating and the embers light), in the deck's 86 by 22
 *  frame: `n` hits shown (1 to 5), worse as the hull drops. Scorch, holes
 *  through the flight deck with the plating curled back, a deck plate lifted,
 *  wrecked jets, the painted lines broken. */
export function paintCarrierDamage(c: CanvasRenderingContext2D, n: number, outline: (p: CanvasPath) => void): void {
  c.save();
  c.beginPath();
  outline(c);
  c.clip();
  CARRIER_HITS.slice(0, n).forEach((h, i) => {
    // Soot in a long smear (the wind drags it aft).
    const soot = c.createRadialGradient(h.x, h.y, 0.5, h.x, h.y, h.r * 3.4);
    soot.addColorStop(0, 'rgba(6,4,3,0.9)');
    soot.addColorStop(0.4, 'rgba(18,12,9,0.6)');
    soot.addColorStop(1, 'rgba(25,18,14,0)');
    c.fillStyle = soot;
    c.save();
    c.translate(h.x, h.y);
    c.scale(1.7, 1);
    c.translate(-h.x - h.r * 0.8, -h.y);
    c.beginPath();
    c.arc(h.x, h.y, h.r * 3.4, 0, Math.PI * 2);
    c.fill();
    c.restore();
    // Scattered debris: dark flecks and bright metal bits.
    for (let k = 0; k < 7; k++) {
      const a = rnd(i * 7 + k, 21) * Math.PI * 2;
      const d = h.r * (1.3 + 1.6 * rnd(i * 7 + k, 22));
      c.fillStyle = k % 3 ? 'rgba(10,8,6,0.85)' : 'rgba(200,205,210,0.75)';
      c.fillRect(h.x + Math.cos(a) * d, h.y + Math.sin(a) * d * 0.7, 1.1 + rnd(k, i) * 0.8, 0.8);
    }
    // The plating curled back, then the hole and its ember glow.
    c.fillStyle = 'rgba(176,182,188,0.82)';
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + rnd(i, 23);
      const px = h.x + Math.cos(a) * h.r;
      const py = h.y + Math.sin(a) * h.r * 0.8;
      c.beginPath();
      c.moveTo(px - Math.sin(a) * 1.5, py + Math.cos(a) * 1.5);
      c.lineTo(px + Math.cos(a) * (0.8 + rnd(k, i + 3) * 1.6), py + Math.sin(a) * (0.8 + rnd(k, i + 3) * 1.6));
      c.lineTo(px + Math.sin(a) * 1.5, py - Math.cos(a) * 1.5);
      c.closePath();
      c.fill();
    }
    c.fillStyle = '#040302';
    c.beginPath();
    jag(c, h.x, h.y, h.r, i * 17 + 3, 10, 0.5);
    c.fill();
    const glow = c.createRadialGradient(h.x, h.y, 0, h.x, h.y, h.r * 0.9);
    glow.addColorStop(0, 'rgba(255,180,80,0.95)');
    glow.addColorStop(0.55, 'rgba(220,70,25,0.6)');
    glow.addColorStop(1, 'rgba(120,20,10,0)');
    c.fillStyle = glow;
    c.beginPath();
    jag(c, h.x, h.y, h.r * 0.75, i * 17 + 9, 9, 0.5);
    c.fill();
  });
  // A deck plate lifted at the second hit: a light slab with its shadow.
  if (n >= 2) {
    const h = CARRIER_HITS[1];
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.beginPath();
    poly(c, [h.x + 7, h.y - 9, h.x + 15, h.y - 7.5, h.x + 14, h.y - 3.5, h.x + 6.5, h.y - 4.5]);
    c.fill();
    c.fillStyle = 'rgba(176,182,188,0.92)';
    c.beginPath();
    poly(c, [h.x + 6, h.y - 10.5, h.x + 13.5, h.y - 9.5, h.x + 13, h.y - 5.6, h.x + 5.6, h.y - 6.5]);
    c.fill();
    c.strokeStyle = 'rgba(40,40,40,0.6)';
    c.lineWidth = 0.4;
    c.stroke();
  }
  c.restore();
}
