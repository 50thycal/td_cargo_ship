// Concept toggles (concept round 2026-12-08, docs/design/v3-concepts-dec8.md):
// render-only looks the player compares before one is built for real. Each
// is off by default (the game looks exactly as it did) and is switched on by
// the page's URL, in the playtest build only (the store and beta builds
// always draw the default):
//   ?hp=a|b|c       enemy hit points: a battle damage on the art, b a hit ring
//                   that shows when it is hit, c a small strip under it
//   ?heavy=a|b|c    the heavy cruise missile: a turbofan cruise missile, b a
//                   winged glide bomb, c a boosted heavy rocket
//   ?skin=night|desert|dazzle   the carrier's paint (CARRIER_SKINS)
// Nothing in the sim reads these.

import { STORE } from '../platform/flavor';

export type HpStyle = 'off' | 'a' | 'b' | 'c';
export type HeavyStyle = 'off' | 'a' | 'b' | 'c';

export interface Looks {
  hp: HpStyle;
  heavy: HeavyStyle;
  /** A CARRIER_SKINS id; unknown ids fall back to the default paint. */
  skin: string;
}

export const DEFAULT_LOOKS: Looks = { hp: 'off', heavy: 'off', skin: 'navy' };

function pick<T extends string>(v: string | null, allowed: readonly T[], dflt: T): T {
  return v !== null && (allowed as readonly string[]).includes(v) ? (v as T) : dflt;
}

function fromUrl(): Looks {
  if (typeof location === 'undefined') return DEFAULT_LOOKS;
  const q = new URLSearchParams(location.search);
  const abc = ['off', 'a', 'b', 'c'] as const;
  return {
    hp: pick(q.get('hp'), abc, 'off'),
    heavy: pick(q.get('heavy'), abc, 'off'),
    skin: q.get('skin') ?? 'navy',
  };
}

/** The looks this page draws with, read once when the page opens. */
export const LOOKS: Looks = STORE ? DEFAULT_LOOKS : fromUrl();
