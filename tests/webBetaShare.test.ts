// The web build's move from the old address to the main one
// (src/v3/platform/betaShare.ts toCanonicalHost): new visitors only.
import { describe, expect, it, vi } from 'vitest';
import { toCanonicalHost } from '../src/v3/platform/betaShare';

const loc = (hostname: string) => ({ hostname, pathname: '/', search: '?owner=1', hash: '', replace: vi.fn() }) as unknown as Location & { replace: ReturnType<typeof vi.fn> };
const storage = (keys: string[]) => ({ length: keys.length, key: (i: number) => keys[i] ?? null }) as unknown as Storage;

describe('web build address', () => {
  it('sends a new visitor on the old address to the main one', () => {
    const l = loc('straitwatch-lake.vercel.app');
    expect(toCanonicalHost(l, storage([]))).toBe(true);
    expect(l.replace).toHaveBeenCalledWith('https://straitwatch-game.vercel.app/?owner=1');
  });

  it('keeps a player with a save on the old address, and leaves the main one alone', () => {
    const l = loc('straitwatch-lake.vercel.app');
    expect(toCanonicalHost(l, storage(['straitwatch.v3.save']))).toBe(false);
    expect(toCanonicalHost(loc('straitwatch-game.vercel.app'), storage([]))).toBe(false);
    expect(l.replace).not.toHaveBeenCalled();
  });
});
