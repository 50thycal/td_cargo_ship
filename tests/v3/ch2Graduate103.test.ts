// Log v103 (2026-12-08, the player on the hub, r42-ch2-fresh: "Ease chapter
// 2 for a chapter-1 graduate"): some of log v101's chapter 2 tuning beats
// left out again (Beat `until: 103`) and FRESH_V103 (the same easing as
// chapter 1's FRESH_V102) on the Island, the Behemoth Run and the
// Archipelago. Gated on the log's version: 81-102 replay unchanged
// (docs/design/v3-fresh-start.md, "Dec 8b").
import { describe, expect, it } from 'vitest';
import { RULES } from '../../src/v3/data/config';
import { ENCOUNTERS, ENCOUNTER_REV, FRESH_V102, FRESH_V103, GRAD_LOG, TUNE_V101, freshEase, liveBeats } from '../../src/v3/data/encounters';
import { MAP_ORDER, chapterOf, type MapId } from '../../src/v3/data/maps';
import { applyEncounters, createGame } from '../../src/v3/sim/game';
import { LOG_REPLAYS, LOG_VERSION } from '../../src/v3/sim/playlog';

const VER = { rev: ENCOUNTER_REV, version: 'v1' as const };
const ch2 = MAP_ORDER.filter((m) => chapterOf(m) === 2);

/** What wave `w` of `map` launches (its queue and its sub salvos), over a
 *  few seeds, under log `logV` (absent: this build's). */
function sent(map: MapId, w: number, logV?: number): number {
  let n = 0;
  for (const seed of [1, 2, 3, 4]) {
    const g = createGame(map, seed, w, undefined, undefined, logV);
    applyEncounters(g, VER);
    n += g.queue.filter((l) => l.at < 1e8).length + g.raiderQueue.reduce((a, r) => a + r.units.length, 0);
  }
  return n;
}

describe('log v103', () => {
  it('this build writes v103 logs and replays 81-102 as well', () => {
    expect(LOG_VERSION).toBe(105);
    expect(GRAD_LOG).toBe(103);
    for (let v = 81; v <= 103; v++) expect(LOG_REPLAYS).toContain(v);
  });
});

describe('chapter 2 eased for a chapter-1 graduate (log v103)', () => {
  it('FRESH_V103: only chapter 2, only waves 4-10, never a boss round; chapter 1 keeps FRESH_V102', () => {
    for (const [map, waves] of Object.entries(FRESH_V103)) {
      expect(ch2, map).toContain(map);
      const ws = Object.keys(waves!).map(Number);
      expect(Math.min(...ws), map).toBeGreaterThanOrEqual(4);
      expect(Math.max(...ws), map).toBeLessThanOrEqual(RULES.wavesToClear);
      for (const e of Object.values(waves!)) for (const v of Object.values(e)) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(1);
    }
    for (const map of Object.keys(FRESH_V102)) expect(chapterOf(map as MapId), map).toBe(1);
    expect(freshEase('strait', 8, undefined)).toBe(FRESH_V102.strait![8]);
  });

  it('only v101 beats are left out, and only from log 103: a log of 101-102 still plays them', () => {
    const until = ENCOUNTERS.flatMap((e) => e.beats.filter((b) => b.until !== undefined).map((b) => ({ e, b })));
    expect(until.length).toBeGreaterThan(0);
    for (const { e, b } of until) {
      expect(TUNE_V101[e.id], e.id).toBeDefined();
      expect(b.since, e.id).toBe(101);
      expect(b.until, e.id).toBe(103);
      expect(liveBeats(e, 102).beats, e.id).toContain(b);
      expect(liveBeats(e, 103).beats, e.id).not.toContain(b);
      expect(liveBeats(e, undefined).beats, e.id).not.toContain(b);
      expect(liveBeats(e, 100).beats, e.id).not.toContain(b);
    }
    // Every chapter 2 map but the Island (which v101 left as it was) loses
    // some of them.
    expect(new Set(until.map(({ e }) => e.map))).toEqual(new Set(['needle', 'saltgate', 'archipelago', 'behemoth']));
  });

  it('an older log plays its waves as it did', () => {
    for (const map of ch2) for (let w = 1; w <= 13; w++) expect(freshEase(map, w, 102), `${map} wave ${w}`).toBeUndefined();
  });

  it('waves 1-3 and the boss rounds as they were; waves 4-10 send no more (or fewer new enemies)', () => {
    for (const map of ch2) {
      for (const w of [1, 2, 3, 11, 12, 13]) expect(sent(map, w), `${map} wave ${w}`).toBe(sent(map, w, 102));
      let eased = 0;
      for (let w = 4; w <= 10; w++) {
        const now = sent(map, w);
        const old = sent(map, w, 102);
        // A wave that draws fewer of the planner's new enemies (FreshEase
        // `foes`) can send a few more of its own drones: each new enemy
        // stands in for launches of the wave's own (rule w-budget).
        const fewerFoes = (freshEase(map, w, undefined)?.foes ?? 1) < 1;
        if (!fewerFoes) expect(now, `${map} wave ${w}`).toBeLessThanOrEqual(old);
        if (now < old || fewerFoes) eased++;
      }
      expect(eased, map).toBeGreaterThan(0);
    }
  }, 120_000);
});
