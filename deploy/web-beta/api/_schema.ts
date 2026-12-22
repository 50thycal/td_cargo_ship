// What the web beta's log endpoint (beta-log.ts) accepts, checked strictly:
// anything else is rejected. Kept free of Vercel imports so tests can load
// it (tests/webBetaSchema.test.ts). The leading underscore keeps Vercel from
// serving this file as a function.
//
// Four kinds of record, all anonymous: a random install id (a v4 UUID made
// in the browser), never a name, email or address.
//   { kind: 'run', install, log }        a run's play log (PlayLog, src/v3/sim/playlog.ts)
//   { kind: 'feedback', install, ... }   a tester's note from pause or the result screen
//   { kind: 'session', install, ... }    a visit (one per device per day)
//   { kind: 'error', install, ... }      a script error: message and file:line frames
// Any of them may carry `owner: true` (the owner marked this device with
// ?owner=1) or `test: true` (an automated browser, or ?test=1), so the
// report can keep the owner's own play and test runs out of its headline.

/** Largest body taken (the playtest endpoint's cap). */
export const MAX_BYTES = 1024 * 1024;
/** Longest feedback text. */
export const MAX_FEEDBACK = 2000;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ID_RE = /^[0-9A-Za-z-]{1,64}$/;
const MAP_RE = /^[a-z0-9-]{1,32}$/;
const BUILD_RE = /^[0-9A-Za-z:.\-T]{1,32}$/;
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const FRAME_RE = /^[A-Za-z0-9_.-]{1,80}:\d{1,7}(:\d{1,7})?$/;
/** Longest error message kept. */
export const MAX_ERROR_MESSAGE = 200;
/** The coarse device class the beta sends in place of a user agent. */
export const UA_CLASSES = ['ios', 'android', 'mac', 'windows', 'linux', 'other'] as const;

export interface Device {
  w: number;
  h: number;
  dpr: number;
  touch: boolean;
  ua: string;
  app?: boolean;
  sw?: number;
  sh?: number;
  gw?: number;
  gh?: number;
}

/** How a device marked itself (betaShare.ts deviceFlags). */
export interface Flags {
  owner?: boolean;
  test?: boolean;
}

export interface RunRecord extends Flags {
  kind: 'run';
  install: string;
  log: { id: string; v: number; map: string; seed: number; commands: unknown[]; device: Device; [k: string]: unknown };
}
export interface FeedbackRecord extends Flags {
  kind: 'feedback';
  install: string;
  at: string;
  build: string;
  where: 'pause' | 'result' | 'menu';
  text: string;
  map?: string;
  wave?: number;
  runId?: string;
}
/** A visit: one per device per day (overwritten), sent once play data is
 *  shared. `first`: the device's first visit. */
export interface SessionRecord extends Flags {
  kind: 'session';
  install: string;
  at: string;
  day: string;
  build: string;
  first: boolean;
  device: Device;
}
/** A script error in the game: the message (no addresses) and file:line
 *  frames, the build, and the map and wave if a run was on. */
export interface ErrorRecord extends Flags {
  kind: 'error';
  install: string;
  at: string;
  build: string;
  type: 'error' | 'rejection';
  message: string;
  stack: string[];
  map?: string;
  wave?: number;
}
export type BetaRecord = RunRecord | FeedbackRecord | SessionRecord | ErrorRecord;

/** The optional device marks a record may carry (always `true` when sent). */
const FLAG_KEYS = ['owner', 'test'];

const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (x: unknown, lo: number, hi: number) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
const onlyKeys = (o: Record<string, unknown>, keys: string[]) => Object.keys(o).every((k) => keys.includes(k));

/** A text in an object that must not carry personal data: the play log's
 *  free-text fields are the playtest notes, which the beta never records. */
const NOTE_FIELDS = ['notes', 'rating', 'notesOnly', 'dev', 'lab', 'tools', 'skips', 'control', 'campaign'];

/** The device, and how the game fitted its screen (optional, Dec 14: the
 *  player's phone showed the game 62 px short of the screen): `app` a
 *  home-screen launch, `sw`×`sh` the screen, `gw`×`gh` the game's size. */
function validDevice(d: unknown): boolean {
  if (!obj(d) || !onlyKeys(d, ['w', 'h', 'dpr', 'touch', 'ua', 'app', 'sw', 'sh', 'gw', 'gh'])) return false;
  if (!num(d.w, 1, 20_000) || !num(d.h, 1, 20_000) || !num(d.dpr, 0.1, 10) || typeof d.touch !== 'boolean') return false;
  if ('app' in d && typeof d.app !== 'boolean') return false;
  if ((['sw', 'sh', 'gw', 'gh'] as const).some((k) => k in d && !num(d[k], 0, 20_000))) return false;
  return (UA_CLASSES as readonly string[]).includes(d.ua as string);
}

function validLog(l: unknown): l is RunRecord['log'] {
  if (!obj(l)) return false;
  if (typeof l.id !== 'string' || !ID_RE.test(l.id)) return false;
  if (!num(l.v, 1, 10_000) || !num(l.seed, -(2 ** 53), 2 ** 53) || !num(l.firstWave ?? 1, 1, 99)) return false;
  if (typeof l.map !== 'string' || !MAP_RE.test(l.map)) return false;
  if (typeof l.build !== 'string' || !BUILD_RE.test(l.build)) return false;
  if (!Array.isArray(l.commands) || l.commands.length > 200_000) return false;
  if (!l.commands.every((c) => Array.isArray(c) && c.length <= 8 && typeof c[0] === 'number')) return false;
  if (!validDevice(l.device)) return false;
  // No playtest notes, ratings, dev or Test Lab parts: the beta has none.
  if (NOTE_FIELDS.some((k) => k in l)) return false;
  return true;
}

/** The record, or the reason it is rejected. `text` is the raw body. */
export function parseRecord(text: string): { ok: true; record: BetaRecord } | { ok: false; status: number; error: string } {
  if (text.length > MAX_BYTES) return { ok: false, status: 413, error: 'too large' };
  let x: unknown;
  try {
    x = JSON.parse(text);
  } catch {
    return { ok: false, status: 400, error: 'not json' };
  }
  if (!obj(x)) return { ok: false, status: 400, error: 'not an object' };
  if (typeof x.install !== 'string' || !UUID_RE.test(x.install)) return { ok: false, status: 400, error: 'bad install id' };
  if (FLAG_KEYS.some((k) => k in x && x[k] !== true)) return { ok: false, status: 400, error: 'bad flag' };
  if (x.kind === 'run') {
    if (!onlyKeys(x, ['kind', 'install', 'log', ...FLAG_KEYS])) return { ok: false, status: 400, error: 'unknown fields' };
    if (!validLog(x.log)) return { ok: false, status: 400, error: 'not a play log' };
    return { ok: true, record: x as unknown as RunRecord };
  }
  if (x.kind === 'feedback') {
    if (!onlyKeys(x, ['kind', 'install', 'at', 'build', 'where', 'text', 'map', 'wave', 'runId', ...FLAG_KEYS])) return { ok: false, status: 400, error: 'unknown fields' };
    if (typeof x.at !== 'string' || !ISO_RE.test(x.at)) return { ok: false, status: 400, error: 'bad time' };
    if (typeof x.build !== 'string' || !BUILD_RE.test(x.build)) return { ok: false, status: 400, error: 'bad build' };
    if (x.where !== 'pause' && x.where !== 'result' && x.where !== 'menu') return { ok: false, status: 400, error: 'bad where' };
    if (typeof x.text !== 'string' || !x.text.trim() || x.text.length > MAX_FEEDBACK) return { ok: false, status: 400, error: 'bad text' };
    if (x.map !== undefined && (typeof x.map !== 'string' || !MAP_RE.test(x.map))) return { ok: false, status: 400, error: 'bad map' };
    if (x.wave !== undefined && !num(x.wave, 0, 999)) return { ok: false, status: 400, error: 'bad wave' };
    if (x.runId !== undefined && (typeof x.runId !== 'string' || !ID_RE.test(x.runId))) return { ok: false, status: 400, error: 'bad run id' };
    return { ok: true, record: x as unknown as FeedbackRecord };
  }
  if (x.kind === 'session') {
    if (!onlyKeys(x, ['kind', 'install', 'at', 'day', 'build', 'first', 'device', ...FLAG_KEYS])) return { ok: false, status: 400, error: 'unknown fields' };
    if (typeof x.at !== 'string' || !ISO_RE.test(x.at)) return { ok: false, status: 400, error: 'bad time' };
    if (typeof x.day !== 'string' || !DAY_RE.test(x.day)) return { ok: false, status: 400, error: 'bad day' };
    if (typeof x.build !== 'string' || !BUILD_RE.test(x.build)) return { ok: false, status: 400, error: 'bad build' };
    if (typeof x.first !== 'boolean') return { ok: false, status: 400, error: 'bad first' };
    if (!validDevice(x.device)) return { ok: false, status: 400, error: 'bad device' };
    return { ok: true, record: x as unknown as SessionRecord };
  }
  if (x.kind === 'error') {
    if (!onlyKeys(x, ['kind', 'install', 'at', 'build', 'type', 'message', 'stack', 'map', 'wave', ...FLAG_KEYS])) return { ok: false, status: 400, error: 'unknown fields' };
    if (typeof x.at !== 'string' || !ISO_RE.test(x.at)) return { ok: false, status: 400, error: 'bad time' };
    if (typeof x.build !== 'string' || !BUILD_RE.test(x.build)) return { ok: false, status: 400, error: 'bad build' };
    if (x.type !== 'error' && x.type !== 'rejection') return { ok: false, status: 400, error: 'bad type' };
    if (typeof x.message !== 'string' || !x.message.trim() || x.message.length > MAX_ERROR_MESSAGE || /https?:\/\//.test(x.message)) return { ok: false, status: 400, error: 'bad message' };
    if (!Array.isArray(x.stack) || x.stack.length > 6 || !x.stack.every((f) => typeof f === 'string' && FRAME_RE.test(f))) return { ok: false, status: 400, error: 'bad stack' };
    if (x.map !== undefined && (typeof x.map !== 'string' || !MAP_RE.test(x.map))) return { ok: false, status: 400, error: 'bad map' };
    if (x.wave !== undefined && !num(x.wave, 0, 999)) return { ok: false, status: 400, error: 'bad wave' };
    return { ok: true, record: x as unknown as ErrorRecord };
  }
  return { ok: false, status: 400, error: 'bad kind' };
}

/** Where a record is kept in the beta's own Blob store. A run's log is
 *  re-sent after each wave under one name (overwritten); feedback is one
 *  file each. */
export function recordPath(r: BetaRecord, now = Date.now(), rand = Math.random().toString(36).slice(2, 8)): string {
  if (r.kind === 'run') return `beta/runs/${r.install}/${r.log.id}.json`;
  if (r.kind === 'session') return `beta/sessions/${r.install}/${r.day}.json`;
  if (r.kind === 'error') return `beta/errors/${r.install}/${new Date(now).toISOString().replace(/[:.]/g, '-')}-${rand}.json`;
  return `beta/feedback/${r.install}/${new Date(now).toISOString().replace(/[:.]/g, '-')}-${rand}.json`;
}

/** A sliding-window limiter, per key, in memory (per function instance;
 *  the Vercel Firewall rule on /api/beta-log backs it up per IP). */
export class Limiter {
  private hits = new Map<string, number[]>();
  private limit: number;
  private windowMs: number;
  constructor(limit: number, windowMs: number) {
    this.limit = limit;
    this.windowMs = windowMs;
  }
  allow(key: string, now = Date.now()): boolean {
    const since = now - this.windowMs;
    const list = (this.hits.get(key) ?? []).filter((t) => t > since);
    if (list.length >= this.limit) {
      this.hits.set(key, list);
      return false;
    }
    list.push(now);
    this.hits.set(key, list);
    if (this.hits.size > 10_000) for (const k of [...this.hits.keys()].slice(0, 5_000)) this.hits.delete(k);
    return true;
  }
}
