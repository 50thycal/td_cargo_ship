// Chapter backdrops (dec11 round): procedural ground and still sea for each
// chapter, drawn in world units (VIEW, 1600×900) from the map's own landmass
// polygons, so one theme covers every map of a chapter with no image files.
// Ported from the concept kit (swc/backdrops.js) with every number, colour
// and drawing step kept, so a map paints exactly as it did there. Everything
// here is static: the caller paints it once per map into a cached layer. The
// moving parts (wave lines, drifting pack ice) are drawn by the game per
// frame, not here.

import { VIEW } from '../data/config';
import { type Landmass, type MapDef, type Point } from '../data/maps';
import { laneSamples } from '../sim/lanes';

/** Makes an offscreen canvas (document.createElement in a browser). */
type Mk = (w: number, h: number) => HTMLCanvasElement;

export type BackdropId = 'c1-port' | 'c2-isles' | 'c3-pack' | 'c3-fjord' | 'c4-yards';

export interface RoadStyle {
  surface: string;
  shoulder: string;
  cut?: string;
  bank?: string;
  rut?: string;
  edge?: string;
}

type Ctx = CanvasRenderingContext2D;
type Rng = () => number;
type RGB = [number, number, number];
type Seg = [Point, Point];
interface Box { x0: number; y0: number; x1: number; y1: number }
interface Spot { x: number; y: number; d: number }

const W: number = VIEW.width;
const H: number = VIEW.height;

// ---------------------------------------------------------------- helpers

/** A seeded random stream in [0, 1) (mulberry32). */
function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a of a string, as an unsigned 32-bit seed. */
function hashStr(s: string): number {
  let h = 2166136261;
  for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function path(ctx: Ctx, pts: Point[]): void {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
}

/** Whether (x, y) is inside the polygon (even-odd). */
function inPoly(x: number, y: number, pts: Point[]): boolean {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

function bbox(pts: Point[]): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  return { x0: Math.max(x0, -40), y0: Math.max(y0, -40), x1: Math.min(x1, W + 40), y1: Math.min(y1, H + 40) };
}

/** The coast segments of a landmass: its edges that are not the screen's. */
function coastSegs(pts: Point[]): Seg[] {
  const s: Seg[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const both = (f: (p: Point) => boolean): boolean => f(a) && f(b);
    if (both((p) => p.x <= 2) || both((p) => p.x >= W - 2) || both((p) => p.y <= 2) || both((p) => p.y >= H - 2)) continue;
    s.push([a, b]);
  }
  return s;
}

/** Distance from (x, y) to the nearest of the segments. */
function distSegs(x: number, y: number, segs: Seg[]): number {
  let d = Infinity;
  for (const [a, b] of segs) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const L = dx * dx + dy * dy || 1;
    let t = ((x - a.x) * dx + (y - a.y) * dy) / L;
    t = Math.max(0, Math.min(1, t));
    const ex = a.x + t * dx - x, ey = a.y + t * dy - y;
    d = Math.min(d, ex * ex + ey * ey);
  }
  return Math.sqrt(d);
}

/** Points inside a landmass, each with its distance to the coast. */
function scatter(land: Landmass, n: number, r: Rng, minD = 0, maxD = Infinity): Spot[] {
  const b = bbox(land.points), segs = coastSegs(land.points), out: Spot[] = [];
  let tries = 0;
  while (out.length < n && tries++ < n * 30) {
    const x = b.x0 + r() * (b.x1 - b.x0), y = b.y0 + r() * (b.y1 - b.y0);
    if (!inPoly(x, y, land.points)) continue;
    const d = segs.length ? distSegs(x, y, segs) : 999;
    if (d < minD || d > maxD) continue;
    out.push({ x, y, d });
  }
  return out;
}

/** Sea points (not on any land), with distance to the nearest coast. */
function seaScatter(map: MapDef, n: number, r: Rng, minD = 0, maxD = Infinity): Spot[] {
  const segs = map.land.flatMap((l) => coastSegs(l.points)), out: Spot[] = [];
  let tries = 0;
  while (out.length < n && tries++ < n * 40) {
    const x = r() * W, y = r() * H;
    if (map.land.some((l) => inPoly(x, y, l.points))) continue;
    const d = segs.length ? distSegs(x, y, segs) : 999;
    if (d < minD || d > maxD) continue;
    out.push({ x, y, d });
  }
  return out;
}

interface LaneDot { x: number; y: number; hw: number }
const laneCache = new WeakMap<MapDef, LaneDot[]>();

/** Whether (x, y) is within `pad` of a shipping lane: sea decoration keeps
 *  off the lanes so it never reads as a hull. */
function lanesNear(map: MapDef, x: number, y: number, pad: number): boolean {
  let dots = laneCache.get(map);
  if (!dots) {
    dots = map.channels.flatMap((ch) => laneSamples(ch, 60).map(({ p, hw }) => ({ x: p.x, y: p.y, hw })));
    laneCache.set(map, dots);
  }
  return dots.some((q) => Math.hypot(q.x - x, q.y - y) < q.hw + pad);
}

interface Masks { d: HTMLCanvasElement; l: HTMLCanvasElement }
type NoiseEntry = { kind: 'tile'; c: HTMLCanvasElement } | { kind: 'masks'; m: Masks };
/** Noise tiles and mottle masks, made once per key. */
const noiseCache = new Map<string, NoiseEntry>();

/** A tile of smooth value noise (grey, 0..255) for texture passes. */
function noiseTile(mk: Mk, seed: number, size = 256, cell = 32, oct = 3): HTMLCanvasElement {
  const key = seed + ':' + size + ':' + cell + ':' + oct;
  const hit = noiseCache.get(key);
  if (hit && hit.kind === 'tile') return hit.c;
  const c = mk(size, size), x = c.getContext('2d')!, img = x.createImageData(size, size), r = rng(seed);
  const acc = new Float32Array(size * size);
  let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const n = Math.max(2, Math.round(size / cell)), gr: number[] = [];
    for (let i = 0; i < n * n; i++) gr.push(r());
    for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
      const fx = (px / size) * n, fy = (py / size) * n;
      const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const v = (a: number, b: number): number => gr[((b % n) * n) + (a % n)];
      const top = v(ix, iy) * (1 - sx) + v(ix + 1, iy) * sx, bot = v(ix, iy + 1) * (1 - sx) + v(ix + 1, iy + 1) * sx;
      acc[py * size + px] += (top * (1 - sy) + bot * sy) * amp;
    }
    tot += amp; amp *= 0.5; cell /= 2;
  }
  for (let i = 0; i < size * size; i++) { const v = (acc[i] / tot) * 255; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  x.putImageData(img, 0, 0);
  noiseCache.set(key, { kind: 'tile', c });
  return c;
}

/** Noise as a tinted overlay: dark where low, light where high. */
function mottle(ctx: Ctx, mk: Mk, seed: number, dark: RGB, light: RGB, alpha: number, cell = 48, scale = 2): void {
  const tile = noiseTile(mk, seed, 256, cell, 3);
  // Turn the grey tile into two alpha masks once.
  const key = 'm' + seed + cell + dark.join(',') + light.join(',');
  const hit = noiseCache.get(key);
  let m: Masks;
  if (hit && hit.kind === 'masks') m = hit.m;
  else {
    const s = 256, src = tile.getContext('2d')!.getImageData(0, 0, s, s).data;
    const mkMask = (col: RGB, hi: boolean): HTMLCanvasElement => {
      const c = mk(s, s), x = c.getContext('2d')!, im = x.createImageData(s, s);
      const [r0, g0, b0] = col;
      for (let i = 0; i < s * s; i++) {
        const v = src[i * 4] / 255, a = hi ? Math.max(0, v - 0.5) * 2 : Math.max(0, 0.5 - v) * 2;
        im.data[i * 4] = r0; im.data[i * 4 + 1] = g0; im.data[i * 4 + 2] = b0; im.data[i * 4 + 3] = Math.round(a * 255);
      }
      x.putImageData(im, 0, 0); return c;
    };
    m = { d: mkMask(dark, false), l: mkMask(light, true) };
    noiseCache.set(key, { kind: 'masks', m });
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.scale(scale, scale);
  for (const t of [m.d, m.l]) { const p = ctx.createPattern(t, 'repeat'); if (p) ctx.fillStyle = p; ctx.fillRect(0, 0, W / scale + 1, H / scale + 1); }
  ctx.restore();
}

const hex = (h: string): RGB => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mixHex = (a: string, b: string, t: number): string => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const rgba = (h: string, a: number): string => `rgba(${hex(h).join(',')},${a})`;

/** Shallow water: the coast stroked wide and soft, widest first. */
function shallows(ctx: Ctx, map: MapDef, col: string, width: number, steps = 6, alpha = 0.16): void {
  ctx.save();
  ctx.lineJoin = 'round';
  for (let i = 0; i < steps; i++) {
    ctx.strokeStyle = rgba(col, alpha);
    ctx.lineWidth = width * (1 - i / steps);
    for (const l of map.land) { path(ctx, l.points); ctx.stroke(); }
  }
  ctx.restore();
}

function seaBase(ctx: Ctx, top: string, mid: string, bot: string): void {
  const gr = ctx.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, top); gr.addColorStop(0.5, mid); gr.addColorStop(1, bot);
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
}

/** Light from the north-west: a lit rim inside the coast, a shade rim outside. */
function coastRims(ctx: Ctx, land: Landmass, edge: string, lit: string, shade: string, w = 6): void {
  ctx.save();
  ctx.lineJoin = 'round';
  path(ctx, land.points);
  ctx.strokeStyle = edge; ctx.lineWidth = w; ctx.stroke();
  ctx.clip();
  ctx.translate(2, 3);
  path(ctx, land.points);
  ctx.strokeStyle = shade; ctx.lineWidth = 5; ctx.stroke();
  ctx.translate(-4, -6);
  path(ctx, land.points);
  ctx.strokeStyle = lit; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}

function eachLand(map: MapDef, fn: (l: Landmass, r: Rng, i: number) => void): void {
  map.land.forEach((l, i) => fn(l, rng(hashStr(map.id + ':' + i)), i));
}
function clipLand(ctx: Ctx, land: Landmass, fn: () => void): void { ctx.save(); path(ctx, land.points); ctx.clip(); fn(); ctx.restore(); }

// Height-field terrain: fractal noise rising with distance from the coast,
// lit from the north-west (a hillshade), coloured by a ramp of heights.

type Noise2 = (x: number, y: number) => number;

function vnoise(seed: number): Noise2 {
  const h = (x: number, y: number): number => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

function fbm(n: Noise2, x: number, y: number, oct: number, ridged?: boolean): number {
  let v = 0, amp = 0.5, f = 1, tot = 0;
  for (let o = 0; o < oct; o++) { const a = 0.62 * (o + 1), ca = Math.cos(a), sa = Math.sin(a); let q = n((x * ca - y * sa) * f + o * 17.3, (x * sa + y * ca) * f - o * 9.1); if (ridged) q = 1 - Math.abs(q * 2 - 1); v += q * amp; tot += amp; amp *= 0.5; f *= 2.03; }
  return v / tot;
}

/** seed, scale (px per noise cell), oct, ridged, rise (px from the coast to
 *  full height), rough (0..1 noise share), relief (shade strength), lift,
 *  res (px per texel), ramp(h, d, nx, ny) -> [r, g, b]. */
interface TerrainOpts {
  seed?: number;
  scale?: number;
  oct?: number;
  ridged?: boolean;
  rise?: number;
  rough?: number;
  relief?: number;
  lift?: number;
  res?: number;
  ramp: (h: number, d: number, nx: number, ny: number) => RGB;
}

function terrain(ctx: Ctx, mk: Mk, land: Landmass, opts: TerrainOpts): void {
  const res = opts.res || 2;
  const b = bbox(land.points), x0 = Math.max(0, Math.floor(b.x0)), y0 = Math.max(0, Math.floor(b.y0));
  const x1 = Math.min(W, Math.ceil(b.x1)), y1 = Math.min(H, Math.ceil(b.y1));
  const w = Math.ceil((x1 - x0) / res) + 2, h = Math.ceil((y1 - y0) / res) + 2;
  if (w < 3 || h < 3) return;
  const segs = coastSegs(land.points), n = vnoise(opts.seed || 1);
  const sc = opts.scale || 120, oct = opts.oct || 5, rise = opts.rise || 120, rough = opts.rough ?? 0.6;
  const H0 = new Float32Array(w * h), D = new Float32Array(w * h);
  // Distance to the coast on a coarser grid, interpolated (it is smooth).
  const dg = 4, dw = Math.ceil(w / dg) + 2, dh = Math.ceil(h / dg) + 2, Dc = new Float32Array(dw * dh);
  for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) Dc[j * dw + i] = segs.length ? distSegs(x0 + i * dg * res, y0 + j * dg * res, segs) : 999;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const gx = i / dg, gy = j / dg, ix = Math.min(dw - 2, Math.floor(gx)), iy = Math.min(dh - 2, Math.floor(gy)), fx = gx - ix, fy = gy - iy;
    const d = Dc[iy * dw + ix] * (1 - fx) * (1 - fy) + Dc[iy * dw + ix + 1] * fx * (1 - fy) + Dc[(iy + 1) * dw + ix] * (1 - fx) * fy + Dc[(iy + 1) * dw + ix + 1] * fx * fy;
    const X = x0 + i * res, Y = y0 + j * res;
    const base = Math.min(1, d / rise);
    const e = base * base * (3 - 2 * base);
    H0[j * w + i] = e * (opts.lift ?? 1) * (1 - rough) + fbm(n, X / sc, Y / sc, oct, opts.ridged) * rough * (0.35 + 0.65 * e);
    D[j * w + i] = d;
  }
  const c = mk(w, h), x = c.getContext('2d')!, img = x.createImageData(w, h), relief = (opts.relief ?? 1) * 260 / res;
  const lx = -0.6, ly = -0.75, lz = 0.6;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i;
    const hx = (H0[j * w + Math.min(w - 1, i + 1)] - H0[j * w + Math.max(0, i - 1)]) * relief;
    const hy = (H0[Math.min(h - 1, j + 1) * w + i] - H0[Math.max(0, j - 1) * w + i]) * relief;
    const L = Math.hypot(hx, hy, 1), nx = -hx / L, ny = -hy / L, nz = 1 / L;
    const sh = Math.max(0, nx * lx + ny * ly + nz * lz) / 0.6;
    const [r0, g0, b0] = opts.ramp(H0[k], D[k], nx, ny);
    const t = 0.55 + 0.45 * Math.min(1.6, sh);
    img.data[k * 4] = Math.min(255, r0 * t); img.data[k * 4 + 1] = Math.min(255, g0 * t); img.data[k * 4 + 2] = Math.min(255, b0 * t); img.data[k * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(c, x0, y0, w * res, h * res); ctx.restore();
}

const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** A ramp from stops [[h, '#hex'], ...] (h ascending). */
function ramp(stops: [number, string][]): (h: number) => RGB {
  const S: [number, RGB][] = stops.map(([h, c]) => [h, hex(c)]);
  return (h) => { if (h <= S[0][0]) return S[0][1]; for (let i = 1; i < S.length; i++) if (h <= S[i][0]) return lerp3(S[i - 1][1], S[i][1], (h - S[i - 1][0]) / (S[i][0] - S[i - 1][0])); return S[S.length - 1][1]; };
}

/** A hill (land.hill): the island lit as one rise, over whatever is drawn
 *  on it (an overlay of a grey hillshade). */
function hillShade(ctx: Ctx, mk: Mk, land: Landmass, seed: number, relief = 0.9): void {
  const b = bbox(land.points), size = Math.min(b.x1 - b.x0, b.y1 - b.y0);
  const c = mk(W, H), x = c.getContext('2d')!;
  x.save(); path(x, land.points); x.clip();
  terrain(x, mk, land, { seed: 900 + seed, scale: 90, rise: size * 0.5, rough: 0.3, relief, ramp: () => [128, 128, 128] });
  x.restore();
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.7; ctx.drawImage(c, 0, 0); ctx.restore();
}

// ---------------------------------------------------------------- motifs

/** A dune sea: rows of long wavy crests across the land, each with a soft
 *  shaded lee below and a thin lit crest (light from the north-west). `n`
 *  sets the row density, `len` the wavelength. */
function dunes(ctx: Ctx, land: Landmass, r: Rng, dark: string, light: string, n = 70, len = 140): void {
  const b = bbox(land.points);
  const gap = Math.max(14, 2600 / n), ph = r() * 9;
  for (let y = b.y0 - 20, row = 0; y < b.y1 + 20; y += gap * (0.8 + r() * 0.4), row++) {
    const p1 = ph + row * 1.7 + r(), amp = gap * (0.25 + r() * 0.3), lam = len * (0.7 + r() * 0.6);
    const line: Point[] = [];
    for (let x = b.x0 - 20; x <= b.x1 + 20; x += 10) line.push({ x, y: y + Math.sin(x / lam + p1) * amp + Math.sin(x / (lam * 0.37) + p1 * 2) * amp * 0.3 });
    const stroke = (dy: number, col: string, w: number): void => { ctx.beginPath(); line.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y + dy) : ctx.moveTo(q.x, q.y + dy))); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); };
    stroke(gap * 0.28, dark, gap * 0.5);
    stroke(gap * 0.08, dark, gap * 0.16);
    stroke(-1, light, 1.6);
  }
}

function scrub(ctx: Ctx, pts: Point[], col: string, rad: number): void {
  ctx.fillStyle = col;
  for (const p of pts) { ctx.beginPath(); ctx.arc(p.x, p.y, rad * (0.6 + (p.x * 7 % 1) * 0.8), 0, 7); ctx.fill(); }
}

function palm(ctx: Ctx, x: number, y: number, s: number, r: Rng): void {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(3 * s, 4 * s, 7 * s, 4 * s, 0.4, 0, 7); ctx.fill();
  const n = 6, rot = r() * 6;
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    ctx.strokeStyle = i % 2 ? '#3f6b2c' : '#557f35'; ctx.lineWidth = 2.4 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.cos(a + 0.3) * 5 * s, Math.sin(a + 0.3) * 5 * s, Math.cos(a) * 9 * s, Math.sin(a) * 9 * s); ctx.stroke();
  }
  ctx.fillStyle = '#6b5232'; ctx.beginPath(); ctx.arc(0, 0, 1.6 * s, 0, 7); ctx.fill();
  ctx.restore();
}

function building(ctx: Ctx, x: number, y: number, w: number, h: number, a: number, roof: string, shade: string): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fillRect(-w / 2 + 3, -h / 2 + 4, w, h);
  ctx.fillStyle = roof; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = shade; ctx.fillRect(-w / 2, h / 2 - 2, w, 2); ctx.fillRect(w / 2 - 2, -h / 2, 2, h);
  ctx.restore();
}

function tank(ctx: Ctx, x: number, y: number, rad: number, col: string): void {
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(x + 3, y + 4, rad, 0, 7); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, rad * 0.62, 0, 7); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(x - rad * 0.3, y - rad * 0.3, rad * 0.35, 0, 7); ctx.fill();
}

function tree(ctx: Ctx, x: number, y: number, rad: number, base: string, hi: string): void {
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.arc(x + rad * 0.35, y + rad * 0.45, rad, 0, 7); ctx.fill();
  ctx.fillStyle = base; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
  ctx.fillStyle = hi; ctx.beginPath(); ctx.arc(x - rad * 0.3, y - rad * 0.32, rad * 0.55, 0, 7); ctx.fill();
}

/** An ice floe (or a small berg): a rough polygon, filled and edged. */
function floe(ctx: Ctx, x: number, y: number, rad: number, r: Rng, fill: string, edge: string): void {
  const n = 6 + Math.floor(r() * 4), pts: Point[] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + r() * 0.4, rr = rad * (0.6 + r() * 0.5); pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr * 0.8 }); }
  path(ctx, pts); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 1.2; ctx.stroke();
}

function containers(ctx: Ctx, x: number, y: number, cols: number, rows: number, a: number, r: Rng, palette: string[]): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(2, 3, cols * 9, rows * 4);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { ctx.fillStyle = palette[Math.floor(r() * palette.length)]; ctx.fillRect(i * 9, j * 4, 8, 3.4); }
  ctx.restore();
}

/** A walled town: blocks of flat roofs on a street grid, a domed mosque. */
function town(ctx: Ctx, l: Landmass, r: Rng, cx: number, cy: number, rad: number, roofs: string[], cell = 19): void {
  const a = (r() - 0.5) * 0.3, ca = Math.cos(a), sa = Math.sin(a);
  for (let j = -Math.ceil(rad / cell); j <= Math.ceil(rad / cell); j++) for (let i = -Math.ceil(rad / cell); i <= Math.ceil(rad / cell); i++) {
    if (i % 4 === 0 || j % 3 === 0) continue; // streets
    const ux = i * cell, uy = j * cell, x = cx + ux * ca - uy * sa, y = cy + ux * sa + uy * ca;
    const fall = Math.hypot(ux, uy) / rad;
    if (fall > 1 || r() < fall * fall * 0.8 || !inPoly(x, y, l.points)) continue;
    building(ctx, x, y, cell - 2 - r() * 3, cell - 2 - r() * 3, a, roofs[Math.floor(r() * roofs.length)], 'rgba(70,50,30,0.4)');
    if (r() < 0.12) { ctx.fillStyle = 'rgba(80,60,40,0.35)'; ctx.fillRect(x - 2, y - 2, 4, 4); } // courtyard
  }
  // The mosque: a dome and a minaret.
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(cx + 3, cy + 4, 9, 0, 7); ctx.fill();
  const gr = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 9); gr.addColorStop(0, '#f4efe4'); gr.addColorStop(1, '#b9ad94');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, 7); ctx.fill();
  ctx.fillStyle = '#efe8da'; ctx.beginPath(); ctx.arc(cx + 14, cy - 10, 2.6, 0, 7); ctx.fill();
}

/** Snowfields: a gentle snow height-field, wind drifts, bare rock patches. */
function snowLand(ctx: Ctx, mk: Mk, l: Landmass, r: Rng, enemy: boolean, i: number, opts: { enemy?: string; friend?: string } = {}): void {
  const lo = enemy ? (opts.enemy || '#8394a6') : (opts.friend || '#97a9ba');
  terrain(ctx, mk, l, { seed: 400 + i, scale: 150, rise: 90, rough: 0.55, relief: 0.9, lift: 0.4, ramp: ramp([[0, lo], [0.6, mixHex(lo, '#dfe8f0', 0.35)], [1, mixHex(lo, '#eef4f8', 0.55)]]) });
  dunes(ctx, l, r, 'rgba(70,95,125,0.14)', 'rgba(240,248,255,0.30)', 50, 200);
  for (const p of scatter(l, enemy ? 18 : 10, r, 20)) floe(ctx, p.x, p.y, 5 + r() * 10, r, 'rgba(60,66,76,0.5)', 'rgba(220,230,240,0.25)');
}

/** A pocket of city: towers and blocks packed round a centre, thinning to
 *  the edge in a ragged blob, on a few crooked streets; a park or two. */
function cityPocket(ctx: Ctx, l: Landmass, r: Rng, cx: number, cy: number, rad: number, roofs: string[], shade: string, cell = 15): void {
  const a = (r() - 0.5) * 0.8, ca = Math.cos(a), sa = Math.sin(a);
  const lobes = [r() * 6.28, r() * 6.28, r() * 0.4 + 0.25];
  const edge = (ang: number): number => rad * (0.75 + 0.25 * Math.sin(ang * 2 + lobes[0]) * Math.cos(ang * 3 + lobes[1]));
  // Ground: paved plaza tone under the blocks.
  ctx.fillStyle = 'rgba(70,74,72,0.55)'; ctx.beginPath();
  for (let k = 0; k <= 40; k++) { const t = (k / 40) * 6.283, e = edge(t) * 1.05; const x = cx + Math.cos(t) * e, y = cy + Math.sin(t) * e * 0.8; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.fill();
  const N = Math.ceil(rad / cell) + 1, blocks: { x: number; y: number; h: number; park: boolean }[] = [];
  for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) {
    if ((i + 100) % 5 === 0 || (j + 100) % 4 === 0) continue; // streets
    const ux = i * cell + (r() - 0.5) * 3, uy = j * cell * 0.85 + (r() - 0.5) * 3;
    const x = cx + ux * ca - uy * sa, y = cy + ux * sa + uy * ca;
    const ang = Math.atan2(uy, ux), d = Math.hypot(ux, uy / 0.8), e = edge(ang);
    if (d > e || !inPoly(x, y, l.points)) continue;
    const fall = d / e; if (r() < fall * fall * 0.35) continue;
    blocks.push({ x, y, h: (1 - fall) * (4 + r() * 10), park: r() < 0.06 });
  }
  blocks.sort((p, q) => p.y - q.y);
  for (const b of blocks) {
    if (b.park) { ctx.fillStyle = '#2f6034'; ctx.fillRect(b.x - cell / 2 + 1, b.y - cell / 2 + 1, cell - 2, cell - 2); tree(ctx, b.x - 3, b.y - 2, 3.5, '#2f6a34', '#4c8a48'); tree(ctx, b.x + 3, b.y + 3, 3, '#2f6a34', '#4c8a48'); continue; }
    const w = cell - 3 - r() * 4, h = cell - 3 - r() * 4, tall = b.h;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a);
    ctx.fillStyle = shade; ctx.fillRect(-w / 2 + tall * 0.35, -h / 2 + tall * 0.5, w, h); // its shadow, longer for a tower
    ctx.fillStyle = roofs[Math.floor(r() * roofs.length)]; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(-w / 2, -h / 2, w, 1.5);
    if (tall > 9 && r() < 0.5) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(-w / 4, -h / 4, w / 2, h / 2); }
    ctx.restore();
  }
}

type YardKind = 'tanks' | 'shed' | 'boxes' | 'rail';

/** An industrial yard: a paved pad at an angle with one use. */
function yard(ctx: Ctx, x: number, y: number, w: number, h: number, a: number, kind: YardKind, enemy: boolean, r: Rng): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-w / 2 + 2, -h / 2 + 3, w, h);
  ctx.fillStyle = enemy ? '#5a5856' : '#6c706e'; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.strokeRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2);
  if (kind === 'tanks') { const rad = 9 + r() * 4, s = rad * 2.6; for (let yy = -h / 2 + s / 2; yy < h / 2 - rad; yy += s) for (let xx = -w / 2 + s / 2; xx < w / 2 - rad; xx += s) tank(ctx, xx, yy, rad, enemy ? '#a09a8c' : '#d0cec4'); }
  else if (kind === 'shed') { for (let yy = -h / 2 + 6; yy < h / 2 - 10; yy += 22) { building(ctx, 0, yy + 8, w - 12, 16, 0, enemy ? '#6a6460' : r() < 0.5 ? '#7a8288' : '#8e8a80', 'rgba(0,0,0,0.35)'); ctx.strokeStyle = 'rgba(255,255,255,0.12)'; for (let i = -w / 2 + 10; i < w / 2 - 8; i += 8) { ctx.beginPath(); ctx.moveTo(i, yy + 1); ctx.lineTo(i, yy + 15); ctx.stroke(); } } }
  else if (kind === 'boxes') containers(ctx, -w / 2 + 5, -h / 2 + 5, Math.max(2, Math.floor((w - 10) / 13)), Math.max(2, Math.floor((h - 10) / 7)), 0, r, enemy ? ['#6a4c42', '#55606a', '#6c6040', '#5a5a5a'] : ['#9a4c3e', '#3f6f96', '#b08a3e', '#56804e', '#808890']);
  else if (kind === 'rail') { ctx.strokeStyle = 'rgba(40,36,32,0.8)'; ctx.lineWidth = 2; for (let yy = -h / 2 + 6; yy < h / 2 - 4; yy += 8) { ctx.beginPath(); ctx.moveTo(-w / 2 + 4, yy); ctx.lineTo(w / 2 - 4, yy); ctx.stroke(); } for (let k = 0; k < 4; k++) { ctx.fillStyle = ['#7a3a30', '#3a4a5a', '#6a6a60'][k % 3]; ctx.fillRect(-w / 2 + 8 + k * 22, -h / 2 + 6 + 8 * (k % 3) - 2, 18, 4); } }
  ctx.restore();
}

// ---------------------------------------------------------------- themes

interface Theme {
  water: (ctx: Ctx, map: MapDef, mk: Mk) => void;
  ground: (ctx: Ctx, map: MapDef, mk: Mk) => void;
  road: RoadStyle;
}

// ---- Chapter 1: the Gulf. Sand coast, oases, shore towns, oil tanks.

function c1PortWater(ctx: Ctx, map: MapDef, mk: Mk): void {
  seaBase(ctx, '#0f4a55', '#0b3540', '#0f4a55');
  mottle(ctx, mk, 12, [5, 25, 32], [50, 140, 140], 0.2, 64, 3);
  shallows(ctx, map, '#46c0b2', 110, 7, 0.1);
  shallows(ctx, map, '#a6e6d6', 14, 3, 0.14);
}

function c1PortGround(ctx: Ctx, map: MapDef, mk: Mk): void {
  eachLand(map, (l, r, i) => {
    const enemy = l.side === 'enemy';
    clipLand(ctx, l, () => {
      terrain(ctx, mk, l, { seed: 320 + i, scale: 220, rise: 140, rough: 0.4, relief: 0.35, lift: 0.15, ramp: enemy ? ramp([[0, '#8a6a48'], [1, '#9c7a54']]) : ramp([[0, '#a88a5c'], [1, '#b89868']]) });
      // Date-palm oases inland.
      for (const p of scatter(l, enemy ? 4 : 6, r, 70)) { ctx.fillStyle = 'rgba(70,90,40,0.35)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 40, 24, r(), 0, 7); ctx.fill(); for (let k = 0; k < 10; k++) palm(ctx, p.x + (r() - 0.5) * 60, p.y + (r() - 0.5) * 34, 0.9, r); }
      // Towns along the shore.
      const roofs = enemy ? ['#b89a72', '#a88a62', '#c4a882', '#9c7e58'] : ['#d8c7a4', '#cdb894', '#e6d8b8', '#bfa880', '#ece6d6'];
      for (const p of scatter(l, enemy ? 4 : 6, r, 20, 70)) town(ctx, l, r, p.x, p.y, 80 + r() * 50, roofs);
      // Oil tanks on the enemy shore.
      if (enemy) for (const p of scatter(l, 5, r, 30, 110)) for (let k = 0; k < 3; k++) tank(ctx, p.x + k * 22, p.y, 9, '#d2cbba');
      if (l.hill) hillShade(ctx, mk, l, i);
    });
    coastRims(ctx, l, '#e3d8bd', 'rgba(255,250,235,0.4)', 'rgba(40,30,20,0.4)', 6);
    ctx.strokeStyle = '#7d6a4c'; ctx.lineWidth = 2; path(ctx, l.points); ctx.stroke();
  });
}

// ---- Chapter 2: the Strait of Singapore. Reef water, jungle isles, towers.

function c2ReefWater(ctx: Ctx, map: MapDef, mk: Mk): void {
  seaBase(ctx, '#0b3a5c', '#082c48', '#0b3a5c');
  mottle(ctx, mk, 14, [3, 18, 36], [30, 110, 150], 0.22, 64, 3);
  // Reef flats: a wide aqua band, coral heads speckled in it.
  shallows(ctx, map, '#22b7c2', 120, 8, 0.08);
  shallows(ctx, map, '#62e0d8', 40, 4, 0.12);
  const r = rng(hashStr(map.id + 'coral'));
  for (const p of seaScatter(map, 260, r, 8, 70)) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(20,70,80,0.35)' : 'rgba(150,120,110,0.22)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 3 + r() * 6, 2 + r() * 4, r() * 3, 0, 7); ctx.fill();
  }
}

function c2IslesGround(ctx: Ctx, map: MapDef, mk: Mk): void {
  eachLand(map, (l, r, i) => {
    const enemy = l.side === 'enemy';
    clipLand(ctx, l, () => {
      terrain(ctx, mk, l, { seed: 520 + i, scale: 110, oct: 5, ridged: true, rise: 90, rough: 0.55, relief: 0.9, lift: 0.5, ramp: enemy ? ramp([[0, '#2a4528'], [0.6, '#365630'], [1, '#4c6a40']]) : ramp([[0, '#2c5a2c'], [0.6, '#3a6e34'], [1, '#55844a']]) });
      const crowns = scatter(l, 700, r, 14); crowns.sort((a, b) => a.y - b.y);
      const greens: [string, string][] = enemy ? [['rgba(44,74,46,0.9)', 'rgba(61,96,56,0.9)'], ['rgba(51,80,58,0.9)', 'rgba(71,106,68,0.9)']] : [['rgba(47,94,48,0.9)', 'rgba(74,128,64,0.9)'], ['rgba(53,106,52,0.9)', 'rgba(85,144,74,0.9)'], ['rgba(60,106,46,0.9)', 'rgba(92,143,62,0.9)']];
      for (const p of crowns) { const [b, h] = greens[Math.floor(r() * greens.length)]; tree(ctx, p.x, p.y, 6 + r() * 7, b, h); }
      // Pockets of dense city along the shore (Singapore-style towers).
      const roofs = enemy ? ['#6a6e6a', '#5c605e', '#7c7a72', '#56605e', '#7a6a5c'] : ['#8a9396', '#b8bcbc', '#6f8a8e', '#a6a29a', '#d0d2ce', '#5d7a80', '#c9c2b2'];
      const b = bbox(l.points), area = (b.x1 - b.x0) * (b.y1 - b.y0);
      const n = Math.max(1, Math.min(enemy ? 4 : 7, Math.round(area / 50000)));
      const spots: Spot[] = []; for (const p of scatter(l, n * 10, r, 30, 120)) if (spots.length < n && spots.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 150)) spots.push(p);
      for (const p of spots) cityPocket(ctx, l, r, p.x, p.y, 80 + r() * 60, roofs, 'rgba(10,20,15,0.5)', 13);
      if (!enemy) for (const p of scatter(l, 3, r, 8, 30)) containers(ctx, p.x - 24, p.y - 6, 6, 3, 0, r, ['#9a4c3e', '#3f6f96', '#b08a3e', '#56804e', '#808890']);
      if (l.hill) hillShade(ctx, mk, l, i);
    });
    ctx.save(); ctx.lineJoin = 'round'; path(ctx, l.points);
    ctx.strokeStyle = '#e8dfc0'; ctx.lineWidth = 10; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  });
}

// ---- Chapter 3: the Arctic. Snowfields and shore-fast ice; a granite fjord.

function c3PackWater(ctx: Ctx, map: MapDef, mk: Mk): void {
  seaBase(ctx, '#132c3c', '#0c2130', '#132c3c');
  mottle(ctx, mk, 17, [6, 16, 24], [60, 95, 115], 0.22, 64, 3);
  shallows(ctx, map, '#7fa8bf', 60, 5, 0.06);
  // The drifting pack ice is live (drawn per frame by the game), not here.
}

function c3PackGround(ctx: Ctx, map: MapDef, mk: Mk): void {
  eachLand(map, (l, r, i) => {
    const enemy = l.side === 'enemy';
    clipLand(ctx, l, () => {
      snowLand(ctx, mk, l, r, enemy, i);
      if (l.hill) hillShade(ctx, mk, l, i);
    });
    // Shore-fast ice: a pale shelf with a crack line outside the coast.
    ctx.save(); ctx.lineJoin = 'round'; path(ctx, l.points);
    ctx.strokeStyle = 'rgba(190,212,228,0.45)'; ctx.lineWidth = 26; ctx.stroke();
    ctx.strokeStyle = 'rgba(120,150,175,0.5)'; ctx.lineWidth = 12; ctx.stroke();
    ctx.strokeStyle = '#c9d7e2'; ctx.lineWidth = 5; ctx.stroke();
    ctx.restore();
  });
}

function c3FjordWater(ctx: Ctx, map: MapDef, mk: Mk): void {
  seaBase(ctx, '#0e2e40', '#09202f', '#0e2e40');
  mottle(ctx, mk, 18, [4, 14, 22], [50, 90, 115], 0.22, 64, 3);
  shallows(ctx, map, '#5d8fa8', 40, 5, 0.08);
  // Glacial meltwater: pale milky plumes off the shore.
  const r = rng(hashStr(map.id + 'melt'));
  for (const p of seaScatter(map, 10, r, 0, 12)) {
    const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 90);
    gr.addColorStop(0, 'rgba(150,190,200,0.18)'); gr.addColorStop(1, 'rgba(150,190,200,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, 90, 0, 7); ctx.fill();
  }
  // A few bergs near the coast, out of the lanes.
  for (const p of seaScatter(map, 60, r, 14, 90)) { if (lanesNear(map, p.x, p.y, 20)) continue; floe(ctx, p.x, p.y, 4 + r() * 9, r, 'rgba(205,225,238,0.55)', 'rgba(255,255,255,0.4)'); }
}

function c3FjordGround(ctx: Ctx, map: MapDef, mk: Mk): void {
  eachLand(map, (l, r, i) => {
    const enemy = l.side === 'enemy';
    clipLand(ctx, l, () => {
      // Granite rising steeply from the water, snow on the heights.
      terrain(ctx, mk, l, { seed: 420 + i, scale: 85, oct: 6, ridged: true, rise: 80, rough: 0.7, relief: 1.6, ramp: ramp(enemy ? [[0, '#343c44'], [0.42, '#4a525c'], [0.55, '#8a96a2'], [0.68, '#d6e0e8'], [1, '#eef3f7']] : [[0, '#3a4650'], [0.4, '#52606a'], [0.55, '#909eaa'], [0.68, '#d8e2ea'], [1, '#f0f5f8']]) });
      // Dark conifers on the friendly slopes near the water.
      if (!enemy) for (const p of scatter(l, 160, r, 6, 45)) tree(ctx, p.x, p.y, 2.5 + r() * 2.5, '#1f3428', '#2e4a38');
      if (l.hill) hillShade(ctx, mk, l, i);
    });
    coastRims(ctx, l, '#2a3038', 'rgba(220,230,240,0.35)', 'rgba(5,8,12,0.45)', 5);
  });
}

// ---- Chapter 4: the North Sea yards. Industrial pads on rough ground.

function c4PortWater(ctx: Ctx, map: MapDef, mk: Mk): void {
  seaBase(ctx, '#1a3438', '#132a2f', '#1a3438');
  mottle(ctx, mk, 23, [8, 20, 22], [70, 100, 100], 0.22, 64, 3);
  shallows(ctx, map, '#53726c', 36, 4, 0.08);
}

function c4YardsGround(ctx: Ctx, map: MapDef, mk: Mk): void {
  eachLand(map, (l, r, i) => {
    const enemy = l.side === 'enemy';
    clipLand(ctx, l, () => {
      // Rough ground between the yards: scrub, sand fill, puddles.
      terrain(ctx, mk, l, { seed: 620 + i, scale: 140, rise: 60, rough: 0.5, relief: 0.3, lift: 0.4, ramp: enemy ? ramp([[0, '#4e5040'], [0.5, '#5a5a46'], [1, '#66644e']]) : ramp([[0, '#56643e'], [0.5, '#627044'], [1, '#727a4e']]) });
      mottle(ctx, mk, 131, [30, 34, 24], [150, 150, 120], 0.22, 32, 2);
      scrub(ctx, scatter(l, 120, r, 6), 'rgba(50,70,40,0.5)', 3);
      // Yards spaced out, each a different use, at its own small angle.
      const kinds: YardKind[] = enemy ? ['tanks', 'tanks', 'shed', 'boxes', 'rail'] : ['tanks', 'shed', 'boxes', 'boxes', 'rail', 'shed'];
      const placed: { x: number; y: number; rad: number }[] = [];
      const b = bbox(l.points), area = (b.x1 - b.x0) * (b.y1 - b.y0);
      const want = Math.max(2, Math.min(14, Math.round(area / 26000)));
      for (const p of scatter(l, want * 4, r, 26)) {
        if (placed.length >= want) break;
        const w = 54 + r() * 50, h = 38 + r() * 34, rad = Math.hypot(w, h) / 2;
        if (placed.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < q.rad + rad + 26)) continue;
        const corners: [number, number][] = [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2]];
        if (!corners.every(([dx, dy]) => inPoly(p.x + dx, p.y + dy, l.points))) continue;
        placed.push({ x: p.x, y: p.y, rad });
        yard(ctx, p.x, p.y, w, h, (r() - 0.5) * 0.5, kinds[Math.floor(r() * kinds.length)], enemy, r);
      }
      for (const p of scatter(l, 30, r, 12)) tree(ctx, p.x, p.y, 3 + r() * 3, '#2f4a2a', '#466a38');
      if (enemy) for (const p of scatter(l, 3, r, 30)) { const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 16); gr.addColorStop(0, 'rgba(255,170,80,0.7)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, 7); ctx.fill(); }
      if (l.hill) hillShade(ctx, mk, l, i);
    });
    ctx.save(); ctx.lineJoin = 'round'; path(ctx, l.points);
    ctx.strokeStyle = '#9ea2a0'; ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = '#2a2e2e'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
    // Gantry cranes on the friendly quay.
    if (!enemy) for (const p of scatter(l, 4, r, 3, 12)) { ctx.save(); ctx.translate(p.x, p.y); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(3, 4, 8, 26); ctx.fillStyle = '#c94a32'; ctx.fillRect(0, 0, 7, 24); ctx.fillStyle = '#e8e0d0'; ctx.fillRect(1, 2, 5, 3); ctx.restore(); }
  });
}

const THEMES: Record<BackdropId, Theme> = {
  'c1-port': {
    water: c1PortWater,
    ground: c1PortGround,
    road: { surface: '#a08660', shoulder: '#c2a878', cut: 'rgba(70,45,20,0.30)', bank: 'rgba(255,240,210,0.18)', rut: 'rgba(90,64,40,0.4)' },
  },
  'c2-isles': {
    water: c2ReefWater,
    ground: c2IslesGround,
    road: { surface: '#5a5a56', shoulder: '#8a7a5c', cut: 'rgba(10,25,10,0.32)', bank: 'rgba(220,240,200,0.10)', rut: 'rgba(230,230,210,0.35)' },
  },
  'c3-pack': {
    water: c3PackWater,
    ground: c3PackGround,
    road: { surface: '#a9b4bf', shoulder: '#d4dde5', cut: 'rgba(40,60,90,0.30)', bank: 'rgba(255,255,255,0.25)', rut: 'rgba(70,80,95,0.55)' },
  },
  'c3-fjord': {
    water: c3FjordWater,
    ground: c3FjordGround,
    road: { surface: '#6a6e72', shoulder: '#8a9096', cut: 'rgba(0,0,0,0.38)', bank: 'rgba(230,240,250,0.20)', rut: 'rgba(220,225,230,0.35)' },
  },
  'c4-yards': {
    water: c4PortWater,
    ground: c4YardsGround,
    road: { surface: '#55585a', shoulder: '#7a7a6e', cut: 'rgba(0,0,0,0.25)', rut: 'rgba(235,230,200,0.35)' },
  },
};

// ---------------------------------------------------------------- exports

const BY_MAP: Record<string, BackdropId> = {
  strait: 'c1-port', kesh: 'c1-port', marrow: 'c1-port', gauntlet: 'c1-port', harbor: 'c1-port',
  island: 'c2-isles', behemoth: 'c2-isles', needle: 'c2-isles', archipelago: 'c2-isles', saltgate: 'c2-isles',
  battery: 'c3-fjord', sowers: 'c3-pack', rigs: 'c3-pack', lantern: 'c3-pack', dreadnought: 'c3-pack',
  coves: 'c4-yards', delta: 'c4-yards', crossing: 'c4-yards', tide: 'c4-yards', citadel: 'c4-yards',
};

/** The backdrop a map is painted with: chapter 1 (strait, kesh, marrow,
 *  gauntlet, harbor) c1-port; chapter 2 (island, behemoth, needle,
 *  archipelago, saltgate) c2-isles; chapter 3 c3-pack except 'battery'
 *  which is c3-fjord (sowers, rigs, lantern, dreadnought are pack); chapter
 *  4 (coves, delta, crossing, tide, citadel) c4-yards; any other id null. */
export function backdropOf(mapId: string): BackdropId | null {
  return Object.prototype.hasOwnProperty.call(BY_MAP, mapId) ? BY_MAP[mapId] : null;
}

/** The theme's still sea over the whole view: base gradient, mottle,
 *  shallows and any fixed sea detail. No wave lines or drifting ice. */
export function paintBackdropSea(ctx: CanvasRenderingContext2D, map: MapDef, id: BackdropId, mk: Mk): void {
  THEMES[id].water(ctx, map, mk);
}

/** The theme's ground: every landmass, its coast and shore detail (no roads). */
export function paintBackdropGround(ctx: CanvasRenderingContext2D, map: MapDef, id: BackdropId, mk: Mk): void {
  THEMES[id].ground(ctx, map, mk);
}

/** Each backdrop's road colours (for paintRoads). */
export const ROAD_STYLE: Record<BackdropId, RoadStyle> = {
  'c1-port': THEMES['c1-port'].road,
  'c2-isles': THEMES['c2-isles'].road,
  'c3-pack': THEMES['c3-pack'].road,
  'c3-fjord': THEMES['c3-fjord'].road,
  'c4-yards': THEMES['c4-yards'].road,
};

/** A polyline as a smooth curve: quadratic segments through the midpoints. */
function smoothPath(ctx: Ctx, pts: Point[]): void {
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let k = 1; k < pts.length - 1; k++) { const m = { x: (pts[k].x + pts[k + 1].x) / 2, y: (pts[k].y + pts[k + 1].y) / 2 }; ctx.quadraticCurveTo(pts[k].x, pts[k].y, m.x, m.y); }
  const z = pts[pts.length - 1]; ctx.lineTo(z.x, z.y);
}

/** Roads cut into the ground, drawn along each route as smooth curves: a
 *  shadowed cut on the uphill side (light from the north-west), a lit bank on
 *  the other, a shoulder, an edge, the surface and dashed ruts. */
export function paintRoads(ctx: CanvasRenderingContext2D, routes: Point[][], st: RoadStyle): void {
  const live = routes.filter((p) => p.length > 0);
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const pass = (w: number, col: string, dx = 0, dy = 0, dash?: number[]): void => {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []);
    for (const p of live) { ctx.save(); ctx.translate(dx, dy); smoothPath(ctx, p); ctx.stroke(); ctx.restore(); }
  };
  pass(36, st.cut || 'rgba(0,0,0,0.22)', 3, 4);
  pass(32, st.bank || 'rgba(255,240,220,0.12)', -2, -2);
  pass(25, st.shoulder);
  pass(20, st.edge || 'rgba(0,0,0,0.28)');
  pass(17, st.surface);
  pass(1.5, st.rut || 'rgba(30,22,16,0.35)', 0, 0, [10, 8]);
  ctx.restore();
}

export { floe as drawFloe };
export { rng, hashStr, inPoly, coastSegs, distSegs };
export type { Mk };
