// Log v98 (docs/design/v3-playtest-fixes.md, "Log v98"): three hub answers
// on chapter 1-2 maps, 2026-12-06 (option 0 each): r35-harbor-trucks (the
// truck rule at 150 px), r38-behemoth-boss (a red sub pack beside the lead
// sub) and r38-island-gunships (the Gunship Wall in two staggered rows, in
// from several edges, never overlapping).

import { describe, expect, it } from 'vitest';
import { TRUCK, VIEW } from '../../src/v3/data/config';
import { MAP_ORDER } from '../../src/v3/data/maps';
import { EV, EVENT_WAVE } from '../../src/v3/data/events';
import { BEHEMOTH_BOSS_ROUNDS, BEHEMOTH_BOSS_ROUNDS_V97, ENCOUNTER_REV, MAP_BOSS } from '../../src/v3/data/encounters';
import { applyEncounters, createGame, step, truckReach, type Game, type Threat } from '../../src/v3/sim/game';
import { startEvent, wallEntry } from '../../src/v3/sim/events';
import { subClear } from '../../src/v3/sim/foes';
import { LOG_REPLAYS, LOG_VERSION } from '../../src/v3/sim/playlog';

const DT = 1 / 60;

function calm(g: Game): Game {
  g.tempo = { ...g.tempo, lossLimit: 999 };
  g.carrierHp = 999;
  return g;
}

/** A boss round (1-3) of `map` under the rebuilt layer (or the old event
 *  without it), straight in, nobody shooting. */
function bossGame(map: 'island' | 'behemoth', round: number, layer: boolean, seed = 11, logV?: number): Game {
  const g = createGame(map, seed, EVENT_WAVE + round - 1);
  if (layer) applyEncounters(g, { rev: ENCOUNTER_REV, version: 'v1' });
  if (logV !== undefined) g.logV = logV;
  calm(g);
  g.event!.t0 = 0;
  return g;
}

describe('log v98', () => {
  it('is replayed (100 now, the Supply Tanker on top), and every earlier replayed version stays', () => {
    expect(LOG_VERSION).toBe(103);
    expect(LOG_REPLAYS).toContain(96);
    expect(LOG_REPLAYS).toContain(98);
  });
});

describe('r35-harbor-trucks: the truck rule reaches 150 px', () => {
  it('150 px from 98, 260 for a log of 92-97', () => {
    const g = createGame('harbor', 1, 3);
    expect(TRUCK.close).toBe(150);
    expect(truckReach(g)).toBe(150);
    g.logV = 97;
    expect(truckReach(g)).toBe(TRUCK.closeOld);
    expect(TRUCK.closeOld).toBe(260);
  });
});

describe('r38-behemoth-boss: a pack of red boss subs beside the lead sub, fewer jets', () => {
  const jets = (r: (typeof BEHEMOTH_BOSS_ROUNDS)[number]) => (r.fire ?? []).filter((f) => f.kind === 'strafer').reduce((a, f) => a + (f.count ?? 1), 0);

  it('the rounds: 2, 3 then 3 pack subs and one lead sub; fewer strike jets than the v97 rounds; a log before 98 plays those', () => {
    expect(BEHEMOTH_BOSS_ROUNDS.map((r) => r.packs)).toEqual([[2], [3], [3]]);
    expect(BEHEMOTH_BOSS_ROUNDS.map((r) => r.lead)).toEqual([1, 1, 1]);
    BEHEMOTH_BOSS_ROUNDS.forEach((r, k) => expect(jets(r), `round ${k + 1}`).toBeLessThan(jets(BEHEMOTH_BOSS_ROUNDS_V97[k])));
    expect(BEHEMOTH_BOSS_ROUNDS_V97.every((r) => r.packs!.length === 0)).toBe(true);
    expect(MAP_BOSS.behemoth!.was).toEqual({ before: 98, rounds: BEHEMOTH_BOSS_ROUNDS_V97 });
  });

  it('in play, each round: the pack comes up as red boss subs (1.5x torpedoes) with the lead sub, none on land; a v97 log sends only the lead sub', () => {
    for (const round of [1, 2, 3]) {
      for (const seed of [11, 12, 13]) {
        const g = bossGame('behemoth', round, true, seed);
        const pack = new Set<number>();
        const lead = new Set<number>();
        const bad: string[] = [];
        const w = g.wave;
        for (let k = 0; k < 40 / DT && g.phase === 'wave' && g.wave === w; k++) {
          step(g, DT);
          for (const m of g.foe.marks) {
            if (m.kind !== 'periscope') continue;
            if (m.boss === 1) pack.add(m.id);
            if (m.boss === 2) lead.add(m.id);
            if (m.boss) expect(m.boost).toBe(EV['wolf-pack'].boost);
            if (!subClear(g, m)) bad.push(`periscope (${m.x}, ${m.y})`);
          }
          for (const t of g.threats) if (t.kind === 'torpedoSub' && !subClear(g, t)) bad.push(`sub (${Math.round(t.x)}, ${Math.round(t.y)})`);
        }
        expect(bad, `round ${round} seed ${seed}`).toEqual([]);
        expect(pack.size, `round ${round} seed ${seed}`).toBe(BEHEMOTH_BOSS_ROUNDS[round - 1].packs![0]);
        expect(lead.size, `round ${round} seed ${seed}`).toBe(1);
      }
      const old = bossGame('behemoth', round, true, 11, 97);
      let packOld = 0;
      for (let k = 0; k < 40 / DT && old.phase === 'wave' && old.wave === EVENT_WAVE + round - 1; k++) {
        step(old, DT);
        packOld += old.foe.marks.filter((m) => m.kind === 'periscope' && m.boss === 1 && m.t === 0).length;
      }
      expect(packOld, `v97 round ${round}`).toBe(0);
    }
  });
});

describe('r38-island-gunships: the Gunship Wall from several edges, two staggered rows, never overlapping', () => {
  /** Play `g` for `seconds`, nobody shooting: every helicopter's first
   *  point and wave second, and the closest any two came. */
  function watch(g: Game, seconds = 40): { first: Map<number, { x: number; y: number; t: number; px: number; py: number }>; closest: number; where: string } {
    const first = new Map<number, { x: number; y: number; t: number; px: number; py: number }>();
    let closest = Infinity;
    let where = '';
    const w = g.wave;
    for (let k = 0; k < seconds / DT && g.phase === 'wave' && g.wave === w; k++) {
      step(g, DT);
      const h: Threat[] = g.threats.filter((t) => t.kind === 'attackHeli' && !t.dead);
      for (const t of h) if (!first.has(t.id)) first.set(t.id, { x: t.x, y: t.y, t: g.waveT, px: t.foe!.px, py: t.foe!.py });
      for (let i = 0; i < h.length; i++) {
        for (let j = i + 1; j < h.length; j++) {
          const d = Math.hypot(h[i].x - h[j].x, h[i].y - h[j].y);
          if (d < closest) {
            closest = d;
            where = `${g.waveT.toFixed(2)} s: (${Math.round(h[i].x)}, ${Math.round(h[i].y)}) and (${Math.round(h[j].x)}, ${Math.round(h[j].y)})`;
          }
        }
      }
    }
    return { first, closest, where };
  }
  const edgeOf = (p: { x: number; y: number }) => (p.x < 0 ? 'left' : p.x > VIEW.width ? 'right' : p.y < 0 ? 'top' : 'bottom');

  it('the line-up: the outer ones off the sides, the rest off the far edge, sides in turn', () => {
    expect([3, 4, 5].map((n) => Array.from({ length: n }, (_, k) => wallEntry(n, k).edge))).toEqual([
      ['left', 'far', 'right'],
      ['left', 'far', 'far', 'right'],
      ['left', 'left', 'far', 'right', 'right'],
    ]);
    expect(Array.from({ length: 5 }, (_, k) => wallEntry(5, k).order)).toEqual([0, 3, 2, 4, 1]);
  });

  it('the Island\'s rebuilt rounds (3, 4, 5 helicopters): in off the left, the right and the top, each at its own moment, in two rows; no two ever overlap', () => {
    MAP_BOSS.island!.rounds!.forEach((r, k) => {
      for (const seed of [11, 12]) {
        const { first, closest, where } = watch(bossGame('island', k + 1, true, seed));
        expect(first.size, `round ${k + 1}`).toBe(r.helis);
        expect(closest, `round ${k + 1} seed ${seed}: ${where}`).toBeGreaterThanOrEqual(EV['gunship-wall'].clear);
        const edges = new Set([...first.values()].map(edgeOf));
        expect([...edges].sort(), `round ${k + 1}`).toEqual(['left', 'right', 'top']);
        // Each at its own moment.
        expect(new Set([...first.values()].map((f) => f.t.toFixed(2))).size).toBe(r.helis);
        // Two rows, EV rows apart, every other station.
        const rows = new Set([...first.values()].map((f) => f.py));
        expect(rows.size).toBe(2);
        const [a, b] = [...rows];
        expect(Math.abs(a - b)).toBe(EV['gunship-wall'].rows);
      }
    });
  });

  it('the old wall (no layer, 4 helicopters) on every map: no two ever overlap', () => {
    for (const map of MAP_ORDER) {
      const g = calm(createGame(map, 5, EVENT_WAVE + 2));
      if (g.event?.id !== 'gunship-wall') startEvent(g, 'gunship-wall');
      g.event!.t0 = 0;
      const { first, closest, where } = watch(g);
      expect(first.size, map).toBe(EV['gunship-wall'].helis);
      expect(closest, `${map}: ${where}`).toBeGreaterThanOrEqual(EV['gunship-wall'].clear);
    }
  });

  it('a v97 log keeps the one line, all in at once off the left and right', () => {
    const { first, closest } = watch(bossGame('island', 3, true, 11, 97));
    expect([...first.values()].every((f) => edgeOf(f) === 'left' || edgeOf(f) === 'right')).toBe(true);
    expect(new Set([...first.values()].map((f) => f.py)).size).toBe(1);
    expect(closest).toBeLessThan(EV['gunship-wall'].clear);
  });
});
