// The bounty runs' storage (docs/BOUNTY.md): the web beta's own private
// Blob store, the one /api/beta-log writes (BLOB_READ_WRITE_TOKEN), under
// `bounty/` so the beta-log index and report never count it. The leading
// underscore keeps Vercel from serving this file as a function.

import { del, get, list, put } from '@vercel/blob';
import type { RunRow } from './_bounty.js';

export const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' },
  });

export async function readJson<T>(pathname: string): Promise<T | null> {
  const r = await get(pathname, { access: 'private', useCache: false });
  return r ? (JSON.parse(await new Response(r.stream).text()) as T) : null;
}

export async function writeJson(pathname: string, body: unknown, overwrite = true): Promise<void> {
  await put(pathname, JSON.stringify(body), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: overwrite });
}

/** Delete one blob by the URL a listing gave (missing is fine). */
export async function removeBlob(url: string): Promise<void> {
  try {
    await del(url);
  } catch {
    // already gone, or the store refused: the claim skips it next time anyway
  }
}

/** Every blob under a prefix, newest first. */
export async function listAll(prefix: string) {
  const blobs = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix, cursor });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  blobs.sort((a, b) => +new Date(b.uploadedAt) - +new Date(a.uploadedAt));
  return blobs;
}

/** The folder names right under a prefix (the bounty ids). */
export async function listFolders(prefix: string): Promise<string[]> {
  const out: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix, cursor, mode: 'folded' });
    out.push(...page.folders.map((f) => f.slice(prefix.length).replace(/\/$/, '')));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out;
}

/** Read rows, a few at a time; one that won't read is skipped. */
export async function readRows(paths: string[]): Promise<RunRow[]> {
  const out: RunRow[] = [];
  for (let i = 0; i < paths.length; i += 16) {
    const got = await Promise.all(paths.slice(i, i + 16).map((p) => readJson<RunRow>(p).catch(() => null)));
    for (const g of got) if (g) out.push(g);
  }
  return out;
}

/** The same-origin, JSON-only, size-capped gate both POST endpoints share.
 *  Null when the request may go on. */
export function gate(request: Request, maxBytes: number): Response | null {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (origin && host && new URL(origin).host !== host) return json({ error: 'cross-origin' }, 403);
  if (!(request.headers.get('content-type') ?? '').startsWith('application/json')) return json({ error: 'json only' }, 415);
  if (Number(request.headers.get('content-length') ?? 0) > maxBytes) return json({ error: 'too large' }, 413);
  return null;
}

/** The request's address, hashed in memory for rate limits (never stored). */
export async function sourceKey(request: Request): Promise<string> {
  const ip = request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`straitwatch-bounty:${ip}`));
  return Array.from(new Uint8Array(digest).slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The host the request came in on (Vercel's forwarded host first). */
export const hostOf = (request: Request): string => (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '').toLowerCase();
