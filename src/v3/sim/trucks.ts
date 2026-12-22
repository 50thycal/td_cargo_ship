// Trucks keep off each other (log v76; docs/design/v3-playtest-fixes.md,
// "Trucks that overlap"). Every truck that drives a road (a pop-up, a
// runner, a Rocket Truck, in a wave or an event) moves through `driveStep`:
// where the body it would have next step would sink into another truck, it
//
//   1. takes the lane beside the road instead (a lateral offset of one
//      truck's width and a little air, on whichever side is land, centre
//      first; it slides across at LANES.speed), or
//   2. waits where it is, if neither lane is clear (a pop-up behind another
//      at the end of its road, a runner at a pop-up's stop), for at most
//      LANES.holdMax s.
//
// And a truck is not put on its road (`startClear`) while another stands at
// its start: a wave's pop-up tries the map's other roads first (the player:
// "just have the other truck come in from a different way"), then waits.
//
// No dice: the order of the tries is fixed (the centre, the lane it is in,
// then the one on the road's left and the one on its right), so a run plays
// the same every time and the replay is exact.
//
// `LANES.on` is the switch the audit and the tests flip to read the game
// without it.

import { alongPath, rulesFrom } from './game';
import { onLand } from './foes';
import type { Game } from './game';
import { RAIDER_SCALE, ROCKET_SCALE, TRUCK_BODY, TRUCK_GAP, groundBodies, onScreen, overlapDepth, truckBody, truckClear } from './overlap';
import type { Point } from '../data/mapTypes';

export const LANES = {
  /** Trucks keep off each other (log v76). The tests turn it off. */
  on: true,
  /** px/s a truck slides across to the lane beside its road. */
  speed: 90,
  /** The longest a truck waits for the way to clear (s); after that it goes on. */
  holdMax: 10,
  /** Log v95: a truck changes lanes only while it drives, steering: at most
   *  this many px across for each px along (about 31 degrees). */
  steer: 0.6,
  /** Log v95: how far ahead (px, along its road) a truck looks for one in
   *  its way, so it steers into the lane beside in time. */
  look: 90,
  /** Log v95: how fast its nose turns to the way it steers (rad/s). */
  yawRate: 4,
  /** Log v95: stuck this long with no steered way (s), it falls back on the
   *  log v76 rule (sliding across where it stands), so nothing stalls. */
  slideAfter: 2,
  /** Log v106: two trucks each in the other's way (both waiting), the
   *  younger gives way after this long (s): it backs off along its road
   *  while the older one waits, then stands, until the older one is
   *  `yieldClear` px off (or `holdMax` s have gone). */
  yieldAfter: 0.25,
  /** Log v106: how near (px, centre to centre) a waiting older truck must
   *  be for a younger one stuck beside it to give way to it. */
  yieldNear: 120,
  /** Log v106: how far off (px) the older truck must get before the one
   *  that gave way drives on. */
  yieldClear: 130,
};
/** A truck that could not be put on its road waits this long (s) and tries again. */
export const TRUCK_RETRY = 0.25;

/** Where a truck is across its road, and how long it has waited. */
export interface Lane {
  lat?: number;
  held?: number;
  /** Log v106: the older truck it is giving way to, and for how long (s). */
  yieldTo?: number;
  yieldT?: number;
  /** Log v95: its nose turned off the road's heading while it steers across
   *  (rad; drawn and tested with it). */
  yaw?: number;
}

/** The lane's offset: a body's width and a little air. */
export function laneWidth(scale: number): number {
  return TRUCK_BODY.beam * 2 * scale + TRUCK_GAP + 2;
}

/** A pose on a road: `dist` along it, `lat` px to the left of its heading. */
export function roadPose(path: Point[], dist: number, lat: number): { x: number; y: number; heading: number } {
  const p = alongPath(path, dist);
  return { x: p.x - Math.sin(p.heading) * lat, y: p.y + Math.cos(p.heading) * lat, heading: p.heading };
}

const approach = (from: number, to: number, by: number): number => (to > from ? Math.min(to, from + by) : Math.max(to, from - by));

/** One step of a truck along its road, from `dist` to the `want` it would
 *  drive to. Returns the distance it gets to, and sets `lane`. `scale` is
 *  the body it is drawn with (RAIDER_SCALE, ROCKET_SCALE). */
export function driveStep(g: Game, id: number, kind: string, path: Point[], dist: number, want: number, lane: Lane, scale: number, dt: number, to = want): number {
  if (LANES.on && rulesFrom(g, 95)) return steerStep(g, id, kind, path, dist, want, lane, scale, dt, to);
  return slideStep(g, id, kind, path, dist, want, lane, scale, dt);
}

/** Log v95 (the player, Rig Field, wave 9: "the two ballistic missile
 *  launch trucks ... go into each other and just kind of slide backwards, so
 *  make that look more natural"). Before, a truck driving in behind one at
 *  the end of its road waited on the road, and the one in front, done,
 *  slid sideways where it stood into the lane beside and backed out past
 *  it. Now a truck changes lanes only while it drives, steering
 *  (LANES.steer, its nose turned the way it goes), and it looks LANES.look
 *  px ahead: one standing in its way, it steers into the lane beside in
 *  time and parks there, so the one in front backs straight out. With no
 *  steered way it queues behind; standing, it never slides. Stuck
 *  LANES.slideAfter s, the log v76 rule takes over, so nothing stalls. */
function steerStep(g: Game, id: number, kind: string, path: Point[], dist: number, want: number, lane: Lane, scale: number, dt: number, to: number): number {
  const lat0 = lane.lat ?? 0;
  const yaw0 = lane.yaw ?? 0;
  const move = want - dist;
  // Standing (raising, firing, waiting its turn): it stays as it is.
  if (move === 0) return dist;
  const now = roadPose(path, dist, lat0);
  const nowBody = truckBody(id, kind, now.x, now.y, now.heading + yaw0, scale);
  const sign = move > 0 ? 1 : -1;
  const along = underWay(g, path, sign);
  // Log v107: a truck never waits on the one following it down its road.
  // Backing a convoy round a bend, the one behind swung into the leader's
  // way, each waited on the other and the column stood LANES.holdMax (The
  // Gauntlet's Rocket Convoy).
  const follows = (b: { id: number }): boolean => {
    if (!rulesFrom(g, 107) || !along.has(b.id)) return false;
    const d = distOf(g, b.id);
    return d !== undefined && (sign > 0 ? d < dist : d > dist);
  };
  const others = groundBodies(g, false, false).filter((b) => b.id !== id && (b.id < id || overlapDepth(nowBody, b) === 0) && !follows(b));
  // Log v106: giving way to an older truck (see below): back off while it
  // still waits, then stand, until it is clear of this one.
  if (lane.yieldTo !== undefined) {
    const yieldsTo = groundBodies(g, false, false).find((b) => b.id === lane.yieldTo);
    lane.yieldT = (lane.yieldT ?? 0) + dt;
    if (move > 0 && yieldsTo && lane.yieldT < LANES.holdMax && Math.hypot(yieldsTo.x - now.x, yieldsTo.y - now.y) < LANES.yieldClear) {
      lane.held = undefined;
      if (!((laneOf(g, yieldsTo.id)?.held ?? 0) > 0)) return dist;
      // Backing off: where it is clear of the rest, and further from the
      // one it gives way to (they may stand closer than the gap now).
      const back = Math.max(0, dist - move);
      const at = roadPose(path, back, lat0);
      const rest = others.filter((b) => b.id !== yieldsTo.id);
      const further = Math.hypot(yieldsTo.x - at.x, yieldsTo.y - at.y) > Math.hypot(yieldsTo.x - now.x, yieldsTo.y - now.y);
      return back < dist && further && truckClear(truckBody(id, kind, at.x, at.y, at.heading + yaw0, scale), rest) ? back : dist;
    }
    lane.yieldTo = undefined;
    lane.yieldT = undefined;
  }
  const W = laneWidth(scale);
  const across = Math.abs(move) * LANES.steer;
  // Looking ahead (no further than where it is going: `to`, its stop or the
  // road's start), a truck under way the same way on the same road is not
  // in its way (a column drives on together).
  const ahead = sign > 0 ? Math.min(to, want + LANES.look) : Math.max(to, want - LANES.look);
  const aheadOthers = others.filter((b) => !along.has(b.id));
  const clearAhead = (lat: number): boolean => {
    const at = roadPose(path, ahead, lat);
    return truckClear(truckBody(id, kind, at.x, at.y, at.heading, scale), aheadOthers);
  };
  const clearAt = (d: number, lat: number, yaw: number): boolean => {
    const at = roadPose(path, d, lat);
    return truckClear(truckBody(id, kind, at.x, at.y, at.heading + yaw, scale), others);
  };
  // Where its nose points for a step `dl` across: the way it goes.
  // (Backing, it keeps its wheels straight: a turned body swinging its
  // rear round is what wedges two trucks at a crossing.)
  const yawFor = (dl: number): number => {
    const aim = sign > 0 ? Math.atan2(dl, move) : 0;
    return approach(yaw0, aim, LANES.yawRate * dt);
  };
  const tries = [...new Set([0, lat0, W, -W])];
  const go = (lat: number): number => {
    lane.lat = lat === 0 ? undefined : lat;
    const yaw = yawFor(lat - lat0);
    lane.yaw = Math.abs(yaw) < 1e-6 ? undefined : yaw;
    lane.held = undefined;
    return want;
  };
  // A lane clear for the step and LANES.look px on: steer for it.
  for (const c of tries) {
    if (c !== 0 && !laneOk(g, path, want, c)) continue;
    const lat = approach(lat0, c, across);
    if (!clearAhead(c)) continue;
    if (!clearAt(want, lat, yawFor(lat - lat0))) continue;
    return go(lat);
  }
  // None clear that far: on in the lane it is in while the step is clear
  // (it queues up behind the one in its way).
  if (clearAt(want, lat0, yawFor(0))) return go(lat0);
  // Nowhere to go: it waits, its wheels straightening where there is room
  // (a turned body is what wedges two trucks at a crossing); stuck long,
  // the old rule.
  const held = (lane.held ?? 0) + dt;
  lane.held = held;
  // Log v106 (the player, The Kesh Hook, wave 10: "the trucks kinda got
  // stuck together ... it did pass through, but it left a long dead spot"):
  // a runner and a pop-up each stood in the other's way, both waiting out
  // LANES.holdMax (10 s) before one drove through the other. Now, both
  // waiting, the younger gives way: it backs off along its road and lets
  // the older one by.
  if (rulesFrom(g, 106) && move > 0 && held >= LANES.yieldAfter) {
    const older = others
      .filter((b) => b.id < id && Math.hypot(b.x - now.x, b.y - now.y) < LANES.yieldNear && (laneOf(g, b.id)?.held ?? 0) > 0)
      .sort((a, b) => a.id - b.id)[0];
    if (older) {
      lane.yieldTo = older.id;
      lane.yieldT = 0;
      lane.held = undefined;
      return dist;
    }
  }
  if (yaw0 !== 0) {
    const yaw = approach(yaw0, 0, LANES.yawRate * dt);
    if (clearAt(dist, lat0, yaw)) lane.yaw = yaw === 0 ? undefined : yaw;
  }
  if (held < LANES.slideAfter) return dist;
  return slideStep(g, id, kind, path, dist, want, lane, scale, dt);
}

/** The lane state (lat, held, yield) of the truck with this id: a raider's
 *  own, a Rocket Truck's on its foe state. */
function laneOf(g: Game, id: number): Lane | undefined {
  const r = g.raiders.find((x) => x.id === id);
  if (r) return r;
  return g.threats.find((t) => t.id === id && t.kind === 'rocketTruck')?.foe;
}

/** How far along its road the truck with this id is. */
function distOf(g: Game, id: number): number | undefined {
  const r = g.raiders.find((x) => x.id === id);
  if (r) return r.dist;
  return g.threats.find((t) => t.id === id && t.kind === 'rocketTruck')?.foe?.along;
}

/** Is a truck that backs out (a pop-up, a Rocket Truck) on this road? */
function roadTaken(g: Game, path: Point[]): boolean {
  for (const r of g.raiders) if (r.kind === 'popup' && sameRoad(r.path, path)) return true;
  for (const t of g.threats) if (!t.dead && t.kind === 'rocketTruck' && t.foe?.path && sameRoad(t.foe.path, path)) return true;
  return false;
}

export const sameRoad = (a: Point[], b: Point[]): boolean => {
  const n = a.length - 1;
  const m = b.length - 1;
  return a[0].x === b[0].x && a[0].y === b[0].y && a[n].x === b[m].x && a[n].y === b[m].y;
};

/** The trucks driving `sign` way (1: in, -1: backing or driving off) along
 *  this road now. */
function underWay(g: Game, path: Point[], sign: number): Set<number> {
  const out = new Set<number>();
  for (const r of g.raiders) {
    if (r.kind === 'sub' || r.kind === 'parade' || !sameRoad(r.path, path)) continue;
    if (sign > 0 ? r.state === 'drive' : r.state === 'reverse') out.add(r.id);
  }
  for (const t of g.threats) {
    const f = t.foe;
    if (t.dead || t.kind !== 'rocketTruck' || !f?.path || !sameRoad(f.path, path)) continue;
    if (sign > 0 ? f.state === 0 && !(f.stall ?? 0) : f.state === 4) out.add(t.id);
  }
  return out;
}

/** Log v76's step (a log before 95; a log 95 truck stuck LANES.slideAfter s). */
function slideStep(g: Game, id: number, kind: string, path: Point[], dist: number, want: number, lane: Lane, scale: number, dt: number): number {
  const lat0 = lane.lat ?? 0;
  if (!LANES.on || (want === dist && lat0 === 0)) return want;
  // Log v104: a truck whose wait has run out goes on, even while it was
  // nudging across (before, each nudge restarted the wait, so two trucks
  // at a crossing could nudge back and forth for ever: Saltgate Canal,
  // its bent pop-up road).
  const keepWait = rulesFrom(g, 104);
  if (keepWait && (lane.held ?? 0) >= LANES.holdMax) {
    lane.held = (lane.held ?? 0) + dt;
    lane.lat = approach(lat0, 0, LANES.speed * dt) || undefined;
    return want;
  }
  // A truck already sunk into another one that is younger (it came on
  // behind, or the wait ran out on it) does not wait for it: it goes on, and
  // clear. One sunk into an older truck waits for that one to move on.
  const now = roadPose(path, dist, lat0);
  const nowBody = truckBody(id, kind, now.x, now.y, now.heading + (lane.yaw ?? 0), scale);
  const others = groundBodies(g, false, false).filter((b) => b.id !== id && (b.id < id || overlapDepth(nowBody, b) === 0));
  const W = laneWidth(scale);
  // The centre first, then the lane it is in, then the lanes beside the road.
  const tries = [...new Set([0, lat0, W, -W])];
  // (Its nose as it is drawn: a log 95 truck that steered keeps its turn.)
  const yaw = lane.yaw ?? 0;
  const clearAt = (d: number, lat: number): boolean => {
    const at = roadPose(path, d, lat);
    return truckClear(truckBody(id, kind, at.x, at.y, at.heading + yaw, scale), others);
  };
  for (const c of tries) {
    // The lane it is heading for must be clear where it is going, or it
    // slides into a blocked lane.
    if (c !== 0 && !laneOk(g, path, want, c)) continue;
    if (!clearAt(want, c)) continue;
    const lat = approach(lat0, c, LANES.speed * dt);
    // Crossing over: on along the road once the way is clear, else sliding
    // across where it stands.
    if (lat === c || clearAt(want, lat)) {
      lane.lat = lat === 0 ? undefined : lat;
      lane.held = undefined;
      return want;
    }
    if (clearAt(dist, lat)) {
      lane.lat = lat === 0 ? undefined : lat;
      // (Sliding across where it stands is still waiting, log v104.)
      if (!keepWait) lane.held = undefined;
      return dist;
    }
  }
  // Nowhere to go: wait (and, when the wait has run out, go on regardless).
  lane.held = (lane.held ?? 0) + dt;
  if (lane.held < LANES.holdMax) return dist;
  lane.lat = approach(lat0, 0, LANES.speed * dt) || undefined;
  return want;
}

/** Is the lane `lat` px beside the road at `dist` on land, on screen? */
function laneOk(g: Game, path: Point[], dist: number, lat: number): boolean {
  const here = roadPose(path, dist, lat);
  return onScreen(here, -20) && onLand(g, here.x, here.y);
}

/** Is the start of this road clear of every truck (so a truck coming on can
 *  be put there, drawn or not, without sinking into another)? Log v95,
 *  `deadEnd` (a pop-up road: a pop-up or a Rocket Truck drives in, fires
 *  and backs out the way it came): the whole road must be free, so a second
 *  truck never drives in behind one that has to back out past it (Rig
 *  Field's road off the top edge is too short for it to steer round). It
 *  comes by another road, or waits off screen until the first has gone. */
export function startClear(g: Game, path: Point[], rocket: boolean, deadEnd = false): boolean {
  if (!LANES.on) return true;
  if (deadEnd && rulesFrom(g, 95) && roadTaken(g, path)) return false;
  const p = roadPose(path, 0, 0);
  const scale = rocket ? ROCKET_SCALE : RAIDER_SCALE;
  return truckClear(truckBody(-1, 'start', p.x, p.y, p.heading, scale), groundBodies(g, false, false));
}

export { RAIDER_SCALE, ROCKET_SCALE };
