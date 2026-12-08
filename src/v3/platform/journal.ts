// The campaign journal (docs/design/v3-campaign-v1.md): what the player does
// outside a run, kept on the device. A play log holds one Armory snapshot a
// run; this holds the rest: the scrap balance, the cards each run found, the
// levels bought in the menu, the Armory opened, the map chosen. Entries are
// appended in order with a running number `n`, and only the last JOURNAL_KEEP
// are kept. Each play log carries the entries since the run before it, and
// the journal goes up on its own when it changes outside a run
// (platform/playlogStore.ts). It never touches the sim or a replay.

import type { ArmoryId, ArmoryLevels } from '../data/armory';
import { CAMPAIGN_LABEL } from '../data/campaign';
import { kv } from './store';

const KEY = 'straitwatch.v3.journal';
/** Entries kept on the device (about 250 bytes each, 80 KB typically; 160 KB if every entry were the largest). */
export const JOURNAL_KEEP = 300;
/** Entries a play log carries at most (the ones since the previous run). */
export const LOG_JOURNAL_MAX = 60;

/** A card found at the end of a run: its id, a repeat or new, the scrap a
 *  repeat paid (0 for a new card, which joins at level 1). */
export interface FoundCard {
  id: ArmoryId;
  dup: boolean;
  scrap: number;
}

export interface ScrapLines {
  waves: number;
  boss: number;
  clear: number;
  firstClear: number;
  duplicates: number;
  salvage: number;
  total: number;
}

interface Base {
  /** Running number (never reused, so a reader can tell what is new). */
  n: number;
  /** ISO time. */
  at: string;
}

export type RunEnded = Base & {
  kind: 'run_ended';
  runId: string;
  map: string;
  result: 'won' | 'lost' | 'quit';
  wave: number;
  cards: FoundCard[];
  firstClear: boolean;
  /** Log v102 (the boss rounds a bonus): the run cleared its map (its last
   *  regular wave survived), whatever came after; and how its bonus went:
   *  'won' (every boss round survived: one more card) or 'lost' (it ended
   *  in a boss round after the clear: the map stays cleared). Absent on
   *  older entries: there a clear was a win. */
  cleared?: boolean;
  bonus?: 'won' | 'lost';
  scrapEarned: ScrapLines | null;
  scrapAfter: number;
  /** The run was played with the Campaign tools on and used a skip: the
   *  waves skipped, and the map if the run was left by skipping it. */
  skips?: SkipRecord;
};

/** What a run skipped (the Campaign tools: docs/design/v3-campaign-v1.md). */
export interface SkipRecord {
  skippedWaves: number[];
  skippedMaps: string[];
}

export type RunStarted = Base & {
  kind: 'run_started';
  runId: string;
  map: string;
  armory: ArmoryLevels;
  held: ArmoryLevels;
  scrap: number;
  /** The Campaign tools (Skip wave, Skip map) were on for this run. */
  tools?: true;
};

/** The one-time Armory rebase (platform/economy.ts): the Armory and the bank
 *  before and after, and what the estimator used. */
export type EconomyRebased = Base & {
  kind: 'economy_rebased';
  before: { armory: ArmoryLevels; scrap: number; cards: number };
  after: { armory: ArmoryLevels; scrap: number; cards: number };
  /** Card finds under the new rules, the new cards they make, and the
   *  lifetime Scrap the levels were rebuilt from. */
  finds: number;
  newCards: number;
  budget: number;
  focus: ArmoryId | null;
};

export type JournalEntry =
  | (Base & { kind: 'armory_opened'; scrap: number; cards: number; held: ArmoryLevels })
  | (Base & { kind: 'level_up'; card: ArmoryId; from: number; to: number; cost: number; scrapAfter: number })
  | (Base & { kind: 'map_chosen'; map: string })
  | EconomyRebased
  | RunStarted
  | RunEnded;

/** What to give `journalAdd`: an entry without its number and time. */
export type JournalInput = JournalEntry extends infer E ? (E extends Base ? Omit<E, 'n' | 'at'> : never) : never;

interface Stored {
  seq: number;
  entries: JournalEntry[];
}

function read(): Stored {
  try {
    const raw = kv.getItem(KEY);
    const s = raw ? (JSON.parse(raw) as Partial<Stored>) : null;
    if (s && Array.isArray(s.entries) && typeof s.seq === 'number') return { seq: s.seq, entries: s.entries };
  } catch {
    // unreadable: start again
  }
  return { seq: 0, entries: [] };
}

export function journalEntries(): JournalEntry[] {
  return read().entries;
}

/** Append an entry. Storage that is full or missing only loses the entry. */
export function journalAdd(input: JournalInput, at = new Date().toISOString()): JournalEntry {
  const s = read();
  const entry = { ...input, n: s.seq + 1, at } as JournalEntry;
  const next: Stored = { seq: entry.n, entries: [...s.entries, entry].slice(-JOURNAL_KEEP) };
  try {
    kv.setItem(KEY, JSON.stringify(next));
  } catch {
    // keep playing without the record
  }
  return entry;
}

export function journalClear(): void {
  try {
    kv.removeItem(KEY);
  } catch {
    // nothing to clear
  }
}

/** The Armory levels that are above 0 (a smaller record than all the cards). */
export function heldLevels(a: ArmoryLevels): ArmoryLevels {
  const out: ArmoryLevels = {};
  for (const [k, v] of Object.entries(a)) if (typeof v === 'number' && v > 0) out[k as ArmoryId] = v;
  return out;
}

/** What goes in a play log's `campaign`. */
export interface CampaignRecord {
  label: string;
  /** Present on a journal-only record (a note-style upload, no run). */
  kind?: 'journal';
  /** The scrap banked when the run started, and after it ended. */
  scrapStart?: number;
  scrapEnd?: number;
  /** The Armory cards the run found (the last result the run showed). */
  cards?: FoundCard[];
  /** The scrap the run earned, line by line, and whether it was a first clear. */
  scrapEarned?: ScrapLines | null;
  firstClear?: boolean;
  /** Log v102: the run cleared its map, and how its bonus (the boss rounds)
   *  went (RunEnded `cleared`, `bonus`). */
  cleared?: boolean;
  bonus?: 'won' | 'lost';
  /** The run was played with the Campaign tools on (its pause menu had Skip
   *  wave and Skip map), and what it skipped: so a later reader can tell a
   *  skipped run from a played one. */
  tools?: SkipRecord;
  /** Journal entries since the run before this one, up to this run's end. */
  journal?: JournalEntry[];
  /** Older entries left out of `journal` to keep the log small. */
  journalTrimmed?: number;
}

/** The campaign record for the run `runId`: the label, and, if the journal
 *  has the run's start, the scrap, the cards found and the entries since the
 *  previous run ended. Without a start (Free Play, the Test Lab, a developer
 *  run) it is the label alone. */
export function skipRecord(log: { skips?: { waves: number[]; mapSkipped?: boolean }; map: string }): SkipRecord | undefined {
  return log.skips ? { skippedWaves: [...log.skips.waves], skippedMaps: log.skips.mapSkipped ? [log.map] : [] } : undefined;
}

export function campaignFor(runId: string, entries: JournalEntry[] = journalEntries()): CampaignRecord {
  const rec: CampaignRecord = { label: CAMPAIGN_LABEL };
  const start = entries.findIndex((e) => e.kind === 'run_started' && e.runId === runId);
  if (start < 0) return rec;
  const s = entries[start] as RunStarted;
  let from = 0;
  for (let i = start - 1; i >= 0; i--) {
    if (entries[i].kind === 'run_ended') {
      from = i + 1;
      break;
    }
  }
  let ended: RunEnded | null = null;
  let to = entries.length;
  for (let i = start + 1; i < entries.length; i++) {
    const e = entries[i];
    if (e.kind === 'run_ended' && e.runId === runId) {
      ended = e;
      to = i + 1;
    }
  }
  let journal = entries.slice(from, to);
  const trimmed = Math.max(0, journal.length - LOG_JOURNAL_MAX);
  if (trimmed) journal = journal.slice(-LOG_JOURNAL_MAX);
  rec.scrapStart = s.scrap;
  if (ended) {
    rec.scrapEnd = ended.scrapAfter;
    rec.cards = ended.cards;
    rec.scrapEarned = ended.scrapEarned;
    rec.firstClear = ended.firstClear;
    if (ended.cleared !== undefined) rec.cleared = ended.cleared;
    if (ended.bonus) rec.bonus = ended.bonus;
  }
  rec.journal = journal;
  if (trimmed) rec.journalTrimmed = trimmed;
  return rec;
}
