// Log v106: trucks give way (2026-12-22, the player's playtest note on The
// Kesh Hook, wave 10: "the trucks kinda got stuck together ... it did pass
// through, but it left a long dead spot"). His run replayed: the runner on
// the long road and a pop-up driving up the short road that ends on it each
// stood in the other's way, both waiting out LANES.holdMax (10 s), then
// drove through each other. Now the younger backs off and lets the older by.

import { describe, expect, it } from 'vitest';
import { createGame, pathLength, step, type Game, type Raider } from '../../src/v3/sim/game';
import { roadsOf, popupPath } from '../../src/v3/sim/roadShape';
import { groundBodies, overlaps } from '../../src/v3/sim/overlap';
import { LOG_REPLAYS, LOG_VERSION } from '../../src/v3/sim/playlog';
import { LANES } from '../../src/v3/sim/trucks';

const DT = 1 / 60;

/** The Kesh Hook as his wave 10 stood: the runner about to pass the end of
 *  the pop-up road, the pop-up just out of its tunnel, nothing else about. */
function crossing(logV?: number): { g: Game; runner: Raider; popup: Raider } {
  const g = createGame('kesh', 72625);
  if (logV) g.logV = logV;
  g.queue = [{ at: 1e9, kind: 'drone', base: 0 }];
  g.raiderQueue = [];
  g.threats = [];
  g.raiders = [];
  const roads = roadsOf(g);
  const long = roads.runners[0];
  const short = popupPath(roads.popups.find((p) => p.from.x === 940)!);
  const truck = (kind: 'runner' | 'popup', path: typeof long, dist: number): Raider => {
    const r: Raider = { id: g.nextId++, kind, x: path[0].x, y: path[0].y, heading: 0, state: 'drive', t: 0, path, dist, length: pathLength(path), stops: [], rounds: [], units: [], fireT: 0 };
    g.raiders.push(r);
    return r;
  };
  const runner = truck('runner', long, 945);
  const popup = truck('popup', short, 35);
  return { g, runner, popup };
}

/** Run until the runner is well past the crossing: the longest either truck
 *  waited, and the deepest the two sank into each other. */
function drive(g: Game, runner: Raider): { seconds: number; waited: number; overlap: number } {
  let waited = 0;
  let overlap = 0;
  let t = 0;
  for (; t < 30 && runner.dist < 1250 && g.raiders.includes(runner); t += DT) {
    step(g, DT);
    for (const r of g.raiders) waited = Math.max(waited, r.held ?? 0);
    for (const [, , d] of overlaps(groundBodies(g, false, false), 0.5)) overlap = Math.max(overlap, d);
  }
  return { seconds: t, waited, overlap };
}

describe('log v106: trucks give way', () => {
  it('the runner gets by the pop-up at once, and they never touch', () => {
    const { g, runner, popup } = crossing();
    const r = drive(g, runner);
    expect(r.seconds).toBeLessThan(10);
    expect(r.waited).toBeLessThan(LANES.slideAfter);
    expect(r.overlap).toBe(0);
    // The pop-up goes on up its road to its stop once the runner is by.
    let reached = 0;
    for (let t = 0; t < 4; t += DT) {
      step(g, DT);
      reached = Math.max(reached, popup.dist);
    }
    expect(reached).toBeCloseTo(popup.length, 0);
  });

  it('a log of 105 plays the old wait (it replays unchanged)', () => {
    const { g, runner } = crossing(105);
    const r = drive(g, runner);
    expect(r.waited).toBeGreaterThan(LANES.holdMax - 1);
  });

  it('is log 106', () => {
    expect(LOG_VERSION).toBe(106);
    expect(LOG_REPLAYS).toContain(105);
    expect(LOG_REPLAYS).toContain(106);
  });
});
