// Which build this is. `__STORE__` is a compile-time constant (vite.config.ts,
// `vite build --mode store`): the App Store build. Everything else (Vercel,
// dev, tests, TestFlight playtest builds) is the playtest flavour.
//
// The store flavour has no playtest notes or ratings, no log upload, no
// developer mode and no links off the app; Settings gains the version,
// credits, privacy policy and a progress reset; chapters 2–4 need the
// full-game unlock.

export const STORE: boolean = __STORE__;

/** The public web beta (`vite build --mode beta`, `npm run build:beta`,
 *  docs/WEB_BETA.md): the store flavour served on the open web. On top of
 *  the store build it has no purchases or Game Center (chapters 1-2 are
 *  open, 3-4 say "coming soon"), no Free Play, and the beta's own chapter 2
 *  rollout. STORE is true in it too. */
export const BETA: boolean = __BETA__;

/** The CrazyGames portal build (`vite build --mode crazygames`,
 *  docs/CRAZYGAMES.md): the web beta without its play-log and feedback
 *  sending, consent card or privacy page (the game sends no data there), and
 *  with the CrazyGames SDK (platform/crazygames.ts). BETA is true in it too. */
export const CRAZYGAMES: boolean = __CRAZYGAMES__;

/** The beta's play-log and feedback sharing (platform/betaShare.ts): the web
 *  beta only, never the CrazyGames build. */
export const BETA_SHARE: boolean = BETA && !CRAZYGAMES;

/** Chapters the web build opens: all four, played in campaign order (the
 *  player's call, 2026-12-15: "I want all chapters playable through the
 *  campaign"). The CrazyGames build keeps its first two (its portal look,
 *  platform/portal.ts); later ones show there as "coming soon". */
export const BETA_CHAPTERS: number = CRAZYGAMES ? 2 : 4;

/** Chapters past 1 that the beta plays rebuilt (data/rollout.ts), set at
 *  build time (vite.config.ts, BETA_ROLLOUT). Empty outside the beta. */
export const BETA_ROLLOUT: readonly number[] = __BETA_ROLLOUT__;

/** The app's version (package.json), stamped by Vite. */
export const VERSION: string = __VERSION__;

/** The privacy policy page (app_farm's legal site). */
export const PRIVACY_URL = 'https://app-farm-legal.vercel.app/straitwatch/privacy';
