// The portal look (CrazyGames resubmission, Dec 12 2026). CrazyGames turned
// the first upload down on "overall quality"; the review found it read as
// unfinished (chapters 3 and 4 locked and "coming soon", a "V1" tag, a line
// about "the full game") and slow to start. The portal build shows only what
// it plays: chapters 1 and 2, ten maps, as the whole game, and a first-time
// player lands in wave 1 of the first map with no menu in between.
//
// On in the CrazyGames build. The playtest build (Vercel) shows it with
// `?portal=1`, so a preview can be checked the way the portal will look.

import { BETA, BETA_CHAPTERS, CRAZYGAMES, STORE } from './flavor';
import { CHAPTERS, MAP_ORDER, chapterOf, type MapId } from '../data/maps';

function previewParam(): boolean {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('portal') === '1';
  } catch {
    return false;
  }
}

/** The portal look is on: the CrazyGames build, or `?portal=1` on a test build. */
export const PORTAL: boolean = CRAZYGAMES || (!STORE && previewParam());

/** New-player help (public web release, Dec 15 2026): the portal look's
 *  first-run help, without its other changes (menu, maps, chapters). The
 *  first-shot tip holds the game until the first shot, the first draft and
 *  the first result screen say what cards and Scrap are for, and threats and
 *  ships draw bigger on small screens. On in the portal look and the public
 *  web build. */
export const NEW_PLAYER_HELP: boolean = PORTAL || BETA;

/** Chapters the game shows: all of them, or in the portal look only the ones
 *  it plays (no locked "coming soon" tabs). */
export function shownChapters(): readonly (typeof CHAPTERS)[number][] {
  return PORTAL ? CHAPTERS.filter((c) => c.n <= BETA_CHAPTERS) : CHAPTERS;
}

/** Is this map part of the game as shown (always, outside the portal look)? */
export function mapShown(id: MapId): boolean {
  return !PORTAL || chapterOf(id) <= BETA_CHAPTERS;
}

/** The maps the game shows, in order. */
export function shownMaps(): MapId[] {
  return MAP_ORDER.filter(mapShown);
}

/** The map after this one, if the game shows it (the portal look's last map
 *  has none: its clear is "every map cleared"). */
export function nextShownMap(id: MapId): MapId | undefined {
  const next = MAP_ORDER[MAP_ORDER.indexOf(id) + 1];
  return next && mapShown(next) ? next : undefined;
}

/** Open from the start in the portal look (Calvin, Dec 12: "Open all 10
 *  maps"): every map it shows, with no clearing them in order. Outside the
 *  portal look, maps still open one by one (platform/save.ts isUnlocked). */
export function portalOpen(id: MapId): boolean {
  return PORTAL && mapShown(id);
}
