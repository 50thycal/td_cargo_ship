// THE ROLLOUT (log v79, docs/design/v3-rollout.md). All 20 maps were rebuilt
// to the map and wave rules and played in the Test Lab, but the production
// campaign still played the old waves and bosses. The player chose to move
// them in one chapter at a time, chapter 1 first, and to wait for their OK
// before each next chapter. A chapter is "rolled out" when it is listed
// here; the next chapter is one more number in the list.
//
// A rolled-out map's campaign run is its Test Lab map card's production
// setup (data/lab.ts mapProduction): its authored encounters and its own
// convoy, from wave 1, through its boss rounds. Nothing is decided in the
// sim: the screen starts the run with these two setups and the log carries
// them (`encounters`, `convoy`), so a log without them (every campaign run
// before this) replays as it always did.
//
// Chapters 2-4 (log v97, the player's OK on 2026-12-06: "2, 3 and 4"): the
// same switch, gated the same way. A log carries its setup, so a log made
// before v97 has none on a chapter 2-4 map and replays (or a saved run
// continues) on the old waves; `ROLLOUT_LOG` says from which log version
// each chapter is rolled out, for a tool that asks of an older log.

import { CONVOY_REV, type ConvoySetup } from './convoy';
import { ENCOUNTER_REV, VERSION_DEFAULT, type EncounterSetup } from './encounters';
import { mapProduction } from './lab';
import { chapterOf, type MapId } from './maps';
import { LOG_VERSION } from '../sim/playlog';
import { BETA_ROLLOUT } from '../platform/flavor';

/** The chapters (1-4) whose maps play their rebuilt waves and bosses in
 *  the campaign: chapter 1 from log v79, chapters 2-4 from log v97. */
export const ROLLED_OUT_CHAPTERS: readonly number[] = [1, 2, 3, 4];

/** The first log version whose campaign runs play each chapter's rebuilt
 *  maps (a log before it played that chapter's old waves). */
export const ROLLOUT_LOG: Readonly<Record<number, number>> = { 1: 79, 2: 97, 3: 97, 4: 97 };

/** Does this map's campaign run use the rebuilt waves (in this build, or,
 *  given `logV`, in a campaign run of that log version)? The public web
 *  beta adds its own chapters for its own build (platform/flavor.ts
 *  BETA_ROLLOUT, empty elsewhere). */
export function rolledOut(map: MapId, logV: number = LOG_VERSION): boolean {
  const ch = chapterOf(map);
  return (ROLLED_OUT_CHAPTERS.includes(ch) && logV >= (ROLLOUT_LOG[ch] ?? Infinity)) || (BETA_ROLLOUT.includes(ch) && logV === LOG_VERSION);
}

/** What a campaign run of this map is set up with besides the base game: the
 *  authored encounters and the map's own convoy (both null for a map that is
 *  not rolled out, which plays the shared waves as before). The same two
 *  setups the map's Test Lab card plays under (ui/lab.ts labRunPlan). */
export function campaignSetup(map: MapId, logV: number = LOG_VERSION): { encounters: EncounterSetup | null; convoy: ConvoySetup | null } {
  if (!rolledOut(map, logV)) return { encounters: null, convoy: null };
  const prod = mapProduction(map);
  return {
    encounters: prod.encounters ? { rev: ENCOUNTER_REV, version: VERSION_DEFAULT } : null,
    convoy: prod.convoy !== 'current' ? { policy: prod.convoy, obligation: 'natural', rev: CONVOY_REV } : null,
  };
}
