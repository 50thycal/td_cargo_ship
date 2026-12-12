// Pack ice (log v104, 2026-12-11; the player on the chapter 3 backdrop:
// "if there is ice on the water ... a mine or a submarine should be pushed
// around and then stay there"). On the pack-ice maps of chapter 3 (Sowers'
// Reach, the Rig Field, the Lantern, the Dreadnought) floes drift slowly
// east along both shores, outside the shipping lanes. A mine or a torpedo
// sub that meets one is shoved aside: it slides round the floe's edge, or is
// carried along in front of it, and stays wherever the ice leaves it.
//
// The field is fixed by the map (no dice): each floe's row, size, shape and
// pace come from the map's id, and where it is at any moment from the clock
// alone, so the sim, a replay and the renderer all see the same ice. A floe
// only counts (and only shows) where its row is open water: away from the
// lanes, the land, the carrier, the frigate and anything built in the sea.

import { VIEW } from '../data/config';
import type { MapDef, Point } from '../data/mapTypes';
import { laneSamples } from './lanes';

/** The pack-ice maps. The Battery is a fjord: no drift ice there. */
export const ICE_MAPS: ReadonlySet<string> = new Set(['sowers', 'rigs', 'lantern', 'dreadnought']);

export const ICE = {
  /** Floes tried per map (those that fall on land or far out are dropped), and the most kept. */
  tries: 2400,
  most: 420,
  /** How far from the coast floes form, px. */
  band: 160,
  /** Floe radius, px: min + up to `spread`; inshore ones `inshore`× bigger. */
  minRad: 5,
  spread: 14,
  inshore: 1.4,
  /** Drift east, px/s: `pace` × (base + distance from the coast / `fall`). */
  pace: 3,
  base: 0.3,
  fall: 400,
  /** The floe's hard edge, as a share of its drawn radius (its outline is ragged). */
  core: 0.85,
  /** Clear water kept round the lanes, the carrier, the frigate and sea bases, px. */
  laneGap: 4,
  carrierGap: 140,
  frigateGap: 80,
  baseGap: 60,
  /** A mine's and a torpedo sub's own size against the ice, px. */
  minePad: 6,
  subPad: 14,
  /** The open-water mask's cell, px. */
  cell: 8,
} as const;

export interface Floe {
  x0: number;
  y: number;
  rad: number;
  /** Drift east, px/s. */
  v: number;
  /** Outline: per vertex angle and radius share (drawn squashed to 0.8 tall). */
  shape: { a: number; k: number }[];
  /** Per mask cell along the row: cells to the nearest closed one (0: closed). */
  open: Uint8Array;
}

const WRAP = VIEW.width + 80;

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (const c of s) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function inPoly(x: number, y: number, pts: Point[]): boolean {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

const onBorder = (p: Point): boolean => p.x <= 2 || p.x >= VIEW.width - 2 || p.y <= 2 || p.y >= VIEW.height - 2;

/** A map's coastline: its landmasses' edges that are not the screen's. */
function coast(map: MapDef): [Point, Point][] {
  const out: [Point, Point][] = [];
  for (const l of map.land) {
    const pts = l.points;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (onBorder(a) && onBorder(b)) continue;
      out.push([a, b]);
    }
  }
  return out;
}

function segDist(x: number, y: number, segs: [Point, Point][]): number {
  let best = Infinity;
  for (const [a, b] of segs) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / L));
    best = Math.min(best, Math.hypot(a.x + dx * t - x, a.y + dy * t - y));
  }
  return best;
}

const fields = new WeakMap<MapDef, Floe[]>();

/** The map's pack ice (none off the pack-ice maps). */
export function iceField(map: MapDef): Floe[] {
  const hit = fields.get(map);
  if (hit) return hit;
  const out: Floe[] = [];
  fields.set(map, out);
  if (!ICE_MAPS.has(map.id)) return out;
  const r = rng(hashStr(map.id + 'floe'));
  const segs = coast(map);
  const lanes = map.channels.flatMap((ch) => laneSamples(ch, 30).map(({ p, hw }) => ({ x: p.x, y: p.y, hw })));
  const onLand = (x: number, y: number): boolean => map.land.some((l) => inPoly(x, y, l.points));
  const keepOut: { x: number; y: number; r: number }[] = [
    { ...map.carrier, r: ICE.carrierGap },
    { ...map.frigate, r: ICE.frigateGap },
    ...map.bases.filter((b) => !onLand(b.x, b.y)).map((b) => ({ x: b.x, y: b.y, r: ICE.baseGap })),
  ];
  // Clear water on a grid: how far each cell is from a lane's edge, the
  // carrier, the frigate or a sea base (0 on land).
  const cell = ICE.cell;
  const cells = Math.ceil(WRAP / cell);
  const rows = Math.ceil(VIEW.height / cell) + 1;
  const clear = new Float32Array(cells * rows);
  for (let j = 0; j < rows; j++) {
    for (let c = 0; c < cells; c++) {
      const x = c * cell - 40;
      const y = j * cell;
      let best = onLand(x, y) ? 0 : Infinity;
      for (const q of lanes) if (best > 0) best = Math.min(best, Math.hypot(q.x - x, q.y - y) - q.hw - ICE.laneGap);
      for (const q of keepOut) best = Math.min(best, Math.hypot(q.x - x, q.y - y) - q.r);
      clear[j * cells + c] = best;
    }
  }
  for (let k = 0; k < ICE.tries && out.length < ICE.most; k++) {
    const x0 = r() * VIEW.width;
    const y = r() * VIEW.height;
    if (onLand(x0, y)) continue;
    const d = segDist(x0, y, segs);
    if (d > ICE.band) continue;
    const rad = (ICE.minRad + r() * ICE.spread) * (d < 40 ? ICE.inshore : 1);
    const n = 6 + Math.floor(r() * 4);
    const shape: { a: number; k: number }[] = [];
    for (let i = 0; i < n; i++) shape.push({ a: (i / n) * Math.PI * 2 + r() * 0.4, k: 0.6 + r() * 0.5 });
    // Where along its row this floe is in open water.
    const row = Math.min(rows - 1, Math.round(y / cell)) * cells;
    const closed = new Uint8Array(cells);
    for (let c = 0; c < cells; c++) closed[c] = clear[row + c] < rad ? 1 : 0;
    const open = new Uint8Array(cells);
    let run = 0;
    for (let c = 0; c < cells; c++) open[c] = run = closed[c] ? 0 : Math.min(255, run + 1);
    run = 0;
    for (let c = cells - 1; c >= 0; c--) open[c] = Math.min(open[c], (run = closed[c] ? 0 : Math.min(255, run + 1)));
    if (!open.some((v) => v > 0)) continue;
    out.push({ x0, y, rad, v: ICE.pace * (ICE.base + d / ICE.fall), shape, open });
  }
  return out;
}

/** Where a floe is at time `t` (s), wrapping off the east edge to the west. */
export function floeX(f: Floe, t: number): number {
  return ((((f.x0 + f.v * t + 40) % WRAP) + WRAP) % WRAP) - 40;
}

/** How open the water is under a floe at `x`: 0 (no floe there) up to 1. */
export function floeOpen(f: Floe, x: number): number {
  const c = Math.max(0, Math.min(f.open.length - 1, Math.round((x + 40) / ICE.cell)));
  return Math.min(1, f.open[c] / 3);
}

/** Shove a mine or a torpedo sub out of the floe it is inside: to the
 *  floe's edge, straight out from its middle, so it is carried in front of
 *  the ice and stays where it is left. `slide` (a mine's drift this step)
 *  carries it round the edge; `free` says where it may be put (never on
 *  land). Between two floes it slips through the crack. */
export function pushByIce(
  map: MapDef,
  t: number,
  p: { x: number; y: number },
  pad: number,
  slide?: { x: number; y: number },
  free: (x: number, y: number) => boolean = () => true,
): void {
  // The floe it is in. Where two floes meet it slips through the crack
  // between them (pushed by both it would only be wedged there).
  let hit: { f: Floe; x: number; d: number; dx: number; dy: number; reach: number } | null = null;
  for (const f of iceField(map)) {
    const reach = f.rad * ICE.core + pad;
    if (Math.abs(f.y - p.y) >= reach) continue;
    const x = floeX(f, t);
    const dx = p.x - x;
    const dy = p.y - f.y;
    const d = Math.hypot(dx, dy);
    if (d >= reach || floeOpen(f, x) <= 0) continue;
    if (hit) return;
    hit = { f, x, d, dx, dy, reach };
  }
  if (hit) {
    const { f, x, d, dx, dy, reach } = hit;
    // Dead centre: out to the east, the way the ice is going.
    let a = d > 1e-6 ? Math.atan2(dy, dx) : 0;
    // Whatever the drift carried into the ice it now carries round the edge
    // (east where it meets the floe head on), so nothing sits jammed on a floe.
    if (slide) {
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      const into = -(slide.x * ux + slide.y * uy);
      if (into > 0) {
        const along = -slide.x * uy + slide.y * ux;
        const dir = Math.abs(along) > 1e-9 ? Math.sign(along) : -uy >= 0 ? 1 : -1;
        a += (dir * into) / reach;
      }
    }
    const nx = x + Math.cos(a) * reach;
    const ny = f.y + Math.sin(a) * reach;
    // Never onto land, or where a sub's hull would not fit.
    if (!free(nx, ny)) return;
    p.x = nx;
    p.y = ny;
  }
}
