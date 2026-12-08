// A quick bot read while tuning a map (no fun pass, no heat map, no kits):
//   npx vite-node tools/v3/map-report/quick.ts -- --map=island [--seeds=24]
//       [--armory=player|latest|plating|rebased|none] [--levels=fuse:3,magazine:5 (on top of it)] [--no-enc] [--tough] [--taste=a+b+c]
//       [--from=900] (the first seed: --from=948 reads the next 48) [--persona=you]
//       [--campaign] (the map as the campaign plays it, not its Test Lab card)
//       [--chapter-cards] (the card with only its chapter's weapons in the drafts, as the campaign deals them)
//       [--skip=1-5] (skip those waves as the player does, campaign only)
//       [--log=94] (play by an older log's rules, to read a change gated on the log's version before and after on one build)
//       [--ease='{"6":{"fire":0.8,"beats":0.7}}'] (the fresh-start easing for the map, FRESH_V102 for chapter 1 / FRESH_V103 for chapter 2, in place of its own: to tune it)
//       [--untune=needle-run:0+2,saltgate-climax:*] (leave those log v101 tuning beats out from log 103, Beat `until`: to tune log v103)
// The player's own setup today (bot refit, Dec 6): --armory=rebased --campaign --skip=1-5.
// Prints cleared % (survived wave 10: log v102's clear) and won % (every
// boss round too), ships lost per wave (over the runs that reached it) and the
// boss rounds, and the action a wave (threats on the board at a moment,
// kills a minute: log v47), in a few lines. For tuning only: the bot report (report.ts)
// is the record.
import { MAPS, chapterOf, type MapId } from '../../../src/v3/data/maps';
import { ENCOUNTERS, FRESH_V102, FRESH_V103 } from '../../../src/v3/data/encounters';
import type { AbilityId } from '../../../src/v3/data/abilities';
import { actionOf } from '../../../src/v3/sim/mapReport';
import { playReportRun } from '../../../src/v3/sim/mapReportPlay';
import { LATEST_ARMORY, PLATING_ARMORY, PLAYER_ARMORY, REBASED_ARMORY } from '../bot-fit/measure';

const args = process.argv.slice(2).filter((a) => a !== '--');
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const map = opt('map') as MapId;
if (!MAPS[map]) throw new Error('--map=<id> is required');
const n = Number(opt('seeds') ?? 24);
const easeSpec = opt('ease');
if (easeSpec) (chapterOf(map) === 2 ? FRESH_V103 : FRESH_V102)[map] = JSON.parse(easeSpec);
// --untune=needle-run:0+2,needle-heavy:* : leave those log v101 tuning beats
// (TUNE_V101, by index; * all) out from log 103, as Beat `until` does: to tune log v103.
for (const spec of (opt('untune') ?? '').split(',').filter(Boolean)) {
  const [id, idx] = spec.split(':');
  const e = ENCOUNTERS.find((x) => x.id === id);
  if (!e) throw new Error(`--untune: no encounter ${id}`);
  const added = e.beats.filter((b) => b.since === 101);
  const pick = idx === undefined || idx === '*' ? added.map((_, k) => k) : idx.split('+').map(Number);
  for (const k of pick) added[k].until = 103;
}
const a = opt('armory') ?? 'player';
const levels = Object.fromEntries((opt('levels') ?? '').split(',').filter(Boolean).map((kv) => [kv.split(':')[0], Number(kv.split(':')[1])]));
const PRESETS: Record<string, Record<string, number>> = { player: PLAYER_ARMORY, latest: LATEST_ARMORY, plating: PLATING_ARMORY, rebased: REBASED_ARMORY, none: {} };
if (!PRESETS[a]) throw new Error(`--armory=${a}: one of ${Object.keys(PRESETS).join(', ')}`);
const armory = { ...PRESETS[a], ...levels };
const persona = opt('persona');
const campaign = args.includes('--campaign');
const skipSpec = opt('skip');
const skips = skipSpec ? skipSpec.split(',').flatMap((p) => { const [x, y] = p.split('-').map(Number); return Array.from({ length: (y ?? x) - x + 1 }, (_, k) => x + k); }) : undefined;
if (skips && !campaign) throw new Error('--skip needs --campaign (a Test Lab card has no Skip wave)');
const taste = opt('taste')?.split('+') as AbilityId[] | undefined;
const tough = args.includes('--tough');
const from = Number(opt('from') ?? 900);
const logV = opt('log') ? Number(opt('log')) : undefined;
const ds = Array.from({ length: n }, (_, k) => playReportRun(map, from + k, { armory, tough, noEncounters: args.includes('--no-enc'), ...(taste ? { taste } : {}), ...(persona ? { persona } : {}), ...(campaign ? { campaign } : {}), ...(skips ? { skips } : {}), ...(args.includes('--chapter-cards') ? { chapterCards: true } : {}), ...(logV !== undefined ? { onStep: (g) => void (g.logV = logV) } : {}) }).digest);
const W = 13;
const reached = (w: number) => ds.filter((d) => d.reached.includes(w + 1));
const lost = Array.from({ length: W }, (_, w) => {
  const r = reached(w);
  return r.length ? r.reduce((s, d) => s + (d.lost[w] ?? 0), 0) / r.length : NaN;
});
const sum = (d: (typeof ds)[number], to: number) => d.lost.slice(0, to).reduce((x, y) => x + y, 0);
const won = ds.filter((d) => d.won).length / n;
// Log v102's clear rule: a map is cleared once its last regular wave (10) is
// survived; the boss rounds after it are the bonus.
const cleared = ds.filter((d) => d.won || d.reached.includes(11)).length / n;
console.log(
  `${map}${persona ? ` persona=${persona}` : ''}${campaign ? ' campaign' : ''}${args.includes('--chapter-cards') ? ' chapter-cards' : ''}${skips ? ` skip=${skipSpec}` : ''} armory=${a}${opt('levels') ? '+' + opt('levels') : ''}${tough ? ' tough' : ''}${args.includes('--no-enc') ? ' no-enc' : ''}${logV !== undefined ? ` log=${logV}` : ''}${easeSpec ? ` ease=${easeSpec}` : ''}${taste ? ` taste=${taste.join('+')}` : ''}: cleared ${Math.round(cleared * 100)}%, won ${Math.round(won * 100)}%, lost 1-10 ${(ds.reduce((s, d) => s + sum(d, 10), 0) / n).toFixed(2)}, 1-5 ${(ds.reduce((s, d) => s + sum(d, 5), 0) / n).toFixed(2)}`,
);
console.log('  per wave ' + lost.map((v, k) => `${k < 10 ? k + 1 : 'B' + (k - 9)}:${Number.isFinite(v) ? v.toFixed(2) : '-'}`).join(' '));
console.log('  reached  ' + Array.from({ length: W }, (_, w) => reached(w).length).join(' '));
const act = actionOf(ds);
console.log('  on board ' + act.onBoard.map((v, k) => `${k < 10 ? k + 1 : 'B' + (k - 9)}:${Number.isFinite(v) ? v.toFixed(1) : '-'}`).join(' '));
console.log('  kills/m  ' + act.killsMin.map((v, k) => `${k < 10 ? k + 1 : 'B' + (k - 9)}:${Number.isFinite(v) ? v.toFixed(0) : '-'}`).join(' '));
