// Log v101: chapter 2 tuned into the band before the public web beta (the
// player on the hub, r40-ch2-bands): the Needle, Saltgate, the Archipelago
// and the Behemoth Run send more of their own fire in waves 4-10
// (TUNE_V101), gated on the log's version.
import { describe, expect, it } from 'vitest';
import { ENCOUNTERS, ENCOUNTER_REV, MAP_BOSS, TUNE_V101, liveBeats, type Encounter } from '../../src/v3/data/encounters';
import { MAPS } from '../../src/v3/data/maps';
import { LOG_REPLAYS, LOG_VERSION } from '../../src/v3/sim/playlog';
import { applyEncounters, createGame } from '../../src/v3/sim/game';

const VER = { rev: ENCOUNTER_REV, version: 'v1' as const };
const TUNED = ['needle', 'saltgate', 'archipelago', 'behemoth'];
const byId = (id: string) => ENCOUNTERS.find((e) => e.id === id)!;

/** The launches a wave plans out of its encounters (base beats in the
 *  queue, sub salvos in the raider queue). */
const planned = (map: Encounter['map'], w: number, logV?: number) => {
  const g = createGame(map, 7, w);
  if (logV !== undefined) g.logV = logV;
  applyEncounters(g, VER);
  return g.queue.filter((l) => l.enc).length + g.raiderQueue.filter((r) => r.enc).reduce((a, r) => a + r.units.length, 0);
};

describe('chapter 2 tuned into the band (log v101)', () => {
  it('this build writes v103 logs (v101 under it) and replays 81-100 as well', () => {
    expect(LOG_VERSION).toBe(104);
    for (let v = 81; v <= 101; v++) expect(LOG_REPLAYS).toContain(v);
  });

  it('only the four maps, only waves 4-10, only enemies and launchers each map already has', () => {
    for (const [id, beats] of Object.entries(TUNE_V101)) {
      const e = byId(id);
      expect(e, id).toBeDefined();
      expect(TUNED, id).toContain(e.map);
      expect(Math.min(...e.waves), id).toBeGreaterThanOrEqual(4);
      const kinds = new Set(ENCOUNTERS.filter((x) => x.map === e.map).flatMap((x) => x.beats.filter((b) => !b.since).map((b) => b.kind)));
      for (const b of beats) {
        expect(kinds.has(b.kind), `${id}: ${b.kind} is the map's own`).toBe(true);
        if ('base' in b.from) expect(MAPS[e.map].bases[b.from.base].kinds, `${id}: base ${b.from.base}`).toContain(b.kind);
        if ('sub' in b.from) expect(MAPS[e.map].subSpots[b.from.sub], id).toBeDefined();
      }
      // In the encounter as played, each marked for 101.
      const added = e.beats.filter((b) => b.since === 101);
      expect(added, id).toHaveLength(beats.length);
    }
    // The island is left as it is, and no boss round changed (MAP_BOSS is
    // not in the table).
    expect(ENCOUNTERS.filter((e) => e.map === 'island').some((e) => e.beats.some((b) => b.since))).toBe(false);
    expect(Object.keys(MAP_BOSS)).toContain('saltgate');
  });

  // (Under log 102: log v103 left some of these beats out again for a
  // chapter-1 graduate, Beat `until`; tests/v3/ch2Graduate103.test.ts.)
  it('a v101 wave sends more; a log of 100 plays the wave as it was; waves 1-3 are the same', () => {
    for (const map of TUNED as Encounter['map'][]) {
      for (let w = 1; w <= 3; w++) expect(planned(map, w, 102), `${map} wave ${w}`).toBe(planned(map, w, 100));
      let more = 0;
      for (let w = 4; w <= 10; w++) {
        const now = planned(map, w, 102);
        const old = planned(map, w, 100);
        expect(now, `${map} wave ${w}`).toBeGreaterThanOrEqual(old);
        more += now - old;
      }
      expect(more, map).toBeGreaterThan(0);
    }
  });

  it('liveBeats leaves the tuning out for an older log', () => {
    const e = byId('saltgate-climax');
    expect(liveBeats(e, 102)).toBe(e);
    expect(liveBeats(e, 101)).toBe(e);
    expect(liveBeats(e, 100).beats.some((b) => b.since)).toBe(false);
    expect(liveBeats(e, 100).beats.length).toBe(e.beats.length - TUNE_V101['saltgate-climax'].length);
  });
});
