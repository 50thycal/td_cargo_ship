# The rollout

## Dec 8 tuning (log v101)

**What the player said.** On the hub, `r40-ch2-bands` (the rebuilt chapter 2 maps the bot finds too easy, before the public web beta): "Tune chapter 2 now, you play it after". The web beta (`BETA_CHAPTERS`, `src/v3/platform/flavor.ts`) ships chapters 1-2, so this is what the beta plays.

**Target.** The "you" bot (BOT_REV 6), the player's rebased Armory (Quick Reload 5, Armor Plating 3, Supply Lines 4), the campaign's run (`tools/v3/map-report/quick.ts --armory=rebased --campaign`, with `--skip=1-5`, the player's own setup, and without): about 65% won, both setups inside the chapter's band (rule `m-difficulty`, 50-70%). The Island (65% / 50% on the first read) is left as it is.

**How.** `src/v3/data/encounters.ts` `TUNE_V101`: beats added on top of an encounter's own, keyed by encounter id (as `BUSY`, the filler, is), each marked `since: 101` (a new Beat field). `liveBeats` (in the same file, called by `sim/game.ts` and the pause screen's encounter script) leaves a beat out when the log is older than its `since` (`Game.logV`), so a log of 81-100 replays its waves as they were (`LOG_REPLAYS` 81-101; `quick.ts --log=100` reads the old waves on this build). The rules held to:

- only enemies the map already sends, out of launchers that already fire them (its own `kinds`): more swarms, a second shell or salvo, a second launcher of a missile the encounter already fires; no new enemy kind;
- waves 4-10 only (Saltgate 6-10), never waves 1-3 (new players);
- no boss round changes (the Shield Wall, the Gatecrashers, the Supply Raid, the Behemoth's jet strike and red sub pack are as they were);
- each map's own problem: the Needle's fire goes into the queue at the mouth (`aim: 'near'`), Saltgate's at the ship held in a lock (`'lock'`; wave 7, the one wave of ten not aimed at the locks, stays so), the Archipelago's through the gaps and from behind, the Behemoth's at the convoy (never `'vip'`: the tanker's strikes are as they were).

The added fire is on top of the wave by design (rule w-budget's "no bigger than the shared wave" is read before 101 in its tests, as the Dreadnought's patrol is).

**What changed, map by map.**

- **The Needle of Bosk.** Wave 4 a swarm off the south headland at the queue, a shell off the north headland, a swarm off the west silo; 5 a shell off the north headland and a swarm off the west silo; 6 two shells off the north headland, a swarm off the south headland, a guided missile off the east silo at the lead ship; 7 a cluster over the queue and a swarm; 8 two shells, a guided missile off the east silo, a swarm; 9 a cluster over the queue and a swarm; 10 two shells, a guided missile off the west silo, a swarm.
- **Saltgate Canal.** Wave 6 two shells off the east shore at the lock; 7 (not at the locks) a sub salvo of three from the west sea at the rear, a guided missile off the east shore at the lead ship, a swarm off the west shore; 8 two shells off the east shore, a guided missile off the silo over the west lock, a swarm off the east lock's silo; 9 a sub salvo of three from the east sea, a guided missile off the east shore, a swarm off the west shore, all at the lock; 10 a sub salvo of three from the west sea, two guided missiles off the east shore, two shells off the west shore, a swarm off the east lock's silo. (Waves 4-5 got nothing: a first try there cost the every-wave setup 30 points against the skip's 10.)
- **The Archipelago.** Wave 4 a shell off the north-east shore at the rear and a swarm off the middle islet; 5 a sub salvo in the east gap; 6 a sub salvo in the west gap at the rear; 7 a sub salvo in the east gap and a guided missile off the east islet at the lead ship; 8 a shell off the north-east shore and a swarm off the middle islet; 9 a sub salvo in the east gap and a guided missile off the east islet; 10 a sub salvo in the west gap and a guided missile off the middle islet at the rear.
- **The Behemoth Run** (read again on 96 seeds after v98: 72% / 71%, over 70 in both, so a small nudge). Wave 4 a swarm off the west silo; 5 a shell off the south-east headland at the lead ship; 6 a swarm off the east silo; 8 a guided missile off the south-east headland; 9 a sub salvo by your own shore in the west.

**Bot numbers.** 192 seeds (900-1091, two reads of 96), before (`--log=100`, the same build) and after. Won, ships lost in waves 1-10 a run, ships lost in each boss round (over the runs that reached it).

| Map | Setup | Won before → after | Lost 1-10 before → after | Boss rounds before | Boss rounds after |
| --- | --- | --- | --- | --- | --- |
| needle | skip 1-5 | 78% → **68%** | 1.80 → 3.04 | 0.54 / 1.26 / 1.55 | 0.63 / 1.16 / 1.54 |
| needle | every wave | 82% → **64%** | 2.23 → 3.57 | 0.51 / 1.06 / 1.37 | 0.44 / 1.10 / 1.63 |
| saltgate | skip 1-5 | 92% → **62%** | 1.54 → 3.71 | 0.35 / 0.66 / 0.93 | 0.34 / 0.84 / 1.14 |
| saltgate | every wave | 86% → **58%** | 2.41 → 4.09 | 0.35 / 0.74 / 0.97 | 0.34 / 0.75 / 0.93 |
| archipelago | skip 1-5 | 74% → **66%** | 2.30 → 3.14 | 0.74 / 1.15 / 1.19 | 0.71 / 1.23 / 1.20 |
| archipelago | every wave | 71% → **63%** | 2.72 → 3.48 | 0.64 / 1.18 / 1.28 | 0.78 / 1.14 / 1.08 |
| behemoth | skip 1-5 | 73% → **66%** | 2.20 → 2.81 | 1.29 / 1.01 / 0.87 | 1.66 / 1.04 / 0.93 |
| behemoth | every wave | 71% → **66%** | 2.73 → 2.88 | 1.24 / 0.86 / 1.06 | 1.34 / 1.05 / 1.02 |

Ships lost a wave, waves 4-10 (after; before in brackets), so the pressure is in the waves and not the boss:

| Map | Setup | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| needle | every wave | 0.09 (0.02) | 0.17 (0.19) | 0.57 (0.21) | 0.42 (0.32) | 0.70 (0.33) | 0.84 (0.44) | 0.81 (0.58) |
| saltgate | every wave | 0.12 (0.12) | 0.17 (0.17) | 0.58 (0.47) | 0.48 (0.20) | 1.03 (0.34) | 0.91 (0.58) | 1.01 (0.48) |
| archipelago | every wave | 0.11 (0.04) | 0.20 (0.17) | 0.48 (0.41) | 0.66 (0.43) | 0.62 (0.52) | 0.71 (0.54) | 0.75 (0.57) |
| behemoth | every wave | 0.07 (0.08) | 0.19 (0.21) | 0.20 (0.18) | 0.30 (0.21) | 0.69 (0.51) | 0.72 (0.74) | 0.74 (0.78) |

The 48-seed first reads in the ask (Needle 81% / 94%, Saltgate 96% / 92%, Archipelago 77% / 71%) are the same build's seeds 900-947; on 192 seeds the "before" is a little lower. With 96 seeds a read moves about ±5 points and these maps are chaotic (one added missile moved Saltgate's every-wave read 14 points on one window), so read the 192-seed means. Saltgate sits lowest (58% every wave, 62% with the skip): its every-wave run reaches wave 6 with about 0.4 ships already lost and is the more sensitive of the two; both are inside the band.

**Recommended loadouts** re-swept for the four maps (`tools/v3/loadout/sweep.ts --maps=needle,saltgate,archipelago,behemoth --seeds=24 --armory=rebased`, log v101, 6 minutes on 4 processes). Top two a bay:

| Map | Baseline won | Gun | Hull | Supply |
| --- | --- | --- | --- | --- |
| needle | 63% | Heavy Shells 88%, Quick Reload 54% | Armor Plating 63%, Damage Control 63% | Supply Lines 63%, Long Loads 58% |
| saltgate | 67% | Quick Reload 54%, Proximity Fuse 54% | Damage Control 67%, Armor Plating 67% | Long Loads 63%, Supply Lines 63% |
| archipelago | 71% | Wide Warhead 46%, Heavy Shells 42% | Armor Plating 71%, Point Defense 67% | Long Loads 75%, Deep Magazine 71% |
| behemoth | 67% | Heavy Shells 63%, Armor Piercing 54% | Armor Plating 67%, Lifeboats 67% | Long Loads 83%, Stockpile 79% |

**Bookkeeping.** `LOG_VERSION` 101, `LOG_REPLAYS` 81-101; pins moved (`tools/v3/playtest-fixes/pins.py 100 101`, and the tests' own `LOG_VERSION` checks); the map-lab baseline rewritten (`npm run v3:map-lab -- baseline --write`: log version only, every stored run replays to the same state); `mapHistory.ts` a 101 entry and a new `look` on each of the four maps; the pause screen's encounter script lists a run's beats as its log plays them. Tests: `tests/v3/ch2Tune101.test.ts`.

## Chapters 2-4 (log v97, 2026-12-06)

**What the player said.** On the hub (`r36-rollout`), asked which chapters to roll out next: "2, 3 and 4", and "any notes that conflict with what was already built, just marry the 2 ideas and ask me questions where need be". The notes from the old-map runs are sorted against the rebuilt maps in `docs/design/v3-rollout-reconcile.md`; this build is that doc's "Rebuilt-data changes still needed", items 1, 2, 3, 8 and 9. Its six questions (`r38-…`: the Behemoth's boss, the Island's gunships, Saltgate's lock look, the Dreadnought's pace, the supply tanker, replay pay) wait for the player and are not built here.

**The switch.** `src/v3/data/rollout.ts`: `ROLLED_OUT_CHAPTERS = [1, 2, 3, 4]` (same shape: a list of chapter numbers), and `ROLLOUT_LOG = { 1: 79, 2: 97, 3: 97, 4: 97 }`, the log version from which each chapter's campaign runs play the rebuilt maps. `rolledOut(map, logV = LOG_VERSION)` and `campaignSetup(map, logV = LOG_VERSION)` take a log version, so a tool asking about an older log gets what that build played (a v94 Saltgate run: no setup). As for chapter 1, nothing is decided in the sim: the screen starts a campaign run with the map card's production setup (its authored encounters, rev 4, v1, and its own convoy) and the log carries both. A log without them, every chapter 2-4 campaign run before v97, replays on the old waves. `LOG_VERSION` 97; no rule changed, so every version before stays in `LOG_REPLAYS` (`[81 … 94, 97]`, and 95 and 96 when they merge).

**What the player meets.** Every chapter 2-4 map now plays its rebuilt waves, encounters, convoy and boss rounds in the campaign: everything the reconcile doc lists as "switched on only with the encounter layer" (each map's own boss, the v93 Sowers mine ring and jets, the v94 Battery passes, hidden mines, shot-counted rigs and Dreadnought, Saltgate's Rocket Trucks, enemy fire at the Battery's guns). The campaign deals the chapter's weapons in its drafts, as before.

- **The briefing's boss name** now reads the rebuilt boss's own name (`eventName` with the run's encounter rev): Saltgate says "Gatecrashers", the Rig Field "Rig Barrage", Dreadnought Pass "The Dreadnought", chapter 4 its bosses' names. It said the old event's name before (only chapter 1, whose bosses keep their names, was rolled out).
- **A one-time "Rebuilt" caption.** The first time the player opens the briefing of a chapter 2-4 map they had played before the update (a best score or a clear on it), a caption over the foot of the map's picture says what is new: "Rebuilt: <one line>". The lines are the reconcile doc's "What's new when you replay", in `src/v3/data/rebuilt.ts`. It is remembered in the seen record (`map:rebuilt-<map>`, so Settings → Show tips again shows it again), kept while that briefing is redrawn (equipping a card, the Armory and back), and gone once the briefing is left. A map the player never played (chapter 4 today) has no caption: its own first-play hint is the introduction. The caption sits on the picture so Sail stays on a 402 px phone screen (`img/rollout/briefing-rebuilt.png`).
- **Map history.** Each of the 15 maps has a "Rolled out to the campaign" entry at the top of its history (`mapHistory.ts`, 2026-12-06, log 97, the map's line) and a new `look` for the Test Lab's map notes, taken from the same lines, with the open question where one applies.

**Saves.** Nothing in the save changes, and nothing is rebased:

- Progress (`unlocked`, `open`, `cleared`, `best`, `armory`, `equipped`, `scrap`, `scrapEarned`, `economyV`) is not touched. Every chapter 1-3 map stays cleared and unlocked; Smugglers' Coves is the next map, and its first campaign play is the rebuilt one. `tests/v3/rollout.test.ts` loads the player's save as it stood on Dec 6 (15 maps cleared, 16 open, 2,035 Scrap, 15 kinds of card, `economyV` 2): every field comes back as it was and the stored record is not rewritten.
- A best score set on an old map stands until a rebuilt run beats it.
- A win on a map already cleared pays a repeat clear (805 Scrap and one card find), as now (tested; `r38-replay-pay` waits for the player).
- **A run in progress on an old map continues on the old waves.** A saved run is its log; its log has no setup, so it replays as it was. `tests/v3/fixtures/old-saves/campaign-{sowers,saltgate}-v94.json` are real saves made by the v94 build (its bot and `makeRunSave`, mid-wave 4, the rebased Armory); the test checks `canContinue`, restores each to its fingerprint, finds no encounters or convoy, carries it on to the next draft as a v94 log that replays to itself, and checks that a new run of the same map today has the rebuilt setup in a v97 log.
- The Rig Field's v96 tows on the old campaign map (`CAMPAIGN_TOWS`, `!g.enc`) now run only when an old log replays (the rebuilt map has had its own tows since log v49); the code stays for replays, with a comment saying so.

**Recommended loadouts.** `src/v3/data/recommendedLoadout.ts` re-swept for chapters 2-4 on the rebuilt maps (`tools/v3/loadout/sweep.ts`, the "you" bot at BOT_REV 6, the campaign's run of each map). New option `--armory=rebased`: each card is played in the player's rebased Armory (Quick Reload 5, Armor Plating 3, Supply Lines 4: the bot refit's `--armory=rebased`), in place of the one in its bay, at level 3; the baseline is that Armory as it is. From chapter 2 on a player has an Armory, and with none at all the bot won 0-10% of these maps, so the old ranking was mostly by waves reached. Chapter 1's rows are as they were (cards alone, log v91). Seeds from 900: 24 a map for chapters 2-3, 16 for chapter 4 (log v97; 4,063 + 1,360 runs; the Rig Field and the Black Strait again, 816 runs, after v95 and v96 merged). Top two a bay, won with that card:

| Map | Seeds | Baseline won | Gun | Hull | Supply |
| --- | --- | --- | --- | --- | --- |
| island | 24 | 58% | Proximity Fuse 75%, Heavy Shells 58% | Armor Plating 58%, Damage Control 54% | Supply Lines 63%, Stockpile 46% |
| behemoth | 24 | 50% | Heavy Shells 83%, Quick Reload 42% | Lifeboats 54%, Armor Plating 50% | Stockpile 58%, Deep Magazine 50% |
| needle | 24 | 83% | Heavy Shells 96%, Proximity Fuse 92% | Armor Plating 83%, Deck Guns 71% | Quartermaster 92%, Long Loads 88% |
| archipelago | 24 | 79% | Heavy Shells 79%, Proximity Fuse 67% | Armor Plating 79%, Boilers 67% | Supply Lines 79%, Long Loads 79% |
| saltgate | 24 | 83% | Quick Reload 92%, Proximity Fuse 75% | Damage Control 92%, Armor Plating 83% | Supply Lines 92%, Stockpile 83% |
| battery | 24 | 42% | Heavy Shells 75%, Fast Motors 75% | Damage Control 54%, Armor Plating 42% | Long Loads 54%, Quartermaster 50% |
| sowers | 24 | 58% | Heavy Shells 67%, Quick Reload 54% | Armor Plating 58%, Deck Guns 46% | Deep Magazine 58%, Quartermaster 50% |
| rigs | 24 | 54% | Quick Reload 21%, Armor Piercing 21% | Lifeboats 58%, Deck Guns 54% | Long Loads 75%, Stockpile 63% |
| lantern | 24 | 75% | Heavy Shells 79%, Quick Reload 50% | Armor Plating 75%, Damage Control 71% | Quartermaster 83%, Long Loads 71% |
| dreadnought | 24 | 67% | Proximity Fuse 67%, Wide Warhead 67% | Armor Plating 67%, Deck Guns 58% | Supply Lines 83%, Stockpile 67% |
| coves | 16 | 88% | Heavy Shells 88%, Quick Reload 69% | Armor Plating 88%, Damage Control 75% | Supply Lines 88%, Long Loads 75% |
| delta | 16 | 38% | Heavy Shells 38%, Armor Piercing 31% | Armor Plating 38%, Damage Control 25% | Quartermaster 19%, Stockpile 19% |
| crossing | 16 | 38% | Heavy Shells 50%, Proximity Fuse 50% | Damage Control 44%, Armor Plating 38% | Deep Magazine 38%, Stockpile 31% |
| tide | 16 | 63% | Fast Motors 81%, Heavy Shells 63% | Armor Plating 63%, Damage Control 50% | Long Loads 69%, Supply Lines 63% |
| citadel | 16 | 75% | Heavy Shells 63%, Armor Piercing 63% | Armor Plating 75%, Damage Control 63% | Long Loads 75%, Deep Magazine 75% |

Armor Plating at level 3 is the baseline's own card, so its row is the baseline. The Gun bay's cards are at level 3 against the baseline's Quick Reload 5, so a gun card's gain is measured against a stronger card than the other bays'. With 16-24 seeds a row moves about ±10 points: read the order, not the digits.

**The bands, on the rebuilt maps** (not retuned here). `tools/v3/map-report/quick.ts --campaign --armory=rebased`, the "you" bot (BOT_REV 6), 48 seeds from 900, with `--skip=1-5` (the player's real setup) and without. The band is the bot's 50-70% (rule `m-difficulty`: the "you" bot's win rate in the chapter's band; every rebuild was tuned to it). The rule's tries per chapter (chapter 2 about 2, chapter 3 2-3, chapter 4 3-4) would put a player at roughly 50%, 33-50% and 25-33%.

| Map (chapter) | Skip 1-5: won, lost 1-10 | Every wave: won, lost 1-10 | Against 50-70% |
| --- | --- | --- | --- |
| island (2) | 67%, 3.04 | 63%, 3.38 | in / in |
| behemoth (2) | 35%, 2.06 | 52%, 2.40 | **under** / in |
| needle (2) | 79%, 1.98 | 83%, 1.73 | **over** / **over** |
| archipelago (2) | 81%, 2.40 | 69%, 2.75 | **over** / in |
| saltgate (2) | 88%, 1.58 | 85%, 2.44 | **over** / **over** |
| battery (3) | 65%, 3.35 | 52%, 3.73 | in / in |
| sowers (3) | 63%, 3.46 | 63%, 3.56 | in / in |
| rigs (3) | 38%, 4.60 | 60%, 4.06 | **under** / in |
| lantern (3) | 77%, 3.06 | 73%, 3.73 | **over** / **over** |
| dreadnought (3) | 73%, 1.85 | 73%, 2.79 | **over** / **over** |
| coves (4) | 90%, 2.40 | 81%, 2.77 | **over** / **over** |
| delta (4) | 40%, 4.54 | 38%, 5.10 | **under** / **under** |
| crossing (4) | 33%, 2.63 | 29%, 3.10 | **under** / **under** |
| tide (4) | 38%, 3.58 | 58%, 2.92 | **under** / in |
| citadel (4) | 73%, 2.52 | 77%, 3.23 | **over** / **over** |

Over the band in both setups: Needle, Saltgate, the Black Strait, Dreadnought Pass, the Coves and the Citadel (the Archipelago with the skip). Under it in both: the Delta and Dunmar Crossing (and with the skip only, the Behemoth, the Rig Field and the Tide). The bot's Armory here is the player's rebased one (Quick Reload 5, Armor Plating 3, Supply Lines 4), not the chapter's Test Lab Armory most rebuilds were tuned with. Nothing is retuned here; the Dreadnought's pace is open (`r38-dreadnought-pace`). The Rig Field and the Black Strait were read again (bands and loadout rows) after log v95 and v96 merged (v96 changed both maps); the other 13 maps were read on v94 plus this build, and v95 (Dual Wield, trucks that steer) moved the bot by less than the dice in its own reads.

**Card and campaign are the same game.** `tools/v3/rollout/compare.ts --check --seeds=8 --armory=rebased` on the 15 maps (seeds 900-907): the card with the chapter's weapons and the campaign are identical run for run on every map (exit 0), and `tests/v3/rollout.test.ts` replays one seed of ten maps the same way.

**Files.** `src/v3/data/rollout.ts`, `src/v3/data/rebuilt.ts` (new), `src/v3/data/mapHistory.ts`, `src/v3/data/recommendedLoadout.ts`, `src/v3/sim/playlog.ts`, `src/v3/ui/app.ts`, `src/v3/ui/style.css`; `tools/v3/loadout/{sweep,play}.ts`, `tools/v3/rollout/compare.ts` (`--armory=rebased`); `tests/v3/rollout.test.ts`, `tests/v3/fixtures/old-saves/campaign-{sowers,saltgate}-v94.json`; `e2e/v3-rollout.mjs` (the caption once, Saltgate's boss name, a v97 log with the setup, the save kept).

## Chapter 1 (log v79, 2026-11-29)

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

- `img/rollout/briefing-rebuilt.png` (log v97): the Island's first briefing after the update, the "Rebuilt" caption over the foot of the map's picture, Sail in view.

- `img/rollout/tools-switch.png`: Test Lab, Tools, the switch (on).
- `img/rollout/pause-tools.png`: the pause menu of a run with the tools: Skip wave and Skip map (44 px), the line saying what is played and that nothing is banked, LAB TOOLS in the HUD.
- `img/rollout/draft-after-skip.png`: the draft straight after Skip wave ("Wave 1 skipped").
