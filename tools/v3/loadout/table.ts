// Prints the recommendation table (src/v3/data/recommendedLoadout.ts) as a
// markdown table, for the design doc:
//   npx vite-node tools/v3/loadout/table.ts
import { ARMORY, type ArmoryId } from '../../../src/v3/data/armory';
import { MAPS, MAP_ORDER, chapterOf } from '../../../src/v3/data/maps';
import { RECOMMENDED_BY_MAP } from '../../../src/v3/data/recommendedLoadout';

const f = (cs: { id: ArmoryId; won: number }[]) => cs.map((c) => `${ARMORY[c.id].name} ${Math.round(c.won * 100)}%`).join(', ');
console.log('| Map | Ch | Seeds | No Armory | Gun | Hull | Supply |\n| --- | --- | --- | --- | --- | --- | --- |');
for (const m of MAP_ORDER) {
  const r = RECOMMENDED_BY_MAP[m];
  if (!r) continue;
  console.log(`| ${MAPS[m].name} | ${chapterOf(m)} | ${r.seeds} | ${Math.round(r.base * 100)}% | ${f(r.gun)} | ${f(r.hull)} | ${f(r.supply)} |`);
}
