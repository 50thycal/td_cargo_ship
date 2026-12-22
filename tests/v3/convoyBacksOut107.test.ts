// Log v107: a Rocket Convoy backs out in turn (2026-12-22). The lesson of
// the player's note on The Kesh Hook's trucks ("got stuck together ... it
// did pass through, but it left a long dead spot") found again on The
// Gauntlet: its convoy parks nose to tail and the front truck fires first,
// so it backed into the trucks still firing behind it, the column stood
// LANES.holdMax (10 s) and then pushed through; backing round the road's
// bend, the truck following swung into the leader's way and the two waited
// on each other another 10 s. Now a truck that is done stands until the
// ones parked behind it have gone and follows them out, and no truck waits
// on the one following it.

import { describe, expect, it } from 'vitest';
import { EVENT_WAVE, eventMap } from '../../src/v3/data/events';
import { createGame, step, type Game } from '../../src/v3/sim/game';
import { groundBodies, overlaps } from '../../src/v3/sim/overlap';
import { LOG_REPLAYS, LOG_VERSION } from '../../src/v3/sim/playlog';
import { LANES } from '../../src/v3/sim/trucks';

const DT = 1 / 60;

/** The Gauntlet's Rocket Convoy (boss round 1) with nothing shot down, run
 *  until every convoy truck has driven off: the longest any truck waited
 *  to back out, and the deepest two trucks sank into each other. */
function convoy(logV?: number): { held: number; sunk: number; gone: boolean } {
  const g: Game = createGame(eventMap('rocket-convoy'), 2, EVENT_WAVE);
  if (logV) g.logV = logV;
  g.tempo = { ...g.tempo, lossLimit: 999 };
  g.carrierHp = 999;
  g.event!.t0 = 0;
  let held = 0;
  let sunk = 0;
  let seen = false;
  for (let i = 0; i < 120 / DT && g.phase === 'wave'; i++) {
    step(g, DT);
    const trucks = g.threats.filter((t) => t.kind === 'rocketTruck' && !t.dead);
    if (trucks.length) seen = true;
    else if (seen) return { held, sunk, gone: true };
    for (const t of trucks) if (t.foe?.state === 4) held = Math.max(held, t.foe.held ?? 0);
    if (i % 6 === 0) for (const [, , d] of overlaps(groundBodies(g), 6)) sunk = Math.max(sunk, d);
  }
  return { held, sunk, gone: false };
}

describe('log v107: a Rocket Convoy backs out in turn', () => {
  it('no truck backs into the ones still firing behind it: no long wait, no trucks driven through each other', () => {
    const now = convoy();
    expect(now.gone).toBe(true);
    expect(now.held).toBeLessThan(LANES.holdMax / 2);
    expect(now.sunk).toBe(0);
  });

  it('a log 106 run replays as it was: the front truck backs into the column and waits it out', () => {
    const before = convoy(106);
    expect(before.held).toBeGreaterThanOrEqual(LANES.holdMax);
  });

  it('the log is version 107, and replays 81 to 107', () => {
    expect(LOG_VERSION).toBe(107);
    expect(LOG_REPLAYS.at(-1)).toBe(107);
  });
});
