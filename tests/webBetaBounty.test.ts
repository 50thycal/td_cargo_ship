// Playtest bounty runs (deploy/web-beta/api/_bounty.ts, docs/BOUNTY.md): the
// claim code, what the run endpoints take, and the sanity flags.
import { describe, expect, it } from 'vitest';
import {
  CODE_RE,
  WEIGHTS,
  bestFirst,
  board,
  canEnd,
  MAX_ENDS,
  projectScore,
  wavesOf,
  claimedRow,
  endedRow,
  claimCode,
  maxScore,
  normalizeBounty,
  normalizeCode,
  normalizeHandle,
  parseEnd,
  parseStart,
  refuseEnd,
  sameSecret,
  sanityFlags,
  scoreAddsUp,
  scoreClaim,
  scoreCode,
  showCode,
  standing,
  type EndBody,
  type RunRow,
  type Summary,
} from '../deploy/web-beta/api/_bounty';

const SECRET = 'test-secret-0123456789';
const install = '3f1c2a9e-8b7d-4c6e-9a1b-2c3d4e5f6a7b';
const runId = '0123456789abcdef0123456789abcdef';

/** A believable 5-wave run: ~35 s of game time a wave. */
const summary = (over: Partial<Summary> = {}): Summary => ({
  wavesCleared: 5,
  delivered: 12,
  lost: 2,
  kills: 140,
  damage: 9,
  simSeconds: 185,
  events: 0,
  weapons: ['railgun', 'gun'],
  endless: false,
  waves: [1, 2, 3, 4, 5].map((w) => ({ w, t: 37 * w, s: 600 * w + 100 * w * w, k: 28 })),
  ...over,
});
const end = (over: Partial<EndBody> = {}, s: Partial<Summary> = {}): EndBody => ({ runId, score: 6000, wave: 6, durationMs: 150_000, result: 'lost', summary: summary(s), ...over });
const ctx = { elapsedMs: 160_000, handleRunsLastHour: 1, deviceHandles: 1 };

describe('bounty score code', () => {
  it('is 8 base32 characters, fixed for a handle, bounty and score, and apart from run codes', async () => {
    const a = await scoreCode(SECRET, 'cal_van', 'POIDH1599', 12_345);
    expect(a).toMatch(CODE_RE);
    expect(await scoreCode(SECRET, 'cal_van', 'POIDH1599', 12_345)).toBe(a);
    expect(await scoreCode(SECRET, 'cal_van', 'POIDH1599', 12_346)).not.toBe(a);
    expect(await scoreCode(SECRET, 'someone', 'POIDH1599', 12_345)).not.toBe(a);
    expect(await scoreCode(SECRET, 'cal_van', null, 12_345)).not.toBe(a);
    expect(await scoreCode('another-secret-xyz', 'cal_van', 'POIDH1599', 12_345)).not.toBe(a);
  });
});

describe('bounty claim code', () => {
  it('is 8 base32 characters, the same for the same run, different for any change', async () => {
    const a = await claimCode(SECRET, runId, 'cal_van', 6000, 6);
    expect(a).toMatch(CODE_RE);
    expect(await claimCode(SECRET, runId, 'cal_van', 6000, 6)).toBe(a);
    expect(await claimCode(SECRET, runId, 'cal_van', 6001, 6)).not.toBe(a);
    expect(await claimCode(SECRET, runId, 'cal_van', 6000, 7)).not.toBe(a);
    expect(await claimCode(SECRET, runId, 'someone', 6000, 6)).not.toBe(a);
    expect(await claimCode('another-secret-xyz', runId, 'cal_van', 6000, 6)).not.toBe(a);
    expect(showCode(a)).toMatch(/^[A-Z2-7]{4}-[A-Z2-7]{4}$/);
    expect(normalizeCode(showCode(a).toLowerCase())).toBe(a);
    expect(normalizeCode('ABCD-EFG1')).toBeNull();
  });

  it('compares owner keys exactly', () => {
    expect(sameSecret('abc', 'abc')).toBe(true);
    expect(sameSecret('abc', 'abd')).toBe(false);
    expect(sameSecret('abc', 'abcd')).toBe(false);
  });
});

describe('bounty handle and tag', () => {
  it('takes a handle as typed, bare and lower case', () => {
    expect(normalizeHandle('@Cal_Van')).toBe('cal_van');
    expect(normalizeHandle('  calvinbuilding ')).toBe('calvinbuilding');
    expect(normalizeHandle('https://x.com/CalvinBuilding?s=20')).toBe('calvinbuilding');
    expect(normalizeHandle('twitter.com/abc')).toBe('abc');
    expect(normalizeHandle('')).toBeNull();
    expect(normalizeHandle('has space')).toBeNull();
    expect(normalizeHandle('waytoolonghandle123')).toBeNull();
    expect(normalizeHandle('<script>')).toBeNull();
    expect(normalizeBounty('poidh1599')).toBe('POIDH1599');
    expect(normalizeBounty('../x')).toBeNull();
  });
});

describe('run start and end bodies', () => {
  const start = (o: Record<string, unknown> = {}) => JSON.stringify({ handle: '@Cal', install, map: 'strait', build: '2026-12-20T03:00', ...o });
  it('takes a start, and turns away junk', () => {
    const ok = parseStart(start({ bountyId: 'poidh1599', owner: true }));
    expect(ok.ok && ok.value).toMatchObject({ handle: 'cal', bountyId: 'POIDH1599', owner: true });
    // No handle yet: the run is logged for the device, to claim later.
    const anon = parseStart(JSON.stringify({ install, map: 'strait', build: '2026-12-20T03:00' }));
    expect(anon.ok && anon.value.handle).toBe(null);
    expect(parseStart(start({ handle: null })).ok).toBe(true);
    for (const bad of [start({ handle: '' }), start({ install: 'x' }), start({ email: 'a' }), start({ owner: false }), start({ bountyId: '!!' }), 'nope', '[]'])
      expect(parseStart(bad).ok).toBe(false);
  });
  it('takes an end, and turns away junk', () => {
    expect(parseEnd(JSON.stringify(end())).ok).toBe(true);
    for (const o of [{ runId: 'x' }, { score: -1 }, { score: 1.5 }, { wave: 0 }, { result: 'cheated' }, { extra: 1 }])
      expect(parseEnd(JSON.stringify({ ...end(), ...o })).ok).toBe(false);
    expect(parseEnd(JSON.stringify({ ...end(), summary: { ...summary(), secret: 1 } })).ok).toBe(false);
    expect(parseEnd(JSON.stringify({ ...end(), summary: { ...summary(), waves: [{ w: 1, t: 1, s: 1 }] } })).ok).toBe(false);
  });
});

describe('run end rules', () => {
  const row = (o: Partial<RunRow> = {}): RunRow => ({ runId, handle: 'cal', bountyId: null, install, map: 'strait', build: 'b', startedAt: '2026-12-20T00:00:00Z', ...o });
  it('ends a lost run once; a run banked between waves, left, or carried into Endless ends again further on', () => {
    expect(canEnd(row(), end()).ok).toBe(true);
    expect(canEnd(row({ endedAt: 'x', result: 'lost', score: 6000, wave: 6, codes: ['A'] }), end()).ok).toBe(false);
    const won = row({ endedAt: 'x', result: 'won', score: 30_000, wave: 10, codes: ['A'] });
    expect(canEnd(won, end({ wave: 12, score: 34_000 })).ok).toBe(true);
    expect(canEnd(won, end({ wave: 10, score: 30_000 })).ok).toBe(false);
    expect(canEnd(won, end({ wave: 12, score: 1 })).ok).toBe(false);
    expect(canEnd({ ...won, codes: Array(MAX_ENDS).fill('A') }, end({ wave: 14, score: 40_000 })).ok).toBe(false);
    // Banked after wave 4 ('quit'): the next wave's bank and the real end go on.
    const banked = row({ endedAt: 'x', result: 'quit', score: 4_000, wave: 4, codes: ['A'] });
    expect(canEnd(banked, end({ wave: 5, score: 5_200 })).ok).toBe(true);
    expect(canEnd(banked, end({ wave: 4, score: 4_000 })).ok).toBe(false);
    expect(canEnd(banked, end({ wave: 6, score: 100 })).ok).toBe(false);
  });

  it('counts a later end of a banked run in full; only Endless keeps the score at the clear', () => {
    const r = row({ bountyId: null });
    const first = endedRow(r, end({ wave: 4, score: 4_000, result: 'quit' }, { wavesCleared: 3, waves: [] }), 'A', [], 120_000, 1);
    const later = endedRow(first, end({ wave: 8, score: 12_000, result: 'lost' }, { wavesCleared: 7, waves: [] }), 'B', [], 300_000, 2);
    expect(later.boardScore).toBe(12_000);
    expect(wavesOf(later)).toBe(7);
    expect(later.codes).toEqual(['A', 'B']);
  });
  it('refuses an end faster than anyone can play the waves', () => {
    expect(refuseEnd(5_000, summary())).toBe('too fast');
    expect(refuseEnd(60_000, summary())).toBeNull();
    // A run lost in wave 1 can end at once.
    expect(refuseEnd(2_000, summary({ wavesCleared: 0, waves: [] }))).toBeNull();
  });
});

describe('sanity flags', () => {
  it('leaves a believable run clean', () => {
    expect(sanityFlags(end(), ctx)).toEqual([]);
  });
  it('flags a run under the floor time', () => {
    expect(sanityFlags(end(), { ...ctx, elapsedMs: 40_000 })).toContain('too_fast');
  });
  it('flags more game time than 2x speed allows, and game waves too short', () => {
    expect(sanityFlags(end({}, { simSeconds: 400 }), ctx)).toContain('faster_than_game');
    expect(sanityFlags(end({}, { simSeconds: 50 }), ctx)).toContain('short_waves');
  });
  it('flags no damage over many waves', () => {
    expect(sanityFlags(end({}, { damage: 0, lost: 0 }), ctx)).toContain('no_damage');
    expect(sanityFlags(end({}, { damage: 0, lost: 1 }), ctx)).not.toContain('no_damage');
  });
  it("flags a score that doesn't add up", () => {
    expect(sanityFlags(end({ score: 999_999 }), ctx)).toContain('score_mismatch');
    // Below the last wave's score.
    expect(sanityFlags(end({ score: 1000 }), ctx)).toContain('score_mismatch');
    expect(scoreAddsUp(6000, 6, summary())).toBe(true);
    expect(maxScore(summary(), 6)).toBe(200 * 21 + 12 * 1200);
  });
  it('flags a game clock past the server, many runs and shared devices', () => {
    expect(sanityFlags(end({ durationMs: 400_000 }), ctx)).toContain('duration_mismatch');
    expect(sanityFlags(end(), { ...ctx, handleRunsLastHour: 25 })).toContain('many_runs');
    expect(sanityFlags(end(), { ...ctx, deviceHandles: 4 })).toContain('shared_device');
  });
  it('sorts best first', () => {
    const a = { score: 10 } as RunRow;
    const b = { score: 20 } as RunRow;
    expect([a, b].sort(bestFirst)[0]).toBe(b);
  });
});

describe('bounty score (maps 1-5)', () => {
  let n = 0;
  const ran = (handle: string, map: string, o: { score: number; cleared?: boolean; boss?: boolean; cards?: string[]; owner?: true; test?: true }): RunRow => {
    const id = (n++).toString(16).padStart(32, '0');
    const row: RunRow = { runId: id, handle, bountyId: 'B1', install, map, build: 'b', startedAt: '2026-12-22T00:00:00Z', ...(o.owner ? { owner: true } : {}), ...(o.test ? { test: true } : {}) };
    const waves = o.cleared ? 10 : 4;
    const e = end({ score: o.score, wave: o.boss ? 13 : waves + 1, result: o.boss ? 'won' : 'lost' }, { wavesCleared: waves, cleared: o.cleared, boss: o.boss, cards: o.cards, waves: [] });
    return endedRow(row, e, 'AAAAAAAA', [], 600_000, Date.parse('2026-12-22T00:10:00Z'));
  };

  it('adds clears, bosses, new cards and best scores, as the formula says', () => {
    const rows = [
      ran('ann', 'strait', { score: 30_000, cleared: true, boss: true, cards: ['warhead'] }),
      ran('ann', 'strait', { score: 12_000 }),
      ran('ann', 'kesh', { score: 28_000, cleared: true, boss: true, cards: ['hull', 'warhead'] }),
      ran('ann', 'marrow', { score: 31_000, cleared: true, cards: ['supply'] }),
      ran('ann', 'gauntlet', { score: 12_000 }),
    ];
    const s = standing('ann', rows);
    // Waves: 10 on strait (its best run), 10 on kesh, 10 on marrow, 4 on gauntlet.
    expect(s).toMatchObject({ waves: 34, mapsCleared: 3, bosses: 2, cards: 3, points: 10_100 });
    expect(s.score).toBe(34 * WEIGHTS.wave + 3 * WEIGHTS.mapCleared + 2 * WEIGHTS.bossBeaten + 3 * WEIGHTS.card + 10_100);
    expect(s.score).toBe(27_000);
  });

  it('counts each wave once per map: replaying early waves adds nothing', () => {
    const once = standing('fay', [ran('fay', 'strait', { score: 5_000 })]);
    const again = standing('fay', [ran('fay', 'strait', { score: 5_000 }), ran('fay', 'strait', { score: 5_000 }), ran('fay', 'strait', { score: 4_000 })]);
    expect(once.waves).toBe(4);
    expect(again.waves).toBe(4);
    expect(again.score).toBe(once.score);
  });

  it('projects the score a run in play would make, the way standing counts it', () => {
    const before = standing('gus', [ran('gus', 'strait', { score: 30_000, cleared: true })]);
    // A first run on kesh, 6 waves in at 9,000 points.
    const mid = projectScore(before, 'kesh', { wavesCleared: 6, score: 9_000, cleared: false });
    expect(mid).toBe(before.score + 6 * WEIGHTS.wave + 900);
    // Replaying strait's early waves below its best adds nothing.
    expect(projectScore(before, 'strait', { wavesCleared: 5, score: 10_000, cleared: false })).toBe(before.score);
    // A map past 5 adds nothing.
    expect(projectScore(before, 'island', { wavesCleared: 10, score: 99_000, cleared: true })).toBe(before.score);
  });

  it('counts any of maps 1-5 in any order: map 3 cleared before map 1 counts', () => {
    const s = standing('bob', [ran('bob', 'marrow', { score: 40_000, cleared: true, boss: true, cards: ['x'] }), ran('bob', 'strait', { score: 9_000 })]);
    expect(s).toMatchObject({ waves: 14, mapsCleared: 1, bosses: 1, cards: 1, points: 4_900 });
    expect(s.score).toBe(14 * WEIGHTS.wave + WEIGHTS.mapCleared + WEIGHTS.bossBeaten + WEIGHTS.card + 4_900);
  });

  it('comes with the record of the score it stands for, and none for a score of 0', async () => {
    const s = standing('ann', [ran('ann', 'kesh', { score: 20_000, cleared: true })]);
    const c = await scoreClaim(SECRET, null, s, Date.parse('2026-12-22T03:00:00Z'));
    expect(c?.code).toBe(await scoreCode(SECRET, 'ann', null, s.score));
    expect(c?.record).toMatchObject({ handle: 'ann', bounty: null, score: 5_000, waves: 10, mapsCleared: 1, at: '2026-12-22T03:00:00.000Z' });
    expect(await scoreClaim(SECRET, null, standing('nobody', []), 0)).toBeNull();
  });

  it('ignores maps past 5', () => {
    expect(standing('cy', [ran('cy', 'island', { score: 50_000, cleared: true })]).score).toBe(0);
  });

  it('keeps the score at the clear when the run goes on into Endless', () => {
    const r = ran('dee', 'strait', { score: 30_000, cleared: true });
    const more = endedRow(r, end({ runId: r.runId, score: 90_000, wave: 25, result: 'lost' }, { wavesCleared: 24, endless: true, waves: [] }), 'BBBBBBBB', [], 900_000, Date.now());
    expect(more.boardScore).toBe(30_000);
    expect(standing('dee', [more]).points).toBe(3_000);
  });

  it("won't take a clear without wave 10, or a boss without the clear", () => {
    const row: RunRow = { runId, handle: 'eve', bountyId: null, install, map: 'strait', build: 'b', startedAt: 'x' };
    const fake = endedRow(row, end({ wave: 4 }, { wavesCleared: 3, cleared: true, boss: true }), 'C', [], 1, 1);
    expect(fake.cleared).toBeUndefined();
    expect(fake.boss).toBeUndefined();
  });

  it('ranks the board best first, owner and test runs left out', () => {
    const rows = [
      ran('ann', 'strait', { score: 30_000, cleared: true }),
      ran('bob', 'strait', { score: 20_000 }),
      ran('cal', 'strait', { score: 99_000, cleared: true, boss: true, owner: true }),
      ran('tst', 'strait', { score: 99_000, cleared: true, boss: true, test: true }),
    ];
    expect(board(rows).map((s) => s.handle)).toEqual(['ann', 'bob']);
    expect(board(rows, true).map((s) => s.handle)).toEqual(['cal', 'tst', 'ann', 'bob']);
  });
});

describe('runs played before a handle was added', () => {
  const at = Date.parse('2026-12-22T01:00:00Z');
  const anonRow = (over: Partial<RunRow> = {}): RunRow => ({ runId, handle: null, bountyId: null, install, map: 'strait', build: 'b', startedAt: '2026-12-22T00:00:00Z', ...over });
  const ended = (over: Partial<RunRow> = {}) => endedRow(anonRow(over), end({ score: 31_000, wave: 11, result: 'won' }, { wavesCleared: 10, cleared: true, waves: [] }), null, [], 600_000, at - 60_000);

  it('ends without a code, and counts for nobody', () => {
    const row = ended();
    expect(row.code).toBeUndefined();
    expect(row.cleared).toBe(true);
    expect(board([row])).toEqual([]);
  });

  it('is attached to the handle its device adds, with a code for that handle, once', () => {
    const row = ended();
    const claimed = claimedRow(row, install, 'cal', 'BBBBBBBB', at);
    expect(claimed).toMatchObject({ handle: 'cal', code: 'BBBBBBBB', claimedAt: '2026-12-22T01:00:00.000Z', cleared: true, durationMs: 600_000 });
    expect(standing('cal', [claimed!]).mapsCleared).toBe(1);
    // A run with a handle never moves; another device can't take it.
    expect(claimedRow(claimed!, install, 'bob', 'CCCCCCCC', at)).toBe(null);
    expect(claimedRow(row, '00000000-0000-4000-8000-000000000000', 'bob', 'CCCCCCCC', at)).toBe(null);
  });

  it('attaches a run still being played, which gets its code at its end', () => {
    const claimed = claimedRow(anonRow(), install, 'cal', null, at);
    expect(claimed).toMatchObject({ handle: 'cal' });
    expect(claimed!.code).toBeUndefined();
  });
});
