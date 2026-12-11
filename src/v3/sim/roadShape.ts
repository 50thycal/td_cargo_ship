// Log v104 (2026-12-11, the player on the chapter backdrops: "the roads
// ... they're just like straight lines ... we're going for more of a
// realistic look"): a pop-up road, the straight spur from its bunker to the
// shore, becomes a shallow S (`via`), as a road that follows the ground. The
// shore roads (runners) already wind round the land and keep their line, and
// a pop-up runs straight near one, so every crossing stays square. Both ends
// stay exactly where they were (the bend fades to nothing at each end), so
// tunnel mouths, shore stops and every road's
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

/** Distance from p to segment ab. */
function segDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const L = dx * dx + dy * dy;
  const u = L ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
  return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
}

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
  // The shore roads already wind round the land and the pads, and keep their
  // line; a pop-up (a straight spur to the shore) bends, but runs straight
  // within ROAD_BEND.crossGap of a shore road, so a crossing stays square.
  const runnerSegs = map.roads.runners.flatMap((r) => r.slice(1).map((q, i) => [r[i], q] as const));
  const awayRunners = (p: Point): boolean => runnerSegs.every(([a, b]) => segDist(p, a, b) > ROAD_BEND.crossGap);
  const runners = map.roads.runners;
  const popups = map.roads.popups.map((p, k) => {
    const L = Math.hypot(p.to.x - p.from.x, p.to.y - p.from.y);
    const B = ROAD_BEND.popup;
    return { from: p.from, to: p.to, via: meander([p.from, p.to], id + 50 + k, Math.min(B.amp, L * B.ampShare), Math.max(B.wave, L * B.waveShare), B.step, B.taper, (q) => ok(q) && awayRunners(q)) };
  });
  const out: MapDef = { ...map, roads: { runners, popups } };
  shaped.set(map, out);
  return out;
}

/** How far the pop-up roads bend (log v104), px: one shallow S between the
 *  bunker and the shore. */
export const ROAD_BEND = {
  popup: { amp: 24, ampShare: 0.08, wave: 170, waveShare: 0.8, step: 14, taper: 50 },
  /** A bend comes no nearer a launch pad than this, px. */
  padGap: 50,
  /** Within this of a shore road a pop-up runs straight, px. */
  crossGap: 60,
} as const;

/** The roads a game's trucks drive: bent from log v104 (naturalRoads), the
 *  map's straight ones before, so an older log replays on the roads it had. */
export function roadsOf(g: { map: MapDef; logV?: number }): MapDef['roads'] {
  return (g.logV ?? Infinity) >= 104 ? naturalRoads(g.map).roads : g.map.roads;
}

/** A pop-up road's driven path: its bends (log v104), or the straight run. */
export function popupPath(road: { from: Point; to: Point; via?: Point[] }): Point[] {
  return road.via ?? [road.from, road.to];
}
