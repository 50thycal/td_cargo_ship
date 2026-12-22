// POST /api/run/claim   { install, handle }  -> { claimed }
// A device adds its X handle after playing (docs/BOUNTY.md): the runs it
// played with no handle yet, filed under its install id, are attached to
// the handle. Each is the same run, timed by the same server clock and with
// the same flags; an ended one gets a claim code made for the handle. Only
// handle-less runs are ever claimed, so a run never moves between handles,
// and the install id is a random id kept in that browser's storage only, so
// nobody else can name it. The owner's page marks these runs "claimed later".

import { MAX_BODY, MAX_CLAIM, claimCode, claimedRow, codePath, devicePath, handlePath, normalizeHandle, runPath, PREFIX, type RunRow } from '../_bounty.js';
import { gate, json, listAll, readJson, removeBlob, sourceKey, writeJson } from '../_bountyStore.js';
import { Limiter } from '../_schema.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const perSource = new Limiter(20, 10 * 60_000);
const perInstall = new Limiter(6, 10 * 60_000);

export async function POST(request: Request): Promise<Response> {
  const shut = gate(request, MAX_BODY);
  if (shut) return shut;
  const secret = process.env.BOUNTY_SECRET;
  if (!secret || secret.length < 16) return json({ error: 'not set up' }, 503);
  if (!perSource.allow(await sourceKey(request))) return json({ error: 'slow down' }, 429);
  let body: unknown;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return json({ error: 'not json' }, 400);
  }
  const x = (body ?? {}) as Record<string, unknown>;
  if (typeof x !== 'object' || Object.keys(x).some((k) => k !== 'install' && k !== 'handle')) return json({ error: 'unknown fields' }, 400);
  const handle = normalizeHandle(x.handle);
  if (!handle) return json({ error: 'bad handle' }, 400);
  if (typeof x.install !== 'string' || !UUID_RE.test(x.install)) return json({ error: 'bad install id' }, 400);
  const install = x.install;
  if (!perInstall.allow(install)) return json({ error: 'slow down' }, 429);
  try {
    const markers = (await listAll(`${PREFIX}anon/${install}/`)).slice(0, MAX_CLAIM);
    let claimed = 0;
    for (const m of markers) {
      const runId = /([0-9a-f]{32})\.json$/.exec(m.pathname)?.[1];
      if (!runId) continue;
      const row = await readJson<RunRow>(runPath(runId));
      const now = Date.now();
      const code = row?.endedAt && row.score !== undefined && row.wave !== undefined ? await claimCode(secret, runId, handle, row.score, row.wave) : null;
      const next = row ? claimedRow(row, install, handle, code, now) : null;
      if (next) {
        await writeJson(runPath(runId), next);
        await Promise.all([
          writeJson(handlePath(handle, next.startedAt, runId), { runId }),
          ...(code ? [writeJson(codePath(code), { runId })] : []),
        ]);
        claimed++;
      }
      // Claimed now or before (or gone): its marker has done its job.
      await removeBlob(m.url);
    }
    if (claimed) await writeJson(devicePath(install, handle), { at: new Date().toISOString() });
    return json({ claimed });
  } catch (e) {
    console.error('run/claim store failed:', e instanceof Error ? e.message : 'unknown');
    return json({ error: 'storage unavailable' }, 503);
  }
}
