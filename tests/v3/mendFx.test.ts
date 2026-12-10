// Concept round dec10: the heal (heal-weld) and ammo animations' triggers
// (ui/mend.ts). A mended hull plays the weld with "+N" the points it got
// back, on the carrier and on a cargo ship; rounds from a pickup play the
// loading glints with "+N" the rounds; the rack's own reload plays nothing.
// Render-only: watching changes nothing in the game.

import { describe, expect, it } from 'vitest';
import { PICKUPS } from '../../src/v3/data/config';
import { addPickup, createGame, pickUpgrade, step, tap, type Game } from '../../src/v3/sim/game';
import { restoreConvoy } from '../../src/v3/sim/events';
import { MendWatch, mendLabel, mendsBetween, snapOf } from '../../src/v3/ui/mend';

const DT = 1 / 60;

function quiet(seed = 1): Game {
  const g = createGame('strait', seed);
  g.queue = [{ at: 1e9, kind: 'drone', base: 0 }];
  g.raiderQueue = [];
  g.threats = [];
  for (let i = 0; i < 60 * 8 && g.phase === 'wave'; i++) step(g, DT);
  g.threats = [];
  g.pickups = [];
  g.events = [];
  return g;
}

/** Drop a pickup in open water and tap it up. */
function collect(g: Game, kind: 'repair' | 'ammo'): void {
  const x = 800;
  const y = 450;
  addPickup(g, kind, x, y, undefined, 'lab');
  const p = g.pickups[g.pickups.length - 1];
  expect(tap(g, p.x, p.y, 40)).toBe('pickup');
}

describe('heal and ammo animations: triggers', () => {
  it('a repair crate on the carrier plays the heal with +N the points mended', () => {
    const g = quiet();
    for (const s of g.ships) s.hp = g.stats.shipHp;
    g.carrierHp = g.stats.carrierHp - 5;
    const w = new MendWatch();
    w.observe(g);
    collect(g, 'repair');
    w.observe(g);
    expect(w.list).toHaveLength(1);
    const m = w.list[0];
    expect(m).toMatchObject({ kind: 'heal', on: 'c', n: PICKUPS.carrierRepairHp });
    expect(mendLabel(m.n)).toBe(`+${PICKUPS.carrierRepairHp}`);
  });

  it('only what was actually healed counts (a nearly whole carrier gets +1)', () => {
    const g = quiet();
    for (const s of g.ships) s.hp = g.stats.shipHp;
    g.carrierHp = g.stats.carrierHp - 1;
    const w = new MendWatch();
    w.observe(g);
    collect(g, 'repair');
    w.observe(g);
    expect(w.list.map((m) => [m.kind, m.on, m.n])).toEqual([['heal', 'c', 1]]);
  });

  it('a repair crate on a cargo ship plays the heal on that ship', () => {
    const g = quiet();
    expect(g.ships.length).toBeGreaterThan(0);
    const hurt = g.ships[0];
    hurt.hp = 1;
    const w = new MendWatch();
    w.observe(g);
    collect(g, 'repair');
    w.observe(g);
    const want = Math.min(g.stats.shipHp, 1 + PICKUPS.repairHp) - 1;
    expect(w.list.map((m) => [m.kind, m.on, m.id, m.n])).toEqual([['heal', 's', hurt.id, want]]);
  });

  it('the convoy restored before a boss round mends every hurt hull', () => {
    const g = quiet();
    g.carrierHp = 3;
    g.ships[0].hp = 1;
    const w = new MendWatch();
    w.observe(g);
    restoreConvoy(g);
    w.observe(g);
    const heals = w.list.filter((m) => m.kind === 'heal');
    expect(heals.find((m) => m.on === 'c')?.n).toBe(g.stats.carrierHp - 3);
    expect(heals.find((m) => m.on === 's' && m.id === g.ships[0].id)?.n).toBe(g.stats.shipHp - 1);
  });

  it('an ammo crate plays the loading with +N the rounds put back', () => {
    const g = quiet();
    g.ammo = 1;
    const w = new MendWatch();
    w.observe(g);
    collect(g, 'ammo');
    w.observe(g);
    expect(w.list.map((m) => [m.kind, m.on, m.n])).toEqual([['ammo', 'c', g.stats.rack - 1]]);
  });

  it('the rack reloading round by round plays nothing', () => {
    const g = quiet();
    g.ammo = 0;
    g.reloadT = 0;
    const w = new MendWatch();
    w.observe(g);
    let frames = 0;
    while (g.ammo < g.stats.rack && frames < 60 * 30) {
      step(g, DT);
      w.observe(g);
      g.events.length = 0;
      frames++;
    }
    expect(g.ammo).toBe(g.stats.rack);
    expect(w.list.filter((m) => m.kind === 'ammo')).toEqual([]);
  });

  it('nothing plays for damage, a new ship, or a new game', () => {
    const g = quiet();
    const w = new MendWatch();
    w.observe(g);
    g.carrierHp -= 2;
    g.ships[0].hp -= 1;
    w.observe(g);
    expect(w.list).toEqual([]);
    // A fresh game at full health after a hurt one: no heal.
    const g2 = quiet(2);
    w.observe(g2);
    expect(w.list).toEqual([]);
  });

  it('the Resupply card mends between waves (no steps run)', () => {
    const g = quiet();
    g.carrierHp = 4;
    const w = new MendWatch();
    w.observe(g);
    // Picked as the draft would (it works in any phase for the test).
    g.phase = 'draft';
    g.offer = ['resupply'];
    pickUpgrade(g, 'resupply');
    w.observe(g);
    expect(w.list.find((m) => m.kind === 'heal' && m.on === 'c')?.n).toBe(g.stats.carrierHp - 4);
  });

  it('a pure diff: ammo up with no pickup collected is the reload, not a pickup', () => {
    const g = quiet();
    const before = snapOf(g);
    g.ammo = Math.min(g.stats.rack, before.ammo + 1);
    before.ammo = g.ammo - 1;
    expect(mendsBetween(before, g, [])).toEqual([]);
    expect(mendsBetween(before, g, [{ kind: 'pickup', pickup: 'ammo' }]).map((m) => [m.kind, m.n])).toEqual([['ammo', 1]]);
    // Another pickup (a shield) is no reason for rounds.
    expect(mendsBetween(before, g, [{ kind: 'pickup', pickup: 'shield' }])).toEqual([]);
  });

  it('the animations run out', () => {
    const g = quiet();
    g.carrierHp = 2;
    const w = new MendWatch();
    w.observe(g);
    g.carrierHp = 4;
    w.observe(g);
    expect(w.list).toHaveLength(1);
    w.tick(1);
    expect(w.list).toHaveLength(1);
    w.tick(1);
    expect(w.list).toHaveLength(0);
  });

  it('labels: whole numbers plain, otherwise one decimal', () => {
    expect(mendLabel(2)).toBe('+2');
    expect(mendLabel(0.5)).toBe('+0.5');
    expect(mendLabel(1.04)).toBe('+1');
  });
});
