# V3: fixes from the 2026-11-20 playtest

Seven notes from your 2026-11-20 playtest (Island v31, Marrow, Behemoth and Kesh v32), and your four logs added to the bot fit. Built on round 9 (log v34) and the Needle of Bosk (log v35), so the game is now **log v36**.

- **Before** = the base with round 9 merged (log v34).
- **After** = this branch: log v35 for the measuring, before the Needle merged; now log v36.
- **The Needle:** checked again after it merged (below).
- Bot numbers come from the "you" bot with your Armory, 12 seeds a row, unless the row says otherwise. A gap under about 1 ship a run is noise.

Screenshots: `docs/design/img/playtest-fixes/` (`before-*` and `after-*`).

## The Tide moves as a whole and strands ships; Sowers' Hold is automatic; first-load sizing (log v68)

> Tide: "the whole water should pull back ... the ships left in the low tide are just stuck until the next high tide", "tide times should last longer", "it should be slower". Sowers: "just make [the vault command] automatic ... make mines spottable about a distance 1.5 from what it is now ... right before the ships collided with the mine, about 1/3 the spotting distance, the ship in the path will pause until that mine is shot down". Bug: "I still have to rotate my screen when it initially loads as it is not sized right."

- **The Tide's sea** (`sim/tide.ts` `seaEdges`, `ui/features.ts` `drawTideSea`): at low water the whole sea draws back from both shores into the deep channel's bed (the channel and 34 px beside it stay wet); everything else, the flats lane and the carrier's berth included, is wet sand drying away from a moving line of foam. It comes back the same way. The old strip of sand growing in from the bottom of the flats, and the strip of water left behind the carrier, are gone.
- **Slower and longer:** the tide falls over 8 s and rises over 9 s (4 and 3 before); low water lasts 12 to 28 s a wave (9 to 20); the campaign's clock is 55 s high, 30 s low (25 and 20). The gauge turns gold 8 s ahead (5 before) and says "LOW TIDE · ships aground".
- **Stranding:** nothing crosses to the deep channel any more. A ship on the flats lane when the water drops under 0.55 slows, is stopped below 0.3, and stays aground (a bank of wet sand about it) until the tide is back over 0.55. New ships still take the flats only at high water. Low Water, the boss, keeps its intent: the round's tide out early and the shore firing at the crowd; the crowd now includes the hulls stuck on the flats.
- **Sowers' Hold** (`sim/game.ts` `minePace`): the big button is gone from the map (`MapConvoy.commands: []`, `autoHold: true`; `CONVOY_REV` 4). A ship whose course would put it on a mine in sight within a third of the spotting time (1.25 s) stops by itself, a gold pause mark over it, until the mine is shot or has drifted past its course; the ships behind queue. Mines surface 3.75 s ahead (2.5 s before). The campaign (no lab convoy layer) is unchanged. The command itself stays in the engine for the lab: `?hold=1` (or `tune: { hold: true }` in a convoy setup) puts the button back on a map with none, and the tests and e2e use that.
- **First-load sizing** (`ui/app.ts` `viewport`, `settle`, `recheck`): see the report in the PR. The layout reads a third witness of the screen's size (a fixed box the browser sizes itself), re-measures on the first touches, scrolls and focus, keeps measuring for 6 s after a launch (1.5 s before), and puts the page back to zoom 1 if iOS left it zoomed. e2e `v3-ios-viewport.mjs` checks 4 and 5 (stale window and visual viewport readings of the upright phone; opened upright then turned) fail on the old code.
- **Numbers** (the bot, 192 seeds; band 50 to 70%): see the PR description for before and after. boss rounds get a little more fire.
- `LOG_VERSION` 66, `LOG_REPLAYS` `[66]`; the map-lab baseline was written again; pins moved with `pins.py 65 66`.

## Watch mode in the Test Lab: watch the bot, take over any time (log v65)

> "with the test we set up, like for one of the maps for example, I should be able to run a simulator on that too so I can do my testing faster. So basically it would allow me to watch it be played and I can jump in at any time and make comments and play too. The game log should note that too, so it knows when it was a full playtest or had sim."

- **Start it:** every map card has **Watch** beside Play: a gold Watch button under Play on each Ready to test card, and an eye key (👁) beside each map's tile in the chapter grid. Watch plays the same card, setup, Test Lab Armory and seeds as Play, so the same run is judged; only the hands differ.
- **Who plays:** the **"you" bot** (`YOU` in `src/v3/sim/mimic.ts`), the persona fitted to your own logs with `tools/v3/bot-fit` (docs/design/v3-bot-refit.md): your tap rhythm, aim, pickups and boosts, noise included. It was already in `src/`, so nothing moved. It plays through the same calls a finger does, so its inputs are ordinary log commands. How close it is: its hands, aim and pickups are within a few points of yours; on a map it reads waves 1-5 about 1.3x your losses, waves 6-10 about a third of a ship high, and the boss rounds about 2x as hard (the recorded biases in the refit doc). It plays at 1x and, like you, now and then rushes a wave a little faster.
- **Watch it:** it starts at 1x; the speed button steps 1x, 2x, 3x, 4x, 6x, 10x; pause works as ever. The HUD says WATCH · BOT. While the bot plays, a tap on the field does nothing (no shot, no take-over), and its draft picks show before it takes them.
- **Take over:** the gold **Take over** button on the right rail (also on the pause menu, and on the draft while the bot picks) gives you the controls from that tick, back at 1x. Threat taps, holds, weapons, Focus, the golden bomb and the draft are all yours. **Let bot play** (same button) hands back, at the speed you were watching at. As often as you like.
- **Notes:** pause and write one as ever (the pause menu's Note, with the in-game keyboard). In a Watch run each note says who was playing (`by: 'bot' | 'player'`), the `wave`, and its tick (`step`).
- **The log** (v65): `control: { mode: 'watch', bot: 'you', segments: [{ fromTick, toTick, by }], botTicks, playerTicks, playerShare, switches, label }`, the label `'sim'` (the bot played it all), `'mixed'` or `'full playtest'`. The switches are the `'c'` commands, UI only, so the log replays exactly. The verdict saved with it carries `labResult.played`. `playKind(log)` reads any log's label (a dev watch log or a sweep's log is `'sim'`, an ordinary run `'full playtest'`).
- **The scorecard** says it under the title: "Mixed run · you played 42%, the bot 58% · 2 hand-overs", or "Watch run · the bot played all of it (sim)", with a Download log link.
- **The readers leave the bot out:** the bot fit (`tools/v3/bot-fit/fit.ts` `playerRun`) takes only hand-played runs whole; `measure()` for "you" reads only the ticks you played (tap rhythm, play time, reactions); `measureFun` keeps only your saves; `boosts.ts` skips Watch runs; the Test Lab page's run numbers (`scores.mjs` `runNumbers`) average hand-played runs only and count the rest as `bot`; `results.mts` marks a Watch verdict; `/api/playlog?all=1&played=hand` returns only hand-played logs.
- **Not kept to continue:** a Watch run is not saved to Continue later (the bot's own state is not in the log), as the dev watch mode before it. Retry wave and Skip to boss stay in Watch, with the bot at the controls.
- Nothing in the sim changed: a v64 log plays the same game. The version marks logs that can carry the new fields; the map-lab baseline was written again at v65.

## Test Lab Tools: one Armory setting, a real Tools sheet, no old testing (UI only, no log change)

> "you didn't need to add a button for all of them. You can make it a setting in the tools. Also overhaul the tools option there too: it just takes you to the bottom of the page there, and you can remove all that old testing down there. We should only have new tests show up in the new spot on top."

- **The hub** is now only the new tests: **Ready to test** on top (each card: its line, **Notes** and **Play**) and **All maps** by chapter (the 26 map cards, an "i" for each map's notes). The "⚓ Armory" line under each chapter and on each Ready card is gone.
- **Tools** (the key top right) opens a sheet over the hub in place; the hub does not scroll. ✕, a tap outside or Escape closes it. Its entries:
  - **Setup:** **Armory** (the Test Lab Armory editor as it was: chapter tabs, the ranges, Auto; Back returns to Tools) and **Call-outs** (All / Essential / Off: the game's own setting, the same as in Settings).
  - **Logs:** **Session report** (today's verdicts, notes, rewatch), **Send logs now**, **Download last log** (the newest test as a file).
  - **More:** **Map Analytics** and the **Feedback page**.
- **A map's notes** show the Armory the run will use in one read-only line ("Armory · Ch 2 Lv 2–4 · Quick Reload 2 · ..."); it is changed in Tools.
- **Removed from the hub (the old testing):** the event, enemy, weapon and combo card lists (75 cards), the round tally ("N to retest · N untested", "N of 101 tested"), **Next up**, **Play 5**, the Quick/Full length switch (the setup sheet in a run still has Length) and the hint about wave 5 starts. Their cards still exist and their links still open them (`v3.html?lab=diveBomber`, `?lab=ev-drone-storm`, `?lab=w-cadence`; the e2e scripts and tools use them). Their verdicts stay on the device and in the logs. **Save · next** after a test now stays among cards of the same kind, so a map test never leads to an old card.
- **Typing above the in-game keyboard:** the box being typed in (the verdict note, the pause menu's note) is now fitted to the visible screen above the keyboard's top edge, not to the screen's height less the keyboard's, so a panned or shrunk view can never put the box or its Save buttons under the keyboard. `e2e/v3.mjs` checks both notes upright and sideways with the in-game keyboard, and runs its phone-keyboard cases with `?keys=off` (the phone's keyboard only comes up when the in-game one is off).
- No sim or log change: the log stays where it was.
- Checks: `e2e/v3-lab-tools.mjs` (new), and `v3.mjs` and `v3-map-cards.mjs` updated for the hub without the old cards and Next up.

## Round 16: the left rail's leftovers are gone (UI only, log stays v61)

Your answer to round 15's two rail questions: *"Drop the slider and all that old stuff the new version is going on like the new hauls button the canal map"*. The big convoy button is now the only convoy control, in every game type.

- **Campaign and Free Play:** no ship-flow slider (SHIPS, "more ships, more points") and no formation button or picker. A run sails the campaign's own schedule (flow step 1, ×1.4 points a ship) in Pairs, as it always did when the controls were left alone. The first-map tips for the slider and formations (waves 2 and 3) are gone, and so is the formation advice on raid cards ("SWARM INBOUND · drones") and in the "what sank you" lines.
- **Test Lab:** no "CONVOY sails itself" note. A map with a command (Sowers' Reach: Hold) shows the big button at the foot of the rail; every other map shows nothing there, and the power-up timers sit at the foot instead. The setup sheet's Convoy row (Today's / Automatic / Formations / Commands) is gone too: its choices differed only by the slider and formation button. A comparison link's `?convoy=` still picks a policy for the bots and tools.
- **The sim is unchanged.** The flow and formation inputs (`'f'`, `'m'`) still replay, so old logs, saved campaign and Free Play progress and "Continue a run" load and play exactly as before (a run saved at a higher flow carries on at it). No new log version.
- **Full width** (*"make sure you use up that blank space we have on the left"*): the left rail's strip is gone in every game type; the battlefield runs from the screen's left edge (clear of an iPhone's island where the room allows) to the right rail, and Hold, the golden bomb, the power-up timers and Focus's button sit in a see-through dock over its lower-left corner, inside the safe area (view only: the world, the logs and saved runs are unchanged).
- **The bots are unchanged.** They give the flow and formation inputs through the sim, not the rail, so they keep working. In the Test Lab (every rebuilt map's numbers, the map-lab baseline) the Tactical policy refuses those inputs, so the bots already play the map's own convoy as you do. In a campaign or Free Play sweep the "you" bot and the personas still turn the flow up (steps 3-4) and switch to Spread or Box once, which you can no longer do. Stopping that changes the campaign bot runs that eight tests and the map-lab baseline pin (tried: 8 failures), so it is left for a bot-fidelity pass of its own (`playtest-fidelity`), with a log bump if it is taken.

## Round 15: your notes on Sowers' Reach and the Rig Field (log v55)

Your two chapter 3 logs of 2026-11-22 (v49): Sowers' Reach (won, fun 4, boss 5) and the Rig Field (won, fun 5, boss 3, waves 1-3 rated 1, 2 and 1). Both are in `tools/v3/bot-fit/logs/` (`v3-20261122034709-18316.json`, `v3-20261122040236-18317.json`). Lab only, under the encounter layer, as every rebuild: the campaign plays as before.

### 1. Sowers: the mines surface near a ship; a big Hold button

> "Have the mines surface once the ships are close to them and then the player has the option to hit a larger [Hold] button on the bottom left of the screen ... that button should glow when it is advantageous to use it, like when a ship is about to hit a mine." / "Mines don't need a warning system like the silos, they should just spawn."

- **Hidden mines** (`HIDDEN_MINES`, `hiddenMinesOn` in `data/encounters.ts`; `sim/game.ts`): every mine on the Sowers, the chutes' and the sown ones, the boss rounds' too, drifts out of sight. Nothing draws it, nothing can shoot it, and the bots do not see it (`released` is false for a hidden mine, so `worthShooting`, the helpers and the bots' notice clock all skip it). It **surfaces** when a ship's course (sailing on, or stopped where it is) would bring it onto the mine within `MINE.surface` = **2.5 s** (about 100-120 px), with a splash and a red ring as it bobs up. Deterministic: checked every third step from the step count.
- **No warning at the chutes:** a chute's mines light no ring and call no "SWARM INBOUND" (a raid of hidden mines alone is `quiet`); a sowing bomber's mine goes in with a small splash under the bomber, then is gone from sight.
- A hidden mine that drifts past the lane sinks unseen (it would only have held the wave open).
- **The big Hold button:** the map's command is one large button at the foot of the left rail (68 x 90 at 874 x 402; the power-up timers move up over it). It **pulses gold and reads "NOW!"** when Hold would help (`commandAdvised`): a surfaced mine a ship will sail onto within 2.6 s, or a shell in the air at water a ship has still to reach. It works for any convoy command a map has (today only Hold exists; the advice for another command would go in `commandAdvised`).
- **The bots:** the sharp convoy pilot (`--pilot=sharp`) now presses Hold exactly when the button glows. The tuning reads below use it: with the mines hidden, Hold is how a player answers a mine that surfaces in front of a ship, and the bot without it is no longer a fair stand-in (see the numbers).
- **The boss (the Carpet Run)** keeps its vees, their sowing and their rounds: the bombers still sow carpets ahead of the convoy, the mines now go in with a splash and come up in front of the ships.
- To keep waves 1-5 near their band: wave 2's curtain is three mines, not four; wave 3's two, not three; wave 4's west chute one, not two; wave 5's two, not three; wave 6's west chute two, not three.

### 2. The left rail: no command buttons, no note button

> "We should also remove the command and notes buttons on the left in every game type, test lab and production; the new buttons on the bottom left will replace command options for maps that have it."

- The rail's NOTE / RATE button is gone in every game type. Notes and volley ratings are on the pause menu ("Add a note" and "Rate last volley" outside the Test Lab; the Test Lab's pause menu has its Note), as your logs show you already used them.
- The command buttons in the middle of the rail are gone; a map with a command has the one big button at the foot of the rail (above). The golden bomb stays in the rail, centred.
- Campaign and Free Play keep the ship-flow slider and the formation button (those are today's convoy controls, not commands). If you meant those too, say so.

### 3. Rigs: they count shots, not damage

> "It has to basically consume X amount of your ammo to be destroyed, that way power-ups can't do a huge amount of hit points with one ammo."

- **Shots, not damage** (`SHOT_RIGS`, `shotRigs`, `rigShot` in `sim/game.ts`): a rig loses one for each shot that hits it, whatever the shot's damage: a Railgun round, a warhead, Deadeye, a powered-up shot all count 1. A seeker's three mini-missiles count a third each. An area weapon (a blast, Shrapnel's fragments, Scattergun's pellets, Thermobaric, an Orbital strike, a gunship's rounds) counts once a rig a step. A flak cloud or an Air Strike's burning row counts **once per rig for its whole life**: that was the big one, see below. The Nuke and the golden bomb count 3 (`PICKUPS.nukeStructure`, as before: "3 hits, not a kill").
- **The numbers:** a rig standing from the start takes **32 shots** (`RIG_SHOTS.rig`; it was 40 hits of damage), a relief rig on its tow **10** (was 8), docked **20**, a risen rig in the Rig Barrage **8**.
- **Your log** (`tools/v3/rigs/killtimes.ts`, replayed on the v49 build): you had all four rigs down 65 s into the run. Two of them took 8 and 11 shots by the new count: the Flak cloud did 30-33 of their 40 hits. Under the new rule those two take 32 shots each, three to four times what they took; a rig you brought down with the plain gun alone (40 shots) now takes 32. Overall the rigs last much longer against power-ups, which is what your note asked for. 32 rather than 40 because at 40 the bot (which shoots rigs mostly with the plain gun) won 42-45% and lost about a ship in waves 1-5.
- **The count on the rig:** a dark pill over each rig with a crosshair and the shots left, big enough to read on the phone, with a bar under it (pips, one a shot, for a count of 14 or under: a relief rig, a risen one).

### 4. Rigs: the tow-in

> "The bringing in of the oil rig was hilarious, keep that and improve that animation a lot."

The same tow, drawn again (`ui/features.ts`, `drawTug`, `drawRig`): a red tug with a wheelhouse, a funnel trailing smoke, a white bow wave and the churn of its screw; a tow line from the rig's deck to the tug's hook that sags in a curve; the rig rolling a little on its legs, pushing a bow wave and leaving a wake. As it nears its station the tug eases off to one side and the line goes slack. Docking: a splash ring spreads round its legs, spray goes up, the rig dips and settles with a last rock, and the tug casts off and steams away (`dockT`, `towDir` on the rig, drawing only). It reads at phone size: the tug is drawn a little over life size.

### 5. Rigs: busier early waves

> Waves 1-3 rated 1, 2 and 1.

More easy drone strings off the two drone rigs: wave 1 four drones in two strings (was one string of two), wave 2 three strings (was two), wave 3 one (it had none). Wave 1 still loses no ship for any bot (an earlier or western string did, so it stays late and off the east rig). Waves 3-5 send a little less of their own to make room (a smaller swarm on each), and the Rig Barrage's first round fires two volleys, not three.

**A bug found on the way:** since v49 a relief rig the wave planner drew could be handed to a truck or a pop-up launcher, which then fired the rig at a ship like a missile (seen at (800, 84) over the far shore; your log's "New threat: rig" on wave 5 was probably one). A structure is never a truck's load now.

### Bot numbers (192 seeds, 900-1091, normal runs; tough runs for the cliff check)

"Before" is the map cards' own reads (v48 Sowers, v49 Rigs: mines in sight, rigs by damage, the bot never holding). "After" is this build; on the Sowers the bot holds when the button glows (`--pilot=sharp`). `python3 tools/v3/sowers/read.py` and `tools/v3/rigs/read.py --seeds=192 --armory=...`.

| Map, Armory | Won before → after | Waves 1-5 lost before → after | Boss r1 / r2 / r3 after |
| --- | --- | --- | --- |
| Sowers, usual | 59% → **53%** | 0.72 → **0.94** | 0.97 / 1.23 / 1.71 |
| Sowers, latest | 56% → 48% | 0.90 → 0.98 | 0.74 / 0.89 / 1.29 |
| Sowers, plating | 83% → 82% | 0.47 → 0.58 | 0.58 / 0.62 / 0.90 |
| Sowers, usual, the bot never holds | 59% → 16% | 0.72 → 1.67 | 1.38 / 1.13 / 1.76 |
| Rigs, usual | 64% → **53%** | 0.82 → **0.80** | 0.77 / 1.07 / 2.02 |
| Rigs, latest | 40% → 21% | 1.33 → 1.67 | 0.86 / 1.45 / 1.64 |
| Rigs, plating | 89% → 85% | 0.57 → 0.60 | 0.26 / 0.49 / 1.01 |

(The Sowers' latest, plating and never-holds rows were read one trim earlier: wave 6 one mine more; on the usual Armory that trim moved waves 1-10 by 0.02.)

Tough runs, the usual Armory (the cliff check):
- Sowers: .02 .20 .21 .36 .25 .53 .55 .80 .83 1.38, boss .96 1.27 1.75. One step a little over double: wave 5 to 6 (0.25 to 0.53, 2.1x).
- Rigs: .01 .07 .24 .24 .38 .73 .67 .72 1.06 1.27, boss .81 1.11 2.16. No step doubles (the largest 1.92x, wave 6).

Along the way (96 seeds, usual Armory): mines surfacing at 1.8 s, the bot not holding, won 6%; 2.2 s with Hold 48%; 2.4 s 64%. Rigs at 50 shots (tows 10, docked 25, risen 10) won 34%; at 40, 42-45%; at 32, 52%.

### Checks

- `tsc`; `vitest --exclude '.claude/**'` (81 files, 1899 tests, all pass); a new `tests/v3/round15.test.ts` (hidden mines: on for the Sowers under the layer only, a mine starts hidden and out of reach, surfaces before it reaches a hull, no chute lights a warning, the campaign's stay in sight, the Hold advice; rigs: on for the Rigs only, RIG_SHOTS, a shot is one whatever its damage, a seeker a third, an area weapon once a step, the Nuke three, a flak cloud once).
- Changed tests: `encounters.test.ts` (a Sowers mine is not warned of; the rig tests bring a rig down with the Nuke or shot by shot; the Rig Barrage test plays seed 220, where the tryhard bot reaches all three rounds now; the Rigs' filler on waves 1-6), `scorecard.test.ts` (v55), the version pins (`pins.py 52 55`).
- `npm run v3:map-lab -- baseline`: only the version and content hash changed; written with `--write`; replays exactly with telemetry on and off.
- `vite build`, `vite preview` on a free port, and the e2e scripts `v3.mjs` (notes and the volley rating now from the pause menu; no note button in the rail), `v3-map-cards.mjs`, `v3-encounters.mjs`, `v3-map-lab.mjs`, `v3-convoy.mjs` (the Hold button, now the big one, still the one command), `v3-ios-viewport.mjs`: all pass. Overwritten screenshots in `docs/design/img` restored.
- Screenshots (874 x 402, one pixel a point; `tools/v3/playtest-fixes/round15-shots.mjs`): the glowing Hold button with a surfaced mine (Sowers, wave 5), a tow mid-approach and the rigs' shot counters (Rigs, wave 5).

### For you to decide

- **Hold is now the Sowers' answer.** With the mines hidden until 2.5 s out, the bot that never holds wins 16%; holding when the button glows, 53%. Is 2.5 s a fair moment for you on the phone? If it feels too tight, `MINE.surface` 3 is one number; if too easy, 2.
- **Rigs at 32 shots, not 40:** against the Flak and Orbital you used they now last three to four times as long; against the plain gun a little less than before. 40 cost the bot ten points of win rate. Say if they should be sturdier still.
- **The Wide Warhead set on the Rigs** falls to 21% (a warhead no longer counts extra against a rig, as asked).
- **Waves 1-5 on the Sowers: 0.94** for the usual Armory, a little over the 0.8 asked, and one tough step at 2.1x (wave 5 to 6). Each mine is far more dangerous hidden; trimming more mines would take the map's mechanic out of its early waves.
- **The left rail:** in the campaign and Free Play the ship-flow slider and the formation button stay (they are not commands). Remove them too?
- **The "CONVOY sails itself" label** stays at the foot of the rail on a lab map with no command. Keep or drop?

## Busier early waves (log v47)

Your chapter 2 playtests (2026-11-20) rated waves 1–6 fun 1–2 and intensity 1 on every map, with wave 1 the weakest every time. Your answer: *"just add in more drones and easy things to kill so it doesn't increase the difficulty but keep it busy. Doesn't need to be super significant. less is more here."*

**What changed.** Every rebuilt map's encounters in its early waves send a short string or two of **filler drones** on top of the wave (`BUSY` in `src/v3/data/encounters.ts`, a beat marked `filler`). They are plain attack drones:
- they come one at a time, 0.9 s apart, aimed at any ship;
- they come from a far silo, the back shore rather than one over a lane, so each has a long flight and is one easy tap;
- one shot down drops nothing, so the run's pickups and weapons come as they would without it.

The encounters themselves are unchanged: their beats, what they take out of the wave, and their call-outs. Most of the filler is in waves 1–3. The Battery, whose waves 3–4 already rated 3–4 and whose wave 1 is already the busiest of any map, gets wave 2 only. Test Lab only: the campaign plays as before.

| Map | Filler drones (wave: drones) | Total |
| --- | --- | --- |
| The Strait | 1: 3 + 2 · 2: 3 + 2 · 3: 3 | 13 |
| Kesh Hook | 1: 3 + 2 · 2: 3 + 2 · 3: 3 · 5: 2 · 6: 2 (east silo only) | 17 |
| Lee of Marrow | 1: 3 + 2 · 2: 3 + 2 · 3: 3 · 4: 2 | 15 |
| The Gauntlet | 1: 3 + 2 · 2: 3 + 2 · 3: 3 · 4–6: 2 each | 19 |
| Harbor Mouth | 1: 3 + 2 · 3: 3 · 4–6: 2 each | 14 |
| The Island | 1: 2 · 3: 2 (north shore only) | 4 |
| The Behemoth Run | 1: 3 · 2: 3 · 3: 3 | 9 |
| The Needle of Bosk | 1: 3 + 2 · 2: 3 + 2 · 3: 3 · 4: 2 · 6: 2 (north-west silo only) | 17 |
| The Archipelago | 1: 3 · 2: 3 · 3: 3 (east islet) | 9 |
| Saltgate Canal | 1: 3 · 2: 2 (after the truck) · 3: 3 · 4: 2 · 6: 2 | 12 |
| Battery Point | 2: 3 (early in the wave) | 3 |

The plan started as the same pattern on every map (two strings on waves 1–2, one on 3, two drones on 4–6). It was cut back wherever the bots lost more or won less with it:
- **The Island:** the only drone silo off its islands sits right over the north lane.
- **The Archipelago:** every drone silo is an islet among the lanes.
- **The Behemoth and the Strait** (waves 4–6), **Marrow 5, the Needle 5 and Saltgate 5.**

It was also left off wherever a wave's budget had no room: Kesh 4, Marrow 6, Harbor 2, and the second string on Saltgate 1.

**Measuring busyness.** The bot report has a new **Action per wave** table (`src/v3/sim/mapReport.ts`, `actionOf`; `tools/v3/map-report/quick.ts` prints it too). It has two rows:
- **on the board:** the threats on the board at a moment (threat-seconds over seconds of play, structures left out);
- **kills a minute:** threats shot down a minute.

**The wave budget.** A filler drone counts as a quarter of a launch (`FILLER_WEIGHT`): four easy drones weigh one launch. Every wave stays within ±15% of the same wave with the encounters off. The highest filled waves are Harbor 1 and Saltgate 1 (×1.13).

### Before and after (the "you" bot, your Armory, 384 seeds a map, normal runs)

These are 384 seeds a map, not 24. On 24 or even 96 seeds, the waves 1–5 losses moved by ±0.15 and the win rate by ±10 points with nothing changed but the dice. On, the filler plays; off, it is taken out of the same build.

| Map | On the board, waves 1–6 (before → after) | Kills a minute, waves 1–6 (before → after) | Lost waves 1–5 | Won |
| --- | --- | --- | --- | --- |
| The Strait | 0.9 0.9 0.8 1.6 1.2 1.0 → **1.2** 0.9 **1.0** 1.6 1.2 1.0 | 26 32 24 31 32 23 → **32** 31 **29** 30 32 23 | 0.33 → 0.37 | 48% → 48% |
| Kesh Hook | 0.9 0.7 0.9 0.7 0.8 0.6 → **1.1 0.9 1.0** 0.7 **0.9 0.7** | 32 27 28 26 28 24 → **37 33 31** 26 **30 26** | 0.33 → 0.26 | 47% → 43% |
| Lee of Marrow | 1.0 0.9 1.1 1.3 1.0 1.3 → **1.4 1.1 1.4 1.4** 1.0 1.3 | 32 29 34 38 28 34 → **40 36 39 40** 28 34 | 0.25 → 0.25 | 89% → 89% |
| The Gauntlet | 0.9 0.8 1.1 0.8 0.9 0.9 → **1.0 0.9 1.2 0.9** 0.9 **1.0** | 31 26 30 21 24 25 → **34 28 34 23 26 27** | 0.64 → 0.63 | 45% → 48% |
| Harbor Mouth | 0.8 0.9 0.6 0.7 1.1 1.0 → **1.0** 0.9 **0.8 0.8 1.1 1.1** | 24 31 17 20 27 25 → **30** 31 **21 23 29 27** | 0.86 → 0.90 | 29% → 25% |
| The Island | 1.0 1.0 1.3 0.9 1.1 1.1 → **1.1** 0.9 **1.4** 1.0 1.1 1.1 | 32 30 39 32 36 29 → **35** 30 **41** 32 36 30 | 0.67 → 0.75 | 45% → 43% |
| The Behemoth Run | 1.4 1.4 1.2 1.2 1.4 1.4 → **1.7 1.6 1.4** 1.2 1.4 1.4 | 36 38 36 34 34 34 → **42 41 40** 34 34 34 | 0.48 → 0.53 | 59% → 55% |
| The Needle of Bosk | 0.9 0.9 1.0 1.1 1.1 1.2 → **1.3 1.2 1.2 1.2** 1.1 **1.3** | 32 26 31 31 31 28 → **40 33 36 34** 31 **31** | 0.57 → 0.61 | 52% → 55% |
| The Archipelago | 1.2 0.9 1.2 1.5 1.4 1.9 → **1.4 1.0 1.3** 1.5 1.5 1.9 | 35 34 34 41 39 42 → **39 36 39** 41 38 42 | 0.63 → 0.65 | 53% → 56% |
| Saltgate Canal | 0.9 0.9 1.1 1.2 1.2 1.0 → **1.1** 0.9 **1.3 1.4** 1.2 **1.1** | 27 26 33 31 31 26 → **33** 27 **38 34** 31 **28** | 0.25 → 0.32 | 60% → 56% |
| Battery Point | 2.2 1.9 2.1 2.2 2.0 2.4 → 2.2 **2.2** 2.1 2.1 2.0 2.4 | 51 53 54 55 52 54 → 51 **57** 55 56 52 54 | 0.81 → 0.73 | 57% → 55% |

Bold marks a wave with filler. Wave 1, the weakest everywhere, gains the most. Most maps get about a fifth to two fifths more on the board and in kills a minute. The Island and the Gauntlet get about a tenth, since their filler is the lightest. The Battery's wave 1 is unchanged, and its wave 2 gains about a sixth.

Waves 1–5 losses move by at most +0.08. The Island is the most, and it stays inside the 0.4–0.8 target. Harbor Mouth and Battery Point were already a little over 0.8 before this, and they stay there. Win rates move by 4 points or less, which is about the noise on 384 seeds (±2.5 points a side).

What did not work:
- **Filler from a silo over a lane** cost up to 0.3 of a ship (the Island's wave 4, the Archipelago's waves 4–5).
- **A late string on the Island's wave 2** moved its losses from wave 5 to wave 4 on every block of seeds. Likely cause: the wave ran on longer, so the convoy was somewhere else when wave 4's encounter fired. Not proven.
- **Filler on the Battery's wave 1**, early or mid-wave, lost wave-1 ships for the no-Armory bots (0.02 → 0.17–0.20 a run for "you"). Late in the wave, its wave 7 rose. Its wave 1 is already the busiest of any map, so it is left as it was.

**The checks** (bot report, tough runs):
- **No-cliff, close-call, warning, wave-1 and budget checks:** they pass on 96 seeds as before on the Gauntlet and Saltgate, and on 192 seeds on Harbor Mouth.
- **The Island:** its wave 7 cliff flags with the filler and without (0.44 → 0.94 before), so it predates this work.
- **Battery Point:** its wave 7 cliff now reads just over the 2× line on 192 seeds (wave 6 0.36 → wave 7 0.79; before 0.48 → 0.74). That comes from a lower wave 6, on waves the filler doesn't touch, so it is likely dice.
- **24-seed reports:** they flip these flags both ways with nothing changed.

### The flaky e2e check (Skip to boss)

`e2e/v3.mjs`'s Test Lab check sometimes read the HUD as "WAVE 1 of 10" right after **Skip to boss**. The cause was in the app, not the test.

`play()` swaps in the new game and `begin()` closes the overlay synchronously, inside the tap. But the HUD was only drawn on the next animation frame. Until that frame, the counter still showed the run before. The check waits for "game on wave 11, overlay closed", which is true at once, then reads the HUD.

Alone, a frame usually fell between the tap and the check. In the full suite, frames come later, so it didn't. `begin()` now draws the HUD as the run starts, so the counter is right the moment the overlay closes.

## Round 12: your chapter 2 notes (log v41)

Your five chapter 2 Test Lab runs of 2026-11-20 (log v40: Saltgate, the Archipelago, the Needle, the Behemoth Run, the Island). Nine notes, all built. Your note on the Shield shielding every ship is left as it is: you took it back ("it works good how it is").

| # | Your note | What changed |
| --- | --- | --- |
| 1 | "just say like 1/3 ... the text wraps" | A boss round reads **Boss 1/3**: the HUD counter ("BOSS 1/3"), the boss intro's round card and the round's outcome card. Sentences (the Test Lab, the encounter notes) still say "boss round 1 of 3". |
| 2 | Cluster missiles "immediately break into the cluster munitions" | A cluster missile now **climbs for 1.3 s** before it can split (`CLUSTER.armAfter`), off the rail at 45% of its pace up to full. One launched next to its ships is a missile in the air for 1.3 s; it splits as soon as it is armed and in range. A far launch splits where it did. |
| 3 | Drone Screen's "(none while nothing is on screen)" | Gone from the card. |
| 4 | "NEW · The Narrows" | Reads **New on The Narrows** (New on Dark Water, New on Open War): the draft cards' band and the new enemies' first-sight notices. |
| 5 | Subs "overlap on the land" and "the land is blocking it" | Audited (below). A torpedo sub now surfaces only at a **good site**: its whole shadow clear of land with 12 px to spare, and a torpedo line over open water to at least 3 of 9 points down a lane. The Needle's east spot moved. |
| 6 | "The shield for the behemoth ship ... only covers a small [part]" | Each Shield bubble fits its hull and turns with the ship: the supertanker's is twice as long (82 × 28 px against 46 × 22). |
| 7 | "the level three helicopters ... overlap each other" | That is your **Gunship Pair at level 3** (your Behemoth run had it at 3). Each helicopter's hover was pushed in from the screen's edge on its own, so with the convoy coming in at the edge two or three hovered on one spot. The row of hovers now slides in whole, 270 px apart. (The enemy attack helicopters were checked too: none came within 230 px of another, so they are as they were.) |
| 8 | "I can't see the text when I'm typing" (the wave rating's note, iPhone home-screen app) | The wave rating's note box is now typed like the other notes: the screen fits itself to what the keyboard leaves, the box and Next at its top, scrolled into view. Its text is drawn light on the dark box on iOS too (`-webkit-text-fill-color`). |
| 9 | "an option to reset that wave ... or skip forward to the boss wave" | The Test Lab's pause menu and end screen have **Retry wave N** and **Skip to boss** (below). |

### Retry wave N and Skip to boss (Test Lab only)

- **Retry wave N:** the wave in play, or the one just lost, from its start, as it was: the same weapons, ships, score and Scrap. The run is replayed to the wave's start, as dev mode's retry does. In the boss rounds it says **Retry the boss rounds** (they follow on with no draft between, so the retry goes back to boss round 1).
- **Skip to boss:** on a map card's full run before wave 11. A new run from boss round 1, holding the weapons you hold now, at their levels.
- **The logs stay honest:** either one seals the run you were on (lost, or left) and keeps it with the card's tests. The new run has a new log marked `retry` (the run it came from, the wave, and `skip` for a skip). The bot fit leaves a retried or skipped log out. A skip's log carries its loadout in its lab setup, so it replays exactly.
- Not in the campaign or Free Play.

### The torpedo sub audit

`npx vite-node tools/v3/sub-audit/audit.ts -- --all` checks every map's sub spots, and the Behemoth Run's Wolf Pack water, as the game now does. `--play=N` also plays N seeds of each chapter 2 map (the "you" bot, your Armory, every wave) and checks every sub that surfaced. `tests/v3/round12.test.ts` holds the same line for every map.

| Map | Where | What was wrong | Now |
| --- | --- | --- | --- |
| The Island | its 4 spots | nothing: all clear, each with a line to 9/9 | as it was |
| The Behemoth Run | its 4 spots | nothing | as it was |
| The Behemoth Run | Wolf Pack water (1400, 738) | land under the sub's shadow | the packs take the good water first |
| The Needle of Bosk | east spot (1500, 252) | a torpedo line to 2/9 of the lane (the land blocks it) | moved to (1460, 292): 3/9, clear |
| Saltgate Canal | east spot (1480, 610) | a line to 2/9 of the canal | a sub passes it over (the west spot sees 3/9) |
| Saltgate Canal | the boss rounds' subs at (400, 610) | land under the shadow, and a line to 2/9 | **left for the Saltgate rework**: 12 of 78 subs in 4 bot runs, all in the boss rounds |

- Every other map's spots pass (chapters 1, 3 and 4 too; the Sharra Delta has none).
- Saltgate's data and its boss's sub placement are being reworked in parallel, so this round changes neither. The regular waves' subs there now pass over the east spot, through the shared code. The test lists that one spot as known.

### The bot on chapter 2 (your Armory, 24 seeds, every wave played under the normal loss limit)

`npx vite-node tools/v3/map-report/quick.ts -- --map=<map> --seeds=24`. Before = log v40 (#202); after = log v41.

| Map | Won, before | Won, after | Lost waves 1–5, before | after | Lost waves 1–10, before | after |
| --- | --- | --- | --- | --- | --- | --- |
| The Island | 38% | 42% | 0.46 | 0.46 | 4.25 | 4.38 |
| The Behemoth Run | 50% | 58% | 0.54 | 0.42 | 4.21 | 3.79 |
| The Needle of Bosk | 58% | 58% | 0.67 | 0.42 | 3.33 | 3.17 |
| The Archipelago | 46% | 42% | 0.46 | 0.46 | 4.33 | 4.25 |
| Saltgate Canal | 58% | 46% | 0.50 | 0.71 | 3.25 | 3.67 |

- Waves 1–5 barely moved (under a quarter of a ship either way); at 24 seeds a gap of 10% won is noise.
- **Saltgate Canal is the one that moved:** checked again on 48 more seeds (`--seeds=48 --from=924`): won 52% → 42%, waves 1–5 0.50 → 0.65, waves 1–10 3.54 → 4.21. With the cluster climb turned off (subs only) it reads 48%, so about half is the subs (they now always come up at the west spot, which sees the canal) and half the clusters (Saltgate's own clusters, off the lock silos at the ships in the locks, now fly a little closer before they split). It is still mid-pack for chapter 2. Saltgate is being reworked in parallel, so it is left for that rework to tune.

### Checks

- `npx tsc --noEmit`: clean. `npx vitest run --exclude '.claude/**'`: all pass. New: `tests/v3/round12.test.ts` (the cluster's climb, the sub audit on every map, the Gunship row, the Shield's fit, Retry and Skip both replaying exactly). The boss-round tests for the Archipelago and Saltgate moved to seeds where the bot still sees all three rounds (225 and 219).
- The map-lab baseline is rewritten at v41 and replays exactly.
- **e2e** on `vite preview`: `v3.mjs` (249 checks; new: the boss count on one line, the wave note above the keyboard, Retry and Skip), `v3-audio`, `v3-map-cards`, `v3-map-lab`, `v3-convoy`, `v3-resume` and `v3-encounters` pass. `v3-resume` had one check failing on the base already (it looked for "wave 3" after the counter became "Wave 3 of 10"): now case-blind.
- Screenshots e2e overwrote are restored, except `img/rate-review/lab-end-top.png`, which now shows "BOSS 3/3".

## 1. The NEW tag sits on top of the card

> "the label should be on top of the card and not overlapped on the middle of card"

- **What changed:** "NEW · The Narrows" is now a band across the card's top edge, in the card's colour. It was a pill over the middle of the art. The card makes room for the band.
- **Checked at 667×375 and 844×390:** the band starts at the card's top edge and ends above the art, and the cards fit with room to spare. The rating row is gone from the draft (fix 4), so the draft has more room than before.
- **Screenshots:** `before-draft-tag-667x375.jpg`, `after-draft-tag-667x375.jpg` and the same at 844x390.

## 2. Shield breaks after a number of hits

> "Shield is too OP the shield should break after x amount of hits not damage but actual hits"

**What changed**
- The Shield boost now breaks after a set number of hits:
  - **level 1:** 1 hit;
  - **level 2:** 2 hits;
  - **MAX:** 3 hits.
- Each missile, drone, shell, boat or torpedo it stops counts as one hit, whatever its damage.
- A single blast that reaches several hulls in the same step counts as one hit.
- The hit that breaks the shield is still blocked. You see "SHIELD BROKEN" and a burst.
- It still runs out at 15 s (18 s at MAX), whichever comes first.
- Level 2 still refunds a round per block, and MAX still reflects.
- The Shield *power-up* (the timed pickup) is unchanged.
- **On screen:** a row of pips over the carrier shows the hits left, and the last pip turns red. The bubbles crack as the shield wears down. See `after-shield.jpg`, taken at MAX with one hit taken.

**Why 1/2/3:** the combo sweep's singles (`npm run v3:combo-sweep -- --stage=singles --maps=island,behemoth --persona=you`) give each weapon's ships lost per run, with every wave played. Rank is out of 20.

| Shield, levelled to MAX | The Island | The Behemoth Run |
| --- | --- | --- |
| v33 (the base this round started from) | #4, 8.00 | **#1**, 8.75 |
| v34 (round 9 merged), never breaks | #3, 7.25 | #3, 7.08 |
| **v35, 3 hits at MAX** | **#11**, 9.75 | **#9**, 11.33 |

- On a shield that never breaks (the old one), a pickup stops about 2.5 hits on average. The long tail of 8 to 27 hits is where the old Shield got its strength.
- With 5 hits at MAX it stayed #3 on both maps.
- With 2 it fell to #15 on the Island.
- 3 puts it mid-pack on both.
- Files: `tools/v3/combo-sweep/results/v35-ch2-playtest-fixes/singles.json` (after) and `v34-ch2-before-playtest-fixes/` (before). The tables are in `tools/v3/playtest-fixes/results/singles-v3{4,5}.txt`.

**Round 11: 2 / 3 / 4 (log v39).** The player chose the softer setting on the hub ("Softer: 2 / 3 / 4"): the Shield now breaks after **2 hits at level 1, 3 at level 2, 4 at MAX**. The same singles, all five chapter 2 maps, 12 seeds (`npm run v3:combo-sweep -- --stage=singles --maps=island,behemoth,needle,archipelago,saltgate --out=tools/v3/combo-sweep/results/v39-ch2-shield`). Shield alone, levelled to MAX, ships lost per run with every wave played, rank of 20:

| Shield alone | The Island | The Behemoth Run | The Needle | The Archipelago | Saltgate Canal |
| --- | --- | --- | --- | --- | --- |
| before: 1 / 2 / 3 (v37; Saltgate v38) | #17, 11.00 | #13, 10.67 | #6, 7.50 | #17, 28.42 | #12, 8.67 |
| **after: 2 / 3 / 4 (v39)** | **#11**, 8.92 | **#11**, 10.00 | **#15**, 8.92 | **#17**, 27.00 | **#11**, 8.33 |

- Every other weapon's runs are the same games as before (only the Shield changed), so the ranks move by the Shield alone.
- It gains on the Island and a little on the Behemoth Run and Saltgate, and stays near the bottom on the Archipelago. It doesn't return to the top 3.
- The Needle's drop (7.5 to 8.9 ships) is against the change's direction and inside the noise: 12 seeds, standard errors about 0.5–1, and the Needle's singles were already the noisiest (`docs/design/v3-combo-diversity.md`).

## 3. The attack helicopter fires as soon as it can

> "it doesn't need to go to a specific spot it should just start hitting targets"

**What changed**
- The helicopter fires a missile pair whenever it is on screen: on the way in, while settling and on the move. Before, it fired only once it hovered at its spot.
- It still flies to a spot beside the lane, moves on after two volleys there, and leaves after six.
- A Gunship Wall's helicopters still hold fire until the wall opens.
- The bot's sense of when a helicopter will fire follows the new clock, so it doesn't rush the Wall's helicopters before they may fire.

**Keeping the threat the same**
- Firing on sight gave it far more shots.
- So now it waits **3 s** on screen before its first volley, and has **5 HP** (was 6).

| The Island, the bot drafting for itself | Before | After |
| --- | --- | --- |
| volleys per helicopter | 0.57 | 0.63 |
| seconds from coming in to its first volley | 6.6 | 4.7 |
| missiles per run, waves 1–10 / boss rounds | 10.1 / 14.3 | 14.0 / 11.7 |
| ships sunk by helicopters per run | 2.33 | 1.25 |
| ships lost per run, every wave | 11.2 | 10.4 |

The plain gun: 0.75 volleys per helicopter before, 0.97 after; ships sunk by helicopters 3.67 before, 2.33 after.

**Island bot report** (24 seeds, no Armory: `tools/v3/playtest-fixes/results/report-island-v3{4,5}.md`)

| | Before | After |
| --- | --- | --- |
| tough, lost in waves 1–10 | 11.5 | 13.5 |
| normal, mean end wave | 9.0 | 8.3 |
| boss rounds B1–B3, tough | 2.04 / 4.83 / 3.42 | 1.54 / 4.67 / 4.04 |

Most of the Island's rise comes from the sub (fix 7): wave 3 is its debut, 0.13 lost before and 0.83 after. Wave 10 also rises.

## 4. The wave rating has its own screen

> "move this mid round review to be its own page as I miss it at the bottom of the draft page"

**What changed**
- The optional "Rate wave N" rating (difficulty, fun, intensity 1–5, and a note) is now its own screen. It shows between the wave's end and the weapon draft.
- It has bigger buttons, one row per axis, and **Skip** and **Next**.
- Each tap is saved to the log as you go. Skip and Next both go on to the draft.
- It shows where the row showed before, under the same rule:
  - playtest notes on (pre-release builds);
  - you at the controls, not a replay;
  - every draft after waves 1–10 (boss rounds have no draft).
- That rule covers the campaign and Free Play as well as the Test Lab map cards: the old row showed there too.
- A Test Lab run keeps **Done** on this screen, as on the draft.

**Tests:** `e2e/v3.mjs` and `e2e/v3-map-cards.mjs` now rate on the new screen. The other e2e scripts get past it.

**Screenshots:** `before-rate-wave.jpg` (the row cut off at the draft's foot) and `after-rate-wave.jpg`.

## 5. "Wave 3 of 10" on every map

> "It should say wave one of ten for all maps not n of thirteen"

**What changed**
- One helper (`waveCount` in `src/v3/data/events.ts`) now writes every counter:
  - **"Wave 3 of 10"** for waves 1–10;
  - **"Boss · Round 1 of 3"** for the boss rounds;
  - "Wave 14" in endless; a Test Lab event card keeps "Wave 11".
- Where it shows:
  - **HUD:** `WAVE 3 of 10` / `BOSS Round 1 of 3`;
  - **Test Lab pause bar:** "full map · wave 3 of 10" and "full map · boss round 1 of 3";
  - **Pause after a restore:** "Run restored · Wave 3 of 10";
  - **Continue card and saved line:** "Wave 3 of 10", or "boss round 2";
  - **Restoring… screen:** the counter is the wave being replayed, "Wave 5 of 10"; it used to read "Wave 1 of 11";
  - **Results:** "Convoy lost on boss round 2" and "Lost on wave 7";
  - **Won stamp:** "Every wave and boss round survived" (was "Wave 13 survived");
  - **Test Lab verdict:** "Full map: 10 of 10 waves and 2 of 3 boss rounds cleared" (was "12 of 13 waves").

## 6. The Scavenger drone takes 3 hits

> "the weapon drop stealing drone should have more health"

**What changed:** 3 HP (was 1), with HP pips over it.

| The Island, the bot drafting for itself | Before | After |
| --- | --- | --- |
| Scavengers shot down | 83% | 92% |
| seconds alive | 2.1 | 2.4 |

- Over all its runs the bot still downs about 9 in 10 Scavengers. Each one now costs it three taps and lives about 0.3 s longer, so its lock holds a little longer.
- On the Behemoth Run (36 per 12 runs): 97% shot down before, 83% after; 2.5 s alive before, 2.6 s after.

## 7. The torpedo sub stays under water, out of reach

> "should not be able to be attacked only their torpedoes can ... just stay under water with the periscope showing and a rough shadow of the sub"

**What changed**
- The Torpedo Sub can't be hit or targeted:
  - taps, splash, chains, beams, helpers, Bomber Wing and the War Drum all pass over it;
  - the bot never picks it, because it leaves the "worth shooting" list.
- The Nuke doesn't sink it either. The Nuke also leaves a sub's periscope warning in place, because the sub is under water.
- Its torpedoes are shot down as before.
- It is drawn as a dark hull shadow with a periscope (red glint) and a wake. It fades in, then fades out as it dives away. See `before-sub.jpg` and `after-sub.jpg`.

**Nothing waits on killing it**
- A sub always dives on its own after its last torpedo (`after` s), and the wave ends once it has gone.
- Unit tests check that the sub can't be damaged, fires, then dives.
- The map-lab baseline (Wolf Pack runs included) plays every run to its end.

**Keeping the threat close**
- Before, the bot sank most subs before they fired: 0.36 torpedoes per sub on the Behemoth Run.
- Now every sub fires, so each fires **2** torpedoes (was 3–5), and the Wolf Pack's subs fire **1–2** each (was 2–3).

| Ships sunk by torpedoes per run, the bot drafting for itself | Before | After |
| --- | --- | --- |
| The Island (12 subs a run) | 0 | 0.5 |
| The Behemoth Run, all waves | 1.58 | 2.25 |
| The Behemoth Run, waves 1–10 | 0.25 | 1.58 |

**Behemoth bot report** (24 seeds, no Armory)

| | Before | After |
| --- | --- | --- |
| tough, lost in waves 1–10 | 11.9 | 12.6 |
| normal, mean end wave | 9.1 | 8.9 |
| boss rounds B1–B3, tough | 2.54 / 3.42 / 4.50 | 3.08 / 3.33 / 6.21 |

## Follow-up: the sub's torpedoes, brought back down

After fix 7, The Behemoth Run became too punishing early:
- Torpedo sinks in waves 1–10 went from 0.25 to 1.58 a run.
- The plain gun went from 18.9 to 23.1 ships lost.
- Your Behemoth run lost its first ship to a sub on wave 2.

The sub stays out of reach, as you asked. Three changes bring its threat back, still at log v36:
1. **Slower torpedoes:** they move at 40 px/s (was 75), so there is more time to shoot each one. A fast one is still 2.2× that.
2. **A clearer torpedo:** each torpedo now has a white bow wave off its nose and a pulsing red ring.
3. **No early subs on the Behemoth Run:** no Torpedo Sub before wave 6. One the planner draws earlier stays the drone swarm it would have replaced, so the wave sends the same amount. This applies in the campaign and the lab alike (`SUB_FROM` in `src/v3/data/foes.ts`).

All numbers are with your Armory, the bot drafting for itself, 24 seeds. "Won" means under the normal loss limit. Torpedo sinks are for waves 1–10.

| | Before this follow-up | After | Target |
| --- | --- | --- | --- |
| Behemoth, lost in waves 1–5 | 0.83 | **0.54** | 0.4–0.8 |
| Behemoth, torpedo sinks | 1.50 | **0.33** | about 0.5 or less |
| Behemoth, won | 54% | **50%** | 50–70% |
| Island, lost on wave 3 (the sub's debut) | 0.71 | **0.17** | about 0.3 or less |
| Island, torpedo sinks | 0.63 | 0.08 | |

- The other speeds tried are in `tools/v3/playtest-fixes/results/torpedo-followup.txt`.
  - At 45–55 px/s, torpedo sinks stayed at 0.7–1.1 on the Behemoth Run.
  - At 45 px/s without the wave-6 rule, the Behemoth's waves 1–5 stayed at 0.88.
- The Behemoth's win rate of 50% sits at the bottom of the target range. What holds it down is mostly wave 10's heavies and shells, not torpedoes.
- With 24 seeds, a win rate moves by about ±10%.
- **Wave budgets** still pass (±15%): the furthest wave is the Island's wave 5 at ×0.87 and the Behemoth's wave 7 at ×0.90.
- **Bot reports** (24 seeds, no Armory):

  | | Lost in waves 1–5 (normal) | Mean end wave |
  | --- | --- | --- |
  | Island | 0.83 | 8.3 |
  | Behemoth | 0.79 | 9.0 |

- The map-lab baseline is rewritten (still v36).

## The Needle of Bosk, after it merged

The Needle has armored-drone walls and a Shield Wall boss. It has no helicopters or subs, so only the Shield and the Scavenger apply.

| | The Needle v35 (before) | v36 (after) |
| --- | --- | --- |
| Shield alone at MAX | **#1**, 5.25 | **#5**, 7.50 |
| the bot drafting for itself, lost per run | 8.0 | 8.7 |
| Scavengers shot down / seconds alive | 100% / 2.1 | 100% / 2.7 |

- The Shield also drops to the pack on the Needle. #2 to #8 sit within 7.2–7.7, so it is a tie.
- Files: `tools/v3/playtest-fixes/results/singles-needle-v3{5,6}.txt` and `foes-self-needle-v3{5,6}.txt`.

## Overall, the bot on chapter 2 (ships lost per run, every wave played)

| | Before | After |
| --- | --- | --- |
| Island, the bot drafting for itself | 11.2 | 10.4 |
| Island, plain gun | 15.3 | 12.7 |
| Behemoth, the bot drafting for itself | 10.3 | 8.8 |
| Behemoth, plain gun | 18.9 | 23.1 |

- With a full draft the two maps got a little easier: the Shield and the helicopter got weaker.
- With the plain gun the Behemoth Run got harder: nothing can stop its subs firing now.
- Under the normal loss limit (the bot reports), both maps end about a wave earlier on the Island and a little earlier on the Behemoth Run. That is mostly waves 3 and 8–10.

## Your four runs against the bot's mirror

- **Added to the bot fit:** your four logs, added to `tools/v3/bot-fit/player.json` with `fit.ts --logs`: Island v31; Marrow, Behemoth and Kesh v32.
- **No exact replays:** none of them replays exactly on this build, or on round 9's, because only v36 replays here.
- **The mirrors:** `curve.ts` replays each one as a "mirror": the "you" bot plays your setup, Armory and picks on your seed, 16 times, on three builds. The table shows the v35 build. The v33 and v34 builds are in `tools/v3/bot-fit/results/playtest-2026-11-20-curve-v3{3,4,5}.txt`.

Ships lost each wave, your run against the mirror's mean (v35):

| Map | Who | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | B1 | B2 | B3 | End |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Island | you | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 2 | 1 | 1 | 3 | won |
| | mirror | 0 | .06 | .31 | .13 | 0 | .13 | .81 | .88 | .60 | 1.85 | 1.09 | 1.82 | 1.11 | won 56% |
| Marrow | you | 0 | 0 | 0 | 1 | 1 | 0 | 1 | 3 | | | | | | lost w8 |
| | mirror | 0 | 0 | 0 | .06 | .31 | .06 | .38 | .19 | .44 | .13 | 0 | 0 | .27 | won 94% |
| Behemoth | you | 0 | 1 | 0 | 1 | 3 | 1 | | | | | | | | lost w6 |
| | mirror | 0 | .06 | 0 | .06 | 1.69 | 0 | .19 | .67 | 1.29 | 1.64 | 4.00 | 3.67 | 1.00 | won 0% |
| Kesh | you | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 3 | 0 | 1 | 5 | lost B3 |
| | mirror | 0 | 0 | 0 | 0 | .06 | .06 | .06 | .31 | .25 | 1.13 | .94 | .69 | 1.25 | won 81% |

- **Island:** you matched the mirror in waves 1–10 (4 lost; the mirror lost 4.4) and won.
- **Marrow:** you lost 6 by wave 8. The mirror loses 1.0 in the same waves and almost always wins. Your wave 8 (3 lost) is far above the mirror's 0.19.
- **Behemoth:**
  - Wave 5 is the hard wave for both of you: 3 lost for you, 1.7 for the mirror.
  - You lost by wave 6. The mirror reaches wave 10 about 7 times in 10 and never wins.
- **Kesh:** you held waves 1–9 better than the mirror's mean, then lost 3 at wave 10 and 5 at the last boss round. The mirror loses 1.25 there.
- **Marrow and Kesh in particular:** the bot reads these two maps as much easier than you found them.

## Checks

- `npx tsc --noEmit`: clean.
- `npx vitest run --exclude '.claude/**'`: all pass. New in `tests/v3/playtestFixes.test.ts`: Shield hits, the helicopter, the sub, the Scavenger and the counter. Older tests now follow the new sub, helicopter, Scavenger and counter.
- The map-lab baseline is rewritten at v36 and replays exactly.
- **e2e:**
  - `e2e/v3.mjs`, `v3-map-cards.mjs` and `v3-encounters.mjs` were run on `vite preview`.
  - Two earlier runs of `e2e/v3.mjs` failed one check each: "coves 667×375" and then "sowers 667×375", "a notice is outside the bottom-right corner". The base passes it. The base passes it.
  - First fix: the longer helicopter, sub and Scavenger tips made the first-sight notices taller, so all three are now no longer than before.
  - It still failed on The Coves: the new timing put the Strike Jet's and the Spotter's first-sight notices up together, and two 6-line notices rose above the bottom two thirds.
  - Second fix: on the smallest phones (height 380 px or less), a notice's text is clamped to 4 lines.
  - Now `e2e/v3.mjs` passes all 233 checks, and `v3-map-cards.mjs` and `v3-encounters.mjs` pass.
  - The screenshots e2e overwrote in `docs/design/img` were restored.
- **Tools:**
  - `tools/v3/playtest-fixes/measure.ts`: Shield hits per pickup, plus helicopter, sub and Scavenger numbers.
  - `tools/v3/playtest-fixes/shots.mjs`: the screenshots.
  - `tools/v3/playtest-fixes/pins.py`: moves the log-version pins.

## Questions for you

1. **Answered (round 11): 2 / 3 / 4.** ~~**Shield at 1/2/3 hits:** is a level-1 Shield that breaks on its first hit too fragile? *Recommended: keep 1/2/3.* It is mid-pack now, and 2/3/4 would put it back near the top.~~ Built in log v39; see the table above.
2. **The sub now always fires:** that makes the Behemoth Run's early waves and the Island's wave 3 a little harder, even at 2 torpedoes a sub. *Recommended: keep 2 torpedoes and watch your next Behemoth run.* If it feels harsh, slower torpedoes are the next lever.
3. **The rating screen:** it shows after every wave 1–10 in the campaign and Free Play too, not just map cards. *Recommended: keep it everywhere playtest notes are on.*

---

## Earlier: fixes from the 11-02 and 11-03 playtest logs

Logs reviewed: 8 runs on the player's iPhone (874×402), 11-02 and 11-03. The
player asked for every bug fixed, "especially quit log. I actually beat that
island map after wave 9 and it didn't save and then I play the next map
briefly and that doesn't save either."

## 1. A won run that never arrived, and a run left with no ending

**What the logs showed.**
- **Island (11-03 21:46).** The last upload is the wave 9 snapshot (21:52:44). The win around 21:53 never arrived.
- **Behemoth (started 21:54:00).** It arrived, but several logs that day stopped at a wave clear with no `end`.

**Reproduced in the browser.** The test build serves the game from a `*.vercel.app` host, so uploads run, and `/api/playlog` is intercepted.
- **The win itself.** On the unchanged build, a won Island run uploads fine; tapping Next even sends it a second time.
- **When both sends fail** (a phone between networks), on the unchanged build:
  - the win never arrives: failed logs were only resent at the next app launch;
  - the next run, left mid-wave, arrives as a snapshot with no ending. iOS fires `visibilitychange: hidden` when an app is swiped away, rarely `pagehide`, and only `pagehide` sealed a quit.

That is exactly what the player saw.

**Fixed:**
- **Every successful send** now also resends any log that didn't get through. So does coming back to the app.
- **Leaving the app mid-run** (`hidden`) saves the run sealed as `end: 'quit'`, `left: true`. If the player comes back and plays on, the next save of that id replaces it.

**Verified:**
- **The fixed build.** Same test, with both win sends failing: the win arrives 0.4 s after the next run's save, and that run arrives as `quit`.
- **In the browser suite.** `e2e/v3.mjs` now checks both.

## 2. The bomber's turn ("Plane turned for the bomber was not smooth")

A bomber flies beside a bending lane, 70 px off its edge. Its position was
stepped along the lane's centre at a fixed rate, but an offset path round a
bend is longer or shorter than the lane, and it doubles back on the inside of
a sharp corner. Measured over 6 seeds per map:

| Map | Plane | Before | After |
|---|---|---|---|
| Kesh Hook | bomber | 193–1,042 px/s, turning up to 7.05 rad/s | 193 px/s, ≤0.77 rad/s, within 9 px of its route |
| Sharra Delta | bomber | jumps of 4,765 px/s, up to 13.7 rad/s | 193 px/s, ≤0.59 rad/s, within 20 px |
| Sharra Delta | strafer | up to 6.56 rad/s | ≤1.24 rad/s |

**Fixed:**
- **Flight path.** An aircraft flies a flight path (`flightAt` in `sim/lanes.ts`): the offset path with the doubled-back stretch dropped and its corners rounded. It is cached per lane and offset, and kept in the lane's own distance, so the warning line and the strafer's gun line read the same path.
- **Speed and turning.** The plane flies at its own speed toward a point 120 px ahead on that path, turning at most 2.4 rad/s (`PLANE.look`, `PLANE.turnRate`).

**Verified:** a new test in `tests/v3/routes.test.ts` covers every map. Planes keep their speed (±5%), turn ≤2.4 rad/s and stay within 40 px of their route.

## 3. The radar tower ("Not really sure what that radar tower is even doing")

It was explained in a wave 1 notice on Lee of Marrow, up for 2.6 s among
"WAVE 1", the controls tip and the first threat's notice. The player asked on
wave 5.

**Fixed:** it is explained the first time the tower locks on to a threat, when its lock boxes show what it does, and for 6 s. The text: "Threats in its sweep get a lock box: your shots at them fly faster. Missiles will go for it." Once per device, as other first-time explanations are.

**Verified:** in the browser on Lee of Marrow, it showed 7.1 s into wave 2, when the tower first locked on.

## 4. Sinkings filed under the wrong volley

**What the logs showed.** A run lost to strafers filed its last two sinkings under an empty missile volley.

**Cause.** The loss that ends a run closes every open volley on the same frame, before the loss is filed.

**Fixed:** a sinking goes to the volley open at the start of that frame that sent its killer. A child counts with its parent: a bomblet with its cluster, a mini-drone with its mothership, a missile with its bomber.

**Verified:** 40 lossy runs on 10 maps. Volleys with losses but no threats went from 48 to 0. The volleys still empty are raids announced on the frame the run was lost, which genuinely sent nothing. A new test checks this.

## 5. Checked and not a bug: no taps after a note (Kesh, 11-02)

The log has no taps from wave 7 to the end. The last tap was at 30.8 s into
wave 7, 8 s before the note (39.2 s), so tapping had stopped before the note.

In the browser, a note from the pause menu, then Resume, at 2× speed: 3 of 3
taps fired.

## Log v69: the sim bot did not hold the Lance or swipe the Laser (Battery, v65 sim run)

**What the player said (the Watch run, "sim", lost on Battery wave 5 with a Charge Lance at level 3 and a Laser Cutter at level 1):** wave 3, "the bot does not use the lance properly, it needs to hold down to charge a bigger hit"; the review, "the bot does not use the laser weapon, it needs that".

**Cause.** The headless sweep bot (`sim/bot.ts`) already played the Lance and the Cutter, but the "you" persona the sim and Watch mode use (`sim/mimic.ts`) only ever tapped: a loaded Lance was a plain shot, a loaded Cutter a tap. Its `BotIO` had no press, move or release.

**Fixed.** `BotIO` gets `press` / `move` / `release` (the Recorder's, so the log carries them as `d` / `v` / `r` and replays exactly); a persona with `gestures` (the "you" persona and what it spreads to: 0.9; Novice 0) plays a held gesture weapon as a person does. The Lance: pressed on the toughest threat in the sky (else the line that holds three or more, else the urgent one) with time enough to charge, the finger following it, let go a beat after the charge it wanted shows (the full lance when the target can wait and little else is coming, the half when not; level 2-3 charge 1.33 times as fast), while the other thumb keeps tapping at the rest. The Cutter: a swipe through the urgent threat along the line that crosses the most others, aimed a little off as the thumb is. The older fits (`you-v1`, `you-p2`, `you-r12`) have no `gestures` and tap as they did. `BOT_REV` 4.

**Verified.** Battery card, the kit of the lost run held from the start (Charge Lance 3, Laser Cutter 1), the latest Armory, 48 seeds, the same seeds: taps only **0 of 48 won** (lost waves 4-9, 6.0 ships a run), with gestures **15 of 48 won** (mean wave 11.1; 105 presses and 403 shots a run against 167 shots). `tools/v3/bot-lance/kit.ts`; `tests/v3/botGestures.test.ts`.

## Log v74: the Dreadnought counts shots and sinks; the Test Lab's Done (2026-11-27)

**What the player said.** The Dreadnought (Watch run, won, boss 4, "bit-easy"): "The Dreadnought was a bit too easy, I think we should make it the same as the Oil rigs, where it needs x amount of ammo to take it out. Turrets are a bit too easy to kill as well. Also can you make an animation of the ship sinking so it is more satisfying for the player." The Test Lab: "The test lab to make me check 'done' when I finish the run or when I am in the pause menu. When I abandon the map it shows it as complete in the test lab."

**Dreadnought.** Hull and turrets count shots as the Rig Field's rigs (`SHOT_RIGS`); turrets 5 shots (4), firing slower; boss rounds re-tuned to climb. Bot, usual Armory, 96 seeds from 900: wins 59% (72% on this build before), boss rounds 0.95 / 1.13 / 2.21. A sunk battleship leaves a 3.4 s wreck (`ui/sinking.ts`): list, fire and smoke, breaks in two, slips under with a splash, foam and bubbles. Details and the sweep: `v3-ch3-dreadnought.md`.

**Test Lab bug.** Cause: Ready to test ticked a card "Played" for any run that ended, `quit` included (`readyPlayed`), and remembered the tick for good. Now a card is `new`, `played` (a run ended, none checked Done: "Played, not done", gold flag) or `done` (Done checked, or a verdict saved; `readyState`). The check is stored in the Test Lab's progress (`LabProgress.done`, by card, with the log version) and on the run's log (`labDone`), beside the verdicts; the All maps grid counts a done card as tested. A "Done testing this map" key (44 px) is on the pause menu of a Test Lab run and on the run's end screen (verdict sheet); it checks the map and goes back to the list, with no verdict needed. A played card also has a check key to mark it done from the list. Tests: `tests/v3/readyToTest.test.ts` (a quit log is played, not done; the Done mark and a verdict make it done; the mark survives save and load).

**Not done.** The existing pause-menu "Done" (opens the rating sheet) is unchanged, so the pause menu has both "Done" (rate) and "Done testing this map" (check off).
## Log v76: trucks that overlap, and call-outs over launchers (The Coves, Watch run)

**What the player said:**

> "Trucks should not overlap each other as well, the rocket truck and ballistic missile truck were just on top of each other. We should audit all maps too to make sure those overlaps do not happen. When that does happen I say one way to solve that is to just have the other truck come in from a different way."
>
> "Also with the notification make sure they do not go in a place that is on top of enemy launchers so it isn't hidden."

(The enemy boats on the cargo ships is the Coves boats build, log 72: not touched here.)

**The audit.** `tools/v3/overlap-audit/audit.ts` plays every map (its Test Lab card on the production setup, the "you" bot, the player's Armory, seeds 900-907, as the bot report does) and every sim step compares the drawn bodies of every ground launcher: pop-up, runner, parade and Rocket Trucks as the oriented 51 x 26 rectangles they are drawn as (scale 1.3, Rocket Truck 1.25), and, in a second column, trucks against fixed launchers (shore pads 28 x 23, siege guns). An overlap counts from 4 px of sinking in, and "sustained" is more than 0.5 s. `tools/v3/overlap-audit/cards.mjs` does the notification half in a browser (874 x 402 @2x, wave 6 watched at 3x, 70 samples a map): the call-out cards laid over every shore pad, rig, cove, truck and siege gun.

What it found before the fix:

- Two trucks on the same road, or a runner and a pop-up at a crossing, sinking into each other: kesh, marrow, harbor, battery, crossing, tide, needle, strait, saltgate and more.
- The Rocket Convoy (Gauntlet, the Breakout on Harbor Mouth): the column stands on one road, and each truck, finished, reverses *through* the ones behind it (24 sustained overlaps on the Gauntlet's 8 runs, up to 10 s each).
- A runner that caught up with the runner ahead, which stops to fire, drove into it and stayed there.
- Call-outs: the corner stack sat over a silo, rig or cove in 12 of 20 maps (the callouts doc had listed six "that has a base" there), in 50-95% of the samples.

**Fix, in the sim (`sim/trucks.ts`, `sim/overlap.ts`).** Seeded and with no new dice:

1. A truck is not put on a road whose start is taken (`startClear`). A wave's pop-up tries the map's other roads first, in the road list's order ("come in from a different way"), and a truck with no free road waits at the start, off screen, 0.25 s at a time.
2. A truck that drives (`driveStep`, a pop-up, a runner or a Rocket Truck, driving in or reversing out) never moves into another truck's body (6 px of air). It tries its road's centre, the lane it is in, then a lane one truck-width to either side that is land and on screen, in that order, and slides across at 90 px/s; with no clear lane it waits, at most 10 s (then it goes on rather than stall a wave). A truck already sunk into a younger one (it came on behind) is not held by it. So the Convoy's finished truck backs out in the lane beside the column, and a runner stops behind a runner at its stop.
3. Parade trucks are not moved (they never stop and are a column by design) but are obstacles to the rest.

`LANES.on = false` plays the game as before (the audit's `--off`, and the test).

**Fix, in the screen (`ui/alerts.ts`, `Alerts.dodge`).** Every frame the call-out cards are tested against the launchers' boxes (shore pads, rigs and coves, ground trucks, siege guns, surfaced subs, the carrier). A stack over one rises in 8 px steps to the nearest place that is clear, or goes to the field's other corner (costing as much as a 120 px rise) if the whole right edge is taken; a stack clear where it stands stays, and goes back down to the corner once that has been clear for a second; where no place is clear for two cards (the smallest phone, a Delta) it shows one at a time. The aircraft warnings' "STRAFING RUN" / "BOMBER" labels step aside from launchers the same way (`labelSpot`). Screenshots (874 x 402 @2x), the stack in the bottom-right corner before and after: `img/overlap/coves-before.png` and `coves-after.png` (a silo hidden behind AIR STRIKE INBOUND, then in the clear), `harbor-before.png` and `harbor-after.png` (two silos under WAVE 6 and BARRAGE INBOUND, then clear).

**Result: the audit, 8 runs a map** (seeds 900-907; "on a shore pad" is a truck's body 10 px or more into a pad for more than 0.5 s, not changed: see below):

| Map | Trucks seen (8 runs) | Truck-on-truck overlaps before: count, seconds, deepest px, runs hit | After | Truck on a shore pad (after) | Cards over a launcher before | After |
| --- | --- | --- | --- | --- | --- | --- |
| strait | 122 | 3, 5.4 s, 47 px, 3/8 | 0 | 0 | 0/70 | 0/70 |
| kesh | 236 | 16, 31.3 s, 53 px, 6/8 | 0 | 74 | 45/70 | 4/70 |
| marrow | 238 | 12, 21.6 s, 36 px, 7/8 | 0 | 0 | 0/70 | 0/70 |
| gauntlet | 202 | 24, 66.7 s, 34 px, 3/8 | 0 | 0 | 55/70 | 1/70 |
| harbor | 301 | 27, 45.1 s, 49 px, 7/8 | 0 | 3 | 66/70 | 1/70 |
| island | 115 | 0, 0.0 s, 0 px, 0/8 | 0 | 0 | 0/70 | 0/70 |
| behemoth | 173 | 0, 0.0 s, 0 px, 0/8 | 0 | 0 | 64/70 | 0/70 |
| needle | 68 | 4, 3.3 s, 34 px, 4/8 | 0 | 18 | 33/70 | 4/70 |
| archipelago | 145 | 0, 0.0 s, 0 px, 0/8 | 0 | 0 | 0/70 | 1/70 |
| saltgate | 409 | 4, 3.5 s, 40 px, 3/8 | 0 | 1 | 0/70 | 0/70 |
| battery | 223 | 7, 4.9 s, 45 px, 4/8 | 0 | 3 | 0/70 | 0/70 |
| sowers | 157 | 1, 1.0 s, 34 px, 1/8 | 0 | 0 | 61/70 | 0/70 |
| rigs | 116 | 2, 1.7 s, 45 px, 2/8 | 0 | 0 | 0/70 | 0/70 |
| lantern | 180 | 0, 0.0 s, 0 px, 0/8 | 0 | 2 | 63/70 | 0/70 |
| dreadnought | 95 | 0, 0.0 s, 0 px, 0/8 | 0 | 0 | 0/70 | 0/70 |
| coves | 110 | 0, 0.0 s, 0 px, 0/8 | 0 | 0 | 62/70 | 0/70 |
| delta | 312 | 3, 11.2 s, 43 px, 3/8 | 0 | 39 | 67/70 | 2/70 |
| crossing | 189 | 6, 26.2 s, 50 px, 3/8 | 0 | 1 | 35/70 | 0/70 |
| tide | 128 | 3, 9.9 s, 44 px, 3/8 | 0 | 0 | 0/70 | 0/70 |
| citadel | 197 | 2, 3.8 s, 34 px, 2/8 | 0 | 0 | 0/70 | 0/70 |

**Win rates**, the "you" bot, the usual Armory (the player's), 96 seeds from 900, every map, before (log v71) and after:

| Map | Win before | Win after | Change (pts) | Ships lost a run, before to after |
| --- | --- | --- | --- | --- |
| strait | 44.8% | 45.8% | +1.0 | 7.04 -> 6.93 |
| gauntlet | 43.8% | 41.7% | -2.1 | 5.77 -> 5.67 |
| island | 52.1% | 51.0% | -1.0 | 6.54 -> 6.60 |
| archipelago | 51.0% | 47.9% | -3.1 | 6.11 -> 6.21 |
| harbor | 31.2% | 24.0% | -7.3 | 6.50 -> 6.59 |
| kesh | 40.6% | 37.5% | -3.1 | 7.10 -> 7.06 |
| marrow | 90.6% | 91.7% | +1.0 | 4.24 -> 4.26 |
| behemoth | 65.6% | 60.4% | -5.2 | 5.24 -> 5.66 |
| needle | 64.6% | 61.5% | -3.1 | 6.40 -> 6.32 |
| saltgate | 80.2% | 78.1% | -2.1 | 4.79 -> 4.59 |
| battery | 68.8% | 66.7% | -2.1 | 5.46 -> 5.66 |
| sowers | 57.3% | 57.3% | +0.0 | 6.55 -> 6.56 |
| rigs | 62.5% | 58.3% | -4.2 | 6.41 -> 6.54 |
| lantern | 69.8% | 75.0% | +5.2 | 5.56 -> 5.58 |
| dreadnought | 71.9% | 69.8% | -2.1 | 5.80 -> 5.94 |
| coves | 61.5% | 65.6% | +4.2 | 6.53 -> 6.47 |
| delta | 53.1% | 52.1% | -1.0 | 7.26 -> 7.50 |
| crossing | 55.2% | 57.3% | +2.1 | 6.36 -> 6.33 |
| tide | 63.5% | 63.5% | +0.0 | 5.51 -> 5.47 |
| citadel | 68.8% | 69.8% | +1.0 | 6.44 -> 6.36 |

96 seeds move a rate by about 5 points either way: the same build's seeds 900-995 and 1000-1095 differ by up to 10 on one map. So the eight maps that moved most were played again over 192 seeds each (900-1095):

| Map | Before, 192 seeds | After, 192 seeds | Change |
| --- | --- | --- | --- |
| harbor | 27.6% | 24.5% | -3.1 |
| behemoth | 65.6% | 62.0% | -3.6 |
| rigs | 62.5% | 61.5% | -1.0 |
| archipelago | 52.1% | 51.0% | -1.0 |
| kesh | 41.7% | 39.6% | -2.1 |
| coves | 63.5% | 63.0% | -0.5 |
| lantern | 64.6% | 64.1% | -0.5 |
| strait | 43.2% | 43.2% | +0.0 |

The ships lost a run, which is steadier, moved 0.4 at the most (behemoth 5.24 to 5.66). The maps outside 50-70% (strait, gauntlet, kesh, harbor, marrow, saltgate) were outside it before: not changed here.

**Not done.** (1) Trucks over fixed pads: the Sharra Delta's two islet pop-up roads start at the silo (the truck comes out of it) and its Rocket Trucks stand on it, and runners graze the pads' corners on a few maps (10 px or so): left as drawn. Three siege-gun spots on Battery Point and Lantern Light sit on a runner road. (2) The Coves bot runs show no truck pile-up in 8 seeds (the player's was a hand-held Watch run); the rule is general, and Coves is in the test. (3) The call-out stack still shares the screen with the ships: it is clear of launchers and the carrier, not of the lanes. In 4 to 5% of samples on kesh, needle and delta a card is over a launcher for a few frames while it moves off one that has just come under it.

**Numbering and merge.** Built as log 73; log 74 (the Dreadnought) merged first, so it shipped as 75 and, once the Coves (75) merged too, ships as 76. The tables above are this build against the base at 71; after the merge the Dreadnought card's bot win rate is 57% (96 seeds from 900; its own note says 59%).

**Tests.** `tests/v3/overlap.test.ts`: the body geometry; the card placement; every map's bot run (and the seeds that piled up most) with no sustained truck-on-truck overlap; with `LANES.on` off five maps' runs do pile up (it fails without the fix). `e2e/v3.mjs`'s call-out check follows the stack to where it rises and adds "no card over a launcher in more than 10% of samples". `tests/v3/fixtures/map-lab` rewritten with `--write`: every baseline run differs now (the log version, and trucks that wait or take another lane change the whole run from there), and each replays to itself exactly with telemetry on and off.

## Log v78: the old pause-menu Done is "Rate this run" (2026-11-29)

The Test Lab's pause menu had two Done buttons (log v74): the old one, which opens the rating sheet, and "Done testing this map", which checks the map done with no verdict. The player's call: rename the old one. It is **Rate this run** now, on the pause menu and on the draft between a full run's waves (`labDoneButton`, 44 px as before; the hook `data-lab-done` and the gold "ready" state are unchanged). The verdict sheet's subtitle for a run stopped early no longer says "stopped with Done" (it says "stopped early", as does the Test Lab page's end column). "Done testing this map" is as it was. The e2e pause-menu check reads the new label.

## Log v80: the Delta's boss is a bridge (2026-11-29; built as log 77, numbered 80 once 78 and 79 had merged)

**What the player said.** On the Delta's boss options (a bridge only the Lance can cut; a flood; a gunship; the Long Gauntlet as the Cutter's moment) they picked the bridge: *"A bridge only the Lance can cut"*, with the note *"Why is Lance the only one that can attack it? What if a player goes in without one? Should be any [weapon]."*

**Built.** The Sharra Bridge, in place of the Long Gauntlet (`docs/design/v3-ch4-delta.md`, "The boss: the Sharra Bridge"). A stone bridge rolls out across the whole delta at x 400 and each boss round drops spans across the river, one more a round (the middle leg, then the south, then the north: 1 / 2 / 3). A hull waits 56 px short of a standing span (the lock gate's stop), and the bridge's guards send drones off its abutments at the ships held there until it falls; a span still standing at the round's end is lifted. A span takes 6 shots and counts shots as the rigs do (any weapon's shot is 1, an area weapon once a step), except that a charged Charge Lance counts what it carries (a half charge 3, a full lance 6), so **any weapon cuts it and one full Lance cuts the whole span**. A weapon dropped while a span stands is the Lance for a player who carries one, and the span says `LANCE: ONE SHOT` under its count when the Lance is held. New Threat kind `span` (a structure), `sim/bridge.ts`, `ui/bridge.ts` (the bridge rolling out, the span dropping on chains, cracking and splitting in two when cut), `BRIDGE` in `data/config.ts`, `MAP_BOSS.delta.rounds[].bridge`. The bot (`BOT_REV` 5) holds a full lance on a span with ships waiting at it.

**Numbers.** The "you" bot, the usual Armory, 96 seeds from 900: wins 55% (52% before), waves 1-10 lost 3.80, boss rounds 0.58 / 1.12 / 2.35 ships (1.27 / 1.62 / 1.76 before: round 1 the easiest, a climb). A kit with **no Lance** (never offered one in a draft): wins 53% (51 of 96; 67% of the 76 runs that reach the boss), boss 0.60 / 1.13 / 2.31. The Lance held from the start: 61%, boss 0.56 / 1.18 / 2.13. One weapon loaded as a span lands (boss rounds from wave 11, the convoy brought up, 96 runs, 576 spans): the Lance cuts a span in 2.8 s with 5.6 shots fired, Thermobaric 4.6 s / 9.3, Scattergun 5.9 / 12.8, the plain gun 6.8 / 12.4, Seeker 8.0 / 12.7 (91% of spans cut before the round runs out). The numbers I picked: a span 6 shots (one full lance), spans 1 / 2 / 3, the guards' 2 drones a span a volley, 3 / 4 / 4 volleys from 10 / 9.5 / 8 s, the first volley 4.5 / 4 / 2.5 s after a span starts to drop.

**Tests.** `tests/v3/bridge.test.ts` (where the spans lie; the shot rule, a Lance counting 3 and 6; one held Lance cutting a span in one shot while taps need a shot each; the held ships; the guards' drones and none from a cut span; the lift at the round's end; a kit with no Lance, Seeker + Scattergun + Thermobaric, wins the boss), `tests/v3/encounters.test.ts` (the Delta's boss rounds), `e2e/v3-delta-bridge.mjs` (in the browser: the bridge rolls out, a span drops across the middle leg, the hulls wait at it, a tap is one shot, six cut it, the ships sail on, the guards launch, an unshot span is lifted, one held Lance cuts a span in one shot).

## Log v81: shells stay on a supersonic, and an empty tap takes the pickup (2026-12-02)

**What the player said** (The Strait, iPhone, build 2026-11-29T17:08, log v80). Run A, `v3-20261202013418-62506`, a pause note at step 8474 (wave 5): *"One the super sonic missile was causing a weird glitch the normal shells would fire wildly off course if the missile was for sure going to hit thecargo ship. Als not sure if thus is a glitch but it seemed tk be when I was tapping the water and had no ammo that I could not pickup my power up so just check that out"* (typos kept). Run B, `v3-20261202040648-68018`, a pause note at step 11021 (wave 6): *"It just did the weird supersonic missile thing."* A third run, `v3-20261202011611-62505`, had 68 dry taps and no notes.

**The supersonic (run B, step 10815).** A tap at a supersonic that is lifting off 0.77 s after launch fires a shell from the gun, 650 px from the ship the missile is flying at. A shell is led where the missile will be when it arrives: its position plus its current velocity times the flight time (`updateInterceptors`, two passes). The supersonic's velocity climbs from 0.2 to 1.0 of 430 px/s over its lift-off and it lands on its ship in about 1.6 s, well before the shell is there, so that straight-line lead ran on past the ship. Replayed: the missile's last position was (1453, 393), on its ship at y about 400, and both shells were aimed at (1429, 523) and (1419, 576), 125 to 175 px past the hull on open water, still moving further out each step. When the missile landed, a shell kept flying to its last aim point (a shell whose target is gone does that), so the player saw shells go off to the side of a ship that had just been hit. Nothing was wrong with the 0.4 s rail, the 1.1 s warning or retargeting (a shell does not retarget); the lead did it. Run A had no supersonic before step 12726 (its first, wave 6), so the wave 5 note was about one from an earlier game; I could not tie it to A's replay.

**Fix.** `predictShot` (game.ts): a shell is led at a supersonic no further than the point the missile steers for (`leadPoint`, the ship's place ahead), where it lands. Same shells and speeds otherwise; other munitions are led as before (a drone, a guided missile or a heavy has the same flaw in less degree: slower, and they turn in; left alone, not reported).

**The empty tap (run A).** Replayed, steps 8343, 8387 and 8397: a weapon pickup (Overdrive) sat 50 to 65 px from the finger with the rack at 0 and a drone 29 to 43 px from it. `tapResult` takes the pickup only when no threat is nearer the finger (`pd <= td`), so the drone won and the tap was a dry click, three times, and the pickup stayed. The tap radius (104) is not the problem; the rule is: a tap on a pickup is not a shot, but it was a shot at the drone that could never fire.

**Fix.** `tapShoots` (game.ts): a tap that cannot fire (empty rack and no Overdrive, or only the Laser Cutter loaded) takes a pickup in reach whatever is nearer. With ammo the nearer one still wins, as before (a tap on a drone beside a pickup is a shot). The Grapnel's press (a hook that would be a dry click) leaves the pickup to the tap that follows it.

**Tests.** `tests/v3/tapBugs.test.ts`: a supersonic's shell is aimed no further than 40 px beyond its ship (it was 340 px with a slow shell standing in for the long range); an empty rack takes a pickup in reach over a nearer drone; with ammo the nearer drone is still a shot.

**Logs.** `LOG_VERSION` 81, `LOG_REPLAYS` `[81]`: a log that tapped at a supersonic about to land, or tapped dry with a pickup in reach and a threat nearer, plays differently now, and a supersonic comes from wave 6 on every map. Both reported logs differ (A stops at step 8295 in wave 4 as its taps now take the pickup; B ends on the same score with one shell more). 78 to 80 leave the list (their saves cannot be continued).

## Log v82: The Strait's waves 9 and 10 eased for a new player (2026-12-02)

**What the player said.** A pause note in wave 9 of a hand-played campaign run on The Strait (`v3-20261202040648-68018`, step 23083, wave 9, 4 ships lost so far, Thermobaric / Frigate / Air Strike, Damage Control 2 and Long Loads 3): *"Hard for a new player might need to tone down wave 9 and 10 as i don't want a new player to quite too early."* The three hand-played Strait runs of the campaign (log v80): wave 9 rated 5 for difficulty every time (fun 4 to 5), two runs lost on wave 10 (6 ships each), the third won with 7 lost. Fun, not difficulty, is why this is a tone-down and not a rebuild: the climb stays.

**Built.** Two encounters of `STRAIT_R4` (`src/v3/data/encounters.ts`), waves 1-8 and the Afterburner Rush untouched: wave 9, Ambush ahead, sends its two guided missiles one at a time (the second late in the wave) and takes a little more of the wave's own fire; wave 10, Final approach, sends one guided missile and one shell fewer and swaps part of its east swarm for a small west one (budget ×0.89, floor ×0.85). Detail and why: `docs/design/v3-p4-strait.md`, "Log 82". The Test Lab's map notes carry the entry (`MAP_HISTORY.strait`) and the Ready-to-test line for The Strait says what to watch.

**Numbers** (re-measured on the base with log 81 merged). The "you" bot, 96 seeds from 900, ships lost on waves 9 / 10 (before -> after): no Armory, the campaign's pool 1.63 / 1.34 -> 1.12 / 1.10 (-31% / -18%); the usual Armory on the card's pool 1.03 / 1.16 -> 0.62 / 0.74 (-40% / -36%); on the campaign's pool 0.88 / 0.98 -> 0.63 / 0.75 (-28% / -23%), wins 52% -> 56%, runs that end on wave 9 or 10 15% -> 8% (no Armory 49% -> 41%, card pool 24% -> 14%). The map report's checks (Armory player): budget, stretches, warning time pass; `w-cliff` flags wave 8 (0.41 -> 0.82) as before; the tough curve is 0.41 / 0.82 / 0.64 / 0.77 / boss 1.08 / 1.57 / 3.02. Ammo: about a quarter of waves 9 and 10's losses for a no-Armory bot is ammo (a refilled rack takes 1.44 / 1.50 to 1.02 / 1.17), three quarters is the threats. Nothing was changed for the ammo.

**Replays.** `LOG_VERSION` 82; `LOG_REPLAYS` `[81, 82]`. Log 81 (the tap fixes) had dropped 78-80; a v81 log replays unchanged here unless it is a Strait log (card or campaign) that reaches wave 9, which no longer replays to the same game, so 81 stays. The map-lab baseline (`npm run v3:map-lab -- baseline`) differs on all 12 runs by the log version and each log's hash only (the baseline plays the old waves, with no encounters): the state, the steps and the telemetry hashes of the Strait's, the Gauntlet's and Harbor's runs are the same. It was rewritten with `--write`. Pins moved with `python3 tools/v3/playtest-fixes/pins.py 81 82`; the scorecard test's version line and the v3-watch pin follow.

## Log v83: The Strait's wave 8 smoothed into wave 7 (2026-12-02)

**The question.** After log 82 the map report still flagged wave 8 (`w-cliff`, 0.41 -> 0.82). The player was asked: "The Strait's wave 8 is a spike: wave 7 loses 0.4 ships, wave 8 loses 0.8, and wave 9 now sits just under it. Smooth it? Moving a little of wave 8 into wave 7 would make waves 7 to 10 climb steadily." and answered "Yes, smooth waves 7 and 8 in a small separate change (recommended)".

**Built.** Two encounters of `STRAIT_R4` (`src/v3/data/encounters.ts`): wave 7, Down the lane, gets the far-east sub's salvo of three shells late in the wave (call-out "A strafer, two missiles and a sub"); wave 8, Sweep east, sends two shells from the middle silo (was three) and two from the sub (was three). Waves 1-6, 9, 10 and the boss rounds are as they were. Detail, the options tried and what is still not smooth: `docs/design/v3-p4-strait.md`, "Log 83". The Test Lab's map notes carry the entry (`MAP_HISTORY.strait`) and the Ready-to-test line says what to watch.

**Numbers.** The "you" bot, 96 seeds from 900, ships lost on waves 7 / 8 / 9 / 10 (before -> after): no Armory, the campaign's pool 1.30 / 1.10 / 1.12 / 1.10 -> 1.30 / 0.98 / 0.95 / 1.24; the usual Armory on the card's pool 0.41 / 0.82 / 0.62 / 0.74 -> 0.47 / 0.61 / 0.60 / 0.82; on the campaign's pool 0.48 / 0.68 / 0.63 / 0.75 -> 0.58 / 0.56 / 0.56 / 0.72, wins 56% -> 57%. Ships lost over waves 7-10 a run (every run): 3.82 -> 3.72, 2.53 -> 2.48, 2.50 -> 2.40. The map report's `w-cliff` clears (biggest step w10 +0.25, no wave doubles), the threshold untouched.

**Replays.** `LOG_VERSION` 83; `LOG_REPLAYS` `[81, 82, 83]`: a Strait log of 81 or 82 that reaches wave 7 no longer replays to the same game; every other log of 81 and 82 does. The map-lab baseline differs on all 12 runs by the log version and each log's hash only; rewritten with `--write`. Pins moved with `python3 tools/v3/playtest-fixes/pins.py 82 83`; the scorecard test's version line, the rollout test's replay list and the v3-watch pin follow. `tests/v3/overlap.test.ts`: the Strait's "piles up on the old lanes" run uses seed 909 (900 no longer piles up with wave 7 changed).

## Log v84: Flak Cannon nerfed (2026-12-04)

**The note** (the player, a won Kesh run paused on wave 4, Flak L3 + Boomerang L3 + Overdrive L3, no ship lost through wave 7): "the flak weapon does a little bit too much damage. We should have it be like a cloud of damage like it is but it shouldn't be one hit like per second ... it should be like either half or quarter of that because you could just park it on top like one shot and it would just really shut down the lane."

**The numbers before.** `AB.flak` (`src/v3/data/abilities.ts`): a cloud of radius 95 / 115 / 135 for 1.5 / 2 / 4 s hits every threat inside it for 1 every 0.35 s (2.9 hits a second, the first the moment the shell bursts). A L3 cloud parked on a lane gave about 11 hits to anything that stayed in it.

**Built.** `AB.flak.tick` 0.35 -> 0.7: half the damage rate, the cloud kept (same radius, life, first hit on the burst, pickup, level text now "1 hit every 0.7 s"). A L3 cloud is now 6 hits, L2 3, L1 2. Quarter (1.4 s) was measured too: it cost the Flak kit more than the note asked (Strait kit 42%, default 38% at 24 seeds) and a parked L1 cloud would hit only twice, so the cloud stops reading as a cloud. Open: if half still shuts a lane, 0.9 to 1.0 is the next step.

**Numbers.** Bot, 96 seeds from 900, `--armory=player`, wins before -> after. Default kit: Strait 46 -> 46, Kesh 32 -> 32, Marrow 91 -> 89, Gauntlet 39 -> 42, Harbor 23 -> 22 (all within noise; no map moves further from the band). Kit Flak + Boomerang + Overdrive: Strait 51 -> 44, Kesh 35 -> 38, Marrow 92 -> 92, Gauntlet 43 -> 41, Harbor 29 -> 28. Weapon sweep (`tools/v3/weapon-ideas/phase1-sweep.mts`, average bot, level 3, 10 seeds a map, Resupply at every draft), clear rate: Flak 45% -> 42% (lost 4.31 -> 4.53), still above Railgun 41%, Lance 26% and Boomerang 26%, below Scattergun 52% and Cutter 61%: a mid-table pick, not the worst. The bot does not park clouds on a lane the way the player did, so it sees the nerf as a small loss.

**Replays.** `LOG_VERSION` 84; `LOG_REPLAYS` `[81, 82, 83, 84]`: a log that fires a Flak shell no longer replays to the same game; a log that never holds Flak does. The map-lab baseline differs on all 12 runs by the log version and each log's hash only; rewritten with `--write`. Pins moved with `tools/v3/playtest-fixes/pins.py 83 84`.
## Log v86: napalm burns the ground, torpedoes hit the carrier (2026-12-04)

**What the player said** (first full campaign playthrough). Lee of Marrow, wave 10: "for the aircraft attack or weapon pick up the Napal from the level three destroy missiles and drone like flying projectiles. It should only hurt like vehicles like things on the ground or like submarine." The Island, wave 3: "The attack submarine shot the torpedoes and they did not hit my carrier. They just overlapped and crossed over it. They should explode it", and "also make sure those attack submarines are aware where the carrier is and aiming for it though aiming around it if they need".

**Napalm.** Carpet Strike (Air Strike level 3) leaves a burning row (`fields`, kind `burn`) that hit every released threat in it each tick. Now `updateFields` skips a `burn` field's hit unless the threat is in `NAPALM_BURNS` (`game.ts`): mine, fast boat, rocket truck, siege battery, repair ship, lure beacon, torpedo sub, and the structures (rig, generator, citadel, dreadnought, turret, span). Missiles, drones, children, helicopters, jets and torpedoes are left alone. The jet's own guns, flak clouds and Sunspear's line are unchanged.

**Torpedoes.** The cause: a torpedo's hit test (`foes.ts`, case `torpedo`) looked at `g.ships` only, so the carrier (its own ellipse, `onCarrier`) was never touched: a torpedo aimed down a heading, or at a ship behind the carrier, ran across it. Now the same step tests `onCarrier(..., FOE.torpedoSub.carrierPad)` first and, on a hit, bursts and calls `damageCarrier` for `THREATS.torpedo.damage` (3 of 12), with the splash and cue of a hull hit. Shield, Armor Plating and Aegis treat it like any other hit on the carrier (`damageCarrier`).

**Aim.** `torpedoTargets` (`foes.ts`) now returns marks, not ships: the ships it did, plus the carrier when there is water to it. The carrier does not move, so there is no lead. If the straight run is land (`torpedoWet` fails), `torpedoRoute` looks for the shortest one-corner route on a 100 px grid with open water on both legs, and the torpedo carries the corner (`FoeData.wx/wy`): it runs to it, turns, and runs on (`wetReach` is re-measured from the corner); the dashed warning line bends through it. A sub within `FOE.torpedoSub.carrierReach` (700 px) of the carrier sends its last torpedo at it, if none has gone for it yet; otherwise the carrier is one more mark in the "least fired at, nearest" rule. The Wolf Pack's spread counts it as a mark too (direct lines only). `waterSpot` (maps with no sub spots: the Delta) no longer puts a sub on top of the carrier.

**Tests.** `tests/v3/napalmTorpedo.test.ts`: napalm leaves eight flying kinds alone and burns a mine and a speedboat; a torpedo run over the carrier explodes on it for 3; a sub with no ships fires at the carrier and lands; a headland between sub and carrier gets a corner route; a torpedo with a corner runs to it and hits the carrier. Updated: the Carpet Strike test in `v3.test.ts` (a mine on the row burns, a drone does not), and two Torpedo Sub tests in `enemiesRound8.test.ts` (the carrier is an allowed target; the Delta, with no sub spots, need not fire).

**Numbers.** "You" bot, usual Armory, 24 seeds from 900, wins before -> after: Strait 54% -> 54%, Kesh 29% -> 33%, Marrow 96% -> 96% (the Airstrike kit 100% -> 100%), Gauntlet 33% -> 33%, Harbor 33% -> 38%. Torpedo subs are on Island, Behemoth and Battery only (none on the chapter 1 cards): Island 63% -> 50% at 24 seeds, 53% -> 51% at 72; Behemoth 58% -> 71% at 24 seeds, 56% -> 64% at 72. Within noise, so no retune. In campaign runs (8 seeds) Island sent 25 subs and 5 torpedoes at the carrier, one of which hit (3 hp): the bot shoots the rest.

**Replays.** `LOG_VERSION` 86, `LOG_REPLAYS` `[81, 82, 83, 84, 85, 86]` (nothing dropped): a log that fired Napalm or met a torpedo sub (Island, Behemoth, Battery, the Test Lab's cards and Free Play) no longer replays to the same game; the chapter 1 campaign logs of 81-85 without a Carpet Strike still do. The map-lab baseline was rewritten (`npm run v3:map-lab -- baseline --write`): eleven of its twelve runs differ only in the log version and the content hash; strait-campaign-tryhard (a bot that fires Napalm) plays a different game from its stored log. Map notes (`mapHistory.ts`): Island, Behemoth, Battery (torpedoes), Marrow (napalm). Ready to test: Island, Behemoth, Marrow.

## Log v89: Overdrive reworked, 8 / 11 / 15 s (2026-12-05)

**The note** (the player, paused in a Behemoth run, 2026-12-04): "i'm also thinking overdrive is too overpowered and starting with 18 is way too high. I'm thinking ... start at eight seconds and then you work your way up to the normal 15 seconds maybe even start at five and then slowly just add on a few seconds each level then, but I think that should be the new rework for overdrive."

**The numbers before.** `AB.overdrive.time` `[1.2, 1.4, 1.4]` × the 15 s weapon time: free rounds for 18 / 21 / 21 s (round 9's buff, log v34; before it 15 / 18 / 18).

**Built.** `AB.overdrive.time` `[8 / 15, 11 / 15, 1]`: 8 s at level 1, 11 s at level 2, the plain 15 s at MAX (Hyper Overdrive keeps its twin fire). Still a share of the weapon time, so Long Loads lengthens it as it does every weapon. Level texts: "Shots cost no rounds for 8 s" / "Lasts 11 s" / "Lasts 15 s, and every shot fires twice ...". The HUD ring, the right rail's chip and the pickup banner already read the boost's own time (`loadedFill`, `g.boost.t`), so they follow with no change. The Test Lab's reworked line for Overdrive says the new times.

**Numbers.** "You" bot, the player's Armory, 48 seeds from 900, before -> after. Overdrive alone (`combo-sweep/check-one.ts`): Strait ships lost 10.02 -> 10.33, waves 1-10 3.23 -> 3.98, won 38% -> 42%; Kesh 10.17 -> 8.81, waves 1-10 3.31 -> 3.31, won 27% -> 40%; Behemoth 9.35 -> 10.04, waves 1-10 6.13 -> 6.19, won 31% -> 27%. Overdrive + Scattergun + Supply Run: Strait 8.65 -> 9.83 (won 50% -> 44%), Kesh 9.58 -> 9.69 (42% -> 38%), Behemoth 7.50 -> 7.48 (63% -> 50%). Map report with an Overdrive taste (`map-report/quick.ts --taste=overdrive`): Strait won 54% -> 50%, Kesh 35% -> 40%. For scale, no weapons at all: Strait 15.98 lost (4% won), Kesh 17.85 (0%). The bot sees the cut as a small loss, mostly within noise (standard error about 0.5-0.6 ships a run): it does not fire under Overdrive the way the player does (docs/design/v3-bot-refit.md: the player fires about 1.8x their usual shots a second), so the player will feel the cut more than the bot does.

**Replays.** `LOG_VERSION` 89, `LOG_REPLAYS` `[81 ... 89]` (nothing dropped, as with Flak at 84): a log that picked up Overdrive no longer replays to the same game; a log that never did replays unchanged. The map-lab baseline differs on all 12 runs by the log version and each log's hash; one run (strait-bonus, which takes Overdrive) plays a different game now; rewritten with `--write`. Pins moved with `tools/v3/playtest-fixes/pins.py 88 89`.

## Log v91: bomblets fly straight; the Air Strike jet is slower and shoots (2026-12-05)

**What the player said** (pause notes, Behemoth run, 2026-12-04). Wave 3, with Scatter 1 and Air Strike 1: "The air strike weapon pickup should be shooting out ammo like the starting run. Right now it looks like the plan just hits the enemy munition to destroy it. Also try slowing down the planes a bit too, it's a little too fast." Wave 8: "those cluster munitions ... the one that breaks into like the orange red balls they really like swinging around they take like big loops. It should be our direct path you know."

**"The starting run"** is read as "the strafing run" (a voice note): the enemy strafer's run, whose guns draw two dashed tracer streams from the nose with a flickering muzzle flash (`vectors.ts`, the strafer's guns). No intro, attract or menu-background run has a plane, and no earlier Air Strike fired visible rounds: since it was built it has hit what passed within 40 px of the jet, with an 0.18 s tracer from 30 px ahead of the nose, so the round and the jet arrived together.

**Bomblets.** The cause: a bomblet (speed 260, turn 5 rad/s, so a 52 px turning circle) left the split on the cluster's heading, fanned 0.35 rad apart, whichever ship it went for; a ship beside or behind the split cost a full turn round, and one inside the circle was orbited. Measured with the bot (plating Armory, 16 seeds from 900), each bomblet's total turn before: Needle mean 3.6 rad, 32 of 209 over a full circle (max 13.9 rad); Saltgate 2.6 rad, 34 of 221 over a circle (max 19.8). Now (`game.ts splitCluster`) each bomblet fans out by `CLUSTER.fan` off the line to its own ship and homes with `homingTurn` (the enemy helicopter's missiles' rule: the turn rises as it closes, so it cannot circle). After: Needle mean 0.12 rad (max 0.52), Saltgate 0.19 (max 0.65), Harbor 1.22 -> 0.38 (one of 142 still turns past pi: its ship sank under it and it went for another); none circles, and flights are shorter (Needle mean 0.92 -> 0.36 s).

**Air Strike.** The jet flies at `AB.airstrike.pace` (78%) of its speed (1800 -> 1404 px/s) and fires a burst at each threat in its row as it comes within `AB.airstrike.guns` (240 px) ahead of the nose (or is still under the jet, 40 px behind); the rounds stream out at `AB.airstrike.round` (2600 px/s) to where the threat will be and hit it when they arrive (`Ally.shots`, `updateAllies`). Drawn as the strafer's look: two dashed tracer streams off the nose while it fires, the muzzle flash flickering, and per target a `rounds` fx of three yellow slugs and a fading streak with a spark at the end (`render.ts`). Carpet Strike's canisters keep their spacing on the slower jet (the drop and drift read `jetSpeed`). A jet stays until its last rounds land.

**Gated on the log.** Both are sim changes behind `rulesFrom(g, 91)` (`game.ts`): `setupGame` sets `Game.logV` from a log older than this build, so a log (or a saved run) of 81-90 replays and resumes by the rules it was played under. A live run, and a log of 91, leave it unset.

**Numbers.** Quick bot reads, 48 seeds from 900, before -> after. Plating Armory: Needle won 100 -> 98%, lost 1-10 2.27 -> 2.25; Saltgate 88 -> 85%, 2.15 -> 1.77; Harbor 48 -> 44%, 4.29 -> 4.10; Gauntlet 71 -> 71%, 3.60 -> 3.42. Losses do not swing; if anything a straight bomblet is a little easier to shoot. Air Strike taste (usual Armory): Strait 52 -> 54%, lost 3.04 -> 3.04; Harbor 19 -> 23%, 5.15 -> 5.33. Its strength is about as it was.

**Tests.** `tests/v3/clusterAirstrike.test.ts`: a cluster split past a ship flying away from it sends four bomblets that each turn under 1 rad and hit, and a v88 game keeps the old ones (over 2 rad); the jet flies at the new pace and kills a missile with `rounds` from 60-240 px short of it, and a v88 game keeps the full-speed jet that hits within 40 px with a `tracer`. Seeds moved for runs the change reshuffled (not the rules they test): the Strait's lanes-off pile-up seed 902 -> 903 (`overlap.test.ts`), the Low Water boss run 219 -> 224 (`encounters.test.ts`; 220-223 already ended in round 2).

**Replays.** `LOG_VERSION` 91, on top of 89 (the Overdrive rework) and 90 (the Behemoth boss), `LOG_REPLAYS` `[81 ... 91]`: a log of 81-90 keeps the old bomblets and jet. The map-lab baseline was rewritten (`npm run v3:map-lab -- baseline --write`).

## Log v92: subs always fire, the Nuke takes every enemy, subs clear of land, trucks close in fire ballistics (2026-12-05)

**What the player said** (pause notes, Saltgate Canal). Log v91, seed 2359, wave 3: "so just now when a attack submarine ... showed up and didn't shoot any torpedo so looking why it did that". Wave 8: "I noticed when the nuke went off, it did not destroy the attack submarine so the nuke needs to destroy anything so if we ever had new enemies, the nuke should destroy it whether to platform or not". The boss, wave 11: "The attack submarines on this boss man are still overlapping on the land, so make sure they're placed in an area that not overlap with the land do audit". Log v88, wave 1: "With the ballistic missile trucks, it is unfair for them to shot hydra, cluster bomb, big bombs, & hyper missile extremely close to the cargo ships, they should only have ballistics missile or drones from that range or something that gives players some time to react".

**(1) The silent sub.** Replaying the player's log: every wave sub on Saltgate comes up at the west sub spot (200, 610), the only good site (the east one sees 2 of 9 lane points). Its torpedoes go one by one (round 8), each at a ship or the carrier down open water at the moment it fires (`foes.ts fireAimed`), and with none it fired nothing. In wave 3 the convoy had gone on through the first lock while the periscope was up: from (200, 610) the lock walls hide the lane past x 470 and the carrier's basin, so the sub fired 0 of 2 and dived. In the same log four of the six boss subs fired none of their 3. Now (`laneShot`) a torpedo with nothing in reach goes across the lane: at the point of a lane's middle it can reach over open water nearest a ship (the next ship to come by), or nearest the sub with no ship on the water, or, with no lane in reach, down its longest run of open water. A lone or fanned sub that fired none fires one this way. Replayed as a v92 run, that wave 3 sub fires 2.

**(2) The Nuke.** It killed by kind with two holes: the Torpedo Sub (`untouchable`, log v34) and its periscope (kept by `nukeFoes`), and the Citadel's munitions inside the dome (`domed`). Now it is a rule for every kind: `game.ts NUKE_SPARES` lists what it spares, with why, and is empty. A new ThreatKind is covered with no line anywhere (`tests/v3/enemyFixes92.test.ts` spawns one of every kind from the game's own list, a hidden mine and a periscope, and nukes them). Kept, as the player chose in the weapons review ("3 hits, not a kill"): structures (rigs, shield generators, the Citadel, the Dreadnought and its turrets, the Delta's spans) take `PICKUPS.nukeStructure` hits (`nukeHeavy`), and while a generator stands the Citadel's shield keeps it off the Citadel itself.

**(3) Subs on land.** Run the Canal placed its subs from `openWater` without the sub check (round 12's `subs` flag), so Saltgate's bomber-line point (400, 610) put a hull over the bank by the first lock (the log: three of the six boss subs). And `openWater` with the flag made up the number with any spot, land under it or not (the Behemoth's (1400, 738); the Wolf Pack's lead on the Kesh Hook at (1200, 570)). Now every sub source goes through `foes.ts subRoomAt`: a spot with land under the hull (`subClear`) moves to the nearest spot within 180 px with room, on the screen, out of the lanes and off the carrier, or is left out; `subSpot` does the same for the waves' subs and a map with no sub spots. The test checks every map's sub spots, 40 wave-sub draws on every map, and Run the Canal and the Wolf Pack on every map (rounds 1 and 3) step by step: no periscope or sub with land under it.

**(4) Trucks close in.** The "ballistic missile trucks" are the Missile Truck raiders (pop-ups and runners): they launch whatever their raid hands them (drones, ballistics, guided, supersonic, heavy, cluster). Saltgate's pop-up roads end at y 345, about 100 px from the ships. Measured with the bot (6 seeds, plating Armory), trucks fire from 85 to 330 px of the nearest ship: Kesh 75-190, Gauntlet 105-280, Harbor 160-300, Saltgate 180-330. Now (`game.ts truckPayload`) a truck within `TRUCK.close` (260 px: about 1.5 s of a cluster missile's flight, 2.6 s of a Hydra's, 1.2 s of a supersonic's with its rail) of a ship fires only ballistic missiles and drones; anything else goes up as a ballistic, its landing circle the warning. A Rocket Truck that close fires its rockets, not its cluster missile (Saltgate's encounters). Further out, what it carries.

**Gated on the log.** All four behind `rulesFrom(g, 92)`: a log or saved run of 81-91 replays by its own rules (the player's v91 log replays with its silent subs).

**Numbers.** Quick bot reads, plating Armory, 48 seeds from 900, before -> after. Saltgate won 85 -> 88%, lost 1-10 1.77 -> 1.67, boss rounds 0.20 / 0.93 / 1.24 -> 0.20 / 0.56 / 0.82. Harbor Mouth 44 -> 67%, 4.10 -> 3.60 (its trucks fire from 160-300 px, now mostly ballistics). Kesh Hook 81 -> 73%, 2.33 -> 2.31 (waves 1-10 alike; boss round 3 1.26 -> 2.35, not traced further). Harbor is the one that eases a lot: the price of the truck rule there.

**Tests.** `tests/v3/enemyFixes92.test.ts`. Moved for the change: `playtestFixes.test.ts` (the Nuke on the sub: the old rule for a v91 game, the kill from 92), `armoryNew.test.ts`'s Lifeboats bot run seed 34 -> 38 (none of 31-37 now loses a ship the bot takes a lifeboat for). The volley watch (`feedback.ts`, telemetry only) files a ship a torpedo sinks under the volley that sent the torpedo, and a killer that outlives its volley (an attack helicopter on station) under its own volley.

**Replays.** `LOG_VERSION` 92, `LOG_REPLAYS` `[81 ... 92]`. The map-lab baseline was rewritten (`npm run v3:map-lab -- baseline --write`).

## Log v93: Focus level 2 fires fast shots; Sowers' mines show inside a ring; the Carpet Run gets jets (2026-12-06)

**What the player said.** Focus: "for the slow motion on that player boost, the second level set of adding more time it should keep the same amount of time, but the player shot speed up a triple during the dead eye ... any shot that [is shot] during that will speed up even after you're done on the focus." Paused on Sowers' Reach: "I thought the mines weren't supposed to show up until they got close to a cargo ship ... a visible line that needs to cross or a bubble around the cargo ships for it to be detected ... if they launched from the shore, you shouldn't see that maybe you could like have a little blurb or a pop". After clearing Sowers' Reach: "add in fighter stealth jets to the boss level and more stealth bombers too to make it harder."

**(1) Focus.** `AB.focus.bank` is 10 s at every level (was 10 / 15 / 15; `bankOld` keeps it for older logs, `game.ts focusBank`, which the bar over the carrier and the left button's dial read). From level 2 every shot fired while time is slowed (a tap's shell, Hyper Overdrive's twin, a Storm Coil twin, a shell onto open water, Seeker Pod missiles) carries `Interceptor.fast` = `AB.focus.shotSpeed` (3) and flies 3x for its whole flight, after slow motion ends too (`focusFast`). Deadeye (MAX) keeps its 3x hit and has the fast shots. The slow-motion speed (`scale` 35 / 25 / 25%) is unchanged: 25% at level 2 still makes sense with a 10 s bank (2.5 s of game time, the fast shots landing inside it). Level texts: "Slow motion at 25% speed; shots fired in it fly 3x as fast" / "Shots fired in slow motion hit for 3x too"; the Test Lab's reworked line for Focus says it.

**(2) Sowers' mines: what the player saw.** `tools/v3/sowers/mine-sight.ts` (the Test Lab card, the "you" bot, the player's Armory, 6 seeds, every run to the boss), v92: every chute mine was laid hidden (0 of 303 in sight as laid) and surfaced 66-200 px from the nearest ship (median about 150), by the v55 rule (a ship's course would meet it within 3.75 s). A stealth bomber's mines went in with a splash under the bomber (the splash marked where the mine was), and about a third (50 of 276) surfaced the moment they were sown, because a bomber sows 60-130 px ahead of a ship. Two more things read as "mines in sight": each chute is drawn with a mine on it (the chute's art), and outside the encounter layer (the campaign's chapter 3, not rolled out, and Free Play) no mine is ever hidden.

**Built.** On a map with hidden mines under the layer (`mineSight`: Sowers' Reach), from 93 a hidden mine surfaces once it drifts within `MINE.detect` (150 px) of any ship's middle, whatever its course (the carrier, with no ring, by the old rule); a faint dashed ring of that size is drawn round every ship during a wave (`render.ts drawMineRings`). It surfaces as before with a splash, the mine bobbing up inside a red ring, and the drop sound; a ship in its way stops by itself (the v68 automatic Hold) and the bots and the convoy pilot see only surfaced mines (`released`, `minesCrossing`), as before. A mine laid unseen shows a ripple (`'ripple'` fx) and "MINES IN THE WATER" at its chute, at most once in `MINE.cue` (2.5 s) at a spot; a sowing bomber shows "MINES SOWN" over itself in place of the splash where the mine went in. After, same tool: chute mines all surface at 149-150 px; a bomber sows inside the ring, so most of its mines (245 of 275) are seen as they land, with the pop. That is the ring rule as asked; sowing further out would change where its mines go and how often they hit, so it is left for the player's call.

**(3) The Carpet Run.** `SOWERS_BOSS_ROUNDS` (the v92 rounds are `SOWERS_BOSS_ROUNDS_V92`, kept in `MAP_BOSS.sowers.was` for a log before 93; `events.ts bossRound` reads it): 3 / 4 / 4 vees of three stealth bombers (was 2 / 3 / 3), 6.5 / 5.5 / 5.5 s apart (was 8 / 6 / 5.5), and stealth strafers (`stealthJet`, the Blackout's: no warning) 1 / 2 / 2 a round, from 5 / 4 / 6 s in, 6 / 5 / 4.5 s apart, from alternate sides. The chutes' and silos' fire is as it was. Tried on the way (player Armory, boss rounds over 96 seeds, change from the mine change alone): 3 / 4 / 4 vees with 2 / 3 / 4 jets +0.8 / +0.6 / +1.0; 3 / 3 / 4 with 1 / 2 / 3 +0.2 / +0.5 / +1.0; 3 / 3 / 3 with 1 / 2 / 3 +0.3 / +0.6 / +1.1; the jets weigh more than a vee.

**Numbers.** Map report (`map-report/quick.ts`, the "you" bot, `--tough` so every run plays the boss, 96 seeds from 900), ships lost in boss rounds 1 / 2 / 3:

| | v92 | v93 mines only | v93 (mines + boss) |
|---|---|---|---|
| player Armory | 1.08 / 1.42 / 1.96 (48 seeds) | 0.86 / 1.47 / 2.11 | 1.15 / 2.15 / 2.89 |
| + reload 5, plating 3, drops 4 | 0.75 / 1.04 / 1.25 (48 seeds) | 0.68 / 1.09 / 1.46 | 0.87 / 1.55 / 1.71 |

So the boss adds about +0.3 / +0.7 / +0.8 a round with the player's Armory and +0.2 / +0.5 / +0.3 with the levels the player plays now. Waves 1-10 (48 seeds from 900, player Armory): 4.65 -> 5.17 ships lost (`--tough`), within noise of the ring rule; with the player's levels 2.10 -> 2.10. Won under the normal loss limit (48 seeds): player Armory 52% -> 21%, the player's levels 96% -> 88%.

Focus: the "you" bot (map report, combo sweep) never holds the Focus button, so it cannot see the change (`check-one.ts <map> focus 48` reads the same before and after on the Strait, Kesh and the Behemoth). The skill bot (`sim/bot.ts`) does hold it; `tools/v3/combo-sweep/focus-skill.ts` deals it Focus in every draft to MAX (average skill, the player's Armory, campaign runs, 48 seeds) before -> after: Strait ships lost 4.98 -> 5.04 (won 38% -> 42%, slow motion 41 -> 30 s a run), Kesh 1.65 -> 1.63, Sowers' Reach 2.88 -> 2.71. About even: less slow motion, faster shots. The bot taps on the real clock and holds only when two threats are under 3 s out, so as before it undersells Focus.

**Tests.** `tests/v3/focusSowers93.test.ts`. Moved: the level-2 text check in `v3.test.ts`; the Carpet Run test in `encounters.test.ts` to seed 226 (220 now ends in round 2; `probe-boss.ts`); the log-version pins (`pins.py 92 93`, and the `LOG_VERSION` / `LOG_REPLAYS` checks).

**Replays.** `LOG_VERSION` 93, `LOG_REPLAYS` `[81 ... 93]`: all three changes are behind `rulesFrom(g, 93)`, so a log of 81-92 replays by its own rules. The map-lab baseline was rewritten (`npm run v3:map-lab -- baseline --write`): all 12 runs play the same game; only the version and hash differ.

## Log v94: the Blackout's jets come from every direction (2026-12-06)

**What the player said** (pause note in The Battery's boss round, log v3-20261205133213-2364, won): "with this boss round with the stealth fighters, they should come in from multiple and it's just for this boss round so someone can come in from the top and then turn in and then do the stray or just go from top to the bottom just had more variation cause it's very boring just coming from left to right".

**The jets.** The boss is the Blackout (`events.ts`, MAP_BOSS `battery`: `BATTERY_BOSS_ROUNDS`), and its fighters are the Stealth Strafer (`stealthJet`: 3 hits, 315 px/s, guns from 350 px in). Before, each one came off the left or right edge in turn, straight along the line with the most ships on it, with no warning (the stealth jet's identity). Battery Point's lane is straight (y 430), so every pass was the same flat line.

**Now** (lab only, under the encounter layer, as every boss round): each round's `passes` (data/encounters.ts `BossRound`) says how each jet comes in, a different order each round:

- **side**: as before, off the left or right edge along the convoy's line;
- **dive**: in off the top edge, straight down, then a quarter turn onto the convoy's line on a 180 px circle (1.75 rad/s at 315 px/s, a little gentler than a plane round a lane's bend, `PLANE.turnRate` 2.4) and a run along it, east or west at random; it comes on where its run takes in a good stretch of the convoy (`BATTERY_PASS.diveX`: x 60-420 for an east-bound one, its mirror for a west-bound one);
- **drop**: straight down from the top edge across the lane, over where a ship picked at random will be (40 px either way at most), and out at the bottom.

Rounds: 8 jets (side, dive, drop, side, dive, side, drop, dive) 1.9 s apart; 9 (dive, side, drop, dive, dive, side, drop, dive, side) 1.85 s apart; 10 (drop, dive, side, drop, dive, side, dive, drop, dive, side) 1.8 s apart. Before: 7 / 8 / 9, 2.4 / 2.3 / 2.2 s apart. The shells and heavies at the shore guns are as they were.

**The warning.** Every pass, the side ones too, is planned and warned of `BATTERY_PASS.warn` (1.6 s, shorter than the strike jet's 2.2) before the jet comes on (`events.ts planPass`; the jet goes on `g.queue` with its `pass`, `game.ts launchPass`): its whole path drawn over the night in the strafer's orange (the band its guns will rake, a running dashed line down its middle, the dive's turn drawn as it will fly it: `game.ts passPath`, `vectors.ts passWarning`), chevrons where it comes on, "✈ STEALTH RUN", and the aircraft warning cue. Its step comes 1.6 s earlier in the round, so the first jet is over the lane when it was before.

**Why more jets.** With the mix and the warnings alone the boss was much easier: a side pass rakes the whole convoy's line, a dive part of it, a drop one or two ships (your usual Armory, 48 seeds: 0.15 / 0.33 / 0.30 ships lost a round, from 0.48 / 0.61 / 1.00). The warning itself is not what eased it (0.2 s in place of 1.6 read about the same); the shorter strafes are. So one more jet a round, closer together, and the dives start further over (x 60-420, first 160-760).

**Numbers** (`npx vite-node tools/v3/map-report/quick.ts -- --map=battery --seeds=48`, seeds 900-947 and 948-995 pooled, ships lost a boss round over the runs that reached it):

| Armory | before (v92) | after (v94) |
|---|---|---|
| your usual (`--armory=player`; 59 runs reached the boss) | 0.39 / 0.70 / 1.05 | 0.46 / 0.75 / 0.93 |
| yours now (`--levels=reload:5,plating:3,drops:4`; 90) | 0.43 / 0.29 / 0.59 | 0.28 / 0.31 / 0.54 |

Each round within 0.15 ships of before. Waves 1-10 are untouched (the same losses, 4.21 / 4.58 and 1.98 / 2.08 on the two seed sets). Won: your usual Armory 69 -> 67% (900-947) and 54 -> 52% (948-995), one run each lost in the boss; yours now 94 -> 94% on both.

**Gated on the log.** `rulesFrom(g, 94)` (`events.ts passesOn`): a log of 81-93 replays its boss with every jet from the side and no warning. `LOG_VERSION` 94 on top of 93 (Focus and Sowers, built beside it), `LOG_REPLAYS` `[81 ... 94]`. Pins moved with `pins.py 93 94` after 93 merged; the map-lab baseline was rewritten (`npm run v3:map-lab -- baseline --write`).

**Tests.** `tests/v3/batteryPasses.test.ts`: every round has side, dive and drop passes and no two rounds the same order; in a boss played through, every jet is warned of 1.6 s ahead, a drop flies straight down and out at the bottom, a dive comes off the top and ends on the convoy's line flying level, both ways; the warning's path is the path it flies; a v93 game keeps every jet from the side with no warning.

**The allied shore guns, for r34-battery** (nothing changed; `tools/v3/battery/guns.ts`, 48 seeds, bot "you"). Two guns on the headland at (1085, 652) and (1210, 646), `MapDef.posts`, 3 hits each, reach 330 px (so they cover the east of the lane, about x 800-1500, and the lane's far edge only just). Each fires on its own one shell every 1.3 s (`POST.batteryGap`) at the nearest threat in reach not already covered by shots in the air (`updatePosts`); the shell is the player's own (speed, blast, Armory). A hit on a gun at 0 knocks it out for 12 s (`POST.batteryDown`), then it is back whole; 22% of the enemy's shells, guided, supersonic and heavies pick a standing gun (`POST.targetShare`), and encounters aim more at them.

| | your usual Armory | yours now |
|---|---|---|
| waves 1-10, a run | 77 shots, 67 hits, 37 kills: 8.4% of the run's kills | 76 shots, 67 hits, 37 kills: 7.9% |
| boss rounds, a run (3 rounds) | 27 shots, 25 hits, 3.2 kills: 12% | 28 shots, 27 hits, 3.9 kills: 15% |
| a gun down | 2% of the time (waves), 18% (boss) | 2%, 15% |
| enemy hits on the guns | 3.7 a run (waves), 3.6 (boss) | 3.6, 3.0 |

What they kill (your usual Armory, all runs): drones 919 of 15,646, ballistics 470 of 1,320 (a third of all shells), guided 108 of 982, heavies 102 of 736, stealth jets 80 of 1,199. So they fire about every 1.3 s, are seldom down outside the boss, and take about one kill in twelve: they are a steady help with the shells over the east, and little against the swarms and the jets.

## Log v95: Dual Wield redone, the Siren Field restores the convoy, trucks that steer (2026-12-06)

**What the player said** (campaign runs: Rig Field, log v3-20261206125919-92575, won; the Black Strait). Paused in wave 10: "with the dual wield ... It seems like when I pick up more weapons while the dual wield is active it doesn't really affect anything ... take a look at how that works, make sure it makes sense", then: "level one is just you're allowed to have two weapons at the same time when dual wield is active; your weapons that are picked up during dual wield will match the same duration that's currently the dual wield. And then for level two, the dual wield will last an extra two seconds longer for each weapon pick up grabbed during the duration of dual wield, and then level three it will be times two weapon drops during the duration of dual wield." On the Black Strait: "on the siren bonus round if the players survive, they get their lives reset total". Rig Field, wave 9 (and again in wave 10): "The two ballistic missile launch trucks that just went, kind of an awkward interaction where they go into each other and just kind of slide backwards, so make that look more natural and realistic."

**(1) Dual Wield: how it worked, and why a pickup did nothing.** The boost lasted 15 s (20 s from level 2, `AB.dualWield.time`), and both hands ran on its clock: every step each loaded weapon's time was set to the boost's (`updateTimers`), and both ended with it. A weapon picked up under it went to the free hand, or, both hands full, replaced the one loaded longer ago (`boostLoad`); the same weapon again replaced itself. None of it added time: its clock was the boost's. In the player's run the slots were Gunship Pair, Air Strike and Dual Wield (level 3 from wave 9), so every weapon drop was one of the two already in hand: each pickup put the same weapon back on the same clock, and nothing changed on screen. Only a second Dual Wield did something (it restarts the boost and both hands, Test Lab round 4), which is what the player noticed ("Maybe you pick up the actual dual wield one it will affect the rest of the times").

**Now** (`rulesFrom(g, 95)`):
- Level 1: hold two weapons, every tap fires both (one round). 15 s; a weapon picked up while it runs lasts exactly the time it has left (as before). Another Dual Wield restarts it (as before).
- Level 2: 15 s (was 20; `timeOld` keeps 20 for a log before 95), and each weapon picked up while it runs, the same one again included, adds `AB.dualWield.extend` (2 s) to it, and so to both hands (`game.ts dualExtend`; "+2 S DUAL WIELD" over the pickup; the rings' full length is the boost's run so far plus what is left, so they jump up).
- MAX (Arsenal Drop): the same, and weapons drop 2× as often while it lasts (unchanged).

Level texts: "Hold two weapons: every tap fires both, for 1 round. Lasts 15 s; a weapon picked up meanwhile lasts as long as it does. Another restarts it" / "Each weapon you pick up during it adds 2 s, to it and both weapons" / "Weapons drop 2× as often while it lasts". The Test Lab's reworked line for Dual Wield says it.

**(2) The Siren Field.** A Siren Field (the bonus wave after wave 6 with two Auto weapons held, on any campaign map, old or rebuilt, and a Test Lab map card's full run) that ends with the run still going now restores the convoy as the boss intro does (`events.ts restoreConvoy`, from `game.ts finishWave`, `BONUS_RESTORE`): the ships lost so far stop counting against the run's limit, every hull is mended and the carrier's hull is full. Its outcome card says "All lives restored" under the bonus (the "SHIP LIVES RESET" banner is not shown for it). A run lost inside the bonus wave is lost, as before.

**(3) The trucks.** Replaying the player's log: in wave 9 two pop-ups were dealt Rig Field's road off the top edge (x 880, 128 px long, its tunnel at y -40) 4.5 s apart. The second drove in behind the first and waited on the road 66 px behind it (`trucks.ts driveStep`, log v76). The first, done, could not back out through it: it slid sideways where it stood, 40 px into the lane beside the road in 0.45 s, its nose never turning, then backed up that lane past the second while the second drove down: "they go into each other and slide backwards". Wave 10 played the same pair (trucks #1847 and #1850). The v94 audit below finds this on every map with pop-up roads: 31 s (card) and 67 s (campaign) of trucks sliding across while standing, and 55 / 140 trucks backing out past one driving in, over 6 runs a map.

Now:
- A pop-up road a pop-up or Rocket Truck is still on is taken (`startClear` with `deadEnd`): the next truck comes by another free road ("come in from a different way", as log v76 did for a road whose start was taken), or waits off screen in the tunnel until the first has backed out. An encounter's truck keeps its own road and waits. On Rig Field the second truck now comes down the road 4.5 s later, after the first has gone.
- A truck changes lanes only while it drives, steering at most 0.6 px across a px along, its nose turned the way it goes (`steerStep`, `Lane.yaw`; backing it keeps its wheels straight), and it looks `LANES.look` (90 px, no further than its own stop) ahead for one standing in its way, so it steers into the lane beside in time and parks there. With no steered way it queues behind; standing it never slides. Stuck `LANES.slideAfter` (2 s), the v76 rule takes over, so nothing waits for ever.

Truck audit (`playReportRun`, the "you" bot, player Armory, seeds 900-905, all 20 maps; scratch tool, not committed):

| | card v94 | card v95 | campaign v94 | campaign v95 |
|---|---|---|---|---|
| truck-on-truck overlaps (> 0.5 s) | 0 | 5 (7.7 s) | 0 | 1 (0.8 s) |
| sliding across while standing | 31.2 s | 0.2 s | 66.6 s | 0.6 s |
| backing out past one driving in | 55 | 2 | 140 | 6 |
| runs that stalled | 0 | 0 | 0 | 0 |

The overlaps left: Harbor's card, seed 903, the Breakout: a stalled column truck moved by something that is not its driving (its distance along its road does not change while it moves: a weapon's pull, not traced further); Marrow's campaign seed 901: a runner held its 10 s (`LANES.holdMax`) behind a Rocket Truck firing on its route and then went on, the v76 rule. The backing past left: the Rocket Convoy's column on the Gauntlet, which stands on one road by design.

**Gated on the log.** All three behind `rulesFrom(g, 95)`: a log of 81-94 replays by its own rules. `LOG_VERSION` 95, `LOG_REPLAYS` `[81 ... 95]`. Pins moved with `pins.py 94 95`; the map-lab baseline was rewritten (`npm run v3:map-lab -- baseline --write`): all 12 runs replay exactly.

**Numbers.** Before -> after, 48 seeds from 900.

| read | before | after |
|---|---|---|
| `check-one.ts rigs gunships,airstrike,dualWield 48` (forced kit to MAX, player Armory): ships lost a run / won / waves 1-10 / a boss round | 7.69 / 67% / 3.19 / 1.50 | 7.27 / 65% / 3.02 / 1.42 |
| `check-one.ts strait railgun,scatter,dualWield 48` | 9.56 / 48% / 3.79 / 1.92 | 9.33 / 42% / 4.04 / 1.76 |
| `check-one.ts kesh flak,seeker,dualWield 48` | 11.21 / 25% / 4.54 / 2.22 | 10.67 / 19% / 4.04 / 2.21 |
| `quick.ts --map=rigs --armory=rebased --campaign --taste=gunships+airstrike+dualWield`: won, lost 1-10 | 23%, 4.83 | 27%, 4.81 |
| the same on the Test Lab card | 65%, 3.94 | 67%, 3.77 |

All within a standard error (about 0.4-0.6 ships a run). Dual Wield itself (rebased Armory, the player's picks as taste, 32 seeds, the same runs under each rule): Rig Field card 43.3 s of Dual Wield a run, 7.6 weapon pickups during it (v94) -> 42.7 s, 7.8 (v95); The Strait with Railgun + Scattergun 22.1 s, 4.4 -> 24.6 s, 4.3. So the 5 s level 2 lost is about made up by the pickups, and it now pays to grab them. The bots tap every pickup they can reach, so they can't show whether the player now goes for them more.

**Tests.** `tests/v3/dualSiren95.test.ts` (each level, a v94 game's old levels; the Siren Field restore on the Black Strait, Dunmar Crossing and Rig Field, none in a v94 game; a pop-up road taken, and no truck sliding across standing (but a truck stuck 2 s, on the v76 rule) or backing past one driving in on any map, card and campaign). Moved: `boosts.test.ts` (level 2), `v3.test.ts` (the level-2 text), the version pins.

## Log v96: the Rig Field's relief rigs in the campaign; the Black Strait's lighthouse is a target, and stealth aircraft in the dark (2026-12-06)

**What the player said** (campaign, log v94; chapter 3 is not rolled out, so the campaign plays the old Rig Field and Black Strait, without the rebuild's encounters, signature and boss). The Rig Field (`v3-20261206125919-92575`, won, 1 ship lost): "I thought there were supposed to be additional oil rigs brought in, but I haven't seen any oil rigs; should be floated in like they were before, you know, after they get destroyed" and, on the review screen, "way too easy without the oil rigs being replaced so make sure you add that back in". The Black Strait (`v3-20261206132654-92576` and `-133941-92577` lost at wave 10, `-134854-92578` won): "not sure if we added in stealth bombers and stealth fighters [on] this map, but make sure they're on here cause that would work really well with [the darkness]" and "The enemy should be able to attack the light tower. Haven't really noticed them doing that, so make sure that's a thing."

**What was there, by version.**

| | Rebuilt (Test Lab card, what the rollout will play) | Old (the campaign today, Free Play) |
|---|---|---|
| Rig Field: relief tows (log v49 / v55) | There and working: the signature (`MAP_SIGNATURE.rigs`, from wave 4, the wave's new enemies come as tows) and four encounters; 12.3 tows a run, 4.0 docked (bot, 48 seeds) | Missing: the tows came only with the encounter layer, so a rig brought down stayed down for the run (the player's log: all four rigs down by wave 5, none back) |
| Black Strait: stealth strafers and bombers | None: the signature turns every new enemy into a siege gun from wave 4, and no encounter or boss round sends one | Some, by chance: the shared draft's chapter-3 debuts (bot: 2.2 stealth strafers and 2.0 stealth bombers a run; the player's logs show 1-2 of each) |
| Black Strait: the lighthouse | Drawn only (`ui/night.ts`): not a target, and the sim did not know it | Same |

**Built** (all behind `rulesFrom(g, 96)`):

1. **Relief rigs with no encounter layer** (`config.ts CAMPAIGN_TOWS`, `game.ts` wave planner). The campaign and Free Play Rig Field: from wave 4, as each wave opens, a relief rig is towed in for each rig station then down, at most one a wave, 15% into the wave. It is the card's tow (`towRig`): a tug from the edge nearer its station, 10 to sink on its way, it stands with 20 and its station launches again, its missile fired as it docks. No die is cast, so the rest of the wave is as it was. The card is untouched. *Reaches: old version (campaign, Free Play) only; the rebuilt card already had it.*
2. **The lighthouse is a target** (`maps20.ts` lantern `posts`, `config.ts LIGHTHOUSE`, `game.ts aimSpecial`/`damagePost`/`lighthouseGlow`). It is an allied post (as Battery Point's guns): 7% of the shells launched at a ship go for it instead while it is lit, an authored one's too (so the rebuilt waves, whose shells are nearly all authored, shell it as well). 4 points (two shells): one hit dims the beam (60% of its reach and width, flickering; a threat is lit only in that), the second puts it out for 12 s, then it is relit whole. Readable: a red ring closes on the tower and "SHELL ON THE LIGHTHOUSE" shows while a shell is on its way; two pips under it after a hit; "LIGHTHOUSE OUT · n" while it is out, the lamp room dark; banners "LIGHTHOUSE HIT / OUT / RELIT". The darkness is drawn only: the bots never see it, so a shell at the lighthouse reads in the sim as a shell not at a ship. *Reaches: both versions (the map's own post).*
3. **Stealth aircraft in the dark, rebuilt only.** The signature's `mix` (`encounters.ts`): from wave 6 one of each wave's siege guns comes as a stealth strafer or a stealth bomber (waves 6 / 7 / 8 / 9 / 10: jet / bomber / jet / bomber / both), still in place of the enemy drawn, so the wave sends no more. The Bombardment (`LANTERN_BOSS_ROUNDS`; `LANTERN_BOSS_ROUNDS_V95` for a log before 96 via `was`): a stealth strafer each round, a stealth bomber in rounds 2 and 3 (`BossFire` kinds `stealthJet` / `stealthBomber`, no warning, `events.ts fireStep`), shells off the far shore at the lighthouse (1 / 1 / 2), and in their place the dark bank's guns (0 / 1 / 2 before), round 1's shell at the lead ship, round 2's, and one far-shore gun in round 3. *Reaches: rebuilt card only; the old campaign keeps its chance stealth debuts and its old boss.*

**Tried on the way** (48 seeds, `--armory=rebased`): Rig Field campaign with up to 2 tows a wave from wave 6 (7.1 tows a run): won 27% -> 10%, waves 1-10 5.00 -> 5.58 ships; kept to one a wave. The Black Strait boss with the aircraft and lighthouse shells on top of the old rounds: boss 0.14 / 0.53 / 1.14 -> 0.33 / 1.06 / 2.33 a round, won 71% -> 42%; with them in place of the dark guns 0.36 / 0.82 / 1.64 (69%); lighthouse share 15% and 10% (12.9 and about 8 shells at it a campaign run).

**Numbers** (the "you" bot, `--armory=rebased`, seeds 900-947; "before" is this build with `--log=94`, which reproduces the v94 build's numbers exactly):

| | Before | After |
|---|---|---|
| Rig Field card | won 75%, waves 1-10 3.71, boss 0.64 / 1.08 / 1.54; 12.3 tows a run | the same (untouched) |
| Rig Field campaign | won 27%, 5.00, boss 0.00 / 0.31 / 0.08; 0 tows | won 17%, 5.15, boss 0.00 / 0.00 / 0.25; 4.9 tows a run, 2.6 docked |
| Black Strait card | won 71%, 3.48, boss 0.14 / 0.53 / 1.14; 0 stealth | won 65%, 3.67, boss 0.34 / 0.63 / 1.13; 2.6 strafers + 2.0 in the boss, 2.6 bombers + 1.3; 3.3 shells at the lighthouse, out 1.0 times (11 s) a run |
| Black Strait card, `--tough` (every run plays the boss) | 3.96, boss 0.15 / 0.54 / 1.15 | 4.40, boss 0.31 / 0.48 / 1.19 |
| Black Strait campaign | won 31%, 4.96, boss 0.00 / 0.07 / 0.13 | won 35%, 4.15, boss 0.06 / 0.12 / 0.00; 6.0 shells at the lighthouse, out 0.5 times a run |

`npx vite-node tools/v3/map-report/quick.ts -- --map=<rigs|lantern> --seeds=48 --armory=rebased [--campaign] [--tough] [--log=94]` (new: `--log`) and `tools/v3/lantern-rigs/probe.ts` (tows, stealth aircraft, the lighthouse; same flags).

So the Rig Field campaign is harder (the player found it "way too easy"; the bot, which already lost more there than the player's 1 ship, wins 27% -> 17%). The Black Strait card stays about where it was (boss round 1 +0.2, the rest within noise; won 71% -> 65%), the campaign reads a little easier to the bot (the shells at the lighthouse are shells not at a ship, and the bot cannot see the dark it costs a player). The bot's recorded strafer bias (it loses about four times the player's ships to strafers) leans the card's new rounds harder than they will play.

**Tests.** `tests/v3/lanternRigs96.test.ts` (the campaign tow plans one a downed station and the rig stands again, none for a v95 log, the card's signature tows; the lighthouse dims, goes out for 12 s and is relit, never shelled in a v95 log; the card's waves 6-10 send stealth aircraft, a v95 log siege guns; the Bombardment's aircraft and lighthouse shells, none in a v95 log). Moved: the Black Strait signature test plays as a v95 log; the Bombardment test reads the new rounds (no dark guns, a stealth bomber in rounds 2-3) and the old ones' dark guns via `was`.

**Replays.** `LOG_VERSION` 96 on top of 95 (Dual Wield, the Siren Field, trucks, built beside it and merged first), `LOG_REPLAYS` `[81 ... 96]`: only a Rig Field or Black Strait log differs, and it replays by its own rules. Pins moved with `pins.py 94 96` and, after 95 merged, `pins.py 95 96`; v95's Siren Field restore (`finishWave`) leaves the lighthouse as it is (it relights on its own clock), and the campaign tows are planned only on a planned wave, never in the bonus wave; the map-lab baseline was rewritten (`npm run v3:map-lab -- baseline --write`): all 12 runs play the same game, only the version and hash differ.

## Log v97: the rollout, chapters 2-4 (2026-12-06)

**What the player said.** On the hub, `r36-rollout`: "2, 3 and 4". The full write-up is `docs/design/v3-rollout.md`, "Chapters 2-4"; the notes against the rebuilt maps are `docs/design/v3-rollout-reconcile.md`.

**Built.** `ROLLED_OUT_CHAPTERS = [1, 2, 3, 4]` (`src/v3/data/rollout.ts`), gated by `ROLLOUT_LOG` (chapter 1 from v79, chapters 2-4 from v97): a campaign run of any map is started with its map card's production setup and its log carries it. The briefing names the rebuilt boss, and once says what is new on a map the player had played ("Rebuilt: …", a caption on the map's picture, `src/v3/data/rebuilt.ts`). Each of the 15 maps has a "Rolled out to the campaign" history entry and a new look. The recommended loadouts for chapters 2-4 are re-swept on the rebuilt maps, in the player's rebased Armory (`sweep.ts --armory=rebased`).

**No rule changed.** A log is its own setup: a log before 97 has none on a chapter 2-4 map and replays (or continues, as a saved run) on the old waves. So every version before 97 stays in `LOG_REPLAYS` (`[81 … 97]`: 95 and 96 were built beside this and merged first). Tests: `tests/v3/rollout.test.ts` (two real v94 saves, Sowers' Reach and Saltgate Canal, mid-wave 4, continue on the old waves; the player's Dec 6 save loads whole with no rebase; a win on a cleared rebuilt map pays a repeat clear; every map's campaign setup is its card's; the card with the chapter's weapons and the campaign are the same game run for run on ten maps).

**Replays.** `LOG_VERSION` 97. Pins moved with `pins.py 94 97` (then 95 97 and 96 97 as those merged) and the `LOG_VERSION` / `LOG_REPLAYS` checks; the map-lab baseline was rewritten (`npm run v3:map-lab -- baseline --write`): the stored runs play the same game, only the version and hash differ.

## Log v98: the truck rule at 150 px, a red sub pack in the Behemoth's boss, the Gunship Wall from every side (2026-12-06)

**What the player answered** (hub, option 0 each, for the public web beta of chapters 1-2). `r35-harbor-trucks`: shrink the truck rule's range to about 150 px. `r38-behemoth-boss`: "Both: jet strike and a red sub pack each round, re-tuned." `r38-island-gunships`: "Several directions in, a staggered wall on station, never overlapping" (the player's note, the Island's boss round 3, log `v3-20261204030804-72090`: "the helicopters all come in one line, they should come from multiple directions, and they overlap each other so it looks like one is actually two or three"). All three are built on the rebuilt maps, which the campaign plays from v97.

**(1) The truck rule at 150 px** (`config.ts TRUCK.close` 150, `TRUCK.closeOld` 260 for a log of 92-97; `game.ts truckReach`, read by `truckClose`, so by `truckPayload` and the Rocket Truck's cluster in `foes.ts`). A Missile Truck with a ship within 150 px fires only ballistic missiles and drones; further out what it carries. v92's 260 px took in most of Harbor Mouth's trucks (they fire from 160-300 px). Global: every map with trucks.

**(2) The Behemoth Run's boss** (`encounters.ts BEHEMOTH_BOSS_ROUNDS`; the v90-97 rounds are `BEHEMOTH_BOSS_ROUNDS_V97`, `MAP_BOSS.behemoth.was` before 98). The rebuilt rounds had `packs: []`: one lead sub a round and no red pack. Now each round has a pack of the red boss subs (`packs` [2], [3], [3]: the v90 look, dark red hull and red bands, torpedoes 1.5x, each firing one to three in a boss round) from the round's start, and the lead sub (fan of five) 5 s in. The pack goes through `openWater(..., subs)`, so `subRoomAt` keeps every hull clear of land (v92). Re-tuned so the bot loses about a ship a round: strike jets 1, 2 + 1, 3 + 1 (was 3 + 2, 3 + 3, 4 + 3), the heavy cruise missile at the tanker in round 1 only, no guided missile, no fast torpedo in the pack.

Tried on the way (rebuilt boss, every run to it, 96 seeds from 900; boss rounds 1 / 2 / 3): packs with the v97 fire less one jet a round 1.24 / 2.18 / 2.55; with 1 / 2 / 2 + 1 jets and the heavy in rounds 1-3 1.24 / 2.18 / 2.67; no heavy in rounds 1-2 0.40 / 0.98 / 1.96; no heavy at all, 2 / 2 + 1 / 3 + 1 jets 0.40 / 1.05 / 1.29; 2 + 1 jets in round 1 0.63 / 1.17 / 1.03. The heavy at the tanker is worth about 0.8 ships a round; the pack about 0.5-1.

**(3) The Gunship Wall** (`events.ts` `case 'gunship-wall'`, `wallEntry`; `EV['gunship-wall']` `rows`, `enter`, `clear`, `rowVolleys`, `rowTurn`; `foes.ts updateHeli` leaves by `ex`, `ey`). Before, every helicopter came on at once off the left or right edge at one height and flew along that line to its station, so those from one side flew stacked on each other. Now:

- **Two staggered rows.** Stations stay where they were across the screen (20-80%); every other one stands `rows` (100) px further off the lane (on the Island y 405 and 305), or nearer it if that is off the screen. No two are nearer than `clear` (90 px: the rotor is 36 px, the tail 44).
- **Several directions.** The outer `floor((n - 1) / 2)` on each side fly in off the left or right edge along their own row; the rest come straight in off the edge beyond the wall (the top on the Island; the bottom on a map whose wall is below its lane). 3 helicopters: left, top, right; 4: left, top, top, right; 5: left, left, top, right, right.
- **Each at its own moment**, `enter` (0.6 s) apart, sides in turn from the outside in (left, right, top, ...). Each keeps its own firing time: its hold is moved back by its delay, so the wall opens fire when it did.
- **Out the way it came** (the old rule, off the nearer side along its row, crossed the stations of the same row).
- Spread out, one blast no longer takes two stacked helicopters, so the boss got harder for the bot (0.68 / 1.42 / 1.91 -> 0.65 / 1.81 / 2.79). From 98 each fires `rowVolleys` (3, was 4) volleys, `rowTurn` (1.6 s, was 0.75) after the one to its left. Tried: hp 3 (0.31 / 1.06 / 1.54, too easy; more volleys with it make no odds, the helicopters die first), volleys 3 alone (0.63 / 1.72 / 2.67), turn 1.2 s (0.55 / 1.68 / 2.34), volleys 3 and turn 1.2 s (0.54 / 1.66 / 2.09), the rows nearer the lane (0.52 / 1.85 / 2.85), all at once (2.23 / 3.55 in rounds 2-3).

**Numbers** (the "you" bot, `quick.ts --armory=rebased --campaign`, seeds 900-947 and 948-995, the two halves averaged; "before" is this build with `--log=97`, which reproduces the v97 build's numbers exactly). Won %, ships lost in waves 1-10, boss rounds 1 / 2 / 3 (over the runs that reached each). `--tough` plays every run to the boss.

| Map | before (v97 rules) | after (v98) |
|---|---|---|
| Harbor Mouth | 39%, 4.56, 0.50 / 2.13 / 1.60 | 23%, 4.98, 0.67 / 1.95 / 1.30 |
| Kesh Hook | 39%, 3.38, 0.34 / 1.81 / 2.46 | 39%, 3.60, 0.50 / 2.04 / 2.37 |
| Saltgate Canal | 88%, 2.39, 0.24 / 0.81 / 0.92 | 90%, 2.65, 0.34 / 0.62 / 0.79 |
| The Island | 57%, 3.70, 0.68 / 1.32 / 1.44 | 54%, 3.99, 0.42 / 1.11 / 2.00 |
| The Island, `--tough` | 4.02, 0.68 / 1.42 / 1.91 | 4.28, 0.47 / 1.28 / 2.10 |
| The Behemoth Run | 49%, 2.84, 0.88 / 1.68 / 2.09 | 71%, 2.75, 1.27 / 0.86 / 1.12 |
| The Behemoth Run, `--tough` | 2.89, 0.88 / 1.69 / 2.35 | 2.78, 1.25 / 1.01 / 1.04 |
| The Behemoth Run, `--skip=1-5` | 40%, 2.11 | 72%, 2.09 |

Harbor Mouth with the truck rule off (`--log=91`): 21%, 4.90. So at 150 px Harbor is back about where it was before v92 (21% -> 39% with 260 px -> 23%). Kesh and Saltgate's trucks mostly fire from further than 150 px too: Kesh's won % is the same, Saltgate's within noise, both lose about 0.2-0.3 ships more in waves 1-10. The Island's waves 1-10 rise by about 0.3 (its trucks). The Behemoth's boss now costs about a ship a round (it was 0.9 / 1.7 / 2.3), so it is easier to win: 49% -> 71%.

**Tests.** `tests/v3/ch12Answers98.test.ts`: the truck reach (150, 260 for a v97 log); the Behemoth's rounds (2 / 3 / 3 pack, one lead, fewer jets than v97, `was`), in play each round the pack comes up as red boss subs with 1.5x torpedoes beside the lead sub, none on land, and a v97 log sends no pack; the Gunship Wall's line-up, the Island's rebuilt rounds (3, 4, 5 helicopters) in from the left, the right and the top, each at its own moment, in two rows 100 px apart, and **no two helicopters nearer than 90 px at any step**; the old wall (4 helicopters) on every map, the same; a v97 log keeps the one line. Moved: `enemyFixes92.test.ts` (the truck rule's near point 100 px, a point 200 px off a ship fires a cluster now and a ballistic in a v97 log); `encounters.test.ts` (the Island's boss seed 201 -> 207, the Behemoth's 212 -> 221, the Tide's sweep seed 29 -> 31 (its run ended early with the truck rule at 150 px): the tryhard bot plays all three rounds there; the Behemoth's "jets outnumber the subs" check is the v97 rounds'; the v98 rounds have a jet strike and something at the tanker each round, and the 2 / 3 / 3 pack); `rollout.test.ts` (none: since #316 it finds the rollout entry by its title, and the v98 entries sit above it on the Island, the Behemoth and Saltgate, Saltgate's above #316's lock look); the version pins.

**Replays.** `LOG_VERSION` 98, `LOG_REPLAYS` `[81 ... 98]`: all three changes are behind `rulesFrom(g, 98)`, so a log of 81-97 replays by its own rules. Built beside 97 (the rollout) as 96 -> 98 (`pins.py 96 98`), then the base with 97 merged in and the 97 pins moved to 98; the map-lab baseline was rewritten (`npm run v3:map-lab -- baseline --write`).

## Log v99: the Dreadnought patrols every wave; Sowers' bombers sow further out (2026-12-06; built on 97 and 98)

**What the player approved** (hub, option 0 each). `r38-dreadnought-pace`: "Every wave from 3, damage carries over, a new one two waves after a sinking", from the notes on the old map: "very boring … the Dreadnought should show a lot more often … the round can end before the Dreadnought is destroyed, like the Behemoth's tanker … as soon as there's no Dreadnought it's extremely boring … the 15th map shouldn't be this easy", and "increase the pace if the ship is not there on some of the early rounds". `r36-bomber-mines`: "Sow further out" (v93 left stealth bombers sowing 60-130 px ahead of a ship, inside the 150 px ring, so most of their mines popped up as they landed). Both in the rebuilt map data (the layer), which the campaign plays since v97.

**(1) The Dreadnought's patrol** (`encounters.ts DREAD_PATROL`, `game.ts patrolLaunch / patrolStep / stowPatrol`, behind `rulesFrom(g, 99)` and the layer):
- From wave 3 the battleship is on the board every wave. A new one steams in from the east edge; then it patrols the deep channel at 20 px/s (28 on wave 10), west along a leg 30 px north of its old course and back east along one 30 px south, turning round a 30 px radius 260 px in from each edge (`patrolCourse`). It never leaves.
- A wave can end with it afloat: once the wave's own fire is out (its queue, trucks and encounter sets) it and its turrets hold fire (`waveFireOut`), and the patrolling ship and its turrets count as standing for the wave's end (`standing`). As the wave ends they leave the board (`stowPatrol`, `Game.dreadCarry`) and come back as the next wave starts, the same threats: the hull's shots counted, a turret shot out stays out, on the new wave's broadside and cadence. Not in a bonus wave or the boss rounds (the boss's own Dreadnought, `MAP_BOSS`, is unchanged).
- Sunk, the next one steams in two waves later (`Game.dreadSunk`, `DREAD_PATROL.again`). A wave without it (wave 2, and the wave after a sinking) sends half as much fire again of its own (`DREAD_PATROL.idle` 0.5, `addFire` as `MAP_FIRE` does).
- Per wave (a new ship's hull and turrets; the broadside and cadence for whichever is out): hull 80 / 80 / 80 / 90 / 90 / 90 / 100 / 100 shots on waves 3-10 (the passes were 40 / 45 / 50 / 50), 8 a turret (was 5), a broadside every 9 / 8 / 8 / 8 / 9 / 9 / 6 / 5 s. Wave 1 keeps its glimpse (`DREAD_PASSES[1]`).

Tried on the way (96 seeds, campaign, rebased Armory): the old pass numbers on patrol (40-50 hull, 5 a turret): won 81% (48 seeds), the bot sinking it nearly every wave it showed; hull 60-75, turret 6, cadence 8: 54-61%, but waves 9-10 easier than before (0.53 / 0.51) since it was often sunk or absent; hull 80-100 and turret 8: 63%; plus idle 0.5 and the faster cadence on 9-10: 56% (kept).

**(2) Sowers' bombers sow further out** (`config.ts SOW_FAR`, `game.ts sowAhead / sowRoute / sowOut`, `events.ts` Carpet Run vee, behind `rulesFrom(g, 99)` on a map with hidden mines and the ring, `mineSight`): a sowing bomber flies 120 px further up-current (its signature line and every vee row) and lays a mine 200-300 px ahead of a ship (within 310 px of its line), so the mine drifts onto the ships' course unseen and surfaces at the ring like a chute's. Laid that far out a mine gives a ship ~3.6 s of warning and the automatic hold, where one popping up beside it gave almost none, so the waves read about 0.5 ships a run easier and the Carpet Run about 0.2-0.3 a round. To keep the map as hard: a wave's sowing bomber carries one guided missile more for the ships its mines halt (4, `SOW_FAR.rack`), and the lead bomber of each Carpet Run vee one (none before, `SOW_FAR.vee`, no added armor). Tried: one mine more a bomber (no change, 72% won); a guided missile on all three vee bombers (boss +0.35 a round, won 45%).

`tools/v3/sowers/sow-far.ts` (rebased Armory, campaign, `--tough`, 24 seeds), the bombers' mines:

| | v97 rules (`--log=96`) | v99 |
|---|---|---|
| waves 4-7: a run, in sight as laid, hit a hull a run | 8.5, 196 of 205, 0.38 | 8.3, 0 of 199, 0.08 |
| waves 8-10 | 6.3, 141 of 150, 0.33 | 7.3, 0 of 174, 0.17 |
| Carpet Run | 34.3, 747 of 822, 1.96 | 40.3, 128 of 966 (the vee's south row, over the lane), 1.17 |
| guided missiles off sowing bombers, waves 4-7 / 8-10 / boss | 2.5 / 2.4 / 0 | 2.8 / 2.6 / 2.0 |

**Numbers** (`map-report/quick.ts --armory=rebased --campaign`, the "you" bot, 96 seeds from 900; "before" is this build with `--log=98`, the v98 rules; the tough rows were read on the v97 build with `--log=96`, before 98 merged, and the "after" rows read the same on both):

| | Before | After |
|---|---|---|
| Dreadnought Pass | won 76%, waves 1-10 2.51, boss 0.49 / 0.87 / 1.99 | won 56%, 3.81, boss 0.76 / 0.94 / 1.78 |
| Dreadnought, per wave 1-10 | 0.00 0.03 0.05 0.03 0.20 0.10 0.22 0.26 0.90 0.73 | 0.00 0.06 0.20 0.11 0.30 0.09 0.55 1.19 0.88 0.64 |
| Sowers' Reach | won 63%, 3.59, boss 0.91 / 1.43 / 1.66 | won 63%, 3.59, boss 0.96 / 1.46 / 1.58 |
| Sowers, waves 4 / 8 / 10 | 0.10 / 0.98 / 0.71 | 0.11 / 0.82 / 0.87 |
| Sowers `--tough` | 4.39, boss 0.85 / 1.52 / 1.89 | 4.42, boss 0.93 / 1.54 / 1.68 |

Chapter 3's band on the same read (48 seeds, v97 rules): the Battery won 52% (3.71), the Rig Field 60% (4.06), the Black Strait 73% (3.73). The Dreadnought (the chapter's finale) moves from the easiest of the five to the second hardest.

`tools/v3/dreadnought/patrol.ts` (48 seeds, campaign): with v99 the battleship is on the board on 100 / 100 / 79 / 79 / 48 / 77 / 86 / 68% of waves 3-10 (v97: waves 3, 6, 9, 10 only), sunk 0.0-0.5 a wave, carried into about half the waves from 4 with 20-60 hull shots left; the bot shoots its turrets out in the wave it comes in, so a carried ship comes back without them.

**Tests.** `tests/v3/dreadSowers99.test.ts` (a new ship on waves 3-10 with its wave's numbers, none on wave 2 and more fire; the course up and down, turning inside the edges; carried over between waves with its shots and its lost turret; holding fire once the wave's fire is out; a new one two waves after a sinking; the bombers' mines 200-300 px ahead, hidden and outside the ring, a v98 log's inside it). Moved: `darkDread.test.ts` and the pass and sowing tests in `encounters.test.ts` play as a v98 log; the encounter budget check reads Dreadnought Pass as a v98 log (the idle fire is on purpose, as `MAP_FIRE`); the Carpet Run test to seed 228 (`tools/v3/sowers/probe-boss.ts`: 226 now ends in round 2); `rollout.test.ts` finds the rollout entry by its log (v99 entries sit above it on two maps); the version pins (the `LOG_VERSION` / `LOG_REPLAYS` checks).

**Replays.** `LOG_VERSION` 99 on top of 97 and 98 (built beside 98, merged after it; pins moved with `pins.py 97 99`, then `pins.py 98 99`), `LOG_REPLAYS` `[81 ... 99]`: only a Dreadnought Pass or Sowers' Reach log under the layer differs, and it replays by its own rules. The map-lab baseline was rewritten (`npm run v3:map-lab -- baseline --write`): the stored runs play the same game, only the version and hash differ.

## Log v100: the Supply Tanker, a new Hull card (2026-12-06; built as 97 -> 100 beside 98 and 99, merged after both)

**What the player said.** The original note (replaced by r38-supply-tanker on the hub): "Supply tanker: long press a weapon drop … the next cargo ship that spawns is the one that is holding that backup weapon drop … if that ship gets sunk then they lose it … tap that ship whenever they want before it crosses the screen." The answer to r38-supply-tanker: "yes, but it needs to be in the hull category because there's a cargo ship that is added … it's like the ships doing it since it'll be a ship holding the extra one." So it is a Hull card, not a Supply one.

**Built** (`rulesFrom(g, 100)`; the full write-up is in `docs/design/v3-armory-overhaul.md`, "Supply Tanker"):

- **The card.** Id `tanker`, Hull bay, five levels at the usual costs (600 / 1200 / 2000 / 3200). It stands last in `ARMORY_ORDER` (18 cards), so a seeded find keeps every card before it where it was; it is found like any other card (a find from chapter 3 on can be it; before, one in three finds is new). Card art (`cardArt.ts`: a cargo ship with a gold crate, a weapon hexagon over it and a tap ring), blurb "A cargo ship carries a spare drop", "Now" lines and the confirm sheet's detail in `armory.ts`.
- **Levels** (`TANKERS`, `TANKER_UP`, `TANKER_GUARD`, `TANKER_RELAY`): 1, one tanker at a time; 2, the stored drop fires one weapon level higher (never past MAX); 3, a tanker soaks one more hit; 4, two tankers at a time; 5, a tanker that gets home passes its drop to the next ship.
- **Storing.** A finger held on a weapon drop for 0.45 s (`STORE_HOLD_MS`, real time) stores it: it leaves the water (so the next weapon drop can come) and waits for the next cargo ship to sail (`boardStash` in `spawnShips`; never the supertanker). A gold ring fills round the finger with "HOLD TO STORE" over it, and a phone that can buzz buzzes once. Logged as `[step, 'o', x, y, r]`.
- **Firing.** The tanker carries a gold crate with the weapon's icon and name (with "+1" from level 2), a pulsing gold tap ring, and a small shield pip while it still soaks a hit. A tap within `STASH_TAP` (72) of its deck fires the drop where the ship is, as if it were picked up then (`loadWeapon`, split out of `collect`: Long Loads' refill, Dual Wield, boosts, Wild Card all as for a pickup). Logged as `[step, 'y', shipId]`.
- **Lost.** A tanker sunk loses its drop ("DROP LOST"); one that gets home with it unfired loses it too ("DROP UNUSED"), except at level 5 ("DROP PASSED ON": the next ship to sail takes it). Ships keep sailing between waves, so a stored drop can be carried into the next wave.
- **No misfires.** The long press is only a long press when a drop can be stored (the card is on, there is room on a tanker) and the finger lands on what a tap there would take: `stashTarget` reads the same `tapTakes` rule a tap does (a threat nearer the finger still takes the tap). Anything else is a tap at once, exactly as before. A finger lifted before 0.45 s is the plain tap it went down as (it takes the drop), at the spot it went down; one that slides 24 CSS px off (`STORE_SLIP_PX`) is that tap too, then hold-to-fire as usual. A tap on a tanker fires it only when no threat and no pickup is nearer the finger than its deck. The canvas no longer opens a browser menu or the iOS callout on a long press. With no card (or the tankers full) a tap on a drop takes it on the finger going down, as it always did.
- **Told once.** The first time a drop could be stored, a how-to card ("SUPPLY TANKER: Hold a weapon drop to store it for the next cargo ship. Tap that ship any time to fire it."), as a weapon's how-to is (`tip:supplyTanker`, shown at Call-outs: Essential as a line); the first drop aboard, "DROP ABOARD" (`ship:supplyTanker`). Both once a save, in the seen memory every other type uses.
- **Telemetry.** Inputs `store` and `tanker`; a hit soaked by the crate is a blocked hit (`blk: 'crate'`). The game keeps a tally (`stashTally`: stored, fired, sunk, home, passed).
- **The bot.** `stashWorth`: a weapon drop is stored while a weapon is already loaded with 4 s or more to run (a boost's drop while a boost runs). `stashFireDue`: a tanker is fired before its drop is lost (down to its last hit with a threat on it under 2 s out, or 200 px from the end of its lane, not at level 5), else on the next threat surge (4 threats within 5 s of a hit) with no weapon loaded. In the "you" bot (`mimic.ts`, through the Recorder's `store` / `fireTanker`, so its runs log and replay) and the simple bot (`bot.ts`). A run without the card never calls either, and the bot's dice are drawn as before, so every other bot run is the same game.

**Numbers.** The loadout sweep (`sweep.ts --armory=rebased`, the "you" bot, the campaign's setup, level 3, the card in place of Armor Plating 3 in the player's rebased Armory, seeds from 900), two maps a chapter. Won %, mean wave reached and ships lost a run; the baseline is the rebased Armory as it is (its Hull card is Armor Plating 3, so its row is the baseline's).

| Map (chapter, seeds) | Armor Plating (base) | Deck Guns | Damage Control | Boilers | Lifeboats | **Supply Tanker** | Tanker's place of 6 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| The Strait (1, 20) | 65% 13.2 6.25 | 10% 11.0 7.55 | 65% 13.1 5.50 | 25% 12.5 7.90 | 45% 12.7 8.05 | **40% 12.4 7.75** | 4th |
| Gauntlet (1, 20) | 45% 11.7 5.60 | 60% 12.2 5.95 | 40% 11.3 5.95 | 15% 10.4 6.35 | 20% 10.1 6.20 | **35% 10.8 5.25** | 4th |
| Island (2, 24) | 58% 12.4 5.54 | 29% 11.4 6.42 | 50% 12.0 6.67 | 21% 11.3 7.29 | 38% 11.6 7.54 | **42% 11.4 6.21** | 3rd |
| Saltgate (2, 24) | 92% 13.8 3.92 | 79% 13.2 4.71 | 96% 14.0 3.67 | 54% 11.8 5.13 | 63% 12.2 5.25 | **79% 12.8 4.04** | 4th (level with Deck Guns on wins) |
| Battery (3, 24) | 46% 11.9 6.08 | 21% 11.0 7.17 | 50% 11.4 6.46 | 17% 10.4 6.79 | 38% 10.8 7.58 | **29% 11.8 6.67** | 4th |
| Rig Field (3, 24) | 54% 11.8 5.46 | 54% 11.8 6.08 | 46% 11.8 6.13 | 50% 11.0 6.25 | 58% 12.0 7.67 | **46% 11.8 6.29** | 6th (level with Damage Control on wins and waves) |
| Delta (4, 16) | 38% 11.1 6.19 | 6% 10.1 6.88 | 25% 12.3 6.94 | 6% 9.2 6.13 | 25% 11.7 8.56 | **19% 10.1 6.00** | 4th |
| Tidewater (4, 16) | 63% 13.1 6.63 | 25% 11.2 7.44 | 50% 13.2 6.50 | 13% 9.8 6.94 | 31% 11.6 7.44 | **44% 12.8 6.56** | 3rd |

(A win rate on 16-24 seeds is good to about 10 points.) The Supply Tanker sits in the middle of the Hull bay: 3rd on two maps, 4th on five, last on the Rig Field (level there with Damage Control on wins), never first. It beats Boilers on seven maps of eight and Deck Guns on five, is about level with Lifeboats (ahead on four maps, behind on four), and Armor Plating and Damage Control stay ahead of it on every map (Damage Control level with it on the Rig Field). It loses fewer ships than the baseline only on Gauntlet, the Delta and Tidewater. Competitive, not dominant.

What the bot does with it (`tools/v3/loadout/tanker-probe.ts`, same setup, 24 seeds a map; a run's drops stored, fired, lost with a sunk tanker, gone home unused):

| Level | Island | Battery | Saltgate |
| --- | --- | --- | --- |
| 1 | won 33%, 6.6 ships lost; 4.8 stored, 4.5 fired, 0.1 sunk | 29%, 7.2; 9.0, 8.3, 0.4 | 83%, 3.8; 5.0, 4.3, 0 |
| 3 | 42%, 6.2; 5.2, 4.9, 0 | 29%, 6.7; 8.8, 8.1, 0.3 | 79%, 4.0; 5.1, 4.4, 0 |
| 5 | 58%, 5.5; 6.4, 5.3, 0.0, and 5.5 passed on | 46%, 6.5; 9.8, 8.1, 0.3, and 8.3 passed on | 75%, 4.3; 6.3, 4.6, 0, and 3.2 passed on |
| Armor Plating 3 (the base) | 58%, 5.5 | 46%, 6.1 | 92%, 3.9 |

So the bot stores five to ten drops a run and fires nearly all of them; a tanker is rarely sunk with its drop, and almost none gets home unused (the bot fires it 200 px before the end). At level 5 a drop is handed on rather than fired early, so it is kept for a surge longer, and the card reaches Armor Plating 3's win rate on Island and Battery Point (Saltgate, where the convoy is rarely pressed, is within noise). Its worth to the bot is mostly a second weapon held back for the surge instead of picked up on top of the one already loaded.

**The recommended-loadout table is unchanged.** The sweep was rerun on eight maps only (the table's other twelve have no Supply Tanker row), so `src/v3/data/recommendedLoadout.ts` and `tools/v3/loadout/results/sweep.json` are as they were; the card joins the table at the next full sweep. `sweep.ts` now scores a chapter's best over the maps that have the card, so a partial sweep after a new card no longer stops on the missing rows. Found on the way: the table's rows for Island, Saltgate, Battery, the Delta and Tidewater were measured before the v95/v96 merges and their numbers have drifted a little (Saltgate's baseline 83% -> 92%, Battery's 42% -> 46%); the Rig Field's, swept after, are identical. A run without the card plays the same game in this build as in the base (checked seed by seed on Island and Saltgate, and the map-lab baseline's state hashes are unchanged).

**Tests.** `tests/v3/supplyTanker100.test.ts` (the card and its levels; a drop stored, aboard the next ship, fired at the weapon's level and one up from level 2, boosts too; level 1 holds one, level 4 two; a power-up or a drop under a nearer threat is never stored; a pickup or threat nearer the finger takes the tap from the crate; level 3 soaks a hit; sunk and home lose it, level 5 passes it on; nothing without the card or in a v97 log; the bot stores and fires on The Strait and its runs replay to the same state). `e2e/v3.mjs`, "The Supply Tanker": the Hull bay's card, the run's levels, the how-to card, a quick tap on a drop still takes it, the drop waits under a held finger and is stored (`'o'`), the next ship carries it, a tap on the ship fires it at level 2 (`'y'`). Screenshots: `docs/design/img/tanker/`. Moved: the card counts (17 -> 18, Hull 6), the audio test's event list.

**Replays.** `LOG_VERSION` 100 (98 and 99 are other branches', merged first). No earlier log holds the card or its two commands, so 81-99 replay unchanged: `LOG_REPLAYS` `[81 … 100]`. Pins moved with `pins.py 97 100`, then `pins.py 98 100` and `pins.py 99 100` as those merged and the `LOG_VERSION` / `LOG_REPLAYS` checks; the map-lab baseline was rewritten (`npm run v3:map-lab -- baseline --write`): the stored runs play the same game, only the version and the log hash differ.

**How it may feel on a phone (not yet hand-played).** 0.45 s is long enough that a tap never stores (a tap is well under 0.2 s) and short enough not to feel slow, but in a busy wave the finger that rests on a drop is no longer firing: holding to keep firing over a drop now stores it instead (only while there is room on a tanker). The drop is taken on the finger lifting, not going down, while a store is possible: about a tenth of a second later than before. The crate and its tap ring are about 30 CSS px across on an 874x402 phone; a tanker that has just sailed in is at the screen's edge. All three are numbers to adjust after the player has tried it.
