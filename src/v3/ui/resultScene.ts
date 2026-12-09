// The result screens' animated backdrops (text review round 1 / art review
// round 4, the player: "add some background animations ... cargo ship sinking
// and missiles flying for the lost page", "it should show more cargo ships
// sailing and missiles being intercepted", and the boss rounds beaten "should
// look more interesting than the other ones"). One canvas behind the result
// panel, drawn with the run's own sprites (render.ts, sinking.ts, drones.ts,
// hulls.ts, heavyMissile.ts); it reads nothing of a game.
//
//   lost  the convoy burning and going down one ship after another (the run's
//         own sinking), missiles striking it off the enemy shore, drones and
//         cruise missiles crossing overhead, smoke drifting over the strait
//   won   the convoy sailing through with its escorts, every missile met by
//         an interceptor and burst in the air short of the ships
//   boss  the convoy sailing past the boss's battleship as it goes down (the
//         Dreadnought's sinking), flak bursting like fireworks over it, gold
//         stars and a gold glow
//
// The convoy sails where the panel leaves the sea open: the band under the
// panel (the app says where the panel ends, `free`), so the ships are seen
// whole; what flies crosses the whole strait, over and between the panel's
// see-through sections.
//
// Cheap: about 30 frames a second at no more than 1.5 device pixels, the sea
// painted once a size; it stops when the canvas leaves the page, skips frames
// while the page is hidden, and with reduced motion draws one still frame.

import type { Fx } from '../sim/game';
import { stamp } from './art';
import { rnd } from './art3';
import { drawAttackDrone } from './drones';
import { drawHeavyMissile } from './heavyMissile';
import { DESTROYER_BOX, destroyerGun, paintDestroyer } from './hulls';
import { star5 } from './planes';
import { C, drawFreighter, drawFreighterSinking, missile } from './render';
import { drawSinking } from './sinking';

export type SceneKind = 'lost' | 'won' | 'boss';

/** The world's height in scene units (a freighter is 68 long). */
const WORLD_H = 400;
/** The enemy's shore along the top. */
const NORTH = 30;
const FPS = 30;

export interface ResultScene {
  el: HTMLCanvasElement;
  /** Test hook: hold the scene still at `t` seconds (null: run again). */
  seek(t: number | null): void;
  stop(): void;
}

/** Where the scene can put things, in scene units: its width, and the open
 *  band of sea under the panel (`top` down to the bottom edge). */
interface Layout {
  W: number;
  top: number;
  /** The convoy's lanes, in the open band (or along the foot of the screen
   *  when the panel leaves no band). */
  lanes: number[];
}

const ease = (u: number) => u * u * (3 - 2 * u);
const clamp01 = (u: number) => (u < 0 ? 0 : u > 1 ? 1 : u);

/** The sea and the enemy's shore, painted once a size. */
function paintSea(c: CanvasRenderingContext2D, W: number, kind: SceneKind): void {
  const sea = c.createLinearGradient(0, 0, 0, WORLD_H);
  sea.addColorStop(0, '#0a1f2c');
  sea.addColorStop(0.55, C.waterDeep);
  sea.addColorStop(1, '#0f2f40');
  c.fillStyle = sea;
  c.fillRect(0, 0, W, WORLD_H);
  // Long low swells.
  c.strokeStyle = C.waveLine;
  c.lineWidth = 1.2;
  for (let i = 0; i < 90; i++) {
    const x = rnd(i, 1) * W;
    const y = NORTH + 10 + rnd(i, 2) * (WORLD_H - NORTH - 14);
    const w = 10 + rnd(i, 3) * 18;
    c.beginPath();
    c.moveTo(x - w, y);
    c.quadraticCurveTo(x, y - 3, x + w, y);
    c.stroke();
  }
  const edge = (x: number) => NORTH + Math.sin(x * 0.013) * 5 + Math.sin(x * 0.041) * 2;
  c.fillStyle = C.enemyLand;
  c.beginPath();
  c.moveTo(0, 0);
  for (let x = 0; x <= W + 20; x += 20) c.lineTo(x, edge(x));
  c.lineTo(W + 20, 0);
  c.closePath();
  c.fill();
  c.strokeStyle = C.enemyEdge;
  c.lineWidth = 2;
  c.beginPath();
  for (let x = 0; x <= W + 20; x += 20) c.lineTo(x, edge(x));
  c.stroke();
  c.strokeStyle = 'rgba(201,183,138,0.35)';
  c.lineWidth = 1;
  c.beginPath();
  for (let x = 0; x <= W + 20; x += 20) c.lineTo(x, edge(x) + 3);
  c.stroke();
  // The enemy's launch sites along it.
  for (let i = 0; i < Math.ceil(W / 220); i++) {
    const x = 90 + i * 220 + rnd(i, 5) * 40;
    c.fillStyle = '#2a1f1a';
    c.strokeStyle = kind === 'lost' ? 'rgba(255,90,70,0.85)' : 'rgba(217,74,58,0.5)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, NORTH - 13, 7, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
}

/** A puff of smoke, soft-edged. */
function puff(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number, rgb = '40,36,36'): void {
  if (a <= 0.01 || r <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a.toFixed(3)})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

/** A burst in the air: a flash, a ring, flak puffs (an interception). */
function airBurst(c: CanvasRenderingContext2D, x: number, y: number, s: number, hot = '255,190,90'): void {
  if (s < 0 || s > 1) return;
  const r = 10 + 30 * s;
  const fl = c.createRadialGradient(x, y, 0, x, y, r);
  fl.addColorStop(0, `rgba(255,250,225,${(1 - s).toFixed(3)})`);
  fl.addColorStop(0.45, `rgba(${hot},${(0.85 * (1 - s)).toFixed(3)})`);
  fl.addColorStop(1, `rgba(${hot},0)`);
  c.fillStyle = fl;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = `rgba(235,248,255,${(0.75 * (1 - s)).toFixed(3)})`;
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(x, y, 6 + 32 * s, 0, Math.PI * 2);
  c.stroke();
  for (let k = 0; k < 6; k++) puff(c, x + Math.cos(k * 1.05) * 15 * s, y + Math.sin(k * 1.05) * 11 * s - 6 * s, 5 + 10 * s, 0.5 * (1 - s), '70,70,74');
  // Fragments thrown out.
  c.fillStyle = `rgba(255,220,150,${(1 - s).toFixed(3)})`;
  for (let k = 0; k < 8; k++) {
    const a = k * 0.785 + 0.3;
    c.fillRect(x + Math.cos(a) * 40 * s, y + Math.sin(a) * 30 * s + 14 * s * s, 2, 2);
  }
}

/** An escort destroyer, as the run draws your frigates. */
function escort(c: CanvasRenderingContext2D, x: number, y: number, aim: number): void {
  c.save();
  c.translate(x, y);
  c.scale(0.5, 0.5);
  const b = DESTROYER_BOX;
  stamp(c, 'destroyer', b.w, b.h, b.ox, b.oy, (p) => paintDestroyer(p, '#7fe9ff'));
  destroyerGun(c, aim);
  c.restore();
}

/** Where a thing flying from a to b in a shallow arc is at u (0..1), and its
 *  heading. */
function arc(ax: number, ay: number, bx: number, by: number, lift: number, u: number): { x: number; y: number; h: number } {
  const x = ax + (bx - ax) * u;
  const y = ay + (by - ay) * u - Math.sin(u * Math.PI) * lift;
  const dx = bx - ax;
  const dy = by - ay - Math.cos(u * Math.PI) * Math.PI * lift;
  return { x, y, h: Math.atan2(dy, dx) };
}

/** A smoke trail behind a missile: puffs back along its path. */
function trail(c: CanvasRenderingContext2D, at: (u: number) => { x: number; y: number }, u: number, len: number, a = 0.35): void {
  for (let k = 1; k <= 8; k++) {
    const v = u - (k / 8) * len;
    if (v < 0) break;
    const p = at(v);
    puff(c, p.x, p.y, 3 + k * 1.4, a * (1 - k / 9), '190,190,196');
  }
}

/** A ship's wake, astern of it. */
function wake(c: CanvasRenderingContext2D, x: number, y: number): void {
  c.fillStyle = 'rgba(235,248,255,0.06)';
  c.beginPath();
  c.moveTo(x - 34, y - 7);
  c.lineTo(x - 110, y - 12);
  c.lineTo(x - 110, y + 12);
  c.lineTo(x - 34, y + 7);
  c.closePath();
  c.fill();
}

// --- Lost: the convoy going down ---------------------------------------------

function drawLost(c: CanvasRenderingContext2D, L: Layout, t: number): void {
  const { W, lanes } = L;
  // A red glow off the fires along the north shore and over the convoy.
  const glow = c.createLinearGradient(0, 0, 0, WORLD_H);
  glow.addColorStop(0, 'rgba(255,80,40,0.2)');
  glow.addColorStop(0.5, 'rgba(255,80,40,0.03)');
  glow.addColorStop(1, 'rgba(255,80,40,0.12)');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, WORLD_H);

  // Smoke drifting across the strait, up and to the left, behind it all.
  for (let i = 0; i < 10; i++) {
    const v = (t * 0.03 + rnd(i, 21)) % 1;
    const x = W * (1.1 - v * 1.3) + rnd(i, 22) * 80;
    const y = 60 + rnd(i, 23) * (WORLD_H - 80) - v * 50;
    puff(c, x, y, 50 + rnd(i, 24) * 60, 0.3 * Math.sin(v * Math.PI), '30,26,26');
  }

  // The convoy: each ship sails in burning, is struck from the north shore
  // and goes down; the next takes its place. Out of step across the width.
  const per = Math.max(3, Math.round(W / 190));
  const P = 8;
  lanes.forEach((ly, l) => {
    for (let i = 0; i < per; i++) {
      const j = l * 17 + i;
      const off = (i / per) * P + l * 2.3 + rnd(j, 3);
      const k = Math.floor((t + off) / P);
      const ph = (t + off) % P;
      const id = j * 7 + k * 3;
      const y = ly + (rnd(j, k + 9) - 0.5) * 8;
      const xs = ((i + 0.5 + l * 0.5) / per) * W + (rnd(j, k) - 0.5) * 60;
      const v = 18;
      const hitAt = 4.2;
      const x = ph < hitAt ? xs - (hitAt - ph) * v : xs;
      const head = -0.05 + rnd(j, k + 2) * 0.1;
      if (ph < hitAt) {
        // Hurt already, then on its last hit point.
        c.globalAlpha = clamp01(ph / 0.5);
        wake(c, x, y);
        drawFreighter(c, x, y, id, t, head, ph < 1.8 ? 2 : 1);
        c.globalAlpha = 1;
        // The missile that sinks it, off the north shore.
        const fly = (ph - (hitAt - 1.5)) / 1.5;
        if (fly >= 0 && fly <= 1) {
          const ax = xs - 140 + rnd(j, k + 4) * 280;
          const at = (u: number) => arc(ax, NORTH - 10, xs, y, 70, u);
          trail(c, at, fly, 0.4, 0.3);
          const p = at(fly);
          missile(c, p.x, p.y, p.h, 18, 4, C.missile, C.danger);
        }
      } else {
        const u = (ph - hitAt) / 2.8;
        if (u <= 1) drawFreighterSinking(c, x, y, id, u, t, head);
      }
    }
  });

  // Cruise missiles and drones crossing overhead.
  for (let i = 0; i < 3; i++) {
    const P2 = 6.5 + i * 1.3;
    const u = ((t + i * 2.4) % P2) / P2;
    const x = -80 + u * (W + 160);
    const y = 70 + i * 46 + Math.sin(u * 6 + i) * 6;
    if (i === 1) {
      c.save();
      c.translate(x, y);
      c.scale(0.7, 0.7);
      drawHeavyMissile(c, 0, 0, 0.06, t, i);
      c.restore();
    } else {
      trail(c, (v) => ({ x: -80 + v * (W + 160), y }), u, 0.12, 0.28);
      missile(c, x, y, 0.03, 24, 5, C.missile, C.danger);
    }
  }
  for (let i = 0; i < 5; i++) {
    const P3 = 12;
    const u = ((t * 0.9 + i * 2.4) % P3) / P3;
    const x = W + 60 - u * (W + 120);
    const y = 110 + (i % 3) * 40 + Math.sin(t * 1.3 + i) * 5;
    drawAttackDrone(c, x, y, Math.PI + 0.12 * Math.sin(t + i), 0.7, C.drone, t + i);
  }
}

// --- Won: the convoy sails through -------------------------------------------

/** One engagement: a missile off the north shore at a ship of the convoy,
 *  met by an interceptor from an escort just short of the lanes, where it
 *  can be seen. */
function engagement(c: CanvasRenderingContext2D, L: Layout, t: number, i: number, from: { x: number; y: number }, gold: boolean): void {
  const { W } = L;
  const P = 3.2;
  const off = i * 1.07;
  const k = Math.floor((t + off) / P);
  const ph = (t + off) % P;
  const ax = W * (0.06 + 0.88 * rnd(i, k + 30));
  const bx = Math.min(W - 30, Math.max(30, ax + (rnd(i, k + 31) - 0.5) * 220));
  const by = L.lanes[0];
  const at = (u: number) => arc(ax, NORTH - 10, bx, by, 60, u);
  // Met where it comes into the open band (a little over the ships).
  const meetY = Math.max(NORTH + 20, Math.min(by - 26, L.top + 6));
  let meet = 0.9;
  for (let u = 0.3; u < 0.95; u += 0.02) {
    if (at(u).y >= meetY) {
      meet = u;
      break;
    }
  }
  const flight = 1.9;
  const u = ph / flight;
  const hit = at(meet);
  if (u < meet) {
    trail(c, at, u, 0.3, 0.3);
    const p = at(u);
    missile(c, p.x, p.y, p.h, 18, 4, C.missile, C.danger);
    // The interceptor: launched a moment before, a bright streak up to it.
    const launch = meet - 0.28;
    if (u > launch) {
      const w = (u - launch) / (meet - launch);
      const ix = from.x + (hit.x - from.x) * w;
      const iy = from.y + (hit.y - from.y) * w;
      const tail = Math.max(0, w - 0.3);
      c.strokeStyle = gold ? 'rgba(255,220,130,0.95)' : 'rgba(127,233,255,0.95)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(from.x + (hit.x - from.x) * tail, from.y + (hit.y - from.y) * tail);
      c.lineTo(ix, iy);
      c.stroke();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(ix, iy, 2.2, 0, Math.PI * 2);
      c.fill();
    }
  } else {
    airBurst(c, hit.x, hit.y, (u - meet) / 0.45, gold ? '255,206,90' : '255,190,90');
  }
}

/** The convoy sailing east in its lanes, an escort or two with it; returns
 *  the escorts on screen (the interceptors leave from them). */
function convoy(c: CanvasRenderingContext2D, L: Layout, t: number, speed: number): { x: number; y: number }[] {
  const { W, lanes } = L;
  const span = W + 240;
  const per = Math.max(3, Math.round(W / 170));
  lanes.forEach((ly, l) => {
    for (let i = 0; i < per; i++) {
      const x = (((i / per) * span + t * speed + l * 85) % span) - 120;
      const y = ly + Math.sin(t * 0.8 + i * 1.7 + l) * 1.4;
      wake(c, x, y);
      drawFreighter(c, x, y, i * 5 + l * 11 + 2, t, 0);
    }
  });
  const out: { x: number; y: number }[] = [];
  // The escorts: between two lanes, or just under a lone one.
  const ey = lanes.length > 1 ? (lanes[0] + lanes[1]) / 2 : Math.min(WORLD_H - 8, lanes[0] + 22);
  const n = Math.max(2, Math.round(W / 420));
  for (let e = 0; e < n; e++) {
    const x = (((e / n) * span + t * speed + 40) % span) - 120;
    escort(c, x, ey, -Math.PI / 2 + 0.4 * Math.sin(t * 0.7 + e));
    if (x > 0 && x < W) out.push({ x: x + 25, y: ey });
  }
  if (!out.length) out.push({ x: W * 0.5, y: ey });
  return out;
}

function drawWon(c: CanvasRenderingContext2D, L: Layout, t: number): void {
  const escorts = convoy(c, L, t, 26);
  for (let i = 0; i < Math.max(3, Math.round(L.W / 240)); i++) engagement(c, L, t, i, escorts[i % escorts.length], false);
}

// --- Boss rounds beaten: past the beaten boss, flak like fireworks -----------

function firework(c: CanvasRenderingContext2D, L: Layout, t: number, i: number): void {
  const { W } = L;
  const P = 2.6 + (i % 3) * 0.35;
  const off = i * 0.71;
  const k = Math.floor((t + off) / P);
  const ph = (t + off) % P;
  const x0 = W * (0.06 + 0.88 * rnd(i, k + 50));
  const y0 = L.lanes[L.lanes.length - 1];
  const x1 = x0 + (rnd(i, k + 51) - 0.5) * 80;
  // Half burst high (over the head, between the sections), half low, over
  // the convoy in the open band.
  const lowTop = Math.max(NORTH + 30, L.top - 30);
  const y1 = i % 2 ? 50 + rnd(i, k + 52) * 90 : lowTop + rnd(i, k + 52) * Math.max(10, (y0 - 30 - lowTop) * 0.6);
  const cols = ['255,214,102', '255,255,255', '127,233,255', '255,150,90', '245,197,66'];
  const col = cols[(i + k) % cols.length];
  const rise = 0.7;
  if (ph < rise) {
    const u = ease(ph / rise);
    const x = x0 + (x1 - x0) * u;
    const y = y0 + (y1 - y0) * u;
    c.strokeStyle = `rgba(${col},0.8)`;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(x0 + (x1 - x0) * Math.max(0, u - 0.25), y0 + (y1 - y0) * Math.max(0, u - 0.25));
    c.lineTo(x, y);
    c.stroke();
    return;
  }
  const s = (ph - rise) / (P - rise);
  if (s > 1) return;
  // The flash, then a ring of sparks falling as they fade.
  if (s < 0.2) {
    const f = s / 0.2;
    const g = c.createRadialGradient(x1, y1, 0, x1, y1, 44 * f + 6);
    g.addColorStop(0, `rgba(255,250,230,${(0.95 * (1 - f)).toFixed(3)})`);
    g.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = g;
    c.beginPath();
    c.arc(x1, y1, 44 * f + 6, 0, Math.PI * 2);
    c.fill();
  }
  const n = 24;
  const r = 64 * Math.sqrt(s);
  const a = 1 - s;
  for (let j = 0; j < n; j++) {
    const ang = (j / n) * Math.PI * 2 + rnd(i, k);
    const rr = r * (0.75 + 0.25 * rnd(j, k + i));
    const x = x1 + Math.cos(ang) * rr;
    const y = y1 + Math.sin(ang) * rr * 0.85 + s * s * 40;
    c.fillStyle = `rgba(${col},${a.toFixed(3)})`;
    c.fillRect(x - 1.5, y - 1.5, 3, 3);
    c.strokeStyle = `rgba(${col},${(a * 0.5).toFixed(3)})`;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - Math.cos(ang) * 9, y - Math.sin(ang) * 8 - 2);
    c.stroke();
  }
}

function drawBoss(c: CanvasRenderingContext2D, L: Layout, t: number): void {
  const { W } = L;
  // A gold glow over the strait, from the top and from the foot.
  const glow = c.createLinearGradient(0, 0, 0, WORLD_H);
  glow.addColorStop(0, 'rgba(245,197,66,0.22)');
  glow.addColorStop(0.45, 'rgba(245,197,66,0.02)');
  glow.addColorStop(1, 'rgba(245,197,66,0.16)');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, WORLD_H);

  // The boss's battleship going down in the open band at the right, again
  // and again, the convoy sailing past in front of it.
  const P = 9;
  const ph = t % P;
  const sink = 7.4;
  const band = WORLD_H - L.top;
  const size = Math.max(0.32, Math.min(0.55, band / 150));
  const by = L.lanes.length > 1 ? L.lanes[0] - 4 : Math.max(L.top + 26 * size, L.lanes[0] - 26);
  if (ph < sink) {
    const f: Fx = { kind: 'wreck', x: W * 0.78, y: by, x2: 0, y2: 0, r: 0, age: ph, life: sink, rot: Math.PI + 0.08, size };
    c.globalAlpha = clamp01(ph / 0.6);
    drawSinking(c, f);
    c.globalAlpha = 1;
  }

  const escorts = convoy(c, L, t, 30);
  // Flak bursting like fireworks, and an interception now and then.
  for (let i = 0; i < Math.max(5, Math.round(W / 150)); i++) firework(c, L, t, i);
  engagement(c, L, t, 7, escorts[0], true);

  // Gold stars twinkling.
  for (let i = 0; i < 22; i++) {
    const tw = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.9);
    c.fillStyle = `rgba(255,214,102,${(0.25 + 0.65 * tw).toFixed(3)})`;
    star5(c, rnd(i, 60) * W, 40 + rnd(i, 61) * (WORLD_H - 60), 2 + 3.5 * tw * rnd(i, 62), t * 0.4 + i);
  }
}

// --- The canvas --------------------------------------------------------------

/** Start a scene; the canvas goes behind the result panel (app.ts). `free`
 *  says, in CSS pixels from the canvas's top, where the open sea under the
 *  panel begins. */
export function resultScene(
  kind: SceneKind,
  free: () => number = () => Infinity,
  still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
): ResultScene {
  const cv = document.createElement('canvas');
  cv.className = 'v3-result-scene';
  cv.dataset.scene = kind;
  cv.setAttribute('aria-hidden', 'true');
  const ctx = cv.getContext('2d');
  let sea: HTMLCanvasElement | null = null;
  let seaKey = '';
  let raf = 0;
  let last = 0;
  let held: number | null = null;
  let layout: Layout | null = null;
  let measured = -1;
  // A still frame shows each scene at its moment: ships going down, missiles
  // met, the battleship half under.
  const STILL_T = { lost: 5.2, won: 1.5, boss: 3.4 }[kind];
  const t0 = performance.now() - 1500;

  const lay = (W: number, ch: number): Layout => {
    const top = Math.min(WORLD_H, (free() / ch) * WORLD_H);
    const band = WORLD_H - top;
    // Two lanes when the open band holds them, else one; with no band, one
    // along the foot of the screen (the ships seen between the buttons).
    const lanes = band >= 100 ? [top + band * 0.34, top + band * 0.74] : band >= 34 ? [top + band * 0.55] : [WORLD_H - 14];
    return { W, top: band >= 34 ? top : WORLD_H - 30, lanes };
  };

  const draw = (t: number) => {
    if (!ctx) return;
    const cw = cv.clientWidth;
    const ch = cv.clientHeight;
    if (!cw || !ch) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const pw = Math.round(cw * dpr);
    const phh = Math.round(ch * dpr);
    if (cv.width !== pw || cv.height !== phh) {
      cv.width = pw;
      cv.height = phh;
    }
    const s = phh / WORLD_H;
    const W = pw / s;
    const key = `${pw}x${phh}`;
    if (key !== seaKey) {
      seaKey = key;
      measured = -1;
      sea = document.createElement('canvas');
      sea.width = pw;
      sea.height = phh;
      const sc = sea.getContext('2d');
      if (sc) {
        sc.setTransform(s, 0, 0, s, 0, 0);
        paintSea(sc, W, kind);
      }
    }
    // Where the panel ends: measured now and then (it can grow as its log
    // line fills in).
    if (!layout || measured < 0 || t - measured > 1 || t < measured) {
      layout = lay(W, ch);
      measured = t;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (sea) ctx.drawImage(sea, 0, 0);
    ctx.setTransform(s, 0, 0, s, 0, 0);
    // Glints on the swell.
    ctx.fillStyle = 'rgba(200,235,250,0.10)';
    for (let i = 0; i < 30; i++) {
      const x = (rnd(i, 70) * W + t * 6) % W;
      const y = NORTH + 20 + rnd(i, 71) * (WORLD_H - NORTH - 30);
      const a = Math.sin(t * 1.5 + i * 2.3);
      if (a > 0.3) ctx.fillRect(x, y, 6 * a, 1);
    }
    if (kind === 'lost') drawLost(ctx, layout, t);
    else if (kind === 'won') drawWon(ctx, layout, t);
    else drawBoss(ctx, layout, t);
  };

  const loop = (now: number) => {
    raf = 0;
    if (!cv.isConnected) return;
    raf = requestAnimationFrame(loop);
    if (document.hidden || now - last < 1000 / FPS - 2) return;
    last = now;
    draw(held ?? (now - t0) / 1000);
  };

  const begin = () => {
    if (still) {
      draw(held ?? STILL_T);
      return;
    }
    if (!raf) raf = requestAnimationFrame(loop);
  };
  // Started once the canvas is on the page and laid out.
  requestAnimationFrame(begin);
  if (still) {
    const redraw = () => {
      if (cv.isConnected) {
        measured = -1;
        draw(held ?? STILL_T);
      } else window.removeEventListener('resize', redraw);
    };
    window.addEventListener('resize', redraw);
  }

  const seek = (t: number | null) => {
    held = t;
    measured = -1;
    if (t !== null) draw(t);
  };
  // Test hook (e2e/v3-result-screens.mjs): the scene held at a moment.
  (cv as HTMLCanvasElement & { seek?: typeof seek }).seek = seek;
  return {
    el: cv,
    seek,
    stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
  };
}
