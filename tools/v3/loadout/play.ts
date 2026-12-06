// One run of the loadout sweep (sweep.ts): the map as the campaign plays it
// (playReportRun with `campaign`: its rollout setup, the chapter's weapons
// in the drafts), the "you" bot, the normal loss limit, with an Armory of at
// most one card, or (`base: 'rebased'`, log v97) the player's rebased Armory
// with the card in place of the rebased one in its bay. Pure (no Node): the
// worker and the sweep share it.

import { ARMORY, type ArmoryId, type ArmoryLevels } from '../../../src/v3/data/armory';
import type { MapId } from '../../../src/v3/data/maps';
import { playReportRun } from '../../../src/v3/sim/mapReportPlay';

/** The player's rebased Armory (Quick Reload 5, Armor Plating 3, Supply
 *  Lines 4: tools/v3/bot-fit/measure.ts REBASED_ARMORY, the bot refit's
 *  `--armory=rebased`), one card a bay. */
export const REBASED_BASE: ArmoryLevels = { reload: 5, plating: 3, drops: 4 };

export interface LoadoutJob {
  map: MapId;
  seed: number;
  /** The card taken (null: the baseline, no Armory at all). */
  card: ArmoryId | null;
  level: number;
  /** 'rebased': the card goes into the player's rebased Armory, taking its
   *  bay's place (the baseline: that Armory as it is). Absent: the card
   *  alone (the baseline: no Armory). */
  base?: 'rebased';
}

export interface LoadoutRun {
  won: boolean;
  /** The last wave it played (14 when it won). */
  endWave: number;
  /** Ships lost in all (waves 1-13). */
  lost: number;
}

export function jobKey(j: LoadoutJob): string {
  return [j.map, j.seed, j.card ?? 'none', j.card ? j.level : 0, ...(j.base ? [j.base] : [])].join('|');
}

/** The Armory a job plays. */
export function jobArmory(j: LoadoutJob): ArmoryLevels {
  if (!j.base) return j.card ? { [j.card]: j.level } : {};
  if (!j.card) return { ...REBASED_BASE };
  const bay = ARMORY[j.card].bay;
  const rest = Object.fromEntries(Object.entries(REBASED_BASE).filter(([id]) => ARMORY[id as ArmoryId].bay !== bay));
  return { ...rest, [j.card]: j.level };
}

export function playLoadout(j: LoadoutJob): LoadoutRun {
  const { digest } = playReportRun(j.map, j.seed, { campaign: true, armory: jobArmory(j) });
  return { won: digest.won, endWave: digest.endWave, lost: digest.lost.reduce((a, b) => a + b, 0) };
}
