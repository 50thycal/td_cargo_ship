// The Armory's "Recommended" switch (the player, 2026-12-05: "if a player
// loses a round, have a toggle option in the Armory that can be turned on,
// that lets players see the recommended loadout for each category in the
// Armory: top one or two choices for the current map, to help them beat it").
// The table is measured (tools/v3/loadout/sweep.ts writes
// recommendedLoadout.ts); this reads it. Platform-side only: nothing here is
// read by a run.

import { ARMORY, BAY_ORDER, BAYS, armoryLevel, type ArmoryId, type ArmoryLevels, type BayId } from './armory';
import { MAP_ORDER, chapterOf, type MapId } from './maps';
import { RECOMMENDED_BY_CHAPTER, RECOMMENDED_BY_MAP, type BayRecommendation, type RecommendedCard } from './recommendedLoadout';

export interface Recommendation {
  map: MapId;
  /** 'map': measured on this map; 'chapter': its chapter's best (the map
   *  was not swept); 'game': the best over every map swept. */
  source: 'map' | 'chapter' | 'game';
  bays: BayRecommendation;
}

/** The best over every swept map, a bay at a time (mean gain). */
function gameBest(): BayRecommendation {
  const all = Object.values(RECOMMENDED_BY_CHAPTER).filter((r): r is BayRecommendation => !!r);
  const out = { gun: [], hull: [], supply: [] } as BayRecommendation;
  for (const bay of BAY_ORDER) {
    const sum = new Map<ArmoryId, { gain: number; won: number; n: number }>();
    for (const r of all)
      for (const c of r[bay]) {
        const s = sum.get(c.id) ?? { gain: 0, won: 0, n: 0 };
        sum.set(c.id, { gain: s.gain + c.gain, won: s.won + c.won, n: s.n + 1 });
      }
    out[bay] = [...sum.entries()]
      .sort((a, b) => b[1].n - a[1].n || b[1].gain / b[1].n - a[1].gain / a[1].n)
      .slice(0, 2)
      .map(([id, s]) => ({ id, won: s.won / s.n, gain: s.gain / s.n }));
  }
  return out;
}

/** The top one or two cards a bay for `map`. */
export function recommendedFor(map: MapId): Recommendation {
  const m = RECOMMENDED_BY_MAP[map];
  if (m) return { map, source: 'map', bays: { gun: m.gun, hull: m.hull, supply: m.supply } };
  const ch = RECOMMENDED_BY_CHAPTER[chapterOf(map)];
  if (ch) return { map, source: 'chapter', bays: ch };
  return { map, source: 'game', bays: gameBest() };
}

/** The map the Armory recommends for when it is opened from the menu: the
 *  first map unlocked and not yet cleared, else the last one unlocked. */
export function nextMapToPlay(p: { unlocked: number; cleared: readonly string[]; open?: readonly string[] }): MapId {
  const open = MAP_ORDER.filter((id, i) => i < p.unlocked || (p.open ?? []).includes(id));
  return open.find((id) => !p.cleared.includes(id)) ?? open[open.length - 1] ?? MAP_ORDER[0];
}

/** The result screen's hint after a loss: one card a bay, the held one
 *  named first when the top two include it. */
export function recommendTip(map: MapId, armory: ArmoryLevels): string {
  const r = recommendedFor(map);
  const parts = BAY_ORDER.map((bay: BayId) => {
    const top = r.bays[bay];
    if (!top.length) return null;
    const held = top.find((c: RecommendedCard) => armoryLevel(armory, c.id) > 0);
    const c = held ?? top[0];
    return `${ARMORY[c.id].name} (${BAYS[bay].name})`;
  }).filter((s): s is string => !!s);
  return `Tip: the Armory recommends ${parts.join(', ')} for this map.`;
}
