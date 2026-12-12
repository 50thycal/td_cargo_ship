// Carrier skins (since 2026-12-11 they paint the missile cruiser): which
// paints a player can pick and how each is earned. The
// concept round of 2026-12-08 (docs/design/v3-concepts-dec8.md) drew three
// example skins; the player picked Night Ops (skin-a) and answered
// c8-skin-unlock with "Unlocked by clearing chapters". The colours live in
// ui/render.ts CARRIER_SKINS; Desert and Dazzle are kept there, in code
// only, and are not offered (the playtest build's ?skin= still shows them).

import { MAP_ORDER, CHAPTERS, chapterOf, type MapId } from './maps';

export type SkinId = 'navy' | 'night';

export interface SkinDef {
  id: SkinId;
  name: string;
  blurb: string;
  /** The chapter whose every map must be cleared (survived to wave 10, the
   *  log v102 clear) to unlock it; 0: always open. */
  chapter: number;
}

export const SKINS: Record<SkinId, SkinDef> = {
  navy: { id: 'navy', name: 'Navy Grey', blurb: 'Haze grey, white deck marks, yellow safety lines.', chapter: 0 },
  night: { id: 'night', name: 'Night Ops', blurb: 'Dark charcoal, blue deck marks, red safety lines.', chapter: 1 },
};

/** The skins offered, in picker order (the default first). */
export const SKIN_ORDER: SkinId[] = ['navy', 'night'];

export const DEFAULT_SKIN: SkinId = 'navy';

/** The player's ship's hull. Since 2026-12-11 it is the missile cruiser
 *  (the player's pick c10-ship of the Dec 10 concept round); every skin
 *  above paints it. The carrier's drawing is kept (ui/render.ts
 *  drawCarrier), for the playtest build's ?hull=carrier and for later: the
 *  player, choosing the cruiser, "skins can also change the look of the ship
 *  too, as like the armed carrier I like that so maybe that's something that
 *  could be unlocked as well". TODO(armed-carrier): an unlockable hull, picked
 *  in the Paint tab beside the paints; not built yet (no save field, no
 *  unlock rule), so only the cruiser is offered. */
export type HullId = 'cruiser' | 'carrier';

export interface HullDef {
  id: HullId;
  name: string;
  /** Offered to the player (the armed carrier is not yet). */
  offered: boolean;
}

export const PLAYER_HULLS: Record<HullId, HullDef> = {
  cruiser: { id: 'cruiser', name: 'Missile Cruiser', offered: true },
  carrier: { id: 'carrier', name: 'Armed Carrier', offered: false },
};

export const DEFAULT_HULL: HullId = 'cruiser';

export function isSkinId(x: unknown): x is SkinId {
  return typeof x === 'string' && (SKIN_ORDER as string[]).includes(x);
}

/** A chapter's maps, in MAP_ORDER. */
function chapterMaps(n: number): MapId[] {
  return MAP_ORDER.filter((m) => chapterOf(m) === n);
}

/** How many of the unlocking chapter's maps are cleared, of how many. */
export function skinProgress(cleared: readonly MapId[], id: SkinId): { done: number; of: number } {
  const maps = chapterMaps(SKINS[id].chapter);
  return { done: maps.filter((m) => cleared.includes(m)).length, of: maps.length };
}

/** Unlocked: its chapter's every map cleared (or it needs none). */
export function skinUnlocked(cleared: readonly MapId[], id: SkinId): boolean {
  if (!SKINS[id].chapter) return true;
  const { done, of } = skinProgress(cleared, id);
  return of > 0 && done >= of;
}

export function unlockedSkins(cleared: readonly MapId[]): SkinId[] {
  return SKIN_ORDER.filter((id) => skinUnlocked(cleared, id));
}

/** Skins a run's clears unlocked: open after, not before. */
export function skinsUnlockedBy(before: readonly MapId[], after: readonly MapId[]): SkinId[] {
  return SKIN_ORDER.filter((id) => !skinUnlocked(before, id) && skinUnlocked(after, id));
}

/** What a locked skin asks for: short (its card) or in full (the bar). */
export function skinUnlockText(id: SkinId, full = false): string {
  const n = SKINS[id].chapter;
  if (!n) return 'Always yours';
  const ch = CHAPTERS.find((c) => c.n === n);
  return full ? `Clear every Chapter ${n}${ch ? ` (${ch.name})` : ''} map` : `Clear Chapter ${n}`;
}
