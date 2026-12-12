// How fast each weapon cuts a span of the Sharra Bridge (log v80): the boss
// rounds from wave 11, the "you" bot, the convoy brought up to each span as it
// lands, and the weapon in hand forced to the one named the moment the span
// has landed. Seconds from the landing to the cut, shots fired (ammo spent) to
// cut it, and spans cut at all before the round's script ran out.
//   npx vite-node tools/v3/delta/cut.ts -- [--seeds=48] [--from=900] [--weapons=lance,seeker,scatter,thermo,none]
import { labCard, mapCardId } from '../../../src/v3/data/lab';
import { VERSION_DEFAULT } from '../../../src/v3/data/encounters';
import type { AbilityId } from '../../../src/v3/data/abilities';
import { holdWeapons, type Threat } from '../../../src/v3/sim/game';
import { defaultSetup, labRunPlan, parseLabProgress } from '../../../src/v3/ui/lab';
import { BotRun, PERSONAS } from '../../../src/v3/sim/mimic';
import { PLAYER_ARMORY } from '../bot-fit/measure';

const args = process.argv.slice(2).filter((a) => a !== '--');
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const n = Number(opt('seeds') ?? 48);
const from = Number(opt('from') ?? 900);
const which = (opt('weapons') ?? 'lance,seeker,scatter,thermo,none').split(',');

for (const w of which) {
  const secs: number[] = [];
  const shots: number[] = [];
  let spans = 0;
  let cut = 0;
  let wins = 0;
  for (let seed = from; seed < from + n; seed++) {
    const card = labCard(mapCardId('delta', VERSION_DEFAULT))!;
    const plan = labRunPlan(card, defaultSetup(card, parseLabProgress(null)), null);
    const run = new BotRun('delta', seed, { persona: PERSONAS.you, armory: PLAYER_ARMORY, lab: plan.lab, ...(plan.convoy ? { convoy: plan.convoy } : {}), ...(plan.encounters ? { encounters: plan.encounters } : {}), firstWave: 11 });
    const g = run.game;
    if (w !== 'none') holdWeapons(g, [{ id: w as AbilityId, level: w === 'lance' ? 3 : 2 }]);
    const landed = new Map<number, { t: number; shots: number; th: Threat }>();
    const placed = new Set<number>();
    while (!run.done) {
      run.advance(1);
      for (const t of g.threats) {
        if (t.kind !== 'span' || t.dead) continue;
        if (!placed.has(t.id)) {
          placed.add(t.id);
          spans++;
          [...g.ships].sort((a, b) => b.d - a.d).slice(0, 6).forEach((s, i) => (s.d = Math.max(s.d, t.span!.d - 230 - 66 * i)));
        }
        if (!landed.has(t.id) && t.age >= 1.6) {
          landed.set(t.id, { t: g.t, shots: g.taps.fire, th: t });
          // The weapon in hand is the one asked for, for a good while.
          if (w !== 'none') g.weapon = { id: w as AbilityId, level: w === 'lance' ? 3 : 2, t: 30, t0: g.t };
          else g.weapon = null;
        }
      }
      for (const [id, l] of landed) {
        if (l.th.dead) {
          if (l.th.hp <= 1e-6) {
            cut++;
            secs.push(g.t - l.t);
            shots.push(g.taps.fire - l.shots);
          }
          landed.delete(id);
        }
      }
    }
    if (g.cleared) wins++;
  }
  const avg = (x: number[]) => (x.length ? (x.reduce((p, c) => p + c, 0) / x.length).toFixed(1) : '-');
  console.log(`${w.padEnd(8)} ${n} runs: ${cut}/${spans} spans cut; seconds from landing to the cut ${avg(secs)}, shots fired ${avg(shots)}; won ${wins}/${n}`);
}
