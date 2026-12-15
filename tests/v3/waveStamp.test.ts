import { describe, expect, it } from 'vitest';
import { waveClearedSub } from '../../src/v3/ui/waveStamp';

describe('WAVE CLEARED stamp line', () => {
  it('is the bonus alone when no ship sank in the wave', () => {
    expect(waveClearedSub(1, [{ wave: 1, lost: 0 }], 0, 6)).toBe('+200 bonus');
    expect(waveClearedSub(3, [{ wave: 1, lost: 2 }, { wave: 2, lost: 2 }, { wave: 3, lost: 2 }], 2, 6)).toBe('+600 bonus');
  });

  it('names the ships lost in the wave and what the run has left', () => {
    expect(waveClearedSub(1, [{ wave: 1, lost: 3 }], 3, 6)).toBe('+200 bonus · 3 ships lost, 3 left');
    expect(waveClearedSub(2, [{ wave: 1, lost: 3 }, { wave: 2, lost: 4 }], 4, 6)).toBe('+400 bonus · 1 ship lost, 2 left');
  });

  it('falls back to the bonus when the last record is another wave', () => {
    expect(waveClearedSub(2, [{ wave: 1, lost: 3 }], 3, 6)).toBe('+400 bonus');
    expect(waveClearedSub(1, [], 0, 6)).toBe('+200 bonus');
  });
});

describe('new-player help in the public web build', () => {
  it('is on whenever the portal look is, and in the web build', async () => {
    const src = await import('node:fs').then((fs) => fs.readFileSync(new URL('../../src/v3/platform/portal.ts', import.meta.url), 'utf8'));
    expect(src).toMatch(/export const NEW_PLAYER_HELP: boolean = PORTAL \|\| BETA;/);
  });
});
