// Carrier skins (the player's picks of 2026-12-08, docs/design/v3-concepts-dec8.md):
// Night Ops unlocks when every chapter 1 map is cleared (the log v102 clear:
// wave 10 survived), the choice is saved in progress, and a skin not
// unlocked is never worn.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MAP_ORDER, chapterOf, type MapId } from '../../src/v3/data/maps';
import { DEFAULT_SKIN, SKINS, SKIN_ORDER, skinProgress, skinUnlocked, skinsUnlockedBy, unlockedSkins } from '../../src/v3/data/skins';
import { carrierSkinOf, chooseSkin, loadProgress, markSkinsSeen, recordResult, saveProgress, skinNews, type Progress } from '../../src/v3/platform/save';
import { _resetStoreForTests } from '../../src/v3/platform/store';

const CH1 = MAP_ORDER.filter((m) => chapterOf(m) === 1);

function memStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

const g = globalThis as { localStorage?: Storage };
let prevLs: Storage | undefined;
beforeEach(() => {
  prevLs = g.localStorage;
  g.localStorage = memStorage();
  _resetStoreForTests();
});
afterEach(() => {
  g.localStorage = prevLs;
  _resetStoreForTests();
});

function progress(cleared: MapId[]): Progress {
  return { unlocked: cleared.length + 1, best: {}, cards: 0, armory: {}, equipped: { gun: null, hull: null, supply: null }, cleared: [...cleared], bonus: [], armoryV: 3, scrap: 0, scrapEarned: 0 };
}

/** A run on `map`: cleared (wave 10 survived) or lost at wave 6. */
function run(cleared: boolean) {
  return { score: 1000, wave: cleared ? 10 : 6, cleared, wavesCleared: cleared ? 10 : 5 };
}

describe('the unlock rule', () => {
  it('offers the default and Night Ops; the default is always open', () => {
    expect(SKIN_ORDER).toEqual(['navy', 'night']);
    expect(DEFAULT_SKIN).toBe('navy');
    expect(SKINS.night.name).toBe('Night Ops');
    expect(skinUnlocked([], 'navy')).toBe(true);
    expect(unlockedSkins([])).toEqual(['navy']);
  });

  it('Night Ops needs every chapter 1 map cleared', () => {
    expect(CH1).toHaveLength(5);
    expect(skinUnlocked(CH1.slice(0, 4), 'night')).toBe(false);
    expect(skinProgress(CH1.slice(0, 4), 'night')).toEqual({ done: 4, of: 5 });
    expect(skinUnlocked(CH1, 'night')).toBe(true);
    // Chapter 2 maps do not count for it.
    const ch2 = MAP_ORDER.filter((m) => chapterOf(m) === 2);
    expect(skinUnlocked([...CH1.slice(0, 4), ...ch2], 'night')).toBe(false);
    expect(skinsUnlockedBy(CH1.slice(0, 4), CH1)).toEqual(['night']);
    expect(skinsUnlockedBy(CH1, CH1)).toEqual([]);
  });

  it('the run that clears chapter 1\'s last map unlocks it; a loss there does not', () => {
    const last = CH1[4];
    const p = progress(CH1.slice(0, 4));
    expect(recordResult(p, last, run(false), () => 0).skins).toEqual([]);
    expect(skinUnlocked(p.cleared, 'night')).toBe(false);
    expect(recordResult(p, last, run(true), () => 0).skins).toEqual(['night']);
    expect(skinUnlocked(p.cleared, 'night')).toBe(true);
    // Clearing it again unlocks nothing new.
    expect(recordResult(p, last, run(true), () => 0).skins).toEqual([]);
  });

  it('clearing maps in any order: the last of the five unlocks it', () => {
    const p = progress([]);
    const order = [...CH1].reverse();
    const got = order.map((m) => recordResult(p, m, run(true), () => 0).skins);
    expect(got.slice(0, 4).every((s) => s.length === 0)).toBe(true);
    expect(got[4]).toEqual(['night']);
  });
});

describe('the saved choice', () => {
  it('a locked skin cannot be picked; the default is worn', () => {
    const p = progress(CH1.slice(0, 2));
    expect(chooseSkin(p, 'night')).toBe(false);
    expect(p.skin).toBeUndefined();
    expect(carrierSkinOf(p)).toBe('navy');
  });

  it('an unlocked skin is picked, saved and loaded back', () => {
    const p = progress(CH1);
    saveProgress(p);
    expect(chooseSkin(p, 'night')).toBe(true);
    expect(carrierSkinOf(p)).toBe('night');
    const back = loadProgress();
    expect(back.skin).toBe('night');
    expect(carrierSkinOf(back)).toBe('night');
    // Back to the default.
    expect(chooseSkin(back, 'navy')).toBe(true);
    expect(loadProgress().skin).toBe('navy');
  });

  it('a save naming a skin it has not unlocked, or an unknown one, wears the default', () => {
    saveProgress({ ...progress(CH1.slice(0, 1)), skin: 'night' });
    expect(carrierSkinOf(loadProgress())).toBe('navy');
    g.localStorage!.setItem('straitwatch.v3.progress', JSON.stringify({ ...progress(CH1), skin: 'dazzle', skinsSeen: ['night', 'desert'] }));
    const p = loadProgress();
    expect(p.skin).toBeUndefined();
    expect(p.skinsSeen).toEqual(['night']);
    expect(carrierSkinOf(p)).toBe('navy');
  });

  it('a skin unlocked is told of once', () => {
    const p = progress(CH1);
    expect(skinNews(p)).toEqual(['night']);
    markSkinsSeen(p, ['night']);
    expect(skinNews(p)).toEqual([]);
    expect(loadProgress().skinsSeen).toEqual(['night']);
    expect(skinNews(progress(CH1.slice(0, 4)))).toEqual([]);
  });
});
