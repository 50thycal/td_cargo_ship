// The rollout's bot check (log v79, docs/design/v3-rollout.md): the "you" bot
// plays each rolled-out map (chapter 1 from log v79, chapters 2-4 from v97)
// three ways on the same seeds and Armory:
//   card      the Test Lab map card, as the lab plays it (every weapon in the drafts)
//   chapter   the card with only its chapter's weapons dealt, as the campaign deals them
//   campaign  the campaign's own run of the map (data/rollout.ts)
// "chapter" and "campaign" are the same game, so their numbers must be
// identical; "card" differs only by the weapons its drafts deal.
//
//   npx vite-node tools/v3/rollout/compare.ts -- [--seeds=96] [--from=900] [--maps=strait,kesh]
//        [--armory=player|rebased|none] [--check]
//   --check: exit 1 if "chapter" and "campaign" differ anywhere.

import { PLAYER_ARMORY, REBASED_ARMORY } from '../bot-fit/measure';
import { MAP_ORDER, chapterOf, type MapId } from '../../../src/v3/data/maps';
import { ROLLED_OUT_CHAPTERS } from '../../../src/v3/data/rollout';
import { playReportRun, type ReportPlayOpts } from '../../../src/v3/sim/mapReportPlay';
import type { RunDigest } from '../../../src/v3/sim/mapReport';

const args = process.argv.slice(2).filter((a) => a !== '--');
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const seeds = Number(opt('seeds') ?? 96);
const from = Number(opt('from') ?? 900);
const armory = opt('armory') === 'none' ? {} : opt('armory') === 'rebased' ? REBASED_ARMORY : PLAYER_ARMORY;
const maps = (opt('maps') ? opt('maps')!.split(',') : MAP_ORDER.filter((m) => ROLLED_OUT_CHAPTERS.includes(chapterOf(m)))) as MapId[];

const ways: { name: string; o: ReportPlayOpts }[] = [
  { name: 'card', o: {} },
  { name: 'chapter', o: { chapterCards: true } },
  { name: 'campaign', o: { campaign: true } },
];

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
let differs = 0;
console.log(`seeds ${from}-${from + seeds - 1}, ${opt('armory') === 'none' ? 'no Armory' : opt('armory') === 'rebased' ? "the player's rebased Armory" : "the player's Armory"}\n`);
console.log('| Map | Way | Won | Ships lost a run | Mean end wave |');
console.log('| --- | --- | --- | --- | --- |');
for (const map of maps) {
  const by: Record<string, RunDigest[]> = {};
  for (const w of ways) {
    by[w.name] = [];
    for (let s = from; s < from + seeds; s++) by[w.name].push(playReportRun(map, s, { armory, ...w.o }).digest);
    const d = by[w.name];
    const won = d.filter((r) => r.won).length;
    const lost = sum(d.map((r) => sum(r.lost) + r.lostBonus)) / d.length;
    const wave = sum(d.map((r) => r.endWave)) / d.length;
    console.log(`| ${map} | ${w.name} | ${((100 * won) / d.length).toFixed(1)}% | ${lost.toFixed(2)} | ${wave.toFixed(2)} |`);
  }
  const same = by.chapter.every((r, i) => JSON.stringify(r) === JSON.stringify(by.campaign[i]));
  if (!same) differs++;
  console.log(`| ${map} | chapter = campaign, run for run | ${same ? 'identical' : 'DIFFERENT'} | | |`);
}
if (args.includes('--check') && differs) process.exit(1);
