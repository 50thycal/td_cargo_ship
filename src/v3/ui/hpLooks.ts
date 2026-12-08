// Enemy hit-point concepts (concept round 2026-12-08, the player: "We need a
// better way to show the enemy health bars as it is just covering up the
// artwork"). Three render-only alternatives to the pip bar above each enemy
// (render.ts hpPips), switched by ?hp=a|b|c (ui/looks.ts); off, the bar is
// drawn as before. Nothing in the sim reads them.
//   a  Battle damage: no bar. Each hit taken leaves a scorch mark on the
//      art, smoke trails it thicker as it weakens, and on its last hit it
//      burns.
//   b  Hit ring: no bar. A thin ring of segments round the enemy, one per
//      hit, flashes up when it is hit and fades out; it stays on, dim, while
//      the enemy is down to its last hit.
//   c  Under-strip: a small, low-key row of pips under the enemy (not over
//      it), brightening for a moment when it is hit; single-hit enemies and
//      two-hit ones at full health show none.

/** The threat a bar belongs to (any threat; a few fields are read). */
export interface HpOwner {
  id: number;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  heading?: number;
  kind?: string;
}

/** Half the size of the long or wide ones, which the bar's height above
 *  them undersells (the ring goes round them, not through them). */
const REACH: Record<string, number> = { heavy: 40, bomber: 54, strafer: 44, stealthBomber: 58, attackHeli: 40, mothership: 34 };

/** An armoured threat's plate (left, of n), drawn ahead of its hits. */
export type Plate = [number, number];

const HIT = '#ff8a7a';
const PLATE = '#bcd3ea';

// Each bar remembers the hit points it last drew and when they fell (game
// seconds), so a hit can flash without the sim keeping a hit clock.
let now = 0;
const seen = new Map<number, { hp: number; at: number }>();

/** The frame's game time (render.ts drawFrame sets it). */
export function hpClock(t: number): void {
  if (t < now) seen.clear(); // a new run
  now = t;
  if (seen.size > 600) seen.clear();
}

/** Seconds since this threat last lost a hit point (Infinity if never). */
function sinceHit(who: HpOwner, hp: number): number {
  const s = seen.get(who.id);
  if (!s) {
    seen.set(who.id, { hp, at: -Infinity });
    return Infinity;
  }
  if (hp < s.hp - 1e-6) s.at = now;
  s.hp = hp;
  return now - s.at;
}

/** A small stable random number for this threat. */
function rnd(id: number, k: number): number {
  const s = Math.sin(id * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function headingOf(who: HpOwner): number {
  const vx = who.vx ?? 0;
  const vy = who.vy ?? 0;
  return vx || vy ? Math.atan2(vy, vx) : (who.heading ?? 0);
}

export function drawHpLook(
  ctx: CanvasRenderingContext2D,
  style: 'a' | 'b' | 'c',
  who: HpOwner,
  barY: number,
  hp: number,
  max: number,
  plate?: Plate,
): void {
  const left = Math.max(0, Math.ceil(hp - 1e-6));
  // How far above the enemy its bar would sit: its rough size.
  const off = Math.max(18, who.y - barY, (REACH[who.kind ?? ''] ?? 0) / 0.78);
  const since = sinceHit(who, hp + (plate ? plate[0] : 0));
  if (style === 'a') return battleDamage(ctx, who, left, max, off * 0.62);
  if (style === 'b') return hitRing(ctx, who, left, max, off * 0.78, since, plate);
  return underStrip(ctx, who, left, max, who.y + off * 0.72, since, plate);
}

// --- a: battle damage on the art ---------------------------------------------

function battleDamage(ctx: CanvasRenderingContext2D, who: HpOwner, left: number, max: number, r: number): void {
  const lost = max - left;
  if (lost <= 0 || max <= 1) return;
  const dmg = lost / max;
  const back = headingOf(who) + Math.PI;
  const bx = Math.cos(back);
  const by = Math.sin(back);
  ctx.save();
  // Smoke streaming off it, thicker and darker the more it has taken.
  const puffs = 2 + Math.round(dmg * 6);
  const step = r * 0.55;
  const drift = (now * 38) % step;
  for (let i = puffs - 1; i >= 0; i--) {
    const d = r * 0.35 + i * step + drift;
    const wob = Math.sin(now * 3 + i * 1.7 + who.id) * r * 0.12 * (1 + i * 0.3);
    const px = who.x + bx * d - by * wob;
    const py = who.y + by * d + bx * wob;
    const rad = r * (0.22 + 0.09 * i) * (0.8 + 0.5 * dmg);
    const fade = 1 - (i + drift / step) / (puffs + 0.5);
    const grey = Math.round(105 - 70 * dmg);
    ctx.fillStyle = `rgba(${grey},${grey - 4},${grey - 8},${((0.4 + 0.4 * dmg) * fade).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  // A scorch mark for each hit taken, with a glowing ember in it.
  const marks = Math.min(lost, 6);
  for (let k = 0; k < marks; k++) {
    const a = rnd(who.id, k) * Math.PI * 2;
    const d = r * (0.15 + 0.4 * rnd(who.id, k + 9));
    const mx = who.x + Math.cos(a) * d;
    const my = who.y + Math.sin(a) * d;
    const mr = r * (0.2 + 0.08 * rnd(who.id, k + 3));
    // A soft-edged burn: dark in the middle, feathered out over the paint.
    const burn = ctx.createRadialGradient(mx, my, 0, mx, my, mr * 1.5);
    burn.addColorStop(0, 'rgba(14,10,8,0.85)');
    burn.addColorStop(0.55, 'rgba(30,22,16,0.5)');
    burn.addColorStop(1, 'rgba(30,22,16,0)');
    ctx.fillStyle = burn;
    ctx.beginPath();
    ctx.ellipse(mx, my, mr * 1.5, mr * 1.1, a, 0, Math.PI * 2);
    ctx.fill();
    const glow = 0.55 + 0.45 * Math.sin(now * 9 + k * 2.3 + who.id);
    ctx.fillStyle = `rgba(255,${Math.round(120 + 60 * glow)},60,${(0.55 + 0.4 * glow).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(mx, my, mr * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  // On its last hit it burns: flames licking back off it, sparks.
  if (left === 1) {
    for (let f = 0; f < 3; f++) {
      const flick = 0.75 + 0.25 * Math.sin(now * 17 + f * 2.1 + who.id);
      const fx = who.x + (rnd(who.id, 20 + f) - 0.5) * r * 0.6;
      const fy = who.y + (rnd(who.id, 30 + f) - 0.5) * r * 0.6;
      const len = r * (0.8 + 0.3 * f) * flick;
      const w = r * 0.26;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(back + (f - 1) * 0.25);
      ctx.fillStyle = 'rgba(255,110,40,0.85)';
      ctx.beginPath();
      ctx.moveTo(-w * 0.4, -w);
      ctx.quadraticCurveTo(len * 0.5, -w * 0.9, len, 0);
      ctx.quadraticCurveTo(len * 0.5, w * 0.9, -w * 0.4, w);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,226,120,0.95)';
      ctx.beginPath();
      ctx.moveTo(0, -w * 0.5);
      ctx.quadraticCurveTo(len * 0.35, -w * 0.4, len * 0.6, 0);
      ctx.quadraticCurveTo(len * 0.35, w * 0.4, 0, w * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#ffe9a8';
    for (let s = 0; s < 4; s++) {
      const ph = (now * 2.2 + rnd(who.id, 40 + s)) % 1;
      const a = back + (rnd(who.id, 50 + s) - 0.5) * 2.2;
      const d = r * (0.3 + 1.2 * ph);
      ctx.globalAlpha = 1 - ph;
      ctx.fillRect(who.x + Math.cos(a) * d - 1.5, who.y + Math.sin(a) * d - 1.5, 3, 3);
    }
  }
  ctx.restore();
}

/** The segment a hit just took: the plate's while it stands, else the hull's. */
function lostAt(left: number, max: number, plate?: Plate): number {
  if (plate && left >= max) return plate[0];
  return (plate ? plate[1] : 0) + left;
}

// --- b: the hit ring ----------------------------------------------------------

const SHOW = 1.3;
const FADE = 0.7;

function hitRing(ctx: CanvasRenderingContext2D, who: HpOwner, left: number, max: number, r: number, since: number, plate?: Plate): void {
  let a = since < SHOW ? 1 : since < SHOW + FADE ? 1 - (since - SHOW) / FADE : 0;
  // On its last hit the ring stays, dim and slowly pulsing.
  if (left === 1 && max > 1) a = Math.max(a, 0.45 + 0.2 * Math.sin(now * 5 + who.id));
  if (a <= 0.01) return;
  const segs: string[] = [];
  if (plate) for (let i = 0; i < plate[1]; i++) segs.push(i < plate[0] ? PLATE : '');
  for (let i = 0; i < max; i++) segs.push(i < left ? HIT : '');
  const n = segs.length;
  const gap = Math.min(0.2, (Math.PI * 2) / n * 0.28);
  const seg = (Math.PI * 2) / n;
  // A pop: the ring opens out a little as it flashes up.
  const pop = since < 0.25 ? 1 + 0.18 * (1 - since / 0.25) : 1;
  const R = r * pop;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.lineCap = 'butt';
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.arc(who.x, who.y, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  for (let i = 0; i < n; i++) {
    // Clockwise from the top.
    const a0 = -Math.PI / 2 + i * seg + gap / 2;
    ctx.strokeStyle = segs[i] || 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(who.x, who.y, R, a0, a0 + seg - gap);
    ctx.stroke();
  }
  // The segment just lost flashes white.
  if (since < 0.35) {
    const i = lostAt(left, max, plate);
    const a0 = -Math.PI / 2 + i * seg + gap / 2;
    ctx.globalAlpha = a * (1 - since / 0.35);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(who.x, who.y, R + 3, a0, a0 + seg - gap);
    ctx.stroke();
  }
  ctx.restore();
}

// --- c: the under-strip -------------------------------------------------------

function underStrip(ctx: CanvasRenderingContext2D, who: HpOwner, left: number, max: number, y: number, since: number, plate?: Plate): void {
  if (max <= 1) return;
  const full = left >= max && (!plate || plate[0] >= plate[1]);
  if (full && max <= 2) return;
  const cols: string[] = [];
  if (plate) for (let i = 0; i < plate[1]; i++) cols.push(i < plate[0] ? PLATE : 'p');
  for (let i = 0; i < max; i++) cols.push(i < left ? HIT : 'h');
  const n = cols.length;
  const pw = n <= 6 ? 8.5 : Math.max(4.5, (60 - (n - 1) * 2) / n);
  const ph = 6;
  const gap = 2;
  const w = n * pw + (n - 1) * gap;
  // Quiet at full health, bright for a moment after a hit, then settled.
  const flash = since < 0.6 ? 1 - since / 0.6 : 0;
  const alpha = full ? 0.5 : 0.8 + 0.2 * flash;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.roundRect(who.x - w / 2 - 2.5, y - 2.5, w + 5, ph + 5, 4);
  ctx.fill();
  for (let i = 0; i < n; i++) {
    const x = who.x - w / 2 + i * (pw + gap);
    const c = cols[i];
    if (c === 'p' || c === 'h') {
      ctx.strokeStyle = c === 'p' ? 'rgba(188,211,234,0.45)' : 'rgba(255,138,122,0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, pw - 1, ph - 1);
    } else {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, pw, ph);
    }
  }
  if (flash > 0) {
    const x = who.x - w / 2 + lostAt(left, max, plate) * (pw + gap);
    ctx.globalAlpha = flash;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - 1, pw + 2, ph + 2);
  }
  ctx.restore();
}
