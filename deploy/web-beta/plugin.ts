// The public web beta's build plugins (vite.config.ts, `--mode beta`;
// docs/WEB_BETA.md). Build layer only: nothing here changes how the game
// plays, only what ships in the beta's bundle and page.
//
// - betaRollout: which chapters past 1 the beta plays rebuilt (BETA_ROLLOUT).
// - betaPage: the page's title, description and share card (Open Graph and
//   Twitter/X), the web app manifest, and the share image.
// - betaStrip: cuts the developer, playtest and Test Lab code out of the
//   bundle. The store flavour already makes all of it unreachable (every
//   entry is behind `!STORE`), but class methods are never tree-shaken, so
//   their code (and the modules only they use) would still ship. This
//   replaces the bodies of the App methods in STRIP_METHODS with `return
//   undefined` before the TypeScript is compiled; Rollup then drops the
//   modules nothing else uses. check.mjs greps the built bundle to prove it.

import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import ts from 'typescript';
import type { Plugin, ResolvedConfig } from 'vite';

const HERE = dirname(new URL(import.meta.url).pathname);

/** The chapters past 1 the beta plays rebuilt: BETA_ROLLOUT, e.g. "2"
 *  (default: the rebuilt chapter 2), "2,3", or "none" (the old ones). */
export function betaRollout(env: string | undefined = process.env.BETA_ROLLOUT): number[] {
  const raw = (env ?? '2').trim();
  if (raw === '' || raw === 'none') return [];
  const list = raw.split(',').map((x) => Number(x.trim()));
  if (list.some((n) => !Number.isInteger(n) || n < 2 || n > 4)) throw new Error(`BETA_ROLLOUT must be "none" or chapters 2-4 like "2,3", not "${raw}"`);
  return [...new Set(list)].sort();
}

/** The game's public address (plain straitwatch.vercel.app belongs to
 *  someone else; straitwatch-lake.vercel.app still works too). */
export const SITE_URL = 'https://straitwatch-game.vercel.app';

/** The address for the share card's absolute URLs and the canonical link (X
 *  needs them absolute): BETA_SITE_URL, else SITE_URL. Not Vercel's
 *  VERCEL_PROJECT_PRODUCTION_URL, which could pick either production domain. */
export function betaSiteUrl(): string {
  const explicit = process.env.BETA_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  return SITE_URL;
}

export const SHARE = {
  title: 'Straitwatch: free convoy defence in your browser',
  description: 'Escort the convoy through the strait. A tactical convoy-defence game: read the attack, pick your weapons, and get every ship home. Free in your browser, no sign-up.',
  imageAlt: 'Straitwatch: a convoy under attack in a narrow strait',
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function betaPage(): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'straitwatch-beta-page',
    enforce: 'post',
    configResolved(c) {
      config = c;
    },
    transformIndexHtml(html) {
      const site = betaSiteUrl();
      const meta = [
        `<meta name="description" content="${esc(SHARE.description)}" />`,
        `<link rel="canonical" href="${site}/" />`,
        `<meta property="og:type" content="website" />`,
        `<meta property="og:site_name" content="Straitwatch" />`,
        `<meta property="og:title" content="${esc(SHARE.title)}" />`,
        `<meta property="og:description" content="${esc(SHARE.description)}" />`,
        `<meta property="og:url" content="${site}/" />`,
        `<meta property="og:image" content="${site}/og.png" />`,
        `<meta property="og:image:width" content="1200" />`,
        `<meta property="og:image:height" content="630" />`,
        `<meta property="og:image:alt" content="${esc(SHARE.imageAlt)}" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
        `<meta name="twitter:title" content="${esc(SHARE.title)}" />`,
        `<meta name="twitter:description" content="${esc(SHARE.description)}" />`,
        `<meta name="twitter:image" content="${site}/og.png" />`,
        `<meta name="twitter:image:alt" content="${esc(SHARE.imageAlt)}" />`,
        `<meta name="robots" content="index,follow" />`,
      ].join('\n    ');
      return html
        .replace(/<title>[^<]*<\/title>/, `<title>Straitwatch · Convoy defence</title>\n    ${meta}`)
        .replace('<meta name="app-flavor" content="store" />', '<meta name="app-flavor" content="beta" />')
        .replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n    <meta name="referrer" content="no-referrer" />')
        // The privacy page's link, top centre of the menu only (clear of the
        // status line, the Armory and Settings, and the map cards).
        .replace('</head>', `    <style>#beta-privacy{display:none;position:fixed;left:50%;transform:translateX(-50%);top:max(8px,env(safe-area-inset-top));z-index:50;padding:4px 8px;font:12px system-ui,sans-serif;color:#7f939d}body:has(.open[data-screen="menu"]) #beta-privacy{display:block}body:has(.beta-fb) #beta-privacy{display:none!important}</style>\n  </head>`)
        .replace('<body>', '<body>\n    <a id="beta-privacy" href="./privacy.html" target="_blank" rel="noopener">Privacy</a>');
    },
    closeBundle() {
      // After the public folder is copied: the beta's own manifest (the
      // playtest one starts at /v3.html, which the beta doesn't have), the
      // share image and robots.txt.
      const out = config.build.outDir.startsWith('/') ? config.build.outDir : join(config.root, config.build.outDir);
      if (!existsSync(out)) mkdirSync(out, { recursive: true });
      const manifest = {
        name: 'Straitwatch',
        short_name: 'Straitwatch',
        description: SHARE.description,
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#050b11',
        theme_color: '#070d12',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      };
      writeFileSync(join(out, 'manifest.webmanifest'), `${JSON.stringify(manifest, null, 2)}\n`);
      copyFileSync(join(HERE, 'og.png'), join(out, 'og.png'));
      copyFileSync(join(HERE, 'privacy.html'), join(out, 'privacy.html'));
      writeFileSync(join(out, 'robots.txt'), 'User-agent: *\nAllow: /\n');
    },
  };
}

/** App methods (src/v3/ui/app.ts) whose bodies the beta replaces: each is
 *  reachable only from developer, playtest-note, Free Play, Watch/bot or
 *  Test Lab paths, all of which the store flavour already turns off. Found
 *  with find-dead.mjs (a method whose name no live code in the store bundle
 *  mentions). A name missing from app.ts only warns; check.mjs then fails
 *  if the code it guarded is back in the bundle. */
export const STRIP_METHODS: readonly string[] = [
  // The Test Lab and its screens.
  'showLab', 'showLabArmory', 'showMapNotes', 'showMapLab', 'startLab', 'openLabSetup', 'showLabVerdict', 'markLabDone', 'labReviewNote', 'showLabReport',
  'labJumps', 'labRetry', 'labSkipToBoss', 'sealForJump', 'encounterScript',
  // Campaign tools (Skip wave / Skip map).
  'toolsLine', 'toolsActions', 'skipWaveNow', 'skipMapNow', 'setTools',
  // Playtest notes, ratings and run reviews.
  'openNote', 'openRate', 'openMenuNote', 'waveRateEl', 'showReview', 'reviewNote', 'resendReview',
  // Developer mode, its panel, the sound board, Watch mode's bot choice.
  'devPanel', 'setDev', 'showSoundBoard', 'personaRow', 'watchActions', 'retryWave',
  // Free Play's any-map, any-weapon setup (no Free Play button in the beta).
  'showFreePlay',
  // The full-game purchase screen (nothing is sold in the beta).
  'showUnlock',
  // Left with no caller once the above are gone (find-dead.mjs).
  'dialogButtons', 'resumeFromDialog', 'reviewRun', 'showBannerSoon', 'startPlayback', 'labStats', 'startGhost', 'botDraft', 'showMoment', 'telWanted', 'toolsOn',
];

/** App fields the beta reads as constants: each is only ever set on from a
 *  developer, playtest-note, Test Lab, campaign-tools or Free Play path, all
 *  off in this flavour (and a fresh beta save has no such run to resume).
 *  Folding the reads lets the minifier drop the branches behind them.
 *  Writes (`this.dev = …`) are left alone. */
export const FOLD_FIELDS: Readonly<Record<string, string>> = {
  dev: 'false',
  bot: 'null',
  labWatch: 'false',
  notesOn: 'false',
  labRun: 'null',
  tools: 'null',
  skips: 'false',
  free: 'null',
};

/** Calls and expressions the beta reads as constants, for the same reason
 *  (the Test Lab's campaign tools, its telemetry, and the saved-run labels
 *  for kinds of run the beta can't start). [pattern, replacement]. */
export const TEXT_FOLDS: readonly (readonly [RegExp, string])[] = [
  [/this\.toolsOn\(\)/g, '(false)'],
  [/(?<![.\w$])campaignToolsOn\(\)/g, '(false)'],
  [/this\.telWanted\([^()]*(?:\([^()]*\))?[^()]*\)/g, '(false)'],
  [/save\.kind === 'lab' \? 'Test Lab' : save\.kind === 'free' \? 'Free Play' : /g, ''],
  // play(): a Watch run is only ever asked for by a Test Lab card.
  [/labWatch = labWatch && !!lab;/g, 'labWatch = false;'],
];

/** Modules whose top-level code the beta doesn't need run when nothing of
 *  theirs is used (developer, Test Lab, notes and bot modules: tables
 *  checked at load, settings read at load). Rollup then keeps only what the
 *  beta actually calls. */
export const NO_SIDE_EFFECTS = /src\/v3\/(sim\/(mimic|telemetry|feedback|labDocs|mapAnalytics)|ui\/(dev|lab|notes|labArmory|mapLab)|data\/(labArmory|mapHistory))\.ts$/;

export function foldText(source: string, folds: readonly (readonly [RegExp, string])[]): { code: string; missing: string[] } {
  let code = source;
  const missing: string[] = [];
  for (const [re, value] of folds) {
    let n = 0;
    code = code.replace(re, () => {
      n++;
      return value;
    });
    if (!n) missing.push(String(re));
  }
  return { code, missing };
}

/** Replace reads of `this.<field>` with a constant (not assignments). */
export function foldFields(source: string, fields: Readonly<Record<string, string>>): { code: string; missing: string[] } {
  let code = source;
  const missing: string[] = [];
  for (const [field, value] of Object.entries(fields)) {
    const re = new RegExp(`this\\.${field}(?![A-Za-z0-9_$])(?!\\s*(?:=(?!=)|\\+=|-=|\\|\\|=|&&=|\\?\\?=))`, 'g');
    let n = 0;
    code = code.replace(re, () => {
      n++;
      return `(${value})`;
    });
    if (!n) missing.push(field);
  }
  return { code, missing };
}

/** App methods given a smaller body in the beta. Watch mode (a bot plays
 *  the run) is a developer and Test Lab tool: without it, starting a run
 *  just hands the controls to the player, and the bot's code stays out. */
export const REPLACE_METHODS: Readonly<Record<string, string>> = {
  // A cleared wave asks for a playtest rating only with notes on: never here.
  openWaveRate: `{
    this.openDraft(g);
  }`,
  startWatch: `{
    this.bot = null;
    this.control = 'you';
    this.labWatch = false;
    this.useSpeedSteps(SPEED_STEPS);
    this.root.classList.remove('watching', 'watch-lab');
    this.syncControl();
  }`,
};

const APP_FILE = /src\/v3\/ui\/app\.ts$/;

/** Replace the bodies of the named methods of every class in `source`. */
export function stripMethods(source: string, names: readonly string[], file = 'app.ts', bodies: Readonly<Record<string, string>> = {}, hooks: readonly string[] = []): { code: string; missing: string[] } {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const want = new Set([...names, ...Object.keys(bodies)]);
  const found = new Set<string>();
  const edits: { start: number; end: number; text: string }[] = [];
  const visit = (node: ts.Node) => {
    if ((ts.isMethodDeclaration(node) || ts.isGetAccessorDeclaration(node)) && node.body && node.name && ts.isIdentifier(node.name) && want.has(node.name.text)) {
      found.add(node.name.text);
      edits.push({ start: node.body.getStart(sf), end: node.body.getEnd(), text: bodies[node.name.text] ?? '{ return undefined as never; }' });
      return;
    }
    // `(window as …).__v3 = { … }`: a test hook on the page's global.
    if (ts.isExpressionStatement(node) && ts.isBinaryExpression(node.expression) && node.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      const left = node.expression.left;
      if (ts.isPropertyAccessExpression(left) && hooks.includes(left.name.text)) {
        found.add(left.name.text);
        edits.push({ start: node.getStart(sf), end: node.getEnd(), text: '' });
        return;
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  let code = source;
  for (const e of edits.sort((a, b) => b.start - a.start)) code = `${code.slice(0, e.start)}${e.text}${code.slice(e.end)}`;
  return { code, missing: [...want, ...hooks].filter((n) => !found.has(n)) };
}

/** Globals the page sets for browser tests (e2e), not in the beta. */
export const STRIP_HOOKS: readonly string[] = ['__v3'];

/** find-dead.mjs: extra names to try, comma separated. */
const EXTRA = (process.env.BETA_STRIP_EXTRA ?? '').split(',').map((s) => s.trim()).filter(Boolean);

export function betaStrip(names: readonly string[] = [...STRIP_METHODS, ...EXTRA]): Plugin {
  return {
    name: 'straitwatch-beta-strip',
    enforce: 'pre',
    transform(code, id) {
      if (NO_SIDE_EFFECTS.test(id.split('?')[0])) return { code, map: null, moduleSideEffects: false };
      if (!APP_FILE.test(id.split('?')[0])) return null;
      const stripped = stripMethods(code, names, 'app.ts', REPLACE_METHODS, STRIP_HOOKS);
      if (stripped.missing.length) this.warn(`web beta: no App method named ${stripped.missing.join(', ')} to strip (renamed? update deploy/web-beta/plugin.ts STRIP_METHODS)`);
      const folded = foldFields(stripped.code, FOLD_FIELDS);
      if (folded.missing.length) this.warn(`web beta: no App field read ${folded.missing.join(', ')} to fold (renamed? update deploy/web-beta/plugin.ts FOLD_FIELDS)`);
      const text = foldText(folded.code, TEXT_FOLDS);
      if (text.missing.length) this.warn(`web beta: nothing in app.ts matches ${text.missing.join(', ')} (update deploy/web-beta/plugin.ts TEXT_FOLDS)`);
      return { code: text.code, map: null };
    },
  };
}
