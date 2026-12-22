// One scale for every unit in play (2026-12-22, the player: "take a look at
// all the sprites and assets we have and compare them to one another and make
// sure they are all on the same scale. Logically it should make sense. Should
// a drone be three times the size of a truck? No. So make sure we are using
// realistic scales").
//
// A unit's drawn length (world px, nose to tail) is PX_PER_ROOT_M times the
// square root of its real length in metres. A straight line can't work on
// one screen: a truck at the cruiser's metres-to-px would be 10 px long and
// a drone 3. The square root keeps every unit in its real order (a drone is
// smaller than a truck, a missile smaller than what launches it, a fighter
// smaller than a bomber, a ship bigger than all of them) and the gaps
// between them real but narrower. It is pinned to the player's cruiser
// (173 m, drawn 177 px).
//
// Each unit's `k` is the factor its drawing is scaled by on top of the scale
// it had before this pass (`was`: its drawn length then, measured with the
// game's drawing code, tools/v3/scale/lineup.ts). A unit within 15% of its
// length on this scale kept its size (k 1).
//
// Kept off the scale on purpose, so the player can overrule each:
// - the convoy's cargo ships (70 px: about 27 m on this scale, though a real
//   one is 100 m or more): the convoy keeps them 66 px bow to bow
//   (data/config.ts SHIP.minGap) and their hit area is 26 px, so a longer
//   hull would overlap the next one. Growing them is a change to the game's
//   rules, not its drawing.
// - the other ships drawn to the cargo ships' size: the supertanker, the
//   Repair Ship; and the Dreadnought, a boss whose gun turrets are targets
//   placed on its deck;
// - structures (rigs, the Citadel and its generators, the bridge span, the
//   Siege Battery's pit, the Lure Beacon): parts of the map;
// - pickups (icons to tap, not objects) and blasts (their size is the area
//   they hit).
// Drawing only: hit areas, the trucks' bodies on the road and the play logs
// are unchanged.

export const PX_PER_ROOT_M = 13.5;

/** The length a unit `m` metres long is drawn at, in world px. */
export function drawnLength(m: number): number {
  return PX_PER_ROOT_M * Math.sqrt(m);
}

export interface UnitScale {
  /** As the game names it. */
  name: string;
  /** Its real-world model and length in metres. */
  model: string;
  m: number;
  /** Its drawn length before this pass (world px). */
  was: number;
  /** The factor on its old drawing scale. */
  k: number;
}

const u = (name: string, model: string, m: number, was: number, k: number): UnitScale => ({ name, model, m, was, k });

export const UNITS = {
  cruiser: u('Your cruiser', 'Ticonderoga-class cruiser', 173, 177, 1),
  frigate: u('Frigate Escort (yours)', 'frigate', 135, 155, 1),
  launchSub: u('Launch Sub', 'Kilo-class submarine', 74, 110, 1),
  torpedoSub: u('Torpedo Sub', 'Kilo-class submarine', 74, 108, 1),
  b52: u('Bomber Wing (yours)', 'B-52', 48.5, 95, 1),
  h6: u('Missile Bomber', 'H-6', 34.8, 97, 0.82),
  c130: u('Supply Run plane (yours)', 'C-130', 29.8, 89, 0.83),
  stealthBomber: u('Stealth Bomber', 'B-2', 21, 59, 1),
  hornet: u('Air Strike jet (yours)', 'F/A-18E', 18.3, 91, 0.64),
  gunship: u('Gunship (yours)', 'AH-64 Apache', 17.7, 95, 0.6),
  attackHeli: u('Attack Helicopter', 'Mi-24', 17.5, 80, 0.71),
  diveBomber: u('Dive Bomber', 'A-10', 16.3, 91, 0.6),
  stealthJet: u('Stealth Strafer', 'F-35', 15.7, 69, 0.78),
  strikeJet: u('Strike Jet', 'F-16', 15, 83, 0.63),
  missileTruck: u('Missile Truck', 'MZKT-7930 launcher', 12.7, 65, 0.74),
  mothership: u('Drone Mothership', 'Akinci-class drone', 12.2, 64, 0.74),
  spotter: u('Spotter Plane', 'MQ-9', 11, 51, 0.88),
  supersonic: u('Supersonic missile', 'P-800 Oniks', 8.9, 40, 1),
  heavy: u('Heavy cruise missile', 'Kh-101', 7.45, 61, 0.6),
  rocketTruck: u('Rocket Truck', 'BM-21 Grad', 7.35, 62, 0.59),
  ballistic: u('Ballistic missile', 'Iskander', 7.3, 38, 1),
  cluster: u('Cluster missile', 'Iskander, cluster warhead', 7.3, 34, 1),
  torpedo: u('Torpedo', 'heavyweight torpedo', 7.2, 32, 1),
  hydra: u('Hydra Missile', 'cruise missile', 6, 36, 1),
  cloud: u('Incendiary Missile', 'cruise missile', 6, 79, 0.42),
  guided: u('Guided missile', 'Kh-35', 4.4, 34, 0.83),
  drone: u('Attack drone', 'Shahed-136', 3.5, 36, 0.7),
  sprinter: u('Sprint Drone', 'Shahed-136', 3.5, 25, 1),
  armored: u('Armored Drone', 'Shahed-136', 3.5, 55, 0.46),
  dart: u('Hydra dart', 'small missile', 2, 30, 0.64),
  scavenger: u('Scavenger Drone', 'heavy-lift quadcopter', 2, 64, 0.3),
  heliRocket: u('Helicopter missile', 'S-8 rocket', 1.6, 26, 0.65),
  guard: u('Guard drone', 'small drone', 1.5, 23, 0.72),
  mine: u('Drifting mine', 'sea mine', 1.2, 39, 0.44),
  minidrone: u('Mini-drone', 'small drone', 1, 17, 0.74),
  bomblet: u('Bomblet', 'submunition', 1, 18, 0.75),
} as const satisfies Record<string, UnitScale>;

export type UnitId = keyof typeof UNITS;

/** The factor a unit's drawing is scaled by. */
export function sizeK(id: UnitId): number {
  return UNITS[id].k;
}
