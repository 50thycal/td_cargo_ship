// V3: the main gun is set in the Armory before a run; the in-run draft deals
// weapons that drop as pickups and load the gun for a while (round 2). These
// tests pin both systems down.

import { describe, expect, it } from 'vitest';
import { laneLength } from '../../src/v3/sim/lanes';
import { AB, ABILITIES, ABILITY_MAX, ABILITY_ORDER, MAX_SLOTS, WEAPON, abilityName, type AbilityId } from '../../src/v3/data/abilities';
import { ARMORY, ARMORY_MAX, ARMORY_ORDER, BAY_ORDER, BAYS, CARD_DROPS, LEVEL_COST, armoryStats, bayItems, cardsFor, findCards, levelCost, scrapFor, scrapTally, spendScrap } from '../../src/v3/data/armory';
import { CARRIER, INTERCEPTOR, PICKUPS, PICKUP_KINDS, SHIP, VIEW } from '../../src/v3/data/config';
import { MAP_ORDER } from '../../src/v3/data/maps';
import { ARMORY_VERSION, equipArmory, levelUp, loadProgress, recordResult, runLoadout, type Progress } from '../../src/v3/platform/save';
import { ECONOMY_VERSION } from '../../src/v3/platform/economy';
import { Bot, runBot, SKILLS } from '../../src/v3/sim/bot';
import { playMimic } from '../../src/v3/sim/mimic';
import { replay } from '../../src/v3/sim/playlog';
import { popupPath } from '../../src/v3/sim/roadShape';
import {
  CARRIER_TARGET,
  createGame,
  applyFreePlay,
  damageCarrier,
  FREE_PLAY_DROPS,
  pickUpgrade,
  step,
  tap,
  type Game,
  type Pickup,
  type Ship,
  type Threat,
} from '../../src/v3/sim/game';

const DT = 1 / 60;

function run(g: Game, seconds: number): void {
  for (let i = 0; i < seconds / DT && g.phase === 'wave'; i++) step(g, DT);
}

/** A game whose wave never launches anything (one launch parked far in the
 *  future keeps the wave open), so a test can place its own threats. */
function quietGame(seed = 1, armory = {}): Game {
  const g = createGame('strait', seed, 1, undefined, armory);
  g.queue = [{ at: 1e9, kind: 'drone', base: 0 }];
  g.raiderQueue = [];
  return g;
}

/** A ship placed by hand at (x, y) on the first (straight) lane. */
function handShip(g: Game, id: number, x: number, y: number, slot: number): Ship {
  return { id, x, y, d: x + 40, lat: y - g.map.channels[0].y, heading: 0, hp: 3, slot, channel: 0, mult: 1 };
}

function addThreat(g: Game, over: Partial<Threat>): Threat {
  const th: Threat = {
    id: g.nextId++,
    kind: 'drone',
    x: 800,
    y: 300,
    vx: 0,
    vy: 0,
    hp: 1,
    speed: 70,
    heading: Math.PI / 2,
    target: CARRIER_TARGET,
    age: 0,
    phase: 0,
    dead: false,
    sx: 0,
    sy: 0,
    ix: 0,
    iy: 0,
    dur: 1,
    apex: 0,
    spawnT: 0,
    ...over,
  };
  g.threats.push(th);
  return th;
}

/** Hold a weapon at a level, loaded in the gun. */
function load(g: Game, id: AbilityId, level = 1): void {
  g.levels[id] = level;
  if (!g.slots.includes(id)) g.slots.push(id);
  g.weapon = { id, level, t: WEAPON.time };
}

// ---------------------------------------------------------------------------

describe('the Armory (gun, hull and supply bays, set before a run)', () => {
  const GUN = bayItems('gun');
  const fresh = (): Progress => ({ unlocked: 1, best: {}, cards: 0, armory: {}, equipped: { gun: null, hull: null, supply: null }, cleared: [], armoryV: ARMORY_VERSION, scrap: 0, scrapEarned: 0 });
  /** A fixed card draw: always the k-th open upgrade. */
  const draw = (k: number) => (n: number) => Math.min(k, n - 1);
  /** A pick that answers with each value in turn (clamped), then 0. */
  const seq = (...vals: number[]) => {
    let i = 0;
    return (n: number) => Math.min(vals[i++] ?? 0, n - 1);
  };

  it('with no levels it is exactly the base gun and the base drop rules', () => {
    const s = armoryStats({});
    expect(s.rack).toBe(INTERCEPTOR.rack);
    expect(s.reload).toBe(INTERCEPTOR.reload);
    expect(s.blast).toBe(INTERCEPTOR.blast);
    expect(s.interceptorSpeed).toBe(INTERCEPTOR.speed);
    expect(s.contact).toBe(INTERCEPTOR.contact);
    expect(s.hitDamage).toBe(1);
    expect(s.shipHp).toBe(SHIP.hp);
    expect(s.carrierHp).toBe(CARRIER.hp);
    expect(s.pdGap).toBe(0);
    expect(s.repairEvery).toBe(0);
    expect(s.weaponTime).toBe(WEAPON.time);
    expect(s.refill).toBe(0);
    expect(s.dropShare).toBe(WEAPON.share);
    expect(s.dropPity).toBe(WEAPON.pity);
    expect(s.powerShare).toBe(1);
    expect(s.powerTime).toBe(1);
    expect(s.glance).toBe(0);
  });

  it('three bays (the overhaul, and the four new upgrades): Gun 6, Hull 6, Supply 6, Deep Magazine in Supply', () => {
    expect(BAY_ORDER).toEqual(['gun', 'hull', 'supply']);
    expect(GUN).toEqual(['reload', 'warhead', 'motor', 'fuse', 'pierce', 'heavy']);
    expect(bayItems('hull')).toEqual(['plating', 'pointdef', 'repair', 'boilers', 'lifeboats', 'tanker']);
    expect(bayItems('supply')).toEqual(['magazine', 'longload', 'drops', 'stockpile', 'quartermaster', 'salvage']);
    expect(BAYS.supply.name).toBe('Supply');
    expect(new Set(BAY_ORDER.map((b) => BAYS[b].color)).size).toBe(3);
  });

  it('each upgrade makes only its own number better, level by level', () => {
    const base = armoryStats({});
    const field = {
      reload: 'reload', warhead: 'blast', motor: 'interceptorSpeed', magazine: 'rack', fuse: 'contact', pierce: 'pierce',
      plating: 'glance', pointdef: 'pdRange', repair: 'repairEvery', longload: 'weaponTime', drops: 'dropShare', stockpile: 'powerShare',
      boilers: 'convoySpeed', lifeboats: 'mendCarrier', quartermaster: 'rerolls', salvage: 'salvage', heavy: 'hitDamage', tanker: 'tankers',
    } as const;
    const fields = Object.values(field);
    for (const id of ARMORY_ORDER) {
      let prev = base[field[id]];
      for (let lv = 1; lv <= ARMORY[id].max; lv++) {
        const s = armoryStats({ [id]: lv });
        const v = s[field[id]];
        // Times are better smaller (once Damage Control is bought).
        if (id === 'reload' || (id === 'repair' && lv > 1)) expect(v).toBeLessThan(prev);
        else expect(v).toBeGreaterThanOrEqual(prev);
        prev = v;
        // Deck Guns also set their gap, Long Loads the rack refill.
        // (Lifeboats and Quartermaster, reworked in log 44, set several.)
        const also: Partial<Record<string, string[]>> = { heavy: ['interceptorSpeed', 'contact'], fuse: ['hitDamage'], pointdef: ['pdGap'], drops: ['dropPity'], stockpile: ['powerTime'], longload: ['refill'], boilers: ['steamTime'], quartermaster: ['draftCards', 'goldBombs', 'freeLevels'], lifeboats: ['mendShips', 'lifeCard', 'startLives'], tanker: ['tankerUp', 'tankerGuard', 'tankerRelay'] };
        for (const f of fields) if (f !== field[id] && !also[id]?.includes(f)) expect(s[f]).toBe(base[f]);
      }
    }
  });

  it('stops short of the mash-wins line round 6 found (11 rounds at −55%), whatever rides together', () => {
    // Quick Reload (Gun) and Deep Magazine (Supply) can now be equipped
    // together: 11 rounds at −40% reload.
    const top = armoryStats({ reload: ARMORY_MAX, fuse: ARMORY_MAX, magazine: ARMORY_MAX });
    expect(top.rack).toBe(11);
    expect(top.reload / INTERCEPTOR.reload).toBeCloseTo(0.6, 9);
    expect(top.reload / INTERCEPTOR.reload).toBeGreaterThan(0.45);
    expect(top.hitDamage).toBe(2);
  });

  it('the lift, as measured (review ar1): Quick Reload −40%, Stockpile 3.25× and 2.5×, Long Loads refills the rack', () => {
    const r = (lv: number) => armoryStats({ reload: lv }).reload / INTERCEPTOR.reload;
    expect([1, 2, 3, 4, 5].map((lv) => Math.round(r(lv) * 100) / 100)).toEqual([0.92, 0.84, 0.76, 0.68, 0.6]);
    const sp = (lv: number) => armoryStats({ stockpile: lv });
    expect([1, 2, 3, 4, 5].map((lv) => sp(lv).powerShare)).toEqual([1.45, 1.9, 2.35, 2.8, 3.25]);
    expect([1, 2, 3, 4, 5].map((lv) => sp(lv).powerTime)).toEqual([1.3, 1.6, 1.9, 2.2, 2.5]);
    // Long Loads keeps its load time and refills 2, 3, 4, 5 rounds, then the whole rack.
    expect([1, 2, 3, 4, 5].map((lv) => armoryStats({ longload: lv }).weaponTime)).toEqual([19, 23, 27, 31, 35]);
    expect([1, 2, 3, 4].map((lv) => armoryStats({ longload: lv }).refill)).toEqual([2, 3, 4, 5]);
    expect(armoryStats({ longload: 5 }).refill).toBeGreaterThanOrEqual(armoryStats({ magazine: 5 }).rack);
    expect(ARMORY.longload.show(5)).toContain('whole rack');
    // Armor Plating is unchanged.
    expect([1, 2, 3, 4, 5].map((lv) => armoryStats({ plating: lv }).glance)).toEqual([0.08, 0.16, 0.24, 0.32, 0.4]);
    // No upgrade gets worse at any level than before the overhaul.
    const before = { reload: [0.94, 0.88, 0.82, 0.76, 0.7], share: [1.15, 1.3, 1.45, 1.6, 1.75], time: [1.1, 1.2, 1.3, 1.4, 1.5], rack: [7, 8, 8, 9, 10] };
    for (let lv = 1; lv <= 5; lv++) {
      expect(r(lv)).toBeLessThanOrEqual(before.reload[lv - 1]);
      expect(sp(lv).powerShare).toBeGreaterThanOrEqual(before.share[lv - 1]);
      expect(sp(lv).powerTime).toBeGreaterThanOrEqual(before.time[lv - 1]);
      expect(armoryStats({ magazine: lv }).rack).toBeGreaterThanOrEqual(before.rack[lv - 1]);
    }
  });

  it('Deep Magazine: every level is one more round (level 3 used to add nothing)', () => {
    expect([0, 1, 2, 3, 4, 5].map((lv) => armoryStats({ magazine: lv }).rack)).toEqual([6, 7, 8, 9, 10, 11]);
  });

  it('the Armory\'s Point Defense is shown as Deck Guns; its id is still pointdef', () => {
    expect(ARMORY.pointdef.name).toBe('Deck Guns');
    expect(ARMORY.pointdef.id).toBe('pointdef');
    expect(Object.values(ARMORY).filter((a) => a.name === 'Point Defense')).toEqual([]);
    expect(ABILITIES.aegis.name).toBe('Point Defense'); // the weapon keeps its name
  });

  it('Long Loads: a weapon pickup refills the rack in the run', () => {
    // [level, rounds after the pickup from an empty rack] (tapping the
    // pickup fires no round).
    for (const [lv, want] of [[0, 0], [1, 2], [4, 5], [5, INTERCEPTOR.rack]] as const) {
      const g = quietGame(1, lv ? { longload: lv } : {});
      g.levels.flak = 1;
      g.slots = ['flak'];
      g.ammo = 0;
      g.reloadT = 0;
      g.pickups.push({ id: 961, kind: 'weapon', weapon: 'flak', x: 600, y: 300, age: 0 });
      tap(g, 600, 300, 20);
      expect(g.weapon?.id).toBe('flak');
      expect(Math.floor(g.ammo)).toBe(want);
    }
  });

  it('the run reads the armory', () => {
    const g = createGame('strait', 1, 1, undefined, { magazine: 2 });
    expect(g.stats.rack).toBe(INTERCEPTOR.rack + 2);
    expect(g.ammo).toBe(INTERCEPTOR.rack + 2);
  });

  it('cards are won at the end of a run: one for clearing enough waves, one more the first time a map is cleared', () => {
    expect(cardsFor({ wavesCleared: 0, cleared: false }, false)).toBe(0); // quit at once: nothing
    expect(cardsFor({ wavesCleared: CARD_DROPS.minWaves - 1, cleared: false }, false)).toBe(0);
    expect(cardsFor({ wavesCleared: CARD_DROPS.minWaves, cleared: false }, false)).toBe(1);
    expect(cardsFor({ wavesCleared: 10, cleared: true }, false)).toBe(1); // a repeat clear: one card, as a loss
    expect(cardsFor({ wavesCleared: 10, cleared: true }, true)).toBe(2); // a first clear: two
  });

  it('from chapter 3 a card found is a random upgrade: a new one joins at level 1, one already held is a duplicate (no level)', () => {
    const levels: Record<string, number> = {};
    expect(findCards(levels, 1, draw(0), 3)).toEqual([{ id: 'reload', dup: false }]);
    expect(findCards(levels, 2, draw(0), 3)).toEqual([{ id: 'reload', dup: true }, { id: 'reload', dup: true }]);
    expect(levels).toEqual({ reload: 1 });
    // A maxed card can still be found: it pays Scrap.
    levels.reload = 5;
    expect(findCards(levels, 1, draw(0), 4)).toEqual([{ id: 'reload', dup: true }]);
    expect(levels.reload).toBe(5);
    // Finds spread over the whole Armory.
    const many = {};
    let seed = 7;
    const rnd = (n: number) => ((seed = (seed * 16807) % 2147483647), seed % n);
    findCards(many, 30, rnd, 3);
    expect(Object.keys(many).length).toBeGreaterThan(6);
    expect(Object.values(many).every((lv) => lv === 1)).toBe(true);
  });

  it('in chapters 1 and 2 a find is a NEW card only 1 time in 3; the rest pay Scrap as repeats, even with cards left to find', () => {
    for (const ch of [1, 2]) {
      const levels: Record<string, number> = { reload: 2, warhead: 1 };
      // The roll (pick(3)) is 0: new, from the cards not held (the first of them).
      const roll = (vals: number[]) => {
        let i = 0;
        return (k: number) => Math.min(vals[i++] ?? 0, k - 1);
      };
      expect(findCards(levels, 1, roll([0, 0]), ch)).toEqual([{ id: 'motor', dup: false }]);
      expect(levels.motor).toBe(1);
      // The roll is 1 or 2: a repeat of a card held, the level untouched.
      expect(findCards(levels, 1, roll([1, 1]), ch)).toEqual([{ id: 'warhead', dup: true }]);
      expect(findCards(levels, 1, roll([2, 0]), ch)).toEqual([{ id: 'reload', dup: true }]);
      expect(levels).toEqual({ reload: 2, warhead: 1, motor: 1 });
    }
    // The very first card is always new (nothing to repeat).
    const none: Record<string, number> = {};
    expect(findCards(none, 1, draw(2), 1)).toEqual([{ id: 'motor', dup: false }]);
    // Every card held: every find is a repeat.
    const all: Record<string, number> = Object.fromEntries(ARMORY_ORDER.map((id) => [id, 1]));
    expect(findCards(all, 3, draw(0), 2).every((f) => f.dup)).toBe(true);
    // About one find in three is new while cards are missing (a seeded run).
    let seed = 11;
    const rnd = (n: number) => ((seed = (seed * 16807) % 2147483647), Math.floor(((seed / 2147483647) * n)));
    let fresh = 0;
    let n = 0;
    for (let i = 0; i < 300; i++) {
      const lv: Record<string, number> = { reload: 1 };
      const f = findCards(lv, 1, rnd, 1)[0];
      n++;
      if (!f.dup) fresh++;
    }
    expect(fresh / n).toBeGreaterThan(0.25);
    expect(fresh / n).toBeLessThan(0.42);
  });

  it('every finished run is recorded, and the cards it found go into the Armory, the first one in a bay equipped', () => {
    const p = fresh();
    const quit = recordResult(p, 'strait', { score: 300, wave: 2, cleared: false, wavesCleared: 1 }, draw(0));
    expect(quit.cards).toEqual([]);
    const lost = recordResult(p, 'strait', { score: 900, wave: 5, cleared: false, wavesCleared: 4 }, draw(5));
    expect(lost.cards).toEqual([{ id: 'plating', dup: false }]);
    expect(p.equipped.hull).toBe('plating');
    // A first clear in chapter 1: two cards. The first roll is new (a 0), the second a repeat (a 1).
    const won = recordResult(p, 'strait', { score: 9000, wave: 10, cleared: true, wavesCleared: 10 }, seq(0, 0, 1, 0));
    expect(won.firstClear).toBe(true);
    expect(won.cards).toEqual([{ id: 'reload', dup: false }, { id: 'reload', dup: true }]);
    expect(p.armory).toEqual({ plating: 1, reload: 1 });
    expect(p.equipped.gun).toBe('reload');
    expect(p.cards).toBe(3);
    // A repeat clear finds one card.
    const again = recordResult(p, 'strait', { score: 9000, wave: 10, cleared: true, wavesCleared: 10 }, seq(1, 0));
    expect(again.firstClear).toBe(false);
    expect(again.cards).toEqual([{ id: 'reload', dup: true }]);
    expect(p.unlocked).toBe(2);
  });

  it('Scrap: 45 a wave (1-10), 60 a boss round, 175 a clear, 290 a first clear, 115 a duplicate; a lost run keeps all of it', () => {
    const p = fresh();
    // Lost in wave 7: six waves cleared, one card (new), all its Scrap kept.
    const lost = recordResult(p, 'strait', { score: 900, wave: 7, cleared: false, wavesCleared: 6, waves: 6, boss: 0 }, draw(0));
    expect(lost.scrap).toEqual({ waves: 270, boss: 0, clear: 0, firstClear: 0, duplicates: 0, salvage: 0, total: 270 });
    expect(p.scrap).toBe(270);
    // Lost in the second boss round: 10 waves and one boss round.
    const boss = recordResult(p, 'kesh', { score: 900, wave: 12, cleared: false, wavesCleared: 11, waves: 10, boss: 1 }, seq(1, 0));
    expect(boss.scrap.waves + boss.scrap.boss).toBe(510);
    expect(boss.scrap.duplicates).toBe(115); // Quick Reload again
    // A first clear of a map with an ending: 450 + 180 + 175 + 290, two cards (both repeats).
    const won = recordResult(p, 'marrow', { score: 9000, wave: 13, cleared: true, wavesCleared: 13, waves: 10, boss: 3 }, seq(1, 0, 1, 0));
    expect(won.scrap).toEqual({ waves: 450, boss: 180, clear: 175, firstClear: 290, duplicates: 230, salvage: 0, total: 1325 });
    expect(p.scrap).toBe(270 + 625 + 1325);
    expect(p.scrapEarned).toBe(p.scrap);
    // The same map again: no first-clear bonus.
    const again = recordResult(p, 'marrow', { score: 9000, wave: 13, cleared: true, wavesCleared: 13, waves: 10, boss: 3 }, seq(1, 0));
    expect(again.scrap.firstClear).toBe(0);
    expect(again.scrap.total - again.scrap.duplicates).toBe(805);
    // Played on into endless: the waves were banked at the win.
    const endless = recordResult(p, 'marrow', { score: 9500, wave: 16, cleared: true, wavesCleared: 16, waves: 10, boss: 3, paid: true }, seq(1, 0));
    expect(endless.scrap.duplicates).toBe(115);
    expect(endless.scrap.total).toBe(endless.scrap.duplicates);
  });

  it('scrapTally counts the map\'s waves and boss rounds cleared, not endless waves or a lost wave', () => {
    const h = (wave: number, outcome = 'cleared') => ({ wave, outcome });
    expect(scrapTally([h(1), h(2), h(3, 'lost')], 10, 13)).toEqual({ waves: 2, boss: 0 });
    const full = Array.from({ length: 16 }, (_, k) => h(k + 1));
    expect(scrapTally(full, 10, 13)).toEqual({ waves: 10, boss: 3 });
    expect(scrapTally(full.slice(0, 10), 10, 10)).toEqual({ waves: 10, boss: 0 });
    expect(scrapFor({ waves: 10, boss: 3 }, true, false).total).toBe(805);
  });

  it('levels 2-5 are bought with Scrap (600 / 1200 / 2000 / 3200), only for a card held, with the Scrap banked', () => {
    expect(LEVEL_COST.slice(1)).toEqual([600, 1200, 2000, 3200]);
    const p = fresh();
    p.armory = { reload: 1 };
    p.scrap = 599;
    expect(levelUp(p, 'reload')).toBe(false); // short by 1
    expect(levelUp(p, 'warhead')).toBe(false); // not held
    p.scrap = 7000;
    for (const lv of [2, 3, 4, 5]) {
      expect(levelUp(p, 'reload')).toBe(true);
      expect(p.armory.reload).toBe(lv);
    }
    expect(p.scrap).toBe(0);
    p.scrap = 5000;
    expect(levelUp(p, 'reload')).toBe(false); // maxed
    expect(p.scrap).toBe(5000);
    expect(levelCost('reload', 0)).toBeNull();
    expect(levelCost('reload', 5)).toBeNull();
    expect(levelCost('reload', 3)).toBe(2000);
    // A tool's career: spend on the loadout first.
    const lv: Record<string, number> = { reload: 1, plating: 1 };
    expect(spendScrap(lv, 2500, ['plating', 'reload'])).toBe(100);
    expect(lv).toEqual({ reload: 2, plating: 3 });
  });

  it('a run takes ONE upgrade from each bay: only held cards can be equipped, nothing else rides along', () => {
    const p = fresh();
    p.armory = { warhead: 2, motor: 1, magazine: 1, pointdef: 1, plating: 1 };
    p.equipped = { gun: 'warhead', hull: 'pointdef', supply: null };
    expect(runLoadout(p)).toEqual({ warhead: 2, pointdef: 1 });
    expect(equipArmory(p, 'reload')).toBe(false); // no card for it
    expect(equipArmory(p, 'motor')).toBe(true);
    expect(equipArmory(p, 'magazine')).toBe(true); // Supply now
    expect(runLoadout(p)).toEqual({ motor: 1, magazine: 1, pointdef: 1 });
    expect(equipArmory(p, 'plating', 'gun')).toBe(false); // not in that bay
    expect(equipArmory(p, 'magazine', 'gun')).toBe(false);
    const g = createGame('strait', 1, 1, undefined, runLoadout(p));
    expect(g.stats.rack).toBe(INTERCEPTOR.rack + 1);
    expect(g.stats.blast).toBe(INTERCEPTOR.blast);
    expect(g.stats.pdGap).toBeGreaterThan(0);
    expect(equipArmory(p, null, 'gun')).toBe(true);
    expect(runLoadout(p)).toEqual({ magazine: 1, pointdef: 1 });
  });

  it('an empty or broken save loads as a fresh record', () => {
    const p = loadProgress();
    expect(p.cards).toBe(0);
    expect(p.armory).toEqual({});
    expect(p.equipped).toEqual({ gun: null, hull: null, supply: null });
    expect(p.unlocked).toBe(1);
  });

  it('a save from before the cards has its Armory cleared, once; its maps and bests are kept', () => {
    const store: Record<string, string> = {};
    const ls = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v), removeItem: (k: string) => delete store[k] };
    const prev = (globalThis as { localStorage?: unknown }).localStorage;
    (globalThis as { localStorage?: unknown }).localStorage = ls;
    try {
      const best = { strait: { score: 9000, wave: 10 } };
      // The salvage era (one gun upgrade, a string) and the first card build
      // (no version): both cleared.
      for (const old of [
        { unlocked: 2, best, salvage: 90, earned: 400, armory: { warhead: 3, motor: 1 }, equipped: 'warhead', cleared: ['strait'] },
        { unlocked: 2, best, cards: 2, armory: { warhead: 3, pointdef: 2 }, equipped: { gun: 'warhead', hull: 'pointdef', supply: null }, cleared: ['strait'] },
      ]) {
        store['straitwatch.v3.progress'] = JSON.stringify(old);
        const p = loadProgress();
        expect(p.armory).toEqual({});
        expect(p.equipped).toEqual({ gun: null, hull: null, supply: null });
        expect(p.cards).toBe(0);
        expect(runLoadout(p)).toEqual({});
        expect([p.unlocked, p.best, p.cleared]).toEqual([2, best, ['strait']]);
        expect('salvage' in p).toBe(false);
        expect(JSON.parse(store['straitwatch.v3.progress']).armoryV).toBe(ARMORY_VERSION); // cleared for good
      }
      // A current save keeps its cards and its Scrap.
      store['straitwatch.v3.progress'] = JSON.stringify({ unlocked: 1, best: {}, cards: 1, armory: { reload: 1 }, equipped: { gun: 'reload', hull: null, supply: null }, cleared: [], armoryV: ARMORY_VERSION, economyV: ECONOMY_VERSION, scrap: 420, scrapEarned: 900 });
      const p = loadProgress();
      expect(p.armory).toMatchObject({ reload: 1 });
      expect(runLoadout(p)).toEqual({ reload: 1 });
      expect([p.scrap, p.scrapEarned]).toEqual([420, 900]);
      // Broken Scrap reads as 0.
      store['straitwatch.v3.progress'] = JSON.stringify({ unlocked: 1, best: {}, cards: 0, armory: {}, equipped: {}, cleared: [], armoryV: ARMORY_VERSION, scrap: 'lots' });
      expect(loadProgress().scrap).toBe(0);
    } finally {
      (globalThis as { localStorage?: unknown }).localStorage = prev;
    }
  });

  it('a round 7 save (Armory version 2) keeps every level, starts at 0 Scrap, and Deep Magazine moves to Supply', () => {
    const store: Record<string, string> = {};
    const ls = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v), removeItem: (k: string) => delete store[k] };
    const prev = (globalThis as { localStorage?: unknown }).localStorage;
    (globalThis as { localStorage?: unknown }).localStorage = ls;
    try {
      const best = { strait: { score: 9000, wave: 10 } };
      const armory = { reload: 5, warhead: 2, magazine: 3, repair: 4, stockpile: 5, drops: 1 };
      // The player's usual build: kept exactly.
      store['straitwatch.v3.progress'] = JSON.stringify({ unlocked: 4, best, cards: 20, armory, equipped: { gun: 'reload', hull: 'repair', supply: 'stockpile' }, cleared: ['strait'], armoryV: 2, economyV: ECONOMY_VERSION, open: [], mapsV: 2 });
      let p = loadProgress();
      expect(p.armory).toMatchObject(armory);
      expect(p.equipped).toEqual({ gun: 'reload', hull: 'repair', supply: 'stockpile' });
      expect(runLoadout(p)).toEqual({ reload: 5, repair: 4, stockpile: 5 });
      expect([p.scrap, p.scrapEarned, p.cards, p.unlocked]).toEqual([0, 0, 20, 4]);
      expect(p.best).toEqual(best);
      const saved = JSON.parse(store['straitwatch.v3.progress']);
      expect(saved.armoryV).toBe(ARMORY_VERSION);
      expect(saved.scrap).toBe(0);
      // Deep Magazine equipped in the Gun bay, Supply empty: it moves to
      // Supply, and the Gun bay takes the best gun card held.
      store['straitwatch.v3.progress'] = JSON.stringify({ unlocked: 1, best: {}, cards: 6, armory, equipped: { gun: 'magazine', hull: null, supply: null }, cleared: [], armoryV: 2 });
      p = loadProgress();
      expect(p.equipped).toEqual({ gun: 'reload', hull: null, supply: 'magazine' });
      // ... Supply taken: Supply keeps its own card.
      store['straitwatch.v3.progress'] = JSON.stringify({ unlocked: 1, best: {}, cards: 6, armory, equipped: { gun: 'magazine', hull: null, supply: 'drops' }, cleared: [], armoryV: 2 });
      p = loadProgress();
      expect(p.equipped).toEqual({ gun: 'reload', hull: null, supply: 'drops' });
      // Loads once: a second load is the same.
      expect(loadProgress()).toEqual(p);
    } finally {
      (globalThis as { localStorage?: unknown }).localStorage = prev;
    }
  });

  it('Armor Plating: a share of hits on ships and the carrier glance off, more each level', () => {
    expect(armoryStats({ plating: 1 }).glance).toBeGreaterThan(0);
    expect(armoryStats({ plating: 5 }).glance).toBeLessThan(0.5);
    const hits = (lv: number) => {
      const g = quietGame(1, { plating: lv });
      run(g, 4);
      let taken = 0;
      for (let k = 0; k < 400; k++) {
        g.carrierHp = CARRIER.hp;
        damageCarrier(g, 1, 'guided');
        taken += CARRIER.hp - g.carrierHp;
      }
      return taken / 400;
    };
    expect(hits(0)).toBe(1);
    expect(hits(1)).toBeCloseTo(1 - armoryStats({ plating: 1 }).glance, 1);
    expect(hits(5)).toBeCloseTo(1 - armoryStats({ plating: 5 }).glance, 1);
  });

  it('Point Defense: the carrier shoots a threat near it on its own, free, and leaves one out of reach alone', () => {
    const g = quietGame(1, { pointdef: 1 });
    const c = g.map.carrier;
    const near = addThreat(g, { kind: 'heavy', hp: 99, x: c.x + 150, y: c.y - 150, speed: 0 });
    const far = addThreat(g, { kind: 'heavy', hp: 99, x: c.x + 600, y: c.y - 400, speed: 0 });
    const ammo = g.ammo;
    run(g, 7);
    expect(near.hp).toBeLessThan(99);
    expect(far.hp).toBe(99);
    expect(g.ammo).toBe(ammo);
    const none = quietGame(1);
    const t = addThreat(none, { kind: 'heavy', hp: 99, x: c.x + 150, y: c.y - 150, speed: 0 });
    run(none, 7);
    expect(t.hp).toBe(99);
  });

  it('Damage Control: every damaged hull, ships and carrier, gets a point back every so often', () => {
    const every = armoryStats({ repair: 5 }).repairEvery;
    const g = quietGame(1, { repair: 5 });
    run(g, 4); // ships on the water
    const [a, b] = g.ships;
    a.hp = 1;
    b.hp = 2;
    g.carrierHp = CARRIER.hp - 2;
    run(g, every - 0.3);
    expect(a.hp).toBe(1); // not yet
    run(g, 0.5);
    expect([a.hp, b.hp, g.carrierHp]).toEqual([2, 3, CARRIER.hp - 1]);
    run(g, every + 0.2);
    expect([a.hp, b.hp, g.carrierHp]).toEqual([3, 3, CARRIER.hp]); // never past full
  });

  it('Long Loads and Supply Lines: a pickup stays loaded longer; weapons drop on a shorter clock', () => {
    const g = quietGame(1, { longload: 5 });
    g.levels.flak = 1;
    g.slots = ['flak'];
    g.pickups.push({ id: 960, kind: 'weapon', weapon: 'flak', x: 600, y: 300, age: 0 });
    tap(g, 600, 300, 20);
    expect(g.weapon?.t).toBe(WEAPON.time + 20);
    const s = armoryStats({ drops: 5 });
    expect(s.dropPity).toBeLessThan(WEAPON.pity);
    expect(s.dropShare).toBeGreaterThan(WEAPON.share);
  });

  it('Stockpile: power-ups drop more often and the timed ones last longer', () => {
    const top = armoryStats({ stockpile: ARMORY_MAX });
    expect(top.powerShare).toBeGreaterThan(1);
    const g = quietGame(1, { stockpile: ARMORY_MAX });
    g.pickups.push({ id: 961, kind: 'shield', x: 600, y: 300, age: 0 });
    tap(g, 600, 300, 20);
    expect(g.shieldT).toBeCloseTo(PICKUPS.shieldTime * top.powerTime);
  });
});

// ---------------------------------------------------------------------------

describe('the draft deals weapons', () => {
  it('three different weapons after a wave; no V2 cards, no main-gun upgrades', () => {
    const g = createGame('strait', 3);
    for (let i = 0; i < 60 * 300 && g.phase === 'wave'; i++) {
      for (const th of g.threats) th.dead = true;
      step(g, DT);
    }
    expect(g.phase).toBe('draft');
    expect(new Set(g.offer).size).toBe(3);
    for (const id of g.offer) expect(ABILITY_ORDER).toContain(id);
  });

  it('drafting a weapon puts it in the drop pool; nothing is loaded until its pickup is tapped', () => {
    const g = quietGame();
    g.phase = 'draft';
    g.offer = ['flak', 'airstrike', 'railgun'];
    pickUpgrade(g, 'flak');
    expect(g.levels.flak).toBe(1);
    expect(g.slots).toEqual(['flak']);
    expect(g.weapon).toBeNull();
    g.phase = 'draft';
    g.offer = ['flak', 'airstrike', 'railgun'];
    pickUpgrade(g, 'flak');
    expect(g.levels.flak).toBe(2);
    expect(g.slots).toEqual(['flak']);
  });

  it('holds three; a fourth needs a swap that gives one up; level 3 is the evolution', () => {
    const g = quietGame();
    g.levels = { flak: 1, airstrike: 1, railgun: 3 };
    g.slots = ['flak', 'airstrike', 'railgun'];
    g.phase = 'draft';
    g.offer = ['tesla', 'flak', 'thermo'];
    pickUpgrade(g, 'tesla');
    expect(g.levels.tesla).toBeUndefined();
    g.phase = 'draft';
    g.offer = ['tesla', 'flak', 'thermo'];
    pickUpgrade(g, 'tesla', 'airstrike');
    expect(Object.keys(g.levels).sort()).toEqual(['flak', 'railgun', 'tesla']);
    expect(g.slots).toEqual(['flak', 'tesla', 'railgun']);
    expect(MAX_SLOTS).toBe(3);
    expect(abilityName('railgun', 3)).toBe(ABILITIES.railgun.evolved);
    expect(abilityName('railgun', 2)).toBe(ABILITIES.railgun.name);
  });

  it('loadout slots are stable: a new weapon takes the next slot, a swap takes the replaced one\'s', () => {
    const g = quietGame();
    const take = (id: 'seeker' | 'flak' | 'thermo' | 'airstrike', replace?: 'flak') => {
      g.phase = 'draft';
      g.offer = [id, 'tesla', 'well'];
      pickUpgrade(g, id, replace);
    };
    take('seeker');
    take('flak');
    take('thermo');
    expect(g.slots).toEqual(['seeker', 'flak', 'thermo']);
    take('airstrike', 'flak');
    expect(g.slots).toEqual(['seeker', 'airstrike', 'thermo']);
  });

  it('every weapon has three levels, an evolved name, and says how a tap fires it', () => {
    for (const id of ABILITY_ORDER) {
      const a = ABILITIES[id];
      expect(a.levels).toHaveLength(ABILITY_MAX);
      // No "EVOLVES:" on the line: the card's badge and new name say it.
      expect(a.levels.every((t) => !/EVOLVES/i.test(t))).toBe(true);
      expect(a.evolved).not.toBe(a.name);
      expect(a.how.length).toBeGreaterThan(5);
    }
  });

  it('EMP and Strike are not power-ups, and a weapon pickup is not one of the power-up rolls', () => {
    expect(PICKUP_KINDS).not.toContain('emp');
    expect(PICKUP_KINDS).not.toContain('strike');
    expect(PICKUP_KINDS).not.toContain('weapon');
  });
});

// ---------------------------------------------------------------------------

describe('weapons drop as pickups and load the gun', () => {
  /** Play a wave with the bot, noting every pickup that appears. */
  function watchPickups(g: Game, seconds: number): { all: Pickup[]; twoAtOnce: boolean } {
    const bot = new Bot(SKILLS.sharp, 5);
    const seen = new Map<number, Pickup>();
    let twoAtOnce = false;
    for (let i = 0; i < seconds * 30 && g.phase === 'wave'; i++) {
      bot.act(g);
      step(g, 1 / 30);
      for (const p of g.pickups) seen.set(p.id, { ...p });
      if (g.pickups.filter((p) => p.kind === 'weapon').length > 1) twoAtOnce = true;
    }
    return { all: [...seen.values()], twoAtOnce };
  }

  it('with no weapon held, none ever drops', () => {
    const { all } = watchPickups(createGame('strait', 4), 120);
    expect(all.length).toBeGreaterThan(0);
    expect(all.some((p) => p.kind === 'weapon')).toBe(false);
  });

  it('with weapons held, they drop alongside the power-ups: always one you hold, one at a time', () => {
    const g = createGame('strait', 4, 4);
    expect(g.slots.length).toBeGreaterThan(0);
    const { all, twoAtOnce } = watchPickups(g, 120);
    const weapons = all.filter((p) => p.kind === 'weapon');
    expect(weapons.length).toBeGreaterThan(0);
    expect(all.length).toBeGreaterThan(weapons.length);
    for (const p of weapons) expect(g.slots).toContain(p.weapon);
    expect(twoAtOnce).toBe(false);
    expect(Object.values(g.uses).reduce((a, b) => a + (b ?? 0), 0)).toBeGreaterThan(0);
  });

  it(`tapping one loads the gun for ${WEAPON.time} s, then it is the plain gun again`, () => {
    const g = quietGame();
    g.levels.railgun = 2;
    g.slots = ['railgun'];
    g.pickups.push({ id: 900, kind: 'weapon', weapon: 'railgun', x: 600, y: 300, age: 0 });
    expect(tap(g, 600, 300, 20)).toBe('pickup');
    expect(g.weapon).toMatchObject({ id: 'railgun', level: 2, t: WEAPON.time });
    expect(g.events).toContainEqual({ kind: 'weapon', id: 'railgun', level: 2 });
    expect(g.uses.railgun).toBe(1);
    run(g, WEAPON.time - 0.5);
    expect(g.weapon?.id).toBe('railgun');
    run(g, 1);
    expect(g.weapon).toBeNull();
  });

  it('the same weapon again restarts its clock; another one takes over; a swapped-out one loads nothing', () => {
    const g = quietGame();
    g.levels = { railgun: 1, aegis: 2 };
    g.slots = ['railgun', 'aegis'];
    g.weapon = { id: 'railgun', level: 1, t: 3 };
    g.pickups.push({ id: 901, kind: 'weapon', weapon: 'railgun', x: 600, y: 300, age: 0 });
    tap(g, 600, 300, 20);
    expect(g.weapon!.t).toBe(WEAPON.time);
    g.pickups.push({ id: 902, kind: 'weapon', weapon: 'aegis', x: 600, y: 300, age: 0 });
    tap(g, 600, 300, 20);
    expect(g.weapon).toMatchObject({ id: 'aegis', level: 2, t: WEAPON.time });
    g.pickups.push({ id: 903, kind: 'weapon', weapon: 'tesla', x: 600, y: 300, age: 0 });
    tap(g, 600, 300, 20);
    expect(g.weapon!.id).toBe('aegis');
  });

  it('a weapon dropped at the edge of the screen lands far enough in for its name to show', () => {
    for (const [x, y] of [[10, 30], [1590, 30], [10, 890], [1590, 890]]) {
      const g = quietGame();
      g.levels.flak = 1;
      g.slots = ['flak'];
      g.weaponDropT = 999; // due: the next kill drops a weapon
      g.rng.drops.chance = () => false; // and not a power-up
      const th = addThreat(g, { x, y, speed: 0 });
      tap(g, th.x, th.y, 30);
      run(g, 3);
      const p = g.pickups.find((o) => o.kind === 'weapon')!;
      expect(p, `${x},${y}`).toBeDefined();
      expect(p.x).toBeGreaterThanOrEqual(90);
      expect(p.x).toBeLessThanOrEqual(1510);
      expect(p.y).toBeLessThanOrEqual(800);
    }
  });

  it(`a weapon pickup floats ${WEAPON.life} s (longer than a power-up) before it is gone`, () => {
    const g = quietGame();
    g.pickups.push({ id: 904, kind: 'weapon', weapon: 'aegis', x: 600, y: 300, age: 0 });
    g.pickups.push({ id: 905, kind: 'ammo', x: 900, y: 300, age: 0 });
    run(g, PICKUPS.life + 0.1);
    expect(g.pickups.map((p) => p.id)).toEqual([904]);
    run(g, WEAPON.life - PICKUPS.life);
    expect(g.pickups).toHaveLength(0);
  });

  it('every weapon shot spends its rounds (Air Strike two a jet): too few is a dry click; Overdrive is free', () => {
    // Fire Control spends its rounds when the salvo goes, not on the mark
    // (weapons.test.ts checks that).
    // (Round 11: the Laser Cutter fires nothing on a tap; its swipe's round
    // is in weapons.test.ts.)
    for (const id of ABILITY_ORDER.filter((o) => o !== 'cutter')) {
      const g = quietGame();
      load(g, id, 1);
      // Tough enough to outlive a shot.
      const th = addThreat(g, { kind: 'heavy', hp: 99, x: 800, y: 300, speed: 0 });
      const cost = id === 'airstrike' ? AB.airstrike.cost : 1;
      const before = g.ammo;
      expect(tap(g, th.x, th.y, 30), id).toBe('fire');
      expect(g.ammo, id).toBe(before - cost);
      g.ammo = cost - 1;
      expect(tap(g, th.x, th.y, 30), id).toBe('dry');
      g.overdriveT = 2;
      expect(tap(g, th.x, th.y, 30), id).toBe('fire');
      expect(g.ammo, id).toBe(cost - 1);
    }
  });

  it('the plain gun, loaded with nothing, is unchanged: a tap on empty water fires nothing', () => {
    const g = quietGame();
    expect(tap(g, 500, 300, 20)).toBe('empty');
    expect(g.ammo).toBe(g.stats.rack);
  });
});

// ---------------------------------------------------------------------------

describe('what each weapon does with a tap', () => {
  it('Flak Cannon: the shell leaves a cloud that hits everything flying through it; Flak Curtain hangs longer', () => {
    const g = quietGame();
    load(g, 'flak', 1);
    expect(tap(g, 700, 300, 20)).toBe('fire');
    run(g, 1.2);
    const cloud = g.fields.find((f) => f.kind === 'flak')!;
    expect(cloud.hw).toBe(AB.flak.radius[0]);
    expect(cloud.life).toBe(AB.flak.time[0]);
    const inside = addThreat(g, { kind: 'guided', hp: 2, x: cloud.x1 + 20, y: cloud.y1, speed: 0 });
    const outside = addThreat(g, { x: cloud.x1 + AB.flak.radius[0] + 60, y: cloud.y1, speed: 0 });
    run(g, AB.flak.tick * 2 + 0.05);
    expect(inside.dead).toBe(true);
    expect(outside.dead).toBe(false);
    expect(AB.flak.time[2]).toBeGreaterThan(AB.flak.time[1]);
  });

  it('Seeker Pod: one round sends seekers to the threats nearest the tap; Swarm Pod seekers find a new target', () => {
    const g = quietGame();
    load(g, 'seeker', 1);
    const near = [addThreat(g, { x: 700, y: 300, speed: 0 }), addThreat(g, { x: 760, y: 300, speed: 0 }), addThreat(g, { x: 700, y: 360, speed: 0 })];
    const far = addThreat(g, { x: 1500, y: 100, speed: 0 });
    const ammo = g.ammo;
    expect(tap(g, 710, 310, 20)).toBe('fire');
    expect(g.ammo).toBe(ammo - 1);
    const seekers = g.interceptors.filter((i) => i.src === 'seeker');
    expect(seekers).toHaveLength(AB.seeker.missiles[0]);
    // Round 8: a seeker hits for a third of a shot, so the three go together
    // at the nearest drone, and bring it down.
    expect(seekers.every((i) => Math.abs((i.dmg ?? 0) - 1 / 3) < 1e-9)).toBe(true);
    expect(new Set(seekers.map((i) => i.target))).toEqual(new Set([near[0].id]));
    run(g, 2);
    expect(near[0].dead).toBe(true);
    expect(near[1].dead || near[2].dead).toBe(false);
    expect(far.dead).toBe(false);
    // The next tap's seekers go to the next nearest.
    expect(tap(g, 710, 310, 20)).toBe('fire');
    run(g, 2);
    expect(near.filter((t) => t.dead)).toHaveLength(2);
    // A 2-hit guided missile takes six seekers: Swarm Pod's five leave it at a third.
    const g3 = quietGame();
    load(g3, 'seeker', 3);
    const m = addThreat(g3, { kind: 'guided', hp: 2, x: 700, y: 300, speed: 0 });
    tap(g3, 700, 300, 20);
    run(g3, 2);
    expect(m.dead).toBe(false);
    expect(m.hp).toBeCloseTo(1 / 3);
    // Nothing within reach: nothing fires, no round spent.
    const g0 = quietGame();
    load(g0, 'seeker', 1);
    expect(tap(g0, 300, 300, 20)).toBe('empty');
    expect(g0.ammo).toBe(g0.stats.rack);
    // Swarm Pod: a seeker whose target died goes for another.
    const g2 = quietGame();
    load(g2, 'seeker', 3);
    const only = addThreat(g2, { x: 700, y: 300, speed: 0 });
    const other = addThreat(g2, { x: 1200, y: 200, speed: 0 });
    tap(g2, only.x, only.y, 20);
    only.dead = true;
    run(g2, 2.5);
    expect(other.dead).toBe(true); // 5 seekers, a third each: enough for a drone
  });

  it('Aegis Launchers: while loaded every ship fires its own interceptor at a threat closing on it, new ships too; gone with the weapon', () => {
    const g = quietGame();
    const ship = handShip(g, 77, 900, 600, 0);
    g.ships.push(ship);
    g.levels.aegis = 1;
    g.slots = ['aegis'];
    g.pickups.push({ id: 905, kind: 'weapon', weapon: 'aegis', x: 600, y: 300, age: 0 });
    tap(g, 600, 300, 20);
    step(g, DT);
    expect(ship.aegis?.ammo).toBe(AB.aegis.missiles[0]);
    // A missile out of reach, or after another hull: the ship holds fire.
    g.ships.push(handShip(g, 99, 100, 600, 2));
    addThreat(g, { kind: 'guided', hp: 2, x: ship.x, y: ship.y - AB.aegis.reach[0] - 60, target: 77, speed: 0 });
    addThreat(g, { kind: 'guided', hp: 2, x: ship.x + 100, y: ship.y - 100, target: 99, speed: 0 });
    step(g, DT);
    expect(ship.aegis?.ammo).toBe(1);
    // A drone (one hit) closing on it: one interceptor goes, at no cost to the rack.
    const ammo = g.ammo;
    const d = addThreat(g, { x: ship.x + 60, y: ship.y - 120, target: 77, speed: 0 });
    step(g, DT);
    expect(ship.aegis?.ammo).toBe(0);
    expect(g.ammo).toBe(ammo);
    run(g, 1);
    expect(d.dead).toBe(true);
    // Spent at level 1: it doesn't come back.
    run(g, 5);
    expect(ship.aegis?.ammo).toBe(0);
    // A ship that sails in while it is loaded is armed too.
    const late = handShip(g, 78, 400, 600, 1);
    g.ships.push(late);
    step(g, DT);
    expect(late.aegis?.ammo).toBe(AB.aegis.missiles[0]);
    // When the weapon goes, so do the launchers.
    run(g, WEAPON.time);
    expect(g.weapon).toBeNull();
    expect(g.ships.every((s) => !s.aegis)).toBe(true);
    // The gun fires plain shots meanwhile (the tap isn't the launcher).
    const g1 = quietGame();
    load(g1, 'aegis', 1);
    const t = addThreat(g1, { x: 700, y: 300, speed: 0 });
    expect(tap(g1, t.x, t.y, 20)).toBe('fire');
    expect(g1.interceptors.some((i) => i.target === t.id && i.src === 'gun')).toBe(true);
  });

  it('Bastion: two a ship that reload, and the carrier fires its own', () => {
    const g = quietGame();
    const ship = handShip(g, 79, 900, 600, 0);
    g.ships.push(ship);
    load(g, 'aegis', 3);
    step(g, DT);
    expect(ship.aegis?.ammo).toBe(AB.aegis.missiles[2]);
    expect(g.carrierAegis?.ammo).toBe(AB.aegis.carrier);
    for (let k = 0; k < 2; k++) addThreat(g, { x: ship.x + 50 + k * 40, y: ship.y - 100, target: 79, speed: 0 });
    step(g, DT); // one launch a step
    step(g, DT);
    expect(ship.aegis?.ammo).toBe(0);
    run(g, AB.aegis.reload + 0.1);
    expect(ship.aegis?.ammo).toBe(1);
    const c = g.map.carrier;
    addThreat(g, { x: c.x + 80, y: c.y - 120, target: CARRIER_TARGET, speed: 0 });
    step(g, DT);
    expect(g.carrierAegis?.ammo).toBe(AB.aegis.carrier - 1);
  });

  it('Air Strike costs two rounds a jet', () => {
    const g = quietGame();
    load(g, 'airstrike', 1);
    g.ammo = 3;
    expect(tap(g, 400, 300, 20)).toBe('fire');
    expect(g.ammo).toBe(1);
    expect(tap(g, 400, 300, 20)).toBe('dry');
    expect(g.allies).toHaveLength(1);
  });

  it('Shrapnel Shell: the burst throws its fragments out in every direction, at once, each stopping at its first hit', () => {
    const g = quietGame();
    load(g, 'shrapnel', 1);
    // A ring of drones round the burst, inside the fragments' reach, and a
    // ring well outside it.
    const near = Array.from({ length: 24 }, (_, i) => addThreat(g, { x: 700 + Math.cos((i / 24) * Math.PI * 2) * 150, y: 300 + Math.sin((i / 24) * Math.PI * 2) * 150, speed: 0 }));
    const far = Array.from({ length: 12 }, (_, i) => addThreat(g, { x: 700 + Math.cos((i / 12) * Math.PI * 2) * (AB.shrapnel.range[0] + 60), y: 300 + Math.sin((i / 12) * Math.PI * 2) * (AB.shrapnel.range[0] + 60), speed: 0 }));
    expect(tap(g, 700, 300, 20)).toBe('fire');
    run(g, 1.5);
    const killed = near.filter((t) => t.dead).length;
    expect(killed).toBeGreaterThanOrEqual(4);
    expect(killed).toBeLessThanOrEqual(AB.shrapnel.frags[0]);
    expect(far.every((t) => !t.dead)).toBe(true);
  });

  it('Scattergun: a short cone of pellets toward the tap; out of reach is safe; Dragon\'s Breath pierces', () => {
    const g = quietGame();
    load(g, 'scatter', 1);
    const c = g.map.carrier;
    const inReach = addThreat(g, { kind: 'guided', hp: 2, x: c.x, y: c.y - 300, speed: 0 });
    const behind = addThreat(g, { x: c.x, y: c.y - 330, speed: 0 });
    const tooFar = addThreat(g, { x: c.x + 5, y: c.y - AB.scatter.range[0] - 80, speed: 0 });
    const ammo = g.ammo;
    expect(tap(g, inReach.x, inReach.y, 20)).toBe('fire');
    expect(g.ammo).toBe(ammo - 1);
    // At this range several of the cone's middle pellets hit the missile.
    expect(inReach.dead).toBe(true);
    expect(tooFar.dead).toBe(false);
    void behind;
    const g2 = quietGame();
    load(g2, 'scatter', 3);
    const a = addThreat(g2, { kind: 'heavy', hp: 99, x: c.x, y: c.y - 200, speed: 0 });
    const b = addThreat(g2, { x: c.x, y: c.y - 350, speed: 0 });
    tap(g2, c.x, c.y - 200, 20);
    expect(a.hp).toBeLessThan(99);
    expect(b.dead).toBe(true);
  });

  it('Thermobaric Shell: one huge blast hits everything in it, nothing past it; Daisy Cutter hits for 3', () => {
    const g = quietGame();
    load(g, 'thermo', 1);
    const r = AB.thermo.radius[0];
    const inside = [0, 1, 2, 3].map((i) => addThreat(g, { x: 700 + Math.cos(i * 1.6) * (r - 15), y: 300 + Math.sin(i * 1.6) * (r - 15), speed: 0 }));
    const outside = addThreat(g, { x: 700 + r + 40, y: 300, speed: 0 });
    tap(g, 700, 300, 20);
    run(g, 1.5);
    expect(inside.every((t) => t.dead)).toBe(true);
    expect(outside.dead).toBe(false);
    const g2 = quietGame();
    load(g2, 'thermo', 3);
    const heavy = addThreat(g2, { kind: 'heavy', hp: 8, x: 700 + AB.thermo.radius[2] - 20, y: 300, speed: 0 });
    tap(g2, 700, 300, 20);
    run(g2, 1.5);
    expect(heavy.hp).toBe(8 - AB.thermo.damage[2]);
  });

  it('Boomerang: a blade out to the tap and back, cutting on both passes, then caught; Twin Blades throws two', () => {
    const g = quietGame();
    load(g, 'boomerang', 1);
    const c = g.map.carrier;
    const tough = addThreat(g, { kind: 'guided', hp: 2, x: c.x, y: c.y - 250, speed: 0 });
    const ammo = g.ammo;
    expect(tap(g, c.x, c.y - 400, 20)).toBe('fire');
    expect(g.ammo).toBe(ammo - 1);
    expect(g.blades).toHaveLength(1);
    run(g, 0.3);
    expect(tough.hp).toBe(1); // cut on the way out
    run(g, 1.2);
    expect(tough.dead).toBe(true); // and again on the way back
    expect(g.blades).toHaveLength(0); // caught
    const g2 = quietGame();
    load(g2, 'boomerang', 3);
    tap(g2, 700, 200, 20);
    expect(g2.blades).toHaveLength(2);
  });

  it('Frigate Escort: frigates sail in, fire on their own while it lasts, then sail off; Battle Group brings three', () => {
    const g = quietGame();
    g.levels.frigate = 1;
    g.slots = ['frigate'];
    g.pickups.push({ id: 950, kind: 'weapon', weapon: 'frigate', x: 600, y: 300, age: 0 });
    tap(g, 600, 300, 20);
    expect(g.escorts).toHaveLength(AB.frigate.ships[0]);
    run(g, 6); // on station
    const e = g.escorts[0];
    const th = addThreat(g, { kind: 'heavy', hp: 99, x: e.x + 100, y: e.y - 150, speed: 0 });
    const ammo = g.ammo;
    run(g, 2);
    expect(th.hp).toBeLessThan(99); // shot by the frigates
    expect(g.ammo).toBe(ammo); // at no cost to the rack
    th.dead = true;
    run(g, WEAPON.time); // the weapon runs out: they sail off
    expect(g.weapon).toBeNull();
    run(g, 8);
    expect(g.escorts).toHaveLength(0);
    const g3 = quietGame();
    g3.levels.frigate = 3;
    g3.slots = ['frigate'];
    g3.pickups.push({ id: 951, kind: 'weapon', weapon: 'frigate', x: 600, y: 300, age: 0 });
    tap(g3, 600, 300, 20);
    expect(g3.escorts).toHaveLength(3);
  });

  it('Battle Group: three frigates sail in, hold station and sail off without one running over another', () => {
    for (const map of MAP_ORDER) {
      const g = createGame(map, 1);
      g.queue = [{ at: 1e9, kind: 'drone', base: 0 }];
      g.raiderQueue = [];
      g.levels.frigate = 3;
      g.slots = ['frigate'];
      g.pickups.push({ id: 953, kind: 'weapon', weapon: 'frigate', x: 600, y: 300, age: 0 });
      tap(g, 600, 300, 20);
      expect(g.escorts).toHaveLength(3);
      // Measured along the lane they sail (map visual-check round: they
      // follow its bends), between frigates on the same line of it.
      let closest = Infinity;
      // (A frigate sails off along the rest of the lane: the Delta's, three
      // times the usual length, takes it longer: log v69.)
      const sailOff = Math.max(0, laneLength(g.map.channels[0]) - 1700) / AB.frigate.speed;
      for (let t = 0; t < WEAPON.time + 10 + sailOff; t += 0.1) {
        run(g, 0.1);
        for (const a of g.escorts)
          for (const b of g.escorts) if (a !== b && a.lane === b.lane && Math.abs(a.lat - b.lat) < 40) closest = Math.min(closest, Math.abs(a.d - b.d));
      }
      expect(g.escorts).toHaveLength(0);
      expect(closest).toBeGreaterThan(175); // a hull (152) and a gap
    }
  });

  it('Frigate Escort: the frigates open fire as soon as they are on screen, before reaching station', () => {
    const g = quietGame();
    g.levels.frigate = 1;
    g.slots = ['frigate'];
    g.pickups.push({ id: 952, kind: 'weapon', weapon: 'frigate', x: 600, y: 300, age: 0 });
    tap(g, 600, 300, 20);
    run(g, 1.5);
    const far = g.escorts.reduce((a, b) => (b.sx > a.sx ? b : a));
    expect(far.x).toBeGreaterThan(20);
    expect(far.sx - far.x).toBeGreaterThan(200); // still sailing in
    const th = addThreat(g, { kind: 'heavy', hp: 99, x: far.x + 120, y: far.y, speed: 0 });
    run(g, 1);
    expect(th.hp).toBeLessThan(99);
  });

  it('Gravity Well: the vortex drags drones and missiles in, then implodes on them; ballistics fly on', () => {
    const g = quietGame();
    load(g, 'well', 1);
    expect(tap(g, 700, 300, 20)).toBe('fire');
    run(g, 1.1);
    const well = g.fields.find((f) => f.kind === 'well')!;
    expect(well.hw).toBe(AB.well.radius[0]);
    const d = addThreat(g, { x: well.x1 + 150, y: well.y1, speed: 70, heading: 0 });
    const m = addThreat(g, { kind: 'guided', hp: 1, x: well.x1, y: well.y1 - 140, speed: 150, heading: -Math.PI / 2 });
    run(g, AB.well.time[0]);
    expect(d.dead).toBe(true);
    expect(m.dead).toBe(true);
  });

  it('Air Strike: a jet flies the tapped row in from the nearer edge, hitting what is under it', () => {
    const g = quietGame();
    load(g, 'airstrike', 1);
    const th = addThreat(g, { kind: 'strafer', hp: 3, x: 1300, y: 250, speed: 0, side: -1 });
    const other = addThreat(g, { x: 1000, y: 250 + AB.airstrike.band[0] - 10, speed: 0 });
    const clear = addThreat(g, { x: 1000, y: 600, speed: 0 });
    expect(tap(g, th.x, th.y, 30)).toBe('fire');
    expect(g.allies[0].dx).toBe(-1);
    run(g, 1.5);
    expect(th.hp).toBe(3 - AB.airstrike.damage[0]);
    expect(other.dead).toBe(true);
    expect(clear.dead).toBe(false);
    // A tap on open water calls one too (its rounds spent).
    const ammo = g.ammo;
    expect(tap(g, 200, 700, 20)).toBe('fire');
    expect(g.ammo).toBe(ammo - AB.airstrike.cost);
  });

  it('Carpet Strike: the row burns, and a truck under the jet is destroyed, rounds and all', () => {
    const g = createGame('island', 2);
    g.queue = [{ at: 1e9, kind: 'drone', base: 0 }];
    const road = g.map.roads.runners[1];
    g.raiderQueue = [{ at: g.waveT, kind: 'runner', path: road, units: [{ kind: 'ballistic', size: 1 }, { kind: 'ballistic', size: 1 }] }];
    run(g, 1.2);
    const truck = g.raiders[0];
    expect(truck.dist).toBeGreaterThan(0);
    load(g, 'airstrike', 3);
    expect(tap(g, truck.x < 800 ? 40 : 1560, truck.y, 20)).toBe('fire');
    run(g, 2);
    expect(g.raiders).toHaveLength(0);
    expect(g.origins.truck).toBe(0);
    expect(g.events.some((e) => e.kind === 'bigKill' && e.label === 'TRUCK DESTROYED')).toBe(true);
  });

  it('Carpet Strike: napalm canisters tumble down behind the jet and burst into fire, burning the whole row a beat behind it', () => {
    const g = quietGame();
    load(g, 'airstrike', 3);
    const y = 300;
    expect(tap(g, 40, y, 20)).toBe('fire');
    expect(g.fields.filter((f) => f.kind === 'burn')).toHaveLength(0); // nothing burns yet
    run(g, 0.3);
    expect(g.bombs.length).toBeGreaterThan(0); // canisters falling
    const jet = g.allies[0];
    const burning = g.fields.filter((f) => f.kind === 'burn');
    // What burns is behind the jet, never ahead of it.
    expect(burning.every((f) => f.x2 <= jet.x)).toBe(true);
    run(g, 1.2);
    const row = g.fields.filter((f) => f.kind === 'burn').sort((a, b) => a.x1 - b.x1);
    expect(row[0].x1).toBeLessThan(0.01); // from the screen edge
    expect(row[row.length - 1].x2).toBeGreaterThanOrEqual(VIEW.width - AB.airstrike.dropGap);
    for (let i = 1; i < row.length; i++) expect(row[i].x1).toBeCloseTo(row[i - 1].x2, 0); // edge to edge
    // A mine on the row, past the jet's pass, still burns; a drone flying
    // over it does not (log v86: napalm burns the ground and the water only).
    const d = addThreat(g, { kind: 'mine', x: 800, y, speed: 0, hp: 1 });
    const fly = addThreat(g, { x: 700, y, speed: 0, hp: 1 });
    run(g, 0.6);
    expect(d.dead).toBe(true);
    expect(fly.dead).toBe(false);
    // A plain Air Strike drops nothing.
    const g1 = quietGame();
    load(g1, 'airstrike', 2);
    tap(g1, 40, y, 20);
    run(g1, 1.2);
    expect(g1.bombs).toHaveLength(0);
    expect(g1.fields.filter((f) => f.kind === 'burn')).toHaveLength(0);
  });

  it('Railgun: each tap is a beam through everything in line; Mass Driver hits four times as hard', () => {
    const g = quietGame();
    load(g, 'railgun', 1);
    const c = g.map.carrier;
    const near = addThreat(g, { kind: 'guided', hp: 2, x: c.x, y: c.y - 200, speed: 0 });
    const farther = addThreat(g, { kind: 'guided', hp: 2, x: c.x, y: c.y - 400, speed: 0 });
    const aside = addThreat(g, { kind: 'guided', hp: 2, x: c.x + 300, y: c.y - 300, speed: 0 });
    tap(g, c.x, c.y - 300, 20);
    expect([near.hp, farther.hp, aside.hp]).toEqual([2 - AB.railgun.damage[0], 2 - AB.railgun.damage[0], 2]);
    const g2 = quietGame();
    load(g2, 'railgun', 3);
    const heavy = addThreat(g2, { kind: 'heavy', hp: 8, x: c.x, y: c.y - 300, speed: 0 });
    tap(g2, heavy.x, heavy.y, 30);
    tap(g2, heavy.x, heavy.y, 30);
    expect(heavy.dead).toBe(true);
  });

  it('Tesla Arc: a hit arcs to threats nearby; Storm Coil adds a free second shot', () => {
    const g = quietGame();
    load(g, 'tesla', 1);
    const t0 = addThreat(g, { x: 800, y: 300, speed: 0 });
    const t1 = addThreat(g, { x: 880, y: 300, speed: 0, hp: 2 });
    const t2 = addThreat(g, { x: 720, y: 300, speed: 0, hp: 2 });
    tap(g, t0.x, t0.y, 20);
    run(g, 2);
    expect(t0.dead).toBe(true);
    expect([t1.hp, t2.hp]).toEqual([1, 1]);
    const g2 = quietGame();
    load(g2, 'tesla', 3);
    const a = addThreat(g2, { x: 800, y: 300, speed: 0 });
    addThreat(g2, { x: 950, y: 300, speed: 0 });
    const ammo = g2.ammo;
    tap(g2, a.x, a.y, 20);
    expect(g2.interceptors).toHaveLength(2);
    expect(g2.ammo).toBe(ammo - 1);
  });

  it('a shell fired as the clock runs out still bursts as that weapon', () => {
    const g = quietGame();
    load(g, 'flak', 1);
    g.weapon!.t = 0.05;
    const a = addThreat(g, { x: 700, y: 200, speed: 0 });
    const b = addThreat(g, { x: 740, y: 200, speed: 0 });
    tap(g, a.x, a.y, 20);
    run(g, 0.2);
    expect(g.weapon).toBeNull();
    run(g, 2);
    expect(b.dead).toBe(true);
  });
});

// ---------------------------------------------------------------------------

describe('logs, bots and the curve', () => {
  it('a watched run with weapons replays exactly, armory included', () => {
    const { game, log } = playMimic('strait', 11, { armory: { warhead: 2, reload: 1 } });
    expect(log.game).toBe('v3');
    expect(log.armory).toEqual({ warhead: 2, reload: 1 });
    expect(Object.keys(game.uses).length).toBeGreaterThan(0);
    const again = replay(log);
    expect(again.steps).toBe(game.steps);
    expect(again.score).toBe(game.score);
    expect(again.lost).toBe(game.lost);
    expect(again.uses).toEqual(game.uses);
  });

  it('a run with all three bays (Armor Plating\'s glancing hits included) replays exactly', () => {
    const armory = { warhead: 2, plating: 3, stockpile: 2 };
    const { game, log } = playMimic('gauntlet', 12, { armory });
    expect(log.armory).toEqual(armory);
    expect(game.wave).toBeGreaterThan(1);
    const again = replay(log);
    expect(again.steps).toBe(game.steps);
    expect(again.score).toBe(game.score);
    expect(again.levels).toEqual(game.levels);
    expect(again.carrierHp).toBe(game.carrierHp);
  });

  it('Free Play: the run holds the weapons set up, drops them often if asked, and its log replays exactly', () => {
    const freePlay = { weapons: [{ id: 'frigate' as const, level: 3 }, { id: 'thermo' as const, level: 2 }], frequentDrops: true };
    const g = createGame('strait', 9, 7, undefined, { plating: 2 });
    applyFreePlay(g, freePlay);
    expect(g.wave).toBe(7);
    expect(g.slots).toEqual(['frigate', 'thermo']);
    expect(g.levels).toEqual({ frigate: 3, thermo: 2 });
    expect(g.stats.dropPity).toBe(FREE_PLAY_DROPS.pity);
    expect(g.stats.dropShare).toBeCloseTo(WEAPON.share * FREE_PLAY_DROPS.share);
    const { game, log } = playMimic('strait', 9, { firstWave: 7, armory: { plating: 2 }, freePlay });
    expect(log.freePlay).toEqual(freePlay);
    expect(game.uses.frigate ?? 0).toBeGreaterThan(0);
    const again = replay(log);
    expect(again.steps).toBe(game.steps);
    expect(again.score).toBe(game.score);
    expect(again.uses).toEqual(game.uses);
  });

  it('weapons and the Armory each make a bot stronger than the bare gun', () => {
    const seeds = [21, 22, 23, 24];
    // A run that clears the map counts 11, however far into the boss rounds
    // it then got (log v105: a bare-gun run that survived wave 10 and fell in
    // a boss round counted 13, more than a clear).
    const waves = (o: { abilities: boolean; armory: number }) =>
      seeds.reduce((s, seed) => {
        const r = runBot('gauntlet', seed, { ...SKILLS.average, noAbilities: !o.abilities }, { armory: Object.fromEntries(ARMORY_ORDER.map((id) => [id, o.armory])) });
        return s + (r.won ? 11 : Math.min(11, r.wave));
      }, 0);
    const bare = waves({ abilities: false, armory: 0 });
    expect(waves({ abilities: true, armory: 0 })).toBeGreaterThan(bare);
    expect(waves({ abilities: false, armory: ARMORY_MAX })).toBeGreaterThan(bare);
  });

  it('the carrier and hulls are fixed (no Armored Hulls in V3)', () => {
    const g = createGame('strait', 1);
    expect(g.carrierHp).toBe(CARRIER.hp);
    run(g, 10);
    for (const s of g.ships) expect(s.hp).toBeLessThanOrEqual(SHIP.hp);
  });
});

// ---------------------------------------------------------------------------
// V2 rounds 13–14, ported one to one (V3 forked from V2 just before them).

describe('V2 round 13 in V3: a fresh start each wave, strikes, roads, the Island', () => {
  it('a cleared wave clears the field: nothing in flight, no power-up or loaded weapon carries over, the rack is full, weapons are kept', () => {
    const g = createGame('strait', 3);
    g.queue = [];
    g.raiderQueue = [];
    g.pickups.push({ id: 9001, kind: 'ammo', x: 700, y: 500, age: 0 });
    g.interceptors.push({ id: 9002, x: 800, y: 600, target: 1, tx: 800, ty: 200, life: 0, src: 'gun' });
    g.fields.push({ kind: 'flak', x1: 400, y1: 400, x2: 400, y2: 400, hw: 70, t: 0, life: 10, tick: 0, level: 1 });
    g.overdriveT = 4;
    g.shieldT = 3;
    g.warpT = 2;
    g.levels.flak = 1;
    g.slots = ['flak'];
    g.weapon = { id: 'flak', level: 1, t: 5 };
    g.ammo = 0;
    step(g, DT);
    expect(g.phase).toBe('draft');
    expect(g.pickups).toHaveLength(0);
    expect(g.interceptors).toHaveLength(0);
    expect(g.fields).toHaveLength(0);
    expect([g.overdriveT, g.shieldT, g.warpT, g.steamT]).toEqual([0, 0, 0, 0]);
    expect(g.weapon).toBeNull();
    expect(g.ammo).toBe(g.stats.rack);
    expect(g.levels.flak).toBe(1);
  });

  it('no truck road runs over a base, on any map', () => {
    const segDist = (p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
    };
    for (const map of ['strait', 'gauntlet', 'island', 'harbor', 'archipelago'] as const) {
      const m = createGame(map, 1).map;
      const routes = [...m.roads.runners, ...m.roads.popups.map(popupPath)];
      for (const path of routes)
        for (const b of m.bases)
          for (let i = 1; i < path.length; i++) expect(segDist(b, path[i - 1], path[i]), `${map} road near base ${b.x},${b.y}`).toBeGreaterThan(36);
    }
  });

  it('the Island has the round 13 easing: its supersonics start on wave 6', () => {
    const kinds = (g: Game) => [...g.queue.map((l) => l.kind), ...g.raiderQueue.flatMap((r) => r.units.map((u) => u.kind))];
    expect(kinds(createGame('island', 4, 5)).includes('supersonic')).toBe(false);
    expect(kinds(createGame('island', 4, 6)).includes('supersonic')).toBe(true);
  });

  it('V3\'s first five maps are V2\'s: the same geometry (difficulty is tuned for their new slots)', async () => {
    const v2 = await import('../../src/v2/data/maps');
    const v3 = await import('../../src/v3/data/maps');
    // Roads aside: the map visual-check round moved the Archipelago's pop-up
    // truck stops back onto the islets in V3 (in V2 they stop in the sea).
    // Round 11: Harbor Mouth's pairs open out in its wide water (a lane's
    // `open`, V3 only); the lane itself is V2's.
    const lane = (c: object) => { const { open: _o, ...rest } = c as { open?: number }; return rest; };
    const shape = (m: object) => JSON.stringify({ ...m, threatScale: 0, extras: [], roads: null, channels: ((m as { channels: object[] }).channels).map(lane) });
    for (const id of Object.keys(v2.MAPS) as (keyof typeof v2.MAPS)[]) expect(shape(v3.MAPS[id])).toBe(shape(v2.MAPS[id]));
  });
});

// ---------------------------------------------------------------------------
// Playtest round 1: the words on the cards are the numbers in the game. These
// drifted once already (tuning changed AB, the card text stayed).

describe('card text matches the numbers', () => {
  const L = (id: AbilityId, lv: number) => ABILITIES[id].levels[lv - 1];
  // Test Lab round 8 (the player: "it needs to be more clear and direct ...
  // like 'increases fire rate by xxx'"): every level line says what changes
  // in numbers, and each number is checked against AB here.
  it('every number a weapon card quotes is the one the game uses', () => {
    // A rise from a to b, as the card says it ("21%").
    const up = (a: number, b: number) => `${Math.round((b / a - 1) * 100)}%`;
    // A gap from a to b as a fire rate ("+50%").
    const rate = (a: number, b: number) => `+${Math.round((a / b - 1) * 100)}%`;
    const T = WEAPON.time;
    expect(L('flak', 1)).toContain(`${AB.flak.time[0]} s`);
    expect(L('flak', 1)).toContain(`1 hit every ${AB.flak.tick} s`);
    expect(L('flak', 2)).toContain(`${up(AB.flak.radius[0], AB.flak.radius[1])} wider; lasts ${AB.flak.time[1]} s`);
    expect(L('flak', 3)).toContain(`last ${AB.flak.time[2]} s and are ${up(AB.flak.radius[1], AB.flak.radius[2])} wider`);
    for (const lv of [1, 2, 3]) expect(L('seeker', lv)).toContain(`${AB.seeker.missiles[lv - 1]} seekers`);
    expect(AB.seeker.damage).toBeCloseTo(1 / 3);
    expect(L('aegis', 1)).toContain(`${AB.aegis.missiles[0]} interceptor`);
    expect(L('aegis', 2)).toContain(`${AB.aegis.missiles[1]} interceptors a ship; they fire from ${up(AB.aegis.reach[0], AB.aegis.reach[1])} further out`);
    expect(L('aegis', 3)).toContain(`every ${AB.aegis.reload} s; the carrier gets ${AB.aegis.carrier}`);
    expect(L('well', 1)).toContain(`${AB.well.time[0]} s, then implodes for ${AB.well.damage[0]} hits`);
    expect(L('well', 1)).toContain(`slowed to ${AB.well.slow * 100}%`);
    expect(L('well', 2)).toBe(`Pull ${up(AB.well.radius[0], AB.well.radius[1])} wider; implosion hits for ${AB.well.damage[1]}`);
    expect(L('well', 3)).toContain(`Lasts ${AB.well.time[2]} s`);
    expect(L('well', 3)).toContain(`implodes for ${AB.well.damage[2]}`);
    expect(ABILITIES.airstrike.how).toContain(`for ${AB.airstrike.cost} rounds`);
    expect(L('airstrike', 1)).toContain(`${AB.airstrike.damage[0]} hits on everything`);
    expect(L('airstrike', 1)).toContain(`${AB.airstrike.cost} rounds a jet`);
    expect(L('airstrike', 2)).toBe(`Row ${up(AB.airstrike.band[0], AB.airstrike.band[1])} wider; hits for ${AB.airstrike.damage[1]}`);
    expect(L('airstrike', 3)).toContain(`Hits for ${AB.airstrike.damage[2]}; the row burns for ${AB.airstrike.burnTime} s`);
    // Text round 1: the beam's 1 hit is not spelled out (the player: "remove one hit each").
    expect(AB.railgun.damage[0]).toBe(1);
    expect(L('railgun', 1)).toContain('pierces everything in one line');
    expect(L('railgun', 2)).toBe(`Beam hits for ${AB.railgun.damage[1]} and is ${up(AB.railgun.width[0], AB.railgun.width[1])} wider`);
    expect(L('railgun', 3)).toContain(`Beam hits for ${AB.railgun.damage[2]} and is ${up(AB.railgun.width[1], AB.railgun.width[2])} wider`);
    expect(AB.railgun.damage[2] * 2).toBeGreaterThanOrEqual(8); // "two bring down a heavy" (8 HP)
    expect(L('tesla', 1)).toContain(`${AB.tesla.arcs[0]} threats`);
    expect(L('tesla', 2)).toContain(`${AB.tesla.arcs[1]} arcs`);
    expect(AB.tesla.depth[1]).toBe(2); // "every arc arcs again"
    expect(L('shrapnel', 1)).toContain(`${AB.shrapnel.frags[0]} fragments`);
    expect(L('shrapnel', 2)).toBe(`${AB.shrapnel.frags[1]} fragments, reaching ${up(AB.shrapnel.range[0], AB.shrapnel.range[1])} further`);
    expect(L('shrapnel', 3)).toContain(`${AB.shrapnel.frags[2]} fragments`);
    expect(L('frigate', 1)).toMatch(/^Two frigates/);
    expect(AB.frigate.ships[0]).toBe(2);
    expect(L('frigate', 1)).toContain(`every ${AB.frigate.gap[0]} s`);
    expect(L('frigate', 2)).toBe(`Fire rate ${rate(AB.frigate.gap[0], AB.frigate.gap[1])}`);
    expect(AB.frigate.ships[2]).toBe(3); // "a third frigate"
    expect(L('frigate', 3)).toContain(`fire rate ${rate(AB.frigate.gap[1], AB.frigate.gap[2])}`);
    expect(AB.thermo.damage[0]).toBe(1);
    expect(L('thermo', 1)).toContain('hits everything in it');
    expect(L('thermo', 2)).toBe(`Blast ${up(AB.thermo.radius[0], AB.thermo.radius[1])} wider; hits for ${AB.thermo.damage[1]}`);
    expect(L('thermo', 3)).toBe(`Blast ${up(AB.thermo.radius[1], AB.thermo.radius[2])} wider again; hits for ${AB.thermo.damage[2]}`);
    expect(L('scatter', 1)).toContain(`${AB.scatter.pellets[0]} pellets`);
    expect(L('scatter', 2)).toBe(`${AB.scatter.pellets[1]} pellets, reaching ${up(AB.scatter.range[0], AB.scatter.range[1])} further`);
    expect(L('scatter', 3)).toContain(`${AB.scatter.pellets[2]} pellets`);
    expect(AB.boomerang.damage[0]).toBe(1);
    expect(L('boomerang', 1)).toContain('hitting everything it passes both ways');
    expect(L('boomerang', 2)).toBe(`Blade ${up(AB.boomerang.width[0], AB.boomerang.width[1])} wider; hits for ${AB.boomerang.damage[1]}`);
    expect(L('lance', 1)).toBe(`Tap: a normal shot. Hold ${AB.lance.half} s: a ${AB.lance.halfDmg}-hit bolt. Hold ${AB.lance.full} s: a ${AB.lance.fullDmg}-hit lance through everything in line`);
    expect(L('lance', 2)).toContain(`Charges ${up(1, AB.lance.rate[1])} faster`);
    expect(L('lance', 3)).toContain(`burns for ${AB.lance.burn} s`);
    expect(AB.cutter.damage).toBe(1);
    expect(L('cutter', 1)).toContain('cut everything under your finger');
    expect(L('cutter', 1)).toContain(`1 round per ${AB.cutter.length[0]} px`);
    expect(L('cutter', 2)).toBe(`Each round cuts ${up(AB.cutter.length[0], AB.cutter.length[1])} further (${AB.cutter.length[1]} px)`);
    expect(L('cutter', 3)).toContain(`lit for ${AB.cutter.lit} s`);
    expect(L('grapnel', 1)).toContain(`smash others for ${AB.grapnel.smack[0]} hits each`);
    expect(L('grapnel', 1)).toContain(`bursts for ${AB.grapnel.burst[0]}`);
    expect(L('grapnel', 2)).toBe(`Swings ${up(AB.grapnel.speed[0], AB.grapnel.speed[1])} faster; smashes hit for ${AB.grapnel.smack[1]}`);
    expect(L('grapnel', 3)).toBe(`The burst hits for ${AB.grapnel.burst[2]} and is ${up(AB.grapnel.burstR[1], AB.grapnel.burstR[2])} wider`);
    expect(L('cadence', 1)).toContain(`every ${AB.cadence.period} s`);
    expect(L('cadence', 1)).toContain(`free ${AB.cadence.damage}-hit shot`);
    expect(L('cadence', 2)).toBe(`Beat window ${up(AB.cadence.window[0], AB.cadence.window[1])} longer`);
    expect(L('cadence', 3)).toContain(`${AB.cadence.run} beats in a row and the ${AB.cadence.run + 1}th fires a free broadside at ${AB.cadence.broadside} threats`);
    expect(L('droneScreen', 1)).toContain(`every ${AB.droneScreen.gap[0]} s`);
    expect(AB.droneScreen.damage).toBe(1);
    expect(L('droneScreen', 2)).toBe(`Launch rate ${rate(AB.droneScreen.gap[0], AB.droneScreen.gap[1])} (a drone every ${AB.droneScreen.gap[1]} s)`);
    expect(L('droneScreen', 3)).toContain(`Launch rate ${rate(AB.droneScreen.gap[1], AB.droneScreen.gap[2])} (every ${AB.droneScreen.gap[2]} s)`);
    expect(AB.droneScreen.burst[2]).toBeGreaterThan(0);
    expect(AB.gunships.count[0]).toBe(2);
    expect(L('gunships', 1)).toContain(`every ${AB.gunships.gap[0]} s`);
    expect(AB.gunships.damage[0]).toBe(1);
    expect(L('gunships', 2)).toBe(`Fire rate ${rate(AB.gunships.gap[0], AB.gunships.gap[1])}`);
    expect(AB.gunships.count[2]).toBe(3);
    expect(L('gunships', 3)).toContain(`rockets hit for ${AB.gunships.damage[2]}`);
    expect(L('bomberWing', 1)).toContain(`Every ${AB.bomberWing.gap[0]} s`);
    expect(L('bomberWing', 1)).toContain(`for ${AB.bomberWing.quiet[0]} s`);
    expect(L('bomberWing', 2)).toBe(`A pass every ${AB.bomberWing.gap[1]} s`);
    expect(L('bomberWing', 3)).toContain(`every ${AB.bomberWing.gap[2]} s with ${AB.bomberWing.targets[2]} bombers`);
    expect(L('bomberWing', 3)).toContain(`silent ${AB.bomberWing.quiet[2]} s`);
    expect(L('orbital', 1)).toContain(`Every ${AB.orbital.gap[0]} s`);
    expect(L('orbital', 1)).toContain(`for ${AB.orbital.damage}, and what is around it for 1`);
    expect(L('orbital', 2)).toBe(`A strike every ${AB.orbital.gap[1]} s`);
    expect(L('orbital', 3)).toContain(`every ${AB.orbital.gap[2]} s`);
    expect(L('supplyRun', 1)).toContain(`drops ${AB.supplyRun.crates[0]} crates`);
    expect(L('supplyRun', 1)).toContain(`Kills drop pickups ${AB.supplyRun.mult[0]}× as often`);
    expect(AB.supplyRun.load.slice(0, AB.supplyRun.crates[0])).toEqual(['ammo', 'gear', 'repair']);
    expect(L('supplyRun', 2)).toBe(`${AB.supplyRun.crates[1]} crates, ${AB.supplyRun.load.slice(0, AB.supplyRun.crates[1]).filter((c) => c === 'gear').length} of them weapons. Kills drop pickups ${AB.supplyRun.mult[1]}× as often`);
    expect(L('supplyRun', 3)).toContain(`Every ${AB.supplyRun.crate} s`);
    expect(L('dualWield', 1)).toContain(`Lasts ${T * AB.dualWield.time[0]} s`);
    expect(L('dualWield', 2)).toBe(`Each weapon you pick up during it adds ${AB.dualWield.extend[1]} s, to it and both weapons`);
    expect(L('dualWield', 3)).toContain(`${AB.dualWield.drops[2]}× as often`);
    expect(L('wildCard', 2)).toContain(`for ${T * AB.wildCard.time} s; shots at level 2`);
    expect(AB.wildCard.passive[1]).toBe(1);
    expect(L('wildCard', 3)).toContain(`the Auto weapon at level ${AB.wildCard.passive[2]}`);
    expect(L('focus', 1)).toContain(`up to ${AB.focus.bank[0]} s of slow motion at ${AB.focus.scale[0] * 100}% speed`);
    expect(L('focus', 2)).toBe(`Slow motion at ${AB.focus.scale[1] * 100}% speed; shots fired in it fly ${AB.focus.shotSpeed}× as fast`);
    expect(AB.focus.bank[1]).toBe(AB.focus.bank[0]);
    expect(L('focus', 3)).toContain(`hit for ${AB.focus.damage}×`);
    expect(L('overdrive', 1)).toContain(`for ${T * AB.overdrive.time[0]} s`);
    expect(L('overdrive', 2)).toBe(`Lasts ${T * AB.overdrive.time[1]} s`);
    expect(L('shield', 1)).toContain(`For ${T * AB.shield.time[0]} s`);
    expect(L('shield', 2)).toContain(`puts ${AB.shield.refund[1]} round back`);
    expect(L('shield', 3)).toContain(`Lasts ${T * AB.shield.time[2]} s`);
    // The hits it takes (log v36; 2 / 3 / 4 since log v39).
    expect(AB.shield.hits).toEqual([2, 3, 4]);
    expect(L('shield', 1)).toContain(`breaks after ${AB.shield.hits[0]} hits`);
    expect(L('shield', 2)).toContain(`Takes ${AB.shield.hits[1]} hits`);
    expect(L('shield', 3)).toContain(`takes ${AB.shield.hits[2]} hits`);
    expect(L('fullSteam', 1)).toContain(`${AB.fullSteam.mult[0]}× faster for ${T} s`);
    expect(L('fullSteam', 2)).toBe(`Speed ${AB.fullSteam.mult[1]}×`);
  });

  it('no level line says how much in words where a number would do (round 8 audit)', () => {
    for (const id of Object.keys(ABILITIES) as AbilityId[]) {
      for (const line of ABILITIES[id].levels) {
        expect(line, id).not.toMatch(/half (again|as)|faster still|a bigger|harder hits|a wider|twice as|half again/i);
        expect(line.length, `${id}: ${line}`).toBeLessThanOrEqual(150);
      }
    }
  });

  it('every Armory card\'s "now" line quotes the real number of its level', () => {
    const base = armoryStats({});
    const pct = (a: number, b: number) => `${Math.round((a / b) * 100)}%`;
    expect(ARMORY.warhead.show(1)).toContain(pct(armoryStats({ warhead: 1 }).blast, base.blast));
    expect(ARMORY.motor.show(1)).toContain(pct(armoryStats({ motor: 1 }).interceptorSpeed, base.interceptorSpeed));
    expect(ARMORY.reload.show(1)).toContain((armoryStats({ reload: 1 }).reload).toFixed(2));
    // Proximity Fuse level 5 hits for 2: the card says so, in its line and in the sheet's detail.
    expect(armoryStats({ fuse: ARMORY_MAX }).hitDamage).toBe(2);
    expect(ARMORY.fuse.show(ARMORY_MAX)).toContain('2 damage');
    expect(ARMORY.fuse.detail?.(ARMORY_MAX)).toContain('2 damage');
  });
});
