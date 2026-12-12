// The one-time Armory rebase on example saves (examples.ts): what the player
// holds now (earned under the old economy) and what the rebase gives them
// under the new one.
//
//   npm run v3:armory-rebase
import { ARMORY_ORDER, armoryLevel, type ArmoryLevels } from '../../../src/v3/data/armory';
import { planRebase } from '../../../src/v3/platform/economy';
import { EXAMPLES } from './examples';

const show = (a: ArmoryLevels) =>
  ARMORY_ORDER.filter((id) => armoryLevel(a, id) > 0)
    .sort((x, y) => armoryLevel(a, y) - armoryLevel(a, x) || ARMORY_ORDER.indexOf(x) - ARMORY_ORDER.indexOf(y))
    .map((id) => `${id} ${armoryLevel(a, id)}`)
    .join(', ');

{
  for (const e of EXAMPLES) {
    const p = planRebase(e.input);
    console.log(`\n${e.name}`);
    console.log(`  before: ${ARMORY_ORDER.filter((id) => armoryLevel(e.input.armory, id) > 0).length} cards, bank ${e.input.scrap}: ${show(e.input.armory)}`);
    console.log(`  budget ${p.budget} scrap, ${p.finds} finds (was ${e.input.cards}), ${p.newCards} cards kept, focus ${p.focus}`);
    console.log(`  after:  ${p.newCards} cards, bank ${p.scrap}: ${show(p.armory)}`);
  }
}
