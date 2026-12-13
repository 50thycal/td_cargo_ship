// The web build's player report (GET /api/beta-log?report=1 for a page,
// ?summary=1 for JSON): what players did, from the records the game sent
// (deploy/web-beta/api/_schema.ts). Pure functions, no Vercel imports, so
// tests can load it (tests/webBetaReport.test.ts). The leading underscore
// keeps Vercel from serving this file as a function.

import type { ErrorRecord, FeedbackRecord, RunRecord, SessionRecord } from './_schema.js';

/** A run as stored (the endpoint adds receivedAt). */
type StoredRun = RunRecord & { receivedAt?: string };

interface RunSummary {
  wave?: number;
  cleared?: boolean;
  seconds?: number;
  score?: number;
  drafts?: { wave: number; offered: string[]; picked?: string }[];
}

export interface MapStats {
  map: string;
  runs: number;
  players: number;
  won: number;
  lost: number;
  quit: number;
  /** No end yet: still going, or the tab closed before the run sealed. */
  open: number;
  medianWave: number;
  bestWave: number;
  medianMinutes: number;
}

export interface Report {
  generatedAt: string;
  /** Distinct devices seen in any record. */
  players: number;
  /** Devices with a visit record whose first visit was in the data. */
  newPlayers: number;
  /** Devices seen on two or more days. */
  returningPlayers: number;
  visits: number;
  /** Devices that visited but never started a run. */
  visitedNoRun: number;
  runs: number;
  runsTruncated: boolean;
  minutesPlayed: number;
  maps: MapStats[];
  /** Furthest wave reached on a player's first run: how far a new player gets. */
  firstRunWaves: { wave: number; players: number }[];
  cards: { card: string; offered: number; picked: number }[];
  devices: { device: string; players: number }[];
  daily: { day: string; players: number; runs: number }[];
  errors: { message: string; count: number; players: number; lastAt: string; where: string; build: string }[];
  feedback: { at: string; text: string; map?: string; wave?: number; where: string }[];
}

const median = (xs: number[]): number => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const round1 = (x: number): number => Math.round(x * 10) / 10;

function runSummary(r: StoredRun): RunSummary {
  const s = (r.log as Record<string, unknown>).summary;
  return s && typeof s === 'object' ? (s as RunSummary) : {};
}

function runEnd(r: StoredRun): 'won' | 'lost' | 'quit' | 'open' {
  const end = (r.log as Record<string, unknown>).end;
  return end === 'won' || end === 'lost' || end === 'quit' ? end : 'open';
}

function runStart(r: StoredRun): string {
  const at = (r.log as Record<string, unknown>).startedAt;
  return typeof at === 'string' ? at : (r.receivedAt ?? '');
}

/** Everything the report says, from the stored records. */
export function buildReport(
  input: { runs: StoredRun[]; sessions: SessionRecord[]; errors: ErrorRecord[]; feedback: FeedbackRecord[]; runsTruncated?: boolean },
  now = new Date(),
): Report {
  // Keep each list to its own kind, so a stray record can't break the page.
  const runs = input.runs.filter((r) => r?.kind === 'run' && r.log && typeof r.log === 'object');
  const sessions = input.sessions.filter((r) => r?.kind === 'session');
  const errors = input.errors.filter((r) => r?.kind === 'error');
  const feedback = input.feedback.filter((r) => r?.kind === 'feedback');
  const all = new Set<string>([...runs, ...sessions, ...errors, ...feedback].map((r) => r.install));
  const withRun = new Set(runs.map((r) => r.install));
  const visitors = new Set(sessions.map((s) => s.install));
  const days = new Map<string, Set<string>>();
  for (const s of sessions) {
    const set = days.get(s.install) ?? new Set<string>();
    set.add(s.day);
    days.set(s.install, set);
  }
  for (const r of runs) {
    const set = days.get(r.install) ?? new Set<string>();
    const d = runStart(r).slice(0, 10);
    if (d) set.add(d);
    days.set(r.install, set);
  }

  // Per map.
  const byMap = new Map<string, StoredRun[]>();
  for (const r of runs) byMap.set(r.log.map, [...(byMap.get(r.log.map) ?? []), r]);
  const maps: MapStats[] = [...byMap.entries()].map(([map, rs]) => {
    const waves = rs.map((r) => runSummary(r).wave ?? 0);
    const mins = rs.map((r) => (runSummary(r).seconds ?? 0) / 60);
    const ends = rs.map(runEnd);
    return {
      map,
      runs: rs.length,
      players: new Set(rs.map((r) => r.install)).size,
      won: ends.filter((e) => e === 'won').length,
      lost: ends.filter((e) => e === 'lost').length,
      quit: ends.filter((e) => e === 'quit').length,
      open: ends.filter((e) => e === 'open').length,
      medianWave: median(waves),
      bestWave: Math.max(0, ...waves),
      medianMinutes: round1(median(mins)),
    };
  });
  maps.sort((a, b) => b.runs - a.runs);

  // A player's first run: how far a newcomer gets.
  const firsts = new Map<string, StoredRun>();
  for (const r of runs) {
    const f = firsts.get(r.install);
    if (!f || runStart(r) < runStart(f)) firsts.set(r.install, r);
  }
  const fw = new Map<number, number>();
  for (const r of firsts.values()) {
    const w = runSummary(r).wave ?? 0;
    fw.set(w, (fw.get(w) ?? 0) + 1);
  }

  // Cards: how often each was offered in a draft and picked.
  const cards = new Map<string, { offered: number; picked: number }>();
  for (const r of runs)
    for (const d of runSummary(r).drafts ?? []) {
      for (const c of d.offered ?? []) {
        const e = cards.get(c) ?? { offered: 0, picked: 0 };
        e.offered++;
        cards.set(c, e);
      }
      if (d.picked) {
        const e = cards.get(d.picked) ?? { offered: 0, picked: 0 };
        e.picked++;
        cards.set(d.picked, e);
      }
    }

  // Devices: the latest class each player was seen on.
  const device = new Map<string, string>();
  for (const s of sessions) if (s.device) device.set(s.install, `${s.device.ua}${s.device.touch ? ' touch' : ''}`);
  for (const r of runs) if (!device.has(r.install) && r.log?.device) device.set(r.install, `${r.log.device.ua}${r.log.device.touch ? ' touch' : ''}`);
  const devCount = new Map<string, number>();
  for (const d of device.values()) devCount.set(d, (devCount.get(d) ?? 0) + 1);

  // Per day.
  const daily = new Map<string, { players: Set<string>; runs: number }>();
  const dayOf = (d: string) => {
    const e = daily.get(d) ?? { players: new Set<string>(), runs: 0 };
    daily.set(d, e);
    return e;
  };
  for (const s of sessions) dayOf(s.day).players.add(s.install);
  for (const r of runs) {
    const d = runStart(r).slice(0, 10);
    if (!d) continue;
    const e = dayOf(d);
    e.players.add(r.install);
    e.runs++;
  }

  // Errors, grouped by message.
  const errs = new Map<string, { count: number; players: Set<string>; lastAt: string; where: string; build: string }>();
  for (const e of errors) {
    const g = errs.get(e.message) ?? { count: 0, players: new Set<string>(), lastAt: '', where: '', build: '' };
    g.count++;
    g.players.add(e.install);
    if (e.at > g.lastAt) {
      g.lastAt = e.at;
      g.where = [Array.isArray(e.stack) ? e.stack[0] : '', e.map, e.wave !== undefined ? `wave ${e.wave}` : ''].filter(Boolean).join(' · ');
      g.build = e.build;
    }
    errs.set(e.message, g);
  }

  return {
    generatedAt: now.toISOString(),
    players: all.size,
    newPlayers: new Set(sessions.filter((s) => s.first).map((s) => s.install)).size,
    returningPlayers: [...days.values()].filter((d) => d.size > 1).length,
    visits: sessions.length,
    visitedNoRun: [...visitors].filter((i) => !withRun.has(i)).length,
    runs: runs.length,
    runsTruncated: !!input.runsTruncated,
    minutesPlayed: round1(runs.reduce((t, r) => t + (runSummary(r).seconds ?? 0), 0) / 60),
    maps,
    firstRunWaves: [...fw.entries()].map(([wave, players]) => ({ wave, players })).sort((a, b) => a.wave - b.wave),
    cards: [...cards.entries()].map(([card, v]) => ({ card, ...v })).sort((a, b) => b.picked - a.picked || b.offered - a.offered),
    devices: [...devCount.entries()].map(([d, players]) => ({ device: d, players })).sort((a, b) => b.players - a.players),
    daily: [...daily.entries()].map(([day, v]) => ({ day, players: v.players.size, runs: v.runs })).sort((a, b) => (a.day < b.day ? 1 : -1)),
    errors: [...errs.entries()]
      .map(([message, g]) => ({ message, count: g.count, players: g.players.size, lastAt: g.lastAt, where: g.where, build: g.build }))
      .sort((a, b) => b.players - a.players || b.count - a.count),
    feedback: [...feedback]
      .sort((a, b) => (a.at < b.at ? 1 : -1))
      .slice(0, 100)
      .map((f) => ({ at: f.at, text: f.text, map: f.map, wave: f.wave, where: f.where })),
  };
}

const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

function table(head: string[], rows: (string | number)[][], empty: string): string {
  if (!rows.length) return `<p class="none">${esc(empty)}</p>`;
  return `<table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`;
}

const pct = (a: number, b: number): string => (b ? `${Math.round((100 * a) / b)}%` : '–');

/** The report as one static page (no scripts: the site's CSP allows none inline). */
export function reportHtml(r: Report): string {
  const stat = (label: string, value: string | number) => `<div class="stat"><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Straitwatch players</title>
<style>
body{font:15px/1.45 system-ui,sans-serif;margin:0;padding:20px;background:#0d1620;color:#e6edf3;max-width:1000px}
h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:28px 0 8px;color:#9fd3ff}
.sub{color:#8b98a5;font-size:13px}.stats{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}
.stat{background:#16222e;border-radius:8px;padding:10px 14px;min-width:110px}.stat b{display:block;font-size:22px}.stat span{color:#8b98a5;font-size:12px}
table{border-collapse:collapse;width:100%;font-size:13px}th,td{text-align:left;padding:5px 8px;border-bottom:1px solid #22313f;vertical-align:top}
th{color:#8b98a5;font-weight:600}.none{color:#8b98a5}.fb{white-space:pre-wrap}
</style></head><body>
<h1>Straitwatch players</h1>
<div class="sub">Generated ${esc(r.generatedAt.replace('T', ' ').slice(0, 16))} UTC · anonymous records from the public web build${r.runsTruncated ? ' · runs: newest 500 only' : ''}</div>
<div class="stats">
${stat('players', r.players)}${stat('new players', r.newPlayers)}${stat('came back another day', r.returningPlayers)}${stat('visits', r.visits)}
${stat('opened, never played', r.visitedNoRun)}${stat('runs', r.runs)}${stat('minutes played', r.minutesPlayed)}${stat('distinct errors', r.errors.length)}
</div>
<h2>By map</h2>
${table(
  ['Map', 'Runs', 'Players', 'Won', 'Lost', 'Quit', 'Unfinished', 'Median wave', 'Best wave', 'Median min'],
  r.maps.map((m) => [m.map, m.runs, m.players, m.won, m.lost, m.quit, m.open, m.medianWave, m.bestWave, m.medianMinutes]),
  'No runs yet.',
)}
<h2>How far a new player's first run gets</h2>
${table(['Furthest wave', 'Players'], r.firstRunWaves.map((w) => [w.wave, w.players]), 'No runs yet.')}
<h2>Errors</h2>
${table(['Message', 'Players', 'Times', 'Last seen', 'Where', 'Build'], r.errors.map((e) => [e.message, e.players, e.count, e.lastAt.replace('T', ' ').slice(0, 16), e.where, e.build]), 'No errors reported.')}
<h2>Feedback</h2>
${
  r.feedback.length
    ? `<table><thead><tr><th>When</th><th>Where</th><th>Feedback</th></tr></thead><tbody>${r.feedback
        .map((f) => `<tr><td>${esc(f.at.replace('T', ' ').slice(0, 16))}</td><td>${esc([f.map, f.wave !== undefined ? `wave ${f.wave}` : '', f.where].filter(Boolean).join(' · '))}</td><td class="fb">${esc(f.text)}</td></tr>`)
        .join('')}</tbody></table>`
    : '<p class="none">No feedback yet.</p>'
}
<h2>Card picks</h2>
${table(['Card', 'Offered', 'Picked', 'Pick rate'], r.cards.map((c) => [c.card, c.offered, c.picked, pct(c.picked, c.offered)]), 'No drafts yet.')}
<h2>Devices</h2>
${table(['Device', 'Players'], r.devices.map((d) => [d.device, d.players]), 'None yet.')}
<h2>By day (UTC)</h2>
${table(['Day', 'Players', 'Runs'], r.daily.map((d) => [d.day, d.players, d.runs]), 'None yet.')}
</body></html>`;
}
