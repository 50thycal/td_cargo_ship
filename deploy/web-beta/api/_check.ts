// The read-only claim check's pure parts (/api/run/check, docs/BOUNTY.md):
// which hosts may answer, and the facts a claim check turns on. Nothing here
// writes, scores or changes a run. The leading underscore keeps Vercel from
// serving this file as a function.

import type { Flag, RunRow, Standing } from './_bounty.js';

/** The check answers only on a deployment's own URL
 *  (straitwatch-<id>-50cals-projects.vercel.app). Vercel Authentication
 *  (the project's Standard Protection) guards those URLs, so only someone
 *  signed in to the Vercel team gets through: no key to keep or leak. The
 *  game's public domains (straitwatch-game.vercel.app and the rest) and the
 *  branch aliases never answer. */
export const CHECK_HOST_RE = /^straitwatch-[a-z0-9]{9}-50cals-projects\.vercel\.app$/;

/** Both the host and Vercel's forwarded host (when sent) must be a
 *  deployment URL. */
export function isCheckHost(host: string | null, forwarded: string | null): boolean {
  const h = (host ?? '').toLowerCase();
  if (!CHECK_HOST_RE.test(h)) return false;
  if (forwarded !== null && forwarded.toLowerCase() !== h) return false;
  return true;
}

/** One device (install id) that played under the handle. */
export interface DeviceFacts {
  device: string;
  runs: number;
  /** Every handle the server saw on this device, this one included. */
  handles: string[];
  /** Play logs this device shared (beta/runs/<install>/…), newest first. */
  playLogs: string[];
}

export interface CheckFacts {
  handle: string;
  bounty: string | null;
  scoreNow: number;
  mapsCleared: number;
  runs: number;
  runsEnded: number;
  runsOpen: number;
  flaggedRuns: number;
  flags: Partial<Record<Flag, number>>;
  ownerOrTestRuns: number;
  devices: number;
  otherHandles: string[];
  playLogsShared: number;
  firstRun: string | null;
  lastRun: string | null;
}

/** The facts a claim check turns on, from the handle's rows and devices. */
export function checkFacts(handle: string, bounty: string | null, rows: RunRow[], stand: Standing, devices: DeviceFacts[]): CheckFacts {
  const flags: Partial<Record<Flag, number>> = {};
  for (const r of rows) for (const f of r.flags ?? []) flags[f] = (flags[f] ?? 0) + 1;
  const times = rows.map((r) => r.startedAt).sort();
  const others = new Set(devices.flatMap((d) => d.handles).filter((h) => h !== handle));
  return {
    handle,
    bounty,
    scoreNow: stand.score,
    mapsCleared: stand.mapsCleared,
    runs: rows.length,
    runsEnded: rows.filter((r) => r.endedAt).length,
    runsOpen: rows.filter((r) => !r.endedAt).length,
    flaggedRuns: rows.filter((r) => r.flags?.length).length,
    flags,
    ownerOrTestRuns: rows.filter((r) => r.owner || r.test).length,
    devices: devices.length,
    otherHandles: [...others].sort(),
    playLogsShared: devices.reduce((n, d) => n + d.playLogs.length, 0),
    firstRun: times[0] ?? null,
    lastRun: times[times.length - 1] ?? null,
  };
}
