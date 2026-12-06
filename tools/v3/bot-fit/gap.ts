// The player against the bot, wave by wave and cause by cause, on the
// player's own runs (bot refit, Dec 6; docs/design/v3-bot-refit.md):
//
//   npx vite-node tools/v3/bot-fit/gap.ts -- [--logs=tools/v3/bot-fit/logs] [--since=20261204]
//       [--maps=sowers,battery] [--ids=…] [--personas=you-d5,you] [--dice=8] [--own-picks] [--json=out.json]
//
// Each of the player's runs (a raw log in --logs, from --since on) is
// replayed, to say whether this build still plays it as it was played, and
// mirrored --dice times by each bot: the same map, seed, Armory, draft picks
// and skipped waves (fit.ts mirrorLog). Prints, by map: runs won, ships lost
// a wave (over the runs that played it; a skipped wave is not played), what
// sank them in waves 6-10 and the boss rounds, and the habits behind it:
// taps, shots, dry taps (an empty rack), kills a shot, threats let through
// untapped, pickup times; all read on every wave that replays exactly.

process.env.V3_FIT_IMPORT = '1';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { PERSONAS } from '../../../src/v3/sim/mimic';
import { replay, replaysHere, type PlayLog } from '../../../src/v3/sim/playlog';
import { measure, pool, type RunMeasure } from './measure';
const { mirrorLog, playerRun } = await import('./fit');
type PlayerRunT = Parameters<typeof mirrorLog>[0];

const args = process.argv.slice(2).filter((a) => a !== '--');
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const HERE = new URL('.', import.meta.url).pathname;
const dir = opt('logs') ?? `${HERE}logs`;
const since = opt('since') ?? '20261204';
const maps = opt('maps')?.split(',');
const ids = opt('ids')?.split(',');
const personas = (opt('personas') ?? 'you').split(',');
const dice = Number(opt('dice') ?? 8);
if (personas.includes('player')) throw new Error('"player" names the player\'s side');
const picks = !args.includes('--own-picks');
for (const p of personas) if (!PERSONAS[p]) throw new Error(`no persona ${p}`);

/** One run, read: what a wave cost and why, and the habits. */
interface Read {
  id: string;
  map: string;
  won: boolean;
  wave: number;
  /** Waves played (not skipped). */
  played: number[];
  lost: Record<number, number>;
  sunk: Record<number, Record<string, number>>;
  shots: Record<number, number>;
  dry: Record<number, number>;
  m: RunMeasure;
}

function read(l: PlayLog, who: 'you' | 'bot', speed = 1): Read {
  const s = l.summary!;
  const lost: Record<number, number> = {};
  const sunk: Record<number, Record<string, number>> = {};
  const shots: Record<number, number> = {};
  const dry: Record<number, number> = {};
  let prev = { lost: 0, shots: 0, dry: 0, sunk: {} as Record<string, number> };
  for (const w of s.waves) {
    lost[w.wave] = w.lost - prev.lost;
    shots[w.wave] = w.shots - prev.shots;
    const d = w.taps?.dry ?? 0;
    dry[w.wave] = d - prev.dry;
    const by: Record<string, number> = {};
    for (const [k, v] of Object.entries(w.sunkBy ?? {})) if (v - (prev.sunk[k] ?? 0) > 0) by[k] = v - (prev.sunk[k] ?? 0);
    sunk[w.wave] = by;
    prev = { lost: w.lost, shots: w.shots, dry: d, sunk: { ...(w.sunkBy ?? {}) } };
  }
  return {
    id: l.id,
    map: l.map,
    won: l.end === 'won' || s.cleared,
    wave: s.wave,
    played: s.waves.map((w) => w.wave),
    lost,
    sunk,
    shots,
    dry,
    m: measure(l, who, { eyesTo: 13, botSpeed: speed }),
  };
}

/** Does this build play the log as it was played? */
function exact(l: PlayLog): boolean {
  if (!replaysHere(l.v)) return false;
  const g = replay(l);
  const s = l.summary!;
  return g.wave === s.wave && g.lost === s.lost && g.history.length === s.waves.length && g.history.every((h, k) => h.lost === s.waves[k].lost && h.shots === s.waves[k].shots);
}

const logs: PlayLog[] = [];
for (const f of readdirSync(dir).sort()) {
  if (!f.endsWith('.json')) continue;
  const l = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as PlayLog;
  const stamp = /^v3-(\d{8})/.exec(l.id)?.[1] ?? '';
  if (stamp < since || (maps && !maps.includes(l.map)) || (ids && !ids.includes(l.id))) continue;
  if (!l.summary || (l.end !== 'won' && l.end !== 'lost')) continue;
  if (!playerRun(l) && !(l.summary.wave < 5 && l.end === 'lost')) continue;
  logs.push(l);
}

type Side = { name: string; runs: Read[] };
const byMap = new Map<string, Side[]>();
const rows: Record<string, unknown>[] = [];
const t0 = Date.now();
for (const l of logs) {
  const you = read(l, 'you');
  const ok = exact(l);
  const setup: PlayerRunT = {
    ...you.m,
    kind: 'campaign',
    setup: { seed: l.seed, armory: l.armory ?? {}, firstWave: l.firstWave, ...(l.skips?.waves.length ? { skips: l.skips.waves } : {}) },
  };
  const sides = byMap.get(l.map) ?? [{ name: 'player', runs: [] }, ...personas.map((p) => ({ name: p, runs: [] as Read[] }))];
  byMap.set(l.map, sides);
  sides[0].runs.push(you);
  const line: string[] = [];
  personas.forEach((p, k) => {
    const ms = Array.from({ length: dice }, (_, d) => read(mirrorLog(setup, p, d + 1, picks), 'bot', PERSONAS[p].speed ?? 1));
    sides[k + 1].runs.push(...ms);
    const lost = ms.reduce((a, r) => a + Object.values(r.lost).reduce((x, y) => x + y, 0), 0) / ms.length;
    line.push(`${p}: won ${Math.round((ms.filter((r) => r.won).length / ms.length) * 100)}%, wave ${(ms.reduce((a, r) => a + r.wave, 0) / ms.length).toFixed(1)}, lost ${lost.toFixed(1)}`);
    rows.push({ id: l.id, map: l.map, persona: p, won: ms.filter((r) => r.won).length / ms.length, wave: ms.reduce((a, r) => a + r.wave, 0) / ms.length, lost });
  });
  console.log(`${l.map.padEnd(11)} ${l.id} v${l.v} ${ok ? 'exact' : 'NOT EXACT'}  ${JSON.stringify(l.armory)} skips ${l.skips?.waves.join(',') || '-'}  player: ${l.end} wave ${l.summary.wave}, lost ${l.summary.lost}  |  ${line.join('  |  ')}`);
}

const f2 = (v: number) => (Number.isFinite(v) ? v.toFixed(2) : '  - ');
const W = Array.from({ length: 13 }, (_, k) => k + 1);
const name = (w: number) => (w <= 10 ? `${w}` : `B${w - 10}`);
function perWave(rs: Read[], f: (r: Read, w: number) => number): number[] {
  return W.map((w) => {
    const on = rs.filter((r) => r.played.includes(w));
    return on.length ? on.reduce((a, r) => a + f(r, w), 0) / on.length : NaN;
  });
}
function causes(rs: Read[], from: number, to: number): Record<string, number> {
  const out: Record<string, number> = {};
  let n = 0;
  for (const r of rs)
    for (const w of r.played)
      if (w >= from && w <= to) {
        n++;
        for (const [k, v] of Object.entries(r.sunk[w] ?? {})) out[k] = (out[k] ?? 0) + v;
      }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v / Math.max(1, n)]).sort((a, b) => (b[1] as number) - (a[1] as number)));
}
const summary = (rs: Read[]) => {
  const lost10 = rs.map((r) => W.filter((w) => w <= 10).reduce((a, w) => a + (r.lost[w] ?? 0), 0));
  const boss = rs.flatMap((r) => r.played.filter((w) => w > 10).map((w) => r.lost[w] ?? 0));
  return {
    n: rs.length,
    won: rs.filter((r) => r.won).length / rs.length,
    wave: rs.reduce((a, r) => a + r.wave, 0) / rs.length,
    lost10: lost10.reduce((a, b) => a + b, 0) / rs.length,
    boss: boss.length ? boss.reduce((a, b) => a + b, 0) / boss.length : NaN,
    bossN: boss.length,
  };
};
const out: Record<string, unknown> = {};
const all: Side[] = [{ name: 'player', runs: [] }, ...personas.map((p) => ({ name: p, runs: [] as Read[] }))];
for (const [map, sides] of byMap) {
  sides.forEach((s, k) => all[k].runs.push(...s.runs));
  console.log(`\n== ${map} (${sides[0].runs.length} runs)`);
  const o: Record<string, unknown> = {};
  for (const s of sides) {
    const sm = summary(s.runs);
    const p = pool(s.runs.map((r) => r.m));
    const lostW = perWave(s.runs, (r, w) => r.lost[w] ?? 0);
    const dryW = perWave(s.runs, (r, w) => r.dry[w] ?? 0);
    console.log(`  ${s.name.padEnd(8)} won ${Math.round(sm.won * 100)}%  end wave ${sm.wave.toFixed(1)}  lost 1-10 ${sm.lost10.toFixed(2)}  boss ${f2(sm.boss)}/round (${sm.bossN})`);
    console.log(`           lost/wave ${lostW.map((v, k) => `${name(k + 1)}:${f2(v)}`).join(' ')}`);
    console.log(`           dry/wave  ${dryW.map((v, k) => `${name(k + 1)}:${Number.isFinite(v) ? v.toFixed(0) : '-'}`).join(' ')}`);
    console.log(`           sunk 6-10 ${JSON.stringify(Object.fromEntries(Object.entries(causes(s.runs, 6, 10)).map(([k, v]) => [k, +v.toFixed(2)])))}  boss ${JSON.stringify(Object.fromEntries(Object.entries(causes(s.runs, 11, 13)).map(([k, v]) => [k, +v.toFixed(2)])))}`);
    console.log(`           taps/s ${p.tapsPerSec.toFixed(2)} fire ${p.fireShare.toFixed(2)} dry ${p.dryShare.toFixed(2)} empty ${p.emptyShare.toFixed(2)} kills/shot ${p.killsPerShot.toFixed(2)} react ${p.react.toFixed(2)} urgent ${p.urgent.toFixed(2)} tti ${p.tti.toFixed(2)} uses/min ${p.usesPerMin.toFixed(2)} rest ${p.rest.toFixed(2)} burst ${p.burst.toFixed(2)}`);
    console.log(`           react by kind ${JSON.stringify(Object.fromEntries(Object.entries(p.reactBy).map(([k, v]) => [k, +v.toFixed(2)])))}`);
    console.log(`           untapped ${JSON.stringify(Object.fromEntries(Object.entries(p.untapped).map(([k, v]) => [k, +v.toFixed(2)])))}  grab ${JSON.stringify(Object.fromEntries(Object.entries(p.grab).map(([k, v]) => [k, +v.toFixed(2)])))}`);
    o[s.name] = { ...sm, lostW, dryW, causes610: causes(s.runs, 6, 10), causesBoss: causes(s.runs, 11, 13), pool: { ...p, fun: undefined } };
  }
  out[map] = o;
}
console.log(`\n== all maps`);
for (const s of all) {
  const sm = summary(s.runs);
  const p = pool(s.runs.map((r) => r.m));
  console.log(`  ${s.name.padEnd(8)} won ${Math.round(sm.won * 100)}%  lost 1-10 ${sm.lost10.toFixed(2)}  boss ${f2(sm.boss)}/round (${sm.bossN})  lost/wave ${perWave(s.runs, (r, w) => r.lost[w] ?? 0).map((v, k) => `${name(k + 1)}:${f2(v)}`).join(' ')}`);
  console.log(`           sunk 6-10 ${JSON.stringify(Object.fromEntries(Object.entries(causes(s.runs, 6, 10)).map(([k, v]) => [k, +v.toFixed(2)])))}`);
  console.log(`           taps/s ${p.tapsPerSec.toFixed(2)} fire ${p.fireShare.toFixed(2)} dry ${p.dryShare.toFixed(2)} kills/shot ${p.killsPerShot.toFixed(2)} react ${p.react.toFixed(2)} urgent ${p.urgent.toFixed(2)} uses/min ${p.usesPerMin.toFixed(2)} untapped ${JSON.stringify(Object.fromEntries(Object.entries(p.untapped).map(([k, v]) => [k, +v.toFixed(2)])))} grab ${JSON.stringify(Object.fromEntries(Object.entries(p.grab).map(([k, v]) => [k, +v.toFixed(2)])))}`);
  out[`all:${s.name}`] = { ...sm, causes610: causes(s.runs, 6, 10), pool: { ...p, fun: undefined } };
}
console.log(`\n${((Date.now() - t0) / 1000).toFixed(0)} s`);
const json = opt('json');
if (json) writeFileSync(json, `${JSON.stringify({ about: 'The player against the bot by wave and cause on the player\'s own runs: tools/v3/bot-fit/gap.ts.', dice, personas, runs: rows, maps: out }, (_k, v) => (typeof v === 'number' ? (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null) : v), 1)}\n`);
