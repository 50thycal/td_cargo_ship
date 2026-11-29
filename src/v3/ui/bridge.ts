// The Sharra Bridge (the Delta's boss, log v79): a stone bridge across the
// whole delta, the spans that are dropped across the river and the one that
// is cut. Draws only; reads the game and mutates nothing.
//
// The bridge (`g.bridge`, built by the round's first step): a deck of dressed
// stone from the north coast to the south marsh, rolled out over about two
// seconds from the north with a bright seam at its leading edge, a gatehouse
// at each end, and over each crossing of the river arches on stone piers
// (cutwaters up and down the stream) and a guard post on each bank, whose
// lamp blinks when its guards launch. Ships sail under it: the deck over the
// water is a little see-through.
//
// A span (Threat kind 'span'): a slab of grey stone laid across the river
// under the deck, lowered from the deck on chains (it starts large, with its
// shadow far off, and lands in a splash), edged in the enemy's red, cracking
// as it takes shots, with the shots it has left over it. When it is cut it
// splits across the middle, the halves slide apart and sink in a fan of
// spray and flying stone (the 'spancut' effect).
//
// The local frame of a span is the lane's own: +x down the river (the way the
// ships sail), +y across it.

import { BRIDGE } from '../data/config';
import type { Fx, Game, Threat } from '../sim/game';
import { crossings } from '../sim/bridge';
import { lanePoint } from '../sim/lanes';

const STONE = '#b3a995';
const STONE_HI = '#d2c9b4';
const STONE_LO = '#8a8070';
const SEAM = '#5f584b';
const RIM = '#ff7d62';
const SHADOW = 'rgba(4,12,20,0.38)';
/** The deck's width, and how far the guard posts stand off the lane. */
const DECK = 44;
const BUILD = 2.2;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};

function lab(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, col: string, size: number): void {
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(7,13,18,0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = col;
  ctx.fillText(text, x, y);
}

/** How much of the bridge shows now: how far it has rolled out (0..1) and
 *  how opaque it is (it is lifted clear at the round's end). */
export function bridgeShow(g: Game): { build: number; alpha: number } | null {
  const b = g.bridge;
  if (!b) return null;
  const alpha = b.end < 0 ? 1 : 1 - clamp01((g.t - b.end) / 1.2);
  if (alpha <= 0) return null;
  return { build: ease((g.t - b.t0) / BUILD), alpha };
}

/** The bridge's deck, piers, gatehouses and guard posts, over the water and
 *  the ships (they sail under it) and under the spans and the fire. */
export function drawBridge(ctx: CanvasRenderingContext2D, g: Game): void {
  const show = bridgeShow(g);
  if (!show || !g.bridge) return;
  const x = g.bridge.x;
  const H = 900;
  const reach = H * show.build;
  const lane = g.map.channels[0];
  const cross = crossings(g, 0, x).map((d) => ({ d, p: lanePoint(lane, d), hw: BRIDGE.reach - 8 }));
  ctx.save();
  ctx.globalAlpha = show.alpha;
  // Its shadow on land and water, a little to the south-east.
  ctx.fillStyle = SHADOW;
  ctx.fillRect(x - DECK / 2 + 12, -10, DECK, reach + 10);
  // The deck, and its water crossings: darker under the arch, see-through.
  ctx.fillStyle = STONE;
  ctx.fillRect(x - DECK / 2, -10, DECK, reach + 10);
  ctx.fillStyle = STONE_HI;
  ctx.fillRect(x - DECK / 2 + 4, -10, 5, reach + 10);
  for (let y = 6; y < reach; y += 22) {
    ctx.fillStyle = 'rgba(60,54,44,0.35)';
    ctx.fillRect(x - DECK / 2, y, DECK, 2);
  }
  // Parapets: the two low walls the length of the deck.
  ctx.fillStyle = STONE_LO;
  ctx.fillRect(x - DECK / 2, -10, 5, reach + 10);
  ctx.fillRect(x + DECK / 2 - 5, -10, 5, reach + 10);
  for (const c of cross) {
    const y0 = c.p.y - c.hw - 6;
    const y1 = c.p.y + c.hw + 6;
    if (y0 > reach) continue;
    const yy1 = Math.min(y1, reach);
    // The arch: the deck over the water is its crown, ribbed.
    ctx.fillStyle = 'rgba(30,38,44,0.42)';
    ctx.fillRect(x - DECK / 2, y0, DECK, yy1 - y0);
    ctx.strokeStyle = 'rgba(210,201,180,0.55)';
    ctx.lineWidth = 3;
    for (let k = 1; k <= 4; k++) {
      const yy = y0 + ((y1 - y0) * k) / 5;
      if (yy > reach) break;
      ctx.beginPath();
      ctx.moveTo(x - DECK / 2 + 5, yy);
      ctx.lineTo(x + DECK / 2 - 5, yy);
      ctx.stroke();
    }
    // Piers at both banks: round stone with a cutwater up and down the river.
    for (const side of [-1, 1]) {
      const py = c.p.y + side * (c.hw + 6);
      if (py > reach) continue;
      ctx.fillStyle = STONE_LO;
      ctx.beginPath();
      ctx.moveTo(x - 17, py);
      ctx.lineTo(x - 8, py - 12);
      ctx.lineTo(x + 8, py - 12);
      ctx.lineTo(x + 17, py);
      ctx.lineTo(x + 8, py + 12);
      ctx.lineTo(x - 8, py + 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = SEAM;
      ctx.lineWidth = 2;
      ctx.stroke();
      // The foam where the stream splits on it.
      ctx.strokeStyle = 'rgba(235,245,250,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, py, 24 + 2 * Math.sin(g.t * 3 + side), 0, Math.PI * 2);
      ctx.stroke();
    }
    // A guard post on each bank: a squat tower, its lamp lit when a volley leaves.
    for (const side of [-1, 1]) {
      const py = c.p.y + side * BRIDGE.post;
      if (py > reach) continue;
      const shot = g.threats.some((t) => t.kind === 'span' && !t.dead && t.span && Math.abs(t.span.d - c.d) < 8 && t.shotT !== undefined && g.t - t.shotT < 0.7);
      ctx.fillStyle = STONE_LO;
      ctx.beginPath();
      ctx.roundRect(x - 20, py - 17, 40, 34, 5);
      ctx.fill();
      ctx.strokeStyle = SEAM;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = shot ? '#ffd166' : 'rgba(255,125,98,0.85)';
      ctx.beginPath();
      ctx.arc(x, py, shot ? 9 : 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Gatehouses at the two ends, battlemented.
  for (const [gy, down] of [[34, 1], [866, -1]] as const) {
    if (down === 1 ? false : gy > reach) continue;
    ctx.fillStyle = STONE_LO;
    ctx.beginPath();
    ctx.roundRect(x - 36, gy - 30, 72, 60, 6);
    ctx.fill();
    ctx.strokeStyle = SEAM;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = STONE_HI;
    for (let k = 0; k < 4; k++) ctx.fillRect(x - 32 + k * 18, gy - 34, 11, 8);
    for (let k = 0; k < 4; k++) ctx.fillRect(x - 32 + k * 18, gy + 26, 11, 8);
    ctx.fillStyle = '#2a2622';
    ctx.beginPath();
    ctx.roundRect(x - 10, gy - 14, 20, 28, [10, 10, 2, 2]);
    ctx.fill();
  }
  // The seam at the leading edge while it rolls out.
  if (show.build < 1) {
    ctx.strokeStyle = 'rgba(255,236,170,0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - DECK / 2 - 8, reach);
    ctx.lineTo(x + DECK / 2 + 8, reach);
    ctx.stroke();
  }
  ctx.restore();
}

/** The shots a span still takes, in a pill over it (the number the player
 *  counts down, as a rig's). */
function count(ctx: CanvasRenderingContext2D, left: number, x: number, y: number, lance: boolean): void {
  const text = String(left);
  ctx.font = '900 26px system-ui, sans-serif';
  const tw = ctx.measureText(text).width;
  const w = Math.max(84, tw + 52);
  ctx.fillStyle = 'rgba(7,13,18,0.86)';
  ctx.strokeStyle = RIM;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 26, w, 40, 10);
  ctx.fill();
  ctx.stroke();
  const cx = x - w / 2 + 17;
  const cy = y - 6;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.moveTo(cx - 12, cy);
  ctx.lineTo(cx - 4, cy);
  ctx.moveTo(cx + 4, cy);
  ctx.lineTo(cx + 12, cy);
  ctx.moveTo(cx, cy - 12);
  ctx.lineTo(cx, cy - 4);
  ctx.moveTo(cx, cy + 4);
  ctx.lineTo(cx, cy + 12);
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.textAlign = 'center';
  ctx.fillText(text, x + 10, y + 5);
  // A held Charge Lance: it cuts the whole span in one.
  if (lance) lab(ctx, 'LANCE: ONE SHOT', x, y + 34, '#ffd166', 15);
}

/** A span: a stone slab across the river, dropping, standing, cracking. */
export function drawSpan(ctx: CanvasRenderingContext2D, g: Game, th: Threat): void {
  const sp = th.span;
  if (!sp) return;
  const p = clamp01(th.age / BRIDGE.drop);
  const land = ease(p);
  const hw = BRIDGE.reach;
  const T = 34;
  const full = th.maxHp ?? 6;
  const frac = Math.max(0, th.hp / full);
  const left = Math.max(0, Math.ceil(th.hp - 1e-6));
  ctx.save();
  ctx.translate(th.x, th.y);
  ctx.rotate(th.heading);
  // The drop: large and high with a far shadow, settling to the water.
  const s = 1 + (1 - land) * 0.45;
  const lift = (1 - land) * 46;
  ctx.fillStyle = `rgba(4,12,20,${0.18 + 0.2 * land})`;
  ctx.fillRect(-T + 7 + lift * 0.5, -hw + 7 + lift * 0.5, T * 2, hw * 2);
  ctx.globalAlpha = 0.35 + 0.65 * land;
  ctx.save();
  ctx.translate(-lift * 0.25, -lift * 0.25);
  ctx.scale(s, s);
  // Chains up to the deck, while it is still coming down.
  if (land < 1) {
    ctx.strokeStyle = 'rgba(40,40,46,0.8)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    for (const yy of [-hw + 10, hw - 10]) {
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(-lift * 0.9, yy - 6);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  // The slab.
  ctx.fillStyle = STONE;
  ctx.beginPath();
  ctx.roundRect(-T, -hw, T * 2, hw * 2, 6);
  ctx.fill();
  ctx.fillStyle = STONE_HI;
  ctx.fillRect(-T + 4, -hw + 4, 7, hw * 2 - 8);
  ctx.fillStyle = STONE_LO;
  ctx.fillRect(T - 8, -hw + 4, 5, hw * 2 - 8);
  // Dressed blocks: joints across it.
  ctx.strokeStyle = SEAM;
  ctx.lineWidth = 2;
  for (let k = -3; k <= 3; k++) {
    ctx.beginPath();
    ctx.moveTo(-T + 3, k * 21);
    ctx.lineTo(T - 3, k * 21);
    ctx.stroke();
  }
  // The cracks: more as the shots go in.
  ctx.strokeStyle = '#2b2620';
  ctx.lineWidth = 3;
  const cracks: [number, number, number, number][] = [
    [-T + 4, -34, 4, -20],
    [4, -20, -8, -4],
    [T - 6, 30, 2, 18],
    [2, 18, 14, 6],
    [-4, 52, -T + 6, 40],
    [10, -56, -2, -44],
  ];
  const n = Math.round((1 - frac) * cracks.length);
  ctx.beginPath();
  for (let k = 0; k < n; k++) {
    ctx.moveTo(cracks[k][0], cracks[k][1]);
    ctx.lineTo(cracks[k][2], cracks[k][3]);
  }
  ctx.stroke();
  // The red edge: this is the thing to shoot.
  ctx.strokeStyle = RIM;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(-T, -hw, T * 2, hw * 2, 6);
  ctx.stroke();
  // A hit flashes it (the telemetry's own last-hit clock is not needed: the
  // slab pales as it breaks).
  if (frac < 0.5) {
    ctx.fillStyle = `rgba(255,125,98,${0.1 + 0.12 * Math.sin(g.t * 9)})`;
    ctx.fillRect(-T, -hw, T * 2, hw * 2);
  }
  ctx.restore();
  ctx.restore();
  if (p >= 1) count(ctx, left, th.x, th.y - 88, g.slots.includes('lance') && (g.levels.lance ?? 0) > 0);
}

/** The 'spancut' effect: the slab splits across its middle, the halves slide
 *  apart and sink, stone flying, in 1.6 s. `rot` is the lane's heading. */
export function drawSpanCut(ctx: CanvasRenderingContext2D, f: Fx): void {
  const u = clamp01(f.age / f.life);
  const hw = BRIDGE.reach;
  const T = 34;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.rot ?? 0);
  // The cut: a white line through the slab's middle, gone in the first beat.
  if (u < 0.22) {
    ctx.strokeStyle = `rgba(255,248,220,${1 - u / 0.22})`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-T - 30, 0);
    ctx.lineTo(T + 30, 0);
    ctx.stroke();
  }
  // The halves: apart along the cut, tilting, sinking, fading.
  const slide = ease(u / 0.8) * 34;
  const sink = ease((u - 0.25) / 0.7);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(0, side * (hw / 2 + slide));
    ctx.rotate(side * 0.16 * ease(u / 0.7));
    ctx.scale(1 - 0.22 * sink, 1 - 0.22 * sink);
    ctx.globalAlpha = 1 - sink;
    ctx.fillStyle = STONE;
    ctx.fillRect(-T, -hw / 2, T * 2, hw);
    ctx.fillStyle = STONE_LO;
    ctx.fillRect(T - 8, -hw / 2, 5, hw);
    ctx.strokeStyle = '#2b2620';
    ctx.lineWidth = 3;
    ctx.strokeRect(-T, -hw / 2, T * 2, hw);
    ctx.restore();
  }
  // Spray and flying stone.
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + k * 0.7;
    const v = 40 + (k % 5) * 14;
    const t = u * 1.1;
    const px = Math.cos(a) * v * t * 1.3;
    const py = Math.sin(a) * v * t * 1.3 + 90 * t * t;
    ctx.globalAlpha = 1 - u;
    if (k % 2) {
      ctx.fillStyle = STONE_HI;
      ctx.fillRect(px - 4, py - 4, 8, 8);
    } else {
      ctx.fillStyle = 'rgba(235,245,250,0.9)';
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // The foam ring where it went in.
  ctx.strokeStyle = `rgba(235,245,250,${0.7 * (1 - u)})`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 30 + u * 70, 60 + u * 80, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
