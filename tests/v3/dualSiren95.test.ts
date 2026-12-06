// Log v95 (docs/design/v3-playtest-fixes.md, "Log v95"): the player's Rig
// Field and Black Strait runs of 2026-12-06.
// (1) Dual Wield's levels redone: "level one is just you're allowed to have
//     two weapons at the same time ... your weapons that are picked up
//     during dual wield will match the same duration ... level two, the dual
//     wield will last an extra two seconds longer for each weapon pick up
//     grabbed during the duration of dual wield, and then level three it
//     will be times two weapon drops".
// (2) "on the siren bonus round if the players survive, they get their lives
//     reset total".
// (3) Trucks: "the two ballistic missile launch trucks ... go into each other
//     and just kind of slide backwards".
// Each gated on the log's version: a v94 game plays as it did.

import { describe, expect, it } from 'vitest';
import { AB, WEAPON, type AbilityId } from '../../src/v3/data/abilities';
import { startBonus } from '../../src/v3/sim/events';
import { createGame, step, tap, type Game, type Raider } from '../../src/v3/sim/game';
import { LANES, startClear } from '../../src/v3/sim/trucks';
import { MAP_ORDER, type MapId } from '../../src/v3/data/maps';
import { playReportRun } from '../../src/v3/sim/mapReportPlay';
import { PLAYER_ARMORY } from '../../tools/v3/bot-fit/measure';

const DT = 1 / 60;
const run = (g: Game, seconds: number) => {
  for (let i = 0; i < Math.round(seconds / DT) && g.phase === 'wave'; i++) step(g, DT);
};

function quietGame(v?: number): Game {
  const g = createGame('strait', 1, 1);
  if (v !== undefined) g.logV = v;
  g.queue = [{ at: 1e9, kind: 'drone', base: 0 }];
  g.raiderQueue = [];
  return g;
}

function pickUp(g: Game, id: AbilityId, level = 1): void {
  g.levels[id] = level;
  if (!g.slots.includes(id)) g.slots.push(id);
  g.pickups.push({ id: g.nextId++, kind: 'weapon', weapon: id, x: 300, y: 600, age: 0 });
  expect(tap(g, 300, 600, 30)).toBe('pickup');
}

describe('Dual Wield, log v95', () => {
  it('level 1: 15 s; a weapon picked up during it lasts exactly the time it has left, and adds none', () => {
    const g = quietGame();
    pickUp(g, 'railgun');
    pickUp(g, 'dualWield', 1);
    expect(g.boost!.t).toBeCloseTo(WEAPON.time, 5);
    run(g, 6);
    pickUp(g, 'scatter');
    expect(g.boost!.t).toBeCloseTo(WEAPON.time - 6, 1);
    run(g, 0.1);
    expect(g.weapon2!.t).toBeCloseTo(g.boost!.t, 1);
    // The same weapon again: still nothing added at level 1.
    pickUp(g, 'scatter');
    expect(g.boost!.t).toBeCloseTo(WEAPON.time - 6.1, 1);
    run(g, WEAPON.time - 6);
    expect(g.boost).toBeNull();
    expect(g.weapon).toBeNull();
    expect(g.weapon2).toBeNull();
  });

  it('level 2: each weapon picked up during it adds 2 s, to it and both hands (the same weapon again too)', () => {
    const g = quietGame();
    pickUp(g, 'railgun');
    pickUp(g, 'dualWield', 2);
    expect(g.boost!.t).toBeCloseTo(WEAPON.time, 5);
    expect(AB.dualWield.extend[1]).toBe(2);
    run(g, 5);
    pickUp(g, 'scatter');
    pickUp(g, 'scatter');
    pickUp(g, 'railgun');
    expect(g.boost!.t).toBeCloseTo(WEAPON.time - 5 + 6, 1);
    expect(g.weapon!.t).toBeCloseTo(g.boost!.t, 5);
    expect(g.weapon2!.t).toBeCloseTo(g.boost!.t, 5);
    expect(g.fx.some((f) => f.kind === 'text' && f.text === '+2 S DUAL WIELD')).toBe(true);
    // Both hands last the longer time and end with it.
    run(g, WEAPON.time + 0.5);
    expect(g.weapon?.id).toBe('railgun');
    expect(g.weapon2?.id).toBe('scatter');
    run(g, 1);
    expect(g.boost).toBeNull();
    expect(g.weapon).toBeNull();
  });

  it('MAX (Arsenal Drop): the 2 s a pickup too, and weapons drop 2x as often', () => {
    expect(AB.dualWield.extend[2]).toBe(2);
    expect(AB.dualWield.drops).toEqual([1, 1, 2]);
    const g = quietGame();
    pickUp(g, 'railgun');
    pickUp(g, 'dualWield', 3);
    pickUp(g, 'scatter');
    expect(g.boost!.t).toBeCloseTo(WEAPON.time + 2, 5);
  });

  it('a v94 game keeps the old levels: 20 s from level 2, and a pickup adds nothing', () => {
    const g = quietGame(94);
    pickUp(g, 'railgun');
    pickUp(g, 'dualWield', 2);
    expect(g.boost!.t).toBeCloseTo(WEAPON.time * (4 / 3), 5);
    pickUp(g, 'scatter');
    expect(g.boost!.t).toBeCloseTo(WEAPON.time * (4 / 3), 5);
  });
});

/** The Siren Field, straight after wave 6 on `map`, with ships already lost. */
function sirenGame(map: MapId, v?: number): Game {
  const g = createGame(map, 3, 7);
  if (v !== undefined) g.logV = v;
  g.tempo = { ...g.tempo, lossLimit: 999 };
  g.carrierHp = 999;
  g.wave = 6;
  g.lost = 3;
  startBonus(g, 'siren-field');
  g.event!.t0 = 0;
  return g;
}

describe('the Siren Field survived restores the convoy (log v95)', () => {
  for (const map of ['lantern', 'crossing', 'rigs'] as MapId[]) {
    it(`${map}: every life back, the hulls mended, the carrier full, and it says so`, () => {
      const g = sirenGame(map);
      let restored = false;
      for (let i = 0; i < 120 / DT && g.phase === 'wave'; i++) {
        // Clear the board as it comes (a player who survives it).
        for (const t of g.threats) if (t.kind !== 'lure') t.dead = true;
        for (const t of g.threats) if (t.kind === 'lure') t.hp = 0;
        step(g, DT);
        if (g.events.some((e) => e.kind === 'restore' && e.bonus === 'siren-field')) restored = true;
      }
      expect(g.phase).toBe('draft');
      expect(g.eventLog.some((e) => e.id === 'siren-field')).toBe(true);
      expect(restored).toBe(true);
      expect(g.lossBase).toBe(g.lost);
      expect(g.carrierHp).toBeGreaterThanOrEqual(g.stats.carrierHp);
      for (const s of g.ships) expect(s.hp).toBeGreaterThanOrEqual(g.stats.shipHp);
    });
  }

  it('a v94 game: no restore', () => {
    const g = sirenGame('lantern', 94);
    for (let i = 0; i < 120 / DT && g.phase === 'wave'; i++) {
      for (const t of g.threats) if (t.kind !== 'lure') t.dead = true;
      for (const t of g.threats) if (t.kind === 'lure') t.hp = 0;
      step(g, DT);
    }
    expect(g.phase).toBe('draft');
    expect(g.lossBase).toBe(0);
  });
});

describe('trucks, log v95', () => {
  it('a pop-up road with a truck still on it is taken (a v94 game looked at its start only)', () => {
    const g = createGame('rigs', 1, 9);
    const road = g.map.roads.popups[0];
    const path = [road.from, road.to];
    const len = Math.hypot(road.to.x - road.from.x, road.to.y - road.from.y);
    const r = { id: g.nextId++, kind: 'popup', x: road.to.x, y: road.to.y, heading: 0, state: 'fire', t: 0, path, dist: len, length: len, stops: [], rounds: [], units: [], fireT: 0 } as unknown as Raider;
    g.raiders.push(r);
    expect(startClear(g, path, false, true)).toBe(false);
    g.logV = 94;
    expect(startClear(g, path, false, true)).toBe(true);
  });

  // Every map's bot run (seed 900, campaign and card): no truck slides across
  // its road while standing, and none backs out past one driving in.
  it('no truck slides across standing, none backs past one driving in, on any map', { timeout: 900_000 }, () => {
    const bad: string[] = [];
    for (const map of MAP_ORDER)
      for (const campaign of [false, true]) {
        const prev = new Map<number, { d: number; lat: number; held: number }>();
        playReportRun(map, 900, {
          armory: PLAYER_ARMORY,
          ...(campaign ? { campaign: true } : {}),
          onStep: (g) => {
            const items: { id: number; d: number; lat: number; back: boolean; held: number; x: number; y: number; road: string }[] = [];
            for (const r of g.raiders)
              if (r.kind !== 'sub' && r.kind !== 'parade') items.push({ id: r.id, d: r.dist, lat: r.lat ?? 0, back: r.state === 'reverse', held: r.held ?? 0, x: r.x, y: r.y, road: JSON.stringify([r.path[0], r.path[r.path.length - 1]]) });
            for (const t of g.threats)
              if (t.kind === 'rocketTruck' && !t.dead && t.foe?.path) items.push({ id: t.id, d: t.foe.along ?? 0, lat: t.foe.lat ?? 0, back: t.foe.state === 4, held: t.foe.held ?? 0, x: t.x, y: t.y, road: JSON.stringify([t.foe.path[0], t.foe.path[t.foe.path.length - 1]]) });
            for (const it of items) {
              const p = prev.get(it.id);
              // (A truck stuck LANES.slideAfter s falls back on the old rule.)
              if (p && it.lat !== p.lat && it.d === p.d && p.held < LANES.slideAfter - 1e-9) bad.push(`${map}${campaign ? ' campaign' : ''} wave ${g.wave}: #${it.id} slid across standing`);
              prev.set(it.id, { d: it.d, lat: it.lat, held: it.held });
            }
            // (A boss's column, the Rocket Convoy's, stands on one road by
            // design: its finished truck backs out beside the others.)
            if (!g.event || g.event.bonus)
              for (const a of items)
                for (const b of items)
                  if (a.back && !b.back && a.road === b.road && a.id !== b.id && Math.hypot(a.x - b.x, a.y - b.y) < 70) bad.push(`${map}${campaign ? ' campaign' : ''} wave ${g.wave}: #${a.id} backed past #${b.id}`);
          },
        });
      }
    expect([...new Set(bad)]).toEqual([]);
  });
});
