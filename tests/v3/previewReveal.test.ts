// The map briefing names a chapter's new enemies and weapons only once the
// player has seen them in a game (platform/seen.ts reveal / isRevealed).

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { REVEALED_KEY, SEEN_KEY, clearSeen, isRevealed, meet, reveal } from '../../src/v3/platform/seen';
import { KEYS, _resetStoreForTests } from '../../src/v3/platform/store';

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
let prev: Storage | undefined;
beforeEach(() => {
  prev = g.localStorage;
  g.localStorage = memStorage();
  _resetStoreForTests();
});
afterEach(() => {
  g.localStorage = prev;
  _resetStoreForTests();
});

describe('map preview reveal', () => {
  it('a fresh save has revealed nothing', () => {
    expect(isRevealed('threat:attackHeli')).toBe(false);
    expect(isRevealed('weapon:grapnel')).toBe(false);
  });

  it('seeing a type in a run reveals that type only, and it stays', () => {
    reveal('threat:attackHeli');
    expect(isRevealed('threat:attackHeli')).toBe(true);
    expect(isRevealed('threat:torpedoSub')).toBe(false);
    expect(isRevealed('weapon:attackHeli')).toBe(false);
    reveal('threat:attackHeli');
    expect(JSON.parse(g.localStorage!.getItem(REVEALED_KEY)!).ids).toEqual(['threat:attackHeli']);
  });

  it('a type already met as a tip card counts (a save from before)', () => {
    expect(meet('weapon:focus')).toBe(true);
    expect(isRevealed('weapon:focus')).toBe(true);
  });

  it('Show tips again does not hide a revealed preview again', () => {
    reveal('weapon:grapnel');
    meet('weapon:orbital');
    clearSeen();
    expect(isRevealed('weapon:grapnel')).toBe(true);
    expect(isRevealed('weapon:orbital')).toBe(false);
  });

  it('broken storage reads as nothing revealed, and never throws', () => {
    g.localStorage!.setItem(REVEALED_KEY, '{nope');
    g.localStorage!.setItem(SEEN_KEY, '[');
    expect(isRevealed('threat:drone')).toBe(false);
    expect(() => reveal('threat:drone')).not.toThrow();
  });

  it('the key is one the native store loads', () => {
    expect(KEYS).toContain(REVEALED_KEY);
  });
});
