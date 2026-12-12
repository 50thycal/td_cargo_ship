// Log v96: the player's campaign notes of 2026-12-06.
// The Rig Field: "I thought there were supposed to be additional oil rigs
// brought in ... should be floated in like they were before ... after they
// get destroyed" (the campaign plays the map with no encounter layer, so it
// had no relief tows). The Black Strait: "make sure [stealth bombers and
// stealth fighters are] on here" and "The enemy should be able to attack the
// light tower". All gated on the log's version: a log before 96 plays as it
// did.
import { describe, expect, it } from 'vitest';
import { CAMPAIGN_TOWS, LIGHTHOUSE } from '../../src/v3/data/config';
import { ENCOUNTER_REV, MAP_BOSS, MAP_SIGNATURE } from '../../src/v3/data/encounters';
import { applyEncounters, atLighthouse, createGame, lighthouseGlow, lighthouseIndex, pickUpgrade, rigStations, step, type Game } from '../../src/v3/sim/game';

const DT = 1 / 60;

/** Bring the rigs on these stations down, as a player would. */
function downRigs(g: Game, stations: number[]): void {
  for (const th of g.threats) if (th.kind === 'rig' && th.base !== undefined && stations.includes(th.base)) th.dead = true;
  for (const i of stations) g.baseDown[i] = true;
}

/** Step the game with the convoy and carrier unsinkable until `done`. */
function play(g: Game, secs: number, each?: (g: Game) => boolean | void): void {
  g.tempo = { ...g.tempo, lossLimit: 999 };
  g.carrierHp = 1e6;
  for (let i = 0; i < secs / DT && g.phase !== 'lost' && g.phase !== 'won'; i++) {
    for (const s of g.ships) s.hp = 99;
    if (g.phase === 'draft' && g.offer.length) pickUpgrade(g, g.offer[0]);
    step(g, DT);
    if (each?.(g)) return;
  }
}

describe('the Rig Field with no encounter layer tows relief rigs in (log v96)', () => {
  function wave5(logV?: number) {
    const g = createGame('rigs', 901, 4);
    if (logV !== undefined) g.logV = logV;
    const st = rigStations(g);
    downRigs(g, st.slice(0, 2));
    play(g, 400, (g) => g.wave >= 5);
    return g;
  }

  it('plans one tow a downed station as a wave opens (at most CAMPAIGN_TOWS.most), and the rig stands again', () => {
    const g = wave5();
    expect(g.wave).toBe(5);
    const tows = g.queue.filter((l) => l.kind === 'rig');
    expect(tows.length).toBe(Math.min(2, CAMPAIGN_TOWS.most[Math.min(5 - CAMPAIGN_TOWS.from, CAMPAIGN_TOWS.most.length - 1)]));
    let towed = false;
    let docked = false;
    play(g, 120, (g) => {
      towed ||= g.threats.some((t) => t.kind === 'rig' && !t.dead && t.tow !== undefined);
      docked = towed && rigStations(g).filter((i) => !g.baseDown[i]).length > 2;
      return docked;
    });
    expect(towed).toBe(true);
    expect(docked).toBe(true);
  });

  it('a log before 96 tows nothing in', () => {
    const g = wave5(95);
    expect(g.queue.filter((l) => l.kind === 'rig')).toEqual([]);
  });

  it('the Test Lab card keeps its own tows (the signature), not the campaign rule', () => {
    const g = createGame('rigs', 901, 4);
    applyEncounters(g, { rev: ENCOUNTER_REV, version: 'v1' });
    expect(MAP_SIGNATURE.rigs!.kind).toBe('rig');
    expect(g.queue.some((l) => l.kind === 'rig')).toBe(true);
  });
});

describe('the Black Strait (log v96)', () => {
  it('shells the lighthouse: one hit dims it, two put it out, then it is relit', () => {
    const g = createGame('lantern', 903, 6);
    const i = lighthouseIndex(g);
    expect(i).toBeGreaterThanOrEqual(0);
    let aimed = 0;
    const seen = new Set<number>();
    let dimmed = false;
    let outAt = -1;
    let relit = false;
    play(g, 900, (g) => {
      for (const th of g.threats) if (!seen.has(th.id) && atLighthouse(g, th)) {
        seen.add(th.id);
        aimed++;
        expect(th.kind).toBe('ballistic');
      }
      const st = g.posts[i];
      if (st.downT <= 0 && st.hp < g.map.posts![i].hp) {
        dimmed = true;
        expect(lighthouseGlow(g)).toBe(LIGHTHOUSE.dim);
      }
      if (st.downT > 0 && outAt < 0) {
        outAt = g.t;
        expect(lighthouseGlow(g)).toBe(0);
      }
      if (outAt >= 0 && st.downT <= 0) {
        relit = true;
        expect(g.t - outAt).toBeCloseTo(LIGHTHOUSE.dark, 0);
        expect(lighthouseGlow(g)).toBe(1);
        return true;
      }
    });
    expect(aimed).toBeGreaterThan(0);
    expect(dimmed).toBe(true);
    expect(relit).toBe(true);
  });

  it('a log before 96 never shells the lighthouse', () => {
    const g = createGame('lantern', 903, 6);
    g.logV = 95;
    play(g, 300, (g) => {
      expect(g.threats.some((th) => atLighthouse(g, th))).toBe(false);
      expect(g.posts[lighthouseIndex(g)].hp).toBe(g.map.posts![lighthouseIndex(g)].hp);
      expect(lighthouseGlow(g)).toBe(1);
    });
  });

  it('under the layer, waves 6-10 send stealth aircraft in place of some of the siege guns', () => {
    const mix = MAP_SIGNATURE.lantern!.mix!;
    const sent = (logV?: number) => {
      const kinds: string[] = [];
      for (const w of [6, 7, 10]) {
        const g = createGame('lantern', 905, w);
        if (logV !== undefined) g.logV = logV;
        applyEncounters(g, { rev: ENCOUNTER_REV, version: 'v1' });
        kinds.push(...g.queue.map((l) => l.kind));
      }
      return kinds;
    };
    const now = sent();
    expect(now).toContain('stealthJet');
    expect(now).toContain('stealthBomber');
    const before = sent(95);
    expect(before).not.toContain('stealthJet');
    expect(before).not.toContain('stealthBomber');
    expect(mix.waves[10]).toEqual(['siege', 'stealthJet', 'stealthBomber']);
  });

  it('the Bombardment brings stealth strafers and bombers and shells the lighthouse; a log before 96 plays the old rounds', () => {
    const tune = MAP_BOSS.lantern!;
    expect(tune.was?.before).toBe(96);
    const boss = (logV?: number) => {
      const g = createGame('lantern', 907, 11);
      if (logV !== undefined) g.logV = logV;
      applyEncounters(g, { rev: ENCOUNTER_REV, version: 'v1' });
      const got = { jets: 0, bombers: 0, lamp: 0 };
      const seen = new Set<number>();
      play(g, 200, (g) => {
        for (const th of g.threats) {
          if (seen.has(th.id)) continue;
          if (th.kind === 'stealthJet') got.jets++;
          if (th.kind === 'stealthBomber') got.bombers++;
          if (atLighthouse(g, th)) got.lamp++;
          if (th.kind === 'stealthJet' || th.kind === 'stealthBomber' || atLighthouse(g, th)) seen.add(th.id);
        }
        return g.wave > 13;
      });
      return got;
    };
    const now = boss();
    expect(now.jets).toBeGreaterThanOrEqual(3);
    expect(now.bombers).toBeGreaterThanOrEqual(2);
    expect(now.lamp).toBeGreaterThanOrEqual(1);
    expect(boss(95)).toEqual({ jets: 0, bombers: 0, lamp: 0 });
  });
});
