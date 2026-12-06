# Straitwatch web beta

The first public beta of Straitwatch, played in a browser. It is its own build
flavour (`beta`) and its own Vercel project, kept apart from the playtest site
(`td-cargo-ship`) and its play-log store, which stay as they are.

## What is in it

- **Chapters 1 and 2** (maps 1-10), unlocked in the normal campaign order.
  Chapters 3 and 4 show in the menu, locked, flagged **COMING SOON**. Tapping
  one says so. Nothing is for sale.
- Chapter 2 plays its **rebuilt** waves and bosses by default (the Test Lab
  version). Set at build time with `BETA_ROLLOUT`: `2` (default), `none`, or
  e.g. `2,3`. Since log v97 the main campaign's rollout
  (`src/v3/data/rollout.ts` `ROLLED_OUT_CHAPTERS`) is chapters 1-4, so every
  build plays chapters 2-4 rebuilt and `BETA_ROLLOUT` adds nothing (`none` no
  longer brings back the old chapter 2).
- The normal Armory, unlocks and economy, the briefing, tips, call-outs,
  sound, Endless mode after a cleared map, Continue for a run left mid-game.
- Saves stay in the browser (`localStorage`). With storage refused (private
  mode), the game still plays; nothing is kept.

## What is out of it

Everything the App Store build strips (`--mode store`): playtest notes and
ratings, log upload and download, developer mode, the in-game keyboard, the
Test Lab, campaign tools (Skip wave / Skip map). On top of that:

- **Free Play** (any map, any wave, any weapon): a test tool, no button.
- **Purchases and Game Center**: no native code at all; Capacitor is stubbed
  out of the bundle (`deploy/web-beta/capacitor-core.stub.ts`).
- **Watch mode** (a bot plays the run) and the bot's code.
- The page's test hook (`window.__v3`).
- **No telemetry.** The beta sends nothing anywhere: the play-log module is
  the store build's no-op (`platform/playlogStore.store.ts`), and the page's
  Content-Security-Policy only allows its own address (`connect-src 'self'`).
  It never posts to `/api/playlog` (the playtest log store), and the beta's
  Vercel project has no API routes at all.

## How the dev code is cut out

The store flavour already makes every dev path unreachable (`!STORE`), but
class methods are never tree-shaken, so their code would still ship.
`deploy/web-beta/plugin.ts` (`betaStrip`) rewrites `src/v3/ui/app.ts` before it
is compiled, in the beta build only:

- `STRIP_METHODS`: App methods reachable only from dev, notes, Test Lab,
  Watch or Free Play paths get an empty body;
- `REPLACE_METHODS`: `startWatch` and `openWaveRate` get the body they have
  with those off;
- `FOLD_FIELDS` / `TEXT_FOLDS`: reads of `this.dev`, `this.labRun`, ... and
  calls like `campaignToolsOn()` become constants, so the minifier drops the
  branches behind them;
- `NO_SIDE_EFFECTS`: dev, Test Lab and bot modules are marked side-effect
  free, so Rollup keeps only what the beta calls.

`node deploy/web-beta/find-dead.mjs` lists methods left with no caller, to add.
A renamed method or field only warns at build time; then
**`npm run check:beta`** fails if the code it guarded is back.

## Checks

- `npm run build:beta`: `tsc`, then `vite build --mode beta` into
  `dist-beta/`.
- `npm run check:beta` (`deploy/web-beta/check.mjs`, also in CI): greps the
  built files for dev and Test Lab tools, purchase and native code, the
  log endpoint, Blob, claude.ai and deployment addresses, tokens, env values
  and emails; allows only the privacy-policy link; checks the share card,
  manifest and `og.png` (1200x630).
- `npm run e2e:beta` (`e2e/web-beta.mjs`): serves `dist-beta/` with the
  Vercel project's real headers and plays it on a phone held sideways
  (874x402), upright (the "turn your phone" screen) and a desktop: menu,
  chapter 3 coming soon, Settings, Armory, wave 1 of The Strait, reload and
  Continue, storage refused. It fails on any error, CSP violation or request
  off the site, and reports the cold-cache download.

## The page and share card

`betaPage` sets the title, description, Open Graph and Twitter/X card
(`summary_large_image`, `og.png` from `deploy/web-beta/og.png`), a `/`
manifest and `robots.txt`. The card's absolute URLs use `BETA_SITE_URL`, else
Vercel's `VERCEL_PROJECT_PRODUCTION_URL`.

## Deploy (Vercel)

`deploy/web-beta/vercel.json` is the beta project's whole config: its root
directory is `deploy/web-beta`, so the repo's `api/` folder (the play-log
function) is not part of it. It installs and builds from the repo root, runs
`check:beta` (a failing check fails the deploy), and serves `dist-beta`.

Headers on every response: a strict Content-Security-Policy (`default-src
'self'`, scripts from the site only, no inline scripts, no frames, no
connections off the site, `frame-ancestors 'none'`,
`upgrade-insecure-requests`), HSTS, `X-Content-Type-Options: nosniff`,
`X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, a Permissions-Policy
that turns off camera, microphone, location, payment and sensors, and
same-origin COOP/CORP. Vercel serves HTTPS only (http redirects).
`/assets/*` is cached for a year (hashed names).

The project is not linked to Git, so merges don't publish anything: a deploy
is made on purpose, from a pushed commit (Vercel MCP `create_deployment` with
`gitSource`, or the dashboard's Redeploy). Previews are behind Vercel login;
production is public.

### The project today

- Vercel project **straitwatch** (team 50cal's projects), root directory
  `deploy/web-beta`, Node 22, not linked to Git.
- Public address: **https://straitwatch-lake.vercel.app** (plain
  `straitwatch.vercel.app` belongs to someone else).
- Until the owner says go, **every** deployment, production included, is
  behind Vercel login (Deployment Protection: Vercel Authentication on "All
  Deployments"), so X can't read the share card yet either.

### Go live

1. Vercel → straitwatch → Settings → Deployment Protection → Vercel
   Authentication: change **All Deployments** to **Only Preview
   Deployments** → Save. (Or ask a session: Vercel MCP `update_project`
   with `ssoProtection: { deploymentType: "preview" }`.)
2. Open https://straitwatch-lake.vercel.app in a private window: the game
   loads without a login.
3. Optional: check the card in a link-preview tool, then post.

### Ship a new beta build

From a pushed commit (normally the base branch after a merge):
`create_deployment` with `gitSource {type: github, org: 50thycal, repo:
td_cargo_ship, ref: <branch>}`, project `straitwatch`, `target:
production`. Or Vercel → straitwatch → Deployments → ⋯ → Redeploy. The
build runs `check:beta`; a failing check fails the deploy and the live site
stays as it was.

### A custom domain

Vercel → straitwatch → Settings → Domains → Add (buy one there, or point an
existing one's DNS as Vercel shows). Then set the project's environment
variable `BETA_SITE_URL` to `https://<domain>` and redeploy, so the share
card names it.
