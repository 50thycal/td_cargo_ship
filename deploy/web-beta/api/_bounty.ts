// Playtest bounty runs (docs/BOUNTY.md): the rules the run endpoints
// (deploy/web-beta/api/run/start.ts, end.ts, verify.ts) share, kept free of
// Vercel imports so tests can load them (tests/webBetaBounty.test.ts). The
// leading underscore keeps Vercel from serving this file as a function.
//
// The server decides who scored, never the screenshot or the browser: a run
// gets a server-issued id and server start time, and its end gets a claim
// code that only the server can make (an HMAC with BOUNTY_SECRET). A share
// card or a score typed into a post can't carry a code that verifies.

/** The game's public addresses (as in beta-log.ts). A run started anywhere
 *  else (a preview, a deployment URL, localhost) is a test run. */
export const PUBLIC_HOSTS: ReadonlySet<string> = new Set(['straitwatch-game.vercel.app', 'straitwatch-lake.vercel.app']);

/** Where bounty records live in the beta's Blob store. Not under `beta/`, so
 *  the beta-log index and report never count them. */
export const PREFIX = 'bounty/';

/** Largest body the run endpoints take. */
export const MAX_BODY = 32 * 1024;

/** Shortest real time a cleared wave can take. A regular wave runs on a
 *  clock (its launches are timed): 28-70 s of game time in the beta's own
 *  logs (Dec 2026, waves 1-10), and the fastest speed a player gets is 2x,
 *  so 14 s or more of real time. Faster than this and the run is flagged. */
export const FLOOR_PER_WAVE_MS = 12_000;
/** Faster than this per cleared wave and the end is refused outright: no
 *  one plays a wave in 4 s. */
export const HARD_FLOOR_PER_WAVE_MS = 4_000;
/** Game seconds a regular cleared wave takes at least (the logs' fastest is
 *  28 s; boss rounds can be shorter, so only waves 1-10 count). */
export const MIN_SIM_PER_WAVE = 24;
/** The player's fastest game speed (data/config.ts SPEED_STEPS). */
export const MAX_SPEED = 2;
/** Most points one cargo ship can bring home: 100 a ship, x3 at the fastest
 *  flow, x4 for the supertanker (data/config.ts SHIP, FLOW_STEPS, VIP). */
export const MAX_SHIP_POINTS = 100 * 3 * 4;
/** Most points a special event or boss round's grade adds (data/events.ts). */
export const MAX_EVENT_BONUS = 3000;
/** Regular waves on a map (RULES.wavesToClear); the boss rounds come after. */
export const REGULAR_WAVES = 10;
/** Runs from one handle in an hour before the run is flagged. */
export const MANY_RUNS_PER_HOUR = 20;
/** Handles on one device before its runs are flagged. */
export const HANDLES_PER_DEVICE = 3;

/** The bounty's maps: chapter 1 (Home Waters), maps 1-5 in any order
 *  (data/maps.ts MAP_ORDER). */
export const BOUNTY_MAPS: readonly string[] = ['strait', 'kesh', 'marrow', 'gauntlet', 'harbor'];

/** The bounty score's weights (docs/BOUNTY.md):
 *      100 for each regular wave (1-10) cleared on each map, counted once
 *          per map: the most waves any one run cleared there
 *  + 2,000 for each map cleared (wave 10)
 *  + 3,000 for each map's boss rounds beaten
 *  +   500 for each new Armory card unlocked in a bounty run
 *  + the best single-run score on each map, divided by 10.
 *  Any of maps 1-5 counts, in any order (Dec 21: the owner's call), so a
 *  player can claim whenever and the score is worked out from all their
 *  logged play. Waves (Dec 22, the owner's call) make the score climb during
 *  a map, not only at its clear; a map's ten waves (1,000) are worth half
 *  its clear, so getting further still beats replaying, and replaying the
 *  early waves adds nothing. The board still rewards how far a player got
 *  first and how well they played second (one more map and its boss is
 *  6,000, more than a whole map's score is worth). */
export const WEIGHTS = { wave: 100, mapCleared: 2000, bossBeaten: 3000, card: 500, pointsDivisor: 10 } as const;
/** Most Armory cards a run can find: one for the run, one for a first clear,
 *  one for the boss rounds (data/armory.ts CARD_DROPS). */
export const MAX_CARDS_PER_RUN = 3;

export const HANDLE_RE = /^[a-z0-9_]{1,15}$/;
export const BOUNTY_RE = /^[A-Z0-9_-]{1,32}$/;
export const RUN_ID_RE = /^[0-9a-f]{32}$/;
export const CODE_RE = /^[A-Z2-7]{8}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ID_RE = /^[0-9A-Za-z-]{1,64}$/;
const MAP_RE = /^[a-z0-9-]{1,32}$/;
const BUILD_RE = /^[0-9A-Za-z:.\-T]{1,32}$/;
const WEAPON_RE = /^[A-Za-z0-9_-]{1,32}$/;
const CARD_RE = /^[A-Za-z0-9_-]{1,32}$/;

export type Flag =
  | 'too_fast'
  | 'faster_than_game'
  | 'short_waves'
  | 'no_damage'
  | 'score_mismatch'
  | 'duration_mismatch'
  | 'many_runs'
  | 'shared_device';

/** What each flag means, for the verify page. */
export const FLAG_TEXT: Record<Flag, string> = {
  too_fast: 'Ended faster than the waves cleared allow (under 12 s a wave)',
  faster_than_game: 'More game time than real time allows at 2x speed',
  short_waves: 'Game time too short for the waves cleared',
  no_damage: 'No damage taken and no ship lost over 5+ waves',
  score_mismatch: "Score doesn't add up from the run's waves and ships",
  duration_mismatch: "The game's clock says longer than the server saw",
  many_runs: `${MANY_RUNS_PER_HOUR}+ runs from this handle in an hour`,
  shared_device: `This device has played under ${HANDLES_PER_DEVICE}+ handles`,
};

/** One wave of the run's digest: its number, the game time it ended at, the
 *  score then, and threats shot down in it. */
export interface WaveDigest {
  w: number;
  t: number;
  s: number;
  k: number;
}

/** The small event digest the game sends with the end. */
export interface Summary {
  wavesCleared: number;
  delivered: number;
  lost: number;
  kills: number;
  /** Damage the carrier and the ships took. */
  damage: number;
  /** Game seconds played. */
  simSeconds: number;
  /** Special events and boss rounds graded. */
  events: number;
  weapons: string[];
  endless: boolean;
  waves: WaveDigest[];
  /** The run's play log id (betaShare's run record), if play data is shared. */
  playLog?: string;
  /** The map's wave 10 was survived (the map cleared). */
  cleared?: boolean;
  /** Every boss round after the clear was survived. */
  boss?: boolean;
  /** Armory cards this run unlocked (new to the player, not repeats). */
  cards?: string[];
}

export interface RunRow {
  runId: string;
  /** Null for a run played before the device added a handle: it counts for
   *  nobody until a claim from the same install id attaches it. */
  handle: string | null;
  bountyId: string | null;
  install: string;
  map: string;
  build: string;
  /** Server time, ISO. */
  startedAt: string;
  owner?: true;
  test?: true;
  endedAt?: string;
  result?: 'won' | 'lost' | 'quit';
  score?: number;
  wave?: number;
  /** Server time from start to end. */
  durationMs?: number;
  /** The game's own count of the run's time. */
  clientMs?: number;
  summary?: Summary;
  /** The current claim code; `codes` keeps any earlier one (a cleared map
   *  carried on into Endless gets a new code at its end). */
  code?: string;
  codes?: string[];
  flags?: Flag[];
  /** For the bounty score: the score as the map ended (a cleared map carried
   *  on into Endless keeps the score it had at the clear), whether the map
   *  was cleared and its boss rounds beaten, and the cards it unlocked. */
  boardScore?: number;
  cleared?: boolean;
  boss?: boolean;
  cards?: string[];
  /** When a handle-less run was attached to its handle (server time). */
  claimedAt?: string;
}

export interface StartBody {
  handle: string | null;
  bountyId: string | null;
  install: string;
  map: string;
  build: string;
  owner?: true;
  test?: true;
}

export interface EndBody {
  runId: string;
  score: number;
  wave: number;
  durationMs: number;
  result: 'won' | 'lost' | 'quit';
  summary: Summary;
}

type Parsed<T> = { ok: true; value: T } | { ok: false; status: number; error: string };

const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const int = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;
const num = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
const onlyKeys = (o: Record<string, unknown>, keys: string[]) => Object.keys(o).every((k) => keys.includes(k));

/** An X handle as typed: "@Cal_Van", "cal_van", or a profile link. Returns
 *  it bare and lowercase, or null if it can't be a handle. */
export function normalizeHandle(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let s = raw.trim();
  const link = /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/([^/?#\s]+)/i.exec(s);
  if (link) s = link[1];
  s = s.replace(/^@+/, '').toLowerCase();
  return HANDLE_RE.test(s) ? s : null;
}

/** A bounty tag (?bounty=POIDH1599): upper case, or null. */
export function normalizeBounty(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toUpperCase();
  return BOUNTY_RE.test(s) ? s : null;
}

/** A claim code as a player might type it ("abcd-efgh", "ABCD EFGH"). */
export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.toUpperCase().replace(/[\s-]/g, '');
  return CODE_RE.test(s) ? s : null;
}

/** "ABCDEFGH" as "ABCD-EFGH". */
export const showCode = (code: string): string => `${code.slice(0, 4)}-${code.slice(4)}`;

function parseJson(text: string): Parsed<Record<string, unknown>> {
  if (text.length > MAX_BODY) return { ok: false, status: 413, error: 'too large' };
  let x: unknown;
  try {
    x = JSON.parse(text);
  } catch {
    return { ok: false, status: 400, error: 'not json' };
  }
  return obj(x) ? { ok: true, value: x } : { ok: false, status: 400, error: 'not an object' };
}

export function parseStart(text: string): Parsed<StartBody> {
  const p = parseJson(text);
  if (!p.ok) return p;
  const x = p.value;
  if (!onlyKeys(x, ['handle', 'bountyId', 'install', 'map', 'build', 'owner', 'test'])) return { ok: false, status: 400, error: 'unknown fields' };
  // No handle yet: the run is logged for the device and can be claimed later.
  const handle = x.handle === undefined || x.handle === null ? null : normalizeHandle(x.handle);
  if (x.handle !== undefined && x.handle !== null && !handle) return { ok: false, status: 400, error: 'bad handle' };
  const bountyId = x.bountyId === undefined || x.bountyId === null ? null : normalizeBounty(x.bountyId);
  if (x.bountyId !== undefined && x.bountyId !== null && !bountyId) return { ok: false, status: 400, error: 'bad bounty' };
  if (typeof x.install !== 'string' || !UUID_RE.test(x.install)) return { ok: false, status: 400, error: 'bad install id' };
  if (typeof x.map !== 'string' || !MAP_RE.test(x.map)) return { ok: false, status: 400, error: 'bad map' };
  if (typeof x.build !== 'string' || !BUILD_RE.test(x.build)) return { ok: false, status: 400, error: 'bad build' };
  for (const k of ['owner', 'test'] as const) if (k in x && x[k] !== true) return { ok: false, status: 400, error: 'bad flag' };
  return {
    ok: true,
    value: { handle, bountyId, install: x.install, map: x.map, build: x.build, ...(x.owner ? { owner: true as const } : {}), ...(x.test ? { test: true as const } : {}) },
  };
}

function parseSummary(s: unknown): Summary | null {
  if (!obj(s)) return null;
  if (!onlyKeys(s, ['wavesCleared', 'delivered', 'lost', 'kills', 'damage', 'simSeconds', 'events', 'weapons', 'endless', 'waves', 'playLog', 'cleared', 'boss', 'cards'])) return null;
  if ((s.cleared !== undefined && typeof s.cleared !== 'boolean') || (s.boss !== undefined && typeof s.boss !== 'boolean')) return null;
  if (s.cards !== undefined && (!Array.isArray(s.cards) || s.cards.length > MAX_CARDS_PER_RUN || !s.cards.every((c) => typeof c === 'string' && CARD_RE.test(c)))) return null;
  if (!int(s.wavesCleared, 0, 999) || !int(s.delivered, 0, 100_000) || !int(s.lost, 0, 100_000) || !int(s.kills, 0, 1_000_000)) return null;
  if (!num(s.damage, 0, 1e9) || !num(s.simSeconds, 0, 1e7) || !int(s.events, 0, 999) || typeof s.endless !== 'boolean') return null;
  if (!Array.isArray(s.weapons) || s.weapons.length > 40 || !s.weapons.every((w) => typeof w === 'string' && WEAPON_RE.test(w))) return null;
  if (!Array.isArray(s.waves) || s.waves.length > 400) return null;
  const waves: WaveDigest[] = [];
  for (const w of s.waves) {
    if (!obj(w) || !onlyKeys(w, ['w', 't', 's', 'k']) || !int(w.w, 1, 999) || !num(w.t, 0, 1e7) || !int(w.s, 0, 1e9) || !int(w.k, 0, 1e6)) return null;
    waves.push({ w: w.w, t: w.t, s: w.s, k: w.k });
  }
  if (s.playLog !== undefined && (typeof s.playLog !== 'string' || !ID_RE.test(s.playLog))) return null;
  return {
    wavesCleared: s.wavesCleared,
    delivered: s.delivered,
    lost: s.lost,
    kills: s.kills,
    damage: s.damage,
    simSeconds: s.simSeconds,
    events: s.events,
    weapons: s.weapons as string[],
    endless: s.endless,
    waves,
    ...(s.playLog ? { playLog: s.playLog as string } : {}),
    ...(s.cleared ? { cleared: true } : {}),
    ...(s.boss ? { boss: true } : {}),
    ...(Array.isArray(s.cards) && s.cards.length ? { cards: [...new Set(s.cards as string[])] } : {}),
  };
}

export function parseEnd(text: string): Parsed<EndBody> {
  const p = parseJson(text);
  if (!p.ok) return p;
  const x = p.value;
  if (!onlyKeys(x, ['runId', 'score', 'wave', 'durationMs', 'result', 'summary'])) return { ok: false, status: 400, error: 'unknown fields' };
  if (typeof x.runId !== 'string' || !RUN_ID_RE.test(x.runId)) return { ok: false, status: 400, error: 'bad run id' };
  if (!int(x.score, 0, 1e9)) return { ok: false, status: 400, error: 'bad score' };
  if (!int(x.wave, 1, 999)) return { ok: false, status: 400, error: 'bad wave' };
  if (!num(x.durationMs, 0, 30 * 24 * 3600_000)) return { ok: false, status: 400, error: 'bad duration' };
  if (x.result !== 'won' && x.result !== 'lost' && x.result !== 'quit') return { ok: false, status: 400, error: 'bad result' };
  const summary = parseSummary(x.summary);
  if (!summary) return { ok: false, status: 400, error: 'bad summary' };
  return { ok: true, value: { runId: x.runId, score: x.score, wave: x.wave, durationMs: x.durationMs, result: x.result, summary } };
}

/** A new run id: 128 random bits, hex. */
export function newRunId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32(bytes: Uint8Array): string {
  let out = '';
  let bits = 0;
  let value = 0;
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

/** The claim code: base32(HMAC-SHA256(secret, runId|handle|score|wave)),
 *  its first 8 characters. Only the server holds the secret. */
export async function claimCode(secret: string, runId: string, handle: string, score: number, wave: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${runId}|${handle}|${score}|${wave}`));
  return base32(new Uint8Array(mac)).slice(0, 8);
}

/** The bounty score code: base32(HMAC-SHA256(secret, score|handle|bounty|
 *  score)), its first 8 characters. One code for a handle's whole bounty
 *  score (all its runs), the one thing a player posts, once, when done. The
 *  leading "score|" keeps it apart from any run's claim code. */
export async function scoreCode(secret: string, handle: string, bounty: string | null, score: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`score|${handle}|${bounty ?? ''}|${score}`));
  return base32(new Uint8Array(mac)).slice(0, 8);
}

/** What a score code stands for, kept so the owner can look up a code a
 *  player posted even after they played on. */
export interface ScoreRecord {
  handle: string;
  bounty: string | null;
  score: number;
  waves: number;
  mapsCleared: number;
  bosses: number;
  cards: number;
  points: number;
  runs: number;
  flagged: number;
  at: string;
}

/** A comparison that takes the same time whatever matches (the owner key). */
export function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/** Regular waves (1-10) cleared, from the digest. */
const regularCleared = (s: Summary, firstWave = 1) => Math.min(s.wavesCleared, Math.max(0, REGULAR_WAVES - firstWave + 1));

/** The most score a run can hold: every wave's clear (200 x its number),
 *  every ship home at the most a ship can bring, and every event graded
 *  clean. */
export function maxScore(s: Summary, wave: number): number {
  const waveBonus = 200 * ((wave * (wave + 1)) / 2);
  return waveBonus + s.delivered * MAX_SHIP_POINTS + Math.min(s.events, wave + 5) * MAX_EVENT_BONUS;
}

/** Does the score add up from the digest? Each wave's score is at least
 *  the one before it, the end's at least the last wave's, and none past the
 *  most the waves and ships allow. */
export function scoreAddsUp(score: number, wave: number, s: Summary): boolean {
  if (score > maxScore(s, wave)) return false;
  let prev = 0;
  for (const w of s.waves) {
    if (w.s < prev || w.w > wave) return false;
    prev = w.s;
  }
  if (prev > score) return false;
  // A run that cleared waves scored at least their clears (200 x each).
  const cleared = s.waves.filter((w) => w.w <= REGULAR_WAVES).length;
  if (score < Math.min(cleared, s.wavesCleared) * 200) return false;
  return true;
}

/** Why the end is refused outright, or null: faster than anyone can play. */
export function refuseEnd(elapsedMs: number, s: Summary): string | null {
  const waves = regularCleared(s);
  if (waves > 0 && elapsedMs < waves * HARD_FLOOR_PER_WAVE_MS) return 'too fast';
  return null;
}

export interface FlagContext {
  /** Server time from start to end. */
  elapsedMs: number;
  /** Runs this handle started in the last hour (this one included). */
  handleRunsLastHour: number;
  /** Handles this device has played under (this one included). */
  deviceHandles: number;
}

/** Flags for a run's end: flagged runs are asked for a video, clean runs
 *  win on the screenshot alone. Flag, don't refuse. */
export function sanityFlags(end: EndBody, ctx: FlagContext): Flag[] {
  const s = end.summary;
  const flags: Flag[] = [];
  const waves = regularCleared(s);
  if (waves > 0 && ctx.elapsedMs < waves * FLOOR_PER_WAVE_MS) flags.push('too_fast');
  // The game can't run more than 2x real time (a little slack for clocks).
  if (s.simSeconds * 1000 > ctx.elapsedMs * MAX_SPEED * 1.1 + 10_000) flags.push('faster_than_game');
  if (waves > 0 && s.simSeconds < waves * MIN_SIM_PER_WAVE) flags.push('short_waves');
  if (s.wavesCleared >= 5 && s.damage === 0 && s.lost === 0) flags.push('no_damage');
  if (!scoreAddsUp(end.score, end.wave, s)) flags.push('score_mismatch');
  // The game's clock pauses in the background; the server's doesn't. A game
  // clock well past the server's can only be made up.
  if (end.durationMs > ctx.elapsedMs + 60_000) flags.push('duration_mismatch');
  if (ctx.handleRunsLastHour >= MANY_RUNS_PER_HOUR) flags.push('many_runs');
  if (ctx.deviceHandles >= HANDLES_PER_DEVICE) flags.push('shared_device');
  return flags;
}

/** Most ends one run takes: one after each wave of a map and its boss
 *  rounds (the game banks its progress between waves), its last, and an
 *  Endless one, with room to spare. */
export const MAX_ENDS = 24;

/** May this end be taken for this row? A run's first end, or a later one
 *  further on and no lower: after a run's progress was banked between waves
 *  or when it was left ('quit'), or a cleared map carried on into Endless
 *  ('won'). A lost run is over. */
export function canEnd(row: RunRow, end: EndBody): { ok: true } | { ok: false; status: number; error: string } {
  if (!row.endedAt) return { ok: true };
  const goesOn = row.result === 'quit' || row.result === 'won';
  if (goesOn && (row.codes?.length ?? 0) < MAX_ENDS && end.wave > (row.wave ?? 0) && end.score >= (row.score ?? 0)) return { ok: true };
  return { ok: false, status: 409, error: 'run already ended' };
}

/** Regular waves (1-10) a run has cleared, for the bounty's wave points. */
export const wavesOf = (r: Pick<RunRow, 'summary' | 'cleared'>): number => (r.cleared ? REGULAR_WAVES : Math.max(0, Math.min(REGULAR_WAVES, r.summary?.wavesCleared ?? 0)));

/** Best first: score, then wave, then the earlier end. */
export function bestFirst(a: RunRow, b: RunRow): number {
  return (b.score ?? -1) - (a.score ?? -1) || (b.wave ?? 0) - (a.wave ?? 0) || (a.endedAt ?? '').localeCompare(b.endedAt ?? '');
}

/** A row for the owner's eyes: the install id shortened, no more needed. */
export function publicRow(row: RunRow): Record<string, unknown> {
  const { install, ...rest } = row;
  return {
    ...rest,
    device: install.slice(0, 8),
    ...(row.code ? { claim: showCode(row.code) } : {}),
    ...(row.flags?.length ? { flagText: row.flags.map((f) => FLAG_TEXT[f]) } : {}),
  };
}

export const runPath = (runId: string) => `${PREFIX}runs/${runId}.json`;
export const codePath = (code: string) => `${PREFIX}codes/${code}.json`;
export const listPath = (bountyId: string | null, runId: string) => `${PREFIX}by/${bountyId ?? '_'}/${runId}.json`;
export const handlePath = (handle: string, at: string, runId: string) => `${PREFIX}handles/${handle}/${at.replace(/[:.]/g, '-')}-${runId}.json`;
export const devicePath = (install: string, handle: string) => `${PREFIX}devices/${install}/${handle}.json`;
/** A handle-less run, filed under its install id until a claim. */
export const anonPath = (install: string, runId: string) => `${PREFIX}anon/${install}/${runId}.json`;
/** A bounty score code and the score it was made for. */
export const scorePath = (code: string) => `${PREFIX}scores/${code}.json`;

/** The score code for a standing, with the record to keep under it. Null
 *  for a score of 0 (nothing to post yet). */
export async function scoreClaim(secret: string, bounty: string | null, s: Standing, now: number): Promise<{ code: string; record: ScoreRecord } | null> {
  if (s.score <= 0) return null;
  const code = await scoreCode(secret, s.handle, bounty, s.score);
  return { code, record: { handle: s.handle, bounty, score: s.score, waves: s.waves, mapsCleared: s.mapsCleared, bosses: s.bosses, cards: s.cards, points: s.points, runs: s.runs, flagged: s.flagged, at: new Date(now).toISOString() } };
}

/** Most handle-less runs one claim attaches (a device plays a few a day). */
export const MAX_CLAIM = 100;

/** A handle-less run attached to the handle its device added: the same run,
 *  timed by the same server clock and with the same flags, now under the
 *  handle (and, if it ended, with a claim code made for that handle). Only a
 *  run that has no handle is ever claimed, so a run never moves between
 *  handles. Returns null if this row can't be claimed. */
export function claimedRow(row: RunRow, install: string, handle: string, code: string | null, now: number): RunRow | null {
  if (row.handle !== null || row.install !== install) return null;
  return {
    ...row,
    handle,
    claimedAt: new Date(now).toISOString(),
    ...(row.endedAt && code ? { code, codes: [...(row.codes ?? []), code] } : {}),
  };
}

/** The run's row after this end: the code, the flags, and what the bounty
 *  score reads. A map clear needs wave 10 survived; boss rounds need the
 *  clear and a wave past 10. A cleared map carried on into Endless keeps the
 *  score it had at the clear, and what its first end earned. */
export function endedRow(row: RunRow, end: EndBody, code: string | null, flags: Flag[], elapsedMs: number, now: number): RunRow {
  const s = end.summary;
  const extending = !!row.endedAt;
  const cleared = !!row.cleared || (!!s.cleared && s.wavesCleared >= REGULAR_WAVES);
  const boss = !!row.boss || (cleared && !!s.boss && end.wave > REGULAR_WAVES);
  const cards = [...new Set([...(row.cards ?? []), ...(s.cards ?? [])])].slice(0, MAX_CARDS_PER_RUN * 2);
  return {
    ...row,
    endedAt: new Date(now).toISOString(),
    result: end.result,
    score: end.score,
    wave: end.wave,
    durationMs: elapsedMs,
    clientMs: Math.round(end.durationMs),
    summary: s,
    ...(code ? { code, codes: [...(row.codes ?? []), code] } : {}),
    flags: [...new Set([...(row.flags ?? []), ...flags])],
    // Endless past a clear doesn't pad the map's points; any other later end
    // (the run banked between waves, or picked up again) counts in full.
    boardScore: extending && s.endless && row.boardScore !== undefined ? row.boardScore : end.score,
    ...(cleared ? { cleared: true } : {}),
    ...(boss ? { boss: true } : {}),
    ...(cards.length ? { cards } : {}),
  };
}

export interface MapStanding {
  map: string;
  /** Best single-run score on the map (0 if not played yet). */
  best: number;
  /** Most regular waves (0-10) one run cleared on the map. */
  waves: number;
  cleared: boolean;
  boss: boolean;
}

export interface Standing {
  handle: string;
  score: number;
  /** Waves cleared, counted once per map (0-50). */
  waves: number;
  mapsCleared: number;
  bosses: number;
  cards: number;
  points: number;
  maps: MapStanding[];
  runs: number;
  flagged: number;
}

/** A handle's bounty score from its ended runs in one bounty (docs/BOUNTY.md).
 *  Any of maps 1-5 counts, in any order: each map's clear, boss and best
 *  score count wherever the player started. */
export function standing(handle: string, rows: RunRow[]): Standing {
  const ended = rows.filter((r) => r.endedAt && r.handle === handle);
  const maps: MapStanding[] = BOUNTY_MAPS.map((map) => {
    const on = ended.filter((r) => r.map === map);
    return {
      map,
      best: Math.max(0, ...on.map((r) => r.boardScore ?? r.score ?? 0)),
      waves: Math.max(0, ...on.map(wavesOf)),
      cleared: on.some((r) => r.cleared),
      boss: on.some((r) => r.boss),
    };
  });
  const waves = maps.reduce((a, m) => a + m.waves, 0);
  const mapsCleared = maps.filter((m) => m.cleared).length;
  const bosses = maps.filter((m) => m.boss).length;
  const cards = new Set(ended.filter((r) => BOUNTY_MAPS.includes(r.map)).flatMap((r) => r.cards ?? [])).size;
  const points = Math.floor(maps.reduce((a, m) => a + m.best, 0) / WEIGHTS.pointsDivisor);
  return {
    handle,
    score: waves * WEIGHTS.wave + mapsCleared * WEIGHTS.mapCleared + bosses * WEIGHTS.bossBeaten + cards * WEIGHTS.card + points,
    waves,
    mapsCleared,
    bosses,
    cards,
    points,
    maps,
    runs: ended.length,
    flagged: ended.filter((r) => r.flags?.length).length,
  };
}

/** What a run in play would make a bounty score, from the last standing the
 *  game saw: its waves, clear and score on its map counted the way
 *  `standing` counts them. For the game's "wave cleared" line; the server's
 *  own count comes back when the run's progress is banked. */
export function projectScore(
  s: { score: number; maps: { map: string; best: number; waves?: number; cleared: boolean }[] },
  map: string,
  run: { wavesCleared: number; score: number; cleared: boolean },
): number {
  const m = s.maps.find((x) => x.map === map);
  if (!m || !BOUNTY_MAPS.includes(map)) return s.score;
  const waves = Math.max(0, Math.min(REGULAR_WAVES, run.cleared ? REGULAR_WAVES : run.wavesCleared) - (m.waves ?? 0));
  const clear = run.cleared && !m.cleared ? WEIGHTS.mapCleared : 0;
  const sum = s.maps.reduce((a, x) => a + x.best, 0);
  const points = Math.floor((sum - m.best + Math.max(m.best, run.score)) / WEIGHTS.pointsDivisor) - Math.floor(sum / WEIGHTS.pointsDivisor);
  return s.score + waves * WEIGHTS.wave + clear + points;
}

/** The board: every handle's standing in a bounty, best first (ties: more
 *  maps cleared, then the fewer runs it took). Owner and test runs are left
 *  out unless asked. */
export function board(rows: RunRow[], withOwnerAndTest = false): Standing[] {
  const counted = rows.filter((r) => withOwnerAndTest || (!r.owner && !r.test));
  const handles = [...new Set(counted.map((r) => r.handle).filter((h): h is string => !!h))];
  return handles
    .map((h) => standing(h, counted))
    .filter((s) => s.runs > 0)
    .sort((a, b) => b.score - a.score || b.mapsCleared - a.mapsCleared || a.runs - b.runs || a.handle.localeCompare(b.handle));
}
