// The Campaign tools switch (docs/design/v3-campaign-v1.md): a setting of the
// player's, off until turned on (Settings, Playtest), that puts the Test Lab's
// Skip wave and Skip map keys on the pause menu of a normal campaign run, the
// one that saves real progress, to speed up a playthrough. Never in the store
// build. It is the device's, not the run's: a run in play keeps what it
// started with (RunUI.skips), the next run follows the setting.

import { STORE } from './flavor';
import { kv } from './store';

export const CAMPAIGN_TOOLS_KEY = 'straitwatch.v3.campaignTools';

export function campaignToolsOn(): boolean {
  if (STORE) return false;
  try {
    return kv.getItem(CAMPAIGN_TOOLS_KEY) === '1';
  } catch {
    return false;
  }
}

export function setCampaignTools(on: boolean): void {
  try {
    if (on) kv.setItem(CAMPAIGN_TOOLS_KEY, '1');
    else kv.removeItem(CAMPAIGN_TOOLS_KEY);
  } catch {
    // session only
  }
}
