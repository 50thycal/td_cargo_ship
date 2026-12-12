// The CrazyGames portal build (`vite build --mode crazygames`,
// `npm run build:crazygames`, docs/CRAZYGAMES.md). The page loads the
// CrazyGames HTML5 SDK v3 from their CDN (deploy/crazygames/plugin.ts); this
// module starts it and tells it when the player is in a run, which is all
// Basic Launch needs. Ads, the Data module (cloud saves), the mute setting
// and the locale come with Full Launch.
//
// Every call is guarded: with no SDK on the page, or on a domain where the
// SDK reports `disabled`, the game plays exactly as without it.

type CrazySdk = {
  init(): Promise<void>;
  environment: 'local' | 'crazygames' | 'disabled' | 'uninitialized';
  game: {
    gameplayStart(): void;
    gameplayStop(): void;
    loadingStart(): void;
    loadingStop(): void;
  };
};

declare global {
  interface Window {
    CrazyGames?: { SDK: CrazySdk };
  }
}

/** How often the run state is read for the gameplay start/stop events. */
const TICK_MS = 500;

/** Starts the SDK and reports gameplay start/stop from `inPlay` (a run is
 *  on screen, not paused, and the tab is visible). Never throws. */
export async function initCrazyGames(inPlay: () => boolean): Promise<void> {
  const sdk = window.CrazyGames?.SDK;
  if (!sdk) return;
  try {
    await sdk.init();
  } catch {
    return;
  }
  if (sdk.environment !== 'crazygames' && sdk.environment !== 'local') return;
  try {
    // The game's own loading is over by the time the SDK has started.
    sdk.game.loadingStop();
  } catch {
    // Not reported; the game is already playable.
  }
  let playing = false;
  const tick = (): void => {
    const now = document.visibilityState === 'visible' && inPlay();
    if (now === playing) return;
    playing = now;
    try {
      if (now) sdk.game.gameplayStart();
      else sdk.game.gameplayStop();
    } catch {
      // A failed event must never stop the game.
    }
  };
  tick();
  window.setInterval(tick, TICK_MS);
  document.addEventListener('visibilitychange', tick);
}
