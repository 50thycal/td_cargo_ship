// The Supply Tanker (log v100; the player on the hub, r38-supply-tanker): a
// Hull card. A weapon drop held down is stored instead of taken; the next
// cargo ship to sail carries it under a gold crate, and a tap on that ship
// fires it as if picked up then. Sunk, the drop is lost. Levels: one tanker,
// the drop one weapon level up, one more hit, two tankers, a tanker home
// hands its drop on.
import { describe, expect, it } from 'vitest';
import { ARMORY, ARMORY_ORDER, LEVEL_COST, armoryStats, bayItems, levelCost } from '../../src/v3/data/armory';
import { ABILITY_MAX } from '../../src/v3/data/abilities';
import {
  STASH_TAP,
  addPickup,
  canStash,
  createGame,
  damageShip,
  fireStash,
  holdWeapons,
  spawnThreat,
  stashCount,
  stashDrop,
  stashFireDue,
  stashShipAt,
  stashTarget,
  stashWorth,
  step,
  tap,
  tapTakes,
  type Game,
  type Ship,
} from '../../src/v3/sim/game';
import { BotRun } from '../../src/v3/sim/mimic';
import { replay, SIM_DT } from '../../src/v3/sim/playlog';
import { stateHash } from '../../src/v3/sim/mapLab';
import { armoryArtSvg } from '../../src/v3/ui/cardArt';

/** A Strait game with the card at `level`, Railgun (level 2) and Dual Wield
 *  held, a few ships on the water. */
function game(level: number, seed = 3): Game {
  const g = createGame('strait', seed, 1, undefined, level ? { tanker: level } : {});
  holdWeapons(g, [
    { id: 'railgun', level: 2 },
    { id: 'dualWield', level: 1 },
  ]);
  for (let i = 0; i < 60 * 30 && g.ships.length < 2; i++) step(g, SIM_DT);
  g.threats = [];
  // The wave's launches pushed far back: the sky stays clear, the wave on.
  for (const l of g.queue) l.at += 3600;
  return g;
}

/** A railgun drop in open water, away from the ships. */
function drop(g: Game, weapon: 'railgun' | 'dualWield' = 'railgun'): { x: number; y: number } {
  g.pickups = [];
  addPickup(g, 'weapon', 700, 300, weapon);
  const p = g.pickups[g.pickups.length - 1];
  return { x: p.x, y: p.y };
}

/** Step until a new cargo ship has sailed and taken the stored drop. */
function untilAboard(g: Game): Ship {
  for (let i = 0; i < 60 * 60; i++) {
    const s = g.ships.find((o) => o.stash);
    if (s) return s;
    g.threats = [];
    step(g, SIM_DT);
  }
  throw new Error('no tanker');
}

describe('the Supply Tanker card', () => {
  it('is a Hull card, last in the order (a seeded find keeps every card before it), with the usual costs', () => {
    expect(ARMORY.tanker.bay).toBe('hull');
    expect(ARMORY_ORDER).toHaveLength(18);
    expect(ARMORY_ORDER[ARMORY_ORDER.length - 1]).toBe('tanker');
    expect(bayItems('hull')).toEqual(['plating', 'pointdef', 'repair', 'boilers', 'lifeboats', 'tanker']);
    expect(ARMORY.tanker.max).toBe(5);
    for (let l = 1; l < 5; l++) expect(levelCost('tanker', l)).toBe(LEVEL_COST[l]);
    expect(levelCost('tanker', 5)).toBeNull();
    expect(armoryArtSvg('tanker')).toContain('<svg');
  });

  it('levels: one tanker, a level up, one more hit, two tankers, home passes it on', () => {
    const st = [0, 1, 2, 3, 4, 5].map((l) => armoryStats({ tanker: l }));
    expect(st.map((x) => x.tankers)).toEqual([0, 1, 1, 1, 2, 2]);
    expect(st.map((x) => x.tankerUp)).toEqual([0, 0, 1, 1, 1, 1]);
    expect(st.map((x) => x.tankerGuard)).toEqual([0, 0, 0, 1, 1, 1]);
    expect(st.map((x) => x.tankerRelay)).toEqual([0, 0, 0, 0, 0, 1]);
    expect(ARMORY.tanker.show(1)).toBe('One tanker at a time');
    expect(ARMORY.tanker.show(4)).toMatch(/^Two tankers/);
    expect(ARMORY.tanker.detail?.(1)).toMatch(/Hold a weapon drop/);
    expect(ARMORY.tanker.detail?.(1)).toMatch(/sunk, the drop is lost/);
  });
});

describe('storing a drop (the long press)', () => {
  it('stores the drop the tap would take; the next ship carries it; a tap on the ship fires it', () => {
    const g = game(1);
    const at = drop(g);
    expect(stashTarget(g, at.x + 10, at.y, 100)).toBe(tapTakes(g, at.x + 10, at.y, 100));
    expect(stashDrop(g, at.x + 10, at.y, 100)).toBe(true);
    expect(g.pickups.filter((p) => p.kind === 'weapon')).toHaveLength(0);
    expect(g.stashQueue).toEqual(['railgun']);
    expect(stashCount(g)).toBe(1);
    const before = new Set(g.ships.map((s) => s.id));
    const s = untilAboard(g);
    // The NEXT ship to sail, not one already out.
    expect(before.has(s.id)).toBe(false);
    expect(g.stashQueue).toEqual([]);
    expect(s.stash?.weapon).toBe('railgun');
    expect(g.weapon).toBeNull();
    // A tap on its deck (nothing nearer) finds it; firing loads the weapon.
    expect(stashShipAt(g, s.x + 5, s.y - 5)?.id).toBe(s.id);
    expect(stashShipAt(g, s.x + STASH_TAP + 5, s.y)).toBeNull();
    // A pickup or a threat nearer the finger than the crate takes the tap.
    g.pickups.push({ id: 99_001, kind: 'ammo', x: s.x + 30, y: s.y, age: 0 });
    expect(stashShipAt(g, s.x + 28, s.y)).toBeNull();
    g.pickups = [];
    const th = spawnThreat(g, 'drone', s.x + 30, s.y, 'base');
    expect(stashShipAt(g, s.x + 28, s.y)).toBeNull();
    g.threats = g.threats.filter((o) => o !== th);
    expect(stashShipAt(g, s.x + 28, s.y)?.id).toBe(s.id);
    expect(fireStash(g, s.id)).toBe(true);
    expect(g.weapon?.id).toBe('railgun');
    expect(g.weapon?.level).toBe(2);
    expect(s.stash).toBeUndefined();
    expect(fireStash(g, s.id)).toBe(false);
    expect(g.stashTally).toEqual({ stored: 1, fired: 1, sunk: 0, home: 0, passed: 0 });
  });

  it('level 1 holds one: with a tanker out, a press on a drop is a plain tap (it takes it)', () => {
    const g = game(1);
    let at = drop(g);
    stashDrop(g, at.x, at.y, 100);
    at = drop(g);
    expect(canStash(g)).toBe(false);
    expect(stashTarget(g, at.x, at.y, 100)).toBeNull();
    expect(stashDrop(g, at.x, at.y, 100)).toBe(false);
    expect(tap(g, at.x, at.y, 100)).toBe('pickup');
    expect(g.weapon?.id).toBe('railgun');
  });

  it('level 4 holds two', () => {
    const g = game(4);
    for (let k = 0; k < 2; k++) {
      const at = drop(g);
      expect(stashDrop(g, at.x, at.y, 100)).toBe(true);
    }
    const at = drop(g);
    expect(stashDrop(g, at.x, at.y, 100)).toBe(false);
    expect(stashCount(g)).toBe(2);
  });

  it('never stores a power-up, nor a drop a threat nearer the finger would take the tap from', () => {
    const g = game(1);
    g.pickups = [];
    addPickup(g, 'ammo', 700, 300);
    expect(stashTarget(g, 700, 300, 100)).toBeNull();
    drop(g);
    // A drone right under the finger, the drop further off: the tap shoots,
    // so the press stores nothing.
    spawnThreat(g, 'drone', 760, 300, 'base');
    expect(tapTakes(g, 762, 300, 100)).toBeNull();
    expect(stashTarget(g, 762, 300, 100)).toBeNull();
  });

  it('level 2 fires the stored weapon one level up (never past MAX), a boost too', () => {
    const g = game(2);
    let at = drop(g);
    stashDrop(g, at.x, at.y, 100);
    let s = untilAboard(g);
    fireStash(g, s.id);
    expect(g.weapon?.id).toBe('railgun');
    expect(g.weapon?.level).toBe(3);
    g.levels.railgun = ABILITY_MAX;
    at = drop(g);
    stashDrop(g, at.x, at.y, 100);
    s = untilAboard(g);
    fireStash(g, s.id);
    expect(g.weapon?.level).toBe(ABILITY_MAX);
    at = drop(g, 'dualWield');
    stashDrop(g, at.x, at.y, 100);
    s = untilAboard(g);
    fireStash(g, s.id);
    expect(g.boost?.id).toBe('dualWield');
    expect(g.boost?.level).toBe(2);
  });

  it('a tanker sunk loses its drop; level 3 soaks one more hit first', () => {
    for (const level of [1, 3]) {
      const g = game(level);
      g.stats.glance = 0;
      const at = drop(g);
      stashDrop(g, at.x, at.y, 100);
      const s = untilAboard(g);
      const hp = s.hp;
      damageShip(g, s, 1, 'drone');
      expect(s.hp).toBe(level >= 3 ? hp : hp - 1);
      damageShip(g, s, 99, 'drone');
      expect(g.ships.includes(s)).toBe(false);
      expect(g.stashTally?.sunk).toBe(1);
      expect(stashCount(g)).toBe(0);
      expect(g.events.some((e) => e.kind === 'stash' && e.what === 'sunk')).toBe(true);
    }
  });

  it('a tanker home: the drop is gone; level 5 passes it to the next ship', () => {
    for (const level of [1, 5]) {
      const g = game(level);
      const at = drop(g);
      stashDrop(g, at.x, at.y, 100);
      const s = untilAboard(g);
      for (let i = 0; i < 60 * 240 && g.ships.includes(s); i++) {
        g.threats = [];
        step(g, SIM_DT);
      }
      expect(g.ships.includes(s)).toBe(false);
      if (level < 5) {
        expect(g.stashTally?.home).toBe(1);
        expect(stashCount(g)).toBe(0);
      } else {
        expect(g.stashTally?.passed).toBe(1);
        const next = untilAboard(g);
        expect(next.id).not.toBe(s.id);
        expect(next.stash?.weapon).toBe('railgun');
      }
    }
  });

  it('never without the card, nor in a log from before 100', () => {
    const g = game(0);
    const at = drop(g);
    expect(stashDrop(g, at.x, at.y, 100)).toBe(false);
    const old = game(3);
    old.logV = 97;
    const at2 = drop(old);
    expect(stashDrop(old, at2.x, at2.y, 100)).toBe(false);
    expect(tap(old, at2.x, at2.y, 100)).toBe('pickup');
  });
});

describe('the log and the bot', () => {
  it('the "you" bot stores and fires on The Strait, and its runs replay exactly', () => {
    let stored = 0;
    let fired = 0;
    for (const seed of [900, 901]) {
      const run = new BotRun('strait', seed, { armory: { reload: 5, drops: 4, tanker: 3 } });
      while (!run.done) run.advance(1);
      const g = run.game;
      stored += g.stashTally?.stored ?? 0;
      fired += g.stashTally?.fired ?? 0;
      const log = run.finish();
      expect(log.commands.some((c) => c[1] === 'o')).toBe((g.stashTally?.stored ?? 0) > 0);
      const again = replay(log);
      expect(stateHash(again)).toBe(stateHash(g));
    }
    expect(stored).toBeGreaterThan(0);
    expect(fired).toBeGreaterThan(0);
  });

  it('the bot rules: store with a weapon loaded; fire on a surge with nothing loaded, or before the drop is lost', () => {
    const g = game(1);
    const at = drop(g);
    const p = g.pickups[0];
    expect(stashWorth(g, p)).toBe(false);
    g.weapon = { id: 'railgun', level: 2, t: 10, t0: g.t };
    expect(stashWorth(g, p)).toBe(true);
    stashDrop(g, at.x, at.y, 100);
    const s = untilAboard(g);
    g.threats = [];
    expect(stashFireDue(g)).toBeNull();
    g.weapon = null;
    for (let k = 0; k < 4; k++) {
      const th = spawnThreat(g, 'drone', 600 + k * 40, 200, 'base');
      th.target = s.id;
    }
    // Whatever the drones' time to a hit, a tanker about to sail off fires.
    s.d = 1e9;
    expect(stashFireDue(g)?.id).toBe(s.id);
  });
});
