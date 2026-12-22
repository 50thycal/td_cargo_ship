// The rollout, chapter 1 (log v79, docs/design/v3-rollout.md). The player:
// "Yes, but then also make sure the new tools are in there too for the Test
// Lab when I'm doing the campaign as well ... one that I want to have too is
// level skip so it just skips onto the next one and goes directly to the
// draft screen." The campaign's chapter 1 plays the rebuilt waves and
// bosses; a switch per chapter; old saves still load; the Test Lab's tools
// are a setting that is off; a skipped wave goes to the next draft and
// counts as nothing.
//
// Chapters 2-4 (log v97, docs/design/v3-rollout.md "Chapters 2-4"): the
// player's OK, "2, 3 and 4". Every map plays its rebuilt waves; a log before
// 97 replays (and a run saved then continues) on the old waves; the save is
// kept whole.

import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MAP_ORDER, chapterOf, type MapId } from '../../src/v3/data/maps';
import { ENCOUNTER_REV, VERSION_DEFAULT, hasEncounters } from '../../src/v3/data/encounters';
import { labCard, mapCardId, mapProduction } from '../../src/v3/data/lab';
import { ROLLED_OUT_CHAPTERS, ROLLOUT_LOG, campaignSetup, rolledOut } from '../../src/v3/data/rollout';
import { REBUILT_NOTE } from '../../src/v3/data/rebuilt';
import { MAP_HISTORY } from '../../src/v3/data/mapHistory';
import { isUnlocked, loadProgress, recordResult, type Progress } from '../../src/v3/platform/save';
import { kv } from '../../src/v3/platform/store';
import { applyConvoy } from '../../src/v3/sim/convoy';
import { applyEncounters, canSkipWave, createGame, skipWave, step, type Game } from '../../src/v3/sim/game';
import { LOG_REPLAYS, LOG_VERSION, Recorder, logTelemetry, replay, replaysHere } from '../../src/v3/sim/playlog';
import { playReportRun } from '../../src/v3/sim/mapReportPlay';
import { Restorer, printDiff, runPrint, samePrint } from '../../src/v3/sim/resume';
import { canContinue, makeRunSave, type RunSave } from '../../src/v3/platform/runSave';
import { hashText } from '../../src/v3/sim/telemetry';
import { defaultSetup, labRunPlan, parseLabProgress } from '../../src/v3/ui/lab';
import { _resetStoreForTests } from '../../src/v3/platform/store';

const DT = 1 / 60;
const CHAPTER_ONE: MapId[] = ['strait', 'kesh', 'marrow', 'gauntlet', 'harbor'];

function digest(g: Game): string {
  const text = JSON.stringify(g, (k, v) => {
    if (k === 'tel' || k === 'rng' || k === 'map' || k === 'events' || k === 'cues') return undefined;
    if (v instanceof Set) return [...v];
    return v;
  });
  return `${hashText(text)}:${g.steps}`;
}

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

/** A campaign run the way the screen starts one (ui/app.ts play): the map's
 *  rollout setup, if its chapter has it, and the recorder. */
function campaignRun(map: MapId, seed: number, tools = false): { g: Game; rec: Recorder } {
  const set = campaignSetup(map);
  const g = createGame(map, seed, 1);
  if (set.encounters) applyEncounters(g, set.encounters);
  if (set.convoy) applyConvoy(g, set.convoy);
  const rec = new Recorder(g, {
    build: 'test',
    startedAt: '2026-11-29T00:00:00Z',
    firstWave: 1,
    ...(tools ? { tools: { chapter: chapterOf(map), auto: true } } : {}),
    ...(set.encounters ? { encounters: set.encounters } : {}),
    ...(set.convoy ? { convoy: set.convoy } : {}),
    device: { w: 1, h: 1, dpr: 1, touch: false, ua: '' },
  });
  return { g, rec };
}

/** Take a card in the draft: the first the hand lets the run take (a full
 *  loadout cannot take a new weapon without a swap). */
function take(g: Game, rec: Recorder): void {
  for (const c of [...g.offer]) {
    if (g.phase !== 'draft') return;
    rec.pick(c);
  }
}

/** Play on with a pick at every draft, until `until` (or the run ends). */
function playUntil(g: Game, rec: Recorder, until: (g: Game) => boolean, max = 60 * 60 * 20): void {
  for (let n = 0; n < max && !until(g) && g.phase !== 'lost' && g.phase !== 'won'; n++) {
    if (g.phase === 'draft') take(g, rec);
    else step(g, DT);
  }
}

describe('chapters 1-4 play the rebuilt maps in the campaign', () => {
  it('the rollout lists every chapter: chapter 1 from log v79, chapters 2-4 from v97', () => {
    expect(ROLLED_OUT_CHAPTERS).toEqual([1, 2, 3, 4]);
    expect(ROLLOUT_LOG).toEqual({ 1: 79, 2: 97, 3: 97, 4: 97 });
    expect(LOG_VERSION).toBe(107);
    for (const id of MAP_ORDER) expect(rolledOut(id), id).toBe(true);
  });

  it('gated on the log version: a run of v94 (or 96) had chapter 1 only, as it was played', () => {
    for (const id of MAP_ORDER) {
      for (const v of [79, 94, 96]) {
        expect(rolledOut(id, v), `${id} v${v}`).toBe(chapterOf(id) === 1);
        if (chapterOf(id) > 1) expect(campaignSetup(id, v), `${id} v${v}`).toEqual({ encounters: null, convoy: null });
      }
      expect(rolledOut(id, 78), id).toBe(false);
      expect(rolledOut(id, 97), id).toBe(true);
    }
  });

  it('every map is set up as its Test Lab card is: the same encounters and convoy', () => {
    for (const id of MAP_ORDER) {
      const card = labCard(mapCardId(id))!;
      const plan = labRunPlan(card, defaultSetup(card, parseLabProgress(null)), null);
      const set = campaignSetup(id);
      expect(set.encounters, id).toEqual({ rev: ENCOUNTER_REV, version: VERSION_DEFAULT });
      expect(set.encounters, id).toEqual(plan.encounters);
      expect(set.convoy, id).toEqual(plan.convoy);
      expect(set.convoy, id).not.toBeNull();
      expect(hasEncounters(id)).toBe(true);
      expect(mapProduction(id).encounters).toBe(true);
    }
  });

  it('a chapter 2-4 map: what is new is one line, in its history (log 97, nothing older above it) and its look', () => {
    for (const id of MAP_ORDER.filter((m) => chapterOf(m) > 1)) {
      const line = REBUILT_NOTE[id];
      expect(line, id).toBeTruthy();
      // The rollout entry; a later change (a drawing-only one on the same
      // log, say) may sit above it, never one from before it.
      const hist = MAP_HISTORY[id].history;
      const at = hist.findIndex((h) => h.title === 'Rolled out to the campaign');
      expect(at, id).toBeGreaterThanOrEqual(0);
      for (const h of hist.slice(0, at)) expect(h.log, id).toBeGreaterThanOrEqual(97);
      const top = hist[at];
      expect(top.log, id).toBe(97);
      expect(top.date, id).toBe('2026-12-06');
      expect(top.title, id).toBe('Rolled out to the campaign');
      expect(top.what, id).toContain(line!);
      expect(MAP_HISTORY[id].look, id).not.toMatch(/Test Lab:|In the campaign: \w/);
    }
    for (const id of CHAPTER_ONE) expect(REBUILT_NOTE[id], id).toBeUndefined();
  });

  it('a campaign run plays its authored encounters, and its log carries them and replays (chapter 1, and 2-4 from v97)', () => {
    for (const id of ['strait', 'kesh', 'island', 'saltgate', 'sowers', 'coves'] as const) {
      const { g, rec } = campaignRun(id, 31);
      expect(g.enc, id).not.toBeNull();
      expect(g.convoy?.setup.policy, id).toBe('tactical');
      playUntil(g, rec, (x) => x.wave >= 3 && x.phase === 'draft');
      expect(g.enc!.played.length, id).toBeGreaterThan(0);
      const log = rec.finish('quit');
      expect(log.encounters).toEqual({ rev: ENCOUNTER_REV, version: VERSION_DEFAULT });
      expect(log.convoy?.policy).toBe('tactical');
      expect(log.v).toBe(LOG_VERSION);
      const again = replay(log);
      again.events = [];
      g.events = [];
      expect(digest(again), id).toBe(digest(g));
    }
  });

  it('the old waves are not the new ones: the same seed plans a different first wave', () => {
    const plan = (x: Game) => JSON.stringify(x.queue.map((l) => [Math.round(l.at * 10), l.kind, l.base]));
    const old = createGame('kesh', 31, 1);
    const { g } = campaignRun('kesh', 31);
    expect(old.enc).toBeNull();
    expect(g.enc).not.toBeNull();
    expect(plan(g)).not.toBe(plan(old));
  });

  it('the campaign and the map\'s Test Lab card are the same game (same bot, seed and Armory; the card dealing only its chapter\'s weapons as the campaign does)', () => {
    // The bot plays the card's full run (the lab's `plays: full`) and the
    // campaign's run of the map on the same seed: every number is the same.
    for (const [map, seed] of [['strait', 900], ['kesh', 901], ['marrow', 902], ['gauntlet', 903], ['harbor', 904], ['island', 905], ['saltgate', 906], ['rigs', 907], ['dreadnought', 908], ['citadel', 909]] as const) {
      const card = playReportRun(map, seed, { chapterCards: true }).digest;
      const camp = playReportRun(map, seed, { campaign: true }).digest;
      expect(JSON.stringify(camp), map).toBe(JSON.stringify(card));
    }
  }, 300_000);
});

describe('a run saved before the rollout still loads and plays on its own waves', () => {
  const load = (name: string): RunSave => JSON.parse(readFileSync(`tests/v3/fixtures/old-saves/${name}.json`, 'utf8'));

  // Log v81 (the supersonic's lead, a dry tap on a pickup) took 78-80 out of
  // LOG_REPLAYS: a hand-played log of them differs now. These two saves, made
  // by the bot before the rollout, still replay to their saved game (below),
  // but the menu no longer offers to continue a save of a log version this
  // build does not replay.
  it('v78 is no longer a version this build replays (log v81)', () => {
    expect(LOG_REPLAYS).toEqual([81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107]);
    expect(replaysHere(78)).toBe(false);
    expect(replaysHere(76)).toBe(false);
    expect(replaysHere(75)).toBe(false);
  });

  for (const name of ['campaign-kesh-v78', 'campaign-strait-v78']) {
    it(`${name}: is not continued (log v81), replays to the saved game, with the old waves`, () => {
      const save = load(name);
      expect(save.logVersion).toBe(78);
      expect(save.log.encounters).toBeUndefined();
      expect(save.log.convoy).toBeUndefined();
      expect(canContinue(save)).toBe(false);
      const r = new Restorer(save.log, save.step, save.commands);
      while (!r.run(500));
      expect(samePrint(save.print, runPrint(r.game)), printDiff(save.print, runPrint(r.game)).join('; ')).toBe(true);
      // The old waves: no authored encounters, no convoy policy.
      expect(r.game.enc).toBeNull();
      expect(r.game.convoy).toBeNull();
      // And it goes on as the same run: the continued recorder keeps its
      // log's v78 and replays to itself.
      const rec = Recorder.resume(r.game, save.log, save.mark, 'test');
      expect(rec.log.v).toBe(78);
      playUntil(r.game, rec, (x) => x.wave >= save.wave + 1 && x.phase === 'draft');
      const log = rec.finish('quit');
      const again = replay(log);
      again.events = [];
      r.game.events = [];
      expect(digest(again)).toBe(digest(r.game));
    });
  }

});

describe('chapters 2-4: a run in progress on an old map continues on its old waves (log v97)', () => {
  const load = (name: string): RunSave => JSON.parse(readFileSync(`tests/v3/fixtures/old-saves/${name}.json`, 'utf8'));

  it('every log version a run could have been saved on before 97 is still one this build replays', () => {
    for (let v = 81; v <= 94; v++) expect(replaysHere(v), `v${v}`).toBe(true);
    expect(replaysHere(LOG_VERSION)).toBe(true);
  });

  // Real saves from the v94 build (its BotRun and makeRunSave, the player's
  // rebased Armory), mid-wave 4 on a chapter 3 and a chapter 2 map.
  for (const name of ['campaign-sowers-v94', 'campaign-saltgate-v94']) {
    it(`${name}: continues, replays to the saved game on the old waves, and goes on as the same run`, () => {
      const save = load(name);
      expect(save.logVersion).toBe(94);
      expect(save.log.encounters).toBeUndefined();
      expect(save.log.convoy).toBeUndefined();
      expect(canContinue(save)).toBe(true);
      const r = new Restorer(save.log, save.step, save.commands);
      while (!r.run(500));
      expect(samePrint(save.print, runPrint(r.game)), printDiff(save.print, runPrint(r.game)).join('; ')).toBe(true);
      // The old waves: no authored encounters, no convoy policy.
      expect(r.game.enc).toBeNull();
      expect(r.game.convoy).toBeNull();
      const rec = Recorder.resume(r.game, save.log, save.mark, 'test');
      expect(rec.log.v).toBe(94);
      playUntil(r.game, rec, (x) => x.wave >= save.wave + 1 && x.phase === 'draft');
      expect(r.game.enc).toBeNull();
      const log = rec.finish('quit');
      expect(log.v).toBe(94);
      expect(log.encounters).toBeUndefined();
      const again = replay(log);
      again.events = [];
      r.game.events = [];
      expect(digest(again)).toBe(digest(r.game));
      // A new run of the same map today plays the rebuilt one.
      const fresh = campaignRun(save.log.map, save.log.seed);
      expect(fresh.g.enc).not.toBeNull();
      expect(fresh.g.convoy).not.toBeNull();
      expect(fresh.rec.log.v).toBe(LOG_VERSION);
    }, 60_000);
  }
});

describe('chapters 2-4: the save is kept whole (log v97)', () => {
  // The player's save at the last journal entry (Dec 6, 14:26 UTC): every map
  // of chapters 1-3 cleared, Smugglers' Coves open, 2,035 Scrap, 15 kinds of
  // card, the economy already rebased (economyV 2).
  const MAPS_1_3 = MAP_ORDER.slice(0, 15);
  const theirs = (): Progress => ({
    unlocked: 16,
    best: Object.fromEntries(MAPS_1_3.map((m, i) => [m, { score: 20000 + 100 * i, wave: 13 }])),
    cards: 49,
    armory: { reload: 5, plating: 4, drops: 5, magazine: 3, pierce: 2, fuse: 1, warhead: 1, motor: 1, heavy: 1, repair: 1, pointdef: 1, boilers: 1, lifeboats: 1, stockpile: 1, longload: 1 },
    equipped: { gun: 'reload', hull: 'plating', supply: 'drops' },
    cleared: [...MAPS_1_3],
    armoryV: 3,
    scrap: 2035,
    scrapEarned: 14210,
    open: [],
    mapsV: 2,
    economyV: 2,
  });

  it('loads with every cleared map, unlock, best, Scrap, card and level as it was, and no rebase', () => {
    const raw = JSON.stringify(theirs());
    kv.setItem('straitwatch.v3.progress', raw);
    const p = loadProgress();
    const want = theirs();
    expect(p.unlocked).toBe(16);
    expect(p.cleared).toEqual(want.cleared);
    expect(p.best).toEqual(want.best);
    expect(p.scrap).toBe(2035);
    expect(p.scrapEarned).toBe(want.scrapEarned);
    expect(p.cards).toBe(49);
    for (const [id, lv] of Object.entries(want.armory)) expect(p.armory[id as keyof typeof p.armory], id).toBe(lv);
    expect(p.equipped).toEqual(want.equipped);
    expect(p.economyV).toBe(2);
    expect(p.economyNotice).toBeUndefined();
    // Not rewritten: nothing to convert.
    expect(kv.getItem('straitwatch.v3.progress')).toBe(raw);
    for (const m of MAPS_1_3) expect(isUnlocked(p, m), m).toBe(true);
    expect(isUnlocked(p, 'coves')).toBe(true);
    expect(isUnlocked(p, 'delta')).toBe(false);
  });

  it('a win on a rebuilt map already cleared pays a repeat clear, as now', () => {
    kv.setItem('straitwatch.v3.progress', JSON.stringify(theirs()));
    const p = loadProgress();
    const res = recordResult(p, 'island', { score: 100, wave: 13, cleared: true, wavesCleared: 10, waves: 10, boss: 3 }, () => 0);
    expect(res.firstClear).toBe(false);
    expect(res.best).toBe(false);
    expect(res.cards).toHaveLength(1);
    expect(p.best.island).toEqual(theirs().best.island);
    expect(p.cleared.filter((m) => m === 'island')).toHaveLength(1);
  });
});

describe("the Test Lab's tools in the campaign are a setting, off", () => {
  it('a new Test Lab progress, and an old one that never had it, has the tools off', () => {
    expect(parseLabProgress(null).campaignTools).toBe(false);
    expect(parseLabProgress({ results: {}, done: {}, length: 'full', mix: 'normal', queue: [], session: { day: '2026-11-01', ids: [] } }).campaignTools).toBe(false);
    expect(parseLabProgress({ campaignTools: 'yes' }).campaignTools).toBe(false);
  });

  it('on only when saved as on', () => {
    expect(parseLabProgress({ campaignTools: true }).campaignTools).toBe(true);
  });

  it('a campaign run without the tools has no `tools` in its log', () => {
    const { rec } = campaignRun('kesh', 5, false);
    expect(rec.log.tools).toBeUndefined();
    expect(campaignRun('kesh', 5, true).rec.log.tools).toEqual({ chapter: 1, auto: true });
  });
});

describe('skip wave: straight to the next draft, and counted as nothing', () => {
  it('a wave in play is skipped into its draft; the wave has no record, score or loss', () => {
    const { g, rec } = campaignRun('kesh', 12, true);
    playUntil(g, rec, (x) => x.wave === 2 && x.phase === 'wave' && x.waveT > 6);
    expect(g.phase).toBe('wave');
    const before = { history: g.history.length, score: g.score, lost: g.lost, wave: g.wave };
    expect(canSkipWave(g)).toBe(true);
    expect(rec.skipWave()).toBe(true);
    expect(g.phase).toBe('draft');
    expect(g.wave).toBe(before.wave);
    // Neither played nor won nor lost.
    expect(g.history.length).toBe(before.history);
    expect(g.history.some((h) => h.wave === before.wave)).toBe(false);
    expect(g.score).toBe(before.score);
    expect(g.lost).toBe(before.lost);
    expect(g.queue).toEqual([]);
    expect(g.threats.every((t) => t.kind === 'rig' || t.kind === 'generator' || t.kind === 'citadel')).toBe(true);
    // The draft is the next wave's: a pick starts it.
    expect(g.offer.length).toBeGreaterThan(0);
    take(g, rec);
    expect(g.phase).toBe('wave');
    expect(g.wave).toBe(before.wave + 1);
    // The log says so, and replay needs it.
    expect(rec.log.commands.filter((c) => c[1] === 'w')).toHaveLength(1);
    expect(rec.log.tools?.skipped).toEqual([before.wave]);
    for (let i = 0; i < 60 * 25; i++) step(g, DT);
    const log = rec.finish('quit');
    const again = replay(log);
    again.events = [];
    g.events = [];
    expect(digest(again)).toBe(digest(g));
  });

  /** Skip the waves up to `to` (each draft taken), the run undefended. */
  function skipTo(g: Game, rec: Recorder, to: number): void {
    for (let guard = 0; guard < 40 && !(g.wave === to && g.phase === 'wave'); guard++) {
      if (g.phase === 'draft') take(g, rec);
      else if (!rec.skipWave()) break;
    }
  }

  it('a skipped wave is no win: the last wave, a boss round, the lab and endless cannot be skipped', () => {
    const { g, rec } = campaignRun('marrow', 3, true);
    // The last wave of the run (the boss rounds are its waves 11 to 13).
    skipTo(g, rec, 10);
    expect(g.wave).toBe(10);
    expect(g.phase).toBe('wave');
    expect(canSkipWave(g)).toBe(true);
    expect(rec.skipWave()).toBe(true);
    expect(g.phase).toBe('draft');
    expect(g.cleared).toBe(false);
    take(g, rec);
    // Wave 11 is the first boss round.
    expect(g.wave).toBe(11);
    expect(g.event).not.toBeNull();
    expect(canSkipWave(g)).toBe(false);
    expect(skipWave(g)).toBe(false);
    expect(rec.skipWave()).toBe(false);
    expect(g.phase).toBe('wave');
    // Not in a draft either.
    const d = campaignRun('strait', 1, true);
    skipTo(d.g, d.rec, 2);
    expect(d.rec.skipWave()).toBe(true);
    expect(d.g.phase).toBe('draft');
    expect(canSkipWave(d.g)).toBe(false);
  });

  it('a skipped wave 6 skips its bonus event too: the draft comes next', () => {
    // Siren Field is the bonus wave after wave 6 on the Strait (and its
    // condition holds with weapons held).
    const { g, rec } = campaignRun('strait', 8, true);
    skipTo(g, rec, 6);
    expect(g.wave).toBe(6);
    expect(rec.skipWave()).toBe(true);
    expect(g.phase).toBe('draft');
    expect(g.event).toBeNull();
    expect(g.bonusDone).toEqual([]);
  });

  it('every chapter-1 map can skip waves 1 to 10 in a row, and the run goes on to its boss rounds', () => {
    for (const id of CHAPTER_ONE) {
      const { g, rec } = campaignRun(id, 8, true);
      for (let w = 1; w <= 10; w++) {
        if (g.phase === 'draft') take(g, rec);
        expect(g.phase, `${id} wave ${g.wave}`).toBe('wave');
        expect(g.wave, id).toBe(w);
        for (let n = 0; n < 60 * 3; n++) step(g, DT);
        expect(rec.skipWave(), `${id} wave ${w}`).toBe(true);
        expect(g.phase, `${id} wave ${w}`).toBe('draft');
      }
      expect(g.history, id).toHaveLength(0);
      expect(g.score, id).toBe(0);
      expect(g.cleared, id).toBe(false);
      take(g, rec);
      expect(g.wave, id).toBe(11);
      expect(g.event, id).not.toBeNull();
      const log = rec.finish('quit');
      expect(log.tools?.skipped, id).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      const again = replay(log);
      again.events = [];
      g.events = [];
      expect(digest(again), id).toBe(digest(g));
    }
  }, 60_000);

  it('a run saved after a skip continues as the same game (the skip is in the log)', () => {
    const { g, rec } = campaignRun('marrow', 15, true);
    skipTo(g, rec, 2);
    for (let i = 0; i < 60 * 4; i++) step(g, DT);
    expect(rec.skipWave()).toBe(true);
    take(g, rec);
    for (let i = 0; i < 60 * 12; i++) step(g, DT);
    const save = makeRunSave(rec, { kind: 'campaign', ui: { tools: { chapter: 1, auto: true } }, title: 'Lee of Marrow', build: 'test' })!;
    expect(save.log.tools?.skipped).toEqual([1, 2]);
    expect(canContinue(save)).toBe(true);
    const r = new Restorer(save.log, save.step, save.commands);
    while (!r.run(500));
    expect(samePrint(save.print, runPrint(r.game)), printDiff(save.print, runPrint(r.game)).join('; ')).toBe(true);
    const back = Recorder.resume(r.game, save.log, save.mark, 'test');
    expect(back.log.tools).toEqual({ chapter: 1, auto: true, skipped: [1, 2] });
    // A skip after the continue is added, not lost.
    skipTo(r.game, back, 4);
    expect(r.game.wave).toBe(4);
    expect(back.log.tools?.skipped).toEqual([1, 2, 3]);
    expect(save.log.tools?.skipped).toEqual([1, 2]);
  }, 60_000);

  it('a campaign with no tools, a Test Lab card and a Free Play run cannot skip', () => {
    // (The pause menu offers the key only to a run with the tools; the sim
    // refuses a lab card's or Free Play's.)
    const lab = createGame('strait', 1, 1);
    lab.lab = { setup: { card: mapCardId('strait'), plays: 'full' }, full: true } as unknown as Game['lab'];
    for (let i = 0; i < 120; i++) step(lab, DT);
    expect(canSkipWave(lab)).toBe(false);
    const free = createGame('strait', 1, 1);
    free.freePlay = true;
    for (let i = 0; i < 120; i++) step(free, DT);
    expect(canSkipWave(free)).toBe(false);
  });

  it('the telemetry says the skipped wave was left, not cleared', () => {
    const { g, rec } = campaignRun('strait', 4, true);
    logTelemetry(g, rec.log, 'campaign', 'human');
    playUntil(g, rec, (x) => x.wave === 2 && x.phase === 'wave' && x.waveT > 5);
    expect(rec.skipWave()).toBe(true);
    const side = g.tel!.sidecar(g);
    const wave2 = side.phases.filter((p) => p.wave === 2);
    expect(wave2.length).toBeGreaterThan(0);
    expect(wave2.every((p) => p.end === 'left')).toBe(true);
    expect(side.phases.filter((p) => p.wave === 1).every((p) => p.end === 'cleared')).toBe(true);
  });
});
