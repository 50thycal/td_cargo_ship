// What Battery Point's two allied shore guns do in bot runs (log v94's
// report, for the open question r34-battery):
//   npx vite-node tools/v3/battery/guns.ts -- [--seeds=24] [--levels=reload:5,plating:3,drops:4]
// Shots, hits and kills a run (and their share of all the run's kills), how
// long a gun is down, and how often the enemy hits them; waves 1-10 and the
// boss rounds apart.
import { playReportRun } from '../../../src/v3/sim/mapReportPlay';
import { PLAYER_ARMORY } from '../bot-fit/measure';
import type { Game } from '../../../src/v3/sim/game';

const args = process.argv.slice(2).filter((a) => a !== '--');
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const n = Number(opt('seeds') ?? 24);
const from = Number(opt('from') ?? 900);
const levels = Object.fromEntries((opt('levels') ?? '').split(',').filter(Boolean).map((kv) => [kv.split(':')[0], Number(kv.split(':')[1])]));
const armory = { ...PLAYER_ARMORY, ...levels };
type Row = { runs: number; shots: number; hits: number; kills: number; allKills: number; secs: number; down: number; hitsOnGuns: number; downs: number };
const zero = (): Row => ({ runs: 0, shots: 0, hits: 0, kills: 0, allKills: 0, secs: 0, down: 0, hitsOnGuns: 0, downs: 0 });
const rows = { 'waves 1-10': zero(), 'boss rounds': zero() };
const killKinds: Record<string, number> = {};
const killKindsAll: Record<string, number> = {};
for (let k = 0; k < n; k++) {
  const seen = new Set<number>();
  let lastT = 0;
  let gref: Game | undefined;
  let boss = false;
  playReportRun('battery', from + k, {
    armory,
    onStep: (g) => {
      gref = g;
      const row = g.wave > 10 ? rows['boss rounds'] : rows['waves 1-10'];
      if (g.wave > 10) boss = true;
      const dt = g.t - lastT;
      lastT = g.t;
      if (g.phase !== 'wave') return;
      row.secs += dt;
      for (const p of g.posts) if (p.downT > 0) row.down += dt;
      for (const it of g.interceptors) {
        if (it.by === 'battery' && !seen.has(it.id)) {
          seen.add(it.id);
          row.shots += 1;
        }
      }
    },
  });
  rows['waves 1-10'].runs += 1;
  if (boss) rows['boss rounds'].runs += 1;
  const g = gref!;
  const sc = g.tel!.sidecar(g);
  const waveOf = (p: number) => sc.phases[p]?.wave ?? 0;
  for (const e of sc.events) {
    const row = waveOf(e.p) > 10 ? rows['boss rounds'] : rows['waves 1-10'];
    if (e.k === 'hurt') {
      if (e.kill) {
        row.allKills += 1;
        killKindsAll[e.kind] = (killKindsAll[e.kind] ?? 0) + 1;
      }
      if (e.by !== 'battery') continue;
      row.hits += 1;
      if (e.kill) {
        row.kills += 1;
        killKinds[e.kind] = (killKinds[e.kind] ?? 0) + 1;
      }
    }
    if (e.k === 'hit' && e.vt === 'p') row.hitsOnGuns += 1;
  }
}
for (const [name, r] of Object.entries(rows)) {
  const m = Math.max(1, r.runs);
  console.log(
    `${name} (${r.runs} runs): ${(r.secs / m).toFixed(0)} s of play a run; shots ${(r.shots / m).toFixed(1)}, hits ${(r.hits / m).toFixed(1)}, kills ${(r.kills / m).toFixed(1)} a run ` +
      `(${((100 * r.kills) / Math.max(1, r.allKills)).toFixed(1)}% of all ${(r.allKills / m).toFixed(0)} kills); a gun down ${((100 * r.down) / Math.max(1, 2 * r.secs)).toFixed(0)}% of the time; ` +
      `${(r.hitsOnGuns / m).toFixed(1)} enemy hits on the guns a run`,
  );
}
console.log('the guns\' kills by kind (of all kills of that kind): ' + Object.entries(killKinds).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}/${killKindsAll[k]}`).join(', '));
