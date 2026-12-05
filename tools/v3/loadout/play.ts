// One run of the loadout sweep (sweep.ts): the map as the campaign plays it
// (playReportRun with `campaign`: its rollout setup, the chapter's weapons
// in the drafts), the "you" bot, the normal loss limit, with an Armory of at
// most one card. Pure (no Node): the worker and the sweep share it.

import type { ArmoryId } from '../../../src/v3/data/armory';
import type { MapId } from '../../../src/v3/data/maps';
import { playReportRun } from '../../../src/v3/sim/mapReportPlay';

export interface LoadoutJob {
  map: MapId;
  seed: number;
  /** The card taken (null: the baseline, no Armory at all). */
  card: ArmoryId | null;
  level: number;
}

export interface LoadoutRun {
  won: boolean;
  /** The last wave it played (14 when it won). */
  endWave: number;
  /** Ships lost in all (waves 1-13). */
  lost: number;
}

export function jobKey(j: LoadoutJob): string {
  return [j.map, j.seed, j.card ?? 'none', j.card ? j.level : 0].join('|');
}

export function playLoadout(j: LoadoutJob): LoadoutRun {
  const { digest } = playReportRun(j.map, j.seed, { campaign: true, armory: j.card ? { [j.card]: j.level } : {} });
  return { won: digest.won, endWave: digest.endWave, lost: digest.lost.reduce((a, b) => a + b, 0) };
}
