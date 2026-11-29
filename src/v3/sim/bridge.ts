// The Sharra Delta's boss (log v79, docs/design/v3-ch4-delta.md): a stone
// bridge crosses the river, and in each boss round spans are dropped across
// the water, one more a round. A hull waits short of a standing span (game.ts
// stopAt) until it is cut; the bridge's guards send drones off its
// abutments at the ships held there until its last span falls. A span counts
// shots (game.ts spanShot): any weapon's shot is one, so any kit can cut it;
// the Charge Lance's charged shots count what they carry (3 and 6), so one
// full lance cuts a whole span.
//
// events.ts plays the steps (`lit`, `drop`, `guard`); this file does what
// they do. Pure and deterministic like the rest of the sim.

import { BRIDGE } from '../data/config';
import type { BossRound } from '../data/encounters';
import type { Point } from '../data/maps';
import { laneLength, lanePoint } from './lanes';
import { CARRIER_TARGET, addFx, cue, spawnThreat, structure, targetPos, type Game, type Ship, type Threat } from './game';

type Bridge = NonNullable<BossRound['bridge']>;

/** The distances along `ch`'s lane where it crosses the vertical line x, in
 *  the order the ships reach them (a river that winds back on itself crosses
 *  it once a leg). */
export function crossings(g: Game, ch: number, x: number): number[] {
  const lane = g.map.channels[ch];
  const len = laneLength(lane);
  const out: number[] = [];
  let prev = lanePoint(lane, 0).x - x;
  for (let d = 4; d <= len; d += 4) {
    const cur = lanePoint(lane, d).x - x;
    if (prev !== 0 && prev * cur <= 0) out.push(d - 4 + (4 * Math.abs(prev)) / (Math.abs(prev) + Math.abs(cur) || 1));
    prev = cur;
  }
  return out;
}

/** Where the bridge's spans lie for a round: a point on the lane, and the
 *  lane's heading there, for each crossing the round names. */
export function spanSites(g: Game, B: Bridge): { d: number; leg: number; p: Point; heading: number }[] {
  const all = crossings(g, 0, B.x);
  return B.legs.flatMap((leg) => {
    const d = all[leg];
    if (d === undefined) return [];
    const p = lanePoint(g.map.channels[0], d);
    return [{ d, leg, p: { x: p.x, y: p.y }, heading: Math.atan2(p.ty, p.tx) }];
  });
}

/** The spans standing now. */
export function spansUp(g: Game): Threat[] {
  return g.threats.filter((t) => t.kind === 'span' && !t.dead && !!t.span);
}

/** `build`: the bridge rises across the river (the drawing's, nothing else:
 *  the spans are what stops the ships). */
export function buildBridge(g: Game, B: Bridge): void {
  g.bridge = { x: B.x, t0: g.t, end: -1 };
  cue(g, 'raid.warning', B.x, g.map.carrier.y);
}

/** `lit`: the spans-to-be are marked over the water, a warning. */
export function lightSpans(g: Game, B: Bridge): void {
  const sites = spanSites(g, B);
  for (const s of sites) {
    addFx(g, 'launch', s.p.x, s.p.y, { life: B.warn, r: BRIDGE.reach });
    addFx(g, 'text', s.p.x, s.p.y - BRIDGE.reach - 16, { life: B.warn, text: 'SPAN DROPS' });
  }
  if (sites[0]) cue(g, 'raid.warning', sites[0].p.x, sites[0].p.y);
}

/** `drop`: the round's spans come down across the river. A span already
 *  standing at a crossing is left. Returns how many came down. */
export function dropSpans(g: Game, B: Bridge): number {
  let n = 0;
  const sites = spanSites(g, B);
  if (sites.length && !g.seen.has('span')) {
    g.seen.add('span');
    g.events.push({ kind: 'debut', threat: 'span' });
  }
  for (const s of sites) {
    if (spansUp(g).some((t) => t.span!.leg === s.leg)) continue;
    const th = structure(g, 'span', s.p.x, s.p.y, B.hp);
    th.maxHp = B.hp;
    th.heading = s.heading;
    th.span = { ch: 0, d: s.d, leg: s.leg, t0: g.t };
    g.threats.push(th);
    if (g.tel) g.tel.spawn(g, th, 'structure');
    addFx(g, 'splash', s.p.x, s.p.y, { life: 1.4, r: 70 });
    cue(g, 'structure.down', s.p.x, s.p.y);
    n++;
  }
  return n;
}

/** The ship held at a span, the one at the head of the queue: the furthest
 *  along short of it (none: no one is waiting). */
export function heldAt(g: Game, span: Threat): Ship | undefined {
  const d = span.span!.d;
  let best: Ship | undefined;
  for (const s of g.ships) if (s.channel === span.span!.ch && s.d < d + 30 && s.d > d - 700 && (!best || s.d > best.d)) best = s;
  return best;
}

/** `guard`: a volley off the bridge's abutments: `size` drones from each
 *  standing span, at the ships waiting at it. A span cut sends none.
 *  Returns how many were sent. */
export function guardVolley(g: Game, B: Bridge, k: number): number {
  let sent = 0;
  for (const span of spansUp(g)) {
    if (span.age < BRIDGE.drop) continue;
    const ship = heldAt(g, span);
    const side = (k + span.span!.leg) % 2 ? 1 : -1;
    for (let i = 0; i < B.guard.size; i++) {
      const th = spawnThreat(g, 'drone', span.x + (i - (B.guard.size - 1) / 2) * 16, span.y + side * BRIDGE.post, 'base');
      th.target = ship ? ship.id : CARRIER_TARGET;
      const tp = targetPos(g, th);
      th.heading = Math.atan2(tp.y - th.y, tp.x - th.x);
      sent++;
    }
    span.shotT = g.t;
  }
  return sent;
}

/** The round is over: any span still standing is lifted clear, and the
 *  ships sail on. */
export function liftSpans(g: Game): void {
  if (g.bridge && g.bridge.end < 0) g.bridge.end = g.t;
  for (const th of spansUp(g)) {
    th.dead = true;
    addFx(g, 'splash', th.x, th.y, { life: 1.2, r: 60 });
  }
  g.threats = g.threats.filter((t) => !t.dead);
}
