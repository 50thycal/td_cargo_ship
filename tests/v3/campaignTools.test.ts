// The Campaign tools (docs/design/v3-campaign-v1.md): Skip wave and Skip map on
// the pause menu of a real campaign run, behind a switch that is off. A skip
// pays nothing and is flagged in the play log and the journal; replay needs
// no new field (a skip is the log's own 'w' command), so there is no version.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MAP_ORDER } from '../../src/v3/data/maps';
import { CAMPAIGN_TOOLS_KEY, campaignToolsOn, setCampaignTools } from '../../src/v3/platform/campaignTools';
import { campaignFor, journalAdd, journalClear, skipRecord, type JournalEntry } from '../../src/v3/platform/journal';
import { withCampaign } from '../../src/v3/platform/playlogStore';
import { isUnlocked, unlockNext, type Progress } from '../../src/v3/platform/save';
import { _resetStoreForTests } from '../../src/v3/platform/store';
import { createGame, skipWave, step, type Game } from '../../src/v3/sim/game';
import { lastWave } from '../../src/v3/sim/events';
import { LOG_VERSION, Recorder, replay } from '../../src/v3/sim/playlog';
import { scrapTally } from '../../src/v3/data/armory';
import { RULES } from '../../src/v3/data/config';
import { loadProgress } from '../../src/v3/platform/save';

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

const glob = globalThis as unknown as { localStorage: Storage };
let prev: Storage;
beforeEach(() => {
  prev = glob.localStorage;
  glob.localStorage = memStorage();
  _resetStoreForTests();
});
afterEach(() => {
  glob.localStorage = prev;
  _resetStoreForTests();
});

const DT = 1 / 60;
function run(skips: boolean): { g: Game; rec: Recorder } {
  const g = createGame('strait', 5, 1);
  const rec = new Recorder(g, {
    build: 'test',
    startedAt: '2026-12-04T00:00:00Z',
    firstWave: 1,
    ...(skips ? { skips: { waves: [] } } : {}),
    device: { w: 1, h: 1, dpr: 1, touch: false, ua: '' },
  });
  return { g, rec };
}
function take(g: Game, rec: Recorder): void {
  for (const c of [...g.offer]) {
    if (g.phase !== 'draft') return;
    rec.pick(c);
  }
}

describe('the switch', () => {
  it('is off until turned on, and kept', () => {
    expect(campaignToolsOn()).toBe(false);
    setCampaignTools(true);
    expect(campaignToolsOn()).toBe(true);
    expect(glob.localStorage.getItem(CAMPAIGN_TOOLS_KEY)).toBe('1');
    setCampaignTools(false);
    expect(campaignToolsOn()).toBe(false);
  });
});

describe('Skip wave in a campaign run with the tools', () => {
  it('goes to the draft, is flagged in the log, and banks nothing', () => {
    const { g, rec } = run(true);
    for (let i = 0; i < 90; i++) step(g, DT);
    const score = g.score;
    expect(rec.skipWave()).toBe(true);
    expect(g.phase).toBe('draft');
    expect(g.history.length).toBe(0);
    expect(g.score).toBe(score);
    // The scrap a run pays is read from the waves cleared: none.
    const tally = scrapTally(g.history, RULES.wavesToClear, lastWave(g));
    expect(tally.waves).toBe(0);
    take(g, rec);
    for (let i = 0; i < 90; i++) step(g, DT);
    expect(rec.skipWave()).toBe(true);
    const log = rec.finish('quit');
    expect(log.skips).toEqual({ waves: [1, 2] });
    expect(log.tools).toBeUndefined();
    expect(log.v).toBe(LOG_VERSION);
    // Replay needs nothing else: the skips are the log's 'w' commands.
    expect(log.commands.filter((c) => c[1] === 'w').length).toBe(2);
    const again = replay(log);
    expect(again.wave).toBe(g.wave);
    expect(again.history.length).toBe(g.history.length);
  });

  it('a run without the switch records nothing about skips', () => {
    const { g, rec } = run(false);
    for (let i = 0; i < 90; i++) step(g, DT);
    expect(rec.skipWave()).toBe(true); // the sim allows it; the screen only offers it with the tools
    expect(rec.log.skips).toBeUndefined();
  });

  it('a saved run goes on with its skips, and a log from before has none', () => {
    const { g, rec } = run(true);
    for (let i = 0; i < 90; i++) step(g, DT);
    rec.skipWave();
    const snap = rec.snapshot();
    expect(snap.skips).toEqual({ waves: [1] });
    snap.skips!.waves.push(99); // a copy: the recorder's own list is safe
    expect(rec.log.skips).toEqual({ waves: [1] });
    expect(skipRecord({ map: 'strait' })).toBeUndefined();
    const old = run(false).rec.snapshot();
    expect('skips' in old).toBe(false);
    expect(replay(old).wave).toBe(1);
  });

  it('a boss round and the last wave cannot be skipped', () => {
    const g = createGame('strait', 5, 1);
    g.wave = lastWave(g);
    expect(skipWave(g)).toBe(false);
  });
});

describe('the record in the log and the journal', () => {
  it('the log carries campaign.tools, with the skipped waves and map', () => {
    const { g, rec } = run(true);
    for (let i = 0; i < 90; i++) step(g, DT);
    rec.skipWave();
    rec.log.skips!.mapSkipped = true;
    const stored = withCampaign(rec.finish('quit'));
    expect(stored.campaign?.tools).toEqual({ skippedWaves: [1], skippedMaps: ['strait'] });
    const plain = withCampaign(run(false).rec.finish('quit'));
    expect(plain.campaign && 'tools' in plain.campaign).toBe(false);
  });

  it('the journal marks a run started with the tools and what it skipped', () => {
    journalClear();
    journalAdd({ kind: 'run_started', runId: 'r1', map: 'strait', armory: {}, held: {}, scrap: 5, tools: true });
    journalAdd({ kind: 'run_ended', runId: 'r1', map: 'strait', result: 'quit', wave: 3, cards: [], firstClear: false, scrapEarned: null, scrapAfter: 5, skips: { skippedWaves: [1, 2], skippedMaps: ['strait'] } });
    const rec = campaignFor('r1');
    const journal = rec.journal as JournalEntry[];
    expect(journal.find((e) => e.kind === 'run_started' && e.tools === true)).toBeTruthy();
    expect(journal.find((e) => e.kind === 'run_ended' && e.skips?.skippedWaves.length === 2)).toBeTruthy();
    expect(rec.scrapEnd).toBe(5);
  });
});

describe('Skip map', () => {
  it('opens the next map and nothing else: no clear, no first clear, no scrap, no best', () => {
    const p = loadProgress();
    expect(p.unlocked).toBe(1);
    const before: Progress = structuredClone(p);
    expect(isUnlocked(p, MAP_ORDER[1])).toBe(false);
    expect(unlockNext(p, MAP_ORDER[0])).toBe(true);
    expect(isUnlocked(p, MAP_ORDER[1])).toBe(true);
    expect(p.cleared).toEqual([]);
    expect(p.scrap).toBe(before.scrap);
    expect(p.cards).toBe(before.cards);
    expect(p.best).toEqual({});
    // Saved, and idempotent: a later map already open stays open.
    expect(loadProgress().unlocked).toBe(2);
    expect(unlockNext(p, MAP_ORDER[0])).toBe(false);
    p.unlocked = 5;
    expect(unlockNext(p, MAP_ORDER[0])).toBe(false);
    expect(p.unlocked).toBe(5);
  });

  it('the last map has no next to open', () => {
    const p = loadProgress();
    p.unlocked = MAP_ORDER.length;
    expect(unlockNext(p, MAP_ORDER[MAP_ORDER.length - 1])).toBe(false);
  });
});
