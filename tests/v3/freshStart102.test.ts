// Log v102 (2026-12-08, a fresh start): (1) the boss rounds are a bonus: wave
// 10 survived clears the map, a run lost in the boss rounds keeps the clear,
// and one that wins them finds one more Armory card; (2) chapter 1 eased for
// a fresh player (FRESH_V102). Both gated on the log's version: 81-101 keep
// their old meaning (docs/design/v3-fresh-start.md).
import { describe, expect, it } from 'vitest';
import { CARD_DROPS, cardsFor } from '../../src/v3/data/armory';
import { RULES } from '../../src/v3/data/config';
import { ENCOUNTERS, ENCOUNTER_REV, FRESH_LOG, FRESH_V102, freshBeats, freshEase } from '../../src/v3/data/encounters';
import { EVENT_MAPS, bossIntroCards } from '../../src/v3/data/events';
import { MAP_ORDER, chapterOf, type MapId } from '../../src/v3/data/maps';
import { BONUS_LOG, applyEncounters, bonusLostAt, bonusRule, bonusWon, createGame, pickUpgrade, step, type Game } from '../../src/v3/sim/game';
import { canTake } from '../../src/v3/data/abilities';
import { LOG_REPLAYS, LOG_VERSION, logCleared, logWon, type PlayLog } from '../../src/v3/sim/playlog';
import { recordResult, type Progress } from '../../src/v3/platform/save';
import { campaignFor, type JournalEntry } from '../../src/v3/platform/journal';

const DT = 1 / 60;
const VER = { rev: ENCOUNTER_REV, version: 'v1' as const };

/** Wave `w` on `map` with the field emptied, stepped once: the wave ends. */
function endWave(map: MapId, w: number, logV?: number): Game {
  const g = createGame(map, 5, w);
  if (logV !== undefined) g.logV = logV;
  g.queue = [];
  g.raiderQueue = [];
  g.threats = [];
  step(g, DT);
  return g;
}

/** Play on with no losses possible for `seconds`. */
function run(g: Game, seconds: number): void {
  for (let t = 0; t < seconds && g.phase === 'wave'; t += DT) step(g, DT);
}

function fresh(): Progress {
  return { unlocked: 1, best: {}, cards: 0, armory: {}, equipped: { gun: null, hull: null, supply: null }, cleared: [], bonus: [], armoryV: 3, scrap: 0, scrapEarned: 0 };
}

describe('log v102', () => {
  it('this build writes v103 logs (v102 under it) and replays 81-101 as well', () => {
    expect(LOG_VERSION).toBe(104);
    expect(BONUS_LOG).toBe(102);
    expect(FRESH_LOG).toBe(102);
    for (let v = 81; v <= 102; v++) expect(LOG_REPLAYS).toContain(v);
  });
});

describe('the boss rounds are a bonus (log v102)', () => {
  it('wave 10 survived clears the map; the boss rounds still follow', () => {
    const g = endWave('strait', RULES.wavesToClear);
    expect(bonusRule(g)).toBe(true);
    expect(g.cleared).toBe(true);
    expect(g.phase).toBe('draft');
    pickUpgrade(g, g.offer.find((id) => id === 'resupply' || canTake(g.levels, id))!);
    expect(g.wave).toBe(11);
    expect(g.event?.id).toBe(EVENT_MAPS.strait);
    // Waves before 10 clear nothing.
    expect(endWave('strait', 9).cleared).toBe(false);
  });

  it('an older log: wave 10 clears nothing, only the last boss round does', () => {
    const g = endWave('strait', RULES.wavesToClear, 101);
    expect(bonusRule(g)).toBe(false);
    expect(g.cleared).toBe(false);
    expect(g.phase).toBe('draft');
  });

  it('lost in a boss round after the clear: the map stays cleared, no bonus', () => {
    const g = endWave('kesh', RULES.wavesToClear);
    pickUpgrade(g, g.offer.find((id) => id === 'resupply' || canTake(g.levels, id))!);
    expect(g.wave).toBe(11);
    g.lost = g.lossBase + g.tempo.lossLimit + g.extraLives; // the convoy gone
    step(g, DT);
    expect(g.phase).toBe('lost');
    expect(g.cleared).toBe(true);
    expect(bonusLostAt(g)).toBe(1);
    expect(bonusWon(g)).toBe(false);
  });

  it('every boss round survived wins the bonus; an older log\'s win is its clear and no bonus', () => {
    for (const logV of [undefined, 101]) {
      const w = createGame('strait', 5, 11);
      if (logV) w.logV = logV;
      w.tempo = { ...w.tempo, lossLimit: 999 };
      w.carrierHp = 999;
      run(w, 300);
      expect(w.phase).toBe('won');
      expect(w.cleared).toBe(true);
      expect(bonusWon(w)).toBe(logV === undefined);
      expect(bonusLostAt(w)).toBe(0);
    }
  });

  it('the bonus finds one more card on top of the run\'s own, once', () => {
    expect(CARD_DROPS.bonus).toBe(1);
    const run = { score: 10, wave: 13, cleared: true, wavesCleared: 13, waves: 10, boss: 3 };
    const p = fresh();
    const won = recordResult(p, 'strait', { ...run, bonus: true }, () => 0);
    expect(won.firstClear).toBe(true);
    expect(won.bonus).toBe(true);
    expect(won.cards).toHaveLength(cardsFor(run, true) + 1);
    expect(p.bonus).toEqual(['strait']);
    expect(p.unlocked).toBe(2);
    // Lost in the bonus: cleared (unlocked, first clear), no bonus card.
    const q = fresh();
    const lost = recordResult(q, 'strait', { score: 10, wave: 12, cleared: true, wavesCleared: 11, waves: 10, boss: 1 }, () => 0);
    expect(lost.firstClear).toBe(true);
    expect(lost.bonus).toBe(false);
    expect(lost.cards).toHaveLength(cardsFor(run, true));
    expect(q.cleared).toEqual(['strait']);
    expect(q.bonus).toEqual([]);
    expect(q.unlocked).toBe(2);
    expect(lost.scrap.boss).toBeGreaterThan(0); // boss-round scrap as before
    // A run already banked (a win played on into endless) finds no second bonus.
    const r = fresh();
    const again = recordResult(r, 'strait', { ...run, bonus: true, paid: true }, () => 0);
    expect(again.bonus).toBe(false);
  });

  it('the boss intro: Map cleared in green over Lives restored over Beat the boss to earn an extra card', () => {
    const cards = bossIntroCards('drone-storm', 1, 3, 6, true, undefined, true);
    expect(cards[0]).toMatchObject({ key: 'cleared', title: 'Map cleared', sub: 'Lives restored', note: 'Beat the boss to earn an extra card' });
    expect(cards.map((c) => c.key)).toEqual(['cleared', 'boss', 'name', 'round']);
    // Text round 1: one term, Boss round; no card says "bonus".
    expect(cards[1]).toMatchObject({ key: 'boss', title: 'Boss round' });
    expect(cards[3].sub).toBe('Survive 3 rounds to earn an extra card');
    for (const c of cards) expect(JSON.stringify(c), c.key).not.toMatch(/bonus/i);
    // Without the rule (an older log), the intro is as it was.
    expect(bossIntroCards('drone-storm', 1, 3, 6, true).map((c) => c.key)).toEqual(['boss', 'restore', 'name', 'round']);
  });

  it('a log reads cleared and won by its version', () => {
    const log = (v: number, end: PlayLog['end'], cleared: boolean, endless = false) => ({ v, end, summary: { cleared, endless } }) as unknown as PlayLog;
    expect(logCleared(log(102, 'lost', true))).toBe(true);
    expect(logWon(log(102, 'lost', true))).toBe(false);
    expect(logWon(log(102, 'lost', true, true))).toBe(true);
    expect(logWon(log(101, 'lost', true))).toBe(true);
    expect(logWon(log(102, 'won', true))).toBe(true);
    expect(logCleared(log(102, 'lost', false))).toBe(false);
  });

  it('the journal carries the clear and the bonus into the log', () => {
    const at = '2026-12-08T00:00:00Z';
    const entries: JournalEntry[] = [
      { n: 1, at, kind: 'run_started', runId: 'r1', map: 'strait', armory: {}, held: {}, scrap: 0 },
      { n: 2, at, kind: 'run_ended', runId: 'r1', map: 'strait', result: 'lost', wave: 12, cards: [], firstClear: true, cleared: true, bonus: 'lost', scrapEarned: null, scrapAfter: 0 },
    ];
    const rec = campaignFor('r1', entries);
    expect(rec.cleared).toBe(true);
    expect(rec.bonus).toBe('lost');
    expect(rec.firstClear).toBe(true);
  });
});

describe('chapter 1 eased for a fresh player (log v102)', () => {
  const ch1 = MAP_ORDER.filter((m) => chapterOf(m) === 1);

  it('only chapter 1, only waves 3-10, and mostly 6-10; never a boss round', () => {
    expect(Object.keys(FRESH_V102).sort()).toEqual([...ch1].sort());
    for (const [map, waves] of Object.entries(FRESH_V102)) {
      const ws = Object.keys(waves!).map(Number);
      expect(Math.min(...ws), map).toBeGreaterThanOrEqual(3);
      expect(Math.max(...ws), map).toBeLessThanOrEqual(RULES.wavesToClear);
      for (let w = 6; w <= 10; w++) expect(ws, `${map} wave ${w}`).toContain(w);
      for (const e of Object.values(waves!)) for (const v of Object.values(e)) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(1);
    }
  });

  it('an older log plays its waves as they were', () => {
    expect(freshEase('strait', 8, 101)).toBeUndefined();
    expect(freshEase('strait', 8, undefined)).toBeDefined();
    expect(freshEase('island', 8, 102)).toBeUndefined();
    expect(freshEase('needle', 8, undefined)).toBeUndefined();
    for (const map of ch1)
      for (const w of [2, 8]) {
        const a = createGame(map, 7, w);
        a.logV = 101;
        applyEncounters(a, VER);
        const b = createGame(map, 7, w);
        b.logV = 101;
        applyEncounters(b, VER);
        expect(a.queue.length, `${map} wave ${w}`).toBe(b.queue.length);
      }
  });

  it('a v102 wave 6-10 sends less than the same wave under log 101; waves 1-2 the same', () => {
    const sent = (map: MapId, w: number, logV?: number) => {
      let n = 0;
      for (const seed of [1, 2, 3, 4]) {
        const g = createGame(map, seed, w);
        if (logV !== undefined) g.logV = logV;
        applyEncounters(g, VER);
        n += g.queue.filter((l) => l.at < 1e8).length + g.raiderQueue.reduce((a, r) => a + r.units.length, 0);
      }
      return n;
    };
    for (const map of ch1) {
      for (const w of [1, 2]) expect(sent(map, w), `${map} wave ${w}`).toBe(sent(map, w, 101));
      for (let w = 6; w <= 10; w++) expect(sent(map, w), `${map} wave ${w}`).toBeLessThan(sent(map, w, 101));
    }
  });

  it('smaller salvos, the same beats from the same launchers', () => {
    const e = ENCOUNTERS.find((x) => x.map === 'harbor' && x.waves.includes(8))!;
    const eased = freshBeats(e, { beats: 0.5 });
    expect(eased.beats).toHaveLength(e.beats.length);
    eased.beats.forEach((b, k) => {
      expect(b.from).toEqual(e.beats[k].from);
      expect(b.kind).toBe(e.beats[k].kind);
      expect(b.count).toBeGreaterThanOrEqual(1);
      expect(b.count).toBeLessThanOrEqual(e.beats[k].count);
    });
    expect(freshBeats(e, undefined)).toBe(e);
  });
});
