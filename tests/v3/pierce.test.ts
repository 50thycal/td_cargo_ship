// Armor Piercing (log v87): a main-gun shell that hits a threat flies on along
// its line and hits the next threat behind it, for a share of the hit, with no
// burst of its own.
import { describe, expect, it } from 'vitest';
import { createGame, spawnThreat, step, type Game, type Threat } from '../../src/v3/sim/game';
import { LOG_REPLAYS, LOG_VERSION } from '../../src/v3/sim/playlog';
import { loadProgress } from '../../src/v3/platform/save';

const DT = 1 / 60;

/** A strait game with `n` still guided missiles (2 hp) in a row away from the
 *  carrier, `gap` px apart on the line from it, and one shell on the first. */
function lined(pierce: number, n: number, gap: number, side = 0, heavy = 0): { g: Game; ths: Threat[] } {
  const g = createGame('strait', 1, 1, undefined, { ...(pierce ? { pierce } : {}), ...(heavy ? { heavy } : {}) });
  g.threats.length = 0;
  const c = g.map.carrier;
  const ths: Threat[] = [];
  for (let k = 0; k < n; k++) {
    const th = spawnThreat(g, 'guided', c.x, c.y - 300 - k * gap, 'base');
    th.speed = 0;
    th.x = c.x + (k ? side : 0);
    th.y = c.y - 300 - k * gap;
    th.hp = heavy ? 8 : 2;
    ths.push(th);
  }
  g.interceptors.push({ id: g.nextId++, x: c.x, y: c.y - 6, target: ths[0].id, tx: ths[0].x, ty: ths[0].y, life: 0, src: 'gun', tap: true });
  return { g, ths };
}

function fly(g: Game, seconds = 3): void {
  for (let i = 0; i < seconds / DT; i++) {
    for (const th of g.threats) if (th.speed === 0) { th.vx = 0; th.vy = 0; }
    step(g, DT);
  }
}

describe('Armor Piercing with Heavy Shells (log v88)', () => {
  it('the first target takes the Heavy damage, and each pierced leg that damage times the pierce share', () => {
    const full = lined(5, 4, 80, 0, 3);
    fly(full.g);
    expect(full.ths.map((t) => t.hp)).toEqual([5, 5, 5, 5]);
    const half = lined(1, 3, 80, 0, 3);
    fly(half.g);
    expect(half.ths.map((t) => t.hp)).toEqual([5, 6.5, 8]);
  });
});

describe('Armor Piercing', () => {
  it('without the card a shell stops at the first threat', () => {
    const { g, ths } = lined(0, 2, 80);
    fly(g);
    expect(ths[0].hp).toBe(1);
    expect(ths[1].hp).toBe(2);
  });

  it('level 1 goes through to the next threat for half a hit, and no further', () => {
    const { g, ths } = lined(1, 3, 80);
    fly(g);
    expect(ths[0].hp).toBeCloseTo(1, 6);
    expect(ths[1].hp).toBeCloseTo(1.5, 6);
    expect(ths[2].hp).toBe(2);
  });

  it('level 3 hits the next for a full hit; level 5 goes through three', () => {
    const three = lined(3, 3, 80);
    fly(three.g);
    expect(three.ths.map((t) => t.hp)).toEqual([1, 1, 2]);
    const five = lined(5, 5, 80);
    fly(five.g);
    expect(five.ths.map((t) => t.hp)).toEqual([1, 1, 1, 1, 2]);
  });

  it('a threat off to the side of the line, or too far behind, is not pierced', () => {
    const side = lined(5, 2, 80, 120);
    fly(side.g);
    expect(side.ths[1].hp).toBe(2);
    const far = lined(5, 2, 400);
    fly(far.g);
    expect(far.ths[1].hp).toBe(2);
  });

  it('is a replayable version, and a save with no pierce key reads level 0', () => {
    expect(LOG_VERSION).toBe(105);
    expect(LOG_REPLAYS).toContain(86);
    expect(LOG_REPLAYS).toContain(87);
    expect(loadProgress().armory.pierce ?? 0).toBe(0);
  });
});
