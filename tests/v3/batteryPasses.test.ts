// Log v94: Battery Point's boss rounds (the Blackout) send their stealth
// jets in from several directions (the player, 2026-12-05: "someone can come
// in from the top and then turn in and then do the stray or just go from top
// to the bottom ... it's very boring just coming from left to right").
// Each round's BossRound `passes` says how each jet comes in: from the side
// as before, off the top edge with a turn onto the convoy's line ('dive'),
// or straight down across the lane ('drop'); each is warned of first. A log
// before 94 keeps every jet from the side, with no warning.
import { describe, expect, it } from 'vitest';
import { VIEW } from '../../src/v3/data/config';
import { BATTERY_PASS, ENCOUNTER_REV, MAP_BOSS } from '../../src/v3/data/encounters';
import { applyEncounters, createGame, passPath, step, type Game } from '../../src/v3/sim/game';

const DT = 1 / 60;

interface Jet {
  entry: string;
  first: { x: number; y: number; t: number };
  last: { x: number; y: number; heading: number };
  warned: number;
  turnTo?: number;
  xs: number[];
}

/** Play the boss rounds from wave 11 with the ships unsinkable, and follow
 *  every stealth jet from where it came on to where it left. */
function playBoss(seed: number, logV?: number): { g: Game; jets: Jet[]; rounds: number } {
  const g = createGame('battery', seed, 11);
  if (logV !== undefined) g.logV = logV;
  applyEncounters(g, { rev: ENCOUNTER_REV, version: 'v1' });
  g.tempo = { ...g.tempo, lossLimit: 999 };
  g.carrierHp = 1e6;
  const warns = new Map<object, number>();
  const jets = new Map<number, Jet>();
  const plans: { at: number; pass: NonNullable<Game['queue'][number]['pass']>; warned: number }[] = [];
  for (let i = 0; i < 200 / DT && g.wave <= 13 && g.phase !== 'lost' && g.phase !== 'won'; i++) {
    for (const s of g.ships) s.hp = 99;
    for (const l of g.queue) {
      if (!l.pass || warns.has(l)) continue;
      warns.set(l, g.t);
      plans.push({ at: g.t + (l.at - g.waveT), pass: l.pass, warned: g.t });
    }
    step(g, DT);
    for (const th of g.threats) {
      if (th.kind !== 'stealthJet' || th.dead) continue;
      let j = jets.get(th.id);
      if (!j) {
        const plan = plans.find((p) => Math.abs(p.at - g.t) < 0.05 && !(p as { used?: boolean }).used);
        if (plan) (plan as { used?: boolean }).used = true;
        j = { entry: th.pass?.entry ?? (plan?.pass.entry === 'side' ? 'side' : 'none'), first: { x: th.x, y: th.y, t: g.t }, last: { x: 0, y: 0, heading: 0 }, warned: plan ? g.t - plan.warned : 0, xs: [] };
        if (th.pass?.entry === 'dive') j.turnTo = plan?.pass.y;
        jets.set(th.id, j);
      }
      j.last = { x: th.x, y: th.y, heading: th.heading };
      j.xs.push(th.x);
    }
  }
  return { g, jets: [...jets.values()], rounds: g.eventLog.length };
}

describe('Battery Point\'s Blackout passes (log v94)', () => {
  it('each round mixes jets from the side, off the top edge with a turn, and straight down, each warned of first', () => {
    const rounds = MAP_BOSS.battery!.rounds!;
    for (const r of rounds) {
      expect(r.passes!.length).toBe(r.jets);
      for (const e of ['side', 'dive', 'drop'] as const) expect(r.passes, e).toContain(e);
    }
    // No two rounds send their jets in the same order.
    expect(new Set(rounds.map((r) => r.passes!.join())).size).toBe(rounds.length);
    const { jets } = playBoss(901);
    const by = (e: string) => jets.filter((j) => j.entry === e);
    expect(by('none')).toEqual([]);
    expect(by('side').length).toBeGreaterThan(0);
    expect(by('dive').length).toBeGreaterThan(0);
    expect(by('drop').length).toBeGreaterThan(0);
    // Warned of BATTERY_PASS.warn s ahead.
    for (const j of jets) expect(j.warned, j.entry).toBeCloseTo(BATTERY_PASS.warn, 1);
    for (const j of by('side')) {
      expect(j.first.x < 0 || j.first.x > VIEW.width).toBe(true);
    }
    for (const j of by('drop')) {
      // Straight down off the top edge, out at the bottom.
      expect(j.first.y).toBeLessThan(0);
      expect(Math.max(...j.xs) - Math.min(...j.xs)).toBeLessThan(1);
      expect(j.last.y).toBeGreaterThan(VIEW.height);
    }
    const dirs = new Set<number>();
    for (const j of by('dive')) {
      // Off the top edge, turned onto the convoy's line, east or west.
      expect(j.first.y).toBeLessThan(0);
      const east = Math.cos(j.last.heading) > 0;
      dirs.add(east ? 1 : -1);
      expect(Math.abs(Math.sin(j.last.heading))).toBeLessThan(0.01);
      expect(Math.abs(j.last.y - j.turnTo!)).toBeLessThan(12);
      expect(j.last.x < -100 || j.last.x > VIEW.width + 100).toBe(true);
    }
    expect(dirs.size).toBe(2);
  }, 60_000);

  it('the path its warning draws is the path it flies', () => {
    const dive = passPath({ entry: 'dive', x: 400, y: 430, dir: 1 }, 1);
    expect(dive[0]).toEqual({ x: 400, y: 0 });
    expect(dive.at(-1)).toEqual({ x: VIEW.width, y: 430 });
    const turnEnd = dive.at(-2)!;
    expect(turnEnd.x).toBeCloseTo(400 + BATTERY_PASS.radius, 3);
    expect(turnEnd.y).toBeCloseTo(430, 3);
    expect(passPath({ entry: 'drop', x: 700, y: 430, dir: 1 }, 1)).toEqual([{ x: 700, y: 0 }, { x: 700, y: VIEW.height }]);
    expect(passPath({ entry: 'side', x: VIEW.width, y: 420, dir: -1 }, -1)).toEqual([{ x: VIEW.width, y: 420 }, { x: 0, y: 420 }]);
  });

  it('a log before 94 keeps every jet from the side, with no warning', () => {
    const { jets } = playBoss(901, 93);
    expect(jets.length).toBeGreaterThan(0);
    for (const j of jets) {
      expect(j.entry).toBe('none');
      expect(j.first.x < 0 || j.first.x > VIEW.width).toBe(true);
    }
  }, 60_000);
});
