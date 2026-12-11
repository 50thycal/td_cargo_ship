// Log v104 (2026-12-11, the player on the chapter backdrops: "the roads
// ... they're just like straight lines ... we're going for more of a
// realistic look"): every truck road bends a little, the way a road follows
// the ground. A runner's path is resampled and swings gently along its
// length; a pop-up's straight run from its bunker to the shore becomes a
// shallow S (`via`). Both ends stay exactly where they were (the bend fades
// to nothing at each end), so tunnel mouths, shore stops and every road's
// index are unchanged. Deterministic from the map's id: no dice are drawn.

import { VIEW } from '../data/config';
import type { MapDef, Point } from '../data/mapTypes';

function inPoly(x: number, y: number, pts: Point[]): boolean {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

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

/** A road bent along its normal by a slow wave (`amp` px, `wave` px long)
 *  that fades in and out over `taper` px at the two ends; resampled every
 *  `step` px. Where the bent point fails `ok` (off the ground, or too near
 *  a launch pad) the road keeps its straight line at that point. */
export function meander(pts: Point[], seed: number, amp: number, wave: number, step: number, taper: number, ok: (p: Point) => boolean = () => true): Point[] {
  const r = rng(seed);
  const ph = r() * 6.283;
  const seg: number[] = [];
  let L = 0;
  for (let k = 1; k < pts.length; k++) {
    const d = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y);
    seg.push(d);
    L += d;
  }
  if (L < 1) return pts.slice();
  const at = (s: number): Point => {
    let left = s;
    for (let k = 1; k < pts.length; k++) {
      const d = seg[k - 1];
      if (left <= d || k === pts.length - 1) {
        const u = d > 0 ? Math.min(1, left / d) : 0;
        const a = pts[k - 1];
        const b = pts[k];
        return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
      }
      left -= d;
    }
    return pts[pts.length - 1];
  };
  const n = Math.max(2, Math.round(L / step));
  const out: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const s = (L * i) / n;
    const p = at(s);
    const q = at(Math.min(L, s + 4));
    const o = at(Math.max(0, s - 4));
    let tx = q.x - o.x;
    let ty = q.y - o.y;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    const e = Math.min(1, Math.min(s, L - s) / taper);
    const fade = e * e * (3 - 2 * e);
    const off = amp * fade * Math.sin((6.283 * s) / wave + ph);
    const bent = { x: p.x - ty * off, y: p.y + tx * off };
    out.push(ok(bent) ? bent : p);
  }
  // The ends exactly as authored (the fade leaves them there up to rounding).
  out[0] = { ...pts[0] };
  out[out.length - 1] = { ...pts[pts.length - 1] };
  return out;
}

const shaped = new WeakMap<MapDef, MapDef>();

/** The map with its roads bent (log v104). The same object for the same
 *  map, so a cached layer keyed on it stays valid for the run. */
export function naturalRoads(map: MapDef): MapDef {
  const hit = shaped.get(map);
  if (hit) return hit;
  const id = hashStr(map.id + 'road');
  // A bend stays on the ground and clear of the launch pads.
  const ok = (p: Point): boolean =>
    (p.x <= 0 || p.x >= VIEW.width || p.y <= 0 || p.y >= VIEW.height || map.land.some((l) => inPoly(p.x, p.y, l.points))) &&
    map.bases.every((b) => Math.hypot(b.x - p.x, b.y - p.y) > ROAD_BEND.padGap);
  const runners = map.roads.runners.map((p, k) => meander(p, id + k, ROAD_BEND.runner.amp, ROAD_BEND.runner.wave, ROAD_BEND.runner.step, ROAD_BEND.runner.taper, ok));
  const popups = map.roads.popups.map((p, k) => {
    const L = Math.hypot(p.to.x - p.from.x, p.to.y - p.from.y);
    const B = ROAD_BEND.popup;
    return { from: p.from, to: p.to, via: meander([p.from, p.to], id + 50 + k, Math.min(B.amp, L * B.ampShare), Math.max(B.wave, L * B.waveShare), B.step, B.taper, ok) };
  });
  const out: MapDef = { ...map, roads: { runners, popups } };
  shaped.set(map, out);
  return out;
}

/** How far the roads bend (log v104), px. A runner swings gently over a
 *  long wave; a pop-up makes one shallow S between its bunker and the shore. */
export const ROAD_BEND = {
  runner: { amp: 9, wave: 360, step: 20, taper: 120 },
  popup: { amp: 24, ampShare: 0.08, wave: 170, waveShare: 0.8, step: 14, taper: 50 },
  /** A bend comes no nearer a launch pad than this, px. */
  padGap: 50,
} as const;

/** A pop-up road's driven path: its bends (log v104), or the straight run. */
export function popupPath(road: { from: Point; to: Point; via?: Point[] }): Point[] {
  return road.via ?? [road.from, road.to];
}
