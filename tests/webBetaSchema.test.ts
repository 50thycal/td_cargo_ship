// The web beta's log endpoint schema (deploy/web-beta/api/_schema.ts): what
// is taken, what is turned away, where it is kept, and the rate limiter.
import { describe, expect, it } from 'vitest';
import { Limiter, MAX_BYTES, parseRecord, recordPath } from '../deploy/web-beta/api/_schema';

const install = '3f1c2a9e-8b7d-4c6e-9a1b-2c3d4e5f6a7b';
const log = { id: 'v3-abc-123', v: 97, map: 'strait', seed: 42, firstWave: 1, build: '2026-12-06T15:20', armory: {}, commands: [[10, 't', 100, 200]], device: { w: 874, h: 402, dpr: 3, touch: true, ua: 'ios' } };
const run = (over: Record<string, unknown> = {}, logOver: Record<string, unknown> = {}) => JSON.stringify({ kind: 'run', install, log: { ...log, ...logOver }, ...over });
const fb = (over: Record<string, unknown> = {}) => JSON.stringify({ kind: 'feedback', install, at: '2026-12-06T15:20:01.123Z', build: '2026-12-06T15:20', where: 'pause', text: 'Wave 4 felt hard', map: 'strait', wave: 4, ...over });

describe('web beta log schema', () => {
  it('takes a run log and feedback', () => {
    expect(parseRecord(run()).ok).toBe(true);
    expect(parseRecord(fb()).ok).toBe(true);
    expect(parseRecord(fb({ map: undefined, wave: undefined })).ok).toBe(true);
  });

  it('turns away junk, extra fields, notes and personal data', () => {
    const bad = (t: string) => expect(parseRecord(t).ok).toBe(false);
    bad('not json');
    bad('[]');
    bad(run({ install: 'me@example.com' }));
    bad(run({ install: '00000000-0000-0000-0000-000000000000' }));
    bad(run({ email: 'x' }));
    bad(run({}, { notes: [{ text: 'hi' }] }));
    bad(run({}, { device: { ...log.device, ua: 'Mozilla/5.0 (iPhone)' } }));
    bad(run({}, { device: { ...log.device, ip: '1.2.3.4' } }));
    bad(run({}, { id: '../../etc' }));
    bad(run({}, { commands: 'x' }));
    bad(fb({ text: '' }));
    bad(fb({ text: 'x'.repeat(2001) }));
    bad(fb({ where: 'lab' }));
    bad(fb({ name: 'Cal' }));
    bad(JSON.stringify({ kind: 'other', install }));
    const big = parseRecord('x'.repeat(MAX_BYTES + 1));
    expect(big.ok || big.status).toBe(413);
  });

  it('keeps each kind under its own prefix', () => {
    const r = parseRecord(run());
    const f = parseRecord(fb());
    if (!r.ok || !f.ok) throw new Error('parse');
    expect(recordPath(r.record)).toBe(`beta/runs/${install}/v3-abc-123.json`);
    expect(recordPath(f.record, Date.UTC(2026, 11, 6, 15, 20), 'abc123')).toBe(`beta/feedback/${install}/2026-12-06T15-20-00-000Z-abc123.json`);
  });

  it('takes a visit and an error report, strictly', () => {
    const device = { w: 874, h: 402, dpr: 3, touch: true, ua: 'ios' };
    const ses = (over: Record<string, unknown> = {}) => JSON.stringify({ kind: 'session', install, at: '2026-12-13T16:00:00.000Z', day: '2026-12-13', build: '2026-12-13T15:20', first: true, device, ...over });
    const err = (over: Record<string, unknown> = {}) =>
      JSON.stringify({ kind: 'error', install, at: '2026-12-13T16:00:00.000Z', build: '2026-12-13T15:20', type: 'error', message: "TypeError: Cannot read properties of null (reading 'x')", stack: ['v3-abc.js:1:2345'], map: 'strait', wave: 3, ...over });
    expect(parseRecord(ses()).ok).toBe(true);
    expect(parseRecord(err()).ok).toBe(true);
    expect(parseRecord(err({ map: undefined, wave: undefined, stack: [] })).ok).toBe(true);
    const bad = (t: string) => expect(parseRecord(t).ok).toBe(false);
    bad(ses({ device: { ...device, ua: 'Mozilla/5.0' } }));
    bad(ses({ day: 'today' }));
    bad(ses({ referrer: 'x.com' }));
    bad(err({ message: 'failed at https://example.com/page?u=me' }));
    bad(err({ message: 'x'.repeat(201) }));
    bad(err({ stack: ['https://straitwatch-lake.vercel.app/assets/v3.js:1:2'] }));
    bad(err({ stack: Array(7).fill('a.js:1') }));
    bad(err({ type: 'warning' }));
    bad(err({ email: 'x' }));
    const s = parseRecord(ses());
    const e = parseRecord(err());
    if (!s.ok || !e.ok) throw new Error('parse');
    expect(recordPath(s.record)).toBe(`beta/sessions/${install}/2026-12-13.json`);
    expect(recordPath(e.record, Date.UTC(2026, 11, 13, 16), 'abc123')).toBe(`beta/errors/${install}/2026-12-13T16-00-00-000Z-abc123.json`);
  });

  it('rate-limits per key over a sliding window', () => {
    const l = new Limiter(2, 1000);
    expect([l.allow('a', 0), l.allow('a', 10), l.allow('a', 20), l.allow('b', 20)]).toEqual([true, true, false, true]);
    expect(l.allow('a', 1011)).toBe(true);
  });
});

describe('web beta device marks', () => {
  it('takes owner and test marks only as true', () => {
    expect(parseRecord(run({ owner: true })).ok).toBe(true);
    expect(parseRecord(run({ test: true })).ok).toBe(true);
    expect(parseRecord(fb({ owner: true })).ok).toBe(true);
    expect(parseRecord(run({ owner: false })).ok).toBe(false);
    expect(parseRecord(run({ test: 'yes' })).ok).toBe(false);
  });
});
