// The WAVE CLEARED stamp's second line (public web release, Dec 15 2026).
// A first-time player who taps nothing still clears wave 1, with ships lost,
// and the stamp said only "+200 bonus": it read as a win. When ships sank in
// the wave, the line says so and how many the run can still lose.

/** The part of a wave record this needs (sim/game.ts WaveRecord). */
export interface WaveLoss {
  wave: number;
  lost: number;
}

/** "+200 bonus", or "+200 bonus · 3 ships lost, 3 left" when ships sank in
 *  the wave just cleared. `history` ends with that wave's record; `sunk` and
 *  `limit` are the run's ships sunk and the ships it can lose (shipsSunk,
 *  lossLimit). */
export function waveClearedSub(wave: number, history: readonly WaveLoss[], sunk: number, limit: number): string {
  const bonus = `+${(200 * wave).toLocaleString()} bonus`;
  const last = history[history.length - 1];
  if (!last || last.wave !== wave) return bonus;
  const before = history.length > 1 ? history[history.length - 2].lost : 0;
  const lostNow = Math.max(0, last.lost - before);
  if (lostNow === 0) return bonus;
  const left = Math.max(0, limit - sunk);
  return `${bonus} · ${lostNow} ${lostNow === 1 ? 'ship' : 'ships'} lost, ${left} left`;
}
