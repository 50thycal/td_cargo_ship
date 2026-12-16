// Vercel Function (the web beta's project only, deploy/web-beta): anonymous
// play logs and feedback from public beta testers, in the beta's OWN private
// Blob store (connect one to the straitwatch project: BLOB_READ_WRITE_TOKEN).
// It never touches the playtest store (api/playlog.ts, project td-cargo-ship).
//   POST /api/beta-log                one record (deploy/web-beta/api/_schema.ts)
//   GET  /api/beta-log                index, newest first (?kind=runs|feedback)
//   GET  /api/beta-log?path=…         one record
//   GET  /api/beta-log?all=1&kind=…   the newest records in full (limit=N, max 50)
//   GET  /api/beta-log?report=1       the player report, as a page (_report.ts)
//   GET  /api/beta-log?summary=1      the same report as JSON
// Reads only answer on the team's own Vercel addresses: each deployment's
// URL (straitwatch-<hash>-50cals-projects.vercel.app) and the fixed one that
// follows production (straitwatch-50cals-projects.vercel.app), both behind
// Vercel Authentication, so the public site can write but not read. Nothing about the sender is stored: no IP, no
// user agent, no headers; only the record itself.

import { get, list, put } from '@vercel/blob';
import { buildReport, reportHtml } from './_report.js';
import { Limiter, parseRecord, recordPath, type ErrorRecord, type FeedbackRecord, type RunRecord, type SessionRecord } from './_schema.js';

/** The game's public addresses. A record posted anywhere else (a preview,
 *  a deployment URL, localhost) is a test and is stored marked `test`, so
 *  the report keeps it out of the player numbers (previews write to the same
 *  store as production). */
const PUBLIC_HOSTS = new Set(['straitwatch-game.vercel.app', 'straitwatch-lake.vercel.app']);
const READ_HOST_RE = /^(straitwatch(-[a-z0-9]{9})?-50cals-projects\.vercel\.app|localhost(:\d+)?)$/;
const PATH_RE = /^beta\/(runs|feedback|sessions|errors)\/[0-9a-f-]{36}\/[0-9A-Za-z-]{1,80}\.json$/;
const KINDS = ['runs', 'feedback', 'sessions', 'errors'] as const;
/** Runs the report reads, newest first (each is one store read). */
const REPORT_RUNS = 500;

// Per install id: a run log goes after each wave (about 15 a run), once
// early in wave 1, and on each trip to the background; feedback rarely. Per IP (hashed in memory only, never stored): a backstop against
// one source minting install ids.
const perInstall = new Limiter(90, 10 * 60_000);
const perInstallFeedback = new Limiter(10, 60 * 60_000);
// Errors: the game sends at most 5 a visit; a visit record goes once a day.
const perInstallError = new Limiter(20, 60 * 60_000);
const perSource = new Limiter(120, 10 * 60_000);

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });

async function sourceKey(request: Request): Promise<string> {
  const ip = request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`straitwatch-beta:${ip}`));
  return Array.from(new Uint8Array(digest).slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function POST(request: Request): Promise<Response> {
  // Same-origin only: the game posts JSON from its own page. A cross-site
  // JSON post needs a preflight, which this endpoint never answers.
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (origin && host && new URL(origin).host !== host) return json({ error: 'cross-origin' }, 403);
  if (!(request.headers.get('content-type') ?? '').startsWith('application/json')) return json({ error: 'json only' }, 415);
  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > 1024 * 1024) return json({ error: 'too large' }, 413);
  if (!perSource.allow(await sourceKey(request))) return json({ error: 'slow down' }, 429);
  const parsed = parseRecord(await request.text());
  if (!parsed.ok) {
    // The reason only (never the body): a record the game thinks it sent
    // but the store never got shows up in the function's logs.
    console.warn(`beta-log rejected: ${parsed.status} ${parsed.error}`);
    return json({ error: parsed.error }, parsed.status);
  }
  const r = parsed.record;
  const limiter = r.kind === 'feedback' ? perInstallFeedback : r.kind === 'error' ? perInstallError : perInstall;
  if (!limiter.allow(r.install)) {
    console.warn(`beta-log rate-limited: ${r.kind}`);
    return json({ error: 'slow down' }, 429);
  }
  const test = !PUBLIC_HOSTS.has((request.headers.get('x-forwarded-host') ?? host ?? '').toLowerCase());
  try {
    await put(recordPath(r), JSON.stringify({ ...r, ...(test ? { test: true } : {}), receivedAt: new Date().toISOString() }), {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: r.kind === 'run' || r.kind === 'session',
    });
  } catch (e) {
    // Most often: no Blob store connected yet. The game keeps the record.
    console.error('beta-log store failed:', e instanceof Error ? e.message : 'unknown');
    return json({ error: 'storage unavailable' }, 503);
  }
  return json({ ok: true });
}

async function listAll(prefix: string) {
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

/** Read records, a few at a time; a record that won't read is skipped. */
async function readMany<T>(paths: string[]): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < paths.length; i += 16) {
    const got = await Promise.all(paths.slice(i, i + 16).map((p) => read(p).catch(() => null)));
    for (const g of got) if (g) out.push(g as T);
  }
  return out;
}

async function makeReport() {
  // Name each prefix: KINDS is in a different order, and a positional unpack read visits as errors.
  const [runs, sessions, errors, feedback] = await Promise.all(
    (['runs', 'sessions', 'errors', 'feedback'] as const).map((k) => listAll(`beta/${k}/`)),
  );
  const [r, s, e, f] = await Promise.all([
    readMany<RunRecord>(runs.slice(0, REPORT_RUNS).map((b) => b.pathname)),
    readMany<SessionRecord>(sessions.slice(0, 2000).map((b) => b.pathname)),
    readMany<ErrorRecord>(errors.slice(0, 500).map((b) => b.pathname)),
    readMany<FeedbackRecord>(feedback.slice(0, 100).map((b) => b.pathname)),
  ]);
  return buildReport({ runs: r, sessions: s, errors: e, feedback: f, runsTruncated: runs.length > REPORT_RUNS });
}

async function read(pathname: string): Promise<unknown> {
  const r = await get(pathname, { access: 'private', useCache: false });
  return r ? JSON.parse(await new Response(r.stream).text()) : null;
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const host = request.headers.get('host') ?? url.host;
  if (!READ_HOST_RE.test(host)) return json({ error: 'read from a protected deployment URL' }, 403);
  try {
    const path = url.searchParams.get('path');
    if (path !== null) {
      if (!PATH_RE.test(path)) return json({ error: 'bad path' }, 400);
      const rec = await read(path);
      return rec ? json(rec) : json({ error: 'not found' }, 404);
    }
    if (url.searchParams.get('report') || url.searchParams.get('summary')) {
      const report = await makeReport();
      if (url.searchParams.get('summary')) return json(report);
      return new Response(reportHtml(report), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' } });
    }
    const asked = url.searchParams.get('kind');
    const kind = (KINDS as readonly string[]).includes(asked ?? '') ? asked : null;
    const blobs = await listAll(kind ? `beta/${kind}/` : 'beta/');
    if (url.searchParams.get('all')) {
      const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 20));
      return json(await Promise.all(blobs.slice(0, limit).map((b) => read(b.pathname))));
    }
    const installs = new Set(blobs.map((b) => b.pathname.split('/')[2]));
    return json({
      count: blobs.length,
      installs: installs.size,
      records: blobs.map((b) => ({ path: b.pathname, size: b.size, uploadedAt: b.uploadedAt })),
    });
  } catch (e) {
    return json({ error: 'storage unavailable', detail: e instanceof Error ? e.message : String(e) }, 503);
  }
}
