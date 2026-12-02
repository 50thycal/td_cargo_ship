// The 2026-12-02 playtest's notes (docs/design/v3-playtest-fixes.md, log
// v81), The Strait, log v80, iPhone:
// - "the super sonic missile was causing a weird glitch the normal shells
//   would fire wildly off course if the missile was for sure going to hit the
//   cargo ship" (and, run B, "It just did the weird supersonic missile
//   thing"): a shell led a supersonic along its line as if it flew on for
//   ever, so with the missile about to land on a ship the shell was aimed at
//   open water well beyond it, and flew on there when the missile was gone.
// - "when I was tapping the water and had no ammo that I could not pickup my
//   power up": a tap with an empty rack went to a drone nearer the finger
//   than the pickup, and was a dry click; the pickup stayed.

import { describe, expect, it } from 'vitest';
import { WEAPON } from '../../src/v3/data/abilities';
import { PICKUPS } from '../../src/v3/data/config';
import { addPickup, CARRIER_TARGET, createGame, step, tap, type Game, type Threat } from '../../src/v3/sim/game';

const DT = 1 / 60;

function quietGame(seed = 1): Game {
  const g = createGame('strait', seed, 1);
  g.queue = [{ at: 1e9, kind: 'drone', base: 0 }];
  g.raiderQueue = [];
  for (let i = 0; i < 20 / DT && g.phase === 'wave'; i++) step(g, DT);
  g.threats = [];
  g.carrierHp = 999;
  return g;
}

function addThreat(g: Game, over: Partial<Threat>): Threat {
  const th: Threat = {
    id: g.nextId++, kind: 'drone', x: 800, y: 300, vx: 0, vy: 0, hp: 1, speed: 0, heading: Math.PI / 2, target: CARRIER_TARGET,
    age: 0, phase: 0, dead: false, sx: 0, sy: 0, ix: 0, iy: 0, dur: 1, apex: 0, spawnT: 0, ...over,
  };
  g.threats.push(th);
  return th;
}

describe('a shell led at a supersonic that is about to land stays on the missile', () => {
  it('its aim never runs past the ship the missile is landing on', () => {
    const g = quietGame();
    // A ship in open water, a supersonic coming at it from the north.
    const c = g.map.carrier;
    const ship = [...g.ships].sort((a, b) => Math.hypot(b.x - c.x, b.y - c.y) - Math.hypot(a.x - c.x, a.y - c.y))[0];
    expect(ship).toBeDefined();
    ship.hp = 99;
    // A slow shell stands in for a long way from the gun to the ship.
    g.stats.interceptorSpeed = 250;
    const m = addThreat(g, { kind: 'supersonic', x: ship.x + 90, y: ship.y - 330, hp: 1, speed: 430, target: ship.id, heading: Math.PI / 2 });
    // Off the rail and well into its lift-off, then a tap on it.
    for (let i = 0; i < 0.8 / DT; i++) step(g, DT);
    expect(m.dead).toBe(false);
    expect(tap(g, m.x, m.y, 60)).toBe('fire');
    let worst = 0;
    let landed: { x: number; y: number } | null = null;
    for (let i = 0; i < 4 / DT && !landed; i++) {
      step(g, DT);
      if (m.dead) landed = { x: m.x, y: m.y };
      for (const it of g.interceptors) {
        if (it.target !== m.id) continue;
        // How far past where the missile is bound the shell is aimed: its
        // aim point, measured along the missile's line to the ship.
        const along = ((it.tx - m.x) * (ship.x - m.x) + (it.ty - m.y) * (ship.y - m.y)) / Math.hypot(ship.x - m.x, ship.y - m.y);
        worst = Math.max(worst, along - Math.hypot(ship.x - m.x, ship.y - m.y));
      }
    }
    expect(landed).not.toBeNull();
    // Never more than a hull's length beyond the ship.
    expect(worst).toBeLessThan(40);
  });
});

describe('a tap on an empty rack takes a pickup under the finger', () => {
  it('a pickup within reach wins over a nearer drone while the rack is dry', () => {
    const g = quietGame();
    g.ammo = 0;
    g.reloadT = 0;
    addPickup(g, 'weapon', 1100, 380, 'seeker' as never);
    const p = g.pickups[g.pickups.length - 1];
    // The drone is nearer the finger than the pickup is.
    addThreat(g, { kind: 'drone', x: 1080, y: 410, speed: 0 });
    expect(Math.hypot(1060 - p.x, 410 - p.y)).toBeLessThan(104 + PICKUPS.radius);
    const n = g.pickups.length;
    expect(tap(g, 1075, 400, 104)).toBe('pickup');
    expect(g.pickups.length).toBe(n - 1);
    void WEAPON;
  });

  it('with ammo the nearer drone still takes the tap (it is a shot, as before)', () => {
    const g = quietGame();
    g.ammo = 6;
    addPickup(g, 'weapon', 1100, 380, 'seeker' as never);
    addThreat(g, { kind: 'drone', x: 1080, y: 410, speed: 0 });
    expect(tap(g, 1078, 408, 104)).toBe('fire');
    expect(g.pickups.length).toBe(1);
  });
});
