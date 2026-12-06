// The Test Lab (docs/design/v3-test-lab.md): a playtest hub. Each card is
// one thing to test: a new enemy, a weapon, a combo of two things that
// should meet, or a map. New weapons and maps join it later as more cards.
// The player's marks (tools/v3/test-lab/marks-2026-11-08.json): everything on
// the list (all 29 weapons too), wave 5 to start, a fast even pace, normal
// upgrades between waves, a Quick or Full length.

import { ABILITIES, ABILITY_ORDER, type AbilityId } from './abilities';
import { FOES, type FoeId } from './foes';
import { MAPS, MAP_ORDER, type MapId } from './maps';
import { ENDING, EVENTS, EVENT_ORDER, EVENT_WAVE, bonusDef, endingRuns, eventMap, type EventId } from './events';
import { PAIRS, pairCardId, pairFoes, type LabPair } from './pairs';
import { COMMANDS, CONVOY, mapConvoy, type ConvoyPolicy } from './convoy';
import { ENCOUNTER_MAPS, ENCOUNTER_VERSIONS, VERSION_DEFAULT, hasEncounters, versionDef, versionLabel, type EncounterVersion } from './encounters';

export type LabKind = 'event' | 'enemy' | 'weapon' | 'combo' | 'map';

export interface LabCard {
  id: string;
  kind: LabKind;
  name: string;
  /** What to look for: the bar shows it while you play. */
  look: string;
  /** The new enemies it features (a third of the new-enemy mix, one in the
   *  first seconds of every wave). */
  foes: FoeId[];
  /** The weapon it features (held from the start, dropped often). */
  weapon?: AbilityId;
  /** The three weapons a test starts with. */
  kit: AbilityId[];
  /** The water it's played on: the lab's (The Strait, plain), or a map
   *  card's own. */
  map: MapId;
  /** A combo: how its set comes in together (LabPair). */
  pair?: LabPair;
  /** An event card: the special event (every wave of the test is it), and
   *  the wave it starts at (its weapons' levels come from the kit). */
  event?: EventId;
  wave?: number;
  /** A map card's encounter version (Test Lab round 12): v2 and v3 have a
   *  card of their own beside the map's card, which plays v1. */
  variant?: EncounterVersion;
}

/** A combo's pairing: data/pairs.ts (the enemy pairs, round 8). */
export type { LabPair, PairFollow, PairMember } from './pairs';

/** Sets: sets in a wave are at least `gap` s apart (a pair can ask for
 *  more); a follower waits at most `station` s for its lead to get to its
 *  station. (Round 8: no combo holds a weapon now, so no weapon drop.) */
export const LAB_SET = { gap: 12, station: 14 } as const;

/** The lab's own water: open, plain, no map system to get in the way. */
export const LAB_MAP: MapId = 'strait';

/** How long a test runs (waves): Quick, or Full (about ten minutes with the
 *  drafts). Done ends either early. */
export const LAB_LENGTH = { quick: 2, full: 8 } as const;
export type LabLength = keyof typeof LAB_LENGTH;

/** An event card's length: runs of the event (a draft between). Full is
 *  as many runs as the campaign's ending (round 7: the same three). */
export const LAB_EVENT_RUNS: Record<LabLength, number> = { quick: 1, full: ENDING.runs };

/** An event card's kit is at this level (a player meets the event with ten
 *  waves of drafts behind them). */
export const LAB_EVENT_LEVEL = 2;

/** The mix setting: the wave's size. */
export const LAB_MIX = { light: 0.75, normal: 1, heavy: 1.35 } as const;
export type LabMix = keyof typeof LAB_MIX;

/** A test starts at a good pace (the player: "level five is probably
 *  fine"), and lab waves don't ramp: each wave's table is wave 5's or the
 *  one you start at, whichever is later. */
export const LAB_START_WAVE = 5;

/** Lab waves rotate through scenarios so the card meets different company:
 *  multipliers on the wave's drones and missiles, and aircraft added. */
export const LAB_SCENARIOS = [
  { id: 'mixed', name: 'Mixed', drones: 1, missiles: 1, planes: 0 },
  { id: 'swarm', name: 'Swarms', drones: 1.5, missiles: 0.6, planes: 0 },
  { id: 'missiles', name: 'Missiles', drones: 0.6, missiles: 1.5, planes: 0 },
  { id: 'air', name: 'Air raid', drones: 0.8, missiles: 0.8, planes: 2 },
] as const;

/** A new enemy's share of the wave's new enemies when it's under test. */
export const LAB_SHARE = 1 / 3;

// ---- The cards ------------------------------------------------------------

const enemy = (id: FoeId, look: string, kit: AbilityId[]): LabCard => ({ id, kind: 'enemy', name: FOES[id].name, look, foes: [id], kit, map: LAB_MAP });

/** Enemies in the order to test them: the open questions first. */
const ENEMIES: LabCard[] = [
  enemy('diveBomber', 'It flies in from off the screen now, a hair slower: does the window feel fair?', ['railgun', 'aegis', 'fullSteam']),
  enemy('siege', 'It rises out of a hatch and hides between salvos: can you catch it while it is up?', ['railgun', 'lance', 'fullSteam']),
  enemy('rocketTruck', 'Salvos of five red rockets: does red read as "can\'t stop it, hit the truck"?', ['railgun', 'lance', 'bomberWing']),
  enemy('cloud', 'New fire on the water, and only the fire hurts: does it read, and do you kill the missile far out?', ['flak', 'railgun', 'lance']),
  enemy('lure', 'It rises out of the water: do your Auto weapons all lock on to it inside its yellow ring?', ['droneScreen', 'gunships', 'cutter']),
  enemy('armored', 'Can you see the bank (the yellow ring) and time your shots?', ['thermo', 'well', 'boomerang']),
  enemy('torpedoSub', 'Its torpedoes now go one by one, each at a ship: can you read the lines in time? Sub, torpedoes or move?', ['airstrike', 'bomberWing', 'fullSteam']),
  enemy('spotter', 'It comes and goes now, hits kept, and calls shells in from off the map: do you see them coming?', ['railgun', 'aegis', 'shield']),
  enemy('sprinter', 'Do you see the flare in time?', ['flak', 'cutter', 'scatter']),
  enemy('hydra', 'A little slower again, before the split and after: about right now?', ['flak', 'thermo', 'tesla']),
  enemy('scavenger', 'It no longer steals: it hovers over your pickups and locks those in its red ring. Can you see which are locked?', ['seeker', 'cutter', 'supplyRun']),
  enemy('attackHeli', 'Its missiles now fly straight in: six hits or its missiles, a real choice?', ['lance', 'railgun', 'gunships']),
  enemy('stealthJet', 'With no warning, is the short run-in enough?', ['cutter', 'scatter', 'shield']),
  enemy('stealthBomber', 'Does the B-2 read? Six hits too many?', ['railgun', 'seeker', 'aegis']),
  enemy('tender', 'It sails in and keeps clear of other boats: do you see the green beam and change targets?', ['lance', 'railgun', 'orbital']),
  enemy('bodyguard', 'Do you notice the guards taking your shots?', ['flak', 'tesla', 'railgun']),
];

/** Weapons changed since they were last played: first (Test Lab round 8:
 *  the player's round-7 weapon notes; then round 5's, from round 4). */
const REWORKED: Partial<Record<AbilityId, string>> = {
  dualWield: 'New levels: 15 s, and a weapon you pick up lasts as long as it does; level 2: each weapon picked up adds 2 s; MAX: weapons drop 2× as often. Does picking up count now?',
  focus: 'Level 2 no longer adds time (10 s at every level): shots fired in slow motion fly 3× as fast, even after it ends. Better?',
  wildCard: 'From level 2 each pickup also brings one random Auto weapon (frigates, gunships, drones...) for 8 s. Fun?',
  grapnel: 'A thrown threat now bursts on the first threat it hits; a tough one keeps its health and flies on. Right?',
  overdrive: 'Shorter now: free rounds last 8 s at level 1, 11 s at level 2 and 15 s at MAX (were 18 / 21 / 21). Still worth a slot?',
  frigate: 'A new drop while they sail off: they keep going and a fresh pair sails in. Smoother?',
  droneScreen: 'Out of targets, the drones fly home and land on the deck. Better?',
  aegis: 'It now fires only at missiles, bombs and drones about to hit a ship, never at the planes: right?',
  well: 'Missiles, drones and small boats are pulled in; aircraft and other big ones only slowed until MAX. Consistent now?',
  cutter: 'It only cuts now: a tap fires nothing. Does swiping read, and does it cut beacons?',
  gunships: 'Now Apache-style, nose on the target when they fire, and a new drop calls a leaving pair back: right?',
  supplyRun: 'No magnet: tap the crates you want; they can hold your weapons, boosts and (Airdrop) a Nuke. Better?',
  bomberWing: 'Hits aircraft and subs too, and you see the bomber cross before the bomb lands: does it read?',
  shield: 'New levels: a round back per block at level 2; 18 s and Reflect at MAX. Worth a slot?',
};

const weaponCard = (id: AbilityId): LabCard => {
  const others = (['flak', 'railgun', 'scatter', 'seeker'] as AbilityId[]).filter((o) => o !== id).slice(0, 2);
  return {
    id: `w-${id}`,
    kind: 'weapon',
    name: ABILITIES[id].name,
    look: REWORKED[id] ?? 'Worth a slot? Is it clear what it did?',
    foes: [],
    weapon: id,
    kit: [id, ...others],
    map: LAB_MAP,
  };
};
const WEAPONS: LabCard[] = [
  ...(Object.keys(REWORKED) as AbilityId[]).map(weaponCard),
  ...ABILITY_ORDER.filter((id) => !(id in REWORKED)).map(weaponCard),
];

/** The combos (round 8, the player: "the pairs should be enemy pairs, not
 *  player and enemy attack pairs"): one card per enemy pair (data/pairs.ts),
 *  its set coming in together on the pair's rule. */
const COMBOS: LabCard[] = PAIRS.map((p) => ({ id: pairCardId(p.id), kind: 'combo', name: p.name, look: p.look, foes: pairFoes(p), kit: p.kit, map: LAB_MAP, pair: p.pair }));

/** Cards cut from the lab (the player's round 7 notes on the combos:
 *  "Looking for enemy and enemy attack pairs"), kept so their old verdicts
 *  still have a card to sit on in the review page's Archive (sim/labDocs.ts,
 *  tools/v3/test-lab/page.mjs). Not in LAB_CARDS: the hub doesn't list them
 *  and a saved queue drops them. */
export interface RetiredCard extends LabCard {
  /** The round it was cut in, and why. */
  cut: number;
  why: string;
}
const WHY_PAIRS = 'A player weapon with an enemy: the combos are enemy pairs now';
const retired = (id: string, name: string, look: string, foes: FoeId[], weapon: AbilityId): RetiredCard => ({ id, kind: 'combo', name, look, foes, weapon, kit: [], map: LAB_MAP, cut: 8, why: WHY_PAIRS });
/** Round 11 (the player: "remove the decoy drones ... entirely"): the
 *  Decoy Drones card, the Decoy Storm (Kesh's event is the Drone Storm
 *  now, ev-drone-storm) and the two decoy pairs. Their old verdicts keep a
 *  card to sit on; the decoy is no enemy any more, so they list none. */
const WHY_DECOYS = 'decoys removed from the game';
const gone11 = (id: string, kind: LabKind, name: string, look: string, map: MapId = LAB_MAP): RetiredCard => ({ id, kind, name, look, foes: [], kit: [], map, cut: 11, why: WHY_DECOYS });
export const LAB_RETIRED: RetiredCard[] = [
  retired('combo-lure-screen', 'Lure Beacon + Drone Screen', 'Your drones chasing the buoy: annoying, or a good puzzle?', ['lure'], 'droneScreen'),
  retired('combo-cloud-flak', 'Incendiary Missile + Flak', 'Flak catching the firebomb far out, or too close to the convoy.', ['cloud'], 'flak'),
  retired('combo-guard-seeker', 'Bodyguard Ring + Seeker Pod', 'Do the guards soak up your seekers?', ['bodyguard'], 'seeker'),
  retired('combo-hydra-tesla', 'Hydra + Sprint Drones, Tesla', 'Area answers to split targets.', ['hydra', 'sprinter'], 'tesla'),
  gone11('decoy', 'enemy', 'Decoy Drones', 'The decoys now fade in and out the whole way in: can you tell them apart at a glance?'),
  gone11('ev-decoy-storm', 'event', 'Decoy Storm', 'Twelve swarms and no ammo drops: did you run dry, and was that on you?', 'kesh'),
  gone11('combo-decoy-sprint', 'combo', 'Decoys + Sprint Drones', 'What do you shoot first?'),
  gone11('combo-decoy-cluster', 'combo', 'Decoys + Cluster Missiles', 'A swarm and two missiles at once: where do your shots go?'),
];

export function retiredCard(id: string): RetiredCard | undefined {
  return LAB_RETIRED.find((c) => c.id === id);
}

/** Special events (docs/design/v3-special-events-build.md): each on its own
 *  map, straight into it, with a kit from that map's chapter. The look line
 *  asks one question and never says how to beat it (the player's rule). */
const EVENT_KITS: Record<EventId, AbilityId[]> = {
  rush: ['flak', 'railgun', 'cutter'],
  'drone-storm': ['scatter', 'seeker', 'aegis'],
  'hydra-bloom': ['railgun', 'flak', 'aegis'],
  'rocket-convoy': ['railgun', 'airstrike', 'aegis'],
  'gunship-wall': ['lance', 'flak', 'gunships'],
  'wolf-pack': ['airstrike', 'railgun', 'fullSteam'],
  'shield-wall': ['thermo', 'lance', 'gunships'],
  'supply-raid': ['seeker', 'flak', 'shield'],
  blackout: ['scatter', 'orbital', 'shield'],
  'carpet-run': ['railgun', 'bomberWing', 'aegis'],
  'dive-circus': ['railgun', 'focus', 'aegis'],
  bombardment: ['lance', 'bomberWing', 'fullSteam'],
  'fire-mission': ['railgun', 'orbital', 'tesla'],
  'repair-yard': ['lance', 'cadence', 'orbital'],
  'escort-run': ['tesla', 'flak', 'railgun'],
  firestorm: ['flak', 'railgun', 'bomberWing'],
  // Round 7: the three chapter finales. Round 8: Beacon Strike, Dunmar
  // Crossing's event in place of Undertow (a kit with no helpers: it must not need them).
  breakout: ['flak', 'railgun', 'seeker'],
  'run-the-canal': ['lance', 'airstrike', 'flak'],
  'beacon-strike': ['railgun', 'flak', 'cutter'],
  'siege-of-vey': ['lance', 'tesla', 'flak'],
  // The bonus event: two passives in the kit, as the campaign asks of it
  // before it comes.
  'siren-field': ['droneScreen', 'gunships', 'flak'],
};

const EVENT_CARDS: LabCard[] = EVENT_ORDER.map((id) => ({
  id: `ev-${id}`,
  kind: 'event',
  name: EVENTS[id].name,
  look: EVENTS[id].look,
  // A chapter finale features all its chapter's new enemies (the Drone
  // Storm, plain drones, none).
  foes: [...(EVENTS[id].foe ? [EVENTS[id].foe] : []), ...(EVENTS[id].also ?? [])],
  kit: EVENT_KITS[id],
  map: eventMap(id),
  event: id,
  // A bonus event starts as it would in the campaign: after its wave.
  wave: bonusDef(id)?.after ?? EVENT_WAVE,
}));

// ---- Map cards: the full production map (Test Lab round 10) ----------------
// The player: "I want this map playtest to be the full finished 10 waves ...
// Should be what the final product will be." A map card plays the map as
// the campaign does (wave 1 to 10, its drafts, then its event ending), set
// up as the production candidate: on the three reference maps the convoy
// commands and the authored encounters are on. The old short lab run is
// still on the setup sheet, as a "Quick slice" (docs/design/
// v3-map-cards-production.md).

/** What a map card is set up with unless the player changes it: the
 *  production candidate. The three reference maps: policy D and their
 *  authored encounters (round 11: D has no command on them, so their convoy
 *  sails the map's own schedule and formation with no input). A map with a
 *  command (round 11: Sowers' Reach, Hold): policy D, which offers it. The
 *  rest: today's convoy controls (no commands or encounters exist for them
 *  yet). */
export interface MapProduction {
  convoy: ConvoyPolicy;
  encounters: boolean;
}

export function mapProduction(map: MapId): MapProduction {
  const encounters = hasEncounters(map);
  const commands = mapConvoy(map).commands.length > 0;
  return encounters || commands ? { convoy: 'tactical', encounters } : { convoy: 'current', encounters: false };
}

/** The production setup in words: "Commands: Hold", "The map's own
 *  convoy · authored encounters", or "today's convoy controls". */
export function productionText(map: MapId, version: EncounterVersion = VERSION_DEFAULT): string {
  const p = mapProduction(map);
  if (p.convoy !== 'tactical') return "Today's convoy controls (no commands or encounters for this map yet)";
  const cmds = mapConvoy(map).commands.map((c) => COMMANDS[c].name).join(' and ');
  const own = mapConvoy(map).autoHold ? "The map's own convoy (no commands; a ship stops by itself for a mine)" : "The map's own convoy (no commands)";
  return `${cmds ? `Commands: ${cmds}` : own}${p.encounters ? ` · encounters ${versionLabel(map, version)}` : ''}`;
}

/** What a map card plays, as its hub card and the review page say it.
 *  Round 11: the event ending's runs are the map's boss rounds. */
export const MAP_CARD_PLAYS = `Full map: waves 1–10 and ${endingRuns()} boss rounds`;

/** A map card's id: the map's own (v1), or one of its other encounter
 *  versions (round 12: `map-strait-v2`). */
export function mapCardId(map: MapId, version: EncounterVersion = VERSION_DEFAULT): string {
  return version === VERSION_DEFAULT ? `map-${map}` : `map-${map}-${version}`;
}

/** Maps: a map card plays that map in full, as the campaign does. Round
 *  12: each reference map's other encounter versions follow its card, one
 *  card each ("The Strait · v2 Set pieces"), so a version is one tap with
 *  nothing to set. The map's own card plays v1. */
const MAP_CARDS: LabCard[] = MAP_ORDER.flatMap((id) => {
  const card = (version: EncounterVersion): LabCard => ({
    id: mapCardId(id, version),
    kind: 'map',
    name: version === VERSION_DEFAULT ? MAPS[id].name : `${MAPS[id].name} · ${versionLabel(id, version)}`,
    look: version === VERSION_DEFAULT ? MAPS[id].blurb : versionDef(id, version)!.idea,
    foes: [],
    kit: ['flak', 'railgun', 'cutter'],
    map: id,
    ...(version !== VERSION_DEFAULT ? { variant: version } : {}),
  });
  const versions = (ENCOUNTER_MAPS as string[]).includes(id) ? ENCOUNTER_VERSIONS : [VERSION_DEFAULT];
  return versions.map(card);
});

/** A map card's encounter version (v1 for the map's own card). */
export function cardVersion(card: LabCard): EncounterVersion {
  return card.variant ?? VERSION_DEFAULT;
}

export const LAB_CARDS: LabCard[] = [...EVENT_CARDS, ...ENEMIES, ...WEAPONS, ...COMBOS, ...MAP_CARDS];

export const LAB_SECTIONS: { kind: LabKind; name: string; blurb: string }[] = [
  { kind: 'event', name: 'Events', blurb: 'Each special event on its own map, straight in. Run it again starts it over.' },
  { kind: 'enemy', name: 'New enemies', blurb: 'The open questions first.' },
  { kind: 'weapon', name: 'Weapons', blurb: 'The reworked ones first, then every other.' },
  { kind: 'combo', name: 'Combos', blurb: 'Enemy pairs: two enemies that make each other more dangerous, coming in together.' },
  { kind: 'map', name: 'Maps', blurb: 'Each map in full, as the campaign plays it: waves 1–10 and its boss rounds, set up as the production candidate.' },
];

export function labCard(id: string): LabCard | undefined {
  return LAB_CARDS.find((c) => c.id === id);
}

// ---- Rounds and versions ---------------------------------------------------
// A test round is one pass of playtesting on one build. When a build changes
// something under test, the cards it touched get a new version (the round
// they changed in), and their old verdicts stop counting as current: the hub
// asks for them again. To start a round: add it to LAB_ROUNDS, and a line for
// each changed card to LAB_CHANGES under that round's number.

export interface LabRound {
  n: number;
  date: string;
  name: string;
  /** The build stamp its builds start from: a log that predates rounds is
   *  placed in a round by the build it was played on. */
  since?: string;
}

export const LAB_ROUNDS: LabRound[] = [
  { n: 1, date: '2026-11-08', name: 'First look at the new enemies' },
  { n: 2, date: '2026-11-08', name: 'After the enemy fixes', since: '2026-11-08T09:40' },
  { n: 3, date: '2026-11-08', name: 'Round 2 notes', since: '2026-11-08T23:05' },
  { n: 4, date: '2026-11-09', name: 'Combos meet; Dual Wield and Cadence', since: '2026-11-09T03:00' },
  { n: 5, date: '2026-11-09', name: 'Special events and new notes', since: '2026-11-09T18:00' },
  { n: 6, date: '2026-11-10', name: 'Special events, second pass', since: '2026-11-10T04:00' },
  { n: 7, date: '2026-11-10', name: 'Enemy tweaks; more events', since: '2026-11-10T06:00' },
  { n: 8, date: '2026-11-10', name: 'Enemy pairs; weapon and enemy notes', since: '2026-11-10T19:00' },
  { n: 9, date: '2026-11-12', name: 'Hold fix; decoys flash; wider scavenger lock', since: '2026-11-13T00:00' },
  { n: 10, date: '2026-11-13', name: 'Map cards are the full production map', since: '2026-11-13T06:00' },
  { n: 11, date: '2026-11-14', name: 'Map notes: boss rounds, Hold only, no decoys, scorecard', since: '2026-11-14T21:00' },
  { n: 12, date: '2026-11-14', name: 'Encounter versions: set pieces and enemy pairs', since: '2026-11-15T00:00' },
  { n: 13, date: '2026-11-17', name: 'Frigates give way; munitions on launchers; the Nuke', since: '2026-11-17T00:00' },
];

/** The round being tested now (the latest). */
export const LAB_ROUND = LAB_ROUNDS[LAB_ROUNDS.length - 1].n;

export function labRound(n: number): LabRound | undefined {
  return LAB_ROUNDS.find((r) => r.n === n);
}

/** What changed in each card, by round: one short plain line each, for the
 *  player. A combo also takes on its enemies' and weapon's changes. */
export const LAB_CHANGES: Record<string, { round: number; what: string }[]> = {
  rocketTruck: [{ round: 2, what: "Fires salvos of five red rockets; red shots can't be stopped" }],
  siege: [{ round: 2, what: 'Rises out of a hatch and hides between salvos; five hits' }],
  diveBomber: [
    { round: 2, what: 'Redrawn from above: flies in from the top and dives at its circle' },
    { round: 3, what: 'Quicker, and now an A-10 Warthog' },
    { round: 5, what: 'Flies in from off the screen; its run a little slower (2.0 s)' },
  ],
  cloud: [
    { round: 2, what: 'Now the Incendiary Missile: a fireball burns where it bursts' },
    { round: 3, what: 'Leads its ship and comes in on the bow' },
    { round: 5, what: 'New fire on the water; the burst does no damage, only the fire; a little faster' },
  ],
  lure: [{ round: 2, what: 'Rises out of the water; wide ring; every Auto weapon locks on to it' }],
  tender: [
    { round: 2, what: 'Sails in from the edge and keeps clear of other boats' },
    { round: 5, what: 'Now called the Repair Ship' },
  ],
  scavenger: [
    { round: 2, what: 'Circles over the water; a quadcopter with a claw' },
    { round: 8, what: 'Reworked: it no longer steals; pickups inside its ring are locked until you shoot it down' },
    { round: 9, what: 'Its ring is twice as wide (240 px): it locks every pickup within it' },
  ],
  decoy: [
    { round: 2, what: 'The tell comes later; decoys fly like real drones' },
    { round: 3, what: 'The swarm spreads out; easier to tell apart' },
    { round: 7, what: 'No strobe: the decoys are a shade cooler (grey, not cream) all the way in' },
    { round: 8, what: 'The tint is about twice as strong: the decoys are a pale blue' },
    { round: 9, what: 'The decoys fade in and out the whole way in, from launch' },
  ],
  // Round 7 (docs/design/v3-enemies-round7.md): the player's enemy notes
  // from the round 6 event playtest. The combos with these enemies take
  // the lines on (cardChangeList).
  hydra: [
    { round: 7, what: '25% slower before it splits; its darts as fast as before' },
    { round: 8, what: 'A little slower again: 11% before it splits, its darts 12%' },
  ],
  torpedoSub: [
    { round: 7, what: 'Fires a fan of three to five torpedoes; about one sub in four puts a fast one (amber) in it' },
    { round: 8, what: 'Its torpedoes go one by one, each aimed at a ship; never across land' },
  ],
  armored: [{ round: 2, what: 'New shield that flares on a blocked hit' }],
  spotter: [
    { round: 2, what: 'Spots from further away' },
    { round: 8, what: 'Flies turns like the Fire Mission\'s: paints, calls, leaves and comes back with its hits kept; artillery shells from off the map' },
  ],
  stealthJet: [{ round: 2, what: '17% faster' }],
  attackHeli: [{ round: 2, what: 'Its missiles fly straight in' }],
  'w-gunships': [
    { round: 2, what: 'Hellfires fly straight to their targets' },
    { round: 5, what: 'Apache-style helicopters that face their target to fire; a new drop calls a leaving pair back' },
  ],
  'w-cutter': [
    { round: 2, what: 'A red laser sight from the gun to your finger' },
    { round: 5, what: 'Keeps cutting while your finger is down, a round per stretch' },
  ],
  // Round 5 (docs/design/v3-lab-round5-weapons.md): the player's round-4
  // weapon notes. (Overclock and Time Warp were cut: their cards are gone.)
  'w-aegis': [{ round: 5, what: 'Renamed Point Defense' }],
  'w-well': [{ round: 5, what: 'Pulls missiles, drones and small boats; only slows big ones until MAX' }],
  'w-grapnel': [
    { round: 5, what: 'Reaches the whole screen from level 1; level 2 swings faster and smacks for 3' },
    { round: 8, what: 'A thrown threat bursts on the first threat it hits; a tough one keeps its health and flies on' },
  ],
  'w-droneScreen': [
    { round: 5, what: 'Drones wait on deck until a threat is on screen' },
    { round: 8, what: 'Drones with nothing left to ram fly home and land on the deck' },
  ],
  'w-focus': [
    { round: 5, what: 'A quick tap is a shot; slow motion only after a 0.3 s hold' },
    { round: 8, what: 'A button on the left edge: hold it to slow time; every tap elsewhere is a shot' },
  ],
  'w-frigate': [
    { round: 5, what: 'A new drop turns leaving frigates round instead of replacing them' },
    { round: 8, what: 'A new drop while frigates sail off: they keep going and a fresh set sails in' },
  ],
  'w-supplyRun': [{ round: 5, what: 'No magnet; crates can hold your weapons and boosts, and Airdrop now and then a Nuke' }],
  'w-bomberWing': [{ round: 5, what: 'Bombs aircraft and subs too; on screen before its bomb lands, as it passes over' }],
  'w-overdrive': [
    { round: 5, what: 'MAX: every shot visibly fires twice (two shells, two beams)' },
    { round: 8, what: 'Level 2 lasts 18 s (was a rack refill at the end)' },
  ],
  'w-wildCard': [
    { round: 5, what: 'Now a weapon that takes over the gun, not a boost' },
    { round: 8, what: 'From level 2 each pickup also brings one random Auto weapon for 8 s; taps fire actives only' },
  ],
  'w-shield': [{ round: 5, what: 'New levels: no strafe block; a round back per block, then 18 s and Reflect' }],
  // Round 8 (docs/design/v3-lab-round8-weapons.md): the player's round-7
  // weapon notes. (Every weapon's level text was rewritten to say what it
  // does directly; a text-only change asks for no retest.)
  // Round 4 (docs/design/v3-lab-round4.md): the player's notes on Spotter +
  // Siege Battery, Dual Wield and Cadence.
  'w-dualWield': [{ round: 4, what: 'A second Dual Wield restarts both hands; another boost no longer empties them' }],
  'w-cadence': [{ round: 4, what: 'War Drum (MAX): on the beat it blows up trucks, siege guns, helicopters, subs and repair ships' }],
  'combo-spotter-siege': [{ round: 4, what: 'Its enemies now arrive together' }],
  'combo-tender-bodyguard': [{ round: 4, what: 'Its enemies now arrive together' }],
  'combo-decoy-sprint': [{ round: 4, what: 'Its enemies now arrive together' }],
  'combo-siege-truck': [
    { round: 2, what: 'New pairing' },
    { round: 4, what: 'Its enemies now arrive together' },
    { round: 8, what: 'They take turns: the gun rises as the truck fires its last salvos, so the shells land after the rockets' },
  ],
  // Round 8 (docs/design/v3-enemy-pairs.md): the new enemy pairs.
  'combo-decoy-cluster': [{ round: 8, what: 'New pair: two cluster missiles arrive with the decoy swarm' }],
  'combo-hydra-swarm': [{ round: 8, what: 'New pair: a Hydra flies in a drone swarm' }],
  'combo-scavenger-swarm': [{ round: 8, what: 'New pair: a drone swarm comes while the Scavenger circles' }],
  'combo-heli-sub': [{ round: 8, what: 'New pair: a Torpedo Sub surfaces under the helicopter\'s hover' }],
  'combo-armored-hydra': [{ round: 8, what: 'New pair: a Hydra arrives with two armored drones' }],
  'combo-spotter-dive': [{ round: 8, what: 'New pair: dive bombers put their circles on the painted ship' }],
  'combo-tender-truck': [{ round: 8, what: 'New pair: the Repair Ship moors off the truck\'s road and mends it' }],
  'combo-lure-stealth': [{ round: 8, what: 'New pair: stealth strafers come in while the beacon draws your Auto weapons\' lock-on' }],
  'combo-guard-spotter': [{ round: 8, what: 'New pair: a ring of guards flies in round the Spotter' }],
  // Round 5 (docs/design/v3-special-events-build.md): the special events;
  // round 6 (docs/design/v3-events-round6.md): the player's notes on them.
  'ev-rush': [{ round: 5, what: 'New event: six sprint swarms and a dashed line on the water' }],
  'ev-decoy-storm': [
    { round: 5, what: 'New event: ten swarms, mostly decoys, and no ammo drops' },
    { round: 7, what: 'No strobe: the decoys are a shade cooler (grey, not cream)' },
    { round: 8, what: 'The decoys are a pale blue, about twice the difference' },
    { round: 9, what: 'The decoys fade in and out the whole way in, from launch; twelve swarms (ten), the second half 2 s sooner' },
  ],
  'ev-hydra-bloom': [
    { round: 5, what: 'New event: two fans of Hydras and a dashed line on the water' },
    { round: 7, what: 'The Hydras are 25% slower before they split' },
    { round: 8, what: 'No line: every Hydra splits into three wherever it is killed; Hydras and darts a little slower' },
  ],
  'ev-rocket-convoy': [
    { round: 5, what: 'New event: four armoured trucks in a column down the shore road' },
    { round: 6, what: 'Two columns of four trucks, one down each shore road, firing closer together' },
  ],
  'ev-gunship-wall': [{ round: 5, what: 'New event: four helicopters in a line, firing in turn (four hits each)' }],
  'ev-wolf-pack': [
    { round: 5, what: 'New event: five periscopes at once, then three more' },
    { round: 6, what: 'Each sub fires two or three torpedoes; one or two fast ones (an amber line)' },
  ],
  'ev-shield-wall': [
    { round: 5, what: 'New event: a block of twelve armored drones that banks at a signal' },
    { round: 6, what: 'Its rows come from three launch points and form up into the block' },
  ],
  'ev-supply-raid': [
    { round: 5, what: 'New event: two cargo runs of pickups, six scavengers and drone swarms' },
    { round: 6, what: 'No Nuke in the cargo; twelve scavengers, from every side' },
    { round: 8, what: 'The new Scavengers: six, each locking the pickups in its ring until shot down' },
    { round: 9, what: 'The scavengers\' rings are twice as wide (240 px)' },
  ],
  'ev-blackout': [{ round: 5, what: 'New event: night, eight stealth strafers and a star shell' }],
  'ev-carpet-run': [{ round: 5, what: 'New event: two vees of three stealth bombers (three hits each)' }],
  'ev-dive-circus': [
    { round: 5, what: 'New event: eight dive bombers on a beat' },
    { round: 6, what: 'Pairs of guided missiles between the dives' },
  ],
  'ev-bombardment': [
    { round: 5, what: 'New event: three siege hatches taking turns (two salvos each)' },
    { round: 6, what: 'Supply drones that drop pickups when shot down; the guns take turns further apart' },
  ],
  'ev-fire-mission': [
    { round: 5, what: 'New event: a spotter with three escorts calling five strikes' },
    { round: 6, what: 'New: three spotters take turns from three sides, each calling shells that walk down the lane' },
    { round: 8, what: 'The shells are artillery from off the map: each comes in from the edge' },
  ],
  'ev-repair-yard': [
    { round: 5, what: 'New event: a tough mothership mended by three tenders' },
    { round: 6, what: 'The repair ships sail in from different sides to meet on the mothership\'s course; none stuck' },
  ],
  'ev-escort-run': [{ round: 5, what: 'New event: one heavy in three rings of guards' }],
  'ev-siren-field': [
    { round: 5, what: 'New event: five lure beacons and six swarms' },
    { round: 7, what: 'Now a bonus event: a bonus wave after wave 6 on any map, when you hold two Auto weapons' },
  ],
  // Round 7 (docs/design/v3-events-round7.md): every map has its own event.
  'ev-breakout': [
    { round: 7, what: 'New event (Harbor Mouth): decoys, sprinters, Hydras, then trucks' },
    { round: 8, what: 'Its decoys are a pale blue; its Hydras a little slower' },
    { round: 9, what: 'Its decoys fade in and out the whole way in' },
  ],
  // Round 9 (docs/design/v3-round9-fixes.md): under the Commands policy,
  // Hold now stops every ship short of the hold line, on the water.
  // Round 10 (docs/design/v3-map-cards-production.md): every map card is
  // the full production map (MAP_ROUND10, below).
  'map-harbor': [{ round: 9, what: 'Commands policy: Hold stops every ship short of the hold line where it is; the line and the held ships are marked' }],
  'ev-run-the-canal': [
    { round: 7, what: 'New event (Saltgate Canal): subs, gunships over the banks, thieves, then an armored block' },
    { round: 8, what: 'Cut down: two subs (no torpedo crosses land), one gunship, then a block of six; no scavengers' },
  ],
  'ev-beacon-strike': [{ round: 8, what: 'New event (Dunmar Crossing), in place of Undertow: beacons by the lanes call missiles on the ship nearest them' }],
  'ev-siege-of-vey': [{ round: 7, what: 'New event (Citadel of Vey): repair ships, a guarded heavy and beacons, then firebombs' }],
  'ev-firestorm': [{ round: 5, what: 'New event: firebombs from every side; their fires burn longer' }],
};

// Round 10: every map card is the full production map. The three reference
// maps open with their commands and authored encounters on; the rest with
// today's convoy controls.
// The words are round 10's own setups, kept as they were (round 11 changed
// the commands, and a round's lines say what that round did).
const ROUND10_SETUP: Partial<Record<MapId, string>> = {
  strait: 'Commands: Rush and Disperse · authored encounters',
  gauntlet: 'Commands: Rush and Disperse · authored encounters',
  harbor: 'Commands: Hold · authored encounters',
};
for (const id of MAP_ORDER) {
  const ref = ROUND10_SETUP[id];
  const what = ref
    ? `Now the full map: waves 1–10 and its event ending, from wave 1 with the campaign's loadout and drafts, set up ready to test (${ref})`
    : "Now the full map: waves 1–10 and its event ending, from wave 1 with the campaign's loadout and drafts, with today's convoy controls";
  LAB_CHANGES[`map-${id}`] = [...(LAB_CHANGES[`map-${id}`] ?? []), { round: 10, what }];
}

// Round 11 (docs/design/v3-round11-map-notes.md, part A): the player's notes
// from their full-map playtest of The Strait, The Gauntlet and Harbor Mouth.
// (Part B, the decoy / Point Defense / Laser Cutter changes, adds its own
// lines.)
const BOSS_LINE = 'The three event runs at the end are now called boss rounds, and a banner says "survive the next 3 rounds" as they start';
const ROUND11: Partial<Record<string, string[]>> = {
  'map-strait': [
    'Rush and Disperse are gone: the convoy sails on its own',
    BOSS_LINE,
    'Its boss rounds (Afterburner Rush) have no line on the water now: each sprinter boosts near its ship',
  ],
  'map-gauntlet': ['Rush and Disperse are gone: the convoy sails on its own', BOSS_LINE],
  'map-harbor': ['Hold is gone here; ships start wide and close up at the neck', BOSS_LINE],
  'map-sowers': [`New: Hold — tap to stop every ship while mines drift across, tap again to release (up to ${CONVOY.hold.max} s)`, BOSS_LINE],
  'ev-rush': ['No line on the water: each sprinter flares and sprints near its ship, as sprinters always do'],
};
for (const [id, lines] of Object.entries(ROUND11)) LAB_CHANGES[id] = [...(LAB_CHANGES[id] ?? []), ...lines!.map((what) => ({ round: 11, what }))];
// Round 11, part B (docs/design/v3-round11-map-notes.md): the decoys out of
// the game, Point Defense only at munitions, the Cutter only cuts, every
// weapon you fire hurts a Lure Beacon, Focus's dial is its slow motion.
const ROUND11_B: Record<string, string> = {
  'ev-drone-storm': 'New event in place of the Decoy Storm (the decoys are gone): twelve plain drone swarms and no ammo drops',
  'ev-breakout': 'No decoys: it opens with plain drone swarms, then the sprinters, Hydras and trucks as before',
  'map-kesh': 'No decoys any more: Kesh has no new enemy of its own for now, and its event is the Drone Storm',
  'map-harbor': 'Its event, The Breakout, opens with plain drone swarms (no decoys)',
  'w-aegis': 'Fires only at what is about to hit a hull (missiles, bombs, drones), never at the aircraft',
  'w-cutter': 'Only cuts: a tap fires no shell (it says SWIPE TO CUT), and its cut now hits beacons',
  'w-focus': 'The dial on the left button shows your slow motion left, not the boost\'s own time',
  lure: 'Every weapon you fire now hurts it: cuts, seekers, jets, blades, clouds and burning lines (your Auto weapons still can\'t)',
  'ev-beacon-strike': 'Every weapon you fire now hurts the beacons, the Laser Cutter too',
};
for (const [id, what] of Object.entries(ROUND11_B)) LAB_CHANGES[id] = [...(LAB_CHANGES[id] ?? []), { round: 11, what }];

// Round 12 (docs/design/v3-round12-encounter-versions.md): two more
// encounter versions of each reference map, each its own card, to play
// against the map's own (v1) and score.
const ROUND12: Record<string, string> = {};
for (const map of ENCOUNTER_MAPS) {
  ROUND12[mapCardId(map)] = 'This card is v1, the original encounters. Two more versions of this map have their own cards (v2 Set pieces, v3 Enemy pairs): play all three and score each';
  ROUND12[mapCardId(map, 'v2')] = 'New: four big encounters, each named on screen as it starts, with quieter waves between';
  ROUND12[mapCardId(map, 'v3')] = 'New: an enemy pair in most waves (some from later chapters), taught, then combined, then overlapped';
}
for (const [id, what] of Object.entries(ROUND12)) LAB_CHANGES[id] = [...(LAB_CHANGES[id] ?? []), { round: 12, what }];
// Round 12's fixes, from the round 11 scorecards (the same doc, "From the
// round 11 scorecards"). A map card's lines show on its version cards too
// (changeSources), so every version says what changed in all three.
const ROUND12_FIXES: Record<string, string[]> = {
  'map-strait': [
    'All three versions: wave 1 opens with the version\'s first encounter (v1: one ranging shell; v2: a small sweep, named; v3: the Hydra in the swarm)',
    'All three versions: waves 5–10 send about 10% more drones and missiles (you found it a bit easy)',
    'The boss rounds: a Hydra rides in behind each sprint swarm, so the rush can sink ships now',
  ],
  'map-gauntlet': [
    'All three versions: wave 1 opens with the version\'s first encounter (v1: north, then south; v2: a swarm off each shore, named; v3: the Hydra in the swarm)',
    'The boss rounds: the rocket trucks drive off at normal speed once they have fired',
  ],
  'map-harbor': [
    'Wave 1 opens with the version\'s first encounter (v2: the first periscope, named; v3: the Hydra in the swarm; v1 already opened with Open water)',
    'v2 and v3: wave 8 is a real test of your build again (it hurts, but should not end every run)',
    'The boss rounds: the trucks come sooner, three down each shore road, and drive off at normal speed',
  ],
  'ev-rush': ['A Hydra rides in behind each sprint swarm: in round 11 the rush sank no ships'],
  'ev-rocket-convoy': ['Done firing, the trucks drive off at normal speed (they sped off at about 7 times it)'],
  'ev-breakout': ['The trucks come sooner (as the opening ends, not at 16 s), three down each shore road, and drive off at normal speed'],
};
for (const [id, lines] of Object.entries(ROUND12_FIXES)) LAB_CHANGES[id] = [...(LAB_CHANGES[id] ?? []), ...lines.map((what) => ({ round: 12, what }))];
// Saltgate Canal, from the player's note on a campaign run ("The gates for
// the canal did not work. I think the escorts broke it."):
// docs/design/v3-saltgate-locks.md.
LAB_CHANGES['map-saltgate'] = [
  ...(LAB_CHANGES['map-saltgate'] ?? []),
  { round: 12, what: 'The locks no longer jam above the default flow: a lock lets in only what its chamber holds, and the next ships wait short of the gate' },
  { round: 12, what: 'Frigates never pass a lock gate: they come in from the sides to berths beside the canal (west and east of the locks) and back out the same way' },
];

// Round 13 (docs/design/v3-round13-escorts-munitions-nuke.md): frigates
// never run over convoy ships (every map but Saltgate, whose berths already
// did that); the player's notes from The Strait on munitions still on their
// launcher (wave 6) and the Nuke (wave 8), which hold on every map.
const FRIGATE_LINE = 'Frigates never run over your ships: they hold station in clear water outside the convoy\'s widest files and give way to ships as they sail in and out';
const RAIL_LINE = 'A missile still arming on its launcher (the supersonic on its rail) can\'t be hit by anything: shoot it once it is away, or hit the launcher';
const NUKE_LINE = 'The Nuke destroys every enemy on the map: trucks driving in or driving off after firing, aircraft and helicopters still coming in, off the screen too';
const ROUND13: Record<string, string[]> = {
  'w-frigate': ['Never runs over your ships: its stations, and its way in and out, keep clear water outside the convoy\'s widest files (in open water off the lane where the lane is narrow); sailing, it steps aside or holds back behind a ship until there is room'],
  'map-kesh': ['Frigates round the Hook only through a gap in the convoy, and the south frigate holds station further west, in open water'],
  'map-island': ['The north lane\'s frigate holds station further west, where there is room beside the convoy'],
  'map-needle': ['Frigates keep to the open water before the Needle: they back out the way they came instead of going through the narrows with the convoy'],
  'map-delta': ['Frigates keep to the carrier\'s bay, the open water between the middle and south legs: the legs have no room beside the convoy'],
};
for (const id of MAP_ORDER) {
  const card = mapCardId(id);
  ROUND13[card] = [...(id === 'saltgate' ? [] : [FRIGATE_LINE]), ...(ROUND13[card] ?? []), RAIL_LINE, NUKE_LINE];
}
for (const [id, lines] of Object.entries(ROUND13)) LAB_CHANGES[id] = [...(LAB_CHANGES[id] ?? []), ...lines.map((what) => ({ round: 13, what }))];

/** The cards a card takes changes from: itself, for a combo its enemies'
 *  and weapon's cards, and for a map's version card (round 12) the map's
 *  own card (a change to the map is a change to every version of it). */
function changeSources(cardId: string): string[] {
  const card = labCard(cardId);
  if (card?.kind === 'map' && card.variant) return [cardId, mapCardId(card.map)];
  if (!card || card.kind !== 'combo') return [cardId];
  return [cardId, ...card.foes, ...(card.weapon ? [`w-${card.weapon}`] : [])];
}

/** Every change line a card has, oldest round first; a combo's inherited
 *  ones say which card they're from. */
export function cardChangeList(cardId: string): { round: number; what: string }[] {
  const out: { round: number; what: string }[] = [];
  for (const src of changeSources(cardId)) {
    const name = src === cardId ? '' : `${labCard(src)?.name ?? src}: `;
    for (const c of LAB_CHANGES[src] ?? []) out.push({ round: c.round, what: name + c.what });
  }
  return out.sort((a, b) => a.round - b.round);
}

/** A card's current version: the latest round it (or, for a combo, one of
 *  its enemies or its weapon) changed in; 1 if it never has. */
export function cardRev(cardId: string): number {
  return cardChangeList(cardId).reduce((m, c) => Math.max(m, c.round), 1);
}

/** What changed in a card after a round (all of it without one). */
export function cardChanges(cardId: string, sinceRound?: number): string[] {
  return cardChangeList(cardId)
    .filter((c) => sinceRound === undefined || c.round > sinceRound)
    .map((c) => c.what);
}

// ---- Ready to test (UI overhaul, docs/design/v3-ui-overhaul.md) -------------
// The top of the Test Lab: the newest builds for the player to play, newest
// first, one line each on what changed and what to look for. When a build
// lands: add an entry at the top (the map, the play-log version it shipped
// in, a short note), and drop entries that no longer need playing. An entry
// ticks itself off once a finished run of that map at that log version or
// later is on the device (ui/lab.ts, readyPlayed).

export interface ReadyToTest {
  map: MapId;
  /** The play-log version (LOG_VERSION) the build shipped in. */
  log: number;
  /** New: the map's first rebuilt build. Polished: a pass after the
   *  player's notes. */
  tag: 'New' | 'Polished';
  /** What changed and what to look for, in one short line. */
  note: string;
}

export const READY_TO_TEST: ReadyToTest[] = [
  { map: 'sowers', log: 93, tag: 'Polished', note: 'Mines hide until inside a ship\'s ring; jets and more bombers in the boss. Fair?' },
  { map: 'island', log: 86, tag: 'Polished', note: 'Torpedoes now explode on the carrier (3 hp); subs aim at it. Shoot them. Fair?' },
  { map: 'behemoth', log: 86, tag: 'Polished', note: 'Subs may send a torpedo at the carrier, and it now hits (3 hp). Shootable in time?' },
  { map: 'marrow', log: 86, tag: 'Polished', note: 'Napalm (Air Strike level 3) burns only the ground and sea, not missiles or drones.' },
  { map: 'strait', log: 83, tag: 'Polished', note: 'Wave 7 now has a sub salvo, wave 8 a little less: do waves 7-10 climb steadily?' },
  { map: 'delta', log: 80, tag: 'Polished', note: 'Boss: spans drop across the river and hold the ships. Any gun cuts them, a Lance in one.' },
  { map: 'saltgate', log: 78, tag: 'Polished', note: 'Boss raised a little: more stray missiles, a denser last round. Shoot the missiles. Right?' },
  { map: 'harbor', log: 76, tag: 'Polished', note: 'Trucks never pile up now (another road or lane); call-outs rise off the silos. Clean?' },
  { map: 'gauntlet', log: 76, tag: 'Polished', note: 'The Rocket Convoy backs out in its own lane, not through the column. Any overlaps left?' },
  { map: 'coves', log: 75, tag: 'Polished', note: 'Boats surface from the caves, keep off the ships and fire from afar. Longer boss. Better?' },
  { map: 'dreadnought', log: 74, tag: 'Polished', note: 'Takes shots like the rigs (count on it), tougher turrets, and a long sinking. Hard enough?' },
  { map: 'tide', log: 68, tag: 'Polished', note: 'The whole sea pulls back, slowly; ships left on the flats stay stuck till high tide.' },
  { map: 'citadel', log: 67, tag: 'Polished', note: 'Destroyed once (~70 shots), a ruin till the boss rebuilds it; new look. Better?' },
  { map: 'lantern', log: 67, tag: 'Polished', note: 'Always dark, no star shells; a new lighthouse, beam and lamp. Readable on a phone?' },
  { map: 'battery', log: 67, tag: 'Polished', note: 'The Blackout boss is always dark now (no star shell). Can you still read it?' },
  { map: 'crossing', log: 58, tag: 'New', note: 'Two convoys pass; beacons rise between the lanes and call shells on both. Tap them first?' },
  { map: 'rigs', log: 55, tag: 'Polished', note: 'Rigs now take shots, not damage (the count is on each); a better tow. Sturdy enough?' },
  { map: 'archipelago', log: 37, tag: 'New', note: 'Fire from the islets, the gaps and behind; drone motherships from wave 4. Fair?' },
  { map: 'needle', log: 35, tag: 'New', note: 'The convoy queues single file at the mouth; armored drone walls from wave 4. Fair?' },
  { map: 'kesh', log: 30, tag: 'Polished', note: 'Shells hit the ship in the turn from wave 3; wave 10 is lighter. Does it climb now?' },
];
