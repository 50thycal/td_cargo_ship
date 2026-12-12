// The heal and ammo animations (concept round dec10, heal-weld picked; ammo
// "like the heal animation ... but make it ammo instead"), drawn over the
// field from the watch's list (mend.ts). Each is anchored to a hull: its
// position, heading, and outline (deck.ts: the cruiser's CRUISER_HULL, a
// cargo ship's plan), so a different player ship only needs its own outline.
//
// Heal (about 1.7 s): welding sparks and a white glint on each damaged spot
// while the damage that was there fades off; the hull's outline lit green;
// then a green ring pulse with a wrench and "+N" (the points mended) rising.
// The concept round found the fine sparks barely read at phone size: the
// pulse and the number carry it, sized for an 874 by 402 screen.
//
// Ammo (about 1.4 s): cyan glints run along the hull from stern to bow (the
// rounds going aboard) while the rack's new cells flash in one by one; then
// a cyan ring pulse (the rack's own colour) with a shell and "+N ROUNDS".
//
// Reduced motion: no sparks, glints or running light: one still ring that
// fades, the badge and the number.

import { CARRIER } from '../data/config';
import type { Game } from '../sim/game';
import { poly, stamp } from './art';
import { CARRIER_HITS, paintCarrierDamage, paintShipDamage, rnd, shipHitSpots } from './art3';
import { CARRIER_DECK, CRUISER_HULL, SHIP_LOOKS, carrierHits, shipHull, shipOutline, shipStage } from './deck';
import { LOOKS } from './looks';

/** The player's ship's outline (the missile cruiser's since 2026-12-11; the
 *  carrier's with the playtest build's ?hull=carrier) and the damage sprite
 *  render.ts stamps on it. */
const PLAYER_OUTLINE = LOOKS.hull === 'carrier' ? CARRIER_DECK : CRUISER_HULL;
const PLAYER_DMG = LOOKS.hull === 'carrier' ? 'carrierdmg' : 'cruiserdmg';
import { mendLabel, type Mend } from './mend';

const TAU = Math.PI * 2;
const HEAL = '94,224,138';
const HEAL_TEXT = '#7dffa8';
const AMMO = '127,233,255';
const AMMO_TEXT = '#c4f7ff';
const INK = 'rgba(4,16,20,0.9)';

let still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Reduced motion on or off (the player's setting; screenshots of both). */
export function setMendStill(on: boolean): void {
  still = on;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v: number) => {
  const u = clamp01(v);
  return u * u * (3 - 2 * u);
};

interface Anchor {
  x: number;
  y: number;
  heading: number;
  /** Half length and beam (world units), and the outline in its own units
   *  scaled by (sx, sy). */
  L: number;
  B: number;
  outline: readonly number[];
  sx: number;
  sy: number;
  /** The damaged spots in world space. */
  spots: { x: number; y: number }[];
  /** Size of the effect against the carrier's. */
  big: number;
  /** The hull now (to tell the damage it had from the damage it has). */
  hp: number;
}

function anchor(g: Game, m: Mend): Anchor {
  if (m.on === 'c') {
    const { x, y } = g.map.carrier;
    const sx = CARRIER.halfLength / 86;
    const sy = CARRIER.halfBeam / 22;
    const n = Math.max(2, carrierHits(m.from, m.max, CARRIER_HITS.length));
    const spots = CARRIER_HITS.slice(0, n).map((h) => ({ x: x + h.x * sx, y: y + h.y * sy }));
    return { x, y, heading: 0, L: CARRIER.halfLength, B: CARRIER.halfBeam, outline: PLAYER_OUTLINE, sx, sy, spots, big: 1, hp: g.carrierHp };
  }
  const s = g.ships.find((o) => o.id === m.id);
  if (s) {
    m.x = s.x;
    m.y = s.y;
    m.heading = s.heading;
  }
  const { L, B } = shipHull(m.vip);
  const ch = Math.cos(m.heading);
  const sh = Math.sin(m.heading);
  const n = Math.max(1, shipStage(m.from, m.max));
  const spots = shipHitSpots(L, B, m.id % SHIP_LOOKS)
    .slice(0, n)
    .map((p) => ({ x: m.x + p.x * ch - p.y * sh, y: m.y + p.x * sh + p.y * ch }));
  return { x: m.x, y: m.y, heading: m.heading, L, B, outline: shipOutline(L, B), sx: 1, sy: 1, spots, big: m.vip ? 0.95 : 0.8, hp: s ? s.hp : m.to };
}

export function drawMends(ctx: CanvasRenderingContext2D, g: Game, list: readonly Mend[]): void {
  for (const m of list) {
    const a = anchor(g, m);
    const k = clamp01(m.age / m.life);
    ctx.save();
    if (m.kind === 'heal') drawHeal(ctx, g, m, a, k);
    else drawAmmo(ctx, g, m, a, k);
    ctx.restore();
  }
}

// --- Heal ---------------------------------------------------------------------

function drawHeal(ctx: CanvasRenderingContext2D, g: Game, m: Mend, a: Anchor, k: number): void {
  if (!still) {
    // The damage it had, fading off as the welds close it.
    const fade = 1 - ease(k / 0.6);
    if (fade > 0) oldDamage(ctx, m, a, fade);
    // Welding: a hot spot, sparks and a white glint on each hit.
    if (k < 0.62) {
      const t = m.age;
      const on = clamp01(k / 0.05) * clamp01((0.62 - k) / 0.08);
      a.spots.forEach((p, i) => {
        const seed = i * 3 + m.id;
        ctx.globalAlpha = on;
        glow(ctx, p.x, p.y, 9 * a.big + 3, '255,226,150', 0.8);
        sparks(ctx, p.x, p.y, t + i * 0.23, seed, 22 * a.big, 12);
        const gl = (t * 2.6 + i * 0.37) % 1;
        if (gl < 0.45) glint(ctx, p.x + 2, p.y - 2, 11 * a.big * Math.sin((gl / 0.45) * Math.PI));
        ctx.globalAlpha = 1;
      });
    }
    // The hull's outline lit green as it comes good.
    const lit = clamp01((k - 0.4) / 0.12) * (1 - clamp01((k - 0.62) / 0.38));
    if (lit > 0) hullLine(ctx, a, HEAL, lit);
  }
  pulse(ctx, g, m, a, (k - 0.4) / 0.6, HEAL, HEAL_TEXT, (x, y, s) => wrench(ctx, x, y, s, -0.7));
}

/** The damage stamp the hull had before the mend, over the one it has now,
 *  at `alpha`: only where it had more (the same sprites render.ts draws). */
function oldDamage(ctx: CanvasRenderingContext2D, m: Mend, a: Anchor, alpha: number): void {
  if (m.on === 'c') {
    const was = carrierHits(m.from, m.max, CARRIER_HITS.length);
    if (was <= carrierHits(a.hp, m.max, CARRIER_HITS.length)) return;
    const L = a.L;
    const B = a.B;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(a.x, a.y);
    stamp(ctx, `${PLAYER_DMG}:${was}`, 2 * L + 20, 2 * B + 6, L + 6, B + 3, (c) => {
      c.scale(a.sx, a.sy);
      paintCarrierDamage(c, was, (p) => poly(p, PLAYER_OUTLINE));
    });
    ctx.restore();
    return;
  }
  const was = shipStage(m.from, m.max);
  if (was <= shipStage(a.hp, m.max)) return;
  const { L, B } = a;
  const seed = m.id % SHIP_LOOKS;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(a.x, a.y);
  ctx.rotate(a.heading);
  stamp(ctx, `shipdmg:${m.vip ? 1 : 0}:${seed}:${was}`, 2 * L + 8, 2 * B + 8, L + 4, B + 4, (c) => paintShipDamage(c, L, B, was, seed));
  ctx.restore();
}

// --- Ammo ---------------------------------------------------------------------

function drawAmmo(ctx: CanvasRenderingContext2D, g: Game, m: Mend, a: Anchor, k: number): void {
  if (!still) {
    // Light running along both sides, stern to bow: the rounds going aboard.
    if (k < 0.62) {
      const on = clamp01(k / 0.06) * clamp01((0.62 - k) / 0.1);
      hullLine(ctx, a, AMMO, 0.35 * on);
      const pts = outlineWorld(a);
      for (let i = 0; i < 3; i++) {
        const u = ((k / 0.62) * 1.6 + i / 3) % 1;
        for (const side of [0, 1]) {
          const p = alongSide(pts, a, u, side);
          ctx.globalAlpha = on;
          glow(ctx, p.x, p.y, 10 * a.big, AMMO, 0.9);
          glint(ctx, p.x, p.y, 8 * a.big);
          ctx.globalAlpha = 1;
        }
      }
    }
    if (m.on === 'c') rackFlash(ctx, g, m, a, k);
  }
  pulse(ctx, g, m, a, (k - 0.3) / 0.7, AMMO, AMMO_TEXT, (x, y, s) => shell(ctx, x, y, s, -0.7), 'ROUNDS');
}

/** The carrier's rack (render.ts drawRack: cells 9 wide, 4 apart, 14 high,
 *  its foot 8 over the deck): the cells that came back flash in, one after
 *  another. */
function rackFlash(ctx: CanvasRenderingContext2D, g: Game, m: Mend, a: Anchor, k: number): void {
  const rack = g.stats.rack;
  const w = 9;
  const gap = 4;
  const total = rack * w + (rack - 1) * gap;
  const y = a.y - a.B - 8;
  const first = Math.max(0, Math.floor(m.from));
  const last = Math.min(rack, Math.ceil(m.to));
  const n = Math.max(1, last - first);
  for (let i = first; i < last; i++) {
    const at = 0.06 + (0.4 * (i - first)) / n;
    const u = (k - at) / 0.22;
    if (u < 0 || u > 1) continue;
    const rx = a.x - total / 2 + i * (w + gap);
    ctx.fillStyle = `rgba(255,255,255,${(0.9 * (1 - u)).toFixed(3)})`;
    ctx.fillRect(rx - 1, y - 15, w + 2, 16);
    glow(ctx, rx + w / 2, y - 7, 14, AMMO, 0.7 * (1 - u));
  }
}

/** The outline in world space. */
function outlineWorld(a: Anchor): { x: number; y: number }[] {
  const ch = Math.cos(a.heading);
  const sh = Math.sin(a.heading);
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < a.outline.length; i += 2) {
    const lx = a.outline[i] * a.sx;
    const ly = a.outline[i + 1] * a.sy;
    out.push({ x: a.x + lx * ch - ly * sh, y: a.y + lx * sh + ly * ch });
  }
  return out;
}

/** A point `u` (0 stern, 1 bow) along one side of the hull (0 port, 1
 *  starboard): the outline's points on that side, by their length. */
function alongSide(pts: { x: number; y: number }[], a: Anchor, u: number, side: number): { x: number; y: number } {
  // Port is the outline's points with y < 0 in the hull's frame, starboard
  // y >= 0; each side runs stern to bow by its x.
  const ch = Math.cos(a.heading);
  const sh = Math.sin(a.heading);
  const local = pts.map((p) => ({ p, lx: (p.x - a.x) * ch + (p.y - a.y) * sh, ly: -(p.x - a.x) * sh + (p.y - a.y) * ch }));
  const run = local.filter((q) => (side ? q.ly >= 0 : q.ly < 0)).sort((q, r) => q.lx - r.lx);
  if (run.length < 2) return { x: a.x, y: a.y };
  const lens = [0];
  for (let i = 1; i < run.length; i++) lens.push(lens[i - 1] + Math.hypot(run[i].p.x - run[i - 1].p.x, run[i].p.y - run[i - 1].p.y));
  const d = u * lens[lens.length - 1];
  let i = 1;
  while (i < run.length - 1 && lens[i] < d) i++;
  const seg = lens[i] - lens[i - 1] || 1;
  const f = clamp01((d - lens[i - 1]) / seg);
  return { x: run[i - 1].p.x + (run[i].p.x - run[i - 1].p.x) * f, y: run[i - 1].p.y + (run[i].p.y - run[i - 1].p.y) * f };
}

// --- Shared -------------------------------------------------------------------

function hullLine(ctx: CanvasRenderingContext2D, a: Anchor, rgb: string, alpha: number): void {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.heading);
  ctx.scale(a.sx, a.sy);
  ctx.beginPath();
  poly(ctx, a.outline);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = `rgba(${rgb},${(0.35 * alpha).toFixed(3)})`;
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = `rgba(${rgb},${(0.95 * alpha).toFixed(3)})`;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

/** The ring that opens out off the hull, its badge and "+N" rising over it
 *  (`k` 0..1; nothing outside). Sized to read on a phone: the number is
 *  about 18 px tall on an 874 px wide screen. */
function pulse(
  ctx: CanvasRenderingContext2D,
  g: Game,
  m: Mend,
  a: Anchor,
  k: number,
  rgb: string,
  text: string,
  badge: (x: number, y: number, s: number) => void,
  unit?: string,
): void {
  if (k < 0 || k > 1) return;
  const f = 1 - k;
  const r = (a.L + 12) * (m.on === 'c' ? 1 : 1.15);
  const rr = still ? r * 0.95 : r * (0.5 + k * 0.75);
  ctx.strokeStyle = `rgba(${rgb},${(0.95 * f).toFixed(3)})`;
  ctx.lineWidth = still ? 4 : 5 * f + 1.5;
  ctx.beginPath();
  ctx.arc(a.x, a.y, rr, 0, TAU);
  ctx.stroke();
  glow(ctx, a.x, a.y, r * 1.1, rgb, 0.3 * f);
  // The badge and the number over the hull (over the carrier's rack).
  const up = still ? 0 : ease(Math.min(1, k * 1.6)) * 16;
  const size = m.on === 'c' ? 36 : m.vip ? 32 : 30;
  const top = m.on === 'c' ? a.y - a.B - 50 : a.y - Math.max(a.B, 10) - 28;
  // A unit under the number (ROUNDS) lifts it clear of the rack.
  const ly = top - up - (unit ? size * 0.4 : 0);
  ctx.save();
  ctx.globalAlpha = Math.min(1, f * 2.5);
  const label = mendLabel(m.n);
  ctx.font = `900 ${size}px Inter, system-ui, sans-serif`;
  const tw = ctx.measureText(label).width;
  const bs = size * 0.95;
  const x0 = a.x - (tw + bs * 0.9) / 2;
  badge(x0 + bs * 0.35, ly, bs);
  // A "+N" the sim already floats here (Lifeboats' "+2 HULL") is not doubled.
  const said = g.fx.some((o) => o.kind === 'text' && o.text?.startsWith('+') && Math.abs(o.x - a.x) < 90 && Math.abs(o.y - ly) < 60);
  if (!said) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    const tx = x0 + bs * 0.9;
    ctx.strokeText(label, tx, ly);
    ctx.fillStyle = text;
    ctx.fillText(label, tx, ly);
    if (unit) {
      ctx.font = `800 ${Math.round(size * 0.46)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeText(unit, a.x, ly + size * 0.72);
      ctx.fillText(unit, a.x, ly + size * 0.72);
    }
  }
  ctx.restore();
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, a: number): void {
  if (a <= 0 || r <= 0) return;
  const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${rgb},${a.toFixed(3)})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** Welding sparks spraying up and falling off a point (`t` seconds). */
function sparks(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, seed: number, r: number, n: number): void {
  const base = ctx.globalAlpha;
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < n; i++) {
    const life = (t * 2.2 + rnd(i, seed)) % 1;
    const ang = -Math.PI / 2 + (rnd(i, seed + 1) - 0.5) * 2.6;
    const d = life * r * (0.6 + rnd(i, seed + 2));
    const px = x + Math.cos(ang) * d;
    const py = y + Math.sin(ang) * d + life * life * r * 0.6;
    ctx.strokeStyle = i % 3 ? '#ffd27a' : '#fff6d8';
    ctx.globalAlpha = base * (1 - life);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - Math.cos(ang) * 4, py - Math.sin(ang) * 4);
    ctx.stroke();
  }
  ctx.globalAlpha = base;
  ctx.lineCap = 'butt';
}

/** A four-point star of light. */
function glint(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  if (s <= 0.5) return;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x - s, y);
  ctx.lineTo(x - s * 0.18, y - s * 0.18);
  ctx.lineTo(x, y - s);
  ctx.lineTo(x + s * 0.18, y - s * 0.18);
  ctx.lineTo(x + s, y);
  ctx.lineTo(x + s * 0.18, y + s * 0.18);
  ctx.lineTo(x, y + s);
  ctx.lineTo(x - s * 0.18, y + s * 0.18);
  ctx.closePath();
  ctx.fill();
}

/** The repair badge: a wrench `s` long. */
function wrench(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, ang: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = '#5ee08a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = s * 0.09;
  ctx.beginPath();
  ctx.roundRect(-s * 0.5, -s * 0.1, s * 0.75, s * 0.2, s * 0.05);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(s * 0.33, 0, s * 0.22, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.fillRect(s * 0.33, -s * 0.08, s * 0.26, s * 0.16);
  ctx.restore();
}

/** The ammo badge: a brass shell with a grey tip, `s` long. */
function shell(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, ang: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.strokeStyle = INK;
  ctx.lineWidth = s * 0.08;
  ctx.fillStyle = '#e0b04a';
  ctx.beginPath();
  ctx.roundRect(-s * 0.45, -s * 0.15, s * 0.6, s * 0.3, s * 0.03);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#9aa7b3';
  ctx.beginPath();
  ctx.moveTo(s * 0.15, -s * 0.15);
  ctx.quadraticCurveTo(s * 0.45, -s * 0.12, s * 0.5, 0);
  ctx.quadraticCurveTo(s * 0.45, s * 0.12, s * 0.15, s * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = `rgb(${AMMO})`;
  ctx.fillRect(-s * 0.36, -s * 0.15, s * 0.07, s * 0.3);
  ctx.restore();
}
