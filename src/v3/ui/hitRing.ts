// Enemy hit points as a hit ring (concept hp-b, picked by the player on
// 2026-12-08: "We need a better way to show the enemy health bars as it is
// just covering up the artwork"; docs/design/v3-concepts-dec8.md). No bar
// over the art: nothing shows until an enemy is hit. Then a thin ring of
// segments round it, one per hit left (the armoured drone's plate first, in
// blue), pops up, the segment just lost flashing white, and fades out about
// 2 s later. An enemy down to its last hit keeps a pulsing red ring with its
// one segment lit, so it can be picked out at a glance. Bosses keep their
// own big bars (the Dreadnought, its turrets, the Citadel, the rigs, the
// siege battery's gun pit). Render only: nothing in the sim reads it.

import { sizeK, type UnitId } from './scale';

/** The threat a ring belongs to (any threat; a few fields are read). */
export interface HpOwner {
  id: number;
  x: number;
  y: number;
  kind?: string;
}

/** Half the size of the long or wide ones, which the bar's height above
 *  them undersells (the ring goes round them, not through them). */
const REACH: Record<string, number> = { heavy: 40, bomber: 54, strafer: 44, stealthBomber: 58, attackHeli: 40, mothership: 34 };

/** The kinds drawn smaller on the one scale (ui/scale.ts) whose bar sits
 *  where the old, bigger sprite put it: the ring closes in by as much. */
const RING_UNIT: Record<string, UnitId> = {
  heavy: 'heavy', bomber: 'h6', strafer: 'strikeJet', attackHeli: 'attackHeli', mothership: 'mothership', rocketTruck: 'rocketTruck',
  stealthJet: 'stealthJet', spotter: 'spotter', cloud: 'cloud', armored: 'armored', guided: 'guided', scavenger: 'scavenger', drone: 'drone',
};
function ringK(kind: string | undefined): number {
  const id = RING_UNIT[kind ?? ''];
  return id ? sizeK(id) : 1;
}

/** An armoured threat's plate (left, of n), drawn ahead of its hits. */
export type Plate = [number, number];

const HIT = '#ff8a7a';
const PLATE = '#bcd3ea';
const LAST = '255,106,90';

/** How long the ring stays up after a hit, then how long it fades (s). */
export const RING_SHOW = 1.3;
export const RING_FADE = 0.7;

// Each ring remembers the hit points it last drew and when they fell (game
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

/** How strongly the ring shows (0 to 1) this long after a hit; an enemy on
 *  its last hit (of more than one) never drops below a pulse. */
export function ringAlpha(since: number, last: boolean, pulse = 0): number {
  const a = since < RING_SHOW ? 1 : since < RING_SHOW + RING_FADE ? 1 - (since - RING_SHOW) / RING_FADE : 0;
  return last ? Math.max(a, 0.85 + 0.15 * pulse) : a;
}

/** Draw `who`'s hit ring: `hp` of `max` hits left (and its plate). `barY`
 *  is where its old bar sat, which sizes the ring. */
export function drawHitRing(ctx: CanvasRenderingContext2D, who: HpOwner, barY: number, hp: number, max: number, plate?: Plate): void {
  const left = Math.max(0, Math.ceil(hp - 1e-6));
  // How far above the enemy its bar would sit: its rough size.
  // (Round the unit as drawn on the one scale, ui/scale.ts.)
  const f = ringK(who.kind);
  const off = Math.max(18, (who.y - barY) * f, ((REACH[who.kind ?? ''] ?? 0) / 0.78) * f);
  const since = sinceHit(who, hp + (plate ? plate[0] : 0));
  const r = off * 0.78;
  const total = max + (plate ? plate[1] : 0);
  const last = total > 1 && left + (plate ? plate[0] : 0) === 1;
  const a = ringAlpha(since, last, Math.sin(now * 5 + who.id));
  if (a <= 0.01) return;
  const segs: string[] = [];
  if (plate) for (let i = 0; i < plate[1]; i++) segs.push(i < plate[0] ? PLATE : '');
  for (let i = 0; i < max; i++) segs.push(i < left ? HIT : '');
  const n = segs.length;
  const gap = Math.min(0.2, ((Math.PI * 2) / n) * 0.28);
  const seg = (Math.PI * 2) / n;
  // A pop: the ring opens out a little as it flashes up.
  const pop = since < 0.25 ? 1 + 0.18 * (1 - since / 0.25) : 1;
  const R = r * pop;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.lineCap = 'butt';
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.arc(who.x, who.y, R, 0, Math.PI * 2);
  ctx.stroke();
  if (last) {
    // The last hit: the whole ring in red, so a 1-of-8 heavy reads as
    // nearly down as plainly as a 1-of-2 one.
    ctx.strokeStyle = `rgba(${LAST},0.95)`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(who.x, who.y, R, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 4;
  for (let i = 0; i < n; i++) {
    // Clockwise from the top.
    const a0 = -Math.PI / 2 + i * seg + gap / 2;
    const c = segs[i];
    if (!c && last) continue;
    ctx.strokeStyle = c || 'rgba(255,255,255,0.14)';
    ctx.lineWidth = c && last ? 6 : 4;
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

/** The segment a hit just took: the plate's while it stands, else the hull's. */
function lostAt(left: number, max: number, plate?: Plate): number {
  if (plate && left >= max) return plate[0];
  return (plate ? plate[1] : 0) + left;
}
