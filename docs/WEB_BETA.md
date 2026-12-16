# Straitwatch web beta

The first public beta of Straitwatch, played in a browser. It is its own build
flavour (`beta`) and its own Vercel project, kept apart from the playtest site
(`td-cargo-ship`) and its play-log store, which stay as they are.

## What is in it

- **All four chapters** (maps 1-20), unlocked in the normal campaign order
  (the player's call, 2026-12-15). Nothing is for sale. (`BETA_CHAPTERS`,
  `src/v3/platform/flavor.ts`; the CrazyGames build keeps chapters 1-2 and
  shows 3-4 as **COMING SOON**.)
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
- **The playtest log store.** The beta never posts to `/api/playlog`; its
  own Vercel project doesn't even have that route. Its play logs and
  feedback go to its own endpoint and store (below).

## Play logs and feedback (the owner's choice, 2026-12-06)

Anonymous, kept apart from the playtest data:

- **Client** (`platform/betaShare.ts`, swapped in as the beta's
  `playlogStore`: `platform/playlogStore.beta.ts`): a random install id (v4
  UUID made in the browser), the run's play log after each wave and at the
  end, with notes/dev/Test Lab parts dropped and the user agent replaced by a
  device class (`ios`, `android`, `mac`, `windows`, `linux`, `other`). Records
  that don't get through are kept (the last 5) and resent at the next launch.
- **Consent:** on first launch a small card over the dimmed menu says what
  is shared, with **Turn off**, **OK** and a Privacy link
  (`showConsentOnce`). It shows on the menu only, so it never covers a run
  or the briefing's Sail button. Logs are on by default (OK);
  **Settings → Share play data** turns them off or on later (off drops
  anything pending).
- **Visits** (Dec 13): one `session` record per device per day (its
  install id, the day, whether it is the device's first visit, the build and
  the device class), sent once the first-launch card is answered OK and on
  each later launch while logs are on. It counts players who opened the game
  and left without starting a run, and players who came back.
- **Errors** (Dec 13): uncaught script errors and promise rejections
  (`watchErrors`, set up before the game starts), while logs are on: the
  message (web addresses removed, 200 characters), up to 6 `file:line`
  frames, the build, and the map and wave on screen. At most 5 a visit,
  each message once.
- **Feedback** (`ui/betaFeedback.ts`): "Send feedback" on the pause menu and
  the result screen opens a plain text box (2,000 characters), sent with the
  map, wave and run id. No voice, ratings or Test Lab tags. Feedback is sent
  even with logs off, since the tester pressed Send.
- **Server** (`deploy/web-beta/api/beta-log.ts`, schema in `_schema.ts`):
  `POST /api/beta-log` takes JSON only, same origin only, at most 1 MB, and
  validates strictly (unknown fields, notes, a raw user agent, a malformed id
  are rejected). Rate limits: 90 records per install per 10 min, 10 feedback
  per install per hour, 120 per source per 10 min (the source is a hash of
  the IP, kept in memory only, never stored). Records go to the beta's own
  private Blob store: `beta/runs/<install>/<run>.json` (overwritten as the run
  goes), `beta/feedback/<install>/<time>-<rand>.json`,
  `beta/sessions/<install>/<day>.json` and
  `beta/errors/<install>/<time>-<rand>.json` (errors: 20 per install per hour). Nothing about the
  sender (IP, headers, user agent) is stored.
- **Reading them** is like the playtest logs, on a protected address only
  (`straitwatch-<hash>-50cals-projects.vercel.app`, or the fixed
  `straitwatch-50cals-projects.vercel.app` that follows production; both
  behind Vercel login): `GET /api/beta-log` (index, `?kind=runs|feedback`),
  `?path=<path>` (one record), `?all=1&kind=feedback&limit=50`
  (`kind`: `runs`, `feedback`, `sessions`, `errors`).
- **The player report** (`deploy/web-beta/api/_report.ts`):
  `GET /api/beta-log?report=1` on the same protected address is a page (the
  fixed link: https://straitwatch-50cals-projects.vercel.app/api/beta-log?report=1): players,
  new and returning, visits that never started a run, runs and minutes; per
  map runs, won / lost / quit / unfinished, median and best wave; how far a
  new player's first run gets; errors grouped by message; the newest
  feedback; card offer and pick counts; devices; players per day.
  `?summary=1` is the same as JSON. It reads the newest 500 runs.
  Unfinished means the player left mid-run (locked the phone, switched apps,
  closed the tab) and never came back to end it; Quit is the menu's Quit.
  The headline is players only. The owner's own play has its own section,
  and test devices are left out and counted at the foot.
- **Owner and test marks** (Dec 16): open the game once with `?owner=1`
  (`?owner=0` undoes it) and that browser's records carry `owner: true`;
  `?test=1` marks a test device the same way. The mark stays on that
  browser and the parameter is taken off the address. Each browser, each
  public address and each home-screen icon has its own storage, so each is
  marked on its own. Automated browsers (`navigator.webdriver`) mark
  themselves as tests, and the endpoint marks anything sent from an address
  that isn't one of the two public ones (previews, the protected address)
  as a test. The owner's devices from before the mark existed are listed in
  `_report.ts` (`OWNER_INSTALLS`).
- **One address** (Dec 16): a new visitor to the old address
  (straitwatch-lake) is moved to straitwatch-game, so one phone doesn't
  become two players. Anyone with a save there, and the home-screen app,
  stay where they are.
- **Delivery**: a run is saved 10 s into its first wave, at each wave's end
  and when the game goes to the background; as the page hides or closes the
  record goes by `sendBeacon` (kept on the device first, and sent again next
  visit if it didn't arrive). A 408 or 429 is retried next visit; other
  rejections are dropped and logged on the server (`beta-log rejected`).
- **Privacy page**: `/privacy.html` (`deploy/web-beta/privacy.html`), linked
  from the first-launch notice, Settings and the top of the menu.

**The Blob store** has to be created by the owner (the tools can't): Vercel →
straitwatch → Storage → Create → Blob, name `straitwatch-beta-logs`, access
**Private**, connect it to the straitwatch project (all environments). Until
then the endpoint answers 503 and the game keeps the records to resend.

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
  Vercel project's real headers and a stand-in `/api/beta-log` that judges
  each post with the endpoint's own schema and plays it on a phone held sideways
  (874x402), upright (the "turn your phone" screen) and a desktop: menu,
  chapters 3-4 open with no flag, Settings, Armory, wave 1 of The Strait, reload and
  Continue, storage refused, the first-launch notice (OK and Turn off), a run log sent, feedback
  from the pause menu, Share play data off (then no log), the privacy page.
  It fails on any error, CSP violation, request off the site or a post the
  schema rejects, and reports the cold-cache download.

## The page and share card

`betaPage` sets the title, description, Open Graph and Twitter/X card
(`summary_large_image`, `og.png` from `deploy/web-beta/og.png`), a `/`
manifest and `robots.txt`. The card's absolute URLs and the canonical link use
`BETA_SITE_URL`, else `SITE_URL` (https://straitwatch-game.vercel.app).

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
`gitSource`, or the dashboard's Redeploy). Deployment URLs and previews are behind Vercel login;
the production domain is public once live.

### The project today

- Vercel project **straitwatch** (team 50cal's projects), root directory
  `deploy/web-beta`, Node 22, not linked to Git.
- Public address: **https://straitwatch-game.vercel.app** (added 2026-12-15;
  plain `straitwatch.vercel.app` belongs to someone else). The first one,
  https://straitwatch-lake.vercel.app, still works.
- The player report has a fixed link, behind Vercel login:
  https://straitwatch-50cals-projects.vercel.app/api/beta-log?report=1
- Until the owner says go, **every** deployment, production included, is
  behind Vercel login (Deployment Protection: Vercel Authentication on "All
  Deployments"), so X can't read the share card yet either.

### Go live

1. Vercel → straitwatch → Settings → Deployment Protection → Vercel
   Authentication: change **All Deployments** to **Standard Protection**
   (all deployments except production domains) → Save. Not "Only Preview
   Deployments": that would leave the per-deployment URLs public, and the
   log endpoint's reads rely on those being behind login. (Or ask a
   session: Vercel MCP `update_project` with `ssoProtection:
   { deploymentType: "all_except_custom_domains" }`.)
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
