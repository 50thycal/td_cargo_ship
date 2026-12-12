// The 2026-12-04 campaign playthrough's notes (docs/design/v3-playtest-fixes.md,
// log v86):
// - Lee of Marrow, wave 10: "for the aircraft attack or weapon pick up the
//   Napal from the level three destroy missiles and drone like flying
//   projectiles. It should only hurt like vehicles like things on the ground or
//   like submarine."
// - The Island, wave 3: "The attack submarine shot the torpedoes and they did
//   not hit my carrier. They just overlapped and crossed over it. They should
//   explode it" and "make sure those attack submarines are aware where the
//   carrier is and aiming for it though aiming around it if they need".

import { describe, expect, it } from 'vitest';
import { NAPALM_BURNS, CARRIER_TARGET, createGame, step, type Game, type Threat } from '../../src/v3/sim/game';
import { launchFoe, torpedoRoute } from '../../src/v3/sim/foes';
import { THREATS } from '../../src/v3/data/config';
import { FOE } from '../../src/v3/data/foes';

const DT = 1 / 60;

function quietGame(map: 'strait' | 'island', seed = 1): Game {
  const g = createGame(map, seed, 1);
  g.queue = [{ at: 1e9, kind: 'drone', base: 0 }];
  g.raiderQueue = [];
  for (let i = 0; i < 20 / DT && g.phase === 'wave'; i++) step(g, DT);
  g.threats = [];
  g.carrierHp = 999;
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

describe('napalm burns the ground and the water, not what flies', () => {
  it('a burning row leaves drones and missiles alone and scorches a mine and a speedboat', () => {
    const g = quietGame('strait');
    g.fields.push({ kind: 'burn', x1: 600, y1: 400, x2: 1000, y2: 400, hw: 60, t: 0, life: 2, tick: 0, level: 3 });
    const air = (['drone', 'ballistic', 'guided', 'supersonic', 'heavy', 'cluster', 'bomblet', 'minidrone'] as const).map((kind, i) =>
      addThreat(g, { kind, x: 640 + i * 40, y: 400, hp: 1, speed: 0 }));
    const ground = (['mine', 'fastboat'] as const).map((kind, i) => addThreat(g, { kind, x: 700 + i * 100, y: 420, hp: 1, speed: 0 }));
    for (let i = 0; i < 0.6 / DT; i++) step(g, DT);
    for (const th of air) expect(th.dead, th.kind).toBe(false);
    for (const th of ground) expect(th.dead, th.kind).toBe(true);
  });

  it('no flying kind is in the burn list', () => {
    for (const k of ['drone', 'ballistic', 'guided', 'supersonic', 'heavy', 'cluster', 'bomblet', 'minidrone', 'mothership', 'strafer', 'bomber', 'heliRocket', 'torpedo', 'attackHeli']) {
      expect(NAPALM_BURNS.has(k as Threat['kind']), k).toBe(false);
    }
  });
});

describe('torpedoes hit the carrier', () => {
  it('a torpedo run straight over the carrier explodes on it and costs it hit points', () => {
    const g = quietGame('island');
    g.ships = [];
    const c = g.map.carrier;
    g.carrierHp = 12;
    const t = addThreat(g, {
      kind: 'torpedo', x: c.x - 200, y: c.y, speed: 120, heading: 0, target: CARRIER_TARGET, hp: 1,
      foe: { state: 0, t: 0, n: 0, px: c.x, py: c.y, link: 0, sx: c.x - 200, sy: c.y, along: 500 },
    });
    for (let i = 0; i < 4 / DT && !t.dead; i++) step(g, DT);
    expect(t.dead).toBe(true);
    expect(g.carrierHp).toBe(12 - THREATS.torpedo.damage);
    expect(t.x).toBeLessThan(c.x + 100);
  });

  it('a sub with no ship to aim at fires at the carrier, and it lands', () => {
    const g = quietGame('island');
    g.ships = [];
    const c = g.map.carrier;
    g.carrierHp = 12;
    launchFoe(g, { at: 0, kind: 'torpedoSub', base: -1 });
    const S = FOE.torpedoSub;
    const seen: Threat[] = [];
    for (let i = 0; i < (S.warn + S.fireAt + S.aim + 2 * S.stagger + 40) / DT; i++) {
      step(g, DT);
      for (const t of g.threats) if (t.kind === 'torpedo' && !seen.includes(t)) seen.push(t);
    }
    expect(seen.length).toBeGreaterThan(0);
    for (const t of seen) expect(t.target).toBe(CARRIER_TARGET);
    expect(g.carrierHp).toBeLessThan(12);
    expect(c.y).toBeGreaterThan(0);
  });

  it('with a headland between a sub and the carrier the torpedo is aimed round it', () => {
    const g = quietGame('island');
    const c = g.map.carrier;
    // A block of land straight over the line from a sub to the carrier.
    const from = { x: c.x - 420, y: c.y - 40 };
    g.map = {
      ...g.map,
      land: [...g.map.land, { side: 'enemy', points: [
        { x: c.x - 270, y: c.y - 150 }, { x: c.x - 190, y: c.y - 150 }, { x: c.x - 190, y: c.y + 60 }, { x: c.x - 270, y: c.y + 60 },
      ] }],
    };
    const r = torpedoRoute(g, from, { x: c.x, y: c.y });
    expect(r).not.toBeNull();
    expect(r!.via).toBeDefined();
  });

  it('a torpedo with a bend runs to the corner, then on to the carrier and hits it', () => {
    const g = quietGame('island');
    g.ships = [];
    const c = g.map.carrier;
    g.carrierHp = 12;
    const from = { x: c.x - 300, y: c.y - 200 };
    const via = { x: c.x - 300, y: c.y };
    const t = addThreat(g, {
      kind: 'torpedo', x: from.x, y: from.y, speed: 150, heading: Math.PI / 2, target: CARRIER_TARGET, hp: 1,
      foe: { state: 0, t: 0, n: 0, px: c.x, py: c.y, link: 0, sx: from.x, sy: from.y, along: 220, wx: via.x, wy: via.y },
    });
    for (let i = 0; i < 12 / DT && !t.dead; i++) step(g, DT);
    expect(t.dead).toBe(true);
    expect(g.carrierHp).toBe(12 - THREATS.torpedo.damage);
  });
});
