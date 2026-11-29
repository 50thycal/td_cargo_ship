# The rollout, chapter 1 (log v79, 2026-11-29)

**What the player said.** All 20 maps are rebuilt to the map and wave rules, but only in the Test Lab; the campaign still played the old waves and bosses. The player's call: move the rebuilt maps into the campaign **one chapter at a time, chapter 1 first, and wait for their OK before the next chapter**. And: "Yes, but then also make sure the new tools are in there too for the Tesla [Test Lab] when I'm doing the campaign as well, make that like a setting where I can play the campaign like the production with them with my Tesla lab settings that we have, so one that I want to have too is level skip so it just skips onto the next one and goes directly to the draft screen. Just gotta help speed things up here."

Three pieces: chapter 1 in the campaign; the Test Lab's tools as a campaign setting; a skip.

## 1. Chapter 1 in the campaign

Chapter 1 is the first five maps of `MAP_ORDER`: **The Strait, The Kesh Hook, Lee of Marrow, The Gauntlet, Harbor Mouth**. Each already had a Test Lab map card that plays the map "as the campaign will": its authored encounters (encounters rev 4, version v1), its boss rounds, and its own convoy (policy `tactical`, no commands on these five).

**How.** `src/v3/data/rollout.ts`:

- `ROLLED_OUT_CHAPTERS = [1]`: the switch. Chapters 2 to 4 are one number each: `[1, 2]` rolls out the Narrows, with nothing else to change (the test lists the chapter and checks every map of it).
- `campaignSetup(map)`: for a map in a listed chapter, the map card's production setup (`mapProduction`): `{ encounters: { rev, version: 'v1' }, convoy: { policy: 'tactical', ... } }`; for any other map, nothing.

The screen's `play()` applies it to a campaign run from wave 1 at the real tempo (not Free Play, a Test Lab card's own setup, a skip to the boss, or a dev preset), exactly as the Test Lab applies it to a card (`applyEncounters`, then `applyConvoy`), and the log records both. **Nothing is decided in the sim.** So:

- a campaign log of a rolled-out map now has `encounters` and `convoy`, and plays the rebuilt waves and bosses;
- a log without them (every campaign run before) replays as it always did.

**Saves, Continue and unlocks.**

- Progress (unlocks, best scores, cleared maps, Armory, Scrap) is not touched: a rolled-out map is unlocked, cleared and scored as before.
- A run saved before this build is a log without `encounters`. `LOG_REPLAYS` is `[76, 79]`: v76 still replays here, so **Continue works and the run goes on with the old waves it started with**, and a new run of the same map plays the rebuilt ones. (Earlier builds listed one version because the sim changed under old logs; this build adds a setup and changes nothing for a log without one.) `tests/v3/fixtures/old-saves/campaign-{kesh,strait}-v76.json` are real saves from the v76 build; `tests/v3/rollout.test.ts` restores them (fingerprint checked), checks they have the old waves, and carries them on.
- The pause menu's **Encounter script** (a tester's view of this wave's encounters, with the designer's notes) is not shown in a plain campaign run, only in the Test Lab, dev mode and with the tools on.
- The Strait's first-run tips ("the basics") stay: they were switched off for any run with a convoy policy, and a rolled-out Strait has one.
- The campaign deals the chapter's weapons in its drafts (the Test Lab's map cards deal every weapon, `allCards`): that is the one difference between a card and the campaign.

## 2. The Test Lab's tools in the campaign

**A setting, off.** "Campaign with Test Lab tools": Test Lab, Tools, Setup (a row with a switch). (Not in Settings: its two columns are full on a small phone, and the Tools sheet is where the lab's other settings live.) It is `LabProgress.campaignTools`, stored with the Test Lab's progress; absent in an older save, so off. Never in the store build. Turning it on turns Playtest notes on.

**What is in** (a campaign run started while it is on; a run in play keeps what it started with):

- **The Test Lab Armory.** The run plays the chapter's Test Lab Armory (`labArmoryLevels`, the editor in Tools) in place of the player's own Armory, as the Test Lab's map cards do. The run's log has the levels (`armory`) and `tools: { chapter, auto }`.
- **Straight in.** The briefing (whose loadout is the player's own Armory, not the one played) is skipped: tapping a map starts it. Every map is open, as in developer mode (the lab has no locks).
- **Notes and ratings.** The pause menu's Add a note, Rate last volley, the Rate wave N row on the draft and the end screen's Review: the campaign's own playtest tools, which the setting turns on.
- **The pause menu's tester view:** the encounter script, and a line saying what is played ("Lab tools · Test Lab Armory, chapter 1 (auto) · nothing is banked").
- **Logs as usual:** every log is stored and sent as any campaign log, and the run's telemetry is recorded as a Test Lab run's (kept on the device); the HUD says LAB TOOLS.
- **Skip wave and Skip map** (below).
- **Nothing banked.** No Scrap, no Armory cards, no best score, no cleared mark, no unlock, no Game Center score: a run with the Test Lab's Armory must not move the real save. The result screen says so. (The player's saves are the same before and after.)

**What is not in:**

- The Test Lab's **Done** check, verdict sheet and scorecard: they belong to a card (a card's version, a tested mark per map) and the campaign has no card to mark. The campaign's own Review (rate and review this run) is what the campaign has, and it is in.
- **Watch mode** and take-over: developer mode's Watch is unchanged (it plays the dev's own setup); the Test Lab's Watch is a card's. A bot-played campaign run is not offered here: the bot's state is not in the log, so it could not be saved and continued.
- The Test Lab's setup sheet, "Bring one now", "Retry wave" and "Skip to boss": they need a card.
- The call-outs level and the other Tools stay as they are (Call-outs is the game's own setting).

## 3. The skip

The player's words: "level skip so it just skips onto the next one and goes directly to the draft screen". The campaign has no draft before a map's first wave (a run starts in wave 1), so "the next draft screen" is the draft after a wave; "level" could be a wave or a map. Both are built, on the pause menu of a run with the tools only (never in plain play), as 44 px keys:

- **Skip wave.** The wave in play ends now, unplayed, and the weapon draft after it opens at once (no clear beat); a pick starts the next wave. What is still to come in it is dropped (launch queue, raiders, encounter sets and call-outs, every threat but the standing rigs and the Citadel).
- **Skip map.** Leaves this map and starts the next in the campaign order, wave 1.

**Recorded, and counted as nothing.**

- Skip wave is a log command, `[step, 'w']` (`skipWave` in `sim/game.ts`, `Recorder.skipWave`), so a log replays exactly, and `tools.skipped` lists the waves. A skipped wave scores nothing (no `200 * wave`), leaves **no wave record** (so no cleared or lost wave in the history, the summary, the scorecard's wave strip or the Scrap tally; the draft's title reads "Wave N skipped" and it has no rating row), changes no lab statistic, and is never a win: it is refused in a boss round or bonus event, in the last wave, in endless, in a Test Lab card's run and in Free Play (`canSkipWave`). The key is greyed there.
- The wave's telemetry phase ends `left` (as a quit's does), not `cleared`.
- Skip map ends the run as a **quit** (no result screen, no win or loss), with `tools.mapSkipped`; its saved run is cleared.
- A run with a skip is not a whole run: `tools/v3/bot-fit/fit.ts` leaves a log with `tools` out of the fit.
- Saves: a skip is a command like a pick, so a run saved after one continues (tested: skip, save, restore). Skip map clears the saved run as Abandon does.

## Bot numbers

The "you" bot, the player's Armory (Quick Reload 5, Armor Plating 4, Stockpile 5), 96 seeds from 900, win rate, ships lost a run and the mean wave reached (boss rounds are waves 11 to 13). **Card**: the Test Lab map card as the lab plays it (every weapon dealt in its drafts). **Card, chapter weapons**: the same card dealing only its chapter's weapons, as the campaign does. **Campaign**: the campaign's run (`tools/v3/rollout/compare.ts`, `playReportRun(..., { campaign: true })`).

| Map | Card | Card, chapter weapons | Campaign |
| --- | --- | --- | --- |
| The Strait | 45.8% · 6.93 · 12.48 | 53.1% · 6.97 · 12.86 | 53.1% · 6.97 · 12.86 |
| The Kesh Hook | 37.5% · 7.06 · 12.78 | 43.8% · 7.05 · 12.90 | 43.8% · 7.05 · 12.90 |
| Lee of Marrow | 91.7% · 4.26 · 13.72 | 93.8% · 4.20 · 13.82 | 93.8% · 4.20 · 13.82 |
| The Gauntlet | 41.7% · 5.67 · 11.38 | 41.7% · 5.83 · 11.44 | 41.7% · 5.83 · 11.44 |
| Harbor Mouth | 24.0% · 6.59 · 10.73 | 32.3% · 6.68 · 10.95 | 32.3% · 6.68 · 10.95 |

The last two columns are the same game: run for run identical on all 480 seeds (`--check` fails otherwise), and the test replays one seed of each map. The first column is the card's numbers from the log v76 audit (strait 45.8, gauntlet 41.7, harbor 24.0, kesh 37.5, marrow 91.7), reproduced to the digit: the sim is unchanged. The card differs from the campaign only by the weapons its drafts deal (the lab deals every weapon so a tester can meet them all): with the chapter's weapons the bot wins 0 to 8 points more, most on Harbor Mouth and the Strait. The Test Lab's map-lab baseline was rewritten with `--write` (log version only; every stored run replays to the same state, score and telemetry).

## Files

`src/v3/data/rollout.ts` (new), `sim/game.ts` (`skipWave`, `canSkipWave`, `finishWave`), `sim/playlog.ts` (the `'w'` command, `tools`, `LOG_REPLAYS`), `sim/mapReportPlay.ts` (`campaign`, `chapterCards`), `ui/app.ts`, `ui/lab.ts`, `ui/style.css`, `data/mapHistory.ts`, `data/lab.ts` (Ready to test); tests `tests/v3/rollout.test.ts`; `e2e/v3-rollout.mjs`; `tools/v3/rollout/compare.ts`.

## Screenshots (874 x 402 @2x)

- `img/rollout/tools-switch.png`: Test Lab, Tools, the switch (on).
- `img/rollout/pause-tools.png`: the pause menu of a run with the tools: Skip wave and Skip map (44 px), the line saying what is played and that nothing is banked, LAB TOOLS in the HUD.
- `img/rollout/draft-after-skip.png`: the draft straight after Skip wave ("Wave 1 skipped").
