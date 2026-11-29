// The Sharra Bridge, round by round, as a bot plays it (log v79): the three
// boss rounds on their own (wave 11 on, a kit held from the start), ships lost
// in each, and how long a span stood before it was cut.
//   npx vite-node tools/v3/delta/bridge.ts -- [--from=900] [--seeds=24] [--persona=you|tryhard]
//       [--kit=lance:3,seeker:2] [--armory=player|latest|plating|none] [--no-lance]
import { labCard, mapCardId } from '../../../src/v3/data/lab';
import { VERSION_DEFAULT } from '../../../src/v3/data/encounters';
import type { AbilityId } from '../../../src/v3/data/abilities';
import { holdWeapons } from '../../../src/v3/sim/game';
import { defaultSetup, labRunPlan, parseLabProgress } from '../../../src/v3/ui/lab';
import { BotRun, PERSONAS } from '../../../src/v3/sim/mimic';
import { LATEST_ARMORY, PLATING_ARMORY, PLAYER_ARMORY } from '../bot-fit/measure';

const args = process.argv.slice(2).filter((a) => a !== '--');
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const n = Number(opt('seeds') ?? 24);
const from = Number(opt('from') ?? 900);
const kit = (opt('kit') ?? '').split(',').filter(Boolean).map((s) => ({ id: s.split(':')[0] as AbilityId, level: Number(s.split(':')[1] ?? 1) }));
const a = opt('armory') ?? 'player';
const armory = a === 'latest' ? LATEST_ARMORY : a === 'plating' ? PLATING_ARMORY : a === 'none' ? {} : PLAYER_ARMORY;
const persona = PERSONAS[opt('persona') ?? 'you'];

interface Stat {
  runs: number;
  won: number;
  sunkHeld: number[];
  sunkOther: number[];
  lost: number[];
  reached: number[];
  cutAt: number[][];
  cutWith: Record<string, number[]>;
  heldMost: number[][];
}
const mk = (): Stat => ({ runs: 0, won: 0, sunkHeld: [0, 0, 0], sunkOther: [0, 0, 0], lost: [0, 0, 0], reached: [0, 0, 0], cutAt: [[], [], []], cutWith: {}, heldMost: [[], [], []] });
const killers: Record<string, number> = {};
const by: Record<string, Stat> = { lance: mk(), 'no lance': mk() };
for (let seed = from; seed < from + n; seed++) {
  const card = labCard(mapCardId('delta', VERSION_DEFAULT))!;
  const plan = labRunPlan(card, defaultSetup(card, parseLabProgress(null)), null);
  const run = new BotRun('delta', seed, { persona, armory, lab: plan.lab, ...(plan.convoy ? { convoy: plan.convoy } : {}), ...(plan.encounters ? { encounters: plan.encounters } : {}), firstWave: Number(opt('wave') ?? 1) });
  if (kit.length) holdWeapons(run.game, kit);
  const g = run.game;
  let S: Stat | null = null;
  const born = new Map<number, number>();
  const loaded = new Map<number, Set<string>>();
  const heldEver = new Set<number>();
  const done = new Set<number>();
  let held = 0;
  let round = 0;
  let prevShips = new Map<number, { d: number; near: boolean; near_k: string }>();
  while (!run.done) {
    // --no-lance: the Charge Lance is never on offer (a kit with no Lance).
    if (args.includes('--no-lance') && g.phase === 'draft') g.offer = g.offer.filter((id) => id !== 'lance');
    run.advance(1);
    if (g.wave > 10 && !S) {
      S = by[g.slots.some((id) => id === 'lance' && (g.levels[id] ?? 0) > 0) ? 'lance' : 'no lance'];
      S.runs++;
    }
    if (g.wave > 10 && S) {
      const rr = Math.min(3, g.wave - 10) - 1;
      const cur = new Map<number, { d: number; near: boolean; near_k: string }>();
      const sp = g.threats.filter((t) => t.kind === 'span' && !t.dead && t.span);
      for (const sh of g.ships) cur.set(sh.id, { d: sh.d, near: sp.some((t) => sh.d < t.span!.d + 40 && t.span!.d - sh.d < 450), near_k: g.threats.filter((t) => !t.dead && t.kind !== 'span' && Math.hypot(t.x - sh.x, t.y - sh.y) < 140).map((t) => t.kind).sort().join('+') });
      for (const [id, v] of prevShips) if (!cur.has(id) && v.d < 4700) {
          (v.near ? S.sunkHeld : S.sunkOther)[rr]++;
          if (v.near) killers[v.near_k] = (killers[v.near_k] ?? 0) + 1;
        };
      prevShips = cur;
    }
    const r = Math.min(3, Math.max(1, g.wave - 10)) - 1;
    if (r !== round) {
      S?.heldMost[round].push(held);
      held = 0;
      round = r;
    }
    for (const t of g.threats) if (t.kind === 'span' && !t.dead) {
      if (!born.has(t.id)) born.set(t.id, g.waveT);
      if (g.ships.some((sh) => sh.d < t.span!.d && t.span!.d - sh.d < 150)) heldEver.add(t.id);
      if (g.weapon && t.age >= 1.6) {
        const set = loaded.get(t.id) ?? new Set<string>();
        set.add(g.weapon.id);
        loaded.set(t.id, set);
      }
    }
    for (const [id, t0] of born) {
      if (done.has(id)) continue;
      const th = g.threats.find((t) => t.id === id);
      if (!th || th.dead) {
        done.add(id);
        if (th && th.dead && th.hp > 0.01) {
          /* lifted */
        }
        else {
          S?.cutAt[r].push(g.waveT - t0);
          // Spans with ships waiting at them (a span nobody waits at is rightly left): cut with the Lance loaded or not.
          if (heldEver.has(id) && S) {
            const k = loaded.get(id)?.has('lance') ? 'the Lance was loaded' : 'no Lance loaded';
            (S.cutWith[k] ??= []).push(g.waveT - t0);
          }
        }
      }
    }
    const spans = g.threats.filter((t) => t.kind === 'span' && !t.dead && t.span);
    if (spans.length) held = Math.max(held, g.ships.filter((s) => spans.some((t) => s.d < t.span!.d && t.span!.d - s.d < 400)).length);
  }
  S?.heldMost[round].push(held);
  if (S && g.cleared) S.won++;
  for (const e of g.eventLog) {
    if (e.run && S) {
      S.reached[e.run - 1]++;
      S.lost[e.run - 1] += e.lost;
    }
  }
}
const avg = (x: number[]) => (x.length ? (x.reduce((p, c) => p + c, 0) / x.length).toFixed(1) : '-');
console.log(`${persona.id} kit=${kit.map((k) => k.id + k.level).join('+') || 'drafted'} armory=${a} seeds ${from}-${from + n - 1} (the ${n} runs, the boss rounds of those that reached them)`);
for (const [name, S] of Object.entries(by)) {
  if (!S.runs) continue;
  console.log(` ${name}: ${S.runs} runs reached the boss, won ${S.won}`);
  console.log(`   ships lost a round (reached): ${S.lost.map((l, i) => `${(l / Math.max(1, S.reached[i])).toFixed(2)} (${S.reached[i]})`).join('  ')}`);
  console.log(`   seconds a span stood before it was cut: ${S.cutAt.map((c) => `${avg(c)} [${c.length}]`).join('  ')}`);
  console.log(`   seconds from the drop to the cut, spans with ships waiting: ${Object.entries(S.cutWith).map(([k, c]) => `${k} ${avg(c)} [${c.length}]`).join(', ')}`);
  console.log(`   ships sunk beside a standing span / elsewhere: ${S.sunkHeld.map((h, i) => `${h}/${S.sunkOther[i]}`).join('  ')}`);
  console.log(`   most ships held at once: ${S.heldMost.map((h) => avg(h)).join('  ')}`);
}
console.log(`  what was near a ship sunk beside a span: ${Object.entries(killers).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k, v]) => `${k || '-'} ${v}`).join(', ')}`);
