// The Armory's "Recommended" switch (data/armoryHints.ts): the player's, off
// until turned on in the Armory, kept on the device like the other switches.
// When on, the Armory marks the top one or two cards of each bay for the map
// about to be played (or just lost), and a lost run's result screen names
// them. Never read by a run.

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
