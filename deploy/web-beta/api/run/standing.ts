// GET /api/run/standing?handle=cal_van&bounty=POIDH1599  -> { standing }
// A player's own bounty score and how it breaks down (docs/BOUNTY.md), for
// the game's Bounty sheet. Public on purpose: the handle is the player's own
// public X handle, and the score is what they post anyway. Only the score's
// parts are returned: no run ids, codes, flags, devices or times.

import { BOUNTY_MAPS, normalizeBounty, normalizeHandle, runPath, standing, PREFIX } from '../_bounty.js';
import { json, listAll, readRows, sourceKey } from '../_bountyStore.js';
import { Limiter } from '../_schema.js';

const perSource = new Limiter(30, 10 * 60_000);

export async function GET(request: Request): Promise<Response> {
  if (!perSource.allow(await sourceKey(request))) return json({ error: 'slow down' }, 429);
  const q = new URL(request.url).searchParams;
  const handle = normalizeHandle(q.get('handle'));
  if (!handle) return json({ error: 'bad handle' }, 400);
  const raw = q.get('bounty');
  const bounty = raw === null || raw === '' ? null : normalizeBounty(raw);
  if (raw && !bounty) return json({ error: 'bad bounty' }, 400);
  try {
    const markers = await listAll(`${PREFIX}handles/${handle}/`);
    const ids = markers.map((b) => /([0-9a-f]{32})\.json$/.exec(b.pathname)?.[1]).filter((id): id is string => !!id).slice(0, 300);
    const rows = (await readRows(ids.map(runPath))).filter((r) => r.bountyId === bounty);
    const s = standing(handle, rows);
    return json({ standing: { score: s.score, mapsCleared: s.mapsCleared, bosses: s.bosses, cards: s.cards, points: s.points, maps: s.maps, runs: s.runs, of: BOUNTY_MAPS.length } });
  } catch (e) {
    return json({ error: 'storage unavailable', detail: e instanceof Error ? e.message : String(e) }, 503);
  }
}
