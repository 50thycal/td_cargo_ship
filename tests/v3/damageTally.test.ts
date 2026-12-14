// The result screen's Most damaged by and Most damage dealt (the player,
// Dec 14: "Replace with most damaged by: enemy type. And the damage dealt:
// player weapon"): the sim keeps both tallies as a run goes.

import { describe, expect, it } from 'vitest';
import { createGame, damageCarrier, damageShip, damageThreat, released, spawnThreat, step, type Game } from '../../src/v3/sim/game';

const DT = 1 / 60;

/** A wave under way with ships at sea and nothing launching on its own. */
function atSea(): Game {
  const g = createGame('island', 3);
  g.queue = [{ at: 1e9, kind: 'drone', base: 0 }];
  g.raiderQueue = [];
  g.lost = -99;
  g.carrierHp = 999;
  for (let i = 0; i < 20 / DT && g.phase === 'wave' && !g.ships.length; i++) step(g, DT);
  g.threats = [];
  return g;
}

describe('damage tallies for the result screen', () => {
  it('hull damage counts by the threat that dealt it, beside the carrier tally', () => {
    const g = atSea();
    const s = g.ships[0];
    expect(s).toBeTruthy();
    s.hp = 10;
    damageShip(g, s, 2, 'hydra');
    damageShip(g, s, 1, 'drone');
    damageCarrier(g, 3, 'drone');
    expect(g.shipDamageBy.hydra).toBeGreaterThan(0);
    expect(g.shipDamageBy.drone).toBeGreaterThan(0);
    expect(g.carrierDamageBy.drone).toBe(3);
  });

  it('damage dealt counts by the weapon, else by what hurt the threat, never past its hit points', () => {
    const g = atSea();
    const th = spawnThreat(g, 'heavy', 200, 100, { kind: 'edge' } as never);
    th.age = 99;
    expect(released(th)).toBe(true);
    const hp = th.hp;
    damageThreat(g, th, 2, true, 'gun');
    damageThreat(g, th, 1, true, 'blast', 'seeker');
    damageThreat(g, th, 99, true, 'gun');
    expect(g.dealtBy.seeker).toBe(1);
    expect(g.dealtBy.gun).toBe(hp - 1);
  });
});
