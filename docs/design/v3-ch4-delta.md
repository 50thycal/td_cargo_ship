# The Sharra Delta: map card (chapter 4, rebuilt as one long river in log v69; its boss a bridge in log v80)

**Log v80 (2026-11-29): the boss is the Sharra Bridge** (below, "The boss: the Sharra Bridge"). The player's pick from the boss options: *"A bridge only the Lance can cut"*, with the note *"Why is Lance the only one that can attack it? What if a player goes in without one? Should be any [weapon]."* The Lance is the showcase; every kit can cut the bridge; the Long Gauntlet (log v69) is gone from the Delta.

**Date:** 2026-11-24. The Delta (`delta`, chapter 4 "Open War", the 17th map) was brought to the map and wave rules on 2026-11-22 (log v57) as a river that forked three ways with a switch buoy. The player's v65 run (quit on wave 4, nothing lost): *"I don't see the point of the switching lanes. Drop that map design and let's make a map that is just really long for the ships to traverse. It should be triple the distance of the normal length. Do some iterations to find the best design."* This card is the map that answers it. The fork, the switch, the buoy, the incendiaries at the branch mouths and the Burning Delta are gone.

Code:
- `src/v3/data/maps20.ts`: the map (`delta`): one channel, about 4,800 px (`tools/v3/delta/length.ts`: 4,811 px against the other maps' 1,685: 2.86 times), eight silos, the land the river winds round, six pop-up roads, the carrier and frigate in the bay between the middle and south legs;
- `src/v3/data/encounters.ts`: `DELTA_R4` (ten encounters), the filler (`BUSY`), `DELTA_CLIMB`, `MAP_SIGNATURE.delta` (`foe: 'rocketTruck'`, `trucks: 'near'`), `DELTA_BOSS_ROUNDS` and `MAP_BOSS.delta` (log v80: the Sharra Bridge, `bridge`; before, the Long Gauntlet: `strikes`, each launch with its own `aim`);
- `src/v3/sim/events.ts`: the Escort Run under the Delta's boss tuning plays the bridge (steps `build`, `lit`, `drop`, `guard`, then the round's `fire`; log v80); a round with `strikes` still plays them (`lowWater`, the Tide's strike step, with a per-launch `aim`); with no boss tuning it plays as it did;
- log v80: `src/v3/sim/bridge.ts` (the bridge's spans: where they lie, dropping them, the guards' volleys, lifting them at the round's end), `src/v3/sim/game.ts` (Threat kind `span`, a structure; `stopAt` holds a hull short of a standing span; `damageThreat` counts a span's shots, `spanShot`; `timeToImpact` and `worthShooting` for the bots; a weapon dropped while a span stands is the Lance for a player who carries one), `src/v3/data/config.ts` (`BRIDGE`), `src/v3/ui/bridge.ts` (the drawing: the bridge, the span, the cut), `src/v3/sim/mimic.ts` (the bot holds a Lance full on a span with ships waiting: `BOT_REV` 5);
- tools (log v80): `tools/v3/delta/bridge.ts` (the boss rounds as a bot plays them: ships lost, seconds a span stood, ships held and sunk beside a span, `--kit=`, `--no-lance`), `tools/v3/delta/cut.ts` (how fast each weapon cuts a span), `e2e/v3-delta-bridge.mjs` (the browser check and the screenshots);
- `src/v3/data/convoy.ts`: `MAP_CONVOY.delta`; `src/v3/data/mapPlans.ts`: `MAP_PLANS.delta`; `src/v3/data/mapHistory.ts`, `src/v3/data/lab.ts` ("Ready to test"), `src/v3/ui/app.ts` (the map's first-play note);
- tools: `tools/v3/delta/length.ts` (how long each map's lane is), `tools/v3/rigs/read.py` (the tuning read, four processes);
- the fork's own code (`fork`, `switchLane`, `branchMouth`, the bots' switch) stays in the game for any map that has a fork; no map does now.

## How it is gated (lab vs campaign)

The map itself is the same in the Test Lab and in a campaign run (the geometry is shared). The wave layer is as every rebuild: **lab only, under the encounter layer**; a campaign run plays the shared waves on the new river and the Escort Run as its boss (a rev 3 log plays the Escort Run).

## The problem

> One river three times the usual length, winding back on itself twice between marsh islands: the ships are under fire from the day they sail in until they deliver and no stretch is quiet, with a silo over every bend.

The map's one mechanic is its length (rule `m-mechanic`): ships on the north leg are hit first by the north coast, then the island between the first two legs fires on the north and the middle leg at once, then the islets either side of the carrier's bay on the middle and south legs, and the marsh behind the last stretch. The question: **which stretch do you hold, when the whole river is a front?** There is nothing to switch and nothing to steer: it is the shooting, and the carrier's reach.

## The river

Three legs and two bends (`DELTA_PATH`): the ships come in at the west on the north leg (y 170) heading east to the east bend (x 1,360), turn and sail the middle leg (y 470) west to the west bend (x 240), turn and sail the south leg (y 770) east off the screen. The legs wander a few pixels (a river, not a ruler); the bends are 130 px radius; the water is 56 px each side of the lane, a bank 14 px beyond. Between the legs lie an island (the east bend rounds its tip; it joins the west shore), then two islets with the carrier's bay between them (the west bend rounds the west islet's tip; the east islet joins the east shore). 4,811 px of lane: 2.86 times the other maps' 1,685. Ships spend about 2 minutes on it against 40 s.

## Sites and their jobs

Bases are counted from 0 here (the encounter data's own count).

| Site | Where | Fires | Its job |
| --- | --- | --- | --- |
| 0 North-west coast | over the north leg, west | shells, guided | the long flight at the ships coming in (w5 rear, w9) |
| 1 North-middle coast | over the north leg, middle | guided, supersonic | a guided missile at the ships coming in; the supersonic locked on the lead ship, a flight across the whole map (w7) |
| 2 North-east coast | over the north leg, east | heavies, shells | shells at the ship halfway along (w2) or nearest it (w6, w8) |
| 3 Island, west silo | between the north and middle legs | clusters, shells | point-blank on both legs: the danger stretch (w3, w6, w8, w10) |
| 4 Island, east silo | same island, east | guided, heavies, motherships | point-blank, and the guided missile at the nearest ship (w6, w10) |
| 5 East islet | by the carrier's bay, east | drones, clusters, shells | the drone silo: long flights out to the north leg and the ends (w1, w4, w5, w9) |
| 6 West islet | by the carrier's bay, west | drones, guided, shells | the other drone silo, and all the filler (the far drone silo) |
| 7 South-east marsh | behind the south leg's end | guided, shells, supersonics | missiles at the lead ship (w5, w8), the boss's last strikes |
| Roads | pop-up roads to a bank over every leg (six) and two long roads along the coast and the island | Rocket Trucks | the signature: from wave 4 a truck on a bank over a leg |

**Why the drones come from the middle** (found in the iterations below): a drone is the one threat a ship far from the carrier cannot be covered against; the carrier's guns reach 450 px of river in about a second and the ends in two, and a drone from a silo 130 px from the lane is on its ship in a second and a half. Drones off a coast or island silo sank ships; drones off the islets by the bay must fly 400 px or more to the north leg, long enough to shoot.

## The stretches

- **Danger: the island** (the lane's first third and its middle: the north leg east of the first silos and the middle leg under the island): the island's two silos are point-blank on both legs at once, with the shortest flights on the map.
- **Safe: the south leg's east end**, the last stretch, in reach of the carrier and under only the marsh.
- Rule `m-carrier`: the carrier sits in the bay (840, 585) between the middle and south legs: 135 px from the middle leg, 125 from the south, 395 from the north leg at its nearest. The frigate's station is the bay beside it (the old Delta lost frigate value because the river had no room); three escort stations in the bay.

## The convoy

The map's own convoy (rule `m-convoy`): **flow step 1 (a ship every 5.5 s) in Pairs**, no command, so a pair every 11 s, about 24 ships on the river at once (the first build's Spread at step 3 was 40 and more). See the iterations: density did not change the read much, drones aimed at the far ships did.

## The signature: a truck on every bank

From wave 4 the wave's new enemies are Rocket Trucks (`MAP_SIGNATURE.delta`: `foe: 'rocketTruck'`, `foeShare: 1`, `trucks: 'near'`), down the six pop-up roads to the banks over every leg, each firing its salvos at the ship nearest it. It is the length made visible: a river three times as long has a gun on every stretch of it. (Saltgate's trucks are at the locks; these are along a river; the Rocket Truck is chapter 1's enemy, not a later chapter's: rule `m-enemy`.)

## The counters

Seeker, Thermobaric and the Cadence Gun against the Gravity Well, Tesla Arc and Aegis, as the fork's card chose them: single threats at single ships all along the run, never bunched for an area weapon. (Not re-measured on the long river; see "What is not satisfied".)

## The ten waves (v1, encounter rev 4)

| Wave | Encounter | The fire |
| --- | --- | --- |
| 1 | The long river | three strings of drones off the islets at the lead ship and the ship halfway along: a long flight each |
| 2 | Round the bend | a shell at the ship halfway along, one at the lead ship, drones at the ships on the north leg |
| 3 | Between two legs | the island's shells point-blank, a guided missile at the ships coming in |
| 4 | Trucks on the bank | the signature's first truck (with the wave), shells and drones either side |
| 5 | Both ends | a shell at the ships coming in, a cluster and a guided missile at the lead ship: the head and the tail of a convoy 4,800 px long |
| 6 | The island between | the island fires both ways: a cluster, missiles and shells |
| 7 | Down the whole river | a supersonic locked on the lead ship from across the map, missiles, the islet's shells |
| 8 | Every leg | shells, a cluster, missiles and the islet's shells at once: no stretch is quiet |
| 9 | Trucks and a raid | two trucks on the island's legs, a raid at the ships coming in |
| 10 | The long run | after a breath, every silo fires in turn along the river, each at the ships nearest it |

## The boss: the Sharra Bridge (log v80)

> *"A stone bridge crosses the river, drones guard it; every round the bridge drops a new span."* (the brainstorm) and, on the options, *"A bridge only the Lance can cut"* with the note *"Why is Lance the only one that can attack it? What if a player goes in without one? Should be any [weapon]."*

**What it is.** A stone bridge crosses the whole delta, north to south, at x 400: over the north coast, the north leg, the island, the middle leg, the islet, the south leg and the marsh. It rolls out in about 2 s as the round opens (the deck from the north, a bright seam at its leading edge, a gatehouse at each end), with arches on stone piers over each of the river's three crossings and a guard post on each bank. Each boss round **drops spans** across the river, one more a round: round 1 one span across the middle leg, round 2 the south leg's too, round 3 the north leg's as well (`MAP_BOSS.delta`, `bridge.legs` 1 / 1, 2 / 0, 1, 2; the legs are numbered in the order the ships reach them). The river crosses the bridge at three places, so the spans lie on the lane itself (`sim/bridge.ts` `crossings`).

**What a span does.**
- The water where it will drop is lit 2.5 s ahead (a red ring and `SPAN DROPS`), then the span comes down in 1.6 s (a slab on chains from the deck, a far shadow shrinking, a splash).
- A hull sails up to 56 px short of a standing span and waits there, the lock gate's own stop (`stopAt`, `BRIDGE.stand`), so the convoy bunches behind it; a hull already under the bridge when it drops sails through.
- While a span stands the bridge's guards send drones off its abutments at the ships held at it: each standing span sends 2 drones from the guard post on the bank, 3 / 4 / 4 times from 10 / 9.5 / 8 s into the round, every 6 / 5 / 4.5 s (`bridge.guard`). A span that is cut sends no more, so cutting it fast is worth the shots it takes.
- A span left standing when the round's script and its drones are done is lifted clear (no hull is held for good, and a round nobody shoots at still ends).

**Any weapon cuts it; the Lance cuts it whole.** A span takes **6 shots** and counts shots, not damage, as the Rig Field's rigs do (`SHOT_RIGS`: "so power-ups can't do a huge amount of hit points with one ammo"):

| What hits it | Counts |
| --- | --- |
| a tap, a Seeker, a Scattergun pellet, a powered-up or Railgun shot (any weapon's shot) | **1** |
| a burst, a cloud, a blast: an area weapon | 1 a step |
| a half-charged Charge Lance (hold 0.35 s) | **3** |
| a full Charge Lance (hold 0.7 s) | **6**: the whole span, one shot |
| the Nuke | the span |

So a kit with no Lance cuts a span with six shots and the Lance cuts it with one, in 0.7 s of hold (0.53 s at level 2-3). Three nudges so the Lance is the showcase without being a gate: a charged Lance is the one weapon that counts what it carries; the span says `LANCE: ONE SHOT` under its count when you carry one; and while a span stands a weapon dropped to a player who carries the Lance is the Lance (the draw is still made, so nothing else moves). Nothing in the round needs the Lance: the guards' first volley comes 4.5 / 4 / 2.5 s after a span starts to drop (2.9 / 2.4 / 0.9 s after it lands, so in round 3 a kit that cuts with taps takes the first volley and the Lance, at 0.7 s, may just beat it).

**The rounds** (every round starts with the bridge rolling out at 0 s, the span lit at 3 s and dropped at 5.5 s; the raid is the old Long Gauntlet's, the islet silos' drones and a guided missile):

| Round | Spans | Shots to cut them all | Guards (per span) | Raid |
| --- | --- | --- | --- | --- |
| 1 | 1 (middle leg) | 6 | 2 drones x 3 volleys, from 10 s, every 6 s | 8 drones |
| 2 | 2 (middle, south) | 12 | 2 drones x 4 volleys, from 9.5 s, every 5 s | 8 drones, a guided missile |
| 3 | 3 (north, middle, south) | 18 | 2 drones x 4 volleys, from 8 s, every 4.5 s | 9 drones, a guided missile |

A round lasts 25-28 s (the encounter test holds each to 15-30 s). Why spans in a row: it gives the bridge the climb every boss has (1 / 2 / 3 spans, 6 / 12 / 18 shots for a kit with no Lance), and each span is a place on the river, so the convoy is held in a different stretch each round: the middle leg's pile is under the island's silos, the south leg's beside the carrier's bay, the north leg's at the river's mouth.

**How it looks** (874x402 at 2x; `docs/design/img/delta/`, from `e2e/v3-delta-bridge.mjs`): the bridge in dressed stone with a pale top edge, a parapet each side, joint lines, a shadow to the south-east, arches (ribbed, darker, a little see-through so a ship under them still shows) on piers with a cutwater and a ring of foam, a battlemented gatehouse at each end, and a squat guard post on each bank whose lamp flares when its guards launch. A span is a warmer slab edged in the enemy's red (the rim a rig has), with its shot count in the rig's pill over it and cracks that grow as it is shot; a cut splits it across the middle (a white line, the halves sliding apart, tilting and sinking, stone and spray flying, a foam ring), with `SPAN CUT`. Screenshots: `bridge-rolling.png` (the deck rolling out), `bridge-lit.png` (the water lit), `bridge-span.png` and `bridge-span-close.png` (a span down, the count over it), `bridge-held.png` (hulls waiting at it), `bridge-cracked.png`, `bridge-cut-1.png` to `bridge-cut-3.png` (cut by taps), `bridge-lance.png` (cut by one full Lance).

**Bot numbers** (the "you" bot, the usual Armory, 96 seeds from 900; `python3 tools/v3/rigs/read.py --map=delta --armory=player --seeds=96`, `tools/v3/delta/bridge.ts`, `tools/v3/delta/cut.ts`; the bot now holds a Lance full on a span with ships waiting, `BOT_REV` 5):

| | Won | Waves 1-10 lost | Boss r1 / r2 / r3 (ships lost a round) |
| --- | --- | --- | --- |
| before (the Long Gauntlet) | 52% | 3.80 | 1.27 / 1.62 / 1.76 |
| **now** | **55%** | 3.80 | 0.58 / 1.12 / 2.35 |
| a kit with **no Lance** (never offered one in a draft) | 53% (51 of 96; 67% of the 76 that reach the boss) | | 0.60 / 1.13 / 2.31 |
| the Lance held from the start | 61% (59 of 96) | | 0.56 / 1.18 / 2.13 |

The drafting bot almost never ends up with a Lance (13 of the 96 runs that reached the boss in the first reads), so "now" is a kit with none: the Lance is a bonus here, not what the map's win rate rests on. How fast each weapon cuts a span, as it lands (the boss rounds from wave 11, the convoy brought up to each span, one weapon loaded; 96 runs, 576 spans):

| Weapon loaded | Spans cut | Seconds, landing to the cut | Shots fired in that time |
| --- | --- | --- | --- |
| Charge Lance | 571 of 576 | **2.8** | **5.6** |
| Thermobaric Shell | 574 | 4.6 | 9.3 |
| Scattergun | 567 | 5.9 | 12.8 |
| the base gun alone | 508 | 6.8 | 12.4 |
| Seeker Pod | 522 | 8.0 | 12.7 |

The Lance cuts a span about 2.4 times faster than the plain gun for half the shots (the others are at the drones and the raid). Every weapon cuts it: the worst, the Seeker, cuts 91% of spans before the round's script runs out. Round 1 is the easiest and the rounds climb (0.58 / 1.12 / 2.35); the ships lost beside a standing span are almost all in rounds 2 and 3 (guards at a pile of seven or eight hulls), and the guards are what makes leaving a span standing cost.

### The Long Gauntlet (log v69, gone in v80)

The whole shore fired down the river silo by silo, west to east along the run, each lit 2.5 s before and each at the ships nearest its silo, with a raid off the islets (4 / 4 / 5 strikes, 11 / 12 / 17 launches; bot 1.25 / 1.53 / 1.77). It was the Delta's boss for a few days: the player asked for one that is unique and shows off one weapon. Its raid (the islet silos' drones and a guided missile) is the bridge's.

## Iterations: finding the design

The brief (the player's words, and the rules): about three times the usual length, a clear signature built on the length, a boss that suits it; win rate 50-70% for the "you" bot with the usual Armory (`tools/v3/rigs/read.py --map=delta --armory=player`), no cliffs, warning time. Before: the fork's Delta won **73%** (96 seeds; waves 1-10 lost 3.80, boss 0.73 / 0.85 / 2.07).

| # | Design | Won | Waves 1-10 lost | What it showed |
| --- | --- | --- | --- | --- |
| 1 | One serpentine, three legs (x -60 to 1,660, 2.92x), the old Spread at flow 3, ten encounters built on the island and coast silos, `near` aims, boss strikes of two to three silos | **0%** (48) | 5.81 | wave 1 lost 1.29 and the first boss round 3.25: every silo is within 130 px of a lane, so every `near` shot was a second and a half |
| 2 | The same, encounter aims moved to the far ships (`lead`, `mid`), the boss lightened | 3% (32) | 4.84 | waves 1-5 fine, waves 6-10 and the boss still 0.6-1.4: 27 of the 36 ships sunk (`sunk.ts`) were sunk by drones |
| 3 | Flow 1 in Pairs: fewer ships on the river (24 against 40) | 0% (24) | 5.33 | worse: the density was not it |
| (diagnosis) | where the ships were sunk | | | 24 of 36 sunk ships were 500 to 900 px from the carrier: an interceptor flies 520 px/s, so a drone off a silo 130 px from a ship at the river's end can't be stopped |
| 4 | Design B: the legs pulled in to x 240-1,360 (2.92x), the drone silos moved off the coast and the island's ends and the coast silos made shell and missile silos only | 38% (24) | 4.25 | waves 2-9 under 0.7; wave 1 still 0.38 and the third boss round 3.19 |
| 5 | Encounter aims at the far ships in waves 1-3 and 9, the climb eased from wave 7 (0.82 to 0.74), the boss rounds rebalanced (more in round 1, fewer in 3) | 59% (32) | 4.62 | in band; wave 1 0.25 and wave 10 1.20 (a cliff) |
| 6 | The drone silos are the islets by the carrier's bay (460 px from the carrier, 400+ px from the north leg) and the filler with them; the island's and the coast's silos fire shells, clusters and missiles only | 44% (32) | 4.06 | waves 1-8 now 0.06-0.62 (wave 1 was 0.25); wave 9 1.03 and the boss rounds 1.15 / 1.75 / 1.80 too heavy |
| 7 | Wave 9 one shell fewer, the climb eased again (waves 9-10 to 0.70 / 0.66), the boss rounds lighter (round 1: a string of drones in place of a shell pair, rounds 1-2 one shell less) | **59%** (32) | 3.62 | in band: 0.06 0.22 0.06 0.19 0.34 0.19 0.62 0.32 0.61 1.10 over waves 1-10; boss 1.31 / 1.38 / 1.58 |
| 8 (final) | The bends widened (north leg y 170, south leg y 770, bend radius 150: a frigate leaving the inside of the east hairpin ran over a ship at 140), the coast silos moved to y 56-60, the islets also fire shells, the climb held to the rule's 85-100% (0.86 from wave 3), two encounters replace a few shared drones | **53%** (96) | 3.72 | in band: 0.01 0.19 0.04 0.16 0.23 0.38 0.24 0.31 0.57 1.64 over waves 1-10; boss 1.25 / 1.53 / 1.77 (rising); frigate overlap, routes and the wave budget rule pass. Wave 10 (1.64) is a step up from wave 9 |


## Bot results, before and after

Delta, the "you" bot with the usual Armory, 96 seeds: before (the fork) 73%, now 53% (waves 1-10 lost 3.72, boss 1.25 / 1.53 / 1.77). Battery, Charge Lance 3 + Laser Cutter 1 held from the start, 24 seeds: the bot that only tapped won 0 of 24 (mean wave 6.4); the bot that holds and releases the Lance and swipes the Cutter won 21 of 24, 88% (mean wave 12.6). Numbers move run to run.

## What is not satisfied, or uncertain

- The counters (Seeker, Thermobaric, Cadence) were chosen on the fork's runs and not re-measured on the long river.
- Wave 10 is a step up from wave 9 (the climax).
- The drone silos in the bay mean a drone off the islets is point-blank on the middle and south legs; the carrier covers those.

## The play log (v69)

`LOG_VERSION` 68, `LOG_REPLAYS` `[68]`. A Delta card log before 68 no longer replays to the same game (a different river); the other maps play as they did.

## The play log (v80)

`LOG_VERSION` 80, `LOG_REPLAYS` `[78, 79, 80]`. A Test Lab Delta card log of v78 or v79 that reached the boss no longer replays to the same game (the boss is a bridge, not the Long Gauntlet); the campaign (no encounter layer) plays the Escort Run as before, and the other maps play as they did.

## Questions for the player

- **Is it long enough, and does it read?** The river is 2.86 times the usual length on one screen, three legs and two bends. Recommended: keep it; if the north leg is too far from the carrier, the next step is a fourth silo and a frigate on the north leg.
- **The signature: a Rocket Truck on every bank.** Recommended: play waves 4 and 9; if the trucks are noise, the length alone is the map.
- **The boss: the Sharra Bridge.** Is the Lance the showcase without the bridge shutting anyone else out? A kit with no Lance wins 53% of runs (61% with the Lance held). Recommended: play it once with the Lance and once without; if the Lance does not feel special, the next step is a Lance drop at the first span.

## What to look for when you play

Whether the ships feel exposed all the way; whether the carrier's bay reads as home; whether the island is the danger and the last stretch the rest; whether the Sharra Bridge reads (the deck rolling out, the span lit and dropped, the ships held at it) and the red-edged slab with its number reads as the thing to shoot; whether a charged Lance feels like the best way to cut it and a plain gun like a fair one; whether the guards' drones at the held ships are fair.
