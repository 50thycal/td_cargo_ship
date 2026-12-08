// The web beta's iPhone full-screen tip (platform/betaShare.ts iosBrowser):
// shown in Safari and in apps' own browsers (with a different line), never
// on the home screen, Android or desktop.
import { describe, expect, it } from 'vitest';
import { iosBrowser } from '../../src/v3/platform/betaShare';

const nav = (userAgent: string, extra: Record<string, unknown> = {}) => ({ userAgent, maxTouchPoints: 5, ...extra }) as unknown as Navigator;
const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const X_APP = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Twitter for iPhone/10.70';
const IPAD_DESKTOP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

describe('web beta: iPhone full-screen tip', () => {
  it('knows Safari, an app browser, and the home screen', () => {
    expect(iosBrowser(nav(SAFARI), false)).toBe('safari');
    expect(iosBrowser(nav(X_APP), false)).toBe('inapp');
    expect(iosBrowser(nav(IPAD_DESKTOP_UA), false)).toBe('safari');
    expect(iosBrowser(nav(SAFARI), true)).toBeNull();
    expect(iosBrowser(nav(SAFARI, { standalone: true }), false)).toBeNull();
  });

  it('shows nothing off iOS', () => {
    expect(iosBrowser(nav(ANDROID), false)).toBeNull();
    expect(iosBrowser(nav(IPAD_DESKTOP_UA, { maxTouchPoints: 0 }), false)).toBeNull();
  });
});
