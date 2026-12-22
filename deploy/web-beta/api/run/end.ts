// POST /api/run/end   { runId, score, wave, durationMs, result, summary }
//                  -> { code: "XXXX-XXXX", bountyScore, scoreCode, standing }
//                     (a run with no handle yet: { code: null }, kept for a
//                     later claim: POST /api/run/claim)
// A bounty run ends (docs/BOUNTY.md). Refused: a run id the server didn't
// issue (404), a run already ended (409), a run ended faster than anyone
// can play its waves (422). Otherwise the claim code is made from the run
// with BOUNTY_SECRET (never in the game's bundle), and the run is stored
// with the sanity flags the owner sees on the verify page (the player
// never does), and the handle's bounty score so far (docs/BOUNTY.md).

import { MAX_BODY, canEnd, claimCode, codePath, endedRow, listPath, parseEnd, refuseEnd, runPath, sanityFlags, scoreClaim, scorePath, showCode, standing, PREFIX, type RunRow } from '../_bounty.js';
import { gate, json, listAll, readJson, readRows, sourceKey, writeJson } from '../_bountyStore.js';
import { Limiter } from '../_schema.js';

const perSource = new Limiter(60, 10 * 60_000);
/** Ends in flight on this instance: two at once for one run get one code. */
const ending = new Set<string>();

export async function POST(request: Request): Promise<Response> {
  const shut = gate(request, MAX_BODY);
  if (shut) return shut;
  const secret = process.env.BOUNTY_SECRET;
  if (!secret || secret.length < 16) {
    console.error('run/end: BOUNTY_SECRET is not set');
    return json({ error: 'not set up' }, 503);
  }
  if (!perSource.allow(await sourceKey(request))) return json({ error: 'slow down' }, 429);
  const parsed = parseEnd(await request.text());
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
  const end = parsed.value;
  if (ending.has(end.runId)) return json({ error: 'run already ending' }, 409);
  ending.add(end.runId);
  try {
    const row = await readJson<RunRow>(runPath(end.runId));
    if (!row) return json({ error: 'unknown run' }, 404);
    const may = canEnd(row, end);
    if (!may.ok) return json({ error: may.error }, may.status);
    const now = Date.now();
    const elapsedMs = now - Date.parse(row.startedAt);
    const refused = refuseEnd(elapsedMs, end.summary);
    if (refused) {
      console.warn(`run/end refused: ${refused}`);
      return json({ error: refused }, 422);
    }
    const hourAgo = now - 3600_000;
    // A handle-less run counts its device's handle-less runs for many_runs.
    const [byHandle, byDevice] = await Promise.all([listAll(row.handle ? `${PREFIX}handles/${row.handle}/` : `${PREFIX}anon/${row.install}/`), listAll(`${PREFIX}devices/${row.install}/`)]);
    const flags = sanityFlags(end, {
      elapsedMs,
      handleRunsLastHour: byHandle.filter((b) => +new Date(b.uploadedAt) >= hourAgo).length,
      deviceHandles: byDevice.length,
    });
    const code = row.handle ? await claimCode(secret, row.runId, row.handle, end.score, end.wave) : null;
    const next = endedRow(row, end, code, flags, elapsedMs, now);
    await writeJson(runPath(row.runId), next);
    await Promise.all([...(code ? [writeJson(codePath(code), { runId: row.runId })] : []), writeJson(listPath(row.bountyId, row.runId), { runId: row.runId })]);
    if (!row.handle || !code) return json({ code: null });
    // The handle's bounty score, from its runs in this bounty (this one as
    // just stored: a read straight after the write may still see the old).
    const ids = byHandle.map((b) => /([0-9a-f]{32})\.json$/.exec(b.pathname)?.[1]).filter((id): id is string => !!id && id !== row.runId).slice(0, 300);
    const mine = (await readRows(ids.map(runPath))).filter((r) => r.bountyId === row.bountyId);
    const board = standing(row.handle, [...mine, next]);
    // The one code a player posts when done: their whole bounty score's.
    const claim = await scoreClaim(secret, row.bountyId, board, now);
    if (claim) await writeJson(scorePath(claim.code), claim.record);
    const sc = claim ? showCode(claim.code) : null;
    return json({ code: showCode(code), bountyScore: board.score, ...(sc ? { scoreCode: sc } : {}), standing: { score: board.score, waves: board.waves, mapsCleared: board.mapsCleared, bosses: board.bosses, cards: board.cards, points: board.points, maps: board.maps, runs: board.runs, ...(sc ? { code: sc } : {}) } });
  } catch (e) {
    console.error('run/end store failed:', e instanceof Error ? e.message : 'unknown');
    return json({ error: 'storage unavailable' }, 503);
  } finally {
    ending.delete(end.runId);
  }
}
