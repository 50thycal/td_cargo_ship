// Log v93: Focus level 2 speeds shots instead of adding time; Sowers' Reach's
// hidden mines surface inside a ring round each ship, with a cue where they
// are laid unseen; the Carpet Run brings stealth strafers and more bombers.
import { describe, expect, it } from 'vitest';
import { AB } from '../../src/v3/data/abilities';
import { MINE } from '../../src/v3/data/config';
import { ENCOUNTER_REV, MAP_BOSS, SOWERS_BOSS_ROUNDS, SOWERS_BOSS_ROUNDS_V92 } from '../../src/v3/data/encounters';
import { CARRIER_TARGET, applyEncounters, createGame, focusBank, focusHold, mineSight, spawnThreat, step, tap, type Game, type Threat } from '../../src/v3/sim/game';

const DT = 1 / 60;
const run = (g: Game, seconds: number) => {
  for (let i = 0; i < Math.round(seconds / DT) && g.phase === 'wave'; i++) step(g, DT);
};

function quietGame(): Game {
  const g = createGame('strait', 1, 1);
  g.queue = [{ at: 1e9, kind: 'drone', base: 0 }];
  g.raiderQueue = [];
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

function focusAt(g: Game, level: number): void {
  g.levels.focus = level;
  if (!g.slots.includes('focus')) g.slots.push('focus');
  g.pickups.push({ id: g.nextId++, kind: 'weapon', weapon: 'focus', x: 300, y: 600, age: 0 });
  expect(tap(g, 300, 600, 30)).toBe('pickup');
}

describe('log v93: Focus level 2', () => {
  it('banks 10 s at every level; a v92 game keeps 15 s from level 2', () => {
    const g = quietGame();
    expect([1, 2, 3].map((k) => focusBank(g, k))).toEqual([10, 10, 10]);
    focusAt(g, 2);
    expect(g.boost!.bank).toBe(10);
    const old = quietGame();
    old.logV = 92;
    expect([1, 2, 3].map((k) => focusBank(old, k))).toEqual([10, 15, 15]);
    focusAt(old, 2);
    expect(old.boost!.bank).toBe(15);
  });

  it('a shot fired in slow motion flies 3x and keeps it after the button is let go; level 1 and a v92 game do not', () => {
    const shot = (level: number, logV?: number) => {
      const g = quietGame();
      if (logV) g.logV = logV;
      focusAt(g, level);
      focusHold(g, true);
      addThreat(g, { x: 800, y: 250, hp: 5 });
      tap(g, 800, 250, 30);
      const it = g.interceptors[g.interceptors.length - 1];
      focusHold(g, false);
      return it.fast ?? 1;
    };
    expect(shot(1)).toBe(1);
    expect(shot(2)).toBe(AB.focus.shotSpeed);
    expect(shot(3)).toBe(AB.focus.shotSpeed);
    expect(shot(2, 92)).toBe(1);
  });

  it('the fast shot lands sooner, with slow motion over', () => {
    const land = (level: number) => {
      const g = quietGame();
      focusAt(g, level);
      focusHold(g, true);
      const th = addThreat(g, { x: 800, y: 200, hp: 5 });
      tap(g, 800, 200, 30);
      focusHold(g, false);
      const t0 = g.t;
      while (th.hp === 5 && g.t - t0 < 5) step(g, DT);
      return g.t - t0;
    };
    expect(land(2)).toBeLessThan(land(1) * 0.5);
  });

  it('Deadeye still hits for 3x', () => {
    const g = quietGame();
    focusAt(g, 3);
    focusHold(g, true);
    const th = addThreat(g, { x: 800, y: 300, hp: 5 });
    tap(g, 800, 300, 30);
    run(g, 2);
    expect(th.hp).toBe(5 - AB.focus.damage);
  });
});

describe("log v93: Sowers' Reach's mines", () => {
  function sowers(logV?: number): Game {
    const g = createGame('sowers', 3, 1);
    if (logV) g.logV = logV;
    applyEncounters(g, { rev: ENCOUNTER_REV, version: 'v1' });
    g.tempo = { ...g.tempo, lossLimit: 999 };
    g.carrierHp = 999;
    g.queue = [{ at: 1e9, kind: 'drone', base: 0 }];
    g.raids = [];
    g.raiderQueue = [];
    for (let i = 0; i < 20 / DT && g.ships.length < 2; i++) step(g, DT);
    return g;
  }

  it('a chute mine is laid unseen with a ripple and a word at the chute, and surfaces as it drifts inside a ship\'s ring', () => {
    const g = sowers();
    expect(mineSight(g)).toBe(true);
    const s = g.ships.reduce((a, b) => (b.x > a.x ? b : a));
    const m = spawnThreat(g, 'mine', s.x + 120, s.y - MINE.detect - 80, 'base');
    expect(m.hidden).toBe(true);
    expect(g.fx.some((f) => f.kind === 'ripple')).toBe(true);
    expect(g.fx.some((f) => f.kind === 'text' && f.text === 'MINES IN THE WATER')).toBe(true);
    // A second one at once: no second word.
    spawnThreat(g, 'mine', s.x + 130, s.y - MINE.detect - 80, 'base');
    expect(g.fx.filter((f) => f.kind === 'text' && f.text === 'MINES IN THE WATER').length).toBe(1);
    let near = Infinity;
    for (let i = 0; i < 10 / DT && m.hidden && !m.dead; i++) {
      step(g, DT);
      near = Math.min(...g.ships.map((o) => Math.hypot(o.x - m.x, o.y - m.y)));
      if (m.hidden) expect(near).toBeGreaterThan(MINE.detect - 2);
    }
    expect(m.hidden).toBe(false);
    expect(near).toBeLessThanOrEqual(MINE.detect + 1);
  });

  it('a mine off every ship\'s course still surfaces in the ring (the old rule waited for a course onto it)', () => {
    const g = sowers();
    const s = g.ships[0];
    // Beside the ship, drifting away from its lane: never on its course.
    const m = spawnThreat(g, 'mine', s.x - 40, s.y + MINE.detect - 20, 'base');
    step(g, DT);
    expect(m.hidden).toBe(false);
    const old = sowers(92);
    expect(mineSight(old)).toBe(false);
    const o = old.ships[0];
    const m2 = spawnThreat(old, 'mine', o.x - 40, o.y + MINE.detect - 20, 'base');
    for (let i = 0; i < 6; i++) step(old, DT);
    expect(m2.hidden).toBe(true);
    expect(old.fx.some((f) => f.kind === 'ripple')).toBe(false);
  });
});

describe("log v93: the Carpet Run", () => {
  it('has stealth strafers every round and a vee more in its first two, and a v92 log plays the old rounds', () => {
    expect(MAP_BOSS.sowers!.was).toEqual({ before: 93, rounds: SOWERS_BOSS_ROUNDS_V92 });
    SOWERS_BOSS_ROUNDS.forEach((r, k) => {
      expect(r.jets, `round ${k + 1}`).toBeGreaterThan(0);
      expect(r.vees!).toBeGreaterThanOrEqual(SOWERS_BOSS_ROUNDS_V92[k].vees!);
      expect(r.fire).toEqual(SOWERS_BOSS_ROUNDS_V92[k].fire);
    });
    expect(SOWERS_BOSS_ROUNDS.map((r) => r.vees)).toEqual([3, 4, 4]);
  });

  it('a boss round sends stealth jets; a v92 game none', () => {
    const jets = (logV?: number) => {
      const g = createGame('sowers', 5, 11);
      if (logV) g.logV = logV;
      applyEncounters(g, { rev: ENCOUNTER_REV, version: 'v1' });
      g.tempo = { ...g.tempo, lossLimit: 999 };
      g.carrierHp = g.stats.carrierHp = 1e6;
      const seen = new Set<number>();
      for (let i = 0; i < 40 / DT && g.wave === 11; i++) {
        step(g, DT);
        for (const t of g.threats) if (t.kind === 'stealthJet') seen.add(t.id);
      }
      return seen.size;
    };
    expect(jets()).toBe(SOWERS_BOSS_ROUNDS[0].jets);
    expect(jets(92)).toBe(0);
  });
});
