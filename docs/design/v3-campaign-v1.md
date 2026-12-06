# Campaign V1: the first full playthrough of chapter 1 (Dec 2-4, 2026)

The player's first time through the campaign start to finish. They asked for
this to be labelled V1 and for every note, every map and the Armory data to be
kept together, so later playthroughs (V2, ...) can be compared against it.
Saved marks: `tools/v3/map-rules/review-2026-12-04.json` and
`review-2026-12-04-v1.json`. Play logs are on the Vercel Blob store (ids below).

Build under test: log v83 (build 2026-12-02T10:52), iPhone 874x402, touch.

## Results by map (player)

| Map | Log | Result | Ships lost | Carrier | Weapons at the end | Armory held | Final rating |
|---|---|---|---|---|---|---|---|
| The Strait | v3-20261202040648-68018 (Dec 2, v82) | won | see hub | | | | notes: tone down waves 9-10 (done, log v82/83) |
| Kesh | v3-20261203035846-37674 | won, wave 13 | 8 (W8 1, W10 2, W12 5 drone storm) | 12/12 | Flak 3, Boomerang 3, Overdrive 3 | Proximity Fuse 3, Damage Control 2, Long Loads 3 | difficulty 3, fun 4, intensity 3, effort 3 |
| Lee of Marrow | v3-20261203171129-53802 | won, wave 13 (paused 9 h) | 7 (W6 1, W7 1, W9 1, W12 1, W13 3) | 12/12 (8 at the low) | Gravity Well 3, Shrapnel 3, Airstrike 3 | Proximity Fuse 3, Damage Control 2, Big Magazine 5 | none saved |
| The Gauntlet | v3-20261204022231-91721 | won, wave 13 | 4 (W6, W7, W8, W9 one each) | 12/12 | Aegis 3, Shrapnel 3, Airstrike 3 | same as Marrow | none saved |
| Harbor Mouth | v3-20261204023938-91722 | won, wave 13 | 8 (W7 1, W8 1, W10 2, W11 1, W13 3) | 12/12 | Drone Screen 3, Seeker 3, Overdrive 3 | Wide Warhead 5, Armor Plating 2, Big Magazine 5 | none saved |
| (chapter 2) The Island | v3-20261204030804-72090 | **won**, wave 13 (corrected Dec 6: this row said "quit at wave 10"; the log ends `won`, the Gunship Wall rounds 11-13 in its events) | 5 | 12/12 | Airstrike 3, Shield 3, Railgun 3 | Wide Warhead 5, Armor Plating 2, Big Magazine 5 | none saved |

Four of four chapter 1 maps played this pass were won, with 4 to 8 ships lost.

## How hard each wave felt (player's wave ratings: difficulty / fun)

| Wave | Kesh | Marrow | Gauntlet | Harbor | Island |
|---|---|---|---|---|---|
| 1-4 | 1-2 / 2-3 | 1-2 / 3 | 1-2 / 3-4 | 1 / 3-4 | 1-2 / 3-4 |
| 5 | 2 / 3 | 2 / 3 | 2 / 4 | 2 / 5 | 2 / 5 |
| 6 | 3 / 3 | 3 / 4 | 2 / 4 | 3 / 4 | 2 / 5 |
| 7 | 3 / 3 | 3 / 4 | 2 / 4 | 1 / n/a | 3 / 4 |
| 8 | 3 / 4 | 4 / 5 | 2 / 4 | 3 / 5 | 4 / 5 |
| 9 | 2 / 3 | 4 / 5 | 4 / 5 | 4 / 5 | 4 / 5 |
| 10 | 3 / 3 | 4 / 5 | 4 / 5 | 4 / 5 | n/a |
| 11-13 | not rated | not rated | not rated | not rated | |

Reading: a steady climb from 1 to 4 across every map, fun 4-5 in the hard
waves. Waves 11-13 (the boss rounds) were never rated: the prompt seems to
stop after wave 10 (to check). Only Kesh has a final rating.

The bot disagrees on three maps (usual-Armory bot wins, 24 seeds: Strait 54%,
Kesh 29%, Marrow 96%, Gauntlet 33%, Harbor 33%). The bot reads Marrow as very
easy; the player rated Marrow's waves 8-10 as hard as the others and lost 7
ships. The bot is the weaker guide here (as with boss rounds): the player's
ramp is even.

## Notes, in order, verbatim

### Menu (Dec 4, before the run)
1. "so note on the card levels, you can see my level three already leveled one
   up all the way in the armory so since I did that it's way too easy to level
   a card so either make it harder get scrap or require more for a level up I
   would say you shouldn't have a max level until at least like towards the
   end of the second campaign if you're really focusing on one that you like
   and then like a few other others like halfway there and then also make sure
   that with this plate test, the V one that I was talking about on the other
   note that we are also keeping track of like what I'm doing outside of the
   game like look at the whole list of view of the campaign so make sure all
   that's Being" (cut off)
2. "all right so for the round end when the player wins and you get to show
   them the cards if it's a P card that they just get scrap for have an
   animation where the card flips over and shows the amount of scrap you got
   for that one"
3. "also, another note we need to make cards more rare than others or at least
   make it less rare for new parts to show up almost through the first world.
   I have all the cards unlocked so making a little bit more rare here I guess
   doesn't need to be a different rarity of each of them just make the actual
   fact of a new card coming more rare."

### Kesh (won)
- Wave 4: "I think the flack weapon does a little bit too much damage. We
  should have it be like a cloud of damage like it is but it shouldn't be one
  hit like per second or whatever it is it should be like either half or
  quarter of that because you could just park it on top like one shot and it
  would just really shut down the laundry here so let's explore being
  nerfingthat a bit."
- Wave 8: "The ring that shows the duration of the overcharge, is it showing up
  correctly around the carrier and check it on the side of a bar on the right
  too, but the timer goes down with the ring doesn't deteriorate like that was
  a overlook when we increase the duration of it"
- Wave 11 (boss round): "instead of saying, six ships can be lost on the
  introduction of the boss round just say ship lives reset"
- End of run: "I think we need to review the rewards at the end of the round.
  It was confusing cause they're showing me cards that already unlocked for
  the armory and the new ones if they are existing ones I should I guess just
  get them and then I can scrap them later I think that would make more sense
  here. because the weight showing it seems like I unlocked another level of
  it, but that's not the case."

### Lee of Marrow (won)
- Wave 1 (Dec 3): "I don't think the proximity fuse does anything at least
  anything noticeable"
- Wave 7: "there is a weird circle that shows up when the gravity weapon fires"
- Wave 9: "all right so this whole plate that we're doing for the beginning of
  the campaign to the end we should make sure this is like labeled full like
  test to be one or something like that to make sure that we have this
  reference back to because pretty much it's a full game at this point we're
  just doing the finishing touches" (the V1 note)
- Wave 10: "for the aircraft attack or weapon pick up the Napal from the level
  three destroy missiles and drone like flying projectiles. It should only
  hurt like vehicles like things on the ground or like submarine."

### The Gauntlet (won): no notes.

### Harbor Mouth (won)
- Wave 13: "right at this moment of the game really slowed down and there's too
  much going on on the screen so take a look and do that performance there"
  (three Rocket Trucks and a hydra on screen)

### The Island (won, wave 13, chapter 2; this heading said "quit at wave 10" until Dec 6)
- Wave 1: "also, the map preview where it shows the new enemy attacks and the
  new player attacks it should show? If they have not been revealed yet, so
  you have to actually see it in the game over that to be shown."
- Wave 3: "The attack submarine shot the torpedoes and they did not hit my
  carrier. They just overlapped and crossed over it. They should explode it"
- Wave 3: "also make sure those attack submarines are aware where the carrier
  is and aiming for it though aiming around it if they need"
- Boss round 3 (03:22 UTC, found in the log on Dec 6, docs/design/v3-rollout-reconcile.md):
  "for this [boss] level, the helicopters all come in one line they should
  come from multiple directions and they're also overlap each other so it
  looks like one is actually like two or three" (open: r38-island-gunships)

## What each note became

| Note | Where it stands |
|---|---|
| Flak too strong | Build P (log v84) |
| Overdrive ring does not shrink | Build Q (UI) |
| Boss round: "ship lives reset" | Build Q (UI) |
| End-of-run rewards confusing; duplicate cards flip to show scrap | Build Q (UI) |
| Proximity Fuse unnoticeable | Build R (log v85) |
| V1 label and one record of the campaign, Armory and outside-the-game actions | next build (campaign journal in the play log, a V1 tag) |
| Cards too easy to level; no max until late campaign 2 | hub question (numbers below) |
| New cards too common | hub question (numbers below) |
| Weird circle when Gravity Well fires | to look at (visual) |
| Napalm (Airstrike level 3) should hit only ground and sea targets | to build (sim, own log number) |
| Torpedoes cross the carrier without hitting; subs should aim at it | to build (sim, own log number) |
| Map preview should hide enemies and weapons not yet met | to build (UI) |
| Wave 13 slowdown on Harbor | to measure, then fix |

## The Armory economy today (src/v3/data/armory.ts)

- Scrap a run: 40 a cleared wave (waves 1-10), 50 a boss round (11-13), 150 for
  clearing the map, 250 more for the first clear; 100 for a duplicate card.
  A first clear of a map pays 950 scrap plus 100 per duplicate.
- Cards found at the end of a run: 1 for any run past wave 3, +1 for clearing,
  +1 for a first clear (up to 3 a map), from 15 cards. After about four first
  clears nearly every find is a duplicate.
- A level costs 150 / 300 / 500 / 800 (1750 to take a card from 1 to 5), so
  about two clears buy a card up to maximum. All 15 cards are unlocked after
  about five maps, and one card is maxed after two.
- **Changed 2026-12-04 (the economy round, docs/design/v3-armory-overhaul.md):
  V1 used the old numbers above; from this build on:** a level costs 600 /
  1200 / 2000 / 3200 (7000 from 1 to 5); a run finds one card past wave 3 and a
  first clear finds two (a repeat clear finds one); and in chapters 1 and 2 a
  find is a new card only 1 time in 3, the rest are repeats that pay 100
  scrap, even with cards still to find. From chapter 3 a find is a uniform
  pick from all 15. Scrap earned is unchanged. Logs and journal entries from
  before this build used the old numbers.
- **Changed 2026-12-05 (the scrap lift, docs/design/v3-armory-overhaul.md):**
  every Scrap source x1.15, rounded to a step of 5: 45 a cleared wave, 60 a
  boss round, 175 a clear, 290 a first clear, 115 a repeat card (was 40 / 50
  / 150 / 250 / 100). A first clear now pays 1095 (was 950), a repeat clear
  805 (was 700); Salvage Crews adds its share on top as before. Level costs
  unchanged (600 / 1200 / 2000 / 3200). Projection (`npm run
  v3:armory-economy`, one clear a map, all Scrap into one card): 6170 Scrap
  after chapter 1, 12409 after chapter 2, 18535 after chapter 3, 24884 after
  chapter 4; the first card reaches level 5 on map 6 (was map 7). The
  one-time rebase still counts a repeat card at 100 (`REBASE_DUPLICATE`), so
  an old save rebases as before.
- What the logs did not carry: the Armory levels per run are there (one
  snapshot a run), but not the scrap balance, the cards found, what each reward
  screen showed, or the level-ups you buy in the menu. That is the gap the
  next build closes (the V1 campaign journal).

## The one-time Armory rebase (Dec 4)

The player's ask (Dec 4): "extrapolate what I would currently be at for my armory right now if the new implementation of the more rare cards and the slower unlocks was applied right now ... just take your best guess ... that's a one-time change ... I just want to experience the game from that perspective moving on forward." The save was earned under the old economy (one card at level 5 and many cards held after only chapter 1).

`src/v3/platform/economy.ts`, run on load when the save's `economyV` is below 2 (a fresh save starts at 2, so it is never rebased; the Test Lab's own Armory is a separate record and is never touched; nothing under `src/v3/sim` changed, no LOG_VERSION):

- **Kept:** every map result (unlocked, cleared, best, open, mapsV). The save as it was is copied byte for byte to `straitwatch.v3.progress.pre-economy2`, once, never overwritten (put it back as `straitwatch.v3.progress` by hand to undo; if storage cannot hold the backup the rebase waits for the next load). A `economy_rebased` journal entry records the levels and Scrap before and after.
- **Budget** = lifetime Scrap: the larger of `scrapEarned` and the old-cost value of the levels held (150 / 300 / 500 / 800) plus the bank; less 100 for every old repeat find (finds recorded minus cards held), plus 100 for every repeat the new rules would have paid.
- **Finds under the new rules:** a first clear found 3 then, 2 now; any other run found 1 or 2 (a loss or a repeat win) and finds 1 now. Not told apart in a save, so `new finds = 2 x maps cleared + 0.75 x (old finds - 3 x maps cleared)`, never above the finds recorded.
- **New cards** = finds x 1/3 (chapters 1 and 2; from chapter 3 on a find is the larger of 1/3 and the share of the 15 cards not held), rounded; at least the cards equipped and the focus, at least 1, never more than held now.
- **Rebuild:** keep the equipped cards, then the focus (the highest level, the most Scrap put in), then the rest by level, highest first. Every kept card starts at level 1; the budget buys levels at the NEW costs (600 / 1200 / 2000 / 3200), the focus first and one card at a time, never above the level a card has now. Scrap that cannot buy the next level goes to the bank.
- **Menu:** one line, once: "Armory re-balanced to the new economy. Your old save is kept as a backup."

Example saves modelled on the player's Armories from their logs (`npm run v3:armory-rebase`; `tools/v3/armory-economy/examples.ts`; Scrap earned taken as the old-cost value of the levels plus the bank, the lower bound; a real save may carry more):

| Example | Before | Finds (old / new) | Budget | After |
| --- | --- | --- | --- | --- |
| (a) 4 maps cleared: fuse 3, repair 2, magazine 5, reload 5, plus 6 more at 1-3 (10 cards, bank 120) | reload 5, magazine 5, fuse 3, plating 3, warhead 2, motor 2, repair 2, pointdef 1, longload 1, drops 1 | 22 / 16 | 4870 | 5 cards: reload 4, fuse 1, plating 1, repair 1, magazine 1; bank 1070 |
| (b) 3 maps cleared: warhead 5, plating 2, magazine 5 (7 cards, bank 80) | warhead 5, magazine 5, reload 2, plating 2, motor 1, fuse 1, repair 1 | 14 / 10 | 3880 | 3 cards: warhead 4, plating 1, magazine 1; bank 80 |
| (c) chapter 1 completionist: 5 maps cleared, 12 cards held, one at 5 (bank 250) | reload 5, warhead 3, motor 2, fuse 2, plating 2, repair 2, pointdef 1, boilers 1, magazine 1, longload 1, drops 1, stockpile 1 | 30 / 21 | 2650 | 7 cards: reload 3, warhead 1, motor 1, fuse 1, plating 1, repair 1, magazine 1; bank 850 |

It is a guess, not a replay: the Armory ends with fewer cards, one card still strong, and Scrap in the bank to spend as they like.

## What a V1 record contains

Built after the first pass (it records from the build it ships in onward; the
Dec 2-4 logs above predate it). The label is one constant,
`CAMPAIGN_LABEL` in `src/v3/data/campaign.ts`: bump it to `'V2'` to start the
next playthrough. A small tag on the menu (beside the subtitle) shows it.

Every stored play log and note carries `campaign: { label }`. It is optional
metadata like `notes` or `rating`: replay never reads it, a log without it
replays as before, and `LOG_VERSION` did not change.

**A campaign run's log** (not Free Play, Test Lab, tools or dev runs, which
carry the label alone) also has, in `campaign`:

| Field | Meaning |
|---|---|
| `scrapStart`, `scrapEnd` | scrap banked when the run started and after it ended |
| `cards` | `[{ id, dup, scrap }]`: the Armory cards the run found; `dup` a repeat, `scrap` what it paid (100; 0 for a new card) |
| `scrapEarned` | `{ waves, boss, clear, firstClear, duplicates, salvage, total }`, the end-of-run ledger |
| `firstClear` | the run was the first clear of its map |
| `journal` | the journal entries since the previous run ended, up to this run's end (at most 60; `journalTrimmed` counts any left out) |

The run's own `armory` field is still the levels it took.

**The journal** is kept on the device (`straitwatch.v3.journal`, last 300
entries, about 250 bytes each) by `src/v3/platform/journal.ts`. Each entry has
`n` (running number), `at` (ISO time) and a `kind`:

- `armory_opened`: `scrap`, `cards`, `held` (levels above 0).
- `level_up`: `card`, `from`, `to`, `cost`, `scrapAfter`.
- `map_chosen`: `map` (picked from the menu or a result screen, not Try again).
- `run_started`: `runId`, `map`, `armory` (levels taken), `held`, `scrap`.
- `run_ended`: `runId`, `map`, `result` (won, lost or quit), `wave`, `cards`,
  `firstClear`, `scrapEarned` (null on a quit), `scrapAfter`.

**The journal as its own record**: after a level-up, an Armory visit or a map
choice outside a run (debounced 15 s, not while a run is in play) the whole
journal is sent as a note-style record: id `v3-journal-V1-<yyyymmdd>` (one a
day, overwritten as it grows), `notesOnly: true`, `commands: []`, and
`campaign: { label, kind: 'journal', journal: [...] }`. Under 240 KB, so far
below the 1 MB limit. It is not kept in the device's run list.

**Skips**: a run played with the Campaign tools on (below) is marked in the
journal: `run_started.tools = true`, and `run_ended.skips = { skippedWaves,
skippedMaps }`; the log's `campaign.tools` has the same two lists.

**Reading it**: fetch `api/playlog?all=1&limit=50` from a protected deployment
URL, save the JSON, then
`npm run v3:campaign -- logs.json --label=V1` prints one timeline (the journal
entries from the journal records and every run log, merged by `n` and time)
and a line a run; `--json` gives the merged entries. Notes stay in each log's
`notes` (and the `v3-note-<time>` records), with the same `campaign.label`.

## Campaign tools (Skip wave, Skip map in a real run)

The player: "i want those tools in the normal campaign too so i can speed up v1
run through". A switch, **Settings, Gameplay, Campaign tools**, off until
turned on (`straitwatch.v3.campaignTools`, `src/v3/platform/campaignTools.ts`;
never in the store build). With it on, the menu shows a SKIPS tag beside V1
and a normal campaign run (the briefing, the player's own Armory, its progress
saved) has a SKIP KEYS mark in the HUD and the lab's **Skip wave** and **Skip
map** on its pause menu (the same commands: `Recorder.skipWave`, `skipMapNow`).
This is not "Campaign with Test Lab tools" (Test Lab, Tools), which swaps the
Armory and banks nothing; the two never run together.

- **Skip wave**: the wave is left unplayed and the draft opens. No score, no
  wave record, so no scrap for it (the tally reads the wave history). Refused in
  a boss round, a bonus event and the last wave, as in the lab.
- **Skip map**: the run is sealed as a quit and the next map starts. The
  skipped map is not cleared: no clear, no first clear, no card finds, no
  scrap, no best score. It **does open the next map** (`unlockNext` in
  `platform/save.ts`), so the campaign can go on. That is why "every map open"
  is not needed here (it stays a lab-tools feature).
- Everything actually played saves as usual: a run that skipped waves 1 to 10
  and then won its boss rounds still pays the clear, first clear and cards.
- **Flags**. The play log has `skips: { waves: [..], mapSkipped? }` (set from
  the run's start when the switch is on, so an empty `waves` means "had the
  keys, used none"); the stored record has `campaign.tools: { skippedWaves,
  skippedMaps }`. The bot fit leaves a log with a skip out.
- **Replay**: a skip is the log's existing `'w'` command, so no replay change
  and no log version (still 84 here); older logs replay as they did.

Shots: `img/campaign-tools/` (`settings-switch`, `menu-on`, `pause-on`,
`pause-off`). E2E `e2e/v3-campaign-tools.mjs`; tests `tests/v3/campaignTools.test.ts`.

## Dec 4-5: Behemoth won, the rebase, three Needle losses, skip tools

Saved marks: `tools/v3/map-rules/review-2026-12-05.json`. Build 2026-12-04T22:39
(log v88) for the Needle and Archipelago runs; iPhone 874x402.

### Runs

| Map | Log | Result | Ships lost (by wave) | Armory taken | Weapons | Scrap / cards |
|---|---|---|---|---|---|---|
| Behemoth Run | v3-20261204040022-72092 (started v83, resumed twice, last on build 20:32) | **won, first clear** (21:18 UTC Dec 4) | 4 (W4 strafer, W8 ballistic, W10 ballistic + guided); carrier hit twice, 12 at every wave end | Quick Reload 5, Armor Plating 4, Big Magazine 5 (old economy) | Scatter 3, Air Strike 3, Overdrive 3 (+ Resupply at W10) | 1150 first clear, 2 repeat finds (+200); the log has only the V1 label (the run began before the journal build) |
| (rebase, 01:28 UTC Dec 5) | journal `economy_rebased` | | | before: reload 5, warhead 5, fuse 3, plating 4, magazine 5, longload 3, repair 2 and 6 more at 1 (23 cards, scrap 1440); after: reload 5, warhead 1, fuse 1, plating 1, magazine 2 (16 cards, scrap 1190; budget 8790, 7000 of it into Quick Reload) | | |
| The Needle of Bosk | v3-20261205024415-93249 | lost, wave 9 | 6: W5 2 torpedoSub, W6 heavy, W7 drone, W8 ballistic, W9 ballistic | reload 5, plating 1, magazine 2 | Shield 3, Gunships 3, Scatter 1 (Frigate replaced) | +320, Salvage (new) |
| The Needle of Bosk | v3-20261205025530-93250 | lost, wave 9 | 6: W5 torpedoSub, W7 drone, W8 cluster x2, W9 drone + ballistic | reload 5, plating 2 (bought 600), magazine 2 | Thermo 3, Overdrive 3, Railgun 2 | +320, Boilers (new) |
| The Needle of Bosk | v3-20261205030503-93251 | lost, wave 10 | 6: W5 ballistic + cluster, W7 cluster, W8 strafer, W9 ballistic, W10 sprinter | reload 5, plating 3 (bought 1200), magazine 2 | Supply Run 2, Overdrive, Gunships; Resupply at W7 and W8 | +360, Quick Reload repeat (+100) |
| The Needle of Bosk | v3-20261205031833-93252 | Skip tools: skipped waves 1-2, then Skip map | 0 | reload 5, plating 3, magazine 2 | Gunships 1, Drone Screen 1 (drafts after the skips) | 0 (scrap 490 before and after) |
| Archipelago | v3-20261205031850-93253 | quit after 2 s | 0 | same | none | 0 |

The equipped cards are one a bay (Gun, Hull, Supply): Wide Warhead and the Fuse
are Gun cards like Quick Reload, so they sat in the Armory, as designed.

### Wave ratings (difficulty / fun / intensity)

| Wave | Behemoth (won) | Needle 93249 | Needle 93250 | Needle 93251 |
|---|---|---|---|---|
| 1 | 1 / 4 / 1 | | | |
| 2 | 1 / 4 / 1 | | 1 / 3 / 1 | 1 / 4-5 / 1 |
| 3 | 1 / - / - | | 2 / 4 / 1 | 1 / 4-5 / 1 |
| 4 | not rated | | 2 / 4 / 2 | 1 (no fun) |
| 5 | 2 / 4 / 1 | | 3 / 5 / 2 | 2 / 4-5 / 1 |
| 6 | 2 / 4 / 2 | | 3 / 5 / 2 | 1 / 4-5 / - |
| 7 | 2 / 4 / 1 | | 3 / 5 / 3 | 3 / 4-5 / 2 |
| 8 | 3 / 5 / 2 | 4 / 5 / 3 | 5 / 5 / 4 | 1 / 4-5 / 1 |
| 9 | 3 / 5 / 3 | | | 3 / 4-5 / 3 |
| 10 | 3 / 5 / 3 | | | |

Behemoth's boss rounds (the wolf pack, three times 7 subs and ~10 torpedoes)
were all clean: no ship lost, the carrier never hit.

### Notes, verbatim (Behemoth, Dec 4)

- Wave 3, pause: "The air strike weapon pickup should be shooting out ammo like the starting run. Right now it looks like the plan just hits the enemy.muntiom to destroy it als try slowing down the planes a bit too its a little to fast"
- Wave 8, pause: "those cluster munitions that just shocked the one that breaks into like the orange red balls they really like swinging around they take like big loops. It should be our direct path you know."
- Wave 9, pause: "i'm also thinking overdrive is too overpowered and starting with 18 is way too high. I'm thinking as strong as we start lol maybe I haven't started at eight seconds and then you work your way up to the normal 15 seconds maybe even start at five and then slowly just add on a few seconds each level then, but I think that should be the new rework for overdrive."
- Review screen (won): "I think the boss round was a little too easy so see if you could turn that up maybe just for those attack submarines you make them look slightly different for the boss level and maybe have one like larger attack submarine that shoots a lot of them but maybe the torque could be a little faster just for the boss round not just regularly so take a look at that to amplify the intensity a little bit and then also it still says back to six ships. It should just say like lives fully restored all ship lies, restored something like that. that's when it's the introduction to the boss round."

No notes on the Needle runs.

### Needle and the rebased Armory: the bot

Bot, Needle, 48 seeds (wins; ships lost in waves 1-10):

| Armory | Won | Lost 1-10 |
|---|---|---|
| Before the rebase (reload 5, plating 4, magazine 5) | 96% | 2.40 |
| After, as first played (reload 5, plating 1, magazine 2) | 44% | 4.17 |
| After, plating 3 (third run) | 79% | 3.00 |
| The usual yardsticks: player / latest | 54% / 90% | 2.98 / 2.65 |

The rebase took Needle from near-certain to a coin flip at plating 1; buying
plating back to 3 recovers most of it on the bot. The player lost 6 ships by
wave 9-10 three times, about twice the bot's 3.0 in waves 1-10, with 40 / 27 /
13 dry taps (Big Magazine 5 became 2) and torpedo subs sinking ships on their
Needle debut in two of three runs (wave 5, 0 shots fired at them). Needle's
waves are not changed on this: the bot does not show a cliff, and the gap is
the Armory (and the draft: no Flak, Shield only in one run, no Lance).

### Skip tools check (93252)

As planned: `skips.waves [1, 2]`, `mapSkipped`, no wave records, score 0,
`scrapEarned` null, no cards, scrap 490 before and after; the journal has
`run_started.tools` and `run_ended.skips {skippedWaves [1,2], skippedMaps
[needle]}`; Archipelago opened (93253 started there). The two skipped waves
still recorded their drafts (the draft opens after a skip, by design). Nothing
leaked into the score or ratings.

### What each finding became

| Finding | Where it stands |
|---|---|
| Overdrive too strong: start at 8 s, climb to 15 s | merged #290 (log v89): 8 / 11 / 15 s, MAX keeps twin fire |
| Behemoth boss too easy: boss-look subs, one big sub with a spread, faster torpedoes in boss rounds | merged #291 (log v90): red boss subs, a lead sub with a five-torpedo spread, 1.5x boss torpedoes; bot with Plating 83% to 75% |
| Boss intro still says "Back to 6 ships" | merged #291: "All ship lives restored" |
| Cluster bomblets loop; should fly straight | merged #292 (log v91) |
| Air Strike: planes should fire rounds; slow them a little | merged #292: 78% speed, tracer rounds like the strafer ("starting run" read as "strafing run") |
| Rebase put 7000 of 8790 into Quick Reload; Needle now a coin flip on the bot | hub question r33-rebase-spread |
| Three Needle losses at wave 9-10 | hub question r33-needle (recommended: no wave change) |
| Torpedo subs sink ships on their Needle debut | noted, with r30-torpedo-count (open) |
| Losses pay 320-360 scrap and one find | data for r30-armory-costs-more (open) |
| Skip tools | work as planned; data for r30-skipped-map-clear (open) |
| Behemoth's log has no scrap or cards (started on v83) | noted: a run begun before the journal build keeps only the label |

## Dec 5 (03:18-13:15 UTC): Needle, Archipelago, Saltgate cleared; The Battery

Saved marks: `tools/v3/map-rules/review-2026-12-05b.json`. Logs v88 until
04:55, then v91 (build 05:41). The player used Skip wave on several runs.

| Map | Log | Result | Skipped | Ships lost (by wave) | Armory | Weapons | Scrap / cards |
|---|---|---|---|---|---|---|---|
| Needle | v3-20261205031858-93254 | lost W8 | 1-4 | W5 ballistic + guided, W6 guided, W7 2 drones, W8 ballistic | reload 5, plating 3, magazine 2 | Gunships 3, Drone Screen 2, Air Strike 1 | +120, Armor Piercing (new) |
| Needle | v3-20261205034614-67404 | **won, first clear** | 1-7 | W9 guided, W11 4 armored (shield-wall boss round 1 broke) | same | Scatter 3, Gunships 3, Supply Run 3 | +870, 2 Fuse repeats |
| Archipelago | v3-20261205035215-67405 | lost W10 | none | W3 attackHeli, W7 torpedoSub, W8 ballistic + heavy, W9 ballistic, W10 strafer | same | Gunships 3, Thermo 2, Air Strike 3 | +460, Quick Reload repeat |
| Archipelago | v3-20261205040328-67406 | **won, first clear** | 1-7 | W8-W10 ballistics, strafer; W12 drone | reload 5, plating 3, magazine 3 (bought 1200) | Flak 3, Supply Run 3, Gunships 3 | +770, Supply Lines (new), Boilers repeat |
| Saltgate | v3-20261205043156-67407 | lost W8 | none | W4 ballistic, W5 strafer, W6 cluster + bomber, W7 torpedoSub, W8 strafer | reload 5, plating 3, drops 1 | Tesla 3, Gunships 3, Railgun 1 | +380, Fuse repeat |
| Saltgate | v3-20261205044050-67408 | lost W6 | none | W4 2 ballistic + 2 strafer, W5-W6 ballistic | reload 5, plating 3, drops 3 (bought 1800) | Lance 2, Supply Run 2, Shrapnel 1 | +200, Motor (new) |
| Saltgate | v3-20261205044940-67409 | lost W10 | 1-4 | W7-W8 3 ballistic, W9 drone, W10 ballistic + heavy | same | Shield 2, Flak 3, Gunships 3 | +300, Plating repeat |
| Saltgate | v3-20261205124603-2359 (v91) | **won, first clear** | none | W9 ballistic + torpedoSub, W10 drone + sprinter + hydra, W11 torpedoSub | same | Gunships 3, Thermo 3, Full Steam 3 | +1150, Magazine and Supply Lines repeats |
| The Battery | v3-20261205130004-2360 | lost W7 | none | W3 drone, W4 ballistic + cluster, W5 cluster + siege, W7 ballistic (44 dry taps) | Armor Piercing 2 (bought 600), plating 3, drops 3 | Scatter 3, Bomber Wing 3 | +340, Plating repeat |
| The Battery | v3-20261205130838-2362 | lost W8 | none | W3 ballistic, W5 2 ballistic, W8 ballistic + 2 guided (70 dry taps) | reload 5, plating 3, magazine 3 | Orbital 3, Seeker 3, Shield 1 | +280, Quartermaster (new) |

Ratings climb to 5 / 5 / 5 by wave 7-9 on Archipelago and Saltgate and by
wave 4 on The Battery; fun stays 4-5 throughout ("Very fun round", Saltgate
wave 10).

### Notes, verbatim

- Archipelago W5: "for the rating at the end of the round or the wave rather it should include the level of effort rating option the one through five for that too"
- Saltgate W1: "instead of a passive, let's call that weapon category auto because they're automatically deployed and then also in the start screen for the start of the map need to make need to proofread the second world here or the second area there's been a weapon. I still haven't seen yet I'm on the fifth wave. I should definitely have seen that by now so on that and then also it says Four attack a helicopter his first time here after that when all the other ones say like the type of attack that it is so I think that's an error."
- Saltgate W1: "With the ballistic missile trucks , it is unfair for them to shot hydra, cluster bomb, big bombs, & hyper missile extremely close to the cargo ships, they should only have ballistics missile pr drones frOm that range or somethIng that gives players sometime to react"
- Saltgate W4: "for the Lance weapon, one quality of life improvement you can make is when you're aiming it. You always have a full line of words that you want to hold your thumb to the edge of the screen to see where it goes so just makes it easier to lay shots."
- Menu: "I think we can raise the base of scrap earnings globalily by 15% that way it no such a grind o unlock i think the original goal for total game time is 5 to 6 hours soo keep that in mind too"
- Saltgate W3 (v91): "so just now when a attack submarine Just ah, it showed up and didn't shoot any torpedo so looking why it did that"
- Saltgate W5: "on this Canal map is it possible to make it look like the water is going up and down from the point view of the player here you gotta go with the ships kind of rose and lowered just like a wooden a real canal just like it would in a real"
- Saltgate W8: "I noticed when the nuke went off, it did not destroy the attack submarine so the nuke needs to destroy anything so if we ever had new enemies, the nuke should destroy it whether to platform or not"
- Saltgate W11 (boss): "The attack submarines on this boss man are still overlapping on the land, so make sure they're placed in an area that not overlap with the land do audit"
- Saltgate W10 rating: "Car,y Very fun round."
- The Battery W1: "on this map, there's a white slot on the left and the right of the screen that seemed to align with the cargo ships path that seems like an unattended object showing because it doesn't show on the other maps"
- The Battery W3: "you can make the guns a little more detailed more interesting through two simple right now and they if it's the theme a little better"
- Menu: "The armory has something that needs to be updated says 31 cards found which yeah it's probably 31 total, but it should be the count of the types of cards found out the total amount of cards"
- Menu: "also, I say go ahead and if a player loses around have a toggle option in the armory that could be turned on that basically lots of players to see what the recommended loadout is for each category in the armory saying like top one top two choices for the current methods are on to help them beat it"

### The Battery on the bot (48 seeds)

| Armory | Won | Lost 1-10 | Lost 1-5 |
|---|---|---|---|
| reload 5, plating 3, magazine 3 (second run) | 56% | 4.00 | 0.52 |
| Armor Piercing 2, plating 3, drops 3 (first run) | 35% | 4.67 | 1.06 |
| before the rebase (reload 5, plating 4, magazine 5) | 85% | 2.98 | 0.35 |

The player lost 6 by wave 7-8 both times (the bot: about 1.5-2 by wave 8),
with 44 and 70 dry taps. Same pattern as Needle: the player now loses two to
three times the bot's ships on chapter 2-3 maps with the rebased Armory.

### What each note became

| Note | Where it stands |
|---|---|
| Effort 1-5 in the wave rating | build (UI) |
| "Passive" category renamed "Auto" | build (UI) |
| Briefing shows an unmet weapon; "Four attack helicopter" debut line | build (UI: find and fix, proofread chapters 1-2) |
| Lance: full aim line to the screen edge | build (UI) |
| The Battery: white slots at both edges | build (UI) |
| Armory "31 cards found" should count kinds | build (UI) |
| Rocket trucks fire hydra/cluster/heavy/hyper close to ships | build (log v92): close range only ballistic or drones |
| A torpedo sub surfaced and fired nothing | build (log v92): find and fix |
| The nuke did not kill a sub; must kill every enemy | build (log v92): every kind by default, with a test over all kinds |
| Boss subs overlap land (Saltgate) | build (log v92): audit every map and event, with a test |
| Scrap +15%, 5-6 hours target | build (Armory/economy, no log change), with a play-time projection |
| Recommended loadout toggle after a loss | build (Armory, from a bot sweep table) |
| The Battery's guns too simple | build (render) |
| Canal water rising and falling like a lock (Saltgate) | hub question r34-canal-lock |
| Battery and Needle losses vs the bot | hub question r34-battery; recommended: refit the bot to the Dec 4-5 logs first |
| Hub answers (13:17-13:20): r33 keep the rebase, leave Needle; Heavy Shells as built; Fuse waits on Heavy Shells; torpedoes kept; skipping free (tools are V1-only); first card maxed around map 5-6 | scrap boost tuned to map 5-6 (with the +15% build) |

## Dec 5 13:08 to Dec 6 03:12 UTC: The Battery and Sowers' Reach cleared

| Log | Map | v | Result | Skips | Armory |
| --- | --- | --- | --- | --- | --- |
| v3-20261205132251-2363 | The Battery | 91 | lost W8 (6) | none | reload 5, plating 3, magazine 3 |
| v3-20261205133213-2364 | The Battery | 91 | **won**, first clear, 4 lost | 1-5 | reload 5, plating 3, drops 4 |
| v3-20261205194731-38629 | Sowers' Reach | 92 | lost W10 (6) | none | reload 5, plating 3, drops 4 |
| v3-20261206020431/38/45-22245..47 | Sowers / Rig Field / Sowers | 92 | quit, quit, lost W10 (6 to ballistics) | 1-4 | same |
| v3-20261206023247-22248 | Sowers' Reach | 92 | lost W9 (6) | 1-4 | same |
| v3-20261206023826-22249 | Sowers' Reach | 92 | **won**, first clear, 4 lost | 1-5 | same |
| v3-20261206031259-71857 | The Behemoth Run | 92 | lost W5 (6) | none | same |

Wave ratings now carry Effort (3-4 on Sowers).

Notes, verbatim:
- Battery W8 (lost): "pretty hard map overall to be honest I think you need to tone it down or make the Tourette's more useful Tourette's or the players batteries you know"
- Battery (won), pause: "A new armory idea that we can add is weapon storage so with this army ability, the player can save a weapon drop for later so they can long press on one and then it'll see good and they activated whatever they want. ..."
- Battery boss intro: "you're still messing up the lives thing so it should've just said that at the bottom not the whole green text. ... should just say all lies restored and then whatever it's in agreed text beforehand just keep whatever that said"
- Battery boss: "with this boss round with the stealth fighters, they should come in from multiple ... someone can come in from the top and then turn in and then do the stray or just go from top to the bottom ... it's very boring just coming from left to right"
- Menu: "on the start of the map, it still says shows all the new enemies. It should hide the ones that haven't been seen yet and then get rid of the first scene here text ... reveal them only after they've shown up for gameplay."
- Menu: "for the player weapons make it say instead of not met yet say not used yet"
- Sowers, pause: "I thought the mines weren't supposed to show up until they got close to a cargo ship ... a bubble around the cargo ships for it to be detected ... if they launched from the shore, you shouldn't see that maybe you could like have a little blurb or a pop ..."
- Sowers, pause: "for the slow motion on that player boost, the second level ... should keep the same amount of time, but the player shot speed up a triple during the dead eye ... any shot that's shot during that will speed up even after you're done on the focus."
- Menu (after clearing Sowers): "For [Sowers' Reach] you should add in fighter stealth jets Too of the boss level and more stealth bombers too to make it harder"

v92 check (bot, 48 seeds, your Armory reload 5 / plating 3 / drops 4, v91 → v92): Sowers 96% → 96% (identical), Behemoth 69% → 85%, Kesh 88% → 83% (boss round 3 1.96 → 1.60). v92 did not make these maps harder; your Sowers and Behemoth losses (mostly ballistics, up to 6 in a wave) are a gap between you and the bot, as on Needle and The Battery.

| Note | Became |
| --- | --- |
| Battery boss fighters from several directions | build, log v94 |
| Focus level 2: same time, shots 3× speed (kept after) | build, log v93 |
| Sowers mines unseen until near a ship, a cue when laid | build, log v93 |
| Sowers boss: stealth jets and more stealth bombers | build, log v93 |
| Briefing: hide unseen enemies, drop "first here"; "not used yet" | build, UI |
| Boss intro: old title, "All lives restored" at the bottom | build, UI |
| Battery too hard / allied guns more useful | the open r34-battery question, with your note |
| Weapon storage Armory card | hub question (r36) |

## Dec 6 (12:59-13:52 UTC): Rig Field and the Black Strait cleared (campaign, v94)

| Log | Map | Result | Skips | Armory |
| --- | --- | --- | --- | --- |
| v3-20261206125919-92575 | The Rig Field | **won**, 1 lost | none | reload 5, plating 3, drops 4 |
| v3-20261206132654-92576 | The Black Strait | lost W10 (6) | none | reload 5, plating 3, drops 5 |
| v3-20261206133941-92577 | The Black Strait | lost W10 (6; 2 to siege) | 1-4 | reload 5, plating 4, drops 5 |
| v3-20261206134854-92578 | The Black Strait | **won**, 3 lost | 1-5 | reload 5, plating 4, drops 5 |

Both maps are chapter 3, played in the campaign's old versions (only chapter 1 is rolled out).

Notes (verbatim in tools/v3/map-rules/review-2026-12-06b.json) and what each became:

| Note | Became |
| --- | --- |
| Rig Field: trucks meeting slide backwards, twice | build, log v95 |
| Dual Wield: pickups during it don't seem to do anything; new levels (L1 pickups match its time left, L2 +2 s per pickup, L3 2× drops) | build, log v95 |
| Siren Field bonus wave: surviving it restores all lives | build, log v95 |
| Rig Field: destroyed rigs should be floated back in; "way too easy" without | build, log v96 |
| Black Strait: add stealth bombers and jets; the enemy should attack the light tower | build, log v96 |
| Recommended only after a first loss on the map, and in the map briefing; "Recommended for <map>"; drop the Armory's card count | build, UI |
| Siren prompt says "helpers" (old term) | build, UI (and a sweep for leftover terms) |

## Dec 6 (14:01-14:26 UTC): Dreadnought Pass cleared (campaign, v94)

Found in the logs after the hub's last read (docs/design/v3-rollout-reconcile.md). The old campaign version (chapter 3 was not rolled out until log v97).

| Log | Result | Skips | Armory | Weapons at the end |
| --- | --- | --- | --- | --- |
| v3-20261206140143-92579 | lost W10 (6; carrier 4/12) | none | reload 5, plating 4, drops 5 | Airstrike 3, Focus 3, Overdrive 2 |
| v3-20261206141341-92580 | lost W9 (6) | 1-5 | reload 5, plating 4, drops 5 | Bomber Wing 3, Thermobaric 2, Shrapnel 3 |
| v3-20261206142113-92581 | **won**, 3 lost (unlocks Smugglers' Coves) | 1-7 | reload 5, plating 4, drops 5 | Frigate 3, Drone Screen 3, Bomber Wing 3 |

Notes, verbatim, and what each became:

| Note | Became |
| --- | --- |
| (92579, 14:07) "so this map is very boring. Dreadnought should show a lot more often than when it does and the round can end before the dreadnought is destroyed kind of treated like the behemoth the oil taker ... it'll just still be there because right now, as soon as there's no dreadnought, it's extremely boring ... make sure it's pacing for where it should be in the campaign as well this is the 15th map, shouldn't be this easy" | open: r38-dreadnought-pace |
| (92579, 14:13) "all right, so I guess it's getting a lot better that I like the last three rounds [the boss]; just increase the pace a little bit if the ship is not there on some of the early rounds" | open: r38-dreadnought-pace |
| (92580, 14:16) "The frag fragments weapon drop destroyed the dreadnought way too fast, so take a look at that and make sure that the dreadnought can't be destroyed by any weapon drops like quickly" | already in the rebuilt map (shots counted, an area burst one shot), which the campaign plays from log v97 |
| (menu, 14:21) the supply tanker: long-press a weapon drop and the next cargo ship carries it to use later; lost if that ship sinks | open: r38-supply-tanker |

## Corrections and Dec 6 Dreadnought runs (from the rollout reconcile)

- The Island run `v3-20261204030804-72090` (Dec 4) was a **win** at wave 13 with 5 ships lost, not "quit at wave 10". Its fourth note, boss round 3: "the helicopters all come in one line … they should come from multiple directions, and they overlap each other so it looks like one is actually two or three" (now r38-island-gunships).
- Three Dreadnought Pass runs, Dec 6 14:01-14:26 UTC (campaign, old version; the last won, first clear). Notes: "very boring … the Dreadnought should show a lot more often … as soon as there's no Dreadnought it's extremely boring … the 15th map shouldn't be this easy"; "increase the pace if the ship is not there on some of the early rounds"; "Shrapnel destroyed it way too fast" (the rebuilt hull counts shots, a Shrapnel burst as one). Now r38-dreadnought-pace.
- Menu note, 14:21: the "supply tanker" Armory idea (the next cargo ship carries a saved weapon drop; sunk, it's lost). Now r38-supply-tanker, replacing r36-weapon-storage.

All notes made on the old chapter 2-4 maps, checked against the rebuilt maps: `docs/design/v3-rollout-reconcile.md`.
