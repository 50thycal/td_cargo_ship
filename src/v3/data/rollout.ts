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

import { CONVOY_REV, type ConvoySetup } from './convoy';
import { ENCOUNTER_REV, VERSION_DEFAULT, type EncounterSetup } from './encounters';
import { mapProduction } from './lab';
import { chapterOf, type MapId } from './maps';
import { BETA_ROLLOUT } from '../platform/flavor';

/** The chapters (1-4) whose maps play their rebuilt waves and bosses in
 *  the campaign. Chapters 2-4 wait for the player's OK. */
const CAMPAIGN_ROLLOUT: readonly number[] = [1];

/** What this build rolls out: the campaign's list, plus (in the public web
 *  beta only, platform/flavor.ts BETA_ROLLOUT) the beta's own chapters. */
export const ROLLED_OUT_CHAPTERS: readonly number[] = [...new Set([...CAMPAIGN_ROLLOUT, ...BETA_ROLLOUT])].sort();

/** Does this map's campaign run use the rebuilt waves? */
export function rolledOut(map: MapId): boolean {
  return ROLLED_OUT_CHAPTERS.includes(chapterOf(map));
}

/** What a campaign run of this map is set up with besides the base game: the
 *  authored encounters and the map's own convoy (both null for a map that is
 *  not rolled out, which plays the shared waves as before). The same two
 *  setups the map's Test Lab card plays under (ui/lab.ts labRunPlan). */
export function campaignSetup(map: MapId): { encounters: EncounterSetup | null; convoy: ConvoySetup | null } {
  if (!rolledOut(map)) return { encounters: null, convoy: null };
  const prod = mapProduction(map);
  return {
    encounters: prod.encounters ? { rev: ENCOUNTER_REV, version: VERSION_DEFAULT } : null,
    convoy: prod.convoy !== 'current' ? { policy: prod.convoy, obligation: 'natural', rev: CONVOY_REV } : null,
  };
}
