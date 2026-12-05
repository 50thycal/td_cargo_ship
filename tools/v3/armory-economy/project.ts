// The Armory economy projection (docs/design/v3-armory-overhaul.md, "The
// economy round"): what a player who clears each map once has by the end of
// each chapter, with the real SCRAP, LEVEL_COST, cardsFor and findCards.
// Every win here is a first clear. The player focuses: Scrap is saved for the
// first card held until it is at level 5, then the second, and so on (the
// strict case; spreading Scrap over several cards is slower to a max).
//
//   npm run v3:armory-economy   (the table: print.ts)
import { ARMORY_ORDER, armoryLevel, cardsFor, findCards, levelCost, scrapFor, type ArmoryId, type ArmoryLevels } from '../../../src/v3/data/armory';
import { MAP_ORDER, chapterOf } from '../../../src/v3/data/maps';
import { makeRng } from '../../../src/sim/rng';

/** Save for the first card in `order` that is not maxed; buy its next level
 *  the moment the bank covers it. Returns the bank left. */
export function focusSpend(levels: ArmoryLevels, bank: number, order: readonly ArmoryId[]): number {
  for (const id of order) {
    for (;;) {
      const c = levelCost(id, armoryLevel(levels, id));
      if (c === null) break;
      if (bank < c) return bank;
      bank -= c;
      levels[id] = armoryLevel(levels, id) + 1;
    }
  }
  return bank;
}

export interface Snapshot {
  /** Maps cleared so far. */
  maps: number;
  /** Scrap earned in all so far (not what is left in the bank). */
  scrapEarned: number;
  cardsFound: number;
  cardsHeld: number;
  /** The levels of the held cards, highest first. */
  levels: number[];
}

/** `runsPerMap` = 1: win each map first time. 2: lose once (6 waves) first. */
export function career(seed: number, runsPerMap = 1): Snapshot[] {
  const rng = makeRng(seed);
  const owned: ArmoryLevels = {};
  const order: ArmoryId[] = [];
  let bank = 0;
  let earned = 0;
  let found = 0;
  const snaps: Snapshot[] = [];
  MAP_ORDER.forEach((map, i) => {
    for (let r = 0; r < runsPerMap; r++) {
      const win = r === runsPerMap - 1;
      const run = { wavesCleared: win ? 13 : 6, cleared: win };
      const cards = findCards(owned, cardsFor(run, win), (k) => rng.int(k), chapterOf(map));
      for (const c of cards) if (!c.dup) order.push(c.id);
      found += cards.length;
      const s = scrapFor({ waves: win ? 10 : 6, boss: win ? 3 : 0 }, win, win, cards.filter((c) => c.dup).length).total;
      bank += s;
      earned += s;
      bank = focusSpend(owned, bank, order);
    }
    snaps.push({
      maps: i + 1,
      scrapEarned: earned,
      cardsFound: found,
      cardsHeld: order.length,
      levels: ARMORY_ORDER.map((id) => armoryLevel(owned, id)).filter((l) => l > 0).sort((a, b) => b - a),
    });
  });
  return snaps;
}

export interface Row {
  maps: number;
  scrapEarned: number;
  cardsFound: number;
  cardsHeld: number;
  top: number;
  second: number;
  third: number;
  allHeld: number;
  /** Share of careers with a card at level 5. */
  maxed: number;
}

/** Mean over `n` careers, at each map. */
export function project(n = 2000, runsPerMap = 1): Row[] {
  const all = Array.from({ length: n }, (_, c) => career(0x51ab + c * 7919, runsPerMap));
  const mean = (f: (s: Snapshot) => number, m: number) => all.reduce((t, a) => t + f(a[m]), 0) / n;
  return MAP_ORDER.map((_, m) => ({
    maps: m + 1,
    scrapEarned: mean((s) => s.scrapEarned, m),
    cardsFound: mean((s) => s.cardsFound, m),
    cardsHeld: mean((s) => s.cardsHeld, m),
    top: mean((s) => s.levels[0] ?? 0, m),
    second: mean((s) => s.levels[1] ?? 0, m),
    third: mean((s) => s.levels[2] ?? 0, m),
    allHeld: all.filter((a) => a[m].cardsHeld >= ARMORY_ORDER.length).length / n,
    maxed: all.filter((a) => (a[m].levels[0] ?? 0) >= 5).length / n,
  }));
}
