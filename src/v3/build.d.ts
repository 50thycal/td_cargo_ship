/** Build stamp injected by Vite (see vite.config.ts) — recorded in playtest logs. */
declare const __BUILD__: string;
/** True in the App Store build (`vite build --mode store`). */
declare const __STORE__: boolean;
/** package.json version. */
declare const __VERSION__: string;
/** True in the public web beta (`vite build --mode beta`), which is also a
 *  store-flavour build (`__STORE__` is true there too). */
declare const __BETA__: boolean;
/** The web beta's extra rolled-out chapters (vite.config.ts BETA_ROLLOUT). */
declare const __BETA_ROLLOUT__: readonly number[];
/** True in the CrazyGames portal build (`vite build --mode crazygames`), a
 *  web-beta build (`__BETA__` and `__STORE__` are true there too) with no data
 *  sent anywhere and the CrazyGames SDK on the page. */
declare const __CRAZYGAMES__: boolean;
