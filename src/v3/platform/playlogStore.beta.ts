// The public web beta's playtest-log module (vite.config.ts swaps it in for
// playlogStore.ts in `--mode beta`): same interface, but a run's log goes,
// anonymized, to the beta's own endpoint (platform/betaShare.ts), unless the
// tester turned play logs off. Nothing goes to the playtest log store, and
// nothing is downloaded.

import type { PlayLog } from '../sim/playlog';
import { flushPending, shareOn, shareRun } from './betaShare';

export type UploadState = 'sent' | 'local-only' | 'failed';
export type Channel = 'artifact' | 'server' | null;
export const DB_COLLECTION = 'playtests';

export async function logChannel(): Promise<Channel> {
  return shareOn() ? 'server' : null;
}

export function localLogs(): PlayLog[] {
  return [];
}

export function fitForDb(log: PlayLog): PlayLog & { truncated?: boolean } {
  return log;
}

export async function storeLog(log: PlayLog): Promise<UploadState> {
  if (!shareOn()) return 'local-only';
  return (await shareRun(log)) ? 'sent' : 'failed';
}

export async function flushUnsent(): Promise<number> {
  return flushPending();
}

export function downloadLog(_log: PlayLog): void {
  // no downloads in the beta
}

export function downloadTelemetry(_sc: unknown): void {
  // the beta never records telemetry
}

export function uploadJournalSoon(_make?: unknown, _inRun?: () => boolean, _ms?: number): void {
  // the campaign journal stays in the browser
}
