// The notifications round (docs/design/v3-notifications.md): call-outs sorted
// into categories, each with its own icon and colour; New player tips across
// the middle of the field with an X, a ring on their target, gone once the
// player does the thing; a New enemy card with the name only, once per type;
// no raid warnings.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CALLOUT_KINDS, CATEGORY, TTL, MAX_TTL, newEnemyTitle } from '../../src/v3/ui/alerts';
import { TIP_ACTION_TTL, TIP_SLOW, TIP_SLOW_EASE, TIP_SLOW_HOLD, TIP_TTL, TipQueue, tipBand, tipTimeScale, type TipSpec } from '../../src/v3/ui/tips';
import { clearSeen, meet } from '../../src/v3/platform/seen';
import { _resetStoreForTests } from '../../src/v3/platform/store';
import { createGame, step, type Game } from '../../src/v3/sim/game';
const DT = 1 / 60;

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

const glob = globalThis as { localStorage?: Storage };
let prev: Storage | undefined;
beforeEach(() => {
  prev = glob.localStorage;
  glob.localStorage = memStorage();
  _resetStoreForTests();
});
afterEach(() => {
  glob.localStorage = prev;
  _resetStoreForTests();
});

describe('categories', () => {
  it('each category has its own icon and its own colour', () => {
    expect(CALLOUT_KINDS).toEqual(['tip', 'enemy', 'boss', 'weapon', 'alert', 'status']);
    const icons = CALLOUT_KINDS.map((k) => CATEGORY[k].icon);
    const colors = CALLOUT_KINDS.map((k) => CATEGORY[k].color);
    expect(new Set(icons).size).toBe(icons.length);
    expect(new Set(colors).size).toBe(colors.length);
    expect(CATEGORY.tip.label).toBe('New player tip');
    expect(CATEGORY.enemy.label).toBe('New enemy');
    for (const t of Object.values(TTL)) expect(t).toBeLessThanOrEqual(MAX_TTL);
  });

  it('a New enemy card says the name and nothing else', () => {
    expect(newEnemyTitle('Attack drone')).toBe('NEW ENEMY · Attack drone');
    expect(newEnemyTitle('Ballistic missile')).toBe('NEW ENEMY · Ballistic missile');
  });
});

/** A stand-in game for the queue: what the tip reads. */
interface Fake {
  shots: number;
  target: { x: number; y: number } | null;
}

const tapTip = (base: number): TipSpec<Fake> => ({
  id: 'basics',
  title: 'Tap a threat to shoot it down',
  target: (g) => (g.target ? { ...g.target, r: 30 } : null),
  done: (g) => g.shots > base,
  slow: true,
});

describe('New player tips', () => {
  it('one at a time: the X sends it away and the next one shows', () => {
    const q = new TipQueue<Fake>();
    const shown: (string | null)[] = [];
    q.onChange = (s) => shown.push(s?.id ?? null);
    q.offer(tapTip(0));
    q.offer({ id: 'map-kesh', title: 'The Hook' });
    q.offer(tapTip(0)); // the same tip twice is one tip
    expect(q.current?.id).toBe('basics');
    q.close();
    expect(q.ended).toEqual([{ id: 'basics', how: 'closed' }]);
    expect(q.current?.id).toBe('map-kesh');
    expect(shown).toEqual(['basics', null, 'map-kesh']);
  });

  it('doing the thing sends it away: the first shot ends the tap tip', () => {
    const q = new TipQueue<Fake>();
    const g: Fake = { shots: 0, target: { x: 400, y: 300 } };
    q.offer(tapTip(g.shots));
    q.update(0.1, g);
    expect(q.mark).toEqual({ x: 400, y: 300, r: 30 });
    q.update(0.1, g);
    expect(q.current).not.toBeNull();
    g.shots = 1;
    q.update(0.016, g);
    expect(q.current).toBeNull();
    expect(q.mark).toBeNull();
    expect(q.ended).toEqual([{ id: 'basics', how: 'done' }]);
  });

  it('a tip that only says something goes on its own; one that asks for a tap waits longer', () => {
    const q = new TipQueue<Fake>();
    const g: Fake = { shots: 0, target: null };
    q.offer({ id: 'map-kesh', title: 'The Hook' });
    for (let t = 0; t < TIP_TTL - 0.1; t += 0.1) q.update(0.1, g);
    expect(q.current).not.toBeNull();
    q.update(0.2, g);
    expect(q.ended.at(-1)).toEqual({ id: 'map-kesh', how: 'timeout' });
    q.offer(tapTip(0));
    for (let t = 0; t < TIP_TTL + 1; t += 0.1) q.update(0.1, g);
    expect(q.current?.id).toBe('basics');
    for (let t = 0; t < TIP_ACTION_TTL; t += 0.1) q.update(0.1, g);
    expect(q.current).toBeNull();
  });

  it('slow motion only once the target is on the field, briefly, then normal speed', () => {
    expect(tipTimeScale(-1)).toBe(1);
    expect(tipTimeScale(0)).toBe(1);
    expect(tipTimeScale(TIP_SLOW_EASE + 0.5)).toBe(TIP_SLOW);
    expect(tipTimeScale(TIP_SLOW_EASE * 2 + TIP_SLOW_HOLD + 0.01)).toBe(1);
    const q = new TipQueue<Fake>();
    const g: Fake = { shots: 0, target: null };
    q.offer(tapTip(0));
    q.update(0.5, g);
    expect(q.timeScale).toBe(1); // nothing to point at yet: the game runs on
    g.target = { x: 100, y: 100 };
    q.update(0.016, g);
    for (let t = 0; t < 1; t += 0.05) q.update(0.05, g);
    expect(q.timeScale).toBe(TIP_SLOW);
    for (let t = 0; t < 3; t += 0.05) q.update(0.05, g);
    expect(q.timeScale).toBe(1);
    // A tip that does not ask for a tap never slows the game.
    const q2 = new TipQueue<Fake>();
    q2.offer({ id: 'radar', title: 'Your radar tower', target: () => ({ x: 1, y: 1, r: 40 }) });
    for (let t = 0; t < 1; t += 0.05) q2.update(0.05, g);
    expect(q2.timeScale).toBe(1);
  });

  it('a tip shows once a save; Settings → Show tips again brings it back', () => {
    expect(meet('tip:basics')).toBe(true);
    expect(meet('tip:basics')).toBe(false);
    expect(meet('pickup:weapon')).toBe(true);
    expect(meet('pickup:weapon')).toBe(false);
    clearSeen();
    expect(meet('tip:basics')).toBe(true);
  });

  it('the card keeps off its own target: the middle, or a band above or below it', () => {
    // A field 400 px tall from y 0, a card 80 px tall: the middle is 200.
    expect(tipBand(50, 0, 400, 80)).toBe('mid'); // a threat up by the bases
    expect(tipBand(380, 0, 400, 80)).toBe('mid');
    expect(tipBand(150, 0, 400, 80)).toBe('down'); // a drop just above the middle
    expect(tipBand(240, 0, 400, 80)).toBe('up');
  });

  it('a wave ending clears the tip and what waits behind it', () => {
    const q = new TipQueue<Fake>();
    q.offer(tapTip(0));
    q.offer({ id: 'map-kesh', title: 'The Hook' });
    q.clear();
    expect(q.current).toBeNull();
    expect(q.ended).toEqual([{ id: 'basics', how: 'cleared' }]);
  });
});

describe('New enemy: once per type', () => {
  it('a run says each enemy type\'s debut once, and a save meets each type once', () => {
    const g: Game = createGame('strait', 7, 1);
    const debuts: string[] = [];
    for (let i = 0; i < 90 / DT && g.phase === 'wave'; i++) {
      step(g, DT);
      for (const e of g.events) if (e.kind === 'debut') debuts.push(e.threat);
      g.events.length = 0;
    }
    expect(debuts.length).toBeGreaterThan(0);
    expect(new Set(debuts).size).toBe(debuts.length);
    // The card's memory: the first sight meets the type, every later one is
    // already met (a second run, another map).
    for (const k of debuts) expect(meet(`threat:${k}`)).toBe(true);
    for (const k of debuts) expect(meet(`threat:${k}`)).toBe(false);
  });
});

describe('no raid warnings, no encounter premises', () => {
  it('the game makes no "INBOUND" raid card and no "ENCOUNTER:" card', () => {
    const app = readFileSync(new URL('../../src/v3/ui/app.ts', import.meta.url), 'utf8');
    expect(app).not.toMatch(/\$\{look\.name\} INBOUND/);
    expect(app).not.toMatch(/ENCOUNTER: \$\{/);
    expect(app).not.toMatch(/enc\.premise/);
    // The raid's siren is kept: the sound goes with the rings on the bases.
    expect(app).toMatch(/'raid\.warning'/);
  });
});
