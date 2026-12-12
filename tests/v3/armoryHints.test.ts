// The Armory's Recommended switch (2026-12-05): the measured table
// (tools/v3/loadout/sweep.ts) and how the Armory and the result screen read it.
import { afterEach, describe, expect, it } from 'vitest';
import { ARMORY, BAY_ORDER } from '../../src/v3/data/armory';
import { nextMapToPlay, recommendTip, recommendedFor } from '../../src/v3/data/armoryHints';
import { MAP_ORDER, chapterOf } from '../../src/v3/data/maps';
import { RECOMMENDED_BY_CHAPTER, RECOMMENDED_BY_MAP } from '../../src/v3/data/recommendedLoadout';
import type { JournalEntry } from '../../src/v3/platform/journal';
import { RECOMMEND_KEY, recommendOn, recommendReady, setRecommend } from '../../src/v3/platform/recommend';

describe('the recommended loadout table', () => {
  it('has chapters 1 and 2 measured map by map, two cards a bay, each in its own bay, never Salvage Crews', () => {
    for (const map of MAP_ORDER.filter((m) => chapterOf(m) <= 2)) expect(RECOMMENDED_BY_MAP[map], map).toBeTruthy();
    for (const r of [...Object.values(RECOMMENDED_BY_MAP), ...Object.values(RECOMMENDED_BY_CHAPTER)]) {
      for (const bay of BAY_ORDER) {
        const top = r![bay];
        expect(top.length).toBe(2);
        expect(new Set(top.map((c) => c.id)).size).toBe(2);
        for (const c of top) {
          expect(ARMORY[c.id].bay).toBe(bay);
          expect(c.id).not.toBe('salvage');
          expect(c.won).toBeGreaterThanOrEqual(0);
          expect(c.won).toBeLessThanOrEqual(1);
        }
        expect(top[0].won).toBeGreaterThanOrEqual(top[1].won);
      }
    }
  });

  it('every map gets a recommendation: its own, else its chapter\'s best', () => {
    for (const map of MAP_ORDER) {
      const r = recommendedFor(map);
      expect(r.source).toBe(RECOMMENDED_BY_MAP[map] ? 'map' : RECOMMENDED_BY_CHAPTER[chapterOf(map)] ? 'chapter' : 'game');
      for (const bay of BAY_ORDER) expect(r.bays[bay].length).toBeGreaterThan(0);
    }
  });

  it('the result tip names one card a bay, the one held first', () => {
    const r = recommendedFor('strait');
    const second = r.bays.gun[1].id;
    const tip = recommendTip('strait', { [second]: 2 });
    expect(tip).toMatch(/^Tip: the Armory recommends .+ \(Gun\), .+ \(Hull\), .+ \(Supply\) for this map\.$/);
    expect(tip).toContain(`${ARMORY[second].name} (Gun)`);
    expect(recommendTip('strait', {})).toContain(`${ARMORY[r.bays.gun[0].id].name} (Gun)`);
  });

  it('from the menu it reads the next map to play', () => {
    expect(nextMapToPlay({ unlocked: 1, cleared: [] })).toBe('strait');
    expect(nextMapToPlay({ unlocked: 3, cleared: ['strait', 'kesh'] })).toBe('marrow');
    expect(nextMapToPlay({ unlocked: 2, cleared: ['strait', 'kesh'] })).toBe('kesh');
  });
});

describe('the Recommended switch', () => {
  const store: Record<string, string> = {};
  const prev = (globalThis as { localStorage?: unknown }).localStorage;
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v), removeItem: (k: string) => delete store[k] };
  afterEach(() => {
    (globalThis as { localStorage?: unknown }).localStorage = prev;
  });

  it('is off until turned on, and kept', () => {
    expect(recommendOn()).toBe(false);
    setRecommend(true);
    expect(store[RECOMMEND_KEY]).toBe('1');
    expect(recommendOn()).toBe(true);
    setRecommend(false);
    expect(recommendOn()).toBe(false);
  });
});

describe('the Recommended switch is offered for a map once it has been played and lost (Dec 6)', () => {
  const ended = (map: string, result: 'won' | 'lost'): JournalEntry => ({ n: 1, at: '', kind: 'run_ended', runId: 'r', map, result, wave: 4, cards: [], firstClear: false, scrapEarned: null, scrapAfter: 0 });
  const lost = (map: string) => ended(map, 'lost');
  const won = (map: string) => ended(map, 'won');

  it('not on a map never played', () => {
    expect(recommendReady({ best: {}, cleared: [] }, 'strait', [])).toBe(false);
    expect(recommendReady({ best: { kesh: { score: 1, wave: 2 } }, cleared: [] }, 'strait', [lost('kesh')])).toBe(false);
  });

  it('on a map played and not cleared (every run on it was lost)', () => {
    expect(recommendReady({ best: { strait: { score: 0, wave: 1 } }, cleared: [] }, 'strait', [])).toBe(true);
  });

  it('on a cleared map only if a lost run on it is on record', () => {
    const p = { best: { strait: { score: 900, wave: 13 } }, cleared: ['strait'] };
    expect(recommendReady(p, 'strait', [won('strait')])).toBe(false);
    expect(recommendReady(p, 'strait', [lost('strait'), won('strait')])).toBe(true);
  });
});
