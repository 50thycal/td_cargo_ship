// The Dreadnought's patrol (log v99, hub r38-dreadnought-pace): by wave, how
// often the battleship is on the board, how often it is sunk, how often it
// is carried into the wave from the last (with how many of its hull's shots
// left and how many turrets), and what it fires (shells, missiles and drones
// off its silo and turrets). The "you" bot, the rebased Armory, the campaign
// (the rebuilt map once chapter 3 is rolled out).
//   npx vite-node tools/v3/dreadnought/patrol.ts -- [--seeds=24] [--from=900] [--log=96] [--card] [--tough]
import { playReportRun } from '../../../src/v3/sim/mapReportPlay';
import { REBASED_ARMORY } from '../bot-fit/measure';
import type { Game } from '../../../src/v3/sim/game';

const args = process.argv.slice(2).filter((a) => a !== '--');
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const n = Number(opt('seeds') ?? 24);
const from = Number(opt('from') ?? 900);
const logV = opt('log') ? Number(opt('log')) : undefined;
const W = 10;
type Wave = { runs: number; out: number; sunk: number; carried: number; hpIn: number; turretsIn: number; shots: number };
const waves: Wave[] = Array.from({ length: W + 1 }, () => ({ runs: 0, out: 0, sunk: 0, carried: 0, hpIn: 0, turretsIn: 0, shots: 0 }));
for (let seed = from; seed < from + n; seed++) {
  let wave = 0;
  let seen = new Set<number>();
  const fired = new Set<number>();
  const sunk = new Set<number>();
  const ships = new Map<number, number>();
  let lastShip = -1;
  playReportRun('dreadnought', seed, {
    armory: REBASED_ARMORY,
    tough: args.includes('--tough'),
    ...(args.includes('--card') ? {} : { campaign: true }),
    onStep: (g: Game) => {
      if (logV !== undefined) g.logV = logV;
      if (g.event || g.wave > W) return;
      if (g.wave !== wave && g.phase === 'wave') {
        wave = g.wave;
        seen = new Set();
        waves[wave].runs++;
        const ship = g.threats.find((t) => t.kind === 'dreadnought' && !t.dead);
        if (ship && ship.id === lastShip) {
          waves[wave].carried++;
          waves[wave].hpIn += ship.hp;
          waves[wave].turretsIn += g.threats.filter((t) => t.kind === 'turret' && t.from === ship.id && !t.dead).length;
        }
      }
      for (const t of g.threats) {
        if (t.kind === 'dreadnought') {
          ships.set(t.id, t.hp);
          if (!t.dead) lastShip = t.id;
          if (!seen.has(t.id) && t.x < 1600) {
            seen.add(t.id);
            waves[wave].out++;
          }
        }
        if (t.parent === 'dreadnought' && !fired.has(t.id)) {
          fired.add(t.id);
          waves[wave].shots++;
        }
      }
      // A battleship gone from the board with its hull at 0 (or a last hit
      // of 1 or 2 shots, the step it went) was sunk; one stowed for the next
      // wave, or steamed off, was not.
      for (const [id, hp] of ships) {
        if (g.threats.some((t) => t.id === id) || g.dreadCarry.some((t) => t.id === id) || sunk.has(id)) continue;
        ships.delete(id);
        if (hp <= 3 || g.fx.some((f) => f.kind === 'wreck' && f.age < 0.1)) {
          sunk.add(id);
          waves[wave].sunk++;
        }
      }
    },
  });
}
console.log(`dreadnought ${args.includes('--card') ? 'card' : 'campaign'}${logV !== undefined ? ` log=${logV}` : ''}${args.includes('--tough') ? ' tough' : ''}, ${n} seeds from ${from}`);
console.log('wave  runs  on board  sunk  carried in (hull shots left, turrets)  fired off it');
for (let w = 1; w <= W; w++) {
  const r = waves[w];
  if (!r.runs) continue;
  console.log(`${String(w).padStart(4)}  ${String(r.runs).padStart(4)}  ${(r.out / r.runs).toFixed(2).padStart(8)}  ${(r.sunk / r.runs).toFixed(2)}  ${(r.carried / r.runs).toFixed(2)} (${r.carried ? (r.hpIn / r.carried).toFixed(1) : '-'}, ${r.carried ? (r.turretsIn / r.carried).toFixed(1) : '-'})  ${(r.shots / r.runs).toFixed(1)}`);
}
