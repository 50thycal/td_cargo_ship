// Supply Tanker probe (log v100): plays the "you" bot as the campaign does
// (the loadout sweep's run) with the card at a level, and reads what it did:
// drops stored, fired, lost with a sunk tanker, gone home unused, passed on.
//   npx vite-node tools/v3/loadout/tanker-probe.ts -- --maps=strait,kesh --seeds=8 --level=3 [--armory=rebased] [--replay]
// --replay checks that every run's log replays to the same game.
import type { MapId } from '../../../src/v3/data/maps';
import type { Game } from '../../../src/v3/sim/game';
import { playReportRun } from '../../../src/v3/sim/mapReportPlay';
import { replay } from '../../../src/v3/sim/playlog';
import { jobArmory } from './play';

const args = process.argv.slice(2).filter((a) => a !== '--');
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const maps = (opt('maps') ?? 'strait').split(',') as MapId[];
const SEEDS = Number(opt('seeds') ?? 8);
const LEVEL = Number(opt('level') ?? 3);
const FROM = Number(opt('from') ?? 900);
const base = opt('armory') === 'rebased' ? ('rebased' as const) : undefined;
const check = args.includes('--replay');

for (const map of maps) {
  const sum = { stored: 0, fired: 0, sunk: 0, home: 0, passed: 0, won: 0, lost: 0, replayed: 0 };
  for (let k = 0; k < SEEDS; k++) {
    let last: Game | null = null;
    const armory = jobArmory({ map, seed: FROM + k, card: 'tanker', level: LEVEL, ...(base ? { base } : {}) });
    const r = playReportRun(map, FROM + k, { campaign: true, armory, keepLog: check, onStep: (g) => (last = g) });
    const end = last as Game | null;
    const t = end?.stashTally;
    for (const f of ['stored', 'fired', 'sunk', 'home', 'passed'] as const) sum[f] += t?.[f] ?? 0;
    sum.won += r.digest.won ? 1 : 0;
    sum.lost += r.digest.lost.reduce((a, b) => a + b, 0);
    if (check && r.log) {
      const g = replay(r.log);
      if (g.steps === end?.steps && g.score === end?.score && JSON.stringify(g.stashTally) === JSON.stringify(t)) sum.replayed++;
    }
  }
  const per = (n: number) => (n / SEEDS).toFixed(2);
  console.log(`${map} L${LEVEL}${base ? ' rebased' : ''}: won ${Math.round((100 * sum.won) / SEEDS)}%, lost ${per(sum.lost)}; a run: stored ${per(sum.stored)}, fired ${per(sum.fired)}, sunk ${per(sum.sunk)}, home ${per(sum.home)}, passed ${per(sum.passed)}${check ? `; replayed ${sum.replayed}/${SEEDS}` : ''}`);
}
