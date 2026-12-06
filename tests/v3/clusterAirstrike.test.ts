// Two pause notes from the player's Behemoth run (2026-12-04), log v91:
// - wave 8: "those cluster munitions ... the one that breaks into like the
//   orange red balls they really like swinging around they take like big
//   loops. It should be our direct path you know."
// - wave 3: "The air strike weapon pickup should be shooting out ammo like
//   the starting [strafing] run. Right now it looks like the plane just hits
//   the enemy munition to destroy it. Also try slowing down the planes a bit
//   too, it's a little too fast."
// A log from before v91 replays by its own rules (Game.logV, rulesFrom).

import { describe, expect, it } from 'vitest';
import { AB } from '../../src/v3/data/abilities';
import { CLUSTER, THREATS } from '../../src/v3/data/config';
import { CARRIER_TARGET, createGame, jetSpeed, rulesFrom, step, tap, type Game, type Ship, type Threat } from '../../src/v3/sim/game';
import { LOG_REPLAYS, LOG_VERSION } from '../../src/v3/sim/playlog';

const DT = 1 / 60;

function quietGame(logV?: number): Game {
  const g = createGame('strait', 1, 1);
  g.queue = [{ at: 1e9, kind: 'drone', base: 0 }];
  g.raiderQueue = [];
  if (logV !== undefined) g.logV = logV;
  return g;
}

function addThreat(g: Game, over: Partial<Threat>): Threat {
  const th: Threat = {
    id: g.nextId++, kind: 'drone', x: 800, y: 300, vx: 0, vy: 0, hp: 1, speed: 0, heading: Math.PI / 2, target: CARRIER_TARGET,
    age: 0, phase: 0, dead: false, sx: 0, sy: 0, ix: 0, iy: 0, dur: 1, apex: 0, spawnT: 0, ...over,
  };
  g.threats.push(th);
  return th;
}

/** A cluster just past a ship and flying away from it, armed: it splits at
 *  once with its ship behind it. Each bomblet's total turn until it dies. */
function splitBehind(logV?: number): { turns: number[]; hit: boolean } {
  const g = quietGame(logV);
  // One ship, placed by hand on the first (straight) lane (hull enough to
  // take every bomblet: a sunk ship sends the last one on elsewhere).
  const s: Ship = { id: 77, x: 800, y: g.map.channels[0].y, d: 840, lat: 0, heading: 0, hp: 9, slot: 0, channel: 0, mult: 1 };
  g.ships = [s];
  const hp = s.hp;
  addThreat(g, { kind: 'cluster', x: s.x + 120, y: s.y - 60, heading: Math.atan2(-60, 120), speed: THREATS.cluster.speed, hp: 1, age: CLUSTER.armAfter + 1, target: s.id });
  const turn = new Map<number, number>();
  const last = new Map<number, number>();
  for (let i = 0; i < 4 / DT && g.phase === 'wave'; i++) {
    step(g, DT);
    for (const th of g.threats) {
      if (th.kind !== 'bomblet' || th.dead) continue;
      const h = last.get(th.id);
      if (h !== undefined) {
        let d = th.heading - h;
        while (d > Math.PI) d -= 2 * Math.PI;
        while (d < -Math.PI) d += 2 * Math.PI;
        turn.set(th.id, (turn.get(th.id) ?? 0) + Math.abs(d));
      } else turn.set(th.id, 0);
      last.set(th.id, th.heading);
    }
  }
  const now = g.ships.find((o) => o.id === s.id);
  return { turns: [...turn.values()], hit: !now || now.hp < hp };
}

describe('log v91: bomblets fly a direct path', () => {
  it('a bomblet fans out from the line to its ship and homes on it without looping', () => {
    const { turns, hit } = splitBehind();
    expect(turns).toHaveLength(CLUSTER.bomblets);
    for (const t of turns) expect(t).toBeLessThan(1);
    expect(hit).toBe(true);
  });

  it('a log from before v91 keeps the old bomblets (they turn round from the cluster heading)', () => {
    const { turns } = splitBehind(88);
    expect(turns).toHaveLength(CLUSTER.bomblets);
    expect(Math.max(...turns)).toBeGreaterThan(2);
  });
});

describe('log v91: the Air Strike jet is slower and shoots', () => {
  function strike(logV?: number) {
    const g = quietGame(logV);
    g.levels.airstrike = 1;
    g.slots.push('airstrike');
    g.weapon = { id: 'airstrike', level: 1, t: 30 };
    const th = addThreat(g, { kind: 'guided', hp: 1, x: 900, y: 250 });
    expect(tap(g, 300, 250, 20)).toBe('fire');
    const jet = g.allies[0];
    let jetAt = NaN;
    let fx: string | undefined;
    for (let i = 0; i < 2 / DT && !th.dead; i++) {
      step(g, DT);
      fx ??= g.fx.find((f) => f.kind === 'rounds' || f.kind === 'tracer')?.kind;
      if (th.dead) jetAt = jet.x;
    }
    return { g, th, gap: th.x - jetAt, fx };
  }

  it('flies at AB.airstrike.pace of the old speed and fires rounds that hit from well ahead of the nose', () => {
    const { g, th, gap, fx } = strike();
    expect(rulesFrom(g, 91)).toBe(true);
    expect(jetSpeed(g)).toBeCloseTo(AB.airstrike.speed * AB.airstrike.pace);
    expect(AB.airstrike.pace).toBeGreaterThanOrEqual(0.75);
    expect(AB.airstrike.pace).toBeLessThanOrEqual(0.8);
    expect(th.dead).toBe(true);
    expect(fx).toBe('rounds');
    // Hit by its rounds while the jet is still short of it.
    expect(gap).toBeGreaterThan(60);
    expect(gap).toBeLessThanOrEqual(AB.airstrike.guns);
  });

  it('a log from before v91 keeps the old jet: full speed, hits what it passes over', () => {
    const { g, th, gap, fx } = strike(88);
    expect(rulesFrom(g, 91)).toBe(false);
    expect(jetSpeed(g)).toBe(AB.airstrike.speed);
    expect(th.dead).toBe(true);
    expect(fx).toBe('tracer');
    expect(Math.abs(gap)).toBeLessThanOrEqual(40 + AB.airstrike.speed * DT);
  });

  it('this build writes v97 logs (log v92, v93, v94 and v97 on top of it) and still replays the older ones, v91 among them', () => {
    expect(LOG_VERSION).toBe(97);
    expect(LOG_REPLAYS).toContain(91);
    expect(LOG_REPLAYS).toContain(88);
  });
});
