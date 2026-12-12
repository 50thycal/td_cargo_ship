import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { betaPage, betaRollout, betaStrip } from './deploy/web-beta/plugin';
import { crazyGamesPage } from './deploy/crazygames/plugin';

// base './' keeps asset paths relative so the built bundle works when wrapped
// in a Capacitor iOS shell (capacitor://localhost) as well as any static host.
//
// Two flavours (src/v3/platform/flavor.ts):
// - playtest (default `vite build`): three pages, the classic game
//   (index.html), V2 (v2.html) and V3 (v3.html). This is the Vercel build.
// - store (`vite build --mode store`, `npm run build:store`): the App Store
//   bundle. V3 alone, emitted as dist/index.html, with no playtest notes, log
//   upload or developer mode, and no code that talks to a server.
// - beta (`vite build --mode beta`, `npm run build:beta`): the public web
//   beta (docs/WEB_BETA.md), built to dist-beta/ and served by its own
//   Vercel project (deploy/web-beta). The store flavour plus: no purchases
//   or Game Center, chapters 1-2 open and 3-4 "coming soon", no Free Play,
//   the dev and Test Lab code cut out of the bundle (deploy/web-beta/plugin.ts),
//   and the share card (Open Graph / Twitter) in the page.
// - crazygames (`vite build --mode crazygames`, `npm run build:crazygames`):
//   the CrazyGames portal upload (docs/CRAZYGAMES.md), built to
//   dist-crazygames/. The beta, minus its play-log and feedback sending,
//   consent card, privacy page and share card, plus the CrazyGames SDK.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

/** Store build: v3.html becomes the bundle's only page, index.html, and is
 *  marked so a preflight can tell which flavour it holds. */
function storePage(): Plugin {
  return {
    name: 'straitwatch-store-page',
    enforce: 'post',
    transformIndexHtml: (html) =>
      html
        .replace('<title>Straitwatch V3</title>', '<title>Straitwatch</title>')
        .replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n    <meta name="app-flavor" content="store" />'),
    generateBundle(_, bundle) {
      const page = bundle['v3.html'];
      if (page) {
        page.fileName = 'index.html';
        delete bundle['v3.html'];
        bundle['index.html'] = page;
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const crazygames = mode === 'crazygames';
  // The CrazyGames build is a beta build: everything the beta strips, it
  // strips too.
  const beta = mode === 'beta' || crazygames;
  // The beta is a store-flavour build: everything the store build strips,
  // it strips too.
  const store = mode === 'store' || beta;
  return {
    base: './',
    define: {
      // Stamped into playtest logs so a log says which build produced it.
      __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16)),
      __STORE__: JSON.stringify(store),
      __BETA__: JSON.stringify(beta),
      __CRAZYGAMES__: JSON.stringify(crazygames),
      __BETA_ROLLOUT__: JSON.stringify(beta ? betaRollout() : []),
      __VERSION__: JSON.stringify(pkg.version),
    },
    plugins: crazygames ? [storePage(), crazyGamesPage(), betaStrip()] : beta ? [storePage(), betaPage(), betaStrip()] : store ? [storePage()] : [],
    resolve: {
      alias: [
        // The store bundle keeps playtest logs nowhere and sends them nowhere:
        // the upload module is swapped for one that does nothing.
        // The web beta sends anonymized logs to its own endpoint instead
        // (platform/playlogStore.beta.ts, deploy/web-beta/api/beta-log.ts).
        ...(store ? [{ find: /^(\.\.?\/)+(.*\/)?platform\/playlogStore$/, replacement: new URL(beta && !crazygames ? './src/v3/platform/playlogStore.beta.ts' : './src/v3/platform/playlogStore.store.ts', import.meta.url).pathname }] : []),
        // The web beta is never native: no Capacitor runtime in its bundle.
        ...(beta ? [{ find: /^@capacitor\/core$/, replacement: new URL('./deploy/web-beta/capacitor-core.stub.ts', import.meta.url).pathname }] : []),
        // No in-game keyboard in the store build: nothing of palate-keys ships.
        ...(store ? [{ find: /^\.\/keys$/, replacement: new URL('./src/v3/ui/keys.store.ts', import.meta.url).pathname }] : []),
        // The shared touch keyboard (vendor/palate-keys, from tools/sync-keys.mjs).
        { find: /^palate-keys$/, replacement: new URL('./vendor/palate-keys/src/index.js', import.meta.url).pathname },
        { find: /^palate-keys\//, replacement: new URL('./vendor/palate-keys/', import.meta.url).pathname },
      ],
    },
    build: {
      target: 'es2022',
      outDir: crazygames ? 'dist-crazygames' : beta ? 'dist-beta' : 'dist',
      rollupOptions: {
        // sizes.html: the game at CrazyGames' frame sizes, test builds only.
        input: (store ? { v3: 'v3.html' } : { main: 'index.html', v2: 'v2.html', v3: 'v3.html', sizes: 'sizes.html' }) as Record<string, string>,
      },
    },
    server: {
      host: true,
    },
  };
});
