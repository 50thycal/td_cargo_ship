// Every balance number V2 has. If tuning means touching a file other than
// this one, waves.ts or upgrades.ts, the design has grown a system it
// shouldn't have.

/** The battlefield is one fixed screen. No camera, no world bigger than this. */
export const VIEW = { width: 1600, height: 900 } as const;

export const RULES = {
  /** Lose when this many cargo ships have been sunk. */
  shipLossLimit: 6,
  /** Waves to clear a map (and unlock the next). Endless continues past it. */
  wavesToClear: 10,
  /** Seconds between the wave banner and the first enemy launch. */
  waveLeadIn: 3,
} as const;

export const SHIP = {
  speed: 40,
  hp: 3,
  hitRadius: 26,
  /** How fast a hull eases into a new formation slot (per second, 0..1 lerp). */
  slotEase: 1.6,
  /** Points per delivered ship, before the flow multiplier. */
  points: 100,
  /** Station keeping: bow-to-bow distance a hull holds behind the ship ahead
   *  in its lane, and the extra distance over which it eases back to speed. */
  minGap: 66,
  easeGap: 8,
  /** Two hulls share a lane when their lane centres are closer than this. */
  laneMatch: 18,
} as const;

/** Left-rail flow slider: seconds between ships, and the score multiplier. */
export const FLOW_STEPS = [
  { interval: 8, mult: 1 },
  { interval: 5.5, mult: 1.4 },
  { interval: 4, mult: 1.8 },
  { interval: 2.8, mult: 2.4 },
  { interval: 1.9, mult: 3 },
] as const;
export const DEFAULT_FLOW = 1;

/** Right-rail speed slider. Pure time scale: score is unaffected. Round 8:
 *  small steps up to 2× ("2 should be the max"); the dev playtest mode adds
 *  DEV_SPEED_STEPS on top. */
export const SPEED_STEPS: readonly number[] = [1, 1.25, 1.5, 2];
export const DEFAULT_SPEED = 0;
export const DEV_SPEED_STEPS: readonly number[] = [...SPEED_STEPS, 3, 4];
/** Watch mode (round 9): the bot plays, so it can run far faster than a
 *  person could. */
export const WATCH_SPEED_STEPS: readonly number[] = [1, 2, 3, 4, 6, 10];

export const CARRIER = {
  hp: 12,
  /** Collision ellipse half-axes (the deck is long and thin). */
  halfLength: 86,
  halfBeam: 22,
} as const;

/** The player's ship since the missile cruiser (2026-12-11, the player's
 *  pick c10-ship of the Dec 10 concept round): where its mounts sit, as
 *  offsets from the carrier's spot (world units, bow +x, port -y), inside
 *  the same hit ellipse (CARRIER.halfLength by halfBeam, unchanged). From
 *  log v105 a shot leaves from a mount (sim/game.ts gunAt): the guns take
 *  turns, fore then aft, counted by Game.gun; a missile weapon (Seeker Pod)
 *  leaves from the missile cells (VLS) of the end whose turn it is. Before
 *  105 every shot left from the ship's centre. The renderer draws the mounts
 *  at the same spots (ui/cruiser.ts). */
export const CRUISER_MOUNTS = {
  /** The 5-inch guns: fore, aft. */
  guns: [
    { x: 64, y: 0 },
    { x: -70, y: 0 },
  ],
  /** The missile cell blocks (VLS): fore, aft. */
  cells: [
    { x: 46, y: 0 },
    { x: -54, y: 0 },
  ],
} as const;

/** The mount the `n`th shot leaves from (n counts from 1: Game.gun after
 *  the shot is paid for): 0 fore, 1 aft, in turn. */
export function mountTurn(n: number): 0 | 1 {
  return (((n - 1) % 2) + 2) % 2 ? 1 : 0;
}

export const INTERCEPTOR = {
  speed: 520,
  rack: 6,
  /** Seconds to reload one round into the rack. */
  reload: 1.35,
  /** Contact distance that counts as reaching the target. */
  contact: 14,
  blast: 22,
  /** Interceptors that lose their target fly on and burst after this long. */
  maxLife: 4,
} as const;

export type ThreatKind =
  | 'drone'
  | 'ballistic'
  | 'guided'
  | 'supersonic'
  | 'heavy'
  | 'cluster'
  | 'mothership'
  // Aircraft (round 4): fly in from a screen edge, can be shot down.
  | 'strafer'
  | 'bomber'
  // Children: spawned by a cluster or a mothership, never launched by a base.
  | 'bomblet'
  | 'minidrone'
  // The 20-map plan. Over the water: a mine adrift on the current (Sowers'
  // Reach), a fast attack boat out of a cove (Smugglers' Coves).
  | 'mine'
  | 'fastboat'
  // Enemy structures with hit points: an oil rig (The Rig Field), a shield
  // generator and the Citadel (Citadel of Vey), the Dreadnought.
  | 'rig'
  | 'generator'
  | 'citadel'
  | 'dreadnought'
  // Log v67 (Dreadnought Pass): one of the battleship's gun turrets, a
  // target on its deck the player can shoot out.
  | 'turret'
  // Log v80 (Sharra Delta's boss): a stone span dropped across the river.
  | 'span'
  // The enemy build (data/foes.ts): the new enemies, a chapter at a time,
  // and what some of them fire or carry.
  | 'sprinter' | 'hydra' | 'dart' | 'rocketTruck'
  | 'attackHeli' | 'heliRocket' | 'torpedoSub' | 'torpedo' | 'armored' | 'scavenger'
  | 'stealthJet' | 'stealthBomber' | 'diveBomber' | 'siege' | 'spotter'
  | 'tender' | 'guard' | 'lure' | 'cloud';

/** The new enemies' kinds, as one list. */
export const FOE_KINDS: ThreatKind[] = [
  'sprinter', 'hydra', 'dart', 'rocketTruck',
  'attackHeli', 'heliRocket', 'torpedoSub', 'torpedo', 'armored', 'scavenger',
  'stealthJet', 'stealthBomber', 'diveBomber', 'siege', 'spotter',
  'tender', 'guard', 'lure', 'cloud',
];

/** Enemy structures: you can shoot them, they never strike anything
 *  themselves, and (bar the Dreadnought) a wave can end with them standing. */
export const STRUCTURE_KINDS: ThreatKind[] = ['rig', 'generator', 'citadel', 'dreadnought', 'turret', 'span'];

export function isStructure(kind: ThreatKind): boolean {
  return kind === 'rig' || kind === 'generator' || kind === 'citadel' || kind === 'dreadnought' || kind === 'turret' || kind === 'span';
}

/** Threats a base launches (children excluded), in the order they debut. */
export const PRIMARY_KINDS: ThreatKind[] = ['drone', 'ballistic', 'guided', 'supersonic', 'heavy', 'cluster', 'mothership', 'strafer', 'bomber'];

export function zeroCounts(): Record<ThreatKind, number> {
  const n = {
    drone: 0, ballistic: 0, guided: 0, supersonic: 0, heavy: 0, cluster: 0, mothership: 0, strafer: 0, bomber: 0, bomblet: 0, minidrone: 0,
    mine: 0, fastboat: 0, rig: 0, generator: 0, citadel: 0, dreadnought: 0, turret: 0, span: 0,
  } as Record<ThreatKind, number>;
  for (const k of FOE_KINDS) n[k] = 0;
  return n;
}

export const THREATS: Record<
  ThreatKind,
  { speed: number; hp: number; damage: number; dropChance: number; label: string }
> = {
  /** Shahed-style one-way attack drone: slow, cheap, comes in swarms. */
  drone: { speed: 70, hp: 1, damage: 1, dropChance: 0.1, label: 'Attack drone' },
  /** Arcing shot at where a ship WILL be; splash damage on impact. */
  ballistic: { speed: 380, hp: 1, damage: 2, dropChance: 0.2, label: 'Ballistic missile' },
  /** Homing missile: re-targets if its ship goes down, takes two hits. */
  guided: { speed: 150, hp: 2, damage: 2, dropChance: 0.3, label: 'Guided missile' },
  /** Locks on visibly, then crosses the screen in about a second. */
  supersonic: { speed: 430, hp: 1, damage: 2, dropChance: 0.25, label: 'Supersonic missile' },
  /** Slow, armoured, big splash: needs four hits. */
  // Round 3: 4 hits fell in 2–6 s in the player's run; 8 makes it a real ammo sink.
  // Round 7: what the big one should do — a direct hit sinks any ship (armour
  // or not), takes half the carrier's health, and half the frigate's. The
  // impact code special-cases it; `damage` here is not used for heavies.
  heavy: { speed: 55, hp: 8, damage: 4, dropChance: 0.6, label: 'Heavy cruise missile' },
  /** Splits into bomblets close to its target unless it is hit first. */
  cluster: { speed: 170, hp: 1, damage: 0, dropChance: 0.25, label: 'Cluster missile' },
  /** Drifts at the carrier dropping mini-drones until it is shot down. */
  mothership: { speed: 38, hp: 5, damage: 4, dropChance: 0.7, label: 'Drone mothership' },
  /** Jet on a strafing run along the convoy: guns hit every hull under its line. */
  strafer: { speed: 270, hp: 3, damage: 1, dropChance: 0.6, label: 'Strike jet' },
  /** Slower aircraft that drops guided missiles on the convoy as it passes. */
  bomber: { speed: 175, hp: 3, damage: 0, dropChance: 0.6, label: 'Missile bomber' },
  bomblet: { speed: 260, hp: 1, damage: 1, dropChance: 0.02, label: 'Bomblet' },
  minidrone: { speed: 85, hp: 1, damage: 1, dropChance: 0.03, label: 'Mini-drone' },
  /** Drifts across the lane on the current; a ship that touches it takes 3. */
  mine: { speed: 27, hp: 1, damage: 3, dropChance: 0.08, label: 'Drifting mine' },
  /** Bursts out of a cove and rams a ship; leaves a white wake. */
  fastboat: { speed: 125, hp: 2, damage: 2, dropChance: 0.3, label: 'Fast attack boat' },
  /** Structures: hit points, no warhead. A kill always drops something. */
  rig: { speed: 0, hp: 40, damage: 0, dropChance: 1, label: 'Oil rig' },
  generator: { speed: 0, hp: 10, damage: 0, dropChance: 1, label: 'Shield generator' },
  citadel: { speed: 0, hp: 40, damage: 0, dropChance: 1, label: 'The Citadel' },
  dreadnought: { speed: 24, hp: 50, damage: 0, dropChance: 1, label: 'Dreadnought' },
  /** Log v67: a gun turret on the Dreadnought's deck (TURRET). */
  turret: { speed: 0, hp: 5, damage: 0, dropChance: 0.6, label: 'Gun turret' },
  /** Log v80: a span of the Sharra Bridge (BRIDGE), dropped across the river. */
  span: { speed: 0, hp: 6, damage: 0, dropChance: 0.5, label: 'Bridge span' },
  // The enemy build (data/foes.ts has their other numbers).
  sprinter: { speed: 70, hp: 1, damage: 1, dropChance: 0.1, label: 'Sprint drone' },
  // Round 7 ("about 25% slower before the split"): 150 → 112.5, 0.75×. The
  // darts it splits into keep their speed. Round 8 ("still just a little
  // too hard … slow it down just a little bit more for both stages"): the
  // missile 112.5 → 100 (11% slower, two thirds of its round 6 speed), its
  // darts 290 → 255 (12% slower).
  hydra: { speed: 100, hp: 2, damage: 2, dropChance: 0.3, label: 'Hydra missile' },
  dart: { speed: 255, hp: 1, damage: 1, dropChance: 0.03, label: 'Hydra dart' },
  rocketTruck: { speed: 75, hp: 4, damage: 0, dropChance: 0.7, label: 'Rocket truck' },
  attackHeli: { speed: 160, hp: 5, damage: 0, dropChance: 0.8, label: 'Attack helicopter' },
  heliRocket: { speed: 200, hp: 1, damage: 1, dropChance: 0.05, label: 'Helicopter missile' },
  torpedoSub: { speed: 0, hp: 3, damage: 0, dropChance: 0.5, label: 'Torpedo sub' },
  // The 2026-11-20 follow-up (log v36): the sub can't be hit, so its
  // torpedoes run at 40 (was 75) for time to shoot them; a fast one is
  // FOE.torpedoSub.fastSpeed × that.
  torpedo: { speed: 40, hp: 1, damage: 3, dropChance: 0.1, label: 'Torpedo' },
  armored: { speed: 60, hp: 2, damage: 2, dropChance: 0.4, label: 'Armored drone' },
  // The 2026-11-20 playtest ("the weapon drop stealing drone should have
  // more health"; log v34): three hits (was one).
  scavenger: { speed: 170, hp: 3, damage: 0, dropChance: 0.3, label: 'Scavenger drone' },
  // Test Lab round 1: "a little faster" (270, as the Strike jet, → 315).
  stealthJet: { speed: 315, hp: 3, damage: 1, dropChance: 0.6, label: 'Stealth strafer' },
  stealthBomber: { speed: 150, hp: 6, damage: 0, dropChance: 0.8, label: 'Stealth bomber' },
  diveBomber: { speed: 0, hp: 2, damage: 2, dropChance: 0.5, label: 'Dive bomber' },
  siege: { speed: 0, hp: 5, damage: 0, dropChance: 1, label: 'Siege battery' },
  spotter: { speed: 120, hp: 4, damage: 0, dropChance: 0.7, label: 'Spotter plane' },
  tender: { speed: 55, hp: 6, damage: 0, dropChance: 0.8, label: 'Repair ship' },
  guard: { speed: 0, hp: 1, damage: 0, dropChance: 0.03, label: 'Guard drone' },
  lure: { speed: 0, hp: 2, damage: 0, dropChance: 0.4, label: 'Lure beacon' },
  // Test Lab round 4 ("the missile can be a little quicker"): 48 → 54, 12.5%
  // faster. Its `damage` is its fireball's, a hit each tick: the missile
  // itself does none ("only damage should be from the fire").
  cloud: { speed: 54, hp: 2, damage: 1, dropChance: 0.3, label: 'Incendiary missile' },
};

/** The supertanker (The Behemoth Run): its hit points, the ships its loss
 *  counts as (the player's answer: three), from how far into a wave it
 *  sails, and its points multiplier when it comes through. */
// A heavy's direct hit sinks any ship outright, but the tanker takes
// `heavyHit` from one: two heavies, not one, are what sink it.
export const VIP = { hp: 8, loss: 3, after: 5, points: 4, targetShare: 0.3, heavyHit: 4 } as const;

/** Locks (Saltgate Canal): where a hull waits short of a shut gate, and how
 *  long each gate stays open (the fill wait is the map's, 6 s by the
 *  player's answer). `gateway`: a hull whose centre is less than this past
 *  the entry gate still straddles it (the gate can't shut on it), so a hull
 *  goes in only if its place in the chamber is clear of that. `grace`: the
 *  backstop, seconds past `inTime` after which the entry gate shuts even on
 *  a hull still in its gateway (that hull then rides this fill with the
 *  rest). Both came with the fix for the player's Saltgate note ("the gates
 *  for the canal did not work": docs/design/v3-saltgate-locks.md). */
export const LOCK = { stand: 44, inTime: 8, outTime: 6, gateway: 14, grace: 6 } as const;

/** Allied structures: the pace of an enemy inside a standing radar's sweep
 *  (log v29, the player's Marrow note: "have the radar slow enemy down that
 *  are in the radius instead of speeding up my munitions"; it used to make
 *  your shots fly 1.5× at what it tracked), and the share of launches the
 *  enemy aims at a structure; a battery's rate of fire and how long a hit
 *  knocks it out. */
export const POST = { radarSlow: 0.65, targetShare: 0.22, batteryGap: 1.3, batteryDown: 12, hitRadius: 30 } as const;

/** Log v96 (the Black Strait; the player: "The enemy should be able to
 *  attack the light tower"): the lighthouse is an allied post the enemy
 *  shells. `share` of the shells launched at a ship (not an authored
 *  launch's, which keeps its aim) go for the lighthouse instead while it is
 *  lit; its first hit dims the beam (to `dim` of its reach and width, and
 *  it flickers), the second puts it out for `dark` s, then it is relit
 *  whole. Draw only: the sim's bots never see the dark. */
export const LIGHTHOUSE = { share: 0.07, dim: 0.6, dark: 12, log: 96 } as const;

/** Log v96 (the Rig Field in the campaign; the player: "way too easy
 *  without the oil rigs being replaced"): with no encounter layer (the
 *  campaign before the rollout, Free Play), each wave from `from` tows in a
 *  relief rig (TOW) for every rig station down as the wave opens, at most
 *  `most[wave - from]` (the last for later waves), `first` and then `gap`
 *  of the wave's length apart. The Test Lab card's tows (the signature and
 *  the encounters) are as they were. Since log v97 every campaign run has
 *  the layer, so in the campaign this is replay-only (a v96 log or saved
 *  run); Free Play still has it. */
export const CAMPAIGN_TOWS = { from: 4, most: [1], first: 0.15, gap: 0.3, log: 96 } as const;

/** Fast attack boats: how hard they turn onto a ship (rad/s). */
export const FASTBOAT = { turnRate: 2.2, hitRadius: 26 } as const;

/** Log v69 (the player, on the Coves: "overhaul the boats ... a speed boat
 *  that rushes the cargo ships and explodes with fire; one with a small
 *  cannon that locks on a cargo ship and sails with it until it sinks it;
 *  the last kind shoots rockets like the rocket trucks but has a lot more
 *  health, more range, and is slower"): the Coves' three attack boats. All
 *  three are `fastboat` threats (THREATS.fastboat); `boat` tells which.
 *
 *  Speedboat (no `boat`): planes up out of its cove (`from` of its pace,
 *  full at `plane` s), swings a little side to side while it is far, rams
 *  for 2 and bursts into a `blast` px fireball (a picture; a fire ship's
 *  burn is the one that stays on the water).
 *  Gunboat (`gun`): runs to a station `stand` px beside the ship it has
 *  locked (66 before log v72, 150 now: "increase the range of the enemy ship
 *  with guns"), sails with it, and from `first` s alongside fires a `damage`
 *  shell every `every` s until the ship is sunk (then it locks the next). No
 *  boat but the speedboat comes within `keep` px of a hull (v72).
 *  Rocket boat (`rocket`): `hp` hits, `speed` px/s, keeps `range` px from
 *  its ship (330 before log v72; a Rocket Truck's fire from the road is about 200), raises its
 *  launcher `raise` s, then `perSalvo` red rockets (as a truck's: they
 *  can't be shot, one hit a salvo), `salvos` of them `gap` s apart, then it
 *  turns for home. */
export const BOATS = {
  speed: { from: 0.55, plane: 1.1, weave: 0.2, weaveHz: 2.6, blast: 54 },
  gun: { hp: 3, speed: 108, stand: 150, hold: 60, keep: 62, first: 1.6, every: 2.4, damage: 1, close: 80, turn: 3.2 },
  rocket: { hp: 6, speed: 46, range: 440, slack: 70, keep: 84, raise: 2.2, gap: 5, perSalvo: 3, spread: 18, rocketSpeed: 520, salvos: 3, ripple: 0.12, turn: 1.1 },
  /** Log v72 (the player: "boats come outta a cave ... clean up the entry
   *  animation ... boats slightly go over land"): a boat surfaces at the
   *  inner end of its cove's inlet over `emerge` s (the picture rises out of
   *  the water in a ring of foam), sails out through the mouth at `out` of
   *  its pace, and only then turns for its ship. `margin` px: how far
   *  clear of the shore a hull's middle is kept (every boat, always). */
  cove: { emerge: 1.1, out: 0.7, margin: 8 },
} as const;

/** Log v69: the mix of the Coves' own fast boats a wave sends (those that
 *  are not an encounter's, a fire ship or the boss's): from `gunFrom` every
 *  `gunEvery`th is a gunboat, from `rocketFrom` every `rocketEvery`th a
 *  rocket boat. */
export const BOAT_MIX = { gunFrom: 3, gunEvery: 3, rocketFrom: 6, rocketEvery: 4 } as const;

/** Log v80 (the Sharra Delta's boss, MAP_BOSS `bridge`): a stone bridge
 *  crosses the river, and in each boss round spans are dropped across the
 *  water. A hull sails up to `stand` px short of a standing span and waits
 *  there (the lock gate's stop, game.ts stopAt) until the span is cut. A span
 *  counts shots, as the Rig Field's rigs (SHOT_RIGS): any weapon's shot is
 *  one, the Charge Lance's charged shots count their whole weight (a half
 *  charge `halfDmg` = 3, a full lance `fullDmg` = 6: one lance cuts a whole
 *  span, and it cuts every span in the line it is fired along). `drop` s is
 *  how long a span takes to lower into the water (the warning: its stone
 *  hangs over the water first); `urgent` s is how urgent a span is to the bots
 *  (timeToImpact: it is shot as soon as nothing is nearer than that); a span
 *  reaches `reach` px either side of the lane (the river's width and the
 *  piers), and the guard posts stand `post` px off it. */
export const BRIDGE = { stand: 56, drop: 1.6, urgent: 3, reach: 96, post: 124 } as const;

/** Mines: how near a hull sets one off, and their wobble on the current. */
export const MINE = {
  hitRadius: 30,
  wobble: 6,
  /** Log v55 (round 15, HIDDEN_MINES): a hidden mine surfaces once a ship
   *  would sail onto it within this many seconds. Log v66 (the player:
   *  "make mines spottable about 1.5 from what it is now"): 3.75 s, from
   *  2.5 s, about 150-170 px of a ship's way and the mine's drift. */
  surface: 3.75,
  /** Log v66 (the player: "right before the ships collided with the mine,
   *  about 1/3 the spotting distance, the ship in the path will pause until
   *  that mine is gone or shot down"): a ship whose course would put it on a
   *  mine within this share of `surface` pauses by itself (game.ts
   *  minePace, on the maps whose convoy has `autoHold`). */
  holdShare: 1 / 3,
  /** Log v93 (the player on Sowers' Reach: "there's like a visible line ...
   *  or a bubble around the cargo ships for it to be detected"): a hidden
   *  mine surfaces once it drifts within `detect` px of a ship's middle (a
   *  ring drawn faintly round each ship), whatever its course; the carrier
   *  still by the `surface` rule. About where a mine on a ship's course
   *  surfaced before (median 150 px of the nearest ship). A mine laid unseen
   *  shows only a ripple and a word at the chute (`cue` s apart at most). */
  detect: 150,
  cue: 2.5,
} as const;

/** Log v48 (Sowers' Reach, MAP_SIGNATURE `sow`, and its Carpet Run under the
 *  encounter layer): a sowing bomber lays its mines in place of missiles,
 *  one every `every` s, while it is `near` to `far` px ahead of a ship along
 *  its course and within `across` px of its line, so each mine goes down in
 *  the water the ship is about to sail through. Its own route runs `line` of
 *  the lane's half-width up-current of the lane's middle, so its mines drift
 *  across the whole lane. */
export const SOW = { near: 60, far: 130, across: 190, every: 0.25, line: 0.6, rack: 3, armor: 1 } as const;

/** Log v99 (hub r36-bomber-mines, "Sow further out"): on a map whose mines
 *  stay hidden until a ship comes near (MINE.detect, Sowers' Reach), a
 *  sowing bomber lays its mines `near` to `far` px ahead of a ship, not
 *  SOW's 60-130 (inside the ring, so most surfaced as they landed), and
 *  flies `out` px further up-current (its signature line and the Carpet
 *  Run's vee alike), so a mine laid that far ahead still drifts onto the
 *  ships' course as they reach it, unseen until it is inside the ring
 *  (within `across` of its line: SOW's, plus the way out). Seen 150 px
 *  out, a mine gives a ship more warning than one that surfaced as it
 *  landed (and the ship holds for it), so to keep the waves as hard a
 *  wave's sowing bomber carries `rack` more guided missiles for the ships
 *  its mines have halted (SOW.rack + rack), and the lead bomber of each
 *  of the Carpet Run's vees `vee` (none before, no added armor; all three
 *  carrying one made the rounds about 0.35 ships harder than before). */
export const SOW_FAR = { near: 200, far: 300, out: 120, across: 310, rack: 1, vee: 1 } as const;

/** Log v49 (The Rig Field, MAP_SIGNATURE `kind: 'rig'`, lab only): a
 *  relief rig towed in along the rig line from the edge nearer its station,
 *  at `speed` px/s, `hp` hits to sink on the way. Docked, it stands at a
 *  downed rig's station with `dock` hits (that station launches again), or,
 *  with none down, adds `dock` hits to the most damaged rig standing (never
 *  over a rig's own); either way it comes loaded: `rack` guided missiles off
 *  the station at the ship nearest it, `gap` s apart, `fire` s after it
 *  docks (its deck lit as the warning). */
export const TOW = { hp: 10, speed: 48, dock: 20, rack: 1, gap: 0.5, fire: 1.5 } as const;

/** Log v55 (round 15, SHOT_RIGS, lab only): on a map whose rigs count
 *  shots, each rig standing from the start takes `rig` of the player's
 *  shots (a relief rig: TOW.hp on its tow, TOW.dock docked; a risen one:
 *  MAP_BOSS `rigHp`). Before, 40 hits of damage, and a power-up's shot or
 *  a flak cloud did many of them at once. */
export const RIG_SHOTS = { rig: 32 } as const;

/** Log v60 (The Citadel, lab only, under the encounter layer): the Citadel
 *  of Vey's structures count shots, as the Rig Field's rigs (SHOT_RIGS):
 *  each shield generator takes `generator` of the player's shots, the
 *  Citadel itself `citadel` (only while the shield is down). At the start
 *  of every wave the shield is raised again: a generator brought down
 *  stands again with its shots, and a silenced Citadel is manned again
 *  (SHIELD_RISES). Fire the Citadel launches as the map's signature (`dome`)
 *  can't be shot while it is inside the dome (`r` px round the Citadel) and
 *  the shield stands. Before (the campaign), 10 hits of damage a generator
 *  and 40 the Citadel, and brought down they stayed down. */
export const CITADEL = { generator: 3, citadel: 70 } as const;
/* Log v67 (the player: "it was down in wave 4, it should really only be
 * destroyed once, but it will come back for the boss wave"): the Citadel is
 * destroyed once. Until it falls the shield still rises again every wave
 * (a generator brought down stands again), and the Citadel keeps what it has
 * been dealt from wave to wave: `citadel` shots in all (14 before, a few
 * waves' work for the bot at 70, so the dome's fire still matters in the
 * waves before it falls). Once it has fallen it and its generators stay down,
 * its fire comes off the far silos, and only the boss rebuilds it. */

/** Log v53 (The Coves, MAP_SIGNATURE `fireShips`, and its Fire Fleet; lab
 *  only): a fire ship is a fast boat set alight, `hp` hits, at `speed` × a
 *  fast boat's. Sunk, or where it rams a ship, it bursts into a fireball on
 *  the water, an Incendiary Missile's (FOE.cloud: 75 px, a hit to a hull
 *  inside 0.7 s in and every 2 s after), burning `burn` s (about a hit
 *  to each hull that sails through it); its own ram does `ram`, so it wants sinking far
 *  out, at the cove mouth, not on the lane. */
export const FIRESHIP = { hp: 3, speed: 0.8, burn: 2.5, ram: 1 } as const;

/** Log v67 (Dreadnought Pass, under the encounter layer; the player: "the ship
 *  is lame, have it actually use the targets where the shot artillery and you
 *  can take out the targets ... it can still launch missiles and drones too,
 *  just make the missile look like it has a silo"): the battleship carries
 *  three gun turrets on its centre line and fires its artillery shells from
 *  them, one turret at a time, each on its own cycle, `slow` x the pass's
 *  broadside cadence, the three staggered; a turret is shot out in `hp` hits
 *  (its shells stop for the pass). Every other kind of a broadside (guided
 *  missiles, drones...) launches from the silo aft, its hatches opening
 *  `hatch` s before it fires. `slots` are the turrets' places along the hull
 *  (px forward of the hull's middle), `silo` the silo's; `turn` how fast a
 *  turret trains (rad/s); `len` and `beam` the hull's own. */
export const TURRET = {
  hp: 5,
  slow: 1.5,
  /** A boss round's battleship (it heaves to) fires this much faster. */
  bossQuick: 0.75,
  turn: 1.6,
  hatch: 0.9,
  slots: [104, 58, -122] as readonly number[],
  silo: -66,
  len: 340,
  beam: 62,
} as const;

/** The Dreadnought: seconds between broadsides, and what each one fires. */
export const BOSS = { firstShot: 6, every: 9, broadside: ['ballistic', 'ballistic', 'guided'] as ThreatKind[] } as const;

export const SUPERSONIC = {
  /** Seconds its lock line shows from launch (the warning). */
  arming: 1.1,
  /** Seconds of that it sits on the rail, still, and no target for anything
   *  (round 13). Log v27 (the player, Harbor Mouth, wave 5: "you can attack
   *  it basically as soon as it is off the truck"): it lifts off after
   *  this, no longer after the whole lock (1.1 s before). */
  rail: 0.4,
  /** Off the rail slowly: its speed ramps from `liftFrom` of full to full
   *  over `lift` s, so it lands when it did with 1.1 s still on the rail
   *  (rail + lift * (1 - liftFrom) / 2 = arming). It can be shot all the
   *  way, the lock line still showing until `arming`. */
  liftFrom: 0.2,
  lift: 1.75,
  turnRate: 0.9,
  /** Share of a wave's speed-up it takes (it is already fast). */
  waveSpeedShare: 0.3,
} as const;

export const HEAVY = {
  turnRate: 1.2,
  splash: 55,
  splashDamage: 1,
  waveSpeedShare: 0.5,
} as const;

export const CLUSTER = {
  turnRate: 2,
  /** It splits this far from its target. */
  splitRange: 200,
  /** Round 12 (the player: "sometimes it just comes straight off the trucks
   *  or silos and immediately breaks into the cluster munitions and doesn't
   *  give the player any chance to intercept"): a cluster never splits in
   *  its first `armAfter` s of flight, however close it was launched. It
   *  climbs off the rail at `climbFrom` of its pace, up to full pace at
   *  `armAfter`, so one launched next to its ships is still a missile in the
   *  air to shoot for 1.3 s; it splits as soon as it is armed and in range. */
  armAfter: 1.3,
  climbFrom: 0.45,
  bomblets: 4,
  /** Bomblets look for ships within this range of the split. */
  spread: 300,
  bombletTurn: 5,
  /** The fan (rad) between bomblets as they leave the split, each off the
   *  line to its own ship from log v91 (the cluster's heading before). */
  fan: 0.35,
} as const;

export const MOTHERSHIP = {
  /** Seconds between mini-drones. */
  spawnEvery: 2.6,
  waveSpeedShare: 0.5,
} as const;

export const BALLISTIC = {
  splash: 50,
  /** Damage to the other ships caught in the blast (the target takes full). */
  spill: 1,
  /** Peak altitude as a fraction of the shot's ground distance (capped). */
  apexFrac: 0.35,
  apexMax: 260,
  /** The arc never climbs above this y, so the whole flight stays tappable. */
  ceiling: 26,
  /** Without radar, the impact reticle shows from this fraction of the flight. */
  reticleFrom: 0.25,
  /** Shortest flight (s) at wave speed ×1; it shrinks as waves speed up. Close
   *  bases would otherwise land a shot faster than a person can react. */
  minFlight: 2.6,
} as const;

export const GUIDED = {
  turnRate: 2.4,
  /** Extra turn rate added as it closes, so it doesn't orbit its target. */
  terminalTurn: 4,
  terminalRange: 200,
  /** Off the rail slowly: speed ramps from this fraction to full over `boost` s,
   *  so a launch is seen before it closes. */
  boostFrom: 0.3,
  boost: 1,
  /** Guided missiles take only this share of a wave's speed-up. */
  waveSpeedShare: 0.5,
} as const;

/** Which threats go for the carrier instead of a ship, and from which wave.
 *  Playtest round 3: the carrier ended both real runs untouched, so losing
 *  it was never a risk; now missiles start hunting it from wave 3. */
export const CARRIER_STRIKE: Partial<Record<ThreatKind, { from: number; share: number }>> = {
  guided: { from: 3, share: 0.4 },
  ballistic: { from: 4, share: 0.25 },
  heavy: { from: 1, share: 0.4 },
  supersonic: { from: 1, share: 0.3 },
};

/** Waves come in raids: most launches bunch into a few seconds from several
 *  bases at once, with a short breather between, instead of a steady trickle
 *  (round 3: the screen sat empty 33–60% of every wave). */
export const RAID = {
  /** Seconds between raid starts. */
  every: 5,
  /** A raid's launches land within this many seconds of its start. */
  window: 4.5,
  /** Share of drones that still trickle in between raids. */
  trickle: 0.3,
  /** Seconds of warning before a raid: the bases about to fire light up and
   *  the raid's type is called out, so there is time to pick a formation. */
  warn: 2.5,
} as const;

/** Raids have a theme — one family of threat — so each calls for a
 *  different answer (round 3: formations need a reason to switch). */
export type RaidTheme = 'swarm' | 'barrage' | 'volley' | 'strike';

export const RAID_THEME: Record<ThreatKind, RaidTheme> = {
  drone: 'swarm',
  minidrone: 'swarm',
  mothership: 'swarm',
  mine: 'swarm',
  fastboat: 'swarm',
  rig: 'volley',
  generator: 'volley',
  citadel: 'volley',
  dreadnought: 'volley',
  turret: 'volley',
  span: 'volley',
  ballistic: 'barrage',
  heavy: 'barrage',
  cluster: 'barrage',
  bomblet: 'barrage',
  guided: 'volley',
  supersonic: 'volley',
  bomber: 'volley',
  strafer: 'strike',
  sprinter: 'swarm',
  hydra: 'volley',
  dart: 'volley',
  rocketTruck: 'barrage',
  attackHeli: 'strike',
  heliRocket: 'strike',
  torpedoSub: 'barrage',
  torpedo: 'barrage',
  armored: 'swarm',
  scavenger: 'swarm',
  stealthJet: 'strike',
  stealthBomber: 'strike',
  diveBomber: 'strike',
  siege: 'barrage',
  spotter: 'strike',
  tender: 'volley',
  guard: 'volley',
  lure: 'swarm',
  cloud: 'barrage',
};

// ---- Round 4: attack vectors beyond the fixed bases -----------------------

/** A submarine surfaces in open water (periscope and wake first), fires a
 *  salvo, and dives. It is a launcher, not a target. */
export const SUB = {
  /** Periscope and wake before it breaks the surface. */
  warn: 2,
  surface: 0.8,
  /** Seconds between launches in a salvo. */
  gap: 0.75,
  dive: 1,
  /** A ballistic salvo is this long, back to back. */
  salvo: 4,
} as const;

/** Aircraft come in from a screen edge after an arrow warns of them. */
export const PLANE = {
  warn: 2.2,
  /** A strafing run's guns hit every hull within this distance of its line. */
  band: 60,
  /** Gun impacts walk this far ahead of the jet. */
  gunLead: 70,
  /** A bomber drops this many guided missiles on its pass, one every
   *  `dropEvery` s, starting when a hull is within `dropReach` ahead of it.
   *  It flies one of the map's `bomberLines` (open water off the lanes), and
   *  its air-launched missiles are light (one hit): round 4's first runs had
   *  them start on top of the ships and they sank ~2.8 ships a game. */
  bombs: 2,
  /** Run-in: no drops until a bomber is this far onto the screen (≈2.3 s to
   *  shoot it down first), and no strafing until a jet is this far in. Ships
   *  enter at the left edge, so without it a plane from the left had targets
   *  under it the moment it appeared. */
  bomberRunIn: 400,
  strafeRunIn: 250,
  dropEvery: 1.2,
  dropReach: 280,
  /** A plane on a curved route steers for the point this far ahead on it,
   *  turning at most `turnRate` rad/s: a smooth banked turn, not a lurch. */
  look: 120,
  turnRate: 2.4,
} as const;

/** Missile trucks drive on enemy land: pop-ups drive to the shore, fire and
 *  reverse out; runners drive the whole shore road, stopping to fire. */
export const TRUCK = {
  speed: 75,
  runnerSpeed: 110,
  raise: 0.6,
  lower: 0.45,
  /** Seconds between launches while the launcher is up. */
  gap: 0.45,
  /** Log v92 (the player, Saltgate Canal: "it is unfair for them to shot
   *  hydra, cluster bomb, big bombs, & hyper missile extremely close to the
   *  cargo ships, they should only have ballistics missile or drones from
   *  that range"): a truck with a ship nearer than this (px) fires only
   *  ballistic missiles and drones; anything else it carries goes up as a
   *  ballistic missile (its red landing circle the warning). 260 px is about
   *  1.5 s of a cluster missile's flight, 2.6 s of a Hydra's and 1.2 s of a
   *  supersonic's with its rail; the bots' trucks fire from 85 to 330 px
   *  (Saltgate's pop-ups from about 100, Harbor Mouth's from 160 to 300).
   *  Log v98 (hub r35-harbor-trucks, the player's OK: "shrink the range to
   *  about 150 px"): 260 took Harbor Mouth's bot from 44% to 67% won, as
   *  most of its trucks fire from 160-300 px; at 150 only a point-blank
   *  truck changes what it fires. `closeOld` for a log of 92-97. */
  close: 150,
  closeOld: 260,
} as const;

/** From which wave each vector joins a map, and how many per wave. */
export interface VectorPlan {
  trucks: number;
  subs: number;
  strafers: number;
  bombers: number;
}

export const DRONE = {
  weaveAmp: 0.35,
  weaveFreq: 2.5,
} as const;

// V3: EMP and Strike Package are no longer power-ups (Strike came back as
// the Air Strike weapon, data/abilities.ts). A 'weapon' pickup
// loads one of the weapons you hold into the gun (which one is on the pickup).
// 'starshell' (the 20-map plan, The Black Strait only): lights the dark sea.
// 'nuke' (the weapons plan): clears the screen. One of the three default
// drops the player kept (ammo, repair, nuke); the others become boosts in
// phase 3.
export type PowerKind = 'ammo' | 'repair' | 'overdrive' | 'timewarp' | 'shield' | 'steam' | 'starshell' | 'nuke';
export type PickupKind = PowerKind | 'weapon';

export const PICKUP_KINDS: PowerKind[] = ['ammo', 'repair', 'overdrive', 'timewarp', 'shield', 'steam', 'starshell', 'nuke'];

export const PICKUPS = {
  life: 5,
  radius: 26,
  // Round 5: repair 30 → 20 ("a little OP": 15 repairs in two games). V3:
  // EMP (8) and Strike (7) are gone, the rest keep their weights. Time Warp:
  // 0 since Test Lab round 5 cut its weapon (its power-up had already left
  // the drops when that weapon went live).
  weights: { ammo: 40, repair: 20, overdrive: 22, timewarp: 0, shield: 8, steam: 9, starshell: 0, nuke: 3 } as Record<PowerKind, number>,
  /** The Nuke (the weapons plan, round 3: "about right"): the rarest drop,
   *  not before this wave, one on the water at a time. Structures and the
   *  Dreadnought take `nukeStructure` hits instead of dying (the player's
   *  pick in the weapons review of 2026-11-06: "3 hits, not a kill"). */
  nukeFrom: 3,
  nukeStructure: 3,
  /** A Star Shell's weight on a night map, and how long its light lasts (log v67: never dropped, the sea stays dark). */
  starshellWeight: 16,
  starshellTime: 6,
  repairHp: 2,
  carrierRepairHp: 2,
  overdriveTime: 5,
  /** Time Warp: threats move at this share of their speed. */
  warpTime: 4,
  warpScale: 0.4,
  /** Shield: ships and carrier take no damage. */
  shieldTime: 5,
  /** Full Steam: the convoy moves this much faster. */
  steamTime: 5,
  steamMult: 1.6,
} as const;

/** Taps reach this far on screen (CSS px) — converted to world units by the UI. */
export const TAP_RADIUS_PX = 44;

/** A new player's first run on the first map (web beta): its first this many
 *  waves sink nothing (Game.training, ui/app.ts play). */
export const TRAINING_WAVES = 1;
