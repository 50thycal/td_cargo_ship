// Vercel Function (the web beta's project only, deploy/web-beta): anonymous
// play logs and feedback from public beta testers, in the beta's OWN private
// Blob store (connect one to the straitwatch project: BLOB_READ_WRITE_TOKEN).
// It never touches the playtest store (api/playlog.ts, project td-cargo-ship).
//   POST /api/beta-log                one record (deploy/web-beta/api/_schema.ts)
//   GET  /api/beta-log                index, newest first (?kind=runs|feedback)
//   GET  /api/beta-log?path=…         one record
//   GET  /api/beta-log?all=1&kind=…   the newest records in full (limit=N, max 50)
// Reads only answer on per-deployment URLs (straitwatch-<hash>-50cals-
// projects.vercel.app), which Vercel Authentication protects, so the public
// site can write but not read. Nothing about the sender is stored: no IP, no
// user agent, no headers; only the record itself.

import { get, list, put } from '@vercel/blob';
import { Limiter, parseRecord, recordPath } from './_schema.js';

const READ_HOST_RE = /^(straitwatch-[a-z0-9]{9}-50cals-projects\.vercel\.app|localhost(:\d+)?)$/;
const PATH_RE = /^beta\/(runs|feedback)\/[0-9a-f-]{36}\/[0-9A-Za-z-]{1,80}\.json$/;

// Per install id: a run log goes after each wave (about 15 a run), feedback
// rarely. Per IP (hashed in memory only, never stored): a backstop against
// one source minting install ids.
const perInstall = new Limiter(40, 10 * 60_000);
const perInstallFeedback = new Limiter(10, 60 * 60_000);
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
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
  const r = parsed.record;
  const limiter = r.kind === 'feedback' ? perInstallFeedback : perInstall;
  if (!limiter.allow(r.install)) return json({ error: 'slow down' }, 429);
  try {
    await put(recordPath(r), JSON.stringify({ ...r, receivedAt: new Date().toISOString() }), {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: r.kind === 'run',
    });
  } catch (e) {
    // Most often: no Blob store connected yet. The game keeps the record.
    console.error('beta-log store failed:', e instanceof Error ? e.message : 'unknown');
    return json({ error: 'storage unavailable' }, 503);
  }
  return json({ ok: true });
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
    const kind = url.searchParams.get('kind') === 'feedback' ? 'feedback' : url.searchParams.get('kind') === 'runs' ? 'runs' : null;
    const prefix = kind ? `beta/${kind}/` : 'beta/';
    const blobs = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor });
      blobs.push(...page.blobs);
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    blobs.sort((a, b) => +new Date(b.uploadedAt) - +new Date(a.uploadedAt));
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
