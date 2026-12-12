// The CrazyGames portal build's page plugin (vite.config.ts,
// `--mode crazygames`; docs/CRAZYGAMES.md). Build layer only.
//
// The page gets the plain title, the CrazyGames HTML5 SDK v3 script before
// the game's code (their docs ask for it in <head>), and nothing of the web
// beta's share card, privacy page or manifest: CrazyGames hosts the page in
// its own frame and shows its own title, covers and links.

import type { Plugin } from 'vite';

export const CRAZYGAMES_SDK = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';

export function crazyGamesPage(): Plugin {
  return {
    name: 'straitwatch-crazygames-page',
    enforce: 'post',
    transformIndexHtml(html) {
      return html
        .replace('<meta name="app-flavor" content="store" />', '<meta name="app-flavor" content="crazygames" />')
        .replace(/<link rel="manifest"[^>]*>\s*/g, '')
        .replace('</title>', `</title>\n    <script src="${CRAZYGAMES_SDK}"></script>`);
    },
  };
}
