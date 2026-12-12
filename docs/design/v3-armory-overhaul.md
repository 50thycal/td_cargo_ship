# V3 Armory overhaul (round ar1: brainstorm and build)

> Made by `node tools/v3/armory-ideas/doc.mjs` from `tools/v3/armory-ideas/ideas.mjs`, 2026-11-20. The review page is made from the same data by `tools/v3/armory-ideas/page.mjs`. The brainstorm below is as the player marked it; what was built from the marks is the first section (hand-written in `tools/v3/armory-ideas/built.md`).

The player asked (2026-11-20):

> Let’s run a full brainstorm on the armory too this has never gotten an overhaul. So let’s look at all the existing upgrades and decide which ones to keep and also see if we need the change anything about the armory system such as the categories. How they are unlocked such as exp collected in game (I think how survivor io did this is exp and you use that to upgrade the ones you find at the end of game). Then I want you to come up with three ideas on other ways to change the armory system. And then decide how many new upgrades to make if any.

and picked, as a quick fix:

> Lift the weak ones (Stockpile, Quick Reload, Long Loads) toward the middle; leave Armor Plating (no upgrade you own gets worse)

## What was built (2026-11-20, LOG_VERSION 33)

From the player's marks on the review page (round ar1). Branch `claude/v3-armory-build`.

![The Armory: Gun bay, a card ready to level](img/armory/phone-gun-ready.png)

### The lift, as measured

| Upgrade | Level 1 → 5 before | Level 1 → 5 now |
| --- | --- | --- |
| Quick Reload | 6% faster a level, −30% (0.95 s a round) | 8% faster a level, −40% (0.81 s a round) |
| Stockpile | 115% → 175% drops, 110% → 150% time | 145% → 325% drops, 130% → 250% time |
| Long Loads | 19 → 35 s a weapon | 19 → 35 s a weapon, and every weapon or boost pickup refills 2, 3, 4, 5 rounds, the whole rack at level 5 |
| Deep Magazine | 7, 8, 8, 9, 10 rounds | 7, 8, 9, 10, 11 rounds (level 3 counts now) |
| Armor Plating | unchanged | unchanged |

No level of any upgrade got worse (a test checks each level against the old numbers). In code: `RELOAD`, `POWER_SHARE`, `POWER_TIME`, `MAGAZINE`, `RACK_REFILL` in `src/v3/data/armory.ts`; the refill is read in `collect()` in `src/v3/sim/game.ts` (a weapon pickup, which is also how a boost starts).

### Scrap

- **Earning:** 40 a wave cleared (waves 1–10), 50 a boss round survived, 150 for clearing the map, 250 for a first clear, 100 for a card found that you already hold. A lost run keeps all of it. A cleared map played on into endless banks its waves once.
- **Cards:** still found at random at the end of a run: one for any run past wave 3, and one more the first time a map is cleared (a normal run finds one card, a first clear two; 2026-12-04, see "The economy round" below; it was 1, +1 for a clear, +1 for a first clear). A new card joins at level 1; a duplicate pays 100 Scrap, never a level. In chapters 1 and 2 a find is a new card only 1 time in 3.
- **Levels 2–5:** bought in the Armory: 600 / 1200 / 2000 / 3200 Scrap (it was 150 / 300 / 500 / 800; 2026-12-04).
- **In the run:** a SCRAP read-out in the HUD under the score (nothing to tap). **At the end:** "+N scrap" beside the score, and a line by line ledger (waves, boss rounds, map cleared, first clear, repeat cards, banked).
- **The Armory screen:** the bank in the head ("420 scrap · 14 cards found"). Tap a card you hold: the bar under the row shows its level and next level, **Equip** (or Take off), and **Level up · LV n** with its cost; greyed with "need N more" when short, "Max level" at 5. Each held card also shows its next cost (amber when you can pay). The menu's Armory count glows amber when a level can be bought.
- **Saves:** Armory save version 3. A version 2 save (round 7's cards) keeps every level and card count, Scrap starts at 0. A Deep Magazine equipped in the Gun bay moves to Supply if Supply is free (Supply's own card wins otherwise), and an emptied Gun bay takes the best gun card held. Saves older than version 2 are cleared as before. Broken Scrap values read as 0.
- **Free Play, the Test Lab, replays and developer runs** earn no Scrap and show no counter.

![A lost run's Scrap](img/armory/phone-result.png)

### Bays and names

- **Gun** (4): Quick Reload, Wide Warhead, Fast Motors, Proximity Fuse. **Hull** (3): Armor Plating, Deck Guns, Damage Control. **Supply** (4): Deep Magazine, Long Loads, Supply Lines, Stockpile.
- The bay keeps its name, **Supply** (the player turned down "Stores"); its line now reads "Rounds, weapon drops and power-ups".
- The Armory's Point Defense is shown as **Deck Guns**; its id stays `pointdef` (saves, logs, bot presets). The weapon Point Defense keeps its name.

![The Supply bay](img/armory/phone-supply.png) ![The Hull bay, a level short of Scrap](img/armory/phone-hull-short.png) ![The HUD's Scrap](img/armory/phone-hud.png)

Screenshots: `node e2e/v3-armory-shots.mjs` (844×390, 667×375 and 1280×720; `SHOT_DIR` defaults to `docs/design/img/armory`).

### Measured on the real game code

`tools/v3/armory-ideas/check.ts` plays plain Armory loadouts as the game reads them (no overrides), summed by `check-sum.mjs` into `check-results.json`. Same play as the lift: the "you" bot, the map's counter kit, every wave played, the five chapter 1 maps, 12 seeds, paired with No Armory.

**The lift matches the harness exactly.** The game changed between the lift's measurement and this build (Deck Guns 5 saved 8.2 then, 6.7 now; No Armory 25.1 then, 24.8 now), so `lift.ts` was played again on the same game just before the build (`lift-rerun-results.json`) and compared run for run:

| Config | Lift harness, same game (ships lost / saved) | Real code (ships lost / saved) | `lift-results.json` (saved) |
| --- | --- | --- | --- |
| Quick Reload 5 | 19.4 / 5.3 | 19.4 / 5.3 ± 1.0 | 6.7 |
| Stockpile 5 | 18.6 / 6.2 | 18.6 / 6.2 ± 1.1 | 5.8 |
| Long Loads 5 | 19.2 / 5.6 | 19.2 / 5.6 ± 1.0 | 5.2 |
| Your usual build (QR 5, DC 4, SP 5) | 10.0 | 10.0 (was 11.0 before the lift) | 10.3 |
| Best build (WW 5, AP 5, SP 5) | 5.6 | 5.6 (was 6.9) | 5.8 |

All within one standard error of `lift-results.json`. Quick Reload's 5.3 is the furthest (6.7 then); it is the game's drift, not the build (the harness gives the same 5.3 today).

**New Deep Magazine 5 (11 rounds):** 6.1 ± 1.1 ships saved alone. With Quick Reload 5 (they can now ride together): 8.2 saved at 11 rounds, 8.4 at 10: the 11th round changes nothing. The masher bot gains more from the pair (13.1 saved) than "you" (8.2), and with it loses 15.4 ships a run against "you"'s 16.6: within noise, but the gap is the sign round 6 watched for.

**Marrow with the best build:** 1.7 ships lost a run (12 seeds, before round 8) and 1.8 after round 8's Marrow changes (24 seeds, won 100%): still just under the "nearly trivial" line of 2, as the brainstorm warned.

**Supply Lines, again on more seeds** (48 seeds a map, 240 runs a config; not changed): 3.7 ± 0.5 ships saved with the counter kit, 3.1 ± 0.5 with the bot drafting for itself. The combo sweep's 4.9 and 0.8 (4 seeds) were noise: it is a steady ~3–4 on every map (2.9–4.1), now the weakest card in the Armory (the lifted three save 5.3–6.2).

**Bot win rates with the player's Armory** (`tools/v3/map-report/quick.ts --armory=player`, 60 seeds, after round 8; `quick-before-after.txt`):

| Map | Before | After |
| --- | --- | --- |
| Kesh | 27% | 40% |
| Marrow | 85% | 93% |
| Island | 38% | 35% |
| Behemoth | 30% | 38% |

The player's latest Armory (Wide Warhead 5, Deck Guns 4, Supply Lines 3) plays exactly as before: none of its numbers changed. The bot presets (`PLAYER_ARMORY`, `LATEST_ARMORY` in `tools/v3/bot-fit/measure.ts`, map-report `--armory`) keep their ids and levels, so they still mean the player's levels, now with the lifted numbers.

### Tools on Scrap

`tools/v3/sweep.ts` and `tools/v3/maps-plan/campaign.ts` model a career with Scrap: cards found with `findCards`, Scrap from `scrapFor`, spent with `spendScrap` on the loadout first. `lift.ts` measured the pre-build numbers and is kept as the record; re-check with `check.ts`.

### Checks

`npx tsc --noEmit`; `npx vitest run --exclude '.claude/**'` (new tests in `tests/v3/v3.test.ts`: the lift values and no level worse, Deep Magazine's rounds, Deck Guns, the rack refill in play, finding cards, Scrap earning, spending and costs, the version 2 save migration); `npm run v3:map-lab -- baseline` (rewritten for 33, replays exactly); `e2e/v3.mjs` (the save migration, the Armory with Scrap: levels a card, checks the cost and the greyed next level, equips, Deck Guns, the HUD's Scrap, a lost run's Scrap on the result screen).

## The four new upgrades (2026-11-20, LOG_VERSION 40)

The player on the review page: "Do life boat, salvage crew, boiler and quarter master". Branch `claude/v3-armory-new`. The Armory was then 15 cards (it is 16 since Armor Piercing, below): **Gun** 4, **Hull** 5 (+ Boilers, Lifeboats), **Supply** 6 (+ Quartermaster, Salvage Crews). Each has five levels, is found like any card and levelled with the same Scrap (150 / 300 / 500 / 800). Measured in `tools/v3/armory-ideas/new-upgrades.md`.

| Upgrade | Bay | Level 1 → 5 | Ships saved at level 5 (alone; on the player's Armory) |
| --- | --- | --- | --- |
| Boilers | Hull | the convoy sails 104% → 120%; level 5 doubles Full Steam (the power-up and the boost) | 2.5 kit / 1.5 own draft; −0.6 (nothing) |
| Lifeboats | Hull | *(reworked in log 44, below)* ~~the first ship sunk in a wave counts as half a loss, in 2 / 4 / 6 / 8 waves a run, every wave at level 5~~ | was: no ship saved; 3.6 off the loss tally; the player's build wins 62% of runs, not 45% |
| Quartermaster | Supply | *(reworked in log 44, below)* ~~re-roll the weapon draft 1 / 2 / 3 / 4 / 4 times a run; level 5 deals four cards~~ | was: 2.5 own draft; 0.9 |
| Salvage Crews | Supply | +10% Scrap a level (+50%) | none, by design; 528 → 792 Scrap a run |

- **Boilers and Quartermaster land under the 5–8 band**, and their own numbers can't lift them: 130% and 150% speed save 4.3 and 4.7 alone and nothing on the player's build; 4, 6 or 10 re-rolls save the same (the bot spends 1.8). Kept at the brainstorm's numbers (Quartermaster's re-rolls spread so every level counts); a second job for Boilers is the player's call.
- **Lifeboats' half loss.** The ship still sinks (score, "ships sunk", the wave records); only the run's loss count takes half of it (`shipsSunk()` = sunk − restored − the boats' halves). The HUD's SUNK pips fill half a pip for it (two halves make a whole one), "LIFEBOATS · ½ LOSS" floats over the wreck, and the result screen says "N ships sunk · k by lifeboat (½)". The last-ship warning comes at one ship or less left (half a ship left is still the last). A VIP tanker (3 losses) counts 1.5. Each boss round is its own wave (one boat each); a bonus wave shares the number, and the boat, of the wave it follows. The convoy restored before the boss rounds wipes the halves with the losses they were of; boats already used stay used.
- **Quartermaster's re-roll.** A **Re-roll** button in the draft's top-left corner with the re-rolls left ("4 left"), greyed at none, only on a run that has the card. A re-roll deals the hand again from the draft's own dice (a new log command, `'x'`, so a log replays it), from weapons the old hand did not show when enough are open; a Test Lab draft still deals its tested weapon first. Four cards (five with Resupply) sit in one row. The bots (watch mode, the personas, `sim/bot.ts`) re-roll a hand with no weapon they hold to level and none of their four favourites for a free slot, while a new hand could still bring one.
- **Salvage Crews** multiplies the run's own Scrap (waves, boss rounds, the clear, a first clear), not a repeat card's 100; the result's ledger has a "salvage crews" line, and the HUD's Scrap counts it.
- **Saves and logs.** The Armory save stays version 3: a save without the new ids loads them at level 0, everything else kept. LOG_VERSION 40 (new armory ids, the `'x'` command); 40 still replays 39 (`LOG_REPLAYS = [39, 40]`): a run without the new upgrades is the same game, and the map-lab baseline replays unchanged but for its version (the state hash leaves out the new fields at their defaults).
- **Art:** a steaming ship (Boilers), a crew rowing clear with ½ (Lifeboats), a fan of cards and a turning arrow (Quartermaster), a crane lifting a crate (Salvage Crews), in the bay's colour like the others. Hull's five and Supply's six cards fit one row on a phone; on a short phone the blurb is cut to two lines so the bar stays on screen.

![The Supply bay with Quartermaster and Salvage Crews](img/armory/phone-supply.png)

Checks: `npx tsc --noEmit`; `npx vitest run` (new `tests/v3/armoryNew.test.ts`: each upgrade's numbers, Boilers' speed and Full Steam and Saltgate's lock clocks, Lifeboats' half loss and the run's end, the boats a level and the restore, Quartermaster's four cards, the re-roll's determinism, its log replay and the bots' rule, Salvage's Scrap, an old save); `npm run v3:map-lab -- baseline`; `e2e/v3.mjs` (Hull 5 / Supply 6 cards fit a phone, the half pip, the Re-roll button deals a new hand, logged, and the run replays); `e2e/v3-armory-shots.mjs` (the screenshots here, with Boilers and Quartermaster held).

## Lifeboats and Quartermaster reworked (2026-11-21, LOG_VERSION 44)

The player's answers on the hub. Lifeboats: "alternate the repair and extra life options between levels. level 1 - repair carrier between rounds by 66%, Level 2 - 66% of carrier and all ships, level three can draft a life as an option and skip your upgrade. level four all ships and carriers restored to 100% after each wave". Quartermaster: one re-roll · two · a free bomb ("a use whenever bomb … a golden one that stays there so they can use it when they want") · three re-rolls · four cards and a free weapon level-up. Branch `claude/v3-armory-rework`. Measured in `tools/v3/armory-ideas/new-upgrades.md` ("reworked").

| Level | Lifeboats (Hull) | Quartermaster (Supply) |
| --- | --- | --- |
| 1 | between waves the carrier mends 66% of its missing hull | 1 re-roll a run |
| 2 | the carrier and every ship afloat mend 66% | 2 re-rolls |
| 3 | level 2, and a **Lifeboat card** (+1 life) in the draft after every 3rd wave | 2 re-rolls and a **golden bomb** |
| 4 | every hull mended to full between waves; the card stays | 3 re-rolls, the bomb |
| 5 | level 4, and **the run starts with +1 life** (a proposal: see below) | 3 re-rolls, the bomb, **4 cards** a draft, a **free level-up** once a run |

Measured at level 5 against none (60 runs each, the "you" bot drafting for itself): **Lifeboats** saves 2.0 ships alone and none on the player's Armory (Damage Control 4 already mends), but wins runs: 50% → 67% on the player's build under the real rules (3% → 15% alone). **Quartermaster** saves 4.7 ships alone (was 2.5) and 2.1 on the player's build (was 0.9), and wins 50% → 67% there.

- **What "repair the ships" means.** A ship has 3 hull points and the carrier 12; ships sail through and new ones come, so the ones mended are the ships afloat as a wave is cleared. 66% of the missing points, rounded to whole points: a ship one point down is mended, two down gets one back; the carrier at 6 of 12 gets 4. From level 4 every hull is full. A "+1", "+4 HULL" floats over each mended hull, with the repair sound. The mend comes as each regular wave (and boss round) is cleared, not after a bonus wave.
- **The Lifeboat card.** Dealt in the draft after waves 3, 6, 9 and 12 (and every 3rd endless wave), one a draft, added to the hand (four cards, five with Quartermaster 5: the hand's weapons are the ones it would have dealt; no dice are drawn for it, so a run without it plays as before and a re-roll deals it again). Taking it is +1 life in place of a weapon or level: one more ship can be lost (`lossLimit` = the tempo's limit + `extraLives`). The convoy restored before the boss rounds keeps the lives. It is orange, badged "+1 LIFE", and says the lives left now and after ("6 → 7 lives"). Each life is one more pip on the HUD's SUNK row, outlined in lifeboat orange (a second row past seven). The bots take it when 3 or fewer of their lives are left, or when no weapon in the hand can be taken.
- **Lifeboats level 5 (the player didn't say).** In the spirit of "alternate repair and life" (1 repair, 2 repair, 3 life, 4 repair, 5 life), level 5 starts the run with one extra life (a seventh pip from wave 1). The other option, the life card every other wave, was set aside: a life you can count on from the start reads more clearly on the card, and the draft's choice stays a choice. **A decision for the player.**
- **The golden bomb.** From Quartermaster 3, a round gold button marked BOMB sits in the left rail under the ships slider from the run's start, glowing, until it is tapped; then it is gone for the run. It sets off the Nuke (every enemy and munition on the map; structures and the Dreadnought take its 3 hits), in any wave, boss rounds and special events included, with the Nuke's blast sound, a shake and "GOLDEN BOMB" over the carrier. It is greyed during a replay or while the bot has the controls. A new log command, `'n'`. Placement at 874×402: the left rail is the left thumb's and has room under the slider; the right rail is full (HUD, pause, speed, three weapon buttons). The bots keep it for when it counts: in a boss round with 3 threats about to hit, before that with 6 once the run is pressed (half its lives or fewer, or the carrier at half) or from wave 8, and any time the last ship has two about to land (they set it off in every run, on average in wave 9).
- **The free level-up (Quartermaster 5).** A gold **Free level-up** button in the draft's top-right corner (Re-roll is top-left), once a run. Tapping it turns the held weapons (above the cards) into "+1" chips; tapping one gives it a level and the draft stays open for its pick (Cancel goes back). Chosen over an automatic level-up of the lowest weapon at the first draft: the player picks which weapon, at the draft they want, and the button says what it does. Greyed when used, or when nothing held is below MAX. A new log command, `'l'`. The bots spend it at the first draft they hold a weapon, on the one they stack.
- **Re-rolls at level 5 stay at 3.** The earlier measure found the bot spends under two a run and more on hand change nothing; the level adds the fourth card and the free level-up instead.
- **Saves and logs.** The ids stay `lifeboats` and `quartermaster`: a save holding them loads its levels, which now mean the new effects. LOG_VERSION 44 (43 is the Battery rebuild's): the half loss gone, the mend, the Lifeboat card (a pick, `'u' 'lifeboat'`), the golden bomb (`'n'`), the free level-up (`'l'`), the new re-roll counts. Only 44 replays (`LOG_REPLAYS = [44]`); a run without either card plays as at 42 (the map-lab baseline replays unchanged but for its version). The result screen says "N ships sunk · k extra lives".

![The golden bomb and an extra-life pip at 874×402](img/armory/iphone-hud-gold-bomb.png)
![The draft after wave 3: Re-roll, Free level-up, four weapons and the Lifeboat card](img/armory/iphone-draft-lifeboat.png)
![Lifeboats in the Hull bay](img/armory/iphone-hull-lifeboats.png) ![Quartermaster in the Supply bay](img/armory/iphone-supply-quartermaster.png)

Checks: `tests/v3/armoryNew.test.ts` (each level's numbers; the mend at levels 1, 2, 4 and as a wave clears; the Lifeboat card's waves, its determinism and the re-roll; a life taken, the limit and the restore; level 5's start life; the bots' rule; the golden bomb: none below 3, stays until used, fires once, logged and replayed, the bots' use; the free level-up: once, held weapons only, logged and replayed; an old save); `e2e/v3.mjs` (at 874×402: the orange pip, the bomb on screen and clear of the rail's controls, tapped and logged, the Lifeboat card, the free level-up, the re-roll, the card taken); `e2e/v3-armory-shots.mjs` (the `iphone-*` shots).

## The short version

- **Keep all 11 upgrades.** None is useless once lifted. Long Loads gets a new job (its own number can’t lift it); Deep Magazine’s dead level 3 gets a round; the Armory’s Point Defense is renamed (it clashes with the weapon).
- **The lift, now:** Quick Reload −40% at level 5 (4.5 → 6.7 ships saved), Stockpile 3.25× drops and 2.5× time (3.1 → 5.8), Long Loads refills the rack on a pickup (3.3 → 5.2). Armor Plating unchanged (13.9).
- **Unlocks: Scrap, survivor.io style.** Cards are still found at random after a run; levels are bought with Scrap earned in every run, by your choice. The three cards you equip reach level 5 in about 8–13 runs instead of 20–26 (strong/average player).
- **Bays:** keep three; Deep Magazine moves to Supply, renamed Stores (4 / 3 / 4).
- **Three other ways:** A. Refit Points (a budget instead of bays), B. Commendations (a perk for a feat on each map; recommended next), C. Branching Levels (a fork at levels 3 and 5).
- **New upgrades: 3** (Quartermaster, Siege Shells, Boilers), after the lift and the system choice.

## How the Armory works today

- 11 upgrades in three bays: Gun (5), Hull (3), Supply (3). Each has 5 levels, so 55 cards fill the Armory.
- Every level is a card won at the end of a run, never bought: 1 card for a run that cleared at least 3 waves, +1 for clearing the map, +1 more the first time you clear it.
- Each card is drawn at random from the upgrades not yet at level 5. A card you already hold adds a level. You never choose which one you get.
- A run takes one upgrade from each bay (the one you equip). The first card you win in a bay is equipped for you.
- Free Play and dev runs win nothing. Salvage, the round 1 currency you spent on gun upgrades, was removed in round 7.

## Every upgrade

Ships saved a run (all 13 waves) by each upgrade alone at level 5, against no Armory: the combo sweep’s Armory stage (`tools/v3/combo-sweep/results/armory.json`, 4 seeds on each of the five chapter 1 maps), with the map’s counter kit and with the bot drafting for itself. No Armory loses 24.5 (counter kit) and 26.2 (own draft) ships a run.

| Upgrade | Bay | Level 1 → 5 | Saved, counter kit | Saved, own draft | Call |
| --- | --- | --- | --- | --- | --- |
| Quick Reload | Gun | 1.27 s a round → 0.95 s (−30%) | 2.8 | 3.8 | **Change** |
| Wide Warhead | Gun | 140% blast → 300% blast | 5.1 | 7.1 | **Keep** |
| Fast Motors | Gun | 120% speed → 200% speed | 5.3 | 5.9 | **Keep** |
| Deep Magazine | Gun | 7 rounds → 10 rounds | 5.2 | 5.8 | **Change** |
| Proximity Fuse | Gun | 136% fuse reach → 243%, hits for 2 | 7.1 | 8.7 | **Keep** |
| Armor Plating | Hull | 8% glance off → 40% glance off | 13.3 | 14.7 | **Keep** |
| Point Defense (Armory) | Hull | a shot every 3.5 s, 280 m → every 2 s, 360 m | 7.1 | 8.3 | **Change** |
| Damage Control | Hull | +1 hull every 10 s → every 4 s | 8.9 | 13.3 | **Keep** |
| Long Loads | Supply | 19 s a weapon → 35 s a weapon | 3.9 | 2.8 | **Change** |
| Supply Lines | Supply | 108%, one every 26 s → 140%, one every 20 s | 4.9 | 0.8 | **Keep** |
| Stockpile | Supply | 115% drops, 110% time → 175% drops, 150% time | 2.3 | 2.4 | **Change** |

### Quick Reload (Gun): Change

Each round loads 6% faster a level.

- Strong: Felt every second of a run. Your usual build uses it, and it is the cleanest “more gun” upgrade.
- Weak: Second weakest in the Armory (2.8 ships saved with the counter kit). It was capped at −30% after V2’s round 6 audit found mashing won with an 11-round rack reloading 55% faster; with one gun card a run that pairing can’t happen any more.
- **Change.** Lift it to −40% at level 5 (see the lift): measured 4.5 → 6.7 ships saved.

### Wide Warhead (Gun): Keep

Interceptor blast 40% wider a level.

- Strong: In the two best full builds of the sweep. Huge on swarm maps: +13.3 on Marrow.
- Weak: Middling alone (5.1), and swingy: it does nothing on Harbor Mouth.
- **Keep.** Keep as it is. It makes a build, which is what a gun card should do.

### Fast Motors (Gun): Keep

Interceptors fly 20% faster a level.

- Strong: Even across maps (5.3 with the counter kit, 5.9 drafting for itself). Easy to feel.
- Weak: Never the best at anything; a safe middle pick.
- **Keep.** Keep. It is where the middle should be.

### Deep Magazine (Gun): Change

More rounds in the rack (+1 at levels 1, 2, 4 and 5).

- Strong: Middle value (5.2); helps the burst moments, the boss rounds most.
- Weak: Level 3 adds nothing (8 → 8). In all three of the worst full builds. Overlaps Quick Reload: both just mean “more shots”.
- **Change.** Make every level count: 7, 8, 9, 10, 11 rounds (not measured). Safe while it stays in the Gun bay, where it can’t pair with Quick Reload; if it moves to Stores (see Categories), keep 10 at level 5.

### Proximity Fuse (Gun): Keep

Bursts closer to a fast target; level 5 hits for 2.

- Strong: The best gun card (7.1; 8.7 drafting for itself). Level 5 is a real “wow” level.
- Weak: Levels 1–4 are hard to feel; the value is in level 5.
- **Keep.** Keep. The model for what a level 5 should feel like.

### Armor Plating (Hull): Keep

8% more of the hits on a ship or the carrier glance off, a level.

- Strong: The strongest card by far: 13.3 ships saved, more than most whole weapons. Works on every map.
- Weak: It makes the Hull bay a non-choice: once you have it, nothing else in the bay competes.
- **Keep.** Keep as it is: your call (no upgrade you own gets worse). The lift brings the weak ones up instead.

### Point Defense (Armory) (Hull): Change

The carrier shoots the nearest threat on its own.

- Strong: Strong (7.1), and best on Kesh (+14.3), where the drones come at the carrier.
- Weak: Shares its name with the Point Defense weapon you draft in a run. Weak on the Strait (+1.3).
- **Change.** Keep its numbers; rename it (e.g. “Deck Guns”) so it is not confused with the weapon.

### Damage Control (Hull): Keep

Crews patch every damaged hull, ships and carrier.

- Strong: Second best (8.9; 13.3 drafting for itself, nearly Armor Plating). In your usual build.
- Weak: Invisible: you rarely see a patch land.
- **Keep.** Keep. Maybe a small “+1” float when a patch lands (art, not balance).

### Long Loads (Supply): Change

A weapon pickup stays in the gun 4 s longer a level.

- Strong: Simple to read.
- Weak: Weak (3.9) and can’t be lifted with its own number: at 50 s and 65 s it saved 2.8 and 2.8, no more than at 35 s, because a new weapon drops before the old one runs out.
- **Change.** Give it a new job: every weapon pickup also refills the rack. Measured 3.3 → 5.2 at level 5.

### Supply Lines (Supply): Keep

Weapons drop more often, with a shorter wait for a guaranteed one.

- Strong: Middle with the counter kit (4.9); big on Harbor Mouth (+13.8). In the second best full build.
- Weak: The weakest card when the bot drafts for itself (0.8): more drops of a random draft help less than more drops of a planned kit.
- **Keep.** Keep for now and measure it again on more seeds after the lift (it is outside the three you picked).

### Stockpile (Supply): Change

Power-ups drop more often and last longer.

- Strong: Power-ups are the fun pickups (Overdrive, Shield, the Nuke). In the best full build of the sweep.
- Weak: The weakest card alone (2.3), and in your usual build.
- **Change.** Lift it to 3.25× drops and 2.5× time at level 5: measured 3.1 → 5.8.

## Categories (the bays)

- Gun has 5 cards, Hull 3, Supply 3, and a run equips one from each. So a random card is a Gun card 5 times in 11, but only one Gun card is ever used: Gun cards are the ones most often wasted.
- Hull holds the three strongest cards (Armor Plating, Damage Control, Point Defense: 13.3, 8.9, 7.1). Once you own Armor Plating the bay is a non-choice.
- Supply holds three of the four weakest (4.9, 3.9, 2.3). Its card often feels like a wasted win (the sweep’s own note).
- Two names clash: the Armory’s Point Defense and the Point Defense weapon.

Options:

- **Three bays; Deep Magazine moves to Supply (renamed Stores) (recommended).** Gun: Quick Reload, Wide Warhead, Fast Motors, Proximity Fuse. Hull: Armor Plating, Damage Control, Deck Guns. Stores: Deep Magazine, Long Loads, Supply Lines, Stockpile. 4 / 3 / 4. The smallest change that fixes the two worst problems: a Gun card is wasted less often, and Stores gets a middle card. Magazine fits: it is “what the gun carries”, like a weapon load. Runs keep three upgrades, so no big retune. One check: Deep Magazine 5 and the lifted Quick Reload 5 could now be equipped together (10 rounds, −40% reload). That is short of V2’s mashing line (11 rounds, −55%), but needs a sweep.
- **Keep the three bays as they are.** Only the lift and the rename. Nothing to relearn. The lift alone brings Supply closer to the middle.
- **Four bays: Gun, Loader, Hull, Supply.** Gun: Wide Warhead, Fast Motors, Proximity Fuse. Loader: Quick Reload, Deep Magazine, Long Loads. Hull: the three. Supply: Supply Lines, Stockpile, and one new card. Even bays of three, and a fourth card a run makes a build feel bigger. But four equipped upgrades are stronger than three: maps and the bot reports would need a retune.
- **No bays: a points budget.** See idea A (Refit Points). The most freedom, the most to rebuild.

## Unlocks and currency: Scrap

Find cards at random, as now. Level them with Scrap you collect in every run, and choose which ones.

In Survivor.io, gear drops at random from chests, and you level the gear you own with gold and blueprints earned in every run, win or lose. You choose what to level. In-run XP only levels your skills for that run.

**The loop**

1. In the run: every wave you clear and every boss round you survive pays Scrap (a counter by the score; nothing to tap, so it adds no work in a busy wave).
2. End of the run: the Scrap is banked, win or lose. The card drop was (1, +1 for a clear, +1 for a first clear; now 1, +1 for a first clear), but a card is now a FIND: a new card joins the Armory at level 1; a card you already hold turns into 100 Scrap.
3. In the Armory: tap a card you hold to level it, if you have the Scrap. You choose which cards grow, so the three you equip can reach level 5 long before the rest.

| Scrap earned | |
| --- | --- |
| A wave cleared (waves 1–10) | 40 |
| A boss round survived (11–13) | 50 |
| Clearing the map | 150 |
| First clear of a map | 250 |
| A card you already hold | 100 |

A cleared map pays 700 Scrap (+250 the first time).

| Scrap to level a card | |
| --- | --- |
| Level 1 → 2 | 600 |
| Level 2 → 3 | 1200 |
| Level 3 → 4 | 2000 |
| Level 4 → 5 | 3200 |

7000 Scrap takes one card from level 1 to 5 (the build of 2026-11-20 charged 150 / 300 / 500 / 800: 1750; see "The economy round"). The Pacing model below was made with those first numbers and is kept as the record.

**Pacing** (a model, not a playtest: 2000 simulated careers a player type with today’s card drops; a lost run ends near wave 8, 6 and 4; first clears are the first five wins):

| Player | Wins | Runs until the 3 you equip are at L5: today → Scrap | Runs until all 55 levels: today → Scrap |
| --- | --- | --- | --- |
| Strong player | 70% | 20 → 8 | 29 → 26 |
| Average player | 40% | 26 → 13 | 36 → 34 |
| Casual player | 10% | 34 → 34 | 47 → 57 |

With Scrap you choose where levels go, so the three cards you equip reach level 5 two to three times sooner for a strong or average player. The whole Armory takes about as long as today. A casual player, who rarely clears a map, earns little Scrap and gains least; a floor (say 100 Scrap for any run that clears 3 waves) would help them, at the cost of a faster Armory for everyone.

**What it replaces**

- A duplicate card no longer adds a level; it pays 100 Scrap.
- Levels 2–5 are bought with Scrap, by your choice, not drawn at random.
- Kept: cards are still found only at the end of a run, at random, and only one card a bay is equipped.

**Against round 7.** Round 7 removed Salvage and made every level a random card on purpose (your words: “they need to get that card at the end of the game. They don’t get to pick which ones… to get the next reload, you need to win another reload from a random drop”). This design keeps the random find but makes the levels a choice, so it brings back half of what round 7 took out. The question below asks which you want now.

**Your save.** Your levels stay. Scrap starts at 0, or (an option) every level you hold above 1 is refunded as Scrap so you can re-spend it.

## Three other ways to change the Armory

### A. Refit Points: Loadout budget with trade-offs

No bays. Each run you fit cards up to a points budget, and some cards carry a drawback that buys you more points.

- How it plays: The carrier has 10 refit points. A card costs its level in points (Armor Plating 5 = 5 points). Carry any mix: Plating 5 + Damage Control 5, or five cards at level 2. “Heavy” versions trade a drawback for points: Heavy Plating (+2 points, the convoy sails 10% slower), Hot Loads (+2, the rack is 2 rounds smaller). The budget grows with chapters (10, 12, 14, 16).
- Strong: Real build choices every run; the bays’ “one each” rule goes, and so does Armor Plating’s lock on the Hull bay. Drawbacks make interesting builds (all-in on the gun).
- Weak: Stacking two hull cards may break balance (Plating + Damage Control together is untested). More to think about before every run, on a phone. The budget needs tuning per chapter.
- Cost to build (M): Medium: about 3–4 days. save.ts (a budget, not one-a-bay), app.ts (the fitting screen), the drawbacks in armory.ts and game.ts, a combo-sweep stage for stacked builds.

### B. Commendations: Perks tied to maps and chapters

Each map awards one Commendation for a feat on it, a small permanent perk that fits that map. Twenty maps, twenty medals.

- How it plays: Clear Kesh with no ship lost in the Drone Storm: Storm Rigging (drones drift 10% slower everywhere). Clear Marrow with the radar slowed under 30 s: Radar Pickets (a threat is marked 1 s sooner). A chapter’s five medals unlock a chapter perk slot. Medals are a fourth slot beside the bays: equip one.
- Strong: Ties the Armory to the campaign and gives every map a replay goal. Each perk teaches the map it came from. Easy to add one per map as maps are built.
- Weak: 20 small perks to design and measure. Feats can feel grindy if too hard. A fourth slot makes runs stronger (needs a check per chapter).
- Cost to build (M): Medium–large, but spread out: about 2 days for the system (feat tracking in telemetry, a medals screen, one slot), then about half a day a map.

### C. Branching Levels: A small tech tree inside each card

At level 3 and level 5 each card forks: you choose one of two versions. Same 11 cards, twice the builds.

- How it plays: Wide Warhead 3: Cluster (three small bursts) or Shaped (a long narrow blast). Armor Plating 5: Reactive (a glancing hit shoves the threat back) or Spaced (the carrier takes no hits for 2 s after a ship is hit). Quick Reload 5: Autoloader (−40% reload) or Hot Swap (the rack refills when a weapon loads). You can re-pick a fork in the Armory between runs.
- Strong: Gives each level 5 a “wow” moment, like Proximity Fuse already has. Depth without more cards to find. Fits the Scrap system well: Scrap buys the levels, the fork is the choice.
- Weak: 22 forks to design, draw and balance; each fork needs its own sweep. Hard to show on one phone card.
- Cost to build (L): Large: about 5–7 days. New effects in game.ts for each fork, the fork picker in app.ts, art for 22 forks, a sweep stage per fork.

## New upgrades

**Recommended: 3.** Three, one for each gap below that nothing in the Armory touches today: the in-run draft, the boss rounds, and the convoy’s own movement. Not more: 11 cards already take 30+ runs to fill, and every new card thins the random finds. Build them after the lift and the system choice, so they are tuned against the new numbers.

| Candidate | Bay | Gap it fills | What it does | Risk | |
| --- | --- | --- | --- | --- | --- |
| Quartermaster | Supply | The draft between waves, the run’s main decision. Nothing in the Armory touches it. | Re-roll the draft: 1 re-roll a run at level 1, up to 3 at level 5; level 5 also shows 4 cards instead of 3. | The sweep found the first weapon matters most; a re-roll makes getting it surer, which may be strong early. | **recommended** |
| Siege Shells | Gun | The boss rounds and structures (launchers, the Dreadnought). Boss rounds cost 1–4 ships a run, and no card is aimed at them. | Interceptors deal +1 damage to bosses and structures at level 3, +2 at level 5; lower levels shorten a structure’s rebuild. | Only matters in the last three rounds and on structure maps; may read as weak on others. | **recommended** |
| Boilers | Hull | The convoy itself: how long it is exposed. Every hull card soaks hits; none shortens the trip. | The convoy sails 4% faster a level (20% at level 5). Level 5: Full Steam pickups last twice as long. | Faster ships change map timing (radar, lock gates); a map built around a slow crossing may play differently. | **recommended** |
| Drill Sergeant | Supply | The opening. The first weapon matters most (combo sweep). | Your first drafted weapon starts at level 2. | A close cousin, Head Start (draft a weapon before wave 1), changed nothing in round 7: late waves decide runs. | spare |
| Salvage Crews | Supply | Only with the Scrap system: a card that earns more Scrap. | +10% Scrap a level. | An economy card, not a battle card: it makes runs no easier, and the best players would always equip it. | spare |
| Lifeboats | Hull | The loss rule: a sunk ship counts fully. | The first ship sunk each wave counts as half a loss. | Changes the loss rule, which the maps’ difficulty is built on. Armor Plating already does much the same job. | spare |

## The short-term lift (measured before the build; applied, see What was built)

Not applied yet. Each upgrade alone at level 5, with the map’s counter kit forced, the “you” bot, 12 seeds on each of the five chapter 1 maps (60 runs), paired with No Armory on the same seeds; ± is one standard error. The sweep’s middle for comparison: Point Defense 8.2, Proximity Fuse 7.3; Armor Plating 13.9 (unchanged).

Measured with `tools/v3/armory-ideas/lift.ts` (configs in `candidates.mjs`; runs in `lift-runs.jsonl`, summed by `summarize.mjs` into `lift-results.json`). A candidate replaces the run’s Armory numbers after the run is made, so no game code changed; the rack refill is played by the harness (a pickup is counted, then the rack is filled).

| Config | Ships lost a run | Saved | ± |
| --- | --- | --- | --- |
| `none` | 25.1 | 0 | 0 |
| `plating5` | 11.2 | 13.9 | 0.9 |
| `pointdef5` | 16.9 | 8.2 | 1.1 |
| `fuse5` | 17.8 | 7.3 | 1 |
| `reload5` | 20.6 | 4.5 | 0.9 |
| `reloadA` | 18.4 | 6.7 | 1 |
| `reloadB` | 17.4 | 7.7 | 1 |
| `longload5` | 21.8 | 3.3 | 1.1 |
| `longloadA` | 22.3 | 2.8 | 0.9 |
| `longloadB` | 22.3 | 2.8 | 0.9 |
| `stockpile5` | 22 | 3.1 | 0.9 |
| `stockpileA` | 20.8 | 4.3 | 1.1 |
| `stockpileB` | 19.3 | 5.8 | 1.1 |
| `longloadR` | 19.9 | 5.2 | 1 |
| `longloadRP` | 19.2 | 5.9 | 1 |
| `longloadP` | 21.2 | 3.9 | 1.1 |
| `stockpileC` | 20.1 | 5 | 1 |
| `reloadC` | 19.1 | 6 | 0.9 |
| `player` | 11.8 | 13.3 | 0.9 |
| `playerLift` | 10.3 | 14.8 | 1 |
| `top` | 7.3 | 17.8 | 1 |
| `topLift` | 5.8 | 19.3 | 1 |

### Quick Reload: 4.5 → 6.7 ships saved

8% faster a level (was 6%): −40% at level 5.

| Level | Now | Lifted |
| --- | --- | --- |
| 1 | 1.27 | 1.24 |
| 2 | 1.19 | 1.13 |
| 3 | 1.11 | 1.03 |
| 4 | 1.03 | 0.92 |
| 5 | 0.95 s a round | 0.81 s a round |

−40% lands in the middle (6.7 ± 1). −50% saved 7.7, the top of the middle, and is close to V2’s mashing line.

### Stockpile: 3.1 → 5.8 ships saved

+45% drops and +30% time a level.

| Level | Now | Lifted |
| --- | --- | --- |
| 1 | 115% drops, 110% time | 145% drops, 130% time |
| 2 | 130%, 120% | 190%, 160% |
| 3 | 145%, 130% | 235%, 190% |
| 4 | 160%, 140% | 280%, 220% |
| 5 | 175% drops, 150% time | 325% drops, 250% time |

Power-ups are rare, so it takes a big multiplier to matter: 2.5× drops saved only 4.3; 3.25× saves 5.8 ± 1.1.

### Long Loads: 3.3 → 5.2 ships saved

The load time stays; every weapon or boost pickup also refills rounds into the rack (2 at level 1, the whole rack at level 5).

| Level | Now | Lifted |
| --- | --- | --- |
| 1 | 19 s a weapon | 19 s, refills 2 rounds |
| 2 | 23 s | 23 s, 3 rounds |
| 3 | 27 s | 27 s, 4 rounds |
| 4 | 31 s | 31 s, 5 rounds |
| 5 | 35 s a weapon | 35 s, refills the whole rack |

Longer loads saved nothing (2.8 at 50 s, 2.8 at 65 s: a new weapon drops first). Refilling the rack saved 5.2 ± 1. Adding a shorter pity clock reached 5.9, but that is Supply Lines’ job. Only level 5 was measured; levels 1–4 are a straight line to it.

**Whole builds** (ships lost a run, all 13 waves):

| Build | Before | After |
| --- | --- | --- |
| Your usual build (Quick Reload 5, Damage Control 4, Stockpile 5) | 11.8 | 10.3 |
| The sweep’s best build (Wide Warhead 5, Armor Plating 5, Stockpile 5) | 7.3 | 5.8 |

Watch Marrow: with the best build and the lifted Stockpile it lost 1.7 ships a run (was 3.5), under the “nearly trivial” line of 2. Marrow already plays easy for the bot (combo sweep), so this is Marrow’s problem more than Stockpile’s, but check it in the next sweep.

In `src/v3/data/armory.ts` the lift would be: `RELOAD = [1, 0.92, 0.84, 0.76, 0.68, 0.6]`; `POWER_SHARE = [1, 1.45, 1.9, 2.35, 2.8, 3.25]`, `POWER_TIME = [1, 1.3, 1.6, 1.9, 2.2, 2.5]`; Long Loads keeps `LOAD_TIME` and adds a rack refill on every weapon or boost pickup of `[0, 2, 3, 4, 5, rack]` rounds (a new stat, read in `collect()` and `startBoost()` in `src/v3/sim/game.ts`). The card blurbs change with them.

## Open questions

- **ar1-q-lift:** Apply the lift as measured (Quick Reload −40%, Stockpile 3.25× drops and 2.5× time, Long Loads refills the rack)?
  1. Yes, all three now (recommended)
  2. Quick Reload and Stockpile now; Long Loads waits for the overhaul
  3. Hold all of it until the overhaul
- **ar1-q-longload:** Long Loads can’t be lifted by making loads longer. What should it do?
  1. A weapon or boost pickup also refills the rack (recommended)
  2. Refill the rack and a shorter wait for a guaranteed weapon drop (overlaps Supply Lines)
  3. Cut it and put a new Supply card in its place
- **ar1-q-earn:** How should Armory levels be earned from now on?
  1. Scrap: find cards at random, level the ones you choose with Scrap from every run (recommended)
  2. Scrap plus blueprints for each bay (Survivor.io’s two currencies)
  3. Keep today’s rule: every level is a random card
  4. Both: a duplicate card still adds a level, and Scrap buys levels too
- **ar1-q-lost:** Does a lost run keep the Scrap it earned?
  1. Yes, all of it (recommended; Survivor.io does)
  2. Half of it
  3. No Scrap for a lost run
- **ar1-q-save:** When Scrap arrives, what happens to the Armory you have now?
  1. Keep every level; Scrap starts at 0 (recommended)
  2. Refund every level above 1 as Scrap, so you can re-spend it
  3. Start the Armory again from empty
- **ar1-q-bays:** The bays: Gun has 5 cards, Hull 3, Supply 3, and a run uses one of each. Change them?
  1. Three bays; Deep Magazine moves to Supply (renamed Stores) (recommended)
  2. Keep the three bays as they are
  3. Four bays: Gun, Loader, Hull, Supply
  4. No bays: a points budget
- **ar1-q-pdname:** The Armory’s Point Defense shares its name with the Point Defense weapon. Rename the Armory card?
  1. Deck Guns (recommended)
  2. CIWS Mount
  3. Keep the name
- **ar1-q-next:** After the Scrap system, which other change to the Armory comes first?
  1. B. Commendations: a perk for a feat on each map (recommended)
  2. C. Branching levels: a choice at levels 3 and 5
  3. A. Refit Points: a points budget instead of bays
  4. None for now
- **ar1-q-new:** How many new upgrades?
  1. Three: Quartermaster, Siege Shells, Boilers (recommended)
  2. One or two (say which in the note)
  3. None until the lift and the new system have landed
  4. More than three
- **ar1-q-drops:** Supply Lines saved only 0.8 ships when the bot drafted for itself (it was 4.9 with the counter kit). Lift it too?
  1. Measure it again on more seeds first (recommended)
  2. Lift it now, like the other three
  3. Leave it
- **ar1-q-else:** Anything else?

## The review page

A published artifact with a database (capability `db`), made by `node tools/v3/armory-ideas/page.mjs <out.html>`. Link: https://claude.ai/artifact/KHGEfp7znMRD6oSX9xbn5N (store: `reviews/{itemId}` {verdict, note}, `answers/{questionId}` {choice, note}; ids `ar1-`).

| Collection | Fields | Ids |
| --- | --- | --- |
| `reviews/{itemId}` | `verdict`, `note`, `at` | upgrades `ar1-up-<id>` (keep / change / cut); lifts `ar1-lift-*` (ok / change); ideas `ar1-alt-*`, `ar1-new-*` (go / maybe / drop) |
| `answers/{questionId}` | `choice` (option index), `note`, `at` | `ar1-q-lift`, `ar1-q-longload`, `ar1-q-earn`, `ar1-q-lost`, `ar1-q-save`, `ar1-q-bays`, `ar1-q-pdname`, `ar1-q-next`, `ar1-q-new`, `ar1-q-drops`, `ar1-q-else` |

When the player has marked it: `ArtifactData` `list` both collections, save them as `tools/v3/armory-ideas/review-<date>.json`, and count from that file.

## 2026-12-02: same-size cards, two statements, a confirm before spending

The player, from the menu on an iPhone: "all the armory upgrades should be the same size cards and you should just scroll to the side to see more"; "audit the descriptions … easy to read and it is just one statement what it is"; "one statement for what it does and what it is and then a second statement for what the current upgrade does. Then when the player hits the upgrade it will show what the new upgrade is and ask the player to confirm to spend scraps … all armory cards". UI and text only: no sim number, save or log version changed.

- **Same size, scroll sideways.** Every card in every bay is one size (170 × 176 px on a landscape phone, 170 × 262 on a taller screen); the row scrolls sideways (snap, momentum, no scrollbar). 170 px is chosen so that on 667, 812 and 874 px wide phones the next card peeks in at the edge; the card picked (or the equipped one) is scrolled into view, and the row keeps its place when a card is tapped or levelled. The per-count `n3`-`n6` shrinking rules are gone.
- **Two statements on the card.** Statement 1 is the blurb, one short plain sentence (four to six words, no level maths). Statement 2 is "Now: " and what the current level does (for a card not found yet, "First card: " and what its first level gives). The "Next:" line and the cost left the card face; so did the repeated "Next:" in the bar under the row (name, level, Equip, Level up).
- **Confirm before spending.** Level up opens a sheet over the Armory: the card, `LV n → LV n+1`, what this level does and what the new one does, the cost against the Scrap held, and two 44 px keys, Cancel and Confirm. Cancel, Escape and a tap outside spend nothing; Confirm spends once (a second tap does nothing). Level up stays greyed, with what is missing, while the bank is short, so the sheet is only reachable when the level can be paid for.
- **Detail that does not fit a card** lives in the sheet only (`ArmoryDef.detail`), for the level about to be bought: Lifeboats' life card every three waves, Quartermaster's golden bomb, fourth card and free level-up, Boilers' Full Steam, Proximity Fuse's 2 damage. The level-5 extras are also in the card's "Now" line at level 5.

| Card | Blurb |
| --- | --- |
| Quick Reload | Loads each round faster |
| Wide Warhead | Makes interceptor blasts wider |
| Fast Motors | Interceptors fly faster |
| Proximity Fuse | Interceptors burst from farther away |
| Armor Plating | Some hits on your hulls glance off |
| Deck Guns | The carrier shoots threats on its own |
| Damage Control | Crews patch damaged hulls |
| Boilers | The convoy sails faster |
| Lifeboats | Mends hulls and adds lives |
| Deep Magazine | Holds more rounds in the rack |
| Long Loads | Weapons last longer and refill rounds |
| Supply Lines | Weapons drop more often |
| Stockpile | Power-ups drop more and last longer |
| Quartermaster | Re-roll the cards in a draft |
| Salvage Crews | Earn more scrap from every run |

Screenshots (landscape phones, 2x): ![Hull bay, 874 x 402](img/armory/cards-874-hull.png) ![Supply bay scrolled, 667 x 375](img/armory/cards-667-supply-scrolled.png) ![Confirm sheet, 667 x 375](img/armory/cards-667-confirm.png) ![Result screen card, 667 x 375](img/armory/cards-667-result.png)

## 2026-12-04: the economy round (plan A: x4 costs, one find a run, new cards rarer)

The player, with a level 3 card taken all the way up in the Armory: "it's way too easy to level a card so either make it harder get scrap or require more for a level up. I would say you shouldn't have a max level until at least towards the end of the second campaign if you're really focusing on one that you like and then a few others about halfway there"; and "I have all the cards unlocked so … just make the actual fact of a new card coming more rare." They chose plan A. No sim change: `LOG_VERSION` is unchanged, replays are as before, and a saved game keeps its cards, levels and Scrap (only level-ups bought from now on cost the new amounts).

- **Level costs x4:** 600 / 1200 / 2000 / 3200 (`LEVEL_COST`), 7000 from level 1 to 5.
- **One find a run:** `CARD_DROPS` is run 1, clear 0, first clear 1: a run past wave 3 finds one card, a first clear of a map finds two. A repeat clear finds one.
- **New cards rarer until chapter 3:** `findCards(levels, n, pick, chapter)`. While the map just finished is in chapter 1 or 2 (`chapterOf`), a find is new only when `pick(3)` is 0; it is then drawn from the cards not held. Any other find is a repeat of a card held (drawn from the held cards, so the end screen can say "Owned. Still level N") and pays 100 Scrap, even with cards left to find. The first card a new save ever finds is always new (nothing to repeat). From chapter 3 a find is a uniform pick from all 17, new if unowned, as before. When all 17 are held every find is a repeat.
- **Journal (`platform/journal.ts`):** unchanged. A repeat find is `dup: true, scrap: 100` and a bought level logs its new cost, so the journal follows the new rules by itself.
- **Tools:** `tools/v3/sweep.ts` and `tools/v3/maps-plan/campaign.ts` pass the chapter to `findCards`. Their Armory numbers change with the economy.

**Projection** (`npm run v3:armory-economy`, `tools/v3/armory-economy/`; the real `SCRAP`, `LEVEL_COST`, `cardsFor`, `findCards`; mean of 2000 careers; a player who clears each map once, first try, and saves all Scrap for one card at a time: the first card held to level 5, then the second, then the third):

| After | Scrap earned | Cards found | Cards held | Levels of the top three cards | All 15 held |
| --- | --- | --- | --- | --- | --- |
| Chapter 1 (5 maps) | 5354 | 10 | 4.0 | 4 / 1.0 / 0.8 | 0% |
| Chapter 2 (10 maps) | 10769 | 20 | 7.3 | 5 / 3.5 / 1.0 | 0% |
| Chapter 3 (15 maps) | 16137 | 30 | 11.1 | 5 / 5 / 3 | 1% |
| Chapter 4 (20 maps) | 21695 | 40 | 13.0 | 5 / 5 / 5 | 9% |

With one lost run (6 waves) before each win: chapter 1 ends at 6888 Scrap, 15 cards found, 5.6 held, top three 4.3 / 1.0 / 1.0; chapter 2 at 13838 Scrap, 10.6 held, 5 / 4.3 / 1.0; chapter 3 at 21006 Scrap, 13.4 held, 5 / 5 / 4.5, 23% with all 15.

Against the player's target: the first card reaches level 5 on the 7th map (the middle of chapter 2), a bit before "towards the end of the second campaign" (map 10); the second card is about halfway (level 3.5) at the end of chapter 2, as asked; all 15 cards are not held until deep in chapter 3 or later (1% at the end of chapter 3 with one clear a map, 23% with a loss a map, about half after 19 maps). The model is the strict focus case (a player spreading Scrap over several cards reaches a first level 5 later) and counts no Salvage Crews. Not retuned beyond plan A: if the first level 5 should land nearer map 10, the next step is level costs x5 or x6, for the player to decide.

## Armor Piercing (2026-12-04, LOG_VERSION 87)

The player, on the Gun bay being thin next to the others: "another gun feature ... armor piercing. So like the interceptors you shoot, it'll go through and then do damage to the next one behind it, and then as the levels increase, it does more and more. So not splash damage, but piercing damage there." The Armory is now **16 cards**: **Gun** 5 (Quick Reload, Wide Warhead, Fast Motors, Proximity Fuse, Armor Piercing), **Hull** 5, **Supply** 6.

A main-gun shell that hits a threat flies on along its line to the nearest threat behind it (up to 260 px on, 50 px either side of the line) and hits it for a share of the hit: a single hit with no burst, no splash and no weapon effect (`pierceOn` in game.ts, `PIERCE_THREATS`, `PIERCE_DAMAGE`, `PIERCE_REACH`, `PIERCE_LANE` in armory.ts). Spark on the first hit, a thin cool trail to the second (`pierce` fx in render.ts).

| Level | Threats after the first | Share of a hit each |
|---|---|---|
| 1 | 1 | 50% |
| 2 | 1 | 75% |
| 3 | 1 | 100% |
| 4 | 2 | 100% |
| 5 | 3 | 100% |

The Proximity Fuse stays the card for pops on passers-by (it hits what a shell passes near); Armor Piercing is for lines of tough targets. A save with no `pierce` key reads level 0.

## Heavy Shells (2026-12-04, LOG_VERSION 88)

The player: "How about just like a heavier hitting round?... the round, like physically, it looks larger... each one does like 2 damage and then 3 and then so on... it starts with your round slowing down, and then other levels could be increasing the speed of the round to be more normal... this is the shells thing, not like, oh, 1 hit reloads." Branch `claude/v3-heavy-shells`. A new Gun card, id `heavy` (the Gun bay now has six cards: Quick Reload, Wide Warhead, Fast Motors, Proximity Fuse, Armor Piercing, Heavy Shells; the Armory is 17 cards). It is about the shell and nothing else: no refund, nothing about the rack or the reload.

| Level | Hits for | Flight speed (x the plain gun's) | Drawn (x the plain shell) | Burst reach |
| --- | --- | --- | --- | --- |
| 1 | 2 | 75% | 2.4 | +4 px |
| 2 | 3 | 82% | 2.55 | +5 px |
| 3 | 3 | 90% | 2.7 | +6 px |
| 4 | 4 | 96% | 2.85 | +7 px |
| 5 | 5 | 100% | 3.0 | +8 px |

In code: `HEAVY_DMG`, `HEAVY_SPEED`, `HEAVY_SIZE`, `HEAVY_CONTACT` in `armory.ts`; `armoryStats` multiplies the shell speed into `interceptorSpeed` (so the aim lead in `updateInterceptors` / `predictShot` already reads the slower shell: a heavy shell still lands where the target will be, nothing to fix), takes `max(Proximity Fuse's 2, HEAVY_DMG)` for `hitDamage`, and adds the burst reach to `contact` (a big shell that looked like it touched a target and burst short would feel wrong). Fast Motors multiplies on top of the slowdown. The splash on the neighbours stays one hit, and a rig, a bridge span or the Citadel still counts a shot as one (log v55's rule), so extra damage does nothing to those. Most drones and missiles fall to one hit already: the card pays on multi-hit targets (jets and bombers 3 to 6, armored drones, Rocket Trucks, subs, hydras' halves, the boss rounds).

Render only: the shell is drawn 2.4 to 3 times as big (a gunmetal ball with a bright rim and a long thick trail), its burst is a thicker ring with a short white core, and each heavy burst gives the screen a small knock (`burst` fx carries `size`, app.ts). Screenshots at 874x402: `docs/design/img/heavy/`.

Bot, 48 seeds from 900, `--armory=none --levels=repair:4,stockpile:5` plus the gun card named (one gun card, as a run takes). Won % and ships lost in waves 1-10:

| Gun card | The Strait | Kesh | Marrow | Gauntlet | Harbor |
| --- | --- | --- | --- | --- | --- |
| none | 38% 3.33 | 13% 3.33 | 96% 2.21 | 29% 5.31 | 10% 5.60 |
| Heavy 1 | 31% 3.63 | 15% 3.35 | 83% 2.52 | 35% 5.27 | 13% 5.46 |
| Heavy 2 | 56% 3.19 | 17% 2.88 | 92% 2.23 | 42% 4.98 | 46% 4.73 |
| Heavy 3 | 58% 2.83 | 19% 2.83 | 98% 1.58 | 58% 4.54 | 42% 4.48 |
| Heavy 4 | 60% 2.67 | 15% 2.83 | 96% 1.81 | 73% 4.29 | 52% 4.15 |
| Heavy 5 | 50% 2.56 | 23% 2.48 | 98% 1.19 | 63% 4.15 | 67% 3.90 |
| Fast Motors 3 | 42% 2.48 | 25% 2.71 | 96% 1.46 | 40% 4.94 | 17% 4.90 |
| Fast Motors 5 | 58% 2.15 | 21% 2.48 | 96% 1.23 | 42% 4.65 | 31% 4.48 |
| Quick Reload 5 (the usual) | 52% 2.75 | 33% 2.96 | 96% 1.81 | 44% 4.88 | 25% 4.88 |

(Quick standard error on a win rate at 48 seeds is about 7 points.) Level 1 is a wash: its second damage point is paid for by the slow shell (Marrow and The Strait a little worse, the rest a little better), the slowdown is a real cost at the bottom. From level 2 (3 damage kills the 3-hp jets and bombers in one shot) it is a clear step up on every map, and levels 4 and 5 climb on Gauntlet and Harbor. Nothing in chapter 1 goes trivial: the best is Gauntlet 73% and Harbor 67%, Marrow was at 96% without it. Heavy against the Motor: the slow hard hitter wins from level 2 on Gauntlet and Harbor, where there is more to hit twice; on Kesh the fast Motor (and Quick Reload) is as good or better. The usual Armory has no Heavy Shells, so its numbers are unchanged.

Not equipped together in play (one card a bay), but the bot can stack Heavy 3 and Motor 3: The Strait 56%, Kesh 25%, Marrow 98%, Gauntlet 81%, Harbor 69% (ships lost 2.0 / 1.75 / 1.15 / 3.3 / 3.3).

## 2026-12-05: Scrap +15%, and the Recommended switch

The player (menu, Dec 5): "I think we can raise the base of scrap earnings globally by 15% that way it's not such a grind to unlock; the original goal for total game time is 5 to 6 hours, so keep that in mind too." Then, on the hub's Armory-costs question: "max card ... around map five or six, so just turn it down just a little bit more." No sim change: `LOG_VERSION` is unchanged, replays are as before, a save keeps its cards, levels and Scrap.

**Scrap x1.15** (`SCRAP` in `src/v3/data/armory.ts`), every source rounded to a step of 5; level costs unchanged (600 / 1200 / 2000 / 3200):

| Source | Was | Now |
| --- | --- | --- |
| A cleared wave (1-10) | 40 | 45 |
| A boss round (11-13) | 50 | 60 |
| Clearing the map | 150 | 175 |
| A first clear, on top | 250 | 290 |
| A repeat card | 100 | 115 |
| A first clear in all | 950 | 1095 (+15.3%) |
| A repeat clear in all | 700 | 805 (+15.0%) |

Salvage Crews is a share of the run's own Scrap, so it rises with it. The one-time rebase of old saves (`platform/economy.ts`) still counts a repeat card at 100 (`REBASE_DUPLICATE`): an old save rebases exactly as before.

Why 1.15 and not more: it is the smallest clean step that puts the first level 5 on map 5-6, as the player asked. Projection (`npm run v3:armory-economy`, 2000 careers, a player who clears each map once and puts all Scrap into one card at a time):

| After | Scrap earned (was) | Cards held | Top three levels | A card at 5 |
| --- | --- | --- | --- | --- |
| Chapter 1 (5 maps) | 6170 (5354) | 4.0 | 4 / 1.0 / 0.8 | 0% |
| Map 6 | 7417 (6436) | 4.6 | 5 / 1.2 / 0.9 | 99% |
| Chapter 2 (10 maps) | 12409 (10769) | 7.3 | 5 / 4.0 / 1.0 | 100% |
| Chapter 3 (15 maps) | 18535 (16137) | 11.7 | 5 / 5 / 4.0 | 100% |
| Chapter 4 (20 maps) | 24884 (21595) | 14.1 | 5 / 5 / 5 | 100% |

The first card reaches level 5 on **map 6** (it was map 7); with one lost run (6 waves) before each win, on **map 5** (7904 Scrap after chapter 1, 15874 after chapter 2). The second card is at level 4 by the end of chapter 2 (was 3.5).

Play time (rough): the logs' runs last about 8-9 minutes, plus about a minute of menus and Armory a run; a player takes about 1.5-2 runs a map. Twenty maps: 30-40 runs, **4.5-6.7 hours** (4.5-5.0 at 1.5 runs a map, 6.0-6.7 at 2). The 5-6 hour target sits inside that; more Scrap cuts the grind for levels without cutting the maps themselves, so the total play time is set by the maps' difficulty, not the Armory.


**The Recommended switch** (the player: "if a player loses a round, have a toggle option in the Armory that can be turned on, that lets players see the recommended loadout for each category in the Armory: top one or two choices for the current map, to help them beat it"). In the Armory's head, a **Recommended** switch, off by default and kept on the device (`straitwatch.v3.recommend`, `platform/recommend.ts`). On, a line under the bay tabs names each bay's top two cards for the map (a card held is ticked), and the cards in the row wear a "★ Top 1" / "★ Top 2" chip. The map is the one about to be played (the Armory opened from the briefing), the one just played (from the result screen), or else the next map to play (from the menu: the first map open and not cleared). With the switch on, a lost campaign run's result screen adds a line, e.g. "Tip: the Armory recommends Wide Warhead (Gun), Armor Plating (Hull), Stockpile (Supply) for this map." (of the top two, the card held is named first). Nothing in a run reads it.

The table is measured, not guessed (`tools/v3/loadout/sweep.ts`; it writes `src/v3/data/recommendedLoadout.ts` and `tools/v3/loadout/results/sweep.json`): the "you" bot plays each map as the campaign does (`playReportRun` with `campaign`), the normal loss limit, seeds from 900, with no Armory (the baseline) and with each card alone at level 3; a card is ranked only against its own bay, by won %, then waves reached, then ships lost. Salvage Crews is left out (it does nothing in a run). Chapters 1-2 on 20 seeds, chapters 3-4 on 12 (the machine was shared; `npx vite-node tools/v3/loadout/sweep.ts -- --maps=... --seeds=N` sweeps more, map by map, and keeps the other maps' rows). A map with no row would fall back to its chapter's best (`recommendedFor`); every map has its own row now. `npx vite-node tools/v3/loadout/table.ts` prints this (won % with that card alone, level 3):

| Map | Ch | Seeds | No Armory | Gun | Hull | Supply |
| --- | --- | --- | --- | --- | --- | --- |
| The Strait | 1 | 20 | 0% | Wide Warhead 25%, Heavy Shells 5% | Armor Plating 10%, Damage Control 10% | Stockpile 10%, Long Loads 5% |
| The Kesh Hook | 1 | 20 | 0% | Wide Warhead 5%, Quick Reload 5% | Damage Control 10%, Deck Guns 5% | Long Loads 5%, Stockpile 0% |
| Lee of Marrow | 1 | 20 | 5% | Wide Warhead 40%, Fast Motors 30% | Damage Control 50%, Armor Plating 45% | Deep Magazine 25%, Supply Lines 15% |
| The Gauntlet | 1 | 20 | 0% | Heavy Shells 10%, Proximity Fuse 5% | Deck Guns 10%, Damage Control 10% | Deep Magazine 10%, Long Loads 0% |
| Harbor Mouth | 1 | 20 | 0% | Armor Piercing 5%, Heavy Shells 0% | Deck Guns 0%, Armor Plating 0% | Supply Lines 5%, Long Loads 0% |
| The Island | 2 | 20 | 5% | Heavy Shells 40%, Armor Piercing 10% | Damage Control 75%, Deck Guns 35% | Stockpile 25%, Quartermaster 20% |
| The Behemoth Run | 2 | 20 | 10% | Heavy Shells 20%, Proximity Fuse 15% | Damage Control 40%, Deck Guns 30% | Long Loads 35%, Stockpile 15% |
| The Needle of Bosk | 2 | 20 | 0% | Heavy Shells 10%, Quick Reload 0% | Damage Control 20%, Deck Guns 0% | Stockpile 5%, Long Loads 0% |
| The Archipelago | 2 | 20 | 0% | Heavy Shells 10%, Armor Piercing 5% | Damage Control 30%, Armor Plating 10% | Long Loads 20%, Deep Magazine 5% |
| Saltgate Canal | 2 | 20 | 0% | Fast Motors 0%, Armor Piercing 0% | Damage Control 35%, Lifeboats 0% | Long Loads 0%, Stockpile 0% |
| Battery Point | 3 | 12 | 0% | Heavy Shells 0%, Fast Motors 0% | Armor Plating 8%, Damage Control 8% | Deep Magazine 8%, Stockpile 0% |
| Sowers' Reach | 3 | 12 | 0% | Wide Warhead 8%, Heavy Shells 8% | Damage Control 25%, Armor Plating 8% | Stockpile 8%, Long Loads 8% |
| The Rig Field | 3 | 12 | 8% | Heavy Shells 17%, Proximity Fuse 8% | Damage Control 25%, Armor Plating 17% | Quartermaster 0%, Long Loads 0% |
| The Black Strait | 3 | 12 | 8% | Heavy Shells 25%, Quick Reload 8% | Damage Control 33%, Deck Guns 17% | Long Loads 17%, Stockpile 8% |
| Dreadnought Pass | 3 | 12 | 0% | Heavy Shells 25%, Proximity Fuse 0% | Damage Control 17%, Deck Guns 8% | Stockpile 8%, Long Loads 0% |
| Smugglers' Coves | 4 | 12 | 0% | Quick Reload 8%, Heavy Shells 0% | Damage Control 33%, Armor Plating 0% | Stockpile 8%, Long Loads 8% |
| The Sharra Delta | 4 | 12 | 0% | Heavy Shells 0%, Quick Reload 0% | Damage Control 42%, Lifeboats 0% | Deep Magazine 0%, Stockpile 0% |
| Dunmar Crossing | 4 | 12 | 0% | Heavy Shells 8%, Armor Piercing 0% | Deck Guns 42%, Damage Control 33% | Supply Lines 17%, Long Loads 8% |
| Tidewater Flats | 4 | 12 | 0% | Proximity Fuse 0%, Heavy Shells 0% | Damage Control 0%, Deck Guns 0% | Deep Magazine 0%, Long Loads 0% |
| Citadel of Vey | 4 | 12 | 0% | Heavy Shells 0%, Quick Reload 0% | Damage Control 17%, Armor Plating 0% | Long Loads 8%, Deep Magazine 0% |

Read with care: with no Armory the bot wins almost nothing (0-10%), so a single level-3 card moves the won % by a few runs out of 20 (or 12), with about 10 points of noise either way; where every card in a bay is at 0% the order is by waves reached. What stands out across the maps: **Damage Control** leads the Hull bay on 15 of 20 maps (Armor Plating on The Strait and Battery Point, Deck Guns on the Gauntlet, Harbor Mouth and the Crossing); **Heavy Shells** leads the Gun bay on 11 maps, most from chapter 2 on (Wide Warhead leads three of chapter 1's five); the Supply bay is close everywhere (Long Loads, Stockpile and Deep Magazine trade the lead).

## Supply Tanker (2026-12-06, LOG_VERSION 100)

The player's note: "Supply tanker: long press a weapon drop … the next cargo ship that spawns is the one that is holding that backup weapon drop … if that ship gets sunk then they lose it … tap that ship whenever they want before it crosses the screen." On the hub (r38-supply-tanker): "yes, but it needs to be in the hull category … it'll be a ship holding the extra one." Branch `claude/v3-supply-tanker`. A new Hull card, id `tanker` (the Hull bay has six cards and the Armory 18). It is about keeping a weapon drop for later: nothing else about the hulls changes.

| Level | Tankers at once | The stored drop fires at | A tanker takes | A tanker home |
| --- | --- | --- | --- | --- |
| 1 | 1 | the weapon's level | its usual hits | loses its drop |
| 2 | 1 | one level up | its usual hits | loses its drop |
| 3 | 1 | one level up | one more hit | loses its drop |
| 4 | 2 | one level up | one more hit | loses its drop |
| 5 | 2 | one level up | one more hit | passes it to the next ship |

How it plays: hold a weapon drop (0.45 s; a gold ring fills, "HOLD TO STORE") and it is stored instead of taken. The next cargo ship to sail carries it under a gold crate with the weapon's icon and name; a tap on that ship fires it where the ship is, as if picked up then. Sunk, the drop is lost. A plain tap on a drop still takes it, and with no room on a tanker (or no card) a drop is taken on the finger going down as before. The rules, the bot's policy and the numbers are in `docs/design/v3-playtest-fixes.md`, "Log v100". In code: `TANKERS`, `TANKER_UP`, `TANKER_GUARD`, `TANKER_RELAY` in `armory.ts`; `stashDrop`, `boardStash`, `fireStash`, `stashShipAt`, `stashWorth`, `stashFireDue` in `game.ts`; the long press in `app.ts` (`storePress`, `storeStep`); the crate and the ring in `render.ts` (`drawStash`, `drawStorePress`).

Measured with the loadout sweep (`--armory=rebased`, level 3, in place of Armor Plating 3), two maps a chapter: it lands in the middle of the Hull bay (3rd to 6th of six), behind Armor Plating and Damage Control, about level with Lifeboats, ahead of Deck Guns and Boilers on most maps. At level 5 it reaches Armor Plating 3's win rate on Island (58%) and Battery Point (46%). Not added to the recommended-loadout table: that waits for a full sweep.

Screenshots at 874x402: `docs/design/img/tanker/` (the card, the long press, a tanker with its crate).
