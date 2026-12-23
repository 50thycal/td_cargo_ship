// The read-only claim check (deploy/web-beta/api/_check.ts): which hosts may
// answer, and the facts it reports for a handle.
import { describe, expect, it } from 'vitest';
import { checkFacts, isCheckHost } from '../deploy/web-beta/api/_check';
import { standing, type RunRow } from '../deploy/web-beta/api/_bounty';

describe('claim check host gate', () => {
  it('answers on a deployment URL (behind Vercel Authentication)', () => {
    expect(isCheckHost('straitwatch-pq2omozdr-50cals-projects.vercel.app', null)).toBe(true);
    expect(isCheckHost('straitwatch-pq2omozdr-50cals-projects.vercel.app', 'straitwatch-pq2omozdr-50cals-projects.vercel.app')).toBe(true);
  });
  it('never answers on the public domains or branch aliases', () => {
    for (const h of ['straitwatch-game.vercel.app', 'straitwatch-lake.vercel.app', 'straitwatch-50cals-projects.vercel.app', 'straitwatch-git-main-50cals-projects.vercel.app', 'straitwatch-git-claude-x-50cals-projects.vercel.app', 'evil.example', '', 'straitwatch-pq2omozdr-50cals-projects.vercel.app.evil.example']) {
      expect(isCheckHost(h, null)).toBe(false);
    }
    expect(isCheckHost(null, null)).toBe(false);
  });
  it('refuses when the forwarded host differs', () => {
    expect(isCheckHost('straitwatch-pq2omozdr-50cals-projects.vercel.app', 'straitwatch-game.vercel.app')).toBe(false);
  });
});

const row = (over: Partial<RunRow>): RunRow => ({
  runId: '0123456789abcdef0123456789abcdef',
  handle: 'gm_test',
  bountyId: 'HOMEWATERS1',
  install: '3f1c2a9e-8b7d-4c6e-9a1b-2c3d4e5f6a7b',
  map: 'strait',
  build: 'b',
  startedAt: '2026-12-23T03:00:00.000Z',
  ...over,
});

describe('claim check facts', () => {
  it('counts runs, flags, devices and other handles', () => {
    const rows = [
      row({ endedAt: '2026-12-23T03:05:00.000Z', result: 'lost', score: 4000, wave: 4, flags: ['too_fast', 'many_runs'] }),
      row({ runId: 'f'.repeat(32), startedAt: '2026-12-23T04:00:00.000Z', endedAt: '2026-12-23T04:06:00.000Z', result: 'lost', score: 3000, wave: 3, flags: ['too_fast'] }),
      row({ runId: 'e'.repeat(32), startedAt: '2026-12-23T05:00:00.000Z' }),
    ];
    const devices = [{ device: '3f1c2a9e', runs: 3, handles: ['gm_other', 'gm_test'], playLogs: ['beta/runs/x/a.json'] }];
    const f = checkFacts('gm_test', 'HOMEWATERS1', rows, standing('gm_test', rows), devices);
    expect(f.runs).toBe(3);
    expect(f.runsEnded).toBe(2);
    expect(f.runsOpen).toBe(1);
    expect(f.flaggedRuns).toBe(2);
    expect(f.flags).toEqual({ too_fast: 2, many_runs: 1 });
    expect(f.devices).toBe(1);
    expect(f.otherHandles).toEqual(['gm_other']);
    expect(f.playLogsShared).toBe(1);
    expect(f.firstRun).toBe('2026-12-23T03:00:00.000Z');
    expect(f.lastRun).toBe('2026-12-23T05:00:00.000Z');
  });
});
