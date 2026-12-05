// The one-time Armory rebase (2026-12-04, docs/design/v3-campaign-v1.md, "The
// one-time Armory rebase"). The economy round (PR #279) made levels cost x4,
// cut the cards found a run to one (two on a first clear) and made a find a
// NEW card only 1 time in 3 in chapters 1 and 2. The player's save was earned
// under the old rules, so they hold many cards and one at level 5 after only
// chapter 1. They asked for the save to be rebased ONCE to about what they
// would have under the new rules for the same play ("just take your best
// guess ... a one-time change, that shouldn't be always the way we go about
// this").
//
// It runs on load when the save's `economyV` is below ECONOMY_VERSION, never
// again (the version is saved with the result), never on a fresh save (it
// starts at the current version) and never on the Test Lab's own Armory (a
// separate record: ui/labArmory.ts). Map progress is never touched. The save
// as it was is kept under BACKUP_KEY, written once and never overwritten, so
// it can be put back by hand. It is NOT a sim change: nothing here is read by
// a run or a replay.

import { ARMORY, ARMORY_ORDER, BAY_ORDER, armoryLevel, levelCost, type ArmoryId, type ArmoryLevels } from '../data/armory';
import { MAP_ORDER, chapterOf } from '../data/maps';
import { heldLevels, journalAdd } from './journal';
import type { Progress } from './save';
import { kv } from './store';

/** The save's economy version. 1 (or none): the first Scrap economy (levels
 *  150 / 300 / 500 / 800, three finds on a first clear, every find at
 *  random). 2: the economy round's. */
export const ECONOMY_VERSION = 2;

/** Where the save as it was before the rebase is kept (once). */
export const BACKUP_KEY = 'straitwatch.v3.progress.pre-economy2';

/** What a repeat card paid under the economies this rebase converts between
 *  (V1 and economy 2: 100). Pinned, not SCRAP.duplicate: the Dec 5 scrap
 *  lift (+15%) must not change the rebase of an old save. */
export const REBASE_DUPLICATE = 100;

/** What a level cost before the economy round (index = the level now). */
export const OLD_LEVEL_COST: readonly number[] = [0, 150, 300, 500, 800];

/** Old finds a first clear paid (a run, a clear, a first clear), and the new
 *  ones (a run, and one more on a first clear). */
const OLD_FIRST_CLEAR_FINDS = 3;
const NEW_FIRST_CLEAR_FINDS = 2;
/** Of the finds that were not a first clear's: the old rules paid 1 for a
 *  lost run and 2 for a repeat win, the new rules pay 1 for either. A lost
 *  run and a repeat win are not told apart in a save, so the other runs are
 *  taken at the middle: 0.75 runs for every old find (x/2 runs if all were
 *  repeat wins, x if all were losses). */
const OTHER_RUNS_PER_OLD_FIND = 0.75;

export interface RebaseInput {
  cards: number;
  armory: ArmoryLevels;
  equipped: Progress['equipped'];
  cleared: readonly string[];
  scrap: number;
  scrapEarned: number;
}

export interface RebasePlan {
  /** The Scrap the player has earned in their lifetime, as the new rules
   *  would have paid it (the budget spent on levels; the rest is the bank). */
  budget: number;
  /** Card finds under the new rules for the same play. */
  finds: number;
  /** New cards those finds make (expected value), after the clamps. */
  newCards: number;
  /** The cards kept, equipped ones first, then the focus. */
  kept: ArmoryId[];
  /** The card they invested in most; it gets the Scrap first. */
  focus: ArmoryId | null;
  /** The Armory after: the kept cards at their rebuilt levels. */
  armory: ArmoryLevels;
  /** What is left of the budget after the levels. */
  scrap: number;
  /** Whether it changes anything (cards, levels or Scrap). */
  changed: boolean;
}

const count = (a: ArmoryLevels) => ARMORY_ORDER.filter((id) => armoryLevel(a, id) > 0).length;

/** What the old costs charged for a card's levels so far. */
function oldValue(level: number): number {
  let sum = 0;
  for (let l = 1; l < level; l++) sum += OLD_LEVEL_COST[l] ?? 0;
  return sum;
}

/** The estimator, in four steps (all of it on what a save carries):
 *
 *  1. BUDGET. Scrap earned in a lifetime under the old rules is the larger of
 *     `scrapEarned` (counted since the Scrap build) and what the levels cost
 *     at the OLD prices plus the bank (a lower bound that also covers levels
 *     held from before Scrap, which `scrapEarned` never saw). Repeat cards
 *     paid 100 each then; the repeats are taken out (old finds minus cards
 *     held) and the new rules' own are put back (new finds minus new cards).
 *  2. FINDS. A first clear found 3 cards then and finds 2 now; every other
 *     run found 1 or 2 then and finds 1 now (see OTHER_RUNS_PER_OLD_FIND).
 *     Never more than the finds recorded (`cards`).
 *  3. NEW CARDS. In chapters 1 and 2 a find is new 1 time in 3; a find on a
 *     map of chapter 3 or later is taken at the larger of 1/3 and the share of
 *     the 15 cards not yet held. At least the cards equipped (and the focus),
 *     at least 1 if any is held, never more than they hold now.
 *  4. REBUILD. Kept: the equipped cards, the focus (the highest level, which
 *     is the most old-Scrap invested), then the rest by level, highest first.
 *     All start at level 1; the budget is spent at the NEW costs, the focus
 *     card first, then the rest highest level first, no card above the level
 *     it has now, and one card at a time (what cannot buy the next level of
 *     the card being paid goes to the bank). What is left goes to the bank.
 *
 *  It is a guess, not a replay of the runs: "it doesn't really matter what's
 *  dropped down for me and what not." */
export function planRebase(p: RebaseInput): RebasePlan {
  const held = ARMORY_ORDER.filter((id) => armoryLevel(p.armory, id) > 0);
  const none: RebasePlan = { budget: Math.max(0, Math.floor(p.scrap)), finds: 0, newCards: 0, kept: [], focus: null, armory: {}, scrap: Math.max(0, Math.floor(p.scrap)), changed: false };
  if (!held.length) return none;
  const level = (id: ArmoryId) => armoryLevel(p.armory, id);
  const equippedIds = BAY_ORDER.map((b) => p.equipped[b]).filter((id): id is ArmoryId => !!id && level(id) > 0);

  // 1 (first half): the old lifetime scrap, less the old repeat cards.
  const bank = Math.max(0, Math.floor(p.scrap));
  const spentOld = held.reduce((n, id) => n + oldValue(level(id)), 0);
  const earnedOld = Math.max(Math.floor(p.scrapEarned) || 0, spentOld + bank);
  const finds0 = Math.max(held.length, Math.floor(p.cards) || 0);
  const repeatsOld = Math.max(0, finds0 - held.length);
  const core = Math.max(0, earnedOld - repeatsOld * REBASE_DUPLICATE);

  // 2: finds under the new rules.
  const firstClears = p.cleared.filter((m) => MAP_ORDER.includes(m as never)).length;
  const others = Math.max(0, finds0 - OLD_FIRST_CLEAR_FINDS * firstClears);
  const finds = Math.min(finds0, Math.max(held.length > 0 ? 1 : 0, Math.round(NEW_FIRST_CLEAR_FINDS * firstClears + OTHER_RUNS_PER_OLD_FIND * others)));

  // 3: how many are new.
  const late = firstClears ? p.cleared.filter((m) => MAP_ORDER.includes(m as never) && chapterOf(m as never) >= 3).length / firstClears : 0;
  const lateOdds = Math.max(1 / 3, (ARMORY_ORDER.length - held.length) / ARMORY_ORDER.length);
  const expected = finds * (1 - late) * (1 / 3) + finds * late * lateOdds;

  // 4: who is kept, and who leads.
  const rank = (a: ArmoryId, b: ArmoryId) => level(b) - level(a) || Number(equippedIds.includes(b)) - Number(equippedIds.includes(a)) || ARMORY_ORDER.indexOf(a) - ARMORY_ORDER.indexOf(b);
  const byLevel = [...held].sort(rank);
  const focus = byLevel[0];
  const must = [...equippedIds, ...(equippedIds.includes(focus) ? [] : [focus])];
  const keep = Math.min(held.length, Math.max(Math.round(expected), must.length, 1));
  const kept = [...must, ...byLevel.filter((id) => !must.includes(id))].slice(0, keep);

  const newCards = kept.length;
  // 1 (second half): the new rules' repeats are paid in Scrap.
  const budget = Math.floor(core + Math.max(0, finds - newCards) * REBASE_DUPLICATE);

  const armory: ArmoryLevels = {};
  for (const id of kept) armory[id] = 1;
  let left = budget;
  // Strictly in order: a card is paid up to the level it had before the next
  // one gets any, and the Scrap that cannot buy the next level goes to the
  // bank (to spend as the player likes), not to a card further down.
  spend: for (const id of [focus, ...kept.filter((k) => k !== focus).sort(rank)]) {
    for (;;) {
      const cost = levelCost(id, armoryLevel(armory, id));
      if (cost === null || armoryLevel(armory, id) >= level(id)) break;
      if (left < cost) break spend;
      left -= cost;
      armory[id] = armoryLevel(armory, id) + 1;
    }
  }
  const changed = left !== bank || count(armory) !== held.length || held.some((id) => armoryLevel(armory, id) !== level(id));
  return { budget, finds, newCards, kept, focus, armory, scrap: left, changed };
}

export interface RebaseReport {
  plan: RebasePlan;
  /** Levels before and after (cards held only), and the bank. */
  before: { armory: ArmoryLevels; scrap: number; cards: number };
  after: { armory: ArmoryLevels; scrap: number; cards: number };
}

/** Rebase `p` in place if it is from before ECONOMY_VERSION. Returns the
 *  report when it changed anything (the caller shows the notice), else null.
 *  `raw`: the save as it was stored, to back up (null: nothing stored).
 *  Does not save `p`: the caller does. A save with nothing earned, or one
 *  the rebase would leave as it is, is just stamped with the version. */
export function rebaseEconomy(p: Progress, raw: string | null): RebaseReport | null {
  if ((p.economyV ?? 1) >= ECONOMY_VERSION) return null;
  const plan = planRebase(p);
  if (!plan.changed) {
    p.economyV = ECONOMY_VERSION;
    return null;
  }
  // The old save is kept first, and the rebase waits if it cannot be.
  if (raw !== null && !backUp(raw)) return null;
  const before = { armory: heldLevels(p.armory), scrap: p.scrap, cards: p.cards };
  const armory: ArmoryLevels = {};
  for (const id of ARMORY_ORDER) armory[id] = armoryLevel(plan.armory, id);
  p.armory = armory;
  // An equipped card is always kept; a bay with nothing equipped takes its
  // first card held (as a find does).
  for (const bay of BAY_ORDER) {
    const id = p.equipped[bay];
    if (id && armoryLevel(armory, id) <= 0) p.equipped[bay] = null;
    if (!p.equipped[bay]) p.equipped[bay] = plan.kept.find((k) => ARMORY[k].bay === bay) ?? null;
  }
  p.cards = Math.min(p.cards, Math.max(plan.finds, plan.kept.length));
  p.scrap = plan.scrap;
  p.scrapEarned = plan.budget;
  p.economyV = ECONOMY_VERSION;
  p.economyNotice = true;
  const after = { armory: heldLevels(armory), scrap: p.scrap, cards: p.cards };
  journalAdd({ kind: 'economy_rebased', before, after, finds: plan.finds, newCards: plan.newCards, budget: plan.budget, focus: plan.focus });
  return { plan, before, after };
}

/** Keep the save as it was, once. True when the backup holds (written now or
 *  before); false when storage cannot hold it. */
function backUp(raw: string): boolean {
  try {
    if (kv.getItem(BACKUP_KEY) !== null) return true;
    kv.setItem(BACKUP_KEY, raw);
    return kv.getItem(BACKUP_KEY) === raw;
  } catch {
    return false;
  }
}

/** The line the menu shows once after the rebase. */
export const REBASE_NOTICE = 'Armory re-balanced to the new economy. Your old save is kept as a backup.';
