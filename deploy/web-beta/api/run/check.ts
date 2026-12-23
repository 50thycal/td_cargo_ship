// GET /api/run/check?...   the read-only claim check (docs/BOUNTY.md)
//   &code=XXXX-XXXX     a bounty score code: whether it verifies, the score
//                       it stood for, and the facts below for its handle
//   &handle=x&bounty=T  the same facts for a handle under a bounty tag
//   &board=T            that bounty's board (&all=1: owner and test too)
// For each handle: its standing now, every run (open ones too) with flags,
// waves, time and score, the devices it played on with the other handles
// seen there, and the play logs those devices shared.
//
// It only reads: no score, run, code or file is written, changed or deleted.
// It answers only on a deployment's own URL, which Vercel Authentication
// guards (_check.ts), so it needs no key; the public domains get 404.

import { PREFIX, bestFirst, board, normalizeBounty, normalizeCode, normalizeHandle, publicRow, runPath, scoreCode, scorePath, standing, type RunRow, type ScoreRecord } from '../_bounty.js';
import { json, listAll, readJson, readRows } from '../_bountyStore.js';
import { checkFacts, isCheckHost, type DeviceFacts } from '../_check.js';

async function bountyRows(bounty: string | null): Promise<RunRow[]> {
  const pointers = await listAll(`${PREFIX}by/${bounty ?? '_'}/`);
  return readRows(pointers.map((p) => runPath(p.pathname.split('/').pop()!.replace(/\.json$/, ''))));
}

const stem = (pathname: string) => pathname.split('/').pop()!.replace(/\.json$/, '');

/** The devices behind a handle's rows: other handles seen on each, and
 *  the play logs each shared. */
async function devicesOf(rows: RunRow[]): Promise<DeviceFacts[]> {
  const installs = [...new Set(rows.map((r) => r.install))];
  return Promise.all(
    installs.map(async (install) => {
      const [handles, logs] = await Promise.all([listAll(`${PREFIX}devices/${install}/`), listAll(`beta/runs/${install}/`)]);
      return {
        device: install.slice(0, 8),
        runs: rows.filter((r) => r.install === install).length,
        handles: handles.map((b) => stem(b.pathname)).sort(),
        playLogs: logs.map((b) => b.pathname),
      };
    }),
  );
}

async function report(handle: string, bounty: string | null) {
  const rows = (await bountyRows(bounty)).filter((r) => r.handle === handle).sort(bestFirst);
  const stand = standing(handle, rows);
  const devices = await devicesOf(rows);
  return { facts: checkFacts(handle, bounty, rows, stand, devices), standing: stand, devices, runs: rows.map(publicRow) };
}

export async function GET(request: Request): Promise<Response> {
  if (!isCheckHost(request.headers.get('host'), request.headers.get('x-forwarded-host'))) return json({ error: 'not found' }, 404);
  const q = new URL(request.url).searchParams;
  try {
    const rawCode = q.get('code');
    if (rawCode !== null) {
      const code = normalizeCode(rawCode);
      if (!code) return json({ found: false, error: 'bad code' }, 400);
      const posted = await readJson<ScoreRecord>(scorePath(code));
      if (!posted) return json({ found: false, kind: 'score', note: 'No bounty score code like this was ever issued.' }, 404);
      const secret = process.env.BOUNTY_SECRET;
      const valid = !!secret && (await scoreCode(secret, posted.handle, posted.bounty, posted.score)) === code;
      return json({ found: true, kind: 'score', valid, posted, ...(await report(posted.handle, posted.bounty)) });
    }
    const rawBoard = q.get('board');
    if (rawBoard !== null) {
      const bounty = rawBoard.toLowerCase() === 'none' ? null : normalizeBounty(rawBoard);
      if (rawBoard.toLowerCase() !== 'none' && !bounty) return json({ error: 'bad bounty' }, 400);
      const ranked = board(await bountyRows(bounty), q.get('all') === '1');
      return json({ bounty, count: ranked.length, board: ranked });
    }
    const handle = normalizeHandle(q.get('handle'));
    if (handle) {
      const rawBounty = q.get('bounty');
      const bounty = rawBounty === null || rawBounty.toLowerCase() === 'none' ? null : normalizeBounty(rawBounty);
      if (rawBounty !== null && rawBounty.toLowerCase() !== 'none' && !bounty) return json({ error: 'bad bounty' }, 400);
      return json({ found: true, kind: 'handle', ...(await report(handle, bounty)) });
    }
    return json({ error: 'ask with code=, handle=&bounty= or board=' }, 400);
  } catch (e) {
    return json({ error: 'storage unavailable', detail: e instanceof Error ? e.message : String(e) }, 503);
  }
}
