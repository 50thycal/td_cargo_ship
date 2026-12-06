// WHAT IS NEW ON A REBUILT MAP (the rollout, chapters 2-4, log v97): one line
// a map, from docs/design/v3-rollout-reconcile.md, "What's new when you
// replay". The briefing shows it once, the first time the player opens the
// map after the update ("Rebuilt: ..."), on a map they had played before;
// the map's history (mapHistory.ts) carries it too. Chapter 1's maps rolled
// out at log v79 and have none.

import type { MapId } from './maps';

export const REBUILT_NOTE: Partial<Record<MapId, string>> = {
  island: 'Attack helicopters off the island from wave 6, a debut wave for each new enemy (waves 3-5), and a Gunship Wall that grows each round (3, 4, then 5 helicopters, with shells and a guided missile).',
  behemoth: 'From wave 4 jets and heavies go for the supertanker, and no torpedo sub comes before wave 6; the boss is a jet strike on the tanker plus a big lead sub firing a fan of five fast torpedoes.',
  needle: 'The convoy queues single file at the mouth, walls of armored drones come from wave 4, and the Shield Wall rises each round.',
  archipelago: 'Fire from the islets, the gaps and behind you; drone motherships with Scavenger escorts from wave 4; and a Supply Raid from every side.',
  saltgate: 'No torpedo subs any more: Rocket Trucks at the locks from wave 4, nine waves aimed at the ship held in a lock, and a new boss, the Gatecrashers, a parade of Missile Trucks you can\'t hit, so you shoot their missiles.',
  battery: 'The enemy goes for your two shore guns first (a gun knocked out leaves the east open for 12 s); wave 3\'s shell cliff is gone; the Blackout grows each round and its stealth jets come from the sides, the top and straight down, each warned by an orange path.',
  sowers: 'Mines stay hidden until they drift inside the faint ring round a ship; a ship stops by itself for a mine it can see; bombers sow close and fire on stopped ships; the Carpet Run brings stealth jets and more bombers.',
  rigs: 'Rigs count your shots (32, with a counter on each), tugs tow relief rigs in from wave 4, more early drones, and a new boss, the Rig Barrage: downed rigs rise again and fire together.',
  lantern: 'Siege batteries rise by the dark bank from wave 4, stealth strafers and bombers from wave 6, and the Bombardment grows each round. The lighthouse is a target.',
  dreadnought: 'The battleship counts your shots (40-50, 5 a turret), its turrets fire the shells and can be shot out, spotter planes lay its guns from wave 4, it sinks in two, and the boss is the Dreadnought itself.',
  coves: 'Boats come out of the caves (speedboats, gunboats that shadow a ship, rocket boats that stand off), and the Fire Fleet boss.',
  delta: 'One long river winding back on itself twice, Rocket Trucks on the banks, and the Sharra Bridge boss (cut the spans; a charged Lance cuts one whole).',
  crossing: 'Two convoys pass each other, Lure Beacons rise where they cross (4 taps each), and the Beacon Line boss.',
  tide: 'The whole sea pulls back; ships caught on the flats are stuck until the tide returns, warned 8 s ahead; the Low Water boss.',
  citadel: 'The Citadel falls once (about 70 shots, its shield rising each wave until then), comes back for the boss, and the Last Stand ends the game.',
};
