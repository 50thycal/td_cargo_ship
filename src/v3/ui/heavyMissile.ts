// The heavy cruise missile: a boosted heavy rocket (concept heavy-c, picked
// by the player on 2026-12-08; docs/design/v3-concepts-dec8.md. The player:
// "I've always thought this is weird looking; ... more closely match a
// large, heavy-hitting, slow object"). A chunky banded core with two
// strap-on boosters, a blunt tan nose, three fires and a thick dark plume,
// its shadow on the water. The enemy's colours; the hitbox is the sim's.
// Drawn at 1:1 it is about 66 long (nose at +x) and 47 across its fins,
// twice the bulk of the flat missile it replaced and as big as the truck it
// is launched from; in play it is drawn at HEAVY_SCALE (2026-12-22, the
// player's playtest note: "the heavy missile is wildly bigger than the
// launcher it comes from").

import { sizeK } from './scale';

const BODY = '#5d5a52';
const BODY_LIT = '#7d796d';
const BODY_DARK = '#3b3933';
const NOSE = '#c9a26b';
const RED = '#ff4d3d';
const EDGE = 'rgba(15,14,12,0.85)';

function shade(c: CanvasRenderingContext2D, half: number): CanvasGradient {
  // Lit from the upper left in screen space is close enough: lit on its
  // port side, dark to starboard.
  const g = c.createLinearGradient(0, -half, 0, half);
  g.addColorStop(0, BODY_LIT);
  g.addColorStop(0.45, BODY);
  g.addColorStop(1, BODY_DARK);
  return g;
}

/** Smoke puffs streaming back from (bx, 0) in the missile's frame. */
function smokeTrail(c: CanvasRenderingContext2D, bx: number, t: number, seed: number, n: number, size: number, dark: number, alpha: number, gap: number): void {
  const drift = (t * 40) % gap;
  // A soft continuous plume under the puffs, thinning out behind.
  const end = bx - n * gap;
  const plume = c.createLinearGradient(bx, 0, end, 0);
  plume.addColorStop(0, `rgba(${dark},${dark - 3},${dark - 6},${alpha * 0.7})`);
  plume.addColorStop(1, `rgba(${dark + 70},${dark + 67},${dark + 64},0)`);
  c.strokeStyle = plume;
  c.lineCap = 'round';
  c.lineWidth = size * 1.6;
  c.beginPath();
  c.moveTo(bx, 0);
  c.quadraticCurveTo((bx + end) / 2, Math.sin(t * 1.7 + seed) * 6, end, Math.sin(t * 1.1 + seed) * 10);
  c.stroke();
  c.lineCap = 'butt';
  for (let i = n - 1; i >= 0; i--) {
    const d = i * gap + drift;
    const k = d / (n * gap);
    const wob = Math.sin(t * 2.3 + i * 1.3 + seed) * (2 + d * 0.06);
    const r = size * (0.6 + k * 1.4);
    const grey = Math.round(dark + 70 * k);
    c.fillStyle = `rgba(${grey},${grey - 3},${grey - 6},${(alpha * (1 - k)).toFixed(3)})`;
    c.beginPath();
    c.arc(bx - d, wob, r, 0, Math.PI * 2);
    c.fill();
  }
}

function flame(c: CanvasRenderingContext2D, x: number, y: number, len: number, w: number, t: number, seed: number): void {
  const f = 0.8 + 0.2 * Math.sin(t * 31 + seed);
  c.fillStyle = 'rgba(255,120,40,0.9)';
  c.beginPath();
  c.moveTo(x, y - w);
  c.quadraticCurveTo(x - len * 0.5 * f, y - w * 0.8, x - len * f, y);
  c.quadraticCurveTo(x - len * 0.5 * f, y + w * 0.8, x, y + w);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255,236,150,0.95)';
  c.beginPath();
  c.moveTo(x, y - w * 0.55);
  c.quadraticCurveTo(x - len * 0.3 * f, y - w * 0.4, x - len * 0.55 * f, y);
  c.quadraticCurveTo(x - len * 0.3 * f, y + w * 0.4, x, y + w * 0.55);
  c.closePath();
  c.fill();
}

/** The in-game size of the heavy missile: its body (about 43 long) the
 *  length of the missile lying on a missile truck's bed (48), its boosters
 *  about 22 across, so the whole of it, fires included, is no longer than
 *  the truck (65) and close to the old flat heavy's footprint (80 by 23).
 *  tools/v3/scale/lineup.ts shows it beside the trucks and the rest. */
export const HEAVY_SCALE = 0.65 * sizeK('heavy');

/** The heavy cruise missile at (x, y), nose along `heading`, drawn `k`
 *  times its 1:1 size (HEAVY_SCALE in play). */
export function drawHeavyMissile(c: CanvasRenderingContext2D, x: number, y: number, heading: number, t: number, seed: number, k = 1): void {
  c.save();
  // Its shadow on the water: offset down-right, as the other fliers'.
  c.save();
  c.translate(x + 10 * k, y + 16 * k);
  c.rotate(heading);
  c.scale(k, k);
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.beginPath();
  c.ellipse(0, 0, 34, 6, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.translate(x, y);
  c.rotate(heading);
  c.scale(k, k);
  c.lineJoin = 'round';
  boosted(c, t, seed);
  c.restore();
}

function boosted(c: CanvasRenderingContext2D, t: number, seed: number): void {
  const L = 30;
  const R = 9;
  const bR = 4.5; // a booster's radius
  const bY = R + bR - 1;
  smokeTrail(c, -L - 14, t, seed, 14, 7, 55, 0.55, 7);
  // Three fires: the core and both boosters.
  flame(c, -L - 2, 0, 28, 7.5, t, seed);
  for (const s of [-1, 1]) flame(c, -L + 4, s * bY, 20, 4.2, t, seed + s * 3);
  c.strokeStyle = EDGE;
  c.lineWidth = 1.2;
  // Stubby fins at the core's tail.
  c.fillStyle = BODY_DARK;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(-L + 8, s * R);
    c.lineTo(-L - 1, s * (R + bR * 2 + 5));
    c.lineTo(-L - 4, s * (R + bR * 2 + 5));
    c.lineTo(-L - 2, s * R);
    c.closePath();
    c.fill();
    c.stroke();
  }
  // The strap-on boosters, each with a pointed cap.
  for (const s of [-1, 1]) {
    c.save();
    c.translate(0, s * bY);
    c.fillStyle = shade(c, bR);
    c.beginPath();
    c.moveTo(-L + 6, -bR);
    c.lineTo(8, -bR);
    c.lineTo(15, 0);
    c.lineTo(8, bR);
    c.lineTo(-L + 6, bR);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#2a2925';
    c.fillRect(-L + 4, -bR + 0.8, 3, bR * 2 - 1.6);
    c.restore();
  }
  // The core: a chunky can with a blunt rounded nose.
  c.fillStyle = shade(c, R);
  c.beginPath();
  c.moveTo(-L, -R);
  c.lineTo(L - 8, -R);
  c.quadraticCurveTo(L + 6, -R, L + 6, 0);
  c.quadraticCurveTo(L + 6, R, L - 8, R);
  c.lineTo(-L, R);
  c.closePath();
  c.fill();
  c.stroke();
  // Nozzle ring, stage bands, the tan nose and its red ring.
  c.fillStyle = '#2a2925';
  c.fillRect(-L - 2, -R * 0.7, 4, R * 1.4);
  c.fillStyle = 'rgba(0,0,0,0.4)';
  for (const px of [-12, 6]) c.fillRect(px, -R, 2.5, R * 2);
  c.fillStyle = NOSE;
  c.beginPath();
  c.moveTo(L - 4, -R * 0.95);
  c.quadraticCurveTo(L + 6, -R * 0.9, L + 6, 0);
  c.quadraticCurveTo(L + 6, R * 0.9, L - 4, R * 0.95);
  c.closePath();
  c.fill();
  c.fillStyle = RED;
  c.fillRect(L - 9, -R, 3, R * 2);
  c.strokeStyle = 'rgba(255,255,255,0.22)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(-L + 3, -R * 0.55);
  c.lineTo(L - 10, -R * 0.55);
  c.stroke();
}
