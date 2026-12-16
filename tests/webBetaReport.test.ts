// The web build's player report (deploy/web-beta/api/_report.ts): counts
// from the stored records, and a page that escapes what players typed.
import { describe, expect, it } from 'vitest';
import { buildReport, reportHtml } from '../deploy/web-beta/api/_report';
import type { ErrorRecord, FeedbackRecord, RunRecord, SessionRecord } from '../deploy/web-beta/api/_schema';

const A = '3f1c2a9e-8b7d-4c6e-9a1b-2c3d4e5f6a7b';
const B = '4f1c2a9e-8b7d-4c6e-9a1b-2c3d4e5f6a7b';
const C = '5f1c2a9e-8b7d-4c6e-9a1b-2c3d4e5f6a7b';
const device = { w: 874, h: 402, dpr: 3, touch: true, ua: 'ios' };

const run = (install: string, id: string, startedAt: string, end: string | undefined, wave: number, seconds: number, picks: [string[], string][] = []): RunRecord =>
  ({
    kind: 'run',
    install,
    log: { id, v: 100, map: 'strait', seed: 1, commands: [], device, startedAt, end, summary: { wave, seconds, cleared: end === 'won', drafts: picks.map(([offered, picked], i) => ({ wave: i + 1, offered, picked })) } },
  }) as RunRecord;
const ses = (install: string, day: string, first: boolean): SessionRecord => ({ kind: 'session', install, at: `${day}T10:00:00Z`, day, build: 'b', first, device });

describe('web build player report', () => {
  const runs = [
    run(A, 'r1', '2026-12-13T10:00:00Z', 'lost', 3, 120, [[['boomerang', 'scatter', 'shrapnel'], 'boomerang']]),
    run(A, 'r2', '2026-12-14T10:00:00Z', 'won', 10, 600, [[['boomerang', 'flak', 'scatter'], 'flak']]),
    run(B, 'r3', '2026-12-13T11:00:00Z', 'quit', 1, 30),
    run(B, 'r4', '2026-12-13T11:05:00Z', undefined, 2, 60),
  ];
  const sessions = [ses(A, '2026-12-13', true), ses(A, '2026-12-14', false), ses(B, '2026-12-13', true), ses(C, '2026-12-13', true)];
  const errors: ErrorRecord[] = [
    { kind: 'error', install: A, at: '2026-12-13T10:01:00Z', build: 'b', type: 'error', message: 'TypeError: x', stack: ['v3.js:1:2'], map: 'strait', wave: 2 },
    { kind: 'error', install: B, at: '2026-12-13T11:01:00Z', build: 'b', type: 'error', message: 'TypeError: x', stack: ['v3.js:1:2'] },
  ];
  const feedback: FeedbackRecord[] = [{ kind: 'feedback', install: A, at: '2026-12-13T10:05:00Z', build: 'b', where: 'result', text: '<b>too hard</b> wave 3', map: 'strait', wave: 3 }];
  const r = buildReport({ runs, sessions, errors, feedback }, new Date('2026-12-15T00:00:00Z'));

  it('counts players, visits and runs', () => {
    expect(r.players).toBe(3);
    expect(r.newPlayers).toBe(3);
    expect(r.returningPlayers).toBe(1);
    expect(r.visitedNoRun).toBe(1);
    expect(r.runs).toBe(4);
    expect(r.minutesPlayed).toBe(13.5);
  });

  it('sums each map and each card', () => {
    expect(r.maps).toEqual([{ map: 'strait', runs: 4, players: 2, won: 1, lost: 1, quit: 1, open: 1, medianWave: 2.5, bestWave: 10, medianMinutes: 1.5 }]);
    expect(r.firstRunWaves).toEqual([{ wave: 1, players: 1 }, { wave: 3, players: 1 }]);
    expect(r.cards.find((c) => c.card === 'boomerang')).toEqual({ card: 'boomerang', offered: 2, picked: 1 });
  });

  it('groups errors by message and lists feedback', () => {
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatchObject({ message: 'TypeError: x', count: 2, players: 2 });
    expect(r.feedback[0].text).toBe('<b>too hard</b> wave 3');
  });

  it('renders a page with no script and escapes player text', () => {
    const html = reportHtml(r);
    expect(html).not.toMatch(/<script/i);
    expect(html).toContain('&lt;b&gt;too hard&lt;/b&gt;');
    expect(html).not.toContain('<b>too hard</b>');
  });
});

describe('report with mixed-up records', () => {
  it('skips a record filed under the wrong kind instead of failing', () => {
    const visit = {
      kind: 'session', install: '7a71e246-eb5e-4600-b9d8-0a63abef7a5b', at: '2026-12-13T16:48:52.407Z',
      day: '2026-12-13', build: '2026-12-13T16:48', first: true,
      device: { w: 874, h: 600, dpr: 1, touch: false, ua: 'linux' }, receivedAt: '2026-12-13T16:48:53.189Z',
    };
    const r = buildReport({ runs: [], sessions: [], errors: [visit] as never[], feedback: [visit] as never[] });
    expect(r.errors).toEqual([]);
    expect(r.feedback).toEqual([]);
    expect(() => reportHtml(r)).not.toThrow();
  });
});

describe('report split by who played', () => {
  const OWNER = '5041e930-4d6b-482d-920e-0ee61d1020b0';
  const MARKED = '6f1c2a9e-8b7d-4c6e-9a1b-2c3d4e5f6a7b';
  const BOT = '7f1c2a9e-8b7d-4c6e-9a1b-2c3d4e5f6a7b';
  const OLDBOT = '8f1c2a9e-8b7d-4c6e-9a1b-2c3d4e5f6a7b';
  const LINUX = '9f1c2a9e-8b7d-4c6e-9a1b-2c3d4e5f6a7b';
  const desk = { w: 874, h: 600, dpr: 1, touch: false, ua: 'linux' };
  const mk = (install: string, id: string, extra: Record<string, unknown> = {}, logExtra: Record<string, unknown> = {}, receivedAt = '2026-12-18T10:00:00Z') =>
    ({ kind: 'run', install, receivedAt, ...extra, log: { id, v: 100, map: 'strait', seed: 1, commands: [], device, startedAt: '2026-12-18T10:00:00Z', summary: { wave: 4, seconds: 240, cleared: false, drafts: [] }, ...logExtra } }) as unknown as RunRecord;
  const runs = [
    mk(A, 'p1', {}, { end: 'quit', left: true }),
    mk(OWNER, 'o1', {}, { end: 'lost' }),
    mk(OWNER, 'o2', {}, { end: 'quit', left: true }),
    mk(MARKED, 'o3', { owner: true }, { end: 'won' }),
    mk(BOT, 't1', { test: true }, { end: 'won' }),
    mk(OLDBOT, 't2', {}, { end: 'won', device: desk }, '2026-12-13T16:48:00Z'),
    mk(LINUX, 'p2', {}, { end: 'lost', device: desk }),
  ];
  const ownerError: ErrorRecord = { kind: 'error', install: OWNER, at: '2026-12-18T10:01:00Z', build: 'b', type: 'error', message: 'audio', stack: [] };
  const r = buildReport({ runs, sessions: [], errors: [ownerError], feedback: [] }, new Date('2026-12-19T00:00:00Z'));

  it('leaves the owner and tests out of the headline', () => {
    expect(r.players).toBe(2);
    expect(r.errors[0]).toMatchObject({ message: 'audio', players: 1 });
    expect(r.runs).toBe(2);
    expect(r.maps[0]).toMatchObject({ runs: 2, lost: 1, quit: 0, open: 1 });
  });

  it('shows the owner on his own, with a left run as unfinished', () => {
    expect(r.owner).toMatchObject({ devices: 2, runs: 3, minutesPlayed: 12 });
    expect(r.owner.maps[0]).toMatchObject({ won: 1, lost: 1, quit: 0, open: 1 });
    expect(r.tests).toEqual({ devices: 2, runs: 2 });
    const html = reportHtml(r);
    expect(html).toContain('Your own play');
    expect(html).not.toMatch(/<script/i);
  });
});
