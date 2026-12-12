// The right rail on short landscape screens (the player, 2026-12-12, on
// CrazyGames in a phone held sideways: "the third upgrade looks to be cut
// off on mobile on the right"). CrazyGames shows the game in a frame under
// its own bar, so a phone gives it ~320-340 px of height, not the screen's
// 390-402. In a run holding three weapons, at each size: the third ring ends
// inside the rail and on screen, and the rings keep a usable size.
// The last sizes put the game in an iframe under a 56 px bar, as the portal
// does.
//
// Usage:  npm run build && npm run preview -- --port 4173 &  node e2e/v3-rail-fit.mjs

import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4173';
const SHOT_DIR = process.env.SHOT_DIR ?? 'e2e/shots/v3';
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

/** [width, height, top bar of a portal page around the game (0: none)] */
const SIZES = [
  [874, 402, 0],
  [844, 390, 0],
  [740, 360, 0],
  [667, 320, 0],
  [640, 300, 0],
  [874, 402, 56],
  [740, 380, 56],
];

const browser = await chromium.launch({ executablePath: findChromium(), args: ['--no-sandbox'] });
const errors = [];

for (const [w, h, bar] of SIZES) {
  const label = `${w}×${h}${bar ? ` in a frame under a ${bar} px bar` : ''}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.removeItem('straitwatch.v3.run');
    } catch {
      // no storage
    }
  });
  const top = await ctx.newPage();
  top.on('pageerror', (e) => errors.push(e.message));
  let page = top;
  if (bar) {
    await top.goto(`${BASE_URL}/v3.html`, { waitUntil: 'networkidle' });
    await top.setContent(
      `<body style="margin:0;background:#222"><div style="height:${bar}px;background:#555"></div>` +
        `<iframe id="g" src="${BASE_URL}/v3.html" style="display:block;border:0;width:${w}px;height:${h - bar}px"></iframe></body>`,
      { waitUntil: 'load' },
    );
    page = await (await top.$('#g')).contentFrame();
  } else {
    await top.goto(`${BASE_URL}/v3.html`, { waitUntil: 'networkidle' });
  }
  await page.waitForSelector('[data-screen="menu"]');
  await page.click('[data-map="strait"]');
  await page.waitForSelector('[data-screen="loadout"]');
  await page.click('[data-start]');
  await page.waitForSelector('.playing');
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const g = window.__v3.game();
    const ids = ['railgun', 'airstrike', 'seeker'];
    g.levels = Object.fromEntries(ids.map((id) => [id, 2]));
    g.slots = [...ids];
    g.weapon = null;
    g.pickups = [];
  });
  await page.waitForTimeout(300);
  // Let the battlefield's art finish drawing before it freezes.
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__v3.freeze(true));
  await page.waitForTimeout(100);
  const m = await page.evaluate(() => {
    const rail = document.querySelector('.v2-rail-right').getBoundingClientRect();
    const rings = [...document.querySelectorAll('.v3-weapon')].map((r) => r.getBoundingClientRect());
    return {
      inner: innerHeight,
      railBottom: rail.bottom,
      rings: rings.map((r) => ({ top: r.top, bottom: r.bottom, size: r.height })),
    };
  });
  const last = m.rings[2];
  check(m.rings.length === 3, `${label}: three loadout rings`);
  check(last.bottom <= m.railBottom + 0.5 && last.bottom <= m.inner + 0.5, `${label}: the third ring ends on screen (bottom ${last.bottom.toFixed(1)} of ${m.inner})`);
  check(m.rings.every((r) => r.size >= 28), `${label}: the rings stay at least 28 px (${m.rings.map((r) => r.size.toFixed(0)).join(', ')})`);
  check(m.rings.every((r, i) => i === 0 || r.top >= m.rings[i - 1].bottom - 0.5), `${label}: the rings don't overlap`);
  await top.screenshot({ path: `${SHOT_DIR}/rail-fit-${w}x${h}${bar ? `-bar${bar}` : ''}.png` });
  await ctx.close();
}

check(errors.length === 0, `no page errors${errors.length ? ` (${errors[0]})` : ''}`);
await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : '\nall rail-fit checks passed');
process.exit(failures ? 1 : 0);
