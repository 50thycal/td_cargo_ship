// Example saves for the one-time Armory rebase (platform/economy.ts), modelled
// on the player's real Armories from their logs: what they hold now, earned
// under the old economy. Printed by rebase.ts (npm run v3:armory-rebase).
import { ARMORY_ORDER, armoryLevel, type ArmoryLevels } from '../../../src/v3/data/armory';
import { MAP_ORDER } from '../../../src/v3/data/maps';
import { OLD_LEVEL_COST, type RebaseInput } from '../../../src/v3/platform/economy';

export interface Example {
  name: string;
  input: RebaseInput;
}

const bays = (gun: RebaseInput['equipped']['gun'], hull: RebaseInput['equipped']['hull'], supply: RebaseInput['equipped']['supply']) => ({ gun, hull, supply });
const maps = (n: number) => MAP_ORDER.slice(0, n);

/** `cards` is the finds recorded under the old rules (one for a run, one for
 *  a clear, one more for a first clear, from 15 cards). Scrap earned is what
 *  the old levels cost plus the bank, as a save from the Scrap build keeps it. */
function scrapOf(a: ArmoryLevels, bank: number): number {
  let n = bank;
  for (const id of ARMORY_ORDER) for (let l = 1; l < armoryLevel(a, id); l++) n += OLD_LEVEL_COST[l];
  return n;
}

const a: ArmoryLevels = { fuse: 3, repair: 2, magazine: 5, reload: 5, plating: 3, warhead: 2, motor: 2, pointdef: 1, longload: 1, drops: 1 };
const b: ArmoryLevels = { warhead: 5, plating: 2, magazine: 5, reload: 2, repair: 1, motor: 1, fuse: 1 };
const c: ArmoryLevels = { reload: 5, warhead: 3, motor: 2, plating: 2, fuse: 2, pointdef: 1, repair: 2, magazine: 1, longload: 1, drops: 1, stockpile: 1, boilers: 1 };

export const EXAMPLES: Example[] = [
  {
    name: '(a) fuse 3, repair 2, magazine 5, reload 5, plus others at 1-3 (4 maps cleared)',
    input: { cards: 22, armory: a, equipped: bays('reload', 'repair', 'magazine'), cleared: maps(4), scrap: 120, scrapEarned: scrapOf(a, 120) },
  },
  {
    name: '(b) warhead 5, plating 2, magazine 5 (3 maps cleared)',
    input: { cards: 14, armory: b, equipped: bays('warhead', 'plating', 'magazine'), cleared: maps(3), scrap: 80, scrapEarned: scrapOf(b, 80) },
  },
  {
    name: '(c) chapter 1 completionist: 5 cleared, 12 cards held, one at 5',
    input: { cards: 30, armory: c, equipped: bays('reload', 'repair', 'magazine'), cleared: maps(5), scrap: 250, scrapEarned: scrapOf(c, 250) },
  },
];

