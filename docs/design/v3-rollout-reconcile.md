# Rolling out chapters 2-4: the campaign notes against the rebuilt maps (2026-12-06)

**Why this doc.** Only chapter 1 was rolled out (`ROLLED_OUT_CHAPTERS = [1]`, `src/v3/data/rollout.ts`, #259, log v79). Every chapter 2-3 map the player played in the campaign from Dec 4 to Dec 6 was the **old** version: the shared wave table, the map's old boss event, no encounter layer, no map convoy. The player has now approved rolling out chapters 2, 3 and 4 (hub `r36-rollout`, answered "2, 3 and 4") and asked: "any notes that conflict with what was already built, just marry the 2 ideas and ask me questions where need be."

This doc lists every note and request the player made on an old chapter 2-4 map, and every build made from one, and sorts each into:

- **(a)** already in the rebuilt map: nothing to do;
- **(b)** applies to the rebuilt map too: built there (checked in git and the data), or still to build there;
- **(c)** conflicts with how the rebuilt map works: a way to marry the two, and a question (`r38-…`);
- **(d)** moot after the rollout.

**Sources read.** `docs/design/v3-campaign-v1.md` (all December sections); `tools/v3/map-rules/review-2026-12-0*.json`; the play logs (`api/playlog?all=1&limit=50`, the 50 newest records, Dec 4 02:36 to Dec 6 14:26 UTC; the index of all 469 shows no chapter 2-4 campaign run before Dec 4, only chapter 1 runs on Dec 2-3); `src/v3/data/mapHistory.ts`; `src/v3/data/encounters.ts` (`MAP_BOSS`, `MAP_FOE_SWAP`, `HIDDEN_MINES`, `SHOT_RIGS`, `DREAD_PASSES`); `src/v3/data/events.ts` (`EVENT_MAPS`); git log for v89-v96 (v95 on `claude/v3-dual-siren`, v96 on `claude/v3-lantern-rigs`, both unmerged); `src/v3/platform/save.ts`, `runSave.ts`, `sim/resume.ts`, `docs/design/v3-rollout.md`.

**Found in the logs but in no doc or hub yet** (all from campaign runs on old maps):

- The Island, boss round 3 (log `v3-20261204030804-72090`, 03:22 UTC Dec 4): "for this [boss] level, the helicopters all come in one line they should come from multiple directions and they're also overlap each other so it looks like one is actually like two or three." (`v3-campaign-v1.md` lists only three Island notes, and has the run as "quit at wave 10". The log says **won**, wave 13, 5 ships lost.)
- The Dreadnought, three runs after the hub's last read (14:01-14:26 UTC Dec 6, v94; lost W10, lost W9, then **won and cleared** with waves 1-7 skipped):
  - "so this map is very boring. Dreadnought should show a lot more often than when it does and the round can end before the dreadnought is destroyed kind of treated like the behemoth the oil taker ... it'll just still be there because right now, as soon as there's no dreadnought, it's extremely boring ... make sure it's pacing for where it should be in the campaign as well this is the 15th map, shouldn't be this easy."
  - "all right, so I guess it's getting a lot better that I like the last three rounds [the boss]; just increase the pace a little bit if the ship is not there on some of the early rounds."
  - "The frag fragments weapon drop destroyed the dreadnought way too fast, so take a look at that and make sure that the dreadnought can't be destroyed by any weapon drops like quickly."
- Menu note (14:21 UTC Dec 6), a new version of the weapon-storage idea: "a new whole armory card, we can call it supply chain or supply tanker: when the player has this, they can long press a weapon drop and ... it will save it for them to use later and then immediately the next cargo ship that spawns is the one that is holding that backup weapon drop and they can use it anytime; if that ship gets sunk then they lose it ... They just have to tap that ship whenever they want before it crosses the screen."

## How the old and the rebuilt versions differ (what decides each row)

A rolled-out map's campaign run carries `encounters` (rev 4, v1) and its own `convoy`. Many rebuilt features are switched on only by that layer, so **the player has never seen them in the campaign**:

| Switched on only with the encounter layer (rebuilt) | Code |
| --- | --- |
| The map's own boss rounds (`MAP_BOSS`), its new boss names (Gatecrashers, Rig Barrage, The Dreadnought, ...), the v93 Sowers jets, the v94 Battery passes | `bossTune()` needs `rev >= 4`; `sim/events.ts bossRound`, `passesOn` |
| Hidden mines on Sowers' Reach (v55), the v93 ring | `hiddenMinesOn`, `mineSight` (`HIDDEN_MINES`) |
| Rigs, the Dreadnought and the Citadel count shots, not damage | `shotRigsOn` (`SHOT_RIGS`) |
| The Dreadnought's shot-counted passes, its turrets' fire (v67) | `dreadPasses()` |
| Saltgate sends Rocket Trucks in place of Torpedo Subs | `MAP_FOE_SWAP.saltgate` |
| Enemy fire at an allied post (Battery guns) first | `game.ts` `isPostTarget ... rev >= 4` |
| Each map's signature threat, debut waves, authored encounters | `signatureOf`, `encountersFor` |

What both versions share: the map itself (`maps20.ts`: land, locks and their 6 s waits, shore guns, lighthouse, rigs, the Dreadnought's waves 3/6/9/10), every weapon and enemy rule gated only on the log version (`rulesFrom`), and all UI.

Old campaign boss → rebuilt boss (`EVENT_MAPS` → `MAP_BOSS`): Island Gunship Wall → Gunship Wall, rising 3/4/5 helicopters plus shells and a guided missile; **Behemoth Wolf Pack (all subs) → a jet strike on the tanker with one lead sub a round**; Needle Shield Wall → rising; Archipelago Supply Raid → from every side; **Saltgate Run the Canal (subs, a gunship, armored drones) → Gatecrashers (Missile Truck parade)**; Battery Blackout → rising, jets from every direction (v94); Sowers Carpet Run → rising, stealth jets (v93); **Rig Field Dive Circus → Rig Barrage**; Black Strait Bombardment → rising, stealth aircraft (v96); **Dreadnought Fire Mission → The Dreadnought itself on the Fire Mission's spotters**.

## Chapter 2

### The Island

| Note or build | Class | Where it stands |
| --- | --- | --- |
| "Map preview should hide enemies and weapons not met yet" (W1, Dec 4) | (a) | UI, all maps (#300 briefing chips, "not used yet"). |
| Torpedoes cross the carrier; subs should aim at it (W3) | (a) | Log v86, global (`TORPEDO_CARRIER` history entry). |
| **Boss: helicopters all come in one line, from one direction, and overlap** (boss round 3, new) | **(c)** | Not built anywhere. Both versions use the same Gunship Wall code (`sim/events.ts`, `case 'gunship-wall'`): every helicopter enters at the same height from the left or right edge and flies to a station in one line; while flying in, they stack. The rebuilt boss sends more of them (3/4/5), so it will look worse. The "wall" is the boss's idea, so → **r38-island-gunships**. |

### The Behemoth Run

| Note or build | Class | Where it stands |
| --- | --- | --- |
| Air Strike planes should fire rounds, a little slower (W3, Dec 4) | (a) | Log v91, global. |
| Cluster bomblets loop; fly straight (W8) | (a) | Log v91, global. |
| Overdrive too strong: 8 s rising to 15 s (W9) | (a) | Log v89, global. |
| Boss intro: "All ship lives restored" (review) | (a) | Log v90 / #300, global. |
| **Boss too easy: boss subs that look different, a bigger sub firing many torpedoes, faster torpedoes in boss rounds** (review, won) → built #291 (log v90) | **(c)** | Built in both versions, but they are different bosses. The campaign's Wolf Pack (what was played and found too easy) is all subs: packs of 4 then 3, now red boss subs firing 1-3 each, 1/2/2 lead subs, torpedoes 1.5×. The rebuilt boss (since log v33, the player's earlier ask for "a boss the Shield doesn't stop") is a jet strike on the tanker: `BEHEMOTH_BOSS_ROUNDS` has `packs: []` and `lead: 1`, so one lead sub a round and **no red pack subs at all**. After the rollout the player will meet a boss that keeps the bigger sub and the faster torpedoes, but loses the "pack" they asked to amplify. → **r38-behemoth-boss**. |
| Lost W5 on v92 (6 ships, no note) | (d) | Rebuilt: no Torpedo Sub before wave 6, jets and heavies go for the tanker from wave 4. |

### The Needle of Bosk

| Note or build | Class | Where it stands |
| --- | --- | --- |
| Three losses at W9-10 after the rebase; torpedo subs sink ships on their debut (no typed note) | (d) | `r33-needle` answered "leave Needle". The rebuilt Needle (convoy queued at the mouth, one encounter a wave, armored walls from wave 4) wins 60-83% for the you-bot against 31-38% for the old one (`r36-rollout` text). |

### Archipelago

| Note or build | Class | Where it stands |
| --- | --- | --- |
| Effort 1-5 in the wave rating (W5) | (a) | UI, global (#295, `RUN_RATING_AXES`). |

### Saltgate Canal

| Note or build | Class | Where it stands |
| --- | --- | --- |
| "Passive" → "Auto"; briefing shows an unmet weapon; "Four attack helicopter" (W1) | (a) | UI, global (#295, #300). |
| Trucks fire hydra/cluster/heavy/hyper point-blank (W1) → log v92 `truckPayload` | (b) built | Global (`rulesFrom(g, 92)`), so the rebuilt Saltgate (Rocket Trucks at the locks, the truck parade) has it. Open side effect: `r35-harbor-trucks` (Harbor 44% → 67% for the bot). |
| Lance: full aim line (W4) | (a) | UI, global. |
| Sub surfaced and fired nothing (W3, v91) → log v92 `laneShot` | (d) on this map | The rebuilt Saltgate has **no Torpedo Subs** (`MAP_FOE_SWAP.saltgate`, log v42). The fix is global and still serves the other sub maps. |
| Nuke did not kill a sub; must kill everything (W8) → log v92 `NUKE_SPARES` empty | (a) | Global. `r35-nuke-structures` (should it also destroy rigs, turrets, spans?) stays open. |
| Boss subs overlap land (W11) → log v92 `subRoomAt` | (d) on this map | The rebuilt boss is Gatecrashers (trucks, no subs). The audit is global (every sub source). |
| **Canal water rising and falling like a real lock** (W5) → `r34-canal-lock` | **(c)** | `r34-canal-lock` offers "make it play: the convoy actually stops in each lock for a few seconds". It already does, in both versions: `maps20.ts` `locks: [{ wait: 6 }, { wait: 6 }]`, and the rebuilt waves aim at the held ship (`aim: 'lock'`). So only the look is missing. → **r38-saltgate-lock** (replaces `r34-canal-lock`). |
| "Very fun round" (W10) | (d) | Rating only. |
| Recommended loadout toggle; Armory card count (menu, Dec 5) | (a), but see the follow-ups | Built (#296, then `claude/v3-ui-recommend`). The table was measured on the **old** maps (see "What the rollout build must also do"). |
| Scrap +15%, 5-6 hours (menu) | (a) | #296. |

## Chapter 3

### Battery Point (The Battery)

| Note or build | Class | Where it stands |
| --- | --- | --- |
| White slots at both edges (W1) | (b) open | Map render, both versions; `r35-battery-edge` waits on a screenshot. |
| Shore guns too simple (W3) → log v91 render | (a) | Drawing only, shared by both versions. |
| **"Pretty hard map overall; tone it down or make the turrets more useful"** (W8 loss) → `r34-battery` | (d) mostly | The rebuilt Battery wins 73% for the you-bot (old: 15-23%), and there the enemy's shells and heavies go for the guns first (post aim, rebuilt only), so the guns draw fire, which the player has not seen. `r34-battery`'s recommended option ("roll out first, then decide") is now what happens: archive it with that answer and ask again only if the rebuilt Battery still feels hard. |
| Boss intro: lives text at the bottom (boss) | (a) | UI, #300. |
| **Blackout jets should come from several directions** (boss) → log v94 | (b) built, rebuilt only | `BATTERY_BOSS_ROUNDS` `passes` read only through `MAP_BOSS` (`passesOn`). The campaign's old Blackout never had it, so the player has not seen it outside the Test Lab. It arrives with the rollout. |
| Weapon storage Armory card (pause) → `r36-weapon-storage` | **(c)** with the Dec 6 note | See **r38-supply-tanker**. |

### Sowers' Reach

| Note or build | Class | Where it stands |
| --- | --- | --- |
| **Mines should stay hidden until near a ship; a cue where they are laid** (pause) → log v93 ring | (b) built, rebuilt only | Hidden mines exist only with the encounter layer (`HIDDEN_MINES`, log v55): the campaign's old Sowers always showed every mine from its chute, which is why the player asked. v93's ring and cue are on top of the rebuilt rule. With the rollout the player gets hidden mines, the automatic hold and the ring. `r36-bomber-mines` (bombers sow inside the ring) stays open and applies to the rebuilt map. |
| Focus level 2: same time, shots 3× speed (pause) | (a) | Log v93, global. |
| **Boss: add stealth jets and more stealth bombers** (menu) → log v93 | (b) built, rebuilt only | `SOWERS_BOSS_ROUNDS` (3/4/4 vees, 1/2/2 jets) is in `MAP_BOSS` only; the old Carpet Run is unchanged. Arrives with the rollout. |

### The Rig Field

| Note or build | Class | Where it stands |
| --- | --- | --- |
| Two missile trucks meet and slide backwards (twice) | (b) built | Log v95 (unmerged, `claude/v3-dual-siren`): trucks steer, one pop-up a road. Global. |
| Dual Wield levels (pause, twice) | (a) | Log v95, global. |
| **Destroyed rigs should be floated back in; "way too easy" without** → log v96 `CAMPAIGN_TOWS` | (a) on the rebuilt map; v96's part is **(d)** | The rebuilt Rig Field has always had the tug tows from wave 4 (`rigs-relief` encounters, log v49/v55) and shot-counted rigs (32 shots). v96 added tows to the **old** campaign map only (`if (!g.enc ...)`), so after the rollout that code runs only when an old log replays. Keep it for replays; the v96 history `look` ("In the campaign: ...") needs rewording at rollout. |

### The Black Strait (Lantern)

| Note or build | Class | Where it stands |
| --- | --- | --- |
| **Add stealth bombers and stealth fighters** (pause) → log v96 | (b) built, rebuilt only | v96 puts them in the rebuilt waves 6-10 and the Bombardment rounds ("on the card only"). Arrives with the rollout. |
| **The enemy should attack the lighthouse** → log v96 | (b) built, both | Shells at the lighthouse in the campaign and on the card. |
| Siren Field: surviving restores all lives | (a) | Log v95, global. |
| Siren prompt says "helpers" | (a) | UI sweep (`claude/v3-ui-recommend`). |
| Recommended only after a first loss, in the briefing, "Recommended for <map>"; drop the card count (menu) | (a) | `claude/v3-ui-recommend`. |

### Dreadnought Pass (new notes, Dec 6 14:01-14:26)

| Note or build | Class | Where it stands |
| --- | --- | --- |
| **"Shrapnel destroyed the Dreadnought way too fast; no weapon drop should kill it quickly"** | (a) | The rebuilt Dreadnought counts shots, not damage (`SHOT_RIGS`, log v74): its hull takes 40/45/50 shots on its waves and 40/45/70 in the boss, each turret 5, and an area weapon (Shrapnel included, `AREA_SHOT`) counts **one shot a burst**. The old campaign ship had 50 damage hit points, so a Shrapnel burst shredded it. |
| **"Very boring; the Dreadnought should show a lot more often; the round can end before it is destroyed, like the Behemoth's tanker, it just stays; as soon as there's no Dreadnought it's extremely boring; the 15th map shouldn't be this easy"** and "increase the pace a little if the ship is not there on some of the early rounds" | **(c)** | The rebuilt map is busier (an encounter a wave, spotter planes laying its guns from wave 4, turrets you can shoot out) but keeps the same rhythm the player called boring: a glimpse on wave 1, then passes only on waves 3, 6, 9 and 10 (`DREAD_PASSES`, `maps20.ts boss.waves`), each sunk or gone by the wave's end. → **r38-dreadnought-pace**. |
| "I like the last three rounds" (the boss) | (a) | The rebuilt boss keeps the Fire Mission's spotters and adds the battleship itself (`MAP_BOSS.dreadnought`, "The Dreadnought"). |

## Chapter 4

No chapter 4 map was played in the campaign (the player's progress reaches Smugglers' Coves, map 16, unlocked by the Dreadnought clear at 14:26 UTC Dec 6). Every chapter 4 note so far was made in the Test Lab and is already in the rebuilt maps (`mapHistory.ts`). Nothing to reconcile; they are new to the campaign only.

## Across all maps

| Note or build | Class | Where it stands |
| --- | --- | --- |
| **Supply tanker** (menu, Dec 6 14:21, new): long-press a drop, the next cargo ship carries it, tap the ship to use it, lost if the ship sinks | **(c)** with `r36-weapon-storage` | `r36-weapon-storage` proposes a stored icon on the HUD. The new note moves the stored drop onto a ship. → **r38-supply-tanker** (replaces `r36-weapon-storage`). |
| Recommended loadout (Dec 5-6) | (b) to redo | `src/v3/data/recommendedLoadout.ts` was swept by `tools/v3/loadout/sweep.ts` with `playReportRun(..., { campaign: true })`, which uses `campaignSetup()`. So the chapter 2-4 rows were measured on the **old** maps (log v91). Re-sweep after the rollout. |

## The questions

Each is for `NEEDS` in `tools/v3/map-rules/plan.mjs`.

### r38-behemoth-boss: The Behemoth's boss after the rollout

Your Behemoth win: the boss "was a little too easy … make them look slightly different … one larger attack submarine that shoots a lot of them … the torpedoes a little faster". Built (log v90) in the campaign's Wolf Pack, which is all subs. But the rebuilt Behemoth that rolls out has a different boss, the one you asked for earlier: "something the Shield doesn't stop". It is a jet strike on the supertanker plus one big lead sub a round (fan of five, faster torpedoes), with **no pack of red subs**. Marrying the two: keep the jet strike on the tanker, and bring back one pack of red boss subs a round beside the lead sub (2, 3, then 3 subs), with fewer jets so the boss stays about one ship a round for the bot.

- **A. Both: the jet strike and a red sub pack each round, re-tuned (recommended)**
- B. Keep the rebuilt boss as it is (jets and one lead sub)
- C. Go back to the all-sub Wolf Pack you played, with the v90 changes
- D. Something else (note)

### r38-island-gunships: The Island's Gunship Wall: one line, from one side, overlapping

Your note in the Island's boss round 3 (Dec 4, not answered until now): "the helicopters all come in one line, they should come from multiple directions, and they overlap each other so it looks like one is actually two or three." Both versions fly every helicopter in at the same height from the left or right edge to a station in one line, so they stack while they fly in, and the rebuilt boss sends more of them (3, 4, then 5). Marrying "a wall" with "from several directions": they still end up as a wall of gunships over the lane, but each comes in from its own edge (left, right, or down from the top), at its own moment, and the stations sit in two staggered rows so no two ever overlap.

- **A. Several directions in, a staggered wall on station, never overlapping (recommended)**
- B. Only fix the overlap (space them out as they fly in)
- C. No wall: helicopters roam and attack from all sides
- D. Something else (note)

### r38-saltgate-lock: Saltgate: the lock look (this replaces r34-canal-lock)

Your note: "make it look like the water is going up and down … just like a real canal". In the open question r34 the second option was "make it play: ships wait in the locks". They already do in both versions: each lock holds a ship 6 s, and in the rebuilt map nine of ten waves aim at the ship held there. So only the look is missing: gates that close behind a ship, water in the chamber that rises (lighter, the ship's shadow shrinking) or falls during those 6 s, then the far gate opening. No change to play and no log version.

- **A. The look only, on the waits there are now (recommended)**
- B. The look, and a longer wait (8-9 s) so each lock is a bigger set piece (needs a bot pass)
- C. Not now
- D. Something else (note)

### r38-dreadnought-pace: Dreadnought Pass: the battleship on more waves, and staying

Your notes: "very boring … the Dreadnought should show a lot more often … the round can end before the Dreadnought is destroyed, like the Behemoth's tanker … as soon as there's no Dreadnought it's extremely boring … the 15th map shouldn't be this easy", and "increase the pace if the ship is not there on some of the early rounds". You played the old version. The rebuilt one that rolls out is busier (an encounter every wave, spotter planes from wave 4, turrets you shoot out, a hull that counts 40-50 shots so Shrapnel can't melt it), but the battleship still comes only on waves 3, 6, 9 and 10. Marrying the two: from wave 3 the battleship is on the board every wave. It steams slowly and turns at the edges, and the wave can end with it still afloat; its damage carries into the next wave, as the Citadel's does. Sunk, the next one comes two waves later. Every wave is bot-checked so the map lands in chapter 3's finale band, not easier.

- **A. On the board every wave from 3, damage carries over, a new one two waves after a sinking (recommended)**
- B. Keep waves 3, 6, 9 and 10, and send a smaller warship (a destroyer, about 15 shots) on the waves between
- C. Play the rebuilt map first, then decide
- D. Something else (note)

### r38-supply-tanker: Weapon storage: the supply tanker (this replaces r36-weapon-storage)

Your new note (Dec 6): "Supply tanker: long press a weapon drop … it will save it for later and then immediately the next cargo ship that spawns is the one that is holding that backup weapon drop … if that ship gets sunk then they lose it … tap that ship whenever they want before it crosses the screen." This replaces r36's stored icon on the screen with a ship you protect. As a Supply card: long-press a drop and the next cargo ship that sails in carries it, marked with a gold crate; tap that ship to fire the drop before it leaves the screen; if the ship sinks the drop is lost. Levels: L1 one tanker at a time; L2 the stored drop fires one level higher; L3 the tanker takes one more hit; L4 two tankers at a time; L5 if the tanker gets home, its drop goes to the next ship. It competes with Stockpile, Deep Magazine and Long Loads for the Supply bay, and is bot-checked against them.

- **A. Build the supply tanker as a Supply card, levels as above (recommended)**
- B. Build it, with other levels (note)
- C. The plain stored icon from r36 instead
- D. Not now

### r38-replay-pay: Replaying a cleared map after the rollout: what does it pay?

Every chapter 2 and 3 map is cleared in your save. After the rollout they play as the rebuilt maps, but a win counts as a repeat clear: 805 Scrap and one card find, not the first-clear 1,095 and two finds. Your Scrap, cards and levels stay as they are. Paying the first-clear bonus again would put you about 10 × 290 Scrap and 10 cards ahead of the economy curve we set (first card maxed around map 5-6).

- **A. Pay a repeat clear, as now (recommended)**
- B. A one-time 290 bonus the first time you win each rebuilt map
- C. The full first clear again (1,095 and two finds)

**Hub tidy-up with these.** Archive `r34-canal-lock` (now r38-saltgate-lock) and `r36-weapon-storage` (now r38-supply-tanker). Archive `r34-battery` with "roll out first, then decide": the rollout is that answer. Keep `r36-bomber-mines`, `r35-battery-edge`, `r35-harbor-trucks` and `r35-nuke-structures` open; they apply to the rebuilt maps.

## What's new when you replay (one line per map)

Chapter 2:
- **The Island**: attack helicopters off the island from wave 6, a debut wave for each new enemy (waves 3-5), and a Gunship Wall that grows each round (3, 4, then 5 helicopters, with shells and a guided missile).
- **The Behemoth Run**: from wave 4 jets and heavies go for the supertanker, no torpedo sub before wave 6; the boss is a jet strike on the tanker plus a big lead sub firing a fan of five fast torpedoes (see r38-behemoth-boss).
- **The Needle of Bosk**: the convoy queues single file at the mouth, walls of armored drones from wave 4, and a Shield Wall that rises each round.
- **Archipelago**: fire from the islets, the gaps and behind you; drone motherships with Scavenger escorts from wave 4; a Supply Raid from every side.
- **Saltgate Canal**: no torpedo subs any more. Rocket Trucks at the locks from wave 4, nine waves aimed at the ship held in a lock, and a new boss, the Gatecrashers: a parade of Missile Trucks you can't hit, so you shoot their missiles.

Chapter 3:
- **Battery Point**: the enemy now goes for your two shore guns first (a gun knocked out leaves the east open for 12 s); wave 3's shell cliff is gone; the Blackout grows each round and its stealth jets come from the sides, the top and straight down, each warned by an orange path.
- **Sowers' Reach**: mines are hidden until they drift inside the faint ring round a ship; a ship stops by itself for a mine it can see; bombers sow close and fire on stopped ships; the Carpet Run brings stealth jets and more bombers.
- **The Rig Field**: rigs count your shots (32, with a counter on each), tugs tow relief rigs in from wave 4, more early drones, and a new boss, the Rig Barrage: downed rigs rise again and fire together.
- **The Black Strait**: siege batteries rise by the dark bank from wave 4, stealth strafers and bombers from wave 6, and the Bombardment grows each round. The lighthouse is a target in both versions.
- **Dreadnought Pass**: the battleship counts your shots (40-50, 5 a turret), its turrets fire the shells and can be shot out, spotter planes lay its guns from wave 4, it sinks in two, and the boss is the Dreadnought itself.

Chapter 4 (new to the campaign; as you played them in the Test Lab):
- **Smugglers' Coves**: boats come out of the caves (speedboats, gunboats that shadow a ship, rocket boats that stand off), and the Fire Fleet boss.
- **The Sharra Delta**: one long river winding back on itself twice, Rocket Trucks on the banks, and the Sharra Bridge boss (cut the spans; a charged Lance cuts one whole).
- **Dunmar Crossing**: two convoys pass each other, Lure Beacons rise where they cross (4 taps each), and the Beacon Line boss.
- **Tidewater Flats**: the whole sea pulls back; ships caught on the flats are stuck until the tide returns, warned 8 s ahead; the Low Water boss.
- **Citadel of Vey**: the Citadel falls once (about 70 shots, its shield rising each wave until then), comes back for the boss, and the Last Stand ends the game.

## The save, the Armory and a run in progress

From `src/v3/platform/save.ts`, `runSave.ts`, `sim/resume.ts` and `docs/design/v3-rollout.md` (chapter 1's rollout did the same):

- **Progress is not touched.** The rollout is one number in `ROLLED_OUT_CHAPTERS`; `Progress` has no per-map version. `unlocked`, `open`, `cleared`, `best`, `armory`, `equipped`, `scrap`, `scrapEarned` and `economyV` are kept. Every chapter 2-3 map stays cleared and unlocked; Smugglers' Coves (map 16) is the next open map, and its first campaign play is the rebuilt one.
- **Best scores** stay. A best set on an old map stands until a rebuilt run beats it (the two are not the same game; the menu does not say which version set it).
- **Scrap and cards are kept.** The save at its last journal entry: 2,035 Scrap, 15 kinds held (reload 5, plating 4, drops 5, magazine 3, pierce 2, the rest at 1), 49 finds. Nothing is rebased: `economyV` is 2 already.
- **Replays pay a repeat clear** (805 and one find), see r38-replay-pay. From chapter 3 on a find is a uniform pick from all 15 cards, as before.
- **A run in progress on an old map continues on the old waves.** A saved run is its log; its log has no `encounters`, so it replays as it was. `canContinue` needs the log's version in `LOG_REPLAYS` (now 81-94). The rollout changes no sim rule, so it needs no log version of its own. But if a later build drops 94 from `LOG_REPLAYS`, a run saved on 94 can't be continued: the menu offers its map again and the run is lost. The last journal entry (14:26 UTC Dec 6) is the Dreadnought win, so there was no run in progress then.
- **Campaign tools** (Skip wave, Skip map) are unchanged and work on rebuilt maps; a skipped wave pays nothing, as now.
- **The Test Lab's own Armory and progress** are a separate record and are not touched.

## What the rollout build must also do (the (b) items still open)

1. `src/v3/data/rollout.ts`: `ROLLED_OUT_CHAPTERS = [1, 2, 3, 4]`; extend `tests/v3/rollout.test.ts` to check every map of chapters 2-4 gets `encounters` and its convoy; `e2e/v3-rollout.mjs`; and re-run `tools/v3/rollout/compare.ts --check` to show card and campaign are the same game on those maps.
2. `src/v3/data/mapHistory.ts`: a "Rolled out to the campaign" entry at the top of each of the 15 chapter 2-4 maps, with a new `look` (CLAUDE.md rule). Rewrite the Rig Field's v96 `look` ("In the campaign: … a tug tow …") and the Battery and Sowers `look`s that say "Test Lab". Use the "What's new" lines above.
3. `src/v3/data/recommendedLoadout.ts`: re-sweep with `tools/v3/loadout/sweep.ts` after the switch. The chapter 2-4 rows were measured on the old maps (log v91, `campaign: true` read `campaignSetup()`, which was empty for those chapters).
4. The Behemoth boss (`src/v3/data/encounters.ts` `BEHEMOTH_BOSS_ROUNDS`, `packs: []`): only if r38-behemoth-boss is A or C.
5. The Island's Gunship Wall entry and stations (`src/v3/sim/events.ts`, `case 'gunship-wall'` in `run()`, `EV['gunship-wall'] off`): r38-island-gunships. A sim change, its own log version, shared by both versions.
6. Dreadnought pacing (`src/v3/data/encounters.ts` `DREAD_PASSES`, `src/v3/data/maps20.ts` `boss.waves`, `game.ts updateBoss`): r38-dreadnought-pace.
7. Saltgate's lock look (`src/v3/ui/render.ts` or a new layer; `maps20.ts locks` already has the 6 s waits): r38-saltgate-lock, render only.
8. Optional: `CAMPAIGN_TOWS` (v96, `game.ts`, `!g.enc`) runs only for old-log replays after the rollout. Leave it in for replay; mention it in its comment.
9. `docs/design/v3-campaign-v1.md`: the Island run `v3-20261204030804-72090` was **won** (wave 13, 5 lost, Gunship Wall rounds 11-13 in its events), not "quit at wave 10"; add its fourth note and the three Dreadnought runs and notes.

Nothing in v89-v96 that came from a campaign note touched only the old version, except v96's Rig Field tows, which the rebuilt map always had. The v93 Sowers boss and mine ring, the v94 Battery passes and the v96 Black Strait stealth aircraft went into the rebuilt data only, so the player has not met them in the campaign yet. The rollout delivers them.
