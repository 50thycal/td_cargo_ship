// Sprite scale (2026-12-22, the player: "take a look at all the sprites and
// assets we have and compare them to one another and make sure they are all
// on the same scale. Logically it should make sense. Should a drone be three
// times the size of a truck? No."). Every unit in play is measured with the
// game's own drawing code through a recording canvas (tools/v3/scale) and
// held to the one scale in src/v3/ui/scale.ts.

import { describe, expect, it } from 'vitest';
import { KEPT, lineup, measure } from '../../tools/v3/scale/lineup';
import { MINI_FLY, MINI_HUNG, MOTHER_K } from '../../src/v3/ui/drones';
import { PX_PER_ROOT_M, UNITS, drawnLength, type UnitId } from '../../src/v3/ui/scale';

const rows = lineup();
const len = (id: UnitId) => rows.find((r) => r.id === id)!.length;

describe('one scale for every unit in play', () => {
  it('the scale is pinned to the player\'s cruiser: 173 m drawn 177 px', () => {
    expect(drawnLength(173)).toBeCloseTo(177, -1);
    expect(PX_PER_ROOT_M).toBe(13.5);
    expect(Math.abs(len('cruiser') - 177)).toBeLessThanOrEqual(2);
  });

  for (const r of rows) {
    it(`${r.name} (${r.model}, ${r.m} m) is drawn within 15% of ${r.target} px`, () => {
      expect(Math.abs(r.length - r.target) / r.target).toBeLessThanOrEqual(0.15);
    });
  }

  it('each factor matches what the unit was drawn at before (the table in scale.ts is true)', () => {
    for (const r of rows) {
      const k = UNITS[r.id].k;
      expect(Math.abs(r.length - r.was * k) / r.length, r.name).toBeLessThanOrEqual(0.08);
    }
  });

  it('it makes sense: drones are smaller than trucks, missiles than what launches them, fighters than bombers, all of it than the ships', () => {
    for (const d of ['drone', 'armored', 'sprinter', 'scavenger', 'guard', 'minidrone'] as const) {
      expect(len(d), d).toBeLessThan(len('rocketTruck'));
      expect(len(d), d).toBeLessThan(len('missileTruck'));
    }
    expect(len('heavy')).toBeLessThan(len('missileTruck'));
    expect(len('heliRocket')).toBeLessThan(len('attackHeli'));
    expect(len('torpedo')).toBeLessThan(len('torpedoSub'));
    expect(len('minidrone')).toBeLessThan(len('mothership'));
    expect(len('rocketTruck')).toBeLessThan(len('missileTruck'));
    for (const f of ['strikeJet', 'stealthJet', 'hornet', 'diveBomber'] as const) for (const b of ['h6', 'b52', 'c130'] as const) expect(len(f), `${f} < ${b}`).toBeLessThan(len(b));
    for (const r of rows) if (r.id !== 'cruiser' && r.id !== 'frigate') expect(r.length, r.name).toBeLessThan(len('frigate'));
  });

  it('the trucks are shorter than the convoy\'s cargo ships, which are kept off the scale (their spacing)', () => {
    const ship = measure('ship', KEPT['Cargo ship (convoy)']).length;
    expect(len('missileTruck')).toBeLessThan(ship * 0.75);
    expect(len('rocketTruck')).toBeLessThan(ship * 0.6);
  });

  it('a mini-drone flies at the size it hung under its Mothership', () => {
    expect(MINI_FLY).toBeCloseTo(MOTHER_K * MINI_HUNG);
  });
});
