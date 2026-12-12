// Prints the Armory economy projection (project.ts): npm run v3:armory-economy
import { ARMORY_ORDER, LEVEL_COST, SCRAP } from '../../../src/v3/data/armory';
import { MAP_ORDER, chapterOf } from '../../../src/v3/data/maps';
import { project } from './project';

console.log(
  `Scrap ${SCRAP.wave} a wave, ${SCRAP.boss} a boss round, ${SCRAP.clear} a clear, ${SCRAP.firstClear} a first clear, ${SCRAP.duplicate} a repeat card. ` +
    `Level costs ${LEVEL_COST.slice(1).join(' / ')}; a first clear pays ${SCRAP.wave * 10 + SCRAP.boss * 3 + SCRAP.clear + SCRAP.firstClear} + ${SCRAP.duplicate} a repeat card.`,
);
for (const runs of [1, 2]) {
  const rows = project(2000, runs);
  console.log(`\n${runs === 1 ? 'Each map cleared first try' : 'One lost run (6 waves) before each win'} (mean of 2000 careers; top 3 = levels of the three highest cards)\n`);
  console.log(`maps  ch  scrap earned  cards found  held  top 3 levels      all ${ARMORY_ORDER.length} held  a card at 5`);
  for (const r of rows) {
    console.log(
      `${String(r.maps).padStart(4)}  ${chapterOf(MAP_ORDER[r.maps - 1])}  ${String(Math.round(r.scrapEarned)).padStart(12)}  ${r.cardsFound.toFixed(1).padStart(11)}  ${r.cardsHeld.toFixed(1).padStart(4)}  ${[r.top, r.second, r.third].map((x) => x.toFixed(1)).join(' / ').padEnd(16)}  ${`${(r.allHeld * 100).toFixed(0)}%`.padStart(11)}  ${(r.maxed * 100).toFixed(0)}%`,
    );
  }
  const half = rows.find((r) => r.maxed >= 0.5);
  console.log(`First card at level 5: map ${half ? half.maps : 'none'} (half of the careers by then).`);
}

// Play time (rough). The logs: a run lasts about 8-9 minutes (a lost run is
// shorter, a clear with its boss rounds longer); a player takes about 1.5-2
// runs a map. Menus and the Armory add about a minute a run.
const MAPS = MAP_ORDER.length;
console.log(`\nPlay time for ${MAPS} maps (rough): 8-9 min a run + ~1 min of menus, 1.5-2 runs a map`);
for (const runsPerMap of [1.5, 2]) {
  const lo = (MAPS * runsPerMap * 9) / 60;
  const hi = (MAPS * runsPerMap * 10) / 60;
  console.log(`  ${runsPerMap} runs a map: ${lo.toFixed(1)}-${hi.toFixed(1)} hours`);
}
