// Art round 2 (docs/design/v3-art-redraw-r2.md): the aircraft the player
// marked in art review round 2, painted for the sprite cache (art.ts) in the
// round-1 style: top-down, flat vector, panel lines and a few shading planes
// (the light from the upper left, the far half a shade darker). Each painter
// draws one airframe about its centre, nose along +x, inside the footprint
// of the shape it replaces; `shadow` paints the bare silhouette (the shadow
// on the water, and the banked wing's shade). What moves (props, engine
// glow, muzzle flash) is drawn live by the callers.
//
//   paintStrikeJet  the enemy Strike Jet (since 2026-12-11 the concept
//                   round's 'jet-sharp': the original jet, sharpened)
//   paintH6         the enemy Missile Bomber (an H-6: swept wing, engines at
//                   the roots, tall tail, missiles under the wings)
//   paintHornet     the player's Air Strike jet (a Super Hornet, our colours)
//   paintC130       Supply Run's cargo plane (props drawn live: propDisc)
//   paintPredator   the enemy Spotter Plane (an MQ-1-style UAV, pusher prop)
//   paintStealthJet the enemy Stealth Strafer (faceted, now with a canopy)

import { sizeK } from './scale';
import { poly } from './art';

const SHADOW = '#000';

/** A five-point star of outer radius r. */
export function star5(c: CanvasRenderingContext2D, x: number, y: number, r: number, rot = 0): void {
  c.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = rot - Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.42 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
}

/** Thin panel lines from flat [x0, y0, x1, y1, ...] segments. */
export function lines(c: CanvasRenderingContext2D, segs: readonly number[], style: string, w: number): void {
  c.strokeStyle = style;
  c.lineWidth = w;
  c.beginPath();
  for (let i = 0; i < segs.length; i += 4) {
    c.moveTo(segs[i], segs[i + 1]);
    c.lineTo(segs[i + 2], segs[i + 3]);
  }
  c.stroke();
}

/** The same segments mirrored across the centreline as well. */
export function linesM(c: CanvasRenderingContext2D, segs: readonly number[], style: string, w: number): void {
  const m: number[] = [];
  for (let i = 0; i < segs.length; i += 4) m.push(segs[i], segs[i + 1], segs[i + 2], segs[i + 3], segs[i], -segs[i + 1], segs[i + 2], -segs[i + 3]);
  lines(c, m, style, w);
}

/** Shade the far (+y) half of whatever path is current (clip, fill, restore). */
export function farHalf(c: CanvasRenderingContext2D, a: number, x0: number, x1: number, y1: number): void {
  c.save();
  c.clip();
  c.fillStyle = `rgba(0,0,0,${a})`;
  c.fillRect(x0, 0, x1 - x0, y1);
  c.restore();
}

// --- The enemy Strike Jet: the original, sharpened -------------------------
// Concept round 2026-12-10 (tools/v3/concepts/dec10/jets.js `sharp`, the
// player's pick 'jet-sharp' of 2026-12-11), in place of art round 2's J-20:
// the original jet's layout (before round 2) with its lines tightened: a
// needle nose, a framed glass canopy, wings swept a touch more with a
// dogtooth, twin fins, a two-tone grey splinter scheme, red wingtips with a
// missile on each rail, twin burners, panel lines and a shaded far half, red
// roundels and the original's white outline (it reads on any water).

/** Footprint: the airframe x -30..30, y -22..23 (the old jet's), plus the
 *  white outline's needle-nose point and the burners' glow. */
export const STRIKE_JET_BOX = { w: 72, h: 52, ox: 36, oy: 26 };
const SJ = {
  skin: '#98a2ac',
  camo: '#6f7984',
  edge: '#f2f4f6',
  panel: 'rgba(28,34,42,0.5)',
  red: '#d94a3a',
  missile: '#eef1f3',
};
// One side, nose to tail: the needle nose, the wing root, the swept wing
// to its tip, the dogtooth, the fin, the tail and the nozzles.
const SJ_BODY = [30, 0, 22, -1.6, 12, -3.4, 3, -4.4, -2, -4.4, -17, -21.5, -22.5, -21.5, -15, -6, -21, -5, -24, -12.5, -28, -12.5, -27, -4, -30, -3.6, -30, 0];
// The splinter camouflage's darker patches.
const SJ_CAMO = [
  [-4, -4.4, -12, -12, -10, -18, -20, -22, -26, -22, -18, -8],
  [-2, 4.4, -8, 9, -16, 21, -22, 22, -18, 10, -10, 4],
  [8, -3.6, 2, -4.6, -8, 0, 4, 3],
  [-20, -5, -27, -13, -29, -8, -24, 0],
];

function ell(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, style: string | CanvasGradient, rot = 0): void {
  c.fillStyle = style;
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fill();
}

function fillPoly(c: CanvasRenderingContext2D, pts: readonly number[], style: string): void {
  c.fillStyle = style;
  c.beginPath();
  poly(c, pts);
  c.fill();
}

export function paintStrikeJet(c: CanvasRenderingContext2D, shadow: boolean): void {
  const P = SJ;
  const body = (): void => {
    c.beginPath();
    poly(c, SJ_BODY, true);
  };
  c.lineJoin = 'miter';
  c.fillStyle = shadow ? SHADOW : P.skin;
  body();
  c.fill();
  if (shadow) return;
  // Splinter camouflage, darker grey, clipped to the airframe.
  c.save();
  body();
  c.clip();
  for (const p of SJ_CAMO) fillPoly(c, p, P.camo);
  c.restore();
  // The far half in shade, the spine lit.
  body();
  farHalf(c, 0.15, -40, 40, 30);
  fillPoly(c, [22, -0.8, 12, -2.2, -26, -2, -26, 0, 22, 0], 'rgba(255,255,255,0.18)');
  // The intakes under the wing roots.
  for (const s of [-1, 1]) {
    fillPoly(c, [5, s * 4.4, 0, s * 6.2, -6, s * 6.2, -6, s * 4.4], '#252b32');
    lines(c, [5, s * 4.4, -6, s * 4.6], 'rgba(255,255,255,0.35)', 0.4);
  }
  // Panel lines: the wing roots, the flaps, the leading-edge line, the
  // tailplane hinges, the seam behind the radome.
  linesM(
    c,
    [
      -2, -4.4, -12, -9,
      -12.6, -15.2, -20.8, -15.2,
      -15, -6, -22.6, -21,
      -22, -5, -26, -12,
      16, -2.6, 16, 2.6,
    ],
    P.panel,
    0.5,
  );
  // Red wingtips.
  for (const s of [-1, 1]) fillPoly(c, [-16.2, s * 19.4, -21.8, s * 19.4, -22.5, s * 21.5, -17, s * 21.5], P.red);
  // A missile on each wingtip rail, a red band behind its seeker.
  for (const s of [-1, 1]) {
    c.fillStyle = P.missile;
    c.fillRect(-21, s * 22.6 - 0.7, 11, 1.4);
    fillPoly(c, [-10, s * 22.6 - 0.7, -8.4, s * 22.6, -10, s * 22.6 + 0.7], P.missile);
    c.fillStyle = P.red;
    c.fillRect(-12.2, s * 22.6 - 0.7, 1, 1.4);
  }
  // The canopy: a framed glass bubble, a frame bow, a glint.
  const cx = 15.5;
  const len = 5.8;
  const w = 2.1;
  const frame = '#26323c';
  ell(c, cx, 0, len + 0.9, w + 0.8, frame);
  const glass = c.createLinearGradient(cx, -w, cx, w);
  glass.addColorStop(0, '#d9f1ff');
  glass.addColorStop(0.45, '#9fd3ef');
  glass.addColorStop(1, '#3f7ea3');
  ell(c, cx, 0, len, w, glass);
  lines(c, [cx - len * 0.35, -w, cx - len * 0.35, w], frame, 0.55);
  ell(c, cx + len * 0.3, -w * 0.38, len * 0.35, w * 0.22, 'rgba(255,255,255,0.85)', -0.08);
  // The roundels on the wings: red in a white ring, a highlight.
  for (const wy of [-12.5, 12.5]) {
    const r = 2.6;
    ell(c, -10.5, wy, r + 0.6, r + 0.6, P.edge);
    ell(c, -10.5, wy, r, r, P.red);
    ell(c, -10.5 - r * 0.3, wy - r * 0.3, r * 0.3, r * 0.3, 'rgba(255,255,255,0.35)');
  }
  // The two burner cans, a warm glow round each (the flicker is live).
  for (const s of [-1, 1]) {
    const x = -29.4;
    const y = s * 1.9;
    const r = 1.7;
    ell(c, x, y, r * 0.75, r, '#23272d');
    const g = c.createRadialGradient(x - 1, y, 0, x - 1, y, r * 2.4);
    g.addColorStop(0, 'rgba(255,236,170,0.45)');
    g.addColorStop(0.4, 'rgba(255,160,70,0.36)');
    g.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x - 1, y, r * 2.4, 0, Math.PI * 2);
    c.fill();
  }
  // The white outline last, crisp over the detail.
  c.strokeStyle = P.edge;
  c.lineWidth = 1.8;
  body();
  c.stroke();
}

/** Where the Strike Jet's two burners glow (frame units). */
export const STRIKE_JET_NOZZLES: readonly [number, number][] = [
  [-30.4, -1.9],
  [-30.4, 1.9],
];

// --- The enemy Missile Bomber: an H-6 ----------------------------------------

/** Footprint: x -36..35, y -36..36 (the old bomber's). */
export const H6_BOX = { w: 78, h: 78, ox: 39, oy: 39 };
const H6 = {
  skin: '#b3b8b4',
  dark: '#8f9590',
  light: '#c9cdca',
  edge: '#eef1f3',
  panel: 'rgba(40,46,44,0.4)',
};
const H6_BODY = [35, 0, 33.5, -2.3, 29, -3.6, 20, -4.1, -24, -3.6, -33, -2, -36, -0.8, -36, 0];
const H6_WING = [9, -4.4, -13.2, -34.2, -18.4, -34.6, -16.6, -22, -13, -11.5, -12, -4.4];
const H6_TAIL = [-24.5, -3.4, -31.5, -15, -35, -15, -34, -3];
/** Engine nacelles at the wing roots: intake to exhaust, centre y. */
const H6_NAC = { x0: 12.5, x1: -16, y: 6.6, r: 2.8 };

export function paintH6(c: CanvasRenderingContext2D, shadow: boolean): void {
  const P = H6;
  c.lineJoin = 'round';
  const mirror = (pts: readonly number[]) => pts.map((v, i) => (i % 2 ? -v : v));
  c.fillStyle = shadow ? SHADOW : P.skin;
  // The tailplane, the wings, the body, the nacelles.
  c.beginPath();
  poly(c, H6_TAIL);
  poly(c, mirror(H6_TAIL));
  poly(c, H6_WING);
  poly(c, mirror(H6_WING));
  c.fill();
  if (!shadow) {
    // The far wing and tailplane a shade darker.
    c.fillStyle = 'rgba(0,0,0,0.14)';
    c.beginPath();
    poly(c, mirror(H6_TAIL));
    poly(c, mirror(H6_WING));
    c.fill();
    // Flap and aileron hinge lines, the leading-edge panel, the wing fences.
    linesM(
      c,
      [
        -13, -12, -16, -21.5,
        -16, -22, -17.6, -33.8,
        6, -6, -11, -30,
        -1.5, -18, -6, -19,
        -7.5, -26, -11.6, -26.6,
        -30.6, -6, -33, -13.6,
      ],
      P.panel,
      0.6,
    );
    // The main-gear fairings (the Tupolev pods) out past the trailing edge.
    for (const s of [-1, 1]) {
      c.fillStyle = s < 0 ? P.light : P.dark;
      c.beginPath();
      c.roundRect(-20.5, s * 17 - 1.8, 13, 3.6, 1.8);
      c.fill();
      c.strokeStyle = P.panel;
      c.lineWidth = 0.5;
      c.stroke();
    }
    // The missiles on their pylons under each wing: white bodies, dark
    // seekers, red bands, cruciform fins.
    for (const s of [-1, 1]) {
      for (const [my, mx] of [
        [13.5, 2],
        [22.5, -4.7],
      ]) {
        const y = s * my;
        c.fillStyle = 'rgba(0,0,0,0.25)';
        c.fillRect(mx - 11, y - 0.6, 15, 2.4);
        c.fillStyle = '#e9ece8';
        c.beginPath();
        c.roundRect(mx - 12, y - 1.25, 15.5, 2.5, 1.2);
        c.fill();
        c.fillStyle = '#3b3f3c';
        c.beginPath();
        c.moveTo(mx + 3.5, y - 1.25);
        c.quadraticCurveTo(mx + 6.2, y, mx + 3.5, y + 1.25);
        c.closePath();
        c.fill();
        c.fillStyle = '#b91c1c';
        c.fillRect(mx + 1.2, y - 1.25, 0.9, 2.5);
        c.fillStyle = '#9aa09b';
        c.beginPath();
        poly(c, [mx - 9.5, y - 1.2, mx - 12, y - 3, mx - 12.6, y - 3, mx - 12, y, mx - 12.6, y + 3, mx - 12, y + 3, mx - 9.5, y + 1.2]);
        c.fill();
      }
    }
  }
  if (!shadow) {
    // The wing and tail outline, under the body and the engines.
    c.strokeStyle = P.edge;
    c.lineWidth = 1.1;
    c.beginPath();
    poly(c, H6_WING);
    poly(c, mirror(H6_WING));
    poly(c, H6_TAIL);
    poly(c, mirror(H6_TAIL));
    c.stroke();
  }
  // The long body.
  c.fillStyle = shadow ? SHADOW : P.skin;
  c.beginPath();
  poly(c, H6_BODY, true);
  c.fill();
  // The engines hugging the wing roots.
  for (const s of [-1, 1]) {
    c.beginPath();
    c.roundRect(H6_NAC.x1, s * H6_NAC.y - H6_NAC.r, H6_NAC.x0 - H6_NAC.x1, H6_NAC.r * 2, H6_NAC.r);
    c.fill();
  }
  if (shadow) {
    c.fillRect(-35, -0.9, 13, 1.8);
    return;
  }
  for (const s of [-1, 1]) {
    // The nacelle: lit on top, its intake lip, the exhaust can.
    const y = s * H6_NAC.y;
    c.fillStyle = s < 0 ? P.light : P.dark;
    c.beginPath();
    c.roundRect(H6_NAC.x1 + 1, y - 1.5, H6_NAC.x0 - H6_NAC.x1 - 3, 1.8, 0.9);
    c.fill();
    c.fillStyle = '#2b2f2d';
    c.beginPath();
    c.ellipse(H6_NAC.x0 - 0.6, y, 1, 2.2, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#3a3e3b';
    c.fillRect(H6_NAC.x1 - 1.2, y - 1.9, 2, 3.8);
    lines(c, [4, y - 2.7, 4, y + 2.7, -7, y - 2.7, -7, y + 2.7], P.panel, 0.5);
  }
  // The body: the far side in shade, the spine lit, the frames.
  c.beginPath();
  poly(c, H6_BODY, true);
  farHalf(c, 0.14, -36, 36, 6);
  c.fillStyle = 'rgba(255,255,255,0.22)';
  c.fillRect(-30, -2.3, 58, 1.2);
  lines(c, [22, -4.1, 22, 4.1, 10, -4.1, 10, 4.1, -10, -3.9, -10, 3.9, -20, -3.7, -20, 3.7], P.panel, 0.5);
  // The tall fin: a slim dark blade along the tail, its red flash.
  c.fillStyle = '#7d837f';
  c.beginPath();
  poly(c, [-21, 0, -27, -1.2, -36.5, -1, -36.5, 1, -27, 1.2]);
  c.fill();
  c.fillStyle = '#b91c1c';
  c.fillRect(-35.5, -1, 2.6, 2);
  // The tail gun turret.
  c.fillStyle = '#5a605c';
  c.beginPath();
  c.arc(-35.2, 0, 1.3, 0, Math.PI * 2);
  c.fill();
  // The nose: the radome, the cockpit glazing, the navigator's windows.
  c.fillStyle = '#d6d9d6';
  c.beginPath();
  c.moveTo(35, 0);
  c.quadraticCurveTo(33.8, -2.4, 31, -3.4);
  c.lineTo(31, 3.4);
  c.quadraticCurveTo(33.8, 2.4, 35, 0);
  c.fill();
  c.fillStyle = '#1f2a33';
  c.beginPath();
  poly(c, [29.5, 0, 28.6, -3.2, 25, -3.8, 24.2, 0], true);
  c.fill();
  c.fillStyle = 'rgba(160,205,235,0.55)';
  c.fillRect(25.6, -3, 2.4, 1);
  c.fillStyle = '#1f2a33';
  for (const s of [-1, 1]) c.fillRect(19.5, s * 3.4 - 0.4, 2.4, 0.8);
  // The red stars, out on the wings.
  c.fillStyle = '#c81e1e';
  for (const s of [-1, 1]) star5(c, -12.5, s * 28.5, 2.6, s > 0 ? 0.3 : -0.3);
  // The body's outline, and the engines'.
  c.strokeStyle = P.edge;
  c.lineWidth = 1.1;
  c.beginPath();
  poly(c, H6_BODY, true);
  c.stroke();
  c.lineWidth = 0.8;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.roundRect(H6_NAC.x1, s * H6_NAC.y - H6_NAC.r, H6_NAC.x0 - H6_NAC.x1, H6_NAC.r * 2, H6_NAC.r);
    c.stroke();
  }
}

/** Where the H-6's two exhausts glow. */
export const H6_NOZZLES: readonly [number, number][] = [
  [H6_NAC.x1 - 1.5, -H6_NAC.y],
  [H6_NAC.x1 - 1.5, H6_NAC.y],
];

// --- The player's Air Strike jet: a Super Hornet ----------------------------

/** Footprint: x -31..30, y -22..22 (the old jet's), in our colours. */
export const HORNET_BOX = { w: 66, h: 50, ox: 33, oy: 25 };
const HORNET = {
  skin: '#cfe3f7',
  light: '#e6f1fc',
  dark: '#a9c3dc',
  edge: '#ffffff',
  panel: 'rgba(37,76,120,0.42)',
  blue: '#2563eb',
};
// One side: the nose, the leading-edge extension, the trapezoid wing with
// its tip rail, the tailplane, the nozzles.
const HORNET_BODY = [29.5, 0, 26, -1.5, 19, -2.6, 10, -3.6, 3, -5.2, -1, -5.6, -12, -20.4, -16.5, -20.4, -16, -6.2, -19, -5.6, -26.5, -12.6, -29.6, -12.6, -28.5, -4.6, -30.5, -3.8, -30.5, 0];
const HORNET_FIN = [-11.5, -4.6, -19.8, -8.2, -24.4, -8.4, -22.6, -4.8];

export function paintHornet(c: CanvasRenderingContext2D, shadow: boolean): void {
  const P = HORNET;
  c.lineJoin = 'round';
  c.fillStyle = shadow ? SHADOW : P.skin;
  c.beginPath();
  poly(c, HORNET_BODY, true);
  c.fill();
  if (shadow) return;
  c.beginPath();
  poly(c, HORNET_BODY, true);
  farHalf(c, 0.12, -32, 32, 24);
  // The leading-edge extensions and the spine, lit.
  c.fillStyle = P.light;
  c.beginPath();
  poly(c, [20, -2.4, 8, -3.4, 1, -4.8, -10, -3.4, -26, -2.2, -26, 0, 20, 0]);
  c.fill();
  c.fillStyle = 'rgba(0,0,0,0.08)';
  c.fillRect(-26, 0, 46, 2.6);
  // Panel lines: wing roots, the flaps and ailerons, the leading-edge flaps,
  // the tailplane pivots, the tip rails.
  linesM(
    c,
    [
      -1, -5.6, -16, -6.2,
      -3, -7.4, -13.4, -19.8,
      -9.6, -7.6, -16.2, -8,
      -16.2, -13.6, -9.2, -13.4,
      -12.4, -20.9, -16.8, -20.9,
      -21, -6, -27, -11.6,
      10, -3.6, 1, -2.2,
    ],
    P.panel,
    0.55,
  );
  // The twin tails, canted out: a slim blade each, the far one in shade,
  // the squadron's blue band at the tips.
  for (const s of [-1, 1]) {
    c.fillStyle = s < 0 ? '#dbe9f7' : '#9fb8d1';
    c.beginPath();
    poly(c, HORNET_FIN.map((v, i) => (i % 2 ? s * -v : v)));
    c.fill();
    c.strokeStyle = P.panel;
    c.lineWidth = 0.5;
    c.stroke();
    c.fillStyle = P.blue;
    c.beginPath();
    poly(c, [-21, s * 7.6, -24.4, s * 8.4, -23.9, s * 7, -20.4, s * 6.4]);
    c.fill();
  }
  // The nozzles.
  for (const s of [-1, 1]) {
    c.fillStyle = '#4a5866';
    c.beginPath();
    c.roundRect(-31, s * 2.1 - 1.5, 3.4, 3, 0.8);
    c.fill();
  }
  // A tank on the centreline and a missile on each wingtip rail.
  c.fillStyle = '#f4f8fc';
  c.beginPath();
  c.roundRect(-8, -1.1, 13, 2.2, 1.1);
  c.fill();
  for (const s of [-1, 1]) {
    c.fillStyle = '#f4f8fc';
    c.fillRect(-17.5, s * 21.3 - 0.6, 10, 1.2);
    c.fillStyle = P.blue;
    c.fillRect(-9, s * 21.3 - 0.6, 1.5, 1.2);
  }
  // The canopy: a blue bubble with its frame and a glint.
  c.fillStyle = '#2b3a4a';
  c.beginPath();
  c.ellipse(15, 0, 5.8, 2.4, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#7fc1ea';
  c.beginPath();
  c.ellipse(15.3, 0, 5, 1.85, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.75)';
  c.beginPath();
  c.ellipse(16.8, -0.7, 2, 0.5, -0.1, 0, Math.PI * 2);
  c.fill();
  lines(c, [12.4, -1.8, 12.4, 1.8], 'rgba(30,50,70,0.6)', 0.5);
  // Our roundels: a white star on blue, one a wing.
  for (const s of [-1, 1]) {
    c.fillStyle = P.blue;
    c.beginPath();
    c.arc(-10.5, s * 13, 3.1, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffffff';
    star5(c, -10.5, s * 13, 2.3);
  }
  // A blue nose stripe.
  c.fillStyle = P.blue;
  c.beginPath();
  poly(c, [24.5, -1.6, 23.3, -1.8, 23.3, 1.8, 24.5, 1.6]);
  c.fill();
  c.strokeStyle = P.edge;
  c.lineWidth = 1.2;
  c.beginPath();
  poly(c, HORNET_BODY, true);
  c.stroke();
}

// --- Supply Run's cargo plane: a C-130 --------------------------------------

/** Footprint: x -79..71, y -87..87 (the old plane's). Our colours: the olive
 *  transport with blue roundels. */
export const C130_BOX = { w: 156, h: 180, ox: 80, oy: 90 };
/** The Supply Run's C-130 is drawn at this much of its 1:1 airframe (the
 *  player, Dec 21: the new planes "all seem a lot larger than the rest of
 *  the game"). At 1:1 it was 149 x 172, wider than the B-52 of Bomber Wing
 *  and nearly twice the enemy Strike Jet, though a real C-130 is smaller
 *  than a B-52. It now reads about 89 x 103, a little under the B-52. */
export const C130_SCALE = 0.6 * sizeK('c130');
const C130 = {
  skin: '#8a9478',
  light: '#a0aa8d',
  dark: '#6f785f',
  panel: 'rgba(30,36,24,0.38)',
};
/** The four engines (y), their nacelles' front (x): the props turn there. */
export const C130_ENGINES: readonly number[] = [-62, -34, 34, 62];
export const c130PropX = (ey: number): number => 26 - Math.abs(ey) * 0.12;
const C130_BODY = [70, 0, 68, -7, 62, -11.5, 50, -13, -40, -12.5, -56, -10, -76, -3, -76, 0];
const C130_WING = [18, -12, 4, -86, -10, -86, -6, -12];
const C130_TAIL = [-58, -8, -70, -32, -78, -32, -74, -6];

export function paintC130(c: CanvasRenderingContext2D, shadow: boolean): void {
  const P = C130;
  const mirror = (pts: readonly number[]) => pts.map((v, i) => (i % 2 ? -v : v));
  c.lineJoin = 'round';
  c.fillStyle = shadow ? SHADOW : P.skin;
  c.beginPath();
  poly(c, C130_WING);
  poly(c, mirror(C130_WING));
  poly(c, C130_TAIL);
  poly(c, mirror(C130_TAIL));
  c.fill();
  c.beginPath();
  poly(c, C130_BODY, true);
  c.fill();
  if (shadow) return;
  // The far wing and tailplane in shade; flap and aileron lines; the
  // fuel tanks between the engines.
  c.fillStyle = 'rgba(0,0,0,0.14)';
  c.beginPath();
  poly(c, mirror(C130_WING));
  poly(c, mirror(C130_TAIL));
  c.fill();
  linesM(
    c,
    [
      -4.6, -14, -8.6, -82,
      -8.6, -82, -9.8, -84,
      -6.2, -50, -9, -50,
      13, -20, 1, -84,
      -66, -10, -74, -28,
    ],
    P.panel,
    1,
  );
  for (const s of [-1, 1]) {
    c.fillStyle = s < 0 ? P.light : P.dark;
    c.beginPath();
    c.roundRect(-4, s * 48 - 2.6, 20, 5.2, 2.6);
    c.fill();
  }
  // The nacelles: long, lit on top, the exhaust stain on the wing.
  for (const ey of C130_ENGINES) {
    const fx = c130PropX(ey);
    c.fillStyle = '#5f6852';
    c.beginPath();
    c.roundRect(fx - 30, ey - 4.2, 30, 8.4, 3.5);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.fillRect(fx - 27, ey - 3, 24, 2);
    c.fillStyle = 'rgba(20,20,16,0.35)';
    c.beginPath();
    c.ellipse(fx - 31, ey, 5, 2.4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#3c4234';
    c.fillRect(fx - 1.5, ey - 3.4, 1.5, 6.8);
  }
  // The body: the far side shaded, the spine lit, frames, the cargo ramp.
  c.beginPath();
  poly(c, C130_BODY, true);
  farHalf(c, 0.15, -80, 80, 14);
  c.fillStyle = 'rgba(255,255,255,0.12)';
  c.fillRect(-56, -9, 104, 4);
  lines(c, [44, -13, 44, 13, 24, -13, 24, 13, -20, -12.8, -20, 12.8, -40, -12.5, -40, 12.5], P.panel, 0.8);
  lines(c, [-50, -9.5, -50, 9.5, -50, -9.5, -66, -5, -50, 9.5, -66, 5], 'rgba(0,0,0,0.28)', 1.2);
  // The fin along the tail.
  c.fillStyle = P.dark;
  c.beginPath();
  poly(c, [-48, 0, -60, -2, -79, -1.6, -79, 1.6, -60, 2]);
  c.fill();
  // Hatches and antennas on the spine.
  c.fillStyle = 'rgba(0,0,0,0.22)';
  c.fillRect(30, -3, 6, 6);
  c.fillRect(-6, -2, 4, 4);
  // The cockpit: the windscreen and the side windows, the nose radome.
  c.fillStyle = '#2e3a44';
  c.beginPath();
  poly(c, [64, 0, 63, -6.5, 57, -8, 56, 0], true);
  c.fill();
  c.fillStyle = '#c9e3ff';
  c.beginPath();
  poly(c, [63.4, 0, 62.4, -5.4, 58.2, -6.6, 57.6, 0], true);
  c.fill();
  c.fillStyle = '#2e3a44';
  lines(c, [60, -6.4, 60, 6.4, 57.6, 0, 63.4, 0], '#2e3a44', 0.8);
  c.fillStyle = '#7b846b';
  c.beginPath();
  c.moveTo(70, 0);
  c.quadraticCurveTo(69, -4.4, 66.5, -6);
  c.lineTo(66.5, 6);
  c.quadraticCurveTo(69, 4.4, 70, 0);
  c.fill();
  // Our blue roundels on the wings.
  for (const s of [-1, 1]) {
    c.fillStyle = '#2563eb';
    c.beginPath();
    c.arc(-1, s * 72, 4.6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#f8fafc';
    star5(c, -1, s * 72, 3.4);
  }
}

/** A turning prop on a wing engine, seen from above with a touch of tilt:
 *  a faint blur disc and the blades (a ghost of each trailing it) going
 *  round. `a` is the blade angle (time x speed), `r` the disc radius. */
export function propDisc(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number, blades: number, tilt = 0.32): void {
  const rx = r * tilt;
  c.fillStyle = 'rgba(225,232,222,0.22)';
  c.strokeStyle = 'rgba(235,240,230,0.45)';
  c.lineWidth = 0.8;
  c.beginPath();
  c.ellipse(x, y, rx, r, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.lineCap = 'round';
  for (const [lag, alpha, w] of [
    [0.32, 0.22, Math.max(1.4, r * 0.2)],
    [0.16, 0.4, Math.max(1.2, r * 0.17)],
    [0, 0.95, Math.max(1, r * 0.15)],
  ] as const) {
    c.strokeStyle = `rgba(28,30,26,${alpha})`;
    c.lineWidth = w;
    c.beginPath();
    for (let k = 0; k < blades; k++) {
      const th = a - lag + (k * Math.PI * 2) / blades;
      c.moveTo(x, y);
      c.lineTo(x + Math.sin(th) * rx * 0.95, y + Math.cos(th) * r * 0.95);
    }
    c.stroke();
  }
  c.lineCap = 'butt';
  c.fillStyle = '#3c4234';
  c.beginPath();
  c.ellipse(x, y, r * 0.12 + 0.8, r * 0.18 + 0.6, 0, 0, Math.PI * 2);
  c.fill();
}

// --- The enemy Spotter Plane: an MQ-1-style UAV -----------------------------

/** Footprint: x -27..25, y -41..41 (the old plane's). */
export const UAV_BOX = { w: 56, h: 86, ox: 29, oy: 43 };
const UAV = {
  skin: '#cbd5e1',
  light: '#e2e8f0',
  dark: '#a7b2c0',
  ink: '#1b1b1b',
  panel: 'rgba(30,41,59,0.35)',
};
const UAV_BODY = [25, 0, 24, -2.6, 21, -4.4, 15, -4.2, 6, -3, -10, -2.4, -21, -1.4, -24, -0.9, -24, 0];
const UAV_WING = [7.2, -2.6, 6.4, -38.2, 5.2, -40.4, 2.6, -40.4, 1.6, -38.8, 0.2, -2.6];
const UAV_TAIL = [-16.5, -1.4, -23, -11.6, -25.6, -11.6, -22.6, -1];
/** Where the pusher prop turns, and its radius. */
export const UAV_PROP = { x: -26.4, r: 7.6 };

export function paintPredator(c: CanvasRenderingContext2D, shadow: boolean): void {
  const P = UAV;
  const mirror = (pts: readonly number[]) => pts.map((v, i) => (i % 2 ? -v : v));
  c.lineJoin = 'round';
  c.fillStyle = shadow ? SHADOW : P.skin;
  c.strokeStyle = P.ink;
  c.lineWidth = 1.4;
  c.beginPath();
  poly(c, UAV_WING);
  poly(c, mirror(UAV_WING));
  poly(c, UAV_TAIL);
  poly(c, mirror(UAV_TAIL));
  c.fill();
  if (!shadow) c.stroke();
  if (!shadow) {
    c.fillStyle = 'rgba(0,0,0,0.13)';
    c.beginPath();
    poly(c, mirror(UAV_WING));
    poly(c, mirror(UAV_TAIL));
    c.fill();
    // Flaperons along the long wing, a lit leading edge, the tail's
    // ruddervators.
    linesM(c, [1.4, -6, 2, -37.6, 2, -22, 0.8, -22], P.panel, 0.5);
    c.fillStyle = 'rgba(255,255,255,0.35)';
    for (const s of [-1, 1]) {
      c.beginPath();
      poly(c, [7.2, s * 3, 6.6, s * 37.5, 5.9, s * 37.5, 6.4, s * 3]);
      c.fill();
    }
    linesM(c, [-21.6, -3, -24.4, -10.6], P.panel, 0.5);
    // Red tips: an enemy's.
    c.fillStyle = '#dc2626';
    for (const s of [-1, 1]) {
      c.beginPath();
      poly(c, [6.6, s * 37.6, 5.2, s * 40.4, 2.6, s * 40.4, 1.7, s * 38.6]);
      c.fill();
      c.fillRect(-25.4, s * 11.6 - (s > 0 ? 1.8 : 0), 2.6, 1.8);
    }
  }
  // The slim body with the satcom bulge over the nose.
  c.fillStyle = shadow ? SHADOW : P.skin;
  c.beginPath();
  poly(c, UAV_BODY, true);
  c.fill();
  if (shadow) {
    c.fillRect(-27, -1.2, 4, 2.4);
    return;
  }
  c.stroke();
  c.beginPath();
  poly(c, UAV_BODY, true);
  farHalf(c, 0.12, -26, 26, 6);
  c.fillStyle = P.light;
  c.beginPath();
  c.ellipse(18.5, -0.6, 5, 2.6, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.7)';
  c.beginPath();
  c.ellipse(19.6, -1.5, 2.2, 0.8, 0, 0, Math.PI * 2);
  c.fill();
  // Panel lines, the engine bay hatch and its cooling louvres, an antenna.
  lines(c, [12, -3.8, 12, 3.8, -4, -2.7, -4, 2.7, -14, -2, -14, 2], P.panel, 0.5);
  c.fillStyle = 'rgba(30,41,59,0.28)';
  c.fillRect(-15, -1.4, 8, 2.8);
  lines(c, [-13, -1.2, -13, 1.2, -11.4, -1.2, -11.4, 1.2, -9.8, -1.2, -9.8, 1.2], 'rgba(30,41,59,0.5)', 0.4);
  lines(c, [2, 0, -2.4, 0], P.ink, 0.6);
  // The engine's shaft fairing out to the prop.
  c.fillStyle = '#7b8696';
  c.beginPath();
  c.roundRect(-26, -1.2, 3, 2.4, 1);
  c.fill();
  // The sensor ball under the chin: its red eye (it paints a ship).
  c.fillStyle = '#334155';
  c.beginPath();
  c.arc(13.5, 3.4, 2.6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ef4444';
  c.beginPath();
  c.arc(14.4, 3.4, 1.4, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.7)';
  c.fillRect(14.4, 2.6, 0.7, 0.6);
}

// --- The enemy Stealth Strafer -------------------------------------------------

/** Footprint: x -24..30, y -28..28 (unchanged). */
export const STEALTH_BOX = { w: 60, h: 62, ox: 27, oy: 31 };
const STEALTH = [30, 0, -14, -28, -20, -24, -12, -8, -24, -10, -20, 0];

export function paintStealthJet(c: CanvasRenderingContext2D, shadow: boolean): void {
  c.lineJoin = 'round';
  c.fillStyle = shadow ? SHADOW : '#2b2f36';
  c.beginPath();
  poly(c, STEALTH, true);
  c.fill();
  if (shadow) return;
  // The facets: the far planes a shade darker, the near ones catching light.
  c.save();
  c.beginPath();
  poly(c, STEALTH, true);
  c.clip();
  c.fillStyle = 'rgba(0,0,0,0.2)';
  c.beginPath();
  poly(c, [30, 0, 10, 9, -12, 8, -20, 24, -14, 30, 40, 30]);
  c.fill();
  c.fillStyle = 'rgba(160,172,188,0.1)';
  c.beginPath();
  poly(c, [30, 0, 10, -9, -12, -8, -20, -24, -14, -30, 40, -30]);
  c.fill();
  // The raised spine: two facets meeting along the centre.
  c.fillStyle = '#353a43';
  c.beginPath();
  poly(c, [26, 0, 10, -4.6, -12, -5, -18, 0, -12, 5, 10, 4.6]);
  c.fill();
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.beginPath();
  poly(c, [26, 0, 10, 4.6, -12, 5, -18, 0]);
  c.fill();
  c.restore();
  // Facet and panel lines, saw-tooth edges on the bays.
  linesM(
    c,
    [
      30, 0, -12, 0,
      10, -4.6, -12, -5,
      10, -9, -12, -8,
      10, -4.6, 10, -9,
      4, -12, -8, -20,
      -12, -8, -14, -24,
      -6, -15, -8, -13.8,
      -8, -13.8, -6, -12.6,
    ],
    'rgba(154,164,178,0.4)',
    0.6,
  );
  // The intakes: louvred grilles either side of the spine.
  for (const s of [-1, 1]) {
    c.fillStyle = '#16191e';
    c.beginPath();
    poly(c, [4, s * 5.2, -3, s * 5.6, -3, s * 9, 3, s * 8.4]);
    c.fill();
    lines(c, [2.4, s * 5.6, 2.4, s * 8.4, 0.6, s * 5.6, 0.6, s * 8.6, -1.2, s * 5.6, -1.2, s * 8.8], 'rgba(154,164,178,0.5)', 0.45);
  }
  // The exhaust slots at the tail, a warm glint inside.
  for (const s of [-1, 1]) {
    c.fillStyle = '#111317';
    c.beginPath();
    poly(c, [-13, s * 2.4, -18.6, s * 2.2, -18.6, s * 6.2, -13, s * 6.4]);
    c.fill();
    c.fillStyle = 'rgba(255,150,80,0.3)';
    c.fillRect(-18.4, s * 4.3 - 0.9, 2.4, 1.8);
  }
  // The canopy: a faceted window forward, its frames and a bright glint.
  c.fillStyle = '#0d1014';
  c.beginPath();
  poly(c, [22.5, 0, 17.6, -3.6, 9.4, -3.9, 7.4, 0], true);
  c.fill();
  c.fillStyle = '#4f86b0';
  c.beginPath();
  poly(c, [21.4, 0, 17.2, -2.9, 10, -3.1, 8.4, 0], true);
  c.fill();
  c.fillStyle = 'rgba(0,0,0,0.25)';
  c.beginPath();
  poly(c, [21.4, 0, 17.2, 2.9, 10, 3.1, 8.4, 0]);
  c.fill();
  lines(c, [17.2, -2.9, 17.2, 2.9, 12.6, -3, 12.6, 3, 21.4, 0, 8.4, 0], '#0d1014', 0.55);
  c.fillStyle = 'rgba(210,235,255,0.85)';
  c.beginPath();
  poly(c, [20.2, -0.5, 17.6, -2.2, 16.4, -2.2, 18.6, -0.5]);
  c.fill();
  // A dull red marking on each wing: an enemy's.
  c.fillStyle = 'rgba(185,28,28,0.75)';
  for (const s of [-1, 1]) star5(c, -9, s * 16.5, 2.1, s * 0.3);
  c.strokeStyle = '#9aa4b2';
  c.lineWidth = 1.5;
  c.beginPath();
  poly(c, STEALTH, true);
  c.stroke();
}
