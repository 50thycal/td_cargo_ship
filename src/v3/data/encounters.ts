// AUTHORED ENCOUNTERS for the three reference maps (docs/design/
// v3-map-convoy-lab-plan.md, §7, slice 5; what was measured:
// docs/design/v3-map-lab-slices2-5.md).
//
// LAB ONLY, and optional. A campaign run has no encounter layer and plays
// the shared wave table exactly as before. With the layer on, a wave still
// comes from the shared table (data/waves.ts) and the raid planner; an
// encounter is a few launches placed by hand on top, at a set moment, from
// set launchers, with a warning before them. What an encounter sends it
// first takes out of the wave's own budget (`replaces`), so a wave with an
// encounter is no bigger than one without.
//
// An encounter is a decision, not a list of extra enemies: each one says
// what the player is asked to choose, what answers it, and what would show
// it worked. Only enemies the map already has at that wave may appear
// (tests/v3/encounters.test.ts checks every beat against the map), except
// in a version that says it brings enemy pairs in (`guests`, below).
//
// VERSIONS (Test Lab round 12, docs/design/v3-round12-encounter-versions.md).
// Each reference map has three encounter versions, each built round one
// idea, so playing them side by side teaches us something for the maps'
// quality checklist:
// - v1, the original nine (slice 5), unchanged;
// - v2 "Set pieces": four big, named moments a map, each announced by a
//   call-out as it starts, with quiet waves between (the wave budget moves
//   from the quiet waves to the set pieces, `scale`);
// - v3 "Enemy pairs": an encounter in most waves, each built from one of
//   the enemy pairs (data/pairs.ts), taught, then combined, then escalated.
// A run's version is in its EncounterSetup (and so in its play log).

import type { ThreatKind } from './config';
import type { FoeId } from './foes';
import type { MapId } from './maps';

/** Bump when any encounter's beats change: runs under different encounters
 *  are never compared as one. Rev 2 (round 12): the versions; v1's beats
 *  are rev 1's, unchanged, so a rev 1 log replays as it did. Rev 3 (round
 *  12's fixes, from the round 11 scorecards): every version opens with an
 *  encounter on wave 1 (OPENERS), and The Strait's waves 5-10 send about
 *  10% more fire in every version (MAP_FIRE). Both are rev 3's only: a log
 *  of rev 1 or 2 plays as it did. Rev 4 (map rebuild phase 4, the reference
 *  maps brought to the map and wave rules: docs/design/v3-map-wave-rules.md):
 *  encounters may be replaced (`until`), and the reference maps' v1 plans
 *  are reworked; a rev 3 log plays as it did. Harbor Mouth's rev 4
 *  (docs/design/v3-p4-harbor.md): ten encounters, one a wave (HARBOR_R4),
 *  a calm before wave 10's climax (`calm`) and its boss rounds tuned at the
 *  neck (MAP_BOSS), all of it lab only. */
export const ENCOUNTER_REV = 4;

/** A reference map's encounter version. */
export type EncounterVersion = 'v1' | 'v2' | 'v3';
export const ENCOUNTER_VERSIONS: EncounterVersion[] = ['v1', 'v2', 'v3'];

/** The version a run with nothing said plays (every log before round 12). */
export const VERSION_DEFAULT: EncounterVersion = 'v1';

export interface EncounterSetup {
  rev: number;
  /** Only these encounters (by id), to look at one on its own. An empty
   *  list is the layer with nothing in it: the shared wave on the same
   *  dice, to compare an encounter's wave against. */
  only?: string[];
  /** The map's encounter version (absent: v1, as every log before round
   *  12). */
  version?: EncounterVersion;
  /** The call-out as each encounter starts: on or off whatever the
   *  version says (absent: the version's own `callouts`). */
  callouts?: boolean;
}

/** Is this a version id? */
export function isVersion(v: unknown): v is EncounterVersion {
  return typeof v === 'string' && (ENCOUNTER_VERSIONS as string[]).includes(v);
}

/** A run's version: what its setup says, else v1. */
export function setupVersion(s: Pick<EncounterSetup, 'version'> | null | undefined): EncounterVersion {
  return isVersion(s?.version) ? s.version : VERSION_DEFAULT;
}

/** Where a beat's launches come from: a base of the map (its index), a
 *  submarine at one of the map's surfacing spots, or an aircraft from one
 *  edge (+1: the left, flying right). */
export type BeatFrom = { base: number } | { sub: number } | { air: 1 | -1 } | { road: number } | { water: 'cross' };

/** Dunmar Crossing (log v58): a spotter beacon's calls. A Lure Beacon that
 *  rises in the water between the two lanes where the next outbound and
 *  inbound ships will pass each other (the crossing), marks the ship
 *  nearest it `charge` s before each call (a dashed line), and at each call
 *  a shell is lobbed at that ship from the shell silo nearest it: `calls`
 *  calls, the first `first` s after it is up, then every `every` s; its
 *  calls spent (or `life` s up), it sinks back. Only your own weapons sink
 *  it (it is a Lure Beacon: your helpers in its ring fire at it in vain). */
export interface BeaconCall {
  /** Its hits (a plain Lure Beacon's: 2). */
  hp: number;
  calls: number;
  first: number;
  every: number;
  charge: number;
  life: number;
}

/** Who a beat is aimed at, decided as each launch leaves: any ship (the
 *  sim's own pick), the ship furthest along, the ship nearest the narrows
 *  (Harbor Mouth's funnel), or (rev 4, map rebuild phase 4) the ship least
 *  far along, the one on the way in (The Gauntlet's danger stretch). Rev 4,
 *  chapter 1's Kesh and Marrow (docs/design/v3-ch1-kesh.md, v3-ch1-marrow.md):
 *  'near', the ship nearest the launcher as it fires (the Kesh Hook's south
 *  silo over the apex of the turn: the shortest flight on the map); 'mid',
 *  the ship nearest halfway along its lane (the Hook's apex, the stretch
 *  under Marrow's radar), from wherever it is fired; 'post',
 *  the map's allied structure while it stands (Lee of Marrow's radar tower),
 *  and once it is gone the ship nearest where it stood. Rev 4, chapter 2's
 *  Behemoth Run (docs/design/v3-ch2-behemoth.md): 'vip', the supertanker
 *  while it sails, else the ship furthest along. (The Island needs no aim
 *  of its own: 'near' from a far-shore silo is the north lane's ship.)
 *  Chapter 2's Saltgate Canal (docs/design/v3-ch2-saltgate.md, log v38):
 *  'lock', the ship held at a lock (in its chamber, or queued at its shut
 *  entry gate), the lock nearest the launcher first; with none held there,
 *  the ship nearest the launcher. Chapter 4's Delta (docs/design/
 *  v3-ch4-delta.md, log v57): 'switch', the newest ship bound for the
 *  branch the fork's switch is set to (the one least far along of those);
 *  none, the ship least far along. An Incendiary Missile aimed so bursts
 *  on the water at the mouth of that branch, ahead of the next ships.
 *  Chapter 4's Tidewater Flats (log v61,
 *  docs/design/v3-ch4-tide.md): 'crowd', the ship with the most hulls
 *  within CROWD_RADIUS of it (the ships bunched in the deep channel at low
 *  water), the one furthest along among equals; 'flats', the ship on the
 *  flats lane (a tide lane) nearest the launcher, a long flight from the
 *  north shore (none there at low water: the ship furthest from it). */
export type BeatAim = 'any' | 'lead' | 'narrows' | 'rear' | 'near' | 'mid' | 'post' | 'vip' | 'lock' | 'switch' | 'cross' | 'crowd' | 'flats';

export interface Beat {
  /** When, as a share of the wave's length (0 its first launch window, 1
   *  its last), plus seconds after that moment. */
  at: number;
  plus?: number;
  kind: ThreatKind;
  count: number;
  /** Seconds between its launches (a swarm: 0.35). */
  gap?: number;
  from: BeatFrom;
  aim?: BeatAim;
  /** A Rocket Truck down a pop-up road (`from: { road }`, log v42,
   *  Saltgate Canal's first truck): the salvos it fires (absent: a truck's
   *  own, FOE.rocketTruck.salvos), and its speed driving in, × a truck's
   *  own (absent: its own). */
  salvos?: number;
  drive?: number;
  /** Busier early waves (log v47, the player's answer to the chapter 2
   *  playtests: "just add in more drones and easy things to kill so it
   *  doesn't increase the difficulty but keep it busy"): easy filler on top
   *  of the wave, taken out of nothing. Only drones from a base, and only
   *  in waves 1-6. One shot down drops nothing (no pickup, no weapon:
   *  the run's loot comes as it would without it). The wave budget counts
   *  each filler launch as
   *  FILLER_WEIGHT of one (rule w-budget: a lone one-hit drone with a long
   *  flight is not a fraction of a raid). */
  filler?: boolean;
  /** The Coves (log v53): fast boats out of a cove that come as fire ships
   *  (data/config.ts FIRESHIP): more hits, and where one is sunk or rams,
   *  its fireball burns on the water. */
  fire?: boolean;
  /** The Coves (log v69): a fast boat that comes as a gunboat (a cannon, it
   *  locks a ship and sails with it) or a rocket boat (slow, sturdy, long
   *  range, salvos of red rockets): data/config.ts BOATS. */
  boat?: 'gun' | 'rocket';
  /** Dunmar Crossing (log v58): aimed only at ships in this lane (its
   *  index: 0 the outbound north lane, 1 the inbound south lane), when it
   *  has any. */
  lane?: number;
  /** Dunmar Crossing (log v58): a spotter beacon (kind 'lure', from
   *  `{ water: 'cross' }`) and its calls (BeaconCall). */
  beacon?: BeaconCall;
  /** The Citadel (log v60): a launch off the Citadel under its dome (MAP_
   *  SIGNATURE `dome`): it can't be shot while it is inside the dome and
   *  the shield stands. */
  dome?: boolean;
  /** The first log version that plays it (absent: every one). Log v101
   *  (TUNE_V101, the player's r40-ch2-bands): chapter 2's tuning beats on
   *  top of waves 4-10; an older log replays its waves without them. */
  since?: number;
  /** The first log version that no longer plays it (absent: every one
   *  since `since`). Log v103 (the player's r42-ch2-fresh): some of log
   *  v101's chapter 2 tuning beats, added against a mid-game Armory, left
   *  out for a player coming from chapter 1; logs 101-102 still play them. */
  until?: number;
}

/** What one filler launch counts for in a wave's budget (Beat `filler`,
 *  log v47): four easy drones weigh one launch. */
export const FILLER_WEIGHT = 0.25;

/** An enemy pair placed by an encounter (v3): one set of the pair (data/
 *  pairs.ts), or `count` sets `every` s apart, its members launched on the
 *  pair's own cues (the Test Lab's combo cards launch them the same way). */
export interface PairBeat {
  /** When its lead launches, as a Beat's `at` and `plus`. */
  at: number;
  plus?: number;
  /** The pair's id (data/pairs.ts). */
  pair: string;
  /** The base its lead comes out of, when the lead comes from a base: lit
   *  as a raid's warning before it fires. Absent: the pair's own rule. */
  base?: number;
  count?: number;
  every?: number;
}

export type ArcRole = 'teach' | 'combine' | 'escalate' | 'climax';

/** An encounter's internal notes, one sentence each, naming launch sites as
 *  the map draws them ("the east silo on the north shore"). */
export interface EncounterNotes {
  /** Which launch sites fire: silos, sub spots, edges, roads. */
  sites: string;
  /** Which ship or stretch it aims at. */
  target: string;
  /** How it uses the map's shape or mechanic. */
  usesMap: string;
}

export interface Encounter {
  id: string;
  map: MapId;
  version: EncounterVersion;
  /** The waves it plays in. */
  waves: number[];
  role: ArcRole;
  name: string;
  /** What the player sees, in a line. */
  premise: string;
  /** The call-out's second line as it starts (its first is the name):
   *  short, "Both shores at once". */
  callout: string;
  /** The decision it asks for, what answers it, and what would show it
   *  worked (for the designer: the Test Lab's pause screen shows the
   *  decision and the test, never the answer; round 8, the player: "they
   *  should just figure that out alone through play testing"). */
  decision: string;
  counters: string;
  succeeds: string;
  /** Internal design notes (rule g-named, docs/design/v3-map-data-checks.md):
   *  where it fires from, what it aims at and how it uses the map. For the
   *  designer and the checks only; never shown in the game, and it changes
   *  nothing a run plays (the call-out stays the player's line). */
  notes: EncounterNotes;
  beats: Beat[];
  /** Enemy pairs it places (v3). */
  pairs?: PairBeat[];
  /** Taken out of the wave's own launches, so the wave is no bigger.
   *  `extras` (chapter 2, rev 4): of the map's own extra kinds (data/maps.ts
   *  `extras`: supersonic, heavy, cluster...) or its aircraft (a strafer, a
   *  bomber: log v32, the Island's debut waves), each taken only if the
   *  wave has one. */
  replaces: { drones?: number; ballistic?: number; guided?: number; extras?: Partial<Record<ThreatKind, number>> };
  /** The encounter revision it came in (absent: 1, or 2 for v2 and v3,
   *  their first). A run plays only the encounters of its own rev or
   *  before, so an older log replays as it did. */
  rev?: number;
  /** The last encounter revision it plays in (absent: every one since its
   *  own). Phase 4 replaces encounters under rev 4: the old one keeps
   *  `until: 3`, so a rev 3 log replays as it did. */
  until?: number;
  /** Wave 1's opener (rev 3): a light first look at the version's first
   *  encounter, so the map's opening shows what the map is. Not a set piece
   *  (v2's four stay its peaks); it may preview what the map has by wave
   *  2 (a shell, a periscope), and nothing later. */
  opener?: boolean;
  /** A breath before it (rev 4, rule w-calm: "a short calm before wave
   *  10's climax"): the wave's own raids and trickling drones that would
   *  fly in the `calm` s before its first beat come before that instead
   *  (calmBefore), so the climax starts out of a quiet sky. */
  calm?: number;
}

const base = (i: number): BeatFrom => ({ base: i });
const sub = (i: number): BeatFrom => ({ sub: i });
const road = (i: number): BeatFrom => ({ road: i });

/** The original nine (slice 5), version 1. Their beats are rev 1's. */
const V1: Omit<Encounter, 'version' | 'callout'>[] = [
  // ---- The Strait: where threats come from, and how to answer one ---------
  {
    id: 'strait-ranging-shots',
    map: 'strait',
    // Replaced in rev 4 (phase 4: docs/design/v3-p4-strait.md).
    until: 3,
    waves: [2, 3, 4],
    role: 'teach',
    name: 'Ranging shots',
    premise: 'The middle base lights up alone and lobs two shells, one after the other.',
    decision: 'Read one warning from one place: where will it land, and which ship is under it?',
    counters: 'Tap each shell in flight, the first as soon as it climbs.',
    succeeds: 'Hull lost to these shells is lower than to the same two ballistics in the shared wave; first shot at them comes sooner.',
    notes: {
      sites: 'The middle silo on the north shore, on its own.',
      target: 'The lead ship, furthest east along the lane.',
      usesMap: 'One silo straight across the water from the carrier teaches the north shore\'s long warning: each shell crosses the whole open water, so there is time to read where it lands.',
    },
    beats: [{ at: 0.3, kind: 'ballistic', count: 2, gap: 1.6, from: base(1), aim: 'lead' }],
    replaces: { ballistic: 2 },
  },
  {
    id: 'strait-screen',
    map: 'strait',
    // Replaced in rev 4 (phase 4: docs/design/v3-p4-strait.md).
    until: 3,
    waves: [5, 6, 7],
    role: 'combine',
    name: 'The screen',
    premise: 'A drone swarm from the east base, and a guided missile behind it from the same pad.',
    decision: 'Shoot the swarm in front, or reach through it for the missile that does the damage?',
    counters: 'One tap on the missile early; a blast weapon on the swarm.',
    succeeds: 'The missile is shot at before half the swarm is down in most runs; hull lost to guided in these waves does not rise.',
    notes: {
      sites: 'The east silo on the north shore, for both the swarm and the missile behind it.',
      target: 'The swarm at any ship, the missile at the lead ship near the delivery end.',
      usesMap: 'The east silo is the one nearest the ships about to deliver, so the swarm screens the missile with the shortest flight on the map.',
    },
    beats: [
      { at: 0.45, kind: 'drone', count: 6, gap: 0.35, from: base(2) },
      { at: 0.45, plus: 1.4, kind: 'guided', count: 1, from: base(2), aim: 'lead' },
    ],
    replaces: { drones: 6, guided: 1 },
  },
  {
    id: 'strait-rolling-push',
    map: 'strait',
    // Replaced in rev 4 (phase 4: docs/design/v3-p4-strait.md).
    until: 3,
    waves: [8, 9, 10],
    role: 'escalate',
    name: 'Rolling push',
    premise: 'The three bases fire in turn, west to east, two seconds apart: drones, then shells, then a guided pair.',
    decision: 'Three different answers in six seconds, each with its own warning: take them in order or get ahead of the last?',
    counters: 'Follow the lit base; the shells need a tap each; the guided pair needs the taps.',
    succeeds: 'Launches overlap on screen more than in the shared wave, with no more of them: harder by timing, not by count.',
    notes: {
      sites: 'All three north-shore silos in turn, west, middle, then east, two seconds apart.',
      target: 'The swarm and the guided pair at any ship, the shells at the lead ship.',
      usesMap: 'The three silos in a row along one shore make the fire sweep along the lane with the convoy: harder by timing, not by count.',
    },
    beats: [
      { at: 0.55, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.55, plus: 2, kind: 'ballistic', count: 2, gap: 0.8, from: base(1), aim: 'lead' },
      { at: 0.55, plus: 4, kind: 'guided', count: 2, gap: 0.9, from: base(2), aim: 'any' },
    ],
    replaces: { drones: 5, ballistic: 2, guided: 2 },
  },
  // ---- The Gauntlet: two shores, one pair of thumbs ----------------------
  {
    id: 'gauntlet-north-then-south',
    map: 'gauntlet',
    // Replaced in rev 4 (map rebuild phase 4: docs/design/v3-p4-gauntlet.md).
    until: 3,
    waves: [2, 3, 4],
    role: 'teach',
    name: 'North, then south',
    premise: 'A swarm from the north shore; four seconds later, one from the south.',
    decision: 'Finish the first shore before the second opens, or leave some to turn round in time?',
    counters: 'Clear north fast; the south swarm has its own warning.',
    succeeds: 'Taps cross the carrier line once, not back and forth; damage by shore is even.',
    notes: {
      sites: 'The north-west silo, then the south-west silo four seconds later.',
      target: 'Any ship on either lane, as the convoy enters the west end of the channel.',
      usesMap: 'The two shores with the carrier between them: the second swarm comes from the other side once the first has pulled the player north.',
    },
    beats: [
      { at: 0.3, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.3, plus: 4, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
    ],
    replaces: { drones: 8 },
  },
  {
    id: 'gauntlet-overlap',
    map: 'gauntlet',
    // Replaced in rev 4 (map rebuild phase 4: docs/design/v3-p4-gauntlet.md).
    until: 3,
    waves: [5, 6, 7],
    role: 'combine',
    name: 'Overlap',
    premise: 'Shells from the north-east base while a swarm is still coming off the south-west one.',
    decision: 'Two shores at once and two kinds of answer: which lane do you save first?',
    counters: 'Shells first (they are committed and few), then the swarm.',
    succeeds: 'Both shores have threats in the air together for three seconds or more; the far lane is not abandoned.',
    notes: {
      sites: 'The south-west silo\'s swarm, then shells from the north-east silo.',
      target: 'The swarm at any ship, the shells at the lead ship further east.',
      usesMap: 'Opposite shores and opposite ends of the channel, so the two threats never sit in one sweep of the thumb.',
    },
    beats: [
      { at: 0.45, kind: 'drone', count: 6, gap: 0.35, from: base(2) },
      { at: 0.45, plus: 1.2, kind: 'ballistic', count: 2, gap: 0.9, from: base(1), aim: 'lead' },
    ],
    replaces: { drones: 6, ballistic: 2 },
  },
  {
    id: 'gauntlet-crossfire',
    map: 'gauntlet',
    // Replaced in rev 4 (map rebuild phase 4: docs/design/v3-p4-gauntlet.md).
    until: 3,
    waves: [8, 9, 10],
    role: 'climax',
    name: 'Crossfire',
    premise: 'Both shores open together, and a strafing run comes down the channel between them.',
    decision: 'Everything is warned of at once: what can wait two seconds, and what cannot?',
    counters: 'The strafer has the shortest fuse on a dense lane; the shores\' swarms are slow.',
    succeeds: 'The most threats on screen at once is higher than in the shared wave with no more launched; a person can say afterwards what hit them.',
    notes: {
      sites: 'The north-west and south-west silos together, then the south-east silo\'s missile and a strafer in from the west edge.',
      target: 'The swarms at any ship, the missile at the lead ship, the strafer down the channel.',
      usesMap: 'Every side of the channel at once: both shores, the far east end, and the air down the middle where the carrier sits.',
    },
    beats: [
      { at: 0.55, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.55, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
      { at: 0.55, plus: 1.2, kind: 'guided', count: 1, from: base(3), aim: 'lead' },
      { at: 0.55, plus: 2.5, kind: 'strafer', count: 1, from: { air: 1 } },
    ],
    replaces: { drones: 14, guided: 1 },
  },
  // ---- Harbor Mouth: when to be in the funnel ------------------------------
  {
    id: 'harbor-open-water',
    map: 'harbor',
    waves: [1, 2, 3],
    role: 'teach',
    name: 'Open water',
    premise: 'The west base fires at the ships still in the wide water; the narrows are quiet.',
    decision: 'Learn the two halves of the map: the wide water forgives, the narrows will not.',
    counters: 'Ordinary interception; nothing is aimed into the funnel yet.',
    succeeds: 'No sinking in the narrows in waves 1 to 3; hull lost sits in the first third of the board.',
    notes: {
      sites: 'The north-west silo, the one furthest from the harbour.',
      target: 'Any ship while the convoy is still in the wide open water in the west.',
      usesMap: 'The open water is the safe stretch: a swarm with a long run in teaches the map before the neck matters.',
    },
    beats: [{ at: 0.35, kind: 'drone', count: 5, gap: 0.35, from: base(0) }],
    replaces: { drones: 5 },
    until: 3,
  },
  {
    id: 'harbor-funnel-salvo',
    map: 'harbor',
    waves: [4, 5, 6, 7],
    role: 'combine',
    name: 'Funnel salvo',
    premise: 'A submarine surfaces off the narrows and fires a salvo into the mouth of the funnel.',
    decision: 'The periscope shows before the salvo: shoot the sub, or save the taps for its four shells?',
    counters: 'Shoot the shells as they climb; the periscope is the warning, and a weapon loaded early covers the mouth.',
    succeeds: 'Hull lost in the middle third falls as the periscope is learnt (waves 4 to 7 against each other), and deliveries do not.',
    notes: {
      sites: 'A submarine at the sub spot off the mouth of the narrows, north of the neck.',
      target: 'The ship nearest the narrows, as it enters the funnel.',
      usesMap: 'Puts the sub\'s short warning right on the danger stretch, where the lane closes and the ships cannot spread out.',
    },
    beats: [{ at: 0.45, kind: 'ballistic', count: 4, gap: 0.75, from: sub(1), aim: 'narrows' }],
    replaces: { ballistic: 4 },
    until: 3,
  },
  {
    id: 'harbor-last-mile',
    map: 'harbor',
    waves: [8, 9, 10],
    role: 'climax',
    name: 'The last mile',
    premise: 'The east bases fire down the funnel at the ships about to deliver, as a swarm comes in from the south.',
    decision: 'The ships nearest home are the ones aimed at: defend the last mile or the ones behind?',
    counters: 'The guided pair first; the swarm is slower than it looks from this side.',
    succeeds: 'Sinkings in the last third do not rise against the shared wave, with the same number launched.',
    notes: {
      sites: 'The north-east headland silo, the south headland silo, then the south-east silo at the mouth.',
      target: 'The lead ship about to deliver for the missiles, any ship for the swarm, the ship nearest the narrows for the shells.',
      usesMap: 'The silos round the harbour mouth fire into the last mile of the funnel, the map\'s danger stretch, from both sides of the neck.',
    },
    beats: [
      { at: 0.55, kind: 'guided', count: 2, gap: 0.9, from: base(2), aim: 'lead' },
      { at: 0.55, plus: 1.5, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
      { at: 0.55, plus: 3, kind: 'ballistic', count: 2, gap: 0.8, from: base(4), aim: 'narrows' },
    ],
    replaces: { drones: 5, ballistic: 2, guided: 2 },
    until: 3,
  },
];

/** Version 1's call-out lines (only shown when a run turns call-outs on). */
const V1_CALLOUT: Record<string, string> = {
  'strait-ranging-shots': 'Two shells, one after the other',
  'strait-screen': 'A missile behind the swarm',
  'strait-rolling-push': 'West to east, two seconds apart',
  'gauntlet-north-then-south': 'North shore, then south',
  'gauntlet-overlap': 'Shells and a swarm, two shores',
  'gauntlet-crossfire': 'Both shores and a strafer',
  'harbor-open-water': 'Drones on the open water',
  'harbor-funnel-salvo': 'A sub fires into the funnel',
  'harbor-last-mile': 'Everything on the last mile',
};

// ---- The Strait, rev 4 (map rebuild phase 4: docs/design/v3-p4-strait.md) --
// The Strait keeps its design (open water, one enemy shore: the player's
// call, round 1) and its v1 waves follow the wave rules: one encounter a
// wave, never the same one twice in a row; teach (1-2), first stakes (3-4),
// combine (5-6), escalate (7-9), climax (10). The map's problem: every
// threat comes off one shore, and the further east the ships sail, the
// nearer the launchers and the shorter the warning. So the encounters aim
// at the ship furthest along (the middle and last thirds of the lane, the
// danger stretch) and leave the west third, where everything has the whole
// open water to cross, the safe one. Their launchers move east, then onto
// the water, as the waves go on (the warning falls).
// - From wave 3 each takes all of its wave's own shells and sends its own,
//   aimed at the lead ship. The planner's submarines then carry drones: a
//   sub with a shell in its raid fills a salvo of four from a random spot,
//   the west ones too, and those salvos made the west third hot (26% of the
//   hull lost, rev 3; the safe stretch must stay under 25%).
// - What each sends against what it replaces sets its wave's weight (the
//   bots' curve had cliffs on waves 6 and 8): launches stay within a tenth
//   of the wave with no encounter, wave 10 a tenth under.
// - Wave 10's climax comes after the wave's own fire is spent (`at: 1`),
//   so a calm of about 6-10 s falls before it.
// - Log 82 (2026-12-02, the player: "Hard for a new player might need to
//   tone down wave 9 and 10"): wave 9's two guided missiles come one at a
//   time (the second late in the wave) instead of a pair, and it takes a
//   little more of the wave's own fire; wave 10 sends one guided missile
//   instead of two, a shell fewer and a small west swarm in place of part
//   of the east one. About a quarter off the ships lost on both
//   (docs/design/v3-p4-strait.md, "Log 82"). Waves 1-8 and the boss rounds
//   are as they were.
// - Log 83 (2026-12-02, the player said yes to smoothing the step from wave
//   7 to 8): the far-east sub's salvo of three shells moves from wave 8 to
//   late in wave 7; wave 8 keeps two shells from that sub and sends one
//   shell fewer from the middle silo. Waves 7 to 10 then climb in steps
//   about as big as each other (docs/design/v3-p4-strait.md, "Log 83").
// Wave 1 keeps rev 3's opener (strait-ranging-opener). Rev 3's three
// (ranging shots, the screen, the rolling push) end at rev 3 (`until`).
const STRAIT_R4: Omit<Encounter, 'version'>[] = [
  {
    id: 'strait-far-silo',
    map: 'strait',
    rev: 4,
    waves: [2],
    role: 'teach',
    name: 'The long crossing',
    callout: 'Drones crossing the whole strait',
    premise: 'A swarm from the far west silo flies the length of the strait at the ship furthest along; a shell from the middle silo follows it.',
    decision: 'The longest warning on the map: meet the swarm out over the water, or wait until it is over the ships?',
    counters: 'Tap the swarm early, anywhere along its long flight; the shell after it needs one tap.',
    succeeds: 'The swarm is shot at before it reaches the lane in most runs; no ship lost on wave 2.',
    notes: {
      sites: 'The west silo on the north shore for the swarm, then the middle silo for one shell.',
      target: 'The lead ship, far to the east, so the swarm crosses the board on the diagonal and lands in the middle or last third.',
      usesMap: 'The silo furthest from where it aims shows the map\'s long warning: the same shore that fires every shot, and how much water there is to cross.',
    },
    beats: [
      { at: 0.3, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'lead' },
      { at: 0.3, plus: 2.5, kind: 'ballistic', count: 1, from: base(1), aim: 'lead' },
    ],
    replaces: { drones: 4, ballistic: 1 },
  },
  {
    id: 'strait-silo-to-silo',
    map: 'strait',
    rev: 4,
    waves: [3],
    role: 'teach',
    name: 'Silo to silo',
    callout: 'Shells, each one closer',
    premise: 'The middle silo lobs a shell at the lead ship, then the east silo lobs three more: each one closer, each with less warning.',
    decision: 'The first stakes: the second and third shells come from nearer the ships. Shoot each as it climbs, or let the far one go and stand ready?',
    counters: 'A tap on each shell as it climbs; the east silo\'s three need the quicker hand.',
    succeeds: 'Each shell is shot at before it lands in most runs; a ship hit means the east silo was late, not unseen.',
    notes: {
      sites: 'The middle silo on the north shore, then the east silo three times.',
      target: 'The lead ship among those a shell can reach (west of x 1280), in the middle third of the lane.',
      usesMap: 'Middle then east along the one shore: the warning shortens as the launcher moves towards the delivery end, the map\'s problem in three shells.',
    },
    beats: [
      { at: 0.4, kind: 'ballistic', count: 1, from: base(1), aim: 'lead' },
      { at: 0.4, plus: 2.2, kind: 'ballistic', count: 3, gap: 0.9, from: base(2), aim: 'lead' },
    ],
    replaces: { ballistic: 3 },
  },
  {
    id: 'strait-periscope',
    map: 'strait',
    rev: 4,
    waves: [4],
    role: 'teach',
    name: 'Periscope ahead',
    callout: 'A sub surfaces ahead of the ships',
    premise: 'A periscope shows in the open water north-east, ahead of the convoy; the sub surfaces and fires four shells at the lead ship while the east silo sends a swarm at it.',
    decision: 'Fire from the water as well as from the shore: watch the periscope, or the silo?',
    counters: 'Tap the shells as the sub fires them (they climb fast from close); the swarm is slow and has its own warning.',
    succeeds: 'The salvo is shot at in most runs; hull lost is in the last third, not the first.',
    notes: {
      sites: 'The sub spot in the north-east water (1180, 245), then the east silo on the north shore.',
      target: 'The lead ship, in the last third of the lane, for the salvo and the swarm.',
      usesMap: 'The first launcher off the shore: from the open water just north of the lane the shells have half a silo\'s flight, the warning the late stretch gets from here on.',
    },
    beats: [
      { at: 0.45, kind: 'ballistic', count: 4, from: sub(1), aim: 'lead' },
      { at: 0.45, plus: 1.5, kind: 'drone', count: 6, gap: 0.35, from: base(2), aim: 'lead' },
    ],
    replaces: { ballistic: 4, drones: 4 },
  },
  {
    id: 'strait-swarm-screen',
    map: 'strait',
    rev: 4,
    waves: [5],
    role: 'combine',
    name: 'Swarm screen',
    callout: 'A missile behind a swarm',
    premise: 'A swarm out of the east silo with a guided missile behind it from the same silo, the missile at the lead ship; a shell from the middle silo after it. A smaller swarm off the middle silo opens the wave.',
    decision: 'Shoot the swarm in front, or reach through it for the missile that does the damage?',
    counters: 'One tap on the missile early; a blast weapon on the swarm.',
    succeeds: 'The missile is shot at before half the swarm is down in most runs; a good player loses no more than a ship over waves 1 to 5.',
    notes: {
      sites: 'The east silo on the north shore for the swarm and the missile, the middle silo for the shell and the opening swarm.',
      target: 'The missile and the shell at the lead ship, in the last third; the swarms at any ship, from the east, so the west ships get the longest warning.',
      usesMap: 'The east silo is nearest the ships about to deliver: the swarm screens the missile on the shortest flight from the shore.',
    },
    beats: [
      { at: 0.45, kind: 'drone', count: 8, gap: 0.35, from: base(2) },
      { at: 0.45, plus: 1.4, kind: 'guided', count: 1, from: base(2), aim: 'lead' },
      { at: 0.45, plus: 3, kind: 'ballistic', count: 1, from: base(1), aim: 'lead' },
      { at: 0.2, kind: 'drone', count: 4, gap: 0.35, from: base(1) },
    ],
    replaces: { drones: 6, guided: 1, ballistic: 4 },
  },
  {
    id: 'strait-both-ways',
    map: 'strait',
    rev: 4,
    waves: [6],
    role: 'combine',
    name: 'Both ways',
    callout: 'Drones from the north, a sub south',
    premise: 'A swarm from the west silo crosses towards the lead ship while a sub surfaces south of the lane, on the carrier\'s side, and fires three shells at it. Before it, a sub to the north-east; after it, a guided pair from the east silo.',
    decision: 'Two directions at once: north for the swarm, or south for the sub\'s shells?',
    counters: 'The shells first: they are few and close. The swarm has the whole strait to cross.',
    succeeds: 'Both are in the air together for three seconds or more, and the lead ship lives in most runs.',
    notes: {
      sites: 'The sub spot in the north-east water (1180, 245) first; then the west silo on the north shore with the sub spot south-east of the lane (1350, 700), on the friendly side; then the east silo.',
      target: 'The lead ship, in the last third of the lane, from both sides.',
      usesMap: 'The one shore is the north; the sub breaks that rule from behind the ships, so the player has to look both ways for the first time.',
    },
    beats: [
      { at: 0.5, kind: 'drone', count: 7, gap: 0.35, from: base(0), aim: 'lead' },
      { at: 0.5, plus: 1, kind: 'ballistic', count: 3, from: sub(4), aim: 'lead' },
      { at: 0.25, kind: 'ballistic', count: 3, from: sub(1), aim: 'lead' },
      { at: 0.75, kind: 'guided', count: 2, gap: 0.9, from: base(2), aim: 'lead' },
    ],
    // Wave 6 was a cliff (the supersonic's first wave): it gives up more
    // than it sends.
    replaces: { drones: 7, ballistic: 5, guided: 2 },
  },
  {
    id: 'strait-down-the-lane',
    map: 'strait',
    rev: 4,
    waves: [7],
    role: 'escalate',
    name: 'Down the lane',
    callout: 'A strafer, two missiles and a sub',
    premise: 'A strafer comes in from the east edge up the convoy\'s lane while the east silo fires a guided pair at the lead ship, the middle silo a swarm and a shell; swarms from the east and middle silos before and after, and late in the wave a sub off the east end fires three shells at the lead ship.',
    decision: 'The strafer has the shortest fuse; the missiles have further to fly. Which first?',
    counters: 'The strafer as it lines up; then a tap each on the missiles.',
    succeeds: 'The strafer is shot down before its run ends in most runs; the missiles are shot at.',
    notes: {
      sites: 'A strafer in from the east edge, the east silo on the north shore for two guided missiles and a swarm, the middle silo for a swarm, a shell and a last swarm; late in the wave the sub spot in the far east water (1520, 250).',
      target: 'The strafer up the lane from the delivery end, the missiles, the shell and the sub\'s three shells at the lead ship, the swarms at any ship.',
      usesMap: 'The open water gives the strafer a clear run the length of the lane; coming from the east, it meets the lead ships first, where the east silo\'s missiles land.',
    },
    beats: [
      { at: 0.4, kind: 'strafer', count: 1, from: { air: -1 } },
      { at: 0.4, plus: 1.5, kind: 'guided', count: 2, gap: 0.9, from: base(2), aim: 'lead' },
      { at: 0.4, plus: 2, kind: 'drone', count: 5, gap: 0.35, from: base(1) },
      { at: 0.4, plus: 3.5, kind: 'ballistic', count: 1, from: base(1), aim: 'lead' },
      { at: 0.15, kind: 'drone', count: 5, gap: 0.35, from: base(2) },
      { at: 0.75, kind: 'drone', count: 4, gap: 0.35, from: base(1) },
      // Log 83: the far-east sub's salvo moved here from wave 8 (which keeps
      // two shells from it and one fewer from the middle silo).
      { at: 0.7, kind: 'ballistic', count: 3, from: sub(2), aim: 'lead' },
    ],
    replaces: { drones: 7, guided: 2, ballistic: 5 },
  },
  {
    id: 'strait-sweep-east',
    map: 'strait',
    rev: 4,
    waves: [8],
    role: 'escalate',
    name: 'Sweep east',
    callout: 'West to east, two seconds apart',
    premise: 'The three silos fire in turn, west to east, two seconds apart: drones, then shells, then a guided missile, all at the ship furthest along. Earlier, a sub off the east end fires two shells at it.',
    decision: 'Three answers in four seconds, each with its own warning: take them in order or get ahead of the last?',
    counters: 'Follow the lit silo; the shells need a tap each; the missile needs the last.',
    succeeds: 'Launches overlap on screen more than in the shared wave, with fewer of them: harder by timing, not by count.',
    notes: {
      sites: 'All three north-shore silos in turn, west, middle, then east, two seconds apart; before them the sub spot in the far east water (1520, 250); swarms from the east and middle silos to open and close the wave.',
      target: 'The sweep and the sub at the lead ship, in the middle and last thirds; the opening and closing swarms at any ship.',
      usesMap: 'The three silos in a row along one shore make the fire sweep along the lane with the convoy, its warning shorter at each step.',
    },
    beats: [
      { at: 0.55, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'lead' },
      { at: 0.55, plus: 2, kind: 'ballistic', count: 2, gap: 0.8, from: base(1), aim: 'lead' },
      { at: 0.55, plus: 4, kind: 'guided', count: 1, from: base(2), aim: 'lead' },
      { at: 0.25, kind: 'ballistic', count: 2, from: sub(2), aim: 'lead' },
      { at: 0.1, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
      { at: 0.8, kind: 'drone', count: 4, gap: 0.35, from: base(1) },
    ],
    // Wave 8 was the second cliff: it gives up more than it sends.
    replaces: { drones: 9, ballistic: 6, guided: 2 },
  },
  {
    id: 'strait-ambush',
    map: 'strait',
    rev: 4,
    waves: [9],
    role: 'escalate',
    name: 'Ambush ahead',
    callout: 'Two subs ahead of the ships',
    premise: 'Two periscopes in the north-east water, ahead of the convoy; the subs fire four and three shells at the lead ship as a swarm comes off the middle silo and a guided missile off the east one, and a second missile follows late in the wave.',
    decision: 'Two salvos from the water and a swarm from the shore: which sub is first, and is the swarm a feint?',
    counters: 'The salvos as they climb, nearest sub first; the swarm with a blast weapon.',
    succeeds: 'Both salvos are shot at; the lead ship lives in most runs for the player.',
    notes: {
      sites: 'The sub spots in the north-east water (1180, 245) and the far east (1520, 250), then the middle silo and the east silo on the north shore (an east swarm opens the wave).',
      target: 'The salvos and the two guided missiles at the lead ship, in the middle and last thirds; the swarms at any ship.',
      usesMap: 'Two subs just north of the delivery end give the shortest warning on the map before the climax.',
    },
    beats: [
      { at: 0.5, kind: 'ballistic', count: 4, from: sub(1), aim: 'lead' },
      { at: 0.5, plus: 1.5, kind: 'ballistic', count: 3, from: sub(2), aim: 'lead' },
      { at: 0.5, plus: 2.5, kind: 'drone', count: 6, gap: 0.35, from: base(1) },
      { at: 0.2, kind: 'drone', count: 6, gap: 0.35, from: base(2) },
      { at: 0.5, plus: 4, kind: 'guided', count: 1, from: base(2), aim: 'lead' },
      { at: 0.8, kind: 'guided', count: 1, from: base(2), aim: 'lead' },
    ],
    replaces: { ballistic: 7, drones: 10, guided: 2 },
  },
  {
    id: 'strait-final-approach',
    map: 'strait',
    rev: 4,
    waves: [10],
    role: 'climax',
    name: 'Final approach',
    callout: 'Everything at the leading ships',
    premise: 'After the wave\'s own fire is spent and a few quiet seconds, all three silos and a sub off the east end open together on the ships nearest delivery: a guided missile, the sub\'s shells and swarms.',
    decision: 'Everything is warned of at once: what can wait two seconds, and what cannot?',
    counters: 'The sub\'s shells and the guided missile have the shortest fuses; the swarms are slow.',
    succeeds: 'The most threats on screen at once is the map\'s highest; a person can say afterwards what hit them.',
    notes: {
      sites: 'The west and middle silos\' swarms, the east silo\'s guided missile, the sub spot in the far east water (1520, 250) and the middle silo\'s shells; an east swarm early in the wave.',
      target: 'The west swarm, the guided missile and the sub\'s shells at the lead ship; the rest at any ship.',
      usesMap: 'The whole shore and the water off the delivery end at once, on the stretch with the shortest warning: the map\'s problem at its largest.',
    },
    beats: [
      { at: 1, plus: 2.5, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'lead' },
      { at: 1, plus: 3.3, kind: 'drone', count: 5, gap: 0.35, from: base(1) },
      { at: 1, plus: 4, kind: 'guided', count: 1, from: base(2), aim: 'lead' },
      { at: 1, plus: 4.5, kind: 'ballistic', count: 2, from: sub(2), aim: 'lead' },
      { at: 1, plus: 5, kind: 'ballistic', count: 1, from: base(1) },
      { at: 0.2, kind: 'drone', count: 5, gap: 0.35, from: base(2) },
      { at: 0.35, kind: 'drone', count: 2, gap: 0.35, from: base(0) },
    ],
    // The climax gives up more than it sends: it was the hardest wave by
    // far for every kit. It starts after the wave's own fire (`at: 1`): a
    // calm before it.
    replaces: { drones: 14, guided: 2, ballistic: 8 },
  },
];

// ---- Version 2: Set pieces ---------------------------------------------------
// Four big, readable moments a map, each named by a call-out as its warning
// starts (the bases light, the periscopes show, the arrows point), on waves
// whose budget is raised; the waves between are quieter. Each set piece is
// built on the map's own shape: The Strait's three bases in a row, The
// Gauntlet's two shores, Harbor Mouth's narrows and its submarines.

const V2: Omit<Encounter, 'version'>[] = [
  // ---- The Strait: the three-base sweep ----
  {
    id: 'strait-v2-sweep',
    map: 'strait',
    waves: [3],
    role: 'teach',
    name: 'The sweep',
    callout: 'West to east, one after another',
    premise: 'The three bases light and fire in turn from west to east, under two seconds apart: drones, shells, then drones again.',
    decision: 'Three warnings in a row, one order to fire in: follow it, or get ahead of the east base?',
    counters: 'Clear the west swarm, tap the shells as they climb, then turn east.',
    succeeds: 'Hull lost in the sweep falls when it is met again (wave 8 is its echo); the player can say the order afterwards.',
    notes: {
      sites: 'The three north-shore silos in turn, west, middle, then east.',
      target: 'The swarms at any ship, the shells at the lead ship.',
      usesMap: 'The three silos in a row along the north shore make an order the player can learn and say back.',
    },
    beats: [
      { at: 0.3, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.3, plus: 1.6, kind: 'ballistic', count: 2, gap: 0.8, from: base(1), aim: 'lead' },
      { at: 0.3, plus: 3.4, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
    ],
    replaces: { drones: 8, ballistic: 2 },
  },
  {
    id: 'strait-v2-both-sides',
    map: 'strait',
    waves: [5],
    role: 'combine',
    name: 'Both sides',
    callout: 'Subs north and south of the convoy',
    premise: 'Two periscopes at once, one off the north shore and one behind the convoy on the south side; each fires a salvo at the lead ship.',
    decision: 'The threat comes from behind you for the first time: which salvo first?',
    counters: 'Tap the shells as they climb; the south salvo is closer to the ships and lands sooner.',
    succeeds: 'Both salvos are shot at; the player looks south once the periscope shows.',
    notes: {
      sites: 'Two submarines: the north-east sub spot off the north shore and the south-east spot on the friendly side, behind the convoy.',
      target: 'The lead ship, from both sides of the lane.',
      usesMap: 'The south sub spot is the one place fire can come from behind the lane, turning a one-shore map into two.',
    },
    beats: [
      { at: 0.4, kind: 'ballistic', count: 3, gap: 0.75, from: sub(1), aim: 'lead' },
      { at: 0.4, plus: 0.6, kind: 'ballistic', count: 3, gap: 0.75, from: sub(4), aim: 'lead' },
    ],
    replaces: { ballistic: 6 },
  },
  {
    id: 'strait-v2-air-raid',
    map: 'strait',
    waves: [8],
    role: 'escalate',
    name: 'Air raid',
    callout: 'A bomber over the north water',
    premise: 'A bomber flies in from the west along the north water and the middle base sends a swarm under it.',
    decision: 'The bomber\'s missiles or the swarm under it: what can wait?',
    counters: 'The bomber\'s missiles as they drop; the swarm is slower.',
    succeeds: 'The arrow is read: the bomber\'s missiles are shot at before they land.',
    notes: {
      sites: 'A bomber in from the west edge along the north water, then the middle silo on the north shore.',
      target: 'The bomber\'s missiles at the ships under its line, the swarm at any ship.',
      usesMap: 'The bomber flies the open water between the north shore and the lane, so its arrow and the silo warn from the same side.',
    },
    beats: [
      { at: 0.45, kind: 'bomber', count: 1, from: { air: 1 } },
      { at: 0.45, plus: 1.5, kind: 'drone', count: 5, gap: 0.35, from: base(1) },
    ],
    replaces: { drones: 8, guided: 2 },
  },
  {
    id: 'strait-v2-long-sweep',
    map: 'strait',
    waves: [10],
    role: 'climax',
    name: 'The long sweep',
    callout: 'East to west this time',
    premise: 'The sweep again, the other way and quicker: a guided missile from the east base, shells from the middle, then a swarm from the west.',
    decision: 'You know the sweep: now it comes the other way, a second apart.',
    counters: 'The missile first; then the shells as they climb.',
    succeeds: 'Hull lost here is no worse than wave 9\'s by more than a ship; the player calls it fair.',
    notes: {
      sites: 'The three north-shore silos in reverse, east, middle, then west, under a second and a half apart.',
      target: 'The missile at the lead ship, the shells and the swarm at any ship.',
      usesMap: 'The sweep\'s row of silos run the other way, so the east silo\'s short flight comes first.',
    },
    beats: [
      { at: 0.4, kind: 'guided', count: 1, from: base(2), aim: 'lead' },
      { at: 0.4, plus: 1.4, kind: 'ballistic', count: 2, gap: 0.8, from: base(1) },
      { at: 0.4, plus: 2.8, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 6, ballistic: 2, guided: 1 },
  },
  // ---- The Gauntlet: a true two-shore pincer ----
  {
    id: 'gauntlet-v2-pincer',
    map: 'gauntlet',
    waves: [3],
    role: 'teach',
    name: 'Pincer',
    callout: 'Both shores at once',
    premise: 'A swarm from the north shore and one from the south at the same second, then shells from the north-east base.',
    decision: 'Both shores light together: which side do you clear first, and how do you get back?',
    counters: 'Take the nearer swarm, then the shells as they climb, then the far swarm.',
    succeeds: 'Damage by shore is even; the far lane is not abandoned.',
    notes: {
      sites: 'The north-west and south-west silos in the same second, then shells from the north-east silo.',
      target: 'The swarms at any ship on either lane, the shells at the lead ship.',
      usesMap: 'The two shores face each other across the carrier, so both swarms close on the convoy from opposite sides.',
    },
    beats: [
      { at: 0.35, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.35, kind: 'drone', count: 5, gap: 0.35, from: base(2) },
      { at: 0.35, plus: 1.6, kind: 'ballistic', count: 2, gap: 0.8, from: base(1), aim: 'lead' },
    ],
    replaces: { drones: 10, ballistic: 2 },
  },
  {
    id: 'gauntlet-v2-scissors',
    map: 'gauntlet',
    waves: [5],
    role: 'combine',
    name: 'Scissors',
    callout: 'Shells north, a missile south',
    premise: 'The north-east base and the south-east base fire in the same second, shells from one side and a guided missile at the lead ship from the other; a swarm follows from the south.',
    decision: 'Two answers from two shores at once: which one do you leave?',
    counters: 'The missile (it homes); then the shells as they climb.',
    succeeds: 'The lead ship survives in most runs; both shores are shot at.',
    notes: {
      sites: 'The north-east and south-east silos in the same second, then a swarm from the south-west silo.',
      target: 'The shells and the swarm at any ship, the missile at the lead ship.',
      usesMap: 'The two east silos face each other at the end of the channel, so the scissors close on the ships nearest delivery.',
    },
    beats: [
      { at: 0.4, kind: 'ballistic', count: 2, gap: 0.8, from: base(1) },
      { at: 0.4, kind: 'guided', count: 1, from: base(3), aim: 'lead' },
      { at: 0.4, plus: 2.2, kind: 'drone', count: 5, gap: 0.35, from: base(2) },
    ],
    replaces: { drones: 5, ballistic: 2, guided: 1 },
  },
  {
    id: 'gauntlet-v2-channel-run',
    map: 'gauntlet',
    waves: [8],
    role: 'escalate',
    name: 'Channel run',
    callout: 'A strafer down the channel',
    premise: 'A strafer comes down the channel from the west, and both shores send a swarm behind it.',
    decision: 'An arrow from the west, and both shores firing: what has the shortest fuse?',
    counters: 'The strafer first; the swarms are slower than they look.',
    succeeds: 'The strafer is shot at before its run; ships lost to strafers fall against wave 8 of v1.',
    notes: {
      sites: 'A strafer in from the west edge, then the north-west and south-west silos together.',
      target: 'The strafer along the channel at the ships, the swarms at any ship.',
      usesMap: 'The channel between the shores is the strafer\'s runway, and the two west silos fill both flanks behind it.',
    },
    beats: [
      { at: 0.45, kind: 'strafer', count: 1, from: { air: 1 } },
      { at: 0.45, plus: 3, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.45, plus: 3, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
    ],
    replaces: { drones: 13 },
  },
  {
    id: 'gauntlet-v2-full-pincer',
    map: 'gauntlet',
    waves: [10],
    role: 'climax',
    name: 'Full pincer',
    callout: 'Everything at once, both shores',
    premise: 'All four bases light within a second: swarms from the west of each shore, then shells from the north-east and guided missiles from the south-east.',
    decision: 'Everything warned of at once from both shores: what can wait two seconds?',
    counters: 'Missiles and shells first (they are few and committed), then the swarms.',
    succeeds: 'The most threats on screen is the run\'s peak, and the player can say what hit them.',
    notes: {
      sites: 'All four silos: north-west and south-west swarms, then the north-east shells and the south-east missiles.',
      target: 'The swarms at any ship, the shells and the missiles at the lead ship.',
      usesMap: 'Every silo on both shores lights within a second, so the climax is the whole channel at once.',
    },
    beats: [
      { at: 0.4, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.4, kind: 'drone', count: 5, gap: 0.35, from: base(2) },
      { at: 0.4, plus: 1.2, kind: 'ballistic', count: 2, gap: 0.8, from: base(1), aim: 'lead' },
      { at: 0.4, plus: 1.2, kind: 'guided', count: 2, gap: 0.9, from: base(3), aim: 'lead' },
    ],
    replaces: { drones: 10, ballistic: 2, guided: 2 },
  },
  // ---- Harbor Mouth: the submarine ambush at the narrows ----
  {
    id: 'harbor-v2-ambush',
    map: 'harbor',
    waves: [2],
    role: 'teach',
    name: 'Ambush',
    callout: 'A sub at the narrows',
    premise: 'A periscope off the mouth of the narrows; the sub fires a salvo into the funnel, and the north headland sends a swarm down after it.',
    decision: 'The periscope shows first: get ready over the funnel before the salvo.',
    counters: 'Tap the shells as they climb; the swarm after them is slow.',
    succeeds: 'The player looks at the periscope when it shows (taps near the funnel before the first shell lands).',
    notes: {
      sites: 'A submarine at the sub spot off the mouth of the narrows, then the north headland silo.',
      target: 'The ship nearest the narrows, for both the salvo and the swarm.',
      usesMap: 'The periscope rises right over the funnel, the danger stretch, and the headland silo sits above the same water.',
    },
    beats: [
      { at: 0.35, kind: 'ballistic', count: 3, gap: 0.75, from: sub(1), aim: 'narrows' },
      { at: 0.35, plus: 2.5, kind: 'drone', count: 4, gap: 0.35, from: base(1), aim: 'narrows' },
    ],
    replaces: { ballistic: 3, drones: 4 },
  },
  {
    id: 'harbor-v2-headlands',
    map: 'harbor',
    waves: [4],
    role: 'combine',
    name: 'Headlands',
    callout: 'Both headlands on the neck',
    premise: 'The north and south headlands fire guided missiles at the ship in the neck at the same second, then a swarm from the south shore.',
    decision: 'Two missiles at one ship from two sides, then a swarm: where do your taps go?',
    counters: 'The missiles first (they home); the swarm is slow from the south.',
    succeeds: 'The ship in the neck survives in most runs.',
    notes: {
      sites: 'The north-east headland silo and the south headland silo together, then a swarm from the south headland.',
      target: 'The ship nearest the narrows, from both sides of the neck; the swarm at any ship.',
      usesMap: 'The two headlands face each other across the neck, so the funnel is hit from the north and the south at once.',
    },
    beats: [
      { at: 0.4, kind: 'guided', count: 1, from: base(2), aim: 'narrows' },
      { at: 0.4, kind: 'guided', count: 1, from: base(3), aim: 'narrows' },
      { at: 0.4, plus: 2.2, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
    ],
    replaces: { guided: 2, drones: 4 },
  },
  {
    id: 'harbor-v2-wolf-pack',
    map: 'harbor',
    waves: [7],
    role: 'escalate',
    name: 'Wolf pack',
    callout: 'Two subs: the mouth, and behind you',
    premise: 'A sub surfaces off the narrows and another in the open water behind the convoy; both fire salvos, the second a few seconds after the first.',
    decision: 'The first salvo pulls you to the funnel; the second is behind you: do you turn in time?',
    counters: 'Both periscopes show before their salvos; look back west after the first.',
    succeeds: 'Both salvos are shot at; ships lost in the open water stay low.',
    notes: {
      sites: 'Two submarines: the sub spot off the mouth of the narrows, then the open-water spot to the south-west, behind the convoy.',
      target: 'The ship nearest the narrows first, then any ship in the open water.',
      usesMap: 'Pulls the player east to the funnel and then back west to the open water, the safe stretch, which for once is not safe.',
    },
    beats: [
      { at: 0.4, kind: 'ballistic', count: 3, gap: 0.75, from: sub(1), aim: 'narrows' },
      { at: 0.4, plus: 3, kind: 'ballistic', count: 2, gap: 0.75, from: sub(2), aim: 'any' },
    ],
    replaces: { ballistic: 5 },
  },
  {
    id: 'harbor-v2-harbor-gate',
    map: 'harbor',
    waves: [10],
    role: 'climax',
    name: 'Harbor gate',
    callout: 'Everything at the neck',
    premise: 'A sub at the mouth, the north-east base\'s guided pair at the lead ship, and a swarm from the south: everything on the last ships home.',
    decision: 'The last mile, with every warning on screen: what can wait?',
    counters: 'The guided pair, then the shells; the swarm is slow from the south.',
    succeeds: 'Ships lost here are no more than wave 9\'s plus one; the player calls it hard but fair.',
    notes: {
      sites: 'A submarine off the mouth of the narrows, the north-east headland silo, then the south headland silo.',
      target: 'The ship nearest the narrows and the lead ship about to deliver; the swarm at any ship.',
      usesMap: 'Everything the harbour mouth has (the sub, the headland, the south shore) on the last ships home in the neck.',
    },
    beats: [
      { at: 0.4, kind: 'ballistic', count: 3, gap: 0.75, from: sub(1), aim: 'narrows' },
      { at: 0.4, plus: 1.2, kind: 'guided', count: 2, gap: 0.9, from: base(2), aim: 'lead' },
      { at: 0.4, plus: 2.8, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
    ],
    replaces: { ballistic: 3, guided: 2, drones: 5 },
  },
];

// ---- Version 3: Enemy pairs --------------------------------------------------
// The player (Test Lab round 8): enemy pairs are "good synergy combos to add
// to the maps". Each map takes three pairs that suit its water. Each pair is
// taught on its own (one set, in a lighter wave), then combined with the
// map's own fire, then two pairs overlap. The pairs from chapters 2 and 3
// are guests on these chapter 1 maps (`guests`): this version tries them
// here on purpose.

const pairsOf = (...ps: (string | [string, number?, number?])[]): PairBeat[] => ps.map((p, k) => (typeof p === 'string' ? { at: 0.3 + k * 0.3, pair: p } : { at: p[1] ?? 0.3, pair: p[0], ...(p[2] !== undefined ? { base: p[2] } : {}) }));

const V3: Omit<Encounter, 'version'>[] = [
  // ---- The Strait: Hydra + Drone Swarm, Scavenger + Drone Swarm, Attack Helicopter + Torpedo Sub ----
  {
    id: 'strait-v3-hydra-teach',
    map: 'strait',
    waves: [2],
    role: 'teach',
    name: 'Hydra in the swarm',
    callout: 'A Hydra inside a swarm',
    premise: 'A drone swarm from the far base with a Hydra launched to catch it up, so they arrive together.',
    decision: 'Kill the Hydra early, out in the swarm, or let it close and split?',
    counters: 'A shot at the Hydra before the swarm reaches the ships.',
    succeeds: 'The Hydra is killed before it splits in most runs by wave 3.',
    notes: {
      sites: 'The west silo on the north shore: the swarm, then the Hydra out of the same silo.',
      target: 'Any ship; the Hydra is timed to arrive with the swarm.',
      usesMap: 'The west silo gives a long look at the pair across the open water before it closes on the lane.',
    },
    beats: [],
    pairs: pairsOf(['hydra-swarm', 0.35, 0]),
    replaces: { drones: 10 },
  },
  {
    id: 'strait-v3-hydra-combine',
    map: 'strait',
    waves: [3],
    role: 'combine',
    name: 'Hydra and shells',
    callout: 'Hydra swarm, and shells behind it',
    premise: 'The Hydra swarm again, and two shells from the middle base as it closes.',
    decision: 'The Hydra or the shells: both want the same taps.',
    counters: 'The Hydra out in the swarm, then the shells as they climb.',
    succeeds: 'Hull lost to darts falls from wave 2.',
    notes: {
      sites: 'The east silo on the north shore for the Hydra and its swarm, then shells from the middle silo.',
      target: 'Any ship, for the pair and the shells.',
      usesMap: 'The east silo is near the delivery end, so the Hydra closes sooner than on wave 2 while the middle silo adds shells.',
    },
    beats: [{ at: 0.35, plus: 3, kind: 'ballistic', count: 2, gap: 0.8, from: base(1) }],
    pairs: pairsOf(['hydra-swarm', 0.35, 2]),
    replaces: { drones: 10, ballistic: 2 },
  },
  {
    id: 'strait-v3-scavenger-teach',
    map: 'strait',
    waves: [4],
    role: 'teach',
    name: 'The Scavenger',
    callout: 'Something waits over your drops',
    premise: 'A Scavenger circles over the water where your pickups fall; a swarm comes in while it circles.',
    decision: 'Shoot the Scavenger to free your pickups, or the swarm first?',
    counters: 'The swarm, then the Scavenger before the next drop.',
    succeeds: 'Pickups locked by it are freed in most runs.',
    notes: {
      sites: 'A Scavenger in from the top edge, then a swarm from a north-shore silo.',
      target: 'The Scavenger circles over the water where pickups fall; the swarm goes at any ship.',
      usesMap: 'Uses the open water between the shore and the lane, where drops land, rather than a stretch of the lane.',
    },
    beats: [],
    pairs: pairsOf(['scavenger-swarm', 0.3]),
    replaces: { drones: 11 },
  },
  {
    id: 'strait-v3-scavenger-combine',
    map: 'strait',
    waves: [5],
    role: 'combine',
    name: 'Scavenger and shells',
    callout: 'The Scavenger, and shells behind',
    premise: 'The Scavenger and its swarm, and two shells from the middle base while your drops are locked.',
    decision: 'Ammo runs down on the swarm and the shells while the Scavenger holds your drops.',
    counters: 'Keep a tap for the Scavenger; the shells as they climb.',
    succeeds: 'No run runs dry here more than wave 4 did.',
    notes: {
      sites: 'A Scavenger in from the top edge with its swarm from a north-shore silo, then shells from the middle silo.',
      target: 'The pickups on the water, and any ship for the swarm and the shells.',
      usesMap: 'The middle silo\'s shells come while the drops on the open water are locked, so ammo runs down over the long warnings.',
    },
    beats: [{ at: 0.25, plus: 4, kind: 'ballistic', count: 2, gap: 0.8, from: base(1) }],
    pairs: pairsOf(['scavenger-swarm', 0.25]),
    replaces: { drones: 11, ballistic: 2 },
  },
  {
    id: 'strait-v3-heli-teach',
    map: 'strait',
    waves: [6],
    role: 'teach',
    name: 'Helicopter and sub',
    callout: 'A helicopter, and a periscope under it',
    premise: 'An Attack Helicopter comes to hover by the lane; a Torpedo Sub surfaces under its hover a second after it gets there.',
    decision: 'The helicopter keeps your gun busy; the sub is up only a short time: which first?',
    counters: 'The sub while it is up; the helicopter after.',
    succeeds: 'The sub is shot at while it is up in most runs.',
    notes: {
      sites: 'An Attack Helicopter in from the edge to hover by the lane, and a Torpedo Sub surfacing on the water under it.',
      target: 'The ships on the lane, by the helicopter\'s missile pairs and the sub\'s torpedoes.',
      usesMap: 'Brings fire off the water beside the lane instead of the far north shore, cutting the Strait\'s long warning.',
    },
    beats: [],
    pairs: pairsOf(['heli-sub', 0.3]),
    replaces: { drones: 10, guided: 1, ballistic: 1 },
  },
  {
    id: 'strait-v3-heli-combine',
    map: 'strait',
    waves: [7],
    role: 'combine',
    name: 'Helicopter, sub and a swarm',
    callout: 'Helicopter and sub, a swarm behind',
    premise: 'The helicopter and its sub again, while the west base sends a swarm.',
    decision: 'The pair and a swarm: what can wait?',
    counters: 'The sub, then the swarm, then the helicopter.',
    succeeds: 'Ships lost here are no more than wave 6\'s plus one.',
    notes: {
      sites: 'The helicopter and its sub by the lane, then a swarm from the west silo on the north shore.',
      target: 'The ships on the lane; the swarm at any ship.',
      usesMap: 'The west silo\'s swarm comes from the far shore while the pair is close, so the player splits between near and far.',
    },
    beats: [
      { at: 0.3, plus: 5, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
    ],
    pairs: pairsOf(['heli-sub', 0.3]),
    replaces: { drones: 14, guided: 1, ballistic: 1 },
  },
  {
    id: 'strait-v3-escalate-1',
    map: 'strait',
    waves: [8],
    role: 'escalate',
    name: 'Two swarms with company',
    callout: 'Scavenger, then a Hydra swarm',
    premise: 'The Scavenger pair and the Hydra pair overlap: two swarms, a Hydra in one of them, and your drops locked.',
    decision: 'Two pairs at once: which half of each do you break?',
    counters: 'The Hydra early, the Scavenger before your next drop.',
    succeeds: 'The two pairs are on screen together for several seconds, and ships lost stay level with wave 7.',
    notes: {
      sites: 'A Scavenger from the top edge with its swarm, then the Hydra swarm from the east silo.',
      target: 'The pickups on the water, and any ship for the swarms and the Hydra.',
      usesMap: 'The east silo\'s Hydra closes on the delivery end while the drops on the open water are held.',
    },
    beats: [],
    pairs: pairsOf(['scavenger-swarm', 0.3], ['hydra-swarm', 0.45, 2]),
    replaces: { drones: 14, ballistic: 4, guided: 4 },
  },
  {
    id: 'strait-v3-escalate-2',
    map: 'strait',
    waves: [9],
    role: 'escalate',
    name: 'Air, water and a Hydra',
    callout: 'Helicopter and sub, then a Hydra swarm',
    premise: 'The helicopter and its sub, and a Hydra swarm from the west while the sub is up.',
    decision: 'Three different answers in a few seconds.',
    counters: 'The sub while it is up, the Hydra out in its swarm, then the helicopter.',
    succeeds: 'Ships lost stay within one of wave 8.',
    notes: {
      sites: 'The helicopter and its sub by the lane, then the Hydra swarm from the west silo.',
      target: 'The ships on the lane; the Hydra swarm at any ship.',
      usesMap: 'Near fire from the water beside the lane and far fire from the west of the north shore at once.',
    },
    beats: [],
    pairs: pairsOf(['heli-sub', 0.3], ['hydra-swarm', 0.5, 0]),
    replaces: { drones: 21, guided: 1, ballistic: 1 },
  },
  {
    id: 'strait-v3-climax',
    map: 'strait',
    waves: [10],
    role: 'climax',
    name: 'Finale: Hydra and helicopter',
    callout: 'A Hydra swarm, then helicopter and sub',
    premise: 'Two of the pairs you met, one after the other: a Hydra swarm from the west, then the helicopter and its sub.',
    decision: 'What you learned, in order: keep up.',
    counters: 'Each pair\'s own answer, one at a time.',
    succeeds: 'Ships lost are no more than wave 9\'s plus one.',
    notes: {
      sites: 'The Hydra swarm from the west silo, then the helicopter and its sub by the lane.',
      target: 'Any ship for the Hydra swarm, then the ships on the lane.',
      usesMap: 'The far shore first, then the water beside the lane: the map\'s two distances, in order.',
    },
    beats: [],
    pairs: pairsOf(['hydra-swarm', 0.2, 0], ['heli-sub', 0.55]),
    replaces: { drones: 21, guided: 1, ballistic: 1 },
  },
  // ---- The Gauntlet: Hydra + Drone Swarm, Armored Drones + Hydra, Siege Battery + Rocket Truck ----
  {
    id: 'gauntlet-v3-hydra-teach',
    map: 'gauntlet',
    waves: [2],
    role: 'teach',
    name: 'Hydra in the swarm',
    callout: 'A Hydra inside a swarm',
    premise: 'A swarm off the north shore with a Hydra launched to catch it up.',
    decision: 'Kill the Hydra early, out in the swarm, or let it close and split?',
    counters: 'A shot at the Hydra before the swarm reaches the ships.',
    succeeds: 'The Hydra is killed before it splits in most runs by wave 3.',
    notes: {
      sites: 'The north-west silo: the swarm, then the Hydra out of the same silo.',
      target: 'Any ship on either lane; the Hydra is timed to arrive with the swarm.',
      usesMap: 'Fires off the north shore only, so the first pair comes from one side of the carrier.',
    },
    beats: [],
    pairs: pairsOf(['hydra-swarm', 0.35, 0]),
    replaces: { drones: 10 },
  },
  {
    id: 'gauntlet-v3-hydra-combine',
    map: 'gauntlet',
    waves: [3],
    role: 'combine',
    name: 'Hydra across the channel',
    callout: 'Hydra swarm south, shells north',
    premise: 'The Hydra swarm from the south shore, and shells from the north shore as it closes.',
    decision: 'Two shores and two answers: Hydra or shells?',
    counters: 'The Hydra out in the swarm, then the shells as they climb.',
    succeeds: 'Damage by shore is even.',
    notes: {
      sites: 'The Hydra swarm from the south-west silo, then shells from the north-east silo.',
      target: 'Any ship on either lane.',
      usesMap: 'Opposite shores again: the Hydra from the south, the shells from the north.',
    },
    beats: [{ at: 0.35, plus: 3, kind: 'ballistic', count: 2, gap: 0.8, from: base(1) }],
    pairs: pairsOf(['hydra-swarm', 0.35, 2]),
    replaces: { drones: 10, ballistic: 2 },
  },
  {
    id: 'gauntlet-v3-armored-teach',
    map: 'gauntlet',
    waves: [4],
    role: 'teach',
    name: 'Plates and a Hydra',
    callout: 'Armored drones, a Hydra behind',
    premise: 'Two Armored Drones from the north shore, and a Hydra launched to arrive with them.',
    decision: 'The plates make you wait for their bank; the Hydra makes you shoot early.',
    counters: 'Shoot the Hydra early; wait for the drones to bank, or blast them.',
    succeeds: 'The Hydra is killed before it splits in most runs.',
    notes: {
      sites: 'The north-east silo: two Armored Drones, then the Hydra out of the same silo.',
      target: 'Any ship on either lane; the Hydra is timed to arrive with the drones.',
      usesMap: 'One silo on one shore, so the player can stand over that side while learning the plates.',
    },
    beats: [],
    pairs: pairsOf(['armored-hydra', 0.35, 1]),
    replaces: { drones: 15 },
  },
  {
    id: 'gauntlet-v3-armored-combine',
    map: 'gauntlet',
    waves: [5],
    role: 'combine',
    name: 'Plates over the channel',
    callout: 'Armored drones and a Hydra, south',
    premise: 'The armored pair from the south shore this time, with the wave\'s own fire from the north.',
    decision: 'Wait for the bank in the south, or turn to the north shore?',
    counters: 'The Hydra first, then the drones as they bank.',
    succeeds: 'The far lane is not abandoned.',
    notes: {
      sites: 'The south-west silo for the armored pair, with the wave\'s own fire from the north shore.',
      target: 'Any ship on either lane.',
      usesMap: 'Puts the pair on the south shore while the wave\'s own fire keeps the north busy.',
    },
    beats: [],
    pairs: pairsOf(['armored-hydra', 0.35, 2]),
    replaces: { drones: 15 },
  },
  {
    id: 'gauntlet-v3-siege-teach',
    map: 'gauntlet',
    waves: [6],
    role: 'teach',
    name: 'Truck, then gun',
    callout: 'Rockets, then shells',
    premise: 'A Rocket Truck comes down a shore road and fires; as it fires its last salvo a Siege Battery rises from its hatch.',
    decision: 'Two launchers you can\'t outshoot: which do you break first?',
    counters: 'The truck before it fires; the gun while it is up.',
    succeeds: 'The truck is killed before its third salvo in most runs.',
    notes: {
      sites: 'A Rocket Truck down one of the shore roads, then a Siege Battery out of a hatch on the shore.',
      target: 'The ships on the lanes: the truck\'s rockets, then the gun\'s shells on circles.',
      usesMap: 'Uses the shore roads along both banks: launchers that move along the shore instead of fixed silos.',
    },
    beats: [],
    pairs: pairsOf(['siege-truck', 0.2]),
    replaces: { drones: 10, guided: 1, ballistic: 1 },
  },
  {
    id: 'gauntlet-v3-siege-combine',
    map: 'gauntlet',
    waves: [7],
    role: 'combine',
    name: 'Launchers and a swarm',
    callout: 'Truck and gun, a swarm from the south',
    premise: 'The truck and its gun again, and a swarm from the south shore while they take turns.',
    decision: 'The launchers or the swarm?',
    counters: 'The truck early, the swarm, then the gun while it is up.',
    succeeds: 'Ships lost stay within one of wave 6.',
    notes: {
      sites: 'The truck and the gun on the shore, then a swarm from the south-west silo.',
      target: 'The ships on the lanes; the swarm at any ship.',
      usesMap: 'The south-west swarm comes while the launchers take turns, so the player turns between a road and a silo.',
    },
    beats: [
      { at: 0.2, plus: 8, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
    ],
    pairs: pairsOf(['siege-truck', 0.2]),
    replaces: { drones: 14, guided: 1, ballistic: 1 },
  },
  {
    id: 'gauntlet-v3-escalate-1',
    map: 'gauntlet',
    waves: [8],
    role: 'escalate',
    name: 'Hydras on both shores',
    callout: 'Two Hydra pairs, two shores',
    premise: 'The Hydra swarm from the south and the armored pair from the north, a few seconds apart.',
    decision: 'Two Hydras from two shores: which do you take first?',
    counters: 'Both Hydras early; the drones as they bank.',
    succeeds: 'Hull lost to darts stays level with wave 5.',
    notes: {
      sites: 'The Hydra swarm from the south-west silo, then the armored pair from the north-east silo.',
      target: 'Any ship on either lane.',
      usesMap: 'Two Hydras from opposite shores and opposite ends of the channel.',
    },
    beats: [],
    pairs: pairsOf(['hydra-swarm', 0.3, 2], ['armored-hydra', 0.45, 1]),
    replaces: { drones: 26 },
  },
  {
    id: 'gauntlet-v3-escalate-2',
    map: 'gauntlet',
    waves: [9],
    role: 'escalate',
    name: 'Launchers and a Hydra',
    callout: 'Truck and gun, and a Hydra swarm',
    premise: 'The truck and its gun take turns, and a Hydra swarm comes off the north shore between them.',
    decision: 'The launchers keep firing while the Hydra closes.',
    counters: 'The truck early, the Hydra out in its swarm, the gun while it is up.',
    succeeds: 'Ships lost stay within one of wave 8.',
    notes: {
      sites: 'The truck and the gun on the shore, then the Hydra swarm from the north-west silo.',
      target: 'The ships on the lanes; the Hydra swarm at any ship.',
      usesMap: 'A road launcher and a north-shore silo keep both kinds of launch site busy at once.',
    },
    beats: [],
    pairs: pairsOf(['siege-truck', 0.2], ['hydra-swarm', 0.5, 0]),
    replaces: { drones: 21, guided: 1, ballistic: 1 },
  },
  {
    id: 'gauntlet-v3-climax',
    map: 'gauntlet',
    waves: [10],
    role: 'climax',
    name: 'Finale: launchers and plates',
    callout: 'Armored pair, then truck and gun',
    premise: 'Two of the pairs you met, one after the other: the armored pair off the north shore, then the truck and its gun.',
    decision: 'What you learned, in order: keep up.',
    counters: 'Each pair\'s own answer, one at a time.',
    succeeds: 'Ships lost are no more than wave 9\'s plus one.',
    notes: {
      sites: 'The armored pair from the north-east silo, then the truck and the gun on the shore.',
      target: 'Any ship, then the lanes under the gun\'s circles.',
      usesMap: 'A north-shore silo first, then the shore road and its hatch: the map\'s two kinds of launch site, in order.',
    },
    beats: [],
    pairs: pairsOf(['armored-hydra', 0.2, 1], ['siege-truck', 0.45]),
    replaces: { drones: 25, guided: 1, ballistic: 1 },
  },
  // ---- Harbor Mouth: Hydra + Drone Swarm, Attack Helicopter + Torpedo Sub, Spotter + Siege Battery ----
  {
    id: 'harbor-v3-hydra-teach',
    map: 'harbor',
    waves: [2],
    role: 'teach',
    name: 'Hydra in the swarm',
    callout: 'A Hydra inside a swarm',
    premise: 'A swarm from the west base with a Hydra launched to catch it up, over the open water.',
    decision: 'Kill the Hydra early, out in the swarm, or let it close and split?',
    counters: 'A shot at the Hydra before the swarm reaches the ships.',
    succeeds: 'The Hydra is killed before it splits in most runs by wave 3.',
    notes: {
      sites: 'The north-west silo: the swarm, then the Hydra out of the same silo.',
      target: 'Any ship in the open water.',
      usesMap: 'The far west silo gives the pair the open water to cross, the safe stretch to learn it in.',
    },
    beats: [],
    pairs: pairsOf(['hydra-swarm', 0.35, 0]),
    replaces: { drones: 10, ballistic: 1 },
  },
  {
    id: 'harbor-v3-hydra-combine',
    map: 'harbor',
    waves: [3],
    role: 'combine',
    name: 'Hydra off the headland',
    callout: 'A Hydra swarm off the headland',
    premise: 'The Hydra swarm from the north headland, down onto the ships at the neck, with the wave\'s own fire.',
    decision: 'In the narrows the darts have nowhere to miss: kill it early.',
    counters: 'The Hydra out in the swarm, before it is over the neck.',
    succeeds: 'Hull lost in the narrows to darts stays low.',
    notes: {
      sites: 'The north headland silo: the swarm, then the Hydra out of the same silo.',
      target: 'The ships at the neck.',
      usesMap: 'The headland sits above the neck, so the Hydra\'s darts split where the lane is narrowest.',
    },
    beats: [],
    pairs: pairsOf(['hydra-swarm', 0.35, 1]),
    replaces: { drones: 10, ballistic: 2 },
  },
  {
    id: 'harbor-v3-heli-teach',
    map: 'harbor',
    waves: [4],
    role: 'teach',
    name: 'Helicopter and sub',
    callout: 'A helicopter, and a periscope under it',
    premise: 'An Attack Helicopter hovers by the lane; a Torpedo Sub surfaces on the water under it.',
    decision: 'The helicopter keeps your gun busy; the sub is up only a short time: which first?',
    counters: 'The sub while it is up; the helicopter after.',
    succeeds: 'The sub is shot at while it is up in most runs.',
    notes: {
      sites: 'An Attack Helicopter in from the edge to hover by the lane, and a Torpedo Sub surfacing on the water under it.',
      target: 'The ships on the lane, by the helicopter\'s missile pairs and the sub\'s torpedoes.',
      usesMap: 'Puts fire on the water beside the lane, closer than any silo, before the convoy reaches the funnel.',
    },
    beats: [],
    pairs: pairsOf(['heli-sub', 0.3]),
    replaces: { drones: 10, guided: 1, ballistic: 1 },
  },
  {
    id: 'harbor-v3-heli-combine',
    map: 'harbor',
    waves: [5],
    role: 'combine',
    name: 'Helicopter over the neck',
    callout: 'Helicopter and sub at the neck',
    premise: 'The helicopter and its sub again, now with the wave\'s own fire and the neck closer.',
    decision: 'The pair and the wave at once: what can wait?',
    counters: 'The sub while it is up, then the helicopter.',
    succeeds: 'Ships lost stay within one of wave 4.',
    notes: {
      sites: 'The helicopter and its sub by the lane, with the wave\'s own fire from the silos.',
      target: 'The ships on the lane as they near the neck.',
      usesMap: 'The same pair later in the run, when the convoy is closer to the funnel and has less room.',
    },
    beats: [],
    pairs: pairsOf(['heli-sub', 0.3]),
    replaces: { drones: 10, guided: 1, ballistic: 1 },
  },
  {
    id: 'harbor-v3-spotter-teach',
    map: 'harbor',
    waves: [6],
    role: 'teach',
    name: 'Painted ship',
    callout: 'A Spotter, and a gun rising',
    premise: 'A Spotter flies in and paints a ship; a Siege Battery rises while it paints, so its shells land with the strike it calls.',
    decision: 'The painted ship or the gun: which do you break first?',
    counters: 'The Spotter before it calls, or the gun while it is up.',
    succeeds: 'The Spotter is shot down before its first strike in most runs.',
    notes: {
      sites: 'A Spotter Plane in from the edge, and a Siege Battery out of a hatch on the shore.',
      target: 'The ship the Spotter paints, with the gun\'s shells on circles on the lane.',
      usesMap: 'Strikes called in from off the map, so no silo on the harbour shore warns of them.',
    },
    beats: [],
    pairs: pairsOf(['spotter-siege', 0.25]),
    replaces: { drones: 10, guided: 1, ballistic: 1 },
  },
  {
    id: 'harbor-v3-spotter-combine',
    map: 'harbor',
    waves: [7],
    role: 'combine',
    name: 'Painted at the neck',
    callout: 'Spotter and gun over the neck',
    premise: 'The Spotter and its gun again, with the wave\'s own fire, as the ships reach the neck.',
    decision: 'The wave or the Spotter?',
    counters: 'The Spotter before it calls, then the gun while it is up.',
    succeeds: 'Ships lost stay within one of wave 6.',
    notes: {
      sites: 'The Spotter from the edge and the siege gun from its shore hatch, with the wave\'s own fire.',
      target: 'The painted ship, as the convoy reaches the neck.',
      usesMap: 'Timed for the neck, where a painted ship has nowhere to go.',
    },
    beats: [],
    pairs: pairsOf(['spotter-siege', 0.25]),
    replaces: { drones: 10, guided: 1, ballistic: 1 },
  },
  {
    id: 'harbor-v3-escalate-1',
    map: 'harbor',
    waves: [8],
    role: 'escalate',
    name: 'Two Hydras',
    callout: 'Hydra swarms off both headlands',
    premise: 'A Hydra swarm from the west base, and a second off the north headland as the first closes.',
    decision: 'Two Hydras, one in the open water and one over the neck: which first?',
    counters: 'Each Hydra out in its swarm, the nearer the neck first.',
    succeeds: 'Ships lost stay within one of wave 7.',
    notes: {
      sites: 'Hydra swarms from the north-west silo, then from the north headland silo.',
      target: 'Any ship in the open water, then the ships at the neck.',
      usesMap: 'One Hydra over the open water and one over the narrows: both of the map\'s stretches.',
    },
    beats: [],
    pairs: pairsOf(['hydra-swarm', 0.2, 0], ['hydra-swarm', 0.5, 1]),
    replaces: { drones: 18, ballistic: 2, guided: 2 },
  },
  {
    id: 'harbor-v3-escalate-2',
    map: 'harbor',
    waves: [9],
    role: 'escalate',
    name: 'Hydra and the sub',
    callout: 'Helicopter and sub, then a Hydra swarm',
    premise: 'The helicopter and its sub, and a Hydra swarm from the west once the sub is up.',
    decision: 'Two pairs at the mouth: which half of each do you break?',
    counters: 'The sub while it is up, the Hydra out in its swarm, then the helicopter.',
    succeeds: 'Ships lost stay within one of wave 8: no cliff.',
    notes: {
      sites: 'The helicopter and its sub by the lane, then the Hydra swarm from the north-west silo.',
      target: 'The ships on the lane; the Hydra swarm at any ship.',
      usesMap: 'Close fire on the water beside the lane and a far pair from the west end at once.',
    },
    beats: [],
    pairs: pairsOf(['heli-sub', 0.2], ['hydra-swarm', 0.65, 0]),
    replaces: { drones: 15, ballistic: 4, guided: 4 },
  },
  {
    id: 'harbor-v3-climax',
    map: 'harbor',
    waves: [10],
    role: 'climax',
    name: 'Finale: Hydra and Spotter',
    callout: 'A Hydra swarm, then Spotter and gun',
    premise: 'Two of the pairs you met, one after the other: a Hydra swarm from the west, then the Spotter and its gun.',
    decision: 'What you learned, in order: keep up.',
    counters: 'Each pair\'s own answer, one at a time.',
    succeeds: 'Ships lost are no more than wave 9\'s plus one.',
    notes: {
      sites: 'The Hydra swarm from the north-west silo, then the Spotter from the edge and a siege gun from its shore hatch.',
      target: 'Any ship for the Hydra swarm, then the painted ship.',
      usesMap: 'Starts at the far west with a long look and ends with called-in shells that give none.',
    },
    beats: [],
    pairs: pairsOf(['hydra-swarm', 0.2, 0], ['spotter-siege', 0.5]),
    replaces: { drones: 21, guided: 1, ballistic: 1 },
  },
];

// ---- Wave 1's openers (rev 3) -----------------------------------------------
// The player's round 11 scorecards put wave 1 last on every map: ten or so
// plain drones for 25 s, most often with no encounter. So every version's
// wave 1 now carries its first encounter, or a light opener drawn from it:
// the map says what it is from the first wave, and the wave stays easy (no
// ship lost for the bots that play like the player). An opener may preview
// what the map has by wave 2 (the Strait's first shell, Harbor Mouth's first
// periscope), never anything later. Harbor Mouth's v1 already opens with
// its first encounter (Open water, waves 1-3), so it needs none.

const OPENERS: Omit<Encounter, 'rev' | 'opener'>[] = [
  // ---- v1: the first encounter, lighter ----
  {
    id: 'strait-ranging-opener',
    map: 'strait',
    version: 'v1',
    waves: [1],
    role: 'teach',
    name: 'Ranging shots',
    callout: 'One shell: watch where it lands',
    premise: 'The middle base lights up alone and lobs a single shell at the ship furthest along: the first look at where the threats come from.',
    decision: 'One warning, one place: where will it land?',
    counters: 'Tap the shell as it climbs.',
    succeeds: 'The shell is shot at in most runs; nothing is sunk on wave 1.',
    notes: {
      sites: 'The middle silo on the north shore, on its own.',
      target: 'The lead ship.',
      usesMap: 'One shell across the open water from the silo facing the carrier: the map\'s long warning, shown on wave 1.',
    },
    beats: [{ at: 0.4, kind: 'ballistic', count: 1, from: base(1), aim: 'lead' }],
    replaces: { ballistic: 1 },
  },
  {
    id: 'gauntlet-north-south-opener',
    map: 'gauntlet',
    version: 'v1',
    waves: [1],
    role: 'teach',
    name: 'North, then south',
    callout: 'North shore, then south',
    premise: 'Two drones from the north shore; four seconds later, two from the south.',
    decision: 'Two shores from the first wave: clear one before the other opens.',
    counters: 'Clear north; the south swarm has its own warning.',
    succeeds: 'Taps cross the carrier line once; nothing is sunk on wave 1.',
    notes: {
      sites: 'The north-west silo, then the south-west silo four seconds later.',
      target: 'Any ship on either lane, as the convoy enters the channel.',
      usesMap: 'Shows the two shores on wave 1: a small swarm from each side of the carrier.',
    },
    beats: [
      { at: 0.2, kind: 'drone', count: 2, gap: 0.35, from: base(0) },
      { at: 0.2, plus: 4, kind: 'drone', count: 2, gap: 0.35, from: base(2) },
    ],
    replaces: { drones: 4 },
  },
  // ---- v2: a small call-out opener, each the first set piece's setup ----
  {
    id: 'strait-v2-first-light',
    map: 'strait',
    version: 'v2',
    waves: [1],
    role: 'teach',
    name: 'First light',
    callout: 'Drones, a shell, drones: west to east',
    premise: 'A small sweep: a few drones from the west base, a shell from the middle, a few drones from the east, in turn.',
    decision: 'The order the map fires in, slowly: west, middle, east.',
    counters: 'Follow the lit base.',
    succeeds: 'The player meets The sweep on wave 3 knowing the order; nothing is sunk on wave 1.',
    notes: {
      sites: 'The three north-shore silos in turn, west, middle, then east.',
      target: 'Any ship for the drones, the lead ship for the shell.',
      usesMap: 'The row of three silos fired slowly, in the order wave 3\'s sweep will use.',
    },
    beats: [
      { at: 0.35, kind: 'drone', count: 3, gap: 0.35, from: base(0) },
      { at: 0.35, plus: 2, kind: 'ballistic', count: 1, from: base(1), aim: 'lead' },
      { at: 0.35, plus: 4, kind: 'drone', count: 3, gap: 0.35, from: base(2) },
    ],
    replaces: { drones: 6, ballistic: 1 },
  },
  {
    id: 'gauntlet-v2-first-look',
    map: 'gauntlet',
    version: 'v2',
    waves: [1],
    role: 'teach',
    name: 'Two shores',
    callout: 'A swarm off each shore',
    premise: 'A small swarm off the north shore and one off the south at the same second: the pincer, in miniature.',
    decision: 'Both shores light together: which first?',
    counters: 'The nearer swarm, then turn.',
    succeeds: 'Both swarms are shot at; nothing is sunk on wave 1.',
    notes: {
      sites: 'The north-west and south-west silos in the same second.',
      target: 'Any ship on either lane.',
      usesMap: 'Both shores at once, in miniature: the pincer of wave 3.',
    },
    beats: [
      { at: 0.2, kind: 'drone', count: 3, gap: 0.35, from: base(0) },
      { at: 0.2, kind: 'drone', count: 3, gap: 0.35, from: base(2) },
    ],
    replaces: { drones: 6 },
  },
  {
    id: 'harbor-v2-first-periscope',
    map: 'harbor',
    version: 'v2',
    waves: [1],
    role: 'teach',
    name: 'First periscope',
    callout: 'A periscope off the narrows',
    premise: 'A periscope rises off the mouth of the narrows and the sub lobs one shell into the funnel, long before the ships get there.',
    decision: 'Learn the periscope: it shows before the shells.',
    counters: 'Tap the shell as it climbs.',
    succeeds: 'The player looks at the periscope when it shows; nothing is sunk on wave 1.',
    notes: {
      sites: 'A submarine at the sub spot off the mouth of the narrows.',
      target: 'The ship nearest the narrows.',
      usesMap: 'Shows the periscope over the funnel, the danger stretch, long before the ships reach it.',
    },
    beats: [{ at: 0.4, kind: 'ballistic', count: 1, from: sub(1), aim: 'narrows' }],
    replaces: { ballistic: 1 },
  },
  // ---- v3: the first pair, taught once on the opening wave, early and from
// the far base (out of the nearer bases it sank a ship in one run in ten) ----
  {
    id: 'strait-v3-hydra-opener',
    map: 'strait',
    version: 'v3',
    waves: [1],
    role: 'teach',
    name: 'Hydra in the swarm',
    callout: 'A Hydra inside a swarm',
    premise: 'The first pair from the first wave, early: a swarm out of the base furthest from the convoy with a Hydra launched to catch it up.',
    decision: 'Kill the Hydra early, out in the swarm, or let it close and split?',
    counters: 'A shot at the Hydra before the swarm reaches the ships.',
    succeeds: 'The Hydra is shot at before it splits in most runs; nothing is sunk on wave 1.',
    notes: {
      sites: 'The north-shore silo furthest from the convoy (the pair\'s own rule): the swarm, then the Hydra out of it.',
      target: 'Any ship; the Hydra is timed to arrive with the swarm.',
      usesMap: 'The far silo gives the longest look at the pair across the Strait\'s open water.',
    },
    beats: [],
    pairs: pairsOf(['hydra-swarm', 0.25]),
    replaces: { drones: 9 },
  },
  {
    id: 'gauntlet-v3-hydra-opener',
    map: 'gauntlet',
    version: 'v3',
    waves: [1],
    role: 'teach',
    name: 'Hydra in the swarm',
    callout: 'A Hydra inside a swarm',
    premise: 'The first pair from the first wave, early: a swarm out of the base furthest from the convoy with a Hydra launched to catch it up.',
    decision: 'Kill the Hydra early, out in the swarm, or let it close and split?',
    counters: 'A shot at the Hydra before the swarm reaches the ships.',
    succeeds: 'The Hydra is shot at before it splits in most runs; nothing is sunk on wave 1.',
    notes: {
      sites: 'The silo furthest from the convoy, on either shore (the pair\'s own rule): the swarm, then the Hydra out of it.',
      target: 'Any ship on either lane; the Hydra is timed to arrive with the swarm.',
      usesMap: 'The far silo gives the most warning a narrow channel between two shores allows.',
    },
    beats: [],
    pairs: pairsOf(['hydra-swarm', 0.25]),
    replaces: { drones: 9 },
  },
  {
    id: 'harbor-v3-hydra-opener',
    map: 'harbor',
    version: 'v3',
    waves: [1],
    role: 'teach',
    name: 'Hydra in the swarm',
    callout: 'A Hydra inside a swarm',
    premise: 'The first pair from the first wave, early: a swarm out of the base furthest from the convoy with a Hydra launched to catch it up.',
    decision: 'Kill the Hydra early, out in the swarm, or let it close and split?',
    counters: 'A shot at the Hydra before the swarm reaches the ships.',
    succeeds: 'The Hydra is shot at before it splits in most runs; nothing is sunk on wave 1.',
    notes: {
      sites: 'The silo furthest from the convoy (the pair\'s own rule): the swarm, then the Hydra out of it.',
      target: 'Any ship, while the convoy is in the open water.',
      usesMap: 'The far silo makes the pair cross open water before it reaches the ships, well before the neck.',
    },
    beats: [],
    pairs: pairsOf(['hydra-swarm', 0.25]),
    replaces: { drones: 9 },
  },
];

// ---- Rev 4: The Gauntlet's v1 plan, rebuilt to the map and wave rules ----
// (map rebuild phase 4; the map card: docs/design/v3-p4-gauntlet.md). One
// encounter a wave, none twice in a row, on the arc: teach (1-2), first
// stakes (3-4), combine (5-6), escalate (7-9), climax (10). Wave 1 keeps
// its rev 3 opener. They replace slice 5's three (`until: 3`).
//   The map's problem: two shores, one carrier between them. Its danger
// stretch is the way in (the west third, between the two west silos, before
// the carrier's guns are close); its safe stretch is the way out (the east
// third, behind the carrier and the frigate). So waves 3-9 aim some of
// their fire at the ship furthest back (`aim: 'rear'`, new in rev 4: the
// ship on the way in) and the rest at any ship, never at the lead (an aim
// at the lead ship lands in the east third: slice 5's shells and missile at
// the lead made the south lane's way out its hottest stretch); only the
// climax aims at the ships about to deliver.
//   Budget: wave 8 was the cliff (two strafers of its own, and slice 5's
// crossfire added a third): its encounter sends no aircraft and gives back
// a little more than it sends; wave 7, the step before, carries the
// strafer instead.
const P4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'gauntlet-p4-shell-each-shore',
    map: 'gauntlet',
    waves: [2],
    role: 'teach',
    name: 'A shell from each shore',
    callout: 'One shell north, one south',
    premise: 'A shell from the north shore, three seconds later one from the south, then a small swarm off the north-west.',
    decision: 'The first shells: read where each lands, and turn round for the second.',
    counters: 'A tap on each shell as it climbs; the swarm after has time to spare.',
    succeeds: 'Both shells are shot at in most runs; nothing is sunk on wave 2.',
    notes: {
      sites: 'The north-east silo\'s shell, the south-east silo\'s shell three seconds later, then four drones from the north-west silo.',
      target: 'Any ship (a shell lands on ships not yet past the east third).',
      usesMap: 'Both shores\' shell silos, one after the other, with the carrier between them: the two shores and the shell\'s long arc, taught once each.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 1, from: base(1) },
      { at: 0.3, plus: 3, kind: 'ballistic', count: 1, from: base(3) },
      { at: 0.3, plus: 5.5, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
    ],
    replaces: { ballistic: 2, drones: 4 },
  },
  {
    id: 'gauntlet-p4-way-in',
    map: 'gauntlet',
    waves: [3],
    role: 'teach',
    name: 'The way in',
    callout: 'Swarms off both shores at once',
    premise: 'Both west shores launch a swarm a second apart, at the ships just coming in.',
    decision: 'Two swarms, one each side of the ships coming in: which shore first, and is there time for the other?',
    counters: 'The nearer swarm, then turn: the second is a second behind.',
    succeeds: 'A close call on a ship in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The north-west silo, then the south-west silo a second later.',
      target: 'The ship furthest back, on the way in, for the north swarm; any ship for the south one (from that silo the shortest flights land on the way in too).',
      usesMap: 'The two silos facing each other across the way in make the first real pincer on the danger stretch, before the carrier\'s guns are close.',
    },
    beats: [
      { at: 0.35, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.35, plus: 1, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
    ],
    replaces: { drones: 8 },
  },
  {
    id: 'gauntlet-p4-periscope',
    map: 'gauntlet',
    waves: [4],
    role: 'teach',
    name: 'Periscope in the channel',
    callout: 'A sub between the two lines',
    premise: 'A periscope rises in the open water between the two lines of ships, west of the carrier, and the sub fires three shells as a swarm comes off the south-west.',
    decision: 'The threat is between your ships, not on a shore: which line is it shooting at?',
    counters: 'Tap each shell as it climbs (the periscope gives two seconds), then the swarm.',
    succeeds: 'A close call in most runs; ships lost on wave 4 stay under a fifth of one a run for a good player.',
    notes: {
      sites: 'A submarine at the west sub spot, in the channel between the two lanes, then four drones from the south-west silo.',
      target: 'The ship furthest back, on the way in, for the shells and the swarm.',
      usesMap: 'The water between the lanes is the one place neither shore covers: the sub there has the shortest warning on the map so far, right beside the way in.',
    },
    beats: [
      { at: 0.45, kind: 'ballistic', count: 3, gap: 0.8, from: sub(0), aim: 'rear' },
      { at: 0.45, plus: 1, kind: 'drone', count: 4, gap: 0.35, from: base(2), aim: 'rear' },
    ],
    replaces: { ballistic: 2, drones: 5 },
  },
  {
    id: 'gauntlet-p4-overlap',
    map: 'gauntlet',
    waves: [5],
    role: 'combine',
    name: 'Overlap',
    callout: 'Shells and a swarm, two shores',
    premise: 'Shells from the north-east while a swarm is still coming off the south-west, and a guided missile behind the swarm.',
    decision: 'Two shores at once and two kinds of answer: which line do you save first?',
    counters: 'Shells first (they are committed and few), then the missile, then the swarm.',
    succeeds: 'Both shores have threats in the air together for three seconds or more; the far line is not abandoned.',
    notes: {
      sites: 'The south-west silo\'s swarm, two shells from the north-east silo, then a guided missile from the south-west silo.',
      target: 'Any ship for the swarm and the shells; the ship furthest back, on the way in, for the missile.',
      usesMap: 'Opposite shores and opposite ends of the channel, so the two threats never sit in one sweep of the thumb.',
    },
    beats: [
      { at: 0.45, kind: 'drone', count: 6, gap: 0.35, from: base(2) },
      { at: 0.45, plus: 1.2, kind: 'ballistic', count: 2, gap: 0.9, from: base(1) },
      { at: 0.45, plus: 2.4, kind: 'guided', count: 1, from: base(2), aim: 'rear' },
    ],
    replaces: { drones: 6, ballistic: 2, guided: 1 },
  },
  {
    id: 'gauntlet-p4-crossing',
    map: 'gauntlet',
    waves: [6],
    role: 'combine',
    name: 'The crossing',
    callout: 'Drones north, missiles south',
    premise: 'A swarm off the north-west, two guided missiles off the south-west a second later, and a periscope between them.',
    decision: 'North swarm, south missiles, a sub in the middle: three directions at the way in. What goes first?',
    counters: 'The missiles (two taps), then the shells as they climb; the swarm is slowest.',
    succeeds: 'Both shores and the sub are shot at in most runs; the missiles are not the ones that land.',
    notes: {
      sites: 'The north-west silo\'s swarm, two guided missiles from the south-west silo, then a submarine at the west sub spot.',
      target: 'The ship furthest back, on the way in, for the swarm and the first missile; any ship for the second missile and the shells.',
      usesMap: 'All three of the west end\'s launchers at once, across and between the two lanes, on the danger stretch.',
    },
    beats: [
      { at: 0.4, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.4, plus: 1, kind: 'guided', count: 1, from: base(2), aim: 'rear' },
      { at: 0.4, plus: 1.9, kind: 'guided', count: 1, from: base(2) },
      { at: 0.4, plus: 2.5, kind: 'ballistic', count: 2, gap: 0.8, from: sub(0) },
    ],
    replaces: { drones: 5, guided: 2, ballistic: 3 },
  },
  {
    id: 'gauntlet-p4-strafing-run',
    map: 'gauntlet',
    waves: [7],
    role: 'escalate',
    name: 'Strafing run',
    callout: 'A jet down the middle',
    premise: 'A swarm off the north-west and two guided missiles off the south-west, and a strafing jet comes in from the west down the channel between the lines; shells from the north-east follow.',
    decision: 'The jet has the shortest fuse but the missiles are already in the air: jet first, or the missiles?',
    counters: 'The jet as soon as it turns in (an aimed shot), the missiles next, then the shells; the swarm last.',
    succeeds: 'The jet is shot at in most runs; wave 7 costs more than wave 6, so wave 8 is no cliff.',
    notes: {
      sites: 'The north-west silo\'s swarm and two guided missiles from the south-west silo together, a strafer in from the west edge, then two shells from the north-east silo.',
      target: 'The ship furthest back, on the way in, for the first missile; any ship for the rest (the strafer picks its run as it comes in).',
      usesMap: 'The air down the middle of the channel, past the carrier, with both west shores closing on the way in.',
    },
    beats: [
      { at: 0.45, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.45, kind: 'guided', count: 1, from: base(2), aim: 'rear' },
      { at: 0.45, plus: 0.9, kind: 'guided', count: 1, from: base(2) },
      { at: 0.45, plus: 1.5, kind: 'strafer', count: 1, from: { air: 1 } },
      { at: 0.45, plus: 3, kind: 'ballistic', count: 2, gap: 0.9, from: base(1) },
    ],
    replaces: { drones: 9, ballistic: 2, guided: 2 },
  },
  {
    id: 'gauntlet-p4-long-way-round',
    map: 'gauntlet',
    waves: [8],
    role: 'escalate',
    name: 'The long way round',
    callout: 'Swarms from opposite corners',
    premise: 'A swarm off the north-east and one off the south-west, from opposite corners of the channel, then a guided missile at the ships coming in.',
    decision: 'Two slow swarms from opposite corners and a missile, on top of a wave with two jets in it: which can wait?',
    counters: 'An area weapon on the nearest swarm; the north-east one flies the length of the channel, so there is time to meet it.',
    succeeds: 'Both swarms are met before the ships; wave 8 loses no more than twice wave 7.',
    notes: {
      sites: 'The north-east and south-west silos\' swarms together, then a guided missile from the south-west silo.',
      target: 'Any ship for the swarms; the ship furthest back, on the way in, for the missile.',
      usesMap: 'Opposite corners of the channel, the north-east swarm crossing the whole map and the south-west one meeting the ships coming in with a missile behind it; wave 8 already brings a second strafer, so this encounter is slow threats in place of four of the wave\'s shells.',
    },
    beats: [
      { at: 0.45, kind: 'drone', count: 4, gap: 0.35, from: base(1) },
      { at: 0.45, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
      { at: 0.45, plus: 2.5, kind: 'guided', count: 1, from: base(2), aim: 'rear' },
    ],
    replaces: { ballistic: 4, drones: 8, guided: 1 },
  },
  {
    id: 'gauntlet-p4-crossfire',
    map: 'gauntlet',
    waves: [9],
    role: 'escalate',
    name: 'Crossfire',
    callout: 'Both shores, and a sub between',
    premise: 'Both west shores open together, two guided missiles follow off the south shore, and a periscope between the lines lets out a swarm of its own.',
    decision: 'Everything is warned of at once, from the north, the south and between your ships: what can wait two seconds, and what cannot?',
    counters: 'The missiles first (aimed shots); an area weapon where the swarms meet; the sub\'s swarm is the nearest.',
    succeeds: 'The most threats on screen at once is higher than in the shared wave with no more launched; a person can say afterwards what hit them.',
    notes: {
      sites: 'The north-west and south-west silos\' swarms together, two guided missiles from the south-west silo, then a submarine at the west sub spot launching drones.',
      target: 'Any ship for the shores\' swarms and the missiles; the ship furthest back, on the way in, for the sub\'s swarm.',
      usesMap: 'North shore, south shore and the water between the lanes, all on the way in; it takes three of the wave\'s shells (which land anywhere) for drones, so the way out stays the safe stretch, and wave 9 already has two strafers of its own, so no jet here.',
    },
    beats: [
      { at: 0.55, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.55, kind: 'drone', count: 5, gap: 0.35, from: base(2) },
      { at: 0.55, plus: 1.2, kind: 'guided', count: 2, gap: 0.9, from: base(2) },
      { at: 0.55, plus: 2.5, kind: 'drone', count: 3, gap: 0.35, from: sub(0), aim: 'rear' },
    ],
    replaces: { drones: 13, guided: 2, ballistic: 3 },
  },
  {
    id: 'gauntlet-p4-run-the-gauntlet',
    map: 'gauntlet',
    waves: [10],
    role: 'climax',
    name: 'Run the gauntlet',
    callout: 'Everything, both shores',
    premise: 'Late in the wave: all four shores fire and a periscope rises east of the carrier, the shells and missiles all at the ships about to deliver.',
    decision: 'The ships nearly home are the ones aimed at, from every side: which of them can you still save?',
    counters: 'Missiles and shells on the lead ships first; the swarms come last.',
    succeeds: 'Wave 10 is the hardest of the ten without ending the run for every kit.',
    notes: {
      sites: 'The north-west and south-west silos\' swarms, shells from the north-east silo, guided missiles from the south-east silo, and a submarine at the east-middle sub spot.',
      target: 'The lead ship (about to deliver) for the shells and missiles, any ship for the swarms.',
      usesMap: 'The climax is the one wave allowed to hit the safe stretch: the way out, behind the carrier, from both east silos and the sub beside the frigate.',
    },
    beats: [
      { at: 0.7, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.7, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
      { at: 0.7, plus: 1, kind: 'ballistic', count: 2, gap: 0.8, from: base(1), aim: 'lead' },
      { at: 0.7, plus: 1.5, kind: 'guided', count: 2, gap: 0.9, from: base(3), aim: 'lead' },
      { at: 0.7, plus: 2.5, kind: 'ballistic', count: 2, gap: 0.8, from: sub(1), aim: 'lead' },
    ],
    replaces: { drones: 18, ballistic: 4, guided: 2 },
  },
];

// ---- Rev 4: Harbor Mouth's v1, rebuilt to the map and wave rules ---------
// (map rebuild phase 4, docs/design/v3-p4-harbor.md). One encounter a wave,
// none twice in a row, each built on the neck: the lane closes from x 700
// and the ships bunch up just before delivery. Everything an encounter sends
// comes out of the wave's drones (and its guided missiles where it has
// some), never its shells: a submarine fills its salvo to four whatever it
// is given, so taking shells out emptied the wave's own subs (rev 3's
// Funnel salvo cut waves 4-7 to two thirds). Rev 3's three keep playing in
// a rev 3 log (`until: 3`).

const HARBOR_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'harbor-first-look',
    map: 'harbor',
    waves: [1],
    role: 'teach',
    name: 'Over the neck',
    callout: 'Two drones over the harbour neck',
    premise: 'Two drones drop off the north headland straight at the ship nearest the narrows: wave 1 shows where the map bites.',
    decision: 'The neck is where every ship has to pass: look there first.',
    counters: 'Any tap on the pair before it reaches the narrows.',
    succeeds: 'The pair is shot at before it reaches a hull in most runs; nothing is sunk on wave 1.',
    notes: {
      sites: 'The north-east headland silo, the one over the neck.',
      target: 'The ship nearest the mouth of the narrows (the lead ship until one gets there).',
      usesMap: 'Shows the neck on wave 1: the headland silo looks down on the narrows, where the lane closes and the ships bunch up.',
    },
    beats: [{ at: 0.45, kind: 'drone', count: 2, gap: 0.35, from: base(1), aim: 'narrows' }],
    replaces: { drones: 2 },
  },
  {
    id: 'harbor-wide-water',
    map: 'harbor',
    waves: [2],
    role: 'teach',
    name: 'Open water',
    callout: 'A swarm on the open water',
    premise: 'The far west base sends a swarm across the wide water, where the ships sail spread out.',
    decision: 'Learn the two halves of the map: the wide water forgives, the neck will not.',
    counters: 'Ordinary interception: the swarm has a long run in.',
    succeeds: 'Hull lost on the open water stays small; the swarm is cleared before the ships reach the neck.',
    notes: {
      sites: 'The north-west silo, the one furthest from the harbour.',
      target: 'Any ship, while the convoy is still in the wide water in the west.',
      usesMap: 'The open water is the safe stretch: a long warning and ships far apart, the contrast to wave 1\'s neck.',
    },
    beats: [{ at: 0.3, kind: 'drone', count: 4, gap: 0.35, from: base(0) }],
    replaces: { drones: 4 },
  },
  {
    id: 'harbor-periscope',
    map: 'harbor',
    waves: [3],
    role: 'teach',
    name: 'First periscope',
    callout: 'A periscope off the narrows',
    premise: 'A periscope rises off the mouth of the narrows and the sub lobs three shells into the funnel; two drones follow off the north headland.',
    decision: 'The periscope shows before the shells: is a weapon ready over the neck when they fall?',
    counters: 'Tap each shell as it climbs; the periscope is the warning. The two drones are slow.',
    succeeds: 'The shells are shot at in most runs; a ship hit in the neck is the first real stake of the map.',
    notes: {
      sites: 'A submarine at the sub spot off the mouth of the narrows, north-east of the neck, then the north-east headland silo.',
      target: 'The ship nearest the narrows, as it enters the funnel, for the shells and the drones.',
      usesMap: 'The sub\'s short warning lands on the danger stretch, where the lane closes and the ships cannot spread out: the map\'s first real stake.',
    },
    beats: [
      { at: 0.45, kind: 'ballistic', count: 3, gap: 0.75, from: sub(1), aim: 'narrows' },
      { at: 0.45, plus: 1, kind: 'drone', count: 2, gap: 0.35, from: base(1), aim: 'narrows' },
    ],
    replaces: { drones: 5 },
  },
  {
    id: 'harbor-south-headland',
    map: 'harbor',
    waves: [4],
    role: 'teach',
    name: 'South headland',
    callout: 'Missiles and drones from the south',
    premise: 'The south headland opens up: a few drones at the ship in the narrows, two guided missiles at the lead ship, and a shell from the harbour mouth.',
    decision: 'Fire now comes from the friendly side of the neck too: the missiles or the shell first?',
    counters: 'The missiles first (a tap each), the shell as it climbs; the drones are slow and few.',
    succeeds: 'The missiles are shot at before they reach the lead ship in most runs; a good player loses at most one ship by wave 5.',
    notes: {
      sites: 'The south headland silo on the south shore at the neck, then the south-east silo at the harbour mouth.',
      target: 'The ship nearest the narrows for the drones and the shell, the lead ship for the missiles.',
      usesMap: 'The second headland: the neck can be hit from both shores, and the south one is the closest of all to the ships.',
    },
    beats: [
      { at: 0.4, kind: 'drone', count: 3, gap: 0.35, from: base(3), aim: 'narrows' },
      { at: 0.4, plus: 1.5, kind: 'guided', count: 2, gap: 0.9, from: base(3), aim: 'lead' },
      { at: 0.4, plus: 3, kind: 'ballistic', count: 1, from: base(4), aim: 'narrows' },
    ],
    replaces: { drones: 5, guided: 1 },
  },
  {
    id: 'harbor-funnel-tail',
    map: 'harbor',
    waves: [5],
    role: 'combine',
    name: 'Funnel and tail',
    callout: 'Shells in the neck, drones behind',
    premise: 'A sub fires three shells into the funnel as a swarm comes in from the west at the ships still in the wide water.',
    decision: 'The front of the convoy is in the neck and the back is in the open: which end do you cover?',
    counters: 'Taps for the shells as they climb; an area weapon left on the open water for the swarm.',
    succeeds: 'Both are shot at; the ships in the open water are not left to the swarm.',
    notes: {
      sites: 'A submarine off the mouth of the narrows, and the north-west silo.',
      target: 'The ship nearest the narrows for the shells, any ship (the back of the convoy) for the swarm.',
      usesMap: 'Front and back of the convoy at once: the neck at one end, the open water at the other.',
    },
    beats: [
      { at: 0.45, kind: 'ballistic', count: 3, gap: 0.75, from: sub(1), aim: 'narrows' },
      { at: 0.45, plus: 0.5, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 9 },
  },
  {
    id: 'harbor-both-headlands',
    map: 'harbor',
    waves: [6],
    role: 'combine',
    name: 'Both headlands',
    callout: 'Swarms from both shores at once',
    premise: 'Both headlands fire at once: a swarm from the north and one from the south, both at the ship in the narrows; then a missile from the south at the lead ship.',
    decision: 'Two swarms closing on one ship from opposite sides, and a missile behind them: split your fire or clear one first?',
    counters: 'The swarms meet over the neck, where one shot can take several; save a tap for the missile.',
    succeeds: 'Both swarms are shot at in most runs; the missile is shot at before it lands; hull lost sits in the neck, not the open water.',
    notes: {
      sites: 'The north-east headland silo and the south headland silo together, then the south headland silo again for the missile.',
      target: 'The ship nearest the narrows for the swarms, the lead ship for the missile.',
      usesMap: 'The two headlands face each other across the neck: the swarms meet where the ships bunch, from the north and the south at once.',
    },
    beats: [
      { at: 0.4, kind: 'drone', count: 3, gap: 0.35, from: base(1), aim: 'narrows' },
      { at: 0.4, kind: 'drone', count: 3, gap: 0.35, from: base(3), aim: 'narrows' },
      { at: 0.4, plus: 3, kind: 'guided', count: 1, from: base(3), aim: 'lead' },
    ],
    replaces: { drones: 8 },
  },
  {
    id: 'harbor-front-and-back',
    map: 'harbor',
    waves: [7],
    role: 'escalate',
    name: 'Front and back',
    callout: 'Drones ahead and behind',
    premise: 'Two drones drop off the north headland at the ship about to deliver, as a swarm comes in from the west at the ships still in the open water.',
    decision: 'The front of the convoy is nearly home and the back is in the wide water: which end gets your taps?',
    counters: 'The pair at the front first (short flight); the swarm behind has a long run in.',
    succeeds: 'Both ends are shot at; the back of the convoy is not left to the swarm. Wave 7 steps up without doubling wave 6.',
    notes: {
      sites: 'The north-east headland silo for the pair, the north-west silo for the swarm.',
      target: 'The lead ship for the pair, any ship (the back of the convoy) for the swarm.',
      usesMap: 'The two ends of the convoy, the last mile and the open water, at once, and light on purpose: the shared wave 7 is the step up (the mothership, a second strafer), so this encounter adds a choice, not weight.',
    },
    beats: [
      { at: 0.5, kind: 'drone', count: 2, gap: 0.35, from: base(1), aim: 'lead' },
      { at: 0.5, plus: 0.5, kind: 'drone', count: 3, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 5, guided: 1 },
  },
  {
    id: 'harbor-wolf-pack',
    map: 'harbor',
    waves: [8],
    role: 'escalate',
    name: 'Wolf pack',
    callout: 'Two periscopes, two salvos',
    premise: 'Two subs surface a few seconds apart, each with two shells: one in the open water to the west, one off the narrows.',
    decision: 'Two periscopes, two salvos: which one lands on a ship first?',
    counters: 'The first salvo, then turn: the second periscope gives its own warning.',
    succeeds: 'Both salvos are shot at; wave 8 hurts without ending the run.',
    notes: {
      sites: 'A submarine at the north-west sub spot, then one off the mouth of the narrows.',
      target: 'Any ship for the first salvo, the ship nearest the narrows for the second.',
      usesMap: 'The open water and the neck, one after the other, a few seconds apart, sending fewer than it takes out of the wave (about nine tenths of the shared wave) because wave 8 is the shared table\'s big step.',
    },
    beats: [
      { at: 0.4, kind: 'ballistic', count: 2, gap: 0.75, from: sub(0) },
      { at: 0.4, plus: 4, kind: 'ballistic', count: 2, gap: 0.75, from: sub(1), aim: 'narrows' },
    ],
    replaces: { drones: 7 },
  },
  {
    id: 'harbor-crossfire',
    map: 'harbor',
    waves: [9],
    role: 'escalate',
    name: 'Crossfire at the neck',
    callout: 'Fire from both sides of the neck',
    premise: 'A swarm from the north headland, a guided missile from the south and shells from the harbour mouth, all at the neck.',
    decision: 'Three answers in four seconds, from three sides: what can wait?',
    counters: 'The missile first, the shells as they climb, the swarm last.',
    succeeds: 'All three are shot at; hull lost sits in the neck.',
    notes: {
      sites: 'The north-east headland silo, the south headland silo, then the south-east silo at the mouth.',
      target: 'The ship nearest the narrows for the swarm and the shells, the lead ship for the missile.',
      usesMap: 'Three silos round the neck fire into it from both shores.',
    },
    beats: [
      { at: 0.5, kind: 'drone', count: 4, gap: 0.35, from: base(1), aim: 'narrows' },
      { at: 0.5, plus: 1.5, kind: 'guided', count: 1, from: base(3), aim: 'lead' },
      { at: 0.5, plus: 3, kind: 'ballistic', count: 2, gap: 0.8, from: base(4), aim: 'narrows' },
    ],
    replaces: { drones: 8 },
  },
  {
    id: 'harbor-final-mile',
    map: 'harbor',
    waves: [10],
    role: 'climax',
    name: 'The last mile',
    callout: 'Everything on the last mile',
    premise: 'A breath of five seconds with nothing in the air, then everything round the harbour mouth fires down the funnel at the ships about to deliver.',
    decision: 'The ships nearest home are the ones aimed at: defend the last mile or the ones behind?',
    counters: 'The missile first; the shells as they climb; the swarm is slower than it looks from this side.',
    succeeds: 'The calm is noticed (nothing launches for 5 s before it); sinkings in the last third do not rise against the shared wave, with the same number launched.',
    notes: {
      sites: 'The far north-east silo, the south headland silo, then the south-east silo at the mouth.',
      target: 'The lead ship for the missile, any ship for the swarm, the ship nearest the narrows for the shells.',
      usesMap: 'Three silos round the harbour mouth at once, into the last mile of the funnel, after a short calm (`calm`: the wave\'s own raids in the 5 s before it come earlier).',
    },
    beats: [
      { at: 0.55, kind: 'guided', count: 1, from: base(2), aim: 'lead' },
      { at: 0.55, plus: 1.5, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
      { at: 0.55, plus: 3, kind: 'ballistic', count: 2, gap: 0.8, from: base(4), aim: 'narrows' },
    ],
    replaces: { drones: 8, guided: 2 },
    calm: 5,
  },
];

// ---- Rev 4: chapter 1's Kesh Hook, rebuilt to the map and wave rules ------
// (map rebuild, chapter 1; the map card: docs/design/v3-ch1-kesh.md). The
// lane runs east along the south bank, then hooks north round Cape Marrow
// hard against the enemy's outer bank. Its problem is the apex of the turn
// (the middle third of the lane): the convoy bunches as it turns and passes
// closest to the south silo, with the least warning; the way out north (the
// last third) is under the carrier's guns, inside the turn. So the
// encounters fire at the apex from the south silo, aimed at the ship
// nearest it (`aim: 'near'`, new in rev 4 here: from that silo, the ship in
// the turn), and keep the way out quiet until the climax. Kesh has no
// mechanic of its own: the hook is a shape (rule m-mechanic). What an
// encounter sends comes out of the wave's drones and guided missiles, never
// its shells (Harbor Mouth's lesson: a sub fills its salvo whatever it is
// given).
const KESH_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'kesh-first-turn',
    map: 'kesh',
    waves: [1],
    role: 'teach',
    name: 'Into the turn',
    callout: 'Drones at the turn',
    premise: 'The south silo sends a few drones at the first ship rounding the hook.',
    decision: 'The first look at the apex: the silo sits right over the turn, so its drones arrive quickly.',
    counters: 'Tap the drones as they leave the bank; they have the shortest flight on the map.',
    succeeds: 'Nothing is sunk on wave 1; the drones are shot down over the turn.',
    notes: {
      sites: 'The south silo on the outer bank, over the apex of the turn.',
      target: 'The ship nearest the silo: the one rounding the apex (the middle third).',
      usesMap: 'Shows the map\'s problem on wave 1: the hook runs the ships past the south silo, closer than anything on the Strait.',
    },
    beats: [{ at: 0.3, kind: 'drone', count: 3, gap: 0.35, from: base(0), aim: 'near' }],
    replaces: { drones: 3 },
  },
  {
    id: 'kesh-long-reach',
    map: 'kesh',
    waves: [2],
    role: 'teach',
    name: 'Across the hook',
    callout: 'A swarm across the water',
    premise: 'The east silo sends a swarm right across the hook at the ships still coming in; two shells from the south silo follow at the turn.',
    decision: 'The longest warning and the shortest on one map: meet the swarm over the water, and be ready for the shells at the turn.',
    counters: 'Tap the swarm anywhere on its long flight; each shell needs one tap as it climbs.',
    succeeds: 'The swarm is cleared before it reaches the lane in most runs; no ship lost on wave 2.',
    notes: {
      sites: 'The east silo on the outer bank for the swarm, then the south silo for two shells.',
      target: 'The swarm at the ship furthest back (on the straight, coming in), the shells at the ship nearest the south silo, in the turn.',
      usesMap: 'The east silo is the furthest from the way in, so its swarm crosses the whole hook: the near and far timing contrast of the map, side by side.',
    },
    beats: [
      { at: 0.3, kind: 'drone', count: 5, gap: 0.35, from: base(1), aim: 'rear' },
      { at: 0.3, plus: 3, kind: 'ballistic', count: 2, gap: 0.8, from: base(0), aim: 'near' },
    ],
    replaces: { drones: 7 },
  },
  {
    id: 'kesh-apex-shells',
    map: 'kesh',
    waves: [3],
    role: 'teach',
    name: 'Shells at the apex',
    callout: 'Shells at the turn',
    premise: 'A swarm from the south silo at the ship in the turn, and shells from the silo and from a sub inside the hook timed to land with it.',
    decision: 'The first real threat (log v30): everything arrives on one ship at once, from both banks. Shells first, or the swarm?',
    counters: 'A tap on each shell as it climbs, then the swarm before it reaches the turn.',
    succeeds: 'The first hot moment of the map (tension over 0.75) in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The south silo on the outer bank, for the swarm and three shells; a submarine inside the hook (1075, 300) for two.',
      target: 'The silo\'s fire at the ship nearest it, rounding the apex (the middle third); the sub\'s at the ship halfway along the lane (the apex too).',
      usesMap: 'Everything from the silo over the turn: the shortest warning on the map, on the stretch where the ships bunch.',
    },
    beats: [
      { at: 0.4, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'near' },
      { at: 0.4, plus: 1.5, kind: 'ballistic', count: 3, gap: 0.5, from: base(0), aim: 'near' },
      { at: 0.4, plus: 1.5, kind: 'ballistic', count: 2, gap: 0.6, from: sub(0), aim: 'mid' },
    ],
    replaces: { drones: 10 },
  },
  {
    id: 'kesh-hook-periscope',
    map: 'kesh',
    waves: [4],
    role: 'teach',
    name: 'Periscope in the hook',
    callout: 'A sub inside the turn',
    premise: 'A periscope rises in the water inside the hook and the sub fires three shells; the south silo sends a few drones and three shells at the turn at the same time.',
    decision: 'Two launchers, two sides of the ships in the turn: the sub behind them, the silo ahead.',
    counters: 'The shells first, as they climb (they are committed); the swarm has the length of the bank to cross.',
    succeeds: 'The salvo is shot at in most runs; hull lost lands in the turn, not on the way out.',
    notes: {
      sites: 'A submarine at the sub spot inside the hook (1075, 300), then the south silo.',
      target: 'The sub\'s shells at the ship halfway along the lane (the apex), the silo\'s drones and shells at the ship nearest it.',
      usesMap: 'The only water inside the turn: a launcher on the carrier\'s side of the lane, so the ships in the turn are fired on from both banks.',
    },
    beats: [
      { at: 0.45, kind: 'ballistic', count: 3, gap: 0.75, from: sub(0), aim: 'mid' },
      { at: 0.45, plus: 0.5, kind: 'drone', count: 2, gap: 0.35, from: base(0), aim: 'near' },
      { at: 0.45, plus: 1, kind: 'ballistic', count: 3, gap: 0.6, from: base(0), aim: 'near' },
    ],
    replaces: { drones: 8 },
  },
  {
    id: 'kesh-two-banks',
    map: 'kesh',
    waves: [5],
    role: 'combine',
    name: 'Front and back',
    callout: 'The turn and the way in',
    premise: 'A few drones and four shells from the south silo at the turn, and two guided missiles from the east silo at the ships still on the straight.',
    decision: 'The ships in the turn or the ships coming in: the two threats fly to opposite ends of the convoy.',
    counters: 'The shells are close and quick; the missiles have a long way to fly, so take them second.',
    succeeds: 'Both are shot at in most runs; a lost ship is in the turn, not on the straight.',
    notes: {
      sites: 'The south silo for the drones and shells, the east silo for the two guided missiles.',
      target: 'The south silo\'s fire at the ship nearest it (the turn), the missiles at the ship furthest back (the straight).',
      usesMap: 'The hook puts the way in and the apex far apart under one shore: one decision, two directions.',
    },
    beats: [
      { at: 0.45, kind: 'drone', count: 2, gap: 0.35, from: base(0), aim: 'near' },
      { at: 0.45, plus: 1, kind: 'guided', count: 2, gap: 0.9, from: base(1), aim: 'rear' },
      { at: 0.45, plus: 2, kind: 'ballistic', count: 4, gap: 0.5, from: base(0), aim: 'near' },
    ],
    replaces: { drones: 6, guided: 2 },
  },
  {
    id: 'kesh-bunch',
    map: 'kesh',
    waves: [6],
    role: 'combine',
    name: 'Bunched in the turn',
    callout: 'Shells and drones at the turn',
    premise: 'A swarm at the turn, then three shells from the south silo into the bunch, and a periscope rises inside the hook for two more at the same moment.',
    decision: 'The turn is fired on from the outer bank and from inside the hook: which launcher first?',
    counters: 'A blast in the turn takes the swarm; the shells need a tap each; the periscope warns of the sub\'s.',
    succeeds: 'The shells in the turn are shot at in most runs; no wave-6 cliff.',
    notes: {
      sites: 'The south silo for the swarm and three shells, a submarine at the sub spot inside the hook (1075, 300) for two.',
      target: 'The silo\'s fire at the ship nearest it (the turn), the sub\'s at the ship halfway along the lane (the apex).',
      usesMap: 'The convoy bunches as it turns: fire into the bunch from both banks of the turn.',
    },
    beats: [
      { at: 0.35, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'near' },
      { at: 0.35, plus: 2, kind: 'ballistic', count: 3, gap: 0.7, from: base(0), aim: 'near' },
      { at: 0.35, plus: 2, kind: 'ballistic', count: 2, gap: 0.6, from: sub(0), aim: 'mid' },
    ],
    replaces: { drones: 9, guided: 2 },
  },
  {
    id: 'kesh-strafe-the-turn',
    map: 'kesh',
    waves: [7],
    role: 'escalate',
    name: 'Strafing the hook',
    callout: 'A jet round the hook',
    premise: 'A strafer comes in from the west along the lane, and as it reaches the turn the south silo sends drones and two shells; later, two guided missiles from the east come at the turn.',
    decision: 'The jet has the shortest fuse; the shells are the most damage. One of them gets a ship if you wait.',
    counters: 'The jet first, before its guns reach the convoy; then the shells at the turn; the missiles come later, on their own.',
    succeeds: 'The jet is shot down before it passes the turn in most runs.',
    notes: {
      sites: 'A strafer from the west edge, the south silo\'s drones and two shells, the east silo\'s two guided missiles.',
      target: 'The jet down the lane, the drones at any ship, the shells at the ship nearest the south silo, the missiles at the ship halfway along the lane (the apex).',
      usesMap: 'The jet follows the lane round the hook into the turn, where the swarm meets it: the apex from the air and the bank at once.',
    },
    beats: [
      { at: 0.3, kind: 'strafer', count: 1, from: { air: 1 } },
      { at: 0.3, plus: 2, kind: 'drone', count: 2, gap: 0.35, from: base(0) },
      { at: 0.3, plus: 3, kind: 'ballistic', count: 2, gap: 0.7, from: base(0), aim: 'near' },
      { at: 0.7, kind: 'guided', count: 2, gap: 1.2, from: base(1), aim: 'mid' },
    ],
    replaces: { drones: 9, guided: 2 },
  },
  {
    id: 'kesh-outer-bank',
    map: 'kesh',
    waves: [8],
    role: 'escalate',
    name: 'The whole outer bank',
    callout: 'Swarms and shells, south to north',
    premise: 'The three silos on the outer bank fire in turn, south to north: a swarm, a second swarm across the hook, then three shells, at the ships in the turn.',
    decision: 'Three answers in turn along the bank: follow the lit silo, or get ahead of the last one?',
    counters: 'The south swarm first (it is closest), the east swarm has time; the shells need the taps.',
    succeeds: 'Launches overlap more than in the shared wave with no more of them: harder by timing, not by count.',
    notes: {
      sites: 'The south silo, then the east silo, then the north-east silo, a second or two apart.',
      target: 'The south swarm at any ship, the east swarm and the north-east shells at the ship halfway along the lane (the apex).',
      usesMap: 'The outer bank wraps round the hook: fire that sweeps along it follows the convoy through the turn.',
    },
    beats: [
      { at: 0.45, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.45, plus: 1.5, kind: 'drone', count: 3, gap: 0.35, from: base(1), aim: 'mid' },
      { at: 0.45, plus: 3, kind: 'ballistic', count: 3, gap: 0.7, from: base(2), aim: 'mid' },
    ],
    replaces: { drones: 11 },
  },
  {
    id: 'kesh-crossfire',
    map: 'kesh',
    waves: [9],
    role: 'escalate',
    name: 'Crossfire in the turn',
    callout: 'Shells and missiles at the turn',
    premise: 'The south silo opens on the turn with a swarm and four shells, and two guided missiles from the east silo come in on the same ships.',
    decision: 'The ships in the turn are fired on from the south and the east at once. What can wait two seconds?',
    counters: 'Shells as they climb; a blast in the turn for the swarm; the missiles have the longest flight.',
    succeeds: 'Most of the fire is shot at before it lands; a lost ship is in the turn.',
    notes: {
      sites: 'The south silo (a swarm and four shells), the east silo (two guided).',
      target: 'The south silo\'s fire at the ship nearest it (the turn), the missiles at the ship halfway along the lane (the apex).',
      usesMap: 'Two silos of the outer bank at right angles to each other, both on the apex: the turn has no quiet side.',
    },
    beats: [
      { at: 0.5, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'near' },
      { at: 0.5, plus: 1.5, kind: 'ballistic', count: 4, gap: 0.7, from: base(0), aim: 'near' },
      { at: 0.5, plus: 3, kind: 'guided', count: 2, gap: 0.9, from: base(1), aim: 'mid' },
    ],
    replaces: { drones: 9, guided: 2 },
  },
  {
    id: 'kesh-round-the-hook',
    map: 'kesh',
    waves: [10],
    role: 'climax',
    name: 'Round the hook',
    callout: 'Everything on the bank',
    premise: 'After a short calm, the whole outer bank fires on the ships in the turn and the ones leaving north.',
    decision: 'Everything at once, from the south and the east: save the turn, or the ships about to deliver?',
    counters: 'The swarms in the turn with a blast; the shells in the turn and the missiles at the lead ship with aimed taps.',
    succeeds: 'A close call on the last ship out in most runs; the top of the climb, not a cliff (log v30: lighter, the north-east shells gone).',
    notes: {
      sites: 'The south silo (a swarm and shells), the east silo (a swarm and two guided), after a calm.',
      target: 'The swarms at any ship, the south silo\'s shells at the ship nearest it (the turn); the east missiles at the lead ship, on the way out.',
      usesMap: 'The climax may hit the safe stretch: the way out north, under the carrier, gets the east silo\'s missiles.',
    },
    beats: [
      { at: 0.6, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.6, plus: 1, kind: 'drone', count: 6, gap: 0.35, from: base(1) },
      { at: 0.6, plus: 2, kind: 'guided', count: 2, gap: 0.8, from: base(1), aim: 'lead' },
      { at: 0.6, plus: 3, kind: 'ballistic', count: 2, gap: 0.8, from: base(0), aim: 'near' },
    ],
    replaces: { drones: 12, guided: 2 },
    calm: 5,
  },
];

// ---- Rev 4: chapter 1's Lee of Marrow, rebuilt to the map and wave rules ---
// (map rebuild, chapter 1; the map card: docs/design/v3-ch1-marrow.md). The
// Strait's layout with a friendly island between the enemy shore and the
// lane, and the map's one mechanic on it: a radar tower whose sweep covers
// the middle third of the lane, where the enemy flies about a third slower
// (log v29; your shots flew half as fast again there before).
// The middle silo fires straight down on that same stretch, so the middle
// is the danger stretch and the radar is what makes it defensible; the west
// third (the way in) is the coldest. The enemy goes for the tower: the
// encounters of waves 2, 5, 8 and 10 aim at it (`aim: 'post'`, new in
// rev 4 here; once it is gone, at the ship nearest where it stood), and so
// do the boss rounds (MAP_BOSS). Lost is lost (the player's review), so
// every missile you spend on it is one not spent on a ship, and every one
// you let through costs the middle its speed for the rest of the run.
const MARROW_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'marrow-under-the-sweep',
    map: 'marrow',
    waves: [1],
    role: 'teach',
    name: 'Under the sweep',
    callout: 'Drones under the radar',
    premise: 'The middle silo sends a few drones straight down at the ship below the radar tower.',
    decision: 'The first look at the radar: inside its sweep every drone and missile is slowed.',
    counters: 'Tap the drones as they cross the island: the radar does the rest.',
    succeeds: 'Nothing is sunk on wave 1; the drones die inside the sweep.',
    notes: {
      sites: 'The middle silo on the north shore, straight above the island.',
      target: 'The ship nearest the silo: the one in the middle third, under the radar\'s sweep.',
      usesMap: 'Shows the mechanic and the danger stretch on wave 1: the silo over the island fires down into the radar\'s sweep.',
    },
    beats: [{ at: 0.3, kind: 'drone', count: 3, gap: 0.35, from: base(1), aim: 'near' }],
    replaces: { drones: 3 },
  },
  {
    id: 'marrow-shell-at-tower',
    map: 'marrow',
    waves: [2],
    role: 'teach',
    name: 'A shell for the tower',
    callout: 'A shell at the radar',
    premise: 'The middle silo lobs a shell at the radar tower; a swarm from the west silo follows at the ships.',
    decision: 'The enemy wants the tower: the shell is not aimed at a ship. Is the radar worth a tap?',
    counters: 'One tap on the shell as it climbs; then the swarm, which has a long way to come.',
    succeeds: 'The shell is shot at in most runs; the tower is still up after wave 2.',
    notes: {
      sites: 'The middle silo for the shell, the west silo for the swarm.',
      target: 'The shell at the radar tower; the swarm at the ship halfway along the lane, under the radar.',
      usesMap: 'The mechanic\'s stake on wave 2: the enemy fires at the tower, and the player sees that it can be hit.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 1, from: base(1), aim: 'post' },
      { at: 0.3, plus: 2.5, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'mid' },
    ],
    replaces: { drones: 5 },
  },
  {
    id: 'marrow-under-the-island',
    map: 'marrow',
    waves: [3],
    role: 'teach',
    name: 'Under the island',
    callout: 'A swarm and a missile',
    premise: 'The middle silo sends a swarm at the ship below the island, a guided missile from the west silo follows, and the east silo lobs two shells at the ships just past the island.',
    decision: 'The first real threat (log v30): the swarm and the missile are slowed under the radar, the shells past it are not. Is there time for all three?',
    counters: 'The shells first, outside the sweep; then the swarm, which the radar slows; the missile has the longer flight.',
    succeeds: 'The first hot moment of the map (tension over 0.75) in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The middle silo for the swarm, the west silo for the missile, the east silo for two shells.',
      target: 'The swarm at the ship nearest the middle silo, the missile at the ship halfway along the lane (both the middle third); the shells at the ship nearest the east silo, just past the island.',
      usesMap: 'Two silos on the danger stretch under the radar, where every threat is slowed, and one just past its sweep, where nothing is.',
    },
    beats: [
      { at: 0.4, kind: 'drone', count: 5, gap: 0.35, from: base(1), aim: 'near' },
      { at: 0.4, plus: 1, kind: 'guided', count: 1, from: base(0), aim: 'mid' },
      { at: 0.4, plus: 2.5, kind: 'ballistic', count: 2, gap: 0.6, from: base(2), aim: 'near' },
    ],
    replaces: { drones: 7, guided: 1 },
  },
  {
    id: 'marrow-shells-below',
    map: 'marrow',
    waves: [4],
    role: 'teach',
    name: 'Shells below the island',
    callout: 'Shells under the radar',
    premise: 'A periscope rises on your own side of the lane behind the convoy, and as its salvo climbs the east silo lobs three shells and the middle silo sends a few drones.',
    decision: 'Shells from the north-east and a sub from the south, landing together: the convoy is hit from both sides.',
    counters: 'A tap on each shell as it climbs; the sub\'s shells come from close, so watch the periscope.',
    succeeds: 'The shells are shot at in most runs; a lost ship is in the middle or just past it.',
    notes: {
      sites: 'A submarine at the south-west sub spot (300, 742) for three shells, the east silo for three, the middle silo for drones.',
      target: 'The sub\'s shells at any ship, the east silo\'s at the ship nearest it (just past the island), the drones at the ship nearest the middle silo.',
      usesMap: 'The radar\'s stretch from both sides: the north shore over the island, and a sub in the water between the lane and the carrier.',
    },
    beats: [
      { at: 0.4, kind: 'ballistic', count: 3, gap: 0.75, from: sub(2) },
      { at: 0.4, plus: 0.5, kind: 'ballistic', count: 3, gap: 0.6, from: base(2), aim: 'near' },
      { at: 0.2, kind: 'drone', count: 3, gap: 0.35, from: base(1), aim: 'near' },
    ],
    replaces: { drones: 9 },
  },
  {
    id: 'marrow-tower-or-ship',
    map: 'marrow',
    waves: [5],
    role: 'combine',
    name: 'Tower or ship',
    callout: 'A missile at the radar',
    premise: 'A guided missile from the east silo at the radar tower, and at the same moment a swarm from the middle silo at the ships below it and two shells from the east.',
    decision: 'Save the tower or the ships: all three come at once.',
    counters: 'The middle swarm inside the sweep is slowed and easy to pick off; the missile at the tower is one tap away from losing the radar for good.',
    succeeds: 'The tower is still up after wave 5 in some runs, not all: the choice is real.',
    notes: {
      sites: 'The east silo (one guided, then two shells), the middle silo (a swarm).',
      target: 'The missile at the radar tower, the swarm at the ship nearest the middle silo (the middle third), the shells at the ship nearest the east silo.',
      usesMap: 'The mechanic as a choice: a missile at the tower while the ships are under fire inside its sweep and just past it.',
    },
    beats: [
      { at: 0.45, kind: 'guided', count: 1, from: base(2), aim: 'post' },
      { at: 0.45, plus: 0.5, kind: 'drone', count: 6, gap: 0.35, from: base(1), aim: 'near' },
      { at: 0.45, plus: 1.5, kind: 'ballistic', count: 2, gap: 0.6, from: base(2), aim: 'near' },
    ],
    replaces: { drones: 10, guided: 1 },
  },
  {
    id: 'marrow-both-shores',
    map: 'marrow',
    waves: [6],
    role: 'combine',
    name: 'West and middle',
    callout: 'Two swarms, two missiles',
    premise: 'A swarm from the west silo across to the ships below the island, three shells from the east silo at the same ships, a swarm from the middle, and two guided missiles from the east.',
    decision: 'Fire from three silos converging on one stretch: which comes first?',
    counters: 'The shells first, as they climb; a blast for the swarms as they meet over the middle; the missiles have the longest flight.',
    succeeds: 'Both swarms are shot at before they arrive in most runs.',
    notes: {
      sites: 'The west silo (a swarm), the east silo (three shells, two guided), the middle silo (a swarm).',
      target: 'The west swarm and the shells at the ship halfway along (the middle third), the middle swarm at the ship nearest it; the missiles at any ship.',
      usesMap: 'The whole shore converging on the radar\'s stretch from two angles.',
    },
    beats: [
      { at: 0.4, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.4, plus: 1, kind: 'ballistic', count: 3, gap: 0.7, from: base(2), aim: 'mid' },
      { at: 0.4, plus: 2.5, kind: 'drone', count: 2, gap: 0.35, from: base(1), aim: 'near' },
      { at: 0.4, plus: 3.5, kind: 'guided', count: 2, gap: 0.9, from: base(2) },
    ],
    replaces: { drones: 9, guided: 2 },
  },
  {
    id: 'marrow-down-the-lane',
    map: 'marrow',
    waves: [7],
    role: 'escalate',
    name: 'Down the lane',
    callout: 'A jet over the island',
    premise: 'A strafer runs down the lane from the east as the middle silo opens on the ships below the island, and two guided missiles from the east follow.',
    decision: 'The jet, the swarm or the missiles: the jet has the shortest fuse.',
    counters: 'The jet first; the swarm inside the sweep is slowed and easy to pick off; the missiles last.',
    succeeds: 'The jet is shot down before its guns reach the middle in most runs.',
    notes: {
      sites: 'A strafer from the east edge, the middle silo (a swarm), the east silo (two guided).',
      target: 'The jet down the lane, the swarm at the ship nearest the middle silo, the missiles at the ship halfway along the lane.',
      usesMap: 'The jet crosses the radar\'s sweep like everything else: a test of whether the tower still stands.',
    },
    beats: [
      { at: 0.4, kind: 'strafer', count: 1, from: { air: -1 } },
      { at: 0.4, plus: 1.5, kind: 'drone', count: 5, gap: 0.35, from: base(1), aim: 'near' },
      { at: 0.4, plus: 3, kind: 'guided', count: 2, gap: 0.9, from: base(2), aim: 'mid' },
    ],
    replaces: { drones: 10, guided: 2 },
  },
  {
    id: 'marrow-wolf-pack',
    map: 'marrow',
    waves: [8],
    role: 'escalate',
    name: 'Subs off the island',
    callout: 'Two subs, the radar and the ships',
    premise: 'A sub off the west end shells the convoy; a sub off the east end shells the radar tower; between them the middle silo sends a swarm.',
    decision: 'Two periscopes, opposite ends: one wants a ship, the other the tower.',
    counters: 'Each salvo as it climbs; the swarm inside the sweep is slowed while the tower stands.',
    succeeds: 'The salvo at the tower is shot at in most runs where it still stands.',
    notes: {
      sites: 'Submarines at the north-west (180, 330) and north-east (1420, 330) sub spots, the middle silo for a swarm.',
      target: 'The west sub at the ship halfway along (the middle), the swarm at any ship, the east sub at the radar tower.',
      usesMap: 'The water between the shore and the lane, at both ends of the island: the tower is in reach of a sub.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 3, gap: 0.75, from: sub(0), aim: 'mid' },
      { at: 0.3, plus: 4, kind: 'ballistic', count: 2, gap: 0.75, from: sub(1), aim: 'post' },
      { at: 0.55, kind: 'drone', count: 5, gap: 0.35, from: base(1) },
    ],
    replaces: { drones: 10 },
  },
  {
    id: 'marrow-crossfire',
    map: 'marrow',
    waves: [9],
    role: 'escalate',
    name: 'Crossfire at the island',
    callout: 'Everything on the middle',
    premise: 'The west and middle silos send a swarm each at the ships under the island.',
    decision: 'Two swarms anywhere on the lane, on top of the wave\'s heavy missile: thin the swarms, or keep a hand free for the heavy?',
    counters: 'A blast for the swarms; aimed taps for the heavy.',
    succeeds: 'Most of it is shot down inside the sweep while the tower stands.',
    notes: {
      sites: 'The west silo (a swarm), the middle silo (a swarm).',
      target: 'The swarms at any ship.',
      usesMap: 'Wave 9 brings the map\'s heavy missile and the shared table\'s big step, so the encounter is the lighter half of it (log v30: swarms only, no shells), slowed over the middle while the tower stands.',
    },
    beats: [
      { at: 0.5, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.5, plus: 1, kind: 'drone', count: 5, gap: 0.35, from: base(1) },
    ],
    replaces: { drones: 10, guided: 2 },
  },
  {
    id: 'marrow-last-stand',
    map: 'marrow',
    waves: [10],
    role: 'climax',
    name: 'The tower\'s last stand',
    callout: 'Everything, and the radar',
    premise: 'Once the wave\'s own fire is spent, a short calm, then missiles at the radar tower and swarms from the west and middle silos.',
    decision: 'The tower or the ships: the missiles and the swarms arrive together.',
    counters: 'The tower\'s missiles first if it still stands; then the swarms inside the sweep.',
    succeeds: 'A close call in most runs; the top of the climb, not a cliff (log v30: the shells and the lead-ship missiles are gone).',
    notes: {
      sites: 'The east silo (two guided at the tower), the west and middle silos (swarms), after the wave\'s own fire.',
      target: 'The radar tower, and any ship for the swarms.',
      usesMap: 'The mechanic and the danger stretch together: the tower\'s last missiles, while the swarms cross its sweep.',
    },
    beats: [
      { at: 1, plus: 2, kind: 'guided', count: 2, gap: 0.8, from: base(2), aim: 'post' },
      { at: 1, plus: 3, kind: 'drone', count: 5, gap: 0.35, from: base(1) },
      { at: 1, plus: 3.5, kind: 'drone', count: 6, gap: 0.35, from: base(0) },
    ],
    // After the wave's own fire is spent (`at: 1`, as the Strait's climax),
    // so a calm falls before it without moving the wave's own raids.
    replaces: { drones: 11, guided: 4 },
  },
];

// ---- Chapter 2, The Narrows: the Island and the Behemoth Run ---------------
// (map rebuild, chapter 2; the map cards: docs/design/v3-ch2-island.md,
// v3-ch2-behemoth.md). Kept in one block so chapter 1's and chapter 2's
// edits merge apart.

// The Island (`island`, the 6th map). The enemy holds an island in mid-
// strait between the far shore and the south lane, with two silos on it, and
// a second, fast lane runs north of it, between the island and the far shore.
// Its problem is the island itself: its silos fire on the ships passing it
// from closer than anything on chapter 1's maps, so the middle third of
// each lane (alongside the island) is the danger stretch; the way out east,
// past the island's tip and under the carrier's reach, is the safe one. The
// far shore's silos reach the north lane best (`aim: 'near'` from them is
// the north-lane ship when one is out). No mechanic of its own: the island
// is a shape (rule m-mechanic). Chapter 2's four new enemies arrive here,
// one a wave from wave 2 (the wave planner's rule: docs/design/
// v3-map-data-checks.md), and each gets a debut wave of its own (rule
// m-enemy; log v32, the player's round 8): waves 2-5 send nothing but
// drones around the new enemy, so wave 2 gives up its shells, and waves 3-5
// their shells, missiles and aircraft too.
const ISLAND_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'island-point-blank',
    map: 'island',
    waves: [1],
    role: 'teach',
    name: 'Point-blank',
    callout: 'Drones off the island',
    premise: 'The island\'s west silo sends a few drones at the ship passing it.',
    decision: 'The first look at the island: its silo is right beside the lane, so its drones arrive almost at once.',
    counters: 'Tap the drones as they leave the island; they have the shortest flight on the map.',
    succeeds: 'Nothing is sunk on wave 1; the drones are shot down beside the island.',
    notes: {
      sites: 'The west silo on the island (540, 362).',
      target: 'The ship nearest the silo: the one alongside the island (the middle third), on either lane.',
      usesMap: 'Shows the map\'s problem on wave 1: the island sits between the lanes, closer than any shore on chapter 1\'s maps.',
    },
    beats: [{ at: 0.3, kind: 'drone', count: 3, gap: 0.35, from: base(0), aim: 'near' }],
    replaces: { drones: 3 },
  },
  {
    id: 'island-far-shore',
    map: 'island',
    waves: [2],
    role: 'teach',
    name: 'From the far shore',
    callout: 'A swarm from the far shore',
    premise: 'The far shore\'s middle silo sends a swarm down at the ships in the north lane, and the island\'s east silo follows with a few drones of its own.',
    decision: 'The long warning and the short on one map: the far shore\'s swarm crosses open water; the island\'s comes at once.',
    counters: 'The island\'s drones first (they arrive first), then the far shore\'s swarm while it crosses the water.',
    succeeds: 'The swarm is cleared before it reaches the lane in most runs; no ship lost on wave 2.',
    notes: {
      sites: 'The middle silo on the far (north) shore (800, 62), then the east silo on the island (1060, 362).',
      target: 'The ship nearest each silo: from the far shore, a ship on the north lane when one is out; from the island, the ship alongside it.',
      usesMap: 'The two lanes and their two threats (the north lane is the far shore\'s, the island fires on both), in a wave that gives up its shells so the Attack Helicopter\'s debut is it and drones (rule m-enemy).',
    },
    beats: [
      { at: 0.3, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'near' },
      { at: 0.3, plus: 3, kind: 'drone', count: 3, gap: 0.35, from: base(1), aim: 'near' },
    ],
    replaces: { drones: 8, ballistic: 2 },
  },
  // Waves 3-5 (log v32, the player's round 8: "each new enemy should have
  // its own debut"): each is a new enemy's debut wave, the Torpedo Sub's,
  // the Armored Drone's and the Scavenger Drone's in turn (the wave
  // planner's order, as wave 2 is the Attack Helicopter's). Rule m-enemy:
  // alone or with drones only. So each stands in for every shell and
  // missile the wave would send (the subs' and trucks' too) and its jet
  // and bomber (`replaces.extras`), and sends swarms in their place: the
  // new enemy is the one new thing on the water. The island's shells and
  // the periscopes between the lanes now come first on wave 6.
  {
    id: 'island-quiet-water',
    map: 'island',
    waves: [3],
    role: 'teach',
    name: 'Swarms on both sides',
    callout: 'Swarms off the island',
    premise: 'The island\'s west silo sends a swarm at the ships halfway along, and its east silo another at the ship beside it; nothing else is fired from the water or the far shore this wave.',
    decision: 'The first stakes: two swarms from point-blank range a breath apart, with something new on the water.',
    counters: 'The near swarm first, then the far one before it crosses.',
    succeeds: 'Both swarms are shot at beside the island in most runs; under half a ship lost.',
    notes: {
      sites: 'The west silo on the island (540, 362), then the east silo on the island (1060, 362).',
      target: 'The west swarm at the ship halfway along its lane (the middle third), the east swarm at the ship nearest it.',
      usesMap: 'Both of the island\'s silos onto the danger stretch, drones only: the Torpedo Sub\'s debut wave (rule m-enemy), in place of the wave\'s shells.',
    },
    beats: [
      { at: 0.35, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.35, plus: 3, kind: 'drone', count: 5, gap: 0.35, from: base(1), aim: 'near' },
    ],
    replaces: { drones: 4, ballistic: 4 },
  },
  {
    id: 'island-two-lanes',
    map: 'island',
    waves: [4],
    role: 'teach',
    name: 'A swarm for each lane',
    callout: 'Two swarms, near and far',
    premise: 'The far shore\'s middle silo sends a swarm down at the north lane, and the island\'s east silo one at the ship beside it.',
    decision: 'Both lanes at once, drones only: the far shore\'s swarm has the water to cross, the island\'s none.',
    counters: 'The island\'s swarm first (it is quickest), then the far shore\'s.',
    succeeds: 'No more than a close call on either lane in most runs.',
    notes: {
      sites: 'The far shore\'s middle silo (800, 62), the island\'s east silo.',
      target: 'The ship nearest each silo: the north lane when one is out, and the ship beside the island.',
      usesMap: 'The two lanes and their two threats, drones only: the Armored Drone\'s debut wave (rule m-enemy), in place of the wave\'s shells, its missile and its jet.',
    },
    beats: [
      { at: 0.35, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'near' },
      { at: 0.35, plus: 2, kind: 'drone', count: 6, gap: 0.35, from: base(1), aim: 'near' },
    ],
    replaces: { drones: 4, ballistic: 5, guided: 1, extras: { strafer: 1 } },
  },
  {
    id: 'island-both-lanes',
    map: 'island',
    waves: [5],
    role: 'combine',
    name: 'Both lanes',
    callout: 'Three swarms',
    premise: 'The far shore\'s middle silo sends two swarms down at the north lane, a breath apart, and the island\'s west silo one at the ships halfway along.',
    decision: 'Three swarms over two lanes, two from far off and one from close: which first?',
    counters: 'The island\'s swarm first (it is quickest), then the north lane\'s while they cross the water.',
    succeeds: 'All three are shot at in most runs; losses fall alongside the island, not on the way out.',
    notes: {
      sites: 'The far shore\'s middle silo (two swarms), the island\'s west silo.',
      target: 'The far shore\'s first swarm at the ship nearest it (the north lane when one is out), its second at any ship; the island\'s at the ship halfway along its lane.',
      usesMap: 'The two lanes at once, drones only: the Scavenger Drone\'s debut wave (rule m-enemy), in place of the wave\'s shells, its bomber and its jet.',
    },
    beats: [
      { at: 0.3, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'near' },
      { at: 0.45, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.6, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
    ],
    replaces: { drones: 5, ballistic: 5, extras: { bomber: 1, strafer: 1 } },
  },
  {
    id: 'island-behind',
    map: 'island',
    waves: [6],
    role: 'combine',
    name: 'Front and behind',
    callout: 'The island, and a sub behind',
    premise: 'A periscope rises on your side of the south lane, behind the ships, while the island sends a swarm and a shell at them from the front and the far shore a second swarm.',
    decision: 'The ships alongside the island are fired on from both sides: the sub behind them, the island ahead.',
    counters: 'The sub\'s shells as they climb, then the island\'s shell, then the swarms.',
    succeeds: 'The salvo is shot at in most runs; a lost ship is alongside the island.',
    notes: {
      sites: 'A submarine at the south-west sub spot (300, 748), between the south lane and the carrier; the island\'s west silo (swarm) and east silo (shell); the far shore\'s middle silo (a second swarm).',
      target: 'The sub\'s shells at the ship halfway along its lane, the island\'s swarm and shell at the ship nearest each silo, the far shore\'s swarm at any ship.',
      usesMap: 'The danger stretch from both sides, the island ahead of the south lane and the water behind it, in place of the wave\'s first supersonic missile.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 2, gap: 0.75, from: sub(2), aim: 'mid' },
      { at: 0.45, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'near' },
      { at: 0.45, plus: 1, kind: 'ballistic', count: 1, from: base(1), aim: 'near' },
      { at: 0.65, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
    ],
    replaces: { drones: 7, ballistic: 5 },
  },
  {
    id: 'island-strafe',
    map: 'island',
    waves: [7],
    role: 'escalate',
    name: 'Down the south lane',
    callout: 'A jet and a swarm',
    premise: 'A strafer runs in from the west as the island\'s east silo opens on the ships beside it, a guided missile comes from the far shore, and a swarm follows from its middle silo.',
    decision: 'The jet sweeps the south lane; the island\'s swarm converges on the stretch alongside it.',
    counters: 'The jet as it comes in, the island\'s swarm before it crosses, the missile and the far swarm last (they fly furthest).',
    succeeds: 'The jet is shot down or its run is short in most runs; a close call alongside the island.',
    notes: {
      sites: 'A strafer from the west edge; the island\'s east silo (swarm); the far shore\'s east silo (missile) and middle silo (swarm).',
      target: 'The jet any ship on its line, the island\'s swarm at the ship nearest it, the rest at any ship.',
      usesMap: 'The south lane end to end, then both of the island\'s threats at once.',
    },
    beats: [
      { at: 0.4, kind: 'strafer', count: 1, from: { air: 1 } },
      { at: 0.4, plus: 1.5, kind: 'drone', count: 4, gap: 0.35, from: base(1), aim: 'near' },
      { at: 0.4, plus: 2.5, kind: 'guided', count: 1, from: base(4), aim: 'near' },
      { at: 0.7, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
    ],
    replaces: { drones: 9, ballistic: 3, guided: 2 },
  },
  {
    id: 'island-crossfire',
    map: 'island',
    waves: [8],
    role: 'escalate',
    name: 'Both silos on the island',
    callout: 'Crossfire off the island',
    premise: 'Both of the island\'s silos send a swarm, one after the other, at the ships alongside it, after a swarm from the far shore.',
    decision: 'Two swarms from point-blank range, a breath apart: no time to wait for either.',
    counters: 'Area fire over the island\'s water, or fast taps from the near swarm to the far one.',
    succeeds: 'A close call alongside the island in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The island\'s west and east silos (swarms), after the far shore\'s middle silo (a swarm early in the wave).',
      target: 'The west silo\'s swarm at the ship nearest it, alongside the island; the others at any ship.',
      usesMap: 'The danger stretch at its hottest, both of the island\'s silos at once, in place of the wave\'s cluster and supersonic missiles and most of its shells.',
    },
    beats: [
      { at: 0.5, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'near' },
      { at: 0.5, plus: 0.6, kind: 'drone', count: 3, gap: 0.35, from: base(1) },
      { at: 0.2, kind: 'drone', count: 3, gap: 0.35, from: base(3) },
    ],
    replaces: { drones: 11, ballistic: 6, extras: { cluster: 1, supersonic: 1 } },
  },
  {
    id: 'island-north-gap',
    map: 'island',
    waves: [9],
    role: 'escalate',
    name: 'The north gap',
    callout: 'The far shore opens up',
    premise: 'The far shore\'s middle silo sends a swarm down at the north lane and a guided missile follows, and the island sends a swarm to pull you back.',
    decision: 'The north lane is the shortcut; this is its price. Its ships are far from your carrier, and the island\'s swarm is close to it.',
    counters: 'The island\'s swarm first (it is quickest), then the north lane\'s swarm and missile.',
    succeeds: 'The north lane loses no more than a ship in most runs; the south lane\'s swarm is cleared.',
    notes: {
      sites: 'The far shore\'s middle silo (two swarms) and east silo (missile); the island\'s west silo (swarm).',
      target: 'The far shore\'s first swarm at the ship nearest it (the north lane when one is out); the rest at any ship.',
      usesMap: 'The fast north lane between the island and the far shore, fired on from both sides and furthest from the carrier, in place of the wave\'s cluster and heavy.',
    },
    beats: [
      { at: 0.45, kind: 'drone', count: 4, gap: 0.35, from: base(3), aim: 'near' },
      { at: 0.45, plus: 2, kind: 'guided', count: 1, from: base(4) },
      { at: 0.45, plus: 3, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.2, kind: 'drone', count: 3, gap: 0.35, from: base(3) },
    ],
    replaces: { drones: 8, ballistic: 6, guided: 2, extras: { cluster: 1, heavy: 1 } },
  },
  {
    id: 'island-run-past',
    map: 'island',
    waves: [10],
    role: 'climax',
    name: 'Run past the island',
    callout: 'Everything off the island',
    premise: 'Once the wave\'s own fire is spent, a short calm, then a swarm from the island, another from the far shore, a periscope off the east tip and a missile at the lead ship.',
    decision: 'Every launcher beside the lanes at once, and the ships about to deliver.',
    counters: 'The island\'s swarm first, then the sub\'s salvo, the far swarm, the lead ship\'s missile last.',
    succeeds: 'A close call on the lead ship in most runs; the climax is the hardest wave.',
    notes: {
      sites: 'The island\'s west silo (swarm), the far shore\'s middle silo (two swarms) and east silo (missile), a submarine at the east sub spot off the island\'s tip (1430, 380), after the wave\'s own fire.',
      target: 'The island\'s swarm at the ship beside it, the sub\'s shells at the ship halfway along its lane, the missile at the lead ship on the way out.',
      usesMap: 'The island and its water at once, in place of part of the wave\'s heavies, cluster and supersonic missiles; the climax may reach the safe stretch.',
    },
    beats: [
      { at: 1, plus: 2.5, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'near' },
      { at: 1, plus: 3.3, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
      { at: 1, plus: 4, kind: 'guided', count: 1, from: base(4), aim: 'lead' },
      { at: 1, plus: 5, kind: 'ballistic', count: 2, gap: 0.75, from: sub(1), aim: 'mid' },
      { at: 0.3, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
    ],
    // After the wave's own fire is spent (`at: 1`, as the Strait's climax),
    // so a calm falls before it without moving the wave's own raids.
    replaces: { drones: 11, ballistic: 8, guided: 2, extras: { supersonic: 1, heavy: 2, cluster: 1 } },
  },
];

// The Behemoth Run (`behemoth`, the 7th map). Once a wave a supertanker
// crawls along its own deep lane, right under the enemy's north shore, with
// the convoy's lane between it and the carrier. It soaks eight hits but
// counts as three ships, and heavies and guided missiles go for it. Its
// problem is the tanker: fire aimed at it (`aim: 'vip'`, new here: the
// supertanker while it sails) pulls the gun north while the convoy sails
// the open lane below, and the south-east headland fires on the convoy from
// behind. The tanker is the map's one mechanic (rule m-mechanic), the stake
// in waves 1-2, 4-10 and every boss round.
const BEHEMOTH_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'behemoth-first-tanker',
    map: 'behemoth',
    waves: [1],
    role: 'teach',
    name: 'The tanker sails',
    callout: 'Drones at the tanker',
    premise: 'The far shore\'s west silo sends a few drones at the supertanker as it sets out.',
    decision: 'The first look at the tanker: it is slow, it is big, and it sails right under the enemy shore.',
    counters: 'Tap the drones as they cross; the tanker takes a few hits, but each one counts.',
    succeeds: 'Nothing is sunk on wave 1; the drones are shot down over the deep lane.',
    notes: {
      sites: 'The west silo on the north shore (280, 95).',
      target: 'The supertanker (the lead ship when none is out).',
      usesMap: 'Shows the mechanic on wave 1: the tanker\'s lane is the one nearest the enemy.',
    },
    beats: [{ at: 0.35, kind: 'drone', count: 3, gap: 0.35, from: base(0), aim: 'vip' }],
    replaces: { drones: 3 },
  },
  {
    id: 'behemoth-tanker-shell',
    map: 'behemoth',
    waves: [2],
    role: 'teach',
    name: 'A shell for the tanker',
    callout: 'Shells at the tanker',
    premise: 'The west silo lobs a shell at the supertanker, and the east silo sends a swarm down at the convoy.',
    decision: 'The tanker or the convoy, for the first time: the shell is quick, the swarm has the water to cross.',
    counters: 'The shell as it climbs, then the swarm before it reaches the lane.',
    succeeds: 'The shell is shot down in most runs; no ship lost on wave 2.',
    notes: {
      sites: 'The north shore\'s west silo (shell) and east silo (1260, 95; swarm).',
      target: 'The shell at the supertanker, the swarm at the lead ship of the convoy.',
      usesMap: 'The two lanes\' two jobs: the deep lane takes the shore\'s heavy fire, the convoy\'s lane the swarms.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 1, from: base(0), aim: 'vip' },
      { at: 0.3, plus: 2, kind: 'drone', count: 4, gap: 0.35, from: base(2), aim: 'lead' },
    ],
    replaces: { drones: 5 },
  },
  {
    id: 'behemoth-headland',
    map: 'behemoth',
    waves: [3],
    role: 'teach',
    name: 'From the headland',
    callout: 'A shell from behind',
    premise: 'The enemy headland in the south-east lobs a shell at the convoy from behind, and the west silo sends a swarm at the tanker.',
    decision: 'The first stakes: fire from the south, behind the ships, and a swarm on the tanker to the north.',
    counters: 'The shell as it climbs (it has a short flight), then the swarm.',
    succeeds: 'A close call on the convoy\'s lead ship in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The silo on the south-east headland (1430, 810), then the north shore\'s west silo.',
      target: 'The shell at the lead ship (the way out east, past the carrier), the swarm at the supertanker.',
      usesMap: 'The headland is the only enemy land on your side of the lanes: the convoy is fired on from behind as it sails out east.',
    },
    beats: [
      { at: 0.4, kind: 'ballistic', count: 1, from: base(3), aim: 'lead' },
      { at: 0.4, plus: 1.5, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'vip' },
    ],
    replaces: { drones: 6 },
  },
  {
    id: 'behemoth-periscope',
    map: 'behemoth',
    waves: [4],
    role: 'teach',
    name: 'Periscope by the deep lane',
    callout: 'A sub by the tanker',
    premise: 'A periscope rises off the north shore, beside the tanker\'s lane, and fires two shells at it; the east silo sends a swarm at the convoy.',
    decision: 'The tanker is fired on from close; the convoy\'s swarm comes at the same moment.',
    counters: 'The shells as they climb, then the swarm.',
    succeeds: 'The salvo is shot at in most runs; the tanker comes home in most waves.',
    notes: {
      sites: 'A submarine at the north-east sub spot (1450, 228), between the shore and the deep lane, then the north shore\'s east silo.',
      target: 'The shells at the supertanker, the swarm at the lead ship.',
      usesMap: 'The water between the shore and the deep lane: a launcher with the tanker in point-blank reach.',
    },
    beats: [
      { at: 0.45, kind: 'ballistic', count: 2, gap: 0.75, from: sub(1), aim: 'vip' },
      { at: 0.45, plus: 1, kind: 'drone', count: 4, gap: 0.35, from: base(2), aim: 'lead' },
    ],
    replaces: { drones: 7 },
  },
  {
    id: 'behemoth-tanker-or-convoy',
    map: 'behemoth',
    waves: [5],
    role: 'combine',
    name: 'Tanker or convoy',
    callout: 'Missiles for tanker and convoy',
    premise: 'A guided missile from the middle silo at the supertanker, a swarm at the convoy, and a guided missile from the headland at the lead ship.',
    decision: 'One missile for the tanker, one for the convoy, and a swarm between: one gun, two lanes.',
    counters: 'The swarm while it crosses, the missiles in the order they will land.',
    succeeds: 'Both missiles are shot at in most runs; losses split between tanker hits and the convoy.',
    notes: {
      sites: 'The north shore\'s middle silo (760, 88; a guided missile), its east silo (swarm), the south-east headland (guided).',
      target: 'The middle silo\'s missile at the supertanker, the swarm and the headland\'s missile at the lead ship.',
      usesMap: 'The mechanic\'s decision: the tanker\'s worth three ships, and the convoy is everything else; in place of the wave\'s heavy (the first comes on wave 6).',
    },
    beats: [
      { at: 0.45, kind: 'guided', count: 1, from: base(1), aim: 'vip' },
      { at: 0.45, plus: 0.5, kind: 'drone', count: 5, gap: 0.35, from: base(2), aim: 'lead' },
      { at: 0.45, plus: 2, kind: 'guided', count: 1, from: base(3), aim: 'lead' },
    ],
    // Log v33: the map's first heavy waits for wave 6 (from wave 4 the
    // map's heavies go for the tanker, MAP_SIGNATURE; waves 1-5 stay light).
    replaces: { drones: 6, guided: 2, extras: { heavy: 1 } },
  },
  {
    id: 'behemoth-both-sides',
    map: 'behemoth',
    waves: [6],
    role: 'combine',
    name: 'Both sides of the convoy',
    callout: 'The headland and a sub',
    premise: 'A guided missile from the headland, a periscope on your side of the lane for two shells, a swarm from the west silo at the tanker, and another from the east silo.',
    decision: 'The convoy is fired on from the south twice over while the tanker takes a swarm to the north.',
    counters: 'The sub\'s shells as they climb, the missile while it crosses, the swarms before they reach the lanes.',
    succeeds: 'The salvo is shot at in most runs; a lost ship is on the way out, not on the way in.',
    notes: {
      sites: 'The south-east headland (guided), a submarine at the south-west sub spot (300, 735), the north shore\'s west and east silos (swarms).',
      target: 'The missile at any ship, the sub\'s shells at the ship halfway along its lane, the west swarm at the supertanker, the east swarm at any ship.',
      usesMap: 'The convoy\'s lane between the headland and the carrier\'s water and the tanker\'s under the shore, three directions at once, in place of the wave\'s cluster missiles and most of its shells.',
    },
    beats: [
      { at: 0.4, kind: 'guided', count: 1, from: base(3) },
      { at: 0.4, plus: 1, kind: 'ballistic', count: 2, gap: 0.75, from: sub(2), aim: 'mid' },
      { at: 0.4, plus: 2, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'vip' },
      { at: 0.7, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
    ],
    replaces: { drones: 5, ballistic: 6, guided: 1, extras: { cluster: 2 } },
  },
  {
    id: 'behemoth-strafe',
    map: 'behemoth',
    waves: [7],
    role: 'escalate',
    name: 'Strafing the deep lane',
    callout: 'A jet and a heavy at the tanker',
    premise: 'A strafer runs in from the east down the tanker\'s lane as a heavy cruise missile and a guided missile from the middle silo go for it, with swarms from the west and east silos.',
    decision: 'The jet and the heavy both go for the tanker, the swarms for the convoy: the boss rounds\' strike, in small.',
    counters: 'The jet as it comes in, then the heavy (it needs many hits) and the missile while they cross, the swarms last.',
    succeeds: 'The tanker comes home in most runs; a close call on the convoy.',
    notes: {
      sites: 'A strafer from the east edge; the north shore\'s middle silo (a heavy and a guided missile); its west and east silos (swarms).',
      target: 'The jet down the supertanker\'s lane, the heavy and the missile at the supertanker, the swarms at any ship.',
      usesMap: 'The map\'s signature (log v33): a strike on the tanker, a jet down the deep lane and a heavy from the shore, as the boss rounds send.',
    },
    beats: [
      { at: 0.4, kind: 'strafer', count: 1, from: { air: -1 }, aim: 'vip' },
      { at: 0.4, plus: 1.5, kind: 'heavy', count: 1, from: base(1), aim: 'vip' },
      { at: 0.4, plus: 2.5, kind: 'guided', count: 1, from: base(1), aim: 'vip' },
      { at: 0.4, plus: 2.5, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
      { at: 0.15, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 7, ballistic: 6, guided: 2 },
  },
  {
    id: 'behemoth-wolves',
    map: 'behemoth',
    waves: [8],
    role: 'escalate',
    name: 'A sub by the deep lane',
    callout: 'A periscope by the tanker',
    premise: 'A periscope rises off the west end of the north shore and fires at the supertanker, with swarms from the west and east silos.',
    decision: 'Two shells at the tanker from close range, and swarms at the same time.',
    counters: 'The shells as they climb, then the swarms.',
    succeeds: 'The tanker takes no more than one hit in most runs.',
    notes: {
      sites: 'A submarine at the north-west sub spot (160, 228), then the north shore\'s west and east silos (swarms).',
      target: 'The shells at the supertanker, the swarms at any ship.',
      usesMap: 'The water between the north shore and the deep lane, in place of the wave\'s cluster missile, most of its shells and its mothership (so the first mothership comes on wave 9).',
    },
    beats: [
      { at: 0.5, kind: 'ballistic', count: 2, gap: 0.75, from: sub(0), aim: 'vip' },
      { at: 0.5, plus: 2.5, kind: 'drone', count: 5, gap: 0.35, from: base(2) },
      { at: 0.2, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 6, ballistic: 8, extras: { cluster: 1, mothership: 1 } },
  },
  {
    id: 'behemoth-heavies',
    map: 'behemoth',
    waves: [9],
    role: 'escalate',
    name: 'A heavy for the tanker',
    callout: 'A heavy for the tanker',
    premise: 'A heavy cruise missile from the middle silo at the supertanker, and swarms from the east and west silos while it flies.',
    decision: 'The heavy takes half the tanker in one hit; the swarms go for the convoy. Where do the first taps go?',
    counters: 'Start on the heavy as it leaves (it needs several hits), take the swarms between.',
    succeeds: 'The heavy is shot down in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The north shore\'s middle silo (760, 88; the heavy), its east and west silos (swarms); from log v101 a submarine by your own shore in the west (300, 735; shells).',
      target: 'The heavy at the supertanker, the swarms at any ship.',
      usesMap: 'The tanker is worth three ships and two heavies sink it, so this heavy stands in for the wave\'s own two (and a cluster) and comes straight at it.',
    },
    beats: [
      { at: 0.45, kind: 'heavy', count: 1, from: base(1), aim: 'vip' },
      { at: 0.45, plus: 1.5, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
      { at: 0.45, plus: 4, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 5, ballistic: 7, guided: 1, extras: { heavy: 2, cluster: 1 } },
  },
  {
    id: 'behemoth-last-run',
    map: 'behemoth',
    waves: [10],
    role: 'climax',
    name: 'The last run',
    callout: 'Everything at the tanker',
    premise: 'Once the wave\'s own fire is spent, a short calm, then a missile and a swarm at the supertanker, a swarm at the convoy, missiles from the headland and a periscope behind the convoy.',
    decision: 'The tanker and the convoy at once, from the north, the south and the water.',
    counters: 'The tanker\'s missile first, then the swarms, the sub\'s shells as they climb, the headland\'s missiles last.',
    succeeds: 'A close call on the tanker or the lead ship in most runs; the climax is the hardest wave.',
    notes: {
      sites: 'The north shore\'s middle silo (guided), its west silo (swarms) and east silo (swarm), the south-east headland (guided), a submarine at the south sub spot (960, 735), after the wave\'s own fire.',
      target: 'The supertanker for the middle silo\'s missile and the west swarm; the lead ship for the headland\'s missiles; the ship halfway along for the sub.',
      usesMap: 'The mechanic and both lanes, in place of a heavy and two cluster missiles; the climax may reach the safe stretch.',
    },
    beats: [
      { at: 1, plus: 2, kind: 'guided', count: 1, from: base(1), aim: 'vip' },
      { at: 1, plus: 2.5, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'vip' },
      { at: 1, plus: 3.3, kind: 'drone', count: 5, gap: 0.35, from: base(2) },
      { at: 1, plus: 4, kind: 'guided', count: 2, gap: 0.8, from: base(3), aim: 'lead' },
      { at: 1, plus: 5, kind: 'ballistic', count: 2, gap: 0.75, from: sub(3), aim: 'mid' },
      { at: 0.3, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 8, ballistic: 10, guided: 3, extras: { heavy: 1, cluster: 2 } },
  },
];

// The Needle of Bosk (`needle`, the 8th map). Open sea in the west funnels
// between two enemy headlands to a gap one hull wide: the convoy closes up
// into single file and queues, slowing, at the mouth (x 850-1000), then
// threads the Needle (x 1000-1240) right between the north headland's silo
// (base 3, 1120, 290) and the south headland's (base 4, 1130, 650), the
// south one on your side of the strait. Its problem is the queue: fire from
// the headlands is point-blank ('near' from a headland silo is the ship in
// or at the mouth of the Needle), and a cluster or a shell there catches
// ships bunched nose to tail. No mechanic of its own: the Needle is a shape
// (rule m-mechanic). The signature (MAP_SIGNATURE, log v35): from wave 4
// the wave's new enemies come as small walls of armored drones, the Shield
// Wall's own, which the boss rounds send as one block.
const NEEDLE_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'needle-the-mouth',
    map: 'needle',
    waves: [1],
    role: 'teach',
    name: 'At the mouth',
    callout: 'Drones off the headland',
    premise: 'The south headland\'s silo sends a few drones at the ship closing up at the mouth of the Needle.',
    decision: 'The first look at the Needle: the ships slow and bunch at the mouth, and the headland is right beside it.',
    counters: 'Tap the drones as they leave the headland; they have a short flight.',
    succeeds: 'Nothing is sunk on wave 1; the drones are shot down over the mouth.',
    notes: {
      sites: 'The silo on the south headland (1130, 650), enemy land on your side of the strait.',
      target: 'The ship nearest the silo: the one at the mouth or in the Needle (the middle third).',
      usesMap: 'Shows the map\'s problem on wave 1: the convoy queues where both headlands reach it.',
    },
    beats: [{ at: 0.35, kind: 'drone', count: 3, gap: 0.35, from: base(3), aim: 'near' }],
    replaces: { drones: 3 },
  },
  {
    id: 'needle-open-water',
    map: 'needle',
    waves: [2],
    role: 'teach',
    name: 'Across the open water',
    callout: 'A swarm over open water',
    premise: 'The west shore\'s silo sends a swarm across the open sea at the ships coming in, and the north headland lobs a shell at the mouth.',
    decision: 'The long warning and the short: the swarm crosses open water, the shell lands on the queue.',
    counters: 'The shell as it climbs, then the swarm while it crosses.',
    succeeds: 'The shell is shot down in most runs; no ship lost on wave 2.',
    notes: {
      sites: 'The west silo on the north shore (300, 92; swarm), then the north headland (1120, 290; shell).',
      target: 'The swarm at the ship least far along (the open water, the safe stretch), the shell at the ship nearest the headland.',
      usesMap: 'The map\'s two halves: open water with long warning, and the mouth under the headland.',
    },
    beats: [
      { at: 0.3, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.3, plus: 3, kind: 'ballistic', count: 1, from: base(2), aim: 'near' },
    ],
    replaces: { drones: 4, ballistic: 1 },
  },
  {
    id: 'needle-queue',
    map: 'needle',
    waves: [3],
    role: 'teach',
    name: 'The queue',
    callout: 'A cluster over the queue',
    premise: 'As the ships queue at the mouth, the north headland fires a cluster missile over them, and the south headland a swarm.',
    decision: 'The first stakes: the cluster splits over ships nose to tail. Stop it before it opens, or let it land among the queue.',
    counters: 'The cluster as it climbs, before it splits; then the swarm.',
    succeeds: 'A close call on the queue in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The north headland\'s silo (cluster), then the south headland\'s (swarm).',
      target: 'The ship nearest each silo: the queue at the mouth and the ship in the Needle.',
      usesMap: 'The blurb\'s promise ("one cluster can catch them all"): the map\'s first cluster, at the bunched queue, in place of the wave\'s own.',
    },
    beats: [
      { at: 0.45, kind: 'cluster', count: 1, from: base(2), aim: 'near' },
      { at: 0.45, plus: 1.5, kind: 'drone', count: 4, gap: 0.35, from: base(3), aim: 'near' },
    ],
    replaces: { drones: 4, ballistic: 1, extras: { cluster: 1 } },
  },
  {
    id: 'needle-periscope',
    map: 'needle',
    waves: [4],
    role: 'combine',
    name: 'Periscope in the open',
    callout: 'A sub in the open water',
    premise: 'A periscope rises in the open sea west of the funnel and fires at the ships coming in, while the south headland and the west silo send swarms.',
    decision: 'Front and back: shells at the ships still in open water, drones from the far end of the funnel.',
    counters: 'The shells as they climb, then the swarm.',
    succeeds: 'The salvo is shot at in most runs; no ship lost in most runs.',
    notes: {
      sites: 'A submarine at the north-west sub spot (200, 208), then the south headland\'s silo and the west silo on the north shore.',
      target: 'The shells at the ship least far along, the swarms at any ship.',
      usesMap: 'The open water is safe from the headlands, not from a sub: two ends of the convoy at once, in place of the wave\'s shells and its cluster.',
    },
    beats: [
      { at: 0.4, kind: 'ballistic', count: 2, gap: 0.75, from: sub(0), aim: 'rear' },
      { at: 0.4, plus: 2, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
      { at: 0.75, kind: 'drone', count: 6, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 5, ballistic: 5, extras: { cluster: 1 } },
  },
  {
    id: 'needle-both-headlands',
    map: 'needle',
    waves: [5],
    role: 'combine',
    name: 'Both headlands',
    callout: 'Both headlands at once',
    premise: 'A shell from the north headland and swarms from the south headland at the mouth, a guided missile from the west silo at the lead ship, and a swarm over the open water.',
    decision: 'Both sides of the Needle at once, and a missile at the lead ship that you see last.',
    counters: 'The shell as it climbs, the swarm before it reaches the queue, then the missile.',
    succeeds: 'The shell is stopped in most runs; losses at the mouth, not in the open water.',
    notes: {
      sites: 'The north headland\'s silo (a shell), the south headland\'s (swarms), the west silo on the north shore (guided, then a swarm).',
      target: 'The shell and two of the south headland\'s swarms at the ship nearest each headland (the mouth and the Needle), the missile at the lead ship, the west swarm at the ship least far along, the first south swarm at any ship.',
      usesMap: 'The two headlands that make the Needle, both firing into it, in place of the wave\'s clusters and shells.',
    },
    beats: [
      { at: 0.45, kind: 'ballistic', count: 1, from: base(2), aim: 'near' },
      { at: 0.45, plus: 1, kind: 'drone', count: 4, gap: 0.35, from: base(3), aim: 'near' },
      { at: 0.45, plus: 2.5, kind: 'guided', count: 1, from: base(0), aim: 'lead' },
      { at: 0.7, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.2, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
      { at: 0.85, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'near' },
    ],
    replaces: { drones: 6, ballistic: 5, guided: 1, extras: { cluster: 2 } },
  },
  {
    id: 'needle-way-out',
    map: 'needle',
    waves: [6],
    role: 'combine',
    name: 'The way out',
    callout: 'Missiles at the lead ship',
    premise: 'A guided missile from the east silo at the ship coming out of the Needle, a periscope behind the convoy by your own shore, and swarms from the south headland and the west shore.',
    decision: 'Three places at once: the ship out of the Needle, the queue at the mouth, the ships still coming in.',
    counters: 'The sub\'s shells as they climb, the swarms, then the missile while it crosses.',
    succeeds: 'The lead ship gets out in most runs; a lost ship is in the queue, not in the open water.',
    notes: {
      sites: 'The east silo on the far shore (1490, 88; guided), a submarine at the south-west sub spot (300, 718), the south headland\'s silo and the west silo on the north shore (swarms).',
      target: 'The missile at the lead ship (the way out, past the Needle), the shells at the ship least far along, the first south swarm at the ship nearest the headland, the other swarms at any ship.',
      usesMap: 'The far end of the Needle and the near end of the open water, in place of the wave\'s shells, its clusters and its heavy.',
    },
    beats: [
      { at: 0.4, kind: 'ballistic', count: 2, gap: 0.75, from: sub(2), aim: 'rear' },
      { at: 0.4, plus: 1.5, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'near' },
      { at: 0.4, plus: 3, kind: 'guided', count: 1, from: base(4), aim: 'lead' },
      { at: 0.75, kind: 'drone', count: 7, gap: 0.35, from: base(0) },
      { at: 0.9, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
    ],
    replaces: { drones: 5, ballistic: 7, guided: 1, extras: { cluster: 2, heavy: 1 } },
  },
  {
    id: 'needle-strafe',
    map: 'needle',
    waves: [7],
    role: 'escalate',
    name: 'Down the column',
    callout: 'A jet down the column',
    premise: 'A strafer runs in from the west down the line of ships queueing for the Needle, as the north headland lobs a shell into the mouth and swarms come from the west shore and the south headland.',
    decision: 'A jet strafes the queue end to end: single file lines the ships up for its guns.',
    counters: 'The jet as it comes in, the shell as it climbs, the swarms last.',
    succeeds: 'The jet is shot down or passes with a hit or two; a close call at the mouth.',
    notes: {
      sites: 'A strafer from the west edge, the north headland\'s silo (a shell), the west silo on the north shore and the south headland\'s silo (swarms).',
      target: 'The jet along the lane (the densest band, the queue), the shell and the south swarm at the ship nearest each headland, the west swarm at any ship.',
      usesMap: 'Single file is the map\'s shape: a jet\'s line and the column are the same line, in place of the wave\'s clusters and shells.',
    },
    beats: [
      { at: 0.4, kind: 'strafer', count: 1, from: { air: 1 } },
      { at: 0.4, plus: 2, kind: 'ballistic', count: 1, from: base(2), aim: 'near' },
      { at: 0.2, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.65, kind: 'drone', count: 6, gap: 0.35, from: base(3), aim: 'near' },
      { at: 0.85, kind: 'drone', count: 7, gap: 0.35, from: base(0) },
      { at: 0.5, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 8, ballistic: 7, guided: 1, extras: { cluster: 2 } },
  },
  {
    id: 'needle-heavy',
    map: 'needle',
    waves: [8],
    role: 'escalate',
    name: 'A heavy at the mouth',
    callout: 'A heavy for the queue',
    premise: 'A heavy cruise missile from the south headland, and swarms from both ends while it flies.',
    decision: 'The heavy needs several taps and lands on ships nose to tail; the swarms come for the rest. Where do the first taps go?',
    counters: 'Start on the heavy as it leaves, take the swarms between.',
    succeeds: 'The heavy is shot down in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The south headland\'s silo (the heavy and swarms), the west silo on the north shore (swarms).',
      target: 'The heavy and the swarms at any ship, most of them in the queue by then.',
      usesMap: 'The south headland is on your side of the strait, so the heavy\'s flight is short, in place of the wave\'s own heavy, shells, jet, clusters and mothership (the first comes on wave 9).',
    },
    beats: [
      { at: 0.45, kind: 'heavy', count: 1, from: base(3) },
      { at: 0.45, plus: 1.5, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
      { at: 0.45, plus: 4, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.2, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.7, kind: 'drone', count: 7, gap: 0.35, from: base(3) },
      { at: 0.85, kind: 'drone', count: 6, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 5, ballistic: 9, guided: 1, extras: { heavy: 1, mothership: 1, cluster: 3, strafer: 1 } },
  },
  {
    id: 'needle-crossfire',
    map: 'needle',
    waves: [9],
    role: 'escalate',
    name: 'Crossfire in the Needle',
    callout: 'Fire into the Needle',
    premise: 'A shell from the north headland straight down into the Needle, a periscope east of the gap at the ships coming out, and swarms from both ends.',
    decision: 'The Needle from above and the way out beyond it: the ships in the gap can\'t turn aside.',
    counters: 'The shell as it climbs, the swarm, then the sub\'s salvo.',
    succeeds: 'A close call in the Needle in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The north headland\'s silo (a shell), the south headland\'s (swarms), a submarine at the east sub spot (1500, 252), the west silo on the north shore (swarms).',
      target: 'The shell at the ship nearest the headland (in the Needle), the sub\'s shells at the lead ship, the swarms at any ship.',
      usesMap: 'The gap one hull wide, fired into from above, then the water past it, in place of the wave\'s shells, its clusters, a heavy and a jet.',
    },
    beats: [
      { at: 0.45, kind: 'ballistic', count: 1, from: base(2), aim: 'near' },
      { at: 0.45, plus: 1.5, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
      { at: 0.45, plus: 3.5, kind: 'ballistic', count: 2, gap: 0.75, from: sub(1), aim: 'lead' },
      { at: 0.2, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.75, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.6, kind: 'drone', count: 6, gap: 0.35, from: base(3) },
      { at: 0.35, kind: 'drone', count: 7, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 8, ballistic: 9, guided: 2, extras: { cluster: 3, heavy: 1, strafer: 1 } },
  },
  {
    id: 'needle-run',
    map: 'needle',
    waves: [10],
    role: 'climax',
    name: 'Run the Needle',
    callout: 'Everything at the Needle',
    premise: 'Once the wave\'s own fire is spent, a cluster from the north headland over the queue, a swarm from the south headland and a missile from the east silo at the lead ship; swarms from both ends all wave, one of them at the queue.',
    decision: 'The whole strait at once: the queue under both headlands, the lead ship on its way out, the swarms over the open water.',
    counters: 'The cluster before it splits, the swarms, the missile last.',
    succeeds: 'A close call at the mouth or on the lead ship in most runs; the climax is the hardest wave.',
    notes: {
      sites: 'The north headland\'s silo (cluster), the south headland\'s (swarms), the west silo on the north shore (swarms), the east silo (guided), the climax after the wave\'s own fire.',
      target: 'The cluster and one south swarm at the ship nearest each headland (the queue at the mouth), the missile at the lead ship, the other swarms at any ship.',
      usesMap: 'The map\'s problem and both ends of the strait, in place of most of the wave\'s shells and missiles, its heavies, clusters, a jet and a bomber; the climax may reach the safe stretch.',
    },
    beats: [
      { at: 1, plus: 2, kind: 'cluster', count: 1, from: base(2), aim: 'near' },
      { at: 1, plus: 3, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
      { at: 1, plus: 4, kind: 'guided', count: 1, from: base(4), aim: 'lead' },
      { at: 0.3, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.55, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.75, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'near' },
      { at: 0.15, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
      { at: 0.45, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.9, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
    ],
    replaces: { drones: 8, ballistic: 10, guided: 7, extras: { heavy: 2, cluster: 3, strafer: 1, bomber: 1 } },
  },
];

/** The Archipelago (docs/design/v3-ch2-archipelago.md): one lane under a
 *  chain of three enemy islets, with the far shore behind them and open
 *  water at the convoy's back. The bases, counted from 0 here (from 1 on
 *  the pause screen): 0 the west islet (330, 330: drones, motherships,
 *  clusters), 1 the middle islet (800, 315: drones, guided, heavies), 2 the
 *  east islet (1270, 330: drones, guided, supersonic), 3 the north-west
 *  shore (560, 75: shells, heavies, motherships), 4 the north-east shore
 *  (1050, 75: shells, supersonic, clusters). Sub spots: 0 the west gap
 *  (565, 335), 1 the east gap (1035, 335), 2 off the west end (120, 335), 3
 *  off the east end (1500, 335), 4 by your own shore in the west (500,
 *  742), 5 by your own shore in the east (1490, 742). The carrier sits at
 *  (950, 730), so the west end, where the ships come in, is the long reach. */
const ARCHIPELAGO_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'archipelago-west-islet',
    map: 'archipelago',
    waves: [1],
    role: 'teach',
    name: 'Off the west islet',
    callout: 'Drones off the islet',
    premise: 'The west islet sends a few drones at the ships just coming in, at the far end of the strait from your carrier.',
    decision: 'The first look at the long reach: the ships come in at the west end, and your shots take longest to get there.',
    counters: 'Tap the drones early; they have a short way to go.',
    succeeds: 'Nothing is sunk on wave 1; the drones are shot down over the west end.',
    notes: {
      sites: 'The silo on the west islet (330, 330).',
      target: 'The ship least far along: the west end of the lane (the early third).',
      usesMap: 'Shows the map\'s problem on wave 1: an islet close to the lane, at the end furthest from the carrier.',
    },
    beats: [{ at: 0.35, kind: 'drone', count: 3, gap: 0.35, from: base(0), aim: 'rear' }],
    replaces: { drones: 3 },
  },
  {
    id: 'archipelago-gap',
    map: 'archipelago',
    waves: [2],
    role: 'teach',
    name: 'Through the gap',
    callout: 'A periscope between the islets',
    premise: 'A periscope rises in the gap between the west and middle islets and lobs shells at the ships coming in; then the middle islet sends a swarm.',
    decision: 'Fire from between the islets, not only from them: the gaps are launch points too.',
    counters: 'The shells as they climb, then the swarm.',
    succeeds: 'The shells are shot at in most runs; no ship lost on wave 2.',
    notes: {
      sites: 'A submarine in the west gap (565, 335), then the middle islet\'s silo (800, 315).',
      target: 'The shells at the ship least far along (the west end), the swarm at the ship nearest the middle islet.',
      usesMap: 'The gaps between the islets: a sub surfaces where there is no silo, in place of the wave\'s two shells.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 2, gap: 0.75, from: sub(0), aim: 'rear' },
      { at: 0.3, plus: 3, kind: 'drone', count: 4, gap: 0.35, from: base(1), aim: 'near' },
    ],
    replaces: { drones: 4, ballistic: 2 },
  },
  {
    id: 'archipelago-front-back',
    map: 'archipelago',
    waves: [3],
    role: 'teach',
    name: 'Islet and periscope',
    callout: 'Drones ahead, shells behind',
    premise: 'The west islet sends a swarm at the ships coming in, and a periscope rises behind them by your own shore.',
    decision: 'The first stakes: the same ships, fired on from the islet in front and the water behind.',
    counters: 'The swarm as it leaves the islet, then the shells.',
    succeeds: 'A close call at the west end in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The west islet\'s silo (swarm), then a submarine by your own shore in the west (500, 742; shells).',
      target: 'Both at the ship least far along: the west end.',
      usesMap: 'Two directions at once at the long reach: the islets north of the lane and open water south of it, in place of the wave\'s shells.',
    },
    beats: [
      { at: 0.4, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.4, plus: 2, kind: 'ballistic', count: 2, gap: 0.75, from: sub(4), aim: 'rear' },
    ],
    replaces: { drones: 1, ballistic: 4 },
  },
  {
    id: 'archipelago-islet-chain',
    map: 'archipelago',
    waves: [4],
    role: 'combine',
    name: 'Islet by islet',
    callout: 'Swarms down the chain',
    premise: 'Each islet in turn, west to east, sends a swarm at the convoy, and a shell comes over from the far shore at the ships coming in.',
    decision: 'Three launch points one after another down the chain: each swarm comes from a new place.',
    counters: 'Each swarm as it leaves its islet; the shell as it climbs.',
    succeeds: 'The swarms are shot down in most runs; no ship lost in most runs.',
    notes: {
      sites: 'The west, middle and east islets\' silos in turn, then the north-west shore silo (560, 75; a shell).',
      target: 'The swarms at any ship, the shell at the ship least far along.',
      usesMap: 'The chain itself: every islet is a silo close to the lane, in place of the wave\'s shells.',
    },
    beats: [
      { at: 0.25, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.25, plus: 2.5, kind: 'drone', count: 4, gap: 0.35, from: base(1) },
      { at: 0.25, plus: 5, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
      { at: 0.6, kind: 'ballistic', count: 1, from: base(3), aim: 'rear' },
    ],
    replaces: { drones: 2, ballistic: 6 },
  },
  {
    id: 'archipelago-both-ends',
    map: 'archipelago',
    waves: [5],
    role: 'combine',
    name: 'Both ends',
    callout: 'Both ends of the convoy',
    premise: 'A periscope off the west end fires at the last ships, a guided missile from the east islet goes for the lead ship, and the islets send swarms.',
    decision: 'The front and the back of the convoy at once, from either end of the strait.',
    counters: 'The shells as they climb, the missile while it crosses, the swarms between.',
    succeeds: 'The lead ship gets in and the salvo is shot at in most runs.',
    notes: {
      sites: 'A submarine off the west end (120, 335), the east islet\'s silo (1270, 330; guided), the middle and west islets (swarms).',
      target: 'The shells and the west swarm at the ship least far along, the missile at the lead ship, the middle swarm at any ship.',
      usesMap: 'The strait end to end: the long reach in the west, the short one in the east, in place of the wave\'s shells and guided missiles.',
    },
    beats: [
      { at: 0.35, kind: 'ballistic', count: 3, gap: 0.75, from: sub(2), aim: 'rear' },
      { at: 0.35, plus: 2, kind: 'guided', count: 1, from: base(2), aim: 'lead' },
      { at: 0.6, kind: 'drone', count: 5, gap: 0.35, from: base(1), aim: 'rear' },
      { at: 0.8, kind: 'drone', count: 6, gap: 0.35, from: base(0), aim: 'rear' },
    ],
    replaces: { drones: 0, ballistic: 6, guided: 2 },
  },
  {
    id: 'archipelago-behind',
    map: 'archipelago',
    waves: [6],
    role: 'combine',
    name: 'Behind the convoy',
    callout: 'Shells from behind',
    premise: 'A periscope by your own shore fires at the ships coming in while the west islet sends a swarm at them, a guided missile and drones come off the middle islet, and the east islet sends drones.',
    decision: 'North and south of the same ships: turn to the periscope behind, or to the swarm in front?',
    counters: 'The shells as they climb, the swarm before it reaches the lane, the missile while it crosses.',
    succeeds: 'A close call at the west end in most runs; the losses are in the west, not by the carrier.',
    notes: {
      sites: 'A submarine by your own shore in the west (500, 742), the west islet\'s silo (swarm), the middle islet\'s silo (guided), the east islet\'s silo (swarm).',
      target: 'The shells, the missile and the west swarm at the ship least far along or nearest its islet, the east swarm at any ship.',
      usesMap: 'Behind and in front of the long reach at once, in place of the wave\'s shells, guided missiles and the map\'s own mothership (the signature\'s two are the wave\'s).',
    },
    beats: [
      { at: 0.4, kind: 'ballistic', count: 2, gap: 0.75, from: sub(4), aim: 'rear' },
      { at: 0.4, plus: 1.5, kind: 'drone', count: 6, gap: 0.35, from: base(0), aim: 'near' },
      { at: 0.4, plus: 3, kind: 'guided', count: 1, from: base(1), aim: 'rear' },
      { at: 0.75, kind: 'drone', count: 5, gap: 0.35, from: base(2) },
      { at: 0.2, kind: 'drone', count: 5, gap: 0.35, from: base(1) },
    ],
    replaces: { drones: 0, ballistic: 8, guided: 1, extras: { mothership: 1 } },
  },
  {
    id: 'archipelago-strafe',
    map: 'archipelago',
    waves: [7],
    role: 'escalate',
    name: 'A jet from the west',
    callout: 'A jet from the west',
    premise: 'A strafer runs in from the west down the lane, a shell comes over the islets from the far shore, and the islets send swarms.',
    decision: 'A jet from the side the carrier is furthest from, while the islets keep firing.',
    counters: 'The jet as it comes in, the shell as it climbs, the swarms last.',
    succeeds: 'The jet is shot down or passes with a hit or two; a close call at the west end.',
    notes: {
      sites: 'A strafer from the west edge, the north-west shore silo (a shell), the west, east and middle islets (swarms); from log v101 a submarine in the east gap (shells) and the east islet\'s silo (guided).',
      target: 'The jet along the lane, the shell at the ship least far along, the west swarm at the ship nearest the islet, the others at any ship.',
      usesMap: 'A fourth direction, the west edge, down the long reach, in place of the wave\'s shells and one jet.',
    },
    beats: [
      { at: 0.4, kind: 'strafer', count: 1, from: { air: 1 } },
      { at: 0.4, plus: 2, kind: 'ballistic', count: 1, from: base(3), aim: 'rear' },
      { at: 0.2, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'near' },
      { at: 0.65, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
      { at: 0.85, kind: 'drone', count: 4, gap: 0.35, from: base(1) },
    ],
    replaces: { drones: 1, ballistic: 8, extras: { strafer: 1 } },
  },
  {
    id: 'archipelago-both-gaps',
    map: 'archipelago',
    waves: [8],
    role: 'escalate',
    name: 'Both gaps',
    callout: 'Periscopes in the gaps',
    premise: 'Periscopes rise in both gaps between the islets and fire at the ships passing, while the islets send swarms.',
    decision: 'Two subs at once, each in a gap no silo covers: which salvo first?',
    counters: 'The shells as they climb, a salvo at a time; the swarms between.',
    succeeds: 'Most shells are shot down; the wave hurts but does not end the run.',
    notes: {
      sites: 'Submarines in the west gap (565, 335) and the east gap (1035, 335), the silos on the west, middle and east islets (swarms).',
      target: 'The west gap\'s shells at the ship least far along, the east gap\'s at the ship nearest it, one swarm at the ship halfway along, the others at any ship.',
      usesMap: 'The gaps between the islets, both at once, in place of the wave\'s shells and a heavy.',
    },
    beats: [
      { at: 0.4, kind: 'ballistic', count: 2, gap: 0.75, from: sub(0), aim: 'rear' },
      { at: 0.4, plus: 2.5, kind: 'ballistic', count: 2, gap: 0.75, from: sub(1), aim: 'near' },
      { at: 0.2, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.65, kind: 'drone', count: 4, gap: 0.35, from: base(1) },
      { at: 0.85, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
      { at: 0.55, kind: 'drone', count: 4, gap: 0.35, from: base(2), aim: 'mid' },
    ],
    replaces: { drones: 4, ballistic: 10, extras: { heavy: 1 } },
  },
  {
    id: 'archipelago-cluster',
    map: 'archipelago',
    waves: [9],
    role: 'escalate',
    name: 'A cluster off the islet',
    callout: 'A cluster missile',
    premise: 'A cluster missile off the west islet, then a swarm off the middle islet; swarms from all three islets all wave.',
    decision: 'The cluster splits over the convoy if it gets there, while swarms come from every islet.',
    counters: 'The cluster as it climbs, before it splits; then the swarms.',
    succeeds: 'A close call at the west end in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The west islet\'s silo (a cluster, then a swarm), the middle islet\'s silo (swarms), the east islet\'s silo (a swarm); from log v101 a submarine in the east gap (shells) and the east islet\'s silo (guided).',
      target: 'The cluster at any ship, the last swarm at the ship halfway along, the others at any ship.',
      usesMap: 'The whole chain at once, its west end first, in place of the wave\'s shells, a cluster and a heavy.',
    },
    beats: [
      { at: 0.45, kind: 'cluster', count: 1, from: base(0) },
      { at: 0.45, plus: 1.5, kind: 'drone', count: 4, gap: 0.35, from: base(1) },
      { at: 0.2, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.75, kind: 'drone', count: 4, gap: 0.35, from: base(2) },
      { at: 0.9, kind: 'drone', count: 5, gap: 0.35, from: base(2), aim: 'mid' },
    ],
    replaces: { drones: 2, ballistic: 10, extras: { cluster: 1, heavy: 1 } },
  },
  {
    id: 'archipelago-run',
    map: 'archipelago',
    waves: [10],
    role: 'climax',
    name: 'Run the chain',
    callout: 'Every islet at once',
    premise: 'Once the wave\'s own fire is spent, a cluster off the west islet at the ships coming in, swarms from the islets and a missile from the east islet at the lead ship; swarms all wave.',
    decision: 'Every islet at once, and both ends of the convoy: the ships furthest from you first.',
    counters: 'The cluster before it splits over the west end, the swarms, the missile last.',
    succeeds: 'A close call at the west end or on the lead ship in most runs; the climax is the hardest wave.',
    notes: {
      sites: 'The west islet\'s silo (cluster, swarms), the middle and east islets\' silos (swarms, guided), the climax after the wave\'s own fire; from log v101 a submarine in the west gap (shells).',
      target: 'The cluster at the ship least far along, the missile at the lead ship, two swarms at the ship halfway along, the others at any ship.',
      usesMap: 'The map\'s problem from every side, in place of the wave\'s shells, most guided missiles, a heavy, a cluster, a supersonic and a jet; the climax may reach the safe stretch.',
    },
    beats: [
      { at: 1, plus: 2, kind: 'cluster', count: 1, from: base(0), aim: 'rear' },
      { at: 1, plus: 3, kind: 'drone', count: 5, gap: 0.35, from: base(1) },
      { at: 1, plus: 4, kind: 'guided', count: 1, from: base(2), aim: 'lead' },
      { at: 0.15, kind: 'drone', count: 3, gap: 0.35, from: base(0) },
      { at: 0.3, kind: 'drone', count: 3, gap: 0.35, from: base(2) },
      { at: 0.55, kind: 'drone', count: 3, gap: 0.35, from: base(1) },
      { at: 0.75, kind: 'drone', count: 3, gap: 0.35, from: base(0) },
      { at: 0.4, kind: 'drone', count: 4, gap: 0.35, from: base(2), aim: 'mid' },
      { at: 0.65, kind: 'drone', count: 4, gap: 0.35, from: base(1), aim: 'mid' },
    ],
    replaces: { drones: 4, ballistic: 12, guided: 4, extras: { heavy: 1, cluster: 1, supersonic: 1, strafer: 1 } },
  },
];

/** Saltgate Canal (log v38, docs/design/v3-ch2-saltgate.md): the canal's
 *  two locks. Ships wait in each chamber while it fills, still, under the
 *  silos over the locks: most of the encounters' fire goes at the ship held
 *  at the lock nearest the launcher (aim 'lock'). Bases: 0 the west shore
 *  (drones, shells), 1 the silo over the west lock (guided, clusters), 2
 *  over the lake (heavies, supersonic), 3 the east lock's silo (drones,
 *  clusters), 4 the east shore (shells, guided); subs 0 the west sea, 1 the
 *  east sea. */
const SALTGATE_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'saltgate-first-lock',
    map: 'saltgate',
    waves: [1],
    role: 'teach',
    name: 'At the first lock',
    callout: 'Drones at the lock',
    premise: 'The first ships stop in the west lock while it fills, and a few drones come off the west shore at them; later more drop off the east lock\'s silo at the ships held in the locks.',
    decision: 'The first look at the locks: a ship in a chamber cannot move, so the drones will reach it unless you get them first.',
    counters: 'Tap the drones as they cross the sea; the ship in the lock will still be there.',
    succeeds: 'Nothing is sunk on wave 1; the drones are shot down over the west sea or the lock.',
    notes: {
      sites: 'The west shore silo (220, 150), then the east lock\'s silo (1220, 240).',
      target: 'The ship held at the lock nearest each silo (in its chamber or at its shut gate): aim \'lock\'.',
      usesMap: 'Shows the map\'s mechanic on wave 1: ships wait in a lock\'s chamber while it fills, sitting still under the silos (log v42: a second swarm at the locks, so the first wave is not a quiet one).',
    },
    beats: [
      { at: 0.5, kind: 'drone', count: 3, gap: 0.35, from: base(0), aim: 'lock' },
      { at: 0.8, kind: 'drone', count: 4, gap: 0.35, from: base(3), aim: 'lock' },
    ],
    replaces: { drones: 7 },
  },
  {
    id: 'saltgate-chamber',
    map: 'saltgate',
    waves: [2],
    role: 'teach',
    name: 'Shells into the chamber',
    callout: 'A truck at the lock',
    premise: 'A shell comes over from the west shore at a ship waiting in the west lock, a rocket truck drives down to the bank beside it, then drones come off the east lock\'s silo.',
    decision: 'A shell never misses a ship that cannot move, and the truck will fire at the same lock once it is up: the shell, or the truck before it sets up?',
    counters: 'The shell as it climbs, the truck on its way down the road, then the drones.',
    succeeds: 'The truck is shot before it fires in most runs; no ship lost on wave 2.',
    notes: {
      sites: 'The west shore silo (220, 150; a shell), the pop-up road by the west lock\'s exit (690, down to the bank; a truck), then the east lock\'s silo (1220, 240; drones).',
      target: 'The shell and the truck\'s two salvos at the ship held at the lock nearest them (the west lock), the drones at any ship.',
      usesMap: 'A ship in a chamber is a still target: a shell lands where it was aimed, and a truck on the bank beside it fires point-blank (log v42: the first look at the trucks that come to the locks from wave 4), in place of the wave\'s two shells and a swarm.',
    },
    beats: [
      { at: 0.35, kind: 'ballistic', count: 1, from: base(0), aim: 'lock' },
      { at: 0.2, kind: 'rocketTruck', count: 1, from: road(0), aim: 'lock', salvos: 2, drive: 1.8 },
      { at: 0.35, plus: 4, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
    ],
    replaces: { drones: 7, ballistic: 2 },
  },
  {
    id: 'saltgate-both-locks',
    map: 'saltgate',
    waves: [3],
    role: 'teach',
    name: 'Both locks',
    callout: 'Both locks at once',
    premise: 'A guided missile drops off the silo over the west lock at the ship inside, while drones come off the east lock\'s silo and the west shore; then a second missile from the east shore at the east lock.',
    decision: 'The first stakes: two locks, two silos right over them, and almost no warning from either.',
    counters: 'The missile the moment it lifts off; the drones as they leave.',
    succeeds: 'A close call at a lock in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The silo over the west lock (580, 240; guided), the east lock\'s silo (1220, 240; drones), the west shore silo (220, 150; drones).',
      target: 'The missile at the ship held at the west lock, under its silo; the swarms at any ship.',
      usesMap: 'The silo over a lock fires point-blank at ships that cannot move, in place of the wave\'s shells and guided missile.',
    },
    beats: [
      { at: 0.4, kind: 'guided', count: 1, from: base(1), aim: 'lock' },
      { at: 0.4, plus: 1.5, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
      { at: 0.75, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.6, kind: 'guided', count: 1, from: base(4), aim: 'lock' },
    ],
    replaces: { drones: 4, ballistic: 4, guided: 1 },
  },
  {
    id: 'saltgate-cluster',
    map: 'saltgate',
    waves: [4],
    role: 'combine',
    name: 'A cluster over the chamber',
    callout: 'A cluster missile',
    premise: 'A cluster missile lifts off over the west lock and splits above the ships waiting in it; swarms come off both shores, and the first truck drives down to a lock.',
    decision: 'The ships in a chamber sit side by side: one cluster that splits there finds several at once.',
    counters: 'The cluster as it climbs, before it splits; then the swarms.',
    succeeds: 'The cluster is shot down before it splits in most runs; no ship lost in most runs.',
    notes: {
      sites: 'The silo over the west lock (580, 240; a cluster), the west shore silo (220, 150) and the east lock\'s silo (1220, 240; swarms).',
      target: 'The cluster at the ship held at the west lock, the swarms at any ship.',
      usesMap: 'A chamber packs its ships together, so a cluster over it reaches several; in place of the wave\'s shells and its cluster (the signature\'s first truck comes with the wave, log v42).',
    },
    beats: [
      { at: 0.35, kind: 'cluster', count: 1, from: base(1), aim: 'lock' },
      { at: 0.2, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.65, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
    ],
    replaces: { drones: 2, ballistic: 5, extras: { cluster: 1 } },
  },
  {
    id: 'saltgate-two-gates',
    map: 'saltgate',
    waves: [5],
    role: 'combine',
    name: 'Two gates',
    callout: 'Both chambers at once',
    premise: 'A guided missile off the silo over the west lock at the ship inside and a swarm off the east lock\'s silo, at the same moment, while a rocket truck drives down to the east lock; swarms off the west shore follow.',
    decision: 'Both ends of the canal at once: the missile at the west lock, or the swarm and the truck at the east one?',
    counters: 'The missile while it crosses, the truck before it raises its launcher, the swarm as it leaves, the west swarms last.',
    succeeds: 'One lock is saved first and the other takes a hit or a close call in most runs.',
    notes: {
      sites: 'The silo over the west lock (580, 240; guided), the east lock\'s silo (1220, 240; a swarm), the pop-up road by the east lock\'s exit (1330, down to the bank; a truck), the west shore silo (220, 150; two swarms).',
      target: 'The missile at the ship held at the west lock, the truck\'s salvos at the ship held at the east lock, the swarms at any ship.',
      usesMap: 'Both ends of the canal at once (rule g-split), in place of the wave\'s shells, guided missiles, its heavy, its cluster and a swarm (log v42: a truck at the east lock).',
    },
    beats: [
      { at: 0.4, kind: 'guided', count: 1, from: base(1), aim: 'lock' },
      { at: 0.4, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
      { at: 0.3, kind: 'rocketTruck', count: 1, from: road(1), aim: 'lock', salvos: 3, drive: 1.8 },
      { at: 0.75, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.6, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 6, ballistic: 5, guided: 2, extras: { heavy: 1, cluster: 1 } },
  },
  {
    id: 'saltgate-periscope',
    map: 'saltgate',
    waves: [6],
    role: 'combine',
    name: 'A periscope off the gate',
    callout: 'Shells from the sea',
    premise: 'A periscope rises in the east sea and lobs shells at the ships held at the east lock, while swarms come off the west shore and the east lock\'s silo.',
    decision: 'Shells from the sea at a lock full of still ships, while swarms come from both ends: the shells or the swarms?',
    counters: 'The shells as they climb, the swarms before they reach the canal.',
    succeeds: 'A close call at a lock in most runs; the losses are at the locks, not on the lake.',
    notes: {
      sites: 'A submarine in the east sea (1480, 610; shells), the west shore silo (220, 150; two swarms), the east lock\'s silo (1220, 240; a swarm).',
      target: 'The three shells at the ship held at the lock nearest the sub (the east lock), the swarms at any ship.',
      usesMap: 'The open sea beyond the east gate, behind the convoy, at the lock, in place of the wave\'s shells, guided missiles and its heavy.',
    },
    beats: [
      { at: 0.35, kind: 'ballistic', count: 3, gap: 0.75, from: sub(1), aim: 'lock' },
      { at: 0.35, plus: 1.5, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.6, kind: 'drone', count: 3, gap: 0.35, from: base(0) },
      { at: 0.75, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
    ],
    replaces: { drones: 2, ballistic: 6, guided: 2, extras: { heavy: 1 } },
  },
  {
    id: 'saltgate-strafe',
    map: 'saltgate',
    waves: [7],
    role: 'escalate',
    name: 'Down the canal',
    callout: 'A jet down the canal',
    premise: 'A strafer runs in from the west down the canal while the ships wait in the locks, and swarms come off the east lock\'s silo and the west shore.',
    decision: 'A jet along a line of ships that cannot get out of its way, while swarms come from both ends.',
    counters: 'The jet as it comes in, the swarms after.',
    succeeds: 'The jet is shot down or passes with a hit or two; a close call at a lock.',
    notes: {
      sites: 'A strafer from the west edge, the east lock\'s silo (two swarms) and the west shore silo (a swarm); from log v101 a submarine in the west sea (shells) and the east shore silo (guided).',
      target: 'The jet along the canal, the swarms at any ship.',
      usesMap: 'The canal is one straight line of held ships: a jet down it finds them all, in place of the wave\'s shells, a cluster and one jet (its cluster was the step to a cliff).',
    },
    beats: [
      { at: 0.4, kind: 'strafer', count: 1, from: { air: 1 } },
      { at: 0.2, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
      { at: 0.65, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.85, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
    ],
    replaces: { drones: 2, ballistic: 6, extras: { cluster: 1, strafer: 1 } },
  },
  {
    id: 'saltgate-both-chambers',
    map: 'saltgate',
    waves: [8],
    role: 'escalate',
    name: 'Both chambers',
    callout: 'Clusters over both locks',
    premise: 'A cluster lifts off over each lock, a few seconds apart, at the ships waiting inside; swarms come off both shores.',
    decision: 'Two clusters, a canal apart, each over a full chamber: which one first?',
    counters: 'Each cluster as it climbs, the nearest lock first; the swarms between.',
    succeeds: 'Most clusters are shot down before they split; the wave hurts but does not end the run.',
    notes: {
      sites: 'The silo over the west lock (580, 240) and the east lock\'s silo (1220, 240; a cluster each, then a swarm from the east one), the west shore silo (three swarms).',
      target: 'Each cluster at the ship held at the lock nearest its silo; one swarm at the ship halfway along, the rest at any ship.',
      usesMap: 'Both chambers, a canal apart (rule g-split), in place of the wave\'s shells, both its clusters, its heavy and one of its jets.',
    },
    beats: [
      { at: 0.4, kind: 'cluster', count: 1, from: base(1), aim: 'lock' },
      { at: 0.4, plus: 6, kind: 'cluster', count: 1, from: base(3), aim: 'lock' },
      { at: 0.2, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.65, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
      { at: 0.85, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.5, kind: 'drone', count: 3, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 3, ballistic: 8, extras: { cluster: 2, heavy: 1, strafer: 1 } },
  },
  {
    id: 'saltgate-gate-by-gate',
    map: 'saltgate',
    waves: [9],
    role: 'escalate',
    name: 'Gate by gate',
    callout: 'A missile and a periscope',
    premise: 'A guided missile drops off the silo over the west lock at the ship inside, a periscope in the west sea lobs shells at the ships coming in, and swarms come all wave.',
    decision: 'A missile with almost no warning at the lock, and a periscope behind the convoy: the chamber first, or the sub?',
    counters: 'The missile the moment it lifts off; the shells as they climb; the swarms between.',
    succeeds: 'A close call at a lock in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The silo over the west lock (580, 240; guided), a submarine in the west sea (200, 610; shells), the east lock\'s silo (three swarms) and the west shore silo (a swarm).',
      target: 'The missile at the ship held at the west lock, the three shells at the ships coming in (the west sea, the map\'s safe stretch, gets its one wave here), the last swarm at the ship halfway along, the others at any ship.',
      usesMap: 'The lock and the sea before it, short warning and behind, in place of the wave\'s shells, guided missiles, a cluster and a heavy.',
    },
    beats: [
      { at: 0.35, kind: 'guided', count: 1, from: base(1), aim: 'lock' },
      { at: 0.35, plus: 2.5, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
      { at: 0.55, kind: 'ballistic', count: 3, gap: 0.75, from: sub(0), aim: 'rear' },
      { at: 0.2, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
      { at: 0.7, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.9, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'mid' },
    ],
    replaces: { drones: 3, ballistic: 8, guided: 3, extras: { cluster: 1, heavy: 1 } },
  },
  {
    id: 'saltgate-climax',
    map: 'saltgate',
    waves: [10],
    role: 'climax',
    name: 'Through both locks',
    callout: 'Every lock at once',
    premise: 'Once the wave\'s own fire is spent, a cluster over each lock, a few seconds apart; swarms off both shores all wave.',
    decision: 'Both locks at once at the end, and the ships cannot move: the fullest chamber first.',
    counters: 'The clusters before they split, the swarms between.',
    succeeds: 'A close call at both locks in most runs; the climax is the hardest wave.',
    notes: {
      sites: 'The silo over the west lock and the east lock\'s silo (a cluster each, 4 s apart) after the wave\'s own fire; the west shore and east lock\'s silos (five swarms) all wave; from log v101 a submarine in the west sea and the west shore silo (shells), the east shore silo (guided).',
      target: 'Each cluster at the ship held at the lock nearest its silo, two swarms at the ship halfway along, the others at any ship.',
      usesMap: 'Both locks at the top of the climb, in place of the wave\'s shells, most guided missiles, a heavy, the clusters, a supersonic and a jet; the climax may reach the lake.',
    },
    beats: [
      { at: 1, plus: 2, kind: 'cluster', count: 1, from: base(1), aim: 'lock' },
      { at: 1, plus: 6, kind: 'cluster', count: 1, from: base(3), aim: 'lock' },
      { at: 0.15, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.35, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
      { at: 0.55, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.75, kind: 'drone', count: 4, gap: 0.35, from: base(3), aim: 'mid' },
      { at: 0.9, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 4, ballistic: 10, guided: 5, extras: { heavy: 1, cluster: 2, supersonic: 1, strafer: 1 } },
  },
];

/** Battery Point (log v45, docs/design/v3-ch3-battery.md): chapter 3's first
 *  map. Two allied shore guns on the headland (posts 0 at (1085, 652) and 1
 *  at (1210, 646), reach 330) fire on their own at anything over the east of
 *  the lane, where the ships deliver; a hit knocks one out for 12 s. The
 *  bases, counted from 0 here (from 1 on the pause screen), all on the far
 *  shore: 0 the west silo (260, 100: drones, guided, shells), 1 the
 *  west-middle silo (700, 95: drones, heavies, clusters), 2 the silo across
 *  from the guns (1100, 95: shells, supersonic, guided), 3 the east silo
 *  (1450, 100: drones, heavies, motherships). Sub spots: 0 off the far shore
 *  in the west (180, 240), 1 off the far shore in the east (1440, 240), 2
 *  behind the convoy by your own shore, mid-lane (800, 690), 3 behind the
 *  convoy under the headland (1450, 690). The carrier sits at (520, 702), in
 *  the west: the guns cover the east, the carrier the west, and the middle,
 *  between the two, is the furthest from both. Ships sail west to east. */
const BATTERY_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'battery-guns',
    map: 'battery',
    waves: [1],
    role: 'teach',
    name: 'The guns on the headland',
    callout: 'Drones at the lead ship',
    premise: 'The east silo sends a few drones at the lead ship as it sails under your two shore guns, and the guns open up on them.',
    decision: 'The first look at the map\'s help: two guns of your own on the headland shoot at anything over the east of the lane.',
    counters: 'Let the guns take the near ones; tap the rest.',
    succeeds: 'Nothing is sunk on wave 1; most drones fall under the guns.',
    notes: {
      sites: 'The east silo (1450, 100).',
      target: 'The lead ship: the east of the lane, under the guns\' reach.',
      usesMap: 'Shows the map\'s mechanic on wave 1: the shore guns fire on their own at what comes into their reach.',
    },
    beats: [{ at: 0.35, kind: 'drone', count: 4, gap: 0.35, from: base(3), aim: 'lead' }],
    replaces: { drones: 4 },
  },
  {
    id: 'battery-ranging',
    map: 'battery',
    waves: [2],
    role: 'teach',
    name: 'Ranging shots',
    callout: 'Shells at the guns',
    premise: 'The silo across from the headland lobs two shells at your shore guns; then a swarm comes off the west-middle silo at the ships in the middle.',
    decision: 'The enemy wants the guns silenced first: a shell on a gun knocks it out for a while.',
    counters: 'The shells as they climb, then the swarm.',
    succeeds: 'The shells are shot at in most runs; no ship lost on wave 2.',
    notes: {
      sites: 'The silo across from the guns (1100, 95; shells), then the west-middle silo (700, 95; a swarm).',
      target: 'The shells at the shore guns (aim post), the swarm at the ship halfway along.',
      usesMap: 'The guns as a target, in place of all of the wave\'s shells (a sub then carries drones, not a salvo).',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 2, gap: 0.75, from: base(2), aim: 'post' },
      { at: 0.3, plus: 3, kind: 'drone', count: 4, gap: 0.35, from: base(1), aim: 'mid' },
    ],
    replaces: { drones: 2, ballistic: 4 },
  },
  {
    id: 'battery-gap',
    map: 'battery',
    waves: [3],
    role: 'teach',
    name: 'Between the guns',
    callout: 'Shells on both',
    premise: 'Shells go for your shore guns and for the ships coming in from the west silo, then a swarm comes at the ships in the middle, between your carrier\'s reach and the guns\'.',
    decision: 'The first stakes: the guns, the ships coming in and the gap between your two covers, one after another.',
    counters: 'Each pair of shells as it climbs, then the swarm.',
    succeeds: 'A close call in the middle in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The silo across from the guns (shells), the west silo (260, 100; shells), the west-middle silo (swarm).',
      target: 'Two shells at the guns, two at the ship least far along, the swarm at the ship halfway along.',
      usesMap: 'The gap between the carrier\'s guns and the shore guns, in place of the wave\'s shells and its heavy (the first heavy comes on wave 4, at the guns).',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 2, gap: 0.75, from: base(2), aim: 'post' },
      { at: 0.55, kind: 'ballistic', count: 2, gap: 0.75, from: base(0), aim: 'rear' },
      { at: 0.75, kind: 'drone', count: 5, gap: 0.35, from: base(1), aim: 'mid' },
    ],
    replaces: { drones: 0, ballistic: 7, extras: { heavy: 1 } },
  },
  {
    id: 'battery-silence',
    map: 'battery',
    waves: [4],
    role: 'combine',
    name: 'Silence the guns',
    callout: 'A heavy for the guns',
    premise: 'A heavy cruise missile crawls from the west-middle silo towards your shore guns, and the silo across from them lobs shells at the guns as it comes; swarms come at the ships coming in and at the lead ship.',
    decision: 'Eight hits to keep the guns firing, or let them fall and cover the lead ship yourself.',
    counters: 'The heavy all the way in, the shells as they climb, the swarms between.',
    succeeds: 'The guns are hit in some runs, not all; no ship lost in most runs.',
    notes: {
      sites: 'The west-middle silo (a heavy), the silo across from the guns (shells), the west and east silos (swarms).',
      target: 'The heavy and the shells at the shore guns, the swarms at the ship least far along and at the lead ship under the guns.',
      usesMap: 'The signature\'s first wave: the guns are the target, in place of the wave\'s shells, a guided missile, its own heavy and its first cluster (the wave\'s own heavies go for the guns from now on too).',
    },
    beats: [
      { at: 0.25, kind: 'heavy', count: 1, from: base(1), aim: 'post' },
      { at: 0.25, plus: 4, kind: 'ballistic', count: 3, gap: 0.75, from: base(2), aim: 'post' },
      { at: 0.7, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'lead' },
      { at: 0.5, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'rear' },
    ],
    replaces: { drones: 0, ballistic: 9, guided: 1, extras: { heavy: 1 } },
  },
  {
    id: 'battery-under-headland',
    map: 'battery',
    waves: [5],
    role: 'combine',
    name: 'Under the headland',
    callout: 'A periscope by the guns',
    premise: 'A periscope rises under the headland, right beside your guns, and fires at them; at the same time the west silo sends a swarm at the ships coming in, and later the silo across from the guns tries again.',
    decision: 'Both ends at once: the guns in the east at point-blank range, the ships coming in in the west.',
    counters: 'The shells as they climb, the swarm before it reaches the lane.',
    succeeds: 'A close call at one end in most runs; the losses are in the west or the middle, not under the guns.',
    notes: {
      sites: 'A submarine under the headland (1450, 690), the west silo (260, 100; a swarm), the west-middle silo (a swarm), the silo across from the guns (shells).',
      target: 'The shells at the shore guns, the west swarm at the ship least far along, the other at the ship halfway along.',
      usesMap: 'The guns from behind, with no far shore to warn of it, and the far west end at once, in place of the wave\'s shells, a heavy, its first bomber, a cluster and a supersonic missile (the Siege Battery\'s debut wave keeps the rest light).',
    },
    beats: [
      { at: 0.35, kind: 'ballistic', count: 2, gap: 0.75, from: sub(3), aim: 'post' },
      { at: 0.35, plus: 1.5, kind: 'drone', count: 6, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.7, kind: 'ballistic', count: 2, gap: 0.75, from: base(2), aim: 'post' },
      { at: 0.15, kind: 'drone', count: 5, gap: 0.35, from: base(1), aim: 'mid' },
    ],
    replaces: { drones: 0, ballistic: 9, extras: { heavy: 1, bomber: 1, cluster: 1 } },
  },
  {
    id: 'battery-both-ends',
    map: 'battery',
    waves: [6],
    role: 'combine',
    name: 'Guns or ships',
    callout: 'The guns or the ships',
    premise: 'A heavy goes for the guns from the east silo while swarms come at them over the headland; the west silo lobs shells at the ships coming in, and a guided missile from across the headland goes for the lead ship.',
    decision: 'Three places at once: the guns, the ships coming in and the lead ship.',
    counters: 'The shells first (they are fastest), the missile, the heavy all the way in.',
    succeeds: 'A close call in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The east silo (1450, 100; a heavy and swarms), the west silo (shells, a swarm), the silo across from the guns (a guided missile, shells), the west-middle silo (a swarm).',
      target: 'The heavy, two swarms and two shells at the shore guns, the west shells at the ship least far along, the missile at the lead ship, a swarm at the ship halfway along, the last at any ship.',
      usesMap: 'The whole lane at once, the guns its east end, in place of the wave\'s shells, two guided missiles, a supersonic missile and its first mothership.',
    },
    beats: [
      { at: 0.2, kind: 'heavy', count: 1, from: base(3), aim: 'post' },
      { at: 0.4, kind: 'ballistic', count: 2, gap: 0.75, from: base(0), aim: 'rear' },
      { at: 0.4, plus: 2, kind: 'guided', count: 1, from: base(2), aim: 'lead' },
      { at: 0.6, kind: 'ballistic', count: 2, gap: 0.75, from: base(2), aim: 'post' },
      { at: 0.7, kind: 'drone', count: 5, gap: 0.35, from: base(1), aim: 'mid' },
      { at: 0.85, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
      { at: 0.1, kind: 'drone', count: 3, gap: 0.35, from: base(3), aim: 'post' },
      { at: 0.5, kind: 'drone', count: 3, gap: 0.35, from: base(0), aim: 'post' },
    ],
    replaces: { drones: 0, ballistic: 13, guided: 2, extras: { mothership: 1 } },
  },
  {
    id: 'battery-dark-jet',
    map: 'battery',
    waves: [7],
    role: 'escalate',
    name: 'A jet in the dark',
    callout: 'A jet with no warning',
    premise: 'A strafer runs in from the east down the lane with no warning, over the guns, while shells, missiles and a swarm come at the guns and swarms come off the silos at the convoy.',
    decision: 'A jet you only see as it comes in, while the guns are under fire: are they up to meet it?',
    counters: 'The jet as it comes in (the guns help), the shells as they climb, the swarms last.',
    succeeds: 'The jet is shot down or passes with a hit or two; a close call in most runs.',
    notes: {
      sites: 'A strafer from the east edge (dark, from wave 4), the silo across from the guns (shells), the west silo (a swarm, guided missiles), the west-middle and east silos (swarms).',
      target: 'The jet down the lane; the shells, the missiles and one swarm at the shore guns; the other swarms at the ship least far along, the ship halfway along and the lead ship.',
      usesMap: 'A jet through the guns\' reach while they are under fire, in place of the wave\'s shells, three guided missiles, a cluster and its own jet.',
    },
    beats: [
      { at: 0.4, kind: 'strafer', count: 1, from: { air: -1 } },
      { at: 0.4, plus: 1.5, kind: 'ballistic', count: 3, gap: 0.75, from: base(2), aim: 'post' },
      { at: 0.2, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.7, kind: 'drone', count: 5, gap: 0.35, from: base(1), aim: 'mid' },
      { at: 0.55, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'lead' },
      { at: 0.85, kind: 'guided', count: 2, gap: 1, from: base(0), aim: 'post' },
      { at: 0.1, kind: 'drone', count: 4, gap: 0.35, from: base(3), aim: 'post' },
    ],
    replaces: { drones: 0, ballistic: 13, guided: 3, extras: { strafer: 1, cluster: 1 } },
  },
  {
    id: 'battery-counter-battery',
    map: 'battery',
    waves: [8],
    role: 'escalate',
    name: 'Counter-battery',
    callout: 'Everything at the guns',
    premise: 'A periscope off the far shore and the silo across from the headland both fire at your guns, a heavy and two missiles follow them in, and a swarm comes at the guns too; swarms come at the convoy.',
    decision: 'The enemy goes all out for the guns: hold them, or let them fall and fight the east yourself.',
    counters: 'The shells as they climb, a salvo at a time; the heavy all the way in; the swarms between.',
    succeeds: 'The guns are down for part of the wave in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'A submarine off the far shore in the east (1440, 240), the silo across from the guns (shells), the west-middle silo (a heavy, a swarm), the west silo (guided missiles, a swarm), the east silo (swarms).',
      target: 'The shells, the heavy, the missiles and one swarm at the shore guns; the other swarms at the ship halfway along, the ship least far along and any ship.',
      usesMap: 'The guns as the stake of the whole wave, in place of the wave\'s shells, four guided missiles and a cluster.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 2, gap: 0.75, from: sub(1), aim: 'post' },
      { at: 0.3, plus: 2.5, kind: 'ballistic', count: 2, gap: 0.75, from: base(2), aim: 'post' },
      { at: 0.3, plus: 1, kind: 'heavy', count: 1, from: base(1), aim: 'post' },
      { at: 0.6, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.8, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
      { at: 0.15, kind: 'drone', count: 5, gap: 0.35, from: base(1), aim: 'rear' },
      { at: 0.5, kind: 'guided', count: 2, gap: 1, from: base(0), aim: 'post' },
      { at: 0.75, kind: 'drone', count: 4, gap: 0.35, from: base(3), aim: 'post' },
    ],
    replaces: { drones: 0, ballistic: 16, guided: 4, extras: { cluster: 1 } },
  },
  {
    id: 'battery-crossfire',
    map: 'battery',
    waves: [9],
    role: 'escalate',
    name: 'Crossfire',
    callout: 'Periscopes behind',
    premise: 'Periscopes rise behind the convoy by your own shore, one at the ships in the middle and one at the guns, while a cluster comes off the west-middle silo and missiles and a swarm go for the guns.',
    decision: 'Fire from behind the convoy as well as the far shore: which salvo first?',
    counters: 'The shells as they climb, the cluster before it splits, the swarms between.',
    succeeds: 'Most shells are shot down; the wave hurts but does not end the run.',
    notes: {
      sites: 'Submarines behind the convoy mid-lane (800, 690) and under the headland (1450, 690), the west-middle silo (a cluster, a swarm), the silo across from the guns (guided missiles), the west and east silos (swarms).',
      target: 'The mid-lane sub\'s shells at the ship nearest it; the headland sub\'s shells, the missiles and one swarm at the shore guns; the cluster at any ship; the other swarms at the ship halfway along and any ship.',
      usesMap: 'Both shores at once, in place of the wave\'s shells, four guided missiles and a cluster.',
    },
    beats: [
      { at: 0.35, kind: 'ballistic', count: 2, gap: 0.75, from: sub(2), aim: 'near' },
      { at: 0.35, plus: 2.5, kind: 'ballistic', count: 2, gap: 0.75, from: sub(3), aim: 'post' },
      { at: 0.55, kind: 'cluster', count: 1, from: base(1) },
      { at: 0.2, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.8, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'mid' },
      { at: 0.65, kind: 'drone', count: 5, gap: 0.35, from: base(1) },
      { at: 0.45, kind: 'guided', count: 2, gap: 1, from: base(2), aim: 'post' },
      { at: 0.1, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'post' },
    ],
    replaces: { drones: 0, ballistic: 16, guided: 4, extras: { cluster: 1 } },
  },
  {
    id: 'battery-last-light',
    map: 'battery',
    waves: [10],
    role: 'climax',
    name: 'Last light',
    callout: 'The guns and the convoy',
    premise: 'Once the wave\'s own fire is spent, a breath, then a heavy at the guns, shells and a swarm at them from across the headland, a cluster over the ships coming in and a swarm at the lead ship.',
    decision: 'Everything at once, the guns first: the map\'s question at its hardest.',
    counters: 'The shells and the cluster first, the heavy all the way in, the swarms last.',
    succeeds: 'A close call at both ends in most runs; the climax is the hardest wave, not a wall.',
    notes: {
      sites: 'The west-middle silo (a heavy, a cluster), the silo across from the guns (shells), the east silo (swarms), the west silo (a swarm), after the wave\'s own fire and a calm.',
      target: 'The heavy, the shells and both east swarms at the shore guns, the cluster at the ship least far along, the west swarm at the lead ship.',
      usesMap: 'The map\'s problem at its hardest, in place of the wave\'s shells, two guided missiles, a heavy and a cluster; the climax may reach the safe stretch.',
    },
    beats: [
      { at: 1, plus: 1, kind: 'heavy', count: 1, from: base(1), aim: 'post' },
      { at: 1, plus: 2, kind: 'ballistic', count: 3, gap: 0.75, from: base(2), aim: 'post' },
      { at: 1, plus: 3, kind: 'cluster', count: 1, from: base(1), aim: 'rear' },
      { at: 1, plus: 4, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'post' },
      { at: 1, plus: 5, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'lead' },
      { at: 0.3, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'post' },
    ],
    replaces: { drones: 0, ballistic: 20, guided: 2, extras: { heavy: 1, cluster: 1 } },
    calm: 6,
  },
];

/** Chapter 3's Sowers' Reach (log v48, docs/design/v3-ch3-sowers.md): the
 *  map's three mine chutes on the far shore drop mines that drift down
 *  across the lane on the current; a ship that touches one is sunk (three
 *  hits), and a ship cannot steer round one, only stop (Hold). Each mine is
 *  one easy shot, but the waves send them while the shells and missiles
 *  come, so every shot at a mine is one not at a missile. The east of the
 *  lane, where the ships deliver, is the danger: the east chute and the
 *  silos over it, and the enemy's bank in the south-east a short flight
 *  from the lane. Bases counted from 0 here: 0 the west silo (220, 100), 1
 *  the west-middle (650, 95), 2 the east-middle (1100, 95), 3 the east
 *  (1480, 100), 4 the south-east bank (1450, 805), 5-7 the chutes (west
 *  430, middle 880, east 1270). */
const SOWERS_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'sowers-current',
    map: 'sowers',
    waves: [1],
    role: 'teach',
    name: 'Mines on the current',
    callout: 'Drifting mines',
    premise: 'The east chute drops a string of mines that drift down across the lane in front of the lead ship, and a few drones come off the east-middle silo at it.',
    decision: 'The first look at the map\'s problem: a mine sinks a ship that sails into it, and one tap clears it.',
    counters: 'Tap each mine before the lead ship reaches it, then the drones.',
    succeeds: 'Nothing is sunk on wave 1; every mine is cleared or drifts past.',
    notes: {
      sites: 'The east chute (1270, 170; mines), the east-middle silo (1100, 95; drones).',
      target: 'The water the lead ship sails into in the east; the drones at the lead ship.',
      usesMap: 'Shows the map\'s mechanic on wave 1: mines drift down across the lane on the current, and the ships cannot steer round them.',
    },
    beats: [
      { at: 0.2, kind: 'mine', count: 3, gap: 0.63, from: base(7) },
      { at: 0.45, kind: 'drone', count: 3, gap: 0.35, from: base(0), aim: 'lead' },
    ],
    replaces: { drones: 6, extras: { mine: 2 } },
  },
  {
    id: 'sowers-gap',
    map: 'sowers',
    waves: [2],
    role: 'teach',
    name: 'Clear a gap',
    callout: 'Mines and shells',
    premise: 'The middle chute drops a curtain of mines across the lane under the carrier, then a small swarm comes off the west silo.',
    decision: 'Clear a gap in the curtain for the ships, or Hold them until it drifts past; then the swarm.',
    counters: 'The mines in the ships\' way first, then the drones.',
    succeeds: 'No ship lost on wave 2; the ships pass the curtain through a gap or after it.',
    notes: {
      sites: 'The middle chute (880, 172; mines), the west silo (220, 100; a swarm).',
      target: 'The middle of the lane, under the carrier; the swarm at any ship.',
      usesMap: 'The mines as a curtain the convoy must pass, in place of the wave\'s own mines and its shells (a swarm, easy to kill, where the shells were).',
    },
    beats: [
      { at: 0.25, kind: 'mine', count: 3, gap: 0.63, from: base(6) },
      { at: 0.7, kind: 'drone', count: 3, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 1, ballistic: 3, extras: { mine: 3 } },
  },
  {
    id: 'sowers-crossing',
    map: 'sowers',
    waves: [3],
    role: 'teach',
    name: 'While they cross',
    callout: 'Shells in the minefield',
    premise: 'Mines drift down from the east chute across the lead ship\'s water, and while they cross the east silo lobs shells at the lead ship and a swarm comes off the east-middle silo.',
    decision: 'The first stakes: the mines and the shells at once, in the east where the ships deliver.',
    counters: 'The shells as they climb, the mines in the lead ship\'s way, the swarm last.',
    succeeds: 'A close call in the east in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The east chute (mines), the east silo (shells), the east-middle silo (a swarm).',
      target: 'The lead ship and the water it sails into, in the east.',
      usesMap: 'The shot split: a mine and a shell in the same seconds, in place of the wave\'s own mines and most of its shells.',
    },
    beats: [
      { at: 0.3, kind: 'mine', count: 2, gap: 0.63, from: base(7) },
      { at: 0.3, plus: 7, kind: 'ballistic', count: 2, gap: 0.8, from: base(3), aim: 'lead' },
      { at: 0.6, kind: 'drone', count: 5, gap: 0.35, from: base(2), aim: 'lead' },
    ],
    replaces: { drones: 1, ballistic: 6, extras: { mine: 3 } },
  },
  {
    id: 'sowers-sown',
    map: 'sowers',
    waves: [4],
    role: 'combine',
    name: 'Sown ahead',
    callout: 'A bomber sowing mines',
    premise: 'A stealth bomber runs in from the east along the top of the lane and sows mines in the water just ahead of the ships; the west chute drops mines on the ships coming in, and swarms come off the west silo at the middle and off the east-middle silo at the lead ship; the east silo lobs a shell at the lead ship as the bomber comes.',
    decision: 'The bomber (six hits) before it sows, or the mines it sows, one by one?',
    counters: 'The bomber as it runs in, the mines in the ships\' way, the swarm.',
    succeeds: 'The bomber is shot down in some runs, its mines cleared in most; no ship lost in most runs.',
    notes: {
      sites: 'A stealth bomber from the east edge, along the up-current edge of the lane; the west chute (430, 170; mines), the west silo (220, 100) and the east-middle silo (1100, 95; swarms), the east silo (1480, 100; a shell).',
      target: 'The water just ahead of each ship the bomber passes; the ships coming in; the ship halfway along; the lead ship (a swarm, the shell).',
      usesMap: 'The signature\'s first wave: mines sown right in front of the ships, with the shortest warning on the map, in place of the wave\'s own mines and most of its shells.',
    },
    beats: [
      { at: 0.35, kind: 'stealthBomber', count: 1, from: { air: -1 } },
      { at: 0.15, kind: 'mine', count: 1, from: base(5) },
      { at: 0.6, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.85, kind: 'drone', count: 4, gap: 0.35, from: base(2), aim: 'lead' },
      { at: 0.35, plus: 5, kind: 'ballistic', count: 1, from: base(3), aim: 'lead' },
    ],
    replaces: { ballistic: 7, extras: { mine: 2 } },
  },
  {
    id: 'sowers-hold',
    map: 'sowers',
    waves: [5],
    role: 'combine',
    name: 'Hold or sail',
    callout: 'Mines ahead, shells overhead',
    premise: 'The middle chute drops a curtain of mines across the lane; shells from the west silo follow at the ship halfway along, where a held convoy sits, a guided missile comes off the west-middle silo at the lead ship, and swarms come off both drone silos.',
    decision: 'Hold the convoy for the curtain and sit under the shells, or clear a gap and sail on?',
    counters: 'A gap in the curtain, the shells as they climb, the missile before it reaches the lead ship.',
    succeeds: 'A close call in the middle or the east in most runs; the losses are not all at the curtain.',
    notes: {
      sites: 'The middle chute (mines), the west silo (shells, a swarm), the west-middle silo (650, 95; a guided missile), the east-middle silo (a swarm).',
      target: 'The middle of the lane (the curtain and the shells at the ship halfway along); the missile at the lead ship; the swarms at any ship.',
      usesMap: 'Hold\'s cost: the ships stopped for the mines sit still for the shells, in place of the wave\'s own mines, its shells, a guided missile and its cluster.',
    },
    beats: [
      { at: 0.3, kind: 'mine', count: 2, gap: 0.68, from: base(6) },
      { at: 0.3, plus: 8, kind: 'ballistic', count: 2, gap: 0.8, from: base(0), aim: 'mid' },
      { at: 0.55, kind: 'guided', count: 1, from: base(1), aim: 'lead' },
      { at: 0.75, kind: 'drone', count: 5, gap: 0.35, from: base(2) },
      { at: 0.1, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
    ],
    replaces: { ballistic: 7, guided: 1, extras: { mine: 3, cluster: 1 } },
  },
  {
    id: 'sowers-two-fields',
    map: 'sowers',
    waves: [6],
    role: 'combine',
    name: 'Two fields',
    callout: 'Mines at both ends',
    premise: 'The west and east chutes drop mines at once, over the ships coming in and the lead ship; swarms come off the east-middle silo at the lead ship and off the west silo at the ships coming in, and the east silo lobs a shell at the lead ship.',
    decision: 'Both ends of the lane at once: which field first?',
    counters: 'The east mines and the shell, then the west mines, the swarms between.',
    succeeds: 'A close call at one end in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The west and east chutes (mines), the east silo (a shell), the east-middle and west silos (swarms).',
      target: 'The ships coming in (west mines, a swarm) and the lead ship (east mines, the shell, two swarms).',
      usesMap: 'Both ends at once, in place of the wave\'s own mines, its cluster and most of its shells.',
    },
    beats: [
      { at: 0.3, kind: 'mine', count: 2, gap: 0.63, from: base(5) },
      { at: 0.3, kind: 'mine', count: 3, gap: 0.54, from: base(7) },
      { at: 0.3, plus: 6, kind: 'drone', count: 3, gap: 0.35, from: base(2), aim: 'lead' },
      { at: 0.5, kind: 'drone', count: 6, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.75, kind: 'ballistic', count: 1, from: base(3), aim: 'lead' },
      { at: 0.12, kind: 'drone', count: 5, gap: 0.35, from: base(2), aim: 'lead' },
    ],
    replaces: { ballistic: 11, extras: { mine: 5, cluster: 1 } },
  },
  {
    id: 'sowers-periscope',
    map: 'sowers',
    waves: [7],
    role: 'escalate',
    name: 'Periscope in the field',
    callout: 'A periscope by the mines',
    premise: 'A periscope rises off the far shore in the east and fires at the lead ship while mines from the east chute cross its water; a guided missile comes off the west-middle silo at the middle and swarms come off both drone silos.',
    decision: 'The salvo or the mines in the lead ship\'s way: there is time for one first.',
    counters: 'The shells as they climb, the mines in the lead ship\'s way, then the missile and the swarms.',
    succeeds: 'A close call in the east in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'A submarine off the far shore in the east (1500, 262), the east chute (mines), the west-middle silo (a guided missile), the west and east-middle silos (swarms).',
      target: 'The salvo and the mines at the lead ship; the missile at the ship halfway along; the swarms at any ship.',
      usesMap: 'Short warning in the danger stretch while the field crosses it, in place of the wave\'s own mines, its shells, a guided missile and its two clusters.',
    },
    beats: [
      { at: 0.3, kind: 'mine', count: 3, gap: 0.54, from: base(7) },
      { at: 0.3, plus: 6, kind: 'ballistic', count: 2, gap: 0.75, from: sub(1), aim: 'lead' },
      { at: 0.55, kind: 'guided', count: 1, from: base(1), aim: 'mid' },
      { at: 0.15, kind: 'drone', count: 8, gap: 0.35, from: base(2) },
      { at: 0.7, kind: 'drone', count: 6, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 3, ballistic: 10, guided: 1, extras: { mine: 3, cluster: 2 } },
  },
  {
    id: 'sowers-carpet',
    map: 'sowers',
    waves: [8],
    role: 'escalate',
    name: 'Carpet',
    callout: 'Bombers sowing',
    premise: 'Two stealth bombers sow mines ahead of the convoy, one from the west, then one from the east, while swarms come off both drone silos.',
    decision: 'Two bombers at once: shoot one down and clear the other\'s mines, or Hold and let them drift?',
    counters: 'A bomber as it runs in, the mines in the ships\' way, the swarms between.',
    succeeds: 'One bomber is shot down in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'A stealth bomber from the west edge, then one from the east edge, each along the up-current edge of the lane; the west and east-middle silos (swarms).',
      target: 'The water just ahead of each ship the bombers pass; a swarm at the lead ship, the others at any ship.',
      usesMap: 'The signature twice over, a preview of the boss, in place of the wave\'s own mines, its shells, a guided missile, a cluster and its own two stealth bombers.',
    },
    beats: [
      { at: 0.3, kind: 'stealthBomber', count: 1, from: { air: 1 } },
      { at: 0.3, plus: 10, kind: 'stealthBomber', count: 1, from: { air: -1 } },
      { at: 0.5, kind: 'drone', count: 5, gap: 0.35, from: base(2), aim: 'lead' },
      { at: 0.15, kind: 'drone', count: 7, gap: 0.35, from: base(0) },
      { at: 0.75, kind: 'drone', count: 6, gap: 0.35, from: base(2) },
    ],
    replaces: { ballistic: 14, guided: 1, extras: { mine: 3, stealthBomber: 2, cluster: 1 } },
  },
  {
    id: 'sowers-whole-reach',
    map: 'sowers',
    waves: [9],
    role: 'escalate',
    name: 'The whole reach',
    callout: 'Mines everywhere',
    premise: 'All three chutes drop mines at once across the whole lane, while a cluster off the east silo, a guided missile and swarms come at the middle.',
    decision: 'Mines across the whole lane and fire on top: where does the convoy need a gap most?',
    counters: 'The cluster before it splits, the mines in the ships\' way, the missile, the swarms.',
    succeeds: 'Most mines are cleared or passed; the wave hurts but does not end the run.',
    notes: {
      sites: 'The three chutes (mines), the east silo (1480, 100; a cluster), the west-middle silo (a guided missile), the west and east-middle silos (swarms).',
      target: 'The whole lane (the mines); the ship halfway along (the cluster, the missile, a swarm); any ship.',
      usesMap: 'The mechanic across the whole lane at once, in place of the wave\'s own mines, most of its shells, two guided missiles and a cluster.',
    },
    beats: [
      { at: 0.3, kind: 'mine', count: 2, gap: 0.54, from: base(5) },
      { at: 0.3, kind: 'mine', count: 2, gap: 0.54, from: base(6) },
      { at: 0.3, kind: 'mine', count: 2, gap: 0.54, from: base(7) },
      { at: 0.3, plus: 7, kind: 'cluster', count: 1, from: base(3), aim: 'mid' },
      { at: 0.55, kind: 'guided', count: 1, from: base(1), aim: 'mid' },
      { at: 0.15, kind: 'drone', count: 7, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.75, kind: 'drone', count: 8, gap: 0.35, from: base(2) },
    ],
    replaces: { ballistic: 15, guided: 2, extras: { mine: 6, cluster: 1 } },
  },
  {
    id: 'sowers-last-sowing',
    map: 'sowers',
    waves: [10],
    role: 'climax',
    name: 'The last sowing',
    callout: 'The field and the fire',
    premise: 'Once the wave\'s own fire is spent, a breath, then a stealth bomber sows mines ahead of the lead ship, the east chute drops more, a cluster and a shell come at the lead ship and swarms at the ships coming in and anywhere.',
    decision: 'Everything at once in the east: the map\'s question at its hardest.',
    counters: 'The bomber as it runs in, the cluster and the shell, then the mines in the lead ship\'s way.',
    succeeds: 'A close call in the east in most runs; the climax is the hardest wave, not a wall.',
    notes: {
      sites: 'A stealth bomber from the east edge, the east chute (mines), the east silo (a cluster, a shell), the west and east-middle silos (swarms), after the wave\'s own fire and a calm.',
      target: 'The water ahead of the lead ship; the cluster and the shell at the lead ship; a swarm at the ships coming in, the other at any ship.',
      usesMap: 'The map\'s problem at its hardest, in place of the wave\'s own mines, its shells, a cluster and two of its own stealth bombers; the climax may reach the safe stretch.',
    },
    beats: [
      { at: 1, plus: 1, kind: 'stealthBomber', count: 1, from: { air: -1 } },
      { at: 1, plus: 2, kind: 'mine', count: 3, gap: 0.49, from: base(7) },
      { at: 1, plus: 4, kind: 'cluster', count: 1, from: base(3), aim: 'lead' },
      { at: 1, plus: 6, kind: 'ballistic', count: 1, from: base(3), aim: 'lead' },
      { at: 1, plus: 5, kind: 'drone', count: 6, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 1, plus: 8, kind: 'drone', count: 6, gap: 0.35, from: base(2) },
    ],
    replaces: { ballistic: 16, extras: { mine: 3, cluster: 1, stealthBomber: 2 } },
    calm: 6,
  },
];

/** Chapter 3's Rig Field (log v49, docs/design/v3-ch3-rigs.md): four enemy
 *  oil rigs stand in the sea just above the lane, the shortest flights on
 *  the map, each a launcher of 40 hits; one brought down stays down, and
 *  what it would have fired moves to the far shore's silos (a long flight)
 *  or is lost. Every shot at a rig is one not at a missile, and from wave 4
 *  the enemy tows relief rigs in to stand where one fell (MAP_SIGNATURE:
 *  eight hits on the way in). The way in, the west, is the danger: the west
 *  rigs over the ships as they come in bunched. Bases counted from 0 here:
 *  0 the west rig (300, 298; drones, guided), 1 the west-middle rig (690,
 *  270; clusters, shells), 2 the east-middle rig (1080, 298; supersonic,
 *  guided), 3 the east rig (1440, 270; drones, motherships), 4 the far
 *  shore's west silo (500, 68; shells, heavies), 5 its east silo (1250, 68;
 *  heavies, shells). Sub spots: 0 (500, 405) and 1 (1260, 405) between the
 *  rigs and the lane, 2 (250, 742) and 3 (1400, 742) on the near side. A
 *  beat out of a rig that is down comes from the far shore's silo nearest
 *  it instead (game.ts rigStandIn), a longer flight. */
const RIGS_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'rigs-point-blank',
    map: 'rigs',
    waves: [1],
    role: 'teach',
    name: 'Point-blank',
    callout: 'Drones off the rigs',
    premise: 'The east rig, standing in the sea right above the lane, sends drones at the lead ship, and the west rig a few more once the ships are past it.',
    decision: 'The first look at the map: the rigs are launchers in the sea a short flight from the ships, and each can be brought down.',
    counters: 'The drones before they reach the ships; a rig when the sky is clear.',
    succeeds: 'Nothing is sunk on wave 1; the rigs read as launchers you can shoot.',
    notes: {
      sites: 'The east rig (1440, 270; drones), the west rig (300, 298; drones).',
      target: 'The lead ship (both): the west rig\'s once the convoy is past it, a short flight but not point-blank on wave 1.',
      usesMap: 'Shows the map on wave 1: the rigs fire from the sea right over the lane, the shortest flights on the map.',
    },
    beats: [
      { at: 0.15, kind: 'drone', count: 3, gap: 0.5, from: base(3), aim: 'lead' },
      { at: 0.6, kind: 'drone', count: 2, gap: 0.6, from: base(0), aim: 'lead' },
    ],
    replaces: { drones: 5 },
  },
  {
    id: 'rigs-bring-down',
    map: 'rigs',
    waves: [2],
    role: 'teach',
    name: 'Bring one down',
    callout: 'Shells from the rig',
    premise: 'The west-middle rig lobs shells at the ships coming in while drones come off the west rig: a rig is forty hits, and one brought down stays down.',
    decision: 'Spend shots on the rig now for a quieter lane later, or only on what it fires?',
    counters: 'The shells as they climb, the drones, then the rig when the sky is clear.',
    succeeds: 'No ship lost on wave 2; some runs start on a rig.',
    notes: {
      sites: 'The west-middle rig (690, 270; shells), the west rig (drones).',
      target: 'The ships coming in, in the west (the way in).',
      usesMap: 'The map\'s question on wave 2: what a rig fires comes from point-blank, and the rig itself can be brought down for good.',
    },
    beats: [
      { at: 0.25, kind: 'ballistic', count: 1, from: base(1), aim: 'mid' },
      { at: 0.6, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'mid' },
    ],
    replaces: { drones: 4, ballistic: 2 },
  },
  {
    id: 'rigs-under',
    map: 'rigs',
    waves: [3],
    role: 'teach',
    name: 'Under the rigs',
    callout: 'A missile from point-blank',
    premise: 'A guided missile off the west rig comes at the ship halfway along, a short flight from the sea right over the lane, and a swarm comes off the east rig at it too.',
    decision: 'The first stakes: a missile from a rig with hardly any warning; the missile first, or the swarm?',
    counters: 'The missile as it leaves the rig, the swarm last; the west rig when the sky is clear.',
    succeeds: 'A close call on the way in in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The west rig (a guided missile), the east rig (a swarm).',
      target: 'The ship halfway along (the missile); the same ship (the swarm, the long way from the east).',
      usesMap: 'A rig\'s shortest flight, a missile with hardly any warning, in place of the wave\'s own guided missile and most of its shells (a rig brought down on wave 2 sends it off the far shore, with long warning).',
    },
    beats: [
      { at: 0.3, kind: 'guided', count: 1, from: base(0), aim: 'mid' },
      { at: 0.65, kind: 'drone', count: 3, gap: 0.35, from: base(3), aim: 'mid' },
    ],
    replaces: { ballistic: 7, guided: 1 },
  },
  {
    id: 'rigs-relief',
    map: 'rigs',
    waves: [4],
    role: 'combine',
    name: 'The relief tow',
    callout: 'A rig under tow',
    premise: 'A tug tows a relief rig in from the west edge along the rigs to stand where one fell (or mend one that stands), its rack loaded; shells come off the far shore\'s west silo at the ships coming in, and swarms off the west and east rigs.',
    decision: 'Eight hits sink the tow on its way in; let it dock and it stands, a rig again, and fires its rack. Which is worth the shots?',
    counters: 'The tow on its way in, the shells as they climb, the swarms.',
    succeeds: 'The tow is sunk in some runs; no ship lost in most runs.',
    notes: {
      sites: 'A relief rig towed in from the west edge along the rig line; the far shore\'s west silo (500, 68; shells), the west and east rigs (swarms).',
      target: 'A downed rig station (else the most damaged rig); its rack at the ship nearest it; the shells and a swarm at the ships coming in, a swarm at the ship halfway along.',
      usesMap: 'The signature\'s first wave: a rig brought down does not stay quiet for free, in place of the wave\'s own cluster and most of its shells.',
    },
    beats: [
      { at: 0.3, kind: 'rig', count: 1, from: { air: 1 } },
      { at: 0.45, kind: 'ballistic', count: 1, from: base(4), aim: 'rear' },
      { at: 0.15, kind: 'drone', count: 3, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.7, kind: 'drone', count: 4, gap: 0.35, from: base(3), aim: 'mid' },
      { at: 0.9, kind: 'drone', count: 3, gap: 0.35, from: base(0) },
    ],
    replaces: { ballistic: 9, extras: { cluster: 1, rig: 1 } },
  },
  {
    id: 'rigs-rig-or-volley',
    map: 'rigs',
    waves: [5],
    role: 'combine',
    name: 'Rig or volley',
    callout: 'Clusters from the rig',
    premise: 'The west-middle rig fires a cluster missile at the ship halfway along, then a shell a few seconds later, while swarms come off both drone rigs.',
    decision: 'Bring the rig down before it fires again, or shoot the cluster before it splits and then the shell?',
    counters: 'The cluster before it splits, the shell as it climbs, the swarms; the rig if there is time.',
    succeeds: 'A close call in the middle in most runs; a run that brought the rig down earlier meets the cluster with more warning.',
    notes: {
      sites: 'The west-middle rig (690, 270; a cluster, then a shell), the west and east rigs (swarms).',
      target: 'The ship halfway along (the cluster, the shell, a swarm); any ship (a swarm).',
      usesMap: 'A rig that fires twice: knocked out before its second, the shell comes off the far shore with long warning, and it stays down for the rest of the run; in place of the wave\'s own cluster, a guided missile and its shells.',
    },
    beats: [
      { at: 0.25, kind: 'cluster', count: 1, from: base(1), aim: 'mid' },
      { at: 0.25, plus: 7, kind: 'ballistic', count: 1, from: base(1), aim: 'mid' },
      { at: 0.1, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.75, kind: 'drone', count: 4, gap: 0.35, from: base(3), aim: 'mid' },
    ],
    replaces: { ballistic: 9, guided: 1, extras: { cluster: 1 } },
  },
  {
    id: 'rigs-periscope',
    map: 'rigs',
    waves: [6],
    role: 'combine',
    name: 'Periscope among the rigs',
    callout: 'A periscope by the rigs',
    premise: 'A periscope rises between the west rigs and the lane and fires shells at the ships coming in, while shells off the far shore\'s east silo come at the lead ship and swarms off the drone rigs at the ships coming in and the ship halfway along.',
    decision: 'Both ends of the lane at once, and the periscope\'s salvo has the shortest flight of all: which end first?',
    counters: 'The salvo\'s shells as they climb, then the far shells, the swarms between.',
    succeeds: 'A close call on the way in in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'A submarine between the west rigs and the lane (500, 405), the far shore\'s east silo (1250, 68; shells), the west and east rigs (swarms).',
      target: 'The ships coming in (the salvo, a swarm); the lead ship (the far shells); the ship halfway along (a swarm).',
      usesMap: 'Short warning under the rigs and long warning from the far shore at once (rule g-split), in place of the wave\'s own clusters and its shells.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 2, gap: 0.9, from: sub(0), aim: 'rear' },
      { at: 0.3, plus: 4, kind: 'ballistic', count: 1, from: base(5), aim: 'lead' },
      { at: 0.15, kind: 'drone', count: 6, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.6, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'mid' },
    ],
    replaces: { ballistic: 12, extras: { cluster: 2 } },
  },
  {
    id: 'rigs-supersonic',
    map: 'rigs',
    waves: [7],
    role: 'escalate',
    name: 'Lock from the rig',
    callout: 'Supersonic from the rig',
    premise: 'The east-middle rig locks a supersonic missile on the ship halfway along while the west-middle rig fires a cluster at the ships coming in; a relief rig is towed in from the east, and swarms come off both drone rigs.',
    decision: 'The supersonic, the cluster and the tow at once: which rig do you wish you had brought down?',
    counters: 'The supersonic as it lifts off, the cluster before it splits, then the tow.',
    succeeds: 'A close call in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The east-middle rig (a supersonic), the west-middle rig (a cluster), a relief rig towed in from the east edge, the west and east rigs (swarms).',
      target: 'The ship halfway along (the supersonic); the ships coming in (the cluster, a swarm); a downed station (the tow) and the ship nearest it; any ship.',
      usesMap: 'The rigs\' fastest and their widest at once, and a tow to stand in for one already brought down, in place of the wave\'s own supersonic, a cluster, its guided missiles and its shells (drones in their place).',
    },
    beats: [
      { at: 0.3, kind: 'supersonic', count: 1, from: base(2), aim: 'mid' },
      { at: 0.3, plus: 3, kind: 'cluster', count: 1, from: base(1), aim: 'rear' },
      { at: 0.5, kind: 'rig', count: 1, from: { air: -1 } },
      { at: 0.15, kind: 'drone', count: 7, gap: 0.35, from: base(0) },
      { at: 0.7, kind: 'drone', count: 6, gap: 0.35, from: base(3) },
      { at: 0.45, kind: 'drone', count: 6, gap: 0.35, from: base(3), aim: 'mid' },
      { at: 0.9, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
    ],
    replaces: { ballistic: 12, guided: 9, extras: { supersonic: 1, cluster: 1, rig: 1 } },
  },
  {
    id: 'rigs-two-tows',
    map: 'rigs',
    waves: [8],
    role: 'escalate',
    name: 'Two tows',
    callout: 'Rigs under tow',
    premise: 'Relief rigs are towed in from both edges at once while swarms come off both drone rigs.',
    decision: 'Two tows and the fire: sink one and let the other dock, or neither?',
    counters: 'A tow on its way in, the swarms between.',
    succeeds: 'One tow is sunk in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'A relief rig towed in from the west edge, then one from the east edge, the west and east rigs (swarms).',
      target: 'Two downed stations (else the most damaged rigs) and the ships nearest them; any ship (the swarms).',
      usesMap: 'The signature twice over, a preview of the boss (the rigs risen again), in place of the wave\'s own shells, guided missiles and a cluster (drones in their place).',
    },
    beats: [
      { at: 0.25, kind: 'rig', count: 1, from: { air: 1 } },
      { at: 0.25, plus: 5, kind: 'rig', count: 1, from: { air: -1 } },
      { at: 0.15, kind: 'drone', count: 7, gap: 0.35, from: base(0) },
      { at: 0.7, kind: 'drone', count: 6, gap: 0.35, from: base(3) },
      { at: 0.45, kind: 'drone', count: 7, gap: 0.35, from: base(3), aim: 'mid' },
      { at: 0.9, kind: 'drone', count: 7, gap: 0.35, from: base(0) },
    ],
    replaces: { ballistic: 15, guided: 10, extras: { cluster: 1, rig: 2 } },
  },
  {
    id: 'rigs-whole-field',
    map: 'rigs',
    waves: [9],
    role: 'escalate',
    name: 'The whole field',
    callout: 'Every rig at once',
    premise: 'Every rig fires at once at the ship halfway along: a guided missile off each missile rig, shells off the west-middle one, drones off the east one, converging on the convoy (what a rig brought down would fire comes off the far shore, a longer flight).',
    decision: 'All four rigs fire together: the ones still standing fire from point-blank, the far shore for the rest.',
    counters: 'The missiles first, the shells as they climb, the swarms.',
    succeeds: 'Most of the volley is shot down; a run with rigs down meets it with more warning.',
    notes: {
      sites: 'All four rigs at once (guided off the west and east-middle, a shell off the west-middle, drones off the east), swarms off the west and east rigs.',
      target: 'The ship halfway along (every rig\'s volley converges); the swarms at any ship and the ships coming in.',
      usesMap: 'What the rigs left standing cost, all at once, from point-blank (a preview of the boss), in place of the wave\'s own shells, guided missiles and a cluster (drones in their place).',
    },
    beats: [
      { at: 0.35, kind: 'guided', count: 1, from: base(0), aim: 'mid' },
      { at: 0.35, kind: 'ballistic', count: 1, from: base(1), aim: 'mid' },
      { at: 0.35, kind: 'guided', count: 1, from: base(2), aim: 'mid' },
      { at: 0.35, kind: 'drone', count: 4, gap: 0.25, from: base(3), aim: 'mid' },
      { at: 0.15, kind: 'drone', count: 7, gap: 0.35, from: base(0) },
      { at: 0.6, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
      { at: 0.85, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'rear' },
    ],
    replaces: { ballistic: 15, guided: 12, extras: { cluster: 1 } },
  },
  {
    id: 'rigs-last-tow',
    map: 'rigs',
    waves: [10],
    role: 'climax',
    name: 'The last relief',
    callout: 'The field fires',
    premise: 'Once the wave\'s own fire is spent, a breath, then relief rigs are towed in from both edges while the west rigs fire a shell and a swarm at the ships coming in, a shell comes off the far shore at the lead ship and the east rig sends a swarm.',
    decision: 'Everything the field has: the tows, the rigs, the shells. The map\'s question at its hardest.',
    counters: 'A tow on its way in, the shells as they climb, the swarms.',
    succeeds: 'A close call in most runs; the climax is the hardest wave, not a wall.',
    notes: {
      sites: 'Relief rigs towed in from the west edge and the east edge, the west-middle rig (a shell), the far shore\'s east silo (a shell), the west and east rigs (swarms, three of them before the calm), after the wave\'s own fire and a calm.',
      target: 'The ships coming in (the rigs\' fire); downed stations (the tows) and the ships nearest them; the lead ship (the shells); any ship.',
      usesMap: 'The map\'s problem at its hardest, in place of the wave\'s own shells, guided missiles and clusters (drones in their place); the climax may reach the safe stretch.',
    },
    beats: [
      { at: 1, plus: 1, kind: 'rig', count: 1, from: { air: 1 } },
      { at: 1, plus: 3, kind: 'ballistic', count: 1, from: base(1), aim: 'rear' },
      { at: 1, plus: 4, kind: 'rig', count: 1, from: { air: -1 } },
      { at: 1, plus: 6, kind: 'ballistic', count: 1, from: base(5), aim: 'lead' },
      { at: 1, plus: 4, kind: 'drone', count: 6, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 1, plus: 8, kind: 'drone', count: 6, gap: 0.35, from: base(3) },
      { at: 0.2, kind: 'drone', count: 6, gap: 0.35, from: base(3), aim: 'mid' },
      { at: 0.5, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.8, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
    ],
    replaces: { ballistic: 19, guided: 15, extras: { cluster: 3, rig: 2 } },
    calm: 6,
  },
];

/** Chapter 3's The Black Strait, "the Lantern" (log v52, docs/design/
 *  v3-ch3-lantern.md): night. A threat is a faint glow until the lighthouse
 *  beam on your own headland (652, 702), the carrier's lamp or a star shell
 *  lights it; the beam sweeps the far shore and the lane every 8 s, but
 *  never the enemy's own bank in the south-east, behind the ships as they
 *  deliver, a short flight from the lane. The east of the lane, under that
 *  dark bank, is the danger; the west, the early third, under the beam and
 *  far from it, the safe stretch. Bases counted from 0 here: 0 the west
 *  silo (250, 95), 1 the west-middle (650, 90), 2 the east-middle (1050,
 *  95), 3 the east (1420, 95), 4 the dark bank (1150, 835), 5 the dark
 *  bank's east end (1460, 825); sub spots 0 off the far shore west (180,
 *  240), 1 off the far shore east (1460, 240), 2 off the dark bank (1260,
 *  650). A siege gun "from" a base rises beside it (MAP_SIGNATURE
 *  `beside`). */
const LANTERN_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'lantern-first-light',
    map: 'lantern',
    waves: [1],
    role: 'teach',
    name: 'Glows in the dark',
    callout: 'Lights in the dark',
    premise: 'A string of drones comes off the far east silo at the lead ship, and then two more out of the dark, off the enemy\'s bank behind the ships.',
    decision: 'The first look at the map\'s problem: a glow is a threat, lit or not, and the ones behind you are never in the beam.',
    counters: 'Tap each glow as it comes; the two from behind are closer than they look.',
    succeeds: 'Nothing is sunk on wave 1; the drones from behind are shot before they reach the lead ship.',
    notes: {
      sites: 'The east silo on the far shore (1420, 95; drones), then the dark bank\'s east end (1460, 825; drones).',
      target: 'The lead ship, in the east.',
      usesMap: 'Shows the map\'s problem in miniature: the beam lights the far shore\'s drones as it sweeps, never the dark bank\'s.',
    },
    beats: [
      { at: 0.2, kind: 'drone', count: 3, gap: 0.35, from: base(3), aim: 'lead' },
      { at: 0.55, kind: 'drone', count: 2, gap: 0.35, from: base(5), aim: 'lead' },
    ],
    replaces: { drones: 5 },
  },
  {
    id: 'lantern-from-behind',
    map: 'lantern',
    waves: [2],
    role: 'teach',
    name: 'Shells from behind',
    callout: 'Shells from the dark bank',
    premise: 'Two shells climb out of the dark bank behind the ships at the lead ship, and a small swarm comes off the west silo at the ship halfway along.',
    decision: 'The shortest flight on the map: two shells from behind, with their landing circles the only light.',
    counters: 'The shells as they climb, then the drones.',
    succeeds: 'No ship lost on wave 2; the shells are shot before they land in most runs.',
    notes: {
      sites: 'The dark bank (1150, 835; shells), the west silo (250, 95; a swarm).',
      target: 'The lead ship (the shells); the ship halfway along (the swarm).',
      usesMap: 'The dark bank, never in the beam, a short flight from the lead ship, in place of the wave\'s own shells.',
    },
    beats: [
      { at: 0.35, kind: 'ballistic', count: 2, gap: 1.2, from: base(4), aim: 'lead' },
      { at: 0.65, kind: 'drone', count: 3, gap: 0.35, from: base(0), aim: 'mid' },
    ],
    replaces: { drones: 3, ballistic: 2 },
  },
  {
    id: 'lantern-both-banks',
    map: 'lantern',
    waves: [3],
    role: 'teach',
    name: 'Both banks',
    callout: 'Shells from both banks',
    premise: 'Shells come off the far shore at the ship halfway along and, a beat later, out of the dark bank at the lead ship; a swarm follows off the east silo.',
    decision: 'The first stakes: the beam lights the far shore\'s shells; the dark bank\'s are only a glow and a circle. Which first?',
    counters: 'The shells from behind first (the shorter flight), then the far shore\'s, then the swarm.',
    succeeds: 'A close call in the east in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The west-middle silo (650, 90; shells), the dark bank (1150, 835; shells), the east silo (1420, 95; a swarm).',
      target: 'The ship halfway along (the far shore\'s shells); the lead ship (the dark bank\'s shells and the swarm).',
      usesMap: 'Both banks at once: one lit by the sweep, one never, in place of most of the wave\'s own shells.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 2, gap: 1, from: base(1), aim: 'mid' },
      { at: 0.3, plus: 1.5, kind: 'ballistic', count: 2, gap: 1, from: base(4), aim: 'lead' },
      { at: 0.6, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'lead' },
    ],
    replaces: { drones: 1, ballistic: 6 },
  },
  {
    id: 'lantern-gun-in-the-dark',
    map: 'lantern',
    waves: [4],
    role: 'combine',
    name: 'A gun in the dark',
    callout: 'A siege gun behind you',
    premise: 'A siege gun rises out of a hatch on the dark bank behind the ships and marks its circles on the lane; a cluster missile comes off the far shore at the ship halfway along, and swarms at the ships coming in and the lead ship.',
    decision: 'The gun is a glow on the dark bank: hit it while it is up (five hits), or shoot its shells and the rest?',
    counters: 'The gun while it is up, the cluster before it splits, the swarms between.',
    succeeds: 'The gun is knocked out in some runs; no ship lost in most runs.',
    notes: {
      sites: 'A siege gun beside the dark bank (1150, 835); the east-middle silo (1050, 95; a cluster); the west silo (250, 95) and the dark bank\'s east end (1460, 825; swarms).',
      target: 'The ships its circles fall on; the ship halfway along (the cluster); the ships coming in; the lead ship.',
      usesMap: 'The signature\'s first wave: a gun where the beam never reaches, in place of the wave\'s own shells, its cluster and a swarm.',
    },
    beats: [
      { at: 0.3, kind: 'siege', count: 1, from: base(4), salvos: 1 },
      { at: 0.15, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.75, kind: 'drone', count: 3, gap: 0.35, from: base(3), aim: 'lead' },
      { at: 0.55, kind: 'drone', count: 3, gap: 0.35, from: base(0), aim: 'mid' },
    ],
    replaces: { ballistic: 7, extras: { cluster: 1, strafer: 1 } },
  },
  {
    id: 'lantern-periscope',
    map: 'lantern',
    waves: [5],
    role: 'combine',
    name: 'Periscope in the dark',
    callout: 'A periscope behind you',
    premise: 'A periscope rises in the dark water off the enemy\'s bank and fires at the lead ship; a guided missile comes off the west silo at the ship halfway along, and swarms off the east silo and the dark bank.',
    decision: 'The salvo from behind, or the missile the beam shows you: there is time for one first.',
    counters: 'The shells as they climb, the missile before it reaches its ship, then the swarms.',
    succeeds: 'A close call in the east in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'A submarine off the dark bank (1260, 650; shells), the west silo (250, 95; a guided missile), the east silo (1420, 95) and the dark bank\'s east end (1460, 825; swarms).',
      target: 'The lead ship (the salvo, a swarm); the ship halfway along (the missile); any ship.',
      usesMap: 'Short warning from the dark water behind the convoy, in place of the wave\'s own shells and a guided missile.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 2, gap: 0.8, from: sub(2), aim: 'lead' },
      { at: 0.5, kind: 'guided', count: 1, from: base(0), aim: 'mid' },
      { at: 0.6, kind: 'siege', count: 1, from: base(5), salvos: 1 },
      { at: 0.15, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
      { at: 0.7, kind: 'drone', count: 4, gap: 0.35, from: base(5), aim: 'lead' },
    ],
    replaces: { ballistic: 7, guided: 1 },
  },
  {
    id: 'lantern-front-and-back',
    map: 'lantern',
    waves: [6],
    role: 'combine',
    name: 'Front and back',
    callout: 'Fire at both ends',
    premise: 'Shells come off the far shore at the ships coming in while the dark bank shells the lead ship and lobs a cluster at it; swarms come at both ends.',
    decision: 'Both ends of the convoy at once, one under the beam and one in the dark: which end first?',
    counters: 'The cluster before it splits, the shells from behind, then the far shore\'s; the swarms between.',
    succeeds: 'A close call at one end in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The west-middle silo (650, 90; shells), the dark bank (1150, 835; shells), its east end (1460, 825; a cluster), the west and east silos (swarms).',
      target: 'The ships coming in (the far shore\'s shells, a swarm); the lead ship (the dark bank\'s shells, the cluster, a swarm).',
      usesMap: 'Splits the player between the lit far shore and the dark bank, in place of the wave\'s own shells and a cluster.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 1, from: base(1), aim: 'rear' },
      { at: 0.3, plus: 2, kind: 'ballistic', count: 1, from: base(4), aim: 'lead' },
      { at: 0.6, kind: 'cluster', count: 1, from: base(2), aim: 'lead' },
      { at: 0.5, kind: 'siege', count: 1, from: base(5), salvos: 1 },
      { at: 0.15, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.75, kind: 'drone', count: 4, gap: 0.35, from: base(3), aim: 'lead' },
      { at: 0.45, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'mid' },
    ],
    replaces: { ballistic: 11, extras: { cluster: 1, mothership: 1 } },
  },
  {
    id: 'lantern-two-guns',
    map: 'lantern',
    waves: [7],
    role: 'escalate',
    name: 'Two guns',
    callout: 'Two siege guns in the dark',
    premise: 'Two siege guns rise on the dark bank, one after the other, while a guided missile comes off the west silo at the ship halfway along and swarms off both far drone silos.',
    decision: 'Two guns in the dark and fire from the lit shore: knock one out, or ride out its circles?',
    counters: 'A gun while it is up, the missile before it reaches its ship, the swarms between.',
    succeeds: 'One gun is knocked out in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'Siege guns beside the dark bank (1150, 835) and its east end (1460, 825); the west silo (a guided missile, a swarm), the east silo (a swarm).',
      target: 'The ships their circles fall on; the ship halfway along (the missile); the lead ship (a swarm); any ship.',
      usesMap: 'The signature twice, where the beam never reaches, in place of the wave\'s own shells, a guided missile and two swarms.',
    },
    beats: [
      { at: 0.25, kind: 'siege', count: 1, from: base(5), salvos: 1 },
      { at: 0.5, kind: 'guided', count: 1, from: base(0), aim: 'mid' },
      { at: 0.15, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'lead' },
      { at: 0.7, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.4, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'mid' },
    ],
    replaces: { ballistic: 11, guided: 1, extras: { mothership: 1 } },
  },
  {
    id: 'lantern-dark-water',
    map: 'lantern',
    waves: [8],
    role: 'escalate',
    name: 'Dark water',
    callout: 'Fire from behind',
    premise: 'Everything comes from behind: a periscope off the dark bank fires at the lead ship, a guided missile and a cluster come out of the dark bank at it, while swarms come off the far shore.',
    decision: 'The whole raid out of the dark behind the ships: which glow is the one that sinks a ship?',
    counters: 'The cluster before it splits, the salvo as it climbs, the missile, then the swarms.',
    succeeds: 'A close call in the east in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'A submarine off the dark bank (1260, 650; shells), the dark bank (1150, 835; a guided missile), its east end (1460, 825; a cluster), the west and east silos (swarms).',
      target: 'The lead ship (the salvo, the missile, the cluster); any ship (the swarms).',
      usesMap: 'The dark side of the map at its fullest, in place of the wave\'s own shells, guided missiles and a cluster.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 2, gap: 0.8, from: sub(2), aim: 'lead' },
      { at: 0.3, plus: 4, kind: 'guided', count: 1, from: base(4), aim: 'lead' },
      { at: 0.55, kind: 'cluster', count: 1, from: base(2), aim: 'lead' },
      { at: 0.4, kind: 'siege', count: 1, from: base(4), salvos: 1 },
      { at: 0.15, kind: 'drone', count: 6, gap: 0.35, from: base(0) },
      { at: 0.75, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
      { at: 0.45, kind: 'drone', count: 6, gap: 0.35, from: base(0), aim: 'mid' },
    ],
    replaces: { ballistic: 16, guided: 1, extras: { cluster: 1, mothership: 1 } },
  },
  {
    id: 'lantern-crossfire',
    map: 'lantern',
    waves: [9],
    role: 'escalate',
    name: 'Crossfire',
    callout: 'Both banks and a gun',
    premise: 'The far shore shells the ship halfway along and the dark bank the lead ship, a siege gun rises on the dark bank\'s east end, a cluster comes off the far shore at the middle, and swarms off both far silos.',
    decision: 'Both banks and a gun at once: the lit fire, the dark fire, or the gun?',
    counters: 'The gun while it is up, the cluster before it splits, the shells, the swarms.',
    succeeds: 'The gun is knocked out in some runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The west-middle silo (shells), the dark bank (shells), a siege gun beside its east end (1460, 825), the east-middle silo (1050, 95; a cluster), the west and east silos (swarms).',
      target: 'The ship halfway along (the far shore\'s shells, the cluster, a swarm); the lead ship (the dark bank\'s shells); the gun\'s circles; any ship.',
      usesMap: 'The crossfire of the lit and the dark shore at its hardest before the climax, in place of the wave\'s own shells, guided missiles, a cluster and a swarm.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 1, from: base(1), aim: 'mid' },
      { at: 0.3, plus: 1, kind: 'ballistic', count: 1, from: base(4), aim: 'lead' },
      { at: 0.6, kind: 'cluster', count: 1, from: base(2), aim: 'mid' },
      { at: 0.5, kind: 'siege', count: 1, from: base(5), salvos: 1 },
      { at: 0.15, kind: 'drone', count: 6, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.75, kind: 'drone', count: 6, gap: 0.35, from: base(3) },
      { at: 0.4, kind: 'drone', count: 7, gap: 0.35, from: base(3), aim: 'rear' },
    ],
    replaces: { ballistic: 16, guided: 2, extras: { cluster: 1, mothership: 2 } },
  },
  {
    id: 'lantern-last-light',
    map: 'lantern',
    waves: [10],
    role: 'climax',
    name: 'Last light',
    callout: 'Everything out of the dark',
    premise: 'Once the wave\'s own fire is spent, a breath; then a siege gun rises on the dark bank, a cluster and shells come out of it at the lead ship, a guided missile off the west silo at the middle, and swarms at the lead ship and the ships coming in.',
    decision: 'Everything at once, most of it from behind: the map\'s question at its hardest.',
    counters: 'The cluster before it splits, the gun while it is up, the shells and the missile, then the swarms.',
    succeeds: 'A close call in the east in most runs; the climax is the hardest wave, not a wall.',
    notes: {
      sites: 'A siege gun beside the dark bank (1150, 835), its east end (1460, 825; a cluster), the dark bank (shells), the west silo (a guided missile, a swarm), the east silo (a swarm), after the wave\'s own fire and a calm.',
      target: 'The lead ship (the cluster, the shells, a swarm); the ship halfway along (the missile); the ships coming in (a swarm); the gun\'s circles.',
      usesMap: 'The map\'s problem at its hardest, in place of the wave\'s own shells, guided missiles, a cluster and a swarm; the climax may reach the safe stretch.',
    },
    beats: [
      { at: 1, plus: 1, kind: 'siege', count: 1, from: base(4), salvos: 1 },
      { at: 1, plus: 2, kind: 'cluster', count: 1, from: base(2), aim: 'lead' },
      { at: 1, plus: 5, kind: 'guided', count: 1, from: base(0), aim: 'mid' },
      { at: 1, plus: 6, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'lead' },
      { at: 1, plus: 8, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.5, kind: 'drone', count: 8, gap: 0.35, from: base(3) },
    ],
    replaces: { ballistic: 16, guided: 1, extras: { cluster: 2, mothership: 2 } },
    calm: 6,
  },
];

/** Chapter 3's Dreadnought Pass, the chapter finale (log v51, docs/design/
 *  v3-ch3-dreadnought.md): a battleship steams down the deep channel north
 *  of the lane against the convoy, east to west, firing broadsides across
 *  the water at the ships (MapDef `boss`, its passes: DREAD_PASSES under the
 *  layer). Fifty hits sink it; until then every broadside is a shell or a
 *  guided missile with a short flight at a ship, and from wave 3 a flight
 *  of drones off its deck at the carrier. From wave 4 its spotter planes lay
 *  its guns on a ship between passes (MAP_SIGNATURE `guns`). The east of
 *  the lane is the danger: the battleship comes in there and its first
 *  broadsides fall on the ships about to deliver. Bases counted from 0
 *  here: 0 the west silo (350, 70; drones, shells), 1 the east silo (1250,
 *  70; guided, supersonic); sub spots 0 (300, 410) and 1 (1300, 410) between
 *  the deep channel and the lane, 2 (200, 742) and 3 (1400, 742) off your
 *  own shore; the pop-up roads 0 (x 800) and 1 (x 1500). */
const DREAD_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'dread-smoke',
    map: 'dreadnought',
    waves: [1],
    role: 'teach',
    name: 'Smoke in the east',
    callout: 'A battleship',
    premise: 'The Dreadnought shows itself in the east of the deep channel, its three gun turrets shell the lead ship (shoot a turret out and it is silent) and it turns away; a few drones come off the west silo.',
    decision: 'The first look at the map\'s problem: a battleship you cannot sink in one wave, and what it fires, which you can shoot down.',
    counters: 'The shells as they climb, then the drones; a few shots into the hull if there is time.',
    succeeds: 'Nothing is sunk on wave 1; both shells are shot down.',
    notes: {
      sites: 'The Dreadnought in the deep channel (a short pass from the east edge to x 1150 and back), the west silo (350, 70; drones).',
      target: 'The lead ship (the shells, the drones).',
      usesMap: 'Shows the map\'s mechanic on wave 1, in miniature: the battleship and its broadside, from the map\'s own place (rule w-first).',
    },
    beats: [
      { at: 0.4, kind: 'drone', count: 3, gap: 0.35, from: base(0), aim: 'lead' },
    ],
    replaces: { drones: 7 },
  },
  {
    id: 'dread-long-reach',
    map: 'dreadnought',
    waves: [2],
    role: 'teach',
    name: 'Long reach',
    callout: 'Shells and drones',
    premise: 'The west silo lobs two shells at the ship halfway along, and a swarm follows them off the same silo at the lead ship.',
    decision: 'The far shore\'s fire has a long flight: time to take the shells first and the swarm after.',
    counters: 'The shells as they climb, then the swarm.',
    succeeds: 'No ship lost on wave 2.',
    notes: {
      sites: 'The west silo (350, 70; shells, a swarm).',
      target: 'The ship halfway along (the shells), the lead ship (the swarm).',
      usesMap: 'The far silos\' long warning, the calm before the battleship\'s first full pass.',
    },
    beats: [
      { at: 0.25, kind: 'ballistic', count: 2, gap: 0.8, from: base(0), aim: 'mid' },
      { at: 0.55, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'lead' },
    ],
    replaces: { drones: 4, ballistic: 2 },
  },
  {
    id: 'dread-first-pass',
    map: 'dreadnought',
    waves: [3],
    role: 'teach',
    name: 'The first pass',
    callout: 'Gun turrets and missiles',
    premise: 'The Dreadnought steams the whole deep channel from east to west, its three gun turrets shelling the lead ship in turn (each takes four hits to shoot out) while drones come off its silo at the carrier; a periscope between the deep channel and the lane fires at the lead ship too, and a guided missile and a swarm come while it passes.',
    decision: 'Sink it (fifty hits) and silence its broadsides, or shoot each broadside down as it comes?',
    counters: 'Each broadside\'s shell as it climbs, its drones, the missile; any shots spare into the hull.',
    succeeds: 'A close call in the east as the broadsides open; a good player loses no ship.',
    notes: {
      sites: 'The Dreadnought in the deep channel (275 px north of the lane, east to west), a submarine between the deep channel and the lane in the east (1300, 410), the east silo (1250, 70; a guided missile), the west silo (a swarm).',
      target: 'The lead ship (the broadsides\' shells, the salvo, the missile), the carrier (the drones off its deck), the swarm at any ship.',
      usesMap: 'The mechanic\'s first full pass: its broadsides in place of the wave\'s own shells, and the shortest flight on the map (the sub spot just off the lane).',
    },
    beats: [
      { at: 0.5, kind: 'guided', count: 1, from: base(1), aim: 'lead' },
      { at: 0.35, kind: 'ballistic', count: 2, gap: 0.6, from: sub(1), aim: 'lead' },
      { at: 0.7, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 4, ballistic: 4, guided: 1 },
  },
  {
    id: 'dread-spotted',
    map: 'dreadnought',
    waves: [4],
    role: 'combine',
    name: 'Spotted',
    callout: 'A spotter plane',
    premise: 'A spotter plane flies in and circles over the far side of the lane, paints a ship and calls the Dreadnought\'s guns on it from over the horizon; two guided missiles from the east silo, a periscope just off the lane and swarms come while it circles.',
    decision: 'The plane before it calls the guns (four hits), or the missile and the swarm first?',
    counters: 'The spotter as it circles, the missile, the swarms.',
    succeeds: 'The spotter is shot down before its call in most runs; no ship lost in most runs.',
    notes: {
      sites: 'A spotter plane from the west edge (circling off the lane\'s far side), the east silo (guided missiles), a submarine at (1300, 410), the west silo (swarms).',
      target: 'The ship it paints (its shells), the lead ship (the missiles, the salvo), any ship (the swarms).',
      usesMap: 'The signature\'s first wave: the battleship\'s guns laid on a ship by a spotter, with the battleship out of sight, in place of the wave\'s own shells.',
    },
    beats: [
      { at: 0.3, kind: 'spotter', count: 1, from: { air: 1 } },
      { at: 0.45, kind: 'guided', count: 2, gap: 1, from: base(1), aim: 'lead' },
      { at: 0.45, kind: 'ballistic', count: 3, gap: 0.6, from: sub(1), aim: 'lead' },
      { at: 0.6, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.15, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 8, ballistic: 5, guided: 1 },
  },
  {
    id: 'dread-both-sides',
    map: 'dreadnought',
    waves: [5],
    role: 'combine',
    name: 'Both sides',
    callout: 'A periscope astern',
    premise: 'A periscope rises off your own shore in the south-west and fires at the ships coming in, while the east silo fires a guided missile at the lead ship, a strike jet runs in from the east and a swarm comes at the ship halfway along.',
    decision: 'Front or rear of the convoy first: the salvo behind, or the missile and the jet ahead?',
    counters: 'The salvo as it climbs, the jet as it runs in, the missile before it reaches the lead ship, the swarm.',
    succeeds: 'A close call at one end in most runs; the losses are not all in the east.',
    notes: {
      sites: 'A submarine off your own shore in the south-west (200, 742), the east silo (a guided missile), a strike jet from the east edge, the west silo (a swarm).',
      target: 'The ships coming in (the salvo), the lead ship (the missile), the convoy under the jet\'s run, the ship halfway along (the swarm).',
      usesMap: 'Front and rear at once (rule g-split), from the one spot on your own side, in place of the wave\'s own shells and guided missiles.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 3, gap: 0.75, from: sub(2), aim: 'rear' },
      { at: 0.35, kind: 'guided', count: 2, gap: 1.2, from: base(1), aim: 'lead' },
      { at: 0.35, plus: 1, kind: 'strafer', count: 1, from: { air: -1 } },
      { at: 0.55, kind: 'drone', count: 6, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.1, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 4, ballistic: 5, guided: 2 },
  },
  {
    id: 'dread-gun-laying',
    map: 'dreadnought',
    waves: [6],
    role: 'combine',
    name: 'Laying the guns',
    callout: 'Battleship and spotter',
    premise: 'The Dreadnought\'s second pass, and a spotter plane over the far side of the lane calls its guns on a ship while it steams through; a periscope off the deep channel in the east fires at the lead ship, and swarms come.',
    decision: 'The spotter, the battleship, or its broadsides: the guns are now aimed.',
    counters: 'The spotter before it calls, each broadside, the salvo; the hull with what is left.',
    succeeds: 'A close call in the east in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The Dreadnought in the deep channel, a spotter plane from the east edge, a submarine between the deep channel and the lane in the east (1300, 410), the west silo (swarms).',
      target: 'The ship the spotter paints (the battleship\'s guns, from its hull), any ship (the broadsides\' shells), the carrier (the drones off its deck), the lead ship (the salvo), the rear (a swarm).',
      usesMap: 'The mechanic and the signature together: the battleship\'s guns laid by a spotter, in place of the wave\'s own shells and a guided missile.',
    },
    beats: [
      { at: 0.35, kind: 'spotter', count: 1, from: { air: -1 } },
      { at: 0.55, kind: 'ballistic', count: 2, gap: 0.75, from: sub(1), aim: 'lead' },
      { at: 0.2, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.75, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 2, ballistic: 7, guided: 1, extras: { cluster: 1 } },
  },
  {
    id: 'dread-crossfire',
    map: 'dreadnought',
    waves: [7],
    role: 'escalate',
    name: 'Crossfire',
    callout: 'Periscopes both sides',
    premise: 'Periscopes rise on both sides of the lane in the east, one between the deep channel and the lane, one off your own shore, and fire at the lead ship together; a guided missile off the east silo follows them, another comes at the middle, and swarms come.',
    decision: 'Two salvos at the lead ship from both sides: which first, with a missile behind them?',
    counters: 'The salvos as they climb, the missiles, the swarms last.',
    succeeds: 'A close call in the east in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'Submarines at (1300, 410) and (1400, 742), the east silo (guided missiles), the west silo (swarms).',
      target: 'The lead ship (the salvos, a missile, a swarm), the ship halfway along (a missile), any ship (a swarm).',
      usesMap: 'Short warning from both sides of the danger stretch, in place of the wave\'s own shells, guided missiles and its cluster.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 3, gap: 0.75, from: sub(1), aim: 'lead' },
      { at: 0.3, kind: 'ballistic', count: 3, gap: 0.75, from: sub(3), aim: 'lead' },
      { at: 0.3, plus: 1, kind: 'guided', count: 1, from: base(1), aim: 'lead' },
      { at: 0.6, kind: 'guided', count: 2, gap: 1.2, from: base(1), aim: 'mid' },
      { at: 0.25, kind: 'drone', count: 8, gap: 0.35, from: base(0), aim: 'lead' },
      { at: 0.7, kind: 'drone', count: 7, gap: 0.35, from: base(0) },
    ],
    replaces: { drones: 4, ballistic: 7, guided: 3, extras: { cluster: 1 } },
  },
  {
    id: 'dread-two-spotters',
    map: 'dreadnought',
    waves: [8],
    role: 'escalate',
    name: 'Two spotters',
    callout: 'Spotters both ways',
    premise: 'Two spotter planes fly in from both edges and paint two ships for the guns over the horizon, while a rocket truck drives down the pop-up road in the east, guided missiles come at the middle and swarms come off the west silo.',
    decision: 'Two planes painting at once: one before its call, and the shells on the other\'s ship?',
    counters: 'A spotter before it calls, the truck as it raises, the missiles, the swarms.',
    succeeds: 'One spotter is shot down before its call in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'Spotter planes from the west edge and the east edge, the pop-up road in the east (x 1500; a rocket truck), the east silo (guided missiles), the west silo (swarms).',
      target: 'The two ships they paint, the lead ship (the truck, a swarm), the ship halfway along (the missiles), any ship (a swarm).',
      usesMap: 'The signature twice over, a preview of the boss\'s gun-laying, in place of the wave\'s own shells, guided missiles and its heavy.',
    },
    beats: [
      { at: 0.25, kind: 'spotter', count: 1, from: { air: 1 } },
      { at: 0.25, plus: 3, kind: 'spotter', count: 1, from: { air: -1 } },
      { at: 0.45, kind: 'rocketTruck', count: 1, from: road(1), aim: 'lead', salvos: 2 },
      { at: 0.6, kind: 'guided', count: 3, gap: 1, from: base(1), aim: 'mid' },
      { at: 0.1, kind: 'drone', count: 7, gap: 0.35, from: base(0) },
      { at: 0.75, kind: 'drone', count: 7, gap: 0.35, from: base(0), aim: 'lead' },
    ],
    replaces: { ballistic: 9, guided: 4, extras: { heavy: 1 } },
  },
  {
    id: 'dread-gunline',
    map: 'dreadnought',
    waves: [9],
    role: 'escalate',
    name: 'The gunline',
    callout: 'Broadsides and spotters',
    premise: 'The Dreadnought\'s third pass, its turrets shelling the ships while its silo opens for a guided missile and a flight of drones at a time, while a spotter calls its guns on a ship, a guided missile comes off the east silo at the lead ship and swarms come at the rear and the middle.',
    decision: 'Everything the battleship has: sink it this time, or ride it out?',
    counters: 'The spotter, each broadside, the missile; the hull while it is in reach.',
    succeeds: 'A close call in the east in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The Dreadnought in the deep channel, a spotter plane from the west edge, the east silo (a guided missile), the west silo (swarms).',
      target: 'Any ship (the broadsides\' missiles), the carrier (the drones off its deck), the lead ship (the missile), the ship the spotter paints, the rear and the middle (the swarms).',
      usesMap: 'The mechanic and the signature at their heaviest before the climax, in place of the wave\'s own shells, guided missiles and a cluster.',
    },
    beats: [
      { at: 0.3, kind: 'spotter', count: 1, from: { air: 1 } },
      { at: 0.55, kind: 'guided', count: 1, from: base(1), aim: 'lead' },
      { at: 0.15, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.7, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'mid' },
    ],
    replaces: { ballistic: 9, guided: 4, extras: { cluster: 1, heavy: 1 } },
  },
  {
    id: 'dread-full-ahead',
    map: 'dreadnought',
    waves: [10],
    role: 'climax',
    name: 'Full ahead',
    callout: 'The Dreadnought at speed',
    premise: 'Once the wave\'s own fire is spent, a breath, then the Dreadnought comes back at speed with its broadsides, a spotter over the lane, a strike jet from the east and swarms converging on the convoy.',
    decision: 'Everything at once in the east: the map\'s question at its hardest.',
    counters: 'The spotter, each broadside, the jet, the swarms.',
    succeeds: 'A close call in the east in most runs; the climax is the hardest wave, not a wall.',
    notes: {
      sites: 'The Dreadnought in the deep channel (at speed), a spotter plane from the east edge, a strike jet from the east edge, the west silo (swarms), after the wave\'s own fire and a calm.',
      target: 'Any ship (the broadsides\' shell and missile, the jet), the carrier (the drones off its deck), the ship the spotter paints, the lead ship and the ships coming in (the swarms).',
      usesMap: 'The map\'s problem at its hardest, in place of the wave\'s own shells, guided missiles and a cluster; the climax may reach the safe stretch.',
    },
    beats: [
      { at: 1, plus: 2, kind: 'spotter', count: 1, from: { air: -1 } },
      { at: 1, plus: 5, kind: 'strafer', count: 1, from: { air: -1 } },
      { at: 1, plus: 3, kind: 'drone', count: 7, gap: 0.35, from: base(0), aim: 'lead' },
      { at: 1, plus: 8, kind: 'drone', count: 7, gap: 0.35, from: base(0), aim: 'rear' },
    ],
    replaces: { drones: 4, ballistic: 11, guided: 6, extras: { cluster: 1 } },
    calm: 6,
  },
];

/** Chapter 4, Open War (log v53, docs/design/v3-ch4-coves.md): the Coves.
 *  Four smugglers' coves hide fast boats two seconds from the lane: three in
 *  the enemy's north shore (bases 4-6: the north-west (381, 150), the
 *  north-middle (911, 150), the north-east (1401, 150)) and one in the south
 *  shore by the delivery end (base 7: (1238, 820), on the ships' own side).
 *  A boat takes two hits and rams for two. From wave 4 some come out as
 *  fire ships (three hits): where one is sunk, or where it rams, its fireball
 *  burns on the water, so it wants sinking far out, at the cove mouth, not
 *  on the lane. The silos: the far north-west (base 0: drones, shells), the
 *  north-middle (base 1: guided, supersonic), the north-east (base 2:
 *  heavies, clusters), the south-east shore (base 3: guided, shells,
 *  motherships). The danger is the east, where the north-east cove and the
 *  south cove face each other across the lane by the delivery end; the
 *  safe stretch the west, the way in, under the far north-west silo. */
const COVES_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'coves-white-wake',
    map: 'coves',
    waves: [1],
    role: 'teach',
    name: 'White wake',
    callout: 'Boats from the cove',
    premise: 'Two fast boats dart out of the north-east cove and run west down the lane at the ships coming in, a white wake ahead of each, while drones come off the far silo at the lead ship.',
    decision: 'The first look at the map: a boat is out of its cove and at a ship in two seconds; the wake is the warning.',
    counters: 'The boats as they clear the cove mouth, two hits each; the drones after.',
    succeeds: 'Nothing is sunk on wave 1; the coves read as where the boats come from.',
    notes: {
      sites: 'The north-east cove (1401, 150; fast boats), the far north-west silo (180, 100; drones).',
      target: 'The ships coming in (the boats: a long run from the east, a wake to see); the lead ship (the drones).',
      usesMap: 'Shows the map on wave 1: boats out of a cove in the shore, on the water, with a white wake; a long run on wave 1, a short one later.',
    },
    beats: [
      { at: 0.2, kind: 'fastboat', count: 1, from: base(6), aim: 'rear' },
      { at: 0.45, kind: 'fastboat', count: 1, from: base(6), aim: 'rear' },
      { at: 0.55, kind: 'drone', count: 3, gap: 0.5, from: base(0), aim: 'lead' },
    ],
    replaces: { drones: 3, extras: { fastboat: 2 } },
  },
  {
    id: 'coves-cove-by-cove',
    map: 'coves',
    waves: [2],
    role: 'teach',
    name: 'Cove by cove',
    callout: 'Boats along the shore',
    premise: 'As the ships sail east a boat comes out of the north-west cove behind the lead ship, then one out of the north-east cove ahead of the ships coming in, each a run along the lane, while a shell from the far silo falls on the ship halfway along.',
    decision: 'Which cove is next? The boats come where the ships are; a shot kept back for the next cove mouth is a ship saved.',
    counters: 'Each boat as it leaves its cove; the shell as it climbs.',
    succeeds: 'No ship lost on wave 2 in most runs; the player starts watching the cove mouths.',
    notes: {
      sites: 'The north-west cove (381, 150) and the north-east cove (1401, 150), one fast boat each; the far north-west silo (a shell, drones).',
      target: 'The lead ship from the north-west cove behind it, then the ships coming in from the north-east cove ahead of them (a run along the lane each); the ship halfway along (the shell).',
      usesMap: 'The coves along the north shore in turn, following the convoy east; in place of the wave\'s own fast boats and a shell.',
    },
    beats: [
      { at: 0.35, kind: 'fastboat', count: 1, from: base(4), aim: 'lead' },
      { at: 0.7, kind: 'fastboat', count: 1, from: base(6), aim: 'rear' },
      { at: 0.35, kind: 'ballistic', count: 1, from: base(0), aim: 'mid' },
      { at: 0.6, kind: 'drone', count: 3, gap: 0.35, from: base(0) },
    ],
    replaces: { ballistic: 3, extras: { fastboat: 3 } },
  },
  {
    id: 'coves-south-cove',
    map: 'coves',
    waves: [3],
    role: 'teach',
    name: 'The south cove',
    callout: 'Boats from both shores',
    premise: 'A speedboat rushes the lead ship from the north-east cove, then a gunboat comes out of the south cove, on the ships\' own side: it locks the ship halfway along, sails beside it and shells it until it sinks. A guided missile off the north shore follows them.',
    decision: 'The first stakes: a speedboat that will blow and a gunboat that will not let go. Which first?',
    counters: 'The speedboat as it leaves its cove; the gunboat before it is alongside (once it is, it shells until it is sunk); the missile after.',
    succeeds: 'A close call at the delivery end in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The north-east cove (1401, 150) and the south cove (1238, 820; on the ships\' own side), a fast boat each, and a second out of the south cove; the north-middle silo (640, 100; a guided missile, a long flight).',
      target: 'The lead ship, in the east (the danger stretch; the north-east cove\'s boat, the missile); the ship halfway along and the ships coming in (the south cove\'s boats, from the ships\' own side).',
      usesMap: 'The map\'s danger stretch: the two coves face each other across the lane by the delivery end; in place of the wave\'s own fast boats and guided missile.',
    },
    beats: [
      { at: 0.35, kind: 'fastboat', count: 1, from: base(6), aim: 'lead' },
      { at: 0.35, plus: 2.5, kind: 'fastboat', count: 1, from: base(7), aim: 'mid', boat: 'gun' },
      { at: 0.35, plus: 5, kind: 'guided', count: 1, from: base(1), aim: 'lead' },
      { at: 0.75, kind: 'fastboat', count: 1, from: base(7), aim: 'rear' },
      { at: 0.15, kind: 'drone', count: 3, gap: 0.35, from: base(0) },
      { at: 0.55, kind: 'drone', count: 2, gap: 0.35, from: base(0), aim: 'rear' },
    ],
    replaces: { guided: 1, ballistic: 5, extras: { fastboat: 3 } },
  },
  {
    id: 'coves-fire-ship',
    map: 'coves',
    waves: [4],
    role: 'combine',
    name: 'Fire ship',
    callout: 'A fire ship',
    premise: 'A fire ship comes out of the north-middle cove at the ship halfway along: three hits, and where it is sunk or rams it burns on the water; drones come at the same ship, and a cluster off the north-east silo at the lead ship.',
    decision: 'Sink the fire ship at the cove mouth, far from the lane, or it burns where the ships sail. Is it worth the shots before the drones?',
    counters: 'The fire ship as it leaves the cove (sunk there, its fire is off the lane), the cluster before it splits, the drones.',
    succeeds: 'The fire ship is sunk before the lane in most runs; no ship lost in most runs.',
    notes: {
      sites: 'The north-middle cove (911, 150; a fire ship), the far north-west silo (drones), the north-east silo (1150, 100; a cluster).',
      target: 'The ship halfway along (the fire ship, the drones); the lead ship (the cluster).',
      usesMap: 'The signature\'s first wave: a cove\'s boat that burns where it is stopped, so the cove mouth is the place to stop it; in place of the wave\'s own fast boat and cluster.',
    },
    beats: [
      { at: 0.3, kind: 'fastboat', count: 1, from: base(5), aim: 'mid', fire: true },
      { at: 0.3, plus: 1, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.65, kind: 'cluster', count: 1, from: base(2), aim: 'lead' },
      { at: 0.85, kind: 'drone', count: 3, gap: 0.35, from: base(0) },
      { at: 0.5, kind: 'drone', count: 3, gap: 0.35, from: base(0), aim: 'rear' },
    ],
    replaces: { drones: 4, ballistic: 6, extras: { fastboat: 1, cluster: 1 } },
  },
  {
    id: 'coves-two-ends',
    map: 'coves',
    waves: [5],
    role: 'combine',
    name: 'Both ends',
    callout: 'Shells and boats',
    premise: 'Shells from the far silo fall on the ships coming in while a speedboat comes out of the north-east cove at the lead ship and a gunboat out of the south cove locks the ship halfway along: the two ends of the convoy at once.',
    decision: 'The shells at the back or the boats at the front?',
    counters: 'The shells as they climb (long warning), the boats as they leave the coves (short).',
    succeeds: 'A close call at one end in most runs; a good player loses under a ship.',
    notes: {
      sites: 'The far north-west silo (shells, drones), the north-east cove and the south cove (fast boats).',
      target: 'The ships coming in (the shells); the lead ship (the north-east cove\'s boat); the ship halfway along (the south cove\'s boat, a run up the lane, and the drones).',
      usesMap: 'The far silo\'s long flight against the coves\' short run, at the two ends of the convoy; in place of the wave\'s own shells and fast boats.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 2, gap: 1.2, from: base(0), aim: 'rear' },
      { at: 0.3, plus: 2, kind: 'fastboat', count: 1, from: base(6), aim: 'lead' },
      { at: 0.3, plus: 2.5, kind: 'fastboat', count: 1, from: base(7), aim: 'mid', boat: 'gun' },
      { at: 0.7, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.1, kind: 'drone', count: 3, gap: 0.35, from: base(0) },
      { at: 0.5, kind: 'drone', count: 2, gap: 0.35, from: base(0), aim: 'lead' },
    ],
    replaces: { ballistic: 6, guided: 1, drones: 5, extras: { fastboat: 2 } },
  },
  {
    id: 'coves-periscope',
    map: 'coves',
    waves: [6],
    role: 'combine',
    name: 'Periscope by the cove',
    callout: 'A periscope by the cove',
    premise: 'A sub surfaces off the north-east cove and lobs two shells back up the lane at the ship halfway along, while a rocket boat creeps out of the north-west cove and takes station off the ships coming in: slow, hard to sink, and its red rockets cannot be shot.',
    decision: 'The middle or the back: the sub\'s shells, or the rocket boat at the way in, which takes nine hits and shells the convoy from far off?',
    counters: 'The shells from the sub as they climb; the rocket boat itself (only the boat can be stopped, not its rockets).',
    succeeds: 'A close call at one end in most runs.',
    notes: {
      sites: 'The sub spot off the north-east cove (1520, 262; 2 shells), the north-west cove (381, 150; a fast boat), the far north-west silo (drones).',
      target: 'The ship halfway along (the sub\'s shells, a long lob from the east); the ships coming in (the boat, the drones).',
      usesMap: 'Both ends of the convoy at once (rule g-split): the sub by the danger stretch, a boat at the way in; in place of the wave\'s own shells, clusters and a fast boat (drones in their place).',
    },
    beats: [
      { at: 0.35, kind: 'ballistic', count: 2, gap: 1.4, from: sub(1), aim: 'mid' },
      { at: 0.4, kind: 'fastboat', count: 1, from: base(4), aim: 'rear', boat: 'rocket' },
      { at: 0.75, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.1, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
      { at: 0.55, kind: 'drone', count: 3, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.9, kind: 'drone', count: 2, gap: 0.35, from: base(0) },
      { at: 0.35, kind: 'drone', count: 3, gap: 0.35, from: base(0), aim: 'lead' },
    ],
    replaces: { ballistic: 9, guided: 2, drones: 4, extras: { fastboat: 1, cluster: 2, mothership: 1 } },
  },
  {
    id: 'coves-crossfire',
    map: 'coves',
    waves: [7],
    role: 'escalate',
    name: 'Fire from both shores',
    callout: 'Fire from both shores',
    premise: 'A cluster off the north-east silo splits over the ship halfway along, and as it does a fire ship comes out of the north-east cove at the lead ship and a gunboat out of the south cove, from both sides of the lane.',
    decision: 'The cluster first, or the boats? Sunk near the lane, a fire ship burns where the next ships sail; the gunboat is on the lead ship in seconds.',
    counters: 'The cluster before it splits; the fire ships at the cove mouths, one each side.',
    succeeds: 'A close call in the east in most runs; one fire ship burns on the lane in some.',
    notes: {
      sites: 'The north-east silo (1150, 100; a cluster), the north-east cove and the south cove (a fire ship each), the far north-west silo (drones).',
      target: 'The ship halfway along (the cluster); the lead ship (the fire ships), in the east; any ship (the drones).',
      usesMap: 'The danger stretch\'s two coves face to face, fire ships from both; in place of the wave\'s own cluster and fast boats.',
    },
    beats: [
      { at: 0.3, kind: 'cluster', count: 1, from: base(2), aim: 'mid' },
      { at: 0.3, plus: 3, kind: 'fastboat', count: 1, from: base(6), aim: 'lead', fire: true },
      { at: 0.3, plus: 3.5, kind: 'fastboat', count: 1, from: base(7), aim: 'lead', boat: 'gun' },
      { at: 0.65, kind: 'drone', count: 6, gap: 0.35, from: base(0) },
      { at: 0.1, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.85, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.4, kind: 'drone', count: 6, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.2, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'lead' },
      { at: 0.75, kind: 'drone', count: 2, gap: 0.35, from: base(0), aim: 'mid' },
    ],
    replaces: { drones: 6, ballistic: 9, guided: 6, extras: { cluster: 2, fastboat: 2 } },
  },
  {
    id: 'coves-north-shore',
    map: 'coves',
    waves: [8],
    role: 'escalate',
    name: 'The whole north shore',
    callout: 'Every north cove',
    premise: 'All three north coves send boats at once, a fire ship out of the middle one at the ship passing it, a gunboat out of the west one at the lead ship and a speedboat out of the east one at the ships coming in, while a guided missile comes off the south-east shore at the lead ship.',
    decision: 'Three coves at once along the convoy: which ship do you save?',
    counters: 'The fire ship at the cove mouth, then the boats nearest their ships; the missile.',
    succeeds: 'A close call along the convoy in most runs.',
    notes: {
      sites: 'The north-west, north-middle and north-east coves (fast boats; the middle one a fire ship), the south-east shore silo (a guided missile), the far north-west silo (drones).',
      target: 'The ship nearest the north-middle cove (the fire ship); the lead ship and the ships coming in (the outer coves\' boats, a run along the lane); the lead ship (the missile); the ship halfway along (the drones).',
      usesMap: 'The whole north shore\'s coves at once, along the convoy; in place of the wave\'s own fast boats and guided missiles.',
    },
    beats: [
      { at: 0.4, kind: 'fastboat', count: 1, from: base(4), aim: 'lead', boat: 'gun' },
      { at: 0.4, kind: 'fastboat', count: 1, from: base(5), aim: 'near', fire: true },
      { at: 0.4, kind: 'fastboat', count: 1, from: base(6), aim: 'rear' },
      { at: 0.4, plus: 1, kind: 'drone', count: 2, gap: 0.35, from: base(0) },
      { at: 0.4, plus: 3, kind: 'guided', count: 1, from: base(3), aim: 'lead' },
      { at: 0.75, kind: 'drone', count: 6, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.1, kind: 'drone', count: 7, gap: 0.35, from: base(0) },
      { at: 0.9, kind: 'drone', count: 6, gap: 0.35, from: base(0) },
      { at: 0.25, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'lead' },
    ],
    replaces: { guided: 8, drones: 4, ballistic: 11, extras: { fastboat: 5, cluster: 2 } },
  },
  {
    id: 'coves-facing',
    map: 'coves',
    waves: [9],
    role: 'escalate',
    name: 'Face to face',
    callout: 'Both coves at once',
    premise: 'A speedboat from the north-east cove and a gunboat from the south cove at once at the ships passing between them, then a pair of speedboats down the lane, while shells from the far silo fall on the ships coming in.',
    decision: 'Four boats from two sides by the delivery end, shells at the back: which end do you hold?',
    counters: 'The boats as they leave the coves, one side then the other; the shells as they climb.',
    succeeds: 'A close call in the east in most runs; wave 10 is still the hardest.',
    notes: {
      sites: 'The north-east cove (1401, 150) and the south cove (1238, 820), two fast boats each; the far north-west silo (shells, drones).',
      target: 'The ship nearest each cove as its first boat leaves (the ships between the two coves: the danger stretch); the ships coming in (each cove\'s second boat, a run down the lane, and the shells).',
      usesMap: 'The danger stretch at its fullest, its two coves face to face; in place of the wave\'s own fast boats, motherships, shells, clusters and guided missiles (drones in their place).',
    },
    beats: [
      { at: 0.3, kind: 'fastboat', count: 1, from: base(6), aim: 'near' },
      { at: 0.3, plus: 0.6, kind: 'fastboat', count: 1, from: base(7), aim: 'near', boat: 'gun' },
      { at: 0.3, plus: 3, kind: 'fastboat', count: 1, from: base(6), aim: 'rear' },
      { at: 0.3, plus: 3.6, kind: 'fastboat', count: 1, from: base(7), aim: 'rear' },
      { at: 0.6, kind: 'ballistic', count: 2, gap: 1, from: base(0), aim: 'rear' },
      { at: 0.1, kind: 'drone', count: 6, gap: 0.35, from: base(0) },
      { at: 0.45, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      { at: 0.85, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.7, kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'lead' },
    ],
    replaces: { ballistic: 11, guided: 9, extras: { fastboat: 4, mothership: 2, cluster: 2 } },
  },
  {
    id: 'coves-every-cove',
    map: 'coves',
    waves: [10],
    role: 'climax',
    name: 'Every cove',
    callout: 'Every cove at once',
    premise: 'Once the wave\'s own fire is spent, a breath, then all four coves empty at once: fire ships out of the north-east and south coves, a gunboat and a rocket boat out of the others, all at the convoy, and a guided missile off the north-middle silo at the lead ship.',
    decision: 'Everything the coves hold at once: which fire ship do you sink first, and where?',
    counters: 'The fire ships at the cove mouths, the boats nearest their ships, the missile.',
    succeeds: 'A close call in most runs; the climax is the hardest wave, not a wall.',
    notes: {
      sites: 'All four coves (the north-east and south coves fire ships, the north-west and north-middle fast boats), the north-middle silo (640, 100; a guided missile), the far north-west silo (drones, before the calm), after the wave\'s own fire and a calm.',
      target: 'The ship nearest each of the two facing coves (the fire ships) and the north-middle cove (its boat); the lead ship (the north-west cove\'s boat, along the lane, and the missile).',
      usesMap: 'The map\'s problem at its hardest, every cove at once; in place of the wave\'s own fast boats and a guided missile; the climax may reach the safe stretch.',
    },
    beats: [
      { at: 1, plus: 1, kind: 'fastboat', count: 1, from: base(4), aim: 'lead', boat: 'gun' },
      { at: 1, plus: 1, kind: 'fastboat', count: 1, from: base(5), aim: 'near', boat: 'rocket' },
      { at: 1, plus: 2, kind: 'drone', count: 2, gap: 0.35, from: base(0) },
      { at: 1, plus: 1.5, kind: 'fastboat', count: 1, from: base(6), aim: 'near', fire: true },
      { at: 1, plus: 1.5, kind: 'fastboat', count: 1, from: base(7), aim: 'near', fire: true },
      { at: 1, plus: 4, kind: 'guided', count: 1, from: base(1), aim: 'lead' },
      { at: 0.3, kind: 'drone', count: 6, gap: 0.35, from: base(0), aim: 'mid' },
      { at: 0.1, kind: 'drone', count: 6, gap: 0.35, from: base(0) },
      { at: 0.5, kind: 'drone', count: 6, gap: 0.35, from: base(0) },
      { at: 0.7, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'rear' },
      { at: 0.2, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'lead' },
      { at: 0.6, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'mid' },
    ],
    replaces: { guided: 11, drones: 6, ballistic: 14, extras: { fastboat: 6, cluster: 3 } },
    calm: 6,
  },
];

/** Chapter 4's Delta (log v69, docs/design/v3-ch4-delta.md): one very long
 *  river, about three times the usual lane. The ships come in on the north
 *  leg heading east, turn at the east bend, sail the middle leg west past
 *  the carrier's bay, turn at the west bend and sail the south leg east to
 *  the delivery: nothing to switch, everything to cover. Each stretch has
 *  its own silo (the north coast over the first leg, the island between
 *  the first two legs, the islets either side of the carrier's bay, the
 *  south-east marsh behind the last stretch), so a wave's fire comes at
 *  the ships on whichever leg it is nearest and the convoy is under fire
 *  for the whole run. From wave 4 the wave's new enemies are Rocket Trucks
 *  on the banks (MAP_SIGNATURE), a truck over every leg. The danger stretch
 *  is the island's, where its two silos are point-blank on the north and
 *  middle legs at once; the safe stretch the south leg's east end. Bases
 *  counted from 0 here: 0 the north-west coast silo (190, 74; drones,
 *  shells), 1 the north-middle coast silo (640, 66; guided, supersonic), 2
 *  the north-east coast silo (1090, 70; heavies, shells), 3 the island's
 *  west silo (520, 322; clusters, drones), 4 the island's east silo (1000,
 *  322; guided, heavies, motherships), 5 the east islet's silo (1330, 582;
 *  drones, clusters, shells), 6 the west islet's silo (360, 582; guided,
 *  shells), 7 the south-east marsh silo (1440, 842; guided, shells,
 *  supersonics). No sub spots: the delta is too shallow. */
const DELTA_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'delta-long-river',
    map: 'delta',
    waves: [1],
    role: 'teach',
    name: 'The long river',
    callout: 'Drones all along the river',
    premise: 'Drones come off the west islet at the ship furthest down the river, then off the east islet at the ship halfway along and the lead ship again: a long flight each, the river the length it is.',
    decision: 'The first look at the map: the river is three times the usual length, and every stretch has its own silo.',
    counters: 'Each string of drones as it leaves its silo; the ships on the next leg are already under the next.',
    succeeds: 'Nothing is sunk on wave 1; the river reads as one long run under fire.',
    notes: {
      sites: 'The island\'s west and east silos (drones), in the middle of the river: every drone has a long flight to the ships at its ends.',
      target: 'The ship furthest along (the west islet\'s silo, then the east islet\'s again) and the ship halfway along (the east islet\'s).',
      usesMap: 'Shows the map on wave 1: three stretches of one river, each under its own silo, the length itself the problem.',
    },
    beats: [
      { at: 0.15, kind: 'drone', count: 3, gap: 0.6, from: base(6), aim: 'lead' },
      { at: 0.45, kind: 'drone', count: 3, gap: 0.6, from: base(5), aim: 'mid' },
      { at: 0.75, kind: 'drone', count: 2, gap: 0.6, from: base(5), aim: 'lead' },
    ],
    replaces: { drones: 8 },
  },
  {
    id: 'delta-round-the-bend',
    map: 'delta',
    waves: [2],
    role: 'teach',
    name: 'Round the bend',
    callout: 'Shells at the bends',
    premise: 'A shell off the north-east coast falls on the ship halfway along and a second off the west islet on the ship furthest along, while drones come off the east islet at the ships on the north leg.',
    decision: 'Which leg first: the ships far down the river, or the ones just turning?',
    counters: 'Each shell as it climbs; the drones.',
    succeeds: 'No ship lost on wave 2 in most runs; the player sees fire on two legs at once.',
    notes: {
      sites: 'The north-east coast silo (a shell), the west islet\'s silo (a shell), the east islet\'s silo (drones).',
      target: 'The ship halfway along (the first shell), the ship furthest along (the second), the ships on the north leg (the drones).',
      usesMap: 'The river doubles back: the ship halfway along and the one furthest along are on different legs, and so is the fire.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 1, from: base(2), aim: 'mid' },
      { at: 0.55, kind: 'ballistic', count: 1, from: base(6), aim: 'lead' },
      { at: 0.6, kind: 'drone', count: 4, gap: 0.4, from: base(5), aim: 'mid' },
    ],
    replaces: { drones: 4, ballistic: 2 },
  },
  {
    id: 'delta-island-guns',
    map: 'delta',
    waves: [3],
    role: 'teach',
    name: 'Between two legs',
    callout: 'Shells from the island',
    premise: 'The island between the north and middle legs shells the ship nearest it, point-blank, and a guided missile off the north-middle coast comes at the ships coming in.',
    decision: 'The first stakes: the island is 130 px from two legs at once. Save your shots for it, or for the missile?',
    counters: 'The shells as they climb, the missile as it leaves the coast.',
    succeeds: 'A close call along the island in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The island\'s west silo (shells), the north-middle coast silo (a guided missile), the east islet\'s silo (drones).',
      target: 'The ship nearest the island\'s west silo (the shells, a short flight); the ships coming in (the missile, a long flight over the first leg).',
      usesMap: 'The island is the danger stretch: its silos are point-blank on both the north and the middle legs, with no warning to speak of.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 2, gap: 1.2, from: base(3), aim: 'near' },
      { at: 0.6, kind: 'guided', count: 1, from: base(1), aim: 'rear' },
      { at: 0.85, kind: 'drone', count: 4, gap: 0.5, from: base(5), aim: 'mid' },
    ],
    replaces: { ballistic: 6, guided: 1 },
  },
  {
    id: 'delta-truck-bank',
    map: 'delta',
    waves: [4],
    role: 'combine',
    name: 'Trucks on the bank',
    callout: 'A truck on the bank',
    premise: 'A Rocket Truck drives down to the bank over one leg and raises its launcher; shells off the north coast and drones off the island come at the ships on the legs either side of it.',
    decision: 'The signature\'s first wave: a truck on the bank over a leg you cannot reach with a rocket of your own. Kill the truck before its rockets, or the missiles first?',
    counters: 'The truck while its ring fills (four hits); the shells as they climb; the drones.',
    succeeds: 'The truck is down before its second salvo in most runs; no ship lost in most runs.',
    notes: {
      sites: 'A pop-up road to a bank over one of the river\'s legs (the signature\'s first truck, with the wave), the north coast\'s silos (shells), the west islet\'s silo (drones).',
      target: 'The ship nearest the truck (its salvos); the ship halfway along (the shells); the ships nearest the island (the drones).',
      usesMap: 'The signature\'s first wave: a truck on a bank beside the long river, one more stretch of the run with a gun on it; in place of the wave\'s own shells, a guided missile and drones.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 1, from: base(0), aim: 'rear' },
      { at: 0.55, kind: 'ballistic', count: 1, from: base(2), aim: 'mid' },
      { at: 0.65, kind: 'drone', count: 4, gap: 0.5, from: base(6), aim: 'mid' },
      { at: 0.85, kind: 'drone', count: 3, gap: 0.5, from: base(5), aim: 'lead' },
    ],
    replaces: { ballistic: 8, guided: 1 },
  },
  {
    id: 'delta-both-ends',
    map: 'delta',
    waves: [5],
    role: 'combine',
    name: 'Both ends',
    callout: 'A shell and a cluster',
    premise: 'A shell off the north-west coast falls on the ships coming in while a cluster off the east islet and a guided missile off the south-east marsh go for the ship furthest along: the head and the tail of a convoy five thousand pixels long.',
    decision: 'The river\'s start or its end: which first? Nothing can cover both.',
    counters: 'The shell as it climbs, the cluster before it splits, the missile.',
    succeeds: 'A close call at one end in most runs; one ship lost at most.',
    notes: {
      sites: 'The north-west coast silo (a shell, drones), the east islet\'s silo (a cluster), the south-east marsh silo (a guided missile), the west islet\'s silo (drones).',
      target: 'The ships coming in (the shell); the ship furthest along (the cluster, the missile); any ship (the drones).',
      usesMap: 'Front and rear of the convoy at once (rule g-split): the convoy is spread over the whole river, so its two ends are two fronts.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 1, from: base(0), aim: 'rear' },
      { at: 0.3, plus: 2, kind: 'cluster', count: 1, from: base(5), aim: 'lead' },
      { at: 0.7, kind: 'guided', count: 1, from: base(7), aim: 'lead' },
      { at: 0.5, kind: 'drone', count: 5, gap: 0.5, from: base(6), aim: 'mid' },
      { at: 0.85, kind: 'drone', count: 4, gap: 0.35, from: base(5), aim: 'mid' },
    ],
    replaces: { ballistic: 8, guided: 2, extras: { cluster: 1 } },
  },
  {
    id: 'delta-island',
    map: 'delta',
    waves: [6],
    role: 'combine',
    name: 'The island between',
    callout: 'Fire from the island',
    premise: 'The island between the north and middle legs fires both ways: a cluster at the ship halfway along, a guided missile at the ship nearest its east silo and shells off the north-east coast, while drones come off the north-west.',
    decision: 'The island covers two legs: which one do you cover while it reloads?',
    counters: 'The cluster before it splits, the missiles, the shells.',
    succeeds: 'A close call in most runs; a good player keeps the island\'s ships whole.',
    notes: {
      sites: 'The island\'s west silo (a cluster, drones), the island\'s east silo (a guided missile), the north-east coast silo (shells), the north-west coast silo (a shell).',
      target: 'The ship halfway along (the cluster, the drones); the ship nearest the island\'s east silo (the missile, the shells).',
      usesMap: 'The island sits between two legs and fires at both; the south leg is out of its reach, not the others\'.',
    },
    beats: [
      { at: 0.25, kind: 'cluster', count: 1, from: base(3), aim: 'mid' },
      { at: 0.4, kind: 'guided', count: 1, from: base(4), aim: 'near' },
      { at: 0.55, kind: 'ballistic', count: 1, from: base(2), aim: 'near' },
      { at: 0.7, kind: 'ballistic', count: 1, from: base(2), aim: 'near' },
      { at: 0.75, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 0.87, kind: 'drone', count: 2, gap: 0.5, from: base(6) },
      { at: 0.15, kind: 'drone', count: 3, gap: 0.5, from: base(6), aim: 'rear' },
      { at: 0.27, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
    ],
    replaces: { ballistic: 11, guided: 2, extras: { cluster: 1 } },
  },
  {
    id: 'delta-down-the-river',
    map: 'delta',
    waves: [7],
    role: 'escalate',
    name: 'Down the whole river',
    callout: 'Supersonic from the coast',
    premise: 'The north-middle silo locks a supersonic missile on the ship furthest along, a long flight down the whole river, then guided missiles at the ships coming in, while the east islet shells the ships on the middle leg.',
    decision: 'The long flight and the short one at once: the supersonic is slow to arrive, the shells are not.',
    counters: 'The supersonic as it lifts off, the missiles, the shells.',
    succeeds: 'A close call in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The north-middle coast silo (a supersonic, guided missiles), the east islet\'s silo (shells), the west islet\'s silo (drones).',
      target: 'The ship furthest along (the supersonic, a flight across the whole map); the ships coming in (the missiles, the drones); the ship nearest the east islet (the shells).',
      usesMap: 'The river is long enough that a supersonic fired at its far end has seconds of warning and a long way to go; the islet\'s shells have none.',
    },
    beats: [
      { at: 0.3, kind: 'supersonic', count: 1, from: base(1), aim: 'lead' },
      { at: 0.3, plus: 3, kind: 'guided', count: 1, from: base(1), aim: 'rear' },
      { at: 0.5, kind: 'ballistic', count: 2, gap: 1, from: base(5), aim: 'near' },
      { at: 0.65, kind: 'guided', count: 1, from: base(6), aim: 'near' },
      { at: 0.7, kind: 'drone', count: 3, gap: 0.5, from: base(6), aim: 'rear' },
      { at: 0.82, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 0.15, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 0.27, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 0.9, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 1, kind: 'drone', count: 2, gap: 0.5, from: base(6) },
    ],
    replaces: { ballistic: 11, guided: 5, drones: 8, extras: { supersonic: 1 } },
  },
  {
    id: 'delta-every-leg',
    map: 'delta',
    waves: [8],
    role: 'escalate',
    name: 'Every leg',
    callout: 'Fire on every leg',
    premise: 'Each leg gets its own: shells off the north coast at the ship nearest it, a cluster off the island at the ship halfway along, guided missiles from the south-east marsh at the ship furthest along, and shells off the west islet at the south leg.',
    decision: 'No stretch of the river is quiet: which one do you cover?',
    counters: 'The shells, the cluster, the missiles in turn.',
    succeeds: 'A close call in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The north-east coast silo (shells), the island\'s west silo (a cluster), the south-east marsh silo (guided missiles), the west islet\'s silo (shells), the north-west coast silo and the island (drones).',
      target: 'The ship nearest the north coast (the shells); the ship halfway along (the cluster); the ship furthest along (the missiles); the ship nearest the west islet (its shells); the ships coming in (the drones).',
      usesMap: 'All three legs under fire at once: with the convoy strung along five thousand pixels, no one finger covers the river.',
    },
    beats: [
      { at: 0.25, kind: 'ballistic', count: 2, gap: 0.9, from: base(2), aim: 'near' },
      { at: 0.4, kind: 'cluster', count: 1, from: base(3), aim: 'mid' },
      { at: 0.55, kind: 'guided', count: 1, from: base(7), aim: 'lead' },
      { at: 0.45, kind: 'ballistic', count: 1, from: base(6), aim: 'near' },
      { at: 0.8, kind: 'drone', count: 4, gap: 0.5, from: base(6), aim: 'rear' },
      { at: 0.92, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 0.2, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 0.32, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 0.5, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 0.62, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
    ],
    replaces: { ballistic: 14, guided: 6, drones: 6, extras: { cluster: 1 } },
  },
  {
    id: 'delta-trucks-and-raid',
    map: 'delta',
    waves: [9],
    role: 'escalate',
    name: 'Trucks and a raid',
    callout: 'Two trucks and a raid',
    premise: 'Two Rocket Trucks take the banks over the ships on the island\'s legs while a raid off the north-west coast and the north-middle silo comes at the ships coming in, and the island shells the ships in the east bend.',
    decision: 'Two trucks and a raid on the way in: the trucks have the better angle, the raid the numbers.',
    counters: 'The trucks while their rings fill, then the raid on the ships coming in.',
    succeeds: 'Most of the raid is shot down; a run that stops the trucks first keeps the island\'s legs whole.',
    notes: {
      sites: 'The signature\'s trucks (pop-up roads over the island\'s two legs), the north-west coast silo (shells), the north-middle silo (a guided missile), the west islet\'s silo (drones).',
      target: 'The ships nearest the trucks (their salvos); the ships coming in (the raid).',
      usesMap: 'A preview of the boss: fire along the whole river in turn, and the convoy strung out under it.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 1, from: base(3), aim: 'near' },
      { at: 0.3, plus: 3, kind: 'drone', count: 3, gap: 0.5, from: base(6), aim: 'rear' },
      { at: 0.3, plus: 6, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 0.3, plus: 4, kind: 'guided', count: 1, from: base(1), aim: 'rear' },
      { at: 0.3, plus: 5, kind: 'ballistic', count: 1, from: base(0), aim: 'rear' },
      { at: 0.1, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 0.22, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 0.75, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 0.87, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
    ],
    replaces: { ballistic: 14, guided: 6 },
  },
  {
    id: 'delta-the-long-run',
    map: 'delta',
    waves: [10],
    role: 'climax',
    name: 'The long run',
    callout: 'Fire the whole length of the river',
    premise: 'Once the wave\'s own fire is spent, a breath, then every silo on the river fires in turn, west to east, each at the ships nearest it: the coast, the island, the islets and the marsh, the whole length of the run.',
    decision: 'Everything the delta has, down its whole length: the map\'s question at its hardest.',
    counters: 'Each silo\'s fire as it comes, nearest first; the trucks on the banks.',
    succeeds: 'A close call in most runs; the climax is the hardest wave, not a wall.',
    notes: {
      sites: 'All eight silos in turn (the coast\'s three, the island\'s two, the islets\' two, the marsh), after the wave\'s own fire and a calm.',
      target: 'The ship nearest each silo as it fires, the ships coming in (the north-west raid).',
      usesMap: 'The map\'s problem at its hardest: the whole river under fire from end to end; the climax may reach the safe stretch.',
    },
    beats: [
      { at: 1, plus: 1, kind: 'ballistic', count: 2, gap: 0.8, from: base(0), aim: 'near' },
      { at: 1, plus: 3, kind: 'guided', count: 1, from: base(1), aim: 'near' },
      { at: 1, plus: 5, kind: 'ballistic', count: 2, gap: 0.8, from: base(2), aim: 'near' },
      { at: 1, plus: 6, kind: 'cluster', count: 1, from: base(3), aim: 'near' },
      { at: 1, plus: 8, kind: 'guided', count: 1, from: base(4), aim: 'near' },
      { at: 1, plus: 9, kind: 'cluster', count: 1, from: base(5), aim: 'near' },
      { at: 1, plus: 11, kind: 'guided', count: 1, from: base(6), aim: 'near' },
      { at: 1, plus: 12, kind: 'guided', count: 1, from: base(7), aim: 'near' },
      { at: 1, plus: 4, kind: 'drone', count: 3, gap: 0.5, from: base(6), aim: 'rear' },
      { at: 1, plus: 8, kind: 'drone', count: 3, gap: 0.5, from: base(6), aim: 'near' },
      { at: 0.2, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 0.32, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 0.5, kind: 'drone', count: 3, gap: 0.5, from: base(6) },
      { at: 0.62, kind: 'drone', count: 2, gap: 0.5, from: base(6) },
    ],
    replaces: { ballistic: 17, guided: 9, extras: { cluster: 1 } },
    calm: 6,
  },
];

/** Dunmar Crossing's spotter beacon (log v58): four hits, three calls, the first 2 s
 *  after it is up, then every 4 s, each ship marked 1.6 s before. */
export const SPOTTER: BeaconCall = { hp: 4, calls: 3, first: 2, every: 4, charge: 1.6, life: 14 };
const cross = { water: 'cross' as const };

/** Dunmar Crossing (chapter 4, Open War; docs/design/v3-ch4-crossing.md,
 *  log v58): ten encounters, one a wave. Two convoys pass each other: the
 *  outbound one east down the north lane (lane 0) under the north shore's
 *  three silos, the inbound one west down the south lane (lane 1) past the
 *  south shore's two; each enters at the other's exit, and they cross in
 *  the middle by the carrier. From wave 4 spotter beacons rise in the
 *  water between the lanes where the next two ships pass and call shells
 *  on both. Bases (from 0): the north-west silo (280, 95), the north-middle
 *  (800, 90), the north-east (1320, 95), the south-west shore (560, 838),
 *  the south-east shore (1040, 838); sub spots at each end of the water
 *  between the lanes (200, 455) and (1420, 455). */
const CROSSING_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'crossing-two-fronts',
    map: 'crossing',
    waves: [1],
    role: 'teach',
    name: 'Two fronts',
    callout: 'Both ways at once',
    premise: 'Drones come off the north shore at the outbound ships halfway along, then at the inbound ships halfway along theirs: two convoys sailing opposite ways, both yours to cover.',
    decision: 'The first look: two convoys sail opposite ways, each coming in at the other\'s far end. Which lane first?',
    counters: 'One string of drones at each lane, as they come.',
    succeeds: 'Nothing is sunk on wave 1; the player sees both lanes as theirs to cover.',
    notes: {
      sites: 'The north-west silo (280, 95; drones) and the north-east silo (1320, 95; drones).',
      target: 'The outbound ship halfway along (lane 0), then the inbound ship halfway along (lane 1).',
      usesMap: 'Shows the map on wave 1: two convoys, each entering at the other\'s exit, so both edges of the screen are a front.',
    },
    beats: [
      { at: 0.2, kind: 'drone', count: 2, gap: 0.6, from: base(0), aim: 'mid', lane: 0 },
      { at: 0.5, kind: 'drone', count: 2, gap: 0.6, from: base(2), aim: 'mid', lane: 1 },
    ],
    replaces: { drones: 4 },
  },
  {
    id: 'crossing-shore-to-shore',
    map: 'crossing',
    waves: [2],
    role: 'teach',
    name: 'Shore to shore',
    callout: 'Shells from both shores',
    premise: 'A shell from the north shore falls on the outbound ship halfway along, and a moment later one from the south shore on the inbound ship halfway along: each shore has its own lane.',
    decision: 'Two shells, two lanes, a few seconds apart: one finger for both?',
    counters: 'Each shell as it climbs; the drones after.',
    succeeds: 'No ship lost on wave 2 in most runs; the player reads the south shore as a front too.',
    notes: {
      sites: 'The north-west silo (280, 95; a shell), the south-west shore silo (560, 838; a shell), the north-east silo (1320, 95; drones).',
      target: 'The outbound ship halfway along (lane 0, the north shore\'s shell); the inbound ship halfway along (lane 1, the south shore\'s); the inbound ships coming in (the drones).',
      usesMap: 'The two enemy shores, each over its own lane; in place of the wave\'s own shells and drones.',
    },
    beats: [
      { at: 0.35, kind: 'ballistic', count: 1, from: base(0), aim: 'mid', lane: 0 },
      { at: 0.35, plus: 2.5, kind: 'ballistic', count: 1, from: base(3), aim: 'mid', lane: 1 },
      { at: 0.65, kind: 'drone', count: 3, gap: 0.4, from: base(2), aim: 'mid', lane: 1 },
    ],
    replaces: { ballistic: 2, drones: 3 },
  },
  {
    id: 'crossing-meeting',
    map: 'crossing',
    waves: [3],
    role: 'teach',
    name: 'The meeting',
    callout: 'Where the convoys pass',
    premise: 'As the next two ships pass each other in the middle, a shell off the north shore and a guided missile off the south shore come at them, one from each side.',
    decision: 'The first stakes: the two ships passing are the target. Which do you cover?',
    counters: 'The shell as it climbs; the guided missile over the south lane.',
    succeeds: 'A close call at the crossing in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The north-west silo (280, 95; a shell, drones), the south-west shore silo (560, 838; a guided missile).',
      target: 'The next two ships to pass each other (the crossing): the one nearer each launcher.',
      usesMap: 'The crossing itself, where the two convoys pass by the carrier; in place of the wave\'s own shells, a guided missile and drones.',
    },
    beats: [
      { at: 0.4, kind: 'ballistic', count: 1, from: base(0), aim: 'cross' },
      { at: 0.4, plus: 1.5, kind: 'guided', count: 1, from: base(3), aim: 'cross' },
      { at: 0.7, kind: 'drone', count: 3, gap: 0.4, from: base(0), aim: 'mid', lane: 0 },
    ],
    replaces: { guided: 1, ballistic: 3, drones: 3 },
  },
  {
    id: 'crossing-spotter',
    map: 'crossing',
    waves: [4],
    role: 'combine',
    name: 'Spotter',
    callout: 'A spotter beacon',
    premise: 'A beacon rises in the water between the lanes where the next two ships will pass, marks the ship nearest it and calls a shell on it, three times; drones come at the inbound ships meanwhile, and a shell off the north shore at the outbound ship halfway along.',
    decision: 'Tap the beacon down (your Auto weapons can\'t), or shoot down each shell it calls on both lanes?',
    counters: 'The beacon with your own shots before its first call; the shells if it stays up.',
    succeeds: 'The beacon is down before its second call in most runs; no ship lost in most runs.',
    notes: {
      sites: 'A spotter beacon at the crossing (the water between the lanes), its shells off the shell silos nearest its ships (north-west, south-west shore); the north-east silo (drones), the south-east shore silo (a cluster), the north-west silo (a shell at the outbound ship halfway along).',
      target: 'The ship nearest the beacon at each call (either lane: they are passing); the inbound ships coming in (the drones); the next two ships to pass (the cluster).',
      usesMap: 'The signature\'s first wave: a spotter between the two lanes reaches both convoys as they cross; in place of the wave\'s own shells, a cluster and drones.',
    },
    beats: [
      { at: 0.3, kind: 'lure', count: 1, from: cross, beacon: SPOTTER },
      { at: 0.3, plus: 2, kind: 'drone', count: 4, gap: 0.4, from: base(2), aim: 'mid', lane: 1 },
      { at: 0.7, kind: 'cluster', count: 1, from: base(4), aim: 'cross' },
      { at: 0.55, kind: 'ballistic', count: 1, from: base(0), aim: 'mid', lane: 0 },
    ],
    replaces: { drones: 5, ballistic: 4, extras: { cluster: 1 } },
  },
  {
    id: 'crossing-both-edges',
    map: 'crossing',
    waves: [5],
    role: 'combine',
    name: 'Both edges',
    callout: 'Both ends at once',
    premise: 'Guided missiles come off the north shore at both convoys as they come in, the outbound in the west and, three seconds later, the inbound in the east, while drones come at the outbound ships ahead.',
    decision: 'The two ends of the screen at once: which way do you turn first?',
    counters: 'One missile, then the other (each a long flight from its silo); the drones.',
    succeeds: 'A close call at one end in most runs; a good player loses under a ship.',
    notes: {
      sites: 'The north-west silo (280, 95; a guided missile) and the north-east silo (1320, 95; a guided missile, drones).',
      target: 'The outbound ships coming in (lane 0, the west) and the inbound ships coming in (lane 1, the east), three seconds apart; the outbound lead ship (the drones).',
      usesMap: 'Two entries and two exits: both edges of the screen are a front at once (rule g-split); in place of the wave\'s own guided missiles, shells and drones.',
    },
    beats: [
      { at: 0.35, kind: 'guided', count: 1, from: base(0), aim: 'rear', lane: 0 },
      { at: 0.35, plus: 3, kind: 'guided', count: 1, from: base(2), aim: 'rear', lane: 1 },
      { at: 0.8, kind: 'drone', count: 4, gap: 0.4, from: base(2), aim: 'lead', lane: 0 },
    ],
    replaces: { guided: 2, ballistic: 3, drones: 4 },
  },
  {
    id: 'crossing-periscopes',
    map: 'crossing',
    waves: [6],
    role: 'combine',
    name: 'Periscopes at both ends',
    callout: 'Two periscopes',
    premise: 'Subs surface at both ends of the water between the lanes, each lobbing shells at the convoy coming in past it, the west one at the outbound ships and the east one at the inbound.',
    decision: 'Two subs, two salvos, either end: which salvo first?',
    counters: 'The shells as they climb, one end then the other.',
    succeeds: 'A close call at an end in most runs.',
    notes: {
      sites: 'The sub spots at the west and east ends of the water between the lanes (200, 455; 1420, 455; 2 shells each), the north-west silo (drones).',
      target: 'The outbound ships coming in (lane 0, the west sub) and the inbound ships coming in (lane 1, the east sub).',
      usesMap: 'Both entries at once, from the water between the lanes (rule g-split); in place of the wave\'s own shells and drones.',
    },
    beats: [
      { at: 0.35, kind: 'ballistic', count: 2, gap: 1.4, from: sub(0), aim: 'rear', lane: 0 },
      { at: 0.5, kind: 'ballistic', count: 2, gap: 1.4, from: sub(1), aim: 'rear', lane: 1 },
      { at: 0.75, kind: 'drone', count: 4, gap: 0.4, from: base(0), aim: 'mid', lane: 0 },
    ],
    replaces: { ballistic: 4, drones: 4 },
  },
  {
    id: 'crossing-two-spotters',
    map: 'crossing',
    waves: [7],
    role: 'escalate',
    name: 'Two spotters',
    callout: 'Two spotter beacons',
    premise: 'Two beacons rise a few seconds apart where the next ships cross, each calling shells on the ship nearest it, while a cluster off the south shore comes at the ships passing.',
    decision: 'Two beacons calling on both lanes: which do you tap down first, and do you have the shots?',
    counters: 'The beacons with your own shots before they call; the cluster before it splits.',
    succeeds: 'One beacon down early, the other\'s shells shot down, in most runs; a close call at the crossing.',
    notes: {
      sites: 'Two spotter beacons at the crossing (the water between the lanes), their shells off the shell silos nearest their ships; the south-east shore silo (1040, 838; a cluster); the north-east silo (drones).',
      target: 'The ships nearest each beacon at its calls (both lanes); the next two ships to pass (the cluster).',
      usesMap: 'The crossing, twice; in place of the wave\'s own shells, a cluster and drones.',
    },
    beats: [
      { at: 0.3, kind: 'lure', count: 2, gap: 5, from: cross, beacon: SPOTTER },
      { at: 0.3, plus: 3, kind: 'cluster', count: 1, from: base(4), aim: 'cross' },
      { at: 0.7, kind: 'drone', count: 5, gap: 0.35, from: base(2), aim: 'mid', lane: 1 },
    ],
    replaces: { drones: 7, ballistic: 6, extras: { cluster: 1 } },
  },
  {
    id: 'crossing-crossfire',
    map: 'crossing',
    waves: [8],
    role: 'escalate',
    name: 'Crossfire',
    callout: 'Crossfire both ways',
    premise: 'Each shore fires at the far lane: guided missiles off the north shore at the inbound ships and off the south shore at the outbound ships, crossing over the carrier, while a beacon rises at the crossing.',
    decision: 'Missiles over your own lane at the other one, and a beacon calling: which first?',
    counters: 'The missiles as they cross the water between the lanes; the beacon with your own shots.',
    succeeds: 'A close call on both lanes in most runs.',
    notes: {
      sites: 'The north-west silo (280, 95; a guided missile) and the north-east silo (1320, 95; a guided missile), the south-west shore silo (560, 838; 2 guided missiles), a spotter beacon at the crossing, the north-west silo (drones).',
      target: 'The inbound ships (lane 1: the north shore\'s missiles, halfway along and coming in); the outbound ships (lane 0: the south shore\'s, halfway along); the ship nearest the beacon at each call.',
      usesMap: 'Both shores reach both lanes: each fires over its own lane and the carrier at the far one; in place of the wave\'s own guided missiles, shells and drones.',
    },
    beats: [
      { at: 0.3, kind: 'guided', count: 1, from: base(0), aim: 'mid', lane: 1 },
      { at: 0.3, plus: 1, kind: 'guided', count: 2, gap: 1, from: base(3), aim: 'mid', lane: 0 },
      { at: 0.3, plus: 2, kind: 'guided', count: 1, from: base(2), aim: 'rear', lane: 1 },
      { at: 0.55, kind: 'lure', count: 1, from: cross, beacon: SPOTTER },
      { at: 0.8, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'mid', lane: 0 },
    ],
    replaces: { guided: 4, ballistic: 3, drones: 6 },
  },
  {
    id: 'crossing-passing-fire',
    map: 'crossing',
    waves: [9],
    role: 'escalate',
    name: 'Passing fire',
    callout: 'Fire as they pass',
    premise: 'Two beacons rise where the next ships cross and, as those ships pass, clusters off both shores come at them and a supersonic off the north-middle silo at the lead ship.',
    decision: 'Beacons calling, clusters at the passing ships, a supersonic: what do you let through?',
    counters: 'The clusters before they split; the beacons with your own shots; the supersonic early.',
    succeeds: 'A close call at the crossing in most runs; wave 10 is still the hardest.',
    notes: {
      sites: 'Two spotter beacons at the crossing; the north-middle silo (800, 90; a cluster, a supersonic) and the south-east shore silo (1040, 838; a cluster); the north-east silo (drones).',
      target: 'The next two ships to pass (the clusters, from each side); the ship nearest each beacon at its calls; the lead ship (the supersonic).',
      usesMap: 'The crossing at its fullest, from both shores at once; in place of the wave\'s own clusters, supersonic, shells and drones.',
    },
    beats: [
      { at: 0.25, kind: 'lure', count: 2, gap: 6, from: cross, beacon: SPOTTER },
      { at: 0.45, kind: 'cluster', count: 1, from: base(1), aim: 'cross' },
      { at: 0.45, plus: 0.8, kind: 'cluster', count: 1, from: base(4), aim: 'cross' },
      { at: 0.7, kind: 'supersonic', count: 1, from: base(1), aim: 'lead' },
      { at: 0.85, kind: 'drone', count: 5, gap: 0.35, from: base(2), aim: 'mid', lane: 1 },
    ],
    replaces: { drones: 7, ballistic: 6, extras: { cluster: 2, supersonic: 1 } },
  },
  {
    id: 'crossing-the-crossing',
    map: 'crossing',
    waves: [10],
    role: 'climax',
    name: 'The crossing',
    callout: 'Beacons all along',
    premise: 'Once the wave\'s own fire is spent, a breath, then three beacons rise one after another where the ships cross, while clusters off both shores and guided missiles at both entries come at once.',
    decision: 'Everything at the crossing and both ends: which beacon first, and which lane gives?',
    counters: 'The beacons with your own shots as they rise; the clusters before they split; the missiles at the ends.',
    succeeds: 'A close call in most runs; the climax is the hardest wave, not a wall.',
    notes: {
      sites: 'Three spotter beacons at the crossing; the north-middle silo (a cluster), the south-east shore silo (a cluster), the north-west and north-east silos (a guided missile each), after the wave\'s own fire and a calm.',
      target: 'The ships nearest each beacon at its calls; the next two ships to pass (the clusters); the ships coming in at both ends (the missiles).',
      usesMap: 'The map\'s problem at its hardest: the crossing and both fronts at once; in place of the wave\'s own shells, clusters, guided missiles and drones.',
    },
    beats: [
      { at: 1, plus: 1, kind: 'lure', count: 3, gap: 3, from: cross, beacon: SPOTTER },
      { at: 1, plus: 3, kind: 'cluster', count: 1, from: base(1), aim: 'cross' },
      { at: 1, plus: 6, kind: 'guided', count: 1, from: base(0), aim: 'rear', lane: 0 },
      { at: 1, plus: 6, kind: 'guided', count: 1, from: base(2), aim: 'rear', lane: 1 },
      { at: 0.2, kind: 'drone', count: 6, gap: 0.35, from: base(0), aim: 'mid', lane: 0 },
      { at: 0.5, kind: 'drone', count: 6, gap: 0.35, from: base(2), aim: 'rear', lane: 1 },
    ],
    replaces: { drones: 15, ballistic: 9, guided: 2, extras: { cluster: 1 } },
    calm: 6,
  },
];

/** Chapter 4, Open War (log v61, docs/design/v3-ch4-tide.md): Tidewater
 *  Flats. Two lanes: the deep channel (y 282) under the enemy's north
 *  shore, always open, and the flats lane (y 575) out by the carrier, which
 *  floats only at high tide. Under the layer the tide keeps the wave's own
 *  clock (MAP_TIDE): every wave opens on high water, the tide goes out
 *  once (`TIDE_EBB`, a beat's `at`), the flats stay dry `TIDE_LOW` s, then
 *  it floods again. At low water every new ship takes the deep channel, so
 *  the convoy crowds in it under the silos, and the enemy saves its fire for
 *  that: beats aimed 'crowd' go for the ship with the most hulls round it.
 *  The silos: the west (base 0: drones, guided, shells; over the way in),
 *  the middle (base 1: heavies, clusters), the east-middle (base 2:
 *  supersonic, guided), the east (base 3: drones, motherships, shells); the
 *  sub spots between the lanes, west (0) and east (1). The danger is the
 *  delivery end, the lanes' late third (where the bunched boxes are as the
 *  strikes land); the safe stretch the way in. */
export const TIDE_EBB = [0.9, 0.45, 0.4, 0.4, 0.4, 0.42, 0.4, 0.42, 0.42, 0.5];
export const TIDE_LOW = [12, 15, 18, 21, 22, 22, 24, 24, 25, 28];
const ebb = (w: number, plus = 0) => ({ at: TIDE_EBB[w - 1], plus });
/** The shells, guided missiles and clusters a Tide wave gives up (its
 *  `replaces`, past the encounter's own) come as `n` drones (strings of up
 *  to five out of the west and east silos in turn, spread over the wave),
 *  as the Coves' waves do: the wave sends no fewer launches (rule
 *  w-budget; waves 5, 6 and 10 send three more, which kept them inside
 *  ±15% of the no-encounter wave), and its fire at the crowd is the
 *  encounter's. */
const swapIn = (n: number): Beat[] => {
  const out: Beat[] = [];
  const aims: BeatAim[] = ['flats'];
  const strings = Math.ceil(n / 5);
  for (let k = 0; k < strings; k++) {
    const count = Math.min(5, n - k * 5);
    out.push({ at: Math.round((0.08 + (0.84 * (k + 0.5)) / strings) * 100) / 100, kind: 'drone', count, gap: 0.35, from: base(k % 2 ? 3 : 0), aim: aims[k % aims.length] });
  }
  return out;
};
const TIDE_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'tide-first-ebb',
    map: 'tide',
    waves: [1],
    role: 'teach',
    name: 'The first ebb',
    callout: 'The tide goes out',
    premise: 'Drones fly the long way to the flats lane while it is open; late in the wave the tide goes out, the ships on the flats cross to the deep channel, every new ship takes it, and the last drones come the long way at the newest of them.',
    decision: 'The first look at the map: the gauge counts down to the ebb, the flats dry, and the ships bunch under the guns. What will the next wave send at them?',
    counters: 'The drones on their long flight.',
    succeeds: 'Nothing is sunk on wave 1; the gauge reads as the clock of the wave.',
    notes: {
      sites: 'The west silo (250, 80; drones), the east silo (1400, 80; drones at the ebb).',
      target: 'A ship on the flats (high water); the ship furthest from the east silo, the newest in the deep channel (the ebb).',
      usesMap: 'Shows the map on wave 1: the tide goes out at the end of the wave and the convoy crowds into the deep channel; light, so wave 1 sinks nothing (rule w-first).',
    },
    beats: [
      { at: 0.3, kind: 'drone', count: 3, gap: 0.4, from: base(0), aim: 'flats' },
      { ...ebb(1, 2), kind: 'drone', count: 3, gap: 0.4, from: base(3), aim: 'flats' },
    ],
    replaces: { drones: 6 },
  },
  {
    id: 'tide-far-flats',
    map: 'tide',
    waves: [2],
    role: 'teach',
    name: 'Far over the flats',
    callout: 'Shells at low water',
    premise: 'Drones fly the long way to the lead ship at high water; at the ebb a shell from each end of the shore falls on the ships crowding in the deep channel.',
    decision: 'High water is the long flight, low water the short one: what do you keep for the ebb?',
    counters: 'The drones at leisure; the shells as they climb.',
    succeeds: 'No ship lost on wave 2 in most runs; the player starts to watch the gauge.',
    notes: {
      sites: 'The east silo (1400, 80; drones, a shell), the west silo (250, 80; a shell).',
      target: 'The lead ship (the drones, high water); the crowd in the deep channel (the shells, the ebb).',
      usesMap: 'Both tides in one wave: the long flight at high water, the crowd under the guns at low; in place of the wave\'s own shells.',
    },
    beats: [
      { at: 0.25, kind: 'drone', count: 3, gap: 0.4, from: base(3), aim: 'flats' },
      { ...ebb(2, 1.5), kind: 'ballistic', count: 1, from: base(0), aim: 'crowd' },
      { ...ebb(2, 4), kind: 'ballistic', count: 1, from: base(3), aim: 'flats' },
      ...swapIn(5),
    ],
    replaces: { drones: 9, ballistic: 2 },
  },
  {
    id: 'tide-low-water',
    map: 'tide',
    waves: [3],
    role: 'teach',
    name: 'Low water',
    callout: 'Fire at the crowd',
    premise: 'At the ebb a guided missile off the west silo and two shells after it go for the ships crowding in the deep channel, while drones from the east come at the lead ship.',
    decision: 'The first stakes: the crowd is one target for a shell\'s splash. The missile or the shells first?',
    counters: 'The shells as they climb (one splash can catch two ships), the missile in its flight.',
    succeeds: 'A close call in the deep channel in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The west silo (250, 80; a guided missile, 2 shells), the east silo (1400, 80; drones).',
      target: 'The crowd in the deep channel (the ebb: the newest ships, in the west); the lead ship (the drones).',
      usesMap: 'The map\'s danger: the way in at low water, every new ship in the deep channel; in place of the wave\'s own guided missile and shells.',
    },
    beats: [
      { at: 0.2, kind: 'drone', count: 3, gap: 0.4, from: base(3), aim: 'flats' },
      { ...ebb(3, 1), kind: 'guided', count: 1, from: base(0), aim: 'crowd' },
      { ...ebb(3, 3.5), kind: 'ballistic', count: 1, from: base(0), aim: 'crowd' },
      ...swapIn(12),
    ],
    replaces: { drones: 13, guided: 1, ballistic: 4 },
  },
  {
    id: 'tide-ebb-cluster',
    map: 'tide',
    waves: [4],
    role: 'combine',
    name: 'Cluster on the crowd',
    callout: 'A cluster at the ebb',
    premise: 'A supersonic missile streaks at the lead ship at high water; at the ebb a cluster missile off the middle silo splits over the ships crowding in the deep channel, drones behind it.',
    decision: 'Shoot the cluster before it splits over the crowd: a split over bunched ships finds a hull with every bomblet.',
    counters: 'The cluster as it climbs off the rail; the supersonic as it comes; the drones after.',
    succeeds: 'The cluster is down before it splits in most runs; no ship lost in most runs.',
    notes: {
      sites: 'The east-middle silo (1000, 80; a supersonic), the middle silo (650, 75; a cluster), the west silo (drones).',
      target: 'The lead ship (the supersonic, high water); the crowd in the deep channel (the cluster and drones, the ebb).',
      usesMap: 'The signature\'s first wave: a cluster at the crowd the ebb makes; in place of the wave\'s own cluster and supersonic.',
    },
    beats: [
      { at: 0.15, kind: 'supersonic', count: 1, from: base(2), aim: 'lead' },
      { ...ebb(4, 1), kind: 'cluster', count: 1, from: base(1), aim: 'crowd' },
      { ...ebb(4, 2), kind: 'drone', count: 4, gap: 0.35, from: base(0), aim: 'crowd' },
      ...swapIn(15),
    ],
    replaces: { drones: 15, ballistic: 5, guided: 1, extras: { cluster: 1, supersonic: 1 } },
  },
  {
    id: 'tide-the-flood',
    map: 'tide',
    waves: [5],
    role: 'combine',
    name: 'The flood',
    callout: 'A periscope on the flood',
    premise: 'Shells fall on the crowd at the ebb; then, as the tide floods back and the ships spread to the flats again, a sub surfaces between the lanes in the east and lobs its shells at the ships nearest it.',
    decision: 'Low water is not the end of it: the flood brings its own. Save a shot for the periscope?',
    counters: 'The ebb\'s shells as they climb; the sub\'s shells as they climb, from close by.',
    succeeds: 'A close call at each turn of the tide in most runs; a good player loses under a ship.',
    notes: {
      sites: 'The west silo (250, 80; 2 shells), the east sub spot (1500, 392; 2 shells), the east silo (1400, 80; drones).',
      target: 'The crowd in the deep channel (the ebb\'s shells); the ships nearest the east sub spot (the flood).',
      usesMap: 'Both turns of the tide: the ebb, and the flood after the low water; in place of the wave\'s own shells.',
    },
    beats: [
      { ...ebb(5, 1), kind: 'ballistic', count: 1, from: base(0), aim: 'crowd' },
      { ...ebb(5, TIDE_LOW[4] + 1), kind: 'ballistic', count: 2, gap: 1.2, from: sub(1), aim: 'near' },
      { at: 0.2, kind: 'drone', count: 4, gap: 0.35, from: base(3), aim: 'flats' },
      { ...ebb(5, 3), kind: 'drone', count: 3, gap: 0.35, from: base(3), aim: 'crowd' },
      ...swapIn(17),
    ],
    replaces: { drones: 15, ballistic: 7, guided: 1, extras: { cluster: 1 } },
  },
  {
    id: 'tide-both-lanes',
    map: 'tide',
    waves: [6],
    role: 'combine',
    name: 'Both lanes',
    callout: 'Before the ebb and after',
    premise: 'At high water a guided missile goes for the lead ship and shells from the east for the ships coming in; at the ebb a cluster and drones come down on the crowd.',
    decision: 'Spread over two lanes before the ebb, bunched in one after: where are your shots best spent?',
    counters: 'The guided missile in its flight; the shells as they climb; the cluster before it splits.',
    succeeds: 'A close call in each lane in most runs.',
    notes: {
      sites: 'The east-middle silo (1000, 80; a guided missile), the east silo (1400, 80; 2 shells), the middle silo (650, 75; a cluster), the west silo (drones).',
      target: 'The lead ship (the guided missile), the ships coming in (the shells), high water; the crowd (the cluster, the drones), the ebb.',
      usesMap: 'High water and low water in one wave, both lanes and then one; in place of the wave\'s own guided missile, shells and a cluster.',
    },
    beats: [
      { at: 0.12, kind: 'guided', count: 1, from: base(2), aim: 'lead' },
      { at: 0.2, kind: 'ballistic', count: 2, gap: 1, from: base(3), aim: 'rear' },
      { ...ebb(6, 1.5), kind: 'cluster', count: 1, from: base(1), aim: 'crowd' },
      { ...ebb(6, 4), kind: 'ballistic', count: 1, from: base(0), aim: 'crowd' },
      { ...ebb(6, 2.5), kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'crowd' },
      ...swapIn(19),
    ],
    replaces: { drones: 13, guided: 2, ballistic: 10, extras: { cluster: 1 } },
  },
  {
    id: 'tide-supersonic-ebb',
    map: 'tide',
    waves: [7],
    role: 'escalate',
    name: 'Fast at the ebb',
    callout: 'Supersonics at low water',
    premise: 'As the tide goes out two supersonic missiles streak off the east-middle silo at the crowd, a breath apart, with a cluster from the middle silo between them.',
    decision: 'The fastest thing on the map at the tightest crowd: which do you take, and which do you let through?',
    counters: 'The supersonics as they leave the silo; the cluster before it splits.',
    succeeds: 'A close call in the deep channel in most runs; one hull hit in some.',
    notes: {
      sites: 'The east-middle silo (1000, 80; 2 supersonics), the middle silo (650, 75; a cluster), the west and east silos (drones).',
      target: 'The crowd in the deep channel (the ebb); the lead ship (drones, high water).',
      usesMap: 'The ebb at its sharpest: the short flight from the shore to the bunched deep channel; in place of the wave\'s own supersonics and a cluster.',
    },
    beats: [
      { at: 0.15, kind: 'supersonic', count: 1, from: base(2), aim: 'flats' },
      { ...ebb(7, 1.2), kind: 'cluster', count: 1, from: base(1), aim: 'crowd' },
      { at: 0.1, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'lead' },
      { ...ebb(7, 4), kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'crowd' },
      { at: 0.85, kind: 'drone', count: 4, gap: 0.35, from: base(3) },
      ...swapIn(22),
    ],
    replaces: { drones: 20, ballistic: 10, guided: 5, extras: { supersonic: 2, cluster: 1 } },
  },
  {
    id: 'tide-whole-shore',
    map: 'tide',
    waves: [8],
    role: 'escalate',
    name: 'The whole shore',
    callout: 'The whole shore fires',
    premise: 'At the ebb the whole north shore fires at the crowd in turn, west to east: shells off the west silo, a cluster off the middle, guided missiles off the east-middle, shells off the east.',
    decision: 'Four silos, one crowd, a few seconds: what do you shoot first?',
    counters: 'Each silo\'s fire as it lifts: the shells as they climb, the cluster before it splits, the missiles in their flight.',
    succeeds: 'A close call in the deep channel in most runs; the wave hurts but does not end the run.',
    notes: {
      sites: 'The west silo (250, 80; 2 shells), the middle silo (650, 75; a cluster), the east-middle silo (1000, 80; 2 guided), the east silo (1400, 80; 2 shells, drones).',
      target: 'The crowd in the deep channel (the ebb); the lead ship (the drones, high water).',
      usesMap: 'The whole shore over the deep channel at low water; in place of the wave\'s own shells, guided missiles and a cluster.',
    },
    beats: [
      { ...ebb(8, 0.5), kind: 'ballistic', count: 2, gap: 1, from: base(0), aim: 'crowd' },
      { ...ebb(8, 2), kind: 'cluster', count: 1, from: base(1), aim: 'crowd' },
      { ...ebb(8, 3.5), kind: 'guided', count: 2, gap: 0.8, from: base(2), aim: 'crowd' },
      { at: 0.1, kind: 'drone', count: 6, gap: 0.35, from: base(3), aim: 'flats' },
      { at: 0.8, kind: 'drone', count: 5, gap: 0.35, from: base(0) },
      ...swapIn(22),
    ],
    replaces: { drones: 19, ballistic: 13, guided: 6, extras: { cluster: 1 } },
  },
  {
    id: 'tide-before-ebb',
    map: 'tide',
    waves: [9],
    role: 'escalate',
    name: 'Before the ebb',
    callout: 'A mothership before the ebb',
    premise: 'A drone mothership sets out from the east silo at high water, launching as it comes; at the ebb a cluster and a supersonic come at the crowd, and the mothership\'s drones are still in the air.',
    decision: 'Kill the mothership on the long flight before the ebb, or keep the shots for the crowd?',
    counters: 'The mothership early, before it fills the sky; the cluster and the supersonic at the ebb.',
    succeeds: 'A close call in the deep channel in most runs; wave 10 is still the hardest.',
    notes: {
      sites: 'The east silo (1400, 80; a mothership, drones), the middle silo (650, 75; a cluster), the east-middle silo (1000, 80; a supersonic), the west silo (drones).',
      target: 'The lead ship (the mothership, high water); the crowd in the deep channel (the ebb).',
      usesMap: 'High water\'s long flight set against the ebb\'s short one; in place of the wave\'s own mothership, a cluster and a supersonic.',
    },
    beats: [
      { at: 0.1, kind: 'mothership', count: 1, from: base(3), aim: 'flats' },
      { ...ebb(9, 1), kind: 'cluster', count: 1, from: base(1), aim: 'crowd' },
      { ...ebb(9, 2.5), kind: 'supersonic', count: 1, from: base(2), aim: 'crowd' },
      { ...ebb(9, 3.5), kind: 'drone', count: 6, gap: 0.35, from: base(0), aim: 'crowd' },
      { at: 0.75, kind: 'drone', count: 5, gap: 0.35, from: base(3) },
      ...swapIn(27),
    ],
    replaces: { drones: 19, ballistic: 13, guided: 6, extras: { mothership: 1, cluster: 1, supersonic: 1 } },
  },
  {
    id: 'tide-spring-low',
    map: 'tide',
    waves: [10],
    role: 'climax',
    name: 'Spring low',
    callout: 'Everything at the crowd',
    premise: 'Once the wave\'s own fire is spent, a breath; then the tide runs out, and the whole shore fires at the crowd in the deep channel: clusters off the middle silo, shells from both ends, guided missiles and a supersonic from the east-middle.',
    decision: 'Everything the shore holds, at one crowd: what goes first?',
    counters: 'The clusters before they split, the shells as they climb, the missiles in flight.',
    succeeds: 'A close call in most runs; the climax is the hardest wave, not a wall.',
    notes: {
      sites: 'The middle silo (650, 75; 2 clusters), the west and east silos (shells, drones), the east-middle silo (1000, 80; 2 guided, a supersonic), after the wave\'s own fire and a calm.',
      target: 'The crowd in the deep channel (the ebb); the lead ship (the last drones, as the flood comes).',
      usesMap: 'The map\'s problem at its hardest: the longest low water, the whole shore at the crowd; in place of the wave\'s own clusters, shells, guided missiles and a supersonic.',
    },
    beats: [
      { ...ebb(10, 0.5), kind: 'cluster', count: 1, from: base(1), aim: 'crowd' },
      { ...ebb(10, 1.5), kind: 'ballistic', count: 2, gap: 1, from: base(0), aim: 'crowd' },
      { ...ebb(10, 3), kind: 'guided', count: 1, from: base(2), aim: 'crowd' },
      { ...ebb(10, 2), kind: 'drone', count: 6, gap: 0.35, from: base(3), aim: 'flats' },
      ...swapIn(34),
    ],
    replaces: { drones: 26, ballistic: 15, guided: 9, extras: { cluster: 1, supersonic: 1 } },
    calm: 6,
  },
];

/** Chapter 4's finale (log v60, docs/design/v3-ch4-citadel.md): the Citadel
 *  of Vey, the last map of the game. The fortress stands on its island
 *  (base 0: (1250, 300), every kind of missile) over the harbour narrows,
 *  where the lane closes from x 900 and the ships deliver, the shortest
 *  flights on the map; its shield (a dome 175 px round it) is fed by three
 *  generators spread round the map: the west islet (base 1: (450, 300),
 *  over the way in), the north shore (base 2: (850, 82), far from the lane)
 *  and the south-east shore (base 3: (1460, 812), by the delivery end). The
 *  far silos: the north-west (base 4: (250, 72); drones, shells, a long
 *  flight, the map's only drone launcher) and the north-east (base 5:
 *  (1500, 78); supersonic, guided). Sub spots: off the west islet (0), off
 *  the middle (1), in the south-west by your carrier (2). The shield rises
 *  again every wave (SHIELD_RISES): three generators, a few shots each, to
 *  drop it, then more on the Citadel to silence it for the wave (its fire
 *  moves to the far silos). From wave 4 the Citadel fires some of the
 *  wave's missiles under its dome (MAP_SIGNATURE `dome`): while the shield
 *  stands they can't be shot until they leave it, a breath from the
 *  narrows. The danger is the narrows (the east), the safe stretch the wide
 *  water of the way in (the west). */
const CITADEL_R4: Omit<Encounter, 'version' | 'rev'>[] = [
  {
    id: 'citadel-under-the-guns',
    map: 'citadel',
    waves: [1],
    role: 'teach',
    name: 'Under the guns',
    callout: 'Drones for the narrows',
    premise: 'Drones come off the far north-west silo over the whole map, past the north generator, at the lead ship as it sails into the narrows under the Citadel\'s dome, then at the ships coming in.',
    decision: 'The first look at the map: the fortress over the narrows, its dome, and the three generators that feed it, a few shots each.',
    counters: 'The drones on their long flight; a generator in the quiet.',
    succeeds: 'Nothing is sunk on wave 1; the Citadel and its generators read as the map.',
    notes: {
      sites: 'The far north-west silo (250, 72; drones, the longest flight on the map, over the north generator at (850, 82) and past the dome).',
      target: 'The lead ship, in the narrows (the first strings); the ships coming in (the last, a long flight).',
      usesMap: 'Shows the map on wave 1: the drones fly the length of it into the narrows under the dome, past the generators that hold it up (the Citadel\'s own fire waits for wave 2: wave 1 sends drones only).',
    },
    beats: [
      { at: 0.25, kind: 'drone', count: 3, gap: 0.5, from: base(4), aim: 'lead' },
      { at: 0.5, kind: 'drone', count: 3, gap: 0.5, from: base(4), aim: 'lead' },
      { at: 0.75, kind: 'drone', count: 2, gap: 0.5, from: base(4), aim: 'rear' },
    ],
    replaces: { drones: 8 },
  },
  {
    id: 'citadel-generators',
    map: 'citadel',
    waves: [2],
    role: 'teach',
    name: 'Three generators',
    callout: 'Shells from the keep',
    premise: 'The Citadel lobs a shell at the lead ship in the narrows and the far north-west silo one at the ship halfway along, while its drones cross the west islet\'s generator at the ships coming in.',
    decision: 'Three generators hold the dome up; shots spent on them now are shots not spent on the shell.',
    counters: 'The keep\'s shell as it climbs (a short flight), the far silo\'s (a long one), the drones; a generator in a quiet moment.',
    succeeds: 'No ship lost on wave 2 in most runs; the player tries a generator.',
    notes: {
      sites: 'The Citadel (a shell), the far north-west silo (250, 72; a shell, drones past the west islet\'s generator).',
      target: 'The lead ship (the keep\'s shell); the ship halfway along (the far silo\'s); the ships coming in (the drones).',
      usesMap: 'The Citadel\'s short flight against the far silos\' long ones; the generators in view on every flight; in place of the wave\'s own shells.',
    },
    beats: [
      { at: 0.35, kind: 'ballistic', count: 1, from: base(0), aim: 'lead' },
      { at: 0.6, kind: 'ballistic', count: 1, from: base(4), aim: 'mid' },
      { at: 0.15, kind: 'drone', count: 3, gap: 0.5, from: base(4), aim: 'rear' },
      { at: 0.8, kind: 'drone', count: 2, gap: 0.5, from: base(4) },
    ],
    replaces: { ballistic: 2, drones: 6 },
  },
  {
    id: 'citadel-narrows',
    map: 'citadel',
    waves: [3],
    role: 'teach',
    name: 'Into the narrows',
    callout: 'Into the narrows',
    premise: 'A cluster off the Citadel splits over the lead ship as it enters the narrows, a shell follows it, and the north-east silo sends a guided missile at the ship halfway along.',
    decision: 'The first stakes: the narrows are a breath from the Citadel. Which first, the cluster or the shell?',
    counters: 'The cluster before it splits, the shell as it climbs, then the missile.',
    succeeds: 'A close call in the narrows in most runs; a good player loses under half a ship.',
    notes: {
      sites: 'The Citadel (a cluster, a shell), the north-east silo (a guided missile), the far north-west silo (drones in place of the subs\' shells).',
      target: 'The lead ship, in the narrows (the danger stretch; the cluster, the shell); the ship halfway along (the missile, the drones).',
      usesMap: 'The danger stretch: the lane closes under the Citadel; in place of the wave\'s own cluster and shells (the subs\' salvos come as drones).',
    },
    beats: [
      { at: 0.3, kind: 'cluster', count: 1, from: base(0), aim: 'lead' },
      { at: 0.3, plus: 3, kind: 'ballistic', count: 1, from: base(0), aim: 'lead' },
      { at: 0.55, kind: 'guided', count: 1, from: base(5), aim: 'mid' },
      { at: 0.45, kind: 'drone', count: 3, gap: 0.4, from: base(4), aim: 'mid' },
      { at: 0.75, kind: 'drone', count: 2, gap: 0.4, from: base(4), aim: 'rear' },
    ],
    replaces: { ballistic: 6, extras: { cluster: 1 } },
  },
  {
    id: 'citadel-dome',
    map: 'citadel',
    waves: [4],
    role: 'combine',
    name: 'Under the dome',
    callout: 'Fire under the dome',
    premise: 'The Citadel fires two guided missiles at the lead ship under its dome: while the shield stands they can\'t be shot until they leave it, a breath from the narrows; drones come at the ship halfway along and a supersonic off the north-east silo at the ships coming in.',
    decision: 'Drop the shield first (three generators) so its fire can be shot as it leaves the keep, or wait at the dome\'s edge?',
    counters: 'The generators before the missiles fly, or the missiles the moment they clear the dome; the drones; the supersonic.',
    succeeds: 'At most a ship lost in most runs; the player sees why the shield matters.',
    notes: {
      sites: 'The Citadel (two guided missiles under its dome), the far north-west silo (drones), the north-east silo (a supersonic).',
      target: 'The lead ship in the narrows (the missiles); the ship halfway along (the drones); the ships coming in (the supersonic).',
      usesMap: 'The signature\'s first wave: the dome shields the Citadel\'s own fire, so the generators are worth the shots; in place of the wave\'s own shells and supersonic.',
    },
    beats: [
      { at: 0.35, kind: 'guided', count: 1, from: base(0), aim: 'lead', dome: true },
      { at: 0.35, plus: 4, kind: 'drone', count: 3, gap: 0.4, from: base(4), aim: 'lead' },
      { at: 0.2, kind: 'drone', count: 4, gap: 0.4, from: base(4), aim: 'mid' },
      { at: 0.6, kind: 'drone', count: 4, gap: 0.4, from: base(4) },
      { at: 0.7, kind: 'supersonic', count: 1, from: base(5), aim: 'rear' },
    ],
    replaces: { ballistic: 8, extras: { supersonic: 1, heavy: 1 } },
  },
  {
    id: 'citadel-two-ends',
    map: 'citadel',
    waves: [5],
    role: 'combine',
    name: 'Both ends',
    callout: 'Shells and the keep',
    premise: 'Shells from the far north-west silo fall on the ships coming in while the Citadel fires under its dome at the lead ship in the narrows: the two ends of the convoy at once.',
    decision: 'The shells at the back, or the generators so the keep\'s fire can be stopped at the front?',
    counters: 'The shells as they climb (long warning); the generators, or the missile as it leaves the dome (short).',
    succeeds: 'A close call at one end in most runs; a good player loses under a ship.',
    notes: {
      sites: 'The far north-west silo (shells, drones), the Citadel (a guided missile under its dome).',
      target: 'The ships coming in (the shells); the lead ship in the narrows (the missile); the ship halfway along (the drones).',
      usesMap: 'The far silo\'s long flight against the Citadel\'s short one under the dome, at the two ends of the convoy; in place of the wave\'s own shells.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 2, gap: 0.8, from: base(4), aim: 'rear' },
      { at: 0.3, plus: 2, kind: 'guided', count: 1, from: base(0), aim: 'lead', dome: true },
      { at: 0.5, kind: 'drone', count: 4, gap: 0.4, from: base(4), aim: 'mid' },
      { at: 0.8, kind: 'drone', count: 4, gap: 0.4, from: base(4) },
      { at: 0.65, kind: 'guided', count: 1, from: base(5), aim: 'mid' },
      { at: 0.1, kind: 'drone', count: 4, gap: 0.4, from: base(4), aim: 'rear' },
    ],
    replaces: { ballistic: 9, extras: { cluster: 1, heavy: 1 } },
  },
  {
    id: 'citadel-periscope',
    map: 'citadel',
    waves: [6],
    role: 'combine',
    name: 'Periscope by the carrier',
    callout: 'Periscope in the west',
    premise: 'A sub surfaces in the south-west by your carrier and lobs shells at the ships coming in, while the Citadel sends a heavy cruise missile at the ship halfway along, slow and tough, a long way from its keep.',
    decision: 'The safe stretch is not safe for long: the periscope at the back, or the heavy before it reaches the lane?',
    counters: 'The salvo as it climbs, the heavy on its long flight (eight hits), the drones.',
    succeeds: 'A close call in the west in most runs; a good player loses under a ship.',
    notes: {
      sites: 'Sub spot 2 (300, 752; a periscope, 2 shells), the Citadel (a heavy cruise missile), the far north-west silo (drones).',
      target: 'The ships coming in (the salvo); the ship halfway along (the heavy); the lead ship (the drones).',
      usesMap: 'Brings the fire to the wide water of the way in for a wave (the climb\'s change of place); in place of the wave\'s own heavy and sub salvos.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 1, from: sub(2), aim: 'rear' },
      { at: 0.5, kind: 'drone', count: 2, gap: 0.4, from: base(4), aim: 'mid' },
      { at: 0.15, kind: 'drone', count: 4, gap: 0.4, from: base(4), aim: 'lead' },
      { at: 0.7, kind: 'drone', count: 5, gap: 0.4, from: base(4), aim: 'mid' },
      { at: 0.45, kind: 'drone', count: 5, gap: 0.4, from: base(4), aim: 'rear' },
      { at: 0.9, kind: 'drone', count: 4, gap: 0.4, from: base(4), aim: 'mid' },
    ],
    replaces: { ballistic: 12, guided: 2, extras: { heavy: 1, cluster: 1, mothership: 1 } },
  },
  {
    id: 'citadel-keep',
    map: 'citadel',
    waves: [7],
    role: 'escalate',
    name: 'The keep\'s battery',
    callout: 'The keep\'s battery',
    premise: 'The Citadel fires two shells under its dome at the lead ship in the narrows and a cluster at the ship halfway along, while the north-east silo sends a guided missile at the ships coming in.',
    decision: 'The keep fires three ways at once: drop its shield, or take what leaves the dome?',
    counters: 'The generators, then the shells as they clear the dome; the cluster before it splits; the missile.',
    succeeds: 'A ship lost in most runs, rarely two.',
    notes: {
      sites: 'The Citadel (two shells under its dome, a cluster), the north-east silo (a guided missile), the far north-west silo (drones in place of the subs\' shells).',
      target: 'The lead ship in the narrows (the shells); the ship halfway along (the cluster); the ships coming in (the missile).',
      usesMap: 'The danger stretch under the keep, the signature twice; in place of the wave\'s own shells, cluster and guided missile.',
    },
    beats: [
      { at: 0.3, kind: 'ballistic', count: 2, gap: 1, from: base(0), aim: 'lead', dome: true },
      { at: 0.5, kind: 'cluster', count: 1, from: base(0), aim: 'mid' },
      { at: 0.6, kind: 'guided', count: 1, from: base(5), aim: 'rear' },
      { at: 0.2, kind: 'drone', count: 5, gap: 0.4, from: base(4), aim: 'mid' },
      { at: 0.75, kind: 'drone', count: 5, gap: 0.4, from: base(4) },
      { at: 0.45, kind: 'drone', count: 5, gap: 0.4, from: base(4), aim: 'rear' },
      { at: 0.9, kind: 'drone', count: 3, gap: 0.4, from: base(4), aim: 'lead' },
    ],
    replaces: { ballistic: 13, guided: 1, extras: { cluster: 1, heavy: 1, mothership: 1, supersonic: 1 } },
  },
  {
    id: 'citadel-crossfire',
    map: 'citadel',
    waves: [8],
    role: 'escalate',
    name: 'Crossfire at the narrows',
    callout: 'Crossfire at the narrows',
    premise: 'Supersonics off the north-east silo and guided missiles off the Citadel, under its dome, converge on the lead ship in the narrows, and the Citadel sends a heavy at the ship halfway along.',
    decision: 'Two launchers at one ship, one of them shielded: which can you stop in time?',
    counters: 'The supersonics the moment they launch, the generators so the missiles can be shot, the heavy on its long flight.',
    succeeds: 'A ship lost in most runs; the narrows feel like a gauntlet, not a wall.',
    notes: {
      sites: 'The north-east silo (two supersonics), the Citadel (two guided missiles under its dome, a heavy), the far north-west silo (drones).',
      target: 'The lead ship in the narrows (the supersonics, the missiles); the ship halfway along (the heavy, the drones).',
      usesMap: 'The narrows from two sides at once; in place of the wave\'s own supersonics, guided missiles, a heavy and the subs\' shells.',
    },
    beats: [
      { at: 0.35, kind: 'drone', count: 2, gap: 0.4, from: base(4), aim: 'lead' },
      { at: 0.35, plus: 1, kind: 'guided', count: 1, from: base(0), aim: 'lead', dome: true },
      { at: 0.35, plus: 3, kind: 'drone', count: 3, gap: 0.4, from: base(4), aim: 'rear' },
      { at: 0.6, kind: 'drone', count: 3, gap: 0.4, from: base(4), aim: 'mid' },
      { at: 0.15, kind: 'drone', count: 5, gap: 0.4, from: base(4), aim: 'mid' },
      { at: 0.8, kind: 'drone', count: 5, gap: 0.4, from: base(4), aim: 'rear' },
      { at: 0.5, kind: 'drone', count: 4, gap: 0.4, from: base(4), aim: 'lead' },
      { at: 0.65, kind: 'drone', count: 5, gap: 0.4, from: base(4), aim: 'rear' },
    ],
    replaces: { ballistic: 13, guided: 2, extras: { supersonic: 2, heavy: 2, mothership: 1, cluster: 1 } },
  },
  {
    id: 'citadel-fortress',
    map: 'citadel',
    waves: [9],
    role: 'escalate',
    name: 'The whole fortress',
    callout: 'The whole fortress',
    premise: 'Everything on the island fires: a heavy, a cluster and two guided missiles under the dome off the Citadel at the ships in and near the narrows, while the far north-west silo shells the ships coming in.',
    decision: 'The fortress at full strength: is this the wave to break the shield and silence the keep?',
    counters: 'The generators and then the Citadel (its fire this wave moves to the far silos), or every missile as it clears the dome; the shells.',
    succeeds: 'A ship or two lost in most runs; silencing the keep is worth it.',
    notes: {
      sites: 'The Citadel (a heavy, a cluster, two guided missiles under its dome), the far north-west silo (shells, drones).',
      target: 'The lead ship and the ship halfway along (the keep\'s fire); the ships coming in (the shells).',
      usesMap: 'The whole fortress at once, the case for silencing it; in place of the wave\'s own heavies, clusters, guided missiles and shells.',
    },
    beats: [
      { at: 0.25, kind: 'guided', count: 1, from: base(5), aim: 'mid' },
      { at: 0.4, kind: 'cluster', count: 1, from: base(0), aim: 'rear' },
      { at: 0.55, kind: 'guided', count: 1, from: base(0), aim: 'lead', dome: true },
      { at: 0.55, plus: 2, kind: 'drone', count: 3, gap: 0.4, from: base(4), aim: 'rear' },
      { at: 0.7, kind: 'ballistic', count: 2, gap: 0.8, from: base(4), aim: 'rear' },
      { at: 0.1, kind: 'drone', count: 5, gap: 0.4, from: base(4), aim: 'mid' },
      { at: 0.45, kind: 'drone', count: 5, gap: 0.4, from: base(4) },
      { at: 0.85, kind: 'drone', count: 5, gap: 0.4, from: base(4), aim: 'lead' },
      { at: 0.3, kind: 'drone', count: 3, gap: 0.4, from: base(4), aim: 'rear' },
      { at: 0.65, kind: 'drone', count: 2, gap: 0.4, from: base(4), aim: 'mid' },
    ],
    replaces: { ballistic: 15, guided: 2, extras: { heavy: 2, cluster: 1, mothership: 1 } },
  },
  {
    id: 'citadel-grand-salvo',
    map: 'citadel',
    waves: [10],
    role: 'climax',
    name: 'Grand salvo',
    callout: 'The Citadel\'s grand salvo',
    premise: 'Once the wave\'s own fire is spent, a breath, then the Citadel fires a grand salvo under its dome, four missiles at once at the lead ship in the narrows, while supersonics off the north-east silo and drones off the far silo come at the ships behind it.',
    decision: 'Everything the keep has at one ship: drop the shield before the salvo, or catch what clears the dome?',
    counters: 'The generators in the calm, then the salvo as it leaves the keep; the supersonics; the drones.',
    succeeds: 'A close call in most runs; the climax is the hardest wave, not a wall.',
    notes: {
      sites: 'The Citadel (a grand salvo: two guided missiles and two shells under its dome), the north-east silo (two supersonics), the far north-west silo (drones, before the calm and after), after the wave\'s own fire and a calm.',
      target: 'The lead ship in the narrows (the salvo); the ship halfway along and the ships coming in (the supersonics, the drones).',
      usesMap: 'The map\'s problem at its hardest, the boss in miniature; in place of the wave\'s own guided missiles, shells and supersonics.',
    },
    beats: [
      { at: 1, plus: 2, kind: 'guided', count: 1, from: base(0), aim: 'lead', dome: true },
      { at: 1, plus: 2.05, kind: 'guided', count: 1, from: base(0), aim: 'mid', dome: true },
      { at: 1, plus: 2.1, kind: 'ballistic', count: 2, gap: 0.15, from: base(0), aim: 'mid', dome: true },
      { at: 1, plus: 4, kind: 'supersonic', count: 2, gap: 1.2, from: base(5), aim: 'mid' },
      { at: 1, plus: 1, kind: 'drone', count: 4, gap: 0.4, from: base(4), aim: 'rear' },
      { at: 0.1, kind: 'drone', count: 5, gap: 0.4, from: base(4) },
      { at: 0.3, kind: 'drone', count: 6, gap: 0.4, from: base(4), aim: 'mid' },
      { at: 0.55, kind: 'drone', count: 6, gap: 0.4, from: base(4), aim: 'lead' },
      { at: 0.75, kind: 'drone', count: 5, gap: 0.4, from: base(4), aim: 'rear' },
    ],
    replaces: { ballistic: 16, guided: 3, extras: { supersonic: 2, heavy: 3, mothership: 1, cluster: 1 } },
    calm: 6,
  },
];

/** Busier early waves (log v47, docs/design/v3-playtest-fixes.md "Busier
 *  early waves"). The player's chapter 2 playtests rated waves 1-6 fun 1-2,
 *  intensity 1 on every map, and wave 1 the weakest every time; their
 *  answer: "just add in more drones and easy things to kill so it doesn't
 *  increase the difficulty but keep it busy ... less is more". Each rebuilt
 *  map's encounters in waves 1-6 get a short string or two of filler drones
 *  (Beat `filler`), on top of the wave: spaced out (`FILL_GAP`), aimed at
 *  any ship, out of the map's far drone silos (the back shore, not an
 *  islet or a silo over the lane), so each is one easy tap with a long
 *  flight; one shot down drops nothing. Most in waves 1-3 (two strings on
 *  waves 1-2, one on wave 3), two drones on waves 4-6. Tuned on the "you"
 *  bot with the player's Armory over 384 seeds, encounters on, filler on
 *  against off: left out where the wave's budget had no room (Kesh 4,
 *  Marrow 6, Harbor 2, the second string of Saltgate 1), and where the
 *  bots lost more or won less with it (the Strait and the Behemoth 4-6,
 *  the Island 2 and 4-6, Marrow 5, the Needle 5, the Archipelago 4-6,
 *  Saltgate 2's first string and 5). The Battery, whose waves 3-4 rated
 *  well and whose wave 1 is the busiest of any map, wave 2 only. The encounters themselves (their beats, what they
 *  take out of the wave) are unchanged. */
const FILL_GAP = 0.9;
const fill = (at: number, count: number, from: number): Beat => ({ at, kind: 'drone', count, gap: FILL_GAP, from: base(from), filler: true });
/** A map's filler, waves 1-6 in order (its encounter in each), out of its
 *  far drone silos `a` and `b`; `skip` the waves left as they were. */
const busy = (ids: string[], a: number, b: number, skip: number[] = []): [string, Beat[]][] => {
  const waves: Beat[][] = [
    [fill(0.1, 3, a), fill(0.7, 2, b)],
    [fill(0.1, 3, b), fill(0.75, 2, a)],
    [fill(0.15, 3, a)],
    [fill(0.15, 2, b)],
    [fill(0.8, 2, a)],
    [fill(0.2, 2, b)],
  ];
  return ids.map((id, k): [string, Beat[]] => [id, waves[k]]).filter((_, k) => !skip.includes(k + 1));
};
export const BUSY: Record<string, Beat[]> = Object.fromEntries([
  // Chapter 1. The Strait: the west and east silos.
  ...busy(['strait-ranging-opener', 'strait-far-silo', 'strait-silo-to-silo', 'strait-periscope', 'strait-swarm-screen', 'strait-both-ways'], 0, 2, [4, 5, 6]),
  // Kesh: the far east silo only (the south silo's flight to the apex is the shortest on the map).
  ...busy(['kesh-first-turn', 'kesh-long-reach', 'kesh-apex-shells', 'kesh-hook-periscope', 'kesh-two-banks', 'kesh-bunch'], 1, 1, [4]),
  ...busy(['marrow-under-the-sweep', 'marrow-shell-at-tower', 'marrow-under-the-island', 'marrow-shells-below', 'marrow-tower-or-ship', 'marrow-both-shores'], 0, 1, [5, 6]),
  // The Gauntlet: the north-west and south-west silos, one shore then the other.
  ...busy(['gauntlet-north-south-opener', 'gauntlet-p4-shell-each-shore', 'gauntlet-p4-way-in', 'gauntlet-p4-periscope', 'gauntlet-p4-overlap', 'gauntlet-p4-crossing'], 0, 2),
  // Harbor Mouth: the north-west silo and the south headland's; none on its
  // wave 2 (its budget is already at ×1.11 of the shared wave).
  ...busy(['harbor-first-look', 'harbor-wide-water', 'harbor-periscope', 'harbor-south-headland', 'harbor-funnel-tail', 'harbor-both-headlands'], 0, 3, [2]),
  // Chapter 2. The Island: the north shore's silo only (the island's own two sit over both lanes).
  // Even that silo's flight to the north lane is short: a string of two on
  // waves 1 and 3 only, the first after the point-blank swarm (more cost the
  // bots up to 0.2 of a ship in waves 1-5 on 288-384 seeds).
  ['island-point-blank', [fill(0.65, 2, 3)]],
  ['island-quiet-water', [fill(0.15, 2, 3)]],
  // The Behemoth Run: its waves are the biggest of chapter 2 already, so one
  // string a wave, waves 1-3, out of the west and east silos.
  ['behemoth-first-tanker', [fill(0.1, 3, 0)]],
  ['behemoth-tanker-shell', [fill(0.75, 3, 2)]],
  ['behemoth-headland', [fill(0.15, 3, 0)]],
  // The Needle: the north-west silo only (the south one is at the mouth).
  ...busy(['needle-the-mouth', 'needle-open-water', 'needle-queue', 'needle-periscope', 'needle-both-headlands', 'needle-way-out'], 0, 0, [5]),
  // The Archipelago: every drone silo is an islet among the lanes, so waves
  // 1-3 only, one string a wave, out of the east islet (the ships come in
  // past the west one).
  ['archipelago-west-islet', [fill(0.65, 3, 2)]],
  ['archipelago-gap', [fill(0.75, 3, 2)]],
  ['archipelago-front-back', [fill(0.15, 3, 2)]],
  // Saltgate Canal: the west shore and the east lock's silo; its wave 1 (a second swarm since log v42) one string only.
  ...busy(['saltgate-first-lock', 'saltgate-chamber', 'saltgate-both-locks', 'saltgate-cluster', 'saltgate-two-gates', 'saltgate-periscope'], 0, 3, [1, 2, 5]),
  ['saltgate-first-lock', [fill(0.1, 3, 0)]],
  // (Its wave 2's truck drives in early: the filler comes after it.)
  ['saltgate-chamber', [fill(0.75, 2, 0)]],
  // Chapter 3: the Battery's waves 3-4 already rated 3-4, so waves 1-2 only.
  // Its wave 1 is the busiest first wave of any map already (two threats on
  // the board at a moment, twice the others), and any filler on it lost
  // wave-1 ships for the no-Armory bots: wave 2 only, early, out of the east
  // silo (late, the waves ran on and its wave 7 rose).
  ['battery-ranging', [fill(0.1, 3, 3)]],
  // Sowers' Reach (log v48): the west silo and the east-middle one, the
  // map's two drone silos on the far shore, waves 1-6.
  ...busy(['sowers-current', 'sowers-gap', 'sowers-crossing', 'sowers-sown', 'sowers-hold', 'sowers-two-fields'], 0, 2),
  // Dreadnought Pass (log v51): the west silo, the map's one drone silo.
  ...busy(['dread-smoke', 'dread-long-reach', 'dread-first-pass', 'dread-spotted', 'dread-both-sides', 'dread-gun-laying'], 0, 0),
  // The Rig Field (log v49): its two drone rigs, the west and the east, the
  // map's only drone launchers, waves 1-6 (a rig brought down sends none).
  // Wave 1 one late string out of the east rig only: the drone rigs stand a
  // short flight from the lane, and the wave's own drones already cost the
  // no-Armory bots (casual 0.18 ships on wave 1 before the rebuild).
  // Log v55 (round 15: the player rated the Rigs' waves 1-3 1, 2 and 1):
  // a little more on each, easy strings of drones off the two drone rigs:
  // wave 1 its late string split in two, a little earlier and a little
  // later, off the east rig (more off the west rig, or earlier, sank
  // ships for the bots on wave 1), wave 2 a third string, wave 3 one (it
  // had none).
  ['rigs-point-blank', [fill(0.55, 2, 3), fill(0.85, 2, 3)]],
  ['rigs-bring-down', [fill(0.1, 3, 0), fill(0.45, 2, 3), fill(0.8, 2, 3)]],
  ['rigs-under', [fill(0.15, 2, 3)]],
  ...busy(['rigs-point-blank', 'rigs-bring-down', 'rigs-under', 'rigs-relief', 'rigs-rig-or-volley', 'rigs-periscope'], 3, 0, [1, 2, 3]),
  // The Black Strait (log v52): the far shore's two drone silos, the west
  // and the east, under the beam (the dark bank's drones are the
  // encounters'), waves 1-6.
  ...busy(['lantern-first-light', 'lantern-from-behind', 'lantern-both-banks', 'lantern-gun-in-the-dark', 'lantern-periscope', 'lantern-front-and-back'], 0, 3),
  // Chapter 4. The Coves (log v53): the far north-west silo, the map's only
  // drone launcher, a long flight to the lane, waves 1-6.
  ...busy(['coves-white-wake', 'coves-cove-by-cove', 'coves-south-cove', 'coves-fire-ship', 'coves-two-ends', 'coves-periscope'], 0, 0),
  // The Delta (log v57): the island's west silo, the far one of its two
  // drone silos, waves 1-6 (the north-west one over the river is a short
  // flight from the ships coming in down it); wave 1 one late string.
  ['delta-long-river', [fill(0.7, 2, 6)]],
  // The Citadel (log v60): the far north-west silo, the map's only drone
  // launcher, a long flight to the lane, waves 1-6.
  ...busy(['citadel-under-the-guns', 'citadel-generators', 'citadel-narrows', 'citadel-dome', 'citadel-two-ends', 'citadel-periscope'], 4, 4),
  ...busy(['delta-long-river', 'delta-round-the-bend', 'delta-island-guns', 'delta-truck-bank', 'delta-both-ends', 'delta-island'], 6, 6, [1]),
  // Dunmar Crossing (log v58): the north-west and north-east silos, the
  // map's two drone silos on the far (north) shore, waves 1-6.
  // Wave 1 one late string of two only, off the north-east silo (its
  // shared drones already reach the ships coming in at both ends; an early
  // string of three off the north-west silo sank ships for the bots with no
  // Armory on wave 1).
  ['crossing-two-fronts', [fill(0.75, 2, 2)]],
  ...busy(['crossing-two-fronts', 'crossing-shore-to-shore', 'crossing-meeting', 'crossing-spotter', 'crossing-both-edges', 'crossing-periscopes'], 0, 2, [1]),
  // Tidewater Flats (log v61): the west and east silos, the map's two drone
  // launchers, a long flight to the flats lane, waves 1-6.
  ...busy(['tide-first-ebb', 'tide-far-flats', 'tide-low-water', 'tide-ebb-cluster', 'tide-the-flood', 'tide-both-lanes'], 0, 3),
]);
const busier = <E extends { id: string; beats: Beat[] }>(e: E): E => (BUSY[e.id] ? { ...e, beats: [...e.beats, ...BUSY[e.id]] } : e);

/** Log v101 (2026-12-08, the player on the hub, r40-ch2-bands: "Tune
 *  chapter 2 now, you play it after"): before the public web beta, the
 *  chapter 2 maps the "you" bot found too easy (the player's rebased
 *  Armory, the campaign's run, with and without the skip of waves 1-5:
 *  the Needle 81% / 94%, Saltgate 96% / 92%, the Archipelago 77% / 71%)
 *  send more of their own fire in waves 4-10, so the bot lands in the
 *  chapter's band (rule m-difficulty: 50-70%, about 65). Only enemies each
 *  map already sends, out of launchers it already fires them from: more
 *  swarms, a second shell or salvo, a second launcher of a missile the
 *  encounter already fires. On top of the wave by design (not taken out of
 *  it, as the filler is not), never in waves 1-3 (new players), and no boss
 *  round changes. Each beat is `since: 101`, so a log before 101 replays
 *  its waves as they were (Game.logV; liveBeats).
 *  docs/design/v3-rollout.md, "Dec 8 tuning (log v101)".
 *  Log v103 (r42-ch2-fresh, FRESH_V103): the beats marked `until: 103`
 *  over-shot for the Armory a player brings from chapter 1 and are left
 *  out from log 103 (logs 101-102 still play them): all of the Behemoth's
 *  and the Archipelago's, the Needle's on waves 6, 8 and 9 and wave 10's
 *  shells and missile, Saltgate's on waves 7-9 and wave 10's sub salvo.
 *  docs/design/v3-fresh-start.md, "Dec 8b". */
const v101 = (b: Beat): Beat => ({ ...b, since: 101 });
export const TUNE_V101: Record<string, Beat[]> = {
  // The Needle of Bosk: more fire into the queue at the mouth from the two
  // headlands (base 2 north: shells, clusters; base 3 south: drones), and
  // the west and east silos' missiles at the lead ship.
  'needle-periscope': [
    { at: 0.55, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'near' },
    { at: 0.65, kind: 'ballistic', count: 1, from: base(2), aim: 'near' },
    { at: 0.3, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
  ],
  'needle-both-headlands': [
    { at: 0.6, kind: 'ballistic', count: 1, from: base(2), aim: 'near' },
    { at: 0.3, kind: 'drone', count: 4, gap: 0.35, from: base(0) },
  ],
  'needle-way-out': [
    { at: 0.6, kind: 'ballistic', count: 2, gap: 0.75, from: base(2), aim: 'near', until: 103 },
    { at: 0.55, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'near', until: 103 },
    { at: 0.7, kind: 'guided', count: 1, from: base(4), aim: 'lead', until: 103 },
  ],
  'needle-strafe': [
    { at: 0.75, kind: 'cluster', count: 1, from: base(2), aim: 'near' },
    { at: 0.35, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'near' },
  ],
  'needle-heavy': [
    { at: 0.6, kind: 'ballistic', count: 2, gap: 0.75, from: base(2), aim: 'near', until: 103 },
    { at: 0.75, kind: 'guided', count: 1, from: base(4), aim: 'lead', until: 103 },
    { at: 0.3, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'near', until: 103 },
  ],
  'needle-crossfire': [
    { at: 0.7, kind: 'cluster', count: 1, from: base(2), aim: 'near', until: 103 },
    { at: 0.8, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'near', until: 103 },
  ],
  'needle-run': [
    { at: 0.6, kind: 'ballistic', count: 2, gap: 0.75, from: base(2), aim: 'near', until: 103 },
    { at: 0.4, kind: 'guided', count: 1, from: base(0), aim: 'lead', until: 103 },
    { at: 0.5, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'near' },
  ],
  // Saltgate Canal: more fire at the ships held in the locks, from the
  // silos over them (base 1 west: guided, clusters; base 3 east: drones,
  // clusters) and the shores (base 0 west: drones, shells; base 4 east:
  // shells, guided), and the subs' salvos at the chambers.
  'saltgate-periscope': [
    { at: 0.65, kind: 'ballistic', count: 2, gap: 0.75, from: base(4), aim: 'lock' },
  ],
  // (Wave 7 stays the one wave not aimed at the locks: the jet's.)
  'saltgate-strafe': [
    { at: 0.5, kind: 'ballistic', count: 3, gap: 0.75, from: sub(0), aim: 'rear', until: 103 },
    { at: 0.6, kind: 'guided', count: 1, from: base(4), aim: 'lead', until: 103 },
    { at: 0.4, kind: 'drone', count: 5, gap: 0.35, from: base(0), until: 103 },
  ],
  'saltgate-both-chambers': [
    { at: 0.6, kind: 'ballistic', count: 2, gap: 0.75, from: base(4), aim: 'lock', until: 103 },
    { at: 0.7, kind: 'guided', count: 1, from: base(1), aim: 'lock', until: 103 },
    { at: 0.3, kind: 'drone', count: 5, gap: 0.35, from: base(3), aim: 'lock', until: 103 },
  ],
  'saltgate-gate-by-gate': [
    { at: 0.45, kind: 'ballistic', count: 3, gap: 0.75, from: sub(1), aim: 'lock', until: 103 },
    { at: 0.65, kind: 'guided', count: 1, from: base(4), aim: 'lock', until: 103 },
    { at: 0.8, kind: 'drone', count: 5, gap: 0.35, from: base(0), aim: 'lock', until: 103 },
  ],
  'saltgate-climax': [
    { at: 0.45, kind: 'ballistic', count: 3, gap: 0.75, from: sub(0), aim: 'lock', until: 103 },
    { at: 0.6, kind: 'guided', count: 2, gap: 0.8, from: base(4), aim: 'lock' },
    { at: 0.65, kind: 'ballistic', count: 2, gap: 0.75, from: base(0), aim: 'lock' },
    { at: 0.85, kind: 'drone', count: 4, gap: 0.35, from: base(3), aim: 'lock' },
  ],
  // The Behemoth Run (a small nudge: 72% / 71% on 96 seeds after log v98):
  // the south-east headland (base 3: shells, guided) at the convoy from
  // behind, a sub by your own shore, a swarm off the east silo; the tanker's
  // own strikes and the boss are as they were.
  'behemoth-periscope': [
    { at: 0.75, kind: 'drone', count: 4, gap: 0.35, from: base(0), until: 103 },
  ],
  'behemoth-tanker-or-convoy': [
    { at: 0.75, kind: 'ballistic', count: 1, from: base(3), aim: 'lead', until: 103 },
  ],
  'behemoth-both-sides': [
    { at: 0.85, kind: 'drone', count: 4, gap: 0.35, from: base(2), aim: 'lead', until: 103 },
  ],
  'behemoth-wolves': [
    { at: 0.7, kind: 'guided', count: 1, from: base(3), aim: 'lead', until: 103 },
  ],
  'behemoth-heavies': [
    { at: 0.7, kind: 'ballistic', count: 2, gap: 0.75, from: sub(2), aim: 'mid', until: 103 },
  ],
  // The Archipelago: more through the gaps and off the islets (subs 0 and
  // 1 in the gaps, the islets' drones and guided missiles), the far shore's
  // shells (bases 3, 4).
  'archipelago-islet-chain': [
    { at: 0.75, kind: 'ballistic', count: 1, from: base(4), aim: 'rear', until: 103 },
    { at: 0.45, kind: 'drone', count: 4, gap: 0.35, from: base(1), aim: 'near', until: 103 },
  ],
  'archipelago-both-ends': [
    { at: 0.5, kind: 'ballistic', count: 2, gap: 0.75, from: sub(1), aim: 'near', until: 103 },
  ],
  'archipelago-behind': [
    { at: 0.6, kind: 'ballistic', count: 2, gap: 0.75, from: sub(0), aim: 'rear', until: 103 },
  ],
  'archipelago-strafe': [
    { at: 0.55, kind: 'ballistic', count: 2, gap: 0.75, from: sub(1), aim: 'near', until: 103 },
    { at: 0.75, kind: 'guided', count: 1, from: base(2), aim: 'lead', until: 103 },
  ],
  'archipelago-both-gaps': [
    { at: 0.7, kind: 'ballistic', count: 1, from: base(4), aim: 'mid', until: 103 },
    { at: 0.35, kind: 'drone', count: 4, gap: 0.35, from: base(1), aim: 'near', until: 103 },
  ],
  'archipelago-cluster': [
    { at: 0.6, kind: 'ballistic', count: 2, gap: 0.75, from: sub(1), aim: 'near', until: 103 },
    { at: 0.8, kind: 'guided', count: 1, from: base(2), aim: 'lead', until: 103 },
  ],
  'archipelago-run': [
    { at: 0.5, kind: 'ballistic', count: 2, gap: 0.75, from: sub(0), aim: 'rear', until: 103 },
    { at: 0.7, kind: 'guided', count: 1, from: base(1), aim: 'rear', until: 103 },
  ],
};
/** An encounter as a log of version `logV` plays it (absent: this
 *  build's): a beat from a later log version (Beat `since`: log v101's
 *  chapter 2 tuning, TUNE_V101) left out, so an older log replays its waves
 *  as they were (sim/game.ts, Game.logV). */
export function liveBeats(e: Encounter, logV: number | undefined): Encounter {
  const v = logV ?? Infinity;
  const plays = (b: Beat) => (b.since === undefined || v >= b.since) && (b.until === undefined || v < b.until);
  return e.beats.every(plays) ? e : { ...e, beats: e.beats.filter(plays) };
}
const tuned = <E extends { id: string; beats: Beat[] }>(e: E): E => (TUNE_V101[e.id] ? { ...e, beats: [...e.beats, ...TUNE_V101[e.id].map(v101)] } : e);

/** One wave of a map eased for a fresh player (log v102, FRESH_V102): each
 *  a share of what the wave sends as authored (absent: 1, as it was). */
export interface FreshEase {
  /** The wave's own drones, shells and guided missiles (the shared wave
   *  table, before the planner) and the map's extra kinds (`extras`, never
   *  below one where the map sends one: each keeps its debut wave). */
  fire?: number;
  /** The launches of each of the wave's authored encounter beats (not its
   *  easy filler), rounded, never below one: smaller salvos, the same
   *  beats from the same launchers. */
  beats?: number;
  /** The wave's threat speed. */
  speed?: number;
  /** The new enemies the planner draws (foeCount), rounded down. */
  foes?: number;
}

/** The log version the fresh-start easing came in. */
export const FRESH_LOG = 102;

/** Log v102 (2026-12-08; the player reset their campaign and played fresh,
 *  with no Armory card: The Strait lost on wave 9, then in boss round 2;
 *  the "you" bot with no Armory cleared map 1 2-27% of the time, losses
 *  from waves 6-7): chapter 1 eased for a new player before the public web
 *  beta (whose players all start fresh), so the bot with no Armory clears
 *  (survives wave 10: log v102's clear, the boss rounds a bonus after it)
 *  The Strait about 75% of the time, stepping down to about 55-60% on the
 *  Harbor Mouth, the chapter's last map. Waves 6-10 mostly: fewer and
 *  slower launches, smaller authored salvos, fewer of the planner's new
 *  enemies; waves 1-5 barely. No boss round changes (the bonus stays
 *  hard), every map's own kinds and encounters kept (their identity).
 *  Read under rulesFrom(g, FRESH_LOG) only: a log before 102 plays its
 *  waves as they were. docs/design/v3-fresh-start.md. */
export const FRESH_V102: Partial<Record<MapId, Record<number, FreshEase>>> = {
  // The Strait (map 1): 32% -> 75% cleared (the bot, no Armory, 96 seeds).
  // Waves 6-10 only.
  strait: easeWaves(6, 10, { fire: 0.74, beats: 0.75, foes: 0.5, speed: 0.93 }),
  // The Kesh Hook: 18% -> 71%. From wave 5 (its two banks' first shell
  // salvo of four was the first wall a fresh player met).
  kesh: easeWaves(5, 10, { fire: 0.68, beats: 0.7, foes: 0.5, speed: 0.9 }),
  // Lee of Marrow: 24% -> 69%. Waves 6-10 (wave 10, its climb, a little
  // less eased).
  marrow: { ...easeWaves(6, 9, { fire: 0.74, beats: 0.75, foes: 0.5, speed: 0.93 }), 10: { fire: 0.8, beats: 0.75, foes: 0.5, speed: 0.93 } },
  // The Gauntlet: 0% -> 65% (no fresh bot got past wave 9). From wave 4:
  // its heavy comes on wave 5 and waves 3-5 already cost 1.4 ships.
  gauntlet: easeWaves(4, 10, { fire: 0.68, beats: 0.63, foes: 0.5, speed: 0.92 }),
  // Harbor Mouth (the chapter's last map): 0% -> 58% (1.85 ships lost by
  // wave 5, none got past wave 9). Waves 3-5 a little, 6-10 the most: the
  // fewest shells at the neck and none of the planner's new enemies (its
  // own extra kinds thinned, each still on its debut wave).
  harbor: {
    ...easeWaves(3, 5, { fire: 0.6, beats: 0.6, foes: 0.5, speed: 0.92 }),
    ...easeWaves(6, 10, { fire: 0.47, beats: 0.5, foes: 0, speed: 0.86 }),
  },
};

/** The same easing for waves `from` to `to`. */
function easeWaves(from: number, to: number, e: FreshEase): Record<number, FreshEase> {
  const out: Record<number, FreshEase> = {};
  for (let w = from; w <= to; w++) out[w] = { ...e };
  return out;
}

/** The log version chapter 2's easing for a chapter-1 graduate came in. */
export const GRAD_LOG = 103;

/** Log v103 (2026-12-08, the player on the hub, r42-ch2-fresh: "Ease
 *  chapter 2 for a chapter-1 graduate"): log v101 tuned chapter 2 harder
 *  against a mid-game Armory (Quick Reload 5, Plating 3, Supply Lines 4),
 *  but the Armory a player holds on leaving chapter 1 (the economy model,
 *  tools/v3/armory-economy: a first-try career) is Quick Reload 4, Plating
 *  1, Supply Drops 1, and with it the "you" bot cleared chapter 2 25-52%
 *  of the time. Eased so that Armory clears the chapter's first map about
 *  60% of the time, stepping down to about 50% on its last: some of
 *  v101's beats left out (Beat `until: 103`, TUNE_V101) and the same
 *  easing as FRESH_V102, mostly on waves 4-10. No boss round changes (the
 *  bonus), waves 1-3 as they were, each map's encounters, kinds and
 *  launchers kept. Read for a log of 103 or later only.
 *  docs/design/v3-fresh-start.md, "Dec 8b". */
export const FRESH_V103: Partial<Record<MapId, Record<number, FreshEase>>> = {
  // The Island (the chapter's first map; v101 left it as it was): 33% ->
  // 64% cleared (the bot, graduate Armory, 96 seeds). Waves 6-10 only:
  // fewer of the planner's new enemies, and from wave 7 (its strafer's
  // wave, where the losses started) a little less fire.
  island: { 6: { foes: 0.75 }, ...easeWaves(7, 10, { fire: 0.92, beats: 0.9, foes: 0.75 }) },
  // The Behemoth Run: 51% -> 61%. Every v101 beat left out (TUNE_V101
  // `until`), and half the planner's new enemies on waves 8-10.
  behemoth: easeWaves(8, 10, { foes: 0.5 }),
  // The Needle of Bosk: 31% -> 58%, by v101's beats alone (TUNE_V101
  // `until`: waves 6, 8 and 9's, and wave 10's shells and missile).
  // The Archipelago: 28% -> 58%. Every v101 beat left out, half the
  // planner's new enemies on waves 8-10.
  archipelago: easeWaves(8, 10, { foes: 0.5 }),
  // Saltgate Canal (the chapter's last map): 29% -> 51%, by v101's beats
  // alone (waves 7-9's, and wave 10's sub salvo; wave 6's shells and wave
  // 10's two missiles, shore shells and swarm still at the locks).
};

/** A wave's fresh-start easing (log v102, chapter 1; log v103, chapter 2)
 *  for a log of version `logV` (absent: this build's), or none. */
export function freshEase(map: MapId, wave: number, logV: number | undefined): FreshEase | undefined {
  const v = logV ?? Infinity;
  if (v >= GRAD_LOG && FRESH_V103[map]?.[wave]) return FRESH_V103[map]?.[wave];
  if (v < FRESH_LOG) return undefined;
  return FRESH_V102[map]?.[wave];
}

/** An encounter's beats as a fresh-start wave plays them (FreshEase
 *  `beats`): each beat's launches scaled, never below one. */
export function freshBeats(e: Encounter, ease: FreshEase | undefined): Encounter {
  const f = ease?.beats;
  if (f === undefined || f === 1) return e;
  return { ...e, beats: e.beats.map((b) => (b.filler || b.count <= 1 ? b : { ...b, count: Math.max(1, Math.round(b.count * f)) })) };
}

export const ENCOUNTERS: Encounter[] = [
  ...V1.map((e) => ({ ...e, version: 'v1' as const, callout: V1_CALLOUT[e.id] ?? e.name })),
  ...STRAIT_R4.map((e) => ({ ...e, version: 'v1' as const })),
  ...P4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  ...V2.map((e) => ({ ...e, version: 'v2' as const })),
  ...V3.map((e) => ({ ...e, version: 'v3' as const })),
  ...OPENERS.map((e) => ({ ...e, rev: 3, opener: true })),
  ...HARBOR_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  ...KESH_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  ...MARROW_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  // Chapter 2 (docs/design/v3-ch2-island.md, v3-ch2-behemoth.md,
  // v3-ch2-needle.md, v3-ch2-archipelago.md, v3-ch2-saltgate.md).
  ...ISLAND_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  ...BEHEMOTH_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  ...NEEDLE_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  ...ARCHIPELAGO_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  ...SALTGATE_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  // Chapter 3, Dark Water (docs/design/v3-ch3-battery.md).
  ...BATTERY_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  // (docs/design/v3-ch3-sowers.md)
  ...SOWERS_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  // (docs/design/v3-ch3-rigs.md)
  ...RIGS_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  // (docs/design/v3-ch3-lantern.md)
  ...LANTERN_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  // (docs/design/v3-ch3-dreadnought.md)
  ...DREAD_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  // Chapter 4, Open War (docs/design/v3-ch4-coves.md).
  ...COVES_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  // (docs/design/v3-ch4-delta.md)
  ...DELTA_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  // (docs/design/v3-ch4-crossing.md)
  ...CROSSING_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  // (docs/design/v3-ch4-tide.md)
  ...TIDE_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
  // (docs/design/v3-ch4-citadel.md: the game's last map)
  ...CITADEL_R4.map((e) => ({ ...e, version: 'v1' as const, rev: 4 })),
].map(busier).map(tuned);

/** The rev an encounter came in. */
export function encounterRev(e: Encounter): number {
  return e.rev ?? (e.version === 'v1' ? 1 : 2);
}

/** When an encounter's first beat launches, in seconds of the wave (as
 *  the game plans it: a wave's lead-in, then a raid's warning, then the
 *  beat's moment). */
export function firstBeatAt(e: Encounter, lead: number, warn: number, duration: number): number {
  return Math.min(...e.beats.map((b) => lead + warn + b.at * duration + (b.plus ?? 0)));
}

/** The quiet before an authored climax (rev 4, `calm`): each raid whose
 *  launches (`span` s from its start) would fall in the `calm` s before
 *  `at` starts early enough to be over by then. Returns the new starts. */
export function calmBefore(starts: number[], at: number, calm: number, span: number, earliest: number): number[] {
  return starts.map((s) => (s < at && s + span > at - calm ? Math.max(earliest, at - calm - span) : s));
}

/** Does it play under encounter rev `rev`: from its own rev to its `until`? */
export function playsAt(e: Encounter, rev: number = ENCOUNTER_REV): boolean {
  return encounterRev(e) <= rev && (e.until === undefined || rev <= e.until);
}

// ---- The versions, per map ---------------------------------------------------

/** The three reference maps: an authored layer in three versions (round
 *  12: v1, v2 Set pieces, v3 Enemy pairs). */
export type EncounterMap = 'strait' | 'gauntlet' | 'harbor';
export const ENCOUNTER_MAPS: MapId[] = ['strait', 'gauntlet', 'harbor'];
/** The maps rebuilt to the map and wave rules after them, a chapter at a
 *  time, with the original (v1) only (round 1: set pieces and enemy pairs
 *  were dropped). Chapter 1: the Kesh Hook and Lee of Marrow (encounters
 *  rev 4: docs/design/v3-ch1-kesh.md, v3-ch1-marrow.md). Chapter 2 so far:
 *  the Island and the Behemoth Run (rev 4: docs/design/v3-ch2-island.md,
 *  v3-ch2-behemoth.md). */
export type RebuiltMap = 'kesh' | 'marrow' | ChapterTwoMap | ChapterThreeMap | ChapterFourMap;
/** Chapter 2: the Island, the Behemoth Run, the Needle of Bosk, the
 *  Archipelago and Saltgate Canal (docs/design/v3-ch2-island.md,
 *  v3-ch2-behemoth.md, v3-ch2-needle.md, v3-ch2-archipelago.md,
 *  v3-ch2-saltgate.md). */
export type ChapterTwoMap = 'island' | 'behemoth' | 'needle' | 'archipelago' | 'saltgate';
export const CHAPTER_TWO_MAPS: MapId[] = ['island', 'behemoth', 'needle', 'archipelago', 'saltgate'];
/** Chapter 3, Dark Water, a map at a time as chapter 2's were: so far Battery
 *  Point (log v45, docs/design/v3-ch3-battery.md) and Sowers' Reach (log
 *  v48, docs/design/v3-ch3-sowers.md), the Rig Field (log v49,
 *  docs/design/v3-ch3-rigs.md), Dreadnought Pass (log v51,
 *  docs/design/v3-ch3-dreadnought.md) and the Black Strait, the Lantern
 *  (log v52, docs/design/v3-ch3-lantern.md). */
export type ChapterThreeMap = 'battery' | 'sowers' | 'rigs' | 'dreadnought' | 'lantern';
export const CHAPTER_THREE_MAPS: MapId[] = ['battery', 'sowers', 'rigs', 'dreadnought', 'lantern'];
/** Chapter 4, Open War, a map at a time as chapter 3's: so far the Coves
 *  (log v53, docs/design/v3-ch4-coves.md), the chapter's first, where its
 *  new enemies debut; the Delta (log v57, docs/design/v3-ch4-delta.md);
 *  Dunmar Crossing (log v58, docs/design/v3-ch4-crossing.md); Tidewater
 *  Flats (log v61, docs/design/v3-ch4-tide.md); and the Citadel of Vey (log
 *  v60, docs/design/v3-ch4-citadel.md: the chapter's and the game's last
 *  map). */
export type ChapterFourMap = 'coves' | 'delta' | 'crossing' | 'tide' | 'citadel';
export const CHAPTER_FOUR_MAPS: MapId[] = ['coves', 'delta', 'crossing', 'tide', 'citadel'];
export const REBUILT_MAPS: MapId[] = ['kesh', 'marrow', ...CHAPTER_TWO_MAPS, ...CHAPTER_THREE_MAPS, ...CHAPTER_FOUR_MAPS];
/** Every map with an authored encounter layer. */
export const LAYER_MAPS: MapId[] = [...ENCOUNTER_MAPS, ...REBUILT_MAPS];

/** Does this map have authored encounters (a map card turns them on in its
 *  production setup)? */
export function hasEncounters(map: MapId): boolean {
  return LAYER_MAPS.includes(map);
}

export interface VersionDef {
  /** Its name and its idea in a line, for the player. */
  name: string;
  idea: string;
  /** A call-out as each encounter starts (data/encounters' `callout`). */
  callouts: boolean;
  /** Each wave's share of the shared wave's own drones and missiles (waves
   *  1 to 10; 1 is the wave as it is). The set pieces move budget from the
   *  quiet waves to theirs: the ten add up to no more than ten. */
  scale?: number[];
  /** Enemies it brings that the map's chapter doesn't (v3's pairs). */
  guests?: FoeId[];
}

const QUIET = 0.85;
const PEAK = 1.15;
/** Set pieces on waves 3, 5, 8 and 10. Harbor Mouth's on 2, 4, 7 and 10:
 *  its shared wave 5 is already a step up (strafers, bombers and a heavy
 *  arrive by then), and waves 8 and 9, its cliff in v1, are quiet. */
const SET_PIECES = [0.9, QUIET, PEAK, QUIET, PEAK, QUIET, QUIET, PEAK, QUIET, 1.0];
/** The Gauntlet: its shared waves 5 and 8 are already steps up (wave 8 is
 *  a cliff in every version), so those set pieces come on less budget. */
const SET_PIECES_GAUNTLET = [0.9, 0.85, 1.15, 0.95, 1.0, 0.85, 0.85, 0.85, 0.85, 1.0];
/** Round 12's fixes (the player, round 11: Harbor Mouth's wave 8 sank four
 *  ships with aimed weapons and one with weapons that fire themselves, "a
 *  test of your build, not an unfair wall"): wave 8 is the shared wave
 *  again (1.0, was 0.9). The rule now: a wave may hurt, but must not end
 *  the run for every kit (measured with both kits, docs/design/
 *  v3-round12-encounter-versions.md). */
const SET_PIECES_HARBOR = [0.9, 1.05, 0.95, 1.1, 0.95, 0.95, 1.0, 1.0, 0.9, 1.0];

/** v3: a wave with an enemy pair gives up a little more of its own fire
 *  than the pair's launches (a pair is worth more than its count). */
const PAIRS = [1, 0.95, 0.9, 1.0, 0.8, 0.85, 0.85, 1.0, 0.75, 0.7];
/** Harbor Mouth's pairs come with less of its own fire: the narrows give
 *  the guests' shots nowhere to miss. Round 12's fixes: wave 8 (its two
 *  Hydras) keeps all of its own fire again (1.0, was 0.75), and its pairs
 *  take drones out of it rather than missiles, so it stays the test of
 *  your build it is in v1 (the rule above). */
const PAIRS_HARBOR = [1, 0.9, 0.85, 0.8, 0.65, 0.7, 0.65, 1.0, 0.65, 0.75];
/** The Gauntlet's siege gun (wave 6) is the heaviest guest: its wave gives
 *  up more. */
const PAIRS_GAUNTLET = [1, 0.95, 0.8, 0.8, 0.75, 0.75, 0.85, 0.65, 0.85, 0.8];

export const MAP_VERSIONS: Record<EncounterMap, Record<EncounterVersion, VersionDef>> = {
  strait: {
    v1: { name: 'Original', idea: 'The first encounters: one small scripted moment in most waves, on top of the shared waves.', callouts: false },
    v2: { name: 'Set pieces', idea: 'Four big named moments built on the three bases in a row (the sweep), announced as they start, with quiet waves between.', callouts: true, scale: SET_PIECES },
    v3: { name: 'Enemy pairs', idea: 'An enemy pair in most waves: Hydra + swarm, Scavenger + swarm, helicopter + sub, each taught, then combined, then overlapped.', callouts: false, scale: PAIRS, guests: ['scavenger', 'attackHeli', 'torpedoSub'] },
  },
  gauntlet: {
    v1: { name: 'Original', idea: 'The first encounters: one small scripted moment in most waves, on top of the shared waves.', callouts: false },
    v2: { name: 'Set pieces', idea: 'Four big named moments built on the two shores (a true pincer), announced as they start, with quiet waves between.', callouts: true, scale: SET_PIECES_GAUNTLET },
    v3: { name: 'Enemy pairs', idea: 'An enemy pair in most waves: Hydra + swarm, armored drones + Hydra, truck + siege gun, each taught, then combined, then overlapped.', callouts: false, scale: PAIRS_GAUNTLET, guests: ['armored', 'siege'] },
  },
  harbor: {
    v1: { name: 'Original', idea: 'The first encounters: one small scripted moment in most waves, on top of the shared waves.', callouts: false },
    v2: { name: 'Set pieces', idea: 'Four big named moments built on the narrows (a sub ambush at the mouth), announced as they start, with quiet waves between.', callouts: true, scale: SET_PIECES_HARBOR },
    v3: { name: 'Enemy pairs', idea: 'An enemy pair in most waves: Hydra + swarm, helicopter + sub, Spotter + siege gun, each taught, then combined, then overlapped.', callouts: false, scale: PAIRS_HARBOR, guests: ['attackHeli', 'torpedoSub', 'spotter', 'siege'] },
  },
};

/** Log v30 (the player's v29 replays of chapter 1: "pretty easy till the
 *  last like two waves"; both maps lost nothing for 6-9 waves, then lost
 *  everything in the last two to four): a rebuilt map's v1 moves a little
 *  of its shared waves' fire from the end to the start, so wave 10 is the
 *  top of a climb, not a cliff (docs/design/v3-ch1-kesh.md, "After the
 *  v29 replay"). Within ±15% of each wave (rule w-budget), never more than
 *  the ten. */
const KESH_CLIMB = [1, 0.9, 1, 1.05, 1.05, 1.08, 1.08, 1.06, 0.93, 0.85];
const MARROW_CLIMB = [1, 1, 1.06, 1.04, 1, 1.05, 1, 1, 1, 0.85];
/** Saltgate Canal (log v42; the player's v38 play: waves 1-6 rated 1-2 for
 *  difficulty and fun, intensity 1): a little of waves 6-10's fire moves to
 *  waves 1-5, within ±15% of each wave and never more than the ten. */
const SALTGATE_CLIMB = [1.08, 1.1, 1.1, 1.06, 1.04, 0.88, 0.9, 0.94, 0.88, 0.96];
/** Dreadnought Pass (log v51): its shared waves are light (threat scale
 *  0.85) but its battleship's broadsides come on top on waves 3, 6, 9 and
 *  10, so the waves keep the table, within ±15% of each wave. */
const DREAD_CLIMB = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
/** Battery Point (log v45; the player's three v40 runs: the bot lost two
 *  ships in waves 1-5 and won 8% with the player's Armory): waves 5-10
 *  send a little less, within ±15% of each wave and never more than the
 *  ten. */
const BATTERY_CLIMB = [1.05, 1.05, 1, 0.96, 0.9, 0.88, 0.88, 0.88, 0.88, 0.9];
/** Sowers' Reach (log v48): its shared waves are among the heaviest of any
 *  map (threat scale 1.45: the bot won 0-8% with the player's Armories), so
 *  waves 4-10 sent a little less (0.88-0.95). Log v66: the whole wave again,
 *  the mines' own pause (a ship stops itself for one) and their earlier
 *  sighting having taken most of what the cut gave back. */
const SOWERS_CLIMB = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
/** The Rig Field (log v49): its shared waves are the heaviest of any map
 *  (threat scale 1.7), flat for seven waves and then a cliff on wave 8, so
 *  waves 1-5 send a little more and waves 8-10 a little less, within ±15%
 *  of each wave and never more than the ten. */
const RIGS_CLIMB = [0.9, 0.95, 0.95, 0.9, 0.86, 0.94, 0.95, 0.92, 0.86, 0.96];
/** The Black Strait (log v52): its shared waves are heavy (threat scale
 *  1.45), so waves 4-10 send a little less, within ±15% of each wave and
 *  never more than the ten. */
const LANTERN_CLIMB = [1, 0.9, 0.9, 0.88, 0.9, 0.86, 0.86, 0.86, 0.86, 0.88];
/** The Coves (log v53): its shared waves sink more on the map's own convoy
 *  (Pairs at the campaign's schedule; the card played today's convoy
 *  controls before, where a Box takes a hit less from every ram), so every
 *  wave but the first sends a little less, the most off wave 9, within
 *  ±15% of each wave and never more than the ten. */
const COVES_CLIMB = [1, 0.92, 0.9, 1, 1.05, 0.88, 0.9, 0.95, 0.92, 1];
/** The Delta (log v57): its shared waves (threat scale 1.5) are flat for
 *  four waves and then climb to a wave 10 of 1.2 ships, so waves 2-4 send
 *  a little more and waves 9-10 a little less, within ±15% of each wave
 *  and never more than the ten. */
/** The Citadel (log v60): its shared waves are heavy with sub salvos, so
 *  the climb sends a little less than the shared wave from wave 2 (within
 *  rule w-budget's ±15%). */
const CITADEL_CLIMB = [1, 0.9, 0.9, 0.88, 0.88, 0.86, 0.92, 0.86, 0.88, 0.9];
const DELTA_CLIMB = [1, 0.88, 0.86, 0.86, 0.86, 0.86, 0.86, 0.86, 0.86, 0.86];
/** Dunmar Crossing (log v58): its shared waves are heavy (threat scale
 *  1.65) on the map's own convoy, within ±15% of each wave and never more
 *  than the ten. */
const CROSSING_CLIMB = [0.85, 1, 1, 1, 1, 0.96, 0.94, 0.92, 0.9, 0.86];
/** Tidewater Flats (log v61): within ±15% of each shared wave. */
const TIDE_CLIMB = [1, 0.9, 0.88, 0.92, 0.88, 0.86, 0.86, 0.86, 0.86, 0.86];

/** A rebuilt map's one version: the original (v1). */
const REBUILT_VERSIONS: Record<RebuiltMap, Partial<Record<EncounterVersion, VersionDef>>> = {
  kesh: { v1: { name: 'Original', idea: 'One encounter a wave, built on the apex of the hook.', callouts: false, scale: KESH_CLIMB } },
  marrow: { v1: { name: 'Original', idea: 'One encounter a wave, built on the radar tower and the stretch it guards.', callouts: false, scale: MARROW_CLIMB } },
  // Chapter 2.
  island: { v1: { name: 'Original', idea: 'One encounter a wave, built on the island\'s point-blank silos and the north lane; attack helicopters off the island from wave 6.', callouts: false } },
  behemoth: { v1: { name: 'Original', idea: 'One encounter a wave, built on the supertanker and the convoy sailing below it; jets and heavies at the tanker from wave 4.', callouts: false } },
  needle: { v1: { name: 'Original', idea: 'One encounter a wave, built on the mouth of the Needle, where the convoy queues in single file under both headlands; armored drones in small walls from wave 4.', callouts: false } },
  archipelago: { v1: { name: 'Original', idea: 'One encounter a wave, built on the chain of islets: fire from the islets, through the gaps between them, from the far shore and from behind, at once; drone motherships off the west islets from wave 4.', callouts: false } },
  saltgate: { v1: { name: 'Original', idea: 'One encounter a wave, built on the two locks: the ships wait in each chamber while it fills, and the silos over the locks fire at them with little warning; rocket trucks drive down to the locks from wave 4.', callouts: false, scale: SALTGATE_CLIMB } },
  // Chapter 3.
  battery: { v1: { name: 'Original', idea: 'One encounter a wave, built on the two allied shore guns on the headland: they cover the ships about to deliver while they stand, and the enemy\'s shells and heavies go for them first; jets come in dark from wave 4.', callouts: false, scale: BATTERY_CLIMB } },
  rigs: { v1: { name: 'Original', idea: 'One encounter a wave, built on the four enemy oil rigs in the sea just above the lane: each fires from point-blank and takes forty hits, and one brought down stays down; relief rigs are towed in to stand where one fell from wave 4.', callouts: false, scale: RIGS_CLIMB } },
  lantern: { v1: { name: 'Original', idea: 'One encounter a wave, built on the night: a threat is a glow until the lighthouse beam, the carrier\'s lamp lights it (it is always dark: no Star Shell), and the enemy\'s own bank in the south-east, behind the ships as they deliver, is never in the beam; siege guns rise on that dark bank from wave 4.', callouts: false, scale: LANTERN_CLIMB } },
  dreadnought: { v1: { name: 'Original', idea: 'One encounter a wave, built on the battleship that steams down the deep channel against the convoy firing broadsides: fifty hits sink it, or its broadsides can be shot down one by one; spotter planes lay its guns on a ship from wave 4.', callouts: false, scale: DREAD_CLIMB } },
  // Chapter 4.
  coves: { v1: { name: 'Original', idea: 'One encounter a wave, built on the four smugglers\' coves two seconds from the lane, three on the north shore and one on the south by the delivery end: their fast boats come at the ship passing each cove mouth; fire ships that burn where they are sunk from wave 4.', callouts: false, scale: COVES_CLIMB } },
  citadel: { v1: { name: 'Original', idea: 'One encounter a wave, built on the Citadel over the narrows: its fire is the shortest on the map, its shield rises again every wave on three generators spread round the map until it is destroyed (once, for good, till the boss), and from wave 4 it fires under its dome, where nothing can be shot until the shield is down.', callouts: false, scale: CITADEL_CLIMB } },
  delta: { v1: { name: 'Original', idea: 'One encounter a wave, built on the fork: the switch sends the next ships north under the enemy bank, middle past the carrier, or south out of reach, and the enemy fires at the branch it is set to; incendiaries burst on that branch\'s mouth from wave 4.', callouts: false, scale: DELTA_CLIMB } },
  crossing: { v1: { name: 'Original', idea: 'One encounter a wave, built on the two convoys that pass each other in the middle of the strait, outbound east in the north lane under the north shore and inbound west in the south lane under the south shore: spotter beacons rise between the lanes where the next ships cross and call shells on both from wave 4.', callouts: false, scale: CROSSING_CLIMB } },
  tide: { v1: { name: 'Original', idea: 'One encounter a wave, built on the tide: the flats lane by the carrier floats only at high water, so when the tide goes out mid-wave every ship crowds into the deep channel under the guns, and the enemy saves its fire for the crowd; cluster missiles at the ebb from wave 4.', callouts: false, scale: TIDE_CLIMB } },
  sowers: { v1: { name: 'Original', idea: 'One encounter a wave, built on the mines that drift down across the lane on the current: each one sinks a ship that sails into it and takes one shot to clear, and they come while the shells and missiles do; stealth bombers sow mines just ahead of the ships from wave 4.', callouts: false, scale: SOWERS_CLIMB } },
};

/** A map's version (none for a map with no authored layer, or a version a
 *  rebuilt map does not have). */
export function versionDef(map: MapId, v: EncounterVersion): VersionDef | undefined {
  return (MAP_VERSIONS as Partial<Record<MapId, Record<EncounterVersion, VersionDef>>>)[map]?.[v] ?? (REBUILT_VERSIONS as Partial<Record<MapId, Partial<Record<EncounterVersion, VersionDef>>>>)[map]?.[v];
}

/** "v2 Set pieces". */
export function versionLabel(map: MapId, v: EncounterVersion): string {
  const d = versionDef(map, v);
  return d ? `${v} ${d.name}` : v;
}

/** Are the call-outs on for this run? */
export function calloutsOn(map: MapId, s: EncounterSetup): boolean {
  return s.callouts ?? versionDef(map, setupVersion(s))?.callouts ?? false;
}

/** A wave's share of its own drones and missiles under a version (1: the
 *  shared wave's). */
export function waveScale(map: MapId, v: EncounterVersion, wave: number): number {
  return versionDef(map, v)?.scale?.[wave - 1] ?? 1;
}

/** A map's fire, the same in every version (rev 3, round 12's fixes): from
 *  wave `from` to `to`, `more` more of the wave's own drones and missiles
 *  on top of the version's budget. The player found The Strait "a bit easy"
 *  (won with one ship lost, round 11): waves 5-10 send about 10% more. The
 *  encounter layer is lab only, so the campaign's Strait is unchanged. */
export const MAP_FIRE: Partial<Record<EncounterMap | RebuiltMap, { from: number; to: number; more: number }>> = {
  strait: { from: 5, to: 10, more: 0.1 },
  // Lee of Marrow (log v32, round 8): its radar tower takes three hits now,
  // not two, so it stands (and slows the enemy over the middle) a wave or
  // two longer; waves 7-10 send 10% more to keep the map about as hard as
  // it was (docs/design/v3-ch1-marrow.md, "After round 8"). Not wave 6: it
  // already sends 1.13 times its shared wave (rule w-budget, ±15%).
  marrow: { from: 7, to: 10, more: 0.1 },
};

/** How much more fire a map's wave sends in every version (0: none; never
 *  under a rev before 3). */
export function waveFire(map: MapId, wave: number, rev: number = ENCOUNTER_REV): number {
  const f = (MAP_FIRE as Partial<Record<MapId, { from: number; to: number; more: number }>>)[map];
  return f && rev >= 3 && wave >= f.from && wave <= f.to ? f.more : 0;
}

/** A map's signature threat (log v33, the player's round 9,
 *  r9-map-signature: docs/design/v3-combo-diversity.md). Waves 1-10 threw
 *  much the same on every map (drones and shells 60-80% of what shows), so
 *  the same first pick won everywhere. A chapter 2 map now brings its boss
 *  round's own kind early, in the wave planner (so each wave's launches stay
 *  the shared wave's, rule w-budget): from wave `from`, `foeShare` of the
 *  wave's new enemies (data/foes.ts foeCount, rounded up) are `foe`; the
 *  wave's own strike jets fly at `jets` and its heavy cruise missiles go for
 *  `heavies` ('vip': the supertanker's lane, the tanker). Lab only, under
 *  the encounter layer (rev 4), as every encounter; a campaign run and a
 *  shared wave (`only: []`) play the planner as it was. */
export interface MapSignature {
  from: number;
  foe?: FoeId;
  foeShare?: number;
  /** The Needle of Bosk (log v35): each signature enemy comes as a small
   *  wall of `block` of them (an Armored Drone is one drone, not a
   *  platform), out of one base 0.35 s apart, in place of the drone swarm
   *  it stands in for and never more than that swarm's drones (rule
   *  w-budget). */
  block?: number;
  /** The Archipelago (log v37): the wave's new enemies stand in as one of
   *  the map's own threat kinds instead of a foe (its drone motherships,
   *  out of the bases that launch them), `foeShare` of them as with `foe`,
   *  each taking out of the wave what the enemy it stands in for would
   *  have (rule w-budget). */
  kind?: ThreatKind;
  /** The Archipelago (log v37): each signature threat comes with one of
   *  these (a Scavenger Drone, the Supply Raid's own), its launch taken out
   *  of the wave's own drones one for one, so the wave sends no more (rule
   *  w-budget). */
  escort?: FoeId;
  jets?: BeatAim;
  heavies?: BeatAim;
  /** Saltgate Canal (log v38): the wave's own cluster missiles fly at this
   *  ('lock': the ships held at the lock nearest their silo). */
  clusters?: BeatAim;
  /** Saltgate Canal (log v42): the wave's Rocket Trucks fire their salvos
   *  at this ('lock': the ships held at the lock nearest the truck). */
  trucks?: BeatAim;
  /** Battery Point (log v45): the wave's own strike jets come in dark, as
   *  Stealth Strafers (the Blackout's own: no warning arrow, only their
   *  short run-in), one for one, so the wave sends no more (rule w-budget). */
  stealth?: boolean;
  /** Sowers' Reach (log v48): the wave's stealth bombers (the Carpet Run's
   *  own) sow this many mines each, in place of their missiles, in the
   *  water just ahead of the ships, from a line along the up-current edge
   *  of the lane (data/config.ts SOW). */
  sow?: number;
  /** Dreadnought Pass (log v51): a spotter's call is the battleship's
   *  guns: its shells come from the Dreadnought's hull while it steams on
   *  the map (a flash there as each one fires), and from over the horizon
   *  otherwise, as any spotter's. */
  guns?: boolean;
  /** The Black Strait (log v52): the wave's siege guns rise beside these
   *  bases in turn (the enemy's dark bank, never in the lighthouse beam),
   *  not beside any base. */
  beside?: number[];
  /** The Black Strait (log v52): and fire this many salvos each (a siege
   *  gun's own: 3). */
  salvos?: number;
  /** Log v96 (the Black Strait; the player: "make sure [stealth bombers and
   *  stealth fighters are] on here cause that would work really well with
   *  [the darkness]"): from log `log`, the wave's signed new enemies come as
   *  these, in turn, wave by wave (absent for a wave: `foe`, every one), so
   *  the wave sends no more (each still stands in for the enemy drawn). */
  mix?: { log: number; waves: Partial<Record<number, FoeId[]>> };
  /** The Coves (log v53): how many of the wave's own fast boats (the map's
   *  extras, after its encounters took theirs) come as fire ships, wave by
   *  wave from `from` (data/config.ts FIRESHIP), one for one, so the wave
   *  sends no more (rule w-budget). */
  fireShips?: number[];
  /** The Citadel (log v60): how many of the wave's own guided missiles and
   *  shells (what is left of them after its encounters took theirs; with
   *  none left, a guided missile in place of two of its drones) the
   *  Citadel launches under its dome, wave by wave from `from` (rule
   *  w-budget): while the shield stands, each can't be shot until it has
   *  left the dome (data/config.ts CITADEL). */
  dome?: number[];
  /** The Delta (log v57): the wave's Incendiary Missiles fly at this
   *  ('switch': they burst on the mouth of the branch the fork's switch is
   *  set to, ahead of the next ships). */
  clouds?: BeatAim;
  /** Dunmar Crossing (log v58): the wave's signature Lure Beacons rise at
   *  the crossing and call shells (BeaconCall); each one's calls come out
   *  of the wave's own shells, one for one (rule w-budget). */
  beacons?: BeaconCall;
  /** Tidewater Flats (log v61): at each wave's ebb (MAP_TIDE) so many
   *  cluster missiles at the crowd in the deep channel, wave by wave from
   *  `from`, out of `ebbBase`, one for one out of the wave's own clusters
   *  and then its shells (a shell comes as a cluster), so the wave sends no
   *  more launches (rule w-budget). */
  ebb?: number[];
  ebbBase?: number;
}

export const MAP_SIGNATURE: Partial<Record<EncounterMap | RebuiltMap, MapSignature>> = {
  // The Island: attack helicopters off the island, the Gunship Wall's own,
  // from wave 6 (waves 2-5 are the debut waves, each its one new enemy).
  island: { from: 6, foe: 'attackHeli', foeShare: 1 },
  // The Behemoth Run: a strike on the supertanker, its boss rounds' own
  // (MAP_BOSS): the wave's jets strafe the deep lane and its heavies go for
  // the tanker, from wave 4 (the first jet).
  behemoth: { from: 4, jets: 'vip', heavies: 'vip' },
  // The Needle of Bosk (log v35, docs/design/v3-ch2-needle.md): armored
  // drones, the Shield Wall's own, in small walls from wave 4 (the first
  // wave after the Island's debut of them, so no debut wave is needed here).
  needle: { from: 4, foe: 'armored', foeShare: 1, block: 2 },
  // The Archipelago (log v37, docs/design/v3-ch2-archipelago.md): drone
  // motherships off the west islets, the Supply Raid's (MAP_BOSS), from
  // wave 4: each crawls over the convoy towards the carrier and launches
  // mini-drones as it goes, so the drones come at the ships from wherever
  // it is. Each comes with a Scavenger Drone, the Supply Raid's own, in
  // from an edge: it locks the pickups in its ring (the mothership's drop
  // among them) until it is shot down.
  archipelago: { from: 4, kind: 'mothership', foeShare: 1, escort: 'scavenger' },
  // Saltgate Canal (log v42, docs/design/v3-ch2-saltgate.md; the player's
  // answer to the v38 card: "switch the signature for the canal ... make it
  // the boss the trucks"): the trucks come to the locks, from wave 4. Half
  // the wave's new enemies (rounded up) are Rocket Trucks, the Gatecrashers'
  // own, down the pop-up roads to the bank by each lock, their salvos at the
  // ships held there (`trucks`: 'lock'); a truck can be shot on the way in.
  // And the wave's own cluster missiles, off the silos over the locks or a
  // truck, go for the ships held in them, splitting over a full chamber (the
  // boss rounds' clusters do the same). Log v38-v41: Torpedo Subs in place
  // of the trucks (the player: put the subs on a more open map).
  saltgate: { from: 4, foe: 'rocketTruck', foeShare: 0.5, clusters: 'lock', trucks: 'lock' },
  // Battery Point (log v45, docs/design/v3-ch3-battery.md): "silence the
  // battery", from wave 4. The wave's heavy cruise missiles go for your two
  // shore guns on the headland while one stands (aim 'post'; with both
  // knocked out, the ship nearest them), so each is a choice: eight hits to
  // keep the guns firing, or the guns down for twelve seconds over the ships
  // about to deliver. And the wave's strike jets come in dark, as Stealth
  // Strafers, the Blackout's own (the boss rounds' night raiders), with no
  // warning arrow. Chapter 3's new enemies keep their debut waves (2-6).
  battery: { from: 4, heavies: 'post', stealth: true },
  // Sowers' Reach (log v48, docs/design/v3-ch3-sowers.md): "sown", from
  // wave 4. Half the wave's new enemies (rounded up) are Stealth Bombers,
  // the Carpet Run's own, and every stealth bomber sows mines in the water
  // just ahead of the ships in place of its missiles, from a line along the
  // up-current edge of the lane: a mine with the shortest warning on the
  // map, from a bomber that takes six hits to stop.
  sowers: { from: 4, foe: 'stealthBomber', foeShare: 1, sow: 3 },
  // Dreadnought Pass (log v51, docs/design/v3-ch3-dreadnought.md): "laying
  // the guns", from wave 4. The wave's new enemies are Spotter Planes (the
  // Fire Mission's own), one for one, and a spotter's call is the
  // battleship's guns: from its hull while it is on the map.
  dreadnought: { from: 4, foe: 'spotter', foeShare: 1, guns: true },
  // The Rig Field (log v49, docs/design/v3-ch3-rigs.md): "relief rigs", from
  // wave 4. The wave's new enemies come as relief rigs, towed in from an edge
  // along the rig line (TOW: eight hits on the way in) to stand where a rig
  // was brought down, its station launching again, or, with none down, to
  // mend the most damaged rig standing; either way it comes loaded and fires
  // its rack at the ship nearest it as it docks. A rig brought down does not
  // stay quiet for free.
  rigs: { from: 4, kind: 'rig', foeShare: 1 },
  // The Black Strait (log v52, docs/design/v3-ch3-lantern.md): "guns in the
  // dark", from wave 4. The wave's new enemies are Siege Batteries, the
  // Bombardment's own, and they rise beside the enemy's bank in the south-
  // east (bases 4 and 5, in turn), the one shore the lighthouse beam never
  // reaches, right behind the ships as they deliver: their circles on the
  // lane show; the gun that fires them is a glow, five hits while it is up.
  // Log v96: from wave 6 one of each wave's guns comes as a Stealth
  // Strafer or a Stealth Bomber (the Blackout's and the Carpet Run's own),
  // dark against the dark: three of each over waves 6-10.
  lantern: {
    from: 4,
    foe: 'siege',
    foeShare: 1,
    beside: [4, 5],
    salvos: 1,
    mix: {
      log: 96,
      waves: { 6: ['siege', 'stealthJet'], 7: ['siege', 'stealthBomber'], 8: ['siege', 'stealthJet'], 9: ['siege', 'stealthBomber'], 10: ['siege', 'stealthJet', 'stealthBomber'] },
    },
  },
  // The Coves (log v53, docs/design/v3-ch4-coves.md): "fire ships", from
  // wave 4. So many of the wave's own fast boats come out of the coves as
  // fire ships (FIRESHIP: three hits; sunk, or where it rams, its fireball
  // burns on the water), one for one, the Fire Fleet's own. Not the wave's
  // new enemies: chapter 4's four debut here on waves 2-5.
  coves: { from: 4, fireShips: [1, 1, 0, 1, 1, 1, 2] },
  // The Delta (log v69, docs/design/v3-ch4-delta.md): "a truck on every
  // bank", from wave 4 (log v57's "fire on the branch" went with the fork).
  // The wave's new enemies come as Rocket Trucks, down the pop-up roads to
  // the banks over every leg of the river (the north coast, both sides of
  // the island, the islets, the south bank), each firing its salvos at the
  // ship nearest it (`trucks: 'near'`): a river three times the usual
  // length has a gun on every stretch of it.
  delta: { from: 4, foe: 'rocketTruck', foeShare: 1, trucks: 'near' },
  // Dunmar Crossing (log v58, docs/design/v3-ch4-crossing.md): "spotters at
  // the crossing", from wave 4. Half the wave's new enemies (rounded up)
  // are Lure Beacons that rise between the lanes where the next two ships
  // pass and call shells on the ship nearest them (SPOTTER), the Beacon
  // Line's own; each one's shells come out of the wave's own.
  crossing: { from: 4, foe: 'lure', foeShare: 0.5, beacons: SPOTTER },
  // Tidewater Flats (log v61, docs/design/v3-ch4-tide.md): "the ebb
  // strike", from wave 4. At each wave's low water so many of the wave's own
  // clusters (then shells, as clusters) fly off the middle silo at the crowd
  // in the deep channel, one for one, the Low Water's own.
  tide: { from: 4, ebb: [0, 1, 1, 0, 0, 1, 0], ebbBase: 1 },
  // The Citadel (log v60, docs/design/v3-ch4-citadel.md): "under the dome",
  // from wave 4. Everything the Citadel fires leaves under its dome, and so
  // many more of the wave's own guided missiles and shells come off the
  // Citadel itself: while the shield stands, each can't be shot until it
  // has left the dome, a breath from the narrows.
  // The shield rises again every wave (SHIELD_RISES), so the generators are
  // the price of shooting the keep's fire early, every wave. Log v67: two of
  // them a wave (one before), because the Citadel is destroyed once and the
  // dome's fire is what the waves before it falls are about.
  citadel: { from: 4, dome: [2, 2, 2, 2, 2, 2, 2] },
};

/** A map's new enemies that come as another (log v42, lab only, under the
 *  encounter layer as the signature, waves 1-10): Saltgate Canal sends no
 *  Torpedo Sub (the player: "we can make the [sub] on a different map that's
 *  more open"), so a sub the planner draws there comes as a Rocket Truck,
 *  the same weight out of the wave (both are heavy: a drone swarm and a
 *  missile, rule w-budget). The campaign plays the planner as it was. */
export const MAP_FOE_SWAP: Partial<Record<EncounterMap | RebuiltMap, Partial<Record<FoeId, FoeId>>>> = {
  saltgate: { torpedoSub: 'rocketTruck' },
  tide: { tender: 'lure', bodyguard: 'lure' },
};

/** A map's new enemies that come as another on its early waves only (log
 *  v60, lab only, under the encounter layer as MAP_FOE_SWAP). The Citadel:
 *  a Bodyguard Ring's heavy comes off the Citadel itself, a breath from
 *  the narrows, behind its guards, and on waves 2-5 it sank a third of a
 *  ship a run for the bot on its own (waves 1-5 lost 1.16 against the asked
 *  0.4-0.8), and on wave 6 it made a cliff (2.4x wave 5 on tough runs);
 *  there the planner's Bodyguard comes as a Lure Beacon, another of
 *  chapter 4's own. From wave 7 the Bodyguard comes as drawn. */
export const MAP_FOE_SWAP_EARLY: Partial<Record<EncounterMap | RebuiltMap, { until: number; swap: Partial<Record<FoeId, FoeId>> }>> = {
  citadel: { until: 6, swap: { bodyguard: 'lure' } },
};

/** The enemy a drawn one comes as on this map, under a run's encounter
 *  setup (itself with no layer, before rev 4, on the shared wave or past
 *  wave 10). */
export function swapFoe(map: MapId, wave: number, id: FoeId, setup: Pick<EncounterSetup, 'rev' | 'only'> | null | undefined): FoeId {
  if (!setup || setup.rev < 4 || (setup.only && !setup.only.length) || wave > 10) return id;
  const early = (MAP_FOE_SWAP_EARLY as Partial<Record<MapId, { until: number; swap: Partial<Record<FoeId, FoeId>> }>>)[map];
  if (early && wave <= early.until && early.swap[id]) return early.swap[id]!;
  return (MAP_FOE_SWAP as Partial<Record<MapId, Partial<Record<FoeId, FoeId>>>>)[map]?.[id] ?? id;
}

/** A map's signature for a wave under a run's encounter setup (none before
 *  rev 4, past wave 10, or on the shared wave: `only: []`). */
export function signatureOf(map: MapId, wave: number, setup: Pick<EncounterSetup, 'rev' | 'only'> | null | undefined): MapSignature | undefined {
  if (!setup || setup.rev < 4 || (setup.only && !setup.only.length) || wave > 10) return undefined;
  const sig = (MAP_SIGNATURE as Partial<Record<MapId, MapSignature>>)[map];
  return sig && wave >= sig.from ? sig : undefined;
}

/** Tidewater Flats (log v61, docs/design/v3-ch4-tide.md): under the
 *  encounter layer the tide keeps each wave's own clock instead of running
 *  on through the waves: the wave opens on high water, the tide goes out at
 *  its `ebb` (as a beat's `at`: a share of the wave after its lead-in and a
 *  raid's warning) and the flats stay dry `low` s, then it floods for the
 *  rest of the wave. So the ebb is a moment the encounters can be written
 *  round. A campaign run, a rev 3 log and the shared wave (`only: []`) keep
 *  the tide running on the clock as before (MapDef `tide`). */
export interface TideClock {
  ebb: number[];
  low: number[];
}
export const MAP_TIDE: Partial<Record<MapId, TideClock>> = {
  tide: { ebb: TIDE_EBB, low: TIDE_LOW },
};
export function tideClock(map: MapId, wave: number, setup: Pick<EncounterSetup, 'rev' | 'only'> | null | undefined): { ebb: number; low: number } | undefined {
  if (!setup || setup.rev < 4 || (setup.only && !setup.only.length) || wave > 10) return undefined;
  const c = MAP_TIDE[map];
  return c ? { ebb: c.ebb[wave - 1], low: c.low[wave - 1] } : undefined;
}

/** Log v55 (round 15, the player on Sowers' Reach: "have the mines surface
 *  once the ships are close to them"): on these maps, under the encounter
 *  layer, every mine drifts hidden (no launch warning, nothing to see or
 *  shoot) until a ship's sailing would bring it onto one within
 *  `MINE.surface` s; then it surfaces in that ship's path. The boss rounds
 *  too. A campaign run, a rev 3 log and the shared wave (`only: []`) keep
 *  every mine in sight from its chute, as before. */
export const HIDDEN_MINES: readonly MapId[] = ['sowers'];

/** Log v55 (round 15, the player on the Rig Field: "it has to consume X
 *  amount of your ammo to be destroyed"): on these maps, under the
 *  encounter layer, a rig's hits count the player's shots, not their
 *  damage (sim/game.ts `rigShot`). Log v74 (the player on the Dreadnought:
 *  "make it the same as the Oil rigs, where it needs x amount of ammo to
 *  take it out"): the battleship's hull and its gun turrets count shots
 *  too (DREAD_PASSES `hp`, config.ts TURRET.hp are shots). */
export const SHOT_RIGS: readonly MapId[] = ['rigs', 'citadel', 'dreadnought'];

/** Log v60 (The Citadel, lab only, under the encounter layer): the shield
 *  rises again at the start of every wave: a generator brought down stands
 *  again, until the Citadel itself is destroyed; log v67: then it and the
 *  generators stay down till the boss rebuilds them (data/config.ts CITADEL).
 *  On these maps the generators and the Citadel count shots too
 *  (SHOT_RIGS). A campaign run, a rev 3 log and the shared wave keep the
 *  campaign's: brought down, they stay down. */
export const SHIELD_RISES: readonly MapId[] = ['citadel'];

type LayerSetup = Pick<EncounterSetup, 'rev' | 'only'> | null | undefined;
const layerOn = (setup: LayerSetup) => !!setup && setup.rev >= 4 && !(setup.only && !setup.only.length);

/** Do this map's mines drift hidden until a ship comes close (log v55)? */
export function hiddenMinesOn(map: MapId, setup: LayerSetup): boolean {
  return HIDDEN_MINES.includes(map) && layerOn(setup);
}

/** Does this map's shield rise again every wave (log v60)? */
export function shieldRisesOn(map: MapId, setup: LayerSetup): boolean {
  return SHIELD_RISES.includes(map) && layerOn(setup);
}

/** Do this map's rigs count shots, not damage (log v55)? */
export function shotRigsOn(map: MapId, setup: LayerSetup): boolean {
  return SHOT_RIGS.includes(map) && layerOn(setup);
}

/** A map's boss rounds under the encounter layer (rev 4, map rebuild phase
 *  4: rule w-boss, "harder each round, about a ship a round for a good
 *  player"). The map's own event plays as it is, plus, in each run (1 to
 *  3): submarine salvos into the neck (`salvos`: seconds into the run as
 *  the salvo starts, and its shells, each at the ship nearest the narrows,
 *  from the sub spot `spot`, its periscope up first as any sub's), and
 *  the Hydra fan at `fan` Hydras (the event's own count otherwise). Lab
 *  only, as every encounter: a campaign run and a log before rev 4 play the
 *  event as it was. */
export interface BossTune {
  spot?: number;
  salvos?: [at: number, shells: number][][];
  fan?: number[];
  /** Chapter 1's Kesh and Marrow (docs/design/v3-ch1-kesh.md,
   *  v3-ch1-marrow.md): each run's numbers for the map's own event, in place
   *  of the event's (EV in data/events.ts). The Drone Storm: `swarms` of
   *  `size`, the second half `second` s after the first. Hydra Bloom: `fans`
   *  fans of Hydras, `swarms` drone swarms of `size`, and `tower` guided
   *  missiles at the radar tower as the round opens (while it stands; once
   *  it is gone, at the ship nearest where it stood). */
  rounds?: BossRound[];
  /** Log v42 (Saltgate Canal's Gatecrashers): the boss's name under the
   *  encounter layer, when its rounds are a new boss on the map's event
   *  (the event's id stays; the campaign plays the event as it was). */
  name?: string;
  /** Log v93: the rounds a log before `before` plays (the rounds above are
   *  the ones from that log version on; sim/events.ts bossRound). */
  was?: { before: number; rounds: BossRound[] };
  /** Log v62: the parade's Missile Trucks (BossRound `parade`): their
   *  speed along the road (px/s; log v71: the ordinary Missile Truck, which
   *  no shot can hit), and the seconds each raises its missile before it
   *  fires (the ring and the mark line). */
  truck?: { speed: number; lift: number };
}

/** Log v62 (Saltgate Canal's Gatecrashers, the player after playing the
 *  v46 columns: "a row of trucks going in a parade from the left to the
 *  right across the road ... a truck every 1 to 3 seconds randomly ... fire
 *  out a missile without stopping ... fire off in an elaborate pattern"): a
 *  round's parade of Missile Trucks along the map's road, west to east,
 *  never stopping (sim/parade.ts). A truck sets out every `gap` s (seeded,
 *  uniform, within 1-3 s) until `span` s into the round, with `missiles`
 *  ballistic missiles. Its
 *  launches come as the round's patterns: `cycle` in turn, one every
 *  `every` s from `start` s to `end` s, the last of them `finale` when it
 *  has one (paradeBeats); and `strays`, lone launches at seeded moments. */
export interface ParadeRound {
  gap: [number, number];
  span: number;
  missiles: number;
  cycle: ParadeBeat[];
  start: number;
  every: number;
  end: number;
  finale?: ParadeBeat;
  strays?: number;
}

/** A pattern of launches across the parade, out of the trucks on screen as
 *  it starts (its first launch `lift` s on, ±0.3 s seeded), front (east) to
 *  back:
 *  - `ripple`: a run of `n` trucks side by side, one after another down the
 *    column, `step` s apart (where the run starts: seeded);
 *  - `sync`: `n` trucks spread down the column, all at once;
 *  - `pairs`: `n` trucks in side-by-side pairs, a pair at once, the next
 *    pair `step` s on;
 *  - `sweep`: every truck on the road, `step` s apart (the rolling barrage).
 *  `from: 'back'` runs it back to front; `aim: 'alternate'` sends its
 *  launches (a pair's: its pairs) at the west lock and the east lock in
 *  turn (else each at the held ship fewest trucks have marked). */
export interface ParadeBeat {
  pattern: 'ripple' | 'sync' | 'pairs' | 'sweep';
  n?: number;
  step?: number;
  from?: 'front' | 'back';
  aim?: 'alternate';
}

/** A parade round's beats, each with its second (`at`, from the parade's
 *  start): the cycle in turn from `start` to `end`, `every` s apart, the
 *  last the finale when there is one. */
export function paradeBeats(R: ParadeRound): (ParadeBeat & { at: number })[] {
  const out: (ParadeBeat & { at: number })[] = [];
  for (let k = 0; R.start + k * R.every <= R.end + 1e-9; k++) out.push({ ...R.cycle[k % R.cycle.length], at: Math.round((R.start + k * R.every) * 1000) / 1000 });
  if (R.finale && out.length) out[out.length - 1] = { ...R.finale, at: out[out.length - 1].at };
  return out;
}

export interface BossRound {
  swarms?: number;
  size?: number;
  second?: number;
  fans?: number;
  tower?: number;
  /** The Drone Storm (log v29, the Kesh playtest: "the boss was way too
   *  easy"): shells lobbed at the ship nearest the launcher (`shells`, out
   *  of the shell bases in turn, `shellAt` s into the round, `shellGap`
   *  apart), and guided missiles at the ship halfway along its lane
   *  (`guided`, out of the guided bases in turn, from `guidedAt`,
   *  `guidedGap` apart). */
  shells?: number;
  shellAt?: number;
  shellGap?: number;
  guided?: number;
  guidedAt?: number;
  guidedGap?: number;
  /** Chapter 2 (docs/design/v3-ch2-island.md, v3-ch2-behemoth.md). The
   *  Gunship Wall: `helis` helicopters of `heliHp` hits, `volleys` each
   *  (`swarms` and `size` as above). The Wolf Pack: `packs` periscopes in
   *  each wave of the pack, `fast` of the subs with a fast torpedo. */
  helis?: number;
  heliHp?: number;
  /** Saltgate Canal's Run the Canal (log v38): `subs` Torpedo Subs as the
   *  round opens (the event's own: 2); `helis`, `heliHp`, `volleys`, `block`,
   *  `cols`, `swarms` and `size` as above. */
  subs?: number;
  volleys?: number;
  packs?: number[];
  fast?: number;
  /** Log v90: the Wolf Pack's larger lead subs in the round (each a wide
   *  spread: EV['wolf-pack'] `lead*`); absent, the event's own (1). */
  lead?: number;
  /** The Needle of Bosk's Shield Wall (log v35): one block of `block`
   *  armored drones, `cols` wide (the event's own: 12, 4 wide). */
  block?: number;
  cols?: number;
  /** The Archipelago's Supply Raid (log v37): at most this many of each
   *  cargo run's pickups are weapons, run by run (the event's own: one for
   *  each weapon held, taking turns with the supplies, in both runs). With a
   *  weapon back twice a round, a Shield or an Air Strike held at its best
   *  covered the whole round. */
  cargoWeapons?: number[];
  /** Saltgate Canal's Gatecrashers (log v62): its parade of Missile
   *  Trucks, in place of Run the Canal's subs, gunships and block. */
  parade?: ParadeRound;
  /** Battery Point's Blackout (log v45): `jets` stealth strafers (the
   *  event's own: 8), the first `jetAt` s into the round, `jetGap` s apart
   *  (the event's: 2.4), from alternate sides. */
  jets?: number;
  jetAt?: number;
  jetGap?: number;
  /** Log v94 (Battery Point's Blackout; the player: "they should come in
   *  from multiple [directions] ... it's very boring just coming from left
   *  to right"): how each of the round's jets comes in, in turn (BATTERY_PASS
   *  has the rules). 'side': off the left or right edge along the convoy, as
   *  before; 'dive': in off the top edge, then a turn onto the convoy's line
   *  and a run along it, east or west; 'drop': straight down from the top
   *  edge across the lane, over one ship. Each is warned of first. Absent
   *  (or a log before 94): every jet from the side, with no warning. */
  passes?: JetEntry[];
  /** Sowers' Reach's Carpet Run (log v48): `vees` vees of three stealth
   *  bombers (the event's own: 2), the first `veeAt` s into the round,
   *  `veeGap` s apart (the event's: 11), `veeHp` hits each (the event's: 3),
   *  each sowing `sow` mines ahead of the convoy in place of its missiles
   *  (absent: its missiles, as the event's). */
  vees?: number;
  veeAt?: number;
  veeGap?: number;
  veeHp?: number;
  sow?: number;
  /** The Rig Field's Rig Barrage (log v49), in place of the Dive Circus's
   *  dive bombers and missile pairs: as the round opens, downed rig stations
   *  rise again (the middle two first, then the west and the east) until
   *  `rigs` stand, each risen one `rigHp` hits (a rig still standing keeps
   *  its own); then every rig standing fires a volley together, `count`
   *  volleys `every` s apart from `first` s in, each rig `size` launches of
   *  its own kind (BARRAGE_KIND: `size` guided missiles, one shell more,
   *  or twice that many drones) at the one ship nearest halfway along, its deck lit
   *  `warn` s before. A rig brought down fires no more volleys. */
  rigs?: number;
  rigHp?: number;
  barrage?: { first: number; every: number; count: number; size: number; warn: number };
  /** Dreadnought Pass's boss, the Dreadnought (log v51): the battleship
   *  itself in the round (`dread`: its pass, which may heave to broadside-on
   *  to the convoy), `spotters` spotter planes taking `turns` turns each,
   *  `spotEvery` s apart (the Fire Mission's own: 3, 2, 4.4), each calling
   *  the battleship's guns while it is afloat (once it is sunk, a spotter
   *  has no guns to call and its turns go); `swarms` of `size` from
   *  `swarmAt`, `swarmGap` apart. */
  dread?: DreadPass;
  spotters?: number;
  turns?: number;
  spotEvery?: number;
  spotAt?: number;
  swarmAt?: number;
  swarmGap?: number;
  /** The Black Strait's Bombardment (log v52): `guns` siege hatches along
   *  the far shore (the event's own: 3), opening `gunGap` s apart (the
   *  event's: 3) from west to east, `gunSalvos` salvos each (the event's:
   *  2); then `dark` more on the enemy's dark bank in the south-east, in
   *  turn after them; and `supply` supply swarms (the event's: 4). */
  guns?: number;
  gunGap?: number;
  gunSalvos?: number;
  dark?: number;
  supply?: number;
  /** The Coves' Fire Fleet (log v53), in place of the Repair Yard's
   *  mothership and repair ships: `sorties` sorties `every` s apart from
   *  `first` s in; in each, every cove in `coves` (base indices) sends a
   *  fire ship out at once (data/config.ts FIRESHIP), all at the ship
   *  nearest halfway along, the coves' mouths lit `warn` s before. */
  fleet?: { coves: number[]; first: number; every: number; sorties: number; warn: number };
  /** The Citadel's Last Stand (log v60), in place of the Siege of Vey's
   *  Repair Yard, guarded heavy and firebombs: as the round opens the shield
   *  rises (each generator `gen` shots) and the Citadel is manned (`core`
   *  shots, only while the shield is down); then `salvos` grand salvos
   *  `every` s apart from `first` s in, the Citadel's dome lit `warn` s
   *  before each: `size` launches at once (`kinds` in turn) under the dome
   *  at the one ship `aim` names, converging on it. A silenced Citadel fires
   *  no more salvos that round. */
  citadel?: { gen: number; core: number; first: number; every: number; salvos: number; size: number; warn: number; kinds: ('guided' | 'ballistic' | 'heavy' | 'cluster' | 'supersonic')[]; aim?: BeatAim };
  /** The Delta's Burning Delta (log v57), in place of the Escort Run's
   *  guarded heavy: burning oil across the mouths of the fork's branches.
   *  Each burn, `at` s into the round (its mouths lit DELTA_BURN.warn s
   *  before), sets `n` branches alight for `dur` s, the branch the switch
   *  is set to first, then the next in the switch's order, so the convoy
   *  funnels into the branch left open; the round's `fire` comes at the
   *  ships bunched on the way in. */
  burn?: { at: number; n: number; dur: number }[];
  /** Dunmar Crossing's Beacon Line (log v58), in place of Beacon Strike's
   *  pairs by the lanes: `beacons` spotter beacons rise at once in a line
   *  down the water between the two lanes, `at` s into the round (one line
   *  for each), and call together (BeaconCall: every beacon standing marks
   *  the ship nearest it at the same moment, and at the call a volley of
   *  shells comes off both shores). */
  line?: { at: number[]; beacons: number; call: BeaconCall };
  /** Tidewater Flats' Low Water (log v61), in place of the Firestorm: the
   *  round's own tide, the flats dry from `ebb.at` s for `ebb.low` s (every
   *  ship in the deep channel), and `strikes`: at each, every base listed
   *  launcher in `from` lights `warn` s before `at` s and then fires its
   *  `count` of `kind` (`gap` s apart) at the crowd, all at once. */
  ebb?: { at: number; low: number };
  strikes?: { at: number; warn: number; from: { base: number; kind: ThreatKind; count: number; gap?: number; aim?: BeatAim }[] }[];
  /** The Sharra Delta's bridge (log v80, docs/design/v3-ch4-delta.md), in
   *  place of the Long Gauntlet's strikes: a stone bridge crosses the river
   *  at x `x`, and `at` s into the round (its water lit `warn` s before) a
   *  span of `hp` shots is dropped across each crossing in `legs` (0 the first
   *  the ships reach; the river crosses the line once a leg). A hull waits
   *  short of a standing span; from `guard.first` s, every `guard.every` s,
   *  `guard.volleys` times, each span still standing sends `guard.size` drones
   *  off the bridge at the ships held at it (data/config.ts BRIDGE). */
  bridge?: { x: number; legs: number[]; hp: number; at: number; warn: number; guard: { first: number; every: number; volleys: number; size: number } };
  /** Launches the round adds to its event, each from base `base` (its
   *  index; absent, the bases that fire the kind in turn), `at` s into the
   *  round, `count` of them `gap` s apart, aimed as an encounter's beat
   *  (the Island's shells at the north lane, the Behemoth's heavies at the
   *  supertanker). */
  fire?: BossFire[];
}

export interface BossFire {
  /** A strike jet (log v33) comes in from the edges in turn, not a base,
   *  and with aim 'vip' flies down the supertanker's lane. */
  kind: 'drone' | 'ballistic' | 'guided' | 'heavy' | 'supersonic' | 'strafer' | 'cluster' | 'mothership' | 'mine' | 'fastboat' | 'stealthJet' | 'stealthBomber';
  at: number;
  count?: number;
  gap?: number;
  base?: number;
  aim?: BeatAim;
  /** The Coves (log v69): a gunboat or a rocket boat. */
  boat?: 'gun' | 'rocket';
}

/** The Kesh Hook's Drone Storm rounds (log v29); before: 33 / 36 / 36
 *  drones (2.75, 3, 3 a swarm, the second half 6, 6, 5.5 s after the
 *  first) and nothing else. */
export const KESH_BOSS_ROUNDS: BossRound[] = [
  { swarms: 12, size: 3, second: 6, shells: 3, shellAt: 3, shellGap: 4 },
  { swarms: 12, size: 3, second: 6, shells: 2, shellAt: 3, shellGap: 5, guided: 1, guidedAt: 7 },
  { swarms: 14, size: 3, second: 5.5, shells: 3, shellAt: 3, shellGap: 4, guided: 3, guidedAt: 5, guidedGap: 3 },
];

/** Chapter 2's boss rounds (docs/design/v3-ch2-island.md,
 *  v3-ch2-behemoth.md). The Island's Gunship Wall: the event's helicopters
 *  in a line off the island's side of the south lane (before: 4 of 4 hits,
 *  4 volleys each, and 3 swarms of 5, every round), with shells from the
 *  island's east silo at the ship nearest it and, from round 2, guided
 *  missiles from the far shore at the ship nearest that silo (the north
 *  lane when one is out). */
export const ISLAND_BOSS_ROUNDS: BossRound[] = [
  { helis: 3, swarms: 3, size: 5, fire: [{ kind: 'ballistic', at: 3, count: 2, gap: 4, base: 1, aim: 'near' }, { kind: 'guided', at: 6, count: 1, base: 4, aim: 'near' }] },
  { helis: 4, swarms: 3, size: 5, fire: [{ kind: 'ballistic', at: 3, count: 3, gap: 3, base: 1, aim: 'near' }, { kind: 'guided', at: 6, count: 1, base: 4, aim: 'near' }] },
  { helis: 5, swarms: 2, size: 5, fire: [{ kind: 'ballistic', at: 3, count: 2, gap: 4, base: 1, aim: 'near' }, { kind: 'guided', at: 6, count: 1, base: 4, aim: 'near' }] },
];

/** The Behemoth Run's boss rounds. Log v33 (the player's round 9,
 *  r9-ch2-split: "change the Behemoth Run's boss to something Shield doesn't
 *  stop"): a strike on the supertanker. Strike jets come in pairs, down the
 *  deep lane at the tanker (`aim: 'vip'`) and over the convoy (the densest
 *  band, as any jet), and the Shield never stops a jet's guns; a heavy cruise
 *  missile goes for the tanker each round (two hits sink it); one sub is left of the
 *  Wolf Pack from round 2 (before log v33: 4 to 6 subs, 1 or 2 fast
 *  torpedoes and guided missiles at the tanker, a stream the Shield
 *  answered). Before the encounter layer: 4 then 3 subs, two of them with a
 *  fast torpedo, every round. Log v90 (the player: "maybe have one like
 *  larger attack submarine that shoots a lot of them"): a lead sub every
 *  round (`lead`, its wide spread: EV['wolf-pack']), in place of the lone
 *  pack sub of rounds 2 and 3, and fewer strike jets (3 + 2, 3 + 3, 4 + 3;
 *  before: 4 + 4, 5 + 4, 6 + 5). Bot, 96 seeds: boss rounds
 *  0.34 / 0.91 / 1.09 -> 0.63 / 1.14 / 1.17 (plating Armory, won 83% ->
 *  79%), 0.86 / 0.79 / 1.53 -> 1.39 / 1.95 / 2.03 (usual, 64% -> 34%),
 *  about the 1.5 / 2 / 2.5 `botTarget` asked.
 *  Log v98 (hub r38-behemoth-boss, the player's answer: "Both: jet strike
 *  and a red sub pack each round, re-tuned"): a pack of the red boss subs
 *  (the v90 look, 1.5x torpedoes, each firing one to three) comes up beside
 *  the lead sub, 2, 3 then 3 subs (`packs`; placed clear of land by
 *  foes.ts subRoomAt), and fewer strike jets so the bot loses about a ship
 *  a round: 1, 2 + 1, 3 + 1 jets (before 3 + 2, 3 + 3, 4 + 3), the heavy
 *  at the tanker in round 1 only and no guided missile. Bot (rebased
 *  Armory, the campaign after the rollout, every run to the boss, 96
 *  seeds): boss rounds 0.88 / 1.69 / 2.35 -> 1.25 / 1.01 / 1.04.
 *  BEHEMOTH_BOSS_ROUNDS_V97 are the rounds before. */
export const BEHEMOTH_BOSS_ROUNDS: BossRound[] = [
  {
    packs: [2],
    fast: 0,
    lead: 1,
    fire: [
      { kind: 'heavy', at: 4, count: 1, base: 1, aim: 'vip' },
      { kind: 'strafer', at: 5, count: 1 },
    ],
  },
  {
    packs: [3],
    fast: 0,
    lead: 1,
    fire: [
      { kind: 'strafer', at: 5, count: 2, gap: 2.6, aim: 'vip' },
      { kind: 'strafer', at: 6.5, count: 1 },
    ],
  },
  {
    packs: [3],
    fast: 0,
    lead: 1,
    fire: [
      { kind: 'strafer', at: 5, count: 3, gap: 2.2, aim: 'vip' },
      { kind: 'strafer', at: 6.3, count: 1 },
    ],
  },
];

/** The Behemoth Run's rounds of logs 90-97 (MAP_BOSS behemoth `was`): no
 *  pack, one lead sub, 3 + 2, 3 + 3 and 4 + 3 strike jets. */
export const BEHEMOTH_BOSS_ROUNDS_V97: BossRound[] = [
  {
    packs: [],
    fast: 0,
    lead: 1,
    fire: [
      { kind: 'heavy', at: 4, count: 1, base: 1, aim: 'vip' },
      { kind: 'strafer', at: 5, count: 3, gap: 3, aim: 'vip' },
      { kind: 'strafer', at: 6.5, count: 2, gap: 3 },
    ],
  },
  {
    packs: [],
    fast: 0,
    lead: 1,
    fire: [
      { kind: 'heavy', at: 4, count: 1, base: 1, aim: 'vip' },
      { kind: 'strafer', at: 5, count: 3, gap: 2.6, aim: 'vip' },
      { kind: 'strafer', at: 6.5, count: 3, gap: 3 },
    ],
  },
  {
    packs: [],
    fast: 0,
    lead: 1,
    fire: [
      { kind: 'heavy', at: 3, count: 1, base: 1, aim: 'vip' },
      { kind: 'strafer', at: 5, count: 4, gap: 2.2, aim: 'vip' },
      { kind: 'strafer', at: 6.3, count: 3, gap: 2.6 },
      { kind: 'guided', at: 9, count: 1, base: 3, aim: 'lead' },
    ],
  },
];

/** The Needle of Bosk's Shield Wall (log v35, docs/design/v3-ch2-needle.md):
 *  the event's block of armored drones from the north shore, plates forward,
 *  at one ship (before: 12, 4 wide, and nothing else, every round): 8, 9,
 *  then 10 drones, each round with a cluster from the north headland over the
 *  queue at the mouth (aim 'near': the ship nearest the silo, early in the
 *  round) and a shell into the Needle late in it. */
export const NEEDLE_BOSS_ROUNDS: BossRound[] = [
  { block: 8, cols: 4, fire: [{ kind: 'cluster', at: 6, count: 1, base: 2, aim: 'near' }, { kind: 'ballistic', at: 12, count: 1, base: 2, aim: 'near' }] },
  { block: 8, cols: 4, fire: [{ kind: 'cluster', at: 5, count: 1, base: 2, aim: 'near' }, { kind: 'ballistic', at: 9, count: 2, gap: 3, base: 2, aim: 'near' }] },
  { block: 9, cols: 3, fire: [{ kind: 'cluster', at: 4, count: 1, base: 2, aim: 'near' }, { kind: 'ballistic', at: 9, count: 2, gap: 4, base: 2, aim: 'near' }] },
];

/** The Archipelago's Supply Raid (log v37, docs/design/v3-ch2-archipelago.md):
 *  the event's cargo runs and scavengers as they are (8 then 6 pickups, 3 + 3
 *  scavengers from every side of the screen), its drone swarms off the
 *  islets (before: 5 of 6 every round), and the map's signature with them:
 *  drone motherships off the west islet and the north-west shore, crawling
 *  over the convoy and launching mini-drones as they go, with shells from
 *  the far shore and a cluster off the west islet at the ships coming in
 *  (aim 'rear': the long reach). */
export const ARCHIPELAGO_BOSS_ROUNDS: BossRound[] = [
  { swarms: 6, size: 7, cargoWeapons: [1, 0], fire: [{ kind: 'mothership', at: 1, count: 2, gap: 2, base: 0 }, { kind: 'ballistic', at: 3, count: 3, gap: 2.5, base: 3, aim: 'rear' }, { kind: 'cluster', at: 5, count: 1, base: 0, aim: 'rear' }, { kind: 'guided', at: 7, count: 1, base: 2, aim: 'lead' }] },
  { swarms: 6, size: 9, cargoWeapons: [1, 0], fire: [{ kind: 'mothership', at: 1, count: 3, gap: 1.5, base: 0 }, { kind: 'ballistic', at: 3, count: 4, gap: 2, base: 3, aim: 'rear' }, { kind: 'cluster', at: 5, count: 1, base: 0, aim: 'rear' }, { kind: 'guided', at: 7, count: 1, base: 2, aim: 'lead' }] },
  { swarms: 6, size: 9, cargoWeapons: [1, 0], fire: [{ kind: 'mothership', at: 1, count: 3, gap: 1.5, base: 0 }, { kind: 'ballistic', at: 3, count: 5, gap: 1.75, base: 3, aim: 'rear' }, { kind: 'cluster', at: 4, count: 1, base: 0, aim: 'rear' }, { kind: 'guided', at: 6, count: 1, base: 2, aim: 'lead' }] },
];

/** Saltgate Canal's Gatecrashers (docs/design/v3-ch2-saltgate.md). Log
 *  v62, the player after playing the v46 columns ("this boss is really
 *  bad ... a row of trucks going in a parade from the left to the right
 *  across the road ... a truck every 1 to 3 seconds randomly and it would
 *  just randomly fire out a missile without stopping ... fire off in an
 *  elaborate pattern"): a parade of Missile Trucks (data/foes.ts, boss
 *  only) along the road behind the silos, west to east, never stopping,
 *  each lobbing ballistic missiles on the move at the ships held at the
 *  locks. Each round has its own patterns (ParadeBeat): round 1 ripples
 *  rolling down the column; round 2 synchronized pairs and ripples at the
 *  two locks in turn; round 3 a denser parade, volleys all at once and the
 *  grand rolling barrage, every truck on the road front to back. Log v71
 *  (the player, after playing it: "a bit too hard ... use the normal truck
 *  that you cannot attack and not these custom vehicles"): the trucks are
 *  the ordinary Missile Truck (a raider: no shot, blast or helper hits it),
 *  so the counter is the missile in the air; with the trucks no longer
 *  shot off the road the rounds are eased (ripples of 5, 0.4 s apart in
 *  round 1; a thinner, one-stray round 3), and the bot's loss in the
 *  three rounds, usual Armory, 96 seeds: 0.9 / 1.4 / 2.0 before, 0.5 / 1.0
 *  / 1.4 now. Log v78 ("Raise the boss a little"): strays 6 / 9 / 4, missiles
 *  a truck 4 / 5 / 6 (3 / 4 / 4); 0.8 / 1.4 / 1.9, map win 78% to 59%. Log
 *  v46-v61: columns of Missile Trucks parked along the banks by the locks
 *  (8; 5 + 4 from both banks; 3 + 2 + 3 + 2 at both locks), each column one
 *  volley. Log v42-v45: columns of Rocket Trucks. Log v38-v41: Run the
 *  Canal, rising (Torpedo Subs, a gunship, an armored block). */
export const SALTGATE_BOSS_ROUNDS: BossRound[] = [
  {
    // Ripples: a run of up to five trucks firing one after another down
    // the column, front to back, then back to front, every 3 s.
    parade: {
      gap: [1.05, 2.1],
      span: 12,
      missiles: 4,
      cycle: [
        { pattern: 'ripple', n: 5, step: 0.4 },
        { pattern: 'ripple', n: 5, step: 0.4, from: 'back' },
      ],
      start: 3,
      every: 3,
      end: 21,
      strays: 6,
    },
    fire: [],
  },
  {
    // Synchronized pairs, then a ripple, at the two locks in turn.
    parade: {
      gap: [1, 1.65],
      span: 12,
      missiles: 5,
      cycle: [
        { pattern: 'pairs', n: 8, step: 0.6, aim: 'alternate' },
        { pattern: 'ripple', n: 6, step: 0.3, aim: 'alternate' },
      ],
      start: 3,
      every: 3,
      end: 21,
      strays: 9,
    },
    fire: [],
  },
  {
    // The dense parade: a volley all at once, a ripple at the two locks,
    // pairs, and the grand rolling barrage (every truck on the road, front
    // to back), which also closes the round.
    parade: {
      gap: [1, 1.3],
      span: 12,
      missiles: 6,
      cycle: [
        { pattern: 'sync', n: 5 },
        { pattern: 'ripple', n: 6, step: 0.3, aim: 'alternate' },
        { pattern: 'pairs', n: 8, step: 0.5 },
        { pattern: 'sweep', step: 0.25 },
      ],
      start: 3,
      every: 2.8,
      end: 21,
      finale: { pattern: 'sweep', step: 0.25 },
      strays: 4,
    },
    fire: [],
  },
];

/** The Gatecrashers' Missile Trucks (log v62; log v71: the ordinary Missile
 *  Truck raider, which no shot hits): along the road at 161 px/s (2.3 x the
 *  custom truck's old 70, a crossing of about 12 s, so a round fits in 30
 *  s), raising each missile 2.4 s before it fires (the red ring filling and
 *  the mark line to its ship). With the parade's trucks coming one by one,
 *  the bot's rack runs dry about half as long as on v46's columns
 *  (tools/v3/saltgate/boss.ts). */
export const SALTGATE_TRUCK = { speed: 161, lift: 2.4 };

/** Battery Point's Blackout (log v45, docs/design/v3-ch3-battery.md): night,
 *  and stealth strafers from alternate sides (before: 8, 2.4 s apart, and a
 *  star shell at 6 s, every round), with the map's signature in it: shells
 *  from the silo across from the headland and heavies at your shore guns
 *  while they stand, so the guns that shoot at the jets in the dark are the
 *  enemy's first target. Rising: more fire at the guns and the jets closer
 *  together each round. */
export const BATTERY_BOSS_ROUNDS: BossRound[] = [
  { jets: 8, jetAt: 2, jetGap: 1.9, passes: ['side', 'dive', 'drop', 'side', 'dive', 'side', 'drop', 'dive'], fire: [{ kind: 'ballistic', at: 1, count: 2, gap: 1, base: 2, aim: 'post' }, { kind: 'heavy', at: 3, count: 1, base: 1, aim: 'post' }] },
  { jets: 9, jetAt: 2, jetGap: 1.85, passes: ['dive', 'side', 'drop', 'dive', 'dive', 'side', 'drop', 'dive', 'side'], fire: [{ kind: 'ballistic', at: 1, count: 2, gap: 1, base: 2, aim: 'post' }, { kind: 'heavy', at: 3, count: 1, base: 1, aim: 'post' }] },
  { jets: 10, jetAt: 2, jetGap: 1.8, passes: ['drop', 'dive', 'side', 'drop', 'dive', 'side', 'dive', 'drop', 'dive', 'side'], fire: [{ kind: 'ballistic', at: 1, count: 3, gap: 1, base: 2, aim: 'post' }, { kind: 'heavy', at: 3, count: 1, base: 1, aim: 'post' }, { kind: 'heavy', at: 7, count: 1, base: 3, aim: 'post' }] },
];

/** How a Blackout jet comes in (BossRound `passes`, log v94). */
export type JetEntry = 'side' | 'dive' | 'drop';

/** Log v94: the Blackout's passes on Battery Point. Each jet is warned of
 *  `warn` s before it comes on (its path drawn, chevrons at its edge: the
 *  stealth jet's warning is shorter than the strike jet's PLANE.warn 2.2 s),
 *  and its step in the round comes that much earlier, so it is over the
 *  lane when it was before. A 'dive' turns onto the convoy's line on a
 *  `radius` px circle (at 315 px/s, 1.75 rad/s: a little wider than a
 *  plane on a lane's bend, PLANE.turnRate 2.4), coming on between `diveX`
 *  (east-bound; the mirror west-bound) so its run along the line is long
 *  enough to strafe. A 'drop' comes down over where a ship will be as it
 *  crosses the lane (a ship picked at random), `dropMiss` px either way of
 *  it at most, clear of the edges by `edge`. */
export const BATTERY_PASS = { warn: 1.6, radius: 180, diveX: [60, 420] as const, dropMiss: 40, edge: 120 };

/** Sowers' Reach's Carpet Run (log v48, docs/design/v3-ch3-sowers.md): vees
 *  of three stealth bombers across the lane (before: 2 vees of 3, 11 s
 *  apart, 3 hits each, each dropping its 3 guided missiles at the ships,
 *  every round), with the map's signature in it: each bomber sows a carpet
 *  of mines just ahead of the convoy in place of its missiles, while the
 *  chutes drop more and the silos fire at the lead ship. Rising: more vees,
 *  closer together, more mines and more fire each round. */
export const SOWERS_BOSS_ROUNDS_V92: BossRound[] = [
  { vees: 2, veeAt: 1, veeGap: 8, veeHp: 3, sow: 3, fire: [{ kind: 'mine', at: 0, count: 3, gap: 1.2, base: 6 }, { kind: 'ballistic', at: 6, count: 3, gap: 0.8, base: 3, aim: 'lead' }, { kind: 'guided', at: 11, count: 1, base: 4, aim: 'lead' }, { kind: 'ballistic', at: 7, count: 1, gap: 0.8, base: 3, aim: 'lead' }] },
  { vees: 3, veeAt: 1, veeGap: 6, veeHp: 3, sow: 3, fire: [{ kind: 'mine', at: 0, count: 3, gap: 1.2, base: 7 }, { kind: 'ballistic', at: 6, count: 3, gap: 0.8, base: 3, aim: 'lead' }, { kind: 'guided', at: 11, count: 1, base: 4, aim: 'lead' }, { kind: 'ballistic', at: 7, count: 2, gap: 0.8, base: 3, aim: 'lead' }] },
  { vees: 3, veeAt: 1, veeGap: 5.5, veeHp: 3, sow: 3, fire: [{ kind: 'mine', at: 0, count: 3, gap: 1.2, base: 7 }, { kind: 'mine', at: 0, count: 3, gap: 1.2, base: 5 }, { kind: 'ballistic', at: 5, count: 3, gap: 0.8, base: 3, aim: 'lead' }, { kind: 'guided', at: 9, count: 2, gap: 3, base: 4, aim: 'lead' }, { kind: 'ballistic', at: 7, count: 2, gap: 0.8, base: 3, aim: 'lead' }] },
];

/** Log v93 (the player, after clearing Sowers' Reach: "add in fighter
 *  stealth jets to the boss level and more stealth bombers too to make it
 *  harder"): the Carpet Run's rounds with a vee more each (3 / 4 / 4, the
 *  third closer together) and stealth strafers (`jets`, Battery Point's
 *  Blackout jets: no warning, a strafing run down the lane) between the
 *  vees, 2 / 3 / 4 a round, from alternate sides. The rest as in v92
 *  (SOWERS_BOSS_ROUNDS_V92, which a log before 93 plays). Bot numbers:
 *  docs/design/v3-playtest-fixes.md, "Log v93". */
export const SOWERS_BOSS_ROUNDS: BossRound[] = SOWERS_BOSS_ROUNDS_V92.map((r, k) => ({
  ...r,
  vees: [3, 4, 4][k],
  veeGap: [6.5, 5.5, 5.5][k],
  jets: [1, 2, 2][k],
  jetAt: [5, 4, 6][k],
  jetGap: [6, 5, 4.5][k],
}));

/** The Rig Field's Rig Barrage (log v49, docs/design/v3-ch3-rigs.md), in
 *  place of the Dive Circus (before: 8 dive bombers on a 2.3 s beat and 3
 *  pairs of guided missiles, every round; the Dive Bomber is a regular of
 *  the Battery's waves by now). As each round opens the downed rigs rise
 *  again until so many stand, and every rig standing fires its volley
 *  together at the ship halfway along, its deck lit first: a barrage of
 *  missiles, shells and drones converging on the convoy. A rig brought down
 *  fires no more. Rising: more rigs, more volleys, bigger ones. */
export const RIGS_BOSS_ROUNDS: BossRound[] = [
  { rigs: 2, rigHp: 8, barrage: { first: 3, every: 6.5, count: 2, size: 1, warn: 1.5 } },
  { rigs: 3, rigHp: 8, barrage: { first: 3, every: 8, count: 3, size: 1, warn: 1.5 } },
  { rigs: 4, rigHp: 8, barrage: { first: 3, every: 8, count: 3, size: 1, warn: 1.5 } },
];

/** Dreadnought Pass (log v51, docs/design/v3-ch3-dreadnought.md): one pass
 *  of the battleship down the deep channel (MapDef `boss`), under the
 *  encounter layer. It steams in from the east edge `at` (a share of the
 *  wave, as a beat's, plus `plus` s; absent, as the wave starts, as the
 *  campaign's) at `speed` px/s (absent: its own, 24), with `hp` hits; its
 *  first broadside `first` s after it comes in, then one every `every` s
 *  (absent: BOSS, 6 and 9), each firing `broadside` (absent: BOSS's two
 *  shells and a guided missile), aimed `aim` (absent: the sim's own pick).
 *  `turn`: it turns back at that x and leaves the way it came (a glimpse).
 *  `hold`: it heaves to at x `hold[0]` for `hold[1]` s, broadside-on, then
 *  goes on west at `dash` × its speed. */
export interface DreadPass {
  hp: number;
  /** Shots a gun turret takes on this pass (absent: config.ts TURRET.hp). */
  turretHp?: number;
  at?: number;
  plus?: number;
  speed?: number;
  first?: number;
  every?: number;
  broadside?: ('ballistic' | 'guided' | 'supersonic' | 'heavy' | 'cluster' | 'drone')[];
  aim?: BeatAim;
  turn?: number;
  hold?: [x: number, t: number];
  dash?: number;
}

/** Dreadnought Pass's passes under the layer, by wave: a glimpse on wave
 *  1 (rule w-first: the map's own place, in miniature), then its own waves
 *  3, 6, 9 and 10 (MapDef `boss.waves`, the campaign's), each its own
 *  numbers. Before: 50 hits, two shells and a guided missile every 9 s at
 *  24 px/s, as the wave starts. Each broadside fires fewer shells than the
 *  campaign's and drones off its deck at the carrier in their place (game.ts
 *  updateBoss), so the wave sends what the campaign's does (rule w-budget:
 *  the broadsides are the bulk of a pass wave's launches) but the ships take
 *  fewer shells with a short flight. Log v67: the 'ballistic' of a pass's
 *  broadside is no longer launched from the hull: the battleship's three gun
 *  turrets fire the artillery shells (config.ts TURRET, game.ts
 *  updateTurret) and the silo launches the rest. */
export const DREAD_PASSES: Record<number, DreadPass> = {
  1: { hp: 15, turretHp: 3, at: 0.15, speed: 60, first: 3, every: 6, broadside: ['ballistic'], aim: 'lead', turn: 1150 },
  3: { hp: 40, at: 0, speed: 30, first: 6, every: 9, broadside: ['drone', 'ballistic', 'drone', 'drone'], aim: 'lead' },
  6: { hp: 45, at: 0, speed: 30, first: 5, every: 8.5, broadside: ['drone', 'ballistic', 'drone', 'drone'] },
  9: { hp: 50, at: 0, speed: 30, first: 5, every: 9, broadside: ['drone', 'drone', 'guided', 'drone', 'drone', 'drone'] },
  10: { hp: 50, at: 1, plus: 0, speed: 45, first: 3, every: 6.5, broadside: ['drone', 'drone', 'ballistic', 'guided', 'drone', 'drone', 'drone'] },
};

/** Log v99 (hub r38-dreadnought-pace, the player: "very boring … the
 *  Dreadnought should show a lot more often … the round can end before the
 *  Dreadnought is destroyed, like the Behemoth's tanker … the 15th map
 *  shouldn't be this easy"; and "increase the pace if the ship is not there
 *  on some of the early rounds"). Under the layer, from wave `from` the
 *  battleship is on the board every wave: it steams in from the east edge
 *  and patrols the deep channel at `speed` px/s, west along one leg and back
 *  east along the other (`legs` px either side of the map's boss path),
 *  turning at the edges round a `turn` px radius (the turns' middles `ends`
 *  px in from each edge). A wave can end with it afloat: it holds fire once
 *  the wave's own fire is out, and comes back next wave as it was, its hull
 *  shots counted and its turrets lost carried over (game.ts dreadCarry), as
 *  the Citadel's are. Sunk, the next one steams in `again` waves later. A
 *  wave without it (wave 2, and the wave after a sinking) sends `idle` more
 *  of its own fire (as MAP_FIRE does). Each wave's numbers (`waves`): `hp`
 *  and `turretHp` for a new ship, the broadside, cadence and aim for
 *  whichever ship is out (DreadPass; `speed` overrides). Wave 1 keeps its
 *  glimpse (DREAD_PASSES[1]). */
export const DREAD_PATROL = {
  from: 3,
  again: 2,
  speed: 20,
  legs: 30,
  turn: 30,
  ends: 260,
  idle: 0.5,
  waves: {
    3: { hp: 80, turretHp: 8, first: 6, every: 9, broadside: ['drone', 'ballistic', 'drone', 'drone'], aim: 'lead' },
    4: { hp: 80, turretHp: 8, first: 4, every: 8, broadside: ['drone', 'ballistic', 'drone', 'drone'] },
    5: { hp: 80, turretHp: 8, first: 4, every: 8, broadside: ['drone', 'ballistic', 'drone', 'drone'] },
    6: { hp: 90, turretHp: 8, first: 4, every: 8, broadside: ['drone', 'ballistic', 'drone', 'drone'] },
    7: { hp: 90, turretHp: 8, first: 4, every: 9, broadside: ['drone', 'ballistic', 'drone', 'drone'] },
    8: { hp: 90, turretHp: 8, first: 4, every: 9, broadside: ['drone', 'ballistic', 'guided', 'drone', 'drone'] },
    9: { hp: 100, turretHp: 8, first: 4, every: 6, broadside: ['drone', 'drone', 'guided', 'drone', 'drone', 'drone'] },
    10: { hp: 100, turretHp: 8, first: 3, every: 5, speed: 28, broadside: ['drone', 'drone', 'ballistic', 'guided', 'drone', 'drone', 'drone'] },
  } as Record<number, DreadPass>,
} as const;

/** A wave's Dreadnought pass under the layer (rev 4, a map with passes,
 *  not the shared wave), or undefined: the map's own (`boss.waves`, at the
 *  wave's start, as the campaign). */
export function dreadPasses(map: MapId, setup: Pick<EncounterSetup, 'rev' | 'only'> | null | undefined): Record<number, DreadPass> | undefined {
  if (map !== 'dreadnought' || !setup || setup.rev < 4 || (setup.only && !setup.only.length)) return undefined;
  return DREAD_PASSES;
}

/** Dreadnought Pass's boss, the Dreadnought (log v51): the Fire Mission's
 *  spotters (before: 3 spotters, 2 turns each, 4.4 s apart, each calling a
 *  walking barrage of 5 shells from off the map, and 3 swarms of 5, every
 *  round) lay the guns of the battleship itself: it steams in from the
 *  east, heaves to broadside-on to the convoy and fires, its spotters'
 *  barrages coming from its hull; sunk, it is silent and its spotters go.
 *  Rising: a tougher hull each round, longer on station, faster
 *  broadsides, more spotters and swarms. */
export const DREAD_BOSS_ROUNDS: BossRound[] = [
  { dread: { hp: 40, speed: 60, first: 4, every: 9, broadside: ['ballistic', 'guided'], aim: 'lead', hold: [1150, 3], dash: 2 }, spotters: 1, turns: 1, spotAt: 4, spotEvery: 8, swarms: 2, size: 5, swarmAt: 3, swarmGap: 8 },
  { dread: { hp: 45, speed: 60, first: 4, every: 8, broadside: ['ballistic'], aim: 'lead', hold: [1050, 4], dash: 2 }, spotters: 1, turns: 2, spotAt: 3, spotEvery: 8, swarms: 3, size: 5, swarmAt: 3, swarmGap: 6 },
  { dread: { hp: 70, speed: 60, first: 4, every: 7, broadside: ['ballistic', 'guided'], aim: 'lead', hold: [950, 5], dash: 2 }, spotters: 2, turns: 1, spotAt: 3, spotEvery: 6, swarms: 4, size: 6, swarmAt: 3, swarmGap: 5 },
];

/** The Black Strait's Bombardment (log v52, docs/design/v3-ch3-lantern.md):
 *  before, three siege hatches on the far shore, 3 s apart, two salvos each,
 *  and four supply swarms, every round. Now a line of guns along the whole
 *  far shore opening one after another, west to east, and from round 2
 *  guns on the dark bank behind the ships as well (the signature's own
 *  place), with shells, missiles and clusters out of the dark bank at the
 *  lead ship. Rising: more guns, closer together, more salvos. */
export const LANTERN_BOSS_ROUNDS_V95: BossRound[] = [
  { guns: 3, gunGap: 2.2, gunSalvos: 2, dark: 0, supply: 4, fire: [{ kind: 'ballistic', at: 8, count: 1, base: 4, aim: 'lead' }] },
  { guns: 3, gunGap: 2.2, gunSalvos: 2, dark: 1, supply: 4, fire: [{ kind: 'guided', at: 6, count: 1, base: 4, aim: 'lead' }, { kind: 'ballistic', at: 10, count: 1, base: 4, aim: 'lead' }] },
  { guns: 4, gunGap: 2.2, gunSalvos: 2, dark: 2, supply: 4, fire: [{ kind: 'cluster', at: 5, count: 1, base: 5, aim: 'lead' }] },
];

/** Log v96 (the player on the Black Strait: stealth bombers and fighters
 *  "would work really well with [the darkness]", and "the enemy should be
 *  able to attack the light tower"): the Bombardment's rounds as before
 *  (LANTERN_BOSS_ROUNDS_V95, which a log before 96 plays), with stealth
 *  strafers (1 / 2 / 2) and stealth bombers (0 / 1 / 1) out of the dark, no
 *  warning, and shells off the far shore at the lighthouse (1 / 1 / 2: two
 *  hits put it out, data/config.ts LIGHTHOUSE). Bot numbers:
 *  docs/design/v3-playtest-fixes.md, "Log v96". */
export const LANTERN_BOSS_ROUNDS: BossRound[] = [
  {
    ...LANTERN_BOSS_ROUNDS_V95[0],
    fire: [{ kind: 'ballistic', at: 3, count: 1, base: 1, aim: 'post' }, { kind: 'stealthJet', at: 11, count: 1 }],
  },
  {
    ...LANTERN_BOSS_ROUNDS_V95[1],
    dark: 0,
    fire: [{ kind: 'guided', at: 6, count: 1, base: 4, aim: 'lead' }, { kind: 'ballistic', at: 3, count: 1, base: 1, aim: 'post' }, { kind: 'stealthJet', at: 8, count: 1 }, { kind: 'stealthBomber', at: 12, count: 1 }],
  },
  {
    ...LANTERN_BOSS_ROUNDS_V95[2],
    guns: 3,
    dark: 0,
    fire: [...LANTERN_BOSS_ROUNDS_V95[2].fire!, { kind: 'ballistic', at: 2.5, count: 2, gap: 1.2, base: 1, aim: 'post' }, { kind: 'stealthJet', at: 7, count: 1 }, { kind: 'stealthBomber', at: 10, count: 1 }],
  },
];

/** The Coves' Fire Fleet (log v53, docs/design/v3-ch4-coves.md), in place
 *  of the Repair Yard (before: a tough drone mothership and three Repair
 *  Ships meeting on its course, 2 swarms of 5, every round; the Repair Ship
 *  is a regular of the Coves' waves now, its debut on wave 2). Sorties of
 *  fire ships, one out of every cove listed at once, all at the ship
 *  nearest halfway along, the cove mouths lit first, with packs of fast
 *  boats and a missile: masses of burning boats converging on the
 *  clustered convoy. Log v69: the packs are the Coves' other boats too, a
 *  gunboat on a ship, a rocket boat off the west cove (round 3),
 *  among the fire. Rising: more coves (two, three, all four), more
 *  sorties, more boats. */
export const COVES_BOSS_ROUNDS: BossRound[] = [
  {
    fleet: { coves: [5, 6], first: 2, every: 12, sorties: 2, warn: 1.5 },
    fire: [
      { kind: 'fastboat', at: 5, count: 1, base: 4, aim: 'mid', boat: 'gun' },
      { kind: 'fastboat', at: 6, count: 1, base: 4, aim: 'lead' },
      { kind: 'guided', at: 9, count: 1, base: 3, aim: 'lead' },
      { kind: 'fastboat', at: 11, count: 1, base: 7, aim: 'lead', boat: 'gun' },
      { kind: 'ballistic', at: 13, count: 1, base: 0, aim: 'mid' },
      { kind: 'fastboat', at: 15, count: 3, gap: 0.6, base: 4, aim: 'lead' },
      { kind: 'fastboat', at: 14.5, count: 1, base: 7, aim: 'rear', boat: 'gun' },
      { kind: 'guided', at: 19, count: 1, base: 3, aim: 'mid' },
    ],
  },
  {
    fleet: { coves: [4, 5, 6], first: 2, every: 12, sorties: 2, warn: 1.5 },
    fire: [
      { kind: 'fastboat', at: 5, count: 1, base: 7, aim: 'rear', boat: 'gun' },
      { kind: 'fastboat', at: 6, count: 1, base: 4, aim: 'rear' },
      { kind: 'guided', at: 9, count: 1, base: 3, aim: 'lead' },
      { kind: 'fastboat', at: 11, count: 1, base: 4, aim: 'mid', boat: 'gun' },
      { kind: 'fastboat', at: 13, count: 1, base: 5, aim: 'near' },
      { kind: 'fastboat', at: 17, count: 1, base: 6, aim: 'lead' },
      { kind: 'fastboat', at: 19, count: 1, base: 7, aim: 'near', boat: 'gun' },
      { kind: 'guided', at: 22, count: 1, base: 3, aim: 'mid' },
    ],
  },
  {
    fleet: { coves: [4, 5, 6, 7], first: 2, every: 12, sorties: 2, warn: 2 },
    fire: [
      { kind: 'fastboat', at: 6, count: 1, base: 7, aim: 'mid', boat: 'gun' },
      { kind: 'fastboat', at: 9, count: 1, base: 4, aim: 'rear', boat: 'rocket' },
      { kind: 'fastboat', at: 18, count: 1, base: 5, aim: 'lead', boat: 'gun' },
      { kind: 'fastboat', at: 20, count: 1, base: 6, aim: 'near' },
      { kind: 'guided', at: 21, count: 1, base: 3, aim: 'mid' },
    ],
  },
];

/** The Delta's Long Gauntlet (log v69, docs/design/v3-ch4-delta.md), in
 *  place of the Burning Delta (burning oil across the fork's branches: the
 *  fork is gone) and the Escort Run before it (one heavy in three rings of
 *  guards). The river is three times the usual length, so the boss is the
 *  river's own length: the whole shore fires down it in order, silo after
 *  silo, west to east along the run, each lit 2.5 s before it fires and
 *  each at the ships nearest it (aim 'near'), so the fire runs the length
 *  of the convoy like a fuse and every stretch has its moment. Rising: more
 *  silos in a strike, a strike more, closer together, a raid at the ships
 *  coming in. */
export const DELTA_BOSS_ROUNDS: BossRound[] = [
  {
    bridge: { x: 400, legs: [1], hp: 6, at: 5.5, warn: 2.5, guard: { first: 10, every: 6, volleys: 3, size: 2 } },
    fire: [
      { kind: 'drone', at: 5, count: 4, gap: 0.3, base: 5, aim: 'lead' },
      { kind: 'drone', at: 14, count: 4, gap: 0.3, base: 6, aim: 'mid' },
    ],
  },
  {
    bridge: { x: 400, legs: [1, 2], hp: 6, at: 5.5, warn: 2.5, guard: { first: 9.5, every: 5, volleys: 4, size: 2 } },
    fire: [
      { kind: 'drone', at: 4, count: 4, gap: 0.3, base: 5, aim: 'lead' },
      { kind: 'guided', at: 10, count: 1, base: 1, aim: 'rear' },
      { kind: 'drone', at: 12, count: 4, gap: 0.3, base: 6, aim: 'mid' },
    ],
  },
  {
    bridge: { x: 400, legs: [0, 1, 2], hp: 6, at: 5.5, warn: 2.5, guard: { first: 8, every: 4.5, volleys: 4, size: 2 } },
    fire: [
      { kind: 'drone', at: 4, count: 5, gap: 0.3, base: 5, aim: 'lead' },
      { kind: 'guided', at: 9, count: 1, base: 1, aim: 'rear' },
      { kind: 'drone', at: 12, count: 4, gap: 0.3, base: 6, aim: 'mid' },
    ],
  },
];


/** The Citadel's Last Stand (log v60, docs/design/v3-ch4-citadel.md), the
 *  game's last boss, in place of the Siege of Vey (before: a Repair Yard on
 *  the Citadel, a guarded heavy and lure beacons, then firebombs from every
 *  side, every round; all three are chapter 4's regulars by now). Each
 *  round the shield rises and the Citadel is manned, and the Citadel fires
 *  grand salvos under its dome, every missile at once at the lead ship in
 *  the narrows, its keep lit first, while the far silos send the round's
 *  own fire at the ships behind; drop the shield (three generators) and the
 *  salvos can be shot as they leave the keep, and the Citadel itself can be
 *  silenced, ending its salvos for the round. Rising: tougher generators,
 *  more and bigger salvos, more fire round them. */
export const CITADEL_BOSS_ROUNDS: BossRound[] = [
  {
    citadel: { gen: 3, core: 12, first: 6, every: 8, salvos: 2, size: 3, warn: 2.5, kinds: ['guided', 'ballistic', 'ballistic'] },
    fire: [{ kind: 'drone', at: 2, count: 2, gap: 4, base: 4, aim: 'rear' }, { kind: 'supersonic', at: 11, count: 1, base: 5, aim: 'mid' }],
  },
  {
    citadel: { gen: 4, core: 14, first: 5, every: 7, salvos: 3, size: 3, warn: 2.5, kinds: ['guided', 'ballistic', 'ballistic'] },
    fire: [{ kind: 'drone', at: 2, count: 3, gap: 4, base: 4, aim: 'rear' }, { kind: 'supersonic', at: 9, count: 2, gap: 6, base: 5, aim: 'mid' }, { kind: 'strafer', at: 12, count: 2, gap: 3 }],
  },
  {
    citadel: { gen: 4, core: 16, first: 5, every: 7, salvos: 3, size: 3, warn: 2.5, kinds: ['guided', 'guided', 'ballistic'] },
    fire: [{ kind: 'drone', at: 2, count: 4, gap: 3.5, base: 4, aim: 'rear' }, { kind: 'supersonic', at: 8, count: 2, gap: 6, base: 5, aim: 'mid' }, { kind: 'strafer', at: 10, count: 2, gap: 3 }],
  },
];

/** Dunmar Crossing's Beacon Line (log v58; docs/design/v3-ch4-crossing.md),
 *  in place of Beacon Strike's pairs by the lanes (the Lure Beacon is a
 *  regular of the Crossing's waves, and its spotters call one at a time
 *  from wave 4): a line of spotter beacons rises at once down the water
 *  between the two lanes, the convoys passing either side of it, and they
 *  call together: every beacon marks its ship at the same moment (the
 *  lines drawn all at once), then a volley of shells comes off both shores.
 *  Rising: a longer line, a second line, more volleys. */
const LINE_CALL: BeaconCall = { hp: 4, calls: 3, first: 2.5, every: 4.5, charge: 2, life: 20 };
export const CROSSING_BOSS_ROUNDS: BossRound[] = [
  { line: { at: [0, 8], beacons: 3, call: LINE_CALL }, swarms: 2, size: 5, swarmAt: 5, swarmGap: 7, fire: [{ kind: 'guided', at: 7, base: 0, aim: 'rear' }, { kind: 'guided', at: 7, base: 2, aim: 'rear' }, { kind: 'guided', at: 12, base: 3, aim: 'cross' }] },
  { line: { at: [0, 6, 12], beacons: 4, call: LINE_CALL }, swarms: 2, size: 5, swarmAt: 5, swarmGap: 7, fire: [{ kind: 'guided', at: 7, base: 0, aim: 'rear' }, { kind: 'guided', at: 7, base: 2, aim: 'rear' }] },
  { line: { at: [0, 6, 12], beacons: 5, call: LINE_CALL }, swarms: 2, size: 6, swarmAt: 5, swarmGap: 7, fire: [{ kind: 'guided', at: 7, base: 0, aim: 'rear' }, { kind: 'guided', at: 7, base: 2, aim: 'rear' }] },
];

/** Tidewater Flats' Low Water (log v61, docs/design/v3-ch4-tide.md), in
 *  place of the Firestorm (before: firebombs from every side, every round;
 *  the Incendiary Missile is a regular of chapter 4's waves by now, debuted
 *  on the Coves). Each round the tide runs out early and stays out: the
 *  flats dry, every ship crowds into the deep channel under the shore, and
 *  the whole shore fires at the crowd at once, strike after strike, its
 *  silos lit first. Rising: more strikes, more silos, longer low water. */
export const TIDE_BOSS_ROUNDS: BossRound[] = [
  {
    ebb: { at: 2, low: 18 },
    strikes: [
      { at: 6, warn: 2.5, from: [{ base: 0, kind: 'ballistic', count: 2, gap: 0.8 }, { base: 1, kind: 'cluster', count: 1 }] },
      { at: 13, warn: 2.5, from: [{ base: 2, kind: 'guided', count: 2, gap: 0.8 }, { base: 3, kind: 'ballistic', count: 2, gap: 0.8 }] },
    ],
  },
  {
    ebb: { at: 2, low: 22 },
    strikes: [
      { at: 5, warn: 2.5, from: [{ base: 0, kind: 'ballistic', count: 2, gap: 0.8 }, { base: 1, kind: 'cluster', count: 1 }, { base: 2, kind: 'supersonic', count: 1 }] },
      { at: 12, warn: 2.5, from: [{ base: 1, kind: 'cluster', count: 1 }, { base: 3, kind: 'ballistic', count: 2, gap: 0.8 }, { base: 0, kind: 'guided', count: 2, gap: 0.8 }, { base: 2, kind: 'supersonic', count: 1 }] },
      { at: 18, warn: 2.5, from: [{ base: 0, kind: 'drone', count: 5, gap: 0.35 }, { base: 1, kind: 'cluster', count: 1 }, { base: 2, kind: 'guided', count: 1 }] },
    ],
  },
  {
    ebb: { at: 2, low: 26 },
    strikes: [
      { at: 5, warn: 2.5, from: [{ base: 0, kind: 'ballistic', count: 2, gap: 0.8 }, { base: 1, kind: 'cluster', count: 1 }, { base: 2, kind: 'guided', count: 2, gap: 0.8 }, { base: 3, kind: 'ballistic', count: 1 }] },
      { at: 13, warn: 2.5, from: [{ base: 1, kind: 'cluster', count: 1 }, { base: 2, kind: 'supersonic', count: 1 }, { base: 0, kind: 'drone', count: 4, gap: 0.35 }] },
      { at: 20, warn: 2.5, from: [{ base: 0, kind: 'guided', count: 2, gap: 0.8 }, { base: 3, kind: 'drone', count: 5, gap: 0.35 }] },
    ],
  },
];

export const MAP_BOSS: Partial<Record<EncounterMap | RebuiltMap, BossTune>> = {
  // The Breakout at the neck (docs/design/v3-p4-harbor.md): the player lost
  // no ship in six of its rounds; the boss rounds come to the funnel, one
  // salvo more in round 2. Round 3 had two salvos of 3 and ended the
  // player's playtest (log v26: 2, 0 and 4 ships lost); the player chose
  // one salvo fewer there (log v27, review 2026-11-18), the fan of 4 kept.
  harbor: {
    spot: 1,
    salvos: [
      [[5, 3]],
      [[4, 3], [13, 2]],
      [[4, 3]],
    ],
    fan: [3, 3, 4],
  },
  // The Kesh Hook's Drone Storm (docs/design/v3-ch1-kesh.md): drone swarms
  // off the outer bank and no ammo drops, more and bigger each round. Log
  // v29 (the playtest: 0 / 0 / 1 ships lost, "the boss was way too easy"):
  // shells at the apex and guided missiles join the drones, more each round,
  // so round 3 is harder by what it sends, not only by its timing.
  kesh: {
    rounds: KESH_BOSS_ROUNDS,
  },
  // Lee of Marrow's Hydra Bloom (docs/design/v3-ch1-marrow.md): each round
  // opens with guided missiles at the radar tower, then the fans of Hydras.
  marrow: {
    rounds: [
      { tower: 1, fans: 2, swarms: 0, size: 5 },
      { tower: 1, fans: 2, swarms: 1, size: 5 },
      { tower: 2, fans: 2, swarms: 1, size: 5 },
    ],
  },
  // Chapter 2 (ISLAND_BOSS_ROUNDS, BEHEMOTH_BOSS_ROUNDS above): the map's
  // own event, rising round by round, with fire aimed at the map's problem.
  island: { rounds: ISLAND_BOSS_ROUNDS },
  behemoth: { rounds: BEHEMOTH_BOSS_ROUNDS, was: { before: 98, rounds: BEHEMOTH_BOSS_ROUNDS_V97 } },
  needle: { rounds: NEEDLE_BOSS_ROUNDS },
  archipelago: { rounds: ARCHIPELAGO_BOSS_ROUNDS },
  saltgate: { rounds: SALTGATE_BOSS_ROUNDS, name: 'Gatecrashers', truck: SALTGATE_TRUCK },
  // Chapter 3 (BATTERY_BOSS_ROUNDS above).
  battery: { rounds: BATTERY_BOSS_ROUNDS },
  sowers: { rounds: SOWERS_BOSS_ROUNDS, was: { before: 93, rounds: SOWERS_BOSS_ROUNDS_V92 } },
  // Chapter 3's finale (DREAD_BOSS_ROUNDS above): the Dreadnought itself,
  // on the Fire Mission's spotters.
  dreadnought: { rounds: DREAD_BOSS_ROUNDS, name: 'The Dreadnought' },
  rigs: { rounds: RIGS_BOSS_ROUNDS, name: 'Rig Barrage' },
  lantern: { rounds: LANTERN_BOSS_ROUNDS, was: { before: 96, rounds: LANTERN_BOSS_ROUNDS_V95 } },
  // Chapter 4 (COVES_BOSS_ROUNDS above).
  coves: { rounds: COVES_BOSS_ROUNDS, name: 'Fire Fleet' },
  delta: { rounds: DELTA_BOSS_ROUNDS, name: 'Sharra Bridge' },
  crossing: { rounds: CROSSING_BOSS_ROUNDS, name: 'Beacon Line' },
  tide: { rounds: TIDE_BOSS_ROUNDS, name: 'Low Water' },
  // The game's finale (CITADEL_BOSS_ROUNDS above).
  citadel: { rounds: CITADEL_BOSS_ROUNDS, name: 'The Last Stand' },
};

/** A map's boss tuning for a run's encounter rev (none before rev 4, or
 *  with no encounter layer). */
export function bossTune(map: MapId, rev: number | undefined): BossTune | undefined {
  return rev !== undefined && rev >= 4 ? (MAP_BOSS as Partial<Record<MapId, BossTune>>)[map] : undefined;
}

/** A map's encounters for a wave in a version (none on a map with no
 *  authored layer, or a wave past the tenth: the ending is the map's own
 *  event), as of encounter rev `rev` (a log's own: an older log plays the
 *  encounters it had). */
export function encountersFor(map: MapId, wave: number, version: EncounterVersion = VERSION_DEFAULT, rev: number = ENCOUNTER_REV): Encounter[] {
  return ENCOUNTERS.filter((e) => e.map === map && e.version === version && e.waves.includes(wave) && playsAt(e, rev));
}

/** The ten-wave arc of a reference map: what each wave is for, and the
 *  encounter (if any) that carries it. Waves 1-3 teach, 4-6 combine, 7-9
 *  escalate, 10 is the climax; then the map's own event, untouched. */
export function arc(map: MapId, version: EncounterVersion = VERSION_DEFAULT): { wave: number; role: ArcRole; encounters: Encounter[] }[] {
  return Array.from({ length: 10 }, (_, k) => {
    const wave = k + 1;
    return { wave, role: wave <= 3 ? 'teach' : wave <= 6 ? 'combine' : wave <= 9 ? 'escalate' : 'climax', encounters: encountersFor(map, wave, version) };
  });
}

// ---- The script in words (round 11: the pause screen's developer view) ----
// The player: "I would like to see what the encounters are tho like as a
// developer like tell me what the script is essentially doesn't need to be
// during the game but maybe when u pause".

const BEAT_NAME: Partial<Record<ThreatKind, [string, string]>> = {
  drone: ['drone', 'drones'],
  ballistic: ['ballistic shell', 'ballistic shells'],
  guided: ['guided missile', 'guided missiles'],
  strafer: ['strafer', 'strafers'],
  bomber: ['bomber', 'bombers'],
  supersonic: ['supersonic missile', 'supersonic missiles'],
  rocketTruck: ['rocket truck', 'rocket trucks'],
  cluster: ['cluster missile', 'cluster missiles'],
  mine: ['drifting mine', 'drifting mines'],
  spotter: ['spotter plane', 'spotter planes'],
  stealthBomber: ['stealth bomber', 'stealth bombers'],
  rig: ['relief rig under tow', 'relief rigs under tow'],
  siege: ['siege gun', 'siege guns'],
  cloud: ['incendiary missile', 'incendiary missiles'],
  lure: ['spotter beacon', 'spotter beacons'],
};

const AIM_TEXT: Record<BeatAim, string> = {
  any: 'at any ship',
  lead: 'aimed at the lead ship',
  narrows: 'aimed at the ship nearest the narrows',
  rear: 'aimed at the ship furthest back, on the way in',
  near: 'aimed at the ship nearest it',
  mid: 'aimed at the ship halfway along the lane',
  post: 'aimed at the radar tower (once it is gone, the ship nearest where it stood)',
  vip: 'aimed at the supertanker (when none is out, the lead ship)',
  lock: 'aimed at a ship held at the lock nearest it (none there, the ship nearest it)',
  switch: 'aimed at the branch the switch is set to (an incendiary bursts on its mouth)',
  cross: 'aimed at the next two ships to pass each other (the nearer of the two)',
  crowd: 'aimed at the crowd (the ship with the most hulls round it)',
  flats: 'aimed at a ship on the flats lane (none there, the ship furthest from it)',
};

const whenText = (at: number, plus?: number) => `at ${Math.round(at * 100)}% of the wave${plus ? ` (+${plus} s)` : ''}`;

/** One beat as a line: "at 45% of the wave (+1.4 s): 1 guided missile from
 *  base 3, aimed at the lead ship". Bases are counted from 1, as a person
 *  reads them. */
export function beatText(b: Beat): string {
  const names = BEAT_NAME[b.kind] ?? [b.kind, b.kind];
  const what = `${b.count} ${b.count === 1 ? names[0] : names[1]}`;
  const from = 'base' in b.from ? `from base ${b.from.base + 1}` : 'sub' in b.from ? `from a sub at spot ${b.from.sub + 1}` : 'road' in b.from ? `down road ${b.from.road + 1}` : 'water' in b.from ? 'rising between the lanes where the next ships cross' : `from the ${b.from.air > 0 ? 'left' : 'right'} edge`;
  const gap = b.count > 1 ? `, ${b.gap ?? (b.kind === 'drone' ? 0.35 : 1.5)} s apart` : '';
  const lane = b.lane === undefined ? '' : b.lane === 0 ? ' in the outbound lane' : ' in the inbound lane';
  if (b.beacon) return `${whenText(b.at, b.plus)}: ${what} ${from}${gap}, each calling ${b.beacon.calls} shells on the ship nearest it`;
  return `${whenText(b.at, b.plus)}: ${what} ${from}${gap}, ${AIM_TEXT[b.aim ?? 'any']}${lane}`;
}

/** An enemy pair as a line: "at 30% of the wave: enemy pair Hydra + Drone
 *  Swarm, its lead from base 1". The pair's name comes from data/pairs.ts
 *  (passed in, so this file needs no enemy data). */
export function pairBeatText(p: PairBeat, name: string): string {
  const sets = (p.count ?? 1) > 1 ? ` (${p.count} sets, ${p.every ?? 12} s apart)` : '';
  return `${whenText(p.at, p.plus)}: enemy pair ${name}${p.base !== undefined ? `, its lead from base ${p.base + 1}` : ''}${sets}`;
}

/** The map's arc in one line: its waves grouped by the encounter that
 *  carries them ("1–3 Open water"), then the boss rounds. */
export function arcGroups(map: MapId, bossFrom: number, bossTo: number, bossName: string | null, version: EncounterVersion = VERSION_DEFAULT): { from: number; to: number; name: string }[] {
  const out: { from: number; to: number; name: string }[] = [];
  for (const a of arc(map, version)) {
    const name = a.encounters.map((e) => e.name).join(' + ') || (version === 'v2' ? 'quiet wave' : 'shared wave');
    const last = out[out.length - 1];
    if (last && last.name === name && last.to === a.wave - 1) last.to = a.wave;
    else out.push({ from: a.wave, to: a.wave, name });
  }
  if (bossName && bossTo >= bossFrom) out.push({ from: bossFrom, to: bossTo, name: `Boss rounds: ${bossName}` });
  return out;
}
