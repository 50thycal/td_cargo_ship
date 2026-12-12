// How Sowers' Reach's mines show, as the Test Lab card plays them (the "you"
// bot, the player's Armory, no loss limit so every run reaches the boss):
// for every mine, where it came from (a chute, a stealth bomber), whether it
// was in sight as it was laid, and how far it was from the nearest ship when
// it came into sight. Log v93's check of the player's note that the mines
// should stay out of sight until they come near a ship.
//   npx vite-node tools/v3/sowers/mine-sight.ts -- [--seeds=8] [--from=900]
import { playReportRun } from '../../../src/v3/sim/mapReportPlay';
import { PLAYER_ARMORY } from '../bot-fit/measure';
import type { Game } from '../../../src/v3/sim/game';

const args = process.argv.slice(2).filter((a) => a !== '--');
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const n = Number(opt('seeds') ?? 8);
const from = Number(opt('from') ?? 900);
type Row = { src: string; boss: boolean; laidHidden: boolean; seen: boolean; shipD?: number; hit: boolean };
const rows = new Map<string, Row>();
for (let seed = from; seed < from + n; seed++) {
  playReportRun('sowers', seed, {
    armory: PLAYER_ARMORY,
    tough: true,
    onStep: (g: Game) => {
      for (const th of g.threats) {
        if (th.kind !== 'mine') continue;
        const key = `${seed}:${th.id}`;
        let r = rows.get(key);
        if (!r) {
          r = { src: th.parent ?? 'chute', boss: g.wave > 10, laidHidden: !!th.hidden, seen: !th.hidden, hit: false };
          if (!th.hidden) r.shipD = Math.min(...g.ships.map((s) => Math.hypot(s.x - th.x, s.y - th.y)));
          rows.set(key, r);
        }
        if (!th.hidden && !r.seen) {
          r.seen = true;
          r.shipD = Math.min(...g.ships.map((s) => Math.hypot(s.x - th.x, s.y - th.y)));
        }
      }
    },
  });
}
const groups = new Map<string, Row[]>();
for (const r of rows.values()) {
  const k = `${r.boss ? 'boss ' : 'waves'} ${r.src}`;
  groups.set(k, [...(groups.get(k) ?? []), r]);
}
for (const [k, rs] of [...groups].sort()) {
  const laid = rs.filter((r) => !r.laidHidden).length;
  const ds = rs.filter((r) => r.shipD !== undefined && r.laidHidden).map((r) => r.shipD!).sort((a, b) => a - b);
  const q = (p: number) => (ds.length ? Math.round(ds[Math.floor(p * (ds.length - 1))]) : NaN);
  console.log(`${k}: ${rs.length} mines, ${laid} in sight as laid, ${rs.filter((r) => !r.seen).length} never seen; a hidden one surfaced ${q(0)} / ${q(0.25)} / ${q(0.5)} / ${q(0.75)} / ${q(1)} px from the nearest ship (min / q1 / median / q3 / max)`);
}
