// Log v93: Focus by the skill bot (sim/bot.ts), the one bot that holds the
// Focus button (the "you" bot of the map report and the combo sweep never
// does, so it cannot see a Focus change at all). Campaign runs, Focus dealt
// in every draft until MAX and first in its wishes, the player's Armory; prints won, waves reached,
// ships lost and the Focus level reached. Run it on a build before and
// after a Focus change.
//   npx vite-node tools/v3/combo-sweep/focus-skill.ts -- <map> [seeds=48] [skill=sharp]
import { Bot, SKILLS } from '../../../src/v3/sim/bot';
import { ABILITY_MAX, ABILITY_ORDER } from '../../../src/v3/data/abilities';
import { createGame, step } from '../../../src/v3/sim/game';
import { PLAYER_ARMORY } from '../bot-fit/measure';
import type { MapId } from '../../../src/v3/data/mapTypes';

const [map = 'strait', n = '48', skill = 'sharp'] = process.argv.slice(2).filter((a) => a !== '--');
const prefer = ['focus' as const, ...ABILITY_ORDER.filter((a) => a !== 'focus')];
/** A campaign run with Focus dealt in every draft until it is at MAX. */
function play(seed: number) {
  const g = createGame(map as MapId, seed, undefined, undefined, PLAYER_ARMORY);
  const bot = new Bot({ ...SKILLS[skill], prefer }, seed);
  let slow = 0;
  for (let i = 0; i < 60 * 60 * 30; i++) {
    if (g.phase === 'draft' && (g.levels.focus ?? 0) < ABILITY_MAX && !g.offer.includes('focus')) g.offer = ['focus', ...g.offer.slice(1)];
    bot.act(g);
    if (g.phase === 'won' || g.phase === 'lost') break;
    if (g.focusing) slow += 1 / 30;
    step(g, 1 / 30);
  }
  const lost = g.history.length ? g.history[g.history.length - 1].lost : 0;
  return { won: g.phase === 'won', wave: g.wave, lost, levels: g.levels, slow };
}
const runs = Array.from({ length: Number(n) }, (_, i) => play(900 + i));
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
console.log(
  JSON.stringify({
    map,
    skill,
    seeds: runs.length,
    won: +mean(runs.map((r) => (r.won ? 1 : 0))).toFixed(2),
    wave: +mean(runs.map((r) => r.wave)).toFixed(2),
    lost: +mean(runs.map((r) => r.lost)).toFixed(2),
    focus2: runs.filter((r) => (r.levels.focus ?? 0) >= 2).length,
    slowS: +mean(runs.map((r) => r.slow)).toFixed(1),
  }),
);
