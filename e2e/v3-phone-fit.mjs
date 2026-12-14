// Phone fit: the menu, the Armory and the map briefing at the phone sizes
// players use, held sideways and upright, and at the shorter heights Safari
// leaves when its toolbar shows. The player (Dec 13): the Armory's locked
// cards showed cut-off text behind the help bullets, and "the screen was the
// wrong size, so I had to rotate it … I ran into this issue a lot."
//
// For every size it checks:
//   - the game's root fills the screen exactly, with no page scroll;
//   - sideways: no Armory card's text spills out of its card, the help
//     bullets do not overlap the cards, and the briefing stays on screen;
//   - upright: the "Turn your phone sideways" notice shows and fits;
//   - a size change that fires no event (iOS settling a launch) is picked
//     up by the game on its own.
// It saves a screenshot of each screen at each size to SHOT_DIR, so a pull
// request's CI run shows how every screen looks on every phone.
//
// What it cannot see: real iOS. A home-screen app's stale first size, the
// safe-area insets arriving late and Safari's toolbar coming and going are
// faked here (see v3-ios-viewport.mjs); a real phone is still the last check.
//
// Usage:  npm run build && npm run preview -- --port 4173 &  node e2e/v3-phone-fit.mjs
// Env:    BASE_URL (default http://localhost:4173), SHOT_DIR (default e2e/shots/phone-fit)

import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4173';
const SHOT_DIR = process.env.SHOT_DIR ?? 'e2e/shots/phone-fit';
mkdirSync(SHOT_DIR, { recursive: true });

function findChromium() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '/opt/pw-browsers';
  if (!existsSync(root)) return undefined;
  if (existsSync(`${root}/chromium`)) return `${root}/chromium`;
  for (const entry of readdirSync(root)) {
    if (!entry.startsWith('chromium-')) continue;
    for (const dir of ['chrome-linux64', 'chrome-linux']) {
      const candidate = `${root}/${entry}/${dir}/chrome`;
      if (existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

let failures = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures++;
};

/** Sideways sizes (CSS px): iPhone SE, 12–15, 16 Pro, 16 Pro Max, a Pixel,
 *  a small Android, then Safari with its toolbar showing on a 16 Pro and a 14. */
const SIZES = [
  [667, 375, 'iphone-se'],
  [844, 390, 'iphone-14'],
  [874, 402, 'iphone-16-pro'],
  [956, 440, 'iphone-16-pro-max'],
  [915, 412, 'pixel-7'],
  [800, 360, 'android-small'],
  [874, 340, 'iphone-16-pro-safari-bar'],
  [844, 340, 'iphone-14-safari-bar'],
];

/** A fresh save, and one part way in with cards found in each bay. */
const FRESH = null;
const HELD = {
  unlocked: 5,
  best: {},
  cards: 16,
  armory: { reload: 5, warhead: 2, fuse: 1, plating: 3, pointdef: 1, repair: 4, boilers: 1, magazine: 2, longload: 1, stockpile: 5, quartermaster: 2 },
  equipped: { gun: 'reload', hull: 'repair', supply: 'stockpile' },
  cleared: ['strait', 'kesh', 'marrow', 'gauntlet'],
  armoryV: 3,
  economyV: 2,
  scrap: 420,
  scrapEarned: 3870,
  open: [],
  mapsV: 2,
};

/** The root against the window, and any page scroll. */
const rootFits = (page) =>
  page.evaluate(() => {
    const r = document.getElementById('app').getBoundingClientRect();
    const near = (a, b) => Math.abs(a - b) < 0.5;
    return {
      ok: near(r.left, 0) && near(r.top, 0) && near(r.width, innerWidth) && near(r.height, innerHeight) && document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1,
      got: `${r.width}×${r.height} in ${innerWidth}×${innerHeight}`,
    };
  });

/** Every Armory card's own text inside its card; the help bullets clear of the cards. */
const armoryClean = (page) =>
  page.evaluate(() => {
    const bad = [];
    const cards = [...document.querySelectorAll('[data-screen="armory"] .v3-armory-card')];
    for (const c of cards) {
      const cb = c.getBoundingClientRect();
      for (const t of c.querySelectorAll('*')) {
        if (!t.textContent.trim() || t.children.length) continue;
        const b = t.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        if (b.left < cb.left - 1 || b.right > cb.right + 1 || b.top < cb.top - 1 || b.bottom > cb.bottom + 1) bad.push(`${c.dataset.armory}: "${t.textContent.trim().slice(0, 24)}" spills out of its card`);
        if (t.scrollWidth > t.clientWidth + 1 && getComputedStyle(t).overflow === 'visible') bad.push(`${c.dataset.armory}: "${t.textContent.trim().slice(0, 24)}" is wider than its box`);
      }
    }
    const rules = document.querySelector('[data-screen="armory"] .v3-armory-rules');
    if (rules) {
      const rb = rules.getBoundingClientRect();
      for (const c of cards) {
        const cb = c.getBoundingClientRect();
        const overlap = Math.min(rb.right, cb.right) - Math.max(rb.left, cb.left) > 1 && Math.min(rb.bottom, cb.bottom) - Math.max(rb.top, cb.top) > 1;
        if (overlap) bad.push(`the help bullets overlap ${c.dataset.armory}`);
      }
    }
    return { bad, placeholders: document.querySelectorAll('.v3-card-placeholder').length, cards: cards.length };
  });

/** Nothing in the open screen runs off its sides; the Start key is reachable. */
const briefingClean = (page) =>
  page.evaluate(() => {
    const o = document.querySelector('.v2-overlay.open');
    const bad = [];
    for (const t of o?.querySelectorAll('*') ?? []) {
      if (t.children.length || !t.textContent.trim()) continue;
      const b = t.getBoundingClientRect();
      if (!b.width) continue;
      if (b.left < -1 || b.right > innerWidth + 1) bad.push(`"${t.textContent.trim().slice(0, 24)}" runs off the side`);
    }
    const start = document.querySelector('[data-start]');
    if (start) start.scrollIntoView({ block: 'nearest' });
    const sb = start?.getBoundingClientRect();
    if (!sb || sb.bottom > innerHeight + 1 || sb.top < -1) bad.push('the Start key is off screen');
    return { bad, yours: !!o?.querySelector('.v3-yours-list') || /On your side/.test(o?.textContent ?? '') };
  });

const browser = await chromium.launch({ executablePath: findChromium(), args: ['--no-sandbox'] });
const errors = [];

async function open(w, h, save) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, screen: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${w}×${h}: ${e.message}`));
  await page.goto(`${BASE_URL}/v3.html?seed=5`, { waitUntil: 'networkidle' });
  await page.evaluate((s) => {
    localStorage.clear();
    if (s) localStorage.setItem('straitwatch.v3.progress', JSON.stringify(s));
  }, save);
  await page.reload({ waitUntil: 'networkidle' });
  return { ctx, page };
}

// ---- Sideways: menu, Armory (fresh and with cards), the Strait's briefing ----
for (const [w, h, tag] of SIZES) {
  for (const [save, which] of [[FRESH, 'fresh'], [HELD, 'held']]) {
    const { ctx, page } = await open(w, h, save);
    await page.waitForSelector('[data-screen="menu"]');
    await page.waitForTimeout(400);
    const r = await rootFits(page);
    check(r.ok, `${tag} ${which}: the game fills the screen on load (${r.got})`);
    if (which === 'fresh') await page.screenshot({ path: `${SHOT_DIR}/${tag}-menu.png` });

    await page.locator('.v3-armory-btn').tap();
    await page.waitForSelector('[data-screen="armory"]');
    await page.waitForTimeout(400);
    for (const bay of ['gun', 'hull', 'supply']) {
      await page.locator(`[data-screen="armory"] [role="tab"][data-bay="${bay}"]`).tap();
      await page.waitForTimeout(200);
      const a = await armoryClean(page);
      check(!a.bad.length, `${tag} ${which} ${bay} bay: no text spills, no overlap (${a.cards} cards, ${a.placeholders} placeholders)${a.bad.length ? ` — ${a.bad.slice(0, 3).join('; ')}` : ''}`);
      if (which === 'fresh') check(a.placeholders === a.cards, `${tag} fresh ${bay} bay: every card not found yet is a placeholder`);
      if (bay === 'gun') await page.screenshot({ path: `${SHOT_DIR}/${tag}-armory-${which}.png` });
    }
    await page.locator('[data-screen="armory"] [data-back]').tap();
    await page.waitForSelector('[data-screen="menu"]');

    if (which === 'fresh') {
      await page.locator('[data-map="strait"]').tap();
      await page.waitForSelector('[data-screen="loadout"]');
      await page.waitForTimeout(300);
      const b = await briefingClean(page);
      check(!b.bad.length, `${tag}: the Strait's briefing fits${b.bad.length ? ` — ${b.bad.slice(0, 3).join('; ')}` : ''}`);
      check(!b.yours, `${tag}: the briefing has no "On your side" panel`);
      await page.screenshot({ path: `${SHOT_DIR}/${tag}-briefing.png` });
    }
    await ctx.close();
  }
}

// ---- Upright: the notice shows and fits; then turned sideways with no event ----
for (const [w, h, tag] of SIZES.filter(([, , t]) => !t.includes('safari'))) {
  const { ctx, page } = await open(h, w, FRESH);
  await page.waitForSelector('[data-screen="menu"]');
  await page.waitForTimeout(300);
  const r = await rootFits(page);
  check(r.ok, `${tag} upright: the game fills the screen (${r.got})`);
  const note = await page.evaluate(() => {
    const n = document.querySelector('.v2-rotate');
    const b = n?.getBoundingClientRect();
    return { shown: !!n && getComputedStyle(n).display !== 'none' && b.width > 0, inside: !!b && b.left >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1 };
  });
  check(note.shown && note.inside, `${tag} upright: "Turn your phone sideways" shows and fits`);
  await page.screenshot({ path: `${SHOT_DIR}/${tag}-upright.png` });
  // iOS can change the size under the page and say nothing: block the events, then turn.
  await page.evaluate(() => {
    for (const t of ['resize', 'orientationchange']) window.addEventListener(t, (e) => e.stopImmediatePropagation(), true);
  });
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(1500);
  const t = await rootFits(page);
  check(t.ok, `${tag}: turned sideways with no resize event, the game re-fits by itself (${t.got})`);
  await ctx.close();
}

// ---- Safari's toolbar hiding after load (340 → full height), with no event ----
{
  const { ctx, page } = await open(874, 340, FRESH);
  await page.waitForSelector('[data-screen="menu"]');
  await page.evaluate(() => {
    for (const t of ['resize', 'orientationchange']) window.addEventListener(t, (e) => e.stopImmediatePropagation(), true);
  });
  await page.setViewportSize({ width: 874, height: 402 });
  await page.waitForTimeout(1500);
  const r = await rootFits(page);
  check(r.ok, `Safari's toolbar hides with no event: the game grows to the full screen (${r.got})`);
  await ctx.close();
}

check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
await browser.close();
console.log(`\n${failures ? `${failures} FAILED` : 'all passed'}; screenshots in ${SHOT_DIR}`);
process.exit(failures ? 1 : 0);
