// Prints the Armory economy projection (project.ts): npm run v3:armory-economy
import { ARMORY_ORDER, LEVEL_COST, SCRAP } from '../../../src/v3/data/armory';
import { MAP_ORDER, chapterOf } from '../../../src/v3/data/maps';
import { project } from './project';

console.log(`Level costs ${LEVEL_COST.slice(1).join(' / ')}; a first clear pays ${SCRAP.wave * 10 + SCRAP.boss * 3 + SCRAP.clear + SCRAP.firstClear} + ${SCRAP.duplicate} a repeat card.`);
for (const runs of [1, 2]) {
  console.log(`\n${runs === 1 ? 'Each map cleared first try' : 'One lost run (6 waves) before each win'} (mean of 2000 careers; top 3 = levels of the three highest cards)\n`);
  console.log(`maps  ch  scrap earned  cards found  held  top 3 levels      all ${ARMORY_ORDER.length} held`);
  for (const r of project(2000, runs)) {
    console.log(
      `${String(r.maps).padStart(4)}  ${chapterOf(MAP_ORDER[r.maps - 1])}  ${String(Math.round(r.scrapEarned)).padStart(12)}  ${r.cardsFound.toFixed(1).padStart(11)}  ${r.cardsHeld.toFixed(1).padStart(4)}  ${[r.top, r.second, r.third].map((x) => x.toFixed(1)).join(' / ').padEnd(16)}  ${(r.allHeld * 100).toFixed(0)}%`,
    );
  }
}
