// Where Sowers' Reach's mines go and what they do (log v99, hub
// r36-bomber-mines: "Sow further out"): for every mine, where it came from
// (a chute, a stealth bomber; in waves 1-10 or the Carpet Run), whether it
// was in sight as it was laid, how far it was from the nearest ship when it
// surfaced, and whether it blew up on a hull. The "you" bot, the rebased
// Armory, the campaign (the rebuilt map once chapter 3 is rolled out), no
// loss limit so every run reaches the boss.
//   npx vite-node tools/v3/sowers/sow-far.ts -- [--seeds=24] [--from=900] [--log=96] [--card]
import { playReportRun } from '../../../src/v3/sim/mapReportPlay';
import { REBASED_ARMORY } from '../bot-fit/measure';
import type { Game } from '../../../src/v3/sim/game';

const args = process.argv.slice(2).filter((a) => a !== '--');
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const n = Number(opt('seeds') ?? 24);
const from = Number(opt('from') ?? 900);
const logV = opt('log') ? Number(opt('log')) : undefined;
type Row = { src: string; wave: number; laidHidden: boolean; seen: boolean; shipD?: number; hit: boolean; x: number; y: number; gone: boolean };
const rows = new Map<string, Row>();
// The guided missiles a sowing bomber drops once its mines are down (log v70), by part.
const racks = new Map<string, Set<string>>();
const part = (w: number) => (w > 10 ? 'boss' : w >= 8 ? 'w8-10' : w >= 4 ? 'w4-7' : 'w1-3');
for (let seed = from; seed < from + n; seed++) {
  playReportRun('sowers', seed, {
    armory: REBASED_ARMORY,
    tough: true,
    ...(args.includes('--card') ? {} : { campaign: true }),
    onStep: (g: Game) => {
      if (logV !== undefined) g.logV = logV;
      const live = new Set<string>();
      for (const th of g.threats) {
        if (th.kind === 'guided' && th.parent === 'stealthBomber') {
          const k = part(g.wave);
          if (!racks.has(k)) racks.set(k, new Set());
          racks.get(k)!.add(`${seed}:${th.id}`);
        }
        if (th.kind !== 'mine') continue;
        const key = `${seed}:${th.id}`;
        live.add(key);
        let r = rows.get(key);
        if (!r) {
          r = { src: th.parent ?? 'chute', wave: g.wave, laidHidden: !!th.hidden, seen: !th.hidden, hit: false, x: th.x, y: th.y, gone: false };
          if (!th.hidden) r.shipD = Math.min(...g.ships.map((s) => Math.hypot(s.x - th.x, s.y - th.y)));
          rows.set(key, r);
        }
        r.x = th.x;
        r.y = th.y;
        if (!th.hidden && !r.seen) {
          r.seen = true;
          r.shipD = Math.min(...g.ships.map((s) => Math.hypot(s.x - th.x, s.y - th.y)));
        }
      }
      // A mine gone this step that blew up on a hull leaves its splash (r 46) where it was.
      for (const [key, r] of rows) {
        if (r.gone || live.has(key) || !key.startsWith(`${seed}:`)) continue;
        r.gone = true;
        r.hit = g.fx.some((f) => f.kind === 'splash' && f.r === 46 && f.age < 0.05 && Math.hypot(f.x - r.x, f.y - r.y) < 30);
      }
    },
  });
}
const groups = new Map<string, Row[]>();
for (const r of rows.values()) {
  const k = `${part(r.wave).padEnd(6)} ${r.src}`;
  groups.set(k, [...(groups.get(k) ?? []), r]);
}
console.log(`sowers ${args.includes('--card') ? 'card' : 'campaign'}${logV !== undefined ? ` log=${logV}` : ''}, ${n} seeds from ${from}`);
for (const [k, rs] of [...groups].sort()) {
  const laid = rs.filter((r) => !r.laidHidden).length;
  const ds = rs.filter((r) => r.shipD !== undefined && r.laidHidden).map((r) => r.shipD!).sort((a, b) => a - b);
  const q = (p: number) => (ds.length ? Math.round(ds[Math.floor(p * (ds.length - 1))]) : NaN);
  const hits = rs.filter((r) => r.hit).length;
  console.log(`${k}: ${(rs.length / n).toFixed(1)} a run, ${laid} of ${rs.length} in sight as laid, ${rs.filter((r) => !r.seen).length} never seen, ${hits} hit a hull (${(hits / n).toFixed(2)} a run); surfaced ${q(0.25)} / ${q(0.5)} / ${q(0.75)} px from a ship (q1 / median / q3)`);
}
for (const [k, ids] of [...racks].sort()) console.log(`${k.padEnd(6)} guided missiles off sowing bombers: ${(ids.size / n).toFixed(1)} a run`);
