# A fresh start (log v102)

2026-12-08. Two changes the player chose after resetting their campaign and
playing it fresh, with no Armory card:

1. **The boss rounds are a bonus.** Wave 10 survived clears the map.
2. **Chapter 1 eased for a fresh player** before the public web beta, whose
   players all start fresh.

Both are gated on the play log's version (`rulesFrom(g, 102)`): logs 81-101
replay exactly as they were, and an old log's clear still means its win.

## The finding

The player's Dec 8 logs (v100, no Armory): The Strait (map 1) lost on wave 9
(6 ships), then in boss round 2 (wave 12); they skipped the map; Kesh lost on
wave 9 and in boss round 1.

The "you" bot with no Armory, the campaign run, no skips
(`npx vite-node tools/v3/map-report/quick.ts -- --map=X --seeds=96 --armory=none --campaign`):

| Map | Cleared (wave 10 survived) | Won (every boss round) |
| --- | --- | --- |
| The Strait | 32% | 1% |
| The Kesh Hook | 18% | 1% |
| Lee of Marrow | 24% | 6% |
| The Gauntlet | 0% (none past wave 9) | 0% |
| Harbor Mouth | 0% (none past wave 9) | 0% |

Losses started at waves 6-7. Chapter 1 had been tuned while the player held
Armory cards; under the current economy a new player has none for a long
while. With the old rebased Armory the same bot clears The Strait 96% of the
time and wins it 43%.

## 1. The boss rounds are a bonus

The player's note: "if someone [doesn't beat] the boss round, it should still
count as beating the map; the boss round is just a bonus there to get that
extra card at the end; that should be explained to the player too, that a
map cleared and then after that should be the green text and then below that
should say lives restored, and then it could say win for bonus card".

The rule (sim/game.ts `bonusRule`, `bonusWon`, `bonusLostAt`):

- Surviving the last regular wave (wave 10, `RULES.wavesToClear`) sets
  `Game.cleared`: the map is cleared. It unlocks the next map, counts as the
  clear (and the first clear, for its Scrap and its card), and is recorded
  in the journal and the log.
- The boss rounds still play after it, lives restored first as before.
- Lost in a boss round: the run ends, the map stays cleared. The result
  screen reads "<map> cleared!", "<next> unlocked.", and "Bonus lost on boss
  round N: no bonus card this time."; its buttons are Next and "Try the
  bonus again".
- Every boss round survived (`phase: 'won'`): the bonus. One more Armory card
  find (`CARD_DROPS.bonus`), on top of the run's own find (and a first
  clear's). The result screen says "Bonus won: every boss round survived, one
  more card." and the last card dealt carries a BONUS tag. Boss-round Scrap is
  as it was (`SCRAP.boss` a round survived, won or lost).
- A skipped wave 10 (the Campaign tools) clears nothing: that run's clear is
  the bonus won.
- Left (quit) during the bonus after the clear: banked as a run lost there,
  so the clear is kept.

What the player sees:

- After wave 10: the stamp reads **MAP CLEARED** / "All 10 waves survived".
- The boss intro's first card: **Map cleared** (green), under it **Lives
  restored**, under that **Win for a bonus card** (gold). Then **Boss round**
  / "Bonus", the boss's name, and **Boss 1/3** / "Survive 3 rounds for the
  bonus card". (Older logs, and runs with no restore, keep the old cards;
  with no restore the first card reads "N ships left, lives carry over".)
- The briefing's boss line adds "A bonus: wave 10 clears the map, win them
  for one more card." A cleared map's best line reads "Cleared · best N ·
  Bonus: won ★" or "· Bonus: not yet"; the map card shows ★ once the bonus is
  won.
- Saves: `Progress.bonus` lists the maps whose bonus is won. A save from
  before it counts every map it had cleared (a clear then was every boss
  round).

The records:

- `PlayLog.summary.cleared` is set at wave 10 from log 102, so a v102 log
  that ends `lost` in a boss round has `cleared: true`. `logCleared(log)` and
  `logWon(log)` (sim/playlog.ts) read both by the log's version; the bot-fit
  tools use `logWon`.
- The journal's `run_ended` carries `cleared` and `bonus: 'won' | 'lost'`
  (a v102 run with boss rounds), and so does a log's `campaign` record;
  `tools/v3/campaign/read.ts` prints "(cleared, bonus lost in boss round N)".
- `runBot` returns `won` (every boss round) and `cleared` (wave 10).
- `quick.ts` prints `cleared` (wave 10 survived) next to `won`.

## 2. Chapter 1 eased for a fresh player

`FRESH_V102` (data/encounters.ts), read in `startWave` under
`rulesFrom(g, 102)`. Each eased wave can have:

- `fire`: the share of the wave's own drones, shells and guided missiles
  (the shared wave table) and of the map's extra kinds (never below one where
  the map sends one, so each keeps its debut wave);
- `beats`: the share of each authored encounter beat's launches (smaller
  salvos; never below one, the same beats from the same launchers);
- `speed`: the wave's threat speed;
- `foes`: the share of the planner's new enemies.

No boss round changed: the bonus stays hard. Every map keeps its encounters,
kinds and launchers.

| Map | Waves | fire | beats | foes | speed |
| --- | --- | --- | --- | --- | --- |
| The Strait | 6-10 | 0.74 | 0.75 | 0.5 | 0.93 |
| The Kesh Hook | 5-10 | 0.68 | 0.7 | 0.5 | 0.9 |
| Lee of Marrow | 6-9 / 10 | 0.74 / 0.8 | 0.75 | 0.5 | 0.93 |
| The Gauntlet | 4-10 | 0.68 | 0.63 | 0.5 | 0.92 |
| Harbor Mouth | 3-5 / 6-10 | 0.6 / 0.47 | 0.6 / 0.5 | 0.5 / 0 | 0.92 / 0.86 |

The Gauntlet and Harbor Mouth also start earlier (waves 4 and 3): both lost
1.4-1.9 ships by wave 5, so easing 6-10 alone could not bring them near the
target. The response is steep: at 0.80 fire on waves 6-10 The Gauntlet
cleared 15%; at 0.65 from wave 4, 75%.

### Before and after

The "you" bot, the campaign run, no skips, 96 seeds (900-995). Cleared =
wave 10 survived (log 102's clear); won = every boss round too (the bonus).

No Armory (a fresh player; the target: The Strait about 75%, stepping down to
about 55-60% on Harbor Mouth):

| Map | Cleared before | Cleared after | Won before | Won after |
| --- | --- | --- | --- | --- |
| The Strait | 32% | **75%** | 1% | 8% |
| The Kesh Hook | 18% | **71%** | 1% | 4% |
| Lee of Marrow | 24% | **69%** | 6% | 8% |
| The Gauntlet | 0% | **65%** | 0% | 14% |
| Harbor Mouth | 0% | **58%** | 0% | 5% |

The rebased Armory (a returning player with cards), for reference:

| Map | Cleared before | Cleared after | Won before | Won after |
| --- | --- | --- | --- | --- |
| The Strait | 96% | 100% | 43% | 46% |
| The Kesh Hook | 78% | 97% | 39% | 53% |
| Lee of Marrow | 92% | 98% | 64% | 73% |
| The Gauntlet | 56% | 95% | 52% | 89% |
| Harbor Mouth | 30% | 94% | 23% | 55% |

Every chapter 1 map is above 90% cleared with the rebased Armory now (not
fixed here, by the brief): a returning player clears chapter 1 almost
always, and the boss rounds (the bonus) are where it is still a contest
(46-89% won; The Gauntlet's Rocket Convoy the easiest at 89%).

Chapter 2 with no Armory (not tuned here, for reference): The Island 7%, the
Behemoth Run 4%, the Needle of Bosk 1%, the Archipelago 0%, Saltgate Canal 2%
cleared. A fresh player who reaches chapter 2 with only chapter 1's finds
will meet a wall there.

## Checks

- `tests/v3/freshStart102.test.ts`: the clear after wave 10, the bonus card
  only after every boss round, old logs unchanged (wave 10 clears nothing in
  a v101 log, its win is no bonus), the intro cards, the journal, the
  easing's reach (chapter 1 only, waves 3-10, never a boss round) and that
  an older log plays its waves as they were.
- `createGame` takes the log's version (setupGame passes an older one), so a
  replayed log's first wave is planned by its own rules.
- LOG_VERSION 102, LOG_REPLAYS 81-102, pins 101 -> 102, the map-lab baseline
  rewritten, tests that read chapter 1's waves as authored now play them by
  log 101's.

## Dec 8b: chapter 2 for a graduate (log v103)

**What the player said.** On the hub, `r42-ch2-fresh`: "Ease chapter 2 for a
chapter-1 graduate (recommended)" (marks saved in
`tools/v3/map-rules/review-2026-12-08b.json`).

**The finding.** Log v101 (`docs/design/v3-rollout.md`, "Dec 8 tuning") tuned
chapter 2 harder against a mid-game Armory (Quick Reload 5, Armor Plating 3,
Supply Lines 4). The Armory a player actually holds on leaving chapter 1 (the
economy model, `tools/v3/armory-economy`: a first-try career) is Quick Reload
4, Armor Plating 1, Supply Drops 1. With it the bot on v102 cleared chapter 2
a quarter to a half of the time.

**Target.** The "you" bot, that graduate Armory, the campaign's run, no skips
(`npx vite-node tools/v3/map-report/quick.ts -- --map=X --seeds=96
--armory=none --levels=reload:4,plating:1,drops:1 --campaign`): cleared
(wave 10 survived, log v102's clear) about 60% on the Island (the chapter's
first map), stepping down to about 50% on Saltgate Canal (its last). Boss
rounds as they were (the bonus), waves 1-3 as they were, each map's
encounters, kinds, launchers and signature kept.

**How.** Two levers, both gated on the log's version (from 103; logs 81-102
replay unchanged, `LOG_REPLAYS` 81-103):

1. **Some of v101's beats left out.** A new Beat field `until` (the first
   log version that no longer plays it; `liveBeats` reads it as it reads
   `since`). The v101 beats that over-shot for a graduate are marked
   `until: 103` in `TUNE_V101`; a log of 101-102 still plays them.
   - The Behemoth Run and the Archipelago: all of them.
   - The Needle of Bosk: waves 6, 8 and 9's, and wave 10's two shells and
     guided missile. Waves 4, 5 and 7 keep theirs, wave 10 its swarm into
     the queue.
   - Saltgate Canal: waves 7-9's, and wave 10's sub salvo. Wave 6's two
     shells at the lock and wave 10's two guided missiles, shore shells and
     swarm stay.
2. **`FRESH_V103`** (data/encounters.ts), chapter 1's `FreshEase` for
   chapter 2, read by `freshEase` from log 103:

| Map | Waves | fire | beats | foes | speed |
| --- | --- | --- | --- | --- | --- |
| The Island | 6 / 7-10 | 1 / 0.92 | 1 / 0.9 | 0.75 | 1 |
| The Behemoth Run | 8-10 | 1 | 1 | 0.5 | 1 |
| The Needle of Bosk | (none: v101's beats only) | | | | |
| The Archipelago | 8-10 | 1 | 1 | 0.5 | 1 |
| Saltgate Canal | (none: v101's beats only) | | | | |

`foes` thins the planner's new enemies only; each one still the map's
signature (the Island's attack helicopters, the Archipelago's motherships
with their Scavengers: `tests/v3/encounters.test.ts` reads the eased count).
A wave that draws fewer new enemies sends a few more of its own drones in
their place (rule w-budget), so it can launch a little more and still be
easier.

`quick.ts` takes `--ease` for a chapter 2 map into `FRESH_V103` and a new
`--untune=<encounter>:<i>+<j>|*` (leave those v101 beats out from log 103) to
try both in place.

### Before and after

The graduate Armory (Quick Reload 4, Armor Plating 1, Supply Drops 1), the
campaign run, no skips. Cleared = wave 10 survived; won = every boss round
too (the bonus). Before = the same build with `--log=102`. Seeds 900-995 (the
read the target was set on), then a second window, 996-1091, and the mean of
the 192:

| Map | Cleared before | Cleared after | Won before | Won after | 996-1091: cleared before → after | 192 seeds: cleared before → after |
| --- | --- | --- | --- | --- | --- | --- |
| The Island | 33% | **64%** | 11% | 29% | 36% → 56% | 34% → **60%** |
| The Behemoth Run | 51% | **61%** | 34% | 46% | 49% → 57% | 50% → **59%** |
| The Needle of Bosk | 31% | **58%** | 19% | 33% | 35% → 56% | 33% → **57%** |
| The Archipelago | 28% | **58%** | 23% | 49% | 31% → 50% | 30% → **54%** |
| Saltgate Canal | 29% | **51%** | 23% | 41% | 18% → 55% | 24% → **53%** |

With 96 seeds a read moves about ±5 points (the Archipelago read 58% and 50%
on the two windows); the 192-seed means step down 60, 59, 57, 54, 53.

Ships lost a wave, waves 6-10 (seeds 900-995, before → after):

| Map | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- |
| The Island | 0.40 → 0.49 | 1.22 → 1.15 | 1.18 → 0.65 | 1.38 → 0.70 | 1.26 → 1.00 |
| The Behemoth Run | 0.29 → 0.40 | 0.61 → 0.59 | 0.86 → 0.66 | 1.35 → 0.90 | 1.36 → 1.14 |
| The Needle of Bosk | 0.98 → 0.45 | 0.91 → 0.85 | 1.23 → 0.71 | 1.26 → 0.76 | 1.20 → 1.26 |
| The Archipelago | 0.84 → 0.57 | 1.15 → 1.10 | 1.47 → 0.73 | 1.13 → 0.89 | 1.05 → 0.87 |
| Saltgate Canal | 0.93 → 0.93 | 0.62 → 0.32 | 1.42 → 0.84 | 1.55 → 1.11 | 1.17 → 1.09 |

(A wave's ships lost are over the runs that reached it; after the change
more runs reach the late waves, the weaker ones among them.)

For reference (not tuned here, by the brief), seeds 900-995:

The rebased Armory (Quick Reload 5, Armor Plating 3, Supply Lines 4: the
mid-game Armory v101 was tuned against):

| Map | Cleared before | Cleared after | Won before | Won after |
| --- | --- | --- | --- | --- |
| The Island | 72% | 85% | 54% | 61% |
| The Behemoth Run | 86% | 85% | 67% | 70% |
| The Needle of Bosk | 76% | 90% | 66% | 78% |
| The Archipelago | 80% | 95% | 69% | 81% |
| Saltgate Canal | 66% | 88% | 61% | 81% |

A returning player with that Armory now clears chapter 2 85-95% of the time
and wins its bonus 61-81%, above v101's band (rule `m-difficulty`, 50-70%
won): the trade the player chose, the graduate over the mid-game Armory.

No Armory at all (a player who skipped every card, or a fresh save dropped
into chapter 2):

| Map | Cleared before | Cleared after | Won before | Won after |
| --- | --- | --- | --- | --- |
| The Island | 7% | 20% | 0% | 3% |
| The Behemoth Run | 4% | 18% | 2% | 10% |
| The Needle of Bosk | 1% | 6% | 0% | 1% |
| The Archipelago | 0% | 5% | 0% | 2% |
| Saltgate Canal | 2% | 10% | 2% | 5% |

Chapter 2 is still a wall with no card at all; chapter 1's finds are what
get a player through it.

### Checks

- `tests/v3/ch2Graduate103.test.ts`: `FRESH_V103` only chapter 2, only waves
  4-10 (never a boss round); only v101 beats carry `until`, all `until: 103`,
  played by a log of 101-102 and not by 103; an older log has no chapter 2
  easing; waves 1-3 and the boss rounds send the same as under log 102;
  waves 4-10 send no more (or draw fewer new enemies).
- `tests/v3/ch2Tune101.test.ts` reads v101's tuning under log 102;
  `tests/v3/encounters.test.ts` checks the Island's and the Archipelago's
  signatures against the eased count of new enemies.
- LOG_VERSION 103, LOG_REPLAYS 81-103, pins 102 -> 103 (`pins.py`; its
  "its vOLD log" pattern fixed to keep the word "log"), the map-lab baseline
  rewritten, `mapHistory.ts` a 103 entry and a new `look` on each of the
  five maps.
