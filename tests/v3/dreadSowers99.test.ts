// Log v99: the Dreadnought patrols every wave from 3, its damage carried over
// (hub r38-dreadnought-pace), and Sowers' Reach's bombers sow further out
// (hub r36-bomber-mines).
import { describe, expect, it } from 'vitest';
import { MINE, SOW, SOW_FAR, VIEW } from '../../src/v3/data/config';
import { DREAD_PATROL, ENCOUNTER_REV } from '../../src/v3/data/encounters';
import { MAPS } from '../../src/v3/data/maps';
import { applyEncounters, createGame, damageThreat, pickUpgrade, step, type Game, type Threat } from '../../src/v3/sim/game';

const DT = 1 / 60;
const VER = { rev: ENCOUNTER_REV, version: 'v1' as const };
const tough = (g: Game): Game => {
  g.tempo = { ...g.tempo, lossLimit: 999 };
  g.carrierHp = 999;
  return g;
};
const ship = (g: Game) => g.threats.find((t) => t.kind === 'dreadnought' && !t.dead);
const turrets = (g: Game, s: Threat) => g.threats.filter((t) => t.kind === 'turret' && t.from === s.id && !t.dead);
const shoot = (g: Game, th: Threat, n: number) => {
  for (let k = 0; k < n && !th.dead; k++) damageThreat(g, th, 3, true, 'gun');
};
/** Plays the wave in hand to its end (no one shooting) and on into the next. */
const nextWave = (g: Game, each?: (g: Game) => void) => {
  const w = g.wave;
  for (let i = 0; i < 400 / DT && g.wave === w; i++) {
    // Between waves: the first card the draft lets us take (a swap for the
    // first slot when they are full).
    for (const id of g.offer) if (g.phase === 'draft') pickUpgrade(g, id, g.slots[0]);
    step(g, DT);
    each?.(g);
  }
  expect(g.wave).toBe(w + 1);
};
const dread = (w: number, logV?: number, seed = 5) => {
  const g = tough(createGame('dreadnought', seed, w));
  if (logV !== undefined) g.logV = logV;
  applyEncounters(g, VER);
  return g;
};

describe('the Dreadnought patrols every wave from 3 (log v99)', () => {
  it('from wave 3 it is on the board as the wave starts, a new one with its wave\'s numbers; wave 2 has none and sends more fire', () => {
    for (const w of [3, 5, 8]) {
      const g = dread(w);
      const s = ship(g)!;
      expect(s, `wave ${w}`).toBeDefined();
      expect(s.patrol).toBe(true);
      expect(s.hp).toBe(DREAD_PATROL.waves[w].hp);
      expect(turrets(g, s)).toHaveLength(3);
      for (const t of turrets(g, s)) expect(t.hp).toBe(DREAD_PATROL.waves[w].turretHp);
    }
    const two = dread(2);
    expect(ship(two)).toBeUndefined();
    const old = dread(2, 98);
    expect(two.queue.length).toBeGreaterThan(old.queue.length);
    // A log before 99: the passes as they were (none on waves 4 and 5).
    expect(ship(dread(4, 98))).toBeUndefined();
  });

  it('it steams in from the east, then up and down the deep channel, turning at the edges, never leaving', () => {
    const g = dread(3);
    const s = ship(g)!;
    s.speed = 120;
    let minX = Infinity;
    let maxX = -Infinity;
    let west = 0;
    let east = 0;
    let inside = false;
    const y0 = MAPS.dreadnought.boss!.path[0].y;
    for (let i = 0; i < 60 / DT; i++) {
      step(g, DT);
      if (s.dead || g.wave !== 3) break;
      if (s.x < VIEW.width) inside = true;
      if (!inside) continue;
      minX = Math.min(minX, s.x);
      maxX = Math.max(maxX, s.x);
      if (Math.cos(s.heading) < -0.9) west++;
      if (Math.cos(s.heading) > 0.9) east++;
      expect(Math.abs(s.y - y0)).toBeLessThanOrEqual(DREAD_PATROL.legs + 1);
    }
    expect(minX).toBeGreaterThan(DREAD_PATROL.ends - DREAD_PATROL.turn - 1);
    expect(minX).toBeLessThan(DREAD_PATROL.ends);
    expect(maxX).toBeLessThan(VIEW.width);
    expect(west).toBeGreaterThan(0);
    expect(east).toBeGreaterThan(0);
  });

  it('a wave ends with it afloat, and it comes back next wave as it was: its hull\'s shots and its turrets lost', () => {
    const g = dread(3);
    const s = ship(g)!;
    shoot(g, s, 10);
    shoot(g, turrets(g, s)[0], 99);
    const hp = s.hp;
    expect(turrets(g, s)).toHaveLength(2);
    let between = false;
    nextWave(g, (gg) => {
      if (gg.phase !== 'wave') between ||= gg.dreadCarry.some((t) => t.id === s.id) && !gg.threats.includes(s);
    });
    expect(between).toBe(true);
    const back = ship(g)!;
    expect(back.id).toBe(s.id);
    expect(back.hp).toBe(hp);
    expect(turrets(g, back)).toHaveLength(2);
    // On this wave's broadside and cadence.
    expect(back.dread!.every).toBe(DREAD_PATROL.waves[4].every);
  }, 60_000);

  it('it holds fire once the wave\'s own fire is out', () => {
    const g = dread(3);
    const s = ship(g)!;
    let late = 0;
    const seen = new Set<number>();
    for (let i = 0; i < 300 / DT && g.wave === 3 && g.phase === 'wave'; i++) {
      step(g, DT);
      for (const t of g.threats) {
        if (seen.has(t.id)) continue;
        seen.add(t.id);
        if (t.from === s.id && g.queue.length === 0 && g.raiderQueue.length === 0 && !g.enc?.sets.length && t.age > DT) late++;
      }
    }
    expect(g.phase).not.toBe('wave');
    expect(late).toBe(0);
  }, 60_000);

  it('sunk, the next one steams in two waves later', () => {
    const g = dread(3);
    shoot(g, ship(g)!, 999);
    step(g, DT);
    expect(g.dreadSunk).toBe(3);
    nextWave(g);
    expect(g.wave).toBe(4);
    expect(ship(g)).toBeUndefined();
    nextWave(g);
    expect(g.wave).toBe(3 + DREAD_PATROL.again);
    const s = ship(g)!;
    expect(s.hp).toBe(DREAD_PATROL.waves[5].hp);
  }, 120_000);

  it('the campaign without the layer and the boss rounds are untouched', () => {
    const camp = tough(createGame('dreadnought', 5, 4));
    expect(ship(camp)).toBeUndefined();
    const c3 = tough(createGame('dreadnought', 5, 3));
    expect(ship(c3)!.patrol).toBeUndefined();
  });
});

describe('Sowers\' Reach\'s bombers sow further out (log v99)', () => {
  const sow = (logV?: number) => {
    const g = tough(createGame('sowers', 5, 4));
    if (logV !== undefined) g.logV = logV;
    applyEncounters(g, VER);
    const ch = MAPS.sowers.channels[0];
    const out: { y: number; ahead: number; hidden: boolean; near: number }[] = [];
    const seen = new Set<number>();
    for (let i = 0; i < 90 / DT && g.wave === 4; i++) {
      step(g, DT);
      for (const t of g.threats) {
        if (seen.has(t.id) || t.kind !== 'mine' || t.parent !== 'stealthBomber') continue;
        seen.add(t.id);
        const ahead = Math.min(...g.ships.map((s) => t.x - s.x).filter((d) => d > 0));
        const near = Math.min(...g.ships.map((s) => Math.hypot(s.x - t.x, s.y - t.y)));
        out.push({ y: t.y - ch.y, ahead, hidden: !!t.hidden, near });
      }
    }
    return out;
  };

  it('a wave\'s bomber flies SOW_FAR.out further up-current and lays each mine 200-300 px ahead of a ship, hidden, outside the ring', () => {
    const ch = MAPS.sowers.channels[0];
    const now = sow();
    expect(now.length).toBeGreaterThan(0);
    for (const m of now) {
      expect(Math.abs(m.y + SOW.line * ch.halfWidth + SOW_FAR.out), JSON.stringify(m)).toBeLessThan(40);
      expect(m.ahead, JSON.stringify(m)).toBeGreaterThanOrEqual(SOW_FAR.near - 30);
      expect(m.hidden).toBe(true);
      expect(m.near).toBeGreaterThan(MINE.detect);
    }
    // A log before 99: inside the ring, most in sight as they land.
    const old = sow(98);
    expect(old.length).toBeGreaterThan(0);
    for (const m of old) expect(Math.abs(m.y + SOW.line * ch.halfWidth), JSON.stringify(m)).toBeLessThan(40);
    expect(old.filter((m) => !m.hidden).length).toBeGreaterThan(old.length / 2);
  }, 60_000);
});
