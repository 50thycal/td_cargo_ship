// V3 app shell: menu → (armory) → game → (draft between waves) → result.
// Owns the frame loop, the two side rails, the weapon loadout and the HUD.
// The sim never sees the DOM; this file turns pointer input into `tap()`
// calls and draws whatever the sim holds.

import {
  CARRIER,
  DEFAULT_SPEED,
  LIGHTHOUSE,
  DEV_SPEED_STEPS,
  RULES,
  SPEED_STEPS,
  TAP_RADIUS_PX,
  TRAINING_WAVES,
  WATCH_SPEED_STEPS,
  THREATS,
  VIEW,
  type ThreatKind,
  type PickupKind,
} from '../data/config';
import { CHAPTERS, MAPS, MAP_ORDER, chapterOf, type MapId } from '../data/maps';
import {
  AB,
  ABILITIES,
  ABILITY_MAX,
  ABILITY_ORDER,
  MAX_SLOTS,
  RESUPPLY_TEXT,
  SHORT_NAME,
  abilityName,
  canSwapIn,
  canTake,
  isSpecialCard,
  type AbilityId,
  type CardId,
} from '../data/abilities';
import { ARMORY, ARMORY_MAX, ownedFindText, ARMORY_ORDER, BAY_ORDER, BAYS, CARD_DROPS, SCRAP, armoryLevel, bayItems, levelCost, scrapFor, scrapTally, type ArmoryId, type ArmoryLevels, type BayId, type CardFind, type ScrapEarned } from '../data/armory';
import { REBASE_NOTICE } from '../platform/economy';
import { bonusWonOn, carrierSkinOf, chooseSkin, equipArmory, isUnlocked, levelUp, loadProgress, markSkinsSeen, recordResult, runLoadout, saveProgress, skinNews, unlockNext, type Progress, type RunResult } from '../platform/save';
import { SKINS, SKIN_ORDER, skinProgress, skinUnlockText, skinUnlocked, type SkinId } from '../data/skins';
import { campaignToolsOn, setCampaignTools } from '../platform/campaignTools';
import { recommendOn, recommendReady, setRecommend } from '../platform/recommend';
import { nextMapToPlay, recommendedFor } from '../data/armoryHints';
import {
  applyFreePlay,
  bonusLostAt,
  bonusRule,
  bonusWon,
  canStash,
  stashShipAt,
  stashTarget,
  commandAdvised,
  createGame,
  freeLevelPick,
  held,
  lossLimit,
  raidWarning,
  shipsSunk,
  warping,
  step,
  tracked,
  type FreePlaySetup,
  type Game,
  type Phase,
  type RaiderKind,
} from '../sim/game';
import { Alerts, CALLOUT_LEVELS, CATEGORY, calloutLook, lookFor, newEnemyTitle, saveCalloutLevel, type AlertOpts, type Box, type CalloutIcon, type CalloutKind, type CalloutLevel } from './alerts';
import { TipCard, type TipMark, type TipSpec } from './tips';
import { BotRun, Mimic, PERSONAS, PERSONA_ORDER, YOU, lostByWave, type BotIO } from '../sim/mimic';
import { LOG_GAME, LOG_VERSION, Playback, Recorder, logTelemetry, playControl, playKind, replay, replayTo, type Controller, type PlayLog } from '../sim/playlog';
import { Restorer, printDiff, runPrint, samePrint } from '../sim/resume';
import { canContinue, canSaveRuns, clearRun, loadRun, makeRunSave, saveRun, timeAgo, type RunSave } from '../platform/runSave';
import { CAT_LABEL, GESTURE_HINT, ROSTER, gestureOf, isBoost, isPrototype, newInChapter, type WeaponCategory } from '../data/roster';
import { FOES, FOES_BUILT, RED_FOES, foeDebutTag, newOnTag, foesInChapter, type FoeSetting } from '../data/foes';
import { foeSetting, launchFoe, mapDebut, redShots, tappedRedShot } from '../sim/foes';
import { applyEncounters, applyLab, canSkipWave, focusBank, inTraining } from '../sim/game';
import { campaignSetup, rolledOut } from '../data/rollout';
import { REBUILT_NOTE } from '../data/rebuilt';
import { labDone, labWaves, type LabSetup, type LabStats } from '../sim/lab';
import { LAB_CARDS, LAB_ROUND, cardRev, labCard, mapCardId, type LabCard } from '../data/lab';
import { endingOutcome, eventFor, lastWave } from '../sim/events';
import { EVENTS, EVENT_MAPS, EVENT_WAVE, OUTCOME_NAME, RULE_TEXT, bossIntroCards, bossRound, bossShort, eventName, lastEventWave, waveCount, waveCountParts, waveName, type EventId, type EventOutcome, type IntroCard } from '../data/events';
import {
  addLabEntry,
  roundTitle,
  defaultSetup,
  keepLabLog,
  labRunPlan,
  labDoneButton,
  watchLine,
  labPauseActions,
  labPauseHead,
  labHub,
  labLogs,
  labToolsSheet,
  openLabTools,
  labReport,
  labSetupSheet,
  labVerdictSheet,
  waveStrip,
  newVerdictDraft,
  type VerdictDraft,
  loadLabProgress,
  markLabDone,
  nextCards,
  saveLabProgress,
  type LabRunSetup,
} from './lab';
import { labArmoryEditor, loadLabArmory, mapNotesSheet } from './labArmory';
import { labArmoryIsAuto, labArmoryLevels } from '../data/labArmory';
import { RUN_RATING_AXES, noteContext, type PlayNote } from '../sim/feedback';
import {
  MAX_THUMBS,
  MOMENT_LOOK,
  captureThumb,
  noteForm,
  notesEnabled,
  ratingRows,
  runStops,
  setNotesEnabled,
  stopWhen,
  timeline,
  volleyName,
  volleySummary,
  waveRateRow,
} from './notes';
import { waveScores } from '../data/scorecard';
import { downloadLog, downloadTelemetry, flushUnsent, localLogs, logChannel, storeLog, uploadJournalSoon, type Channel, type UploadState } from '../platform/playlogStore';
import { heldLevels, journalAdd, skipRecord, type SkipRecord } from '../platform/journal';
import { CAMPAIGN_LABEL } from '../data/campaign';
import { reconcile, sidecarDigest, type TelemetrySidecar } from '../sim/telemetry';
import type { MapLabMemory } from './mapLab';
import { COMMANDS, CONVOY, type CommandId, type ConvoySetup } from '../data/convoy';
import { applyConvoy, commandState, convoyCommands, holdable, refusalText } from '../sim/convoy';
import { arcGroups, beatText, encountersFor, liveBeats, pairBeatText, setupVersion, versionLabel, waveFire, waveScale, type EncounterSetup } from '../data/encounters';
import { enemyPair } from '../data/pairs';
import { DEV_ARMORY, DEV_ORDER, DEV_PRESETS, devEnabled, firstPlayedWave, setDevEnabled, loadDevSettings, saveDevSettings, type DevArmory } from './dev';
import { armoryArtSvg, cardArtSvg } from './cardArt';
import { ICON_COLOR, upgradeIcon } from './icons';
import { type StepSlider } from './rail';
import { AudioEngine } from '../audio/engine';
import { CUE_IDS, LOOP_CUES, MUSIC_CUES, type CueId, type LoopCue, type MusicCue } from '../audio/cues';
import { SOUNDS } from '../audio/manifest';
import { activeLoops, battleMusic } from '../audio/state';
import { chromeSvg, MARK_SVG } from './chrome';
import { calm, mapThumb, quietGame, thumbNow } from './thumbs';
import { noteTap } from './cruiser';
import { DRY_LIFE, IMPACT_LIFE, PICKUP_COLORS, RIPPLE_LIFE, carrierSkinPreview, drawFrame, drawStorePress, loadedFill, setCarrierSkin, setReadScale, setStaticLayers, type Ripple } from './render';
import { MendWatch } from './mend';
import { setMendStill } from './mendFx';
import { clearAll, kv } from '../platform/store';
import { resultScene, type SceneKind } from './resultScene';
import { REVEALED_KEY, clearSeen, hasSeen, isRevealed, meet, reveal, seenTypes, type SeenId } from '../platform/seen';
import { mapDebutsFoe } from '../data/mapRules';
import { BETA, BETA_SHARE, CRAZYGAMES, PRIVACY_URL, STORE, VERSION } from '../platform/flavor';
import { bountyHandle, startBountyRun } from '../platform/bounty';
import { askBountyFirst, bankBounty, bountyLabel, bountyStampLine, claimBounty, claimStrip, openBountySheet, type ClaimView } from './bountyUi';
import { waveClearedSub } from './waveStamp';
import { NEW_PLAYER_HELP, PORTAL, mapShown, nextShownMap, portalOpen, shownChapters, shownMaps } from '../platform/portal';
import { setShare, shareOn } from '../platform/betaShare';
import { openFeedback } from './betaFeedback';
import { haptic, hapticForCue, hapticsAvailable, hapticsEnabled, setHapticsEnabled } from '../platform/haptics';
import { earned, gameCenterAvailable, showGameCenter, submitBest, unlock } from '../platform/gamecenter';
import { FREE_CHAPTERS, buyFullGame, chapterComingSoon, chapterOwned, onEntitlementChange, ownsFullGame, purchasesAvailable, restoreFullGame, unlockPrice } from '../platform/unlock';

const DT = 1 / 60;
/** The Armory's Paint tab (carrier skins), beside the bays' blue, green and amber. */
const PAINT_COLOR = '#c4a1ff';
/** Continuing a saved run: the replay's share of each frame (ms), and the
 *  least time "Restoring…" stays up (so it reads as a step, not a flash). */
const RESTORE_SLICE_MS = 12;
const RESTORE_MIN_MS = 450;
/** "Watch it" on the review: seconds before and after the moment. */
const PLAYBACK_BEFORE = 6;
const PLAYBACK_AFTER = 2;
/** A tapped card flashes this long before the next wave starts. */
const PICK_BEAT_MS = 180;
/** Round 11: the moment between a wave ending and its screen. The draft
 *  waits a beat (the player had tapped straight into a card while still
 *  firing at the last threat), and cards ignore taps for a moment after
 *  they appear. Losing gets a slow, dramatic finish before the result. */
/** Round 13: long enough to read the WAVE CLEARED stamp (it was 0.6 s, a
 *  guard against tapping a card by accident; this still covers that). */
const CLEAR_BEAT = 1.4;
const WON_BEAT = 1.2;
const LOST_BEAT = 2.6;
/** A loss finale can be skipped with a tap after this long. */
const LOST_SKIP_AFTER = 0.9;
/** Cards ignore taps for this long after the draft appears. */
const DRAFT_ARM_MS = 350;
/** Round 11: a tough threat shot down freezes the action for a beat (real
 *  seconds; the sim takes the same steps, just a moment later). */
const HIT_STOP = 0.08;
/** Supply Tanker (log v100): how long a finger rests on a weapon drop to
 *  store it (real ms; an ordinary tap is well under 200), and how far (CSS
 *  px) it may slip before the press is a plain tap instead. */
const STORE_HOLD_MS = 450;
const STORE_SLIP_PX = 24;
const BIG_KILL_LABEL: Partial<Record<ThreatKind, string>> = {
  heavy: 'HEAVY DOWN',
  mothership: 'MOTHERSHIP DOWN',
  strafer: 'JET DOWN',
  bomber: 'BOMBER DOWN',
  rocketTruck: 'TRUCK DOWN',
  attackHeli: 'HELI DOWN',
  armored: 'ARMOR DOWN',
  stealthJet: 'STEALTH DOWN',
  stealthBomber: 'STEALTH DOWN',
  spotter: 'SPOTTER DOWN',
  siege: 'BATTERY DOWN',
  tender: 'REPAIR SHIP DOWN',
};
/** Cards deal in over DEAL_MS each, DEAL_STAGGER_MS apart (style.css). */
const DEAL_MS = 340;
const DEAL_STAGGER_MS = 70;
const RAIL_W = 72;
/** The loadout's padding under its last ring (style.css .v3-weapons). */
const WEAPONS_PAD = 6;
/** Margin kept on the landscape side WITHOUT the Dynamic Island (rounded corners only). */
const CORNER_INSET = 16;
/** A phone's short side, in CSS px (the largest iPhone is 440); past it, a
 *  tablet. */
const PHONE_SHORT_SIDE = 500;
/** How far short of the screen a home-screen app's size reading can be and
 *  still be taken for a stale one: an upright status bar (up to 62 px on an
 *  iPhone with a Dynamic Island) and the home bar (21 px). */
const STALE_BAR_MAX = 90;
/** Launched from the home screen (iOS's standalone web app): the page has
 *  the whole screen, with no browser toolbar to come and go. */
const STANDALONE =
  (typeof navigator !== 'undefined' && (navigator as Navigator & { standalone?: boolean }).standalone === true) ||
  (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches);

/** Weapon feedback is about what the player just did (round 14's rule):
 *  shown at once, one card that each new message replaces. */
const WEAPON_NOTE: AlertOpts = { now: true, key: 'weapon', kind: 'weapon' };
/** Weapons whose loaded card says only its name and seconds: how to use it
 *  is obvious (the player, on Supply Run's "Tap the crates you want"). */
const NO_HOW: ReadonlySet<string> = new Set(['supplyRun']);
/** A new enemy's card (the notifications round): its name, nothing more. */
const ENEMY: AlertOpts = { kind: 'enemy' };
/** The dreadnought and the boss rounds. */
const BOSS: AlertOpts = { kind: 'boss' };

/** The first-run how-to tip (drainEvents): how-to, not a new type, so only
 *  on a fresh save's first campaign runs, on the first map. Round 16: the
 *  SHIPS slider and the formation button are gone, and their tips (waves 2
 *  and 3, 'tip:ships' and 'tip:formations') with them. The notifications
 *  round: wave 1's tip is a New player tip across the middle of the field,
 *  a ring on one incoming threat, gone at the player's first shot. */
const BASICS_TIP = { title: 'Tap a threat to shoot it down', sub: 'Hold to keep firing.' };

/** The Call-outs setting, as Settings shows it. */
const CALLOUT_LABEL: Record<CalloutLevel, string> = { all: 'All', essential: 'Essential', off: 'Off' };
const CALLOUT_BLURB: Record<CalloutLevel, string> = {
  all: 'Every notice: new player tips, new enemies, waves and weapons.',
  essential: 'New enemies, the boss, weapons and the last ship. No tips.',
  off: 'None, except the last-ship alarm.',
};

/** What each map's own system is, said once as the map starts (the 20-map
 *  plan: one new idea a map), as a New player tip. */
const MAP_HINT: Partial<Record<MapId, [string, string]>> = {
  kesh: ['The Hook', 'Ships turn north round the cape. Lead your shots round the bend.'],
  behemoth: ['Supertanker', 'One a wave. Eight hits sink it, and it counts as three ships. Get it home.'],
  needle: ['Single file', 'The convoy queues at the gap, single file. Guard the queue.'],
  saltgate: ['Lock gates', 'Ships wait in each chamber while it fills. Guard them.'],
  battery: ['Shore battery', 'Two allied guns fire on their own. A hit knocks one out for a while.'],
  sowers: ['Mines', 'Mines drift across the lane on the current. Clear them before a ship sails in.'],
  rigs: ['Oil rigs', 'Rigs launch from the sea. Bring one down and it stays down.'],
  lantern: ['Night', 'Threats show only as a glow until the beam or your lamp finds them. It stays dark.'],
  dreadnought: ['Dreadnought Pass', 'On waves 3, 6, 9 and 10 a battleship steams through.'],
  coves: ['Attack boats', 'They come out of the coves: watch for the white wakes.'],
  delta: ['The long river', 'One river, three times as long: the ships are under fire every mile of it.'],
  crossing: ['Two-way traffic', 'Outbound east up top, inbound west below. Both edges are a front.'],
  tide: ['The tide', 'The flats lane is open only at high tide. Push ships through while it lasts.'],
  citadel: ['The Citadel', 'Destroy the shield generators, then wear the Citadel down.'],
};

/** Round 4: launchers that aren't targets, named on first sight as a New
 *  enemy (the notifications round: the name only). */
const VECTOR_NAME: Record<RaiderKind, string> = {
  sub: 'Submarine',
  popup: 'Missile truck',
  runner: 'Shore runner',
  parade: 'Missile truck',
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = '',
  text = '',
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function button(text: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

/** Art review round 3 (the player, on the draft card: "for the cards in
 *  general we should have label somewhere that says if this is a auto active
 *  or boost weapon"): the card's kind, a pill in the art window's lower-left
 *  corner (clear of the card's top row: "vs ..." and the badge). A weapon
 *  says its category (data/roster.ts CAT_LABEL: Active, Auto, Boost); an
 *  Armory card says Upgrade. `data-cat` names it for the tests. */
type CardKind = WeaponCategory | 'upgrade';
const CARD_KIND: Record<CardKind, { word: string; tip: string; glyph: string }> = {
  active: {
    word: CAT_LABEL.active,
    tip: 'Active weapon: loads into your gun, every tap fires it',
    glyph: '<circle cx="6" cy="6" r="3.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6 0.5v3M6 8.5v3M0.5 6h3M8.5 6h3" stroke="currentColor" stroke-width="1.4"/>',
  },
  passive: {
    word: CAT_LABEL.passive,
    tip: 'Auto weapon: works on its own while loaded, your gun stays plain',
    glyph: '<path d="M9.8 4.2A4.2 4.2 0 1 0 10 7.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M7.4 3.6h3.2V0.4z" fill="currentColor"/>',
  },
  boost: {
    word: CAT_LABEL.boost,
    tip: 'Boost: powers up everything you fire, never replaces the loaded weapon',
    glyph: '<path d="M1.5 6.5L6 2l4.5 4.5M1.5 10.5L6 6l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  },
  upgrade: {
    word: 'Upgrade',
    tip: 'Armory upgrade: kept for every run once equipped',
    glyph: '<path d="M6 1v10M1 6h10" stroke="currentColor" stroke-width="1.8"/>',
  },
};
function cardKindChip(kind: CardKind): HTMLElement {
  const k = CARD_KIND[kind];
  const chip = el('span', 'v3-card-kind');
  chip.dataset.cat = kind;
  chip.title = k.tip;
  chip.innerHTML = `<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">${k.glyph}</svg>`;
  chip.append(el('b', '', k.word));
  return chip;
}

/** How Armory cards and Scrap come, one short line each, true to the rules
 *  (data/armory.ts CARD_DROPS, cardsFor, SCRAP, scrapFor; platform/save.ts
 *  recordResult). The player (Dec 15): not on each locked card's sheet but
 *  once, in the box behind the Armory's "i" button, split into how to earn
 *  cards and how to earn scrap. A card's first find unlocks its ability; a
 *  repeat only pays Scrap. */
function armoryCardLines(): string[] {
  return [
    `Clear ${CARD_DROPS.minWaves} waves in a run to earn a card.`,
    'Beat the boss rounds to earn one more.',
    'Clear a map for the first time for an extra card.',
    'A new card unlocks its ability.',
  ];
}

function armoryScrapLines(): string[] {
  return [
    `Each wave cleared: ${SCRAP.wave} scrap. Each boss round: ${SCRAP.boss}.`,
    `Clearing a map: ${SCRAP.clear}, and ${SCRAP.firstClear} more the first time.`,
    `A card you already hold: ${SCRAP.duplicate} scrap.`,
    'Spend scrap here to level up your cards.',
  ];
}

function armoryRules(lines: string[]): HTMLElement {
  const list = el('ul', 'v3-armory-rules');
  list.dataset.armoryRules = '1';
  for (const line of lines) list.append(el('li', '', line));
  return list;
}

/** The line under the cards while none is held in the bay (the player,
 *  Dec 14: the rules live behind a tap, not under the row; Dec 15: behind
 *  the head's "i" button). */
function armoryTip(): HTMLElement {
  const tip = el('p', 'v3-hint v3-armory-tip');
  tip.dataset.armoryTip = '1';
  tip.innerHTML = `${chromeSvg('lock', 13)}<span>Tap a locked card to see what it does.</span>`;
  return tip;
}

export class App {
  private progress: Progress = loadProgress();
  /** The chapter the menu is showing (0: pick the furthest one open). */
  private menuChapter = 0;
  private game: Game | null = null;
  /** Every input goes through the recorder, so each run leaves a replayable log. */
  private rec: Recorder | null = null;
  private logState: UploadState | null = null;
  private seedCounter = Date.now() % 100000;

  private canvas = el('canvas', 'v2-canvas');
  private ctx = this.canvas.getContext('2d')!;
  private overlay = el('div', 'v2-overlay');
  private hud = el('div', 'v2-hud');
  private hudMarkup = '';
  private alerts = new Alerts();
  /** New player tips, across the middle of the field (ui/tips.ts). */
  private tips = new TipCard<Game>();
  /** Sound (audio/engine.ts): the sim's cues, the UI's, loops and music. */
  private audio = new AudioEngine();
  /** Raid warnings already sounded (one siren per raid). */
  private raidSounded = new Set<string>();
  /** The sound board's music choice while it is open (undefined: closed). */
  private boardMusic: MusicCue | null | undefined = undefined;
  /** Round 16 (the player: "use up that blank space we have on the left"):
   *  no left rail any more. What it held (the golden bomb, the power-up
   *  timers, the map's convoy command) and Focus's button sit in this dock,
   *  an overlay in the battlefield's lower-left corner, inside the safe
   *  area; the battlefield itself takes the width the rail had. */
  private leftRail = el('div', 'v2-rail v2-rail-left v3-dock');
  /** The dock's column: bomb, timers and command, stacked up from the foot. */
  private dockCol = el('div', 'v3-dock-col');
  private rightRail = el('div', 'v2-rail v2-rail-right');
  /** The map's convoy command (round 15: one big button at the foot of the
   *  left rail, Hold on Sowers' Reach; round 16: the foot of the dock).
   *  Every game type: a map with no command shows nothing there (the ship-flow
   *  slider, the formation button and "CONVOY sails itself" are gone). */
  private commandBox = el('div', 'v3-commands');
  private commandBtns: { id: CommandId; el: HTMLButtonElement; state: HTMLElement; bar: HTMLElement; key: string }[] = [];
  private commandsTaught = new Set<CommandId>();
  /** What a command press did, in words beside the buttons: a refusal's
   *  reason, or what a Hold stopped (round 9: a shake alone said nothing). */
  private commandSays = el('div', 'v3-command-says');
  private commandSaysT = 0;
  private pauseBtn = button('II', 'v2-pause', () => this.togglePause());
  /** Playtest notes: the pause menu's "Add a note" and "Rate last volley"
   *  (round 15: the rail's NOTE / RATE button is gone, in every game type;
   *  see openNote / openRate). */
  /** Quartermaster 3+ (Armory): the golden bomb, in the dock from the
   *  run's start until it is tapped (the Nuke's blast, once a run). */
  private bombBtn = button('', 'v3-gold-bomb', () => this.tapGoldBomb());
  private notesOn = !STORE && notesEnabled();
  /** The result screen's run, kept for its review (and a replay's way back). */
  private review: { g: Game; won: boolean; res: ReturnType<typeof recordResult> | null; best: boolean; log: PlayLog | null; ghosted: boolean; rec: Recorder | null; bounty?: ClaimView } | null = null;
  /** "Watch it": a marked moment playing back, and where it stops. */
  private playback: { pb: Playback; until: number; from: number; stop: number; after?: () => void; lab?: { g: Game; ended: 'done' | 'length' | 'lost' } } | null = null;
  /** Round 14: running power-ups count down here, in the rail, instead of
   *  in a corner of the battlefield (where they sat over roads and trucks). */
  private timers = el('div', 'v2-timers');
  private timersKey = '';
  /** Watch mode: who is playing; tap to take over or hand back. */
  private controlBtn = button('', 'v2-control', () => this.setControl(this.control === 'bot' ? 'you' : 'bot'));
  private speedSlider!: StepSlider;
  /** V3: the weapons you hold, at the bottom of the right rail — nothing to
   *  press (playtest round 2): it shows what can drop and which one is
   *  loaded, draining as its clock runs down. */
  private weaponBar = el('div', 'v3-weapons');
  private weaponChips: HTMLDivElement[] = [];
  /** What each chip shows (rebuilt only when it changes). */
  private weaponKeys: string[] = [];
  /** Re-fits the loadout to the rail whenever the rail or a control above it
   *  changes size (fitWeapons). */
  private railFit = new ResizeObserver(() => this.fitWeapons());

  /** Developer playtest mode (`?dev=1`): presets that shorten a run, all
   *  maps open, faster speeds, and a wave retry on the loss screen. */
  private dev = !STORE && devEnabled();
  /** The Test Lab (docs/design/v3-test-lab.md): what has been tested, the
   *  test running now (its card and setup; its commands are on the pause
   *  menu), and the setup to start the next one with. */
  private labProgress = loadLabProgress();
  /** A real campaign run played with the Campaign tools on (platform/campaignTools.ts): Skip keys on its pause menu, its progress saved. */
  private skips = false;
  private labRun: { card: LabCard; setup: LabRunSetup; watch?: boolean } | null = null;
  /** The verdict sheet's picks so far, for the test it is about. */
  private labDraft: { run: NonNullable<App['labRun']>; draft: VerdictDraft } | null = null;
  private labLast: LabRunSetup | undefined;
  /** The campaign with the Test Lab's tools (log v79): set while a campaign
   *  run is played with them (the Test Lab Armory of this chapter; nothing
   *  of it is banked; a wave skip on the pause menu). */
  private tools: { chapter: number; auto: boolean } | null = null;
  /** The card a ?lab= link opened: only its test reads the link's
   *  ?convoy=, ?enc= and ?plays= (a comparison); every other card starts
   *  from its own setup. */
  private labLink: string | null = null;
  private devSettings = loadDevSettings();
  private speedSteps = this.dev ? DEV_SPEED_STEPS : SPEED_STEPS;
  /** Watch mode: the bot in this run, and who is at the controls. */
  private bot: Mimic | null = null;
  /** A Test Lab Watch run (log v65): the "you" bot plays a map card on
   *  screen; Take over and Let the bot play swap the controls, and while
   *  the bot plays the player's taps on the field do nothing. */
  private labWatch = false;
  /** The speed the bot is watched at (back to it on Let the bot play). */
  private botSpeed = 1;
  /** Dev ghost check in progress on the result screen. */
  private ghostRun: BotRun | null = null;
  private control: Controller = 'you';
  /** The wave whose draft is on screen (a dev stride deals several in a row). */
  private draftWave = -1;
  /** The Armory tab on show: a bay, or the carrier's paint (skins). */
  private armoryBay: BayId | 'paint' = 'gun';
  /** The skin picked on the Paint tab to show (null: the one worn). */
  private paintPick: SkinId | null = null;
  /** The Armory card picked to show its level-up (null: the bay's equipped
   *  card, or its first one held). */
  private armoryPick: ArmoryId | null = null;
  /** The map the Armory's Recommended switch reads for: the one about to be
   *  played (from the briefing) or just played (from the result screen);
   *  null from the menu (the next map to play). */
  private armoryMap: MapId | null = null;
  /** Runs whose Scrap is banked already (a cleared map played on into
   *  endless is recorded again when it ends; its waves pay once). */
  private banked = new WeakSet<Game>();
  /** Free Play: the setup on the menu, and the one the current run uses
   *  (null: a real run). */
  private freeSetup: FreeSetup = loadFreeSetup();
  private free: FreeSetup | null = null;
  /** A card was tapped and its pick is landing (see PICK_BEAT_MS). */
  private picking = false;
  /** The beat in progress between a wave's end and its screen. */
  private beat: { kind: 'clear' | 'won' | 'lost'; t: number; dur: number; focus: { x: number; y: number } } | null = null;
  /** Loss finale camera: zoom about a point (1 = none). */
  private zoom = { z: 1, x: 800, y: 450, pull: 0 };
  private vignette = el('div', 'v2-vignette');
  private stamp = el('div', 'v2-stamp');
  /** A special event's card (as it begins) and its outcome banner (as it
   *  ends): its own centred card, not a corner call-out. */
  private eventCard = el('div', 'v3-event-card');
  private eventCardT = 0;
  /** The boss intro's cards while they play (log v30). */
  private bossIntro: { wave: number; id: EventId; cards: IntroCard[]; shown: number } | null = null;
  /** Seconds of hit-stop left (see HIT_STOP). */
  private hitStop = 0;
  /** One more loss ends the run (see `syncDanger`). */
  private danger = false;
  private dangerEdge = el('div', 'v2-danger');
  /** When the draft appeared (taps on its cards wait DRAFT_ARM_MS). */
  private draftShownAt = 0;
  /** The portal look's first-time lines (no briefing there: each system is
   *  taught as it comes up). The draft's line stays while that draft is
   *  redrawn (a swap, a free level-up); the result's, for that result. */
  private teachDraft: Game | null = null;
  private teachResult: { cards: CardFind[]; lines: string[] } | null = null;
  /** The frozen scene last drawn (see `draw`). */
  private drawnKey = '';
  private botIO: BotIO = {
    tap: (x, y, r) => {
      const res = this.rec!.tap(x, y, r);
      this.ripples.push({ x, y, age: 0, bot: true, dry: res === 'dry' });
      return res;
    },
    pick: (id, replace) => this.rec?.pick(id, replace),
    // No rail control for these any more (round 16); the bots' own sweeps
    // leave them alone outside a lab policy that offers them (sim/mimic.ts).
    flow: (v) => this.rec?.flow(v),
    formation: (id) => this.rec?.formation(id),
    pace: (v) => this.rec?.pace(v),
    goldBomb: () => !!this.rec?.goldBomb(),
    store: (x, y, r) => {
      const ok = !!this.rec?.store(x, y, r);
      if (ok) this.ripples.push({ x, y, age: 0, bot: true, dry: false });
      return ok;
    },
    fireTanker: (id) => !!this.rec?.fireTanker(id),
    press: (x, y, r) => {
      this.rec?.press(x, y, r);
      this.ripples.push({ x, y, age: 0, bot: true, dry: false });
    },
    move: (x, y) => this.rec?.move(x, y),
    release: (x, y, r) => this.rec?.release(x, y, r) ?? null,
  };
  private speed: number = SPEED_STEPS[DEFAULT_SPEED];
  private paused = false;
  /** Portrait while playing: the field would be a sliver, so time stops and a
   *  "turn sideways" notice shows until the phone is rotated back. */
  private portrait = false;
  /** This run has explained the radar tower (see radarHint). */
  private radarShown = false;
  /** This run has said red shots can't be stopped (see redHint). */
  private redShown = false;
  /** The screens around a run draw a quiet game behind them (menus round):
   *  the map the menu points to, or the one being briefed, its convoy
   *  under way and nothing attacking. */
  private backdrop: Game | null = null;
  private backdropId: MapId | null = null;
  private backdropAcc = 0;
  private stillMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  private rotateNote = el('div', 'v2-rotate');
  /** Reads env(safe-area-inset-*) as pixels (notch / Dynamic Island / corners). */
  private safeProbe = el('div', 'v2-safe-probe');
  /** A box the browser itself sizes to the visible viewport (CSS: fixed,
   *  inset 0), read as one more witness of the screen's size beside
   *  innerWidth/innerHeight and visualViewport (log v68, `viewport`). */
  private sizeProbe = el('div', 'v2-size-probe');
  private layoutKey = '';
  /** When the per-frame check last read the safe-area insets, and until when
   *  it reads them every frame (see settle). */
  private insetCheck = 0;
  private settleUntil = 0;
  private acc = 0;
  private last = 0;
  // Test hook (__v3.clock): the frame loop waits for tick() calls, so a browser
  // test steps the game and its call-outs by exact amounts, not by wall time.
  private manualClock = false;
  /** The heal and ammo animations playing (ui/mend.ts, drawn by mendFx.ts). */
  private mends = new MendWatch();
  private lastPhase: Phase | null = null;
  private ripples: Ripple[] = [];
  private shake = 0;
  /** Heavy Shells: the bursts already given their knock. */
  private knocked = new WeakSet<object>();
  private dpr = 1;
  /** Adaptive resolution: the canvas starts sharp and steps its pixel density
   *  down (2 → 1.5 → 1) if frames run slow for a sustained stretch. Playtest
   *  cycle 6 found the frame cost scales with pixel count, not with the game. */
  private pixelCap = 2;
  private frameAvg = 1000 / 60;
  private lastDrop = 0;
  private scale = 1;
  private offX = 0;
  private offY = 0;
  private hold: { x: number; y: number; since: number; next: number; id: number } | null = null;
  /** Supply Tanker (Armory, log v100): a finger down on a weapon drop that
   *  could be stored. Held STORE_HOLD_MS without slipping, it stores the
   *  drop; lifted sooner (or slid off), it is the plain tap it would have
   *  been, at the spot it went down. Only while a drop can be stored: with
   *  no card, or the tankers full, a tap on a drop takes it at once. */
  private storePress: { id: number; x: number; y: number; cx: number; cy: number; since: number } | null = null;
  /** This run has shown the Supply Tanker's how-to. */
  private stashTipped = false;
  /** A finger pressed with a gesture weapon loaded (Charge Lance, Laser
   *  Cutter, Grapnel): its pointer, and where it last told the sim it was. */
  private gesture: { id: number; x: number; y: number } | null = null;
  /** Focus (a boost; Test Lab round 8: "a button you hold on the left side
   *  of the screen with your left thumb"): the button, shown while Focus
   *  runs, its meter (the slow motion banked, and the boost's own clock),
   *  and the pointer holding it. */
  private focusBtn = el('div', 'v3-focus-btn');
  private focusPointer: number | null = null;
  private focusKey = '';

  constructor(private root: HTMLElement) {
    setCarrierSkin(carrierSkinOf(this.progress));
    root.classList.add('v2-root');
    root.classList.toggle('dev', this.dev);
    root.classList.toggle('notes', this.notesOn);
    root.append(this.canvas, this.dangerEdge, this.vignette, this.stamp, this.eventCard, this.alerts.el, this.tips.el, this.leftRail, this.rightRail, this.overlay, this.rotateNote, this.safeProbe, this.sizeProbe);
    // Landscape only: on every screen, not just in a run (menus round).
    const phone = el('div', 'v3-rotate-phone');
    phone.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="20" y="6" width="24" height="52" rx="5" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="32" cy="51" r="2.2" fill="currentColor"/></svg>`;
    this.rotateNote.append(phone, el('strong', '', 'Turn your phone sideways'), el('span', 'v3-rotate-run', 'The game is paused until you do.'), el('span', 'v3-rotate-menu', 'Straitwatch is played in landscape.'));
    this.buildRails();
    this.bindInput();
    this.bindUiSounds();
    // iOS reports the new size late after a rotation, sometimes after the
    // resize event has already fired — so layout is also re-checked every frame
    // (see `frame`) and on every signal that the viewport may have changed.
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => this.settle());
    window.visualViewport?.addEventListener('resize', () => this.resize());
    // A home-screen launch (or a return to one) can settle its size and its
    // safe-area insets a moment after the first paint, with no resize event
    // (see `settle`): measure again once things have had time to land.
    window.addEventListener('load', () => this.settle());
    window.addEventListener('pageshow', () => this.settle());
    // Log v66 (the player, an iPhone held sideways: "I still have to rotate my
    // screen when it initially loads as it is not sized right"): iOS can leave
    // a freshly loaded page measuring the screen as it was a moment ago, and
    // says nothing when that changes. The first touches, a scroll and a focus
    // are all moments it has changed: measure again at each, early on.
    for (const type of ['pointerdown', 'touchstart', 'scroll', 'focus']) window.addEventListener(type, () => this.recheck(), { passive: true, capture: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.settle();
    });
    // Typing in a dialog (a note, a verdict): the phone's keyboard covers
    // most of a landscape screen (the player: "it blocks me … make sure I can
    // see the text box"). While a text box has the focus, the dialog is fitted
    // to what the keyboard leaves visible and shows only the box and its
    // buttons; the rest comes back when the keyboard goes.
    const fit = () => this.fitTyping();
    window.visualViewport?.addEventListener('resize', fit);
    window.visualViewport?.addEventListener('scroll', fit);
    // Round 12 (the player, on the wave rating's note, an iPhone home-screen
    // app: "I can't see the text when I'm typing"): the one-line note boxes
    // (the wave rating's) are typed in the same way as the text areas.
    this.overlay.addEventListener('focusin', (e) => {
      if (typingBox(e.target)) this.enterTyping(e.target);
    });
    this.overlay.addEventListener('focusout', () => {
      // Late enough that a tap on Save lands on the button where it was.
      setTimeout(() => {
        if (!(typingBox(document.activeElement) && this.overlay.contains(document.activeElement))) this.leaveTyping();
      }, 250);
    });
    new ResizeObserver(() => this.resize()).observe(this.root);
    // A 180° flip between the two landscapes keeps the size but moves the island.
    screen.orientation?.addEventListener('change', () => this.resize());
    window.addEventListener('keydown', (e) => {
      const typing = e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement;
      if (e.code === 'Space' && this.game?.phase === 'wave' && !typing && !this.playback) {
        e.preventDefault();
        this.togglePause();
      }
    });
    // The note boxes' own keyboard (not in the store build, which has no
    // text boxes).
    if (!STORE) {
      void import('./keys').then((k) =>
        k.startKeys(this.root, {
          stamp: () => (this.game ? stopWhen(this.game) : null),
          onChange: () => this.fitTyping(),
        }),
      );
    }
    this.settle();
  }

  /** Seal the current run's log and send it wherever this build can. Safe to
   *  call more than once (a cleared map that continues into endless updates
   *  the same log). */
  /** Map & Convoy Lab telemetry (sim/telemetry.ts): recorded for Test Lab
   *  and dev runs, or with `?tel=1` (`?tel=0`: never). Not in the store
   *  build, and not for ordinary campaign play. It stays on this device:
   *  the play log is what is sent, and any log replays to its telemetry. */
  private telWanted(lab: boolean): boolean {
    if (STORE) return false;
    const q = new URLSearchParams(location.search).get('tel');
    return q === '1' || (q !== '0' && (lab || this.dev || this.toolsOn()));
  }

  /** The last run's telemetry, kept until the next run starts. */
  private lastTel: TelemetrySidecar | null = null;

  /** A saved run being put back (docs/design/v3-resume-run.md): its log
   *  replaying a slice a frame under the Restoring overlay. */
  private restoring: { save: RunSave<RunUI>; rest: Restorer; since: number; bar: HTMLElement; count: HTMLElement } | null = null;

  /** The campaign run in play, as far as the journal has it (no run_ended yet). */
  private journalRun: string | null = null;
  /** The briefing is being shown again on the way back from the Armory. */
  private fromArmory = false;
  /** The map whose briefing is showing its one-time "Rebuilt" notice (kept
   *  while the briefing is redrawn, e.g. on equipping a card). */
  private rebuiltShown: MapId | null = null;

  /** Tell the journal (platform/journal.ts) something happened outside a run,
   *  and send it on soon, unless a run is being played (its log carries it). */
  private journal(input: Parameters<typeof journalAdd>[0]): void {
    journalAdd(input);
    if (input.kind !== 'run_started' && input.kind !== 'run_ended') {
      uploadJournalSoon(() => ({ build: __BUILD__, device: this.deviceInfo() }), () => !!this.rec && this.journalRun !== null);
    }
  }

  private endRun(end: 'won' | 'lost' | 'quit'): PlayLog | null {
    if (!this.rec) return null;
    // A campaign run left without a result screen: the journal still closes it.
    if (end === 'quit' && this.journalRun === this.rec.log.id) {
      const g = this.rec.game;
      // Log v102: a run left in its bonus (the boss rounds) after the map's
      // clear keeps the clear: it is banked as a run lost there would be.
      if (g.cleared && !g.endless && bonusRule(g) && !this.banked.has(g) && this.bankRun(g, 'quit')) return this.endRun(end);
      this.journalRun = null;
      this.journal({ kind: 'run_ended', runId: this.rec.log.id, map: g.map.id, result: 'quit', wave: g.wave, cards: [], firstClear: false, scrapEarned: null, scrapAfter: this.progress.scrap, ...skipsOf(this.rec.log) });
    }
    const log = this.rec.finish(end);
    const g = this.rec.game;
    // A bounty run left partway: its waves so far count (docs/BOUNTY.md).
    if (BETA_SHARE && end === 'quit') bankBounty(log.id, g);
    if (g.tel) {
      if (end === 'quit') g.tel.leave(g);
      this.lastTel = g.tel.sidecar(g);
    }
    if (end !== 'won') this.rec = null;
    // A run that has ended can't be continued.
    if (end !== 'quit') clearRun(log.id);
    this.logState = null;
    void Promise.all([storeLog(log), logChannel()]).then(([state, channel]) => {
      this.logState = state;
      this.renderLogStatus(log, channel);
    });
    return log;
  }

  /** Save the run so far without ending it: after each wave, and whenever
   *  the game goes to the background (on iPhone, swiping away to another app
   *  is often the last thing that happens before the page is killed). */
  private saveProgress(): void {
    if (this.rec && this.game && (this.game.phase === 'wave' || this.game.phase === 'draft')) {
      void storeLog(this.rec.snapshot());
      this.keepRun();
    }
  }

  /** Runs already saved early (log ids), this visit: see `saveEarly`. */
  private earlySaved = new Set<string>();

  /** The web build: a run is saved once it has had a few seconds of play,
   *  so a run left in its first wave (the phone locked, the app swiped
   *  away) still reaches the player report even if the send on leaving
   *  never gets out. Later saves come at each wave's end and on leaving. */
  private saveEarly(): void {
    const g = this.game;
    const rec = this.rec;
    if (!g || !rec || rec.game !== g || g.phase !== 'wave' || this.paused || this.playback || this.bot) return;
    if (this.earlySaved.has(rec.log.id) || g.t < 10) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    this.earlySaved.add(rec.log.id);
    void storeLog(rec.snapshot());
  }

  /** The app is going to the background (a call, the home gesture, the
   *  app switcher): pause a wave in progress and save the run so far. */
  background(): void {
    if (this.game?.phase === 'wave' && !this.paused && !this.playback) this.togglePause();
    // Mid-run: keep it to continue later, and seal what there is as a quit
    // (iOS rarely fires pagehide when an app is swiped away, so this may be
    // the last chance). Continued, the same log id carries on and its next
    // save replaces this one.
    if (this.rec && this.game && (this.game.phase === 'wave' || this.game.phase === 'draft') && !this.playback) {
      this.keepRun();
      void storeLog(this.rec.left());
    }
  }

  // -------------------------------------------------------------------------
  // The run in progress (docs/design/v3-resume-run.md): kept at every pause,
  // wave end and trip to the background, continued from the menu.

  /** Can the run in play be kept to continue later? A campaign, Free Play
   *  or Test Lab run mid-wave or in a draft. Not a replay, the dev watch
   *  bot (its own state isn't in the log), or endless (the map's win is
   *  already recorded; leaving endless ends it, as before). */
  private keepable(): boolean {
    const g = this.game;
    const rec = this.rec;
    return !!g && !!rec && rec.game === g && !this.playback && !this.bot && !this.restoring && !g.endless && (g.phase === 'wave' || g.phase === 'draft');
  }

  /** Keep the run in play: its log so far, the step, and a fingerprint of
   *  the game there. False when it can't be kept (see `keepable`), or the
   *  device has no storage. */
  private keepRun(): boolean {
    if (!this.keepable()) return false;
    const g = this.game!;
    const rec = this.rec!;
    // Nothing stays pressed in a kept run (a finger can't be held across
    // leaving): a gesture weapon's press is let go here, as a note does.
    if (g.phase === 'wave') this.dropGesture();
    const save = makeRunSave<RunUI>(rec, {
      kind: this.labRun ? 'lab' : this.free ? 'free' : 'campaign',
      ui: {
        ...(this.free ? { free: structuredClone(this.free) } : {}),
        ...(this.labRun ? { lab: { card: this.labRun.card.id, setup: structuredClone(this.labRun.setup) } } : {}),
        ...(this.tools ? { tools: { ...this.tools } } : {}),
        ...(this.skips ? { skips: true } : {}),
        speed: this.speed,
      },
      title: this.labRun ? this.labRun.card.name : g.map.name,
      build: __BUILD__,
    });
    return !!save && saveRun(save);
  }

  /** The pause menu's Quit: keep the run to finish later (the default), or
   *  abandon it. A run that can't be kept quits as it always has. */
  private confirmQuit(): void {
    if (!this.keepable() || !canSaveRuns()) {
      this.quitRun(false);
      return;
    }
    const keep = button('Save and quit', 'v2-btn primary', () => this.quitRun(true));
    keep.dataset.quitSave = '1';
    const drop = button('Abandon run', 'v2-btn v3-abandon', () => this.quitRun(false));
    drop.dataset.quitAbandon = '1';
    const back = button('Back', 'v2-btn', () => this.showPauseMenu());
    back.dataset.quitBack = '1';
    this.showOverlay('v2-pause-panel v3-quit', [el('h2', '', 'Quit to menu'), el('p', 'v2-sub', 'Save this run and finish it later, or abandon it.'), keep, drop, back]);
  }

  /** Off to the menu. `keep`: the run is saved to continue (its log is
   *  sealed as left, as on a trip to the background, and the same id goes
   *  on when it is continued); otherwise it ends as a quit and is gone. */
  private quitRun(keep: boolean): void {
    this.paused = false;
    this.pauseBtn.textContent = 'II';
    const rec = this.rec;
    if (keep && rec && this.keepRun()) {
      void storeLog(rec.left());
      // Not ended: leaving the field must not seal it again.
      this.rec = null;
    } else {
      if (rec) clearRun(rec.log.id);
      this.endRun('quit');
    }
    this.showMenu();
  }

  /** Starting a new run while one is saved: ask first. True if it asked
   *  (`go` runs once the player chooses Start new). A restart of the run in
   *  play (the lab's Setup → Apply) replaces its save without asking. */
  private askBeforeNew(go: () => void): boolean {
    const saved = loadRun<RunUI>();
    if (!saved) return false;
    if (this.rec && this.rec.log.id === saved.log.id) {
      clearRun();
      return false;
    }
    const cont = button('Continue saved run', 'v2-btn primary', () => this.continueRun(saved));
    cont.dataset.askContinue = '1';
    const fresh = button('Start new', 'v2-btn v3-abandon', () => {
      clearRun();
      go();
    });
    fresh.dataset.askNew = '1';
    const back = button('Back', 'v2-btn', () => (saved.kind === 'lab' && !STORE ? this.showLab() : this.showMenu()));
    this.showOverlay('v2-pause-panel v3-ask-saved', [
      el('h2', '', 'You have a saved run'),
      this.savedLine(saved),
      el('p', 'v2-sub', 'Continue your saved run, or start new (the saved run is lost)?'),
      cont,
      fresh,
      back,
    ]);
    return true;
  }

  /** "Harbor Mouth · wave 6 · 12,400 · 3 min ago". */
  private savedLine(save: RunSave<RunUI>): HTMLElement {
    const line = el('p', 'v3-saved-line');
    const where = save.kind === 'lab' ? 'Test Lab' : save.kind === 'free' ? 'Free Play' : MAPS[save.log.map]?.name ?? '';
    line.append(el('b', '', save.title), el('span', '', [where !== save.title ? where : '', waveName(save.wave), `score ${save.score.toLocaleString()}`, timeAgo(save.savedAt)].filter(Boolean).join(' · ')));
    return line;
  }

  /** The menu's (and the Test Lab hub's) Continue: the saved run's map,
   *  how far it got and when. */
  private continueEntry(save: RunSave<RunUI>): HTMLElement {
    const b = button('', `v3-continue${canContinue(save) ? '' : ' old'}`, () => this.continueRun(save));
    b.dataset.continue = save.kind;
    const pic = el('span', 'v3-continue-pic');
    const img = el('img');
    img.alt = '';
    const url = thumbNow(save.log.map);
    if (url) img.src = url;
    else void mapThumb(save.log.map).then((u) => u && (img.src = u));
    pic.append(img);
    const text = el('span', 'v3-continue-text');
    const kind = save.kind === 'lab' ? 'Test Lab' : save.kind === 'free' ? 'Free Play' : '';
    text.append(el('span', 'v3-eyebrow', kind ? `Continue · ${kind}` : 'Continue'), el('strong', '', save.title), el('small', '', [waveCount(save.wave), `Score ${save.score.toLocaleString()}`, timeAgo(save.savedAt)].filter(Boolean).join(' · ')));
    const go = el('span', 'v3-continue-go');
    go.innerHTML = chromeSvg('play', 16);
    b.append(pic, text, go);
    b.setAttribute('aria-label', `Continue ${save.title}, ${waveName(save.wave)}, saved ${timeAgo(save.savedAt)}`);
    return b;
  }

  /** Continue the saved run: replay its log to the step it was saved at
   *  (headless, a slice a frame, under "Restoring…"), check the game there
   *  is the game that was saved, and open it paused. */
  private continueRun(save: RunSave<RunUI>): void {
    if (!canContinue(save) || (save.kind === 'lab' && !labCard(save.ui.lab?.card ?? ''))) {
      this.showOldRun(save);
      return;
    }
    this.leaveRun();
    this.setBackdrop(save.log.map);
    const mode = save.kind === 'lab' ? 'lab' : save.kind === 'free' ? 'freePlay' : 'campaign';
    // The run's telemetry (a lab run's), rebuilt with it: one sidecar for
    // the whole run, as if it had never stopped.
    const attach = this.telWanted(save.kind === 'lab')
      ? (g: Game) => void logTelemetry(g, save.log, mode, 'human', { touch: navigator.maxTouchPoints > 0, w: window.innerWidth, h: window.innerHeight, landscape: window.innerWidth >= window.innerHeight })
      : undefined;
    let rest: Restorer;
    try {
      rest = new Restorer(save.log, save.step, save.commands, attach);
    } catch (e) {
      console.warn('resume: the saved run could not be set up', e);
      this.showOldRun(save);
      return;
    }
    const track = el('div', 'v3-restore-track');
    const bar = el('i');
    track.append(bar);
    // The wave the replay is on, as the HUD says it (the bar shows how far
    // to the saved one).
    const count = el('span', 'v3-restore-count', waveCount(save.log.firstWave));
    const cancel = button('Cancel', 'v2-btn v3-restore-cancel', () => {
      this.restoring = null;
      this.showMenu();
    });
    this.showOverlay('v3-restore', [el('h2', '', 'Restoring…'), this.savedLine(save), track, count, cancel]);
    this.restoring = { save, rest, since: performance.now(), bar, count };
    requestAnimationFrame(() => this.runRestore());
  }

  /** One frame's slice of the replay; then the check, and the run. */
  private runRestore(): void {
    const r = this.restoring;
    if (!r) return;
    let done = false;
    try {
      // (Tests can hold it part way, to see the screen.)
      if (this.restoreCap === null || r.rest.progress < this.restoreCap) done = r.rest.runFor(RESTORE_SLICE_MS);
    } catch (e) {
      console.warn('resume: the replay failed', e);
      this.restoring = null;
      this.showOldRun(r.save);
      return;
    }
    r.bar.style.width = `${(r.rest.progress * 100).toFixed(1)}%`;
    r.count.textContent = this.waveText(r.rest.game);
    // Long enough to read, however fast the replay.
    if (!done || performance.now() - r.since < RESTORE_MIN_MS) {
      requestAnimationFrame(() => this.runRestore());
      return;
    }
    this.restoring = null;
    const g = r.rest.game;
    const now = runPrint(g);
    if (!samePrint(r.save.print, now)) {
      // A newer build plays the same inputs differently: not the same game.
      console.warn('resume: the replay differs from the saved run', printDiff(r.save.print, now));
      this.showOldRun(r.save);
      return;
    }
    this.resumeRun(r.save, g);
  }

  /** The replayed game becomes the run in play, paused: the pause menu up
   *  mid-wave, the draft in a draft (a test that has run its length: its
   *  verdict). The same log carries on (Recorder.resume). */
  private resumeRun(save: RunSave<RunUI>, g: Game): void {
    const ui = save.ui;
    this.resetFinale();
    this.endLabRun();
    this.free = save.kind === 'free' && ui.free ? structuredClone(ui.free) : null;
    const card = save.kind === 'lab' && ui.lab ? labCard(ui.lab.card) : undefined;
    this.radarShown = false;
    this.redShown = false;
    this.stashTipped = false;
    this.storePress = null;
    this.lastTel = null;
    this.game = g;
    this.rec = Recorder.resume(g, save.log, save.mark, __BUILD__);
    this.startWatch(false, g.seed);
    // A campaign run with the Test Lab's tools goes on with them (the log
    // says so too, tools).
    this.tools = save.kind === 'campaign' && ui.tools && this.rec.log.tools ? { ...ui.tools } : null;
    this.skips = save.kind === 'campaign' && !this.tools && !!ui.skips && !!this.rec.log.skips;
    this.root.classList.toggle('tools-on', !!this.tools);
    if (card && ui.lab) {
      this.labRun = { card, setup: ui.lab.setup };
      this.labLast = ui.lab.setup;
      this.root.classList.add('lab-on');
    }
    if (ui.speed && ui.speed !== this.speed && this.speedSteps.includes(ui.speed)) this.setSpeed(ui.speed);
    this.begin();
    // No beat, no deal: the screen it was on comes straight back.
    this.lastPhase = g.phase;
    this.draftWave = g.wave;
    this.restored = true;
    if (g.phase === 'wave') {
      this.paused = true;
      this.pauseBtn.textContent = '▶';
      this.showPauseMenu();
    } else if (this.labRun && labDone(g)) this.showLabVerdict('length');
    else this.openDraft(g);
    this.restored = false;
  }

  /** Screenshots: hold the restore at this much of the way (null: never). */
  private restoreCap: number | null = null;

  /** Set only while the restored run's first screen is drawn (its pause
   *  menu says so). */
  private restored = false;

  /** A saved run this build can't continue: an older log version, a card
   *  since removed, or a replay that no longer matches. Said in one line;
   *  its map (or card, with its setup) can be started again. The log it
   *  left in the log store stays as it was. */
  private showOldRun(save: RunSave<RunUI>): void {
    this.restoring = null;
    clearRun(save.log.id);
    this.leaveRun();
    const again = button('Start this map again', 'v2-btn primary', () => this.restartSaved(save));
    again.dataset.oldAgain = '1';
    const back = button('Back', 'v2-btn', () => this.showMenu());
    this.showOverlay('v2-pause-panel v3-old-run', [el('h2', '', 'Can\'t continue'), this.savedLine(save), el('p', 'v2-sub', 'This run was from an older version and can\'t be continued.'), again, back]);
  }

  /** The saved run's map from the start: the same card and setup, the same
   *  Free Play setup, or the campaign map. */
  private restartSaved(save: RunSave<RunUI>): void {
    const ui = save.ui;
    if (save.kind === 'lab') {
      const card = ui.lab ? labCard(ui.lab.card) : undefined;
      if (card && ui.lab) this.startLab(card.id, ui.lab.setup);
      else this.showLab();
    } else if (save.kind === 'free' && ui.free) {
      this.play(ui.free.map, ui.free);
    } else if (MAPS[save.log.map]) this.play(save.log.map);
    else this.showMenu();
  }

  /** A run is on screen and not paused (wave or draft): the CrazyGames
   *  build reports gameplay start/stop from this (platform/crazygames.ts). */
  inPlay(): boolean {
    const g = this.game;
    return g !== null && (g.phase === 'wave' || g.phase === 'draft') && !this.paused;
  }

  /** The map and wave on screen, if a run is: the web build's error
   *  reports say where they happened (platform/betaShare.ts). */
  where(): { map?: string; wave?: number } {
    const g = this.game;
    return g ? { map: g.map.id, wave: g.wave } : {};
  }

  start(): void {
    void flushUnsent();
    if (__BETA__ && !__CRAZYGAMES__) setInterval(() => this.saveEarly(), 5_000);
    // Closing the tab mid-run still leaves a log: kept to continue and
    // sealed as left (unfinished), as on a trip to the background, so this
    // doesn't overwrite that record with a plain quit. A run that can't be
    // kept (endless, a replay) ends as a quit.
    window.addEventListener('pagehide', () => {
      if (this.beat) this.finishBeat();
      if (this.game && (this.game.phase === 'wave' || this.game.phase === 'draft')) {
        const rec = this.rec;
        if (rec && this.keepRun()) void storeLog(rec.left());
        else this.endRun('quit');
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.background();
      // Back in the app: anything that didn't get through goes now.
      else void flushUnsent();
    });
    // A purchase or restore (or a refund seen at launch) changes which
    // chapters are open: redraw the menu if it is up.
    onEntitlementChange(() => {
      if (this.overlay.dataset.screen === 'menu') this.showMenu();
    });
    // Test hook for the browser smoke test: read the game, map world → screen.
    (window as unknown as { __v3: unknown }).__v3 = {
      game: () => this.game,
      // The heal and ammo animations playing (kind, on, id, n, age).
      mends: () => this.mends.list.map((m) => ({ kind: m.kind, on: m.on, id: m.id, n: m.n, age: m.age, life: m.life })),
      // Reduced motion for the heal and ammo animations (screenshots).
      mendStill: (on: boolean) => setMendStill(on),
      toClient: (x: number, y: number) => ({ x: this.offX + x * this.scale, y: this.offY + y * this.scale }),
      // The enemy build's checks: bring a new enemy in now (from base 1, or
      // from where it comes on its own).
      foe: (kind: ThreatKind, base = 1) => {
        const g = this.game;
        if (!g) return;
        // The stealth aircraft come through the queue (as in a wave).
        if (kind === 'stealthJet' || kind === 'stealthBomber') g.queue.unshift({ at: g.waveT, kind, base: -1 });
        else launchFoe(g, { at: 0, kind, base }, g.map.bases[base]);
      },
      // Stop the clock with no pause menu over the frame (screenshots).
      freeze: (on: boolean) => {
        this.paused = on;
      },
      control: () => this.control,
      // Paint the map's fixed layers directly (off) or from their cache.
      staticLayers: (on: boolean) => setStaticLayers(on),
      // The call-out stack's rise off the launchers, off or on (the overlap
      // audit reads the corner as it was before log v76 with it off).
      dodge: (on: boolean) => {
        this.dodging = on;
      },
      // Hand the frame loop to the test: on, it runs only as tick(ms) is
      // called (one frame of that many real milliseconds, as a 60 Hz device would
      // see in total), so what a run does no longer depends on the machine's timing.
      clock: (on: boolean) => {
        this.manualClock = on;
        this.last = 0;
      },
      tick: (ms: number) => {
        this.tickFrame((this.last || 0) + ms);
      },
      // Run the sim on by `seconds` at once, no inputs (screenshots of a
      // special event in progress).
      advance: (seconds: number) => {
        const g = this.game;
        for (let i = 0; g && i < seconds / DT && g.phase === 'wave'; i++) step(g, DT);
      },
      // A call-out as the game would make it (e2e and screenshots of each kind).
      notify: (title: string, sub: string, opts?: AlertOpts) => this.alerts.notify(title, sub, opts),
      // The New player tip up now (ui/tips.ts): its id, where its ring is,
      // the game speed it asks for, and how each tip so far went.
      tip: () => ({ id: this.tips.queue.current?.id ?? null, mark: this.tips.queue.mark, scale: this.tips.queue.timeScale, ended: [...this.tips.queue.ended] }),
      // The map behind the screens around a run, and how far it has sailed.
      backdrop: () => (this.backdrop ? { map: this.backdropId, steps: this.backdrop.steps } : null),
      log: () => this.rec?.snapshot() ?? null,
      // The run kept to continue (platform/runSave.ts), and how long this
      // browser takes to rebuild a log at a step, headless (resume timing).
      savedRun: () => loadRun(),
      restoreHold: (at: number | null) => {
        this.restoreCap = at;
      },
      restoreTiming: (log: PlayLog, step: number, commands = log.commands.length) => {
        const t0 = performance.now();
        const r = new Restorer(log, step, commands);
        r.run(Infinity);
        return { ms: performance.now() - t0, steps: r.game.steps, wave: r.game.wave };
      },
      // The Map & Convoy Lab's telemetry of the run in play (or the last one).
      telemetry: () => (this.game?.tel ? this.game.tel.sidecar(this.game) : this.lastTel),
      // Re-run a log here, so a browser test can check a recorded run replays.
      replay: (log: PlayLog) => {
        const g = replay(log);
        return { steps: g.steps, score: g.score, lost: g.lost, wave: g.wave };
      },
      // The same, with telemetry: what a log replays to here, to set beside
      // the sidecar the live run made.
      replayTelemetry: (log: PlayLog) => {
        const g = replay(log, { telemetry: true });
        const sc = g.tel!.sidecar(g);
        return { digest: sidecarDigest(sc), problems: reconcile(sc, g), steps: g.steps, events: sc.events.length };
      },
      telemetryDigest: (sc: TelemetrySidecar) => sidecarDigest(sc),
      // The Map Analytics screen's own numbers, as shown.
      mapLab: () => (this.overlay.querySelector('[data-maplab]') as (HTMLElement & { maplab?: unknown }) | null)?.maplab ?? null,
      // tools/v2/moment.mjs: show a log's game frozen at one step (a flag).
      showMoment: (log: PlayLog, step: number) => this.showMoment(log, step),
      // Sound: the engine's play log and state (e2e checks timing with it).
      audio: {
        log: () => this.audio.log,
        state: () => this.audio.state,
        ready: () => this.audio.ready(),
        settings: () => this.audio.settings,
      },
    };
    this.showMenu();
    // A Test Lab link from the review page: ?lab=<card> opens that test.
    const labLink = !STORE ? new URLSearchParams(location.search).get('lab') : null;
    this.labLink = labLink;
    // ?maplab=1 opens the Map & Convoy Lab's viewer.
    if (!STORE && new URLSearchParams(location.search).get('maplab') === '1') this.showMapLab();
    else if (labLink) {
      if (labCard(labLink)) this.startLab(labLink);
      else this.showLab();
    }
    // The portal look (platform/portal.ts): a first-time player goes straight
    // into wave 1 of the first map, no menu or briefing in between
    // (CrazyGames: new players in gameplay within one click).
    else if (PORTAL && this.firstTime()) this.prepare(MAP_ORDER[0], false);
    requestAnimationFrame((t) => this.frame(t));
  }

  /** Nothing played yet on this device: no map tried, none cleared, no run
   *  saved. */
  private firstTime(): boolean {
    const p = this.progress;
    return !Object.keys(p.best).length && !p.cleared.length && !loadRun<RunUI>();
  }

  // -------------------------------------------------------------------------
  // Rails

  private buildRails(): void {
    // Round 15 (the player: "remove the command and notes buttons on the
    // left in every game type ... the new buttons on the bottom left will
    // replace command options"): no note button in the rail (the pause menu
    // has "Add a note"), and a map's convoy command is one big button at the
    // bottom of the rail (commandBox, laid out there by style.css), which
    // glows when it is the moment for it (commandAdvised).
    // Round 16 (the player: "Drop the slider and all that old stuff"): no
    // ship-flow slider or formation button in any game type. The ships sail
    // the run's schedule and formation (the campaign's DEFAULT_FLOW in
    // Pairs; a lab map's own convoy), and the big button is the one convoy
    // control, where the map has a command.
    // Round 16, full width: the left rail is gone; its pieces and Focus's
    // button sit in the dock over the battlefield's lower-left corner.
    this.dockCol.append(
      this.bombBtn,
      this.timers,
      this.commandBox,
    );
    this.leftRail.append(this.dockCol, this.focusBtn);
    this.bombBtn.innerHTML = GOLD_BOMB_SVG + '<b>BOMB</b>';
    this.bombBtn.dataset.goldBomb = '1';
    this.bombBtn.setAttribute('aria-label', 'Golden bomb: destroy everything attacking, once a run');
    this.bombBtn.hidden = true;

    this.speedSlider = this.buildSpeedSlider();
    // V3: the speed slider shrinks to one button that steps through the
    // speeds, leaving the bottom of the rail to the weapon loadout.
    for (let i = 0; i < MAX_SLOTS; i++) {
      const c = el('div', 'v3-weapon empty') as HTMLDivElement;
      c.dataset.slot = String(i);
      this.weaponChips.push(c);
      this.weaponKeys.push('');
    }
    this.weaponBar.append(...this.weaponChips);
    this.rightRail.append(this.hud, this.pauseBtn, this.controlBtn, this.speedSlider.el, this.weaponBar);
    for (const e of [this.rightRail, this.hud, this.pauseBtn, this.controlBtn, this.speedSlider.el]) this.railFit.observe(e);
  }

  /** The loadout's three rings take the room left under the rail's controls,
   *  at most their own size (58 px; 50 on a short phone: style.css). The
   *  player, 2026-12-12, on CrazyGames in a phone held sideways: "the third
   *  upgrade looks to be cut off". Their frame leaves the game ~340 px of
   *  height, and the rail's controls and three full rings need ~375. On a
   *  short screen the rings shrink (and sit closer) instead, so all three
   *  show; below ~42 px they drop their names (style.css .tight). The rings
   *  take no touches, so a smaller ring costs nothing to play. */
  private fitWeapons(): void {
    const rail = this.rightRail;
    const box = rail.getBoundingClientRect();
    if (box.height < 1) return;
    const cs = getComputedStyle(rail);
    const gap = parseFloat(cs.rowGap) || 0;
    let top = box.top + (parseFloat(cs.paddingTop) || 0);
    for (const c of rail.children) {
      if (c === this.weaponBar) continue;
      const b = c.getBoundingClientRect();
      if (b.height > 0) top = Math.max(top, b.bottom + gap);
    }
    const room = box.bottom - (parseFloat(cs.paddingBottom) || 0) - top - WEAPONS_PAD;
    let ringGap = 12;
    let size = (room - 2 * ringGap) / 3;
    if (size < 46) {
      ringGap = 6;
      size = (room - 2 * ringGap) / 3;
    }
    const fit = Math.max(28, Math.floor(size));
    rail.style.setProperty('--weapon-fit', `${fit}px`);
    rail.style.setProperty('--weapon-gap', `${ringGap}px`);
    rail.classList.toggle('tight', fit < 42);
  }

  private buildSpeedSlider(): StepSlider {
    return speedButton(this.speedSteps, DEFAULT_SPEED, (s) => {
      this.speed = this.speedSteps[s];
      this.rec?.speed(this.speed);
      if (this.bot && this.control === 'bot') {
        this.botSpeed = this.speed;
        if (!this.labWatch) {
          this.devSettings.watchSpeed = this.speed;
          saveDevSettings(this.devSettings);
        }
      }
    });
  }

  // -------------------------------------------------------------------------
  // Weapon loadout

  /** Per frame: each chip's weapon and level, and the loaded one's clock.
   *  Empty (a dashed circle), held (dim: it can drop), loaded (lit, the
   *  colour draining with the seconds left). */
  private renderWeapons(g: Game): void {
    for (let i = 0; i < MAX_SLOTS; i++) {
      const c = this.weaponChips[i];
      const id = g.slots[i];
      const lv = id ? (g.levels[id] ?? 0) : 0;
      const key = id ? `${id}:${lv}` : '';
      if (key !== this.weaponKeys[i]) {
        this.weaponKeys[i] = key;
        c.className = 'v3-weapon';
        c.replaceChildren();
        c.dataset.ability = id ?? '';
        if (id) {
          c.style.setProperty('--card-color', ICON_COLOR[id]);
          const short = SHORT_NAME[id][lv >= ABILITY_MAX ? 1 : 0];
          c.append(
            el('span', 'v3-weapon-fill'),
            upgradeIcon(id, 22),
            // Nine letters and more ran past a phone's 50 px ring (round 6).
            el('span', short.length >= 9 ? 'v3-weapon-name long' : 'v3-weapon-name', short),
            el('span', 'v3-weapon-lv', lv >= ABILITY_MAX ? 'MAX' : `LV ${lv}`),
            el('span', 'v3-weapon-tag'),
          );
          c.title = `${abilityName(id, lv)}: drops as a pickup`;
        } else {
          c.style.removeProperty('--card-color');
          c.title = 'Empty weapon slot';
        }
      }
      // Loaded: the weapon in either hand (Dual Wield), or the boost running.
      const w = id && g.phase === 'wave' ? (held(g, id) ?? (g.boost?.id === id ? g.boost : null)) : null;
      const state = !id ? 'empty' : w ? 'loaded' : 'held';
      for (const k of ['empty', 'held', 'loaded']) c.classList.toggle(k, k === state);
      c.classList.toggle('boost', !!id && isBoost(id));
      if (id) {
        c.style.setProperty('--left', w ? loadedFill(g, w).toFixed(3) : '0');
        const tag = c.querySelector<HTMLElement>('.v3-weapon-tag')!;
        const gesture = w && g.weapon === w ? gestureOf(w.id) : undefined;
        const secs = w ? `${Math.ceil(w.t)}s` : '';
        const text = !w ? '' : gesture ? `${GESTURE_HINT[gesture].split(':')[0]} ${secs}` : id === 'focus' && g.boost?.id === 'focus' ? `HOLD ${secs}` : secs;
        if (tag.textContent !== text) tag.textContent = text;
      }
    }
  }

  /** Settings → Developer mode. Only ever flipped from the menu, so no run is
   *  in progress; the speed rail is rebuilt for the dev (or normal) steps. */
  private setDev(on: boolean): void {
    setDevEnabled(on);
    this.dev = on;
    this.root.classList.toggle('dev', on);
    this.useSpeedSteps(on ? DEV_SPEED_STEPS : SPEED_STEPS);
  }

  /** Swap the speed rail's steps (normal, dev, or watch), back at 1×. */
  private useSpeedSteps(steps: readonly number[]): void {
    if (steps === this.speedSteps) return;
    this.speedSteps = steps;
    this.speed = steps[DEFAULT_SPEED];
    const slider = this.buildSpeedSlider();
    this.railFit.unobserve(this.speedSlider.el);
    this.speedSlider.el.replaceWith(slider.el);
    this.speedSlider = slider;
    this.railFit.observe(slider.el);
  }

  private togglePause(): void {
    if (this.playback) {
      this.endPlayback();
      return;
    }
    if (!this.game || this.game.phase !== 'wave') return;
    this.paused = !this.paused;
    // Nothing stays held through a pause (Test Lab round 8: Focus's slow
    // motion came back on Resume with no finger down).
    if (this.paused) this.releaseFocus();
    this.pauseBtn.textContent = this.paused ? '▶' : 'II';
    if (this.paused) this.showPauseMenu();
    else this.hideOverlay();
  }

  private showPauseMenu(): void {
    const g = this.game;
    // A pause is a save point: the run can be continued from here.
    this.keepRun();
    const extra: HTMLElement[] = [];
    // A test (pause-menu round): its commands, where the bar along the
    // bottom of the field had them; its Note is the menu's note.
    const run = this.labRun;
    const lab = run && g?.lab ? g.lab : null;
    if (run && lab) {
      extra.push(
        ...labPauseActions(
          run.card,
          {
            // Bring one is an input at this step: the game goes on at once,
            // so the player sees it come.
            bring: () => {
              this.rec?.bring();
              this.togglePause();
            },
            note: () => this.openNote('pause'),
            setup: () => this.openLabSetup(),
            done: () => this.showLabVerdict('done'),
            markDone: () => this.markLabDone(),
          },
          lab.waves,
          labWaves(lab),
        ),
        ...this.labJumps(g!),
        ...this.watchActions(),
      );
    } else if (this.notesOn && this.rec && g) {
      extra.push(button('📝 Add a note', 'v2-btn v3-pause-note', () => this.openNote('pause')));
    }
    if (this.notesOn && this.rec && g) {
      const last = this.rec.watch.latest();
      if (last) {
        const b = button(`★ Rate last volley: ${volleyName(last.volley)}${last.volley.rating ? ' ✓' : ''}`, 'v2-btn v3-pause-rate', () => this.openRate('pause'));
        extra.push(b);
      }
    }
    // The web beta: a plain feedback box (docs/WEB_BETA.md).
    if (BETA_SHARE) extra.push(button('Send feedback', 'v2-btn v3-beta-feedback', () => openFeedback(this.root, { where: 'pause', map: g?.map.id, wave: g?.wave, runId: this.rec?.log.id })));
    // The campaign with the Test Lab's tools (log v79): its keys, and what
    // the run is played with.
    const tools = (this.tools || this.skips) && g && !run ? this.toolsActions(g) : [];
    // The encounter script is a tester's view: not in a plain campaign run
    // of a rolled-out map, where nothing of the script is told ahead.
    const script = g && (run || this.dev || this.tools) ? this.encounterScript(g) : null;
    // Art round 4 (the player: "in the pause menu also let players access
    // settings that are available like a volume"): Sound, Volume, Music
    // (and Haptics where the phone has them), without leaving the run.
    const settings = button('', 'v2-btn v3-pause-settings-btn', () => this.showPauseSettings());
    settings.innerHTML = `${chromeSvg('sound', 16)}<span>Settings</span>`;
    settings.dataset.pauseSettings = '1';
    const buttons = [
      button('Resume', 'v2-btn primary', () => this.togglePause()),
      ...extra,
      ...tools,
      settings,
      button('Quit to menu', 'v2-btn', () => this.confirmQuit()),
    ];
    // With the encounter script below, or a test's commands, the buttons sit
    // in a row, so the script has the room (a landscape phone is 390 px tall).
    const row = el('div', 'v3-pause-row');
    if (script || lab || tools.length) row.append(...buttons);
    const head = run && lab && g ? labPauseHead(run.card, this.labStats(g), lab.waves, labWaves(lab), { plays: lab.setup.plays, wave: g.wave }) : el('h2', '', 'Paused');
    // Just continued from a save: say so, and where it stands.
    const back = this.restored && g ? [el('p', 'v3-restored', `Run restored · ${this.waveText(g)} · score ${g.score.toLocaleString()}`)] : [];
    this.showOverlay('v2-pause-panel', [head, ...back, ...(this.tools || this.skips ? [this.toolsLine()] : []), ...(script || lab || tools.length ? [row, ...(script ? [script] : [])] : buttons)]);
    if (lab) this.overlay.querySelector('.v2-pause-panel')?.classList.add('v3-lab-pause');
    if (this.tools || this.skips) this.overlay.querySelector('.v2-pause-panel')?.classList.add('v3-tools-pause');
  }

  /** The pause menu's Settings: the sound settings (Settings → Audio's own
   *  rows) and Haptics, changed mid-run; Back returns to the pause menu,
   *  the run still paused. */
  private showPauseSettings(): void {
    if (!this.game || !this.paused) return;
    const redraw = () => this.showPauseSettings();
    const rows = this.soundRows(redraw);
    if (hapticsAvailable()) rows.push(this.switchRow('haptics', 'Haptics', 'A tap on kills, a thud when a ship is lost, a buzz for a cleared map.', hapticsEnabled(), (on) => setHapticsEnabled(on), redraw));
    const back = button('Back', 'v2-btn primary', () => this.showPauseMenu());
    back.dataset.pauseSettingsBack = '1';
    this.showOverlay('v2-pause-panel v3-pause-settings', [el('h2', '', 'Settings'), this.setCard('Sound', rows), back]);
  }

  /** One line on the pause menu of a campaign run with the Test Lab's tools:
   *  which Armory it plays and that nothing is banked. */
  private toolsLine(): HTMLElement {
    if (!this.tools) {
      const own = el('p', 'v2-sub v3-tools-line', 'Campaign tools · your own progress is saved · a skipped wave or map pays nothing');
      own.dataset.toolsLine = 'campaign';
      return own;
    }
    const t = this.tools;
    const line = el('p', 'v2-sub v3-tools-line', `Lab tools · Test Lab Armory, chapter ${t.chapter} (${t.auto ? 'auto' : 'set by you'}) · nothing is banked`);
    line.dataset.toolsLine = '1';
    return line;
  }

  /** The campaign's two skips (log v79, the player: "a level skip so it just
   *  skips onto the next one and goes directly to the draft screen"): Skip
   *  wave ends the wave in play unplayed and opens the draft after it; Skip
   *  map leaves this map (not a win or a loss, nothing banked) for the next
   *  map in the campaign order. Both are 44 px keys, on the pause menu of a
   *  run with the tools only. */
  private toolsActions(g: Game): HTMLElement[] {
    const wave = button('Skip wave', 'v2-btn v3-tools-act v3-tools-skip', () => this.skipWaveNow());
    wave.dataset.toolsSkipWave = '1';
    const can = canSkipWave(g);
    wave.disabled = !can;
    wave.setAttribute('aria-label', can ? `Skip wave ${g.wave}: go straight to the weapon draft, the wave unplayed` : 'A boss round or the last wave can\'t be skipped');
    const next = MAP_ORDER[MAP_ORDER.indexOf(g.map.id) + 1];
    const out: HTMLElement[] = [wave];
    if (next) {
      const map = button('Skip map', 'v2-btn v3-tools-act v3-tools-skipmap', () => this.skipMapNow(next));
      map.dataset.toolsSkipMap = next;
      map.setAttribute('aria-label', `Skip this map and start ${MAPS[next].name}`);
      out.push(map);
    }
    return out;
  }

  /** Skip the wave in play: no beat, the draft at once. The log keeps the
   *  skip ('w' and `tools.skipped`); the wave has no record, score or Armory
   *  payout, so it counts as neither played nor won nor lost. */
  private skipWaveNow(): void {
    const g = this.game;
    const rec = this.rec;
    if (!g || !rec || !(this.tools || this.skips) || !canSkipWave(g)) return;
    this.paused = false;
    this.pauseBtn.textContent = 'II';
    this.hold = null;
    this.dropGesture();
    this.alerts.clear();
    this.tips.queue.clear();
    this.hideOverlay();
    this.skipJump = true;
    if (!rec.skipWave()) this.skipJump = false;
  }

  /** The next frame's draft comes straight up (no clear beat): a wave was
   *  skipped. */
  private skipJump = false;

  /** Skip this map: its run is left (sealed as a quit, marked `mapSkipped`,
   *  no result, nothing banked) and the next map starts. */
  private skipMapNow(next: MapId): void {
    const rec = this.rec;
    if (!rec || !(this.tools || this.skips)) return;
    if (rec.log.tools) rec.log.tools.mapSkipped = true;
    // The Campaign tools: the skipped map is neither cleared nor paid, but
    // the next one opens so the campaign can go on.
    if (rec.log.skips) {
      rec.log.skips.mapSkipped = true;
      unlockNext(this.progress, rec.game.map.id);
    }
    clearRun(rec.log.id);
    this.paused = false;
    this.pauseBtn.textContent = 'II';
    this.endRun('quit');
    this.play(next);
  }

  /** Round 11, the developer's view of the run's authored encounters (the
   *  player: "tell me what the script is essentially ... maybe when u
   *  pause"): on a run with the encounter layer on, the pause screen shows
   *  this wave's encounters (name, role, premise, every beat, and the
   *  designer's decision and test) and the map's arc in one line,
   *  this wave marked. Nothing in it is shown during play. */
  private encounterScript(g: Game): HTMLElement | null {
    if (!g.enc) return null;
    const only = g.enc.setup.only;
    // Round 12: the run's own version of the map's encounters.
    const version = setupVersion(g.enc.setup);
    const list = encountersFor(g.map.id, g.wave, version, g.enc.setup.rev).filter((e) => !only || only.includes(e.id)).map((e) => liveBeats(e, g.logV));
    const box = el('section', 'v3-enc-script');
    box.dataset.encScript = list.map((e) => e.id).join(' ');
    box.dataset.encVersion = version;
    box.append(el('h3', '', `Encounter script · ${versionLabel(g.map.id, version)} · wave ${g.wave}`));
    const evId = EVENT_MAPS[g.map.id];
    const bossTo = lastEventWave();
    if (!list.length) {
      const boss = !!g.event && !g.event.bonus && g.event.runs > 1;
      box.append(el('p', 'v3-enc-none', boss ? `${bossRound(g.event!.run, g.event!.runs)}: ${eventName(g.event!.id, g.map.id, g.enc.setup.rev)}, the map's own event (no authored encounter).` : g.event?.bonus ? `Bonus wave: ${EVENTS[g.event.id].name} (no authored encounter).` : quietText(waveScale(g.map.id, version, g.wave))));
    }
    for (const e of list) {
      const card = el('div', 'v3-enc-card');
      card.dataset.enc = e.id;
      const title = el('p', 'v3-enc-title');
      title.append(el('b', '', e.name), el('i', '', e.role), el('small', '', `waves ${e.waves[0]}–${e.waves[e.waves.length - 1]}`));
      const beats = el('ol', 'v3-enc-beats');
      // An enemy pair (v3) first, in its order with the beats by time.
      const lines = [
        ...(e.pairs ?? []).map((p) => ({ at: p.at + (p.plus ?? 0) / 100, text: pairBeatText(p, enemyPair(p.pair)?.name ?? p.pair) })),
        ...e.beats.map((b) => ({ at: b.at + (b.plus ?? 0) / 100, text: beatText(b) })),
      ].sort((a, b) => a.at - b.at);
      for (const l of lines) beats.append(el('li', '', l.text));
      const dl = el('dl', 'v3-enc-notes');
      // Round 8 (the player: "we really should not nudge the player with
      // these kits. They should just figure that out alone through play
      // testing"): the encounter's `counters` (how the designer would
      // answer it, at times by kind of weapon) stays a design note in
      // data/encounters.ts and the map cards, never on screen.
      for (const [k, v] of [['Decision', e.decision], ['Works if', e.succeeds]] as const) dl.append(el('dt', '', k), el('dd', '', v));
      card.append(title, el('p', 'v3-enc-premise', e.premise), beats, dl);
      box.append(card);
    }
    // Round 12's fixes: a map's own extra fire, the same in every version.
    const more = waveFire(g.map.id, g.wave, g.enc.setup.rev);
    if (more) box.append(el('p', 'v3-enc-none', `Every version of this map: this wave sends ${Math.round(more * 100)}% more of its own drones and missiles.`));
    const arcLine = el('p', 'v3-enc-arc');
    arcLine.append(el('b', '', 'Arc'));
    for (const a of arcGroups(g.map.id, EVENT_WAVE, evId ? bossTo : 0, evId ? eventName(evId, g.map.id, g.enc.setup.rev) : null, version)) {
      const now = g.wave >= a.from && g.wave <= a.to;
      const chip = el('span', now ? 'now' : '', `${a.from === a.to ? a.from : `${a.from}–${a.to}`} ${a.name}`);
      if (now) chip.dataset.now = '1';
      arcLine.append(chip);
    }
    box.append(arcLine);
    return box;
  }

  // -------------------------------------------------------------------------
  // Playtest notes and volley ratings

  /** The map's part of the canvas, in canvas pixels (for a thumbnail). */
  private thumb(log: { notes?: PlayNote[] } | null): string | undefined {
    if ((log?.notes ?? []).filter((n) => n.thumb).length >= MAX_THUMBS) return undefined;
    const d = this.dpr;
    return captureThumb(this.canvas, { x: this.offX * d, y: this.offY * d, w: VIEW.width * this.scale * d, h: VIEW.height * this.scale * d });
  }

  /** Pause on this step and say something. The note lands in the log with
   *  the step, the game as it stands and a thumbnail, and the run is saved
   *  at once so it reaches Claude even if the game is closed straight after. */
  private openNote(from: 'pause'): void {
    const g = this.game;
    const rec = this.rec;
    if (!g || !rec || g.phase !== 'wave') return;
    this.paused = true;
    this.hold = null;
    this.dropGesture();
    const thumb = this.thumb(rec.log);
    const form = noteForm();
    const done = () => (from === 'pause' ? this.showPauseMenu() : this.resumeFromDialog());
    this.showOverlay('v3-note', [
      el('h2', '', '📝 Note'),
      el('p', 'v2-sub', `${stopWhen(g)}. The game is paused here; Claude gets this moment with your note.`),
      form.el,
      this.dialogButtons('Save note', () => {
        if (form.empty()) return;
        rec.note({ where: 'pause', ...form.value(), ...(thumb ? { thumb } : {}) });
        this.saveProgress();
        done();
        this.showBanner('NOTE SAVED', `${stopWhen(g)}. It's in the log.`, { now: true, kind: 'status', icon: 'note' });
      }, done),
    ]);
  }

  /** Rate the volley that just ended: difficulty, fun and intensity, 1–5,
   *  and a note if there's more to say. */
  private openRate(from: 'rail' | 'pause'): void {
    const g = this.game;
    const rec = this.rec;
    const last = rec?.watch.latest();
    if (!g || !rec || !last || g.phase !== 'wave') return;
    if (from === 'rail' && this.paused) return;
    this.paused = true;
    this.hold = null;
    this.dropGesture();
    const thumb = this.thumb(rec.log);
    const rows = ratingRows(last.volley.rating);
    const form = noteForm({ placeholder: 'Anything to add? (optional)' });
    const done = () => (from === 'pause' ? this.showPauseMenu() : this.resumeFromDialog());
    this.showOverlay('v3-note v3-rate', [
      el('h2', '', `★ ${volleyName(last.volley)} · wave ${last.volley.wave}`),
      el('p', 'v2-sub', volleySummary(last.volley)),
      rows.el,
      form.el,
      this.dialogButtons('Save', () => {
        if (!rows.any() && form.empty()) return;
        if (rows.any()) rec.rateVolley(last.index, rows.value());
        if (!form.empty()) rec.note({ where: 'volley', volley: last.index, ...form.value(), ...(thumb ? { thumb } : {}) });
        this.saveProgress();
        done();
        this.showBanner('VOLLEY RATED', 'Thanks: it is in the log.', { now: true, kind: 'status', icon: 'star' });
      }, done),
    ]);
  }

  private dialogButtons(save: string, onSave: () => void, onCancel: () => void, cancel = 'Cancel'): HTMLElement {
    const row = el('div', 'v2-btn-row');
    row.append(button(save, 'v2-btn primary v3-note-save', onSave), button(cancel, 'v2-btn', onCancel));
    return row;
  }

  private resumeFromDialog(): void {
    this.paused = false;
    this.pauseBtn.textContent = 'II';
    this.hideOverlay();
  }

  /** A note from the menu, about the game in general: a log of its own. */
  private openMenuNote(): void {
    const form = noteForm({ placeholder: 'A thought about the game (the 🎤 key dictates)' });
    this.showOverlay('v3-note', [
      el('h2', '', '📝 Note'),
      el('p', 'v2-sub', 'Not about one run? Say it here: it goes to Claude with the build it was made on.'),
      form.el,
      this.dialogButtons('Save note', () => {
        if (form.empty()) return;
        const now = new Date().toISOString();
        const log: PlayLog = {
          v: LOG_VERSION,
          game: LOG_GAME,
          id: `v3-note-${now.replace(/[^0-9]/g, '').slice(0, 14)}`,
          armory: {},
          build: __BUILD__,
          startedAt: now,
          map: MAP_ORDER[0],
          seed: 0,
          firstWave: 1,
          device: this.deviceInfo(),
          commands: [],
          notesOnly: true,
          notes: [{ step: 0, at: now, where: 'menu', ...form.value() }],
        };
        void storeLog(log);
        this.showMenu();
      }, () => this.showMenu()),
    ]);
  }

  // -------------------------------------------------------------------------
  // Input

  private bindInput(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.beat?.kind === 'lost' && (performance.now() - this.beat.t) / 1000 > LOST_SKIP_AFTER) {
        this.finishBeat();
        return;
      }
      const w = this.toWorld(e.clientX, e.clientY);
      if (!w || !this.game || this.paused) return;
      // Watch mode: a touch on the battlefield takes the controls (and
      // counts as your first tap). A Test Lab Watch run takes them only
      // from its Take over button: a touch on the field does nothing.
      if (this.bot && this.control === 'bot' && this.game.phase === 'wave') {
        if (this.labWatch) return;
        this.setControl('you');
      }
      // Supply Tanker (log v100): a tap on a tanker's gold crate fires its
      // drop (a threat nearer the finger still takes the tap); a finger down
      // on a weapon drop that can be stored waits to see if it is held.
      if (this.game.phase === 'wave' && this.rec) {
        const tk = stashShipAt(this.game, w.x, w.y);
        if (tk && this.rec.fireTanker(tk.id)) {
          this.playCues(this.game);
          return;
        }
        if (!this.storePress && stashTarget(this.game, w.x, w.y, TAP_RADIUS_PX / this.scale)) {
          this.storePress = { id: e.pointerId, x: w.x, y: w.y, cx: e.clientX, cy: e.clientY, since: performance.now() };
          return;
        }
      }
      // Focus slows time only from its own button (Test Lab round 8): a
      // touch on the water is always a shot.
      // A gesture weapon (the weapons plan): the finger is a press, not a
      // tap, and holding charges, swipes or drags instead of repeating.
      // A second finger while one is pressed is a plain tap (two thumbs: one
      // charges the Lance, the other keeps shooting).
      if (this.game.phase === 'wave' && gestureOf(this.game.weapon?.id) && this.rec && !this.gesture) {
        this.gesture = { id: e.pointerId, x: w.x, y: w.y };
        this.rec.press(w.x, w.y, TAP_RADIUS_PX / this.scale);
        this.playCues(this.game);
        return;
      }
      this.fire(w.x, w.y);
      // Everyone can hold to keep firing (round 4); the first repeat waits a
      // beat so an ordinary tap never fires twice.
      const first = Math.max(0.35, this.game.stats.holdRepeat);
      this.hold = { ...w, since: performance.now(), next: this.game.t + first, id: e.pointerId };
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.gesture && this.gesture.id === e.pointerId) {
        const w = this.toWorld(e.clientX, e.clientY);
        // A move every 6 px is plenty for a swipe or a swing (and keeps the
        // play log small).
        if (w && Math.hypot(w.x - this.gesture.x, w.y - this.gesture.y) >= 6) {
          this.gesture.x = w.x;
          this.gesture.y = w.y;
          this.rec?.move(w.x, w.y);
          if (this.game) this.playCues(this.game);
        }
        return;
      }
      // A finger that slides off a drop it was holding: the plain tap it
      // went down as, and then hold-to-fire as usual.
      const sp = this.storePress;
      if (sp && sp.id === e.pointerId) {
        if (Math.hypot(e.clientX - sp.cx, e.clientY - sp.cy) <= STORE_SLIP_PX) return;
        this.storePress = null;
        this.fire(sp.x, sp.y);
        if (this.game) this.hold = { x: sp.x, y: sp.y, since: performance.now(), next: this.game.t + Math.max(0.35, this.game.stats.holdRepeat), id: e.pointerId };
      }
      if (!this.hold || this.hold.id !== e.pointerId) return;
      const w = this.toWorld(e.clientX, e.clientY);
      if (w) Object.assign(this.hold, w);
    });
    const lift = (e: PointerEvent) => {
      if (this.gesture && this.gesture.id === e.pointerId) {
        const w = this.toWorld(e.clientX, e.clientY) ?? this.gesture;
        this.gesture = null;
        const res = this.rec?.release(w.x, w.y, TAP_RADIUS_PX / this.scale);
        if (this.game) this.playCues(this.game);
        if (res === 'empty') this.ripples.push({ x: w.x, y: w.y, age: 0 });
        if (res === 'dry') this.ripples.push({ x: w.x, y: w.y, age: 0, dry: true, label: 'RELOADING' });
      }
      // Lifted before it was held long enough: the plain tap (it takes the
      // drop, as it always did).
      const sp = this.storePress;
      if (sp && sp.id === e.pointerId) {
        this.storePress = null;
        if (e.type === 'pointerup') this.fire(sp.x, sp.y);
      }
      if (this.hold?.id === e.pointerId) this.hold = null;
    };
    this.canvas.addEventListener('pointerup', lift);
    this.canvas.addEventListener('pointercancel', lift);
    // Supply Tanker (log v100): a finger held on the field is a long press
    // now (storing a drop); no browser menu or callout over it.
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.bindFocusButton();
  }

  /** The Focus button (Test Lab round 8). Held, time slows; let go, and it
   *  runs at speed again. It never fires, and a tap anywhere else is a shot.
   *  The round-7 note ("the slow motion was still going even though I was
   *  not touching the screen") came from a lift that never reached the game:
   *  the slow-motion finger was whichever touched the water first, and only
   *  the canvas's own pointerup let it go. Pausing (the pause button, or the
   *  app going to the background, when iOS may never send the lift) kept it
   *  held, so Resume went straight back into slow motion with no finger
   *  down. Now every way a touch can end lets the button go: its pointer's
   *  up, cancel or lost capture, a touchend anywhere that leaves no touch
   *  on the button, the window losing focus, a pause, the page hiding, the
   *  boost ending. */
  private bindFocusButton(): void {
    const b = this.focusBtn;
    b.setAttribute('role', 'button');
    b.setAttribute('aria-label', 'Hold for slow motion');
    b.dataset.focusBtn = '';
    b.innerHTML = '<span class="v3-focus-ring"></span><span class="v3-focus-face"><b class="v3-focus-secs"></b><small>HOLD</small></span>';
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const g = this.game;
      if (!g || !this.rec || this.paused || this.playback || g.phase !== 'wave' || g.boost?.id !== 'focus') return;
      if (this.bot && this.control === 'bot') {
        if (this.labWatch) return;
        this.setControl('you');
      }
      if (this.focusPointer !== null) return;
      this.focusPointer = e.pointerId;
      try {
        b.setPointerCapture(e.pointerId);
      } catch {
        // A synthetic pointer (tests) can't be captured; the window's
        // listeners still see it go.
      }
      b.classList.add('held');
      this.rec.focus(true);
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId === this.focusPointer) this.releaseFocus();
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    // iOS can lose a pointerup in a crowd of fingers; its touch list never
    // lies: no touch left that started on the button, and it is let go.
    const touches = (e: TouchEvent) => {
      if (this.focusPointer === null) return;
      if (![...e.touches].some((t) => t.target instanceof Node && b.contains(t.target))) this.releaseFocus();
    };
    window.addEventListener('touchend', touches, true);
    window.addEventListener('touchcancel', touches, true);
    window.addEventListener('blur', () => this.releaseFocus());
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Let the Focus button go: time runs at speed again. */
  private releaseFocus(): void {
    if (this.focusPointer === null) return;
    this.focusPointer = null;
    this.focusBtn.classList.remove('held');
    if (this.game?.phase === 'wave') this.rec?.focus(false);
  }

  /** Each frame: the Focus button shows while Focus runs, its dial the
   *  slow motion still banked, and the seconds of it in the middle (round
   *  11: only the bank; the boost's own clock is on its carrier ring and
   *  its chip). Gone, it lets go. */
  private renderFocus(g: Game | null): void {
    const b = g?.boost;
    const on = !!g && !!b && b.id === 'focus' && g.phase === 'wave' && !this.playback && !this.beat;
    if (!on && this.focusPointer !== null) this.releaseFocus();
    // Still held through a fresh Focus pickup (the sim lets go as the old
    // boost ends): the thumb on the button holds the new one.
    if (on && this.focusPointer !== null && !g!.finger) this.rec?.focus(true);
    const bank = on ? b!.bank : 0;
    const full = on ? focusBank(g!, b!.level) : 1;
    const key = on ? `${bank.toFixed(1)}|${g!.focusing ? 1 : 0}` : '';
    if (key === this.focusKey) return;
    this.focusKey = key;
    const el0 = this.focusBtn;
    el0.classList.toggle('on', on);
    if (!on) return;
    el0.classList.toggle('slow', g!.focusing);
    el0.classList.toggle('empty', bank <= 0);
    el0.style.setProperty('--bank', (bank / full).toFixed(3));
    const secs = el0.querySelector<HTMLElement>('.v3-focus-secs')!;
    const text = bank <= 0 ? 'EMPTY' : `${bank.toFixed(1)}s`;
    if (secs.textContent !== text) secs.textContent = text;
    const tag = el0.querySelector<HTMLElement>('small')!;
    const t2 = g!.focusing ? 'SLOW' : 'HOLD';
    if (tag.textContent !== t2) tag.textContent = t2;
  }

  /** A press still down when play stops (pause, a note, the run ends): let
   *  go of it where the finger last was, so nothing stays held. */
  private dropGesture(): void {
    this.releaseFocus();
    this.storePress = null;
    if (!this.gesture) return;
    const at = this.gesture;
    this.gesture = null;
    if (this.game?.phase === 'wave') this.rec?.release(at.x, at.y, TAP_RADIUS_PX / this.scale);
  }

  /** `quiet`: a hold-to-fire repeat, which shouldn't ripple on empty water. */
  private fire(x: number, y: number, quiet = false): void {
    if (!this.game) return;
    if (!this.rec) return;
    // The cruiser's guns turn to the finger (ui/cruiser.ts; draw-only).
    noteTap(x, y);
    // A tap on a red shot (nothing there it could shoot): say so, small,
    // under the finger (Test Lab round 1).
    const red = !quiet && tappedRedShot(this.game, x, y, TAP_RADIUS_PX / this.scale);
    const result = this.rec.tap(x, y, TAP_RADIUS_PX / this.scale);
    this.playCues(this.game);
    if (quiet) return;
    if (red && result !== 'pickup' && result !== 'dry') {
      this.ripples = this.ripples.filter((r) => !r.label);
      this.ripples.push({ x, y, age: 0, dry: true, label: 'CAN\'T INTERCEPT' });
      return;
    }
    if (result === 'empty') this.ripples.push({ x, y, age: 0 });
    if (result === 'dry') {
      // Nothing loaded: say so under the finger, and point at the rack.
      const c = this.game.map.carrier;
      // One label at a time: repeated dry taps restack "RELOADING" into an
      // unreadable pile (round 3 screenshot).
      this.ripples = this.ripples.filter((r) => !r.label);
      this.ripples.push({ x, y, age: 0, dry: true, label: 'RELOADING' });
      this.ripples.push({ x: c.x, y: c.y - CARRIER.halfBeam - 15, age: 0, dry: true });
    }
  }

  private toWorld(cx: number, cy: number): { x: number; y: number } | null {
    const r = this.canvas.getBoundingClientRect();
    const x = (cx - r.left - this.offX) / this.scale;
    const y = (cy - r.top - this.offY) / this.scale;
    if (x < 0 || y < 0 || x > VIEW.width || y > VIEW.height) return null;
    return { x, y };
  }

  /** Safe-area insets in CSS px. In landscape, iOS reports the same inset on
   *  both sides, but only one side has the Dynamic Island; the other only has
   *  rounded corners, so it gets a small margin instead of the full inset. */
  private safeInsets(): { l: number; r: number; t: number; b: number } {
    const cs = getComputedStyle(this.safeProbe);
    let l = parseFloat(cs.paddingLeft) || 0;
    let r = parseFloat(cs.paddingRight) || 0;
    const t = parseFloat(cs.paddingTop) || 0;
    const b = parseFloat(cs.paddingBottom) || 0;
    const angle = screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0;
    // Turned counter-clockwise (90) puts the top of the phone, and the
    // island, on the left; clockwise (270 / -90) puts it on the right.
    if (l > CORNER_INSET && r > CORNER_INSET) {
      if (angle === 90) r = CORNER_INSET;
      else if (angle === 270 || angle === -90) l = CORNER_INSET;
    }
    return { l, r, t, b };
  }

  /** The visible viewport, read from the window rather than from the root's
   *  own box. Round 5: on an iPhone that loaded with Safari's toolbar showing
   *  (874×340), the fixed root kept that height after the toolbar went away,
   *  so the game sat in the top 340 px with a black strip under it — and the
   *  per-frame check, reading the same stale box, never noticed. */
  private viewport(): { w: number; h: number } {
    const vv = window.visualViewport;
    // Log v66: a third witness, a box the browser itself sizes to the
    // screen (CSS fixed, inset 0): a page that loads while the window's and
    // the visual viewport's readings still show the size from before it
    // settled (an upright phone's, say) read too tall, and nothing says
    // when they change. The width is the box's. The height is never made
    // taller by it (with Safari's toolbar showing the box may be taller than
    // what is visible), only cut to it.
    const pb = this.sizeProbe.getBoundingClientRect();
    let w = Math.round(Math.max(window.innerWidth, vv?.width ?? 0)) || this.root.clientWidth;
    let h = Math.round(Math.max(window.innerHeight, vv?.height ?? 0)) || this.root.clientHeight;
    if (pb.width >= 100 && pb.height >= 100) {
      w = Math.round(pb.width);
      h = Math.min(h, Math.round(pb.height));
    }
    // A home-screen app fills the screen and never more. Right after an iOS
    // launch one of the two readings can still be stale, and taking the
    // larger of them then makes the game taller than the screen (its bottom
    // cut off): no reading past the screen itself is believed.
    if (STANDALONE && screen.width > 0 && screen.height > 0) {
      const long = Math.max(screen.width, screen.height);
      const short = Math.min(screen.width, screen.height);
      const wide = w >= h;
      const sw = wide ? long : short;
      const sh = wide ? short : long;
      w = Math.min(w, sw);
      h = Math.min(h, sh);
      // ...and never less (the player, Dec 13, a home-screen app on an
      // iPhone 16 Pro launched sideways: every reading, the window's, the
      // visual viewport's and the size probe's, said 874×340 on an 874×402
      // screen, a black band under the game until a rotation). iOS took the
      // upright phone's status bar (62 px) off the height and never put it
      // back. The app owns the whole screen, so a reading short of it by no
      // more than a status bar and a home bar is the stale one. Phones only:
      // a tablet's home-screen app can share its screen (Split View).
      if (short <= PHONE_SHORT_SIDE && w === sw && sh - h > 0 && sh - h <= STALE_BAR_MAX) h = sh;
    }
    return { w, h };
  }

  private static layoutKey(w: number, h: number, sa: { l: number; r: number; t: number; b: number }): string {
    return `${w}x${h}:${sa.l},${sa.r},${sa.t},${sa.b}`;
  }

  /** Lay out now, and again over the next second and a half. The player
   *  (iPhone home-screen app, landscape): "when I first load … it's just not
   *  scaled properly and rotating it back-and-forth seems to reset it". iOS
   *  hands a freshly launched standalone page its safe-area insets (and at
   *  times its final size) only after the first paint, and nothing fires
   *  when they arrive; only a rotation used to make the game measure again. */
  private settle(): void {
    this.resize();
    requestAnimationFrame(() => requestAnimationFrame(() => this.resize()));
    // Log v66: a launch has been seen to take longer than 1.5 s to settle
    // (a slow load, a page opened from a link): keep measuring to 6 s.
    for (const ms of [100, 300, 700, 1500, 2500, 4000, 6000]) setTimeout(() => this.resize(), ms);
    this.settleUntil = performance.now() + 6500;
    this.fixZoom();
  }

  /** Log v66: a touch, a scroll or a focus on a page that has not yet
   *  measured the same screen twice: lay out again at once if it moved, and
   *  keep reading every frame for a moment. */
  private recheck(): void {
    this.settleUntil = Math.max(this.settleUntil, performance.now() + 1200);
    this.checkLayout(performance.now());
    this.fixZoom();
  }

  /** Log v66: iOS can load a page already zoomed in after a turn to
   *  landscape (the page, not the game, is scaled; the player sees it "not
   *  sized right" and a rotation resets it). The viewport tag says 1, 1; put
   *  it back to say so again when the page is not at 1. */
  private fixZoom(): void {
    const scale = window.visualViewport?.scale ?? 1;
    if (Math.abs(scale - 1) < 0.01) return;
    const meta = document.querySelector('meta[name="viewport"]');
    const content = meta?.getAttribute('content');
    if (!meta || !content) return;
    meta.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover');
    setTimeout(() => meta.setAttribute('content', content), 300);
  }

  private resize(): void {
    const { w, h } = this.viewport();
    // Pin the root to the real viewport so it can't lag behind it.
    this.root.style.width = `${w}px`;
    this.root.style.height = `${h}px`;
    const sa = this.safeInsets();
    this.layoutKey = App.layoutKey(w, h, sa);
    this.insetCheck = performance.now();
    this.portrait = h > w;
    this.root.classList.toggle('portrait', this.portrait);
    this.dpr = Math.min(this.pixelCap, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    // Round 16, full width (the player: "use up that blank space we have on
    // the left"): only the right rail is reserved. The battlefield is fitted
    // to the rest of the screen from its left edge, and stays clear of the
    // left inset (the island) as far as the space it does not need allows:
    // where it needs that width its art runs under the inset (the buttons
    // over it, in the dock, keep to the safe area: style.css). The world is
    // still VIEW; this is the view's scale and offset only.
    const availW = w - sa.r - RAIL_W;
    const availH = h - sa.t - sa.b;
    this.scale = Math.max(0.05, Math.min(availW / VIEW.width, availH / VIEW.height));
    // Small-screen readability (ui/render.ts): the portal look and the web build.
    setReadScale(NEW_PLAYER_HELP ? this.scale : 1);
    const mapW = VIEW.width * this.scale;
    const mapH = VIEW.height * this.scale;
    this.offX = Math.max(0, Math.min(sa.l, availW - mapW));
    this.offY = sa.t + (availH - mapH) / 2;
    this.root.style.setProperty('--map-left', `${this.offX}px`);
    this.root.style.setProperty('--map-width', `${mapW}px`);
    this.root.style.setProperty('--map-bottom', `${h - this.offY - mapH}px`);
    this.root.style.setProperty('--safe-l', `${sa.l}px`);
    this.root.style.setProperty('--safe-r', `${sa.r}px`);
    // The note keyboard sits on the page, outside the game's root: it keeps its
    // keys out from under the island by these same measured insets (iOS reports
    // the island's inset on both sides sideways; only one side has it).
    document.documentElement.style.setProperty('--kb-safe-left', `${sa.l}px`);
    document.documentElement.style.setProperty('--kb-safe-right', `${sa.r}px`);
    this.placeBanner();
  }

  /** Cheap per-frame check that catches a late size report with no event.
   *  The safe-area insets can change with no size change and no event too
   *  (an iOS home-screen launch: they arrive after the first paint), so they
   *  are read as well: every frame while the page settles, then four times a
   *  second (reading them costs a style lookup). */
  private checkLayout(now: number): void {
    const { w, h } = this.viewport();
    if (!this.layoutKey.startsWith(`${w}x${h}:`)) {
      this.resize();
      return;
    }
    if (now < this.settleUntil || now - this.insetCheck >= 250) {
      this.insetCheck = now;
      if (App.layoutKey(w, h, this.safeInsets()) !== this.layoutKey) this.resize();
    }
  }

  // -------------------------------------------------------------------------
  // Loop

  private frame(now: number): void {
    if (!this.manualClock) this.tickFrame(now);
    requestAnimationFrame((t) => this.frame(t));
  }

  private tickFrame(now: number): void {
    const raw = now - (this.last || now);
    const real = Math.min(0.1, raw / 1000);
    this.last = now;
    this.checkLayout(now);
    const g = this.game;
    this.adaptResolution(now, raw);
    if (this.hitStop > 0) this.hitStop -= real;
    else if (g && this.playback) this.runPlayback(real);
    else if (g && !this.paused && !this.portrait && g.phase === 'wave') {
      // A watched bot plays at its own game speed (you 1.2×, the rusher 2×),
      // so 1× on the slider is that player's real time.
      const pace = this.bot && this.control === 'bot' ? this.bot.pace : 1;
      // A first-time tip that asks for a tap eases the game into a short
      // slow motion while its target is up (ui/tips.ts): fewer steps a real
      // second, the same steps, so logs and replays are untouched.
      const slow = this.bot && this.control === 'bot' ? 1 : this.tips.queue.timeScale;
      this.acc += real * this.speed * pace * slow;
      // Enough steps a frame to keep up at 10× on a slow frame; past that,
      // drop the backlog rather than spiral.
      const cap = Math.ceil((this.speed * pace * 0.1) / DT) + 2;
      let n = 0;
      while (this.acc >= DT && n < cap) {
        if (this.bot && this.control === 'bot') this.bot.act(g, this.botIO, false);
        // Cues from taps and picks made since the last step, then the step's own.
        this.playCues(g);
        step(g, DT);
        this.playCues(g, true);
        this.acc -= DT;
        n++;
        if (g.phase !== 'wave') break;
      }
      if (n >= cap) this.acc = Math.min(this.acc, DT);
      // Supply Tanker (log v100): a drop held long enough is stored.
      this.storeStep(g);
      // Hold-to-fire repeats on game time, so it scales with the speed slider.
      if (this.hold && g.t >= this.hold.next) {
        this.fire(this.hold.x, this.hold.y, true);
        this.hold.next = g.t + g.stats.holdRepeat;
      }
    }
    else if (!g && this.backdrop && !this.portrait && !this.stillMotion && this.overlay.classList.contains('open')) this.stepBackdrop(real);
    if (g && this.beat) this.runBeat(now, real);
    if (g) {
      if (this.rec?.game === g) this.rec.observe();
      // The heal and ammo animations (ui/mend.ts): what was mended since the
      // last frame, read before its events are drained; they run on real
      // time and hold while paused.
      this.mends.observe(g);
      if (!this.paused && !this.portrait) this.mends.tick(real);
      this.drainEvents(g);
      // A dev stride deals a second draft straight after the first: same
      // phase, new wave, so that counts as a change too. A replay's phases
      // are history: no draft or result screen for them.
      if (this.playback) this.lastPhase = g.phase;
      else if (g.phase !== this.lastPhase || (g.phase === 'draft' && g.wave !== this.draftWave)) this.onPhase(g);
      this.renderHud(g);
      this.renderWeapons(g);
      this.syncDanger(g);
    }
    for (const r of this.ripples) r.age += real;
    this.ripples = this.ripples.filter((r) => r.age < (r.impact ? IMPACT_LIFE : r.dry ? DRY_LIFE : RIPPLE_LIFE));
    this.shake = Math.max(0, this.shake - real * 40);
    // Heavy Shells (log v88): each heavy burst gives the screen a little knock.
    if (g) {
      for (const f of g.fx) {
        if (f.kind !== 'burst' || !f.size || this.knocked.has(f)) continue;
        this.knocked.add(f);
        this.shake = Math.max(this.shake, 3 + f.size);
      }
    }
    this.alerts.speed = this.speed;
    this.alerts.update(real);
    this.alerts.dodge(g && this.dodging ? this.launcherBoxes(g) : [], this.offY + 8, this.offX, real);
    if (g) this.raidCue(g);
    // Tips run on real time while the wave plays (paused, they wait).
    if (!g || g.phase !== 'wave' || this.playback) this.tips.queue.clear();
    else if (!this.paused && !this.portrait && this.hitStop <= 0) {
      this.tips.queue.update(real, g);
      // Clear of its own target (a drop in mid-field): above or below it.
      const mk = this.tips.queue.mark;
      this.tips.place(mk ? this.offY + mk.y * this.scale : null, this.offY, VIEW.height * this.scale);
    }
    if (g) this.radarHint(g);
    if (g) this.tickBossIntro(g);
    if (g) this.redHint(g);
    this.syncTimers(g);
    this.renderFocus(g);
    this.syncSound(g);
    this.draw();
  }

  /** Play the cues the sim has asked for since the last drain. `fromStep`:
   *  they came from the step just run (logged with it, for the browser
   *  timing test), not from a tap or a pick between steps. */
  private playCues(g: Game, fromStep = false): void {
    if (!g.cues.length) return;
    const warp = warping(g);
    for (const c of g.cues) {
      this.audio.play(c, fromStep ? g.steps : -1, warp);
      const h = fromStep && !this.playback ? hapticForCue(c.id) : null;
      if (h) haptic(h);
    }
    g.cues.length = 0;
  }

  /** Per frame: the loops the field calls for, and the music bed. */
  private syncSound(g: Game | null): void {
    const live = !!g && g.phase === 'wave' && !this.paused && !this.portrait && !this.beat;
    this.audio.setLoops(live ? activeLoops(g!) : []);
    let music: MusicCue | null = 'menu.music';
    if (g) {
      if (this.beat) music = this.beat.kind === 'clear' ? battleMusic(g) : null;
      else if (g.phase === 'wave' || g.phase === 'draft') music = battleMusic(g);
      else music = 'result.music';
    }
    this.audio.setMusic(this.boardMusic !== undefined ? this.boardMusic : music);
  }

  /** Button sounds, for every button the UI makes: a tap, a step back, a
   *  switch. Buttons with a sound of their own (cards, the Armory) set
   *  data-sfx and are skipped here. */
  private bindUiSounds(): void {
    this.root.addEventListener(
      'click',
      (e) => {
        const b = (e.target as HTMLElement).closest('button');
        if (!b || b.disabled || b.dataset.sfx) return;
        const text = (b.textContent ?? '').trim();
        const back = /^(Back|Menu|Cancel|Quit to menu|Change setup)$/.test(text);
        const toggle = b.classList.contains('v2-switch') || b.classList.contains('v2-dev-chip');
        this.audio.ui(back ? 'ui.back' : toggle ? 'ui.toggle' : 'ui.tap');
      },
      { capture: true },
    );
    this.root.addEventListener('change', (e) => {
      if ((e.target as HTMLElement).tagName === 'SELECT' || (e.target as HTMLElement).tagName === 'INPUT') this.audio.ui('ui.toggle');
    });
  }

  private adaptResolution(now: number, raw: number): void {
    const playing = this.game?.phase === 'wave' && !this.paused && !this.portrait;
    if (!playing || raw <= 0 || raw > 100) return;
    this.frameAvg = this.frameAvg * 0.95 + raw * 0.05;
    const density = Math.min(this.pixelCap, window.devicePixelRatio || 1);
    if (this.frameAvg > 22 && density > 1 && now - this.lastDrop > 1500) {
      this.pixelCap = Math.max(1, density - 0.5);
      this.lastDrop = now;
      this.frameAvg = 1000 / 60;
      this.resize();
    }
  }

  private draw(): void {
    // A frozen scene (draft, result, pause, flag dialog) is drawn once, not
    // 60 times a second: on a phone that redraw alone stalled frames for up
    // to 90 ms, and it slowed the ghost check running underneath.
    const g = this.game ?? this.backdrop;
    const still = !!g && !!this.game && !this.beat && (g.phase !== 'wave' || this.paused || this.portrait) && !this.ripples.length && this.shake <= 0 && (!this.mends.list.length || this.paused);
    const key = g ? `${g.phase}:${g.steps}:${this.canvas.width}x${this.canvas.height}:${this.offX}:${this.offY}:${this.zoom.z}` : '';
    // The backdrop redraws only when it has stepped (and never while a
    // player who asked for reduced motion is looking at it).
    if ((still || (!this.game && g)) && key === this.drawnKey) return;
    this.drawnKey = still || !this.game ? key : '';
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#070d12';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (!g) return;
    if (!this.game) {
      // The backdrop fills the screen edge to edge (no rails to leave room for).
      const cover = Math.max(this.canvas.width / VIEW.width, this.canvas.height / VIEW.height);
      ctx.setTransform(cover, 0, 0, cover, (this.canvas.width - VIEW.width * cover) / 2, (this.canvas.height - VIEW.height * cover) / 2);
      drawFrame(ctx, g, [], 0);
      return;
    }
    const s = this.scale * this.dpr;
    ctx.setTransform(s, 0, 0, s, this.offX * this.dpr, this.offY * this.dpr);
    ctx.beginPath();
    ctx.rect(0, 0, VIEW.width, VIEW.height);
    ctx.clip();
    if (this.zoom.z !== 1) {
      // Push in on the final blow and draw it toward the middle of the screen.
      // Clamped so the zoomed field still covers the whole view.
      const { z, x, y, pull } = this.zoom;
      const cover = (t: number, p: number, size: number) => Math.min(z * p, Math.max(size - z * (size - p), t));
      ctx.translate(cover(x + (VIEW.width / 2 - x) * pull, x, VIEW.width), cover(y + (VIEW.height / 2 - y) * pull, y, VIEW.height));
      ctx.scale(z, z);
      ctx.translate(-x, -y);
    }
    drawFrame(ctx, this.game, this.ripples, this.shake, this.mends.list);
    const sp = this.storePress;
    if (sp) drawStorePress(ctx, sp.x, sp.y, (performance.now() - sp.since) / STORE_HOLD_MS);
    this.drawTipGlow(ctx);
  }

  /** Supply Tanker (log v100): the long press on a weapon drop, each frame.
   *  Held STORE_HOLD_MS, the drop is stored (a short buzz where the phone
   *  has one). If it can no longer be stored (it floated off, the tankers
   *  filled), the press is the plain tap it went down as. The first time a
   *  drop could be stored, a tip says how. */
  private storeStep(g: Game): void {
    if (!this.stashTipped && g.stats.tankers > 0 && canStash(g) && g.pickups.some((p) => p.kind === 'weapon')) {
      this.stashTipped = true;
      // A New player tip, the drop glowing; gone once a drop is stored.
      if (this.explain('tip:supplyTanker', 'tip')) {
        const stored = g.stashTally?.stored ?? 0;
        this.showTip({ id: 'supply-tanker', title: 'Hold a weapon drop to store it', sub: 'The next cargo ship carries it. Tap that ship to fire it.', target: this.pickupMark('weapon'), done: (gg) => (gg.stashTally?.stored ?? 0) > stored, ttl: 9 });
      }
    }
    const sp = this.storePress;
    if (!sp || !this.rec) return;
    if (performance.now() - sp.since < STORE_HOLD_MS) return;
    this.storePress = null;
    if (this.rec.store(sp.x, sp.y, TAP_RADIUS_PX / this.scale)) {
      this.playCues(g);
      try {
        navigator.vibrate?.(25);
      } catch {
        // no vibration: fine
      }
    } else this.fire(sp.x, sp.y);
  }

  private drainEvents(g: Game): void {
    for (const ev of g.events) {
      switch (ev.kind) {
        case 'special':
          // Round 11 (the player: "just called the 'boss' rounds ... and
          // then say a little blurb at the start like survive the next
          // rounds"): the first of the map's ending runs says what is
          // coming. Log v29 gave the first round a longer calm (EVENT.
          // bossCalm, sim/events.ts) and one banner. Log v30 (the player:
          // "have it say 'boss round', then 'live reset', then what it is,
          // like 'drone swarm', then 'round one', so each text is like a new
          // card pop up"): the event card itself plays a sequence through
          // the calm (bossIntroCards): BOSS ROUND, Convoy restored over All
          // lives restored (the player, 2026-12-06), the boss's name, Boss 1/3;
          // rounds 2 and 3 one card, Round 2 of 3. The convoy restore is
          // round 7's (restoreConvoy, under ENDING.threeRuns): with it off,
          // the second card reads the losses left as they are.
          if (!ev.bonus && ev.runs && ev.runs > 1 && ev.run) {
            const left = Math.max(0, Math.ceil(lossLimit(g) - shipsSunk(g)));
            const restored = g.events.some((e) => e.kind === 'restore');
            // Log v102: the map is cleared (wave 10) before its first boss
            // round, and the rounds are a bonus (bonusRule). (A run started
            // at wave 11, the dev jump, reads as one that cleared wave 10.)
            this.startBossIntro(g, ev.id, bossIntroCards(ev.id, ev.run, ev.runs, left, restored, eventName(ev.id, g.map.id, g.enc?.setup.rev), bonusRule(g) && (g.cleared || !g.history.length)));
          } else this.showEventCard(ev.id, ev.wave, ev.bonus ? 'bonus' : '', eventName(ev.id, g.map.id, g.enc?.setup.rev));
          break;
        case 'specialEnd':
          // Log v95: a Siren Field survived restores the convoy; its outcome
          // card says so.
          this.showEventOutcome(ev.id, ev.outcome, ev.bonus, ev.runs ? bossShort(ev.run!, ev.runs) : '', eventName(ev.id, g.map.id, g.enc?.setup.rev), g.events.some((e) => e.kind === 'restore' && e.bonus === ev.id));
          break;
        case 'encounter':
          // Round 12 named an encounter as its warning showed (v2, Set
          // pieces; any version with `callouts=1`), with one line on how it
          // attacks. The notifications round cut it (the player: "we don't
          // display ... how they're attacking"): a new type it brings gets
          // its New enemy card from its debut instead.
          break;
        case 'restore':
          // Round 7's experiment: the convoy back to full before the ending
          // (said on the boss intro's second card when the first boss round
          // starts with it, log v30).
          // (After a bonus wave, log v95: said on its outcome card.)
          if (!ev.bonus && !g.events.some((e) => e.kind === 'special' && !e.bonus && e.run === 1)) this.showBanner('SHIP LIVES RESET', 'Every ship back for the boss rounds.', BOSS, null);
          break;
        case 'wave': {
          // A special event's wave has its own card instead.
          if (g.event?.wave === ev.wave) break;
          // The wave's bell is the sim's own cue (wave.start). The card is
          // the wave's beat (its number is the HUD's too), one line.
          this.showBanner(`WAVE ${ev.wave}`, '', { icon: 'wave' }, null);
          // Playthrough round: the first map teaches the basics. Pause-menu
          // round: how-to, not a new type, so only in the campaign, on the
          // first map, once per save. The notifications round: a New player
          // tip across the field, a ring on one incoming threat, slowing the
          // game a moment when that threat first shows; gone at the first
          // shot (or the X).
          const first = ev.wave === 1 && g.map.id === MAP_ORDER[0] && !this.free && !this.labRun && (!g.convoy || rolledOut(g.map.id));
          if (first && this.explain('tip:basics', 'tip')) {
            const shots = g.taps.fire;
            this.showTip({ id: 'basics', ...BASICS_TIP, target: this.threatMark(), done: (gg) => gg.taps.fire > shots, slow: true, hold: NEW_PLAYER_HELP });
          }
          // A map's own system is a new type too: said the first time the
          // player plays that map, in any mode, not on every run of it.
          const hint = ev.wave === 1 ? MAP_HINT[g.map.id] : undefined;
          if (hint && this.explain(`map:${g.map.id}`, 'tip')) this.showTip({ id: `map-${g.map.id}`, title: hint[0], sub: hint[1] });
          // (The Map & Convoy Lab named the wave's authored encounter here,
          // with its premise; the notifications round cut it.)
          break;
        }
        case 'tanker':
          // One every wave on Behemoth. (Its "SUPERTANKER UNDER WAY" card
          // said what the map's own tip says at wave 1: cut.)
          break;
        case 'post': {
          const def = g.map.posts?.[ev.post];
          // News, not something to answer: shown at Call-outs: All only.
          if (def?.kind === 'radar' && ev.lost) this.showBanner('RADAR LOST', 'No more tracking this run.', {}, null);
          else if (def?.kind === 'radar' && !ev.down) {
            // Hits as the player counts them: a missile or shell takes
            // THREATS.guided.damage of its points (log v32: 6, so three).
            const left = Math.ceil(g.posts[ev.post].hp / THREATS.guided.damage);
            this.showBanner('RADAR HIT', `${left} more ${left === 1 ? 'hit' : 'hits'} and it is lost.`, {}, null);
          }
          else if (def?.kind === 'battery' && ev.down) this.showBanner('BATTERY KNOCKED OUT', 'Back in a few seconds.', {}, null);
          // Log v96: the Black Strait's lighthouse, shelled.
          else if (def?.kind === 'lighthouse' && ev.down) this.showBanner('LIGHTHOUSE OUT', `Dark for ${LIGHTHOUSE.dark} seconds.`, {}, null);
          else if (def?.kind === 'lighthouse' && g.posts[ev.post].hp < def.hp) this.showBanner('LIGHTHOUSE HIT', 'One more shell puts it out.', {}, null);
          else if (def?.kind === 'lighthouse') this.showBanner('LIGHTHOUSE RELIT', '', {}, null);
          if (ev.down) this.shake = Math.max(this.shake, 10);
          break;
        }
        case 'boss':
          // The dreadnought: a Boss card, its name only (the notifications
          // round: no how-to; its first sight gets a New enemy card too).
          this.showBanner('DREADNOUGHT INBOUND', '', BOSS, null);
          this.shake = Math.max(this.shake, 8);
          break;
        case 'fork':
          break;
        // Playthrough round: a new threat, launcher or pickup is explained
        // the first time a player meets it, not again on every map (map 2
        // re-taught all of map 1). Pause-menu round: the same memory in the
        // campaign, Free Play and the Test Lab (the player, in the lab: "so
        // drones isn't said every time"); Settings → Show tips again. The
        // notifications round: a New enemy card says the name only ("NEW
        // ENEMY · Attack drone"); the player: "It doesn't need to say the slow
        // and swarms yada yada".
        case 'debut': {
          // The map briefing may name it from now on (platform/seen.ts).
          if (!this.playback) reveal(`threat:${ev.threat}`);
          // Rule m-debut-tag: a chapter's new enemy says which chapter
          // brought it, as its new weapons' cards do (a line under the name).
          // Round 8: on a Test Lab map card, the map's own new enemies
          // always get their card on their debut, seen before or not; the
          // campaign: once a device.
          const tag = foeDebutTag(ev.threat) ?? '';
          if ((g.lab?.full || this.tools) && !this.playback && mapDebutsFoe(g.map.id, ev.threat)) {
            meet(`threat:${ev.threat}`);
            this.showBanner(newEnemyTitle(THREATS[ev.threat].label), tag, ENEMY, null);
          } else if (this.explain(`threat:${ev.threat}`, 'enemy')) this.showBanner(newEnemyTitle(THREATS[ev.threat].label), tag, ENEMY, null);
          break;
        }
        case 'vector':
          if (this.explain(`launcher:${ev.vector}`, 'enemy')) this.showBanner(newEnemyTitle(VECTOR_NAME[ev.vector]), '', ENEMY, null);
          break;
        case 'shipLost':
          this.shake = 10;
          this.hud.classList.add('hit');
          setTimeout(() => this.hud.classList.remove('hit'), 300);
          break;
        case 'carrierHit':
          this.shake = 16;
          break;
        case 'goldBomb':
          this.shake = Math.max(this.shake, 18);
          break;
        case 'stash':
          // Supply Tanker (log v100): the first drop stored says where it
          // went and how to fire it (once a save, as any new type), the ship
          // carrying it glowing; gone when it is fired.
          if (ev.what === 'aboard' && this.explain('ship:supplyTanker', 'tip')) {
            const fired = g.stashTally?.fired ?? 0;
            this.showTip({ id: 'drop-aboard', title: 'Tap the ship with the gold crate', sub: 'It fires the stored drop. If the ship sinks, the drop is lost.', target: this.stashShipMark(), done: (gg) => (gg.stashTally?.fired ?? 0) > fired, ttl: 9 });
          }
          break;
        case 'bigKill': {
          // Watching fast, the freeze shrinks with the speed.
          const stop = HIT_STOP / Math.sqrt(Math.max(1, this.speed));
          this.hitStop = Math.min(0.12, this.hitStop + stop);
          this.shake = Math.max(this.shake, 9);
          // Clear of any word already printed there (a "REPAIRED", another kill).
          let ky = ev.y;
          // (The label is drawn 40 above its point; a text fx at its own.)
          const busy = () =>
            g.fx.some((f) => f.kind === 'text' && f.age < f.life * 0.7 && Math.abs(f.x - ev.x) < 70 && Math.abs(f.y - (ky - 40)) < 24) ||
            this.ripples.some((r) => r.impact && Math.abs(r.x - ev.x) < 70 && Math.abs(r.y - ky) < 24);
          for (let k = 0; k < 4 && busy(); k++) ky -= 26;
          this.ripples.push({ x: ev.x, y: ky, age: 0, impact: ev.label ?? (ev.threat && BIG_KILL_LABEL[ev.threat]) ?? 'DOWN' });
          break;
        }
        case 'dry':
          this.hud.classList.add('dry');
          setTimeout(() => this.hud.classList.remove('dry'), 250);
          break;
        case 'pickup':
          break;
        case 'weapon': {
          if (!this.playback) reveal(`weapon:${ev.id}`);
          // Loaded: its name, its seconds and how to fire it, in one short
          // line (round 4: with what a shot does as well, the notice wrapped
          // to two lines and, on the Island's one-card tray, rose onto the
          // carrier; what it does is on the card you drafted it from).
          // A boost's own time (Overdrive's grows by level: 8, 11, 15 s).
          // Pause-menu round: a new weapon type only, the first time it is
          // loaded (the right rail's card shows what is loaded, and its
          // seconds, every time after).
          const secs = g.boost?.id === ev.id ? Math.round(g.boost.t) : g.stats.weaponTime;
          if (this.explain(`weapon:${ev.id}`, 'weapon')) this.showBanner(`${abilityName(ev.id, ev.level).toUpperCase()} · ${secs}s`, NO_HOW.has(ev.id) ? '' : `${ABILITIES[ev.id].how}.`, WEAPON_NOTE, null);
          this.shake = Math.max(this.shake, 4);
          break;
        }
        case 'wild':
          if (!this.playback) reveal(`weapon:${ev.id}`);
          // Wild Card's pickup brought a passive (Test Lab round 8): the
          // banner names both (it takes the plain one's place).
          if (this.explain(`weapon:wildCard+${ev.id}`, 'weapon')) this.showBanner(`WILD CARD + ${abilityName(ev.id, ev.level).toUpperCase()} · ${Math.round(g.wildPassive?.t ?? g.stats.weaponTime * AB.wildCard.time)}s`, `Each tap is a random weapon; the ${ABILITIES[ev.id].name} works on its own.`, WEAPON_NOTE, null);
          break;
        case 'newPickup': {
          // A New player tip, the drop glowing (the player, on the weapon
          // drop: "it should glow the weapon drop ... and then [go] away as
          // soon as I pick up the weapon or if they've dismissed it").
          const hint = ev.pickup === 'weapon' ? weaponHint(g.stats.weaponTime) : PICKUP_HINT[ev.pickup];
          if (hint && this.explain(`pickup:${ev.pickup}`, 'tip')) {
            const target = this.pickupMark(ev.pickup);
            // Done: the drop is gone (taken, or floated off).
            this.showTip({ id: `pickup-${ev.pickup}`, title: hint[0], sub: hint[1], target, done: (gg) => !target(gg), slow: ev.pickup === 'weapon' });
          }
          break;
        }
      }
    }
    g.events.length = 0;
  }

  /** Introduce a type the player meets for the first time (platform/
   *  seen.ts)? Once per save, in every mode: the campaign, Free Play and
   *  the Test Lab share the memory (pause-menu round). Never while the
   *  Call-outs setting hides that category, and then it isn't used up
   *  either: switched back to All, the player still meets it. Never in a
   *  replay (history: nothing in it is met). */
  private explain(id: SeenId, kind: CalloutKind): boolean {
    if (this.playback) return false;
    if (!calloutLook(kind, this.alerts.level)) return false;
    return meet(id);
  }

  /** A call-out (see alerts.ts: how long it stays and who sees it). Its
   *  sound plays only if the card shows. */
  private showBanner(title: string, sub: string, opts: AlertOpts = {}, sound: CueId | null = 'notice'): void {
    this.placeBanner();
    if (sound && lookFor(opts, this.alerts.level)) this.audio.ui(sound);
    this.alerts.notify(title, sub, opts);
  }

  /** A New player tip across the middle of the field (ui/tips.ts), already
   *  met (explain) by the caller. Never while a bot plays for the player. */
  private showTip(spec: TipSpec<Game>): void {
    if (this.bot && this.control === 'bot') return;
    if (!this.tips.queue.current) this.audio.ui('notice');
    this.tips.queue.offer(spec);
  }

  /** The tip's ring on one incoming threat: the one it picked while that
   *  one lives and is on the field, else the nearest new one to the
   *  convoy's side of the field (the first to reach the ships). */
  private threatMark(): (g: Game) => TipMark | null {
    let lock = -1;
    const onField = (t: Game['threats'][number]) => !t.dead && t.x > 20 && t.x < VIEW.width - 20 && t.y > 20 && t.y < VIEW.height - 20;
    return (g) => {
      let t = g.threats.find((o) => o.id === lock && onField(o));
      if (!t) {
        t = g.threats.filter(onField).sort((a, b) => b.age - a.age)[0];
        lock = t?.id ?? -1;
      }
      return t ? { x: t.x, y: t.y, r: 34 } : null;
    };
  }

  /** The tip's ring on a pickup of this kind (the newest), while it floats. */
  private pickupMark(kind: Game['pickups'][number]['kind']): (g: Game) => TipMark | null {
    let lock = -1;
    return (g) => {
      let p = g.pickups.find((o) => o.id === lock);
      if (!p && lock < 0) {
        p = [...g.pickups].reverse().find((o) => o.kind === kind);
        lock = p?.id ?? -1;
      }
      return p ? { x: p.x, y: p.y, r: kind === 'weapon' ? 46 : 32 } : null;
    };
  }

  /** The tip's ring on the cargo ship carrying a stored drop. */
  private stashShipMark(): (g: Game) => TipMark | null {
    return (g) => {
      const s = g.ships.find((o) => o.stash && o.hp > 0);
      return s ? { x: s.x, y: s.y, r: 40 } : null;
    };
  }

  /** The tip's ring, over the frame (world units): two rings breathing
   *  out from the target in the tip's gold. */
  private drawTipGlow(ctx: CanvasRenderingContext2D): void {
    const m = this.tips.queue.mark;
    if (!m) return;
    const t = performance.now() / 1000;
    const [r, gg, b] = CATEGORY.tip.color.split(',');
    ctx.save();
    for (const k of [0, 0.5]) {
      const p = (t * 0.9 + k) % 1;
      ctx.strokeStyle = `rgba(${r},${gg},${b},${(0.9 * (1 - p)).toFixed(3)})`;
      ctx.lineWidth = 5 - 2 * p;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r * (0.85 + 0.75 * p), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.shadowColor = `rgba(${r},${gg},${b},0.9)`;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = `rgba(${r},${gg},${b},0.95)`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r * (0.8 + 0.05 * Math.sin(t * 6)), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /** A special event begins: its card in the middle of the field through
   *  the breather. It names the event and any rule in force; it never says
   *  how to beat it (the player's rule). */
  private showEventCard(id: EventId, wave: number, tag: string, name: string = EVENTS[id].name): void {
    const def = EVENTS[id];
    const card = this.eventCard;
    card.className = `v3-event-card${tag === 'bonus' ? ' bonus' : ''}`;
    card.dataset.eventCard = id;
    delete card.dataset.eventOutcome;
    const rules = el('span', 'v3-event-rules');
    for (const r of def.rules) rules.append(el('i', '', RULE_TEXT[r]));
    // A bonus event says so (round 7). A boss round has its own cards
    // (startBossIntro, log v30).
    const eyebrow = tag === 'bonus' ? 'Bonus event' : tag ? `${tag} · wave ${wave}` : `Special event · wave ${wave}`;
    delete card.dataset.bossCard;
    delete card.dataset.bossKey;
    card.replaceChildren(el('span', 'v3-event-eyebrow', eyebrow), el('b', 'v3-event-name', name), ...(def.rules.length ? [rules] : []));
    this.flashEventCard(3200);
  }

  /** A special event is over: its outcome, and what it paid. */
  private showEventOutcome(id: EventId, outcome: EventOutcome, bonus: number, tag: string, name: string = EVENTS[id].name, restored = false): void {
    const card = this.eventCard;
    this.bossIntro = null;
    delete card.dataset.bossCard;
    delete card.dataset.bossKey;
    card.className = `v3-event-card outcome ${outcome}`;
    card.dataset.eventOutcome = outcome;
    card.replaceChildren(
      el('span', 'v3-event-eyebrow', `${name}${tag ? ` · ${tag}` : ''}`),
      el('b', 'v3-event-name', OUTCOME_NAME[outcome]),
      el('span', 'v3-event-bonus', bonus ? `+${bonus.toLocaleString()} bonus` : outcome === 'broken' ? 'No bonus' : ''),
      ...(restored ? [el('span', 'v3-event-restored', 'All lives restored')] : []),
    );
    if (restored) card.dataset.restored = '1';
    else delete card.dataset.restored;
    this.audio.ui('notice');
    this.flashEventCard(3600);
  }

  /** The boss intro (log v30): its cards on the event card, one after
   *  another, each popping in, timed on the wave's own clock (so a pause or
   *  the speed slider moves them with the calm). */
  private startBossIntro(g: Game, id: EventId, cards: IntroCard[]): void {
    this.eventCardT += 1;
    this.bossIntro = { wave: g.wave, id, cards, shown: -1 };
    this.tickBossIntro(g);
  }

  private tickBossIntro(g: Game): void {
    const bi = this.bossIntro;
    if (!bi) return;
    const card = this.eventCard;
    const t = g.waveT;
    const last = bi.cards[bi.cards.length - 1];
    if (g.wave !== bi.wave || g.phase !== 'wave' || t >= last.until) {
      this.bossIntro = null;
      card.classList.remove('show', 'pop');
      return;
    }
    let k = -1;
    for (let i = 0; i < bi.cards.length; i++) if (t >= bi.cards[i].at) k = i;
    if (k < 0 || k === bi.shown) return;
    bi.shown = k;
    const c = bi.cards[k];
    const rules = el('span', 'v3-event-rules');
    for (const r of EVENTS[bi.id].rules) rules.append(el('i', '', RULE_TEXT[r]));
    card.className = `v3-event-card boss-intro ${c.key}`;
    card.dataset.eventCard = bi.id;
    card.dataset.bossCard = `${k + 1}/${bi.cards.length}`;
    card.dataset.bossKey = c.key;
    delete card.dataset.eventOutcome;
    card.replaceChildren(
      ...(c.eyebrow ? [el('span', 'v3-event-eyebrow', c.eyebrow)] : []),
      el('b', 'v3-event-name', c.title),
      ...(c.key === 'name' && rules.childElementCount ? [rules] : []),
      ...(c.sub ? [el('span', 'v3-event-boss', c.sub)] : []),
      ...(c.note ? [el('span', 'v3-event-note', c.note)] : []),
    );
    // A pop-in for each card: the animation restarts on every new card.
    void card.offsetWidth;
    card.classList.add('show', 'pop');
    if (k > 0) this.audio.ui('notice');
  }

  private flashEventCard(ms: number): void {
    const card = this.eventCard;
    const t = ++this.eventCardT;
    requestAnimationFrame(() => card.classList.add('show'));
    setTimeout(() => {
      if (this.eventCardT === t) card.classList.remove('show');
    }, ms);
  }

  private hideEventCard(): void {
    this.eventCardT += 1;
    this.bossIntro = null;
    this.eventCard.classList.remove('show');
  }

  /** Lee of Marrow's radar tower, explained the first time it locks on to a
   *  threat, when its lock boxes show what it does (playtest, wave 5: "Not
   *  really sure what that radar tower is even doing"). It used to be a
   *  wave-1 notice, lost among wave 1's own. */
  private radarHint(g: Game): void {
    if (this.radarShown || g.phase !== 'wave' || this.playback) return;
    const post = g.map.posts?.find((p) => p.kind === 'radar');
    if (!post || !g.threats.some((t) => tracked(g, t))) return;
    this.radarShown = true;
    // A New player tip, the tower glowing (the notifications round).
    if (this.explain('post:radar', 'tip')) this.showTip({ id: 'radar', title: 'Your radar tower', sub: 'Drones and missiles in its sweep are slowed. Missiles will go for it.', target: () => ({ x: post.x, y: post.y, r: 40 }) });
  }

  /** Test Lab round 1 ("make the projectiles red ... then we can mention to
   *  the player: red projectiles you just cannot intercept"): the first red
   *  shot in the air in a run gets a New player tip, the shot glowing. */
  private redHint(g: Game): void {
    if (this.redShown || g.phase !== 'wave' || this.playback) return;
    if (!redShots(g).length) return;
    this.redShown = true;
    if (this.explain('munition:red', 'tip'))
      this.showTip({
        id: 'red-shots',
        title: 'Red shots can\'t be stopped',
        sub: 'Hit the launcher instead.',
        target: (gg) => {
          const s = redShots(gg)[0];
          return s ? { x: s.x, y: s.y, r: 30 } : null;
        },
      });
  }

  /** A raid on its way: the siren (the bases' rings on the map say which
   *  ones will fire). The notifications round cut its "SWARM INBOUND" card
   *  (the player: "I think we have enough visual warnings"); the sound
   *  stays. Asked every frame: once a raid. */
  private raidCue(g: Game): void {
    const w = raidWarning(g);
    if (!w || this.beat) return;
    const raid = w.raid;
    const key = `raid-${g.wave}-${raid.at}`;
    if (!this.raidSounded.has(key)) {
      // The siren for a wave's first raid; a short ping for the rest.
      this.audio.ui(raid === g.raids[0] ? 'raid.warning' : 'raid.next');
      this.raidSounded.add(key);
    }
  }

  /** The power-up countdowns in the dock; rebuilt only when a number changes. */
  private syncTimers(g: Game | null): void {
    const chips: [string, number, string][] = [];
    if (g && g.phase === 'wave') {
      // The loaded weapon's seconds show on its own chip in the right rail;
      // a second copy here pushed the power-ups up over the note button
      // (playthrough round).
      if (g.overdriveT > 0) chips.push(['OVERDRIVE', g.overdriveT, PICKUP_COLORS.overdrive]);
      if (g.warpT > 0) chips.push(['TIME WARP', g.warpT, PICKUP_COLORS.timewarp]);
      if (g.shieldT > 0) chips.push(['SHIELD', g.shieldT, PICKUP_COLORS.shield]);
      if (g.steamT > 0) chips.push(['FULL STEAM', g.steamT, PICKUP_COLORS.steam]);
      if (g.flareT > 0) chips.push(['STAR SHELL', g.flareT, PICKUP_COLORS.starshell]);
      // Wild Card's passive (Test Lab round 8): what it brought, and for how long.
      const wp = g.wildPassive;
      if (wp) chips.push([SHORT_NAME[wp.id][wp.level >= ABILITY_MAX ? 1 : 0], wp.t, ICON_COLOR[wp.id]]);
    }
    const key = chips.map(([l, t]) => `${l}${Math.ceil(t)}`).join();
    if (key === this.timersKey) return;
    this.timersKey = key;
    this.timers.replaceChildren(
      ...chips.map(([label, t, color]) => {
        const chip = el('div', 'v2-timer');
        chip.style.setProperty('--chip', color);
        chip.append(el('span', '', label), el('b', '', `${Math.ceil(t)}`));
        return chip;
      }),
    );
  }

  /** The enemy's launchers on the screen, as boxes (screen px) the call-out
   *  cards keep off (log v76): every shore pad, rig and cove, the ground
   *  trucks and siege guns, the submarines on the surface, and the carrier. */
  private dodging = true;

  private launcherBoxes(g: Game): Box[] {
    const out: Box[] = [];
    const add = (x: number, y: number, hx: number, hy: number) =>
      out.push({ x0: this.offX + (x - hx) * this.scale, y0: this.offY + (y - hy) * this.scale, x1: this.offX + (x + hx) * this.scale, y1: this.offY + (y + hy) * this.scale });
    for (const b of g.map.bases) if (!b.generator) add(b.x, b.y, b.rig || b.core ? 44 : 34, b.rig || b.core ? 44 : 29);
    for (const r of g.raiders) {
      if (r.kind === 'sub') {
        if (r.state === 'surface' || r.state === 'fire') add(r.x, r.y, 36, 20);
      } else add(r.x, r.y, 38, 38);
    }
    for (const t of g.threats) {
      if (t.dead) continue;
      if (t.kind === 'rocketTruck') add(t.x, t.y, 38, 38);
      else if (t.kind === 'siege') add(t.x, t.y, 32, 27);
    }
    const c = g.map.carrier;
    add(c.x, c.y, CARRIER.halfLength + 6, CARRIER.halfBeam + 22);
    return out;
  }

  /** The call-out stack sits in the corner by CSS; here, one card at a time
   *  where two would reach the carrier (its deck and the rack above it). */
  private placeBanner(): void {
    const c = this.game?.map.carrier;
    if (!c) return;
    const at = (x: number, y: number) => [this.offX + x * this.scale, this.offY + y * this.scale];
    const [x0, y0] = at(c.x - CARRIER.halfLength - 6, c.y - CARRIER.halfBeam - 22);
    const [x1, y1] = at(c.x + CARRIER.halfLength + 6, c.y + CARRIER.halfBeam + 4);
    this.alerts.place({ x0, y0, x1, y1 });
  }

  /** Is the campaign played with the Test Lab's tools (log v79)? A setting of
   *  the player's (Test Lab, Tools, or Settings), off until turned on, and
   *  never in the store build. */
  private toolsOn(): boolean {
    return !STORE && this.labProgress.campaignTools === true;
  }

  /** Turn the campaign's Test Lab tools on or off. On, the playtest notes
   *  and ratings come on too (they are part of the tools). A run in play
   *  keeps what it started with; the next run follows the setting. */
  private setTools(on: boolean): void {
    this.labProgress.campaignTools = on;
    saveLabProgress(this.labProgress);
    if (on && !this.notesOn) {
      this.notesOn = true;
      setNotesEnabled(true);
      this.root.classList.add('notes');
    }
  }

  /** Does this run bank Scrap (and Armory cards)? Not Free Play, the Test
   *  Lab, a replay or a developer's run. */
  private earnsScrap(): boolean {
    return !this.dev && !this.free && !this.labRun && !this.tools && !this.playback;
  }

  /** The Scrap a run has earned so far from its waves, boss rounds and the
   *  clear (the first-clear bonus and duplicate cards come at the end). */
  private runScrap(g: Game): ScrapEarned {
    return scrapFor(scrapTally(g.history, RULES.wavesToClear, lastWave(g)), g.cleared, false, 0, armoryLevel(g.armory, 'salvage'));
  }

  /** The counter's two lines for the game in play (data/events.ts
   *  waveCountParts): ["WAVE", "3 of 10"], ["BOSS", "1/3"]. */
  private waveParts(g: Game): [string, string] {
    const boss = g.event && !g.event.bonus && g.event.runs > 1 ? { run: g.event.run, runs: g.event.runs } : null;
    // A Test Lab event card's single run counts as itself ("WAVE 11").
    const lone = !!g.event && !g.event.bonus && !boss;
    const [head, count] = waveCountParts(g.wave, { boss, bonus: !!g.event?.bonus, endless: g.endless || lone });
    return [head, head === 'BONUS' ? 'WAVE' : count];
  }

  /** The same in words: "Wave 3 of 10", "Boss 1/3". */
  private waveText(g: Game): string {
    const boss = g.event && !g.event.bonus && g.event.runs > 1 ? { run: g.event.run, runs: g.event.runs } : null;
    const lone = !!g.event && !g.event.bonus && !boss;
    return waveCount(g.wave, { boss, bonus: !!g.event?.bonus, endless: g.endless || lone });
  }

  /** The golden bomb tapped: the Nuke's blast, logged ('n'). Not while the
   *  bot has the controls or a replay plays. */
  private tapGoldBomb(): void {
    const g = this.game;
    if (!g || this.paused || this.playback || (this.bot && this.control === 'bot')) return;
    if (this.rec?.goldBomb()) this.syncGoldBomb(g);
  }

  /** The golden bomb's button: shown while the run has one left. */
  private syncGoldBomb(g: Game): void {
    const show = g.bombsLeft > 0 && (g.phase === 'wave' || g.phase === 'draft');
    if (this.bombBtn.hidden === show) this.bombBtn.hidden = !show;
    const off = g.phase !== 'wave' || !!this.playback || (!!this.bot && this.control === 'bot');
    if (this.bombBtn.disabled !== off) this.bombBtn.disabled = off;
  }

  private renderHud(g: Game): void {
    this.syncGoldBomb(g);
    // A new player's training wave: no speed button until it's over (the
    // logs: the first thing a new player pressed was 2×).
    this.speedSlider.el.style.visibility = inTraining(g) && !this.playback ? 'hidden' : '';
    if (this.commandBtns.length) this.renderCommands(g);
    // Lifeboats (Armory): each extra life is one more pip, drawn as a
    // lifeboat's (orange), after the run's own.
    const sunk = shipsSunk(g);
    const base = g.tempo.lossLimit;
    const pips = Array.from({ length: lossLimit(g) }, (_, i) => {
      const boat = i >= base ? ' life' : '';
      return i < sunk ? `<i class="lost${boat}"></i>` : i === sunk && this.danger ? `<i class="next${boat}"></i>` : `<i${boat ? ' class="life"' : ''}></i>`;
    }).join('');
    // A bonus wave is not one of the map's: the counter says so. A run of
    // the map's ending is a boss round (round 11): "BOSS 1/3".
    // The 2026-11-20 playtest: "Wave 3 of 10" on every map, and a boss
    // round as one ("BOSS 1/3", round 12: was "Round 1 of 3", which
    // wrapped), never "11/13".
    const [waveHead, waveLabel] = this.waveParts(g);
    const scrap = this.earnsScrap() ? this.runScrap(g).total : null;
    const html =
      `<span class="v3-hud-wave" data-wave-count="${waveHead} ${waveLabel}"><b>${waveHead}</b>${waveLabel}</span>` +
      `<span><b>SCORE</b>${g.score.toLocaleString()}</span>` +
      // Scrap so far (the Armory overhaul): a read-out like the score,
      // nothing to tap. Only a run that banks it shows it.
      (scrap !== null ? `<span class="v3-hud-scrap" data-scrap="${scrap}"><b>SCRAP</b>${scrap.toLocaleString()}</span>` : '') +
      `<span class="v2-hud-lost" data-sunk="${sunk}" data-limit="${lossLimit(g)}"><b>SUNK</b><em>${pips}</em></span>` +
      (this.free || this.labRun ? `<span class="v2-hud-dev">${this.labRun ? 'TEST LAB' : 'FREE PLAY'}</span>` : '') +
      (this.tools ? '<span class="v2-hud-dev v3-hud-tools" data-tools-hud="1">LAB TOOLS</span>' : '') +
      (this.skips ? '<span class="v2-hud-dev v3-hud-tools" data-skips-hud="1">SKIP KEYS</span>' : '') +
      (this.labWatch ? `<span class="v2-hud-dev v3-hud-watch" data-watch-hud="${this.control}">WATCH · ${this.control === 'bot' ? 'BOT' : 'YOU'}</span>` : '') +
      (this.playback ? '<span class="v2-hud-dev v3-hud-replay">▶ REPLAY</span>' : '') +
      (this.dev ? `<span class="v2-hud-dev">DEV ${DEV_PRESETS[this.devSettings.preset].label}${this.bot ? ` · WATCH${this.bot.persona.id === YOU.id ? '' : ` · ${(this.bot.persona.label ?? this.bot.persona.id).toUpperCase()}`}` : ''}</span>` : '');
    // Reading innerHTML serializes the HUD tree even on unchanged frames.
    if (this.hudMarkup !== html) this.hud.innerHTML = this.hudMarkup = html;
  }

  // -------------------------------------------------------------------------
  // Screens

  private onPhase(g: Game): void {
    const from = this.lastPhase;
    this.lastPhase = g.phase;
    if (g.phase === 'wave') {
      this.beat = null;
      // (A pause made before the run's first frame keeps its menu.)
      if (!this.paused) this.hideOverlay();
    } else if (g.phase === 'draft') {
      this.draftWave = g.wave;
      this.saveProgress();
      // A bounty run banks each wave cleared, so its score climbs as it goes.
      if (BETA_SHARE && this.rec && this.rec.game === g) bankBounty(this.rec.log.id, g);
      // Straight out of a wave: a beat first. A dev stride's second draft
      // (draft → draft) comes up at once.
      if (from === 'wave' && this.skipJump) {
        // A skipped wave: nothing to clear, straight to its draft.
        this.skipJump = false;
        this.openWaveRate(g);
      } else if (from === 'wave') {
        this.startBeat('clear', CLEAR_BEAT);
      } else this.openDraft(g);
    } else if (g.phase === 'won' || g.phase === 'lost') {
      // Over: nothing left to continue (endless, after a win, isn't kept).
      if (this.rec) clearRun(this.rec.log.id);
      this.startBeat(g.phase, g.phase === 'won' ? WON_BEAT : LOST_BEAT);
    }
  }

  /** Between a wave's end and its draft: the optional "Rate wave N"
   *  screen (the 2026-11-20 playtest: "move this mid round review to be its
   *  own page as I miss it at the bottom of the draft page"), where the
   *  draft showed its row (waveRateEl). Skip or Next goes on to the draft;
   *  each tap is in the log already. Anywhere else, the draft at once. */
  private openWaveRate(g: Game): void {
    const skipped = g.history[g.history.length - 1]?.wave !== g.wave;
    const row = this.waveRateEl(g, skipped);
    if (!row) {
      this.openDraft(g);
      return;
    }
    const wave = g.wave;
    const go = () => {
      if (this.game === g && g.phase === 'draft' && g.wave === wave && this.overlay.dataset.screen === 'rate') this.openDraft(g);
    };
    const head = el('div', 'v2-draft-head');
    head.append(el('span', 'v2-draft-eyebrow', `Wave ${wave} cleared`), el('h2', '', `Rate wave ${wave}`), el('p', 'v2-sub v3-rate-sub', 'Optional: tap what fits, it is saved as you go.'));
    // A test's full map run: Done here too, as on its draft.
    if (this.labRun && g.lab) {
      const done = labDoneButton(() => this.showLabVerdict('done'), g.lab.waves, labWaves(g.lab));
      done.classList.add('v3-draft-done');
      head.append(done);
    }
    const skip = button('Skip', 'v2-btn v3-rate-skip', go);
    skip.dataset.rateSkip = '1';
    const next = button('Next', 'v2-btn primary v3-rate-next', go);
    next.dataset.rateNext = '1';
    const actions = el('div', 'v3-rate-actions');
    actions.append(skip, next);
    this.showOverlay('v3-rate', [head, row, actions]);
  }

  private openDraft(g: Game): void {
    this.showDraft(g);
    this.audio.ui('draft.open');
    this.armDraft();
    if (this.bot && this.control === 'bot') this.botDraft(g);
  }

  /** A hand just dealt (the draft, or Quartermaster's re-roll) takes taps
   *  once armed (style.css: no pointer events before). */
  private armDraft(): void {
    this.draftShownAt = performance.now();
    const panel = this.overlay.querySelector<HTMLElement>('.v2-draft');
    setTimeout(() => panel && (panel.dataset.armed = '1'), DRAFT_ARM_MS);
  }

  /** Hold the field for a moment before the next screen. Watching the bot
   *  fast, the beat shortens with the speed. */
  private startBeat(kind: 'clear' | 'won' | 'lost', seconds: number): void {
    const g = this.game!;
    const dur = this.bot && this.control === 'bot' ? seconds / Math.sqrt(Math.max(1, this.speed)) : seconds;
    this.hold = null;
    this.dropGesture();
    let focus = { x: g.map.carrier.x, y: g.map.carrier.y };
    if (kind === 'lost') {
      // Zoom in on the final blow: the carrier if it went down, else the
      // last ship to sink.
      const sink = [...g.fx].reverse().find((f) => f.kind === 'sink');
      if (g.carrierHp > 0 && sink) focus = { x: sink.x, y: sink.y };
      this.shake = 24;
      this.alerts.clear();
      this.tips.queue.clear();
      this.root.classList.add('finale');
      this.setStamp('lost', g.carrierHp <= 0 ? 'CARRIER DOWN' : 'CONVOY LOST');
    } else {
      // Round 13: a win gets a stamp too, the same slam as a loss's.
      const last = g.history[g.history.length - 1];
      const wave = last?.wave ?? g.wave;
      this.alerts.clear();
      this.tips.queue.clear();
      if (kind === 'won') this.setStamp('won', 'MAP CLEARED', wave > RULES.wavesToClear ? 'Every wave and boss round survived' : `All ${wave} waves survived`);
      // Log v102: wave 10 survived clears the map; the boss rounds a bonus.
      else if (g.cleared && bonusRule(g) && wave === RULES.wavesToClear) this.setStamp('won', 'MAP CLEARED', `All ${wave} waves survived`);
      else this.setStamp('won', `WAVE ${wave} CLEARED`, waveClearedSub(wave, g.history, shipsSunk(g), lossLimit(g)));
      // A bounty run: what the wave added to the bounty score.
      if (BETA_SHARE && kind === 'clear' && this.rec && this.rec.game === g) {
        const line = bountyStampLine(this.rec.log.id, g);
        if (line) this.stamp.append(el('span', 'v2-stamp-sub v3-stamp-bounty', line));
      }
      requestAnimationFrame(() => this.stamp.classList.add('show'));
    }
    this.beat = { kind, t: performance.now(), dur, focus };
    this.audio.ui(kind === 'lost' ? 'run.lost' : kind === 'won' ? 'map.cleared' : 'wave.cleared');
    if (kind === 'won') haptic('success');
  }

  /** The stamp across the field: red for a loss, gold for a cleared wave. */
  private setStamp(kind: 'lost' | 'won', text: string, sub = ''): void {
    this.stamp.classList.toggle('cleared', kind === 'won');
    this.stamp.replaceChildren(el('span', 'v2-stamp-main', text), ...(sub ? [el('span', 'v2-stamp-sub', sub)] : []));
  }

  /** Per frame while a beat runs: the loss finale's slow motion, zoom and
   *  fade to grey. */
  private runBeat(now: number, real: number): void {
    const b = this.beat!;
    const g = this.game!;
    const e = (now - b.t) / 1000;
    // Explosions and sinkings play on (slowly, for a loss) while the field
    // holds; the sim itself has stopped, so the log is untouched.
    const rate = b.kind === 'lost' ? 0.3 : 1;
    for (const f of g.fx) f.age += real * rate;
    g.fx = g.fx.filter((f) => f.age < f.life);
    if (b.kind === 'lost') {
      const k = Math.min(1, e / (b.dur * 0.6));
      const ease = 1 - (1 - k) ** 3;
      this.zoom = { z: 1 + 0.4 * ease, x: b.focus.x, y: b.focus.y, pull: 0.6 * ease };
      this.canvas.style.filter = `grayscale(${(0.85 * ease).toFixed(3)}) brightness(${(1 - 0.25 * ease).toFixed(3)})`;
      this.vignette.style.opacity = String(Math.min(1, e / 0.5));
      this.stamp.classList.toggle('show', e > b.dur * 0.3);
    }
    if (e >= b.dur) this.finishBeat();
  }

  private finishBeat(): void {
    const b = this.beat;
    const g = this.game;
    if (!b || !g) return;
    this.beat = null;
    this.stamp.classList.remove('show');
    if (b.kind === 'clear') {
      // A test that has run its length goes to its verdict, not a draft;
      // and a draft never covers a verdict sheet already up (Done tapped as
      // the wave ended).
      if (this.labRun && labDone(g)) this.showLabVerdict('length');
      else if (g.phase === 'draft' && this.overlay.dataset.screen !== 'lab-verdict') this.openWaveRate(g);
    } else if (this.labRun) this.showLabVerdict(b.kind === 'lost' ? 'lost' : 'length');
    else this.showResult(g, b.kind === 'won');
  }

  /** One more loss and the run is over: the last ship, or a carrier at a
   *  quarter of its hull. The screen's edge beats red and the last empty
   *  pip blinks; a banner says so once, on the way in. */
  private syncDanger(g: Game): void {
    const lastShip = lossLimit(g) - shipsSunk(g) <= 1;
    const carrier = g.carrierHp <= Math.ceil(g.stats.carrierHp * 0.25);
    const on = g.phase === 'wave' && !this.beat && (lastShip || carrier);
    // The last ship gets its alert; a critical carrier's klaxon is a loop
    // (audio/state.ts) that runs as long as the danger does.
    if (on && !this.danger)
      this.showBanner(lastShip ? 'LAST SHIP' : 'CARRIER CRITICAL', lastShip ? 'One more loss and the convoy is lost.' : 'One more hit could sink the carrier.', { kind: 'alert', key: 'danger' }, lastShip ? 'last.ship' : null);
    if (on !== this.danger) {
      this.danger = on;
      this.root.classList.toggle('danger', on);
    }
  }

  /** Back to a clean field (a new run, the menu). */
  /** Put this map behind the screens around a run (a new quiet game if it
   *  changed). */
  private setBackdrop(id: MapId): void {
    if (this.backdropId === id && this.backdrop) return;
    const g = quietGame(id);
    // Start with the convoy already under way.
    for (let i = 0; i < 60 * 12; i++) {
      step(g, DT);
      if (i % 60 === 0) calm(g);
    }
    calm(g);
    this.backdrop = g;
    this.backdropId = id;
    this.backdropAcc = 0;
    this.drawnKey = '';
  }

  /** The backdrop runs at a stately 0.7× and is kept clear of anything a
   *  map's own features put in the air. */
  private stepBackdrop(real: number): void {
    const g = this.backdrop!;
    this.backdropAcc += real * 0.7;
    // Two steps at a time: it moves (and is redrawn) at 30 fps at most,
    // which is plenty for ships at sea and half the work for a phone.
    if (this.backdropAcc < DT * 2) return;
    let n = 0;
    while (this.backdropAcc >= DT && n < 6) {
      step(g, DT);
      this.backdropAcc -= DT;
      n++;
    }
    if (n >= 6) this.backdropAcc = 0;
    if (g.threats.length || g.fx.length || g.events.length || g.pickups.length) calm(g);
    // A quiet game never ends, but should one ever stop, start it again.
    if (g.phase !== 'wave') this.backdropId = null;
    if (!this.backdropId && this.backdrop) this.setBackdrop(g.map.id);
  }

  /** Off the field for good: the run (if any) is logged and let go. */
  private leaveRun(): void {
    this.resetFinale();
    this.endLabRun();
    this.root.querySelector('.v3-lab-back')?.remove();
    if (this.rec) this.endRun(this.game?.phase === 'won' ? 'won' : 'quit');
    this.rec = null;
    this.tools = null;
    this.skips = false;
    this.root.classList.remove('tools-on');
    this.game = null;
    this.lastPhase = null;
    this.root.classList.remove('playing');
  }

  private resetFinale(): void {
    this.beat = null;
    this.hideEventCard();
    this.alerts.clear();
    this.tips.queue.clear();
    this.hitStop = 0;
    this.danger = false;
    this.root.classList.remove('danger');
    this.zoom = { z: 1, x: 800, y: 450, pull: 0 };
    this.canvas.style.filter = '';
    this.vignette.style.opacity = '0';
    this.stamp.classList.remove('show');
    this.root.classList.remove('finale');
  }

  private showMenu(): void {
    this.leaveRun();
    // A briefing's "Rebuilt" notice is said once: gone when it is left.
    this.rebuiltShown = null;
    // Twenty maps in four chapters of five: the menu shows one chapter at a
    // time, five picture cards in one row, with a tab per chapter.
    const p = this.progress;
    // The store build: chapters past the free one also need the unlock.
    const bought = (id: MapId) => chapterOwned(chapterOf(id));
    // (The Test Lab's tools open every map, as developer mode does.)
    // The portal look opens every map it shows from the start (portalOpen).
    const unlocked = (id: MapId) => isUnlocked(p, id) || portalOpen(id);
    const open = (id: MapId) => this.dev || this.toolsOn() || (unlocked(id) && bought(id));
    if (!this.menuChapter) {
      const furthest = shownMaps().reverse().find(open) ?? MAP_ORDER[0];
      this.menuChapter = chapterOf(furthest);
    }
    if (!shownChapters().some((c) => c.n === this.menuChapter)) this.menuChapter = 1;
    const tabs = el('div', 'v3-chapter-tabs');
    tabs.setAttribute('role', 'tablist');
    // The portal look shows only the chapters it plays (platform/portal.ts).
    for (const c of shownChapters()) {
      const maps = MAP_ORDER.slice((c.n - 1) * 5, c.n * 5);
      const shut = !open(maps[0]);
      const forSale = !chapterOwned(c.n);
      const tab = button('', `v3-chapter-tab${c.n === this.menuChapter ? ' on' : ''}${shut ? ' locked' : ''}`, () => {
        if (c.n === this.menuChapter) return;
        this.audio.ui('armory.tab');
        this.menuChapter = c.n;
        this.showMenu();
      });
      tab.dataset.chapter = String(c.n);
      tab.dataset.sfx = 'tab';
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(c.n === this.menuChapter));
      // An open chapter shows how much of it is cleared; a shut one, a lock.
      const done = maps.filter((m) => p.cleared.includes(m)).length;
      const tail = el('i', 'v3-chapter-tail');
      if (shut || forSale) tail.innerHTML = chromeSvg('lock', 13);
      else tail.textContent = `${done}/5`;
      tab.append(el('b', '', `${c.n}`), el('span', '', c.name), tail);
      tabs.append(tab);
    }
    const toast = el('div', 'v3-menu-toast');
    toast.setAttribute('role', 'status');
    // The one-time Armory rebase says so once, in the menu's own toast.
    if (p.economyNotice) {
      p.economyNotice = false;
      saveProgress(p);
      toast.textContent = REBASE_NOTICE;
      toast.classList.add('show', 'long');
      toast.dataset.economyRebased = '1';
      uploadJournalSoon(() => ({ build: __BUILD__, device: this.deviceInfo() }), () => !!this.rec && this.journalRun !== null);
    } else {
      // A carrier skin unlocked and not yet said (a save that had cleared
      // its chapter before skins came in, or a result screen not seen).
      const news = skinNews(p);
      if (news.length) {
        markSkinsSeen(p, news);
        toast.textContent = `New carrier skin: ${news.map((id) => SKINS[id].name).join(', ')}. Apply it in the Armory's Paint tab.`;
        toast.classList.add('show', 'long');
        toast.dataset.skinUnlocked = news.join(' ');
      }
    }
    const shown = MAP_ORDER.map((id, i) => ({ id, i })).filter(({ id }) => chapterOf(id) === this.menuChapter);
    const firstNew = shown.find(({ id }) => !p.best[id])?.id ?? null;
    const cards = shown.map(({ id, i }, k) => {
      const m = MAPS[id];
      const locked = !open(id);
      const forSale = !this.dev && !this.toolsOn() && !bought(id);
      const best = p.best[id];
      const cleared = p.cleared.includes(id);
      // NEW marks the maps the save itself has opened and not yet played
      // (developer mode opens every map; those aren't new to the player).
      // (The portal look, with all ten open: NEW only on the first map not
      // played yet, so it still points the way.)
      const fresh = !locked && !best && (PORTAL ? id === firstNew : isUnlocked(p, id));
      const card = button('', `v2-map-card${locked ? ' locked' : ''}${fresh ? ' next' : ''}`, () => {
        if (!locked) {
          this.prepare(id);
          return;
        }
        if (forSale && chapterComingSoon(chapterOf(id))) {
          // The web beta: nothing to buy, the chapter just isn't in it yet.
          toast.textContent = `${CHAPTERS[chapterOf(id) - 1]?.name ?? 'This chapter'} is coming soon`;
          toast.classList.remove('show');
          void toast.offsetWidth;
          toast.classList.add('show');
          return;
        }
        if (forSale) {
          this.showUnlock();
          return;
        }
        // A locked map says why only when asked: a shake and one line.
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
        toast.textContent = `Clear ${MAPS[MAP_ORDER[i - 1]].name} to open ${m.name}`;
        toast.classList.remove('show');
        void toast.offsetWidth;
        toast.classList.add('show');
      });
      if (forSale && chapterComingSoon(chapterOf(id))) card.setAttribute('aria-label', `${m.name}, coming soon`);
      else if (forSale) card.setAttribute('aria-label', `${m.name}, part of the full game`);
      else if (locked) card.setAttribute('aria-label', `${m.name}, locked: clear ${MAPS[MAP_ORDER[i - 1]].name} to open it`);
      card.dataset.map = id;
      card.style.setProperty('--i', String(k));
      const pic = el('span', 'v3-map-pic');
      const url = thumbNow(id);
      const img = el('img');
      img.alt = '';
      img.decoding = 'async';
      if (url) img.src = url;
      else {
        pic.classList.add('loading');
        void mapThumb(id).then((u) => {
          if (!u) return;
          img.src = u;
          pic.classList.remove('loading');
        });
      }
      pic.append(img);
      if (locked) pic.insertAdjacentHTML('beforeend', `<span class="v3-map-lock">${chromeSvg('lock', 22)}</span>`);
      if (fresh) pic.append(el('span', 'v3-map-flag', 'NEW'));
      if (forSale && k === 0) pic.append(el('span', 'v3-map-flag v3-full-flag', chapterComingSoon(chapterOf(id)) ? 'COMING SOON' : 'FULL GAME'));
      const status = el('span', 'v2-map-best');
      if (best || cleared) {
        // Art round 4 (the player: "show what the max level they currently
        // made it ... and then it should be a symbol to whether or not they
        // beat the boss waves"): the furthest wave ("Best: wave 7", or "Wave
        // 10 cleared") and, on a map with boss rounds, a skull lit once they
        // are beaten (Progress.bonus), in the picture's corner (a phone's
        // card has no width for it on the line). The best score stays in
        // the line's label.
        const won = !!EVENT_MAPS[id] && bonusWonOn(p, id);
        const reach = el('span', 'v3-map-reach');
        if (cleared) reach.innerHTML = `${chromeSvg('check', 12)} Wave ${RULES.wavesToClear} cleared`;
        else reach.textContent = `Best: wave ${Math.min(best!.wave, RULES.wavesToClear)}`;
        status.append(reach);
        if (EVENT_MAPS[id]) {
          const skull = el('span', `v3-boss-mark v3-map-boss${won ? ' won' : ''}`);
          skull.innerHTML = chromeSvg('skull', 15);
          skull.title = won ? 'Boss rounds beaten' : 'Boss rounds not beaten yet';
          skull.setAttribute('aria-label', skull.title);
          skull.setAttribute('role', 'img');
          skull.dataset.boss = won ? 'won' : 'not-yet';
          pic.append(skull);
          status.dataset.bonus = won ? 'won' : 'not-yet';
        }
        if (best) status.title = `Best score ${best.score.toLocaleString()}`;
        status.dataset.reach = cleared ? 'cleared' : String(best!.wave);
        status.classList.toggle('cleared', cleared);
      }
      const name = el('span', 'v3-map-name');
      name.append(el('span', 'v2-map-num', `${i + 1}`), el('strong', '', m.name));
      card.append(pic, name, status);
      return card;
    });
    const grid = el('div', 'v2-map-grid');
    grid.append(...cards);
    // Behind the menu: the chapter's new map, else its furthest open one,
    // else the furthest map open anywhere.
    const here = shown.map(({ id }) => id);
    const behind =
      here.find((id) => unlocked(id) && !p.best[id]) ?? [...here].reverse().find((id) => unlocked(id)) ?? [...MAP_ORDER].reverse().find((id) => unlocked(id)) ?? MAP_ORDER[0];
    this.setBackdrop(behind);
    // The top bar: the Armory, Free Play, Settings (and the note button
    // while playtest notes are on), all one style.
    const bar = el('div', 'v3-menu-bar');
    // The command room's status line (UI overhaul): the sector on the
    // screen and how much of the strait is secured.
    const status = el('div', 'v3-cic-status');
    status.setAttribute('aria-hidden', 'true');
    const sector = CHAPTERS.find((c) => c.n === this.menuChapter);
    status.append(el('i', 'v3-led live'), el('b', '', 'CIC'), el('span', '', `SECTOR ${this.menuChapter} · ${sector?.name ?? ''}`), el('span', 'v3-cic-dim', `${p.cleared.filter(mapShown).length}/${shownMaps().filter((m) => !chapterComingSoon(chapterOf(m))).length} SECURED`));
    bar.append(status);
    const armory = button('', 'v3-top-btn v3-armory-btn', () => this.showArmory());
    armory.innerHTML = `${chromeSvg('anchor')}<span>Armory</span>`;
    // The different cards held, not every find (the Dec 5 playtest: "it
    // should be the count of the types of cards found out of the total").
    const kinds = cardKinds(p.armory);
    const count = el('b', 'v3-count', String(kinds));
    armory.append(count);
    armory.setAttribute('aria-label', `Armory, ${kinds} of ${ARMORY_ORDER.length} cards found`);
    armory.dataset.cards = String(kinds);
    armory.dataset.finds = String(p.cards);
    // Scrap banked for a level: the count lights amber.
    armory.dataset.scrap = String(p.scrap);
    armory.classList.toggle('v3-can-level', this.canLevel());
    const settings = button('', 'v3-top-btn icon v2-settings-btn', () => this.showSettings());
    settings.innerHTML = chromeSvg('gear', 20);
    settings.setAttribute('aria-label', 'Settings');
    bar.append(armory);
    // The web beta's bounty runs (docs/BOUNTY.md): the X handle sits behind
    // one small button (the handle once set), not on the menu itself.
    if (BETA_SHARE) {
      const bounty = button('', 'v3-top-btn v3-bounty-btn', () => openBountySheet(this.root, () => this.showMenu()));
      bounty.innerHTML = `${chromeSvg('target', 16)}<span></span>`;
      bounty.querySelector('span')!.textContent = bountyLabel();
      bounty.dataset.bounty = '1';
      if (bountyHandle()) bounty.dataset.handle = bountyHandle()!;
      bounty.setAttribute('aria-label', 'Bounty runs: your X handle');
      bar.append(bounty);
    }
    // Free Play's any-map, any-weapon setup is a test tool: not in the web beta.
    if (!BETA) {
      const freePlay = button('', 'v3-top-btn v3-free-btn', () => this.showFreePlay());
      freePlay.innerHTML = `${chromeSvg('play', 16)}<span>Free Play</span>`;
      freePlay.dataset.freePlay = '1';
      bar.append(freePlay);
    }
    // The Test Lab: test builds only (the player's answer: hidden in the
    // App Store build).
    if (!STORE) {
      const lab = button('', 'v3-top-btn v3-lab-btn', () => this.showLab());
      lab.innerHTML = `${chromeSvg('note', 16)}<span>Test Lab</span>`;
      lab.dataset.lab = '1';
      bar.append(lab);
    }
    if (this.notesOn) {
      const note = button('', 'v3-top-btn v3-menu-note', () => this.openMenuNote());
      note.innerHTML = `${chromeSvg('note', 17)}<span>Note</span>`;
      bar.append(note);
    }
    // The web beta: a feedback button beside Settings, for notes that aren't
    // about one run (the same box and log as the pause and end screens).
    if (BETA_SHARE) {
      const fb = button('', 'v3-top-btn icon v3-menu-feedback', () => openFeedback(this.root, { where: 'menu' }, () => this.showMenu()));
      fb.innerHTML = chromeSvg('chat', 20);
      fb.setAttribute('aria-label', 'Send feedback');
      fb.dataset.menuFeedback = '1';
      bar.append(fb);
    }
    bar.append(settings);
    // The older builds (the classic game, V2) are off the menu: Settings'
    // Developer card links them, on the developer route only (UI overhaul).
    const title = el('div', 'v3-title');
    title.innerHTML = MARK_SVG;
    const words = el('div', 'v3-title-words');
    const sub = el('span', 'v3-title-sub', 'Convoy defence · combat information centre');
    // The playthrough tag ("V1") is a playtest marker: the portal look and
    // the public web build read as a finished game without it.
    if (!PORTAL && !BETA) {
      const tag = el('i', 'v3-campaign-tag', CAMPAIGN_LABEL);
      tag.dataset.campaign = CAMPAIGN_LABEL;
      tag.setAttribute('aria-label', `Campaign playthrough ${CAMPAIGN_LABEL}`);
      sub.append(tag);
    }
    if (campaignToolsOn()) {
      const skipTag = el('i', 'v3-campaign-tag v3-campaign-tag-tools', 'SKIPS');
      skipTag.dataset.campaignTools = '1';
      skipTag.setAttribute('aria-label', 'Campaign tools on: Skip wave and Skip map in a run');
      sub.append(skipTag);
    }
    words.append(el('h1', '', 'STRAITWATCH'), sub);
    title.append(words);
    const maps = el('div', 'v3-menu-maps');
    // The locked-map line shows just above the tabs, under the title, where
    // it covers nothing.
    maps.append(toast, tabs, grid);
    // A run left mid-game: Continue, beside the title (resume round).
    const saved = loadRun<RunUI>();
    if (saved && (!STORE || saved.kind !== 'lab')) {
      title.classList.add('with-continue');
      title.append(this.continueEntry(saved));
    }
    this.showOverlay('v2-menu', [bar, title, ...(this.dev ? [this.devPanel()] : []), maps]);
  }

  /** The Armory: three bays, Gun, Hull and Supply, each a row of cards
   *  (round 7). Cards are FOUND at the end of a run, at random (playtest:
   *  "they don't get to pick which ones"); the Armory overhaul made their
   *  levels bought with Scrap, by the player's choice (Survivor.io's gear).
   *  Tap a card you hold: its bar below the row levels it (the cost on the
   *  button, greyed with what is missing) and equips it, ONE card a bay.
   *  Menus round: each fact once (the bay is the tab, not a label on every
   *  card; a card not found is greyed with a lock, not told three times). */
  private showArmory(back: () => void = () => this.showMenu(), reopen = false, map: MapId | null = null): void {
    const p = this.progress;
    if (!reopen) {
      this.armoryMap = map;
      this.journal({ kind: 'armory_opened', scrap: p.scrap, cards: p.cards, held: heldLevels(p.armory) });
    }
    // The Recommended switch (data/armoryHints.ts): the top one or two cards
    // of each bay for the map about to be played, measured by the bot.
    // Offered only once that map has been played and lost (recommendReady).
    const recMap = this.armoryMap ?? nextMapToPlay(p);
    const recReady = recommendReady(p, recMap);
    const recOn = recReady && recommendOn();
    const rec = recOn ? recommendedFor(recMap) : null;
    const bay = this.armoryBay;
    const again = () => this.showArmory(back, true);
    const tabs = el('div', 'v3-bay-tabs');
    tabs.setAttribute('role', 'tablist');
    for (const b of BAY_ORDER) {
      const eq = p.equipped[b];
      const held = bayItems(b).filter((id) => armoryLevel(p.armory, id) > 0).length;
      const tab = button('', `v3-bay-tab${b === bay ? ' on' : ''}`, () => {
        if (b === this.armoryBay) return;
        this.audio.ui('armory.tab');
        this.armoryBay = b;
        this.armoryPick = null;
        again();
      });
      tab.dataset.bay = b;
      tab.dataset.sfx = 'tab';
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(b === bay));
      tab.style.setProperty('--card-color', BAYS[b].color);
      const top = el('span', 'v3-bay-tab-top');
      top.append(el('strong', '', BAYS[b].name), el('i', '', `${held}/${bayItems(b).length}`));
      tab.append(top, el('span', '', eq ? `${ARMORY[eq].name} ${armoryLevel(p.armory, eq)}` : held ? 'Nothing equipped' : 'No cards yet'));
      tabs.append(tab);
    }
    // The carrier's paint (the player's pick of 2026-12-08: skins unlocked
    // by clearing chapters): a tab after the bays.
    const paintTab = button('', `v3-bay-tab v3-paint-tab${bay === 'paint' ? ' on' : ''}`, () => {
      if (this.armoryBay === 'paint') return;
      this.audio.ui('armory.tab');
      this.armoryBay = 'paint';
      this.paintPick = null;
      again();
    });
    paintTab.dataset.bay = 'paint';
    paintTab.dataset.sfx = 'tab';
    paintTab.setAttribute('role', 'tab');
    paintTab.setAttribute('aria-selected', String(bay === 'paint'));
    paintTab.style.setProperty('--card-color', PAINT_COLOR);
    const paintTop = el('span', 'v3-bay-tab-top');
    paintTop.append(el('strong', '', 'Paint'), el('i', '', `${SKIN_ORDER.filter((id) => skinUnlocked(p.cleared, id)).length}/${SKIN_ORDER.length}`));
    paintTab.append(paintTop, el('span', '', SKINS[carrierSkinOf(p)].name));
    tabs.append(paintTab);
    const prevRow = this.overlay.dataset.screen === 'armory' ? this.overlay.querySelector<HTMLElement>('.v3-armory-cards') : null;
    const keepScroll = prevRow && prevRow.dataset.bay === bay ? prevRow.scrollLeft : 0;
    const { row, bar } = bay === 'paint' ? this.paintRow(again) : this.bayRow(bay, rec, again);
    // The bank only (the player, Dec 6: the card count up here is not
    // needed; the menu's Armory key still counts the cards found).
    const count = el('span', 'v3-head-count v3-scrap-count');
    count.dataset.scrap = String(p.scrap);
    count.innerHTML = `<b>${p.scrap.toLocaleString()}</b> scrap`;
    const headEnd = el('div', 'v3-armory-head-end');
    if (recReady) headEnd.append(this.recSwitch(recMap, `Recommended for ${MAPS[recMap].name}`, again));
    // How cards and Scrap are earned, once, behind a tap (the player, Dec 15).
    const help = button('', 'v3-armory-help', () => this.armoryHowTo());
    help.dataset.armoryHelp = '1';
    help.setAttribute('aria-label', 'How to unlock cards');
    help.innerHTML = '<span class="v3-armory-help-i" aria-hidden="true">i</span><span class="v3-armory-help-label">How to unlock cards</span>';
    headEnd.append(help, count);
    // When on: one line under the tabs, every bay's top one or two for the
    // map (a card held is marked), and a star on the cards in the row.
    const strip = rec ? el('div', 'v3-rec-strip') : null;
    if (rec && strip) {
      strip.dataset.recMap = recMap;
      strip.dataset.recSource = rec.source;
      // (The map is named on the switch: "Recommended for ...".)
      for (const b of BAY_ORDER) {
        const top = rec.bays[b];
        if (!top.length) continue;
        const item = el('span', 'v3-rec-bay');
        item.dataset.recBay = b;
        item.style.setProperty('--card-color', BAYS[b].color);
        item.append(el('b', '', BAYS[b].name));
        top.forEach((c, k) => {
          const held = armoryLevel(p.armory, c.id) > 0;
          const name = el('span', `v3-rec-card${held ? ' held' : ''}`, `${k ? '· ' : ''}${ARMORY[c.id].name}${held ? ' ✓' : ''}`);
          name.dataset.recCard = c.id;
          item.append(name);
        });
        strip.append(item);
      }
    }
    this.showOverlay('v3-armory', [this.screenHead('Armory', back, headEnd), tabs, ...(strip ? [strip] : []), row, bar]);
    // The row keeps its place across a redraw (a tap, a level); the card
    // picked scrolls into view if it is not all there.
    row.scrollLeft = keepScroll;
    const picked = row.querySelector<HTMLElement>('.picked');
    if (picked) {
      // (Lined up at the row's start, where the row's scroll-snap rests.)
      const pad = 12;
      const left = picked.offsetLeft;
      if (left - pad < row.scrollLeft || left + picked.offsetWidth + pad > row.scrollLeft + row.clientWidth) row.scrollLeft = Math.max(0, left - pad);
    }
  }

  /** An Armory bay's cards (one size, the row scrolls sideways) and the
   *  bar for the card picked. */
  private bayRow(bay: BayId, rec: ReturnType<typeof recommendedFor> | null, again: () => void): { row: HTMLElement; bar: HTMLElement } {
    const p = this.progress;
    // The card whose bar is open: the one tapped, else the bay's equipped
    // card, else its first one held.
    const heldHere = bayItems(bay).filter((id) => armoryLevel(p.armory, id) > 0);
    const pick = this.armoryPick && heldHere.includes(this.armoryPick) ? this.armoryPick : (p.equipped[bay] ?? heldHere[0] ?? null);
    // The cards are all one size and the row scrolls sideways (the player:
    // "the sizes of all the armory upgrades should be the same size cards
    // and you should just scroll to the side to see more").
    const row = el('div', 'v3-armory-cards');
    row.dataset.bay = bay;
    row.append(
      ...bayItems(bay).map((id) => {
        const lv = armoryLevel(p.armory, id);
        const on = p.equipped[bay] === id;
        const card = this.armoryCard(id, lv, on ? 'EQUIPPED' : '', () => {
          // A card not found yet: its detail sheet, with how cards are
          // earned (the player, Dec 14: nest it behind the tap).
          if (!lv) {
            this.audio.ui('ui.tap');
            this.armoryInfo(id);
            return;
          }
          if (id === pick) return;
          this.audio.ui('ui.tap');
          this.armoryPick = id;
          again();
        }, false);
        card.classList.toggle('chosen', on);
        card.classList.toggle('picked', id === pick);
        const rank = rec ? rec.bays[bay].findIndex((c) => c.id === id) : -1;
        if (rank >= 0) {
          card.dataset.rec = String(rank + 1);
          card.append(el('span', 'v3-rec-chip', `★ Top ${rank + 1}`));
        }
        card.classList.toggle('locked', !lv);
        if (!lv) {
          card.setAttribute('aria-haspopup', 'dialog');
          card.setAttribute('aria-label', `${ARMORY[id].name}, not found yet. Tap for how to earn it.`);
        } else card.setAttribute('aria-pressed', String(id === pick));
        return card;
      }),
    );
    const bar = pick ? this.armoryBar(pick, again) : armoryTip();
    return { row, bar };
  }

  /** The Armory's Paint tab: a card for each carrier skin offered
   *  (data/skins.ts), its deck painted on it, and the bar for the one
   *  picked: Apply paint, or what unlocks it. */
  private paintRow(again: () => void): { row: HTMLElement; bar: HTMLElement } {
    const p = this.progress;
    const worn = carrierSkinOf(p);
    const pick = this.paintPick ?? worn;
    const row = el('div', 'v3-armory-cards v3-paint-cards');
    row.dataset.bay = 'paint';
    for (const id of SKIN_ORDER) {
      const def = SKINS[id];
      const open = skinUnlocked(p.cleared, id);
      const on = id === worn;
      const card = button('', 'v2-card v3-armory-card v3-skin-card', () => {
        if (id === pick) return;
        this.audio.ui('ui.tap');
        this.paintPick = id;
        again();
      });
      card.dataset.skin = id;
      card.dataset.sfx = 'armory';
      card.style.setProperty('--card-color', PAINT_COLOR);
      const top = el('span', 'v2-card-top', '');
      if (on) top.append(el('span', 'v2-badge max', 'APPLIED'));
      else if (!open) top.insertAdjacentHTML('beforeend', `<span class="v3-card-lock">${chromeSvg('lock', 14)}</span>`);
      const art = el('span', 'v2-card-art v3-skin-art', '');
      art.append(carrierSkinPreview(id, 150));
      const stat = el('span', 'v3-card-stat');
      const now = el('span', 'v3-card-now');
      if (open) now.append(el('i', '', def.chapter ? 'Unlocked' : 'Standard issue'));
      else {
        const { done, of } = skinProgress(p.cleared, id);
        now.append(el('i', '', 'Unlock: '), document.createTextNode(`${skinUnlockText(id)} (${done}/${of})`));
      }
      stat.append(now);
      card.append(top, art, el('strong', 'v2-card-name', def.name), el('span', 'v2-card-text', def.blurb), stat);
      card.classList.toggle('chosen', on);
      card.classList.toggle('picked', id === pick);
      card.classList.toggle('locked', !open);
      card.setAttribute('aria-pressed', String(id === pick));
      row.append(card);
    }
    const def = SKINS[pick];
    const open = skinUnlocked(p.cleared, pick);
    const bar = el('div', 'v3-armory-bar');
    bar.dataset.paintBar = pick;
    bar.style.setProperty('--card-color', PAINT_COLOR);
    const what = el('div', 'v3-armory-bar-what');
    what.append(el('strong', '', def.name));
    if (!open) {
      const { done, of } = skinProgress(p.cleared, pick);
      what.append(el('span', '', `Locked · ${skinUnlockText(pick, true)}: ${done} of ${of} cleared`));
    } else what.append(el('span', '', pick === worn ? 'On your carrier' : 'Unlocked'));
    const btns = el('div', 'v3-armory-bar-btns');
    const paint = button(pick === worn ? 'Applied' : open ? 'Apply paint' : 'Locked', `v2-btn${open && pick !== worn ? ' primary' : ''}`, () => {
      if (!open || pick === worn) return;
      if (chooseSkin(p, pick)) {
        setCarrierSkin(pick);
        this.audio.ui('armory.equip');
        this.paintPick = null;
        again();
      }
    });
    paint.disabled = !open || pick === worn;
    paint.dataset.paintSkin = pick;
    btns.append(paint);
    bar.append(what, btns);
    return { row, bar };
  }

  /** The Recommended switch (platform/recommend.ts), in the Armory's head
   *  and in a map's briefing: one setting, the same in both. `redraw`
   *  draws the screen again once it is flipped. */
  private recSwitch(map: MapId, label: string, redraw: () => void): HTMLElement {
    const on = recommendOn();
    const sw = button('', `v3-rec-switch${on ? ' on' : ''}`, () => {
      setRecommend(!recommendOn());
      redraw();
    });
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-checked', String(on));
    sw.dataset.recSwitch = map;
    sw.title = `Show the Armory cards that help most on ${MAPS[map].name}`;
    sw.append(el('span', 'v3-rec-label', label), el('i', 'v3-rec-knob'));
    return sw;
  }

  /** The bar under the Armory's cards for the card picked: its name and
   *  level, Equip (or take it off), and Level up with its Scrap cost
   *  (greyed, with what is missing, when the bank is short or it is maxed).
   *  Level up asks first (armoryConfirm); what the next level gives is said
   *  there, not here. */
  private armoryBar(id: ArmoryId, again: () => void): HTMLElement {
    const p = this.progress;
    const def = ARMORY[id];
    const lv = armoryLevel(p.armory, id);
    const on = p.equipped[def.bay] === id;
    const cost = levelCost(id, lv);
    const bar = el('div', 'v3-armory-bar');
    bar.dataset.armoryBar = id;
    bar.style.setProperty('--card-color', BAYS[def.bay].color);
    const what = el('div', 'v3-armory-bar-what');
    what.append(el('strong', '', `${def.name} · LV ${lv}`));
    if (cost === null) what.append(el('span', '', 'Max level'));
    const equip = button(on ? 'Take off' : 'Equip', `v2-btn${on ? '' : ' primary'}`, () => {
      if (equipArmory(p, on ? null : id, def.bay)) {
        this.audio.ui(on ? 'ui.back' : 'armory.equip');
        again();
      }
    });
    equip.dataset.armoryEquip = id;
    const short = cost === null ? 0 : Math.max(0, cost - p.scrap);
    const level = button('', 'v2-btn v3-level-btn', () => {
      if (cost === null || p.scrap < cost) return;
      this.audio.ui('ui.tap');
      this.armoryConfirm(id, again);
    });
    level.dataset.armoryLevel = id;
    if (cost === null) {
      level.innerHTML = '<b>Max level</b>';
      level.disabled = true;
    } else {
      level.innerHTML = `<b>Level up · LV ${lv + 1}</b><span>${cost.toLocaleString()} scrap${short ? ` · need ${short.toLocaleString()} more` : ''}</span>`;
      level.disabled = short > 0;
      level.classList.toggle('ready', !short);
    }
    level.dataset.cost = cost === null ? '' : String(cost);
    level.setAttribute('aria-label', cost === null ? `${def.name} is at its top level` : `Level ${def.name} up to ${lv + 1} for ${cost} scrap${short ? `; ${short} more needed` : ''}`);
    const btns = el('div', 'v3-armory-bar-btns');
    btns.append(equip, level);
    bar.append(what, btns);
    return bar;
  }

  /** The Armory's confirm sheet (the player: "when the player hits the
   *  upgrade it will show what the new upgrade is and ask the player to
   *  confirm to spend scraps", every card). A sheet over the Armory: the
   *  card, LV n → LV n+1, what the level does now and what the next one
   *  does, the cost against the bank, Cancel and Confirm. Cancel, Escape
   *  and a tap outside close it without spending. One Confirm is one level
   *  (the keys lock at the first tap). */
  private armoryConfirm(id: ArmoryId, again: () => void): void {
    const p = this.progress;
    const def = ARMORY[id];
    const lv = armoryLevel(p.armory, id);
    const cost = levelCost(id, lv);
    if (cost === null || p.scrap < cost) return;
    this.overlay.querySelector('.v3-armory-sheet')?.remove();
    const sheet = el('div', 'v3-armory-sheet');
    sheet.dataset.armorySheet = id;
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', `Level up ${def.name}`);
    sheet.style.setProperty('--card-color', BAYS[def.bay].color);
    let closed = false;
    const onKey = (e: KeyboardEvent) => {
      if (!sheet.isConnected) return close(false);
      if (e.key === 'Escape') {
        e.preventDefault();
        close(true);
      }
    };
    const close = (cancel: boolean) => {
      if (closed) return;
      closed = true;
      window.removeEventListener('keydown', onKey, true);
      sheet.remove();
      if (cancel) this.audio.ui('ui.back');
    };
    window.addEventListener('keydown', onKey, true);
    const scrim = el('div', 'v3-armory-sheet-scrim');
    scrim.addEventListener('click', () => close(true));
    const panel = el('section', 'v3-armory-sheet-panel');
    const art = el('span', 'v3-armory-sheet-art');
    art.innerHTML = armoryArtSvg(id);
    const head = el('div', 'v3-armory-sheet-head');
    head.append(el('h2', '', def.name), el('p', 'v3-armory-sheet-lv', `LV ${lv} → LV ${lv + 1}`));
    const top = el('div', 'v3-armory-sheet-top');
    top.append(art, head);
    const line = (tag: string, text: string, extra: string, cls: string) => {
      const row = el('div', `v3-armory-sheet-line ${cls}`);
      row.append(el('span', 'v3-armory-sheet-tag', tag), el('b', '', text));
      if (extra) row.append(el('small', '', extra));
      return row;
    };
    const lines = el('div', 'v3-armory-sheet-lines');
    lines.append(line(`Now · LV ${lv}`, def.show(lv), '', 'now'), line(`New · LV ${lv + 1}`, def.show(lv + 1), def.detail?.(lv + 1) ?? '', 'new'));
    const bank = el('p', 'v3-armory-sheet-cost');
    bank.innerHTML = `<b>${cost.toLocaleString()} scrap</b><span>you have ${p.scrap.toLocaleString()} · ${(p.scrap - cost).toLocaleString()} left</span>`;
    const acts = el('div', 'v3-armory-sheet-acts');
    const cancel = button('Cancel', 'v2-btn', () => close(true));
    cancel.dataset.armoryCancel = id;
    const confirm = button('', 'v2-btn primary', () => {
      if (closed) return;
      // One tap, one level: lock both keys before anything else runs.
      confirm.disabled = true;
      cancel.disabled = true;
      const was = armoryLevel(p.armory, id);
      const ok = levelUp(p, id);
      close(false);
      if (!ok) return;
      this.journal({ kind: 'level_up', card: id, from: was, to: armoryLevel(p.armory, id), cost, scrapAfter: p.scrap });
      this.audio.ui(armoryLevel(p.armory, id) >= def.max ? 'card.max' : 'card.won');
      haptic('success');
      again();
    });
    confirm.dataset.armoryConfirm = id;
    confirm.innerHTML = `<b>Confirm</b><span>spend ${cost.toLocaleString()} scrap</span>`;
    acts.append(cancel, confirm);
    panel.append(top, lines, bank, acts);
    sheet.append(scrim, panel);
    this.overlay.append(sheet);
    confirm.focus({ preventScroll: true });
  }

  /** A locked Armory card's detail sheet (the player, Dec 14: "All that
   *  text at the bottom should be revealed when you are tapping a locked
   *  card"): the card, what it does, its first level, and how cards are
   *  earned. The X, Escape and a tap outside close it. */
  private armoryInfo(id: ArmoryId): void {
    const def = ARMORY[id];
    this.overlay.querySelector('.v3-armory-sheet')?.remove();
    const sheet = el('div', 'v3-armory-sheet v3-armory-info');
    sheet.dataset.armoryInfo = id;
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', `${def.name}, not found yet`);
    sheet.style.setProperty('--card-color', BAYS[def.bay].color);
    let closed = false;
    const onKey = (e: KeyboardEvent) => {
      if (!sheet.isConnected) return close();
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    };
    const close = () => {
      if (closed) return;
      closed = true;
      window.removeEventListener('keydown', onKey, true);
      sheet.remove();
      this.audio.ui('ui.back');
    };
    window.addEventListener('keydown', onKey, true);
    const scrim = el('div', 'v3-armory-sheet-scrim');
    scrim.addEventListener('click', () => close());
    const panel = el('section', 'v3-armory-sheet-panel');
    const x = button('', 'v3-armory-sheet-x', () => close());
    x.innerHTML = chromeSvg('close', 18);
    x.setAttribute('aria-label', 'Close');
    x.dataset.armoryInfoClose = '1';
    const art = el('span', 'v3-armory-sheet-art');
    art.innerHTML = armoryArtSvg(id);
    const head = el('div', 'v3-armory-sheet-head');
    const status = el('p', 'v3-armory-sheet-lv v3-armory-sheet-locked');
    status.innerHTML = `${chromeSvg('lock', 13)}<span>Not found yet</span>`;
    head.append(el('h2', '', def.name), status);
    const top = el('div', 'v3-armory-sheet-top');
    top.append(art, head, x);
    const what = el('div', 'v3-armory-sheet-line new');
    what.append(el('span', 'v3-armory-sheet-tag', 'What it does'), el('b', '', def.blurb), el('small', '', `Ability: ${def.show(1)}`));
    const lines = el('div', 'v3-armory-sheet-lines');
    lines.append(what);
    panel.append(top, lines);
    sheet.append(scrim, panel);
    this.overlay.append(sheet);
    x.focus({ preventScroll: true });
  }

  /** The Armory's "How to unlock cards" box (the head's "i" button): how
   *  cards are earned and how Scrap is earned, side by side, small. */
  private armoryHowTo(): void {
    this.overlay.querySelector('.v3-armory-sheet')?.remove();
    const sheet = el('div', 'v3-armory-sheet v3-armory-howto');
    sheet.dataset.armoryHowto = '1';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', 'How to unlock cards');
    let closed = false;
    const onKey = (e: KeyboardEvent) => {
      if (!sheet.isConnected) return close();
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    };
    const close = () => {
      if (closed) return;
      closed = true;
      window.removeEventListener('keydown', onKey, true);
      sheet.remove();
      this.audio.ui('ui.back');
    };
    window.addEventListener('keydown', onKey, true);
    const scrim = el('div', 'v3-armory-sheet-scrim');
    scrim.addEventListener('click', () => close());
    const panel = el('section', 'v3-armory-sheet-panel');
    const x = button('', 'v3-armory-sheet-x', () => close());
    x.innerHTML = chromeSvg('close', 18);
    x.setAttribute('aria-label', 'Close');
    x.dataset.armoryHowtoClose = '1';
    const head = el('div', 'v3-armory-sheet-head');
    head.append(el('h2', 'v3-armory-howto-title', 'How to unlock cards'));
    const top = el('div', 'v3-armory-sheet-top');
    top.append(head, x);
    const cards = el('div', 'v3-armory-sheet-line v3-armory-sheet-how');
    cards.dataset.howto = 'cards';
    cards.append(el('span', 'v3-armory-sheet-tag', 'Earn cards'), armoryRules(armoryCardLines()));
    const scrap = el('div', 'v3-armory-sheet-line v3-armory-sheet-how');
    scrap.dataset.howto = 'scrap';
    scrap.append(el('span', 'v3-armory-sheet-tag', 'Earn scrap'), armoryRules(armoryScrapLines()));
    const lines = el('div', 'v3-armory-sheet-lines');
    lines.append(cards, scrap);
    panel.append(top, lines);
    sheet.append(scrim, panel);
    this.overlay.append(sheet);
    x.focus({ preventScroll: true });
  }

  /** Can any card held take a level with the Scrap banked? */
  private canLevel(): boolean {
    const p = this.progress;
    return ARMORY_ORDER.some((id) => {
      const c = levelCost(id, armoryLevel(p.armory, id));
      return c !== null && c <= p.scrap;
    });
  }

  /** One Armory card, drawn like a weapon card: a badge, the art, its
   *  name, its level pips, and TWO statements: what the card is (its
   *  blurb), then what its level does now ("Now: ..."; "Ability: ..."
   *  for one not found yet: what finding it unlocks). What the next level gives and costs is the
   *  confirm sheet's (armoryConfirm).
   *  `bayTag`: name its bay (on the result screen; in the Armory the tab
   *  already does). */
  private armoryCard(id: ArmoryId, lv: number, badge: string, onTap?: () => void, bayTag = true, owned = false): HTMLButtonElement {
    const def = ARMORY[id];
    const card = button('', 'v2-card v3-armory-card', () => onTap?.());
    card.dataset.armory = id;
    card.dataset.sfx = 'armory';
    card.style.setProperty('--card-color', BAYS[def.bay].color);
    const top = el('span', 'v2-card-top', '');
    const badgeClass = badge === 'EQUIPPED' ? 'max' : badge === 'NEW' ? 'new' : 'up';
    if (bayTag) top.append(el('span', 'v2-card-answers', BAYS[def.bay].name));
    if (badge) top.append(el('span', `v2-badge ${badgeClass}`, badge));
    else if (!lv) top.insertAdjacentHTML('beforeend', `<span class="v3-card-lock">${chromeSvg('lock', 14)}</span>`);
    const art = el('span', 'v2-card-art', '');
    art.innerHTML = armoryArtSvg(id);
    art.append(cardKindChip('upgrade'));
    const stat = el('span', 'v3-card-stat');
    const now = el('span', 'v3-card-now');
    // A card found again (result screen): no level shown as "Now", it only says
    // it was scrapped, so it can't be read as a level up.
    if (owned) now.append(document.createTextNode(ownedFindText(lv, def.max).line));
    else now.append(el('i', '', lv ? 'Now: ' : 'Ability: '), document.createTextNode(def.show(lv || 1)));
    stat.append(now);
    const text = el('span', 'v2-card-text', def.blurb);
    if (lv && !owned) {
      const pips = el('span', 'v2-card-level', '');
      for (let k = 1; k <= def.max; k++) pips.append(el('i', k <= lv ? 'had' : ''));
      pips.append(el('span', '', lv >= def.max ? 'MAX' : `LV ${lv}/${def.max}`));
      card.append(top, art, el('strong', 'v2-card-name', def.name), pips, text, stat);
    } else {
      card.append(top, art, el('strong', 'v2-card-name', def.name), text, stat);
    }
    return card;
  }

  /** The result screen's Armory drop: the cards found (NEW for a card not
   *  held before; one held already pays Scrap) and the run's Scrap, line by
   *  line; or why there were no cards. */
  private wonCards(cards: CardFind[], firstClear: boolean, scrap: ScrapEarned, bonus = false): HTMLElement {
    const box = el('div', 'v3-won');
    const p = this.progress;
    const lines: [string, number][] = [
      ['waves', scrap.waves],
      ['boss rounds', scrap.boss],
      ['map cleared', scrap.clear],
      ['first clear', scrap.firstClear],
      ['repeat cards', scrap.duplicates],
      ['salvage crews', scrap.salvage],
    ];
    const ledger = el('p', 'v3-scrap-ledger');
    ledger.dataset.scrap = String(scrap.total);
    ledger.innerHTML =
      `<b>+${scrap.total.toLocaleString()} scrap</b>` +
      lines
        .filter(([, v]) => v > 0)
        .map(([k, v]) => `<span>${k} ${v.toLocaleString()}</span>`)
        .join('') +
      `<span class="v3-scrap-bank">banked ${p.scrap.toLocaleString()}</span>`;
    // The portal look: the first cards and the first Scrap say what they
    // are for, once (no briefing there to say it).
    let teach: string[] = [];
    if (NEW_PLAYER_HELP) {
      if (this.teachResult?.cards === cards) teach = this.teachResult.lines;
      else {
        if (cards.length && this.explain('tip:cards', 'tip')) teach.push('Upgrade cards stay with you between runs. Equip them in the Armory from the menu.');
        if (scrap.total > 0 && this.explain('tip:scrap', 'tip')) teach.push('Scrap stays with you too: spend it in the Armory to level up your cards.');
        this.teachResult = { cards, lines: teach };
      }
    }
    const teachLines = teach.map((t) => {
      const line = el('p', 'v2-sub v3-first-line', `New player tip: ${t}`);
      line.dataset.firstLine = t.startsWith('Scrap') ? 'scrap' : 'cards';
      return line;
    });
    if (!cards.length) {
      box.append(ledger, el('p', 'v2-sub', `No Armory card this time: clear ${CARD_DROPS.minWaves} waves to find one.`), ...teachLines);
      return box;
    }
    const row = el('div', 'v3-won-cards');
    row.append(
      ...cards.map((c, i) => {
        const lv = armoryLevel(p.armory, c.id);
        const card = this.armoryCard(c.id, c.dup ? lv : 1, c.dup ? 'OWNED' : 'NEW', undefined, true, c.dup);
        card.classList.toggle('dup', c.dup);
        // Log v102: the last card of the boss rounds won is their card.
        if (bonus && i === cards.length - 1) {
          card.dataset.bonusCard = '1';
          card.append(el('span', 'v3-bonus-tag', 'BOSS CARD'));
        }
        card.tabIndex = -1;
        card.style.setProperty('--deal', `${i * 260}ms`);
        if (c.dup) {
          // The player, 2026-12-04: a card already held flips over and shows
          // the Scrap it turned into (style.css: v3-flip, after it is dealt).
          const back = el('span', 'v3-flip-back');
          back.dataset.flipBack = String(SCRAP.duplicate);
          back.append(
            el('span', 'v3-flip-name', ARMORY[c.id].name),
            el('b', 'v3-flip-amt', `+${SCRAP.duplicate}`),
            el('span', 'v3-flip-unit', 'SCRAP'),
            el('span', 'v3-flip-note', 'Already owned. Scrapped'),
          );
          card.append(back);
          card.style.setProperty('--flip', `${i * 260 + 700}ms`);
        }
        // Each card's sound lands as it is dealt in (style.css: the deal
        // starts at --deal).
        setTimeout(() => {
          if (!card.isConnected) return;
          this.audio.ui(c.dup ? 'card.won' : 'card.new');
          if (i === 0) haptic('success');
        }, i * 260);
        return card;
      }),
    );
    // The result screen's section says "Cards found"; here only why more
    // than one (text review round 1: boss rounds, never "bonus").
    const why = [firstClear ? '+1 first clear' : '', bonus ? '+1 boss rounds' : ''].filter(Boolean).join(' · ');
    if (why) box.append(el('span', 'v2-draft-eyebrow v3-won-why', why));
    box.append(row, ledger, ...teachLines);
    return box;
  }

  // -------------------------------------------------------------------------
  // The Test Lab (docs/design/v3-test-lab.md)

  /** The hub: Ready to test on top, the maps by chapter, and the Tools
   *  sheet over it (the Tools round). `tools`: open with Tools up (back
   *  from one of its entries). */
  private showLab(tools = false): void {
    this.leaveRun();
    const p = this.labProgress;
    // A test left mid-run: Continue, at the top of the hub.
    const saved = loadRun<RunUI>();
    // The head's Tools key opens the Tools sheet in place.
    const key = button('', 'v3-top-btn v3-lab-tools-btn', () => openLabTools(this.overlay));
    key.innerHTML = `${chromeSvg('gear', 16)}<span>Tools</span>`;
    key.dataset.labToolsOpen = '1';
    key.setAttribute('aria-haspopup', 'dialog');
    key.setAttribute('aria-expanded', String(tools));
    this.showOverlay('v3-lab', [
      this.screenHead('Test Lab', () => this.showMenu(), key, roundTitle()),
      ...(saved?.kind === 'lab' ? [this.continueEntry(saved)] : []),
      labHub(p, { start: (id) => this.startLab(id), watch: (id) => this.startLab(id, undefined, true), notes: (map) => this.showMapNotes(map) }, [...labLogs(), ...localLogs()]),
    ]);
    // The sheet sits over the whole screen, beside the panel (not in it:
    // the hub under it keeps its scroll).
    const last = labLogs()[0];
    this.overlay.append(
      labToolsSheet(
        p,
        {
          armory: () => this.showLabArmory(this.labArmoryChapter),
          callouts: {
            level: this.alerts.level,
            set: (id) => {
              this.alerts.level = id;
              saveCalloutLevel(id);
            },
          },
          report: () => this.showLabReport(),
          send: (out) => {
            out.textContent = 'Sending…';
            void flushUnsent().then((n) => (out.textContent = n ? `Sent ${n} log${n === 1 ? '' : 's'}.` : "Every log has been sent (or this device can't reach the log store right now)."));
          },
          download: last ? () => downloadLog(last) : undefined,
          analytics: () => this.showMapLab(),
          campaign: { on: this.toolsOn(), set: (on) => this.setTools(on) },
        },
        tools,
      ),
    );
    if (tools) openLabTools(this.overlay);
  }

  /** The chapter the Test Lab Armory last showed (it opens there again). */
  private labArmoryChapter = 1;

  /** The Test Lab's Armory, a chapter at a time (data/labArmory.ts), from
   *  Tools; Back is the hub with Tools open. */
  private showLabArmory(chapter: number): void {
    this.leaveRun();
    this.labArmoryChapter = chapter;
    this.showOverlay('v3-labarmory', [
      this.screenHead('Test Lab Armory', () => this.showLab(true), undefined, 'Tools · strength by chapter'),
      labArmoryEditor(chapter, (ch) => (this.labArmoryChapter = ch)),
    ]);
  }

  /** A map's card in the Test Lab: what changed and why, what to look for,
   *  its history, and (one line, read only) the Armory it will play with;
   *  Play starts its card. */
  private showMapNotes(map: MapId): void {
    this.leaveRun();
    this.showOverlay('v3-mapnotes', [
      this.screenHead(MAPS[map].name, () => this.showLab(), undefined, `Test Lab · chapter ${chapterOf(map)}`),
      mapNotesSheet(map, { play: () => this.startLab(mapCardId(map)) }),
    ]);
  }

  /** The Map & Convoy Lab's viewer: the runs kept on this device, as
   *  layers on the map (ui/mapLab.ts). A developer screen. */
  private mapLabMemory: MapLabMemory = {};

  private showMapLab(): void {
    this.leaveRun();
    const seen = new Set<string>();
    const logs = [...labLogs(), ...localLogs().reverse()].filter((l) => !seen.has(l.id) && !!seen.add(l.id));
    const head = this.screenHead('Map Analytics', () => this.showLab(true), undefined, 'Test Lab · Tools');
    this.showOverlay('v3-maplab-screen', [head, el('p', 'v3-hint', 'Opening…')]);
    // Its own chunk, fetched when it is first opened: nothing of it is in
    // the game a player downloads.
    void import('./mapLab').then(({ mapLabScreen }) => {
      if (this.overlay.dataset.screen !== 'maplab-screen') return;
      this.showOverlay('v3-maplab-screen', [
        head,
        mapLabScreen({
          logs: () => logs,
          memory: this.mapLabMemory,
          // The replay from just before it, inputs and all; then back here.
          watch: (log, step) => this.startPlayback(step + PLAYBACK_BEFORE * 60, 0, { log, after: () => this.showMapLab() }),
        }),
      ]);
    });
  }

  /** Start a test: the card's water, wave 5 (or the setup's), its kit. A
   *  map card (Test Lab round 10) plays the full map from wave 1, as the
   *  campaign does, under its production setup unless changed. */
  private startLab(id: string, setup?: LabRunSetup, watch = false): void {
    const card = labCard(id);
    if (!card) return;
    // Watch (log v65): a map card only.
    watch = watch && card.kind === 'map';
    if (this.askBeforeNew(() => this.startLab(id, setup, watch))) return;
    const first = setup ?? defaultSetup(card, this.labProgress, this.labLast ? { ...this.labLast, length: this.labProgress.length, mix: this.labProgress.mix } : undefined);
    // A link's ?convoy=, ?enc= or ?plays= (a comparison), for the card it
    // named and only as it opens; the plain link is the card's own setup.
    const link = !setup && !STORE && this.labLink === id ? new URLSearchParams(location.search) : null;
    if (link) this.labLink = null;
    const plan = labRunPlan(card, first, link);
    const s = plan.setup;
    this.labLast = s;
    this.endLabRun();
    // A map card plays the chapter's Test Lab Armory, not the player's own
    // (data/labArmory.ts); the log records the levels in its `armory`.
    const ch = chapterOf(card.map);
    const armory = card.kind === 'map' ? labArmoryLevels(loadLabArmory(), ch) : undefined;
    const lab: LabSetup = armory ? { ...plan.lab, armory: { chapter: ch, auto: labArmoryIsAuto(loadLabArmory(), ch) } } : plan.lab;
    const free: FreeSetup | null = plan.full
      ? null
      : {
          map: card.map,
          wave: s.wave,
          weapons: [0, 1, 2].map((i) => s.weapons[i] ?? null),
          armory: { gun: null, hull: null, supply: null },
          frequentDrops: true,
          enemies: 'campaign',
        };
    this.play(card.map, free, lab, plan.convoy, plan.encounters, undefined, armory, watch);
    // Its commands, name and what to look for are on the pause menu (pause-
    // menu round: nothing of the test is over the field, and no card says
    // what is being tested: the hub's row said so as it was tapped).
    this.labRun = { card, setup: s, ...(watch ? { watch } : {}) };
    this.root.classList.add('lab-on');
  }

  private endLabRun(): void {
    if (!this.labRun) return;
    this.labRun = null;
    this.root.classList.remove('lab-on');
  }

  /** The test's numbers so far (the pause menu's header, the verdict). */
  private labStats(g: Game): LabStats {
    return { ...g.lab!.stats, weaponUses: g.lab!.weapon ? (g.uses[g.lab!.weapon] ?? 0) : 0 };
  }

  /** Change the wave, weapons, mix or length: the test restarts with it.
   *  Opened from the pause menu; Back to the test goes back to it. */
  private openLabSetup(): void {
    const run = this.labRun;
    if (!run || !this.game || this.game.phase !== 'wave') return;
    this.paused = true;
    this.hold = null;
    this.dropGesture();
    this.showOverlay('v3-lab-setup', [
      labSetupSheet(
        run.card,
        run.setup,
        (s) => {
          this.labProgress.length = s.length;
          this.labProgress.mix = s.mix;
          saveLabProgress(this.labProgress);
          this.startLab(run.card.id, s, !!run.watch);
        },
        () => this.showPauseMenu(),
      ),
    ]);
  }

  /** The verdict sheet: after Done, the test's length, or the convoy lost.
   *  Since scorecard revision 4 it is the normal game's "Rate & review this
   *  run" with a Test Lab section (docs/design/v3-rate-and-review.md): the
   *  run's timeline and moments (`selected`: the stop picked on it), Watch
   *  it, a note on a moment, and each wave's rating from the draft. */
  private showLabVerdict(ended: 'done' | 'length' | 'lost', selected = -1): void {
    const run = this.labRun;
    const g = this.game;
    if (!run || !g?.lab) return;
    // Drawn again (a stop picked, back from a replay or a note): the sheet
    // stays scrolled where it was.
    const again = this.overlay.dataset.screen === 'lab-verdict';
    const scroll = again ? (this.overlay.querySelector<HTMLElement>('.v2-panel')?.scrollTop ?? 0) : 0;
    this.paused = true;
    this.hold = null;
    this.dropGesture();
    const p = this.labProgress;
    const stats = this.labStats(g);
    const waves = g.lab.waves;
    const plays = g.lab.setup.plays;
    // A full map run's waves played, for its scorecard (round 11): the wave
    // it is on or ended on (a full run starts at wave 1).
    const played = g.lab.full ? Math.max(waves, g.wave) : undefined;
    // Its wave strip (scorecard revision 2): the ships lost in each wave
    // (the wave records keep the run's tally) and the moments marked.
    const strip = played !== undefined ? waveStrip(g.history, g.lost, g.wave, this.rec?.watch.moments ?? [], played, g.t) : undefined;
    const variant = g.lab.setup.variant;
    const queued = p.queue.filter((id) => id !== run.card.id);
    // Save · next stays among the card's own kind (the Tools round: a map
    // card never leads on to the old enemy, weapon or event cards).
    const next = queued.length ? labCard(queued[0]) : nextCards(p, LAB_CARDS.length, run.card.id).find((c) => c.kind === run.card.kind);
    // The sheet drawn again for the same test (a wave's end coming in under
    // it) keeps what the player has picked and typed.
    if (this.labDraft?.run !== run) this.labDraft = { run, draft: newVerdictDraft(p, run.card.id) };
    const draft = this.labDraft.draft;
    // The run so far, as the normal review shows it (the log is not sealed
    // until Save).
    const log = this.rec?.snapshot();
    const review = log
      ? {
          run: this.reviewRun(log, selected, {
            pick: (i) => this.showLabVerdict(ended, i),
            watch: (step, i) => this.startPlayback(step, i, undefined, { g, ended }),
            note: (i, moment) => this.labReviewNote(ended, i, moment),
          }),
          waves: waveScores(log.waveRatings, played),
        }
      : undefined;
    this.showOverlay('v3-lab-verdict', [
      labVerdictSheet(run.card, stats, waves, ended, p, next, {
        markDone: () => this.markLabDone(ended),
        save: (r, then) => {
          // The verdict is for this version of the card, in this round; it
          // joins the card's history (older versions' verdicts stay).
          const rev = cardRev(run.card.id);
          const played = this.rec?.log.control ? playKind(this.rec.snapshot()) : null;
          const result = { ...r, waves, ended, stats, rev, round: LAB_ROUND, ...(plays ? { plays } : {}), ...(variant ? { variant } : {}), ...(played ? { played } : {}) };
          addLabEntry(p, run.card.id, { ...result, at: new Date().toISOString(), build: __BUILD__ });
          if (!p.session.ids.includes(run.card.id)) p.session.ids.push(run.card.id);
          p.queue = p.queue.filter((id) => id !== run.card.id);
          saveLabProgress(p);
          // The verdict rides in the test's log (it reaches Claude), and
          // any other card's 1–5 rows ride as the run's rating, as in the
          // normal game.
          if (this.rec) this.rec.log.labResult = result;
          if (this.rec && draft.rating && Object.keys(draft.rating).length) this.rec.log.rating = { ...draft.rating };
          // The test is over: its saved run (if any) goes.
          if (this.rec) clearRun(this.rec.log.id);
          // A full map run that cleared the map ends as won (and keeps no
          // run to go on with: the lab has no endless).
          const log = this.endRun(g.phase === 'won' ? 'won' : ended === 'lost' ? 'lost' : 'quit');
          this.rec = null;
          if (log) keepLabLog(run.card.id, log);
          this.labDraft = null;
          if (then === 'again') this.startLab(run.card.id, run.setup, !!run.watch);
          else if (then === 'next' && next) this.startLab(next.id);
          else this.showLab();
        },
      }, draft, plays, played, strip, review),
    ]);
    // A Watch run (log v65): who played it, under the title, and its log
    // to download as it stands.
    if (log?.control) {
      const line = watchLine(log.control);
      if (!STORE) {
        const dl = button('Download log', 'v2-link v3-watch-dl', () => downloadLog(this.rec?.snapshot() ?? log));
        dl.dataset.watchDownload = '1';
        line.append(' · ', dl);
      }
      (this.overlay.querySelector('.v3-review-title') ?? this.overlay.querySelector('.v2-panel')?.firstElementChild)?.after(line);
    }
    // Round 12: Retry the wave, or Skip to boss, under the title (nothing
    // of this sheet is saved by them: the run's log is kept as it ended).
    const jumps = this.labJumps(g);
    if (jumps.length) {
      const row = el('div', 'v3-lab-jumps');
      row.dataset.labJumps = '1';
      row.append(...jumps);
      this.overlay.querySelector('.v3-review-title')?.after(row);
    }
    if (again) {
      const panel = this.overlay.querySelector<HTMLElement>('.v2-panel');
      if (panel) panel.scrollTop = scroll;
    }
  }

  /** Log v74 (the player: "make me check 'done' when I finish the run or
   *  when I am in the pause menu"): check the test's map Done and go back to
   *  the list. No verdict is saved (that is Save's); the card is done at its
   *  version, and the run's log says so (`labDone`). The run ends as won if
   *  the map was cleared, as lost if the convoy was, else as a quit. */
  private markLabDone(ended: 'done' | 'length' | 'lost' = 'done'): void {
    const run = this.labRun;
    const g = this.game;
    if (!run || !g) return;
    const p = this.labProgress;
    markLabDone(p, run.card.id);
    if (!p.session.ids.includes(run.card.id)) p.session.ids.push(run.card.id);
    p.queue = p.queue.filter((id) => id !== run.card.id);
    saveLabProgress(p);
    this.paused = false;
    this.pauseBtn.textContent = 'II';
    if (this.rec) {
      this.rec.log.labDone = true;
      clearRun(this.rec.log.id);
    }
    const log = this.endRun(g.phase === 'won' ? 'won' : ended === 'lost' ? 'lost' : 'quit');
    this.rec = null;
    if (log) keepLabLog(run.card.id, log);
    this.labDraft = null;
    this.showLab();
  }

  /** A note on a moment of a test's run, from its end screen: it goes into
   *  the run's log with the moment's step, as on the normal review. */
  private labReviewNote(ended: 'done' | 'length' | 'lost', selected: number, moment?: number): void {
    const rec = this.rec;
    const g = this.game;
    if (!rec || !g) return;
    const m = moment !== undefined ? rec.watch.moments[moment] : undefined;
    const form = noteForm();
    const back = () => this.showLabVerdict(ended, selected);
    this.showOverlay('v3-note', [
      el('h2', '', m ? `📝 ${stopWhen(m)}` : '📝 Note on this run'),
      el('p', 'v2-sub', m ? m.text : `${this.labRun?.card.name ?? 'Test'} · ${this.waveText(g)}`),
      form.el,
      this.dialogButtons('Save note', () => {
        if (form.empty()) return;
        const note: PlayNote = {
          step: m?.step ?? g.steps,
          at: new Date().toISOString(),
          where: 'review',
          ...form.value(),
          ...(moment !== undefined ? { moment } : {}),
          ctx: noteContext(g),
        };
        (rec.log.notes ??= []).push(note);
        back();
      }, back),
    ]);
  }

  /** What was tested today: verdicts, notes, a rewatch of each note's
   *  moment, and a way to send the logs now. */
  private showLabReport(): void {
    this.leaveRun();
    this.showOverlay('v3-lab-report', [
      this.screenHead('Session report', () => this.showLab(true), undefined, 'Test Lab · Tools'),
      labReport(
        this.labProgress,
        (log, step) => {
          this.showMoment(log, step);
          const back = button('← Back to the report', 'v2-btn primary v3-lab-back', () => {
            back.remove();
            this.showLabReport();
          });
          back.dataset.labBack = '1';
          this.root.append(back);
        },
        (out) => {
          out.textContent = 'Sending…';
          void flushUnsent().then((n) => (out.textContent = n ? `Sent ${n} log${n === 1 ? '' : 's'}.` : 'Every log has been sent (or this device can\'t reach the log store right now).'));
        },
      ),
    ]);
  }

  /** Free Play (round 7): a test run on any map, from any wave, with any
   *  weapons and Armory at any level. Nothing in it counts: no records, no
   *  unlocks, no Armory cards. The setup is kept for next time. */
  private showFreePlay(): void {
    const fp = this.freeSetup;
    // The store build without the unlock: Free Play on the free chapter only.
    if (!freeMaps().includes(fp.map)) fp.map = freeMaps()[0];
    const select = (options: [string, string][], value: string, onChange: (v: string) => void, data: string) => {
      const s = document.createElement('select');
      s.className = 'v3-select';
      s.dataset.fp = data;
      for (const [v, label] of options) {
        const o = document.createElement('option');
        o.value = v;
        o.textContent = label;
        s.append(o);
      }
      s.value = value;
      s.addEventListener('change', () => {
        onChange(s.value);
        saveFreeSetup(fp);
        this.showFreePlay();
      });
      return s;
    };
    const line = (label: string, ...controls: HTMLElement[]) => {
      const r = el('div', 'v3-fp-line');
      r.append(el('span', 'v3-fp-label', label), ...controls);
      return r;
    };
    const left = el('div', 'v3-fp-col');
    left.append(
      line('Map', select(freeMaps().map((m) => [m, MAPS[m].name]), fp.map, (v) => (fp.map = v as MapId), 'map')),
      line('Start at', select(Array.from({ length: 10 }, (_, k) => [`${k + 1}`, `Wave ${k + 1}`]), `${fp.wave}`, (v) => (fp.wave = Number(v)), 'wave')),
      // The enemy build: which new enemies come, or one on its own to try.
      line(
        'Enemies',
        select(
          [
            ['campaign', 'As the campaign'],
            ['all', 'All new enemies'],
            ['none', 'No new enemies'],
            ...FOES_BUILT.map((f): [string, string] => [f, `Only: ${FOES[f].name}`]),
          ],
          fp.enemies,
          (v) => (fp.enemies = foeSetting(v)),
          'enemies',
        ),
      ),
      ...[0, 1, 2].map((i) => {
        const w = fp.weapons[i];
        return line(
          `Weapon ${i + 1}`,
          // Prototypes (the weapons plan) are Free Play only, marked so.
          select([['', '—'], ...ABILITY_ORDER.map((a): [string, string] => [a, `${ABILITIES[a].name}${isPrototype(a) ? ' · prototype' : ''}${ROSTER[a].cat === 'active' ? '' : ` (${CAT_LABEL[ROSTER[a].cat].toLowerCase()})`}`])], w?.id ?? '', (v) => {
            fp.weapons[i] = v ? { id: v as AbilityId, level: w?.level ?? 1 } : null;
          }, `weapon${i}`),
          select([['1', 'LV 1'], ['2', 'LV 2'], ['3', 'MAX']], `${w?.level ?? 1}`, (v) => {
            if (w) w.level = Number(v);
          }, `level${i}`),
        );
      }),
    );
    const right = el('div', 'v3-fp-col');
    right.append(
      ...BAY_ORDER.map((b) => {
        const a = fp.armory[b];
        return line(
          BAYS[b].name,
          select([['', '—'], ...bayItems(b).map((x): [string, string] => [x, ARMORY[x].name])], a?.id ?? '', (v) => {
            fp.armory[b] = v ? { id: v as ArmoryId, level: Math.min(a?.level ?? 1, ARMORY[v as ArmoryId].max) } : null;
          }, `bay-${b}`),
          select(Array.from({ length: a ? ARMORY[a.id].max : ARMORY_MAX }, (_, k): [string, string] => [`${k + 1}`, `LV ${k + 1}`]), `${a?.level ?? 1}`, (v) => {
            if (a) a.level = Number(v);
          }, `bay-level-${b}`),
        );
      }),
    );
    const drops = button('', `v2-switch${fp.frequentDrops ? ' on' : ''}`, () => {
      fp.frequentDrops = !fp.frequentDrops;
      saveFreeSetup(fp);
      this.showFreePlay();
    });
    drops.setAttribute('role', 'switch');
    drops.setAttribute('aria-checked', String(fp.frequentDrops));
    drops.setAttribute('aria-label', 'Frequent weapon drops');
    drops.dataset.fp = 'drops';
    const dropLine = el('label', 'v3-fp-line v3-fp-switch');
    dropLine.append(el('span', 'v3-fp-label', 'Frequent drops'), drops);
    right.append(dropLine);
    const card = (title: string, body: HTMLElement) => {
      const c = el('section', 'v3-set-card v3-fp-card');
      c.append(el('h3', 'v2-setting-group', title), body);
      return c;
    };
    const cols = el('div', 'v3-fp-cols');
    cols.append(card('Map and weapons', left), card('Armory', right));
    const go = button('', 'v2-btn primary v3-sail v3-fp-go', () => this.play(fp.map, fp));
    go.innerHTML = `<span>Start</span>${chromeSvg('arrow', 18)}`;
    go.dataset.freeStart = '1';
    const foot = el('div', 'v3-fp-foot');
    foot.append(el('p', 'v3-hint', 'Nothing in Free Play counts toward records or Armory cards.'), go);
    this.showOverlay('v3-freeplay', [this.screenHead('Free Play', () => this.showMenu()), cols, foot]);
  }

  /** The header every screen around a run shares: Back on the left, the
   *  title in the middle, an optional control on the right. */
  private screenHead(title: string, back: () => void, right?: HTMLElement, eyebrow?: string): HTMLElement {
    const head = el('div', 'v3-head');
    const b = button('', 'v3-top-btn v3-back', back);
    b.innerHTML = `${chromeSvg('back', 18)}<span>Back</span>`;
    // No data-sfx: its "Back" label gets the back sound from the shared
    // click handler.
    b.dataset.back = '1';
    const mid = el('div', 'v3-head-title');
    if (eyebrow) mid.append(el('span', 'v3-eyebrow', eyebrow));
    mid.append(el('h2', '', title));
    const end = el('div', 'v3-head-end');
    if (right) end.append(right);
    head.append(b, mid, end);
    return head;
  }

  /** The briefing's one-time "Rebuilt" line (the rollout, chapters 2-4, log
   *  v97): a rolled-out map with a line in data/rebuilt.ts that the player
   *  had played before (a best score or a clear), the first time its
   *  briefing opens; kept while that briefing is redrawn. */
  private rebuiltNote(id: MapId): string | null {
    const line = REBUILT_NOTE[id];
    if (!line || !rolledOut(id)) return null;
    if (this.rebuiltShown === id) return line;
    this.rebuiltShown = null;
    const p = this.progress;
    if (!p.best[id] && !p.cleared.includes(id)) return null;
    const key: SeenId = `map:rebuilt-${id}`;
    if (hasSeen(key) || !meet(key)) return null;
    this.rebuiltShown = id;
    return line;
  }

  /** Before a run, the briefing (menus round): the map's picture, what it
   *  is about, the best so far, and the loadout (one Armory card from each
   *  bay that holds one). `brief` false (Try again): straight back in when
   *  there is no loadout to change. Watch mode and the dev gun override
   *  skip it. */
  private prepare(id: MapId, brief = true): void {
    // The map the player picked from the menu (not Try again, not the way
    // back from the Armory, not a developer's or a tool's run).
    if (brief && !this.dev && !this.fromArmory) this.journal({ kind: 'map_chosen', map: id });
    this.fromArmory = false;
    this.menuChapter = chapterOf(id);
    this.leaveRun();
    this.setBackdrop(id);
    const p = this.progress;
    const bays = BAY_ORDER.filter((b) => bayItems(b).some((a) => armoryLevel(p.armory, a) > 0));
    const watch = this.dev && this.devSettings.watch;
    // (With the Test Lab's tools the briefing's loadout is not the Armory
    // played, so straight in.)
    // The portal look has no briefing at all (Calvin, Dec 12: "when they
    // start, they just jump right into the battle, and then they learn the
    // other stuff as it continues"): a map's card starts it, with the cards
    // equipped in the Armory; each system is taught the first time it comes
    // up in play (showTip, the draft's and the result's first-time lines).
    if ((!bays.length && !brief) || watch || (this.dev && this.devSettings.armory !== 'yours') || (!this.dev && this.toolsOn()) || (PORTAL && !this.dev)) {
      this.play(id);
      return;
    }
    const rec = bays.length && recommendReady(p, id) && recommendOn() ? recommendedFor(id) : null;
    const tile = (bay: BayId, a: ArmoryId | null) => {
      const lv = a ? armoryLevel(p.armory, a) : 0;
      const on = p.equipped[bay] === a;
      const t = button('', `v3-gun${on ? ' on' : ''}${a ? '' : ' none'}`, () => {
        if (on) return;
        this.audio.ui('armory.equip');
        equipArmory(p, a, bay);
        this.prepare(id, brief);
      });
      t.dataset.gun = a ?? `none-${bay}`;
      t.dataset.sfx = 'armory';
      t.style.setProperty('--card-color', BAYS[bay].color);
      t.setAttribute('aria-pressed', String(on));
      t.append(el('strong', '', a ? ARMORY[a].name : bay === 'gun' ? 'Base gun' : 'None'));
      if (a) {
        const pips = el('span', 'v2-card-level');
        for (let k = 1; k <= ARMORY[a].max; k++) pips.append(el('i', k <= lv ? 'had' : ''));
        pips.setAttribute('aria-label', `level ${lv} of ${ARMORY[a].max}`);
        t.append(pips);
      }
      const rank = rec && a ? rec.bays[bay].findIndex((c) => c.id === a) : -1;
      if (rank >= 0) {
        t.classList.add('v3-rec');
        t.dataset.rec = String(rank + 1);
        const star = el('span', 'v3-rec-chip v3-rec-star', '★');
        star.setAttribute('aria-label', `recommended, top ${rank + 1}`);
        t.append(star);
      }
      return t;
    };
    const kit = el('div', 'v3-brief-kit');
    const kitHead = el('div', 'v3-kit-head');
    kitHead.append(el('span', 'v3-eyebrow', 'Loadout'));
    // The Recommended switch (the Armory's, the same setting), once this map
    // has been played and lost: on, the held cards the Armory recommends
    // for it wear a star in the loadout.
    if (bays.length && recommendReady(p, id)) {
      kitHead.append(this.recSwitch(id, 'Recommended', () => {
        this.fromArmory = true;
        this.prepare(id, brief);
      }));
    }
    if (bays.length) {
      const toArmory = button('', 'v3-text-btn', () => this.showArmory(() => { this.fromArmory = true; this.prepare(id, brief); }, false, id));
      toArmory.innerHTML = `<span>Armory</span>${chromeSvg('arrow', 14)}`;
      kitHead.append(toArmory);
    }
    kit.append(kitHead);
    if (bays.length) {
      for (const bay of bays) {
        const row = el('div', 'v3-bay-row');
        row.dataset.bay = bay;
        row.style.setProperty('--card-color', BAYS[bay].color);
        const grid = el('div', 'v3-gun-grid');
        const owned = bayItems(bay).filter((a) => armoryLevel(p.armory, a) > 0);
        grid.append(...owned.map((a) => tile(bay, a)), tile(bay, null));
        // The bay's heading says what its chosen card does: once, for the
        // card in use, not on every tile.
        const eq = p.equipped[bay];
        const label = el('span', 'v3-bay-label');
        label.append(el('b', '', BAYS[bay].name), el('span', 'v3-bay-effect', eq ? ARMORY[eq].show(armoryLevel(p.armory, eq)) : 'no upgrade'));
        row.append(label, grid);
        kit.append(row);
      }
    } else {
      // A new player's loadout is the base gun; this is where cards will go.
      const empty = el('div', 'v3-kit-empty');
      empty.innerHTML = chromeSvg('anchor', 26);
      empty.append(el('strong', '', 'Base gun'), el('span', '', 'No Armory cards yet. The ones you find are equipped here.'));
      kit.append(empty);
    }
    const m = MAPS[id];
    const best = p.best[id];
    const info = el('div', 'v3-brief-map');
    const pic = el('span', 'v3-map-pic');
    const img = el('img');
    img.alt = `${m.name} map`;
    const url = thumbNow(id, 640);
    if (url) img.src = url;
    else {
      pic.classList.add('loading');
      void mapThumb(id, 640).then((u) => {
        if (!u) return;
        img.src = u;
        pic.classList.remove('loading');
      });
    }
    pic.append(img);
    // The rollout, chapters 2-4 (log v97): the first time the player opens
    // a map they had played before the update, a light notice of what is new
    // on it ("Rebuilt: ..."), once, as a caption over the foot of the map's
    // picture (the briefing has no height to spare on a phone).
    const rebuilt = this.rebuiltNote(id);
    if (rebuilt) {
      const note = el('span', 'v3-brief-rebuilt');
      note.dataset.rebuilt = id;
      note.append(el('b', '', 'Rebuilt:'), document.createTextNode(` ${rebuilt}`));
      pic.classList.add('has-rebuilt');
      pic.append(note);
    }
    info.append(pic, el('p', 'v3-brief-blurb', m.blurb));
    // The map's special event, after its ten waves (its name only). Round
    // 11: its runs are the map's boss rounds. A rolled-out map's run reads
    // its own boss's name (Saltgate's Gatecrashers), as in play.
    const evId = EVENT_MAPS[id];
    if (evId) {
      const line = el('p', 'v3-brief-event');
      line.dataset.briefEvent = evId;
      // Log v102: the boss rounds come after the clear (wave 10); the boss
      // intro says the rest. Text round 1 (the player's wording for The
      // Strait: "Bonus round: Afterburner Rush", no waves; and one term,
      // Boss round): the boss's name only.
      line.append(el('b', '', 'Boss round:'), document.createTextNode(` ${eventName(evId, id, campaignSetup(id).encounters?.rev)}`));
      info.append(line);
    }
    if (best) {
      const b = el('span', 'v3-brief-best');
      // Log v102: a cleared map with boss rounds says whether they are beaten
      // (the skull the map card shows, lit once they are).
      const won = bonusWonOn(p, id);
      const bossNote = EVENT_MAPS[id] ? ` · <span class="v3-boss-mark${won ? ' won' : ''}">${chromeSvg('skull', 13)}</span>${won ? 'Boss rounds beaten' : 'Boss rounds not beaten yet'}` : '';
      b.innerHTML = p.cleared.includes(id) ? `${chromeSvg('check', 13)} Cleared · best ${best.score.toLocaleString()}${bossNote}` : `Best: wave ${best.wave} · ${best.score.toLocaleString()}`;
      if (p.cleared.includes(id) && EVENT_MAPS[id]) b.dataset.bonus = bonusWonOn(p, id) ? 'won' : 'not-yet';
      b.classList.toggle('cleared', p.cleared.includes(id));
      info.append(b);
    }
    // The web beta asks once, before the first run, whether it's for the
    // bounty (docs/BOUNTY.md); a function, so the CrazyGames build drops it.
    const go = button('', 'v2-btn primary v3-sail', () => (BETA_SHARE ? askBountyFirst(this.root, () => this.play(id)) : this.play(id)));
    go.innerHTML = `<span>Sail</span>${chromeSvg('arrow', 18)}`;
    go.dataset.start = '1';
    // Sail sits under the map's description, leaving the loadout the whole
    // right-hand column (a phone has only 375 px of height).
    info.append(go);
    const body = el('div', 'v3-brief');
    const side = el('div', 'v3-brief-side');
    side.append(kit);
    // Each chapter brings new weapons into the draft (the lock-in round):
    // the briefing names them, so a new chapter reads as new kit.
    const arrivals = newInChapter(chapterOf(id));
    const boxes: HTMLElement[] = [];
    // The player's note (The Island, wave 1): the preview names only what
    // has been seen in a game; the rest shows as a "?" (developer mode
    // shows everything).
    const showAll = this.dev;
    const hiddenChip = (kind: 'weapon' | 'enemy', what: string): HTMLElement => {
      const chip = el('span', `v3-new-chip v3-hidden-chip${kind === 'enemy' ? ' v3-foe-chip' : ''}`);
      chip.dataset.hidden = `${kind}:${what}`;
      chip.append(el('b', 'v3-hidden-mark', '?'), el('b', '', kind === 'weapon' ? 'New weapon' : 'New enemy'), el('i', '', kind === 'weapon' ? 'not used yet' : 'not met yet'));
      return chip;
    };
    // The "On your side" panel (new weapons, pickups, upgrade cards) is gone
    // (the player, Dec 13: it doesn't need to be there; the first wave's tips
    // and the result screen teach the same). A chapter that brings new
    // weapons into the draft still names them, in a box of their own.
    if (arrivals.length) {
      const box = el('div', 'v3-brief-new v3-brief-weapons');
      box.dataset.newWeapons = arrivals.join(' ');
      box.append(el('span', 'v3-eyebrow', `New weapons in ${CHAPTERS[chapterOf(id) - 1].name}`));
      const list = el('div', 'v3-new-list');
      for (const a of arrivals) {
        if (!showAll && !isRevealed(`weapon:${a}`)) {
          list.append(hiddenChip('weapon', a));
          continue;
        }
        const chip = el('span', 'v3-new-chip');
        chip.style.setProperty('--card-color', ICON_COLOR[a]);
        chip.title = ABILITIES[a].levels[0];
        chip.append(upgradeIcon(a, 16), el('b', '', ABILITIES[a].name), el('i', '', CAT_LABEL[ROSTER[a].cat]));
        list.append(chip);
      }
      box.append(list);
      boxes.push(box);
    }
    // The enemy build: the chapter's new enemies, the one this map leads
    // with marked (its border, on the map that is its debut). A chip reads
    // the enemy's name and kind, nothing more (the Dec 6 notes: "get rid of
    // the first here text"). An enemy not met in one of the player's runs
    // yet is a "?" (platform/seen.ts: met = it appeared in play).
    const foes = foesInChapter(chapterOf(id));
    if (foes.length) {
      const lead = mapDebut(id);
      const first = lead && MAP_ORDER.find((m) => mapDebut(m) === lead) === id ? lead : null;
      const box = el('div', 'v3-brief-new v3-brief-foes');
      box.dataset.newEnemies = foes.join(' ');
      box.append(el('span', 'v3-eyebrow', `New enemies in ${CHAPTERS[chapterOf(id) - 1].name}`));
      const list = el('div', 'v3-new-list');
      for (const f of foes) {
        if (!showAll && !isRevealed(`threat:${FOES[f].kind}`)) {
          list.append(hiddenChip('enemy', f));
          continue;
        }
        const chip = el('span', `v3-new-chip v3-foe-chip${f === first ? ' first' : ''}`);
        chip.title = FOES[f].blurb;
        chip.append(el('b', '', FOES[f].name), el('i', '', FOES[f].cat));
        list.append(chip);
      }
      box.append(list);
      // Test Lab round 1: what red means, where the enemies that fire red
      // shots are listed.
      if (foes.some((f) => RED_FOES.includes(f) && (showAll || isRevealed(`threat:${FOES[f].kind}`)))) box.append(el('p', 'v3-brief-red', 'Red shots can\'t be stopped: hit the launcher.'));
      boxes.push(box);
    }
    side.prepend(...boxes);
    body.append(info, side);
    const n = MAP_ORDER.indexOf(id) + 1;
    const chapter = CHAPTERS[chapterOf(id) - 1];
    this.showOverlay('v3-loadout', [this.screenHead(m.name, () => this.showMenu(), undefined, `Map ${n} · ${chapter.name}`), body]);
  }

  /** Settings (UI overhaul, docs/design/v3-ui-overhaul.md): Audio and
   *  Gameplay on the left, Playtest on the right, a build line under them.
   *  The Developer card (developer mode, watch mode, the sound board, the
   *  legacy builds) shows only on the developer route (`?dev=1`) or while
   *  developer mode is on. */
  private showSettings(): void {
    if (STORE) {
      this.showStoreSettings();
      return;
    }
    const notes = this.switchRow('notes', 'Playtest notes', 'A Note button in play and on the menu, and a rating for each volley. Both go into the game log.', this.notesOn, (on) => {
      this.notesOn = on;
      setNotesEnabled(on);
      this.root.classList.toggle('notes', on);
    });
    const skipsRow = this.switchRow('campaign-tools', 'Campaign tools', 'Skip wave and Skip map on the pause menu, to speed up a playthrough. A skip pays nothing and is flagged in the log.', campaignToolsOn(), (on) => setCampaignTools(on));
    // Two columns that fit a phone held sideways: Audio and Playtest on the
    // left, Gameplay on the right.
    // Reset progress, as the store and beta builds have it (the player, Dec 7:
    // starting the rebuilt campaign over from chapter 1 found no way to).
    // The journal and the play logs are kept.
    const reset = this.infoRow('Reset progress', 'Locks every map but the first and clears scores and Armory cards. Your notes and logs stay.');
    const resetBtn = button('Reset', 'v2-btn v3-set-btn v3-danger', () => this.confirmReset());
    resetBtn.dataset.reset = '1';
    reset.append(resetBtn);
    const play = this.setCard('Playtest', [notes, reset]);
    const left = el('div', 'v3-set-col');
    left.append(this.setCard('Audio', this.soundRows()), play);
    const right = el('div', 'v3-set-col');
    right.append(this.setCard('Gameplay', [this.calloutRow(), this.tipsRow(), skipsRow]));
    const cards: HTMLElement[] = [left, right];
    const devRoute = new URLSearchParams(location.search).has('dev');
    if (this.dev || devRoute) {
      const rows: HTMLElement[] = [this.switchRow('dev', 'Developer mode', 'Short test runs, every map open, a start-wave picker and faster speeds. Dev runs never count.', this.dev, (on) => this.setDev(on))];
      if (this.dev) {
        rows.push(
          this.switchRow(
            'watch',
            'Watch mode',
            'A bot fitted to your logs plays: your tap rhythm, aim and card picks. Watch at up to 10×; touch the field to take over. Every watched run is logged.',
            this.devSettings.watch,
            (on) => {
              this.devSettings.watch = on;
              saveDevSettings(this.devSettings);
            },
          ),
        );
        if (this.devSettings.watch) rows.push(this.personaRow());
        const tools = el('div', 'v3-set-dev-tools');
        const board = button('♪ Sound board', 'v2-btn v3-board-btn', () => void this.showSoundBoard());
        board.dataset.soundBoard = '1';
        tools.append(board);
        // The older builds (the classic game and V2), kept for reference:
        // the artifact build has no other page to link to.
        if (!('claude' in window)) {
          for (const [text, href] of [
            ['Classic ↗', './index.html?legacy=1'],
            ['V2 ↗', './v2.html'],
          ]) {
            const a = el('a', 'v2-btn v3-set-btn v3-set-link', text);
            a.href = href;
            a.dataset.legacy = '1';
            tools.append(a);
          }
        }
        rows.push(tools);
      }
      const card = this.setCard('Developer', rows);
      card.classList.add('wide', 'v3-set-dev');
      cards.push(card);
    }
    const grid = el('div', 'v3-set-grid');
    grid.append(...cards);
    // The build, as a readout in the head (it says which build a log is from).
    const build = el('span', 'v3-set-build', `BUILD ${__BUILD__} · LOG v${LOG_VERSION}`);
    this.showOverlay('v2-settings', [this.screenHead('Settings', () => this.showMenu(), build), grid]);
  }

  /** Settings in the App Store build: Sound (and haptics), and the game card:
   *  the full-game unlock, Game Center, privacy, credits, version and a
   *  progress reset. No playtest or developer rows. */
  private showStoreSettings(): void {
    const sound = this.soundRows();
    if (hapticsAvailable()) {
      sound.push(this.switchRow('haptics', 'Haptics', 'A tap on kills, a thud when a ship is lost, a buzz for a cleared map.', hapticsEnabled(), (on) => setHapticsEnabled(on)));
    }
    const game: HTMLElement[] = [this.calloutRow(), this.tipsRow()];
    // The web beta's anonymous play logs: on by default, off here.
    if (BETA_SHARE) game.push(this.switchRow('beta-share', 'Share play data', 'Anonymous run logs (no names or emails) help tune the game. Feedback you write is sent either way.', shareOn(), (on) => setShare(on)));
    if (!BETA && !ownsFullGame()) {
      const row = this.infoRow('Full game', `Chapter ${FREE_CHAPTERS} is free. One purchase opens chapters 2–4: fifteen more maps.`);
      row.append(button('Unlock', 'v2-btn primary v3-set-btn', () => this.showUnlock()));
      row.dataset.setting = 'unlock';
      game.push(row);
    }
    if (purchasesAvailable()) {
      const row = this.infoRow('Restore purchases', ownsFullGame() ? 'The full game is unlocked on this device.' : 'Bought the full game before? Get it back here.');
      const b = button('Restore', 'v2-btn v3-set-btn', () => {
        b.disabled = true;
        b.textContent = 'Restoring…';
        void restoreFullGame().then((ok) => {
          this.showSettings();
          this.showBannerSoon(ok ? 'Full game restored' : 'No purchase found', ok ? 'Chapters 2–4 are open.' : 'This Apple ID has not bought the full game.', ok ? 'check' : 'info');
        });
      });
      b.dataset.restore = '1';
      row.append(b);
      game.push(row);
    }
    if (gameCenterAvailable()) {
      const row = this.infoRow('Game Center', 'Your best score on each map and your achievements.');
      row.append(button('Open', 'v2-btn v3-set-btn', () => showGameCenter()));
      game.push(row);
    }
    const about: HTMLElement[] = [];
    const privacy = this.infoRow('Privacy', CRAZYGAMES ? 'Straitwatch collects no data. Your progress stays in this browser.' : BETA ? 'Anonymous play logs if shared (above), and the feedback you send. Your progress stays in this browser.' : 'Straitwatch collects no data. Your progress stays on this device.');
    // No link off the game on CrazyGames: it sends no data, so no policy page.
    if (!CRAZYGAMES) {
      const link = el('a', 'v2-btn v3-set-btn v3-set-link', 'Policy');
      link.href = BETA ? './privacy.html' : PRIVACY_URL;
      link.target = '_blank';
      link.rel = 'noopener';
      privacy.append(link);
    }
    about.push(privacy);
    about.push(this.infoRow('Credits', 'Made by Calvin Wampol. Sounds: CC0. Icons: Feather (MIT).'));
    const reset = this.infoRow('Reset progress', BETA ? 'Locks every map but the first and clears scores and cards.' : 'Locks every map but the first and clears scores and cards. Purchases stay.');
    const resetBtn = button('Reset', 'v2-btn v3-set-btn v3-danger', () => this.confirmReset());
    resetBtn.dataset.reset = '1';
    reset.append(resetBtn);
    about.push(reset);
    const aboutCard = this.setCard('About', about);
    aboutCard.append(el('p', 'v3-set-foot', `Straitwatch · Version ${VERSION}`));
    // Two columns: Sound and Game on the left, About on the right.
    const left = el('div', 'v3-set-col');
    left.append(this.setCard('Audio', sound));
    left.append(this.setCard('Gameplay', game));
    const grid = el('div', 'v3-set-grid');
    grid.append(left, aboutCard);
    this.showOverlay('v2-settings', [this.screenHead('Settings', () => this.showMenu()), grid]);
  }

  /** A settings row with a title and one sentence (and room for a button). */
  private infoRow(title: string, text: string): HTMLElement {
    const row = el('div', 'v2-setting');
    const body = el('div', 'v2-setting-text');
    body.append(el('strong', '', title), el('span', '', text));
    row.append(body);
    return row;
  }

  /** Settings → Reset progress: ask first, then wipe everything but the
   *  purchase and the sound settings. */
  private confirmReset(): void {
    const row = el('div', 'v2-btn-row');
    row.append(
      button('Cancel', 'v2-btn primary', () => this.showSettings()),
      button('Reset progress', 'v2-btn v3-danger', () => {
        // The briefing's "?" chips come back too: what was met before a
        // reset is not met in this campaign.
        clearAll(['straitwatch.v3.progress', 'straitwatch.v3.seen', 'straitwatch.v3.tips', 'straitwatch.v3.freeplay', REVEALED_KEY]);
        this.progress = loadProgress();
        this.freeSetup = loadFreeSetup();
        this.menuChapter = 0;
        this.showMenu();
      }),
    );
    row.querySelector<HTMLElement>('.v3-danger')!.dataset.confirmReset = '1';
    this.showOverlay('v3-confirm', [el('h2', '', 'Reset progress?'), el('p', 'v2-sub', 'Every map but the first locks again, and best scores and Armory cards are cleared. This cannot be undone.'), row]);
  }

  /** The full-game unlock: what it opens, the price, Unlock and Restore. */
  private showUnlock(): void {
    const price = el('strong', 'v3-unlock-price', '');
    const buy = button('Unlock the full game', 'v2-btn primary v3-unlock-buy', () => {
      buy.disabled = true;
      void buyFullGame().then((ok) => {
        buy.disabled = false;
        if (ok) this.showMenu();
      });
    });
    buy.dataset.unlock = '1';
    const restore = button('Restore purchase', 'v2-btn', () => {
      restore.disabled = true;
      void restoreFullGame().then((ok) => {
        restore.disabled = false;
        if (ok) this.showMenu();
        else restore.textContent = 'No purchase found';
      });
    });
    const row = el('div', 'v2-btn-row');
    if (purchasesAvailable()) row.append(buy, restore);
    row.append(button('Not now', 'v2-btn', () => this.showMenu()));
    const chapters = el('ul', 'v3-unlock-list');
    for (const c of CHAPTERS.filter((x) => x.n > FREE_CHAPTERS)) chapters.append(el('li', '', `Chapter ${c.n}: ${c.name}`));
    const body: HTMLElement[] = [
      el('span', 'v3-eyebrow', 'FULL GAME'),
      el('h2', '', 'Fifteen more maps'),
      el('p', 'v2-sub', 'One purchase opens chapters 2–4 for good, on every device with your Apple ID. No ads, no subscriptions.'),
      chapters,
      price,
      row,
    ];
    if (!purchasesAvailable()) body.splice(4, 0, el('p', 'v3-hint', 'Purchases are not available right now.'));
    this.showOverlay('v3-unlock', body);
    void unlockPrice().then((p) => {
      if (p) price.textContent = p;
    });
  }

  /** The answer to a purchase restore, once the screen has settled (after a
   *  redraw): shown whatever the Call-outs setting. */
  private showBannerSoon(title: string, text: string, icon: CalloutIcon): void {
    requestAnimationFrame(() => this.showBanner(title, text, { now: true, always: true, icon }));
  }

  /** A titled card of settings rows. */
  private setCard(title: string, rows: HTMLElement[]): HTMLElement {
    const card = el('section', 'v3-set-card');
    card.append(el('h3', 'v2-setting-group', title), ...rows);
    return card;
  }

  /** Dev: every sound in the game, by family, with a play button, its
   *  files and where they came from (public/v3/audio/CREDITS.json). */
  private async showSoundBoard(): Promise<void> {
    // Developer mode only: compiled out of the store build.
    if (!STORE) {
      this.audio.unlock();
      let credits: { file: string; source: string; licence: string }[] = [];
      try {
        credits = await (await fetch(`${import.meta.env.BASE_URL ?? './'}v3/audio/CREDITS.json`)).json();
      } catch {
        /* shown without sources */
      }
      const list = el('div', 'v3-board');
      for (const id of CUE_IDS) {
        const def = SOUNDS[id];
        const row = el('div', 'v3-board-row');
        const play = button('▶', 'v2-dev-chip', () => {
          if (MUSIC_CUES.includes(id as MusicCue)) this.boardMusic = id as MusicCue;
          else this.audio.play({ id, x: 800, y: 450 });
        });
        play.dataset.cue = id;
        play.dataset.sfx = 'board';
        const c = credits.find((x) => x.file === def.files[0]);
        const src = c ? `${c.licence} · ${c.source.startsWith('uisfx') ? 'uisfx (recorded)' : 'synthesized'}` : '';
        row.append(play, el('strong', '', id), el('span', '', `${def.bus} · vol ${def.volume} · ${def.files.length} file${def.files.length > 1 ? 's' : ''}${LOOP_CUES.includes(id as LoopCue) ? ' · loop (one pass)' : ''}`), el('em', '', src));
        list.append(row);
      }
      const stop = button('Stop music', 'v2-btn', () => (this.boardMusic = null));
      stop.dataset.sfx = 'board';
      const row = el('div', 'v2-btn-row');
      row.append(
        stop,
        button('Back', 'v2-btn primary', () => {
          this.boardMusic = undefined;
          this.showSettings();
        }),
      );
      this.boardMusic = 'menu.music';
      this.showOverlay('v3-soundboard', [el('h2', '', 'Sound board'), el('p', 'v2-sub', 'Every sound in the game. Files and licences: public/v3/audio/CREDITS.json. To change one, see docs/design/v3-sound-round1.md.'), list, row]);
    }
  }

  /** Settings → Sound: on/off, volume, music. Saved on this device.
   *  `redraw`: the screen to draw again once Sound is switched (Settings,
   *  or the pause menu's Settings). */
  private soundRows(redraw?: () => void): HTMLElement[] {
    const a = this.audio.settings;
    const mute = this.switchRow('sound', 'Sound', 'Effects and music. The phone’s silent switch still applies.', !a.muted, (on) => this.audio.setSettings({ muted: !on }), redraw);
    const slider = (id: string, title: string, value: number, set: (v: number) => void) => {
      const r = el('label', 'v2-setting v3-slider-row');
      const input = document.createElement('input');
      input.type = 'range';
      input.min = '0';
      input.max = '100';
      input.value = String(Math.round(value * 100));
      input.className = 'v3-range';
      input.dataset.setting = id;
      input.disabled = a.muted;
      input.addEventListener('input', () => set(Number(input.value) / 100));
      r.append(el('strong', '', title), input);
      return r;
    };
    return [
      mute,
      slider('volume', 'Volume', a.volume, (v) => this.audio.setSettings({ volume: v })),
      slider('music', 'Music', a.music, (v) => this.audio.setSettings({ music: v })),
    ];
  }

  /** Watch mode's bot: who plays (round 12). One chip per persona, and the
   *  chosen one's description. */
  private personaRow(): HTMLElement {
    const st = this.devSettings;
    const row = el('div', 'v2-setting v2-persona');
    const chips = el('div', 'v2-persona-chips');
    for (const id of PERSONA_ORDER) {
      const b = button(PERSONAS[id].label ?? id, `v2-dev-chip${st.bot === id ? ' on' : ''}`, () => {
        st.bot = id;
        saveDevSettings(st);
        this.showSettings();
      });
      b.dataset.persona = id;
      chips.append(b);
    }
    const p = PERSONAS[st.bot] ?? YOU;
    const body = el('div', 'v2-setting-text');
    const pace = p.speed && p.speed !== 1 ? ` Its game runs at ${p.speed}×, the speed it plays at, so 1× here is its real time.` : '';
    body.append(el('strong', '', 'Bot personality'), chips, el('span', 'v2-persona-blurb', `${p.blurb ?? ''}${pace}`));
    row.append(body);
    return row;
  }

  /** Call-outs: All (a new player's teaching), Essential (only what must be
   *  answered now), Off (only the last-ship alarm). */
  private calloutRow(): HTMLElement {
    const level = this.alerts.level;
    const row = el('div', 'v2-setting v3-choice-row');
    const chips = el('div', 'v3-choice');
    chips.setAttribute('role', 'radiogroup');
    for (const id of CALLOUT_LEVELS) {
      const b = button(CALLOUT_LABEL[id], `v2-dev-chip${id === level ? ' on' : ''}`, () => {
        this.alerts.level = id;
        saveCalloutLevel(id);
        this.showSettings();
      });
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(id === level));
      b.dataset.callouts = id;
      chips.append(b);
    }
    row.append(el('strong', '', 'Call-outs'), chips, el('span', '', CALLOUT_BLURB[level]));
    return row;
  }

  /** Settings → Show tips again (pause-menu round): every enemy, weapon and
   *  map is introduced again the next time the player meets it, and a fresh
   *  save's first-map tips come back. */
  private tipsRow(): HTMLElement {
    const seen = seenTypes();
    const n = [...seen].filter((id) => !id.startsWith('tip:')).length;
    const row = this.infoRow('Show tips again', `Each new type is explained once. ${n ? `${n} met.` : 'None met yet.'}`);
    row.dataset.setting = 'tips';
    row.dataset.tipsSeen = String(seen.size);
    const b = button('Show again', 'v2-btn v3-set-btn', () => {
      clearSeen();
      this.showSettings();
    });
    b.dataset.tipsReset = '1';
    b.disabled = !seen.size;
    row.append(b);
    return row;
  }

  private switchRow(id: string, title: string, text: string, on: boolean, set: (on: boolean) => void, redraw: () => void = () => this.showSettings()): HTMLElement {
    const sw = button('', `v2-switch${on ? ' on' : ''}`, () => {
      set(!on);
      redraw();
    });
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-checked', String(on));
    sw.dataset.setting = id;
    const row = el('div', 'v2-setting');
    const body = el('div', 'v2-setting-text');
    body.append(el('strong', '', title), el('span', '', text));
    row.append(body, sw);
    return row;
  }

  /** Dev mode's menu strip: run length preset and start wave. */
  private devPanel(): HTMLElement {
    const box = el('div', 'v2-dev');
    const render = () => {
      const st = this.devSettings;
      const presets = el('div', 'v2-dev-presets');
      for (const id of DEV_ORDER) {
        const b = button(DEV_PRESETS[id].label, `v2-dev-chip${st.preset === id ? ' on' : ''}`, () => {
          st.preset = id;
          saveDevSettings(st);
          render();
        });
        b.dataset.preset = id;
        presets.append(b);
      }
      const wave = el('div', 'v2-dev-wave');
      const bump = (d: number) => () => {
        st.wave = Math.max(1, Math.min(lastEventWave(), st.wave + d));
        saveDevSettings(st);
        render();
      };
      wave.append(el('span', '', 'Start wave'), button('−', 'v2-dev-chip', bump(-1)), el('b', '', `${st.wave}`), button('+', 'v2-dev-chip', bump(1)));
      const gun = el('div', 'v2-dev-presets');
      gun.append(el('span', 'v3-dev-label', 'Gun'));
      for (const id of Object.keys(DEV_ARMORY) as DevArmory[]) {
        const b = button(DEV_ARMORY[id], `v2-dev-chip${st.armory === id ? ' on' : ''}`, () => {
          st.armory = id;
          saveDevSettings(st);
          render();
        });
        b.dataset.devArmory = id;
        gun.append(b);
      }
      box.replaceChildren(
        el('strong', 'v2-dev-title', st.watch ? 'DEV · WATCH MODE' : 'DEV PLAYTEST'),
        presets,
        wave,
        gun,
        el('p', 'v2-dev-blurb', `${DEV_PRESETS[st.preset].blurb}${st.watch ? ` Tap a map to watch ${st.bot === YOU.id ? 'bot-you' : `the ${PERSONAS[st.bot]?.label ?? st.bot} bot`} play it; touch the battlefield to take over.` : ''}`),
      );
    };
    render();
    return box;
  }

  /** Start a run on `id`; with `free`, a Free Play run set up that way. */
  private play(id: MapId, free: FreeSetup | null = null, lab: LabSetup | null = null, convoy: ConvoySetup | null = null, encounters: EncounterSetup | null = null, jump?: { start: number; retry: NonNullable<PlayLog['retry']> }, armory?: ArmoryLevels, labWatch = false): void {
    if (this.askBeforeNew(() => this.play(id, free, lab, convoy, encounters, jump, armory))) return;
    this.rebuiltShown = null;
    // Playtest knobs: ?wave=N starts at wave N, ?seed=N replays one seed.
    // Dev mode adds a run-length preset and a start wave.
    // A map card's full run in the Test Lab (round 10) is the campaign's own
    // map from wave 1: no playtest knob, dev preset or watch bot changes it.
    const params = new URLSearchParams(location.search);
    const fullMap = lab?.plays === 'full';
    const preset = this.dev && !free && !fullMap ? DEV_PRESETS[this.devSettings.preset] : null;
    const tempo = preset?.tempo;
    // A Test Lab "Skip to boss" (round 12, `jump`) starts at the boss rounds.
    const start = jump ? jump.start : free ? free.wave : fullMap ? 1 : (!STORE && Number(params.get('wave'))) || (this.dev ? this.devSettings.wave : 1);
    const skip = tempo ? firstPlayedWave(start, tempo) : start;
    // The rollout (log v79, data/rollout.ts): the campaign run of a map in a
    // rolled-out chapter, from wave 1 at the real tempo, plays the map card's
    // production setup (its encounters and convoy), and the log says so. Not
    // Free Play, a test's own setup, a skip to the boss, or a dev preset.
    const production = !free && !lab && !jump && !tempo && skip === 1;
    const rolled = production ? campaignSetup(id) : null;
    if (rolled) {
      encounters = rolled.encounters;
      convoy = rolled.convoy;
    }
    // The campaign with the Test Lab's tools (log v79): the same run, with
    // the chapter's Test Lab Armory in place of the player's, notes on, a
    // wave skip, and nothing banked. Off unless the player turned it on.
    const toolsRun = !free && !lab && !jump && !this.dev && this.toolsOn() ? { chapter: chapterOf(id), auto: labArmoryIsAuto(loadLabArmory(), chapterOf(id)) } : null;
    // The Campaign tools switch (Settings): a real campaign run, its progress
    // saved, with the Skip keys on its pause menu. Not the lab-tools run above.
    const skipsRun = !free && !lab && !jump && !this.dev && !toolsRun && campaignToolsOn();
    const seed = !STORE && params.has('seed') ? Number(params.get('seed')) : this.seedCounter++;
    // A Test Lab Watch run (log v65) plays the card's own setup, with the
    // "you" bot at the controls; the dev watch mode stays the dev's.
    labWatch = labWatch && !!lab;
    const watch = labWatch || (this.dev && !free && !fullMap && this.devSettings.watch);
    const botId = labWatch ? YOU.id : this.devSettings.bot;
    if (this.rec) this.endRun('quit');
    this.free = free ? structuredClone(free) : null;
    this.radarShown = false;
    this.redShown = false;
    this.stashTipped = false;
    this.storePress = null;
    const freePlay = free ? freePlaySetup(free) : undefined;
    // The carrier's paint: the skin picked in the Armory (data/skins.ts).
    setCarrierSkin(carrierSkinOf(this.progress));
    this.game = createGame(id, seed, skip, tempo, armory ?? (toolsRun ? labArmoryLevels(loadLabArmory(), toolsRun.chapter) : free ? freeArmory(free) : this.runArmory()));
    if (freePlay) applyFreePlay(this.game, freePlay);
    if (lab) applyLab(this.game, lab);
    // The Map & Convoy Lab: the map's authored encounters, then the convoy
    // policy this test is played under (the order a replay applies them in).
    if (encounters) applyEncounters(this.game, encounters);
    if (convoy) applyConvoy(this.game, convoy);
    // A new player's first run (web beta, Dec 23 2026; the logs: a desktop
    // player closed the first-shot tip, never fired, and lost 3 to 5 ships
    // in wave 1 before learning to shoot): on the first map, until the
    // first-shot tip has been met, wave 1 sinks nothing (Game.training) and
    // the speed button waits for wave 2.
    const training = NEW_PLAYER_HELP && production && !toolsRun && !this.dev && id === MAP_ORDER[0] && !hasSeen('tip:basics') ? { waves: TRAINING_WAVES } : null;
    if (training) this.game.training = training.waves;
    if (!lab) this.endLabRun();
    this.tools = toolsRun;
    this.skips = skipsRun;
    this.root.classList.toggle('tools-on', !!toolsRun);
    this.rec = new Recorder(this.game, {
      build: __BUILD__,
      startedAt: new Date().toISOString(),
      firstWave: skip,
      ...(toolsRun ? { tools: { ...toolsRun } } : {}),
      ...(skipsRun ? { skips: { waves: [] } } : {}),
      ...(freePlay ? { freePlay } : {}),
      ...(lab ? { lab } : {}),
      ...(encounters ? { encounters } : {}),
      ...(convoy ? { convoy } : {}),
      ...(training ? { training } : {}),
      ...(tempo ? { tempo, dev: { preset: this.devSettings.preset, ...(watch && !labWatch ? { watch: true, bot: this.devSettings.bot } : {}) } } : {}),
      ...(labWatch ? { control: playControl(botId, []) } : {}),
      ...(jump ? { retry: jump.retry } : {}),
      device: this.deviceInfo(),
    });
    this.lastTel = null;
    // The campaign journal: a real campaign run (not Free Play, the Test Lab,
    // a retry or a developer run) opens an entry with the Armory it took and
    // the scrap banked.
    this.journalRun = null;
    if (!free && !lab && !jump && !this.dev && !toolsRun) {
      this.journalRun = this.rec.log.id;
      this.journal({ kind: 'run_started', runId: this.rec.log.id, map: id, armory: heldLevels(this.game.armory), held: heldLevels(this.progress.armory), scrap: this.progress.scrap, ...(skipsRun ? { tools: true as const } : {}) });
    }
    // The web beta's bounty runs (docs/BOUNTY.md): a real campaign run played
    // with an X handle set gets a server-issued run id now.
    if (BETA_SHARE && !free && !lab && !jump && !this.dev && !toolsRun && !watch) startBountyRun(this.rec.log.id, id);
    // A skip is not a whole run: no Map & Convoy Lab telemetry for it.
    if (!jump && this.telWanted(!!lab)) {
      this.rec.telemetry(lab ? 'lab' : watch ? 'watch' : free ? 'freePlay' : 'campaign', watch ? botId : 'human', {
        touch: navigator.maxTouchPoints > 0,
        w: window.innerWidth,
        h: window.innerHeight,
        landscape: window.innerWidth >= window.innerHeight,
      });
    }
    this.startWatch(watch, seed, botId, labWatch);
    if (watch) this.setSpeed(this.botSpeed);
    else if (preset) this.setSpeed(preset.speed);
    else if (training) this.setSpeed(1);
    this.begin();
  }

  private deviceInfo(): PlayLog['device'] {
    return {
      w: window.innerWidth,
      h: window.innerHeight,
      dpr: window.devicePixelRatio || 1,
      touch: navigator.maxTouchPoints > 0,
      ua: navigator.userAgent.slice(0, 160),
    };
  }

  /** The main gun for a run: the one equipped upgrade, or a dev override
   *  (the base gun, or the equipped upgrade, Wide Warhead if none, maxed). */
  private runArmory(): ArmoryLevels {
    if (!this.dev || this.devSettings.armory === 'yours') return runLoadout(this.progress);
    if (this.devSettings.armory === 'none') return {};
    const eq = this.progress.equipped;
    const ids = [eq.gun ?? 'warhead', eq.hull, eq.supply].filter((a): a is ArmoryId => !!a);
    return Object.fromEntries(ids.map((a) => [a, ARMORY[a].max]));
  }

  /** Watch mode on or off for the run starting now. */
  private startWatch(watch: boolean, seed: number, persona = YOU.id, lab = false): void {
    this.bot = watch ? new Mimic(PERSONAS[persona] ?? YOU, seed) : null;
    this.control = watch ? 'bot' : 'you';
    this.labWatch = watch && lab;
    // A Test Lab Watch run starts at 1x; the dev's watch speed is kept.
    this.botSpeed = this.labWatch ? 1 : this.devSettings.watchSpeed;
    // A run carried on from another (a wave retry) whose player held the
    // controls last: the bot takes them back from here.
    if (watch && this.rec && this.rec.controller !== 'bot') this.rec.control('bot');
    this.useSpeedSteps(watch ? WATCH_SPEED_STEPS : this.dev ? DEV_SPEED_STEPS : SPEED_STEPS);
    this.root.classList.toggle('watching', watch);
    this.root.classList.toggle('watch-lab', this.labWatch);
    this.syncControl();
  }

  /** Freeze the screen on a log's game as it stood at `step`. */
  private showMoment(log: PlayLog, step: number): { wave: number; waveT: number; phase: string } {
    const upto = log.commands.findIndex((c) => c[0] > step);
    const g = replayTo(log, step, upto < 0 ? log.commands.length : upto);
    g.events = [];
    this.resetFinale();
    if (this.rec) this.endRun('quit');
    this.rec = null;
    this.bot = null;
    this.labWatch = false;
    this.game = g;
    this.lastPhase = g.phase;
    this.paused = true;
    this.root.classList.add('playing');
    this.root.classList.remove('watching', 'watch-lab', 'watch-bot');
    this.hideOverlay();
    this.syncConvoy();
    return { wave: g.wave, waveT: g.waveT, phase: g.phase };
  }

  /** Watch mode: take over (back to 1×) or hand back (to the watch speed). */
  private setControl(who: Controller): void {
    if (!this.bot || !this.rec || !this.game || who === this.control) return;
    this.control = who;
    this.rec.control(who);
    this.hold = null;
    this.dropGesture();
    const lab = this.labWatch;
    if (who === 'you') {
      this.setSpeed(1);
      this.showBanner('YOU HAVE CONTROL', lab ? 'Playing from here. Let the bot play hands it back.' : 'Tap BOT on the right to hand back.', { now: true, key: 'control', kind: 'status' });
    } else {
      this.setSpeed(this.botSpeed);
      this.showBanner('BOT HAS CONTROL', lab ? 'Tap Take over to play from here.' : 'Touch the battlefield to take over.', { now: true, key: 'control', kind: 'status' });
      if (this.game.phase === 'draft') this.botDraft(this.game);
    }
    this.syncControl();
    // The draft on screen changes hands too: drawn again for whoever has it.
    if (lab && this.game.phase === 'draft' && this.overlay.dataset.screen === 'draft') {
      this.showDraft(this.game);
      this.armDraft();
    }
  }

  private syncControl(): void {
    const bot = this.control === 'bot';
    if (this.labWatch) {
      this.controlBtn.replaceChildren(el('b', '', bot ? 'Take over' : 'Let bot play'), el('span', '', bot ? 'bot playing' : 'you playing'));
      this.controlBtn.setAttribute('aria-label', bot ? 'The bot is playing. Take over.' : 'You are playing. Let the bot play.');
    } else {
      this.controlBtn.replaceChildren(el('b', '', bot ? 'BOT' : 'YOU'), el('span', '', bot ? 'take over' : 'hand back'));
      this.controlBtn.setAttribute('aria-label', bot ? 'The bot is playing. Take over.' : 'You are playing. Hand back to the bot.');
    }
    this.controlBtn.classList.toggle('bot', bot);
    this.controlBtn.dataset.control = this.control;
    this.root.classList.toggle('watch-bot', !!this.bot && bot);
  }

  /** A Test Lab Watch run's pause menu: hand the controls over from there
   *  too (the game stays paused; Resume plays on with the new hands). */
  private watchActions(): HTMLElement[] {
    if (!this.labWatch || !this.bot) return [];
    const bot = this.control === 'bot';
    const b = button(bot ? '🎮 Take over' : '🤖 Let the bot play', 'v2-btn v3-lab-act v3-watch-swap', () => {
      this.setControl(bot ? 'you' : 'bot');
      this.showPauseMenu();
    });
    b.dataset.watchSwap = bot ? 'you' : 'bot';
    return [b];
  }

  /** Watching the bot fast, cards deal in faster too. */
  private dealScale(): number {
    return this.bot && this.control === 'bot' ? 1 / Math.sqrt(Math.max(1, this.speed)) : 1;
  }

  /** The bot's draft: its pick lights up for a moment (shorter when
   *  watching fast), then it takes it. */
  private botDraft(g: Game): void {
    const bot = this.bot;
    if (!bot) return;
    const wave = g.wave;
    const live = () => this.game === g && g.phase === 'draft' && g.wave === wave && this.control === 'bot';
    // The whole hand is dealt before the bot's pick shows, at any speed.
    const dealt = (DEAL_MS + DEAL_STAGGER_MS * (g.offer.length - 1)) * this.dealScale();
    // Quartermaster 5: the free level-up first, on the weapon it stacks.
    const free = freeLevelPick(g);
    if (free) {
      setTimeout(() => {
        if (!live() || !this.rec?.freeLevel(free)) return;
        this.showDraft(g);
        this.armDraft();
        this.botDraft(g);
      }, dealt + 700 / Math.sqrt(this.speed));
      return;
    }
    // Quartermaster: a hand with nothing it wants, it deals again.
    if (bot.wantsReroll(g)) {
      setTimeout(() => {
        if (!live() || !this.rec?.reroll()) return;
        this.showDraft(g);
        this.armDraft();
        this.botDraft(g);
      }, dealt + 700 / Math.sqrt(this.speed));
      return;
    }
    const choice = bot.choose(g);
    setTimeout(() => {
      if (!live()) return;
      this.overlay.querySelector(`[data-upgrade="${choice.id}"]`)?.classList.add('bot-pick');
      this.overlay.querySelector('.v2-panel')?.append(el('p', 'v2-sub v2-bot-says', `Bot picks ${cardName(choice.id, (!isSpecialCard(choice.id) ? (g.levels[choice.id] ?? 0) : 0) + 1)}`));
    }, dealt);
    setTimeout(
      () => {
        if (live()) this.rec?.pick(choice.id, choice.replace);
      },
      dealt + 1400 / Math.sqrt(this.speed),
    );
  }

  /** Round 12 (the player: "when I fail like this in the test lab have an
   *  option to reset that wave so I can try again or I can also skip forward
   *  to the boss wave so all of that can save me time"): the Test Lab's two
   *  jumps, for its end screen and its pause menu. "Retry wave N": the wave
   *  in play (or just lost) again from its start, as it was (the run
   *  replayed to there: the same weapons, ships, score and Scrap). "Skip to
   *  boss" (a full map run before its boss rounds): a new run from the
   *  first boss round holding the weapons held now. Either one seals this
   *  run's log (lost, or left) and starts a new log marked `retry`. */
  private labJumps(g: Game): HTMLElement[] {
    const run = this.labRun;
    const rec = this.rec;
    if (!run || !rec || !g.lab || this.playback || rec.game !== g) return [];
    const out: HTMLElement[] = [];
    const mark = rec.mark;
    if ((g.phase === 'wave' || g.phase === 'lost') && mark.wave <= g.wave) {
      const label = mark.wave >= EVENT_WAVE && eventFor(g) ? 'Retry the boss rounds' : `Retry wave ${mark.wave}`;
      const b = button(label, 'v2-btn v3-lab-act v3-lab-retry', () => this.labRetry());
      b.dataset.labRetry = String(mark.wave);
      out.push(b);
    }
    if (g.lab.full && eventFor(g) && g.wave < EVENT_WAVE && g.phase !== 'won') {
      const b = button('Skip to boss', 'v2-btn v3-lab-act v3-lab-skip', () => this.labSkipToBoss());
      b.dataset.labSkip = '1';
      out.push(b);
    }
    return out;
  }

  /** The run's log sealed (a loss as lost, anything else as left) and kept
   *  with the card's tests, for a jump to start a new one. */
  private sealForJump(): PlayLog | null {
    const run = this.labRun;
    const g = this.game;
    if (!run || !g || !this.rec) return null;
    const log = this.endRun(g.phase === 'lost' ? 'lost' : 'quit');
    this.rec = null;
    this.labDraft = null;
    if (!log) return null;
    clearRun(log.id);
    keepLabLog(run.card.id, log);
    return log;
  }

  /** "Retry wave N" (round 12): as the dev retry, for a test. */
  private labRetry(): void {
    const run = this.labRun;
    const rec = this.rec;
    if (!run || !rec) return;
    const mark = { ...rec.mark };
    const log = this.sealForJump();
    if (!log) return;
    const g = replayTo(log, mark.steps, mark.commands);
    // The replay's own banners and blasts are old news.
    g.events = [{ kind: 'wave', wave: g.wave }];
    this.lastTel = null;
    this.game = g;
    this.rec = new Recorder(
      g,
      {
        build: __BUILD__,
        startedAt: new Date().toISOString(),
        firstWave: log.firstWave,
        ...(log.tempo ? { tempo: log.tempo } : {}),
        ...(log.freePlay ? { freePlay: log.freePlay } : {}),
        ...(log.lab ? { lab: log.lab } : {}),
        ...(log.encounters ? { encounters: log.encounters } : {}),
        ...(log.convoy ? { convoy: log.convoy } : {}),
        ...(log.training ? { training: log.training } : {}),
        ...(log.control ? { control: playControl(log.control.bot, []) } : {}),
        retry: { of: log.id, wave: mark.wave, step: mark.steps },
        device: this.deviceInfo(),
      },
      { log, mark },
    );
    this.startWatch(!!run.watch, g.seed, YOU.id, true);
    if (run.watch) this.setSpeed(this.botSpeed);
    this.root.classList.add('lab-on');
    this.begin();
  }

  /** "Skip to boss" (round 12): the card's run again from the first boss
   *  round, holding the weapons held now. */
  private labSkipToBoss(): void {
    const run = this.labRun;
    const g = this.game;
    if (!run || !g) return;
    const loadout = g.slots.filter((id) => (g.levels[id] ?? 0) > 0).map((id) => ({ id, level: g.levels[id]! }));
    // The same Armory as the run it skips from (the Test Lab's, on a map card).
    const armory = { ...g.armory };
    const log = this.sealForJump();
    if (!log) return;
    const plan = labRunPlan(run.card, run.setup, null);
    this.play(run.card.map, null, { ...plan.lab, loadout, ...(log.lab?.armory ? { armory: log.lab.armory } : {}) }, plan.convoy, plan.encounters, { start: EVENT_WAVE, retry: { of: log.id, wave: EVENT_WAVE, step: 0, skip: true } }, armory, !!run.watch);
    this.labRun = run;
    this.root.classList.add('lab-on');
  }

  /** Dev: restart the wave just lost, with the same cards, ships and score,
   *  as a new log that carries the old run's inputs up to that wave. */
  private retryWave(rec: Recorder): void {
    const { mark, log } = rec;
    const g = replayTo(log, mark.steps, mark.commands, { telemetry: this.telWanted(false) });
    this.lastTel = null;
    // The replay's own banners and blasts are old news.
    g.events = [{ kind: 'wave', wave: g.wave }];
    this.game = g;
    this.rec = new Recorder(
      g,
      {
        build: __BUILD__,
        startedAt: new Date().toISOString(),
        firstWave: log.firstWave,
        ...(log.tempo ? { tempo: log.tempo } : {}),
        // (A rolled-out map's run carries its encounters and convoy.)
        ...(log.encounters ? { encounters: log.encounters } : {}),
        ...(log.convoy ? { convoy: log.convoy } : {}),
        ...(log.training ? { training: log.training } : {}),
        dev: { preset: log.dev?.preset ?? 'full', retryOf: log.id, ...(log.dev?.watch ? { watch: true, ...(log.dev.bot ? { bot: log.dev.bot } : {}) } : {}) },
        device: log.device,
      },
      { log, mark },
    );
    // A watched run from before personas was played by you-v1.
    this.startWatch(!!log.dev?.watch && this.dev, log.seed, log.dev?.bot ?? 'you-v1');
    if (this.bot) this.setSpeed(this.devSettings.watchSpeed);
    this.begin();
  }

  private setSpeed(v: number): void {
    const k = Math.max(0, this.speedSteps.indexOf(v));
    this.speed = this.speedSteps[k];
    this.speedSlider.set(k);
    this.rec?.speed(this.speed);
  }

  private begin(): void {
    if (!this.game) return;
    this.resetFinale();
    this.ghostRun = null;
    this.lastPhase = null;
    this.acc = 0;
    this.paused = false;
    this.pauseBtn.textContent = 'II';
    this.root.classList.add('playing');
    this.syncConvoy();
    this.hideOverlay();
    // The HUD drew the run before until the next frame: the overlay is gone
    // now, so the counter must already be the new run's (a Test Lab "Skip
    // to boss" showed "WAVE 1 of 10" over boss round 1 for a frame, and the
    // e2e read it whenever no frame fell between the tap and the check).
    this.renderHud(this.game);
  }

  /** The foot of the dock (round 16: no left rail): the map's convoy command, one big button
   *  (Tactical on a map with a command: Hold on Sowers' Reach). Every other
   *  run, in every game type, shows nothing there (round 16: no "CONVOY
   *  sails itself" note, and no flow slider or formation button). */
  private syncConvoy(): void {
    const g = this.game;
    const policy = g?.convoy?.setup.policy ?? 'current';
    for (const p of ['auto', 'formation', 'tactical']) this.root.classList.toggle(`convoy-${p}`, policy === p);
    this.commandBox.replaceChildren();
    this.commandBtns = [];
    this.commandsTaught.clear();
    this.commandSays.classList.remove('on');
    const cmds = g ? convoyCommands(g) : [];
    // The dock's foot is laid out for the button only when there is one.
    this.root.classList.toggle('convoy-command', cmds.length > 0);
    if (!cmds.length) return;
    for (const id of cmds) {
      const def = COMMANDS[id];
      const b = button('', 'v3-command v3-big-cmd', () => this.giveCommand(id));
      b.dataset.command = id;
      const state = el('small', '', 'READY');
      const bar = el('i');
      b.append(el('b', '', def.name), state, bar);
      this.commandBox.append(b);
      this.commandBtns.push({ id, el: b, state, bar, key: '' });
    }
    this.commandBox.append(this.commandSays);
  }

  /** Words beside the command buttons for a couple of seconds. */
  private sayCommand(text: string, refused: boolean): void {
    const t = this.commandSays;
    t.textContent = text;
    t.classList.toggle('refused', refused);
    t.classList.remove('on');
    void t.offsetWidth;
    t.classList.add('on');
    const n = ++this.commandSaysT;
    window.setTimeout(() => {
      if (n === this.commandSaysT) t.classList.remove('on');
    }, refused ? 2600 : 2000);
  }

  /** A tap on a command's button: given through the recorder (a logged
   *  input). The first time each is given in a run its cost is said once;
   *  a refusal shakes the button and says why. */
  private giveCommand(id: CommandId): void {
    const g = this.game;
    if (!g || !this.rec || this.paused || this.playback || g.phase !== 'wave') return;
    const was = g.convoy?.holding;
    const stopping = id === 'hold' && !was ? holdable(g).length : 0;
    const res = this.rec.command(id);
    const c = this.commandBtns.find((o) => o.id === id);
    if (!res.ok) {
      this.audio.ui('ui.back');
      this.sayCommand(`${COMMANDS[id].name.toUpperCase()}: ${refusalText(g, id, res.why)}`, true);
      if (c) {
        c.el.classList.remove('refused');
        void c.el.offsetWidth;
        c.el.classList.add('refused');
      }
      return;
    }
    this.audio.ui('ui.toggle');
    if (id === 'hold') this.sayCommand(was ? 'RELEASED: the held ships sail on' : `HOLDING: ${stopping} ship${stopping === 1 ? '' : 's'} stopped`, false);
    if (!this.commandsTaught.has(id)) {
      this.commandsTaught.add(id);
      const def = COMMANDS[id];
      this.showBanner(def.name.toUpperCase(), `${def.says} ${def.cost}`, { now: true, kind: 'status', icon: 'wave' }, null);
    }
  }

  /** Each frame: every command button says where it stands. */
  private renderCommands(g: Game): void {
    for (const c of this.commandBtns) {
      const st = commandState(g, c.id);
      const def = COMMANDS[c.id];
      const total = CONVOY.hold.max;
      const cool = CONVOY.hold.cooldown;
      // Round 15: it glows when now is the moment (a ship about to sail onto
      // a mine, a shell coming down where a ship is about to be).
      const advised = commandAdvised(g, c.id);
      const label = st.active ? `${def.active.toUpperCase()} ${Math.ceil(st.left)}` : st.cool > 0 ? `WAIT ${Math.ceil(st.cool)}` : advised ? 'NOW!' : st.ready ? 'READY' : 'NO SHIPS';
      const name = st.active ? 'Release' : def.name;
      const fill = st.active ? st.left / total : st.cool > 0 ? 1 - st.cool / cool : st.ready ? 1 : 0;
      const key = `${name}|${label}|${st.active ? 'a' : st.ready ? 'r' : 'w'}|${Math.round(fill * 40)}|${advised}`;
      if (key === c.key) continue;
      c.key = key;
      c.el.firstElementChild!.textContent = name;
      c.state.textContent = label;
      c.bar.style.width = `${Math.round(fill * 100)}%`;
      c.el.classList.toggle('active', st.active);
      c.el.classList.toggle('waiting', !st.active && !st.ready);
      c.el.classList.toggle('advised', advised);
      c.el.setAttribute('aria-disabled', String(!st.ready));
      c.el.setAttribute('aria-label', `${name}: ${def.says} ${def.cost} ${label.toLowerCase()}`);
    }
  }

  /** The player picks a draft card. A weapon picked has been used: the map
   *  briefing may name it from now on (platform/seen.ts). Only a pick or a
   *  load counts, not a card dealt (the Dec 6 notes: "not used yet"; #295
   *  had counted every card dealt). */
  private pickCard(g: Game, id: CardId, replace?: AbilityId): void {
    if (!this.rec || g.phase !== 'draft' || !g.offer.includes(id)) return;
    this.rec.pick(id, replace);
    if (!this.playback && !isSpecialCard(id)) reveal(`weapon:${id}`);
  }

  /** The draft: three weapons. With all slots full a new one can still be
 *  taken: tap it, then tap the held weapon it replaces. */
  private showDraft(g: Game, swapping: AbilityId | null = null, freeing = false): void {
    const owned = g.slots;
    const full = owned.length >= MAX_SLOTS;
    // Quartermaster 5's free level-up: after its button, the held weapons
    // below MAX are tapped to take the level (the draft's pick stays).
    if (freeing && (swapping || g.freeLevelsLeft <= 0)) freeing = false;
    const slots = el('div', `v2-slots${swapping || freeing ? ' choosing' : ''}`);
    for (let i = 0; i < MAX_SLOTS; i++) {
      const id = owned[i];
      const lv = id ? (g.levels[id] ?? 0) : 0;
      const label = id ? `${abilityName(id, lv)} ${lv >= ABILITY_MAX ? 'MAX' : `LV ${lv}`}` : 'Empty slot';
      if (freeing && id && lv < ABILITY_MAX) {
        const chip = button(label, 'v2-slot v3-free-slot', () => {
          if (!this.rec?.freeLevel(id)) return;
          this.audio.ui(lv + 1 >= ABILITY_MAX ? 'card.max' : 'card.pick');
          this.showDraft(g);
          this.overlay.querySelector<HTMLElement>('.v2-draft')?.setAttribute('data-armed', '1');
        });
        chip.dataset.sfx = 'card';
        chip.dataset.free = id;
        chip.prepend(upgradeIcon(id, 16));
        chip.append(el('span', 'v3-free-plus', '+1'));
        slots.append(chip);
        continue;
      }
      if (swapping && id) {
        const chip = button(label, 'v2-slot swap', () => {
          this.audio.ui('card.pick');
          this.pickCard(g, swapping, id);
        });
        chip.dataset.sfx = 'card';
        chip.dataset.slot = id;
        chip.prepend(upgradeIcon(id, 16));
        chip.append(el('span', 'v2-slot-x', '✕'));
        slots.append(chip);
        continue;
      }
      const chip = el('span', `v2-slot${id ? '' : ' empty'}`, label);
      if (id) chip.prepend(upgradeIcon(id, 16));
      if (id) chip.style.setProperty('--card-color', ICON_COLOR[id]);
      slots.append(chip);
    }
    this.picking = false;
    const cards = g.offer.map((id, i) => {
      const special = isSpecialCard(id);
      const lvl = special ? 0 : (g.levels[id] ?? 0);
      const next = lvl + 1;
      const takeable = canTake(g.levels, id);
      const swappable = canSwapIn(g.levels, id);
      const maxed = !special && lvl >= ABILITY_MAX;
      // The last level is called MAX, not "evolves" (round 7 playtest).
      const toMax = !special && next === ABILITY_MAX;
      const badge = id === 'resupply' ? 'NO SWAP' : id === 'lifeboat' ? '+1 LIFE' : maxed ? 'MAXED' : swappable ? 'SWAP IN' : toMax ? 'MAX' : lvl > 0 ? 'LEVEL UP' : 'NEW';
      const chosen = swapping === id;
      const card = button('', `v2-card${takeable || swappable ? '' : ' locked'}${id === 'resupply' ? ' resupply' : ''}${id === 'lifeboat' ? ' v3-lifeboat' : ''}${swappable ? ' swappable' : ''}${chosen ? ' chosen' : ''}${toMax && !swappable ? ' to-max' : ''}`, () => {
        // Ignore taps that land as the cards appear: the player may still be
        // firing at the wave's last threat.
        if (swapping || freeing || this.picking || performance.now() - this.draftShownAt < DRAFT_ARM_MS) return;
        // A Test Lab Watch run: the bot's pick while it has the controls.
        if (this.labWatch && this.control === 'bot') return;
        if (takeable) {
          // The pick lands with a beat: the card flashes gold, then the wave starts.
          this.picking = true;
          card.classList.add('taken');
          this.audio.ui(toMax ? 'card.max' : 'card.pick');
          const wave = g.wave;
          setTimeout(() => {
            this.picking = false;
            if (this.game === g && g.phase === 'draft' && g.wave === wave) this.pickCard(g, id);
          }, PICK_BEAT_MS);
        } else if (swappable && !isSpecialCard(id)) {
          this.audio.ui('card.swap');
          this.showDraft(g, id);
          this.overlay.querySelector<HTMLElement>('.v2-draft')?.setAttribute('data-armed', '1');
        }
      });
      card.style.setProperty('--deal', `${i * DEAL_STAGGER_MS * this.dealScale()}ms`);
      card.disabled = (!takeable && !swappable) || (!!swapping && !chosen) || freeing;
      card.dataset.upgrade = id;
      card.dataset.sfx = 'card';
      card.style.setProperty('--card-color', ICON_COLOR[id]);
      const top = el('span', 'v2-card-top', '');
      top.append(
        el('span', 'v2-card-answers', id === 'resupply' ? 'Repairs' : id === 'lifeboat' ? 'Lifeboats' : `vs ${ABILITIES[id].answers}`),
        el('span', `v2-badge ${badge === 'SWAP IN' ? 'swap' : badge === 'NEW' ? 'new' : badge === 'MAXED' ? 'off' : badge === 'MAX' ? 'max' : badge === '+1 LIFE' ? 'life' : 'up'}`, badge),
      );
      const art = el('span', 'v2-card-art', '');
      art.innerHTML = cardArtSvg(id);
      if (!special) art.append(cardKindChip(ROSTER[id].cat));
      // A weapon this chapter adds to the draft says so on its card: a band
      // across the card's top edge (the 2026-11-20 playtest: "on top of the
      // card and not overlapped on the middle of card").
      const chapter = chapterOf(g.map.id);
      const debut = !special && !g.freePlay && newInChapter(chapter).includes(id) ? el('span', 'v3-card-debut', newOnTag(chapter)) : null;
      if (debut) card.dataset.debut = String(chapter);
      // The Test Lab (round 8: "I didn't see the grapple upgrade"): the
      // weapon under test is the first card, and says so.
      if (!special && g.lab?.weapon === id) {
        card.dataset.testing = '1';
        art.append(el('span', 'v3-card-testing', 'TESTING'));
      }
      const level = el('span', 'v2-card-level', '');
      let text: string;
      if (id === 'resupply') {
        text = RESUPPLY_TEXT;
      } else if (id === 'lifeboat') {
        // Lifeboats (Armory, level 3+): the lives left now and after.
        const left = Math.max(0, Math.ceil(lossLimit(g) - shipsSunk(g)));
        level.append(el('span', '', `${left} → ${left + 1} lives`));
        text = LIFEBOAT_TEXT;
      } else {
        // One pip per level: those already held, the one this card adds, the rest.
        for (let k = 1; k <= ABILITY_MAX; k++) level.append(el('i', k <= lvl ? 'had' : k === next ? 'gain' : ''));
        level.append(el('span', '', maxed ? 'MAX' : `LV ${next}/${ABILITY_MAX}`));
        text = ABILITIES[id].levels[Math.min(lvl, ABILITY_MAX - 1)];
      }
      const name = cardName(id, next);
      // Only what is particular to this card (round 5: every card said "drops
      // as a pickup, 15 s in the gun", which is how every weapon works).
      // A number keeps its unit on the same line ("1.5 s", not "1.5 / s").
      card.append(...(debut ? [debut] : []), top, art, el('strong', 'v2-card-name', name), level, el('span', 'v2-card-text', text.replace(/(\d) s\b/g, '$1\u00a0s')));
      return card;
    });
    const row = el('div', 'v2-card-row');
    row.append(...cards);
    let rule: HTMLElement | null = null;
    if (swapping) {
      rule = el('p', 'v2-sub v2-swap-prompt', `Swap in ${ABILITIES[swapping].name}: tap the one it replaces, above (its levels are lost).`);
      rule.append(button('Cancel', 'v2-btn v3-cancel', () => {
        this.showDraft(g);
        this.overlay.querySelector<HTMLElement>('.v2-draft')?.setAttribute('data-armed', '1');
      }));
    } else if (freeing) {
      rule = el('p', 'v2-sub v2-swap-prompt v3-free-prompt', 'Free level-up: tap a weapon above to give it a level. Your pick stays.');
      rule.append(button('Cancel', 'v2-btn v3-cancel', () => {
        this.showDraft(g);
        this.overlay.querySelector<HTMLElement>('.v2-draft')?.setAttribute('data-armed', '1');
      }));
    } else if (full) {
      // A line only when the hand changes the choice (round 5: with slots
      // free it repeated the drop rule, the slot chips and the pips). Round 1:
      // with all three at max it must not offer a level-up.
      const allMax = owned.every((id) => (g.levels[id] ?? 0) >= ABILITY_MAX);
      rule = el('p', 'v2-sub', allMax ? 'All three at max: swap one out, or Resupply.' : 'Slots full: level one up, or swap a new one in.');
    }
    // Dev stride: the waves it skips each still deal a card.
    const skipped = g.history[g.history.length - 1]?.wave !== g.wave;
    const title = skipped ? `Wave ${g.wave} skipped` : `Wave ${g.wave} cleared`;
    const more = g.draftsLeft > 1 ? [el('p', 'v2-sub v2-dev-more', `Dev: ${g.draftsLeft} cards to pick before the next wave.`)] : [];
    const head = el('div', 'v2-draft-head');
    head.append(el('span', 'v2-draft-eyebrow', title), el('h2', '', swapping ? 'Choose what it replaces' : freeing ? 'Choose a weapon to level' : 'Choose your weapon'));
    // The portal look: the first draft says what it is, once.
    if (NEW_PLAYER_HELP && !g.freePlay && !this.labRun && (this.teachDraft === g || this.explain('tip:draft', 'tip'))) {
      this.teachDraft = g;
      const line = el('p', 'v2-sub v3-first-line', 'New player tip: after every wave, pick a new weapon or level one up. It stays for this run.');
      line.dataset.firstLine = 'draft';
      head.append(line);
    }
    // A test's full map run (round 10) has a draft after every wave, and
    // Done works then too: in the draft's own header (pause-menu round; the
    // bar it was on is gone).
    if (this.labRun && g.lab) {
      const done = labDoneButton(() => this.showLabVerdict('done'), g.lab.waves, labWaves(g.lab));
      done.classList.add('v3-draft-done');
      head.append(done);
    }
    // A Test Lab Watch run: take the pick (or hand it back) from here.
    if (this.labWatch && this.bot && !this.playback) {
      const bot = this.control === 'bot';
      const swap = button(bot ? 'Take over' : 'Let bot play', `v2-btn v3-draft-watch${bot ? ' bot' : ''}`, () => this.setControl(bot ? 'you' : 'bot'));
      swap.dataset.watchSwap = bot ? 'you' : 'bot';
      head.append(swap);
    }
    // Quartermaster (Armory): deal the hand again, a few times a run. Only
    // on a run that has it; greyed once they are spent.
    if (g.stats.rerolls > 0 && !swapping) {
      const left = g.rerolls;
      const watching = !!this.bot && this.control === 'bot';
      const reroll = button('', 'v2-btn v3-reroll', () => {
        if (this.picking || g.phase !== 'draft' || !this.rec?.reroll()) return;
        this.audio.ui('card.swap');
        this.showDraft(g);
        this.armDraft();
      });
      reroll.innerHTML = `${chromeSvg('refresh', 14)}<b>Re-roll</b><span>${left ? `${left} left` : 'none left'}</span>`;
      reroll.dataset.reroll = String(left);
      reroll.disabled = !left || watching || !!this.playback;
      reroll.setAttribute('aria-label', left ? `Re-roll the cards: ${left} re-roll${left === 1 ? '' : 's'} left this run` : 'No re-rolls left this run');
      head.append(reroll);
    }
    // Quartermaster 5: once a run, a held weapon takes a free level here.
    if (g.stats.freeLevels > 0 && !swapping) {
      const left = g.freeLevelsLeft;
      const watching = !!this.bot && this.control === 'bot';
      const can = owned.some((id) => (g.levels[id] ?? 0) > 0 && (g.levels[id] ?? 0) < ABILITY_MAX);
      const free = button('', `v2-btn v3-free-level${freeing ? ' on' : ''}`, () => {
        if (this.picking || g.phase !== 'draft') return;
        this.audio.ui('card.swap');
        this.showDraft(g, null, !freeing);
        this.overlay.querySelector<HTMLElement>('.v2-draft')?.setAttribute('data-armed', '1');
      });
      free.innerHTML = `<b>Free level-up</b><span>${left ? 'once a run' : 'used'}</span>`;
      free.dataset.freeLevel = String(left);
      free.disabled = !left || !can || watching || !!this.playback;
      free.setAttribute('aria-label', left ? (can ? 'Free level-up: give a held weapon a level without spending your pick' : 'Free level-up: hold a weapon below MAX to use it') : 'The free level-up is used this run');
      head.append(free);
    }
    const loadoutRow = el('div', 'v2-loadout');
    loadoutRow.append(el('span', 'v2-loadout-label', 'WEAPONS'), slots);
    // "Rate the wave you just played" (docs/design/v3-rate-and-review.md) is
    // its own screen before this one now (openWaveRate).
    this.showOverlay('v2-draft', [head, ...more, row, loadoutRow, ...(rule ? [rule] : [])]);
    this.overlay.querySelector<HTMLElement>('.v2-panel')?.style.setProperty('--deal-k', String(this.dealScale()));
  }

  /** The optional rating of the wave just played (its own screen before
   *  the draft, openWaveRate): only for a run
   *  the player is playing (not a replay, not the bot's turn at the
   *  controls, not a wave a dev stride skipped), with playtest notes on.
   *  Campaign, Free Play and the Test Lab alike. */
  private waveRateEl(g: Game, skipped: boolean): HTMLElement | null {
    const rec = this.rec;
    if (!this.notesOn || !rec || rec.game !== g || skipped || this.playback || (this.bot && this.control === 'bot')) return null;
    const wave = g.wave;
    const had = rec.waveRating(wave);
    return waveRateRow(wave, { rating: had?.rating, note: had?.note }, (r, note) => {
      if (this.game === g && g.phase === 'draft' && g.wave === wave) rec.rateWave(wave, r, note);
    });
  }

  /** Bank a finished campaign run (its records, unlocks, Scrap and Armory
   *  cards) and journal its end; null for a run that banks nothing (dev,
   *  Free Play, the Campaign tools). Log v102: a run that cleared its map
   *  (wave 10) and then lost, or was left, in the bonus keeps the clear; one
   *  that won the bonus finds one more card. */
  private bankRun(g: Game, result: 'won' | 'lost' | 'quit'): RunResult | null {
    // Dev and Free Play runs never touch the real records, unlocks or cards.
    if (this.dev || this.free || this.tools) return null;
    const wavesCleared = g.history.filter((h) => h.outcome === 'cleared').length;
    // Scrap: the map's waves and boss rounds cleared, won or lost; a cleared
    // map that went on into endless banked them at its win.
    const tally = scrapTally(g.history, RULES.wavesToClear, lastWave(g));
    const paid = this.banked.has(g);
    const won = bonusWon(g);
    const res = recordResult(this.progress, g.map.id, { score: g.score, wave: g.wave, cleared: g.cleared, wavesCleared, ...tally, paid, salvage: armoryLevel(g.armory, 'salvage'), bonus: won });
    this.banked.add(g);
    const bonus = won ? 'won' : g.cleared && !g.endless && bonusRule(g) && result !== 'won' ? 'lost' : undefined;
    if (this.rec) {
      this.journalRun = null;
      this.journal({
        kind: 'run_ended',
        runId: this.rec.log.id,
        map: g.map.id,
        result,
        wave: g.wave,
        cards: res.cards.map((c) => ({ id: c.id, dup: c.dup, scrap: c.dup ? SCRAP.duplicate : 0 })),
        firstClear: res.firstClear,
        ...(bonusRule(g) ? { cleared: g.cleared } : {}),
        ...(bonus ? { bonus } : {}),
        scrapEarned: { ...res.scrap },
        scrapAfter: this.progress.scrap,
        ...skipsOf(this.rec.log),
      });
    }
    submitBest(g.map.id, g.score);
    for (const a of earned(this.progress, g.endless ? g.wave : 0)) unlock(a);
    return res;
  }

  private showResult(g: Game, won: boolean): void {
    const res = this.bankRun(g, won ? 'won' : 'lost');
    const rec = this.rec;
    const log = this.endRun(won ? 'won' : 'lost');
    this.review = { g, won, res, best: res?.best ?? false, log, ghosted: false, rec };
    // A bounty run (the web beta, docs/BOUNTY.md): the server's claim code
    // joins the end screen when it comes (a function, not a method, so the
    // CrazyGames build drops it).
    if (BETA_SHARE && log) {
      const view = this.review;
      const reached = g.endless || g.wave <= RULES.wavesToClear ? String(g.wave) : `boss ${g.wave - RULES.wavesToClear}`;
      const earned = { cards: (res?.cards ?? []).filter((c) => !c.dup).map((c) => c.id as string), boss: bonusWon(g) };
      claimBounty(log.id, g, won ? 'won' : 'lost', reached, earned, (next) => {
        view.bounty = next;
        if (this.review === view) this.overlay.querySelector('.v3-bounty-claim')?.replaceWith(claimStrip(next));
      });
    }
    this.renderResult();
  }

  /** The result screen, from the run kept in `review` (shown again after
   *  the review or a replay, without recording the result twice). */
  private renderResult(): void {
    const view = this.review;
    if (!view) return;
    const { g, won, res, best, log, rec } = view;
    const free = this.free;
    const idx = MAP_ORDER.indexOf(g.map.id);
    // The portal look's last map (10) has no next: its clear is the end.
    const next = nextShownMap(g.map.id);
    // Log v102: the map cleared (wave 10), then lost in its boss rounds: a
    // clear all the same, the boss rounds' card not won.
    const bossAt = bonusLostAt(g);
    const cleared = won || bossAt > 0;
    const bossRuns = lastWave(g) - RULES.wavesToClear;
    // Which of the three screens (and backdrops): lost, the map cleared, or
    // the map cleared with its boss rounds beaten.
    const kind: SceneKind = !cleared ? 'lost' : won && bonusRule(g) ? 'boss' : 'won';
    const kills = Object.values(g.kills).reduce((a, b) => a + b, 0);

    // ---- The head: what happened, in one line under the title.
    const head = el('div', 'v3-res-head');
    const kicker = kind === 'lost' ? g.map.name : kind === 'boss' ? 'Boss rounds beaten' : CHAPTERS[chapterOf(g.map.id) - 1].name;
    const title = cleared ? `${g.map.name} cleared!` : g.endless ? `Endless run over: wave ${g.wave}` : `${capFirst(waveName(g.wave))} failed`;
    const unlocked = next ? `Next map · ${MAPS[next].name}` : 'Every map cleared.';
    const reason = g.carrierHp <= 0 ? 'Carrier down' : 'Convoy lost';
    const sub = free ? `Free Play · ${cleared ? 'cleared' : reason}` : this.tools ? `Lab tools · ${cleared ? 'cleared, nothing banked' : reason}` : cleared ? unlocked : reason;
    head.append(el('span', 'v3-res-kicker', kicker), el('h2', '', title), el('p', 'v2-sub', sub));
    if (bossAt) head.append(el('span', 'v3-res-round', `Lost in boss round ${bossAt} of ${bossRuns}`));
    // A bounty run: its claim code, under the title, in the screenshot.
    if (BETA_SHARE && view.bounty) head.append(claimStrip(view.bounty));

    // ---- Stats: a compact grid.
    const stats = el('div', 'v2-stats v3-res-stats');
    const stat = (n: string, label: string, cls = '') => `<span${cls ? ` class="${cls}"` : ''}><b>${n}</b>${label}</span>`;
    // How far it got: the waves, or the boss rounds once past wave 10.
    const inBoss = !g.endless && g.wave > RULES.wavesToClear;
    const reached = g.endless ? `${g.wave}` : inBoss ? `${g.wave - RULES.wavesToClear}/${bossRuns}` : `${g.wave}/${RULES.wavesToClear}`;
    stats.innerHTML =
      stat(g.score.toLocaleString(), best ? 'new best' : 'score', best ? 'best' : '') +
      stat(reached, g.endless ? 'wave reached' : inBoss ? 'boss rounds' : 'waves') +
      stat(String(g.delivered), 'ships through') +
      stat(String(g.lost), 'ships sunk') +
      stat(String(kills), 'shot down') +
      (res ? `<span class="v3-scrap-stat" data-scrap="${res.scrap.total}"><b>+${res.scrap.total.toLocaleString()}</b>scrap</span>` : '');
    const statsSec = resultSection('stats', 'Stats', [stats]);

    // ---- Debrief: what did it, and how the run went.
    const debrief: HTMLElement[] = [];
    if (g.extraLives) debrief.push(resultLine('Extra lives', String(g.extraLives)));
    const top = topThreat(g);
    if (top) {
      const line = resultLine('Most losses', `${threatPlural(top.kind)} (${top.n} ${top.n === 1 ? 'ship' : 'ships'})`);
      line.dataset.resultCulprit = top.kind;
      debrief.push(line);
    }
    const moments = runMoments(g);
    if (cleared && moments.best) debrief.push(resultLine('Best wave', `${capFirst(waveName(moments.best.wave))}: ${moments.best.kills} shot down`));
    // The player, Dec 14: no Closest call and no Boss rounds row here; what
    // hurt the convoy most and what hit back hardest instead.
    const hurt = topDamager(g);
    if (hurt) {
      const line = resultLine('Most damaged by', threatPlural(hurt.kind));
      line.title = `${Math.round(hurt.n)} damage`;
      line.dataset.resultDamagedBy = hurt.kind;
      debrief.push(line);
    }
    const dealt = topDealer(g);
    if (dealt) {
      const line = resultLine('Most damage dealt', dealtName(dealt.src));
      line.title = `${Math.round(dealt.n)} damage`;
      line.dataset.resultDealtBy = dealt.src;
      debrief.push(line);
    }
    // The boss rounds' outcomes stay on the section for the tests and logs,
    // no longer as a line of chips.
    const met = g.eventLog.filter((e) => e.outcome !== 'rerun');
    const whole = endingOutcome(g);
    // The one-line read of the run. Lost in the boss rounds: nothing more
    // (the head already says which round; the player, Dec 14: "Don't need
    // any of that").
    const assess = bossAt ? null : el('p', `v3-res-assess${cleared && bonusRule(g) ? ' v3-result-bonus won' : ''}`, assessment(g, kind, top, best, bossAt, bossRuns));
    if (assess) {
      assess.dataset.resultAssess = kind;
      debrief.push(assess);
    }
    const debriefSec = resultSection('debrief', 'Debrief', debrief);
    if (met.length) debriefSec.dataset.resultEvent = met.map((e) => `${e.id}:${e.outcome}`).join(' ');
    if (met.length && whole) debriefSec.dataset.resultEnding = whole;
    if (cleared && bonusRule(g)) debriefSec.dataset.resultBonus = bossAt ? `lost:${bossAt}` : 'won';

    // ---- Next run: only what the game can back up. After a loss, what
    // answers the threat that did the most (its own advice line, as the
    // result has always given it) and the Armory's measured picks for this
    // map (armoryHints.ts); after a clear, the next map.
    const nextEls: HTMLElement[] = [];
    if (!cleared) {
      const advice = top ? (SUNK_BY[top.kind] ?? '').split(': ').slice(1).join(': ') : '';
      if (advice) {
        const p = resultLine('Answer', capFirst(advice));
        p.dataset.resultAdvice = top!.kind;
        nextEls.push(p);
      }
      if (res && !g.endless && recommendReady(this.progress, g.map.id)) {
        const picks = el('p', 'v3-res-line v3-rec-tip');
        picks.dataset.recTip = g.map.id;
        picks.append(el('i', '', 'Armory'));
        recommendPicks(g.map.id, this.progress).forEach((c, i) => {
          if (i) picks.append(document.createTextNode(' · '));
          const b = el('b', '', ARMORY[c.id].name);
          b.style.color = BAYS[c.bay].color;
          b.dataset.recPick = c.id;
          picks.append(b, el('small', '', ` ${c.how}`));
        });
        nextEls.push(picks);
      }
      if (!nextEls.length) nextEls.push(resultLine('Try', free ? 'another setup, or the same one again.' : 'again: every wave cleared banks Scrap for the Armory.'));
    } else {
      if (next) nextEls.push(resultLine('Next map', `${MAPS[next].name} (map ${idx + 2}), now open.`));
      else nextEls.push(resultLine('Next', 'Every map cleared. Endless mode is open on each one.'));
      if (bossAt) nextEls.push(resultLine('Boss rounds', `Play the map again and beat all ${bossRuns} for one more card.`));
    }
    // A carrier skin this run unlocked (clearing its chapter's last map).
    const skins = res?.skins ?? [];
    if (skins.length) {
      const skinEl = resultLine('New skin', `${skins.map((id) => SKINS[id].name).join(', ')}. Apply it in the Armory's Paint tab.`);
      skinEl.classList.add('v3-result-skin');
      skinEl.dataset.resultSkin = skins.join(' ');
      markSkinsSeen(this.progress, skins);
      nextEls.push(skinEl);
    }
    const nextSec = resultSection('next', 'Next run', nextEls);

    // ---- The reward: the Armory cards this run found and the Scrap.
    const found = res?.cards.length ?? 0;
    const rewards = res ? this.wonCards(res.cards, res.firstClear, res.scrap, res.bonus) : null;
    const rewardSec = rewards ? resultSection('reward', found ? (found > 1 ? 'Cards found' : 'Card found') : 'Scrap', [rewards]) : null;
    // The summary's label over what was earned (the player, Dec 14: "so the
    // player knows that is what they got"); the full report keeps its heading.
    if (rewardSec && found) {
      const label = el('span', 'v3-res-rewards-label');
      label.dataset.rewardsLabel = '1';
      label.innerHTML = `${chromeSvg('anchor', 14)}<b>Rewards</b>`;
      rewardSec.querySelector('.v3-res-h')?.after(label);
    }
    // No card: keep the Scrap breakdown in the full report.
    rewardSec?.classList.toggle('slim', !found);
    // Why more than one card, beside the heading.
    const why = rewardSec?.querySelector('.v3-won-why');
    if (why) rewardSec!.querySelector('.v3-res-h')?.append(why);

    // ---- The buttons, always in view.
    const buttons: HTMLElement[] = [];
    if (free) {
      buttons.push(button('Play it again', 'v2-btn primary', () => this.play(g.map.id, free)));
      buttons.push(button('Change setup', 'v2-btn', () => this.showFreePlay()));
    } else if (bossAt) {
      if (next) buttons.push(button(`Next: ${MAPS[next].name}`, 'v2-btn primary', () => this.prepare(next)));
      // The map again from its first wave: the boss rounds are never retried
      // on their own outside the Test Lab (its jumps: labJumps).
      const again = button('Play the map again', `v2-btn${next ? '' : ' primary'}`, () => this.prepare(g.map.id, false));
      again.dataset.replayMap = '1';
      buttons.push(again);
    } else if (won) {
      // Short labels: five buttons fit one row on a small phone.
      buttons.push(button('Endless mode', 'v2-btn', () => this.rec?.endless()));
      if (next) buttons.push(button(`Next: ${MAPS[next].name}`, 'v2-btn primary', () => this.prepare(next)));
    } else {
      // Dev: the wave just lost, again (never a boss round: those are the
      // Test Lab's to retry).
      const retry = this.dev && !!rec && g.wave <= RULES.wavesToClear;
      if (retry) buttons.push(button(`Retry wave ${g.wave}`, 'v2-btn primary v2-dev-retry', () => this.retryWave(rec!)));
      buttons.push(button(this.bot ? 'Watch a new run' : 'Try again', `v2-btn${retry ? '' : ' primary'}`, () => this.prepare(g.map.id, false)));
    }
    if (res) {
      const armory = button('Armory', `v2-btn${res.cards.some((c) => !c.dup) || this.canLevel() ? ' v3-can-buy' : ''}`, () => this.showArmory(undefined, false, g.map.id));
      armory.insertAdjacentHTML('afterbegin', chromeSvg('anchor', 16));
      buttons.push(armory);
    }
    if (this.notesOn && log) {
      const rated = !!log.rating;
      buttons.push(button(rated ? 'Review ✓' : 'Review', `v2-btn v3-review-btn${rated ? '' : ' fresh'}`, () => this.showReview()));
    }
    if (BETA_SHARE) buttons.push(button('Send feedback', 'v2-btn v3-beta-feedback', () => openFeedback(this.root, { where: 'result', map: g.map.id, wave: g.wave, runId: log?.id })));
    buttons.push(button('Menu', 'v2-btn', () => this.showMenu()));
    const row = el('div', 'v2-btn-row v3-res-buttons');
    row.append(...buttons);

    // Dev ghost check: how bot-you does on this same seed, for any run you
    // played some of (a run the bot played alone needs no comparing).
    const ghost = !view.ghosted && this.dev && !free && log && !g.endless && !(log.dev?.watch && !log.commands.some((c) => c[1] === 'c'));
    const ghostLine = el('div', 'v2-ghost');

    // Keep one set of cards, event details and log controls. Switching
    // views must never re-bank a run, replay the deal or restart the scene.
    const body = el('div', `v3-res-body${found ? ' with-cards' : ''}`);
    body.id = 'run-report';
    body.append(statsSec, debriefSec, nextSec, ...(rewardSec ? [rewardSec] : []), ...(ghost ? [ghostLine] : []));
    if (!STORE) body.append(el('p', 'v2-log-status', 'Saving playtest log…'));
    const report = button('Full report', 'v2-btn v3-report-toggle', () => {
      const expanded = body.classList.toggle('expanded');
      report.setAttribute('aria-expanded', String(expanded));
      report.textContent = expanded ? 'Summary' : 'Full report';
      body.scrollTop = 0;
    });
    report.setAttribute('aria-controls', body.id);
    report.setAttribute('aria-expanded', 'false');
    head.append(report);
    const foot = el('div', 'v3-res-foot');
    foot.append(row);
    this.showOverlay('v2-result', [head, body, foot]);
    this.overlay.querySelector('.v2-result')?.classList.add('v3-res', `res-${kind}`);
    // The backdrop: the run's own sprites at work, behind the panel; the
    // convoy sails in the open sea under it.
    const overlay = this.overlay;
    overlay.prepend(
      resultScene(kind, () => {
        const f = overlay.querySelector('.v3-res-foot');
        return f ? f.getBoundingClientRect().bottom - overlay.getBoundingClientRect().top + 2 : Infinity;
      }).el,
    );
    if (ghost && log) {
      view.ghosted = true;
      this.startGhost(g, log, ghostLine);
    }
    if (!STORE && log && this.logState) void logChannel().then((c) => this.renderLogStatus(log, c));
  }

  /** The run on a review screen (the normal game's, and since scorecard
   *  revision 4 the Test Lab's end screen): the timeline (each wave's draft
   *  rating on its band), its legend, and the selected stop with ‹ ›,
   *  Watch it and Note on this. With no stop picked yet (`selected` < 0) it
   *  starts on the worst moment: the first burst, else the last loss. */
  private reviewRun(log: PlayLog, selected: number, go: { pick: (i: number) => void; watch: (step: number, i: number) => void; note: (i: number, moment?: number) => void }): HTMLElement[] {
    const stops = runStops(log);
    if (selected < 0 || selected >= stops.length) {
      const burst = stops.findIndex((s) => s.kind === 'burst');
      const sunk = stops.map((s) => s.kind).lastIndexOf('sunk');
      selected = burst >= 0 ? burst : sunk >= 0 ? sunk : stops.length - 1;
    }
    const stop = stops[selected];
    const detail = el('div', 'v3-stop');
    if (stop) {
      const look = stop.kind === 'note' ? { icon: '📝', label: 'Your note', color: 'var(--gold)' } : MOMENT_LOOK[stop.kind];
      const head = el('div', 'v3-stop-head');
      const icon = el('span', 'v3-stop-icon', look.icon);
      icon.style.color = look.color;
      head.append(
        button('‹', 'v2-btn v3-stop-step', () => go.pick(Math.max(0, selected - 1))),
        icon,
        el('span', 'v3-stop-text', `${stopWhen(stop)} · ${stop.text}`),
        el('span', 'v3-stop-count', `${selected + 1}/${stops.length}`),
        button('›', 'v2-btn v3-stop-step', () => go.pick(Math.min(stops.length - 1, selected + 1))),
      );
      const acts = el('div', 'v2-btn-row');
      if (log.commands.length && !log.notesOnly) acts.append(button('▶ Watch it', 'v2-btn v3-watch-btn', () => go.watch(stop.step, selected)));
      acts.append(button('📝 Note on this', 'v2-btn v3-stop-note', () => go.note(selected, stop.moment)));
      detail.append(head, acts);
    } else detail.append(el('p', 'v2-sub', 'Nothing was marked this run: no ships lost, no carrier hits.'));
    const strip = timeline(log, stops, selected, (i) => go.pick(i));
    const legend = el('div', 'v3-tl-legend');
    for (const k of ['sunk', 'burst', 'carrier', 'dry', 'debut'] as const) {
      const item = el('span', '', `${MOMENT_LOOK[k].icon} ${MOMENT_LOOK[k].label}`);
      item.style.color = MOMENT_LOOK[k].color;
      legend.append(item);
    }
    if (log.waveRatings?.length) {
      const item = el('span', 'v3-tl-legend-rate', '♥n your fun rating of the wave');
      item.style.color = 'var(--gold)';
      legend.append(item);
    }
    return [strip, legend, detail];
  }

  /** The run's review: rate the whole run, then step through its marked
   *  moments (and your notes) on a timeline, note any of them, or watch one
   *  play back. */
  private showReview(selected = -1): void {
    const view = this.review;
    const log = view?.log;
    if (!view || !log) return;
    // The whole run: the three axes and how hard the player tried.
    const rows = ratingRows(log.rating, RUN_RATING_AXES);
    const save = () => {
      if (rows.any()) log.rating = rows.value();
      this.resendReview();
    };
    const run = this.reviewRun(log, selected, {
      pick: (i) => {
        save();
        this.showReview(i);
      },
      watch: (step, i) => {
        save();
        this.startPlayback(step, i);
      },
      note: (i, moment) => {
        save();
        this.reviewNote(i, moment);
      },
    });
    const foot = el('div', 'v2-btn-row');
    foot.append(
      button('📝 Note on the run', 'v2-btn', () => {
        save();
        this.reviewNote(selected);
      }),
      button('Done', 'v2-btn primary v3-review-done', () => {
        save();
        this.renderResult();
      }),
    );
    this.showOverlay('v3-review', [el('h2', '', 'Rate & review this run'), rows.el, ...run, foot]);
  }

  /** A note made on the review: about a marked moment, or the run. */
  private reviewNote(selected: number, moment?: number): void {
    const view = this.review;
    const log = view?.log;
    if (!view || !log) return;
    const m = moment !== undefined ? log.moments?.[moment] : undefined;
    const form = noteForm();
    this.showOverlay('v3-note', [
      el('h2', '', m ? `📝 ${stopWhen(m)}` : '📝 Note on this run'),
      el('p', 'v2-sub', m ? m.text : `${view.won ? 'Cleared' : `Lost on ${waveName(view.g.wave)}`} · ${view.g.lost} ships sunk`),
      form.el,
      this.dialogButtons('Save note', () => {
        if (form.empty()) return;
        const note: PlayNote = {
          step: m?.step ?? view.g.steps,
          at: new Date().toISOString(),
          where: 'review',
          ...form.value(),
          ...(moment !== undefined ? { moment } : {}),
          ctx: noteContext(view.g),
        };
        (log.notes ??= []).push(note);
        this.resendReview(note);
        this.showReview(selected);
      }, () => this.showReview(selected)),
    ]);
  }

  /** The sealed log changed on the review (a rating, a note): send it again.
   *  A cleared map's run is still live for endless, so the recorder gets
   *  the same note, or its next save would drop it. */
  private resendReview(note?: PlayNote): void {
    const log = this.review?.log;
    if (!log) return;
    if (this.rec && this.rec.log.id === log.id) {
      if (note) (this.rec.log.notes ??= []).push(note);
      if (log.rating) this.rec.log.rating = log.rating;
    }
    void storeLog(log);
  }

  /** "Watch it": the run plays back from a few seconds before a moment to
   *  just after it, inputs and all. */
  private startPlayback(step: number, stop: number, other?: { log: PlayLog; after: () => void }, lab?: { g: Game; ended: 'done' | 'length' | 'lost' }): void {
    const log = other?.log ?? (lab ? this.rec?.snapshot() : this.review?.log);
    if (!log) return;
    const from = Math.max(0, step - PLAYBACK_BEFORE * 60);
    let pb: Playback;
    try {
      pb = new Playback(log, from);
    } catch {
      return;
    }
    this.resetFinale();
    this.ghostRun = null;
    pb.game.events = [];
    this.playback = { pb, until: step + PLAYBACK_AFTER * 60 + (other ? 4 * 60 : 0), from, stop, ...(other ? { after: other.after } : {}), ...(lab ? { lab } : {}) };
    this.game = pb.game;
    this.lastPhase = pb.game.phase;
    this.acc = 0;
    this.paused = false;
    this.ripples = [];
    this.root.classList.add('playing', 'replaying');
    this.syncConvoy();
    this.hideOverlay();
    this.pauseBtn.textContent = '■';
    this.showBanner('REPLAY', `${stopWhen(pb.game)}: the moment is ${Math.round((step - from) / 60)} s in. Tap ■ on the right to stop.`, { now: true, kind: 'status', icon: 'play' });
  }

  /** Per frame while a replay runs: real time at 1×. */
  private runPlayback(real: number): void {
    const p = this.playback!;
    this.acc += real;
    let n = 0;
    while (this.acc >= DT && n < 12) {
      this.acc -= DT;
      n++;
      if (p.pb.game.steps >= p.until || !p.pb.advance()) {
        this.endPlayback();
        return;
      }
    }
  }

  private endPlayback(): void {
    const p = this.playback;
    const view = this.review;
    if (!p) return;
    this.playback = null;
    this.pauseBtn.textContent = 'II';
    this.root.classList.remove('replaying');
    this.alerts.clear();
    this.tips.queue.clear();
    // A replay opened from the Map Analytics screen goes back to it.
    if (p.after) {
      this.game = null;
      this.paused = false;
      this.root.classList.remove('playing');
      p.after();
      return;
    }
    // A test's end screen: back to the paused test and its sheet.
    if (p.lab) {
      this.game = p.lab.g;
      this.lastPhase = p.lab.g.phase;
      this.syncConvoy();
      this.showLabVerdict(p.lab.ended, p.stop);
      return;
    }
    if (view) {
      this.game = view.g;
      this.lastPhase = view.g.phase;
    }
    this.paused = false;
    this.showReview(p.stop);
  }

  /** Play bot-you on this run's seed between frames (a few ms at a time, so
   *  the screen never stalls), then show both results and where they split.
   *  The result goes into the log too. */
  private startGhost(g: Game, log: PlayLog, line: HTMLElement): void {
    const run = new BotRun(log.map, log.seed, { firstWave: log.firstWave, tempo: log.tempo, armory: log.armory });
    this.ghostRun = run;
    line.textContent = 'Bot-you is playing this seed…';
    const tick = () => {
      if (this.ghostRun !== run) return;
      const t0 = performance.now();
      while (!run.done && performance.now() - t0 < 4) run.advance(10);
      if (!run.done) {
        line.textContent = `Bot-you is playing this seed… wave ${run.game.wave}`;
        setTimeout(tick, 0);
        return;
      }
      this.ghostRun = null;
      const res = run.result();
      log.ghost = res;
      void storeLog(log);
      const verdict = (cleared: boolean, wave: number, lost: number) => `${cleared ? 'cleared' : `lost on wave ${wave}`} · ${lost} sunk`;
      const mine = lostByWave(g);
      let split = 'Same losses, wave for wave.';
      for (let w = 0; w < Math.max(mine.length, res.lostByWave.length); w++) {
        const a = mine[w] ?? -1;
        const b = res.lostByWave[w] ?? -1;
        if (a < 0 || b < 0 || a === b) continue;
        split = a > b ? `You fell behind on wave ${w + 1} (you ${a} sunk by then, bot ${b}).` : `You pulled ahead on wave ${w + 1} (you ${a} sunk by then, bot ${b}).`;
        break;
      }
      const you = (g.cleared ? 100 : g.wave) * 10 - g.lost;
      const bot = (res.cleared ? 100 : res.wave) * 10 - res.lost;
      const head = you > bot ? 'You beat bot-you on this seed' : you < bot ? 'Bot-you did better on this seed' : 'Dead even with bot-you';
      line.replaceChildren(
        el('strong', '', head),
        el('span', '', `You: ${verdict(g.cleared, g.wave, g.lost)} — Bot-you: ${verdict(res.cleared, res.wave, res.lost)}`),
        el('span', '', split),
      );
      line.classList.add('done');
    };
    setTimeout(tick, 0);
  }

  private renderLogStatus(log: import('../sim/playlog').PlayLog, channel: Channel): void {
    // Playtest logs only: compiled out of the store build.
    if (!STORE) {
      const line = this.overlay.querySelector('.v2-log-status');
      if (!line) return;
      if (this.logState === 'sent') {
        line.textContent = 'Playtest log sent to Claude ✓';
        return;
      }
      if (this.logState === 'failed') {
        // The log is resent on next launch. Inside the artifact downloads are
        // blocked, so only the Vercel build offers one meanwhile.
        line.textContent = 'Log kept on this device; it will be sent to Claude next time you open the game. ';
        if (channel === 'server') line.append(button('Download log', 'v2-link', () => downloadLog(log)));
        return;
      }
      const tel = this.lastTel;
      line.replaceChildren(
        el('span', '', 'Log saved on this device. '),
        button('Download log', 'v2-link', () => downloadLog(log)),
        // A Test Lab or dev run: its Map & Convoy Lab telemetry too.
        ...(tel ? [el('span', '', ' '), button('Download telemetry', 'v2-link', () => downloadTelemetry(tel))] : []),
      );
    }
  }

  private showOverlay(cls: string, children: HTMLElement[]): void {
    const panel = el('div', `v2-panel ${cls}`);
    const screen = cls.replace(/^v[23]-/, '');
    // A redraw of the screen already up (a tab, an equip) doesn't replay
    // its entrance.
    if (this.overlay.classList.contains('open') && this.overlay.dataset.screen === screen) panel.classList.add('v3-same');
    panel.append(...children);
    this.leaveTyping();
    this.overlay.replaceChildren(panel);
    this.overlay.classList.add('open');
    // A dialog with a text box can be used with the phone held upright too
    // (the player: "give feedback with my phone up"): no "turn your phone"
    // notice over it.
    this.root.classList.toggle('noting', !!panel.querySelector('textarea, .v3-enc-script, .v3-wave-rate-text'));
    this.overlay.dataset.screen = screen;
    // A panel taller than the screen scrolls under its header: only then
    // does the header need a backing of its own.
    if (panel.querySelector(':scope > .v3-head')) panel.classList.toggle('scrolls', panel.scrollHeight > panel.clientHeight + 2);
  }

  /** The part of the screen the keyboard leaves visible, for the dialog
   *  being typed in: where it is (iOS may have panned the page under the
   *  keyboard: offsetTop), its size, and whether it is wide (a phone held
   *  sideways: the buttons go beside the box, not under it). */
  private fitTyping(): void {
    const vv = window.visualViewport;
    const w = vv?.width ?? window.innerWidth;
    // The in-app keyboard (keys.ts) isn't the phone's: the page is not
    // resized for it. It sits on the layout viewport's bottom edge, so what
    // is left to type in is the visible part of the screen above its top
    // edge (the Tools round: measured against the keyboard's top, not by
    // taking its height off the visible height, so a panned or shrunk view
    // never puts the box or its buttons under it).
    const kb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--kb-h')) || 0;
    const top = vv?.offsetTop ?? 0;
    const bottom = Math.min(top + (vv?.height ?? window.innerHeight), kb > 0 ? window.innerHeight - kb : Infinity);
    const h = Math.max(0, bottom - top);
    this.root.style.setProperty('--vv-top', `${Math.round(top)}px`);
    this.root.style.setProperty('--vv-left', `${Math.round(vv?.offsetLeft ?? 0)}px`);
    this.root.style.setProperty('--vv-w', `${Math.round(w)}px`);
    this.root.style.setProperty('--vv-h', `${Math.round(h)}px`);
    this.root.classList.toggle('typing-wide', w > h * 1.3);
  }

  /** Typing in a dialog (Test Lab round 4: "I still can't see the text box
   *  all that great when writing feedback, both horizontal and vertical"):
   *  the dialog becomes the text box, big and bright, pinned to the top of
   *  what the keyboard leaves visible, with its buttons beside it (held
   *  sideways) or under it (upright), and the few controls it can't do
   *  without (the verdict sheet's Keep / Tune / Cut: `data-typing-keep`).
   *  Everything else is folded away until the keyboard goes. */
  private enterTyping(box: HTMLTextAreaElement | HTMLInputElement): void {
    const panel = this.overlay.querySelector('.v2-panel');
    if (!panel) return;
    this.leaveTyping();
    const ACTS = '.v2-btn-row, .v3-lab-sheet-acts, .v3-rate-actions';
    const KEEP = '[data-typing-keep]';
    const keep = new Set<Element>();
    const mark = (e: Element | null) => {
      for (; e && e !== this.overlay; e = e.parentElement) keep.add(e);
    };
    mark(box);
    panel.querySelectorAll(ACTS).forEach(mark);
    panel.querySelectorAll(KEEP).forEach(mark);
    for (const k of keep) {
      if (!panel.contains(k) || k === panel) continue;
      // The box, the button rows and the kept controls are laid out on the
      // panel's own grid (style.css); what holds them steps aside.
      if (k === box) k.classList.add('typing-box');
      else if (k.matches(ACTS)) k.classList.add('typing-acts');
      else if (k.matches(KEEP)) k.classList.add('typing-keep');
      else k.classList.add('typing-flat');
    }
    for (const k of keep) {
      if (k.matches(ACTS) || k.matches(KEEP) || k === box) continue;
      for (const c of Array.from(k.children)) if (!keep.has(c)) c.classList.add('typing-hide');
    }
    this.root.classList.add('typing');
    this.fitTyping();
    // Where the browser doesn't pan the box into view itself (an iPhone
    // home-screen app), bring it in once the keyboard is up.
    setTimeout(() => {
      if (document.activeElement === box) box.scrollIntoView({ block: 'nearest' });
    }, 350);
  }

  private leaveTyping(): void {
    this.root.classList.remove('typing', 'typing-wide');
    for (const cls of ['typing-hide', 'typing-box', 'typing-acts', 'typing-keep', 'typing-flat']) {
      this.overlay.querySelectorAll(`.${cls}`).forEach((e) => e.classList.remove(cls));
    }
  }

  private hideOverlay(): void {
    this.leaveTyping();
    this.root.classList.remove('noting');
    this.overlay.classList.remove('open');
    this.overlay.replaceChildren();
    delete this.overlay.dataset.screen;
  }
}

/** A box a dialog is typed in: a text area, or a one-line text box (the
 *  wave rating's note, round 12). */
function typingBox(e: EventTarget | Element | null): e is HTMLTextAreaElement | HTMLInputElement {
  return e instanceof HTMLTextAreaElement || (e instanceof HTMLInputElement && e.type === 'text');
}

/** Round 4's new pickups get a New player tip the first time one drops,
 *  the pickup glowing until it is taken. */
const PICKUP_HINT: Partial<Record<PickupKind, [string, string]>> = {
  timewarp: ['Tap the Time Warp', 'Every threat slows to a crawl for a few seconds.'],
  shield: ['Tap the Shield', 'The convoy and carrier shrug off every hit for a few seconds.'],
  steam: ['Tap the Full Steam', 'The convoy races ahead for a few seconds.'],
  starshell: ['Tap the Star Shell', 'A flare lights the whole strait for a few seconds.'],
  nuke: ['Tap the Nuke', 'Everything in the air and on the water is destroyed. Rare.'],
};

/** The first weapon drop's tip, with the run's seconds (Long Loads). */
function weaponHint(seconds: number): [string, string] {
  return ['Tap the weapon drop', `Your gun fires that weapon for ${seconds} s.`];
}

const SUNK_BY: Partial<Record<ThreatKind, string>> = {
  drone: 'Drones did the most damage: Flak Cannon or Tesla Arc thin out swarms; Wide Warhead in the Armory helps.',
  ballistic: 'Ballistics did the most damage: shoot them early, Point Defense fires from every ship; in the Armory, Fast Motors or Armor Plating.',
  guided: 'Guided missiles did the most damage: a Gravity Well drags them off course; Seeker Pods spread over a volley; Deck Guns in the Armory pick off the ones near the carrier.',
  supersonic: 'Supersonics did the most damage: tap on the lock line; Point Defense lets the ship it is after fire back.',
  heavy: 'Heavy missiles did the most damage: the Railgun was made for them.',
  cluster: 'Cluster bomblets did the most damage: hit the missile before it splits; Flak or Seeker Pods clear the bomblets.',
  mothership: 'Mothership drones did the most damage: take the mothership down first (Railgun).',
  strafer: 'Strafing runs did the most damage: Air Strike the jet; frigates shoot jets down too.',
  bomber: 'Bomber missiles did the most damage: shoot bombers down before they reach the convoy (Air Strike).',
  mine: 'Mines did the most damage: one shot clears a mine; Flak or Shrapnel clear a drift of them.',
  fastboat: 'The Coves\' boats did the most damage: watch the coves for a white wake; sink a gunboat before it is alongside; the rocket boat itself, not its rockets, is what can be stopped.',
  sprinter: 'Sprint drones did the most damage: hit them before the booster flares; Flak or the Laser Cutter take a swarm.',
  hydra: 'Hydra darts did the most damage: kill the Hydra far out, or with Flak or Tesla to catch both darts.',
  dart: 'Hydra darts did the most damage: kill the Hydra far out, or with Flak or Tesla to catch both darts.',
  rocketTruck: 'Rocket trucks did the most damage: kill the truck while its launcher raises; the Railgun and Lance reach it.',
  attackHeli: 'Helicopters did the most damage: five hits on the helicopter (the Railgun or Lance), or shoot its missile pairs.',
  torpedoSub: 'Torpedoes did the most damage: shoot the torpedoes on their dashed lines (the sub itself can\'t be hit).',
  armored: 'Armored drones did the most damage: shoot as they bank, or use blasts (Flak, Thermobaric) that go round the plate.',
  stealthJet: 'Stealth strafers did the most damage: Point Defense answers a jet you can\'t see coming.',
  stealthBomber: 'Stealth bombers did the most damage: six hits before it drops, or shoot its missiles.',
  diveBomber: 'Dive bombers did the most damage: shoot the plane in its moment, or move ships out of the red circle (Full Steam).',
  siege: 'The siege battery did the most damage: silence the gun (the Railgun reaches it), or move out of the orange circles.',
  cloud: 'Incendiary fire did the most damage: shoot the firebombs down far out, before they reach the lane.',
};

/** The threat that sank the most ships this run, and how many. */
function topThreat(g: Game): { kind: ThreatKind; n: number } | null {
  const kinds = Object.keys(g.sunkBy) as ThreatKind[];
  const kind = kinds.sort((a, b) => g.sunkBy[b] - g.sunkBy[a])[0];
  return kind && g.sunkBy[kind] > 0 ? { kind, n: g.sunkBy[kind] } : null;
}

/** What did the most damage to the convoy and the carrier this run. */
function topDamager(g: Game): { kind: ThreatKind; n: number } | null {
  let best: { kind: ThreatKind; n: number } | null = null;
  for (const kind of Object.keys(g.shipDamageBy ?? {}) as ThreatKind[]) {
    const n = (g.shipDamageBy[kind] ?? 0) + (g.carrierDamageBy?.[kind] ?? 0);
    if (n > 0 && (!best || n > best.n)) best = { kind, n };
  }
  return best;
}

/** The weapon (or the gun, or a helper) that dealt the most damage. */
function topDealer(g: Game): { src: string; n: number } | null {
  let best: { src: string; n: number } | null = null;
  for (const [src, n] of Object.entries(g.dealtBy ?? {})) {
    if (src === 'other' || !n || n <= 0) continue;
    if (!best || n > best.n) best = { src, n };
  }
  return best;
}

/** A damage source's name for the player. */
const DEALT_NAME: Record<string, string> = {
  gun: 'Main gun',
  blast: 'Blasts',
  burn: 'Fire',
  nuke: 'Nuke',
  reflect: 'Shield',
  ram: 'Ramming',
  gunship: 'Gunships',
  pointDefense: 'Point defense',
  battery: 'Shore battery',
  broadside: 'Broadside',
};
function dealtName(src: string): string {
  if (DEALT_NAME[src]) return DEALT_NAME[src];
  const ab = (ABILITIES as Record<string, { name: string } | undefined>)[src];
  if (ab) return ab.name;
  return capFirst(src.replace(/([A-Z])/g, ' $1').toLowerCase());
}

/** A threat's name, more than one of it ("Attack drones"). */
function threatPlural(kind: ThreatKind): string {
  const name = THREATS[kind]?.label ?? kind;
  return /s$/.test(name) || /^The /.test(name) ? name : `${name}s`;
}

function capFirst(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** A section of the result screen: a small heading over its lines. */
function resultSection(key: string, heading: string, children: HTMLElement[]): HTMLElement {
  const sec = el('section', `v3-res-sec ${key}`);
  sec.dataset.resultSection = key;
  sec.append(el('h3', 'v3-res-h', heading), ...children);
  return sec;
}

/** One line of a section: its label, then what it says. */
function resultLine(label: string, text: string): HTMLElement {
  const p = el('p', 'v3-res-line');
  p.append(el('i', '', label), document.createTextNode(text));
  return p;
}

/** The run's best wave (the most shot down) and its closest call (the most
 *  ships lost), from its wave records (each holds the run's totals so far). */
function runMoments(g: Game): { best?: { wave: number; kills: number }; close?: { wave: number; lost: number } } {
  let best: { wave: number; kills: number } | undefined;
  let close: { wave: number; lost: number } | undefined;
  let prevKills = 0;
  let prevLost = 0;
  for (const h of g.history) {
    const k = Object.values(h.kills).reduce((a, b) => a + b, 0);
    const kills = k - prevKills;
    // The convoy restored for the boss rounds: a fresh count.
    const lost = Math.max(0, h.lost - prevLost);
    if (kills > 0 && (!best || kills > best.kills)) best = { wave: h.wave, kills };
    if (lost > 0 && (!close || lost > close.lost)) close = { wave: h.wave, lost };
    prevKills = k;
    prevLost = h.lost;
  }
  return { best, close };
}

/** The debrief's one-line read of the run, from what it holds. */
function assessment(g: Game, kind: 'lost' | 'won' | 'boss', top: { kind: ThreatKind; n: number } | null, best: boolean, bossAt: number, bossRuns: number): string {
  const ships = (n: number) => `${n} ${n === 1 ? 'ship' : 'ships'}`;
  if (kind === 'boss') return `All ${bossRuns} boss rounds survived${g.lost ? `, ${ships(g.lost)} lost` : ' without losing a ship'}: one more card.`;
  if (bossAt) return `Lost in boss round ${bossAt} of ${bossRuns}: the map stays cleared, no boss card this time.`;
  if (kind === 'won') return g.lost ? `Cleared with ${ships(g.lost)} lost.` : 'Cleared without losing a ship.';
  const share = top && g.lost ? top.n / g.lost : 0;
  const how = g.carrierHp <= 0 ? 'The carrier went down' : share >= 0.5 ? `${threatPlural(top!.kind)} did most of the damage` : 'The losses came from several threats';
  const done = g.history.filter((h) => h.outcome === 'cleared').length;
  const far = g.endless ? `Endless wave ${g.wave} reached` : `${Math.min(done, RULES.wavesToClear)} of ${RULES.wavesToClear} waves cleared`;
  return `${how}. ${far}${best ? ', your best score here yet' : ''}.`;
}

/** The Armory's measured picks for a map (armoryHints.ts recommendedFor):
 *  one card a bay, a held one first when the top two include it, and what to
 *  do with it: equip it, level it up, or find it. */
function recommendPicks(map: MapId, p: Progress): { id: ArmoryId; bay: BayId; how: string }[] {
  const r = recommendedFor(map);
  const out: { id: ArmoryId; bay: BayId; how: string }[] = [];
  for (const bay of BAY_ORDER) {
    const top = r.bays[bay];
    if (!top.length) continue;
    const c = top.find((x) => armoryLevel(p.armory, x.id) > 0) ?? top[0];
    const lv = armoryLevel(p.armory, c.id);
    const how = !lv ? '(find it)' : p.equipped[bay] !== c.id ? '(equip it)' : lv < ARMORY[c.id].max ? '(level up)' : '(maxed)';
    out.push({ id: c.id, bay, how });
  }
  return out;
}

/** A draft card's name at the level it brings. */
function cardName(id: CardId, level: number): string {
  return id === 'resupply' ? 'Resupply' : id === 'lifeboat' ? 'Lifeboat' : abilityName(id, Math.min(level, ABILITY_MAX));
}

/** Quartermaster's golden bomb: a round bomb, its fuse lit. */
const GOLD_BOMB_SVG =
  '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="14" cy="19" r="9" fill="currentColor"/><rect x="17" y="8" width="6" height="5" rx="1" transform="rotate(40 20 10.5)" fill="currentColor"/>' +
  '<path d="M22 8 Q25 4 28 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="28.5" cy="5.5" r="2.4" fill="#fff7cc"/><circle cx="11" cy="16" r="2.6" fill="#fff7cc" opacity="0.55"/></svg>';

/** Lifeboats' extra-life card (the Armory's Lifeboats 3+). */
const LIFEBOAT_TEXT = 'One more ship can be lost this run. Take it in place of a weapon.';

/** V3's speed control: one button that steps through the speeds (it used to
 *  be a full-height slider; the rail's lower half is the weapon loadout). */
function speedButton(steps: readonly number[], initial: number, onChange: (step: number) => void): StepSlider {
  let current = initial;
  const b = button('', 'v3-speed', () => {
    set((current + 1) % steps.length);
    onChange(current);
  });
  const set = (k: number) => {
    current = k;
    b.replaceChildren(el('b', '', `${steps[k]}×`), el('span', '', 'speed'));
    b.setAttribute('aria-label', `Game speed ${steps[k]}×. Tap for the next speed.`);
  };
  set(initial);
  return { el: b, set };
}

// ---------------------------------------------------------------------------
// Free Play (round 7): the setup on its screen, kept between visits.

/** What the screens need to put a saved run back (platform/runSave.ts):
 *  Free Play's form, a Test Lab card and its setup, the game speed. */
/** The journal's record of what a run skipped (the Campaign tools), if it had them. */
function skipsOf(log: PlayLog): { skips?: SkipRecord } {
  const skips = skipRecord(log);
  return skips ? { skips } : {};
}

interface RunUI {
  free?: FreeSetup;
  lab?: { card: string; setup: LabRunSetup };
  /** The campaign with the Test Lab's tools (log v79). */
  tools?: { chapter: number; auto: boolean };
  /** The campaign with the Campaign tools (Skip keys, progress saved). */
  skips?: boolean;
  speed?: number;
}

interface FreeSetup {
  map: MapId;
  wave: number;
  weapons: ({ id: AbilityId; level: number } | null)[];
  armory: Record<BayId, { id: ArmoryId; level: number } | null>;
  frequentDrops: boolean;
  /** The enemy build: which new enemies come. */
  enemies: FoeSetting;
}

const FREE_KEY = 'straitwatch.v3.freeplay';

/** The default: wave 7 on The Strait (late enough to test against, early
 *  enough to last), three of round 6's weapons, frequent drops. */
function loadFreeSetup(): FreeSetup {
  const base: FreeSetup = {
    map: 'strait',
    wave: 7,
    weapons: [
      { id: 'shrapnel', level: 1 },
      { id: 'frigate', level: 1 },
      { id: 'thermo', level: 1 },
    ],
    armory: { gun: null, hull: null, supply: null },
    frequentDrops: true,
    enemies: 'campaign',
  };
  try {
    const raw = JSON.parse(kv.getItem(FREE_KEY) ?? 'null') as Partial<FreeSetup> | null;
    if (!raw) return base;
    const level = (n: unknown, max: number) => Math.max(1, Math.min(max, Math.floor(Number(n) || 1)));
    return {
      map: MAP_ORDER.includes(raw.map as MapId) ? (raw.map as MapId) : base.map,
      wave: level(raw.wave, 10),
      weapons: [0, 1, 2].map((i) => {
        const w = raw.weapons?.[i];
        return w && ABILITY_ORDER.includes(w.id) ? { id: w.id, level: level(w.level, ABILITY_MAX) } : null;
      }),
      armory: Object.fromEntries(
        BAY_ORDER.map((b) => {
          const a = raw.armory?.[b];
          return [b, a && a.id in ARMORY && ARMORY[a.id].bay === b ? { id: a.id, level: level(a.level, ARMORY[a.id].max) } : null];
        }),
      ) as FreeSetup['armory'],
      frequentDrops: raw.frequentDrops ?? base.frequentDrops,
      enemies: foeSetting(raw.enemies),
    };
  } catch {
    return base;
  }
}

/** The maps Free Play offers: every map, or in the store build without the
 *  unlock, the free chapter's. */
function freeMaps(): MapId[] {
  return MAP_ORDER.filter((m) => chapterOwned(chapterOf(m)));
}

function saveFreeSetup(fp: FreeSetup): void {
  try {
    kv.setItem(FREE_KEY, JSON.stringify(fp));
  } catch {
    // storage unavailable: the setup lasts for the session
  }
}

/** The Armory a Free Play run takes: its picks, at their levels. */
function freeArmory(fp: FreeSetup): ArmoryLevels {
  const a: ArmoryLevels = {};
  for (const b of BAY_ORDER) {
    const x = fp.armory[b];
    if (x) a[x.id] = x.level;
  }
  return a;
}

/** What the sim (and the play log) needs from a Free Play setup. */
function freePlaySetup(fp: FreeSetup): FreePlaySetup {
  return { weapons: fp.weapons.filter((w): w is { id: AbilityId; level: number } => !!w), frequentDrops: fp.frequentDrops, enemies: fp.enemies };
}

/** The pause script's line for a wave with no encounter (round 12: a
 *  version can make it lighter or heavier than the shared wave). */
function quietText(scale: number): string {
  if (scale === 1) return 'No authored encounter this wave: the shared wave plays as it is.';
  return `No authored encounter this wave: the shared wave at ${Math.round(scale * 100)}% of its drones and missiles${scale < 1 ? ' (a quiet wave)' : ''}.`;
}

/** How many different Armory cards the save holds (any level). */
function cardKinds(levels: ArmoryLevels): number {
  return ARMORY_ORDER.filter((id) => armoryLevel(levels, id) > 0).length;
}
