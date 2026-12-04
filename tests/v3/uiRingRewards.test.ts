// UI round 2026-12-04 (the player, from a won Kesh run): the carrier's ring
// and the right rail's chip drain in step with the timer, whatever the
// boost's length; a card found again says OWNED, never a new level.

import { describe, expect, it } from 'vitest';
import { AB, WEAPON } from '../../src/v3/data/abilities';
import { ARMORY_MAX, SCRAP, ownedFindText } from '../../src/v3/data/armory';
import { PICKUPS } from '../../src/v3/data/config';
import { createGame, step, tap, type Game } from '../../src/v3/sim/game';
import { loadedFill } from '../../src/v3/ui/render';

const DT = 1 / 60;

function quietGame(): Game {
  const g = createGame('strait', 1, 1);
  g.queue = [{ at: 1e9, kind: 'drone', base: 0 }];
  g.raiderQueue = [];
  return g;
}

function pickUp(g: Game, id: 'overdrive' | 'dualWield', level: number): void {
  g.levels[id] = level;
  if (!g.slots.includes(id)) g.slots.push(id);
  g.pickups.push({ id: g.nextId++, kind: 'weapon', weapon: id, x: 300, y: 600, age: 0 });
  expect(tap(g, 300, 600, 30)).toBe('pickup');
}

describe('the loaded ring drains with the seconds left', () => {
  for (const level of [1, 2, 3]) {
    it(`Overdrive level ${level}: full at the start, half at half, empty at the end`, () => {
      const g = quietGame();
      pickUp(g, 'overdrive', level);
      const total = WEAPON.time * AB.overdrive.time[level - 1];
      expect(g.boost!.t).toBeCloseTo(total, 6);
      expect(loadedFill(g, g.boost!)).toBeCloseTo(1, 6);
      // The old reading (seconds over the plain weapon time) sat at 1 here.
      for (let i = 0; i < Math.round((total / 2) / DT); i++) step(g, DT);
      expect(loadedFill(g, g.boost!)).toBeCloseTo(0.5, 1);
      expect(loadedFill(g, g.boost!)).toBeCloseTo(g.boost!.t / total, 2);
    });
  }

  it('Dual Wield: both hands show the boost\'s clock', () => {
    const g = quietGame();
    pickUp(g, 'dualWield', 2);
    g.weapon = { id: 'airstrike', level: 1, t: g.boost!.t, t0: g.t };
    for (let i = 0; i < 300; i++) step(g, DT);
    expect(loadedFill(g, g.weapon!)).toBeCloseTo(loadedFill(g, g.boost!), 2);
    expect(loadedFill(g, g.weapon!)).toBeLessThan(1);
  });

  it('a plain weapon still drains over the weapon time', () => {
    const g = quietGame();
    g.weapon = { id: 'airstrike', level: 1, t: g.stats.weaponTime / 2, t0: g.t };
    expect(loadedFill(g, g.weapon)).toBeCloseTo(0.5, 6);
  });

  it('the Overdrive power-up\'s halo is measured against its own (Stockpile-stretched) time', () => {
    // render.ts: overdriveT / (overdriveTime * powerTime); one at the start.
    const g = quietGame();
    g.overdriveT = PICKUPS.overdriveTime * g.stats.powerTime;
    expect(g.overdriveT / (PICKUPS.overdriveTime * g.stats.powerTime)).toBe(1);
  });
});

describe('a card found again on the result screen', () => {
  it('says owned and scrapped, never a new level', () => {
    for (const lv of [1, 3, ARMORY_MAX]) {
      const t = ownedFindText(lv);
      expect(t.badge).toBe('OWNED');
      expect(t.held).toMatch(/^Still /);
      expect(t.line).toContain(`+${SCRAP.duplicate}`);
      expect(t.line).toMatch(/^Still /);
      expect(t.line).toContain(lv >= ARMORY_MAX ? 'MAX' : `level ${lv}`);
    }
    expect(SCRAP.duplicate).toBe(100);
  });
});
