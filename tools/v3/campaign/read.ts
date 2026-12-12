// Read a campaign pass back (docs/design/v3-campaign-v1.md): the journal
// entries carried by the play logs and the journal records, merged into one
// timeline, plus one line a run.
//
//   curl <deployment>/api/playlog?all=1&limit=50 > logs.json     (or any log file)
//   npx vite-node tools/v3/campaign/read.ts -- logs.json [--label=V1] [--json]
//
// logs.json is one log or an array of them. Records of another campaign label
// are left out (`--label=V1`; default: every label, each under its own heading).

import { readFileSync } from 'node:fs';
import { logCleared, type PlayLog } from '../../../src/v3/sim/playlog';
import type { JournalEntry } from '../../../src/v3/platform/journal';

const args = process.argv.slice(2).filter((a) => a !== '--');
const file = args.find((a) => !a.startsWith('--'));
if (!file) throw new Error('usage: read.ts logs.json [--label=V1] [--json]');
const want = args.find((a) => a.startsWith('--label='))?.slice('--label='.length);
const raw = JSON.parse(readFileSync(file, 'utf8')) as PlayLog | PlayLog[];
const logs = (Array.isArray(raw) ? raw : [raw]).filter((l) => l?.campaign && (!want || l.campaign.label === want));

/** A journal entry is the same one wherever it was carried: its number and time. */
const byLabel = new Map<string, Map<string, JournalEntry>>();
for (const l of logs) {
  const label = l.campaign!.label;
  const m = byLabel.get(label) ?? new Map<string, JournalEntry>();
  for (const e of l.campaign!.journal ?? []) m.set(`${e.n}@${e.at}`, e);
  byLabel.set(label, m);
}

const levels = (a: Record<string, number | undefined>) =>
  Object.entries(a)
    .map(([k, v]) => `${k} ${v}`)
    .join(', ') || 'none';

function line(e: JournalEntry): string {
  switch (e.kind) {
    case 'armory_opened':
      return `Armory opened: ${e.scrap} scrap, ${e.cards} cards found; holds ${levels(e.held)}`;
    case 'level_up':
      return `level up ${e.card} ${e.from} -> ${e.to} for ${e.cost}; scrap after ${e.scrapAfter}`;
    case 'economy_rebased':
      return `Armory rebased to the new economy: ${levels(e.before.armory)} (${e.before.scrap} scrap) -> ${levels(e.after.armory)} (${e.after.scrap} scrap); ${e.finds} finds, ${e.newCards} new cards, budget ${e.budget}, focus ${e.focus ?? 'none'}`;
    case 'map_chosen':
      return `map chosen: ${e.map}`;
    case 'run_started':
      return `run started ${e.runId} on ${e.map}: took ${levels(e.armory)}; scrap ${e.scrap}`;
    case 'run_ended': {
      const cards = e.cards.map((c) => `${c.id}${c.dup ? ` (repeat +${c.scrap})` : ' (new)'}`).join(', ') || 'none';
      const s = e.scrapEarned;
      const earned = s ? `+${s.total} (waves ${s.waves}, boss ${s.boss}, clear ${s.clear}, first ${s.firstClear}, repeats ${s.duplicates}, salvage ${s.salvage})` : 'none';
      // Log v102: a run lost in the boss rounds after wave 10 still cleared
      // its map (the boss rounds a bonus).
      const clear = e.cleared === undefined ? '' : e.bonus === 'won' ? ' (cleared, bonus won)' : e.bonus === 'lost' ? ` (cleared, bonus lost in boss round ${e.wave - 10})` : e.cleared ? ' (cleared)' : '';
      return `run ended ${e.runId}: ${e.result} wave ${e.wave}${clear}${e.firstClear ? '; first clear' : ''}; cards ${cards}; scrap ${earned}; scrap after ${e.scrapAfter}`;
    }
  }
}

if (args.includes('--json')) {
  console.log(JSON.stringify(Object.fromEntries([...byLabel].map(([k, m]) => [k, [...m.values()].sort((a, b) => a.at.localeCompare(b.at))])), null, 1));
} else {
  for (const [label, m] of byLabel) {
    console.log(`== Campaign ${label}: ${m.size} journal entries, ${logs.filter((l) => l.campaign!.label === label && !l.notesOnly).length} run logs, ${logs.filter((l) => l.notesOnly && l.campaign!.kind !== 'journal').length} notes`);
    for (const e of [...m.values()].sort((a, b) => a.at.localeCompare(b.at))) console.log(`${e.at.slice(0, 19)}  ${line(e)}`);
    console.log('-- runs');
    for (const l of logs.filter((x) => x.campaign!.label === label && !x.notesOnly)) {
      const c = l.campaign!;
      console.log(`${l.id} ${l.map} ${l.end ?? 'in progress'}${l.end === 'lost' && logCleared(l) ? ' (map cleared, bonus lost)' : ''}${c.scrapStart !== undefined ? `; scrap ${c.scrapStart} -> ${c.scrapEnd ?? '?'}` : ''}${c.cards ? `; ${c.cards.length} cards` : ''}`);
    }
  }
}
