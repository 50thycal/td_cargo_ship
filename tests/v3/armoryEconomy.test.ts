// The Armory economy round (2026-12-04, docs/design/v3-armory-overhaul.md):
// the pacing the player asked for, with the real numbers.
import { describe, expect, it } from 'vitest';
import { LEVEL_COST, SCRAP, cardsFor } from '../../src/v3/data/armory';
import { project } from '../../tools/v3/armory-economy/project';

describe('Armory economy: the projection', () => {
  const rows = project(300, 1);
  const at = (maps: number) => rows[maps - 1];

  it('a first clear pays 1095 + 115 a repeat card (the Dec 5 lift, +15%), and finds two cards; a level costs x4', () => {
    expect(SCRAP.wave * 10 + SCRAP.boss * 3 + SCRAP.clear + SCRAP.firstClear).toBe(1095);
    expect(SCRAP.wave * 10 + SCRAP.boss * 3 + SCRAP.clear).toBe(805); // a repeat clear (was 700)
    expect(SCRAP.duplicate).toBe(115);
    expect(cardsFor({ wavesCleared: 13, cleared: true }, true)).toBe(2);
    expect(LEVEL_COST.slice(1).reduce((a, b) => a + b, 0)).toBe(7000);
  });

  it('one card is not maxed in chapter 1, the second is about halfway at the end of chapter 2, and not all of the cards are held until well into chapter 3', () => {
    expect(at(5).top).toBeLessThan(5); // end of chapter 1
    expect(at(10).top).toBeGreaterThanOrEqual(4.9); // end of chapter 2
    expect(at(10).second).toBeGreaterThan(2.5); // a few others about halfway
    expect(at(10).second).toBeLessThan(4.5);
    expect(at(10).allHeld).toBe(0);
    expect(at(15).allHeld).toBeLessThan(0.1);
  });

  it('new cards are rare in chapters 1 and 2: about 4 of 10 finds are new by chapter 1, about 7 of 20 by chapter 2', () => {
    expect(at(5).cardsFound).toBe(10);
    expect(at(5).cardsHeld).toBeGreaterThan(3);
    expect(at(5).cardsHeld).toBeLessThan(5);
    expect(at(10).cardsHeld).toBeLessThan(8.5);
  });
});
