// The Armory's "Recommended" switch (data/armoryHints.ts): the player's, off
// until turned on, kept on the device like the other switches. It is offered
// for a map only once the player has played it and lost (recommendReady),
// in the Armory and in that map's briefing (one setting for both). When on,
// the Armory marks the top one or two cards of each bay for the map about to
// be played (or just lost), the briefing marks the held ones in its loadout,
// and a lost run's result screen names them. Never read by a run.

import { journalEntries, type JournalEntry } from './journal';
import { kv } from './store';

export const RECOMMEND_KEY = 'straitwatch.v3.recommend';

export function recommendOn(): boolean {
  try {
    return kv.getItem(RECOMMEND_KEY) === '1';
  } catch {
    return false;
  }
}

export function setRecommend(on: boolean): void {
  try {
    if (on) kv.setItem(RECOMMEND_KEY, '1');
    else kv.removeItem(RECOMMEND_KEY);
  } catch {
    // session only
  }
}

/** The switch is offered for a map only once the player has played it and
 *  lost (the player, Dec 6: "they have to play at least once [and] fail for
 *  the recommendation to show up"). Read from the save: a map with a best
 *  has had a campaign run end on it (won or lost; a run left by quitting
 *  records nothing), so a map with a best that is not cleared has been
 *  lost. A map cleared since counts if the journal still holds a lost run
 *  on it (a map cleared on the first try has never been lost). */
export function recommendReady(
  p: { best: Partial<Record<string, unknown>>; cleared: readonly string[] },
  map: string,
  entries: readonly JournalEntry[] = journalEntries(),
): boolean {
  if (!p.best[map]) return false;
  if (!p.cleared.includes(map)) return true;
  return entries.some((e) => e.kind === 'run_ended' && e.map === map && e.result === 'lost');
}
