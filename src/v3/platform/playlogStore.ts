// Where playtest logs go. Always: the last few on this device. Then, so Claude
// can read them directly with no copy-paste:
//   - as a Claude artifact with the `db` capability: the artifact's database;
//   - on the Vercel build: POST /api/playlog (api/playlog.ts → Vercel Blob).
// Anything that doesn't get through is resent on the next launch. Local dev
// has neither, so the result screen offers "Download log" instead.

import { CAMPAIGN_LABEL } from '../data/campaign';
import { MAP_ORDER } from '../data/maps';
import { LOG_GAME, LOG_VERSION, type PlayLog } from '../sim/playlog';
import type { TelemetrySidecar } from '../sim/telemetry';
import { campaignFor, journalEntries, skipRecord } from './journal';
import { kv } from './store';

const LOCAL_KEY = 'straitwatch.v3.playlogs';
const SENT_KEY = 'straitwatch.v3.playlogs.sent';
const KEEP = 10;
/** The db caps a document at 256 KiB; leave headroom. */
const MAX_DOC_BYTES = 240 * 1024;
export const DB_COLLECTION = 'playtests';

export type UploadState = 'sent' | 'local-only' | 'failed';

interface DbDoc {
  set(data: unknown): Promise<unknown>;
}
interface Db {
  collection(path: string): { doc(id: string): DbDoc };
}

let dbPromise: Promise<Db | null> | null = null;

/** The artifact db, or null when not running as an artifact (or not granted). */
function artifactDb(): Promise<Db | null> {
  if (!dbPromise) {
    const claude = (window as unknown as { claude?: { use(name: string): Promise<unknown> } }).claude;
    dbPromise = claude?.use ? claude.use('db').then((d) => (d as Db | null) ?? null, () => null) : Promise.resolve(null);
  }
  return dbPromise;
}

/** Vercel serves api/playlog.ts next to the game; dev servers don't. */
function onVercel(): boolean {
  return location.protocol === 'https:' && location.hostname.endsWith('.vercel.app');
}

/** The public site's log endpoint, for builds served from anywhere else. */
export const REMOTE_LOG_URL = 'https://td-cargo-ship.vercel.app/api/playlog';

/** Web builds served from another address (another host, a LAN or local
 *  server) send their logs to the public site. The store app does not. */
function offsiteWeb(): boolean {
  const web = location.protocol === 'https:' || location.protocol === 'http:';
  // Local dev and the e2e preview servers never send logs anywhere.
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  return web && !local && !onVercel();
}

function logUrl(): string | null {
  if (onVercel()) return '/api/playlog';
  return offsiteWeb() ? REMOTE_LOG_URL : null;
}

export type Channel = 'artifact' | 'server' | null;

export async function logChannel(): Promise<Channel> {
  if (await artifactDb()) return 'artifact';
  return logUrl() ? 'server' : null;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = kv.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    kv.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or unavailable: the log still goes to the db if it can
  }
}

export function localLogs(): PlayLog[] {
  return readJson<PlayLog[]>(LOCAL_KEY, []);
}

/** A log small enough for one db document: the full input list if it fits,
 *  otherwise the summary alone (flagged, so replay knows it can't). */
export function fitForDb(log: PlayLog): PlayLog & { truncated?: boolean } {
  if (JSON.stringify(log).length <= MAX_DOC_BYTES) return log;
  return { ...log, commands: [], truncated: true };
}

/** A run is saved several times (after each wave, then at the end) under one
 *  id; what was delivered is that id at a given step count. */
const sentKey = (log: PlayLog): string => `${log.id}@${log.summary?.steps ?? 0}`;

async function post(log: PlayLog): Promise<boolean> {
  const body = JSON.stringify(log);
  const url = logUrl();
  if (!url) return false;
  const res = await fetch(url, {
    method: 'POST',
    // text/plain keeps a cross-site send a "simple" request (no preflight).
    headers: { 'content-type': url.startsWith('/') ? 'application/json' : 'text/plain' },
    body,
    // Lets a send started as the page closes finish; browsers cap it at 64 KiB.
    keepalive: body.length < 60_000,
  });
  return res.ok;
}

async function send(log: PlayLog): Promise<boolean> {
  const db = await artifactDb();
  if (!db && !logUrl()) return false;
  try {
    if (db) await db.collection(DB_COLLECTION).doc(log.id).set(fitForDb(log));
    else if (!(await post(log))) return false;
    const sent = readJson<string[]>(SENT_KEY, []);
    writeJson(SENT_KEY, [...sent.filter((k) => !k.startsWith(`${log.id}@`)), sentKey(log)].slice(-50));
    return true;
  } catch {
    return false;
  }
}

/** The log with its campaign label and, for a campaign run, the Armory
 *  context from the journal (platform/journal.ts). Never read by replay. */
export function withCampaign(log: PlayLog): PlayLog {
  const tools = skipRecord(log);
  return { ...log, campaign: { ...campaignFor(log.id), ...(tools ? { tools } : {}) } };
}

/** Keep the log on the device and send it on if this build can. */
export async function storeLog(raw: PlayLog): Promise<UploadState> {
  const log = withCampaign(raw);
  writeJson(LOCAL_KEY, [...localLogs().filter((l) => l.id !== log.id), log].slice(-KEEP));
  if (!(await logChannel())) return 'local-only';
  const ok = await send(log);
  // A send that failed earlier (a phone between networks) goes again with
  // this one, not only at the next launch (playtest: a won run never
  // arrived while the next run's log did).
  if (ok) void flushUnsent();
  return ok ? 'sent' : 'failed';
}

// ---------------------------------------------------------------------------
// The journal as a record of its own, for what happens outside a run (a level
// bought, the Armory opened, a map chosen). Same style as a menu note
// (`notesOnly`, no commands) so api/playlog.ts takes it. One record a day
// (the id carries the date), overwritten as the journal grows: the journal is
// cumulative and capped, so it stays far under the 1 MB limit. It is not kept
// in the device's log list (that is for runs); a failed send goes again with
// the next change.

export const JOURNAL_DEBOUNCE_MS = 15_000;

/** The journal's record: what the player did, the last JOURNAL_KEEP entries. */
export function journalRecord(base: { build: string; device: PlayLog['device'] }, now = new Date()): PlayLog {
  const at = now.toISOString();
  return {
    v: LOG_VERSION,
    game: LOG_GAME,
    id: `v3-journal-${CAMPAIGN_LABEL}-${at.replace(/[^0-9]/g, '').slice(0, 8)}`,
    armory: {},
    build: base.build,
    startedAt: at,
    endedAt: at,
    map: MAP_ORDER[0],
    seed: 0,
    firstWave: 1,
    device: base.device,
    commands: [],
    notesOnly: true,
    campaign: { label: CAMPAIGN_LABEL, kind: 'journal', journal: journalEntries() },
  };
}

let journalTimer: ReturnType<typeof setTimeout> | null = null;

/** Send the journal record soon (debounced: a burst of level-ups goes once).
 *  `inRun` is checked when the timer fires: a run's own log carries what
 *  happened, so nothing goes while one is being played. */
export function uploadJournalSoon(make: () => { build: string; device: PlayLog['device'] }, inRun: () => boolean = () => false, ms = JOURNAL_DEBOUNCE_MS): void {
  if (journalTimer) clearTimeout(journalTimer);
  journalTimer = setTimeout(() => {
    journalTimer = null;
    if (inRun()) return;
    void logChannel().then((ch) => (ch ? send(journalRecord(make())) : false));
  }, ms);
}

/** Tests: drop a pending journal send. */
export function _resetJournalUploadForTests(): void {
  if (journalTimer) clearTimeout(journalTimer);
  journalTimer = null;
}

/** On start-up, retry any kept log that never made it to Claude. */
export async function flushUnsent(): Promise<number> {
  if (!(await logChannel())) return 0;
  const sent = new Set(readJson<string[]>(SENT_KEY, []));
  let n = 0;
  for (const log of localLogs()) if (!sent.has(sentKey(log)) && (await send(log))) n++;
  return n;
}

export function downloadLog(log: PlayLog): void {
  download(`straitwatch-${log.map}-${log.id}.json`, log);
}

/** A run's Map & Convoy Lab telemetry (sim/telemetry.ts), as a file beside
 *  its log. It is never uploaded: a log replays to it. */
export function downloadTelemetry(sc: TelemetrySidecar): void {
  download(`straitwatch-${sc.header.map}-${sc.header.runId}.telemetry.json`, sc);
}

function download(name: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
