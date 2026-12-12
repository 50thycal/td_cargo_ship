import { beforeEach, describe, expect, it, vi } from 'vitest';

// The public web beta (docs/WEB_BETA.md): chapters 1-2 open, 3-4 coming
// soon, nothing for sale even with a purchase backend registered.
vi.mock('../../src/v3/platform/flavor', () => ({ STORE: true, BETA: true, BETA_CHAPTERS: 2, BETA_ROLLOUT: [2], VERSION: '1.0.0', PRIVACY_URL: 'https://example.invalid/privacy' }));

import { _resetUnlockForTests, chapterComingSoon, chapterOwned, purchasesAvailable, setPurchaseBackend } from '../../src/v3/platform/unlock';
import { rolledOut } from '../../src/v3/data/rollout';
import { MAP_ORDER } from '../../src/v3/data/maps';

beforeEach(() => _resetUnlockForTests());

describe('web beta flavour', () => {
  it('opens chapters 1-2 and marks 3-4 coming soon', () => {
    expect([1, 2, 3, 4].map(chapterOwned)).toEqual([true, true, false, false]);
    expect([1, 2, 3, 4].map(chapterComingSoon)).toEqual([false, false, true, true]);
  });

  it('sells nothing', () => {
    setPurchaseBackend({ price: async () => '$2.99', buy: async () => true, restore: async () => true, owned: async () => null });
    expect(purchasesAvailable()).toBe(false);
  });

  it('plays chapter 2 rebuilt (BETA_ROLLOUT)', () => {
    expect(rolledOut(MAP_ORDER[0])).toBe(true);
    expect(rolledOut(MAP_ORDER[5])).toBe(true);
  });
});
