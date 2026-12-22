// GET /api/run/verify?key=OWNER_KEY&...   the owner's bounty desk (docs/BOUNTY.md)
//   &code=XXXX-XXXX     a bounty score code (what players post): the score
//                       it stands for and the handle's score now; or the
//                       run behind a run's claim code, and whether it verifies
//   &run=<runId>        one run by its id
//   &board=POIDH1599    that bounty's board: each handle's bounty score
//                       (maps 1-5 cleared, bosses, cards, points), best first
//   &bounty=POIDH1599   that bounty's runs, best first (&bounty=none: runs
//                       with no bounty tag); owner and test runs left out
//                       unless &all=1, runs not ended left out unless &open=1
//   (none of those)     the bounty tags seen so far
// A page in a browser (or &format=html), JSON otherwise (&format=json).
// Gated by OWNER_KEY (an env var); without it set, the desk stays shut.

import { FLAG_TEXT, PREFIX, WEIGHTS, bestFirst, board, claimCode, codePath, normalizeBounty, normalizeCode, publicRow, runPath, sameSecret, scoreCode, scorePath, showCode, standing, RUN_ID_RE, type RunRow, type ScoreRecord, type Standing } from '../_bounty.js';
import { json, listAll, listFolders, readJson, readRows, sourceKey } from '../_bountyStore.js';
import { Limiter } from '../_schema.js';

/** Wrong keys are slowed, per address (hashed in memory only). */
const misses = new Limiter(20, 10 * 60_000);

const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function page(title: string, body: string): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>:root{color-scheme:dark}body{margin:0;background:#070d12;color:#dbe7ec;font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}main{max-width:980px;margin:0 auto;padding:18px 12px 48px}h1{font-size:1.25rem;margin:0 0 4px}p{color:#9fb3bd}table{border-collapse:collapse;width:100%;font-size:14px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #1d323c;vertical-align:top}th{color:#7f939d;font-weight:600}code,.code{font-family:ui-monospace,Menlo,monospace;color:#e6f0f4}.ok{color:#6fe3a1}.bad{color:#ff8a7a}.flag{display:block;color:#ffc46b;font-size:12px}.dim{color:#7f939d}a{color:#5fd4e6}</style></head><body><main>${body}</main></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" } });
}

const time = (iso?: string) => (iso ? iso.slice(0, 16).replace('T', ' ') + ' UTC' : '');
const mins = (ms?: number) => (ms === undefined ? '' : `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s`);
const marks = (r: RunRow) => [r.owner ? 'owner' : '', r.test ? 'test' : '', r.claimedAt ? 'claimed later' : ''].filter(Boolean).join(' ');
const who = (r: RunRow) => (r.handle ? `@${esc(r.handle)}` : '<span class="dim">no handle yet</span>');

function rowHtml(r: RunRow, i?: number): string {
  const flags = (r.flags ?? []).map((f) => `<span class="flag">⚑ ${esc(FLAG_TEXT[f])}</span>`).join('');
  return `<tr>${i !== undefined ? `<td>${i + 1}</td>` : ''}<td>${who(r)}<span class="dim"> ${esc(marks(r))}</span></td><td><b>${r.score?.toLocaleString('en-US') ?? '<span class="dim">open</span>'}</b></td><td>${esc(r.wave ?? '')}</td><td>${esc(r.map)}<span class="dim"> ${esc(r.result ?? '')}</span></td><td>${esc(mins(r.durationMs))}</td><td class="code">${r.code ? esc(showCode(r.code)) : ''}</td><td>${flags || '<span class="ok">clean</span>'}</td><td class="dim">${esc(time(r.endedAt ?? r.startedAt))}</td></tr>`;
}

const standingCells = (s: Standing) =>
  `<td><b>${s.score.toLocaleString('en-US')}</b></td><td>${s.waves}/50</td><td>${s.mapsCleared}/5</td><td>${s.bosses}</td><td>${s.cards}</td><td>${s.points.toLocaleString('en-US')}</td><td class="dim">${s.maps.map((m) => `${esc(m.map)} ${m.best.toLocaleString('en-US')} w${m.waves}${m.cleared ? ' ✓' : ''}${m.boss ? ' ☠' : ''}`).join(' · ')}</td><td>${s.runs}${s.flagged ? ` <span class="flag" style="display:inline">⚑ ${s.flagged} flagged</span>` : ''}</td>`;
const FORMULA = `Bounty score = ${WEIGHTS.wave} a wave cleared (once per map) + ${WEIGHTS.mapCleared.toLocaleString('en-US')} a map cleared + ${WEIGHTS.bossBeaten.toLocaleString('en-US')} a boss beaten + ${WEIGHTS.card} a new Armory card + best score on each map ÷ ${WEIGHTS.pointsDivisor} (maps 1-5, any order).`;

/** The rows of one bounty (`null`: runs with no tag). */
async function bountyRows(bounty: string | null): Promise<RunRow[]> {
  const pointers = await listAll(`${PREFIX}by/${bounty ?? '_'}/`);
  return readRows(pointers.map((p) => runPath(p.pathname.split('/').pop()!.replace(/\.json$/, ''))));
}

const HEAD = (rank: boolean) => `<tr>${rank ? '<th>#</th>' : ''}<th>Handle</th><th>Score</th><th>Wave</th><th>Map</th><th>Time</th><th>Code</th><th>Flags</th><th>When</th></tr>`;

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const q = url.searchParams;
  const ownerKey = process.env.OWNER_KEY;
  if (!ownerKey || ownerKey.length < 12) return json({ error: 'not set up' }, 503);
  const src = await sourceKey(request);
  const key = q.get('key') ?? request.headers.get('x-owner-key') ?? '';
  if (!sameSecret(key, ownerKey)) {
    return misses.allow(src) ? json({ error: 'owner key needed' }, 401) : json({ error: 'slow down' }, 429);
  }
  const html = q.get('format') === 'html' || (q.get('format') !== 'json' && (request.headers.get('accept') ?? '').includes('text/html'));
  try {
    // One run, by its claim code or id.
    const rawCode = q.get('code');
    const runId = q.get('run');
    if (rawCode !== null || runId !== null) {
      const code = rawCode !== null ? normalizeCode(rawCode) : null;
      if (rawCode !== null && !code) return html ? page('Not a claim code', `<h1>Not a claim code</h1><p>${esc(rawCode)} isn't in the XXXX-XXXX form.</p>`) : json({ found: false, error: 'bad code' }, 400);
      if (runId !== null && !RUN_ID_RE.test(runId)) return json({ found: false, error: 'bad run id' }, 400);
      // A bounty score code (what players post) first.
      const scored = code ? await readJson<ScoreRecord>(scorePath(code)) : null;
      if (code && scored) {
        const secret = process.env.BOUNTY_SECRET;
        const valid = !!secret && (await scoreCode(secret, scored.handle, scored.bounty, scored.score)) === code;
        const now = standing(scored.handle, (await bountyRows(scored.bounty)).filter((r) => r.handle === scored.handle));
        if (!html) return json({ found: true, kind: 'score', valid, posted: scored, standing: now });
        const verdict = valid ? '<span class="ok">Valid bounty score code</span>' : '<span class="bad">Does not verify</span>';
        const since = now.score === scored.score ? 'Their score is the same now.' : `They have played on since: their score now is ${now.score.toLocaleString('en-US')}.`;
        const flagged = now.flagged ? ` <span class="flag" style="display:inline">⚑ ${now.flagged} flagged run${now.flagged === 1 ? '' : 's'}: ask for a short video before paying</span>` : '';
        const k = esc(encodeURIComponent(key));
        return page(`Score @${scored.handle}`, `<h1>${verdict}</h1><p>@${esc(scored.handle)} · bounty score <b>${scored.score.toLocaleString('en-US')}</b> · ${esc(scored.bounty ?? 'no bounty tag')} · code made ${esc(time(scored.at))}. ${esc(since)}${flagged}</p><table><tr><th>Score</th><th>Waves</th><th>Maps</th><th>Bosses</th><th>Cards</th><th>Points</th><th>Per map</th><th>Runs</th></tr><tr>${standingCells(now)}</tr></table><p><a href="?key=${k}&board=${esc(scored.bounty ?? 'none')}">Board</a> · <a href="?key=${k}&bounty=${esc(scored.bounty ?? 'none')}">runs</a></p>`);
      }
      const id = code ? (await readJson<{ runId: string }>(codePath(code)))?.runId : runId;
      const row = id ? await readJson<RunRow>(runPath(id)) : null;
      if (!row) return html ? page('No such run', `<h1 class="bad">No run has this code</h1><p>${esc(rawCode ?? runId)} matches nothing the game issued. An edited or made-up code finds nothing.</p>`) : json({ found: false }, 404);
      const secret = process.env.BOUNTY_SECRET;
      // The code made again from the stored run: a row edited in the store
      // after the fact wouldn't match.
      const remade = secret && row.handle && row.code && row.score !== undefined && row.wave !== undefined ? await claimCode(secret, row.runId, row.handle, row.score, row.wave) : null;
      const valid = !!remade && remade === row.code;
      const superseded = !!code && row.code !== code;
      const mine = row.handle ? (await bountyRows(row.bountyId)).filter((r) => r.handle === row.handle) : [];
      const stand = row.handle ? standing(row.handle, mine) : null;
      if (!html) return json({ found: true, valid, superseded, run: publicRow(row), standing: stand });
      const verdict = valid ? (superseded ? '<span class="bad">Old code: this run went on into Endless and has a newer one</span>' : '<span class="ok">Valid claim</span>') : '<span class="bad">Does not verify</span>';
      const tag = row.bountyId ? `<a href="?key=${esc(encodeURIComponent(key))}&bounty=${esc(row.bountyId)}">${esc(row.bountyId)}</a>` : 'no bounty tag';
      const w = row.summary;
      const facts = w
        ? `<p>${w.wavesCleared} waves cleared · ${w.delivered} ships through · ${w.lost} sunk · ${w.kills} shot down · ${Math.round(w.damage)} damage taken · ${Math.round(w.simSeconds)} s game time · weapons: ${esc(w.weapons.join(', ') || 'none')}${w.playLog ? ` · play log <code>${esc(w.playLog)}</code>` : ''}</p>`
        : '';
      const standHtml = stand ? `<h2 style="font-size:1rem;margin:18px 0 4px">@${esc(row.handle ?? '')}'s bounty score now</h2><table><tr><th>Score</th><th>Waves</th><th>Maps</th><th>Bosses</th><th>Cards</th><th>Points</th><th>Per map</th><th>Runs</th></tr><tr>${standingCells(stand)}</tr></table>` : '<p class="dim">No handle yet: this run counts once its device adds one.</p>';
      return page(row.handle ? `Run @${row.handle}` : 'Run (no handle yet)', `<h1>${verdict}</h1><p>${tag} · started ${esc(time(row.startedAt))} · build ${esc(row.build)}</p><table>${HEAD(false)}${rowHtml(row)}</table>${facts}${standHtml}`);
    }

    // A bounty's board: each handle's bounty score, best first.
    const rawBoard = q.get('board');
    if (rawBoard !== null) {
      const bounty = rawBoard.toLowerCase() === 'none' ? null : normalizeBounty(rawBoard);
      if (rawBoard.toLowerCase() !== 'none' && !bounty) return json({ error: 'bad bounty' }, 400);
      const all = q.get('all') === '1';
      const ranked = board(await bountyRows(bounty), all);
      if (!html) return json({ bounty, formula: FORMULA, count: ranked.length, board: ranked });
      const k = esc(encodeURIComponent(key));
      const rows = ranked.map((s, i) => `<tr><td>${i + 1}</td><td>@${esc(s.handle)}</td>${standingCells(s)}</tr>`).join('');
      const left = all ? '' : ` Owner and test runs are left out (<a href="?key=${k}&board=${esc(rawBoard)}&all=1">show them</a>).`;
      return page(`Board ${bounty ?? 'none'}`, `<h1>${esc(bounty ?? 'No bounty tag')}: bounty board</h1><p>${esc(FORMULA)}${left} Each handle's runs: <a href="?key=${k}&bounty=${esc(rawBoard)}">run list</a>. Flagged runs: ask for a short video before paying.</p><table><tr><th>#</th><th>Handle</th><th>Score</th><th>Waves</th><th>Maps</th><th>Bosses</th><th>Cards</th><th>Points</th><th>Per map (✓ cleared, ☠ boss)</th><th>Runs</th></tr>${rows}</table>`);
    }

    // A bounty's runs, best first.
    const rawBounty = q.get('bounty');
    if (rawBounty !== null) {
      const bounty = rawBounty.toLowerCase() === 'none' ? null : normalizeBounty(rawBounty);
      if (rawBounty.toLowerCase() !== 'none' && !bounty) return json({ error: 'bad bounty' }, 400);
      const all = q.get('all') === '1';
      const open = q.get('open') === '1';
      const rows = (await bountyRows(bounty))
        .filter((r) => (all || (!r.owner && !r.test)) && (open || r.endedAt))
        .sort(bestFirst);
      if (!html) return json({ bounty, count: rows.length, runs: rows.map(publicRow) });
      const left = all ? '' : ' Owner and test runs are left out (<a href="?key=' + esc(encodeURIComponent(key)) + '&bounty=' + esc(rawBounty) + '&all=1">show them</a>).';
      return page(`Bounty ${bounty ?? 'none'}`, `<h1>${esc(bounty ?? 'Runs with no bounty tag')}</h1><p>${rows.length} run${rows.length === 1 ? '' : 's'}, best first.${left} Flagged runs: ask for a short video before paying.</p><table>${HEAD(true)}${rows.map((r, i) => rowHtml(r, i)).join('')}</table>`);
    }

    // The bounty tags seen so far.
    const tags = await listFolders(`${PREFIX}by/`);
    if (!html) return json({ bounties: tags.map((t) => (t === '_' ? 'none' : t)) });
    const links = tags.map((t) => { const id = t === '_' ? 'none' : t; const k = esc(encodeURIComponent(key)); return `<li>${esc(t === '_' ? 'No bounty tag' : t)}: <a href="?key=${k}&board=${esc(id)}">board</a> · <a href="?key=${k}&bounty=${esc(id)}">runs</a></li>`; }).join('');
    return page('Bounty runs', `<h1>Bounty runs</h1><p>Look up a code with <code>&amp;code=XXXX-XXXX</code>.</p><ul>${links || '<li class="dim">No runs yet.</li>'}</ul>`);
  } catch (e) {
    return json({ error: 'storage unavailable', detail: e instanceof Error ? e.message : String(e) }, 503);
  }
}
