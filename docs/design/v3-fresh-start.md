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
