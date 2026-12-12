// Dev look toggles. The concept round of 2026-12-08
// (docs/design/v3-concepts-dec8.md) put three looks each for enemy hit
// points, the heavy cruise missile and the carrier's paint behind URL
// toggles; the player picked the hit ring (hp-b), the boosted heavy rocket
// (heavy-c) and the Night Ops skin (skin-a), and those are now the game's
// own looks in every build. Two toggles are kept, in the playtest build
// only (the store and beta builds ignore the URL), for comparison:
//   ?hp=pips        the old row of red pips over each enemy, not the ring
//   ?skin=<id>      paint the ship in any CARRIER_SKINS entry, whatever
//                   the save has (Desert and Dazzle are kept in code only)
//   ?hull=carrier   the old carrier in place of the missile cruiser (kept
//                   for a later "armed carrier" look, data/skins.ts)
// Nothing in the sim reads these.

import { STORE } from '../platform/flavor';
import { DEFAULT_HULL, type HullId } from '../data/skins';

export type HpStyle = 'ring' | 'pips';

export interface Looks {
  hp: HpStyle;
  /** A CARRIER_SKINS id to force, or null: the save's choice. */
  skin: string | null;
  /** The player's ship's hull (the cruiser unless ?hull=carrier). */
  hull: HullId;
}

export const DEFAULT_LOOKS: Looks = { hp: 'ring', skin: null, hull: DEFAULT_HULL };

function fromUrl(): Looks {
  if (typeof location === 'undefined') return DEFAULT_LOOKS;
  const q = new URLSearchParams(location.search);
  return {
    hp: q.get('hp') === 'pips' ? 'pips' : 'ring',
    skin: q.get('skin'),
    hull: q.get('hull') === 'carrier' ? 'carrier' : DEFAULT_HULL,
  };
}

/** The looks this page draws with, read once when the page opens. */
export const LOOKS: Looks = STORE ? DEFAULT_LOOKS : fromUrl();
