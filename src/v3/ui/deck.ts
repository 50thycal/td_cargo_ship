// The player's ship's and the cargo ships' outlines, kept apart from the
// renderer so anything drawn on a hull (render.ts, the heal and ammo
// animations in mendFx.ts) anchors to the same shape. The player's ship is
// the missile cruiser (CRUISER_HULL) since 2026-12-11; the carrier's deck is
// kept for a later "armed carrier" look (data/skins.ts PLAYER_HULLS).

/** The flight deck's outline, bow to the right (+x), port up (-y), drawn
 *  after overhead photos of a US supercarrier (the player, 2026-12-09: "I do
 *  not like the rounded nose — we should have something like the ref image",
 *  tools/v3/art-review/refs/carrier-topdown.png). Straight edges throughout:
 *  a square stern; the angled deck's sponson jutting out to port, its forward
 *  corner stepping back in to the narrow bow; the bow's straight sides, the
 *  starboard one angled in, to a flat-cut front; three deck-edge lifts to
 *  starboard (two forward of the island, one aft) and one to port, aft. In
 *  CARRIER's half length and beam (86 by 22). */
export const CARRIER_DECK: readonly number[] = [
  -86, -11, -80, -17, -74, -17, -74, -21, -62, -21, -62, -19.5, 26, -22, 30, -22, 36, -13, 88, -11.5, 92, -9.5, 92, 5.5,
  89, 8.5, 56, 11, 40, 17, 36, 17, 36, 21, 26, 21, 26, 17, 20, 17, 20, 21, 10, 21, 10, 17, -28, 17, -28, 21, -40, 21, -40, 17,
  -80, 17, -86, 13,
];

/** A plan outline from its port side (bow first, y < 0), closed down the
 *  starboard side as its mirror image. */
function mirrored(port: readonly number[]): number[] {
  const out = [...port];
  for (let i = port.length - 2; i >= 2; i -= 2) if (port[i + 1] !== 0) out.push(port[i], -port[i + 1]);
  return out;
}

/** The missile cruiser's hull (the player's ship since 2026-12-11, the
 *  player's pick c10-ship of the Dec 10 concept round: SHIPS.cg in
 *  tools/v3/concepts/dec10/ships.js), bow to the right (+x), port up (-y):
 *  a fine bow flaring out to straight sides from a little forward of
 *  midships, a rounded transom. In the same frame as CARRIER_DECK (the
 *  carrier's half length and beam, 86 by 22): 15 abeam at its widest, bow
 *  to stern 91 to -85, so it sits inside the old deck's footprint. The hit
 *  area (CARRIER's ellipse) is the same. Damage, fires, Overdrive's glow
 *  and the heal and ammo animations anchor to it. */
export const CRUISER_HULL: readonly number[] = mirrored([
  91, 0, 86, -2.5, 80, -4.9, 72, -7.6, 62, -10.2, 50, -12.5, 38, -14, 26, -14.8, 14, -15, -66, -15, -74, -14.6, -80, -13.4, -83.6, -11.4,
  -85, -8.5,
]);

/** A hull's half length and half beam as drawn: the supertanker twice the
 *  length of a freighter. */
export function shipHull(vip = false): { L: number; B: number } {
  return vip ? { L: 70, B: 16 } : { L: 34, B: 10 };
}

/** Each freighter takes one of this many looks (and damage seeds) from its id. */
export const SHIP_LOOKS = 24;

/** A cargo hull's plan outline (bow +x), in its own units: a square stern,
 *  straight sides, a pointed bow. */
export function shipOutline(L: number, B: number): number[] {
  return [-L, -B, L * 0.62, -B, L, 0, L * 0.62, B, -L, B];
}

/** How many of the carrier's hits show on its deck (art3.ts CARRIER_HITS,
 *  `of` of them): one more for each fifth of its hull gone. */
export function carrierHits(hp: number, max: number, of: number): number {
  const hurt = 1 - hp / max;
  return Math.max(0, Math.min(of, Math.floor(hurt * 5 + 0.25)));
}

/** A cargo ship's damage stage as drawn (art3.ts paintShipDamage): 0 whole,
 *  1 hit, 2 half its hull gone, 3 one hit from sinking. */
export function shipStage(hp: number, max: number): number {
  return hp >= max ? 0 : hp <= 1 ? 3 : hp <= max / 2 ? 2 : 1;
}
