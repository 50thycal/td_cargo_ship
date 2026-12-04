// The campaign journal and the V1 label (docs/design/v3-campaign-v1.md): what
// is kept on the device, what a play log and a journal record carry, and that
// replay never reads any of it.

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAMPAIGN_LABEL } from '../../src/v3/data/campaign';
import { MAP_ORDER } from '../../src/v3/data/maps';
import { JOURNAL_KEEP, LOG_JOURNAL_MAX, campaignFor, heldLevels, journalAdd, journalClear, journalEntries, type FoundCard } from '../../src/v3/platform/journal';
import { _resetJournalUploadForTests, JOURNAL_DEBOUNCE_MS, journalRecord, storeLog, uploadJournalSoon } from '../../src/v3/platform/playlogStore';
import { _resetStoreForTests } from '../../src/v3/platform/store';
import { LOG_GAME, LOG_VERSION, Recorder, replay, type PlayLog } from '../../src/v3/sim/playlog';
import { createGame } from '../../src/v3/sim/game';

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

/** What api/playlog.ts's validLog needs (kept in step by hand). */
function accepted(x: unknown): boolean {
  const l = x as Record<string, unknown>;
  return typeof l.id === 'string' && /^[0-9A-Za-z-]{1,64}$/.test(l.id) && typeof l.v === 'number' && typeof l.map === 'string' && typeof l.seed === 'number' && Array.isArray(l.commands);
}

const device = { w: 874, h: 402, dpr: 3, touch: true, ua: 'test' };
const sent: Record<string, unknown>[] = [];
const g = globalThis as unknown as Record<string, unknown>;
const old = { window: g.window, location: g.location, localStorage: g.localStorage };

beforeAll(() => {
  // The artifact db is the channel: a fake that keeps what is set.
  g.window = { claude: { use: async () => ({ collection: () => ({ doc: (id: string) => ({ set: async (d: unknown) => void sent.push({ ...(d as object), docId: id }) }) }) }) } };
  g.location = { protocol: 'http:', hostname: 'localhost' };
});
afterAll(() => {
  g.window = old.window;
  g.location = old.location;
  g.localStorage = old.localStorage;
});
beforeEach(() => {
  g.localStorage = memStorage();
  _resetStoreForTests();
  _resetJournalUploadForTests();
  sent.length = 0;
});

const cardsFound: FoundCard[] = [
  { id: 'fuse', dup: false, scrap: 0 },
  { id: 'reload', dup: true, scrap: 100 },
];

function runLog(id = 'v3-20261204000000-1'): PlayLog {
  const game = createGame(MAP_ORDER[0], 1, 1);
  return new Recorder(game, { id, build: 'test', startedAt: '2026-12-04T00:00:00.000Z', firstWave: 1, device }).finish('quit');
}

function playedRun(runId: string, scrapBefore: number, earned: number): void {
  journalAdd({ kind: 'run_started', runId, map: 'strait', armory: { fuse: 2 }, held: { fuse: 2, reload: 1 }, scrap: scrapBefore });
  journalAdd({
    kind: 'run_ended',
    runId,
    map: 'strait',
    result: 'won',
    wave: 13,
    cards: cardsFound,
    firstClear: true,
    scrapEarned: { waves: 400, boss: 150, clear: 150, firstClear: 250, duplicates: 100, salvage: 0, total: earned },
    scrapAfter: scrapBefore + earned,
  });
}

describe('the campaign label', () => {
  it('is one constant, V1 for this playthrough', () => {
    expect(CAMPAIGN_LABEL).toBe('V1');
  });
});

describe('the journal', () => {
  it('appends numbered, timestamped entries in order and reads them back', () => {
    const a = journalAdd({ kind: 'armory_opened', scrap: 500, cards: 3, held: { fuse: 1 } }, '2026-12-04T10:00:00.000Z');
    const b = journalAdd({ kind: 'level_up', card: 'fuse', from: 1, to: 2, cost: 150, scrapAfter: 350 }, '2026-12-04T10:00:05.000Z');
    expect([a.n, b.n]).toEqual([1, 2]);
    expect(journalEntries().map((e) => [e.n, e.at, e.kind])).toEqual([
      [1, '2026-12-04T10:00:00.000Z', 'armory_opened'],
      [2, '2026-12-04T10:00:05.000Z', 'level_up'],
    ]);
    expect(journalEntries()[1]).toMatchObject({ card: 'fuse', from: 1, to: 2, cost: 150, scrapAfter: 350 });
  });

  it('keeps only the last JOURNAL_KEEP entries and never reuses a number', () => {
    for (let i = 0; i < JOURNAL_KEEP + 25; i++) journalAdd({ kind: 'map_chosen', map: 'strait' });
    const all = journalEntries();
    expect(all).toHaveLength(JOURNAL_KEEP);
    expect(all[0].n).toBe(26);
    expect(all.at(-1)!.n).toBe(JOURNAL_KEEP + 25);
    expect(journalAdd({ kind: 'map_chosen', map: 'strait' }).n).toBe(JOURNAL_KEEP + 26);
  });

  it('stays small: a full journal of the largest entries is far under the db and 1 MB limits', () => {
    const held = Object.fromEntries(['reload', 'warhead', 'motor', 'fuse', 'pierce', 'plating', 'pointdef', 'repair', 'boilers', 'lifeboats', 'magazine', 'longload', 'drops', 'stockpile', 'quartermaster', 'salvage', 'heavy'].map((k) => [k, 5]));
    for (let i = 0; i < JOURNAL_KEEP; i++) {
      journalAdd({ kind: 'run_started', runId: 'v3-20261204000000-12345', map: 'harbor-mouth', armory: held, held, scrap: 123456 });
    }
    expect(JSON.stringify(journalEntries()).length).toBeLessThan(200 * 1024);
  });

  it('survives broken storage', () => {
    g.localStorage = {
      getItem: () => 'not json',
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => {},
    };
    expect(journalEntries()).toEqual([]);
    expect(() => journalAdd({ kind: 'map_chosen', map: 'strait' })).not.toThrow();
  });

  it('heldLevels leaves out cards at 0', () => {
    expect(heldLevels({ fuse: 2, reload: 0, motor: 1 })).toEqual({ fuse: 2, motor: 1 });
  });
});

describe("a run's campaign record", () => {
  it('is the label alone for a run the journal never saw (Free Play, Test Lab, dev)', () => {
    expect(campaignFor('v3-nothing')).toEqual({ label: 'V1' });
  });

  it('carries the scrap at start and end, the cards found and the entries since the previous run', () => {
    playedRun('run-a', 0, 1000);
    journalAdd({ kind: 'armory_opened', scrap: 1000, cards: 2, held: { fuse: 1 } });
    journalAdd({ kind: 'level_up', card: 'fuse', from: 1, to: 2, cost: 150, scrapAfter: 850 });
    journalAdd({ kind: 'map_chosen', map: 'kesh' });
    playedRun('run-b', 850, 600);
    const c = campaignFor('run-b');
    expect(c).toMatchObject({ label: 'V1', scrapStart: 850, scrapEnd: 1450, cards: cardsFound, firstClear: true });
    expect(c.scrapEarned?.total).toBe(600);
    // Since the previous run ended: the Armory visit, the level, the map, this run's start and end.
    expect(c.journal?.map((e) => e.kind)).toEqual(['armory_opened', 'level_up', 'map_chosen', 'run_started', 'run_ended']);
    expect(c.journalTrimmed).toBeUndefined();
  });

  it('a run still in play has its start and the scrap at start, not the end', () => {
    journalAdd({ kind: 'run_started', runId: 'run-c', map: 'strait', armory: {}, held: {}, scrap: 40 });
    const c = campaignFor('run-c');
    expect(c.scrapStart).toBe(40);
    expect(c.scrapEnd).toBeUndefined();
    expect(c.cards).toBeUndefined();
  });

  it('caps the entries a log carries', () => {
    for (let i = 0; i < LOG_JOURNAL_MAX + 20; i++) journalAdd({ kind: 'map_chosen', map: 'strait' });
    playedRun('run-d', 0, 100);
    const c = campaignFor('run-d');
    expect(c.journal).toHaveLength(LOG_JOURNAL_MAX);
    expect(c.journalTrimmed).toBe(22);
    expect(c.journal!.at(-1)!.kind).toBe('run_ended');
  });
});

describe('stored logs and the journal record', () => {
  it('every stored log carries the label, a campaign run also its Armory context, and replay ignores it', async () => {
    const log = runLog('run-e');
    playedRun('run-e', 100, 500);
    expect(await storeLog(log)).toBe('sent');
    const out = sent.at(-1) as unknown as PlayLog;
    expect(out.campaign).toMatchObject({ label: 'V1', scrapStart: 100, scrapEnd: 600 });
    expect(out.campaign?.cards).toEqual(cardsFound);
    expect(accepted(out)).toBe(true);
    // The same log without the field replays to the same game.
    const a = replay(log);
    const b = replay(out);
    expect([b.steps, b.score, b.wave]).toEqual([a.steps, a.score, a.wave]);
    expect(JSON.stringify(log)).not.toContain('campaign');
  });

  it('a note record gets the label too', async () => {
    const note: PlayLog = { ...runLog('v3-note-20261204022213'), notesOnly: true, notes: [{ step: 0, at: 'x', where: 'menu', text: 'hi' } as never] };
    await storeLog(note);
    expect((sent.at(-1) as unknown as PlayLog).campaign).toEqual({ label: 'V1' });
  });

  it('the journal record is note-only in shape, valid for api/playlog.ts, and small', () => {
    for (let i = 0; i < JOURNAL_KEEP / 2; i++) playedRun(`run-${i}`, i, 10);
    const rec = journalRecord({ build: 'test', device }, new Date('2026-12-04T10:00:00Z'));
    expect(rec).toMatchObject({ v: LOG_VERSION, game: LOG_GAME, id: 'v3-journal-V1-20261204', notesOnly: true, commands: [], seed: 0, map: MAP_ORDER[0] });
    expect(rec.campaign).toMatchObject({ label: 'V1', kind: 'journal' });
    expect(rec.campaign?.journal).toHaveLength(JOURNAL_KEEP);
    expect(accepted(rec)).toBe(true);
    expect(JSON.stringify(rec).length).toBeLessThan(240 * 1024);
  });

  it('uploads the journal once after a burst of changes, and not while a run is in play', async () => {
    vi.useFakeTimers();
    try {
      const make = () => ({ build: 'test', device });
      journalAdd({ kind: 'level_up', card: 'fuse', from: 1, to: 2, cost: 150, scrapAfter: 0 });
      uploadJournalSoon(make);
      journalAdd({ kind: 'level_up', card: 'fuse', from: 2, to: 3, cost: 300, scrapAfter: 0 });
      uploadJournalSoon(make);
      await vi.advanceTimersByTimeAsync(JOURNAL_DEBOUNCE_MS + 10);
      const docs = sent.filter((d) => String(d.docId).startsWith('v3-journal-'));
      expect(docs).toHaveLength(1);
      expect((docs[0] as unknown as PlayLog).campaign?.journal).toHaveLength(2);
      uploadJournalSoon(make, () => true);
      await vi.advanceTimersByTimeAsync(JOURNAL_DEBOUNCE_MS + 10);
      expect(sent.filter((d) => String(d.docId).startsWith('v3-journal-'))).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('clearing the journal empties it', () => {
    journalAdd({ kind: 'map_chosen', map: 'strait' });
    journalClear();
    expect(journalEntries()).toEqual([]);
  });
});
