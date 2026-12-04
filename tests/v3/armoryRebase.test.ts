// The one-time Armory rebase (platform/economy.ts, docs/design/v3-campaign-v1.md,
// "The one-time Armory rebase"): idempotent, the old save kept once, map
// progress untouched, never above the levels held, never above the budget,
// never run on a fresh save or on the Test Lab's Armory.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ARMORY_ORDER, LEVEL_COST, armoryLevel, type ArmoryLevels } from '../../src/v3/data/armory';
import { MAP_ORDER } from '../../src/v3/data/maps';
import { BACKUP_KEY, ECONOMY_VERSION, REBASE_NOTICE, planRebase } from '../../src/v3/platform/economy';
import { journalEntries, type EconomyRebased } from '../../src/v3/platform/journal';
import { loadProgress, saveProgress } from '../../src/v3/platform/save';
import { _resetStoreForTests } from '../../src/v3/platform/store';
import { EXAMPLES } from '../../tools/v3/armory-economy/examples';

const g = globalThis as unknown as { localStorage?: Storage };
const was = g.localStorage;
const store = new Map<string, string>();
const KEY = 'straitwatch.v3.progress';

beforeEach(() => {
  store.clear();
  _resetStoreForTests();
  g.localStorage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => store.get(k) ?? null,
    key: (i: number) => [...store.keys()][i] ?? null,
    removeItem: (k: string) => void store.delete(k),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
  } as Storage;
});
afterAll(() => {
  g.localStorage = was;
});

/** The player's chapter 1 save as the old economy left it (no economyV). */
function oldSave(over: Record<string, unknown> = {}): string {
  const ex = EXAMPLES[2].input;
  return JSON.stringify({
    unlocked: 6,
    best: { strait: { score: 900, wave: 13 }, kesh: { score: 700, wave: 13 } },
    cards: ex.cards,
    armory: ex.armory,
    equipped: ex.equipped,
    cleared: ex.cleared,
    armoryV: 3,
    scrap: ex.scrap,
    scrapEarned: ex.scrapEarned,
    open: ['island'],
    mapsV: 2,
    ...over,
  });
}

const spentAtNewCosts = (a: ArmoryLevels) => ARMORY_ORDER.reduce((n, id) => n + LEVEL_COST.slice(1, armoryLevel(a, id)).reduce((x, y) => x + y, 0), 0);

describe('the rebase estimator', () => {
  it('on every example: never above the levels held, never above the budget, equipped cards kept, focus first', () => {
    for (const e of EXAMPLES) {
      const p = planRebase(e.input);
      for (const id of ARMORY_ORDER) expect(armoryLevel(p.armory, id)).toBeLessThanOrEqual(armoryLevel(e.input.armory, id));
      expect(spentAtNewCosts(p.armory) + p.scrap).toBe(p.budget);
      for (const id of Object.values(e.input.equipped)) if (id) expect(armoryLevel(p.armory, id)).toBeGreaterThan(0);
      expect(armoryLevel(p.armory, p.focus!)).toBeGreaterThan(1);
      const held = ARMORY_ORDER.filter((id) => armoryLevel(e.input.armory, id) > 0).length;
      expect(p.newCards).toBeLessThan(held);
      expect(p.finds).toBeLessThanOrEqual(e.input.cards);
    }
  });

  it('the focus card is paid first: others only rise once it is at the level it had', () => {
    for (const e of EXAMPLES) {
      const p = planRebase(e.input);
      const focusDone = armoryLevel(p.armory, p.focus!) === armoryLevel(e.input.armory, p.focus!);
      if (!focusDone) for (const id of p.kept) if (id !== p.focus) expect(armoryLevel(p.armory, id) - 1).toBeLessThanOrEqual(0);
    }
  });

  it('holds for any save: random Armories, banks and clears', () => {
    let seed = 7;
    const rnd = (k: number) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % k);
    for (let i = 0; i < 300; i++) {
      const armory: ArmoryLevels = {};
      const held = 1 + rnd(15);
      for (let k = 0; k < held; k++) armory[ARMORY_ORDER[rnd(15)]] = 1 + rnd(5);
      const ids = ARMORY_ORDER.filter((id) => armoryLevel(armory, id) > 0);
      const p = planRebase({
        cards: ids.length + rnd(40),
        armory,
        equipped: { gun: ids[0], hull: null, supply: ids[ids.length - 1] },
        cleared: MAP_ORDER.slice(0, rnd(21)),
        scrap: rnd(3000),
        scrapEarned: rnd(2) ? 0 : rnd(20000),
      });
      for (const id of ARMORY_ORDER) expect(armoryLevel(p.armory, id)).toBeLessThanOrEqual(armoryLevel(armory, id));
      expect(spentAtNewCosts(p.armory)).toBeLessThanOrEqual(p.budget);
      expect(spentAtNewCosts(p.armory) + p.scrap).toBe(p.budget);
      expect(p.kept.length).toBeLessThanOrEqual(ids.length);
      expect(p.kept.length).toBeGreaterThanOrEqual(1);
      expect(armoryLevel(p.armory, ids[0])).toBeGreaterThan(0);
    }
  });

  it('with nothing held there is nothing to rebase', () => {
    const p = planRebase({ cards: 0, armory: {}, equipped: { gun: null, hull: null, supply: null }, cleared: [], scrap: 300, scrapEarned: 300 });
    expect(p.changed).toBe(false);
    expect(p.kept).toEqual([]);
  });
});

describe('the rebase on load', () => {
  it('rebases an old save once, keeps every map result, and saves the version', () => {
    const raw = oldSave();
    store.set(KEY, raw);
    const old = JSON.parse(raw);
    const p = loadProgress();
    expect(p.economyV).toBe(ECONOMY_VERSION);
    expect(p.unlocked).toBe(old.unlocked);
    expect(p.cleared).toEqual(old.cleared);
    expect(p.best).toEqual(old.best);
    expect(p.open).toEqual(old.open);
    expect(p.mapsV).toBe(old.mapsV);
    for (const id of ARMORY_ORDER) expect(armoryLevel(p.armory, id)).toBeLessThanOrEqual(armoryLevel(old.armory, id));
    expect(ARMORY_ORDER.filter((id) => armoryLevel(p.armory, id) > 0).length).toBeLessThan(Object.keys(old.armory).length);
    for (const id of Object.values(p.equipped)) if (id) expect(armoryLevel(p.armory, id)).toBeGreaterThan(0);
    expect(p.economyNotice).toBe(true);
    expect(JSON.parse(store.get(KEY)!)).toEqual(p);
  });

  it('backs the old save up as its own key, byte for byte, and never overwrites it', () => {
    const raw = oldSave();
    store.set(KEY, raw);
    loadProgress();
    expect(store.get(BACKUP_KEY)).toBe(raw);
    // Put an older economy back by hand: it runs again, but the first backup stays.
    const again = JSON.parse(store.get(KEY)!);
    delete again.economyV;
    again.armory = { reload: 5, warhead: 5 };
    store.set(KEY, JSON.stringify(again));
    loadProgress();
    expect(store.get(BACKUP_KEY)).toBe(raw);
  });

  it('is idempotent: loading again changes nothing and adds nothing to the journal', () => {
    store.set(KEY, oldSave());
    const first = loadProgress();
    const saved = store.get(KEY);
    const entries = journalEntries().length;
    expect(loadProgress()).toEqual(first);
    expect(loadProgress()).toEqual(first);
    expect(store.get(KEY)).toBe(saved);
    expect(journalEntries().length).toBe(entries);
  });

  it('records economy_rebased in the journal with the before and after levels and Scrap', () => {
    store.set(KEY, oldSave());
    const p = loadProgress();
    const e = journalEntries().filter((x): x is EconomyRebased => x.kind === 'economy_rebased');
    expect(e).toHaveLength(1);
    expect(e[0].before.armory.reload).toBe(5);
    expect(e[0].before.scrap).toBe(EXAMPLES[2].input.scrap);
    expect(e[0].after.armory).toEqual(Object.fromEntries(Object.entries(p.armory).filter(([, v]) => (v ?? 0) > 0)));
    expect(e[0].after.scrap).toBe(p.scrap);
    expect(e[0].budget).toBe(spentAtNewCosts(p.armory) + p.scrap);
  });

  it('does not run on a fresh save, or on one already at the version', () => {
    const fresh = loadProgress();
    expect(fresh.economyV).toBe(ECONOMY_VERSION);
    expect(store.has(BACKUP_KEY)).toBe(false);
    expect(journalEntries()).toHaveLength(0);
    // A save a player has been building on the new economy.
    const cur = oldSave({ economyV: ECONOMY_VERSION });
    store.set(KEY, cur);
    const p = loadProgress();
    for (const id of ARMORY_ORDER) expect(armoryLevel(p.armory, id)).toBe(armoryLevel(JSON.parse(cur).armory, id));
    expect(p.economyNotice).toBeUndefined();
    expect(store.has(BACKUP_KEY)).toBe(false);
    // A save written by a fresh game is never rebased.
    saveProgress(fresh);
    expect(loadProgress().economyV).toBe(ECONOMY_VERSION);
    expect(store.has(BACKUP_KEY)).toBe(false);
  });

  it('a save with nothing earned is stamped, with no backup and no notice', () => {
    store.set(KEY, JSON.stringify({ unlocked: 1, best: {}, cards: 0, armory: {}, equipped: {}, cleared: [], armoryV: 3, scrap: 0, scrapEarned: 0, mapsV: 2 }));
    const p = loadProgress();
    expect(p.economyV).toBe(ECONOMY_VERSION);
    expect(p.economyNotice).toBeUndefined();
    expect(store.has(BACKUP_KEY)).toBe(false);
  });

  it("leaves the Test Lab's own Armory alone", () => {
    const lab = JSON.stringify({ v: 1, chapters: { 1: { reload: 5, warhead: 5 } } });
    store.set('straitwatch.v3.lab.armory', lab);
    store.set(KEY, oldSave());
    loadProgress();
    expect(store.get('straitwatch.v3.lab.armory')).toBe(lab);
  });

  it('says one plain line', () => {
    expect(REBASE_NOTICE).toBe('Armory re-balanced to the new economy. Your old save is kept as a backup.');
  });
});
