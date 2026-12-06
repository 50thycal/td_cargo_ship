// Log v96: what the Rig Field's relief tows and the Black Strait's stealth
// aircraft and lighthouse come to over bot runs, a run on average.
//   npx vite-node tools/v3/lantern-rigs/probe.ts -- --map=rigs|lantern [--seeds=24] [--from=900] [--campaign] [--armory=rebased]
//       [--log=94] (play by an older log's rules: the game before log 96, to compare)
// Tows: relief rigs on a tow, and how many docked (stood again or mended).
// Stealth: stealth strafers and bombers sent in waves 1-10 and the boss.
// Lighthouse: shells sent at it, its hits, times put out, seconds out.
import { MAPS, type MapId } from '../../../src/v3/data/maps';
import { atLighthouse, lighthouseIndex } from '../../../src/v3/sim/game';
import { playReportRun } from '../../../src/v3/sim/mapReportPlay';
import { PLAYER_ARMORY, REBASED_ARMORY } from '../bot-fit/measure';

const args = process.argv.slice(2).filter((a) => a !== '--');
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const map = opt('map') as MapId;
if (!MAPS[map]) throw new Error('--map=<id> is required');
const n = Number(opt('seeds') ?? 24);
const from = Number(opt('from') ?? 900);
const campaign = args.includes('--campaign');
const logV = opt('log') ? Number(opt('log')) : undefined;
const armory = opt('armory') === 'player' ? PLAYER_ARMORY : opt('armory') === 'none' ? {} : REBASED_ARMORY;

const tot = { tows: 0, docked: 0, jets: 0, bombers: 0, bossJets: 0, bossBombers: 0, lampShells: 0, lampHits: 0, lampOut: 0, lampOutS: 0, won: 0 };
for (let k = 0; k < n; k++) {
  const seen = new Set<number>();
  const towing = new Set<number>();
  const docked = new Set<number>();
  const aimed = new Set<number>();
  let hp = -1;
  let out = false;
  let t = 0;
  const { digest } = playReportRun(map, from + k, {
    armory,
    ...(campaign ? { campaign } : {}),
    onStep: (g) => {
      if (logV !== undefined) g.logV = logV;
      const dt = g.t - t;
      t = g.t;
      for (const th of g.threats) {
        if (!seen.has(th.id)) {
          seen.add(th.id);
          const boss = g.wave > 10;
          if (th.kind === 'stealthJet') boss ? tot.bossJets++ : tot.jets++;
          if (th.kind === 'stealthBomber') boss ? tot.bossBombers++ : tot.bombers++;
          if (th.kind === 'rig' && th.tow !== undefined) {
            tot.tows++;
            towing.add(th.id);
          }
        }
        if (towing.has(th.id) && !docked.has(th.id) && (th.tow === undefined || th.dockT !== undefined || th.towDir !== undefined)) {
          docked.add(th.id);
          tot.docked++;
        }
        if (!th.dead && !aimed.has(th.id) && atLighthouse(g, th)) {
          aimed.add(th.id);
          tot.lampShells++;
        }
      }
      const i = lighthouseIndex(g);
      const st = g.posts[i];
      if (i >= 0 && st) {
        if (hp >= 0 && st.hp < hp) tot.lampHits++;
        hp = st.hp;
        if (st.downT > 0) {
          if (!out) tot.lampOut++;
          out = true;
          tot.lampOutS += dt;
        } else out = false;
      }
    },
  });
  if (digest.won) tot.won++;
}
const per = (v: number) => (v / n).toFixed(2);
console.log(`${map}${campaign ? ' campaign' : ' card'} ${n} runs from ${from}: won ${Math.round((tot.won / n) * 100)}%`);
console.log(`  tows ${per(tot.tows)} (docked ${per(tot.docked)}) | stealth jets ${per(tot.jets)} + boss ${per(tot.bossJets)}, bombers ${per(tot.bombers)} + boss ${per(tot.bossBombers)}`);
console.log(`  lighthouse: shells at it ${per(tot.lampShells)}, hits ${per(tot.lampHits)}, put out ${per(tot.lampOut)}, seconds out ${per(tot.lampOutS)}`);
