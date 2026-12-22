// Art round 1 (docs/design/v3-art-redraw-r1.md; the player: drones "kinda
// look like tiny paper airplanes"): the common drones as military drones,
// each with a body, wings and a prop, and each kind its own shape:
//   attack drone   a Shahed-style loitering munition: a cropped delta, a
//                  tube fuselage, wingtip fins and a pusher prop;
//   mini-drone     a Switchblade-style tube with two pairs of wings;
//   mothership     a big twin-boom carrier drone, mini-drones on its pylons;
//   guard drone    a ducted fan (a ring round its rotor);
//   armored drone  a heavy, plated body with twin fins (its shield is drawn
//                  in foes.ts).
// Each keeps the footprint of the delta it replaces (nose along +x, the old
// shape's -13..18 by +-16 at scale 1). The static parts are stamped from the
// sprite cache (art.ts); only the props turn live.

import { sizeK } from './scale';
import { poly, stamp } from './art';

const INK = '#1b1b1b';
const DARK = '#3a3630';
const SHADOW = 'rgba(0,0,0,0.35)';

type Paint = (c: CanvasRenderingContext2D, shadow: boolean) => void;

/** Stamp `paint` at (x, y) along `heading`, scaled `k`, its shadow on the
 *  water first (offset as if from height). */
function unit(ctx: CanvasRenderingContext2D, key: string, x: number, y: number, heading: number, k: number, paint: Paint, live?: (c: CanvasRenderingContext2D) => void): void {
  for (const shadow of [true, false]) {
    ctx.save();
    ctx.translate(x + (shadow ? 6 * k : 0), y + (shadow ? 10 * k : 0));
    ctx.rotate(heading);
    ctx.scale(k, k);
    stamp(ctx, `${key}:${shadow ? 's' : 'f'}`, 40, 40, 20, 20, (c) => paint(c, shadow));
    if (!shadow && live) live(ctx);
    ctx.restore();
  }
}

/** A pusher prop seen from above: a blur bar across the tail and a blade. */
function prop(ctx: CanvasRenderingContext2D, x: number, half: number, t: number): void {
  ctx.fillStyle = 'rgba(40,40,40,0.35)';
  ctx.fillRect(x - 0.8, -half, 1.6, half * 2);
  const b = Math.sin(t * 47) * half;
  ctx.fillStyle = 'rgba(25,25,25,0.85)';
  ctx.fillRect(x - 1, Math.min(0, b), 2, Math.abs(b) + 0.5);
}

// --- The attack drone (Shahed-style) ----------------------------------------

const DRONE_WING = [9, -2.5, -8, -15.5, -13, -15.5, -13, -2.5];
function droneBody(c: CanvasPath): void {
  c.moveTo(-15, -3.2);
  c.lineTo(12, -3.2);
  c.quadraticCurveTo(18.5, -3.2, 18.5, 0);
  c.quadraticCurveTo(18.5, 3.2, 12, 3.2);
  c.lineTo(-15, 3.2);
  c.closePath();
}

export const paintDrone = (fill: string): Paint => (c, shadow) => {
  c.lineJoin = 'round';
  c.fillStyle = shadow ? SHADOW : fill;
  c.beginPath();
  poly(c, DRONE_WING, true);
  c.fill();
  if (shadow) {
    c.beginPath();
    droneBody(c);
    c.fill();
    return;
  }
  c.strokeStyle = INK;
  c.lineWidth = 1.5;
  c.stroke();
  // The far (starboard) wing a shade darker: the light from the upper left.
  c.fillStyle = 'rgba(0,0,0,0.13)';
  c.beginPath();
  poly(c, [9, 2.5, -8, 15.5, -13, 15.5, -13, 2.5]);
  c.fill();
  // Elevons along the trailing edge, a highlight on the near leading edge.
  c.strokeStyle = 'rgba(27,27,27,0.5)';
  c.lineWidth = 0.8;
  c.beginPath();
  for (const s of [-1, 1]) {
    c.moveTo(-10.5, s * 4);
    c.lineTo(-10.5, s * 14.5);
  }
  c.moveTo(1, -6.5);
  c.lineTo(1, 6.5);
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.4)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(7.5, -3.6);
  c.lineTo(-7.5, -14.6);
  c.stroke();
  // Wingtip fins.
  c.fillStyle = DARK;
  for (const s of [-1, 1]) c.fillRect(-13.8, s > 0 ? 14.6 : -16.6, 6.5, 2);
  // The tube fuselage, its warhead nose and the engine at the tail.
  c.fillStyle = fill;
  c.beginPath();
  droneBody(c);
  c.fill();
  c.fillStyle = 'rgba(0,0,0,0.1)';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 1.2;
  c.stroke();
  c.fillStyle = '#5b5448';
  c.beginPath();
  c.moveTo(13, -3.1);
  c.quadraticCurveTo(18.5, -3.1, 18.5, 0);
  c.quadraticCurveTo(18.5, 3.1, 13, 3.1);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.45)';
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(-12, -1.5);
  c.lineTo(12, -1.5);
  c.stroke();
  c.fillStyle = DARK;
  c.fillRect(-15, -2, 4, 4);
};

/** The attack drone: a Shahed-style loitering munition. */
export function drawAttackDrone(ctx: CanvasRenderingContext2D, x: number, y: number, heading: number, k: number, fill: string, t: number): void {
  unit(ctx, `drone:${fill}`, x, y, heading, k, paintDrone(fill), (c) => prop(c, -16, 7.5, t));
}

// --- The mini-drone (Switchblade-style) -------------------------------------

const MINI_WINGS = [
  [8.5, -2, 4.5, -12.5, 1.5, -12.5, 3, -2],
  [-4, -2, -8.5, -15.5, -12, -15.5, -11, -2],
];
function miniTube(c: CanvasPath): void {
  c.moveTo(-14, -2.2);
  c.lineTo(14, -2.2);
  c.quadraticCurveTo(18, -2.2, 18, 0);
  c.quadraticCurveTo(18, 2.2, 14, 2.2);
  c.lineTo(-14, 2.2);
  c.closePath();
}
/** The mini-drone's silhouette, filled a part at a time (no holes where
 *  the parts overlap). */
function miniFill(c: CanvasRenderingContext2D): void {
  for (const pts of MINI_WINGS) {
    c.beginPath();
    poly(c, pts, true);
    c.fill();
  }
  c.beginPath();
  miniTube(c);
  c.fill();
}

export const paintMini = (fill: string): Paint => (c, shadow) => {
  c.lineJoin = 'round';
  c.fillStyle = shadow ? SHADOW : fill;
  if (shadow) {
    miniFill(c);
    return;
  }
  // The two pairs of wings, then the tube over them.
  for (const pts of MINI_WINGS) {
    c.fillStyle = fill;
    c.beginPath();
    poly(c, pts, true);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.14)';
    c.beginPath();
    poly(c, pts.map((v, i) => (i % 2 ? -v : v)));
    c.fill();
  }
  c.fillStyle = fill;
  c.beginPath();
  miniTube(c);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 1.4;
  c.stroke();
  // The seeker in the nose, a band at the warhead, the tail fin.
  c.fillStyle = '#26332a';
  c.beginPath();
  c.arc(15.5, 0, 1.8, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(27,27,27,0.55)';
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(11, -2.2);
  c.lineTo(11, 2.2);
  c.moveTo(-14, 0);
  c.lineTo(-7, 0);
  c.stroke();
};

/** A mini-drone: a tube with two pairs of wings. */
export function drawMiniDrone(ctx: CanvasRenderingContext2D, x: number, y: number, heading: number, k: number, fill: string, t: number): void {
  unit(ctx, `mini:${fill}`, x, y, heading, k, paintMini(fill), (c) => prop(c, -15, 5, t));
}

// --- The mothership (a twin-boom carrier drone) ------------------------------

const MOTHER_WING = [5.5, -3.4, 4, -16.5, -1.2, -16.5, -3.2, -3.4];
function motherPod(c: CanvasPath): void {
  c.moveTo(-9.5, -3.2);
  c.lineTo(11, -3.4);
  c.quadraticCurveTo(18, -3.4, 18, 0);
  c.quadraticCurveTo(18, 3.4, 11, 3.4);
  c.lineTo(-9.5, 3.2);
  c.closePath();
}

/** A Mothership is drawn at MOTHER_K, its brood hung under the wing at
 *  MINI_HUNG of that, and a mini-drone it launches flies at MINI_FLY: the
 *  size it was hanging there (the player, Dec 21: "make sure it's all
 *  consistent"). Before, a launched one flew at 0.7, almost twice the 0.4
 *  it hung at. */
export const MOTHER_K = 2 * sizeK('mothership');
export const MINI_HUNG = 0.25;
export const MINI_FLY = MOTHER_K * MINI_HUNG;

export const paintMother = (fill: string): Paint => (c, shadow) => {
  c.lineJoin = 'round';
  const body = shadow ? SHADOW : fill;
  // Twin booms and the tailplane between them.
  c.fillStyle = body;
  c.beginPath();
  for (const s of [-1, 1]) c.rect(-13, s * 6 - 0.9, 16, 1.8);
  c.rect(-13, -7.2, 2.6, 14.4);
  if (!shadow) {
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 0.7;
    c.stroke();
  } else c.fill();
  // The long straight wing.
  c.fillStyle = body;
  c.beginPath();
  poly(c, MOTHER_WING, true);
  c.fill();
  if (shadow) {
    c.beginPath();
    motherPod(c);
    c.fill();
    return;
  }
  c.strokeStyle = INK;
  c.lineWidth = 0.8;
  c.stroke();
  c.fillStyle = 'rgba(0,0,0,0.13)';
  c.beginPath();
  poly(c, [5.5, 3.4, 4, 16.5, -1.2, 16.5, -3.2, 3.4]);
  c.fill();
  // Flaps and ailerons, the spar.
  c.strokeStyle = 'rgba(27,27,27,0.45)';
  c.lineWidth = 0.4;
  c.beginPath();
  for (const s of [-1, 1]) {
    c.moveTo(-2, s * 3.5);
    c.lineTo(-0.4, s * 16);
    c.moveTo(-2.6, s * 11);
    c.lineTo(0.6, s * 11);
  }
  c.stroke();
  // Its brood: mini-drones hung under the wing, two a side.
  c.fillStyle = '#2f3b33';
  // (At MINI_HUNG: on a MOTHER_K Mothership, the size each one flies at.)
  for (const yy of [-14.6, -8.2, 8.2, 14.6]) {
    c.save();
    c.translate(1.2, yy);
    c.scale(MINI_HUNG, MINI_HUNG);
    miniFill(c);
    c.restore();
  }
  // The pod: the body, a sensor ball under the nose, a dorsal intake.
  c.fillStyle = fill;
  c.beginPath();
  motherPod(c);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 0.8;
  c.stroke();
  c.fillStyle = 'rgba(0,0,0,0.12)';
  c.fillRect(-9.4, 0, 20, 3.2);
  c.strokeStyle = 'rgba(255,255,255,0.45)';
  c.lineWidth = 0.6;
  c.beginPath();
  c.moveTo(-8, -1.7);
  c.lineTo(12, -1.7);
  c.stroke();
  c.strokeStyle = 'rgba(27,27,27,0.5)';
  c.lineWidth = 0.4;
  c.beginPath();
  c.moveTo(8, -3.3);
  c.lineTo(8, 3.3);
  c.moveTo(-4, -3.2);
  c.lineTo(-4, 3.2);
  c.stroke();
  c.fillStyle = '#26332a';
  c.beginPath();
  c.arc(14.6, 0, 1.7, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(160,220,255,0.6)';
  c.beginPath();
  c.arc(14.2, -0.5, 0.6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#4a5a4e';
  c.fillRect(-8.5, -1.3, 5, 2.6);
};

/** The mothership: a twin-boom carrier drone with mini-drones on its
 *  pylons. */
export function drawMotherDrone(ctx: CanvasRenderingContext2D, x: number, y: number, heading: number, k: number, fill: string, t: number): void {
  unit(ctx, `mother:${fill}`, x, y, heading, k, paintMother(fill), (c) => prop(c, -10.2, 4.4, t));
}

// --- The guard drone (a ducted fan) -----------------------------------------

export const paintGuard = (fill: string): Paint => (c, shadow) => {
  c.fillStyle = shadow ? SHADOW : fill;
  c.beginPath();
  c.arc(0, 0, 13.5, 0, Math.PI * 2);
  if (shadow) {
    c.rect(11, -2.5, 7, 5);
    c.fill();
    return;
  }
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 2.2;
  c.stroke();
  // The sensor nose, two vanes at the tail.
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(11, -3, 7.5, 6, 2);
  c.fill();
  c.lineWidth = 1.8;
  c.stroke();
  c.fillStyle = DARK;
  for (const s of [-1, 1]) c.fillRect(-17, s * 5 - 1.5, 5, 3);
  // The duct's lip, shaded on the far side; the fan well inside it.
  c.fillStyle = 'rgba(0,0,0,0.16)';
  c.beginPath();
  c.arc(0, 0, 13.5, 0.2, Math.PI - 0.2);
  c.arc(0, 0, 9.5, Math.PI - 0.2, 0.2, true);
  c.fill();
  c.fillStyle = '#34332a';
  c.beginPath();
  c.arc(0, 0, 9.5, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.35)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(0, 0, 12, Math.PI * 1.05, Math.PI * 1.6);
  c.stroke();
};

/** A guard drone: a ducted fan, its rotor turning inside the ring. */
export function drawGuardDrone(ctx: CanvasRenderingContext2D, x: number, y: number, heading: number, k: number, fill: string, t: number): void {
  unit(ctx, `guard:${fill}`, x, y, heading, k, paintGuard(fill), (c) => {
    const a = t * 25;
    c.strokeStyle = 'rgba(235,230,210,0.7)';
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i < 3; i++) {
      const b = a + (i * Math.PI * 2) / 3;
      c.moveTo(0, 0);
      c.lineTo(Math.cos(b) * 8.5, Math.sin(b) * 8.5);
    }
    c.stroke();
    c.fillStyle = INK;
    c.beginPath();
    c.arc(0, 0, 2.6, 0, Math.PI * 2);
    c.fill();
  });
}

// --- The armored drone's body ------------------------------------------------

const ARM_WING = [8, -5, -7, -16, -12.5, -16, -11, -5];
const ARM_BODY = [18.5, -2, 14, -6, -12, -6, -15.5, -3.5];

export const paintArmored = (fill: string): Paint => (c, shadow) => {
  c.lineJoin = 'round';
  c.fillStyle = shadow ? SHADOW : fill;
  c.beginPath();
  poly(c, ARM_WING, true);
  if (shadow) {
    poly(c, ARM_BODY, true);
    c.fill();
    return;
  }
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 1.4;
  c.stroke();
  c.fillStyle = 'rgba(0,0,0,0.15)';
  c.beginPath();
  poly(c, [8, 5, -7, 16, -12.5, 16, -11, 5]);
  c.fill();
  // Wing plates and the near leading edge catching the light.
  c.strokeStyle = 'rgba(27,27,27,0.5)';
  c.lineWidth = 0.7;
  c.beginPath();
  for (const s of [-1, 1]) {
    c.moveTo(2, s * 6);
    c.lineTo(-9.5, s * 15);
    c.moveTo(-10.5, s * 7);
    c.lineTo(-11.8, s * 15);
  }
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.35)';
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(7, -5.8);
  c.lineTo(-6.6, -15.2);
  c.stroke();
  // Twin canted tail fins.
  c.fillStyle = '#5f6348';
  c.strokeStyle = INK;
  c.lineWidth = 1;
  for (const s of [-1, 1]) {
    c.beginPath();
    poly(c, [-9, s * 5.5, -13.5, s * 9.5, -16, s * 9.5, -13, s * 5.5]);
    c.fill();
    c.stroke();
  }
  // The plated hull: a wedge nose, plate seams, rivets, a dorsal intake.
  c.fillStyle = fill;
  c.beginPath();
  poly(c, ARM_BODY, true);
  c.fill();
  c.lineWidth = 1.4;
  c.stroke();
  c.fillStyle = 'rgba(0,0,0,0.14)';
  c.beginPath();
  poly(c, [18.5, 0, 18.5, 2, 14, 6, -12, 6, -15.5, 3.5, -15.5, 0]);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.16)';
  c.beginPath();
  poly(c, [18.5, -2, 14, -6, 14, 0, 18.5, 0]);
  c.fill();
  c.strokeStyle = 'rgba(27,27,27,0.55)';
  c.lineWidth = 0.7;
  c.beginPath();
  for (const px of [14, 7, 0, -7]) {
    c.moveTo(px, -6);
    c.lineTo(px, 6);
  }
  c.stroke();
  c.fillStyle = 'rgba(27,27,27,0.6)';
  for (const px of [10.5, 3.5, -3.5]) for (const s of [-1, 1]) c.fillRect(px - 0.5, s * 4.4 - 0.5, 1, 1);
  c.fillStyle = '#3b3d2c';
  c.beginPath();
  c.roundRect(-11, -2, 6, 4, 1);
  c.fill();
};

/** The armored drone's plated body (the shield is drawn over it). */
export function drawArmoredBody(ctx: CanvasRenderingContext2D, x: number, y: number, heading: number, k: number, fill: string, t: number): void {
  unit(ctx, `armored:${fill}`, x, y, heading, k, paintArmored(fill), (c) => prop(c, -16.5, 6, t));
}
