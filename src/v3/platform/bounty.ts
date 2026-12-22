// Playtest bounty runs on the web beta (docs/BOUNTY.md): an optional X handle
// (kept on this device), an optional bounty tag from the game link
// (?bounty=POIDH1599), and for each run a run id the server issues at the
// start and, for a run played with a handle, a claim code it makes at the
// end (deploy/web-beta/api/run/*). A run played before the handle was added
// (with play data shared) is logged for this device and attached to the
// handle when it is added (/api/run/claim), so it still counts. The game never makes a code itself: if the end
// can't reach the server, the end screen says so and offers a retry.
// Only the web beta uses this (BETA_SHARE): never the app or CrazyGames.

import { normalizeBounty, normalizeHandle } from '../../../deploy/web-beta/api/_bounty';
import type { Game } from '../sim/game';
import { deviceFlags, installId, shareOn } from './betaShare';
import { kv } from './store';

export const RUN_START = '/api/run/start';
export const RUN_END = '/api/run/end';
export const RUN_CLAIM = '/api/run/claim';
/** The developer's X handle, on the end screen so players can find him. */
export const DEV_HANDLE = 'CalvinBuilding';

const HANDLE_KEY = 'straitwatch.v3.bounty.handle';
const TAG_KEY = 'straitwatch.v3.bounty.tag';
const RUNS_KEY = 'straitwatch.v3.bounty.runs';
const STANDING_KEY = 'straitwatch.v3.bounty.standing';
/** The first run's question, "Playing for the bounty?", was answered. */
const ASKED_KEY = 'straitwatch.v3.bounty.asked';
export const RUN_STANDING = '/api/run/standing';
/** A bounty tag from a link is kept this long (a bounty runs a week or two). */
const TAG_DAYS = 30;
/** Bounty runs remembered on this device (a run can be continued later). */
const RUNS_KEPT = 12;

export { normalizeHandle };

function read(key: string): string | null {
  try {
    return kv.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null): void {
  try {
    if (value === null) kv.removeItem(key);
    else kv.setItem(key, value);
  } catch {
    // storage refused (private mode): this session only
  }
}

let sessionHandle: string | null = null;

/** The X handle runs are played under, or null. */
export function bountyHandle(): string | null {
  return normalizeHandle(read(HANDLE_KEY) ?? sessionHandle ?? '') ?? null;
}

/** Keep a handle as typed ("@Cal_Van" is kept as "cal_van"); null clears
 *  it. Returns what was kept, or false if it can't be a handle. */
export function setBountyHandle(raw: string | null): string | null | false {
  if (raw === null || !raw.trim()) {
    sessionHandle = null;
    write(HANDLE_KEY, null);
    return null;
  }
  const h = normalizeHandle(raw);
  if (!h) return false;
  sessionHandle = h;
  write(HANDLE_KEY, h);
  return h;
}

/** Was the first run's "Playing for the bounty?" answered on this device? */
export function bountyAsked(): boolean {
  return read(ASKED_KEY) !== null;
}

export function setBountyAsked(answer: 'yes' | 'no'): void {
  write(ASKED_KEY, answer);
}

/** The bounty the game link tagged, while it is fresh. */
export function bountyTag(now = Date.now()): string | null {
  try {
    const t = JSON.parse(read(TAG_KEY) ?? 'null') as { id: string; at: number } | null;
    if (!t || now - t.at > TAG_DAYS * 86_400_000) return null;
    return normalizeBounty(t.id);
  } catch {
    return null;
  }
}

export function clearBountyTag(): void {
  write(TAG_KEY, null);
}

/** Launch: `?bounty=POIDH1599` tags this device's runs with that bounty.
 *  The address loses the parameter, as with ?owner=1. Returns the tag when
 *  the link carried one. */
export function applyBountyParam(loc: Location = location, hist: History = history): string | null {
  let url: URL;
  try {
    url = new URL(loc.href);
  } catch {
    return null;
  }
  const raw = url.searchParams.get('bounty');
  if (raw === null) return null;
  const id = normalizeBounty(raw);
  if (id) write(TAG_KEY, JSON.stringify({ id, at: Date.now() }));
  url.searchParams.delete('bounty');
  try {
    hist.replaceState(hist.state, '', url.pathname + url.search + url.hash);
  } catch {
    // the tag is kept either way
  }
  return id;
}

export interface BountyRun {
  /** Null: played before the device had a handle (attached by a claim). */
  handle: string | null;
  bounty: string | null;
  /** The server's id, once the start went through. */
  runId?: string;
  /** This device's clock at the start, for the run's length. */
  at: number;
  code?: string;
  score?: number;
  wave?: number;
  /** The handle's bounty score after this run (the server's). */
  bountyScore?: number;
  /** That score's code: the one a player posts, once, when done. */
  scoreCode?: string;
}

function runs(): Record<string, BountyRun> {
  try {
    const r = JSON.parse(read(RUNS_KEY) ?? '{}') as Record<string, BountyRun>;
    return r && typeof r === 'object' ? r : {};
  } catch {
    return {};
  }
}
function keepRun(logId: string, run: BountyRun): void {
  const all = { ...runs(), [logId]: run };
  const keys = Object.keys(all).sort((a, b) => all[a].at - all[b].at);
  for (const k of keys.slice(0, Math.max(0, keys.length - RUNS_KEPT))) delete all[k];
  write(RUNS_KEY, JSON.stringify(all));
}

/** The bounty run for a play log, if it was played with a handle. */
export function bountyRun(logId: string): BountyRun | null {
  return runs()[logId] ?? null;
}

/** A player's bounty score and its parts, as the server worked it out. */
export interface PlayerStanding {
  score: number;
  /** Waves cleared, counted once per map (older servers: missing). */
  waves?: number;
  mapsCleared: number;
  bosses: number;
  cards: number;
  points: number;
  maps: { map: string; best: number; waves?: number; cleared: boolean; boss: boolean }[];
  runs: number;
  /** The bounty score code (XXXX-XXXX) the player posts when done. */
  code?: string;
}

function isStanding(x: unknown): x is PlayerStanding {
  const s = x as PlayerStanding;
  return !!s && typeof s === 'object' && typeof s.score === 'number' && typeof s.mapsCleared === 'number' && typeof s.bosses === 'number' && typeof s.cards === 'number' && typeof s.points === 'number' && Array.isArray(s.maps);
}

function keepStanding(handle: string, bounty: string | null, standing: PlayerStanding): void {
  write(STANDING_KEY, JSON.stringify({ handle, bounty, standing, at: Date.now() }));
}

/** The last bounty score this device saw for the current handle and bounty. */
export function lastStanding(): PlayerStanding | null {
  try {
    const k = JSON.parse(read(STANDING_KEY) ?? 'null') as { handle: string; bounty: string | null; standing: unknown } | null;
    if (!k || k.handle !== bountyHandle() || k.bounty !== bountyTag() || !isStanding(k.standing)) return null;
    return k.standing;
  } catch {
    return null;
  }
}

/** Ask the server for the current handle's bounty score now (it counts runs
 *  from any device). Null if there's no handle or the server can't say. */
export async function fetchStanding(): Promise<PlayerStanding | null> {
  const handle = bountyHandle();
  if (!handle) return null;
  const bounty = bountyTag();
  try {
    const res = await fetch(`${RUN_STANDING}?handle=${encodeURIComponent(handle)}${bounty ? `&bounty=${encodeURIComponent(bounty)}` : ''}`, { credentials: 'same-origin' });
    if (!res.ok) return null;
    const data = (await res.json()) as { standing?: unknown };
    if (!isStanding(data.standing)) return null;
    keepStanding(handle, bounty, data.standing);
    return data.standing;
  } catch {
    return null;
  }
}

const starting = new Map<string, Promise<void>>();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function postJson(path: string, body: unknown): Promise<{ status: number; data: Record<string, unknown> } | null> {
  try {
    const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' });
    let data: Record<string, unknown> = {};
    try {
      data = (await res.json()) as Record<string, unknown>;
    } catch {
      // not JSON: the status says enough
    }
    return { status: res.status, data };
  } catch {
    return null;
  }
}

/** A run begins: ask the server for the run's id (a few tries; the server's
 *  clock starts the run, so it can't wait for the end). With no handle yet
 *  the run is logged for this device only if play data is shared, so it can
 *  count once a handle is added. */
export function startBountyRun(logId: string, map: string): void {
  const handle = bountyHandle();
  if ((!handle && !shareOn()) || bountyRun(logId)) return;
  const run: BountyRun = { handle, bounty: bountyTag(), at: Date.now() };
  keepRun(logId, run);
  // The score as the run starts, for the "wave cleared" line's sums.
  if (handle) void fetchStanding();
  const body = { ...(handle ? { handle } : {}), ...(run.bounty ? { bountyId: run.bounty } : {}), install: installId(), map, build: __BUILD__, ...deviceFlags() };
  const go = (async () => {
    for (const delay of [0, 3_000, 10_000, 30_000]) {
      if (delay) await wait(delay);
      const r = await postJson(RUN_START, body);
      if (r && r.status === 200 && typeof r.data.runId === 'string') {
        keepRun(logId, { ...run, runId: r.data.runId });
        return;
      }
      // A refused body won't get better by sending it again.
      if (r && r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429) return;
    }
  })();
  starting.set(logId, go);
  void go.finally(() => starting.delete(logId));
}

/** What the run earned toward the bounty score that the game knows at its
 *  end: the Armory cards it unlocked and whether the boss rounds fell. */
export interface RunEarned {
  cards: string[];
  boss: boolean;
}

/** The small digest of the run the server checks the score against. */
export function runDigest(g: Game, logId: string, earned: RunEarned = { cards: [], boss: false }): Record<string, unknown> {
  const sum = (o: Record<string, number> | Partial<Record<string, number>>) => Object.values(o).reduce<number>((a, b) => a + (b ?? 0), 0);
  let killsBefore = 0;
  const waves = g.history.map((h) => {
    const k = sum(h.kills);
    const out = { w: h.wave, t: Math.round(h.t * 10) / 10, s: h.score, k: Math.max(0, k - killsBefore) };
    killsBefore = k;
    return out;
  });
  return {
    wavesCleared: g.history.filter((h) => h.outcome === 'cleared').length,
    delivered: g.delivered,
    lost: g.lost,
    kills: sum(g.kills),
    damage: Math.round((sum(g.carrierDamageBy) + sum(g.shipDamageBy)) * 10) / 10,
    simSeconds: Math.round(g.t * 10) / 10,
    events: g.eventLog.length,
    weapons: Object.entries(g.dealtBy)
      .filter(([, v]) => (v ?? 0) > 0)
      .map(([k]) => k)
      .slice(0, 40),
    endless: g.endless,
    waves: waves.slice(-400),
    // The run's play log, if play data is shared (the owner can look it up).
    ...(shareOn() ? { playLog: logId } : {}),
    // For the bounty score (docs/BOUNTY.md).
    ...(g.cleared ? { cleared: true } : {}),
    ...(earned.boss ? { boss: true } : {}),
    ...(earned.cards.length ? { cards: earned.cards.slice(0, 3) } : {}),
  };
}

export type ClaimResult = { ok: true; code: string; run: BountyRun & { handle: string } } | { ok: false; retry: boolean; message: string };

/** Ends in flight, per run: the next waits for the one before, so a run's
 *  progress banked between waves never races its real end. */
const banking = new Map<string, Promise<unknown>>();

/** A run ends: the server's claim code, or why there is none. Null for a
 *  run with no handle (logged quietly, to count if a handle is added).
 *  'quit' also banks a run's progress so far (between waves, or when it is
 *  left): the server takes a later end of the same run further on. */
export function endBountyRun(logId: string, g: Game, result: 'won' | 'lost' | 'quit', earned?: RunEarned): Promise<ClaimResult | null> {
  const before = banking.get(logId) ?? Promise.resolve();
  const next = before.catch(() => undefined).then(() => endBountyRunNow(logId, g, result, earned));
  banking.set(logId, next);
  void next.finally(() => {
    if (banking.get(logId) === next) banking.delete(logId);
  });
  return next;
}

async function endBountyRunNow(logId: string, g: Game, result: 'won' | 'lost' | 'quit', earned?: RunEarned): Promise<ClaimResult | null> {
  if (!bountyRun(logId)) return null;
  await starting.get(logId);
  const run = bountyRun(logId)!;
  const handle = run.handle;
  if (!run.runId) return handle ? { ok: false, retry: false, message: "This run wasn't logged for the bounty: the game was offline when it started." } : null;
  if (handle && run.code && run.score === g.score && run.wave === g.wave) return { ok: true, code: run.code, run: { ...run, handle } };
  const r = await postJson(RUN_END, { runId: run.runId, score: g.score, wave: g.wave, durationMs: Math.max(0, Date.now() - run.at), result, summary: runDigest(g, logId, earned) });
  if (r && r.status === 200 && typeof r.data.code === 'string' && handle) {
    const kept = { ...run, handle, code: r.data.code, score: g.score, wave: g.wave, ...(typeof r.data.bountyScore === 'number' ? { bountyScore: r.data.bountyScore } : {}), ...(typeof r.data.scoreCode === 'string' ? { scoreCode: r.data.scoreCode } : {}) };
    keepRun(logId, kept);
    if (isStanding(r.data.standing)) keepStanding(handle, run.bounty, r.data.standing);
    return { ok: true, code: r.data.code, run: kept };
  }
  // No handle: the run is kept for a later claim, and there's nothing to show.
  if (!handle) return null;
  if (r && r.status === 503 && r.data.error === 'not set up') return { ok: false, retry: true, message: "Bounty logging isn't switched on yet." };
  if (!r || r.status >= 500 || r.status === 408 || r.status === 429) return { ok: false, retry: true, message: "Couldn't reach the server to log this run." };
  if (r.status === 409 && run.code) return { ok: true, code: run.code, run: { ...run, handle } };
  return { ok: false, retry: false, message: "The server didn't accept this run for the bounty." };
}

/** A handle was added: attach this device's handle-less runs to it on the
 *  server (they then count toward its bounty score), and here. Returns how
 *  many the server attached, or null if it couldn't be reached. */
export async function claimRuns(): Promise<number | null> {
  const handle = bountyHandle();
  if (!handle) return null;
  const r = await postJson(RUN_CLAIM, { install: installId(), handle });
  if (!r || r.status !== 200 || typeof r.data.claimed !== 'number') return null;
  const all = runs();
  let changed = false;
  for (const k of Object.keys(all)) {
    if (all[k].handle === null) {
      all[k] = { ...all[k], handle };
      changed = true;
    }
  }
  if (changed) write(RUNS_KEY, JSON.stringify(all));
  return r.data.claimed;
}
