# Playtest bounties (web beta)

A real player wins a playtest bounty (poidh or similar) with one screenshot; a
scammer with an edited share card or a made-up score can't. The server decides
who scored, never the screenshot or the browser.

Why: in the Proof or Rug contest (Dec 2026) scores lived in the player's browser
and the share card could show any number by editing its link.

## How it works

1. **Handle.** The web beta's menu has a small **Bounty** button (it shows the
   handle once set). It opens a sheet with one optional field: the player's X
   handle. Stored bare and lower case (`@Cal_Van` → `cal_van`), remembered on
   the device. A game link with `?bounty=POIDH1599` tags the device's runs with
   that bounty for 30 days and, with no handle yet, opens the sheet once.
2. **Run start.** A campaign run played with a handle set calls
   `POST /api/run/start` (`deploy/web-beta/api/run/start.ts`). The server
   issues the run id (128 random bits) and takes **its own** time as the start.
3. **Run end.** The result screen calls `POST /api/run/end` with the score,
   wave and a small digest of the run (waves and their game times and scores,
   ships, kills, damage taken, weapons, the play log id). The server refuses a
   run id it didn't issue (404), a run already ended (409; a cleared map carried
   on into Endless may end once more, further on) and a run ended faster than
   4 s a cleared wave (422). It makes the claim code
   `base32(HMAC_SHA256(BOUNTY_SECRET, runId|handle|score|wave)).slice(0, 8)`,
   shown `XXXX-XXXX`, and stores the run with its sanity flags.
4. **End screen.** Under the title: the bounty score code (the handle's whole
   score so far; see "Post once, when done" below), the handle, bounty score,
   this run's score and wave, the bounty tag and **@CalvinBuilding**. If the end can't reach the server it
   says so with a **Retry**; the game never makes a code itself.

Only the web beta (`BETA_SHARE`) has any of this: not the iOS app, the playtest
site or the CrazyGames build (`check:crazygames` fails on `/api/run/`).

Records live in the beta's own Blob store (the one `/api/beta-log` uses) under
`bounty/`, so the beta-log index and report never count them.

## Bounty score (the playtest bounty: maps 1-5)

The first bounty is the campaign's chapter 1 (Home Waters, maps 1-5). Each
handle's score is worked out on the server from its logged runs in that bounty
(`standing`, `deploy/web-beta/api/_bounty.ts`), never from the browser's save:

    bounty score =   100 x waves cleared (1-10, counted once per map:
                           the most waves one run cleared there)
                 + 2,000 x maps cleared (wave 10)
                 + 3,000 x maps whose boss rounds were beaten
                 +   500 x new Armory cards unlocked in bounty runs
                 + (best single-run score on each map) / 10

- **Any order.** Any of maps 1-5 counts: each map's clear, boss and best
  score count wherever the player started (Dec 21, the owner's call: a
  player can claim whenever, and the score is worked out from all their
  logged play).
- **The score climbs wave by wave** (Dec 22, the owner's call), so players see
  progress during a map, not only at its clear. Each wave counts once per map:
  replaying a map's early waves adds nothing, and a map's ten waves (1,000)
  are worth half its clear.
- **Banked between waves.** The game sends each bounty run's progress at every
  wave's end (an end with result `quit`), and again when the run is left
  partway; the server takes a later end of the same run further on (up to
  `MAX_ENDS`), so waves cleared count even if the run never finishes. A lost
  run is over. Each end is checked and flagged the same way.
- **During play** the "Wave N cleared" stamp says what the wave added:
  *Bounty score 11,114 (+100)* (worked out from the last score the server
  sent, `projectScore`; the server's own count comes back as the wave banks).
  Nothing when the wave added nothing.
- **Progress first, skill second.** One more map and its boss is 6,000 with its
  waves: more than a whole map's score (25-40k) is worth at /10.
- **Endless doesn't pad it.** A cleared map carried on into Endless keeps the
  score it had at the clear.
- **Cards** are the ones a run unlocked (new to the player, not repeats), at
  most 3 a run (the run's card, a first clear's, the boss rounds').
- **Ties**: more maps cleared, then fewer runs.

Worked examples:

- Clears maps 1-3, beats the bosses on maps 1 and 2, unlocks 3 cards, best
  scores 30,000 / 28,000 / 31,000 and 12,000 on map 4 (4 waves there): 3,400
  (34 waves) + 6,000 + 6,000 + 1,500 + 10,100 = **27,000**.
- Clears all five, beats 2 bosses, unlocks 5 cards, 25,000 best on each:
  5,000 + 10,000 + 6,000 + 2,500 + 12,500 = **36,000**.

**Post once, when done.** A player doesn't post every run. Their bounty score
adds up all their logged runs, and it has its own code, the **bounty score
code**: base32(HMAC-SHA256(BOUNTY_SECRET, `score|handle|bounty|score`)), 8
characters, shown as XXXX-XXXX. The end screen shows it big (in place of the
run's claim code, which the owner's desk still has), and the Bounty sheet shows
it under the score. They post one screenshot of it when they're done playing;
their latest code counts. Each code the server makes is kept under
`bounty/scores/<code>.json` with the score it stands for, so the owner's desk
(`&code=XXXX-XXXX`) finds a posted code even after the player played on, and
says whether their score has changed since.

Players see their bounty score beside that code on the end screen (a tap
opens the Bounty sheet). The Bounty sheet (menu button) shows their score big,
the breakdown behind a tap (maps cleared, bosses, cards, best scores, each map,
and the next thing to clear), and the rule behind "How the bounty score
works". The sheet asks `GET /api/run/standing?handle=&bounty=` (public, a
handle's score parts only: no runs, codes, flags or devices). The owner's
board: `/api/run/verify?key=OWNER_KEY&board=POIDH1599`. A claim code's page
shows that handle's score too.

Only the five Home Waters maps count: runs on map 6 and later still get a claim
code (marked "This map isn't part of the bounty" on the end screen) but add
nothing to the score, and their cards don't count either.

Player line: *"The bounty is for the first area, Home Waters: maps 1 to 5,
in any order. Maps after map 5 don't count. Each wave cleared 100 (once per
map: replaying a wave you've cleared there adds nothing), each map cleared
2,000, each boss beaten 3,000, each new Armory card 500, plus your best score on each map ÷ 10.
Your score adds up all your runs. Highest verified bounty score wins."*

## Runs before the handle, and the first-run question

- **The first run asks once.** Before the first Sail on a device with no
  handle, the game asks "Playing for the bounty?". *Yes, add my handle* opens
  the handle sheet and the run starts when it closes; *Just play* starts the
  run. Either way it isn't asked again; the Bounty button stays on the menu.
- **Runs before the handle still count.** With play data shared, every
  campaign run gets a server run id at its start even with no handle
  (`/api/run/start` without `handle`), filed under the browser's install id
  (`bounty/anon/<install>/`). Its end is checked and flagged the same way but
  makes no code. When the player saves a handle, `POST /api/run/claim
  {install, handle}` attaches that install's handle-less runs to the handle
  and makes their codes; the owner's page marks them "claimed later".
- **Why that stays tamper-safe.** A claimed run is the same run, timed by the
  same server clock from its start, with the same flags; only a run with no
  handle can be claimed, so a run never moves between handles; and the
  install id is a random id that lives only in that browser's storage. What
  can't count: a run started before this shipped (no server start, so no
  server time), such as a saved run resumed later.

## Sanity flags (flag, don't refuse)

Flagged runs get asked for a short run video; clean runs win on the screenshot.

| Flag | When |
| --- | --- |
| too_fast | under 12 s of real time a cleared wave (waves take 28-70 s of game time in the beta's logs, and players top out at 2x) |
| faster_than_game | more game time than real time allows at 2x |
| short_waves | under 24 s of game time a cleared wave |
| no_damage | 5+ waves with no damage taken and no ship lost |
| score_mismatch | score above what the waves, ships and events allow, a wave's score below the one before, or the end below the last wave's |
| duration_mismatch | the game's clock says over a minute longer than the server saw |
| many_runs | 20+ runs from one handle in an hour |
| shared_device | one device (install id) played under 3+ handles |

Owner (`?owner=1`) and test runs (`?test=1`, an automated browser, or any address
but the two public ones, so every preview run) are stored marked and left out of
a bounty's list.

## The owner's desk

`/api/run/verify?key=OWNER_KEY` (a page in a browser, JSON with `&format=json`):

- `&code=ABCD-EFGH`: the run behind a code (handle, score, wave, map, time,
  flags), and whether it verifies (the code is made again from the stored run).
  An edited or made-up code finds nothing.
- `&bounty=POIDH1599`: that bounty's runs, best first, flags shown. `&all=1`
  adds owner and test runs, `&open=1` runs not ended. `&bounty=none`: runs with
  no tag.
- nothing else: the bounty tags seen so far.

## The claim check (read only, no key)

`/api/run/check` gives a Claude session (or anyone signed in to the Vercel
team) what a claim check needs, without the owner key:

- `&code=XXXX-XXXX`: whether a bounty score code verifies, the score it
  stood for, and the facts below for its handle.
- `&handle=x&bounty=HOMEWATERS1`: the same facts for a handle.
- `&board=HOMEWATERS1`: the bounty's board.

For a handle it returns its standing now, every run (open ones too) with
flags, waves, time and score, each device it played on with the other
handles seen there, and the play logs those devices shared, plus a `facts`
summary (flagged runs by flag, devices, other handles, play logs shared).

It only reads. It answers only on a deployment's own URL
(`straitwatch-<id>-50cals-projects.vercel.app`), which the project's
Vercel Authentication (Standard Protection) guards, so it needs no key;
the game's public domains and branch aliases get a 404. Claude reaches it
through the Vercel connector, which signs in for it. If Standard Protection
is ever turned off, the check stops being private: turn it back on.

## Setting it up (Vercel project `straitwatch`)

Two environment variables, set as **Sensitive**, for Production (and Preview to
test on a preview):

- `BOUNTY_SECRET`: 32+ random characters (`openssl rand -base64 32`). Without
  it, run ends answer 503 and no code is made.
- `OWNER_KEY`: 24+ random characters, kept to yourself. Without it the desk
  stays shut.

Redeploy after setting them. If either leaks, rotate it between bounties: old
codes stop verifying with a new `BOUNTY_SECRET`.

## Bounty text

- "The bounty is for the first area, Home Waters: maps 1 to 5."
- "Play at https://straitwatch-game.vercel.app/?bounty=POIDH1599. Tap Bounty on
  the menu and enter your X handle before the run: no handle, not eligible."
- "Post a screenshot of your end screen with the claim code."
- "Highest bounty score on the game's run log wins (it's on your end screen). No valid code, no claim."
- "Top runs may be asked for a short video."

## Honest limits

A determined cheater can still script the game itself and play "for real"
through the API. Timing checks and the digest make that harder, not impossible;
the video ask on flagged runs is the backstop. A stronger check, if a bounty
gets big: the play log (`playLog` on the run) replays exactly, so the winner's
score can be re-run from their inputs with the sim's own replay
(`replayTo`, `src/v3/sim/playlog.ts`). Not built yet.
