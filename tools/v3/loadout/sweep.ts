// THE LOADOUT SWEEP (the player, 2026-12-05: after a loss, a toggle in the
// Armory that shows "the recommended loadout for each category ... top one,
// top two choices for the current map, to help them beat it").
//
// For each map: the "you" bot plays the map as the campaign does
// (playReportRun with `campaign`), the normal loss limit, on the same seeds
// for every Armory: none (the baseline), then each card alone at --level (3,
// a card a few levels in). One bay at a time: a card is compared only with
// the others of its bay, and with the baseline. Ranked by won %, then by
// waves reached, then by ships lost. Writes the per-map, per-bay top two to
// src/v3/data/recommendedLoadout.ts (the Armory's "Recommended" switch) and
// the whole table to tools/v3/loadout/results/sweep.json.
//
//   npx vite-node tools/v3/loadout/sweep.ts -- [--maps=strait,kesh,...]
//       [--seeds=20] [--level=3] [--from=900] [--procs=N] [--armory=rebased]
//
// --armory=rebased (log v97, chapters 2-4 rolled out): the player's setup
// from chapter 2 on. Each card is played in the player's rebased Armory
// (Quick Reload 5, Armor Plating 3, Supply Lines 4), in place of the one in
// its bay, at --level; the baseline is that Armory as it is. A card is still
// compared only with the others of its bay.
//
// Maps not given keep their rows from the last sweep.json (so chapters can be
// swept one at a time). A map never swept falls back to its chapter's best
// in the game (recommendedFor). Runs are cached per LOG_VERSION in
// results/cache/ (git-ignored): a stopped sweep resumes.
// Salvage Crews is left out: it pays Scrap and does nothing in a run.

import { fork, type ChildProcess } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, resolve } from 'node:path';
import { ARMORY, BAY_ORDER, bayItems, type ArmoryId, type BayId } from '../../../src/v3/data/armory';
import { MAP_ORDER, chapterOf, type MapId } from '../../../src/v3/data/maps';
import { LOG_VERSION } from '../../../src/v3/sim/playlog';
import { jobKey, type LoadoutJob, type LoadoutRun } from './play';

const args = process.argv.slice(2).filter((a) => a !== '--');
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const maps = (opt('maps')?.split(',') as MapId[] | undefined) ?? MAP_ORDER.slice(0, 10);
for (const m of maps) if (!MAP_ORDER.includes(m)) throw new Error(`unknown map ${m}`);
const SEEDS = Number(opt('seeds') ?? 20);
const LEVEL = Number(opt('level') ?? 3);
const FROM = Number(opt('from') ?? 900);
const RESULTS = 'tools/v3/loadout/results';
const CACHE = `${RESULTS}/cache/v${LOG_VERSION}.jsonl`;
const TABLE = `${RESULTS}/sweep.json`;
const OUT_TS = 'src/v3/data/recommendedLoadout.ts';
const BASE = opt('armory') === 'rebased' ? ('rebased' as const) : undefined;
if (opt('armory') && !BASE) throw new Error('--armory=rebased is the only Armory option');

/** The cards a run can use (Salvage Crews only pays Scrap). */
const CANDIDATES: ArmoryId[] = BAY_ORDER.flatMap((b) => bayItems(b)).filter((id) => id !== 'salvage');

interface Row {
  card: ArmoryId | null;
  won: number;
  wave: number;
  lost: number;
}
interface MapTable {
  map: MapId;
  seeds: number;
  level: number;
  logVersion: number;
  /** 'rebased': played in the player's rebased Armory (absent: alone). */
  armory?: 'rebased';
  baseline: Row;
  cards: Row[];
}

function loadCache(): Map<string, LoadoutRun> {
  const out = new Map<string, LoadoutRun>();
  if (!existsSync(CACHE)) return out;
  for (const line of readFileSync(CACHE, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try {
      const { key, run } = JSON.parse(line) as { key: string; run: LoadoutRun };
      out.set(key, run);
    } catch {
      // A line cut short by a stop: played again.
    }
  }
  return out;
}

async function runAll(jobs: LoadoutJob[]): Promise<Map<string, LoadoutRun>> {
  mkdirSync(dirname(CACHE), { recursive: true });
  const cache = loadCache();
  const todo = jobs.filter((j) => !cache.has(jobKey(j)));
  if (!todo.length) return cache;
  const procs = Math.max(1, Math.min(Number(opt('procs') ?? availableParallelism()), todo.length));
  const worker = resolve(dirname(new URL(import.meta.url).pathname), 'worker.ts');
  const viteNode = resolve('node_modules/vite-node/vite-node.mjs');
  console.log(`${todo.length} runs to play (${jobs.length - todo.length} cached), ${procs} workers`);
  const t0 = Date.now();
  let next = 0;
  let done = 0;
  let lastLog = 0;
  await new Promise<void>((ok, fail) => {
    let live = procs;
    const feed = (w: ChildProcess) => {
      if (next >= todo.length) return void w.send({ stop: true });
      const id = next++;
      w.send({ id, job: todo[id] });
    };
    for (let p = 0; p < procs; p++) {
      const w = fork(viteNode, [worker], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
      w.on('message', (m: { ready?: true; id?: number; run?: LoadoutRun; error?: string }) => {
        if (m.ready) return feed(w);
        if (m.error) {
          w.kill();
          return fail(new Error(`job ${jobKey(todo[m.id!])}: ${m.error}`));
        }
        const key = jobKey(todo[m.id!]);
        cache.set(key, m.run!);
        appendFileSync(CACHE, `${JSON.stringify({ key, run: m.run })}\n`);
        done++;
        const now = Date.now();
        if (now - lastLog > 20000 || done === todo.length) {
          lastLog = now;
          const s = (now - t0) / 1000;
          console.log(`  ${done}/${todo.length} in ${s.toFixed(0)} s, ~${(((s / done) * (todo.length - done)) / 60).toFixed(1)} min left`);
        }
        feed(w);
      });
      w.on('exit', (code) => {
        live--;
        if (code && done < todo.length) fail(new Error(`worker exited with ${code}`));
        else if (live === 0) ok();
      });
    }
  });
  return cache;
}

const r2 = (x: number) => Math.round(x * 100) / 100;

function rowOf(map: MapId, card: ArmoryId | null, cache: Map<string, LoadoutRun>): Row {
  const runs = Array.from({ length: SEEDS }, (_, k) => cache.get(jobKey({ map, seed: FROM + k, card, level: card ? LEVEL : 0, ...(BASE ? { base: BASE } : {}) }))!);
  const mean = (f: (r: LoadoutRun) => number) => runs.reduce((s, r) => s + f(r), 0) / runs.length;
  return { card, won: r2(mean((r) => (r.won ? 1 : 0))), wave: r2(mean((r) => r.endWave)), lost: r2(mean((r) => r.lost)) };
}

/** Best first: won %, then waves reached, then fewer ships lost. */
export const better = (a: Row, b: Row) => b.won - a.won || b.wave - a.wave || a.lost - b.lost;

function writeTs(tables: MapTable[]): void {
  const pick = (t: MapTable, bay: BayId) =>
    t.cards
      .filter((r) => r.card && ARMORY[r.card].bay === bay)
      .sort(better)
      .slice(0, 2)
      .map((r) => ({ id: r.card!, won: r.won, gain: r2(r.won - t.baseline.won) }));
  const byMap = Object.fromEntries(
    MAP_ORDER.filter((m) => tables.some((t) => t.map === m)).map((m) => {
      const t = tables.find((x) => x.map === m)!;
      return [m, { base: t.baseline.won, seeds: t.seeds, gun: pick(t, 'gun'), hull: pick(t, 'hull'), supply: pick(t, 'supply') }];
    }),
  );
  // A chapter's best: the cards ranked by their mean gain over the chapter's
  // swept maps (won % less the baseline's, then waves).
  const chapterBest = (ts: MapTable[], bay: BayId) => {
    const ids = CANDIDATES.filter((id) => ARMORY[id].bay === bay);
    // A card added since a map was swept (the Supply Tanker, log v100) has
    // no row there: it is scored on the maps that have one, or left out.
    const score = (id: ArmoryId) => {
      const rows = ts.map((t) => ({ t, r: t.cards.find((c) => c.card === id)! })).filter((x) => !!x.r);
      if (!rows.length) return null;
      return {
        id,
        won: r2(rows.reduce((s, x) => s + x.r.won, 0) / rows.length),
        gain: r2(rows.reduce((s, x) => s + x.r.won - x.t.baseline.won, 0) / rows.length),
        wave: rows.reduce((s, x) => s + x.r.wave - x.t.baseline.wave, 0) / rows.length,
      };
    };
    return ids
      .map(score)
      .filter((x): x is NonNullable<ReturnType<typeof score>> => !!x)
      .sort((a, b) => b.gain - a.gain || b.wave - a.wave)
      .slice(0, 2)
      .map(({ id, won, gain }) => ({ id, won, gain }));
  };
  const byChapter: Record<number, unknown> = {};
  for (const ch of [1, 2, 3, 4]) {
    const ts = tables.filter((t) => chapterOf(t.map) === ch);
    if (ts.length) byChapter[ch] = { gun: chapterBest(ts, 'gun'), hull: chapterBest(ts, 'hull'), supply: chapterBest(ts, 'supply') };
  }
  const meta = tables[0];
  const how = (ts: MapTable[]) => {
    const alone = ts.filter((t) => !t.armory);
    const rebased = ts.filter((t) => t.armory === 'rebased');
    const seeds = (x: MapTable[]) => [...new Set(x.map((t) => t.seeds))].join(' or ');
    const logs = (x: MapTable[]) => [...new Set(x.map((t) => `v${t.logVersion}`))].join(', ');
    const out: string[] = [];
    if (alone.length) out.push(`// ${alone.map((t) => t.map).join(', ')}: ${seeds(alone)} seeds a map, with no Armory (the baseline) and\n// with each card alone at level ${meta.level} (log ${logs(alone)}).`);
    if (rebased.length) out.push(`// ${rebased.map((t) => t.map).join(', ')}: ${seeds(rebased)} seeds a map, in the player's rebased Armory\n// (Quick Reload 5, Armor Plating 3, Supply Lines 4: the baseline) with each card\n// at level ${meta.level} in place of the one in its bay (log ${logs(rebased)}).`);
    return out.join('\n');
  };
  const src = `// GENERATED by tools/v3/loadout/sweep.ts: do not edit by hand.
// The Armory's "Recommended" switch (the player, 2026-12-05): for each map,
// the top two cards of each bay, measured, not guessed. The "you" bot played
// each map as the campaign does (\`seeds\` a map):
${how(tables)}
// \`won\`: the share of runs won with that card; \`gain\`: that less the
// baseline's (\`base\`). A map not swept falls back to its chapter's best
// (mean gain over the chapter's swept maps): recommendedFor() in armoryHints.ts.

import type { ArmoryId } from './armory';

export interface RecommendedCard {
  id: ArmoryId;
  won: number;
  gain: number;
}

export interface BayRecommendation {
  gun: RecommendedCard[];
  hull: RecommendedCard[];
  supply: RecommendedCard[];
}

export const RECOMMENDED_SWEEP = ${JSON.stringify({ level: meta.level, logVersion: meta.logVersion })} as const;

export const RECOMMENDED_BY_MAP: Partial<Record<string, BayRecommendation & { base: number; seeds: number }>> = ${JSON.stringify(byMap, null, 2)};

export const RECOMMENDED_BY_CHAPTER: Partial<Record<number, BayRecommendation>> = ${JSON.stringify(byChapter, null, 2)};
`;
  writeFileSync(OUT_TS, src);
}

async function main(): Promise<void> {
  const jobs: LoadoutJob[] = [];
  for (const map of maps)
    for (let k = 0; k < SEEDS; k++) {
      jobs.push({ map, seed: FROM + k, card: null, level: 0, ...(BASE ? { base: BASE } : {}) });
      for (const card of CANDIDATES) jobs.push({ map, seed: FROM + k, card, level: LEVEL, ...(BASE ? { base: BASE } : {}) });
    }
  const cache = await runAll(jobs);
  const old: MapTable[] = existsSync(TABLE) ? (JSON.parse(readFileSync(TABLE, 'utf8')) as MapTable[]) : [];
  const fresh: MapTable[] = maps.map((map) => ({
    map,
    seeds: SEEDS,
    level: LEVEL,
    logVersion: LOG_VERSION,
    ...(BASE ? { armory: BASE } : {}),
    baseline: rowOf(map, null, cache),
    cards: CANDIDATES.map((c) => rowOf(map, c, cache)),
  }));
  const tables = MAP_ORDER.map((m) => fresh.find((t) => t.map === m) ?? old.find((t) => t.map === m)).filter((t): t is MapTable => !!t);
  mkdirSync(RESULTS, { recursive: true });
  writeFileSync(TABLE, JSON.stringify(tables, null, 1) + '\n');
  writeTs(tables);
  for (const t of fresh) {
    console.log(`\n${t.map} (ch ${chapterOf(t.map)}): baseline won ${Math.round(t.baseline.won * 100)}%, wave ${t.baseline.wave}, lost ${t.baseline.lost}`);
    for (const bay of BAY_ORDER) {
      const rows = t.cards.filter((r) => ARMORY[r.card!].bay === bay).sort(better);
      console.log(`  ${bay.padEnd(6)} ` + rows.map((r) => `${r.card} ${Math.round(r.won * 100)}%/${r.wave.toFixed(1)}`).join(', '));
    }
  }
  console.log(`\nwrote ${TABLE} and ${OUT_TS}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
