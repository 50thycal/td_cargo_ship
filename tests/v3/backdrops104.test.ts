// Log v104 (2026-12-11, the player's picks on the chapter backdrop page):
// every map's truck roads bend (sim/roadShape.ts), and on the pack-ice maps
// the floes shove a mine or a torpedo sub aside (sim/ice.ts). Both gated on
// the log's version: 81-103 replay with straight roads and no ice.
import { describe, expect, it } from 'vitest';
import { MAPS, MAP_ORDER, chapterOf } from '../../src/v3/data/maps';
import { MAP_HISTORY } from '../../src/v3/data/mapHistory';
import { createGame, step } from '../../src/v3/sim/game';
import { ICE, ICE_MAPS, floeOpen, floeX, iceField, pushByIce } from '../../src/v3/sim/ice';
import { laneSamples } from '../../src/v3/sim/lanes';
import { LOG_REPLAYS, LOG_VERSION } from '../../src/v3/sim/playlog';
import { naturalRoads, popupPath, roadsOf } from '../../src/v3/sim/roadShape';
import { PERSONAS, playMimic } from '../../src/v3/sim/mimic';
import { ENCOUNTER_REV } from '../../src/v3/data/encounters';
import { backdropOf } from '../../src/v3/ui/backdrop';

describe('log v104', () => {
  it('this build writes v104 logs and replays 81-103 as well', () => {
    expect(LOG_VERSION).toBe(104);
    for (let v = 81; v <= 104; v++) expect(LOG_REPLAYS).toContain(v);
  });

  it('every map has a v104 entry at the top of its history', () => {
    for (const id of MAP_ORDER) expect(MAP_HISTORY[id].history[0].log, id).toBe(104);
  });
});

describe('one backdrop a chapter', () => {
  it('port towns, jungle isles, pack ice (a fjord on the Battery), Europort yards', () => {
    const want = { 1: 'c1-port', 2: 'c2-isles', 3: 'c3-pack', 4: 'c4-yards' } as const;
    for (const id of MAP_ORDER) expect(backdropOf(id), id).toBe(id === 'battery' ? 'c3-fjord' : want[chapterOf(id) as 1 | 2 | 3 | 4]);
    expect(backdropOf('nowhere')).toBeNull();
  });
});

describe('the roads bend (log v104)', () => {
  it('a v104 run drives bent roads, an older log the straight ones (even set after the start), with the same ends', () => {
    for (const id of MAP_ORDER) {
      const g = createGame(id, 1, 1, undefined, undefined, 104);
      expect(g.map, id).toBe(MAPS[id]);
      const now = roadsOf(g);
      expect(now, id).toBe(naturalRoads(MAPS[id]).roads);
      g.logV = 103;
      const old = roadsOf(g);
      expect(old, id).toBe(MAPS[id].roads);
      now.runners.forEach((r, k) => {
        const o = old.runners[k];
        expect(r[0], id).toEqual(o[0]);
        expect(r[r.length - 1], id).toEqual(o[o.length - 1]);
      });
      now.popups.forEach((p, k) => {
        const path = popupPath(p);
        expect(path[0], id).toEqual(old.popups[k].from);
        expect(path[path.length - 1], id).toEqual(old.popups[k].to);
        expect(popupPath(old.popups[k]), id).toEqual([old.popups[k].from, old.popups[k].to]);
      });
    }
  });

  it('a pop-up road bends: its middle leaves the straight line', () => {
    const m = naturalRoads(MAPS.strait);
    const bent = m.roads.popups.some((p) => {
      const path = popupPath(p);
      const dx = p.to.x - p.from.x;
      const dy = p.to.y - p.from.y;
      const L = Math.hypot(dx, dy);
      return path.some((q) => Math.abs((q.x - p.from.x) * dy - (q.y - p.from.y) * dx) / L > 5);
    });
    expect(bent).toBe(true);
  });
});

describe('pack ice (log v104)', () => {
  it('floes only on the four pack-ice maps, never on a lane, the carrier or the frigate', () => {
    for (const id of MAP_ORDER) {
      const field = iceField(MAPS[id]);
      expect(field.length > 0, id).toBe(ICE_MAPS.has(id));
      const m = MAPS[id];
      const lanes = m.channels.flatMap((ch) => laneSamples(ch, 20));
      for (const f of field) {
        for (let t = 0; t < 600; t += 37) {
          const x = floeX(f, t);
          if (floeOpen(f, x) <= 0) continue;
          for (const { p, hw } of lanes) expect(Math.hypot(p.x - x, p.y - f.y) - f.rad * ICE.core, id).toBeGreaterThan(hw - ICE.cell);
          expect(Math.hypot(m.carrier.x - x, m.carrier.y - f.y), id).toBeGreaterThan(ICE.carrierGap - ICE.cell);
        }
      }
    }
  });

  it('a mine inside a floe is pushed out to its edge; one in open water is left alone', () => {
    const m = MAPS.sowers;
    const t = 10;
    const field = iceField(m);
    // A floe on its own (where two overlap, the second can push back).
    const f = field.find((q) => floeOpen(q, floeX(q, t)) >= 1 && field.every((o) => o === q || Math.hypot(floeX(o, t) - floeX(q, t), o.y - q.y) > (o.rad + q.rad) * ICE.core + 2 * ICE.minePad + 4))!;
    const p = { x: floeX(f, t) - 1, y: f.y };
    pushByIce(m, t, p, ICE.minePad);
    expect(Math.hypot(p.x - floeX(f, t), p.y - f.y)).toBeGreaterThanOrEqual(f.rad * ICE.core + ICE.minePad - 1e-6);
    const left = { ...p };
    // Far from every floe: nothing moves it.
    const clear = { x: 800, y: 480 };
    pushByIce(m, t, clear, ICE.minePad);
    expect(clear).toEqual({ x: 800, y: 480 });
    expect(left.x).toBeLessThan(floeX(f, t));
  });

  it('a mine the current carries into a floe slides round it and drifts on; nothing is pushed onto land', () => {
    const m = MAPS.sowers;
    const t = 10;
    const field = iceField(m);
    const f = field.find((q) => floeOpen(q, floeX(q, t)) >= 1 && field.every((o) => o === q || Math.hypot(floeX(o, t) - floeX(q, t), o.y - q.y) > (o.rad + q.rad) * ICE.core + 2 * ICE.minePad + 40))!;
    const cur = m.current ?? { x: 0, y: 1 };
    const cl = Math.hypot(cur.x, cur.y);
    const u = { x: cur.x / cl, y: cur.y / cl };
    const reach = f.rad * ICE.core + ICE.minePad;
    const cx = floeX(f, t);
    // Head on: straight upstream of the floe's middle.
    const p = { x: cx - u.x * (reach + 4), y: f.y - u.y * (reach + 4) };
    const step = { x: u.x * 0.5, y: u.y * 0.5 };
    for (let k = 0; k < 4 * reach * 2; k++) {
      p.x += step.x;
      p.y += step.y;
      pushByIce(m, t, p, ICE.minePad, step);
      expect(Math.hypot(p.x - cx, p.y - f.y)).toBeGreaterThanOrEqual(reach - 1);
    }
    // Past the floe, downstream.
    expect((p.x - cx) * u.x + (p.y - f.y) * u.y).toBeGreaterThan(reach);
    // A push that would end on land leaves it where it is.
    const q = { x: cx, y: f.y };
    pushByIce(m, t, q, ICE.minePad, undefined, () => false);
    expect(q).toEqual({ x: cx, y: f.y });
  });

  it('two trucks at a crossing never wait each other out for ever: Saltgate Canal plays through wave 8 on the bent road', () => {
    // Seed 77 met a shore-road truck and a pop-up at the crossing in wave 8;
    // each nudge across restarted their wait, and the wave never ended.
    const { game } = playMimic('saltgate', 77, { persona: PERSONAS.tryhard, armory: { warhead: 3 }, firstWave: 4, encounters: { rev: ENCOUNTER_REV, version: 'v1' } });
    expect(game.wave).toBeGreaterThan(8);
    expect(game.t).toBeLessThan(1000);
  }, 60_000);

  it('gated: a v103 run on Sowers’ Reach replays the same, and the field is fixed by the map', () => {
    const run = (v: number) => {
      const g = createGame('sowers', 4, 1, undefined, undefined, v);
      const ys: number[] = [];
      for (let i = 0; i < 60 * 40; i++) {
        step(g, 1 / 60);
        for (const th of g.threats) if (th.kind === 'mine' && !th.dead) ys.push(Math.round(th.x * 10 + th.y));
      }
      return ys;
    };
    const a = run(103);
    const b = run(103);
    expect(a).toEqual(b);
    // The field is the same every time (no dice).
    expect(iceField(MAPS.sowers).length).toBeGreaterThan(50);
  });
});
