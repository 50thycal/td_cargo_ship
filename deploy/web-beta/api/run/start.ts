// POST /api/run/start   { handle?, bountyId?, install, map, build, owner?, test? }
//                    -> { runId, startedAt }
// A bounty run begins (docs/BOUNTY.md): the server issues the run's id and
// takes its own time as the start. Nothing about the sender is stored but
// what the body carries (the X handle the player typed, the beta's random
// install id); the address only feeds an in-memory rate limit. A run with
// no handle yet is filed under its install id, and counts once the device
// adds a handle (POST /api/run/claim).

import { PUBLIC_HOSTS, MAX_BODY, anonPath, devicePath, handlePath, listPath, newRunId, parseStart, runPath, type RunRow } from '../_bounty.js';
import { gate, hostOf, json, sourceKey, writeJson } from '../_bountyStore.js';
import { Limiter } from '../_schema.js';

const perSource = new Limiter(60, 10 * 60_000);
const perInstall = new Limiter(30, 10 * 60_000);

export async function POST(request: Request): Promise<Response> {
  const shut = gate(request, MAX_BODY);
  if (shut) return shut;
  if (!perSource.allow(await sourceKey(request))) return json({ error: 'slow down' }, 429);
  const parsed = parseStart(await request.text());
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
  const b = parsed.value;
  if (!perInstall.allow(b.install)) return json({ error: 'slow down' }, 429);
  const test = b.test || !PUBLIC_HOSTS.has(hostOf(request));
  const runId = newRunId();
  const startedAt = new Date().toISOString();
  const row: RunRow = { runId, handle: b.handle, bountyId: b.bountyId, install: b.install, map: b.map, build: b.build, startedAt, ...(b.owner ? { owner: true } : {}), ...(test ? { test: true } : {}) };
  try {
    await writeJson(runPath(runId), row, false);
    await Promise.all([
      writeJson(listPath(b.bountyId, runId), { runId }, false),
      ...(b.handle
        ? [writeJson(handlePath(b.handle, startedAt, runId), { runId }, false), writeJson(devicePath(b.install, b.handle), { at: startedAt })]
        : [writeJson(anonPath(b.install, runId), { runId }, false)]),
    ]);
  } catch (e) {
    console.error('run/start store failed:', e instanceof Error ? e.message : 'unknown');
    return json({ error: 'storage unavailable' }, 503);
  }
  return json({ runId, startedAt });
}
