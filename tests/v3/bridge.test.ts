// The Sharra Delta's boss, the Sharra Bridge (log v79,
// docs/design/v3-ch4-delta.md). The player's decision: "a bridge only the
// Lance can cut ... Why is Lance the only one that can attack it? What if a
// player goes in without one? Should be any [weapon]." So: any weapon cuts a
// span, a shot at a time; the Charge Lance, charged, cuts a whole one in one
// shot; a kit with no Lance can win the boss.

import { describe, expect, it } from 'vitest';
import { AB } from '../../src/v3/data/abilities';
import { BRIDGE } from '../../src/v3/data/config';
import { ENCOUNTER_REV, MAP_BOSS } from '../../src/v3/data/encounters';
import { crossings, spansUp } from '../../src/v3/sim/bridge';
import { CARRIER_TARGET, applyEncounters, createGame, damageThreat, holdWeapons, press, release, spawnThreat, step, tap, type Game, type Threat } from '../../src/v3/sim/game';
import { BotRun, PERSONAS, playMimic } from '../../src/v3/sim/mimic';
import { lockstep, stateHash } from '../../src/v3/sim/mapLab';
import { replay } from '../../src/v3/sim/playlog';
import { reconcile } from '../../src/v3/sim/telemetry';
import { labCard, mapCardId } from '../../src/v3/data/lab';
import { VERSION_DEFAULT } from '../../src/v3/data/encounters';
import { defaultSetup, labRunPlan, parseLabProgress } from '../../src/v3/ui/lab';
import { PLAYER_ARMORY } from '../../tools/v3/bot-fit/measure';

const DT = 1 / 60;

/** The Delta at its boss's first round, under the encounter layer, with
 *  nothing to lose and the first span down. */
function firstSpan(seed = 3): { g: Game; span: Threat } {
  const g = createGame('delta', seed, 11);
  applyEncounters(g, { rev: ENCOUNTER_REV, version: 'v1' });
  g.tempo = { ...g.tempo, lossLimit: 999 };
  g.carrierHp = 999;
  for (let i = 0; i < 90 / DT && !spansUp(g).length; i++) step(g, DT);
  const span = spansUp(g)[0];
  expect(span, 'a span drops in round 1').toBeDefined();
  return { g, span };
}
const run = (g: Game, s: number) => {
  for (let i = 0; i < s / DT && g.phase === 'wave'; i++) step(g, DT);
};

describe('the Sharra Bridge: where the spans lie', () => {
  it('the river crosses the bridge three times, a leg each, in the order the ships reach them', () => {
    const g = createGame('delta', 1, 1);
    const x = MAP_BOSS.delta!.rounds![0].bridge!.x;
    const c = crossings(g, 0, x);
    expect(c).toHaveLength(3);
    expect(c[0]).toBeLessThan(c[1]);
    expect(c[1]).toBeLessThan(c[2]);
  });

  it('each round has a span more: the middle leg, then the south, then the north too', () => {
    const rounds = MAP_BOSS.delta!.rounds!;
    expect(rounds.map((r) => r.bridge!.legs)).toEqual([[1], [1, 2], [0, 1, 2]]);
    expect(MAP_BOSS.delta!.name).toBe('Sharra Bridge');
  });

  it('the spans drop in the middle leg in round 1, lit first, and one stands across the lane', () => {
    const { g, span } = firstSpan();
    expect(span.span!.leg).toBe(1);
    expect(span.hp).toBe(MAP_BOSS.delta!.rounds![0].bridge!.hp);
    // On the lane: the point the ships' own lane passes through.
    const lane = g.map.channels[0];
    expect(Math.abs(span.x - MAP_BOSS.delta!.rounds![0].bridge!.x)).toBeLessThan(6);
    expect(lane.path!.some((p) => Math.abs(p.y - span.y) < 40)).toBe(true);
  });
});

describe('a span counts shots: any weapon cuts it, the Lance cuts it whole', () => {
  it('a shot is one, whatever its damage; an area weapon counts once a step; the Nuke clears it', () => {
    const { g, span } = firstSpan();
    const full = span.hp;
    damageThreat(g, span, 1, true, 'gun');
    expect(span.hp).toBe(full - 1);
    // A powered-up shot (a Railgun's, a warhead's) is still one.
    damageThreat(g, span, 5, true, 'gun');
    expect(span.hp).toBe(full - 2);
    // A burst's fragments in the same step: one.
    damageThreat(g, span, 1, true, 'shrapnel');
    damageThreat(g, span, 1, true, 'shrapnel');
    expect(span.hp).toBe(full - 3);
    damageThreat(g, span, 99, true, 'nuke');
    expect(span.dead).toBe(true);
  });

  it('the Lance counts what it carries: a half charge 3, a full lance a whole span', () => {
    const half = firstSpan();
    damageThreat(half.g, half.span, AB.lance.halfDmg, true, 'lance');
    expect(half.span.hp).toBe(half.span.maxHp! - AB.lance.halfDmg);
    expect(half.span.dead).toBe(false);
    const full = firstSpan();
    damageThreat(full.g, full.span, AB.lance.fullDmg, true, 'lance');
    expect(full.span.dead).toBe(true);
    // The numbers: a span is no more than one lance (so one lance cuts it).
    for (const r of MAP_BOSS.delta!.rounds!) expect(r.bridge!.hp).toBeLessThanOrEqual(AB.lance.fullDmg);
  });

  it('with a Charge Lance loaded, one held shot cuts a span; the same gun with taps needs a shot each', () => {
    const lance = firstSpan();
    const g = lance.g;
    holdWeapons(g, [{ id: 'lance', level: 3 }]);
    g.weapon = { id: 'lance', level: 3, t: 99, t0: g.t };
    g.ammo = g.stats.rack;
    const { x, y } = lance.span;
    press(g, x, y, 70);
    run(g, (AB.lance.full / AB.lance.rate[2]) + 0.1);
    release(g, x, y, 70);
    run(g, 1.5);
    expect(lance.span.dead, 'one full lance cut the whole span').toBe(true);
    expect(g.taps.fire, 'in one shot').toBe(1);

    const taps = firstSpan();
    const t = taps.g;
    t.ammo = t.stats.rack;
    const n0 = t.taps.fire;
    for (let k = 0; k < 40 && !taps.span.dead; k++) {
      tap(t, taps.span.x, taps.span.y, 70);
      run(t, 0.5);
    }
    expect(taps.span.dead, 'a kit with no Lance cuts it too').toBe(true);
    const shots = t.taps.fire - n0;
    expect(shots, 'a shot each').toBeGreaterThanOrEqual(taps.span.maxHp!);
    expect(shots).toBeLessThanOrEqual(taps.span.maxHp! + 2);
  });

  it('a weapon dropped while a span stands is the Lance, for a player who carries one', () => {
    const drop = (g: Game): string[] => {
      const out: string[] = [];
      for (let k = 0; k < 10; k++) {
        g.pickups = [];
        g.weaponDropT = 99;
        const d = spawnThreat(g, 'drone', 800, 100, 'base');
        damageThreat(g, d, 9, true, 'gun');
        for (const p of g.pickups) if (p.kind === 'weapon') out.push(p.weapon!);
      }
      return out;
    };
    const { g, span } = firstSpan();
    holdWeapons(g, [{ id: 'seeker', level: 1 }, { id: 'lance', level: 1 }, { id: 'scatter', level: 1 }]);
    const standing = drop(g);
    expect(standing.length).toBeGreaterThan(0);
    expect(new Set(standing)).toEqual(new Set(['lance']));
    // Cut: the drops are the kit's own again.
    damageThreat(g, span, 99, true, 'nuke');
    run(g, 0.2);
    const after = drop(g);
    expect(new Set(after).size).toBeGreaterThan(1);
    // And a kit with no Lance is dealt what it carries, span or no.
    const none = firstSpan();
    holdWeapons(none.g, [{ id: 'seeker', level: 1 }, { id: 'scatter', level: 1 }]);
    expect(drop(none.g).every((id) => id === 'seeker' || id === 'scatter')).toBe(true);
  });
});

describe('a standing span holds the ships short of it; its guards go for them; it is lifted when the round ends', () => {
  it('hulls wait 56 px short of a span and sail on when it is cut', () => {
    const { g, span } = firstSpan();
    const d = span.span!.d;
    const ahead = [...g.ships].sort((a, b) => b.d - a.d).slice(0, 4);
    expect(ahead.length).toBeGreaterThanOrEqual(2);
    // (Sturdy hulls: the guards' drones are not what this checks.)
    ahead.forEach((s, i) => {
      s.d = d - 220 - 70 * i;
      s.hp = 99;
    });
    const furthest = (): number => Math.max(...ahead.map((s) => s.d));
    run(g, 12);
    expect(furthest(), 'nobody sails through').toBeLessThanOrEqual(d - BRIDGE.stand + 1);
    expect(furthest(), 'and the first hull has come right up to it').toBeGreaterThan(d - BRIDGE.stand - 4);
    damageThreat(g, span, 99, true, 'nuke');
    run(g, 6);
    expect(furthest(), 'cut, they sail on').toBeGreaterThan(d + 20);
  });

  it('the guards send drones off the bridge at the held ships; a span cut sends none', () => {
    const { g, span } = firstSpan(5);
    const R = MAP_BOSS.delta!.rounds![0].bridge!;
    const d = span.span!.d;
    [...g.ships].sort((a, b) => b.d - a.d).slice(0, 3).forEach((s, i) => (s.d = d - 220 - 70 * i));
    const post = (t: Threat) => Math.abs(Math.abs(t.sy - span.y) - BRIDGE.post) < 3 && Math.abs(t.sx - span.x) < 40;
    const seen = new Set<number>();
    const heldIds = new Set<number>();
    for (let i = 0; i < (R.guard.first + R.guard.every + 3) / DT && g.phase === 'wave'; i++) {
      step(g, DT);
      for (const t of g.threats) if (t.kind === 'drone' && post(t)) {
        // (Its target as it leaves: a drone whose ship is sunk finds another.)
        if (!seen.has(t.id) && seen.size < R.guard.size) heldIds.add(t.target);
        seen.add(t.id);
      }
    }
    expect(seen.size, 'two volleys of the guard').toBeGreaterThanOrEqual(R.guard.size);
    // The first volley, each at a ship, not at the carrier.
    expect([...heldIds], 'each at a ship').not.toContain(CARRIER_TARGET);

    // Cut at once: not one drone off the bridge.
    const cut = firstSpan(5);
    damageThreat(cut.g, cut.span, 99, true, 'nuke');
    let drones = 0;
    for (let i = 0; i < 40 / DT && cut.g.phase === 'wave' && cut.g.event?.run === 1; i++) {
      step(cut.g, DT);
      for (const t of cut.g.threats) if (t.kind === 'drone' && Math.abs(Math.abs(t.sy - cut.span.y) - BRIDGE.post) < 3 && Math.abs(t.sx - cut.span.x) < 40) drones++;
    }
    expect(drones, 'a cut span has no guards').toBe(0);
  });

  it('a span left standing is lifted clear when the round ends (the ships are not held for good)', () => {
    const { g, span } = firstSpan();
    g.carrierHp = 999;
    for (let i = 0; i < 120 / DT && g.event?.run === 1 && g.phase === 'wave'; i++) step(g, DT);
    // The round ended (or the next began): the first span is gone either way.
    expect(spansUp(g).includes(span)).toBe(false);
    expect(g.bridge?.end ?? 0).toBeGreaterThan(-1);
  });
});

/** The boss rounds as a bot plays them with a kit held from the start: the
 *  convoy brought up to each span as it drops (a Test Lab skip, or a bot
 *  that started at wave 11, has the hulls at the river's start). */
function playBoss(seed: number, kit: { id: 'lance' | 'seeker' | 'scatter' | 'thermo'; level: number }[]) {
  const card = labCard(mapCardId('delta', VERSION_DEFAULT))!;
  const plan = labRunPlan(card, defaultSetup(card, parseLabProgress(null)), null);
  const r = new BotRun('delta', seed, { persona: PERSONAS.you, armory: PLAYER_ARMORY, lab: plan.lab, ...(plan.convoy ? { convoy: plan.convoy } : {}), ...(plan.encounters ? { encounters: plan.encounters } : {}), firstWave: 11 });
  holdWeapons(r.game, kit);
  const g = r.game;
  const placed = new Set<number>();
  const cutBy: Record<string, number> = {};
  let cuts = 0;
  const alive = new Map<number, Threat>();
  while (!r.done) {
    r.advance(1);
    for (const t of g.threats) {
      if (t.kind !== 'span' || t.dead) continue;
      alive.set(t.id, t);
      if (!placed.has(t.id)) {
        placed.add(t.id);
        // Bring six hulls up to it.
        [...g.ships].sort((a, b) => b.d - a.d).slice(0, 6).forEach((s, i) => (s.d = Math.max(s.d, t.span!.d - 230 - 66 * i)));
      }
    }
    for (const [id, t] of alive) if (t.dead && t.hp <= 1e-6 && !cutBy[id]) {
      cutBy[id] = 1;
      cuts++;
      alive.delete(id);
    }
  }
  return { g, cuts, spans: placed.size };
}

describe('a kit with no Charge Lance can win the boss', () => {
  it('the bot, with Seeker, Scattergun and Thermobaric (no Lance), cuts the spans with taps and sees all three rounds through', () => {
    // (tools/v3/delta/bridge.ts, 96 seeds from 900: the figures in the doc.)
    const results = [911, 912, 913].map((seed) => playBoss(seed, [{ id: 'seeker', level: 2 }, { id: 'scatter', level: 1 }, { id: 'thermo', level: 1 }]));
    for (const r of results) {
      expect(r.g.slots).not.toContain('lance');
      expect(r.spans).toBeGreaterThanOrEqual(1);
    }
    // Cut by shots, with no Lance on board: most spans are cut (not lifted).
    const cut = results.reduce((a, r) => a + r.cuts, 0);
    const dropped = results.reduce((a, r) => a + r.spans, 0);
    expect(cut / dropped, 'spans cut by taps').toBeGreaterThan(0.6);
    // And at least one of three wins all three rounds.
    expect(results.some((r) => r.g.cleared), 'a no-Lance kit wins the boss').toBe(true);
  }, 120_000);
});

describe('a bridge round is the same game every time', () => {
  it('the boss rounds replay exactly from their log, with telemetry on or off', () => {
    const setup = { rev: ENCOUNTER_REV, version: 'v1' as const };
    const a = playMimic('delta', 220, { persona: PERSONAS.tryhard, armory: { warhead: 3 }, firstWave: 11, encounters: setup });
    const b = playMimic('delta', 220, { persona: PERSONAS.tryhard, armory: { warhead: 3 }, firstWave: 11, encounters: setup });
    expect(b.log.commands).toEqual(a.log.commands);
    expect(a.game.eventLog.some((e) => (e.sent.span ?? 0) > 0), 'the spans dropped').toBe(true);
    const ls = lockstep(a.log, 600);
    expect(ls.divergedAt).toBe(-1);
    expect(ls.rngSame).toBe(true);
    expect(stateHash(replay(a.log))).toBe(ls.stateHash);
    expect(reconcile(ls.sidecar, ls.game)).toEqual([]);
  }, 120_000);
});
