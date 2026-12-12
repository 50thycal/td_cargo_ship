// Saltgate's locks as a flight (r38-saltgate-lock, drawing only): the water
// in each chamber rises (lock A, sea to lake) or falls (lock B, lake to sea)
// over the sim's own 6 s wait, and a hull in it is drawn a little bigger or
// smaller. The sim is untouched: these read lockState, they never write it.

import { describe, expect, it } from 'vitest';
import { MAPS } from '../../src/v3/data/maps';
import { createGame } from '../../src/v3/sim/game';
import { lockLevel, lockLift } from '../../src/v3/ui/features';

const [A, B] = MAPS.saltgate.locks!;
const y = MAPS.saltgate.channels[0].y;

describe('Saltgate lock look', () => {
  it('lock A rises and lock B falls over the wait; both settle back for the next ships', () => {
    const g = createGame('saltgate', 1);
    g.lockState[0] = { phase: 'fill', t: 0 };
    g.lockState[1] = { phase: 'fill', t: 0 };
    expect(lockLevel(g, 0)).toBe(0);
    expect(lockLevel(g, 1)).toBe(1);
    g.lockState[0].t = g.lockState[1].t = A.wait / 2;
    expect(lockLevel(g, 0)).toBeCloseTo(0.5, 5);
    expect(lockLevel(g, 1)).toBeCloseTo(0.5, 5);
    g.lockState[0] = { phase: 'out', t: 2 };
    g.lockState[1] = { phase: 'out', t: 2 };
    expect(lockLevel(g, 0)).toBe(1);
    expect(lockLevel(g, 1)).toBe(0);
    g.lockState[0] = { phase: 'in', t: 5 };
    g.lockState[1] = { phase: 'in', t: 5 };
    expect(lockLevel(g, 0)).toBe(0);
    expect(lockLevel(g, 1)).toBe(1);
  });

  it('a hull in the chamber grows as it rises and shrinks as it falls, with no jump at either gate', () => {
    const g = createGame('saltgate', 1);
    g.lockState[0] = { phase: 'fill', t: A.wait };
    g.lockState[1] = { phase: 'fill', t: B.wait };
    const midA = (A.x0 + A.x1) / 2;
    const midB = (B.x0 + B.x1) / 2;
    expect(lockLift(g, midA, y)!.scale).toBeGreaterThan(1.05);
    expect(lockLift(g, midB, y)!.scale).toBeLessThan(0.95);
    // At the entry the chamber is at the entry's level: no change of size.
    g.lockState[0] = { phase: 'in', t: 3 };
    expect(lockLift(g, A.x0 + 1, y)!.scale).toBeCloseTo(1, 5);
    // Past the exit it fades back to plain over 80 px.
    expect(lockLift(g, A.x1 + 79, y)!.scale).toBeCloseTo(1, 2);
    expect(lockLift(g, A.x1 + 120, y)).toBeNull();
    expect(lockLift(g, A.x0 - 10, y)).toBeNull();
    // Off the canal (a strafing jet's shadow line, the carrier): none.
    expect(lockLift(g, midA, y + 300)).toBeNull();
  });

  it('maps with no locks draw no lift', () => {
    const g = createGame('strait', 1);
    expect(lockLift(g, 500, 440)).toBeNull();
  });
});
