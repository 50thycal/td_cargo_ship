// The hit ring (concept hp-b, the player's pick of 2026-12-08): nothing until
// a hit, up for RING_SHOW s, faded by about 2 s; an enemy on its last hit
// keeps it on.
import { describe, expect, it } from 'vitest';
import { RING_FADE, RING_SHOW, ringAlpha } from '../../src/v3/ui/hitRing';
import { DEFAULT_LOOKS } from '../../src/v3/ui/looks';

describe('the hit ring', () => {
  it('is the default look in every build', () => {
    expect(DEFAULT_LOOKS.hp).toBe('ring');
  });

  it('shows on a hit and is gone about 2 s later', () => {
    expect(ringAlpha(Infinity, false)).toBe(0);
    expect(ringAlpha(0, false)).toBe(1);
    expect(ringAlpha(RING_SHOW - 0.01, false)).toBe(1);
    expect(ringAlpha(RING_SHOW + RING_FADE / 2, false)).toBeCloseTo(0.5);
    expect(RING_SHOW + RING_FADE).toBeCloseTo(2);
    expect(ringAlpha(RING_SHOW + RING_FADE, false)).toBe(0);
  });

  it('stays on, strongly, while the enemy is on its last hit', () => {
    for (const pulse of [-1, 0, 1]) {
      expect(ringAlpha(Infinity, true, pulse)).toBeGreaterThanOrEqual(0.7);
      expect(ringAlpha(10, true, pulse)).toBeGreaterThanOrEqual(0.7);
    }
    expect(ringAlpha(0, true, -1)).toBe(1);
  });
});
