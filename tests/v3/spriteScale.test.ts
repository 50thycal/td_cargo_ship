// Sprite scale (2026-12-22, the player's playtest note: "the heavy missile
// is wildly bigger than the launcher it comes from ... make sure it's all
// consistent"). Measured with the game's own drawing code through a
// recording canvas (tools/v3/scale): opaque paint only, nose along +x.

import { describe, expect, it } from 'vitest';
import { lineup } from '../../tools/v3/scale/lineup';
import { MINI_FLY, MINI_HUNG, MOTHER_K } from '../../src/v3/ui/drones';

const size = (name: string) => {
  const m = lineup().find((x) => x.name.startsWith(name));
  if (!m) throw new Error(name);
  return m;
};

describe('sprite scale', () => {
  it('the heavy cruise missile, fires and all, is no bigger than the truck that launches it', () => {
    const truck = size('Missile Truck');
    const heavy = size('Heavy cruise missile');
    expect(heavy.length).toBeLessThanOrEqual(truck.length);
    // Its boosters and fins a little wider than the truck at most.
    expect(heavy.width).toBeLessThanOrEqual(truck.width * 1.1);
  });

  it('it is still the biggest missile, so it reads as the heavy one', () => {
    const heavy = size('Heavy cruise missile');
    for (const m of ['Guided missile', 'Ballistic missile']) {
      expect(heavy.length, m).toBeGreaterThan(size(m).length);
      expect(heavy.width, m).toBeGreaterThan(size(m).width * 2);
    }
  });

  it('the aircraft keep the footprints they had before the art redraws (Dec 7)', () => {
    // The old airframes at PLANE_SCALE: the jet 80 by 59, the bomber 95 by 97.
    const jet = size('Strike Jet');
    const bomber = size('Missile Bomber');
    expect(jet.length).toBeLessThanOrEqual(80 * 1.1);
    expect(jet.width).toBeLessThanOrEqual(59 * 1.1);
    expect(bomber.length).toBeLessThanOrEqual(95 * 1.1);
    expect(bomber.width).toBeLessThanOrEqual(97 * 1.1);
  });

  it('the Supply Run C-130 is drawn smaller than the Bomber Wing B-52, as the real planes are', () => {
    const c130 = size('Supply Run plane (yours)');
    const b52 = size('Bomber Wing (yours)');
    expect(c130.length).toBeLessThan(b52.length);
    expect(c130.width).toBeLessThan(b52.width);
    // At 1:1 it was the biggest thing in the air.
    expect(size('Supply Run plane at 1:1').width).toBeGreaterThan(b52.width * 1.5);
  });

  it('a mini-drone flies at the size it hung under its Mothership', () => {
    expect(MINI_FLY).toBeCloseTo(MOTHER_K * MINI_HUNG);
    expect(MINI_FLY).toBeLessThan(0.7);
  });
});
