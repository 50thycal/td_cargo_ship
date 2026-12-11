// EVERY MAP'S ITERATION HISTORY, for the Test Lab's map notes (the player,
// 2026-11-23: "In the notes for the test lab, have the latest change in
// there too, why the map was changed or the thing you are testing,
// basically the iteration history").
//
// Gathered from the map cards (docs/design/v3-p4-*.md, v3-ch*-*.md), the hub
// log (tools/v3/map-rules/plan.mjs: STATUS.log and the play items' "Look
// for") and docs/design/v3-playtest-fixes.md. A map change adds an entry at
// the top of its map's `history`, with the log version it ships in (a test
// checks every map has one, newest first, none past LOG_VERSION).
//
// `look` is what to watch for on the next play; each entry says what
// changed (`what`, a few plain sentences; `title`, a few words) and why
// (`why`, one line, the player's words where there are some).

import type { MapId } from './maps';
import { REBUILT_NOTE } from './rebuilt';

export interface MapIteration {
  /** The day it merged (YYYY-MM-DD). */
  date: string;
  /** The play log version it shipped in. */
  log: number;
  title: string;
  what: string;
  why: string;
}

export interface MapNotes {
  /** What to test or look for now. */
  look: string;
  /** Newest first. */
  history: MapIteration[];
}

/** The chapter backdrops and the bending roads (log v104): one look a
 *  chapter (ui/backdrop.ts), every map's roads (sim/roadShape.ts). */
const LOOK_WHY = 'Your note on the devlog video: “the background of the strait for the maps is all pretty boring … one chapter will be one type of environment”; your pick on the backdrop page (Dec 11), and %s'
const BACKDROP_C1: MapIteration = {
  date: '2026-12-11',
  log: 104,
  title: 'Gulf port towns, and roads that bend',
  what: 'The map is painted as a Gulf coast: sandy ground lit as low rises, date-palm oases inland, walled port towns of flat roofs with a domed mosque along the shore (oil tanks on the enemy side), and turquoise shallows. The truck roads bend with the ground and sit into it (a cut on the uphill side, a lit bank on the other), and the trucks drive the bends: a runner’s road swings gently, a pop-up’s takes a shallow S from its bunker to the shore, so a truck takes a moment longer to reach its stop (both ends of every road are where they were). Nothing else in the play changes.',
  why: LOOK_WHY.replace('%s', 'WHY_The truck roads bend with the ground and sit into it (a cut on the uphill side, a lit bank on the other), and the trucks drive the bends: a runner’s road swings gently, a pop-up’s takes a shallow S from its bunker to the shore, so a truck takes a moment longer to reach its stop (both ends of every road are where they were). Nothing else in the play changes.'),
};
const BACKDROP_C2: MapIteration = {
  date: '2026-12-11',
  log: 104,
  title: 'Jungle islands with city pockets, and roads that bend',
  what: 'The map is painted as Pacific islands round Singapore: ridged jungle under a tree canopy, dense pockets of tower blocks and streets near the shore (a park or two, container stacks on the friendly side), white beaches and reef flats speckled with coral. The truck roads bend with the ground and sit into it (a cut on the uphill side, a lit bank on the other), and the trucks drive the bends: a runner’s road swings gently, a pop-up’s takes a shallow S from its bunker to the shore, so a truck takes a moment longer to reach its stop (both ends of every road are where they were). Nothing else in the play changes.',
  why: LOOK_WHY.replace('%s', 'a mix of the reef and city looks with “little pockets of cities … a little more dense”; WHY_The truck roads bend with the ground and sit into it (a cut on the uphill side, a lit bank on the other), and the trucks drive the bends: a runner’s road swings gently, a pop-up’s takes a shallow S from its bunker to the shore, so a truck takes a moment longer to reach its stop (both ends of every road are where they were). Nothing else in the play changes.'),
};
const BACKDROP_FJORD: MapIteration = {
  date: '2026-12-11',
  log: 104,
  title: 'A northern fjord, and roads that bend',
  what: 'The map is painted as a northern fjord: granite rising steeply from dark water with snow on the heights, conifers on the friendly slopes, milky meltwater off the shore and a few small bergs near the coast (out of the lanes; they don’t move anything). The truck roads bend with the ground and sit into it (a cut on the uphill side, a lit bank on the other), and the trucks drive the bends: a runner’s road swings gently, a pop-up’s takes a shallow S from its bunker to the shore, so a truck takes a moment longer to reach its stop (both ends of every road are where they were). Nothing else in the play changes.',
  why: LOOK_WHY.replace('%s', '“do the northern fjord for just the battery map”; WHY_The truck roads bend with the ground and sit into it (a cut on the uphill side, a lit bank on the other), and the trucks drive the bends: a runner’s road swings gently, a pop-up’s takes a shallow S from its bunker to the shore, so a truck takes a moment longer to reach its stop (both ends of every road are where they were). Nothing else in the play changes.'),
};
const BACKDROP_ICE: MapIteration = {
  date: '2026-12-11',
  log: 104,
  title: 'Pack ice that pushes mines and subs, and roads that bend',
  what: 'The map is painted as an Arctic sea: snowfields on both shores with shore-fast ice along the coast, and pack ice drifting slowly east along both shores, outside the shipping lanes and clear of the carrier, the frigate and anything built in the sea. The ice is real: a mine or a torpedo sub that meets a floe is shoved aside (it slides round the floe or is carried in front of it) and stays wherever the ice leaves it (sim/ice.ts; the same floes every run, no dice). The truck roads bend with the ground and sit into it (a cut on the uphill side, a lit bank on the other), and the trucks drive the bends: a runner’s road swings gently, a pop-up’s takes a shallow S from its bunker to the shore, so a truck takes a moment longer to reach its stop (both ends of every road are where they were). Nothing else in the play changes.',
  why: LOOK_WHY.replace('%s', 'the ice pack for the rest of chapter 3, and “if there is ice on the water … a mine or a submarine … should be pushed around and then stay there”; WHY_The truck roads bend with the ground and sit into it (a cut on the uphill side, a lit bank on the other), and the trucks drive the bends: a runner’s road swings gently, a pop-up’s takes a shallow S from its bunker to the shore, so a truck takes a moment longer to reach its stop (both ends of every road are where they were). Nothing else in the play changes.'),
};
const BACKDROP_C4: MapIteration = {
  date: '2026-12-11',
  log: 104,
  title: 'Europort yards, and roads that bend',
  what: 'The map is painted as a North Sea port: rough brownfield and scrub between separate industrial yards set at their own angles (tank farms, sheds, container stacks, rail sidings) rather than a grid, flare glows on the enemy side, a concrete quay with red gantry cranes on the friendly side, and grey-green water. The truck roads bend with the ground and sit into it (a cut on the uphill side, a lit bank on the other), and the trucks drive the bends: a runner’s road swings gently, a pop-up’s takes a shallow S from its bunker to the shore, so a truck takes a moment longer to reach its stop (both ends of every road are where they were). Nothing else in the play changes.',
  why: LOOK_WHY.replace('%s', 'Europort, “make it … less dense cause it’s just like showing like a grid right now”; WHY_The truck roads bend with the ground and sit into it (a cut on the uphill side, a lit bank on the other), and the trucks drive the bends: a runner’s road swings gently, a pop-up’s takes a shallow S from its bunker to the shore, so a truck takes a moment longer to reach its stop (both ends of every road are where they were). Nothing else in the play changes.'),
};

/** The truck rule's reach cut to 150 px (log v98, hub r35-harbor-trucks):
 *  on every map with missile trucks. */
const TRUCK_RANGE: MapIteration = {
  date: '2026-12-06',
  log: 98,
  title: 'Only point-blank trucks fire ballistics',
  what: 'A Missile Truck fires only ballistic missiles and drones when a ship is within 150 px of it (it was 260 px); further out it fires what it carries again: Hydras, cluster missiles, heavies, supersonics, guided missiles. A Rocket Truck that close still fires rockets, not its cluster missile. Bot numbers: docs/design/v3-playtest-fixes.md, “Log v98”.',
  why: 'Your answer on r35-harbor-trucks: shrink the range to about 150 px. At 260 px it changed most of Harbor Mouth’s trucks (they fire from 160-300 px) and made the map much easier.',
};

/** Trucks keep off each other, and the call-outs off the launchers (log
 *  v76): on every map. */
const NO_OVERLAP: MapIteration = {
  date: '2026-11-27',
  log: 76,
  title: 'Trucks keep clear of each other',
  what: 'A truck is never put down on another: a wave’s pop-up whose road is taken comes in by another road, and a truck about to sink into one on the road takes the lane beside it or waits a moment. The call-out cards rise (or move to the other corner) off any silo, rig, truck or siege gun they would cover.',
  why: 'Your Coves Watch run: “Trucks should not overlap each other… the rocket truck and ballistic missile truck were just on top of each other,” and “make sure [the notices] do not go in a place that is on top of enemy launchers so it isn’t hidden.”',
};

/** Torpedoes hit the carrier, and the subs aim at it (log v86): on every map
 *  with torpedo subs. */
const TORPEDO_CARRIER: MapIteration = {
  date: '2026-12-04',
  log: 86,
  title: 'Torpedoes hit the carrier',
  what: 'A torpedo that reaches the carrier explodes on it and costs it 3 hit points, like any other hit on it (they used to cross it without a mark). A sub within reach of the carrier sends its last torpedo at it, round a headland by a corner if one is in the way.',
  why: 'Your Island run, wave 3: “The attack submarine shot the torpedoes and they did not hit my carrier. They just overlapped and crossed over it. They should explode it,” and “make sure those attack submarines are aware where the carrier is and aiming for it though aiming around it if they need.”',
};

/** Napalm burns only the ground and the water (log v86). */
const NAPALM_GROUND: MapIteration = {
  date: '2026-12-04',
  log: 86,
  title: 'Napalm leaves the sky alone',
  what: 'The Carpet Strike’s burning row (Air Strike at level 3) hurts only what is on the ground or the water: trucks, boats, mines, rigs and the like. Missiles, drones and aircraft flying over it are no longer hit by the fire (the jet’s own guns still are).',
  why: 'Your Lee of Marrow run, wave 10: the Napalm “destroy missiles and drone like flying projectiles. It should only hurt like vehicles like things on the ground or like submarine.”',
};

/** The rollout, chapter 1 (log v80): the campaign plays these five maps'
 *  rebuilt waves and bosses, not only the Test Lab. */
const ROLLOUT_CH1: MapIteration = {
  date: '2026-11-29',
  log: 79,
  title: 'In the campaign now',
  what: 'The campaign’s chapter 1 plays this map’s rebuilt waves and boss rounds (what its Test Lab card plays), in place of the old ones; chapters 2–4 are unchanged for now. Your Test Lab tools can come along: Test Lab → Tools → “Campaign with Test Lab tools” plays the campaign with your Test Lab Armory, notes, and a Skip wave key on the pause menu.',
  why: 'Your call: “move the rebuilt maps into the campaign one chapter at a time, chapter 1 first,” and “make that like a setting where I can play the campaign … with my Test Lab settings,” with a level skip to speed it up.',
};

/** The rollout, chapters 2-4 (log v97): the campaign plays these fifteen
 *  maps' rebuilt waves and bosses, as chapter 1's since log v79. What is new
 *  is the map's line in data/rebuilt.ts (the briefing's one-time notice). */
const ROLLOUT_234 = (map: MapId): MapIteration => ({
  date: '2026-12-06',
  log: 97,
  title: 'Rolled out to the campaign',
  what: `The campaign plays this map’s rebuilt waves and boss rounds (what its Test Lab card plays) in place of the old ones. New when you replay it: ${REBUILT_NOTE[map] ?? ''} The map’s briefing says so once (“Rebuilt: …”). Your progress is kept: cleared maps, unlocks, best scores, Scrap, cards and levels. A run saved on the old map continues on its old waves, and a win on a map you have cleared pays a repeat clear, as before.`,
  why: 'Your OK on the hub (r36-rollout): “2, 3 and 4”, with the notes from your old-map runs married to the rebuilt maps (docs/design/v3-rollout-reconcile.md).',
});

/** Busier early waves (log v47): on every map rebuilt before it. */
const BUSY: MapIteration = {
  date: '2026-11-21',
  log: 47,
  title: 'Busier early waves',
  what: 'Waves 1–6 get a few extra filler drones from the far silos (2–5 a wave, mostly waves 1–3). They drop nothing, so pickups come as before.',
  why: 'Your chapter 2 notes: “more drones and easy things to kill… keep it busy.”',
};

/** Round 12, your chapter 2 notes (log v41), as it touched each map. */
const ROUND12 = (what: string): MapIteration => ({
  date: '2026-11-20',
  log: 41,
  title: 'Your chapter 2 notes fixed',
  what,
  why: 'Your chapter 2 runs (all Keep): subs over land, clusters splitting at the launcher, overlapping helicopters.',
});

export const MAP_HISTORY: Record<MapId, MapNotes> = {
  strait: {
    look: 'New look (log v104): the Gulf port-town backdrop, and the truck roads bend. Do the trucks, launchers and shells still stand out on it? In the campaign now (log v102): you clear The Strait by surviving wave 10, and waves 6-10 are gentler (fewer launches, a little slower). Is a first run with no Armory card now about three times in four through wave 10, and does the Afterburner Rush still feel like a hard boss worth the extra card?',
    history: [
      BACKDROP_C1,
      {
        date: '2026-12-08',
        log: 102,
        title: 'Eased for a fresh player',
        what: 'Waves 6-10 send about a quarter less (fewer drones, shells and guided missiles, smaller authored salvos, half the new enemies) and fly 7% slower. Waves 1-5 and the Afterburner Rush boss rounds are as they were. Since log v102 wave 10 survived clears the map: the boss rounds after it are a bonus (lives restored first), and winning them all finds one more Armory card.',
        why: 'A fresh player (no Armory) cleared map 1 2-27% of the time (your reset campaign lost The Strait on wave 9, then in boss round 2); the player chose to ease chapter 1 for new players before the public beta. Bot (“you”, no Armory, the campaign, 96 seeds), cleared (wave 10 survived): 32% → 75%.',
      },
      {
        date: '2026-12-02',
        log: 83,
        title: 'Wave 8 smoothed into wave 7',
        what: 'The far-east sub’s salvo of three shells now comes late in wave 7 (Down the lane) instead of wave 8. Wave 8 (Sweep east) keeps two shells from that sub and sends one shell fewer from the middle silo. Waves 1–6, 9 and 10 and the three boss rounds are as they were. In the bot’s hands wave 7 loses a little more and wave 8 a good deal less, so waves 7 to 10 climb in even steps.',
        why: 'You said yes to smoothing the spike: wave 7 lost 0.4 ships and wave 8 0.8, with wave 9 just under it.',
      },
      {
        date: '2026-12-02',
        log: 82,
        title: 'Waves 9 and 10 eased',
        what: 'Wave 9 (Ambush ahead) sends its two guided missiles one at a time, the second late in the wave, not as a pair, and takes a little more of the wave’s own fire. Wave 10 (Final approach) sends one guided missile instead of two and one shell fewer from the east end. Waves 1–8 and the three boss rounds are as they were. In the bot’s hands, ships lost on waves 9 and 10 fall by about a quarter, and the curve still climbs into the boss.',
        why: 'Your pause note in wave 9: “Hard for a new player might need to tone down wave 9 and 10 as i don’t want a new player to quit too early” (rated 5 for difficulty in all three runs, two lost on wave 10).',
      },
      {
        date: '2026-12-02',
        log: 81,
        title: 'Shells stay on a supersonic; an empty tap takes the pickup',
        what: 'A shell led at a supersonic is aimed no further than the ship the missile is landing on (it used to run on past the ship, over open water, and fly there). A tap with an empty rack takes a power-up or weapon in reach even when a drone is nearer your finger, instead of a dry click.',
        why: 'Your wave 5 and wave 6 notes: “the normal shells would fire wildly off course if the missile was for sure going to hit the cargo ship”; “when I was tapping the water and had no ammo that I could not pickup my power up”.',
      },
      ROLLOUT_CH1,
      NO_OVERLAP,
      {
        date: '2026-11-17',
        log: 26,
        title: 'Rebuilt to the wave rules; the Rush rises',
        what: 'The map itself is unchanged (open water, one enemy shore). Its waves were rebuilt as nine encounters with a quiet first third, and the Afterburner Rush boss now rises each round: 7, 9, then 10 sprint swarms, each with a Hydra behind it.',
        why: 'Your round 1 call: keep the Strait’s design, but make its waves follow the rules; the boss was the same every round.',
      },
    ],
  },
  kesh: {
    look: 'New look (log v104): the Gulf port-town backdrop, and the truck roads bend. Do the trucks, launchers and shells still stand out on it? In the campaign now (log v102): waves 5-10 are gentler for a player with no Armory card, the Hook’s shells still land at the apex; wave 10 survived clears the map, the Drone Storm after it is the boss round. Is it a step up from The Strait but clearable on a first try or two?',
    history: [
      BACKDROP_C1,
      {
        date: '2026-12-08',
        log: 102,
        title: 'Eased for a fresh player',
        what: 'Waves 5-10 send about a third less (fewer drones, shells and guided missiles, smaller salvos off the Hook’s silos, half the new enemies) and fly 10% slower; waves 1-4 and the boss rounds are as they were. Since log v102 wave 10 survived clears the map: the boss rounds after it are a bonus (lives restored first), and winning them all finds one more Armory card.',
        why: 'A fresh player (no Armory) cleared map 1 2-27% of the time (your reset campaign lost The Strait on wave 9, then in boss round 2); the player chose to ease chapter 1 for new players before the public beta. Bot (“you”, no Armory, the campaign, 96 seeds), cleared (wave 10 survived): 18% → 71%.',
      },
      TRUCK_RANGE,
      ROLLOUT_CH1,
      NO_OVERLAP,
      BUSY,
      {
        date: '2026-11-19',
        log: 30,
        title: 'A climb, not a cliff',
        what: 'Fire moved from waves 9–10 to waves 2–6. From wave 3 shells hit the ship in the turn (your Point Defense ate the drones), and wave 10 is lighter.',
        why: 'Your v29 replay: nothing happened for nine waves, then everything landed on wave 10 (fun dropped from 4 to 3).',
      },
      {
        date: '2026-11-19',
        log: 29,
        title: 'A harder Drone Storm; smooth frigates',
        what: 'The Drone Storm boss sends shells and guided missiles with its swarms, more each round. Frigates round the hook smoothly.',
        why: 'Your note: the boss was “way too easy” (lost 0, 0, 1); frigates jittered on the turn.',
      },
      {
        date: '2026-11-18',
        log: 28,
        title: 'Rebuilt to the map and wave rules',
        what: 'One encounter a wave, aimed at the ship in the hook’s turn under the south silo, and a Drone Storm boss that rises each round.',
        why: 'It was far too easy: the bot won 96% with your Armory.',
      },
    ],
  },
  marrow: {
    look: 'New look (log v104): the Gulf port-town backdrop, and the truck roads bend. Do the trucks, launchers and shells still stand out on it? In the campaign now (log v102): waves 6-10 are gentler for a player with no Armory card; wave 10 survived clears the map, the boss rounds after it earn an extra card. Does the radar tower still matter in the late waves, and are the losses still spread rather than a cliff at wave 9?',
    history: [
      BACKDROP_C1,
      {
        date: '2026-12-08',
        log: 102,
        title: 'Eased for a fresh player',
        what: 'Waves 6-9 send about a quarter less and wave 10 a fifth less (fewer launches, smaller salvos, half the new enemies), all 7% slower; the radar tower, waves 1-5 and the boss rounds are as they were. Since log v102 wave 10 survived clears the map: the boss rounds after it are a bonus (lives restored first), and winning them all finds one more Armory card.',
        why: 'A fresh player (no Armory) cleared map 1 2-27% of the time (your reset campaign lost The Strait on wave 9, then in boss round 2); the player chose to ease chapter 1 for new players before the public beta. Bot (“you”, no Armory, the campaign, 96 seeds), cleared (wave 10 survived): 24% → 69%.',
      },
      NAPALM_GROUND,
      ROLLOUT_CH1,
      NO_OVERLAP,
      BUSY,
      {
        date: '2026-11-20',
        log: 32,
        title: 'A sturdier radar tower',
        what: 'The tower takes 3 missile or shell hits, not 2 (a heavy still takes it at once). Waves 7–10 send 10% more fire to make up for it.',
        why: 'Round 8: on your v29 replay the tower fell on wave 4; you wanted it to last.',
      },
      {
        date: '2026-11-19',
        log: 30,
        title: 'A climb, not a cliff',
        what: 'Fire moved from waves 9–10 to waves 2–6, so the map climbs instead of saving everything for the end.',
        why: 'Your v29 replay: nothing lost for most of the map, then 1, 1, 2, 2 and out on wave 10.',
      },
      {
        date: '2026-11-19',
        log: 29,
        title: 'The radar slows the enemy',
        what: 'Every enemy inside the radar’s sweep slows down, instead of your shots flying faster there.',
        why: 'Your idea: a slow-down field makes the tower a place you defend and use, not a stat you don’t notice.',
      },
      {
        date: '2026-11-18',
        log: 28,
        title: 'Rebuilt to the map and wave rules',
        what: 'One encounter a wave, the radar tower on the island as the enemy’s target, and a Hydra Bloom boss that rises each round.',
        why: 'It was far too easy: the bot won 96% with your Armory.',
      },
    ],
  },
  gauntlet: {
    look: 'New look (log v104): the Gulf port-town backdrop, and the truck roads bend. Do the trucks, launchers and shells still stand out on it? In the campaign now (log v102): waves 4-10 are gentler for a player with no Armory card; the shore you turn from still fires at the ships coming in. Wave 10 survived clears the map, the Rocket Convoy is the boss round. Is it clearable now on a first few tries, and still the crossfire map?',
    history: [
      BACKDROP_C1,
      {
        date: '2026-12-08',
        log: 102,
        title: 'Eased for a fresh player',
        what: 'Waves 4-10 send about a third less (fewer launches, smaller salvos from both shores, half the new enemies) and fly 8% slower; waves 1-3 and the Rocket Convoy boss rounds are as they were. Since log v102 wave 10 survived clears the map: the boss rounds after it are a bonus (lives restored first), and winning them all finds one more Armory card.',
        why: 'A fresh player (no Armory) cleared map 1 2-27% of the time (your reset campaign lost The Strait on wave 9, then in boss round 2); the player chose to ease chapter 1 for new players before the public beta. Bot (“you”, no Armory, the campaign, 96 seeds), cleared (wave 10 survived): 0% → 65% (no fresh run got past wave 9).',
      },
      ROLLOUT_CH1,
      NO_OVERLAP,
      {
        date: '2026-11-17',
        log: 26,
        title: 'Rebuilt to the wave rules; the Rocket Convoy builds',
        what: 'Wave 8’s jump is gone and the danger is on the way in. The Rocket Convoy boss builds up over its rounds: 3 trucks a column and one swarm, then 3 and two, then 4 and two smaller swarms.',
        why: 'The checks found a cliff at wave 8, and the boss sent the same every round.',
      },
    ],
  },
  harbor: {
    look: 'New look (log v104): the Gulf port-town backdrop, and the truck roads bend. Do the trucks, launchers and shells still stand out on it? In the campaign now (log v102): the chapter’s last map is much gentler for a player with no Armory card (fewer shells at the neck in waves 6-10); wave 10 survived clears the map, the Breakout is the boss round. Is it the hardest of chapter 1 but clearable, and does the neck still feel like the danger?',
    history: [
      BACKDROP_C1,
      {
        date: '2026-12-08',
        log: 102,
        title: 'Eased for a fresh player',
        what: 'Waves 3-5 send 40% less, waves 6-10 about half (the fewest shells at the neck, smaller salvos, none of the planner’s new enemies; its supersonics, heavies, clusters and mothership thinned, each still on its own debut wave), all a little slower (8-14%). Waves 1-2 and the Breakout boss rounds are as they were. Since log v102 wave 10 survived clears the map: the boss rounds after it are a bonus (lives restored first), and winning them all finds one more Armory card.',
        why: 'A fresh player (no Armory) cleared map 1 2-27% of the time (your reset campaign lost The Strait on wave 9, then in boss round 2); the player chose to ease chapter 1 for new players before the public beta. Bot (“you”, no Armory, the campaign, 96 seeds), cleared (wave 10 survived): 0% → 58% (no fresh run got past wave 9).',
      },
      TRUCK_RANGE,
      ROLLOUT_CH1,
      NO_OVERLAP,
      {
        date: '2026-11-18',
        log: 27,
        title: 'A lighter boss round 3; supersonics shootable sooner',
        what: 'The Breakout’s third round sends one sub salvo into the neck, not two. A supersonic can be shot 0.4 s after launch, not 1.1 s (it still lands when it did).',
        why: 'Your playtest: the boss cost 2, 0, 4 and round 3 ended the run; “the invincibility of the super sonic missile is just a tad too long”.',
      },
      {
        date: '2026-11-17',
        log: 25,
        title: 'Rebuilt to the wave rules',
        what: 'Waves 4–7 send their full attack again, a 5 s calm comes before wave 10, and the Breakout adds sub salvos into the neck where the convoy bunches.',
        why: 'The checks found waves 4–7 a third light: the neck’s encounter replaced more than it sent.',
      },
    ],
  },
  island: {
    look: 'New look (log v104): jungle islands with pockets of city, and the truck roads bend. Do the trucks, launchers and shells still stand out on it? In the campaign now (log v103, eased for a player coming from chapter 1): waves 6-10 draw fewer new enemies (fewer attack helicopters), and from wave 7 a little less fire; waves 1-5 and the Gunship Wall (the boss rounds after wave 10) are as they were. With the Armory you bring from chapter 1, is the chapter’s first map about a clear in three tries at first, and do the helicopters still make it the Island?',
    history: [
      BACKDROP_C2,
      {
        date: '2026-12-08',
        log: 103,
        title: 'Eased for a chapter-1 graduate',
        what: 'Waves 6-10 draw a quarter fewer of the planner’s new enemies (so fewer attack helicopters, still every one of them a helicopter), and waves 7-10 send 8% fewer drones, shells and guided missiles and 10% smaller authored salvos. Waves 1-5 and the Gunship Wall boss rounds (the bonus) are as they were. Logs before v103 replay as they were.',
        why: 'The player chose to ease chapter 2 for a player coming from chapter 1 (r42-ch2-fresh); graduate Armory cleared 33% → 64% (the “you” bot, the campaign, 96 seeds). Log v101 had tuned chapter 2 harder against a mid-game Armory (Quick Reload 5, Plating 3, Supply Lines 4); a player leaving chapter 1 holds about Quick Reload 4, Plating 1, Supply Drops 1.',
      },
      {
        date: '2026-12-06',
        log: 98,
        title: 'The Gunship Wall from every side',
        what: 'The boss’s helicopters no longer all fly in along one line: each comes in on its own, a moment after the one before, the outer ones off the left and right edges and the middle ones straight down from the top, and leaves the way it came. On station they stand in two staggered rows, every other one 100 px further back, so no two ever overlap, coming in or on station. Each fires 3 volleys (was 4), 1.6 s after the one to its left (was 0.75 s): spread out, one shot no longer takes two stacked helicopters, so the boss got harder until this was eased. Bot (every run to the boss): 0.68 / 1.42 / 1.91 ships a round before, 0.47 / 1.28 / 2.10 now.',
        why: 'Your Island win, boss round 3: “the helicopters all come in one line, they should come from multiple directions, and they overlap each other so it looks like one is actually two or three”; your answer on r38-island-gunships: several directions in, a staggered wall on station, never overlapping.',
      },
      ROLLOUT_234('island'),
      TORPEDO_CARRIER,
      NO_OVERLAP,
      BUSY,
      ROUND12('Torpedo subs surface only on clear water with a torpedo line to a lane. Your Gunship Pair’s helicopters fly 270 px apart.'),
      {
        date: '2026-11-20',
        log: 36,
        title: 'Your playtest notes',
        what: 'Attack helicopters fire whenever they are on screen (5 HP). The torpedo sub stays under water and can’t be hit; it fires 2 slower, clearer torpedoes.',
        why: 'Your playtest: the helicopter “should just start hitting targets”; the sub “should not be able to be attacked, only their torpedoes”.',
      },
      {
        date: '2026-11-20',
        log: 34,
        title: 'Its own threat: attack helicopters',
        what: 'From wave 6 the wave’s new enemies are attack helicopters off the island, as in the Gunship Wall boss.',
        why: 'The Island and the Behemoth Run shared a best kit: each map needed its own question.',
      },
      {
        date: '2026-11-20',
        log: 32,
        title: 'Debut waves for the Narrows enemies',
        what: 'Waves 3–5 are the Torpedo Sub’s, Armored Drone’s and Scavenger Drone’s debut waves, each with drones only around it, under a “NEW · The Narrows” banner.',
        why: 'Your round 1 rule: every new enemy gets a debut before it mixes in.',
      },
      {
        date: '2026-11-19',
        log: 31,
        title: 'Rebuilt to the map and wave rules',
        what: 'The enemy island beside both lanes is the problem: its two silos fire with almost no warning, and a third of the ships take the fast north lane under the far shore. The Gunship Wall boss rises each round.',
        why: 'Chapter 2 starts: each map gets its own problem and a climbing boss.',
      },
    ],
  },
  behemoth: {
    look: 'New look (log v104): jungle islands with pockets of city, and the truck roads bend. Do the trucks, launchers and shells still stand out on it? In the campaign now (log v103, eased for a player coming from chapter 1): log v101’s extra fire at the convoy is gone again (the swarms, the headland’s shell and missile, the sub by your own shore), and waves 8-10 draw half the new enemies; the tanker’s strikes and the boss rounds (after wave 10) are as they were. Can you keep the tanker alive with the Armory you bring from chapter 1, and is it still the tanker map?',
    history: [
      BACKDROP_C2,
      {
        date: '2026-12-08',
        log: 103,
        title: 'Eased for a chapter-1 graduate',
        what: 'Log v101’s added fire is left out again (a swarm off the west silo on wave 4 and the east silo on wave 6, the south-east headland’s shell on wave 5 and guided missile on wave 8, the sub salvo by your own shore on wave 9), and waves 8-10 draw half the planner’s new enemies. Waves 1-3, the tanker’s strikes and jets, and the boss rounds (the bonus) are as they were. Logs 101-102 replay with v101’s fire.',
        why: 'The player chose to ease chapter 2 for a player coming from chapter 1 (r42-ch2-fresh); graduate Armory cleared 51% → 61% (the “you” bot, the campaign, 96 seeds). Log v101 had tuned chapter 2 harder against a mid-game Armory (Quick Reload 5, Plating 3, Supply Lines 4); a player leaving chapter 1 holds about Quick Reload 4, Plating 1, Supply Drops 1.',
      },
      {
        date: '2026-12-08',
        log: 101,
        title: 'A little more fire in waves 4-10',
        what: 'A small nudge: waves 4-10 send a little more of the map’s own fire at the convoy, never at the tanker: a swarm off the west silo (wave 4) and the east silo (wave 6), a shell (wave 5) and a guided missile (wave 8) from the south-east headland behind the convoy, a sub salvo by your own shore (wave 9). Waves 1-3, the tanker’s strikes and the boss are as they were.',
        why: 'The player chose to tune chapter 2 into the band before the public beta (r40-ch2-bands: “Tune chapter 2 now, you play it after”); bot read (the rebased Armory, 192 seeds, skip 1-5 / every wave) 73% / 71% → 66% / 66%.',
      },
      {
        date: '2026-12-06',
        log: 98,
        title: 'Jets and a red sub pack every round',
        what: 'Each boss round now brings a pack of the red boss subs (dark red hull, red bands, torpedoes 1.5 times as fast, each firing one to three) beside the big lead sub with its fan of five: 2 subs in round 1, then 3 and 3. They come up only on open water, clear of land. To keep it fair there are fewer strike jets: 1, then 3, then 4 (was 5, 6, 7), the heavy cruise missile at the tanker in round 1 only, and no guided missile. Bot (every run to the boss): 0.88 / 1.69 / 2.35 ships a round before, 1.25 / 1.01 / 1.04 now.',
        why: 'Your answer on r38-behemoth-boss: “Both: jet strike and a red sub pack each round, re-tuned.” The rebuilt boss had kept only the lead sub, and the pack you asked to make harder was gone.',
      },
      ROLLOUT_234('behemoth'),
      {
        date: '2026-12-05',
        log: 90,
        title: 'A harder Wolf Pack',
        what: 'In the boss rounds the attack subs look different (a dark red hull with red bands) and their torpedoes run 1.5 times as fast (the fast amber ones stay as they were; torpedoes in the normal waves are unchanged). Each pack sub fires one to three torpedoes, and a larger lead sub surfaces between the packs and fires a fan of five at once: one in round 1, two in rounds 2 and 3. The boss intro now reads “All ship lives restored” instead of “Back to 6 ships”.',
        why: 'Your Behemoth Run win, boss rounds 0 ships lost: “I think the boss round was a little too easy … maybe have one like larger attack submarine that shoots a lot of them but maybe the torque could be a little faster just for the boss round,” and “it still says back to six ships. It should just say like lives fully restored.”',
      },
      TORPEDO_CARRIER,
      NO_OVERLAP,
      BUSY,
      ROUND12('Cluster missiles can’t split for their first 1.3 s, so one fired next to the ships can be shot. The Shield bubble fits the supertanker.'),
      {
        date: '2026-11-20',
        log: 36,
        title: 'No torpedo sub before wave 6',
        what: 'No Torpedo Sub before wave 6, and torpedoes are slower (40) and clearer.',
        why: 'Your run: 3 of your 5 early losses were one hit on the tanker, which counts 3.',
      },
      {
        date: '2026-11-20',
        log: 34,
        title: 'A strike on the tanker',
        what: 'From wave 4 jets and heavies go for the supertanker. The boss is a jet-led strike on the tanker in place of most of the Wolf Pack’s subs.',
        why: 'Your answer: a boss the Shield doesn’t stop, since the Island and the Behemoth shared a best kit.',
      },
      {
        date: '2026-11-19',
        log: 31,
        title: 'Rebuilt to the map and wave rules',
        what: 'A slow supertanker sails under the enemy shore and most aimed fire goes for it. Sunk, it counts 3 ships; home, every ship is repaired and a weapon drops.',
        why: 'Chapter 2 starts: each map gets its own problem and a climbing boss.',
      },
    ],
  },
  needle: {
    look: 'New look (log v104): jungle islands with pockets of city, and the truck roads bend. Do the trucks, launchers and shells still stand out on it? In the campaign now (log v103, eased for a player coming from chapter 1): some of log v101’s extra fire is gone again (waves 6, 8 and 9’s, and wave 10’s shells and missile); waves 4, 5 and 7 keep theirs and wave 10 its swarm into the queue. Does the queue at the mouth still feel like the danger, and is it clearable with the Armory you bring from chapter 1?',
    history: [
      BACKDROP_C2,
      {
        date: '2026-12-08',
        log: 103,
        title: 'Eased for a chapter-1 graduate',
        what: 'Part of log v101’s added fire is left out again: wave 6’s two shells, swarm and missile at the lead ship, wave 8’s shells, missile and swarm, wave 9’s cluster and swarm over the queue, and wave 10’s two shells and missile. Waves 4, 5 and 7 keep theirs, wave 10 its swarm into the queue; the armored walls, the shared waves and the Shield Wall (the bonus) are as they were. Logs 101-102 replay with all of v101’s fire.',
        why: 'The player chose to ease chapter 2 for a player coming from chapter 1 (r42-ch2-fresh); graduate Armory cleared 31% → 58% (the “you” bot, the campaign, 96 seeds). Log v101 had tuned chapter 2 harder against a mid-game Armory (Quick Reload 5, Plating 3, Supply Lines 4); a player leaving chapter 1 holds about Quick Reload 4, Plating 1, Supply Drops 1.',
      },
      {
        date: '2026-12-08',
        log: 101,
        title: 'More fire into the queue, waves 4-10',
        what: 'Waves 4-10 send more of the map’s own fire into the queue at the mouth: shells from the north headland (waves 4, 5, 6, 8, 10), a cluster over the queue on waves 7 and 9, more swarms from the south headland and the west silo, and a guided missile at the lead ship from the east or west silo (waves 6, 8, 10). No new enemy; waves 1-3 and the Shield Wall are as they were.',
        why: 'The player chose to tune chapter 2 into the band before the public beta (r40-ch2-bands: “Tune chapter 2 now, you play it after”); bot read (the rebased Armory, 192 seeds, skip 1-5 / every wave) 78% / 82% → 68% / 64%.',
      },
      ROLLOUT_234('needle'),
      NO_OVERLAP,
      BUSY,
      ROUND12('The east torpedo sub spot moved so a sub surfaces on clear water with a line to the lane.'),
      {
        date: '2026-11-20',
        log: 35,
        title: 'Rebuilt to the map and wave rules',
        what: 'One encounter a wave at the convoy queued at the mouth, small walls of armored drones from wave 4, and the Shield Wall boss rising each round.',
        why: 'Chapter 2: the first map inside the 50–70% band for the bot with your Armory, with its own best kit.',
      },
    ],
  },
  archipelago: {
    look: 'New look (log v104): jungle islands with pockets of city, and the truck roads bend. Do the trucks, launchers and shells still stand out on it? In the campaign now (log v103, eased for a player coming from chapter 1): log v101’s extra sub salvos, shells and missiles are gone again, and waves 8-10 draw half the new enemies (fewer motherships, each still with its Scavenger); the Supply Raid (the boss rounds after wave 10) is as it was. Do you still read where each launch comes from, through the gaps and from behind?',
    history: [
      BACKDROP_C2,
      {
        date: '2026-12-08',
        log: 103,
        title: 'Eased for a chapter-1 graduate',
        what: 'Every launch log v101 added is left out again (the sub salvos in the gaps, the far shore’s shells, the islets’ swarms and guided missiles), and waves 8-10 draw half the planner’s new enemies (every one still a drone mothership with a Scavenger escort). Waves 1-3, the map’s own fire from the islets, gaps and behind, and the Supply Raid boss rounds (the bonus) are as they were. Logs 101-102 replay with v101’s fire.',
        why: 'The player chose to ease chapter 2 for a player coming from chapter 1 (r42-ch2-fresh); graduate Armory cleared 28% → 58% (the “you” bot, the campaign, 96 seeds). Log v101 had tuned chapter 2 harder against a mid-game Armory (Quick Reload 5, Plating 3, Supply Lines 4); a player leaving chapter 1 holds about Quick Reload 4, Plating 1, Supply Drops 1.',
      },
      {
        date: '2026-12-08',
        log: 101,
        title: 'More through the gaps, waves 4-10',
        what: 'Waves 4-10 send more of the map’s own fire: sub salvos through the gaps and from behind (waves 5, 6, 7, 9, 10), shells off the far shore (waves 4, 8), a swarm off the middle islet (waves 4, 8) and guided missiles off the islets (waves 7, 9, 10). No new enemy; waves 1-3 and the Supply Raid are as they were.',
        why: 'The player chose to tune chapter 2 into the band before the public beta (r40-ch2-bands: “Tune chapter 2 now, you play it after”); bot read (the rebased Armory, 192 seeds, skip 1-5 / every wave) 74% / 71% → 66% / 63%.',
      },
      ROLLOUT_234('archipelago'),
      NO_OVERLAP,
      BUSY,
      {
        date: '2026-11-20',
        log: 37,
        title: 'Rebuilt to the map and wave rules',
        what: 'A chain of enemy islets lines the lane; fire comes from the islets, the gaps, the far shore and behind, and the west end is the danger stretch. Drone motherships with Scavenger escorts from wave 4. The Supply Raid boss comes from every side.',
        why: 'Chapter 2: every map gets its own problem and its own best kit.',
      },
    ],
  },
  saltgate: {
    look: 'New look (log v104): jungle islands with pockets of city, and the truck roads bend. Do the trucks, launchers and shells still stand out on it? In the campaign now (log v103, eased for a player coming from chapter 1): log v101’s extra fire on waves 7-9 and wave 10’s sub salvo are gone again; wave 6’s shells and wave 10’s missiles, shells and swarm still go for the ship held in a lock, and the Gatecrashers (the boss rounds after wave 10) are as they were. As the chapter’s last map, is it the hardest of chapter 2 but clearable with the Armory you bring from chapter 1?',
    history: [
      BACKDROP_C2,
      {
        date: '2026-12-08',
        log: 103,
        title: 'Eased for a chapter-1 graduate',
        what: 'Part of log v101’s added fire is left out again: wave 7’s sub salvo, missile and swarm, wave 8’s shells, missile and swarm at the locks, wave 9’s sub salvo, missile and swarm, and wave 10’s sub salvo. Wave 6’s two shells at the lock and wave 10’s two guided missiles, shore shells and swarm stay; the Rocket Trucks, the locks and the Gatecrashers boss (the bonus) are as they were. Logs 101-102 replay with all of v101’s fire.',
        why: 'The player chose to ease chapter 2 for a player coming from chapter 1 (r42-ch2-fresh); graduate Armory cleared 29% → 51% (the “you” bot, the campaign, 96 seeds). Log v101 had tuned chapter 2 harder against a mid-game Armory (Quick Reload 5, Plating 3, Supply Lines 4); a player leaving chapter 1 holds about Quick Reload 4, Plating 1, Supply Drops 1.',
      },
      {
        date: '2026-12-08',
        log: 101,
        title: 'More fire at the locks, waves 6-10',
        what: 'Waves 6-10 send more of the map’s own fire at the ship held in a lock: shells off the east and west shores (waves 6, 8, 10), sub salvos at the chambers (waves 9, 10), guided missiles off the silo over the west lock and the east shore (waves 8, 9, 10), a swarm off the east lock’s silo (waves 8, 10); wave 7, the jet’s, gets a salvo, a missile and a swarm at the convoy, not at the locks. No new enemy; waves 1-5 and the Gatecrashers are as they were.',
        why: 'The player chose to tune chapter 2 into the band before the public beta (r40-ch2-bands: “Tune chapter 2 now, you play it after”); bot read (the rebased Armory, 192 seeds, skip 1-5 / every wave) 92% / 86% → 62% / 58%.',
      },
      TRUCK_RANGE,
      {
        date: '2026-12-06',
        log: 97,
        title: 'The locks look like locks',
        what: 'Each lock has a pair of mitre gates at either end, two timber leaves that meet in a vee and fold back against the walls: the gate behind the ships swings shut as the wait starts, the far one swings open when it ends. Over the 6 s the water in the chamber moves: the west lock lifts ships from the sea up to the lake (the water brightens, the dark wet band on the walls drowns, the hulls grow a little and their shadows shorten), the east lock lowers them to the sea again (the reverse), and the chamber settles back for the next ships. The call under each lock says ▲ RISING or ▼ LOWERING with its countdown. Drawing only (no new log version): the waits, the gates\' timing and every wave are exactly as before.',
        why: 'Your note (r38-saltgate-lock, “the look only”): “make it look like the water is going up and down … just like a real canal”.',
      },
      ROLLOUT_234('saltgate'),
      {
        date: '2026-12-05',
        log: 92,
        title: 'Subs fire, the Nuke takes them, trucks close in fire ballistics',
        what: 'A torpedo sub with no ship in sight when it fires (the convoy gone on through the first lock) sends its torpedoes across the lane instead of none. The Nuke destroys every enemy, the sub surfaced or under its periscope too. The boss’s subs come up only where the whole hull is on open water (one came up against the bank by the first lock). A Missile Truck within 260 px of a ship fires only ballistic missiles and drones; a Rocket Truck that close fires rockets, not its cluster missile. Bot numbers: docs/design/v3-playtest-fixes.md, “Log v92”.',
        why: 'Your notes: “it showed up and didn’t shoot any torpedo”, “the nuke should destroy it whether to platform or not”, “the attack submarines on this boss man are still overlapping on the land”, “it is unfair for them to shot hydra, cluster bomb, big bombs, & hyper missile extremely close to the cargo ships”.',
      },
      {
        date: '2026-11-29',
        log: 78,
        title: 'The boss: raised a little',
        what: 'Same parade of ordinary Missile Trucks, more missiles: lone strays 6 / 9 / 4 a round (3 / 3 / 1) and more missiles a truck (4 / 5 / 6, was 3 / 4 / 4). Bot, your usual Armory, 96 seeds: boss rounds lose 0.8 / 1.4 / 1.9 ships (0.5 / 1.0 / 1.2 before), map won 59% (78%).',
        why: 'Your call on the hub: “Raise the boss a little”.',
      },
      NO_OVERLAP,
      {
        date: '2026-11-26',
        log: 71,
        title: 'The boss: the normal truck, and easier',
        what: 'The parade’s trucks are the ordinary Missile Truck now (the one the waves use), not the custom 4-hit truck: nothing hits them, so the counter is shooting each missile in the air. Same column, same patterns. Easier: round 1 ripples of 5, a lighter round 3. Bot, your usual Armory, 96 seeds: boss rounds lose 0.5 / 1.0 / 1.4 ships (0.9 / 1.4 / 2.0 before).',
        why: 'Your note after playing it: “a bit too hard … use the normal truck that you cannot attack and not these custom vehicles”.',
      },
      {
        date: '2026-11-23',
        log: 62,
        title: 'The boss: a real Missile Truck parade',
        what: 'The Gatecrashers’ Missile Trucks drive the road behind the silos left to right, a truck every 1–3 s, and never stop: they raise and fire their missiles on the move, in patterns that build each round (ripples, then synchronized pairs, then the rolling barrage down the whole column). A truck takes 4 hits, and the parade drives on past its wrecks.',
        why: 'Your play of the v46 boss: “this boss is really bad”; you pictured “a row of trucks going in a parade from the left to the right”, firing without stopping.',
      },
      BUSY,
      {
        date: '2026-11-21',
        log: 46,
        title: 'The boss: a missile truck parade',
        what: 'The Gatecrashers are a parade of Missile Trucks: each raises one big ballistic missile and lobs it at a ship held at a lock gate. Round 1: a column of 8; round 2: 9 on both banks; round 3: 10 at both locks, up to 7 missiles in the air.',
        why: 'Your review: “I thought this would be the ballistic missile trucks… a parade of them shooting off the ballistic missiles.”',
      },
      {
        date: '2026-11-20',
        log: 42,
        title: 'The Gatecrashers: trucks at the locks',
        what: 'The boss became columns of Rocket Trucks along both banks firing at the ships held in the locks. No torpedo subs on Saltgate; Rocket Trucks at the locks are its signature from wave 4, and the early waves have more going on.',
        why: 'Your chapter 2 run lost in boss round 2; you asked for a mass truck assault on the ships bunched at the locks.',
      },
      {
        date: '2026-11-20',
        log: 38,
        title: 'Rebuilt to the map and wave rules',
        what: 'Two locks hold each ship still under an enemy silo; nine of ten waves aim “at the lock”. A strike on the locks from wave 4 and a Run the Canal boss.',
        why: 'Chapter 2’s last map: fire from close range at ships that can’t move.',
      },
      {
        date: '2026-11-16',
        log: 24,
        title: 'The locks no longer jam',
        what: 'A lock admits only what its chamber holds and shuts on time; frigates berth beside the canal instead of opening a gate.',
        why: 'The locks jammed at higher flow and frigates held the gates open.',
      },
    ],
  },
  battery: {
    look: 'New look (log v104): a northern fjord, and the truck roads bend. Do the guns and the jets still stand out against the snow? In the campaign now: the enemy goes for your two shore guns first (a gun knocked out leaves the east open for 12 s), wave 3\'s shell cliff is gone, and the Blackout grows each round with stealth jets from the sides, the top and straight down, each warned by an orange path. Is it still "pretty hard" (your r34-battery note), and do the guns earn their place now that they draw the fire?',
    history: [
      BACKDROP_FJORD,
      ROLLOUT_234('battery'),
      {
        date: '2026-12-06',
        log: 94,
        title: 'Boss jets from every direction',
        what: 'In the Blackout (the boss rounds) the stealth jets no longer all cross from left or right. Each round mixes three entries in its own order: from the side along the convoy as before; in off the top edge, then a turn onto the convoy\'s line and a run along it, east or west; and straight down from the top across the lane over one ship. Where a jet comes on changes from pass to pass. Every pass is warned of 1.6 s ahead: its whole path drawn over the dark, chevrons at its edge and "STEALTH RUN". The jets come a little closer together (8 / 9 / 10 a round, from 7 / 8 / 9) so the boss stays about as hard: bot, your usual Armory, 96 seeds, ships lost a boss round 0.46 / 0.75 / 0.93 (0.39 / 0.70 / 1.05 before). Waves 1-10 are unchanged.',
        why: 'Your note in the boss round: "they should come in from multiple ... someone can come in from the top and then turn in ... or just go from top to the bottom ... it\'s very boring just coming from left to right."',
      },
      {
        date: '2026-12-05',
        log: 91,
        title: 'Shore guns redrawn',
        what: 'The two allied guns were a circle and a line. Now each is a coastal gun on an eight-sided concrete pad with a sandbag lip and holding-down bolts; on its turning ring a curved shield plate, a breech block, and a long barrel with two bands and a muzzle brake. When it fires the barrel kicks back and the brake throws a flash and a puff of smoke. Knocked out, it goes dark with a short, drooping barrel under the smoke. Drawing only: the guns fire, reach and go down exactly as before.',
        why: 'Your note on wave 3: "make the guns a little more detailed, more interesting; they\'re too simple right now; fit the theme a little better."',
      },
      TORPEDO_CARRIER,
      NO_OVERLAP,
      {
        date: '2026-11-24',
        log: 67,
        title: 'Blackout is always dark',
        what: 'The Blackout boss no longer drops a star shell: it is night for the whole round, lit only by your lamp, launch flashes and blasts. Same jets, same shells and heavies at the guns. Bot, your usual Armory, 96 seeds: wins 60% (58% before), boss rounds 0.53 / 0.67 / 0.90 (0.68 / 0.77 / 1.18).',
        why: 'Your note: "Change the boss mode to not include that light power up. It should always be dark."',
      },
      BUSY,
      {
        date: '2026-11-21',
        log: 45,
        title: 'Rebuilt to the map and wave rules',
        what: 'Two allied shore guns cover the east of the lane; enemy shells and heavies go for them first, and a gun knocked out leaves the east open for 12 s. Wave 3’s shell cliff is gone. The Blackout boss rises (dark jets 7 / 8 / 9). Chapter 3’s five new enemies debut on waves 2–6.',
        why: 'Your three Battery runs: lost mostly to shells, 4 ships in wave 3 alone.',
      },
    ],
  },
  sowers: {
    look: 'New look (log v104): pack ice that shoves mines and torpedo subs aside, and the truck roads bend. Can you see where the ice will push a mine, and is it fun rather than confusing? In the campaign now: stealth bombers fly further up-current and sow 200-300 px ahead of the convoy, so their mines stay hidden until they drift inside the faint ring round a ship (no more popping up as they land); a ship stops by itself for a mine it can see, and the bombers drop missiles on stopped ships (one more each; the lead bomber of a Carpet Run vee carries one too). Do the bombers\' mines now surprise you at the ring, and does it feel as hard as before?',
    history: [
      BACKDROP_ICE,
      {
        date: '2026-12-06',
        log: 99,
        title: 'Bombers sow further out',
        what: 'A stealth bomber flies 120 px further up-current (over open water north of the lane) and lays its mines 200-300 px ahead of a ship (was 60-130), so they drift onto the ships\' course unseen and surface only at the ring, as the chutes\' do (0 of about 370 a run\'s worth in sight as laid in waves 4-10, was 337 of 355). A mine seen 150 px out gives more warning than one popping up beside a ship, so to keep the map as hard each wave bomber carries one guided missile more for the ships its mines stop (4), and the lead bomber of each Carpet Run vee one (none before). Bot, rebased Armory, campaign, 96 seeds: won 63% before and after; ships lost in waves 1-10 3.59 / 3.59; boss rounds 0.91 / 1.43 / 1.66 before, 0.96 / 1.46 / 1.58 after.',
        why: 'Your call on r36-bomber-mines: "Sow further out". The bombers sowed inside the ring, so most of their mines popped up the moment they landed.',
      },
      ROLLOUT_234('sowers'),
      {
        date: '2026-12-06',
        log: 93,
        title: 'Mines show inside a ring round each ship; jets in the boss',
        what: 'A mine, from a chute or a stealth bomber, stays hidden until it drifts within 150 px of a ship (the faint dashed ring round each ship), then pops up with a splash and a red ring; the ship stops by itself if it is in its way, or you shoot it. A mine laid unseen shows only a ripple and MINES IN THE WATER at its chute, or MINES SOWN over a bomber; no splash where it went in. The Carpet Run brings stealth jets (1, 2, 2 a round, no warning) and a vee of bombers more (3, 4, 4 vees).',
        why: 'Your notes: “the mines weren’t supposed to show up until they got close to a cargo ship ... a bubble around the cargo ships for it to be detected ... if they launched from the shore, you shouldn’t see that”, and after clearing it: “add in fighter stealth jets to the boss level and more stealth bombers too to make it harder.” The bot with your Armory loses about 0.3 to 0.8 more a boss round.',
      },
      NO_OVERLAP,
      {
        date: '2026-11-24',
        log: 70,
        title: 'Back in its band: closer mines, bombers that shoot',
        what: 'Still no Hold button; a ship still stops by itself for a mine you can see. A stealth bomber sows its mines closer and quicker, 60-130 px ahead of a ship, takes a seventh hit, and drops its three missiles on the ships its mines stopped. The chutes’ strings come tighter.',
        why: 'With the pause automatic the bot won 85% (plating Armory 93%), above the 50-70% band, since a stopped ship never hit a mine. The fire moves to what you can shoot and to timing, not bigger waves.',
      },
      {
        date: '2026-11-24',
        log: 68,
        title: 'The Hold is automatic; mines show 1.5× earlier',
        what: 'The big Hold button is gone from this map. A ship whose course would put it on a mine pauses by itself, about a third of the spotting distance short of it (1.25 s), and sails on when the mine is shot or has drifted past; a gold pause mark shows over it. Mines surface 3.75 s before a ship reaches them, from 2.5 s. Boss rounds get a little more fire.',
        why: 'Your note: “just make [the vault command] automatic… make mines spottable 1.5 from what it is now… the ship in the path will pause until that mine is shot down.” Mines had caused 3 of your 6 losses.',
      },
      {
        date: '2026-11-22',
        log: 55,
        title: 'Hidden mines and the big Hold button',
        what: 'Every mine drifts hidden and surfaces with a splash about 2.5 s before a ship would reach it. A big Hold button at the foot of the left rail pulses gold and reads NOW! when holding would save a ship. Waves 2, 4 and 5 drop fewer mines.',
        why: 'Your v49 run (won, fun 4, “great boss”): mines should surface near a ship, with a glowing Hold button.',
      },
      {
        date: '2026-11-21',
        log: 48,
        title: 'Rebuilt to the map and wave rules',
        what: 'Mines drift down across the lane from three chutes; one sinks a ship, so each is shoot-it or Hold-and-wait. Stealth Bombers sow mines ahead of the ships from wave 4. The Carpet Run boss: vees of bombers, 2, then 3, then 3 faster.',
        why: 'Chapter 3: a map whose question is when to stop the convoy.',
      },
    ],
  },
  rigs: {
    look: 'New look (log v104): pack ice that shoves mines and torpedo subs aside, and the truck roads bend. Can you see where the ice will push a mine, and is it fun rather than confusing? In the campaign now: rigs count your shots (32, with a counter on each), tugs tow relief rigs in from wave 4, more drones early, and a new boss, the Rig Barrage, where downed rigs rise again and fire together. With the tows, is it no longer "way too easy"? Do the rigs feel sturdy but fair?',
    history: [
      BACKDROP_ICE,
      ROLLOUT_234('rigs'),
      {
        date: '2026-12-06',
        log: 96,
        title: 'Relief rigs in the campaign too',
        what: 'The campaign plays this map without the rebuild’s encounters (chapter 3 is not rolled out yet), and the relief tows came only with those, so a rig brought down stayed down. Now, with no encounters, every wave from 4 opens with a tug towing a relief rig in for a downed station (one a wave), the same tow as on the card: 10 to sink on the way, it stands with 20 and fires its missile as it docks. The Test Lab card’s tows are unchanged (they were there all along).',
        why: 'Your campaign run (won, 1 ship lost): “I thought there were supposed to be additional oil rigs brought in, but I haven’t seen any … should be floated in like they were before,” and “way too easy without the oil rigs being replaced.”',
      },
      NO_OVERLAP,
      {
        date: '2026-11-22',
        log: 55,
        title: 'Rigs count shots; a better tow',
        what: 'Rigs count shots, not damage (32 standing, 10 on tow, 20 docked; a power-up shot counts 1, the Nuke 3), with a counter on each. A proper tug tows relief rigs in. More easy drones in waves 1–3.',
        why: 'Your v49 run (won, fun 5): power-ups melted the rigs; the tow-in was “hilarious” but needed better animation; more action early.',
      },
      {
        date: '2026-11-22',
        log: 49,
        title: 'Rebuilt to the map and wave rules',
        what: 'Four enemy rigs stand right over the lane and fire point-blank; one brought down stays down, its fire moving to the far shore. Relief rigs towed in from wave 4. The Rig Barrage boss: downed rigs rise again and fire together.',
        why: 'Chapter 3: a map where you choose what to bring down.',
      },
    ],
  },
  lantern: {
    look: 'New look (log v104): pack ice that shoves mines and torpedo subs aside, and the truck roads bend. Can you see where the ice will push a mine, and is it fun rather than confusing? In the campaign now: siege batteries rise by the dark bank from wave 4, stealth strafers and bombers from wave 6, and the Bombardment grows each round; the enemy shells the lighthouse too. When a shell goes for the lighthouse, do you see the red ring in time, and do the dimmed beam and then the dark (with its countdown) read? Does the dark still feel fair with the stealth aircraft in it?',
    history: [
      BACKDROP_ICE,
      ROLLOUT_234('lantern'),
      {
        date: '2026-12-06',
        log: 96,
        title: 'The lighthouse is a target; stealth aircraft in the dark',
        what: 'The enemy shells the lighthouse: about one shell in ten aimed at a ship goes for it instead (and on the card the boss sends one or two at it a round). A red ring closes on the tower while a shell is on its way. One hit dims the beam (shorter, narrower, flickering), a second puts it out for 12 s (“LIGHTHOUSE OUT” and a countdown), then it is relit whole. In the campaign and on the card. On the card only: from wave 6 one siege gun a wave comes as a Stealth Strafer or a Stealth Bomber instead (three of each over waves 6-10), and the Bombardment adds a stealth strafer each round and a stealth bomber in rounds 2 and 3, in place of one of the guns on the dark bank.',
        why: 'Your runs (lost twice at wave 10, then won): “make sure [stealth bombers and stealth fighters are] on here cause that would work really well with [the darkness]” and “The enemy should be able to attack the light tower.”',
      },
      NO_OVERLAP,
      {
        date: '2026-11-24',
        log: 67,
        title: 'Always dark; the lighthouse, beam and lamp redone',
        what: 'No Star Shell drops any more: the strait stays dark all wave. The lighthouse is a real tower with a lamp that turns, its beam a soft cone with a bright core, glints on the water and a pale footprint where it lands, easing as it turns at each end; your lamp is a warm pool with a ring that opens out to show where its light ends; a threat the beam finds pings once; a threat in the dark is a glow with a tail along its heading. Bot, your usual Armory, 96 seeds: wins 57% (52% before), waves 1-5 0.74 ships.',
        why: 'Your note: "There should not be a light drop it should always be dark" and "improve the animation and look of the spot light".',
      },
      {
        date: '2026-11-22',
        log: 52,
        title: 'Rebuilt to the map and wave rules',
        what: 'It’s night: a threat is only a glow until the lighthouse beam, your lamp or a star shell lights it. The enemy bank behind the ships as they deliver is never swept and has the shortest flights. Siege batteries rise by the dark bank from wave 4. Boss, Bombardment: siege guns along the far shore, plus guns in the dark.',
        why: 'Chapter 3: watch the beam, or watch your back?',
      },
    ],
  },
  dreadnought: {
    look: 'New look (log v104): pack ice that shoves mines and torpedo subs aside, and the truck roads bend. Can you see where the ice will push a mine, and is it fun rather than confusing? In the campaign now: from wave 3 the battleship is on the board every wave, steaming slowly up and down the deep channel and turning at the edges; a wave can end with it afloat, and it comes back next wave with the shots you put in its hull and the turrets you shot out. Sunk, the next one steams in two waves later (a wave without it sends more of its own fire). It counts your shots (80-100 a hull, 8 a turret), spotter planes lay its guns from wave 4, and the boss is the Dreadnought itself. Is it there enough now, and is the 15th map hard enough?',
    history: [
      BACKDROP_ICE,
      {
        date: '2026-12-06',
        log: 99,
        title: 'The battleship patrols every wave from 3',
        what: 'From wave 3 the Dreadnought steams in from the east and patrols the deep channel at a slow 20 px/s (28 on wave 10), west along one leg and back east along the other, turning round at each edge. It no longer leaves or ends the wave: once the wave\'s own fire is out it holds fire, the wave ends with it afloat, and it comes back next wave as it was (hull shots counted, turrets lost stay lost), as the Citadel does. Sunk, the next one steams in two waves later; a wave without it (wave 2, and the wave after a sinking) sends half as much fire again of its own. A new one takes 80-100 shots (was 40-50) and 8 a turret (was 5); its silo fires every 8-9 s, every 6 s on wave 9 and 5 s on wave 10. Wave 1 keeps its glimpse; the boss is unchanged. Bot, rebased Armory, campaign, 96 seeds: won 76% before, 56% after; ships lost in waves 1-10 2.51 / 3.81 (the battleship on the board 75-100% of waves 3-10).',
        why: 'Your call on r38-dreadnought-pace: "Every wave from 3, damage carries over, a new one two waves after a sinking", from your notes: "very boring … the Dreadnought should show a lot more often … the round can end before the Dreadnought is destroyed, like the Behemoth\'s tanker … the 15th map shouldn\'t be this easy" and "increase the pace if the ship is not there on some of the early rounds".',
      },
      ROLLOUT_234('dreadnought'),
      NO_OVERLAP,
      {
        date: '2026-11-27',
        log: 74,
        title: 'It takes shots, not damage, and it sinks',
        what: 'The battleship counts your shots, as the Rig Field\'s rigs do: a power-up or a blast no longer shreds it, and the number of shots left is over it. Its hull takes 40 / 45 / 70 shots in the three boss rounds (40-50 on its waves), each gun turret 5 (4 hits before) and the turrets fire a little slower (1.5 x the broadside gap, was 1.2). The boss rounds are re-tuned so they climb: round 2 has no guided missile and fires slower, round 3 adds a guided missile to its artillery and a tougher hull. When it is sunk it no longer just vanishes: explosions run down the hull, it lists and burns under black smoke, breaks in two at the waist, the stern goes under and then the bow, in a splash with foam, bubbles and an oil slick (about 3 s). Bot, your usual Armory, 96 seeds from 900: wins 59% (72% before), waves 1-5 0.48 ships, boss rounds 0.95 / 1.13 / 2.21 (0.79 / 1.74 / 1.08 before).',
        why: 'Your notes after winning boss 4 (\"a bit easy\"): \"The Dreadnought was a bit too easy, I think we should make it the same as the Oil rigs, where it needs x amount of ammo to take it out. Turrets are a bit too easy to kill as well. Also can you make an animation of the ship sinking so it is more satisfying for the player.\"',
      },
      {
        date: '2026-11-24',
        log: 67,
        title: 'The battleship fires from gun turrets you can shoot out',
        what: 'The Dreadnought is redrawn as a real battleship: flared bow, bow wave and wake, conning tower with a turning radar, funnels smoking, three gun turrets that train on your ships, fire with a flash and a puff of smoke and slide back on recoil. Its artillery shells now come only from those turrets, one at a time, and each turret takes 4 hits to shoot out (it burns and fires no more). Missiles and drones launch from a silo aft whose hatches open before every launch. Under the encounter layer; the campaign battleship is drawn the same but fires as before. Bot, your usual Armory, 192 seeds: wins 61% (68% before), waves 1-5 0.55 ships, boss rounds 0.79 / 1.59 / 1.19.',
        why: 'Your notes: "The ship is lame. Have it actually use the targets where the shot artillery and you can take out the targets. You can still have it launch missiles and drones too, just make the missile look like it has a silo for that" and "improve that dreadnought ship and improve the look and animation".',
      },
      {
        date: '2026-11-22',
        log: 51,
        title: 'Rebuilt to the map and wave rules',
        what: 'A battleship steams down the deep channel on waves 3, 6, 9 and 10 firing broadsides with a short flight; 50 hits silence it. Spotter planes lay its guns from wave 4. Boss, the Dreadnought: it stops broadside-on while spotters walk barrages; sink it and the barrage stops.',
        why: 'Chapter 3’s finale: sink it or ride it out?',
      },
    ],
  },
  coves: {
    look: 'New look (log v104): Europort yards instead of a grid, and the truck roads bend. Do the trucks and launchers still stand out on it? New to the campaign (you played it in the Test Lab): boats come out of the caves (speedboats, gunboats that shadow a ship, rocket boats that stand off), and the Fire Fleet boss. With your own Armory, does chapter 4 open at the right step up?',
    history: [
      BACKDROP_C4,
      ROLLOUT_234('coves'),
      NO_OVERLAP,
      {
        date: '2026-11-27',
        log: 75,
        title: 'Boats come out of the caves and keep off the ships',
        what: 'Every boat surfaces at the inner end of its cove (foam rings, the hull rising out of the water) and sails out of the mouth before it turns for a ship; none is launched from a truck any more, and none goes over land. The gunboat shells from 150 px off its ship (was 66) and the rocket boat fires from 440 px (was 330); neither sits on a hull, only the speedboat rams. The Fire Fleet is longer, about 26 s a round (was 18-22 s): two sorties 12 s apart, packs of boats, gunboats and missiles spread over the round, a rocket boat in round 3.',
        why: 'Your notes: “boats come outta a cave and clean up the entry animation ... boats slightly go over land ... should not be launched from a truck ... they overlap on the cargo ship ... increase the range of the enemy ship with guns and rockets ... the boss was much too easy, need increase intensity as well as make them longer.”',
      },
      {
        date: '2026-11-24',
        log: 69,
        title: 'Three kinds of attack boat',
        what: 'The boats are redrawn with a proper wake (a foam trail, a bow wave, a long V and a churn at the stern), bank into turns and plane up out of the cove. Speedboat: rushes a ship and goes up in a ball of fire. Gunboat (from wave 3): locks one cargo ship, sails beside it and shells it every 2.4 s until it sinks, then locks the next; 3 hits. Rocket boat (from wave 6, and in the Fire Fleet’s last round): slow, 6 hits, keeps well back and fires salvos of red rockets that cannot be stopped, three salvos, then leaves. Fire ships stay and so does the Fire Fleet; its packs now carry a gunboat and a rocket boat.',
        why: 'The player (wave 2 and 10 notes): “improve the animation and look of the attack boats ... a better wake and move more realistically ... different kinds, more defined: a speed boat that rushes and explodes with fire, one with a small cannon that locks onto a cargo ship and sails with it until it sinks it, and one that shoots rockets like the rocket trucks with a lot more health, more range and slower.”',
      },
      {
        date: '2026-11-22',
        log: 56,
        title: 'Rebuilt to the map and wave rules',
        what: 'Four coves hide fast boats two seconds from the lane. From wave 4 some are fire ships (3 hits) that leave a fireball where sunk. Boss, Fire Fleet: fire ships from every cove at once (4, 6, then 8). Chapter 4’s new enemies debut here.',
        why: 'Chapter 4 begins: stop it at the cove mouth, or on the lane?',
      },
    ],
  },
  delta: {
    look: 'New look (log v104): Europort yards instead of a grid, and the truck roads bend. Do the trucks and launchers still stand out on it? New to the campaign (you played it in the Test Lab): one long river winding back on itself twice, Rocket Trucks on the banks, and the Sharra Bridge boss (cut the spans; a charged Lance cuts one whole). Is the bridge fair without a Lance?',
    history: [
      BACKDROP_C4,
      ROLLOUT_234('delta'),
      {
        date: '2026-11-29',
        log: 80,
        title: 'The boss is a bridge',
        what: 'Boss, the Sharra Bridge, in place of the Long Gauntlet. A stone bridge rolls out across the whole delta and each round drops spans across the river: one in round 1 (the middle leg), two in round 2, three in round 3. The ships wait short of a standing span, and the bridge’s guards send drones off its abutments at the ships held there; a cut span sends none, and a span left standing is lifted when the round ends. A span takes 6 shots: any weapon cuts it a shot at a time, the Charge Lance (charged) cuts it whole in one, and while a span stands a Lance you carry is the weapon that drops. A span is a stone slab with a red edge and its shot count over it, cracking as it is shot, splitting in two when cut. Bot, your usual Armory, 96 seeds: wins 55% (52% before), boss rounds 0.58 / 1.12 / 2.35 ships (1.27 / 1.62 / 1.76 before); with no Charge Lance in the kit it wins 53% of its runs (67% of those that reach the boss), 61% with a Lance held from the start; a Lance cuts a span in 2.8 s, a plain gun in 6.8.',
        why: 'The player (Delta, boss 3): the boss should be unique and show off one weapon: “a bridge only the Lance can cut” and, on the options, “Why is Lance the only one that can attack it? What if a player goes in without one? Should be any [weapon].” So the Lance is the showcase and no kit is shut out.',
      },
      NO_OVERLAP,
      {
        date: '2026-11-24',
        log: 69,
        title: 'One long river, no switch',
        what: 'The fork and its switch are gone. The river is one channel about 2.9 times the usual length (the legs at y 170, 470 and 770) that winds back on itself twice between marsh islands: the ships come in on the north leg heading east, turn at the east bend, sail the middle leg west past the carrier’s bay, turn at the west bend and sail the south leg east to the delivery. Eight silos along it (the coast, the island, the islets, the marsh; the drone silos in the middle, so a drone has a long flight to the ships at the river’s ends). From wave 4 the new enemies are Rocket Trucks on the banks, a truck over every leg. Boss, the Long Gauntlet: the whole shore fires down the river silo by silo, each lit 2.5 s before, at the ships nearest it.',
        why: 'The player (v65 run, quit wave 4): “I don’t see the point of the switching lanes. Drop that map design and let’s make a map that is just really long for the ships to traverse ... triple the distance of the normal length. Do some iterations to find the best design.”',
      },
      {
        date: '2026-11-22',
        log: 57,
        title: 'Rebuilt to the map and wave rules',
        what: 'The river forks three ways and the enemy aims at the branch your switch is set to. From wave 4 Incendiary Missiles burn at that branch’s mouth. Boss, Burning Delta: burning oil closes branches, warned 2.5 s ahead with a ring and FIRE.',
        why: 'Chapter 4: which branch do you send them down, when south is no longer the free answer?',
      },
    ],
  },
  crossing: {
    look: 'New look (log v104): Europort yards instead of a grid, and the truck roads bend. Do the trucks and launchers still stand out on it? New to the campaign (you played it in the Test Lab): two convoys pass each other, Lure Beacons rise where they cross (4 taps each), and the Beacon Line boss. Do you have time to tap the beacons down?',
    history: [
      BACKDROP_C4,
      ROLLOUT_234('crossing'),
      NO_OVERLAP,
      {
        date: '2026-11-22',
        log: 58,
        title: 'Rebuilt to the map and wave rules',
        what: 'Two convoys pass each other, outbound north and inbound south. From wave 4 Lure Beacons rise between the lanes where the next two ships pass; each takes 4 hits and calls three shells on the nearest ship. Boss, Beacon Line: lines of spotters firing volleys off both shores.',
        why: 'Chapter 4: which lane do you cover, and when they pass, which ship?',
      },
    ],
  },
  tide: {
    look: 'New look (log v104): Europort yards instead of a grid, and the truck roads bend. Do the trucks and launchers still stand out on it? New to the campaign (you played it in the Test Lab): the whole sea pulls back, ships caught on the flats are stuck until the tide returns (warned 8 s ahead), and the Low Water boss. Does THE TIDE TURNS warn you in time?',
    history: [
      BACKDROP_C4,
      ROLLOUT_234('tide'),
      NO_OVERLAP,
      {
        date: '2026-11-24',
        log: 68,
        title: 'The whole sea moves; ships on the flats are stranded',
        what: 'At low water the whole sea pulls back from both shores to the deep channel’s bed and floods back in, over 8 s out and 9 s in (from 4 s and 3 s); the carrier’s berth dries too. A ship on the flats lane when the water drops runs aground and stays stuck until the tide is back; nothing moves it to the deep channel. Low water lasts 12–28 s a wave (9–20 s before), and the campaign’s clock is 55 s high, 30 s low. The gauge warns 8 s ahead.',
        why: 'Your notes: “the whole water should pull back… ships left in the low tide are just stuck until the next high tide… tide times should last longer… slower.”',
      },
      {
        date: '2026-11-22',
        log: 61,
        title: 'Rebuilt; the tide moves and ships leave the flats',
        what: 'The tide falls over 4 s and rises over 3 s, sand growing in behind a line of surf; every ship on the flats crosses to the deep channel as it starts to fall, and the gauge warns “THE TIDE TURNS” 5 s ahead. At low water the shore strikes the crowded channel. Boss, Low Water.',
        why: 'Your note: the tide didn’t animate well and ships didn’t leave the low-tide area.',
      },
    ],
  },
  citadel: {
    look: 'New look (log v104): Europort yards instead of a grid, and the truck roads bend. Do the trucks and launchers still stand out on it? New to the campaign (you played it in the Test Lab): the Citadel falls once (about 70 shots, its shield rising each wave until then), comes back for the boss, and the Last Stand ends the game. Is it a finale?',
    history: [
      BACKDROP_C4,
      ROLLOUT_234('citadel'),
      NO_OVERLAP,
      {
        date: '2026-11-24',
        log: 67,
        title: 'Destroyed once, back for the boss; new dome, generators, keep',
        what: 'The Citadel is destroyed once: the shield still rises each wave until it falls, the Citadel keeps what it has been dealt from wave to wave (70 shots in all), and once down it and its generators stay down, a smoking ruin, its fire off the far silos, until the boss rebuilds it. Two of a wave\'s launches a wave (one before) come off it under the dome from wave 4, so the dome matters while it stands. New look: a hex-lattice dome with a sweeping band, a pulse every few seconds, ripples where a shot is turned away, flicker as generators fall and a shatter when the last goes; each generator charges up and feeds the keep along a lightning tether; the keep is a star fort with turning radar, bastion ports and an iris over its silo that opens for a salvo; it falls in a chain of explosions. For the boss the Citadel is rebuilt (blueprint, walls rising under welding sparks, the dome closing, "THE CITADEL RETURNS"); each grand salvo is announced by rings closing on the keep and a line to the lead ship, and the last Citadel of the game falls longest. Bot, your usual Armory, 192 seeds: wins 60% (51% before), waves 1-5 0.98 ships, boss rounds 0.42 / 1.05 / 2.38; the Citadel falls in wave 4 for 38% of runs, wave 5 for 71%, wave 6 for 88% (dome fire is 8% / 13% of what shows in waves 4 / 5, 3% over waves 4-10, 45% in the boss).',
        why: 'Your note: "It was down in wave 4, it should really only be destroyed once, but it will come back for the boss wave. It should also be better looking and have more unique animations." (Boss rated 3.)',
      },
      {
        date: '2026-11-22',
        log: 60,
        title: 'Rebuilt to the map and wave rules',
        what: 'Three generators (3 shots each) drop the Citadel’s shield, then 14 more shots silence it for the wave; the shield rises again every wave. From wave 4 what it fires can’t be shot inside its dome while the shield stands. Boss, The Last Stand: grand salvos at the lead ship in the narrows.',
        why: 'The game’s finale: spend the shots on the Citadel, or shoot what’s coming?',
      },
    ],
  },
};
