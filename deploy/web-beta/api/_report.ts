// The web build's player report (GET /api/beta-log?report=1 for a page,
// ?summary=1 for JSON): what players did, from the records the game sent
// (deploy/web-beta/api/_schema.ts). Pure functions, no Vercel imports, so
// tests can load it (tests/webBetaReport.test.ts). The leading underscore
// keeps Vercel from serving this file as a function.

import type { ErrorRecord, FeedbackRecord, RunRecord, SessionRecord } from './_schema.js';

/** A run as stored (the endpoint adds receivedAt). */
type StoredRun = RunRecord & { receivedAt?: string };
type Stored = { install: string; owner?: boolean; test?: boolean; receivedAt?: string; device?: { ua: string; touch: boolean; dpr: number }; log?: { device?: { ua: string; touch: boolean; dpr: number } } };

/** The owner's own devices from before devices could mark themselves
 *  (Dec 16, 2026): his iPhone, in Safari on both public addresses and as a
 *  home-screen app, each with its own storage and so its own id. Anything
 *  sent from a device marked with ?owner=1 is the owner's too. */
export const OWNER_INSTALLS: ReadonlySet<string> = new Set([
  '5041e930-4d6b-482d-920e-0ee61d1020b0',
  '0e48d500-d904-4afe-a155-788a3b4007a2',
  '0eb72414-4be9-4b6c-b758-fca840cd7f7a',
  '2ad028c2-7c8d-4895-9386-ef3f8979623b',
  'a51d5532-ebad-4a1e-ac0f-a8b3168f7be5',
]);

/** Before Dec 17, 2026, test runs weren't marked: the automated browsers
 *  show as a Linux desktop with no touch at 1x. Later ones are marked by the
 *  game (an automated browser) or the endpoint (any address but the public
 *  ones), so a real Linux player isn't taken for a test. */
const UNMARKED_BEFORE = '2026-12-17T00:00:00Z';

/** Who sent a record's device: a player, the owner, or a test. */
export function classifyInstalls(records: Stored[]): Map<string, 'player' | 'owner' | 'test'> {
  const out = new Map<string, 'player' | 'owner' | 'test'>();
  const flags = new Map<string, { owner: boolean; test: boolean; legacyBot: boolean }>();
  for (const r of records) {
    const f = flags.get(r.install) ?? { owner: false, test: false, legacyBot: false };
    if (r.owner) f.owner = true;
    if (r.test) f.test = true;
    const d = r.device ?? r.log?.device;
    if (d && d.ua === 'linux' && !d.touch && d.dpr === 1 && (r.receivedAt ?? '') < UNMARKED_BEFORE) f.legacyBot = true;
    flags.set(r.install, f);
  }
  for (const [install, f] of flags) out.set(install, f.test ? 'test' : f.owner || OWNER_INSTALLS.has(install) ? 'owner' : f.legacyBot ? 'test' : 'player');
  return out;
}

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

export interface OwnerPlay {
  devices: number;
  runs: number;
  minutesPlayed: number;
  lastPlayed: string;
  maps: MapStats[];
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
  /** The owner's own play (his marked devices), apart from the players'. */
  owner: OwnerPlay;
  /** Test devices and runs left out of everything. */
  tests: { devices: number; runs: number };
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

/** How a run ended. 'open': unfinished, the player left mid-run (the app
 *  went to the background or the tab closed, and it was never continued to
 *  an end) or the last record came before its end. */
function runEnd(r: StoredRun): 'won' | 'lost' | 'quit' | 'open' {
  const log = r.log as Record<string, unknown>;
  if (log.left === true) return 'open';
  const end = log.end;
  return end === 'won' || end === 'lost' || end === 'quit' ? end : 'open';
}

function runStart(r: StoredRun): string {
  const at = (r.log as Record<string, unknown>).startedAt;
  return typeof at === 'string' ? at : (r.receivedAt ?? '');
}

type Input = { runs: StoredRun[]; sessions: SessionRecord[]; errors: ErrorRecord[]; feedback: FeedbackRecord[]; runsTruncated?: boolean };

/** Everything the report says, from the stored records. The headline is
 *  players only: the owner's own play has its own section, and test devices
 *  are left out (counted once at the foot). Errors and feedback keep the
 *  owner's (they are as useful from him), not the tests'. */
export function buildReport(input: Input, now = new Date()): Report {
  // Keep each list to its own kind, so a stray record can't break the page.
  const runs = input.runs.filter((r) => r?.kind === 'run' && r.log && typeof r.log === 'object');
  const sessions = input.sessions.filter((r) => r?.kind === 'session');
  const errors = input.errors.filter((r) => r?.kind === 'error');
  const feedback = input.feedback.filter((r) => r?.kind === 'feedback');
  const who = classifyInstalls([...runs, ...sessions, ...errors, ...feedback] as Stored[]);
  const is = (k: 'player' | 'owner' | 'test') => (r: { install: string }) => (who.get(r.install) ?? 'player') === k;
  const notTest = (r: { install: string }) => !is('test')(r);
  const players = buildCore({ runs: runs.filter(is('player')), sessions: sessions.filter(is('player')), errors: errors.filter(is('player')), feedback: feedback.filter(is('player')), runsTruncated: input.runsTruncated }, now);
  // Errors and feedback lists keep the owner's too (not counted as players).
  const notes = buildCore({ runs: [], sessions: [], errors: errors.filter(notTest), feedback: feedback.filter(notTest) }, now);
  const core = { ...players, errors: notes.errors, feedback: notes.feedback };
  const mine = buildCore({ runs: runs.filter(is('owner')), sessions: sessions.filter(is('owner')), errors: [], feedback: [] }, now);
  const ownerRuns = runs.filter(is('owner'));
  const ownerDevices = new Set([...ownerRuns, ...sessions.filter(is('owner'))].map((r) => r.install));
  const last = [...ownerRuns.map((r) => String((r.log as Record<string, unknown>).endedAt ?? runStart(r))), ...sessions.filter(is('owner')).map((s) => s.at)].sort().pop() ?? '';
  return {
    ...core,
    owner: { devices: ownerDevices.size, runs: mine.runs, minutesPlayed: mine.minutesPlayed, lastPlayed: last, maps: mine.maps },
    tests: { devices: [...who.values()].filter((k) => k === 'test').length, runs: runs.filter(is('test')).length },
  };
}

function buildCore(input: Input, now: Date): Omit<Report, 'owner' | 'tests'> {
  const { runs, sessions, errors, feedback } = input;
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
th{color:#8b98a5;font-weight:600}.none,.note{color:#8b98a5}.note{font-size:12px;margin:6px 0 0}.fb{white-space:pre-wrap}
</style></head><body>
<h1>Straitwatch players</h1>
<div class="sub">Generated ${esc(r.generatedAt.replace('T', ' ').slice(0, 16))} UTC · anonymous records from the public web build, players only (your own play is further down)${r.runsTruncated ? ' · runs: newest 500 only' : ''}</div>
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
<p class="note">Unfinished: the player left mid-run (locked the phone, switched apps, closed the tab) and never came back to finish it. Quit: they quit from the menu.</p>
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
<h2>Your own play</h2>
<div class="stats">${stat('your devices', r.owner.devices)}${stat('runs', r.owner.runs)}${stat('minutes played', r.owner.minutesPlayed)}${stat('last played (UTC)', r.owner.lastPlayed ? r.owner.lastPlayed.replace('T', ' ').slice(0, 16) : '–')}</div>
${table(
  ['Map', 'Runs', 'Won', 'Lost', 'Quit', 'Unfinished', 'Median wave', 'Best wave', 'Median min'],
  r.owner.maps.map((m) => [m.map, m.runs, m.won, m.lost, m.quit, m.open, m.medianWave, m.bestWave, m.medianMinutes]),
  'No runs of yours yet.',
)}
<p class="note">Left out as tests: ${esc(r.tests.devices)} device${r.tests.devices === 1 ? '' : 's'}, ${esc(r.tests.runs)} run${r.tests.runs === 1 ? '' : 's'}.</p>
</body></html>`;
}
