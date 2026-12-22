// Log v92 (docs/design/v3-playtest-fixes.md, "Log v92"): four enemy notes
// from the player's Saltgate Canal runs of 2026-12-05.

import { describe, expect, it } from 'vitest';
import { PICKUPS, TRUCK, VIEW, zeroCounts, type ThreatKind } from '../../src/v3/data/config';
import { MAP_ORDER, type MapId } from '../../src/v3/data/maps';
import { EVENT_WAVE, type EventId } from '../../src/v3/data/events';
import { NUKE_SPARES, createGame, nuke, nukeHeavy, rulesFrom, spawnThreat, step, truckPayload, type Game, type Threat } from '../../src/v3/sim/game';
import { foeData, launchFoe, onLand, subClear, subRoomAt, subSpot } from '../../src/v3/sim/foes';
import { startEvent } from '../../src/v3/sim/events';
import { LOG_REPLAYS, LOG_VERSION } from '../../src/v3/sim/playlog';

const DT = 1 / 60;

function calm(g: Game): Game {
  g.tempo = { ...g.tempo, lossLimit: 999 };
  g.carrierHp = 999;
  return g;
}

/** Every torpedo sub that comes up and dives again in `seconds` of `g`
 *  (nothing here shoots: none is killed), and the torpedoes each fired. */
function watchSubs(g: Game, seconds: number, each?: (g: Game) => void): Map<number, { fired: number; x: number; y: number }> {
  const subs = new Map<number, { fired: number; gone: boolean; x: number; y: number }>();
  const seen = new Set<number>();
  for (let k = 0; k < Math.round(seconds / DT) && g.phase === 'wave'; k++) {
    step(g, DT);
    each?.(g);
    for (const t of g.threats) {
      if (t.kind === 'torpedoSub' && !subs.has(t.id)) subs.set(t.id, { fired: 0, gone: false, x: t.x, y: t.y });
      if (t.kind === 'torpedo' && !seen.has(t.id)) {
        seen.add(t.id);
        const s = subs.get(t.src ?? -1);
        if (s) s.fired += 1;
      }
    }
    for (const [id, s] of subs) if (!g.threats.some((t) => t.id === id && !t.dead)) s.gone = true;
  }
  return new Map([...subs].filter(([, s]) => s.gone));
}

describe('log v92: the version', () => {
  it('92 and on (100 now), and 81-91 still replay (each change gated on the log\'s own version)', () => {
    expect(LOG_VERSION).toBe(107);
    expect(LOG_REPLAYS).toEqual([81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107]);
    const g = createGame('saltgate', 1, 1);
    expect(rulesFrom(g, 92)).toBe(true);
    g.logV = 91;
    expect(rulesFrom(g, 92)).toBe(false);
  });
});

describe('(1) a torpedo sub that surfaces always fires ("it showed up and didn\'t shoot any torpedo")', () => {
  // Saltgate, the player's wave 3 (seed 2359, log v91): the sub came up at
  // the west sub spot (200, 610) after the convoy had gone through the first
  // lock, with no ship and no carrier down open water from it. It fired none.
  function lateSub(logV?: number): { fired: number } {
    const g = calm(createGame('saltgate', 2359, 3));
    if (logV) g.logV = logV;
    // The convoy on through the first lock, out of the west spot's sight.
    for (let k = 0; k < 60 * 40 && g.phase === 'wave'; k++) step(g, DT);
    g.queue = [];
    g.raiderQueue = [];
    g.threats = [];
    g.foe.marks = [];
    for (const s of g.ships) s.x = Math.max(s.x, 900);
    launchFoe(g, { at: g.waveT, kind: 'torpedoSub', base: -1 }, undefined);
    const p = g.foe.marks.find((m) => m.kind === 'periscope')!;
    p.x = 200;
    p.y = 610;
    const subs = watchSubs(g, 20, (gg) => {
      for (const s of gg.ships) s.x = Math.max(s.x, 900);
    });
    expect(subs.size).toBe(1);
    return [...subs.values()][0];
  }

  it('from 92 it fires across the lane; before 92 (a v91 log) it fired none, as the player saw', () => {
    expect(lateSub().fired).toBeGreaterThan(0);
    expect(lateSub(91).fired).toBe(0);
  });

  it('every sub of a wave or a boss round on every map with subs fires at least one torpedo', () => {
    const maps: MapId[] = ['behemoth', 'island', 'needle', 'archipelago', 'saltgate', 'delta'];
    for (const map of maps) {
      for (const seed of [1, 2]) {
        const g = calm(createGame(map, seed, 4));
        for (let k = 0; k < 3; k++) launchFoe(g, { at: g.waveT, kind: 'torpedoSub', base: -1 });
        const subs = watchSubs(g, 30, (gg) => {
          if (gg.steps % 600 === 0) launchFoe(gg, { at: gg.waveT, kind: 'torpedoSub', base: -1 });
        });
        expect(subs.size, map).toBeGreaterThan(0);
        for (const [id, s] of subs) expect(s.fired, `${map} ${seed} sub ${id} at (${Math.round(s.x)}, ${Math.round(s.y)})`).toBeGreaterThan(0);
      }
    }
    for (const id of ['wolf-pack', 'run-the-canal'] as EventId[]) {
      const map: MapId = id === 'wolf-pack' ? 'behemoth' : 'saltgate';
      for (const run of [0, 1, 2]) {
        const g = calm(createGame(map, 5, EVENT_WAVE + run));
        g.event!.t0 = 0;
        const subs = watchSubs(g, 45);
        expect(subs.size, `${id} ${run + 1}`).toBeGreaterThan(0);
        for (const [sid, s] of subs) expect(s.fired, `${id} round ${run + 1} sub ${sid}`).toBeGreaterThan(0);
      }
    }
  });
});

describe('(2) the Nuke destroys every enemy of every kind ("the nuke should destroy it whether to platform or not")', () => {
  const KINDS = Object.keys(zeroCounts()) as ThreatKind[];

  /** One of every enemy kind on the map, in every state the rules have
   *  (a supersonic still on its rail, a hidden one), and a periscope. */
  function everyKind(logV?: number): { g: Game; all: Threat[] } {
    const g = calm(createGame('strait', 3, 4));
    if (logV) g.logV = logV;
    g.queue = [];
    g.raiderQueue = [];
    g.threats = [];
    const all: Threat[] = [];
    KINDS.forEach((kind, k) => {
      const th = spawnThreat(g, kind, 200 + (k % 12) * 100, 200 + Math.floor(k / 12) * 120, 'base');
      th.foe = th.foe ?? foeData({});
      all.push(th);
    });
    const hidden = spawnThreat(g, 'mine', 600, 600, 'base');
    hidden.hidden = true;
    all.push(hidden);
    g.foe.marks.push({ id: g.nextId++, kind: 'periscope', x: 700, y: 700, t: 0, dur: 3 });
    return { g, all };
  }

  it('the list is of what it spares, and it is empty: no kind is spared', () => {
    expect(NUKE_SPARES).toEqual({});
  });

  it('every ThreatKind (a new one too: the kinds come from the game\'s own list) dies, a structure takes its heavy hits, and a periscope goes with its sub', () => {
    const { g, all } = everyKind();
    const hp = new Map(all.map((t) => [t.id, t.hp]));
    nuke(g);
    for (const th of all) {
      if (nukeHeavy(th.kind)) {
        // Structures (rigs, generators, the Citadel, the Dreadnought and its
        // turrets, the Delta's spans): PICKUPS.nukeStructure hits, a kill
        // only when that is all they had left.
        const before = hp.get(th.id)!;
        if (before <= PICKUPS.nukeStructure) expect(th.dead, th.kind).toBe(true);
        else expect(th.hp, th.kind).toBeCloseTo(before - PICKUPS.nukeStructure);
      } else expect(th.dead, th.kind).toBe(true);
    }
    expect(all.some((t) => t.kind === 'torpedoSub' && t.dead)).toBe(true);
    expect(g.foe.marks.filter((m) => m.kind === 'periscope')).toEqual([]);
  });

  it('a v91 log keeps its own Nuke: the Torpedo Sub and its periscope stayed', () => {
    const { g, all } = everyKind(91);
    nuke(g);
    expect(all.find((t) => t.kind === 'torpedoSub')!.dead).toBe(false);
    expect(g.foe.marks.some((m) => m.kind === 'periscope')).toBe(true);
  });
});

describe('(3) no torpedo sub sits on land ("make sure they\'re placed in an area that not overlap with the land do audit")', () => {
  /** Every periscope and every surfaced sub in `seconds` of `g` that has
   *  land under its hull. */
  function landed(g: Game, seconds: number): string[] {
    const bad = new Set<string>();
    for (let k = 0; k < Math.round(seconds / DT) && g.phase === 'wave'; k++) {
      step(g, DT);
      for (const m of g.foe.marks) if (m.kind === 'periscope' && !subClear(g, m)) bad.add(`periscope (${m.x}, ${m.y})`);
      for (const t of g.threats) if (t.kind === 'torpedoSub' && !subClear(g, t)) bad.add(`sub (${Math.round(t.x)}, ${Math.round(t.y)})`);
    }
    return [...bad];
  }

  it('every map\'s sub spots (the waves\' subs, encounters\' missile subs) have room for a sub', () => {
    for (const id of MAP_ORDER) {
      const g = createGame(id, 1, 1);
      for (const p of g.map.subSpots) {
        expect(onLand(g, p.x, p.y), `${id} (${p.x}, ${p.y})`).toBe(false);
        expect(subClear(g, p), `${id} (${p.x}, ${p.y}): land under the sub's hull`).toBe(true);
      }
    }
  });

  it('a wave\'s sub on every map (a map with no sub spots too) comes up clear of land', () => {
    for (const id of MAP_ORDER) {
      const g = createGame(id, 7, 1);
      for (let k = 0; k < 40; k++) {
        const p = subSpot(g, g.rng.foes);
        expect(subClear(g, p), `${id} (${p.x}, ${p.y})`).toBe(true);
      }
    }
  });

  it('a spot with land under its hull moves to the nearest with room (Saltgate\'s (400, 610) by the first lock)', () => {
    const g = createGame('saltgate', 1, 1);
    expect(subClear(g, { x: 400, y: 610 })).toBe(false);
    const q = subRoomAt(g, { x: 400, y: 610 })!;
    expect(subClear(g, q)).toBe(true);
    expect(Math.hypot(q.x - 400, q.y - 610)).toBeLessThan(180);
    expect(q.x).toBeGreaterThan(100);
    expect(q.x).toBeLessThan(VIEW.width - 100);
  });

  it('the boss rounds that bring subs (Run the Canal, the Wolf Pack), on every map, each round: none on land', () => {
    for (const id of ['run-the-canal', 'wolf-pack'] as EventId[]) {
      for (const map of MAP_ORDER) {
        for (const run of [0, 2]) {
          const g = calm(createGame(map, 11 + run, EVENT_WAVE + run));
          if (g.event?.id !== id) startEvent(g, id);
          g.event!.t0 = 0;
          expect(landed(g, 30), `${id} on ${map}, round ${run + 1}`).toEqual([]);
        }
      }
    }
  });

  it('before 92 (a v91 log) Run the Canal could still put a sub against the bank, as the player saw', () => {
    let hits = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const g = calm(createGame('saltgate', seed, EVENT_WAVE));
      g.logV = 91;
      g.event!.t0 = 0;
      hits += landed(g, 30).length;
    }
    expect(hits).toBeGreaterThan(0);
  });
});

describe('(4) a missile truck close to the convoy fires only ballistic missiles and drones', () => {
  it('within TRUCK.close of a ship: a ballistic in place of a Hydra, a cluster, a heavy, a supersonic or a guided; further out, what it carries', () => {
    const g = calm(createGame('saltgate', 4, 3));
    for (let k = 0; k < 60 * 20 && !g.ships.some((s) => s.x > 300); k++) step(g, DT);
    const s = g.ships.find((o) => o.x > 300)!;
    for (const kind of ['hydra', 'cluster', 'heavy', 'supersonic', 'guided'] as ThreatKind[]) {
      expect(truckPayload(g, s.x, s.y - 100, kind), kind).toBe('ballistic');
      expect(truckPayload(g, s.x, s.y - TRUCK.closeOld - 400, kind), kind).toBe(kind);
    }
    for (const kind of ['ballistic', 'drone'] as ThreatKind[]) expect(truckPayload(g, s.x, s.y - 100, kind)).toBe(kind);
    // Log v98 (r35-harbor-trucks): 150 px; a log of 92-97 keeps 260.
    // (A point 200 px from that ship with no ship nearer than 150 px.)
    expect(TRUCK.close).toBe(150);
    const p = [[0, -200], [0, 200], [-200, 0], [200, 0]].map(([dx, dy]) => ({ x: s.x + dx, y: s.y + dy })).find((q) => g.ships.every((o) => Math.hypot(o.x - q.x, o.y - q.y) >= 150))!;
    expect(truckPayload(g, p.x, p.y, 'cluster')).toBe('cluster');
    g.logV = 97;
    expect(truckPayload(g, p.x, p.y, 'cluster')).toBe('ballistic');
    g.logV = 91;
    expect(truckPayload(g, s.x, s.y - 100, 'cluster')).toBe('cluster');
  });

  it('in play on Saltgate, Harbor Mouth and the Kesh Hook: no truck launches a Hydra, cluster, heavy, supersonic or guided with a ship that close', () => {
    for (const map of ['saltgate', 'harbor', 'kesh'] as MapId[]) {
      const g = calm(createGame(map, 902, 8));
      const seen = new Set<number>();
      let launches = 0;
      for (let k = 0; k < 60 * 60 && g.phase === 'wave'; k++) {
        step(g, DT);
        for (const t of g.threats) {
          if (seen.has(t.id)) continue;
          seen.add(t.id);
          const r = g.raiders.find((o) => o.id === t.from && o.kind !== 'sub');
          if (!r) continue;
          launches += 1;
          const near = g.ships.some((o) => o.x < VIEW.width - 90 && Math.hypot(o.x - r.x, o.y - r.y) < TRUCK.close);
          if (near) expect(['ballistic', 'drone'], `${map} ${t.kind}`).toContain(t.kind);
        }
      }
      expect(launches, map).toBeGreaterThan(0);
    }
  });
});
