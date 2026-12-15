// Phone fit: the menu, the Armory and the map briefing at the phone sizes
// players use, held sideways and upright, and at the shorter heights Safari
// leaves when its toolbar shows. The player (Dec 13): the Armory's locked
// cards showed cut-off text behind the help bullets, and "the screen was the
// wrong size, so I had to rotate it … I ran into this issue a lot."
//
// For every size it checks:
//   - the game's root fills the screen exactly, with no page scroll;
//   - sideways: on every Armory tab (Gun, Hull, Supply, Paint), on a fresh
//     save and one with cards, every line of words can be read: nothing cut
//     off by the card row, a card or the screen, nothing drawn over it (the
//     player, Dec 14: the card row ran under the rules and the Paint bar);
//     each locked card shows its name, what it does and the lock, and a tap
//     on it opens its sheet with how cards are earned (the player, Dec 14:
//     the rules live behind that tap, not under the cards), every word of
//     it readable; and the briefing stays on screen;
//   - the end screens (the map cleared, lost in boss round 2, a card found
//     again): the summary and the full report readable, the summary's
//     Rewards label over the cards, the debrief without Closest call, the
//     Boss rounds row or the boss-round line, with Most damaged by and Most
//     damage dealt;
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
const SIZES = /** @type {[number, number, string, {t:number,r:number,b:number,l:number}?][]} */ ([
  [667, 375, 'iphone-se'],
  [844, 390, 'iphone-14'],
  [874, 402, 'iphone-16-pro'],
  [956, 440, 'iphone-16-pro-max'],
  [915, 412, 'pixel-7'],
  [800, 360, 'android-small'],
  [874, 340, 'iphone-16-pro-safari-bar'],
  [844, 340, 'iphone-14-safari-bar'],
  // The player's own screen (Dec 14 screenshots): an iPhone 16 Pro in Safari
  // held sideways, the toolbar up top and Safari's side bar on the right,
  // the notch's inset on the left and the home bar's at the foot.
  [805, 340, 'iphone-16-pro-safari-landscape', { t: 0, r: 0, b: 21, l: 62 }],
]);
/** The sizes whose every Armory tab is saved (and printed to the CI log). */
const SHOW_ALL = new Set(['iphone-16-pro-safari-landscape', 'iphone-16-pro']);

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

/** Every line of words in the open screen can be read: no part of it cut
 *  by a box it sits in (a row that clips, a card) or by the screen, and
 *  nothing drawn over it (the rules or the bar over a card's foot). Words a
 *  box shortens on purpose (a two-line clamp, an ellipsis) are its own
 *  business; a row that scrolls sideways may hide a card past its edge. */
const textClipped = (page, root = '.v2-overlay.open') =>
  page.evaluate((root) => {
    const o = document.querySelector(root);
    const bad = [];
    if (!o) return [`no ${root} open`];
    // Labels that let taps through (a card's "+ Upgrade" pill) still count as
    // drawn on top: for the look at what covers what, everything takes taps.
    const all = document.createElement('style');
    all.textContent = '* { pointer-events: auto !important; }';
    document.head.append(all);
    const walker = document.createTreeWalker(o, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent.trim();
      const host = n.parentElement;
      // (Words inside a card's picture are part of the picture.)
      if (!text || !host || host.closest('svg')) continue;
      // (The playtest log's line and the dev ghost run: not in the public
      // build, which this dev build stands in for.)
      if (host.closest('.v2-log-status, .v2-ghost')) continue;
      // (A card found again turns over to its Scrap face: its front is
      // meant to be hidden under it.)
      const flipped = host.closest('.v2-card')?.querySelector(':scope > .v3-flip-back');
      if (flipped && !flipped.contains(host)) continue;
      const hs = getComputedStyle(host);
      if (hs.visibility === 'hidden' || hs.display === 'none' || Number(hs.opacity) === 0) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const own = host.closest('[style*="line-clamp"], .v2-card-text') ?? (hs.textOverflow === 'ellipsis' ? host : null);
      for (const r of range.getClientRects()) {
        if (r.width < 1 || r.height < 1) continue;
        // The boxes that clip it, from its own up to the screen.
        let top = 0, bottom = innerHeight, left = -Infinity, right = Infinity, sideways = false;
        for (let a = host; a && a !== o.parentElement; a = a.parentElement) {
          if (a === own) continue;
          const cs = getComputedStyle(a);
          const b = a.getBoundingClientRect();
          if (cs.overflowY !== 'visible' || cs.clipPath !== 'none') { top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom); }
          if (cs.overflowX !== 'visible' || cs.clipPath !== 'none') {
            left = Math.max(left, b.left); right = Math.min(right, b.right);
            if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') sideways = true;
          }
        }
        // (Past a sideways-scrolling row's edge: scrolled to, not cut.)
        if (sideways && (r.right <= left + 1 || r.left >= right - 1)) continue;
        const what = `"${text.slice(0, 28)}"`;
        if (r.top < top - 1 || r.bottom > bottom + 1) {
          bad.push(`${what} is cut off (${Math.round(r.top)}-${Math.round(r.bottom)} in ${Math.round(top)}-${Math.round(bottom)})`);
          continue;
        }
        if (!sideways && (r.left < left - 1 || r.right > right + 1)) {
          bad.push(`${what} is cut at the side`);
          continue;
        }
        // Drawn over? What is on top at the middle of the line.
        const x = Math.min(Math.max(r.left + r.width / 2, left + 2), right - 2);
        const y = r.top + r.height / 2;
        const hit = document.elementFromPoint(x, y);
        if (hit && hit !== host && !host.contains(hit) && !hit.contains(host)) bad.push(`${what} is covered by ${typeof hit.className === 'string' && hit.className ? hit.className : hit.tagName}`);
      }
    }
    all.remove();
    return bad;
  }, root);

const giveInsets = (page, sa) =>
  page.evaluate((sa) => {
    const s = document.documentElement.style;
    for (const k of ['t', 'r', 'b', 'l']) s.setProperty(`--sa-${k}`, `${sa[k]}px`);
  }, sa);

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

async function open(w, h, save, sa) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, screen: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${w}×${h}: ${e.message}`));
  await page.goto(`${BASE_URL}/v3.html?seed=5`, { waitUntil: 'networkidle' });
  await page.evaluate((s) => {
    localStorage.clear();
    if (s) localStorage.setItem('straitwatch.v3.progress', JSON.stringify(s));
  }, save);
  await page.reload({ waitUntil: 'networkidle' });
  if (sa) {
    await giveInsets(page, sa);
    await page.waitForTimeout(300);
  }
  return { ctx, page };
}

// ---- Sideways: menu, Armory (fresh and with cards), the Strait's briefing ----
for (const [w, h, tag, sa] of SIZES) {
  for (const [save, which] of [[FRESH, 'fresh'], [HELD, 'held']]) {
    const { ctx, page } = await open(w, h, save, sa);
    await page.waitForSelector('[data-screen="menu"]');
    await page.waitForTimeout(400);
    const r = await rootFits(page);
    check(r.ok, `${tag} ${which}: the game fills the screen on load (${r.got})`);
    if (which === 'fresh') await page.screenshot({ path: `${SHOT_DIR}/${tag}-menu.png` });

    await page.locator('.v3-armory-btn').tap();
    await page.waitForSelector('[data-screen="armory"]');
    await page.waitForTimeout(400);
    // The head's "i" button: how to unlock cards, cards and scrap apart.
    {
      const help = page.locator('[data-screen="armory"] [data-armory-help]');
      check((await help.count()) === 1, `${tag} ${which}: the Armory has its "i" button`);
      await help.tap();
      const box = await page.waitForSelector('[data-armory-howto]', { timeout: 3000 }).then(() => true, () => false);
      check(box, `${tag} ${which}: the "i" button opens How to unlock cards`);
      if (box) {
        await page.waitForTimeout(200);
        const parts = await page.evaluate(() => ({
          cards: document.querySelectorAll('[data-armory-howto] [data-howto="cards"] li').length,
          scrap: document.querySelectorAll('[data-armory-howto] [data-howto="scrap"] li').length,
          text: document.querySelector('[data-armory-howto]')?.textContent ?? '',
        }));
        check(parts.cards >= 3 && parts.scrap >= 3 && !/First card/.test(parts.text), `${tag} ${which}: the box says how to earn cards (${parts.cards}) and scrap (${parts.scrap})`);
        const hb = await textClipped(page, '[data-armory-howto] .v3-armory-sheet-panel');
        check(!hb.length, `${tag} ${which}: every word of How to unlock cards readable${hb.length ? ` — ${hb.slice(0, 3).join('; ')}` : ''}`);
        await page.screenshot({ path: `${SHOT_DIR}/${tag}-armory-${which}-howto.png` });
        if (SHOW_ALL.has(tag)) await page.screenshot({ path: `${SHOT_DIR}/print-${tag}-armory-${which}-howto.jpg`, type: 'jpeg', quality: 80 });
        await page.locator('[data-armory-howto-close]').tap();
        await page.waitForTimeout(200);
        check((await page.locator('[data-armory-howto]').count()) === 0, `${tag} ${which}: the box's X closes it`);
      }
    }
    for (const bay of ['gun', 'hull', 'supply', 'paint']) {
      await page.locator(`[data-screen="armory"] [role="tab"][data-bay="${bay}"]`).tap();
      await page.waitForTimeout(250);
      const bad = await textClipped(page);
      check(!bad.length, `${tag} ${which} ${bay} tab: every word readable, nothing cut off or covered${bad.length ? ` — ${bad.slice(0, 3).join('; ')}${bad.length > 3 ? ` (+${bad.length - 3})` : ''}` : ''}`);
      if (bay !== 'paint') {
        const locked = await page.evaluate(() => [...document.querySelectorAll('[data-screen="armory"] .v3-armory-card.locked')].map((c) => !!c.querySelector('.v2-card-name')?.textContent && !!c.querySelector('.v2-card-text')?.textContent && !!c.querySelector('.v3-card-lock')));
        check(locked.every(Boolean), `${tag} ${which} ${bay} tab: each locked card shows its name, what it does and the lock (${locked.length} locked)`);
        const rulesOut = await page.locator('[data-screen="armory"] .v3-armory > [data-armory-rules]').count();
        check(rulesOut === 0, `${tag} ${which} ${bay} tab: the earning rules are not under the cards`);
        if (bay === 'gun' && locked.length) {
          // A locked card, tapped: its sheet, every word readable, then the X.
          const card = page.locator('[data-screen="armory"] .v3-armory-card.locked').first();
          await card.scrollIntoViewIfNeeded();
          await card.tap();
          const sheet = await page.waitForSelector('[data-armory-info]', { timeout: 3000 }).then(() => true, () => false);
          check(sheet, `${tag} ${which}: a locked card, tapped, opens its sheet`);
          if (sheet) {
            await page.waitForTimeout(200);
            const info = await page.evaluate(() => {
              const s = document.querySelector('[data-armory-info]');
              return { rules: s?.querySelectorAll('[data-armory-rules] li').length ?? 0, text: s?.textContent ?? '' };
            });
            check(info.rules === 0 && /Ability:/.test(info.text) && !/First card/.test(info.text), `${tag} ${which}: the sheet says what the card does, with no earning rules (${info.rules} rules)`);
            const sb = await textClipped(page, '[data-armory-info] .v3-armory-sheet-panel');
            check(!sb.length, `${tag} ${which}: every word of the locked card's sheet readable${sb.length ? ` — ${sb.slice(0, 3).join('; ')}` : ''}`);
            await page.screenshot({ path: `${SHOT_DIR}/${tag}-armory-${which}-locked-sheet.png` });
            if (SHOW_ALL.has(tag)) await page.screenshot({ path: `${SHOT_DIR}/print-${tag}-armory-${which}-locked-sheet.jpg`, type: 'jpeg', quality: 80 });
            await page.locator('[data-armory-info-close]').tap();
            await page.waitForTimeout(200);
            check((await page.locator('[data-armory-info]').count()) === 0, `${tag} ${which}: the sheet's X closes it`);
          }
        }
      }
      if (bay === 'gun' || SHOW_ALL.has(tag)) {
        await page.screenshot({ path: `${SHOT_DIR}/${tag}-armory-${which}-${bay}.png` });
        if (SHOW_ALL.has(tag)) await page.screenshot({ path: `${SHOT_DIR}/print-${tag}-armory-${which}-${bay}.jpg`, type: 'jpeg', quality: 80 });
      }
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

// ---- The end screens: the map cleared, lost in boss round 2 (the player's
// Dec 14 screenshots), with cards held so one found is found again ----
const END_SIZES = SIZES.filter(([, , t]) => ['iphone-se', 'iphone-16-pro', 'iphone-16-pro-safari-bar', 'iphone-16-pro-safari-landscape'].includes(t));
for (const [w, h, tag, sa] of END_SIZES) {
  const { ctx, page } = await open(w, h, HELD, sa);
  await page.waitForSelector('[data-screen="menu"]');
  await page.tap('[data-map="strait"]');
  await page.waitForSelector('[data-screen="loadout"]');
  await page.tap('[data-start]');
  await page.waitForSelector('.playing');
  await page.waitForFunction(() => window.__v3.game()?.waveT > 1.5, null, { timeout: 15000 });
  await page.evaluate(() => {
    const g = window.__v3.game();
    const k = { ...g.kills };
    for (let w = 1; w <= 11; w++) {
      k.drone = (k.drone ?? 0) + 6 + (w % 4) * 3;
      k.ballistic = (k.ballistic ?? 0) + 2 + (w % 3);
      g.history.push({ wave: w, t: w * 60, outcome: 'cleared', score: w * 300, delivered: w * 4, lost: w >= 7 ? 2 : 0, carrierHp: g.carrierHp, shots: w * 20, kills: { ...k }, sunkBy: { ...g.sunkBy }, taps: { ...g.taps } });
    }
    g.kills = k;
    g.score = 11 * 300 + 120;
    g.delivered = 11 * 4 + 2;
    g.wave = 12;
    g.cleared = true;
    g.eventLog.push({ wave: 11, id: 'rush', step: 0, end: 0, seconds: 60, sent: {}, outcome: 'clean', run: 1, runs: 3, lost: 0, carrierHit: false });
    // What a real run tallies as it goes (sim/game.ts damageShip, damageThreat).
    g.shipDamageBy.hydra = (g.shipDamageBy.hydra ?? 0) + 9;
    g.shipDamageBy.drone = (g.shipDamageBy.drone ?? 0) + 4;
    g.dealtBy.gun = (g.dealtBy.gun ?? 0) + 140;
    g.dealtBy.seeker = (g.dealtBy.seeker ?? 0) + 60;
    g.sunkBy.hydra = (g.sunkBy.hydra ?? 0) + 4;
    g.lost = g.lossBase + g.tempo.lossLimit;
  });
  await page.waitForSelector('[data-screen="result"]', { timeout: 30000 });
  await page.waitForTimeout(2800);
  const sum = await page.evaluate(() => {
    const label = document.querySelector('[data-rewards-label]');
    const lb = label?.getBoundingClientRect();
    const cards = document.querySelector('.v3-res .v3-won-cards')?.getBoundingClientRect();
    return {
      label: !!label && getComputedStyle(label).display !== 'none' && !!lb && lb.height > 0 && /Rewards/.test(label.textContent),
      above: !!lb && !!cards && lb.bottom <= cards.top + 1,
      notes: [...document.querySelectorAll('.v3-flip-note')].map((n) => n.textContent),
    };
  });
  check(sum.label && sum.above, `${tag} end screen: the summary's Rewards label sits over the cards found`);
  check(sum.notes.every((t) => t === 'Already owned. Scrapped'), `${tag} end screen: a card found again says "Already owned. Scrapped" (${sum.notes.join(' | ') || 'none found again'})`);
  let bad = await textClipped(page);
  check(!bad.length, `${tag} end screen summary: every word readable${bad.length ? ` — ${bad.slice(0, 3).join('; ')}${bad.length > 3 ? ` (+${bad.length - 3})` : ''}` : ''}`);
  await page.screenshot({ path: `${SHOT_DIR}/${tag}-end-summary.png` });
  if (SHOW_ALL.has(tag)) await page.screenshot({ path: `${SHOT_DIR}/print-${tag}-end-summary.jpg`, type: 'jpeg', quality: 80 });
  await page.locator('.v3-report-toggle').tap();
  await page.waitForTimeout(400);
  const rep = await page.evaluate(() => {
    const d = document.querySelector('[data-result-section="debrief"]');
    return { text: d?.innerText ?? '', label: [...document.querySelectorAll('[data-rewards-label]')].some((l) => getComputedStyle(l).display !== 'none') };
  });
  check(!/Closest call/i.test(rep.text) && !/Boss rounds/i.test(rep.text) && !/map stays cleared/i.test(rep.text), `${tag} full report: no Closest call, Boss rounds row or boss-round line`);
  check(/Most damaged by\s*Hydra/i.test(rep.text) && /Most damage dealt\s*Main gun/i.test(rep.text), `${tag} full report: Most damaged by and Most damage dealt (${rep.text.replace(/\s+/g, ' ').slice(0, 160)})`);
  check(!rep.label, `${tag} full report: its own heading, no Rewards label`);
  bad = await textClipped(page);
  check(!bad.length, `${tag} end screen full report: every word readable${bad.length ? ` — ${bad.slice(0, 3).join('; ')}${bad.length > 3 ? ` (+${bad.length - 3})` : ''}` : ''}`);
  await page.screenshot({ path: `${SHOT_DIR}/${tag}-end-report.png` });
  if (SHOW_ALL.has(tag)) await page.screenshot({ path: `${SHOT_DIR}/print-${tag}-end-report.jpg`, type: 'jpeg', quality: 80 });
  await ctx.close();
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
