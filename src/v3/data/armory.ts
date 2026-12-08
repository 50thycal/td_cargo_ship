// THE ARMORY (V3). Nothing in the Armory changes inside a run: it is set
// before the run, the way gear sets your weapon in Survivor.io.
//
// Round 7 ("let's overhaul that armory too, it needs some more to it"): the
// Armory is three BAYS, each with its own upgrades, and a run takes ONE
// upgrade from each bay (the round-1 rule, "the player should only be
// allowed to select one… they don't get all of them", now per bay):
//   - Gun: the main gun (the original five).
//   - Hull: the carrier and the convoy.
//   - Supply: weapon drops and power-ups.
// And every upgrade is a CARD, won at the end of a run, not bought: "they
// need to get that card at the end of the game. They don't get to pick
// which ones… to get the next reload, you need to win another reload from
// a random drop" (Survivor.io's gear). A card you hold already stacks: one
// more level. Salvage (round 1's currency) is gone.
//
// The Armory overhaul (2026-11-20, docs/design/v3-armory-overhaul.md, the
// player's marks on round ar1): cards are still FOUND at random at the end
// of a run, but a card found again pays Scrap instead of a level, and levels
// 2-5 are BOUGHT with Scrap, earned in every run, by the player's choice
// (Survivor.io's gear and gold). The weak three are lifted as measured
// (Quick Reload, Stockpile, Long Loads), Deep Magazine moves to the Supply
// bay with a round at every level, and the Armory's Point Defense is shown
// as "Deck Guns" (its id stays `pointdef`, so saves and logs keep it).
//
// `armoryStats()` turns armory levels into the numbers the sim reads; with
// no levels it is exactly V2's base gun and the base drop rules.

import { WEAPON } from './abilities';
import { CARRIER, INTERCEPTOR, SHIP } from './config';

export type BayId = 'gun' | 'hull' | 'supply';

export type ArmoryId =
  | 'reload'
  | 'warhead'
  | 'motor'
  | 'magazine'
  | 'fuse'
  | 'pierce'
  | 'heavy'
  | 'plating'
  | 'pointdef'
  | 'repair'
  | 'longload'
  | 'drops'
  | 'stockpile'
  | 'boilers'
  | 'lifeboats'
  | 'quartermaster'
  | 'salvage'
  | 'tanker';

export interface BayDef {
  id: BayId;
  name: string;
  /** One line: what the bay's upgrades are about. */
  blurb: string;
  /** The colour of its cards. */
  color: string;
}

export const BAYS: Record<BayId, BayDef> = {
  gun: { id: 'gun', name: 'Gun', blurb: 'The main gun', color: '#38bdf8' },
  hull: { id: 'hull', name: 'Hull', blurb: 'The carrier and the convoy', color: '#4ade80' },
  supply: { id: 'supply', name: 'Supply', blurb: 'Rounds, weapon drops and power-ups', color: '#fbbf24' },
};

export const BAY_ORDER: BayId[] = ['gun', 'hull', 'supply'];

export interface ArmoryDef {
  id: ArmoryId;
  bay: BayId;
  name: string;
  /** ONE short statement of what the card is: plain words, no level maths. */
  blurb: string;
  /** Levels it has: one card each. */
  max: number;
  /** What a level gives, as a plain fact of two short lines at most (the
   *  card's "Now" line and the confirm sheet). Index 0 = no levels. */
  show: (level: number) => string;
  /** What the card face has no room for, said in the confirm sheet only: a
   *  rule the short `show` leaves out, never a number it contradicts. */
  detail?: (level: number) => string;
}

/** Levels for most upgrades. */
export const ARMORY_MAX = 5;

/** Per-level effects (index = level). Round 6's audit found an 11-round rack
 *  reloading 55% faster let mashing win, so the gun stops short of that.
 *  The overhaul's lift (measured: 4.5 → 6.7 ships saved at level 5): 8%
 *  faster a level, −40% at the top (it was 6%, −30%). */
const RELOAD = [1, 0.92, 0.84, 0.76, 0.68, 0.6];
// V3 round 1: a run takes one gun upgrade, so each must matter on its own.
// At +20% a level Wide Warhead changed nothing (43% clears with or without
// it, average bot); a blast needs about 3× before it reaches past the target.
const WARHEAD = [1, 1.4, 1.8, 2.2, 2.6, 3];
const MOTOR = [1, 1.2, 1.4, 1.6, 1.8, 2];
/** Deep Magazine: rounds added to the rack. Level 3 used to add nothing
 *  (8 → 8); now every level is a round (7, 8, 9, 10, 11), as the overhaul
 *  suggested. In the Supply bay it can ride with Quick Reload 5: 11 rounds
 *  at −40% is still short of round 6's mash line (11 rounds at −55%). */
const MAGAZINE = [0, 1, 2, 3, 4, 5];
const CONTACT = [0, 5, 10, 14, 17, 20];
/** Proximity Fuse (log v85): how close a shell in flight passes a threat to pop
 *  on it, px. Its own target it bursts on at 14 + CONTACT. */
const SNAP = [0, 24, 34, 42, 48, 54];
/** Armor Piercing (log v87): threats a shell goes on through after the one it
 *  hits (it hits the next one in its path), and the share of a full hit each
 *  of those takes. */
export const PIERCE_THREATS = [0, 1, 1, 1, 2, 3];
export const PIERCE_DAMAGE = [0, 0.5, 0.75, 1, 1, 1];
/** How far behind a hit threat a shell looks for the next, and how far to
 *  either side of its line a threat can sit and still be hit, px. */
export const PIERCE_REACH = 260;
export const PIERCE_LANE = 50;
/** Heavy Shells (log v88; the player: "a heavier hitting round... it looks
 *  larger... 2 damage and then 3... it starts with your round slowing down,
 *  and then other levels could be increasing the speed of the round to be
 *  more normal"). A main-gun shell that hits harder and flies slower, the
 *  slowness easing off a level at a time. Hits for, flight speed (× the
 *  plain gun's; Fast Motors multiplies on top), how big it is drawn (×),
 *  and how much wider its burst radius is, px. */
const HEAVY_DMG = [1, 2, 3, 3, 4, 5];
const HEAVY_SPEED = [1, 0.75, 0.82, 0.9, 0.96, 1];
const HEAVY_SIZE = [1, 2.4, 2.55, 2.7, 2.85, 3];
const HEAVY_CONTACT = [0, 4, 5, 6, 7, 8];
// The Hull and Supply numbers were tuned on the average bot, each upgrade
// alone (round 7). Carrier hull alone changed nothing (runs are lost to
// sunk ships, not to the carrier), and nor did patching one hull every
// 10–24 s: both now reach the ships. A whole extra hit a ship was too
// coarse to level (one step from 57% to 82%, then nothing), so armour is a
// share of hits that glance off. Point Defense and Supply Lines at their
// first numbers cleared 93–95% at level 5 against Wide Warhead's 65%.
/** Armor Plating: the share of hits on a hull (ship or carrier) that glance off. */
const GLANCE = [0, 0.08, 0.16, 0.24, 0.32, 0.4];
/** Point Defense: seconds between the carrier's own shots, and their reach. */
const PD_GAP = [0, 3.5, 3, 2.6, 2.3, 2];
const PD_RANGE = [0, 280, 300, 320, 340, 360];
/** Damage Control: seconds between patches (a point on every hurt hull). */
const REPAIR = [0, 10, 8.5, 7, 5.5, 4];
/** Long Loads: seconds a weapon pickup loads the gun for. Longer loads alone
 *  saved nothing (a new weapon drops before the old one runs out), so the
 *  overhaul gives it a second job: every weapon or boost pickup also puts
 *  rounds back in the rack (measured at level 5: 3.3 → 5.2 ships saved).
 *  RACK_REFILL's last entry is the whole rack, whatever its size (WHOLE_RACK:
 *  more rounds than any rack holds; a finite number, so stats stay JSON). */
export const WHOLE_RACK = 99;
const LOAD_TIME = [0, 4, 8, 12, 16, 20];
export const RACK_REFILL = [0, 2, 3, 4, 5, WHOLE_RACK];
/** Supply Lines: weapon drop chance (× the base share) and the pity clock. */
const DROP_SHARE = [1, 1.08, 1.16, 1.24, 1.32, 1.4];
const DROP_PITY = [WEAPON.pity, 26, 24, 22, 21, 20];
/** Stockpile: power-up drop chance and how long a timed one lasts (×). A
 *  first try, Head Start (draft a weapon before wave 1, up to MAX), changed
 *  nothing: by the late waves that decide a run every held weapon is maxed
 *  anyway (57% clears at its top level, the same as without it). */
/** The overhaul's lift: +45% drops and +30% time a level (3.25× and 2.5×
 *  at the top; measured 3.1 → 5.8 ships saved). Power-ups are rare, so it
 *  takes a big multiplier to matter. */
const POWER_SHARE = [1, 1.45, 1.9, 2.35, 2.8, 3.25];
const POWER_TIME = [1, 1.3, 1.6, 1.9, 2.2, 2.5];

// The four new upgrades (2026-11-20, the player on the Armory review page:
// "Do life boat, salvage crew, boiler and quarter master"; numbers from
// docs/design/v3-armory-overhaul.md, "New upgrades", measured in
// tools/v3/armory-ideas/new-upgrades.md).
/** Boilers: the convoy's sailing speed (×). Only how fast a hull sails:
 *  every clock on a map (Saltgate's locks, a radar's window, the spawn
 *  gaps) runs as it did. */
const CONVOY_SPEED = [1, 1.04, 1.08, 1.12, 1.16, 1.2];
/** Boilers level 5: a Full Steam pickup (the power-up or the boost) lasts
 *  this many times as long. */
const STEAM_TIME = [1, 1, 1, 1, 1, 2];
/** Lifeboats, reworked (2026-11-21, LOG_VERSION 44; the player on the hub:
 *  "alternate the repair and extra life options between levels"): repairs
 *  and extra lives take turns, level by level.
 *    1  between waves the carrier mends 66% of its missing hull;
 *    2  the carrier and every ship afloat mend 66%;
 *    3  level 2, and a Lifeboat card (one more life) in the draft;
 *    4  every hull mended to full between waves, the card kept;
 *    5  level 4, and the run starts with one extra life.
 *  (The first version's half loss, the first ship sunk in a wave counting
 *  half, is gone.) Shares of the MISSING hull, rounded to whole points (a
 *  ship has 3: two missing mend one at 66%, one missing mends it). */
const MEND_CARRIER = [0, 0.66, 0.66, 0.66, 1, 1];
const MEND_SHIPS = [0, 0, 0.66, 0.66, 1, 1];
/** Lifeboats: the Lifeboat card is dealt in the draft after every this many
 *  waves (0: never): after waves 3, 6, 9 and 12, one card a draft at most. */
export const LIFE_CARD_EVERY = 3;
const LIFE_CARD = [0, 0, 0, LIFE_CARD_EVERY, LIFE_CARD_EVERY, LIFE_CARD_EVERY];
/** Lifeboats level 5: extra lives the run starts with. */
const START_LIVES = [0, 0, 0, 0, 0, 1];
/** Quartermaster, reworked (2026-11-21, the player's path on the hub): one
 *  re-roll, two, a golden bomb, three re-rolls, then four cards and a free
 *  weapon level-up. Measured before: past two re-rolls a run more change
 *  little for the bot (new-upgrades.md), so level 5 keeps 3. */
const REROLLS = [0, 1, 2, 2, 3, 3];
const DRAFT_CARDS = [3, 3, 3, 3, 3, 4];
/** Quartermaster level 3 and up: a golden bomb a run (the Nuke's blast,
 *  set off when the player taps it). */
const GOLD_BOMB = [0, 0, 0, 1, 1, 1];
/** Quartermaster level 5: free weapon level-ups a run (in a draft, without
 *  spending its pick). */
const FREE_LEVELS = [0, 0, 0, 0, 0, 1];
/** Salvage Crews: Scrap a run earns, × (1 + this). An economy card only. */
const SALVAGE = [0, 0.1, 0.2, 0.3, 0.4, 0.5];
/** Supply Tanker (log v100; the player on the hub, r38-supply-tanker: "long
 *  press a weapon drop ... the next cargo ship that spawns is the one that
 *  is holding that backup weapon drop ... if that ship gets sunk then they
 *  lose it ... tap that ship whenever they want before it crosses the
 *  screen", and "it needs to be in the hull category ... it'll be a ship
 *  holding the extra one"). A Hull card. Held a weapon drop is stored, not
 *  taken; the next cargo ship to sail carries it (a gold crate on its deck)
 *  and a tap on that ship fires it, as if picked up then.
 *    1  one tanker at a time;
 *    2  the stored drop fires one weapon level higher;
 *    3  a tanker takes one more hit (its first hit is soaked);
 *    4  two tankers at a time;
 *    5  a tanker that gets home passes its drop to the next ship.
 *  Drops stored (on a tanker or waiting for one) at once; levels the drop
 *  fires up; hits a tanker soaks; a tanker home hands its drop on (0 / 1). */
const TANKERS = [0, 1, 1, 1, 2, 2];
const TANKER_UP = [0, 0, 1, 1, 1, 1];
const TANKER_GUARD = [0, 0, 0, 1, 1, 1];
const TANKER_RELAY = [0, 0, 0, 0, 0, 1];

const pct = (x: number) => `${Math.round(x * 100)}%`;

// The Armory card round (2026-12-02; the player: "just ONE statement what it
// is", then "a second statement for what the current upgrade does"). A card
// reads two statements: `blurb` (what the card is, one short sentence, no
// level maths) and `show(level)` (what that level gives, two short lines at
// most). `detail(level)` is for what the card face has no room for: the
// confirm sheet says it. Numbers come from the tables above, so they stay
// the sim's own.
export const ARMORY: Record<ArmoryId, ArmoryDef> = {
  reload: {
    id: 'reload',
    bay: 'gun',
    name: 'Quick Reload',
    blurb: 'Loads each round faster',
    max: ARMORY_MAX,
    show: (l) => `${(INTERCEPTOR.reload * RELOAD[l]).toFixed(2)} s a round`,
  },
  warhead: {
    id: 'warhead',
    bay: 'gun',
    name: 'Wide Warhead',
    blurb: 'Makes interceptor blasts wider',
    max: ARMORY_MAX,
    show: (l) => `${pct(WARHEAD[l])} blast size`,
  },
  motor: {
    id: 'motor',
    bay: 'gun',
    name: 'Fast Motors',
    blurb: 'Interceptors fly faster',
    max: ARMORY_MAX,
    show: (l) => `${pct(MOTOR[l])} flight speed`,
  },
  magazine: {
    id: 'magazine',
    bay: 'supply',
    name: 'Deep Magazine',
    blurb: 'Holds more rounds in the rack',
    max: ARMORY_MAX,
    show: (l) => `${INTERCEPTOR.rack + MAGAZINE[l]} rounds in the rack`,
  },
  fuse: {
    id: 'fuse',
    bay: 'gun',
    name: 'Proximity Fuse',
    blurb: 'Shells pop on threats they pass',
    max: ARMORY_MAX,
    // As a share of the plain fuse, like its neighbours' "140% blast" (it
    // used to say "19 px fuse": a developer's unit, playthrough round).
    show: (l) => `Pops what it passes, ${Math.round((100 * SNAP[l]) / INTERCEPTOR.contact)}% range${l >= ARMORY_MAX ? ', 2 damage' : ''}`,
    detail: (l) => (l ? 'A shell bursts on any threat it passes close by, then flies on to its target.' + (l >= ARMORY_MAX ? ' Each interceptor hit does 2 damage instead of 1.' : '') : ''),
  },
  pierce: {
    id: 'pierce',
    bay: 'gun',
    name: 'Armor Piercing',
    blurb: 'Shells go through to the next threat',
    max: ARMORY_MAX,
    show: (l) => {
      if (!l) return 'none';
      const n = PIERCE_THREATS[l];
      const hit = PIERCE_DAMAGE[l] >= 1 ? 'a full hit' : `${pct(PIERCE_DAMAGE[l])} damage`;
      return n === 1 ? `The next threat takes ${hit}` : `The next ${n} threats take ${hit}`;
    },
    detail: (l) => (l ? 'A shell that hits a threat flies on along its line and hits the one behind it. Only the first hit bursts: the rest are single hits, not blasts.' : ''),
  },
  heavy: {
    id: 'heavy',
    bay: 'gun',
    name: 'Heavy Shells',
    blurb: 'Bigger shells that hit harder',
    max: ARMORY_MAX,
    show: (l) => `Hits for ${HEAVY_DMG[l]}, ${HEAVY_SPEED[l] >= 1 ? 'normal flight speed' : `${pct(HEAVY_SPEED[l])} flight speed`}`,
    detail: (l) =>
      l
        ? `Each shell hits for ${HEAVY_DMG[l]} instead of 1, which matters against tough targets: most drones and missiles still fall to one.` + (HEAVY_SPEED[l] < 1 ? ' Heavy shells fly slower.' : '')
        : '',
  },
  plating: {
    id: 'plating',
    bay: 'hull',
    name: 'Armor Plating',
    blurb: 'Some hits on your hulls glance off',
    max: ARMORY_MAX,
    show: (l) => `${pct(GLANCE[l])} of hits glance off`,
    detail: (l) => (l ? 'Covers every ship and the carrier.' : ''),
  },
  pointdef: {
    id: 'pointdef',
    bay: 'hull',
    // Shown as Deck Guns (overhaul): "Point Defense" is also a weapon you
    // draft in a run. The id stays `pointdef` (saves, logs, bot presets).
    name: 'Deck Guns',
    blurb: 'The carrier shoots threats on its own',
    max: ARMORY_MAX,
    // Range in metres (a bare "reach 280" meant nothing to a player).
    show: (l) => (l ? `A shot every ${PD_GAP[l]} s, ${PD_RANGE[l]} m range` : 'none'),
    detail: (l) => (l ? 'It fires at the nearest threat.' : ''),
  },
  repair: {
    id: 'repair',
    bay: 'hull',
    name: 'Damage Control',
    blurb: 'Crews patch damaged hulls',
    max: ARMORY_MAX,
    show: (l) => (l ? `+1 hull point every ${REPAIR[l]} s` : 'none'),
    detail: (l) => (l ? 'Ships and the carrier, one hurt hull at a time.' : ''),
  },
  longload: {
    id: 'longload',
    bay: 'supply',
    name: 'Long Loads',
    blurb: 'Weapons last longer and refill rounds',
    max: ARMORY_MAX,
    show: (l) => `Weapons last ${WEAPON.time + LOAD_TIME[l]} s` + (l ? `, refill ${RACK_REFILL[l] >= WHOLE_RACK ? 'the whole rack' : `${RACK_REFILL[l]} rounds`}` : ''),
    detail: (l) => (l ? 'Every weapon pickup puts those rounds back in the rack.' : ''),
  },
  drops: {
    id: 'drops',
    bay: 'supply',
    name: 'Supply Lines',
    blurb: 'Weapons drop more often',
    max: ARMORY_MAX,
    show: (l) => `${pct(DROP_SHARE[l])} drops, at least one every ${DROP_PITY[l]} s`,
  },
  stockpile: {
    id: 'stockpile',
    bay: 'supply',
    name: 'Stockpile',
    blurb: 'Power-ups drop more and last longer',
    max: ARMORY_MAX,
    show: (l) => `${pct(POWER_SHARE[l])} drops, ${pct(POWER_TIME[l])} duration`,
  },
  boilers: {
    id: 'boilers',
    bay: 'hull',
    name: 'Boilers',
    blurb: 'The convoy sails faster',
    max: ARMORY_MAX,
    show: (l) => `${pct(CONVOY_SPEED[l])} speed${STEAM_TIME[l] > 1 ? `, Full Steam lasts ${STEAM_TIME[l]}×` : ''}`,
    detail: (l) => (l ? 'Only the sailing is faster: waves and timers run as before.' : '') + (STEAM_TIME[l] > 1 ? ' A Full Steam power-up or boost lasts twice as long.' : ''),
  },
  lifeboats: {
    id: 'lifeboats',
    bay: 'hull',
    name: 'Lifeboats',
    blurb: 'Mends hulls and adds lives',
    max: ARMORY_MAX,
    show: (l) => {
      if (!l) return 'none';
      const mend = MEND_CARRIER[l] >= 1 ? 'Full mend' : MEND_SHIPS[l] ? 'All hulls mend 66%' : 'Carrier mends 66%';
      const card = LIFE_CARD[l] ? ', life card' : '';
      const start = START_LIVES[l] ? `, +${START_LIVES[l]} life` : '';
      return `${mend} each wave${card}${start}`;
    },
    detail: (l) => {
      if (!l) return '';
      const mend = MEND_SHIPS[l] ? 'The carrier and every ship afloat are mended' : 'The carrier is mended';
      const share = MEND_CARRIER[l] >= 1 ? ' to full' : ` by ${pct(MEND_CARRIER[l])} of the hull it is missing`;
      return `${mend}${share} between waves.` + (LIFE_CARD[l] ? ` A +1 life card joins the draft after every ${LIFE_CARD[l]} waves.` : '') + (START_LIVES[l] ? ` The run starts with ${START_LIVES[l]} extra life.` : '');
    },
  },
  quartermaster: {
    id: 'quartermaster',
    bay: 'supply',
    name: 'Quartermaster',
    blurb: 'Re-roll the cards in a draft',
    max: ARMORY_MAX,
    show: (l) =>
      !l
        ? 'no re-rolls'
        : `${REROLLS[l]} re-roll${REROLLS[l] === 1 ? '' : 's'}` + (GOLD_BOMB[l] ? ', golden bomb' : '') + (DRAFT_CARDS[l] > 3 ? ', a 4th card' : '') + (FREE_LEVELS[l] ? ', free level-up' : ''),
    detail: (l) => (l ? `${REROLLS[l]} re-roll${REROLLS[l] === 1 ? '' : 's'} a run: each deals a fresh hand in a draft.` : '') + (GOLD_BOMB[l] ? ' The golden bomb is a big blast you set off by tapping it.' : '') + (DRAFT_CARDS[l] > 3 ? ` Every draft deals ${DRAFT_CARDS[l]} cards.` : '') + (FREE_LEVELS[l] ? ' One weapon level-up a run costs no pick.' : ''),
  },
  salvage: {
    id: 'salvage',
    bay: 'supply',
    name: 'Salvage Crews',
    blurb: 'Earn more scrap from every run',
    max: ARMORY_MAX,
    show: (l) => `${pct(1 + SALVAGE[l])} scrap a run`,
  },
  tanker: {
    id: 'tanker',
    bay: 'hull',
    name: 'Supply Tanker',
    blurb: 'A cargo ship carries a spare drop',
    max: ARMORY_MAX,
    show: (l) => {
      if (!l) return 'none';
      const n = TANKERS[l] === 1 ? 'One tanker at a time' : 'Two tankers at a time';
      const up = TANKER_UP[l] ? ', drop 1 level up' : '';
      if (TANKER_RELAY[l]) return `${n}, a tanker home passes it on`;
      return `${n}${up}${TANKER_GUARD[l] ? ', +1 hit' : ''}`;
    },
    detail: (l) =>
      l
        ? 'Hold a weapon drop to store it on the next cargo ship. Tap that ship to fire it before it leaves; sunk, the drop is lost.' +
          (TANKER_UP[l] ? ' It fires a level up.' : '') +
          (TANKER_GUARD[l] ? ' The tanker takes 1 more hit.' : '') +
          (TANKER_RELAY[l] ? ' One home passes it on.' : '')
        : '',
  },
};

/** Gun (5, then Heavy Shells, log v88), Hull (5), Supply (6), then the
 *  Supply Tanker (Hull, log v100). A new card stands last so a card pick
 *  that reads this list (a seeded find) keeps every card before it where it
 *  was. */
export const ARMORY_ORDER: ArmoryId[] = ['reload', 'warhead', 'motor', 'fuse', 'pierce', 'plating', 'pointdef', 'repair', 'boilers', 'lifeboats', 'magazine', 'longload', 'drops', 'stockpile', 'quartermaster', 'salvage', 'heavy', 'tanker'];

/** The upgrades in one bay, in order. */
export function bayItems(bay: BayId): ArmoryId[] {
  return ARMORY_ORDER.filter((id) => ARMORY[id].bay === bay);
}

export type ArmoryLevels = Partial<Record<ArmoryId, number>>;

/** Hold-to-fire repeat (seconds of game time). Free for everyone, as in V2. */
export const HOLD_REPEAT = 0.6;

/** Everything the sim reads from the Armory: the main gun's numbers, the
 *  hulls', and the drop rules. */
export interface ArmoryStats {
  interceptorSpeed: number;
  rack: number;
  reload: number;
  blast: number;
  contact: number;
  /** Proximity Fuse: a shell in flight pops on any other threat it passes
   *  this close (0: none). Log v85. */
  snap: number;
  /** Armor Piercing: threats a shell goes on through (0: none), and the
   *  share of a hit each takes. Log v87. */
  pierce: number;
  pierceDmg: number;
  hitDamage: number;
  /** Heavy Shells: how big a main-gun shell is drawn (×; render only). */
  shell: number;
  holdRepeat: number;
  /** Hits a ship and the carrier take (fixed; kept here so one place says it). */
  shipHp: number;
  carrierHp: number;
  /** Armor Plating: the chance a hit on a hull glances off. */
  glance: number;
  /** Point Defense: seconds between shots (0: none) and their reach. */
  pdGap: number;
  pdRange: number;
  /** Damage Control: seconds to patch a hull point (0: none). */
  repairEvery: number;
  /** Seconds a weapon pickup loads the gun for. */
  weaponTime: number;
  /** Long Loads: rounds a weapon or boost pickup puts back in the rack
   *  (0: none; WHOLE_RACK: all of it). */
  refill: number;
  /** Weapon drop chance, × a kill's power-up chance, and the pity clock. */
  dropShare: number;
  dropPity: number;
  /** Stockpile: power-up drop chance and timed power-up length (×). */
  powerShare: number;
  powerTime: number;
  /** Boilers: the convoy's sailing speed (×), and a Full Steam pickup's
   *  length (×). */
  convoySpeed: number;
  steamTime: number;
  /** Lifeboats: the share of a hull's missing points mended between waves
   *  (the carrier; the ships afloat), the draft's Lifeboat card (dealt
   *  after every this many waves; 0: never), and extra lives at the start. */
  mendCarrier: number;
  mendShips: number;
  lifeCard: number;
  startLives: number;
  /** Quartermaster: draft re-rolls a run, the cards a draft deals, golden
   *  bombs a run, and free weapon level-ups a run. */
  rerolls: number;
  draftCards: number;
  goldBombs: number;
  freeLevels: number;
  /** Salvage Crews: Scrap × (1 + this). Read by the result, not the sim. */
  salvage: number;
  /** Supply Tanker (log v100): weapon drops stored at once (0: the card is
   *  not taken), weapon levels a stored drop fires up, hits a tanker soaks,
   *  and whether a tanker home passes its drop on (0 / 1). */
  tankers: number;
  tankerUp: number;
  tankerGuard: number;
  tankerRelay: number;
}

export function armoryLevel(a: ArmoryLevels, id: ArmoryId): number {
  return Math.max(0, Math.min(ARMORY[id].max, Math.floor(a[id] ?? 0)));
}

export function armoryStats(a: ArmoryLevels = {}): ArmoryStats {
  const lv = (id: ArmoryId) => armoryLevel(a, id);
  return {
    interceptorSpeed: INTERCEPTOR.speed * MOTOR[lv('motor')] * HEAVY_SPEED[lv('heavy')],
    rack: INTERCEPTOR.rack + MAGAZINE[lv('magazine')],
    reload: INTERCEPTOR.reload * RELOAD[lv('reload')],
    blast: INTERCEPTOR.blast * WARHEAD[lv('warhead')],
    contact: INTERCEPTOR.contact + CONTACT[lv('fuse')] + HEAVY_CONTACT[lv('heavy')],
    snap: SNAP[lv('fuse')],
    pierce: PIERCE_THREATS[lv('pierce')],
    pierceDmg: PIERCE_DAMAGE[lv('pierce')],
    hitDamage: Math.max(lv('fuse') >= ARMORY_MAX ? 2 : 1, HEAVY_DMG[lv('heavy')]),
    shell: HEAVY_SIZE[lv('heavy')],
    holdRepeat: HOLD_REPEAT,
    shipHp: SHIP.hp,
    carrierHp: CARRIER.hp,
    glance: GLANCE[lv('plating')],
    pdGap: PD_GAP[lv('pointdef')],
    pdRange: PD_RANGE[lv('pointdef')],
    repairEvery: REPAIR[lv('repair')],
    weaponTime: WEAPON.time + LOAD_TIME[lv('longload')],
    refill: RACK_REFILL[lv('longload')],
    dropShare: WEAPON.share * DROP_SHARE[lv('drops')],
    dropPity: DROP_PITY[lv('drops')],
    powerShare: POWER_SHARE[lv('stockpile')],
    powerTime: POWER_TIME[lv('stockpile')],
    convoySpeed: CONVOY_SPEED[lv('boilers')],
    steamTime: STEAM_TIME[lv('boilers')],
    mendCarrier: MEND_CARRIER[lv('lifeboats')],
    mendShips: MEND_SHIPS[lv('lifeboats')],
    lifeCard: LIFE_CARD[lv('lifeboats')],
    startLives: START_LIVES[lv('lifeboats')],
    rerolls: REROLLS[lv('quartermaster')],
    draftCards: DRAFT_CARDS[lv('quartermaster')],
    goldBombs: GOLD_BOMB[lv('quartermaster')],
    freeLevels: FREE_LEVELS[lv('quartermaster')],
    salvage: SALVAGE[lv('salvage')],
    tankers: TANKERS[lv('tanker')],
    tankerUp: TANKER_UP[lv('tanker')],
    tankerGuard: TANKER_GUARD[lv('tanker')],
    tankerRelay: TANKER_RELAY[lv('tanker')],
  };
}

/** Armory cards a finished run finds (the economy round, 2026-12-04, the
 *  player: "make the actual fact of a new card coming more rare"): one for
 *  any run that cleared enough waves to count (a run quit at once finds
 *  nothing), and one more, the first time a map is cleared. A clear on its
 *  own finds nothing more: a normal run finds one card, a first clear two. */
export const CARD_DROPS = {
  minWaves: 3,
  run: 1,
  clear: 0,
  firstClear: 1,
  /** Log v102 (the player: "the boss round is just a bonus there to get
   *  that extra card at the end"): every boss round survived, after the
   *  map's clear, finds one more card on top of the run's own. */
  bonus: 1,
} as const;

export function cardsFor(run: { wavesCleared: number; cleared: boolean }, firstClear: boolean): number {
  if (run.wavesCleared < CARD_DROPS.minWaves && !run.cleared) return 0;
  return CARD_DROPS.run + (run.cleared ? CARD_DROPS.clear : 0) + (run.cleared && firstClear ? CARD_DROPS.firstClear : 0);
}

/** A card found at the end of a run: new (it joins at level 1), or one
 *  already held (it pays SCRAP.duplicate instead of a level). */
export interface CardFind {
  id: ArmoryId;
  dup: boolean;
}

/** Chapters 1 and 2 (the first two worlds) find a NEW card only one find in
 *  NEW_CARD_ODDS; the rest pay Scrap as a repeat. From NEW_CARD_FROM_CHAPTER
 *  on a find is a uniform pick from all the cards. */
export const NEW_CARD_ODDS = 3;
export const NEW_CARD_FROM_CHAPTER = 3;

/** Find `n` Armory cards at random (the overhaul: a card is a FIND, not a
 *  level). A new one joins `levels` at level 1; one already held (or found
 *  earlier in the same draw) is a duplicate. `chapter` is the chapter of the
 *  map just finished: before chapter 3 a find is new only 1 time in 3 (one
 *  roll of `pick`); the other finds are repeats of a card you hold, even
 *  with cards still to find (the first card ever is always new: nothing to
 *  repeat). From chapter 3 a find is a uniform pick from every card.
 *  `pick(k)` returns an integer in [0, k). */
export function findCards(levels: ArmoryLevels, n: number, pick: (k: number) => number, chapter: number): CardFind[] {
  const found: CardFind[] = [];
  for (let i = 0; i < n; i++) {
    if (chapter >= NEW_CARD_FROM_CHAPTER) {
      const id = ARMORY_ORDER[pick(ARMORY_ORDER.length)];
      const dup = armoryLevel(levels, id) > 0;
      if (!dup) levels[id] = 1;
      found.push({ id, dup });
      continue;
    }
    const held = ARMORY_ORDER.filter((id) => armoryLevel(levels, id) > 0);
    const fresh = ARMORY_ORDER.filter((id) => armoryLevel(levels, id) <= 0);
    const isNew = fresh.length > 0 && (held.length === 0 || pick(NEW_CARD_ODDS) === 0);
    const pool = isNew ? fresh : held;
    const id = pool[pick(pool.length)];
    if (isNew) levels[id] = 1;
    found.push({ id, dup: !isNew });
  }
  return found;
}

// ---------------------------------------------------------------------------
// Scrap (the overhaul's currency). Earned in every run, won or lost; spent in
// the Armory on the next level of a card you hold.

// The scrap lift (2026-12-05; the player: "raise the base of scrap earnings
// globally by 15% ... so it's not such a grind to unlock", with the whole
// game at 5 to 6 hours): every source x1.15, rounded to a step of 5. Was 40 /
// 50 / 150 / 250 / 100 (a first clear 950, a repeat clear 700); now a first
// clear pays 1095 (+15.3%) and a repeat clear 805 (+15.0%). Salvage Crews is
// a share of these, so it rises with them. Level costs are unchanged.
export const SCRAP = {
  /** A wave cleared, waves 1 to RULES.wavesToClear (10). */
  wave: 45,
  /** A boss round survived (the map's ending, waves 11-13). */
  boss: 60,
  /** Clearing the map. */
  clear: 175,
  /** The first clear of a map, on top. */
  firstClear: 290,
  /** A card found that you already hold. */
  duplicate: 115,
} as const;

/** What the end-of-run screen says of a card found that is already held
 *  (the player, 2026-12-04: it looked like a new level was unlocked). It
 *  gains no level: it turns into Scrap, and the card stays at the level
 *  it has ("Still level 3"). `level` is the level held. */
export function ownedFindText(level: number, max: number = ARMORY_MAX): { badge: string; held: string; line: string } {
  const held = `Still ${level >= max ? 'MAX' : `level ${level}`}`;
  return {
    badge: 'OWNED',
    held,
    line: `${held}. Scrapped for +${SCRAP.duplicate}.`,
  };
}

/** Scrap to take a card from level `l` to `l + 1` (index = the level now;
 *  level 1 comes with the find). 7000 takes a card from 1 to 5. (The first
 *  build, V1, charged 150 / 300 / 500 / 800: 1750 to 5. The economy round,
 *  2026-12-04, made it x4; levels already held are kept.) */
export const LEVEL_COST: readonly number[] = [0, 600, 1200, 2000, 3200];

/** The Scrap for the next level of a card at level `lv`, or null when there
 *  is none to buy (not held, or maxed). */
export function levelCost(id: ArmoryId, lv: number): number | null {
  return lv >= 1 && lv < ARMORY[id].max ? (LEVEL_COST[lv] ?? null) : null;
}

/** What a run's waves pay for: the cleared waves of the map (1 to `waves`,
 *  the map's waves before its ending) and its boss rounds (after `waves`, up
 *  to `last`). Endless waves past the last count for nothing. */
export function scrapTally(history: readonly { wave: number; outcome: string }[], waves: number, last: number): { waves: number; boss: number } {
  let w = 0;
  let b = 0;
  for (const h of history) {
    if (h.outcome !== 'cleared') continue;
    if (h.wave >= 1 && h.wave <= waves) w++;
    else if (h.wave > waves && h.wave <= last) b++;
  }
  return { waves: w, boss: b };
}

/** The Scrap a run earns, line by line. */
export interface ScrapEarned {
  waves: number;
  boss: number;
  clear: number;
  firstClear: number;
  duplicates: number;
  /** Salvage Crews: its share on top of the run's own Scrap (waves, boss
   *  rounds, the clear and a first clear; not a repeat card's, which is
   *  the card's, not the run's). */
  salvage: number;
  total: number;
}

/** `salvageLevel`: the Salvage Crews level the run took (0: none). */
export function scrapFor(t: { waves: number; boss: number }, cleared: boolean, firstClear: boolean, duplicates = 0, salvageLevel = 0): ScrapEarned {
  const e = {
    waves: t.waves * SCRAP.wave,
    boss: t.boss * SCRAP.boss,
    clear: cleared ? SCRAP.clear : 0,
    firstClear: cleared && firstClear ? SCRAP.firstClear : 0,
    duplicates: duplicates * SCRAP.duplicate,
  };
  const share = SALVAGE[Math.max(0, Math.min(ARMORY_MAX, Math.floor(salvageLevel)))] ?? 0;
  const salvage = Math.round((e.waves + e.boss + e.clear + e.firstClear) * share);
  return { ...e, salvage, total: e.waves + e.boss + e.clear + e.firstClear + e.duplicates + salvage };
}

/** Spend `bank` Scrap on levels, a card at a time in `order` (each one as
 *  far as the bank goes before the next). Returns what is left. For the
 *  tools that model a career; in the game the player chooses. */
export function spendScrap(levels: ArmoryLevels, bank: number, order: readonly ArmoryId[]): number {
  for (const id of order) {
    for (;;) {
      const c = levelCost(id, armoryLevel(levels, id));
      if (c === null || bank < c) break;
      bank -= c;
      levels[id] = armoryLevel(levels, id) + 1;
    }
  }
  return bank;
}
