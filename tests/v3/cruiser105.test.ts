// Log v105 (2026-12-11, the player's pick c10-ship of the Dec 10 concept
// round): the missile cruiser in place of the carrier. A shot leaves from one
// of its mounts, the fore gun and the aft gun in turn (Game.gun, counted in
// the sim so a replay fires from the same mount), a Seeker Pod's missiles
// from the missile cells at that end; logs 81-104 fire from the centre as
// before. The hit area is the carrier's ellipse, unchanged.
import { describe, expect, it } from 'vitest';
import { CARRIER, CRUISER_MOUNTS, mountTurn } from '../../src/v3/data/config';
import { createGame, gunAt, onCarrier, step, tap, type Game, type Threat } from '../../src/v3/sim/game';
import { LOG_REPLAYS, LOG_VERSION, replay } from '../../src/v3/sim/playlog';
import { playMimic } from '../../src/v3/sim/mimic';
import { CRUISER_HULL } from '../../src/v3/ui/deck';
import { mountLook } from '../../src/v3/ui/cruiser';

const DT = 1 / 60;

/** A quiet first wave on The Strait (nothing launching), at log `v`. */
function quiet(v?: number): Game {
  const g = createGame('strait', 7, 1, undefined, undefined, v);
  if (v !== undefined) g.logV = v;
  for (const q of g.queue) q.at += 1e6;
  for (let i = 0; i < 60; i++) step(g, DT);
  g.threats = [];
  return g;
}

/** A drone hanging still up and to the right of the ship, to shoot at. */
function target(g: Game, dx = 260, dy = -300): Threat {
  const c = g.map.carrier;
  const th = { id: g.nextId++, kind: 'drone', x: c.x + dx, y: c.y + dy, vx: 0, vy: 0, hp: 50, heading: 0, age: 1, target: 0 } as unknown as Threat;
  g.threats.push(th);
  return th;
}

/** Tap the drone `n` times (a full rack each time); where each shot left
 *  from, relative to the ship's centre. */
function shots(g: Game, n: number): { dx: number; dy: number }[] {
  const th = target(g);
  const c = g.map.carrier;
  const out: { dx: number; dy: number }[] = [];
  for (let i = 0; i < n; i++) {
    g.ammo = g.stats.rack;
    const before = new Set(g.interceptors.map((it) => it.id));
    expect(tap(g, th.x, th.y, 30)).toBe('fire');
    const it = g.interceptors.find((o) => !before.has(o.id) && o.tap)!;
    out.push({ dx: it.x - c.x, dy: it.y - c.y });
    th.hp = 50;
  }
  return out;
}

describe('log v105: the missile cruiser', () => {
  it('this build writes v105 logs and replays 81-104 as well', () => {
    expect(LOG_VERSION).toBe(105);
    for (let v = 81; v <= 105; v++) expect(LOG_REPLAYS).toContain(v);
  });

  it('shots leave the fore gun and the aft gun in turn, counted in the sim', () => {
    const g = quiet();
    const [fore, aft] = CRUISER_MOUNTS.guns;
    expect(shots(g, 4)).toEqual([
      { dx: fore.x, dy: fore.y - 6 },
      { dx: aft.x, dy: aft.y - 6 },
      { dx: fore.x, dy: fore.y - 6 },
      { dx: aft.x, dy: aft.y - 6 },
    ]);
    expect(g.gun).toBe(4);
    expect([1, 2, 3, 4, 5].map(mountTurn)).toEqual([0, 1, 0, 1, 0]);
  });

  it('is deterministic: two games fed the same taps fire from the same mounts', () => {
    const a = shots(quiet(), 7);
    const b = shots(quiet(), 7);
    expect(a).toEqual(b);
  });

  it('a Seeker Pod launches from the missile cells at the end whose turn it is', () => {
    const g = quiet();
    g.weapon = { id: 'seeker', level: 1, t: 20, t0: g.t };
    const th = target(g, 200, -200);
    const c = g.map.carrier;
    for (const want of [CRUISER_MOUNTS.cells[0], CRUISER_MOUNTS.cells[1]]) {
      g.ammo = g.stats.rack;
      const before = new Set(g.interceptors.map((it) => it.id));
      tap(g, th.x, th.y, 30);
      const fresh = g.interceptors.filter((o) => !before.has(o.id));
      expect(fresh.length).toBeGreaterThan(0);
      // The salvo spreads 14 apart either side of the cells' centre.
      const mid = fresh.reduce((s, o) => s + o.x, 0) / fresh.length;
      expect(mid - c.x).toBeCloseTo(want.x, 6);
      expect(fresh[0].y - c.y).toBe(want.y - 6);
      th.hp = 50;
    }
  });

  it('a Flak shell on open water still bursts on the tap, not off by the mount', () => {
    const g = quiet();
    g.weapon = { id: 'flak', level: 1, t: 20, t0: g.t };
    const c = g.map.carrier;
    for (let i = 0; i < 2; i++) {
      g.ammo = g.stats.rack;
      const before = new Set(g.interceptors.map((it) => it.id));
      expect(tap(g, c.x + 150, c.y - 320, 10)).toBe('fire');
      const it = g.interceptors.find((o) => !before.has(o.id))!;
      expect(it.tx).toBe(c.x + 150);
      expect(it.ty).toBe(c.y - 320);
    }
  });
});

describe('logs 81-104 fire as before', () => {
  it('a v104 (or older) game fires every shot from the ship\'s centre', () => {
    for (const v of [81, 95, 103, 104]) {
      const g = quiet(v);
      expect(shots(g, 3), `v${v}`).toEqual([
        { dx: 0, dy: -6 },
        { dx: 0, dy: -6 },
        { dx: 0, dy: -6 },
      ]);
      expect(gunAt(g)).toEqual({ x: g.map.carrier.x, y: g.map.carrier.y });
      expect(gunAt(g, true)).toEqual({ x: g.map.carrier.x, y: g.map.carrier.y });
    }
  });

  it('a bot run replays to itself at v105, and the same inputs as a v104 log replay the same every time', () => {
    const { game, log } = playMimic('strait', 11, { firstWave: 1 });
    // The live run (v105) replays to itself.
    const again = replay(log);
    expect([again.steps, again.score, again.lost, again.carrierHp, again.shots]).toEqual([game.steps, game.score, game.lost, game.carrierHp, game.shots]);
    // The same inputs as a v104 log: the old rules, the same every time.
    const old = { ...log, v: 104 };
    const a = replay(old);
    const b = replay(old);
    expect(a.logV).toBe(104);
    expect([a.steps, a.score, a.lost, a.carrierHp, a.shots]).toEqual([b.steps, b.score, b.lost, b.carrierHp, b.shots]);
  }, 120_000);
});

describe('the hit area is unchanged', () => {
  it('the carrier\'s ellipse, 86 by 22, whatever the hull drawn', () => {
    expect(CARRIER.halfLength).toBe(86);
    expect(CARRIER.halfBeam).toBe(22);
    const g = quiet();
    const c = g.map.carrier;
    expect(onCarrier(g, c.x + 85.9, c.y)).toBe(true);
    expect(onCarrier(g, c.x + 86.1, c.y)).toBe(false);
    expect(onCarrier(g, c.x, c.y + 21.9)).toBe(true);
    expect(onCarrier(g, c.x, c.y - 22.1)).toBe(false);
    expect(onCarrier(g, c.x + 60, c.y + 15)).toBe((60 / 86) ** 2 + (15 / 22) ** 2 <= 1);
  });

  it('the cruiser is drawn inside the old deck\'s footprint, its mounts inside the hull', () => {
    for (let i = 0; i < CRUISER_HULL.length; i += 2) {
      expect(Math.abs(CRUISER_HULL[i])).toBeLessThanOrEqual(92);
      expect(Math.abs(CRUISER_HULL[i + 1])).toBeLessThanOrEqual(22);
    }
    for (const m of [...CRUISER_MOUNTS.guns, ...CRUISER_MOUNTS.cells]) expect(onCarrierAt(m.x, m.y)).toBe(true);
  });
});

describe('the weapon looks (pick-swap)', () => {
  it('six weapons have a look of their own, other weapons a tint, passives and boosts none', () => {
    expect(['flak', 'railgun', 'tesla', 'seeker', 'scatter', 'lance'].map((id) => mountLook(id as never))).toEqual(['flak', 'railgun', 'tesla', 'seeker', 'scatter', 'lance']);
    expect(mountLook('cutter')).toBe('lance');
    expect(mountLook('thermo')).toBe('tint');
    expect(mountLook('well')).toBe('tint');
    expect(mountLook('droneScreen')).toBe('plain');
    expect(mountLook('overdrive')).toBe('plain');
    expect(mountLook(null)).toBe('plain');
  });
});

/** Inside the hit ellipse, in the ship's own frame. */
function onCarrierAt(x: number, y: number): boolean {
  return (x / CARRIER.halfLength) ** 2 + (y / CARRIER.halfBeam) ** 2 <= 1;
}
