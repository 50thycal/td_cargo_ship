// The missile cruiser (2026-12-11, the player's pick c10-ship of the Dec 10
// concept round; docs/design/v3-player-ship.md): screenshots at three phone
// sizes held sideways (874×402, 844×390, 667×375) of the cruiser in a run
// firing (its guns turned to the tap, fore and aft in turn), in each paint
// (Navy Grey, Night Ops, Desert, Dazzle), hull low, Overdrive, the heal and
// ammo animations, seven weapon looks (pick-swap), the Armory's Paint tab
// and the main menu's backdrop. Each run shot is the whole screen plus a
// close crop of the ship (`*-close`). Checks as it goes: a shot leaves from
// a mount (fore, then aft), the guns turn toward the tap, the Paint tab's
// cards draw. Fails on any page error.
//
// Usage:  npx vite build && npx vite preview --port 4174 &  node e2e/v3-cruiser-shots.mjs
// Env:    BASE_URL (default http://localhost:4174), SHOT_DIR (default docs/design/img/missile-cruiser),
//         SIZES (e.g. "874x402"; default all three)

import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4174';
const SHOT_DIR = process.env.SHOT_DIR ?? 'docs/design/img/missile-cruiser';
mkdirSync(SHOT_DIR, { recursive: true });
const SIZES = (process.env.SIZES ?? '874x402,844x390,667x375').split(',').map((s) => s.split('x').map(Number));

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

// A save with chapter 1 cleared (Night Ops unlocked) for the Paint tab.
const CH1 = ['strait', 'kesh', 'marrow', 'gauntlet', 'harbor'];
const SAVE = {
  unlocked: 7,
  best: Object.fromEntries(CH1.map((m) => [m, 5200])),
  cards: 12,
  armory: { reload: 3, warhead: 1, plating: 2, magazine: 1 },
  equipped: { gun: 'reload', hull: 'plating', supply: 'magazine' },
  cleared: CH1,
  armoryV: 3,
  economyV: 2,
  scrap: 300,
  scrapEarned: 2600,
  open: [],
  mapsV: 2,
  skin: 'navy',
  skinsSeen: ['night'],
};

const browser = await chromium.launch({ executablePath: findChromium(), args: ['--no-sandbox'] });
const errors = [];
const check = (ok, what) => {
  if (!ok) errors.push(what);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
};

/** A run on The Strait, the clock in the test's hands, a clean sky. */
async function startRun(page, query = '') {
  await page.goto(`${BASE_URL}/v3.html?seed=7${query}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-screen="menu"]');
  await page.tap('[data-map="strait"]');
  await page.waitForSelector('[data-screen="loadout"]');
  await page.tap('[data-start]');
  await page.waitForSelector('.playing');
  await page.addStyleTag({ content: '.v2-alert, .v3-tip, *:has(> .v3-tip-text) { display: none !important; }' });
  await page.evaluate(() => {
    const v = window.__v3;
    v.clock(true);
    const g = v.game();
    for (const q of g.queue) q.at += 10000;
    for (const c of g.enc?.calls ?? []) c.at += 10000;
    for (let i = 0; i < 150; i++) v.tick(1000 / 60);
  });
}

const tick = (page, n) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__v3.tick(1000 / 60); }, n);

/** A clean frame: the sky cleared, the hull and rack as given. */
async function reset(page, { hp = null, ammo = null, weapon = null, overdrive = 0 } = {}) {
  await page.evaluate(({ hp, ammo, weapon, overdrive }) => {
    const g = window.__v3.game();
    g.threats = [];
    g.interceptors = [];
    g.pickups = [];
    g.fx = [];
    g.carrierHp = hp ?? g.stats.carrierHp;
    g.ammo = ammo ?? g.stats.rack;
    g.weapon = weapon ? { id: weapon, level: 2, t: 14, t0: g.t } : null;
    g.overdriveT = overdrive;
  }, { hp, ammo, weapon, overdrive });
}

/** A drone up and to the right of the ship, and taps on it: the guns turn
 *  to it and fire, fore then aft. Returns where each shot left from. */
async function fireAtDrone(page, shots = 2, then = '') {
  await page.evaluate((then) => {
    const v = window.__v3;
    const g = v.game();
    g.queue.unshift({ at: g.waveT, kind: 'drone', base: 2 });
    for (let i = 0; i < 600 && !g.threats.some((t) => t.kind === 'drone' && t.y > 280); i++) v.advance(1 / 60);
    if (then) new Function('g', then)(g);
  }, then);
  const from = [];
  for (let i = 0; i < shots; i++) {
    const at = await page.evaluate(() => {
      const g = window.__v3.game();
      const t = g.threats.find((o) => o.kind === 'drone' && !o.dead) ?? { x: 1060, y: 380, vx: 0, vy: 0 };
      return window.__v3.toClient(t.x + t.vx * 0.1, t.y + t.vy * 0.1);
    });
    const before = await page.evaluate(() => Math.max(0, ...window.__v3.game().interceptors.map((it) => it.id)));
    await page.touchscreen.tap(at.x, at.y);
    from.push(await page.evaluate((before) => {
      const g = window.__v3.game();
      const it = g.interceptors.find((o) => o.id > before && o.tap);
      return it ? { dx: Math.round(it.x - g.map.carrier.x), dy: Math.round(it.y - g.map.carrier.y), gun: g.gun } : null;
    }, before));
    await tick(page, i < shots - 1 ? 14 : 4);
  }
  return from;
}

/** Is the field's canvas blank (headless Chrome now and then hands back a
 *  cleared canvas; a frozen frame isn't redrawn on its own)? */
const blank = (page) => page.evaluate(() => {
  const cv = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
  const x = cv.getContext('2d');
  const d = x.getImageData(0, 0, cv.width, cv.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4 * 997) if (d[i + 3] > 0 && d[i] + d[i + 1] + d[i + 2] > 40) n++;
  return n < 20;
});

/** A screenshot with the frame drawn (a blank one is redrawn: the window
 *  nudged a pixel and back, a new layout, the same frame drawn again). */
async function snap(page, opts) {
  for (let i = 0; i < 6; i++) {
    if (!(await blank(page))) {
      await page.screenshot(opts);
      if (!(await blank(page))) return;
    }
    const vp = page.viewportSize();
    await page.setViewportSize({ width: vp.width + 1, height: vp.height });
    await page.waitForTimeout(120);
    await page.evaluate(() => { window.__v3.freeze(true); window.__v3.tick(16); window.__v3.freeze(false); });
    await page.setViewportSize(vp);
    await page.waitForTimeout(120);
    await page.evaluate(() => { window.__v3.freeze(true); window.__v3.tick(16); window.__v3.freeze(false); });
  }
  errors.push(`blank frame: ${opts.path}`);
}

/** The whole screen and a close crop round the ship. */
async function shoot(page, name, vw, vh) {
  await snap(page, { path: `${SHOT_DIR}/${name}-${vw}x${vh}.png` });
  const c = await page.evaluate(() => {
    const v = window.__v3;
    const g = v.game();
    const a = v.toClient(g.map.carrier.x - 130, g.map.carrier.y - 75);
    const b = v.toClient(g.map.carrier.x + 130, g.map.carrier.y + 55);
    return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
  });
  await snap(page, { path: `${SHOT_DIR}/${name}-close-${vw}x${vh}.png`, clip: c });
}

for (const [vw, vh] of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${vw}x${vh}: ${e.message}`));
  const tag = `${vw}x${vh}`;

  // The cruiser firing, in each paint (the playtest build's ?skin=).
  for (const skin of ['navy', 'night', 'desert', 'dazzle']) {
    await startRun(page, skin === 'navy' ? '' : `&skin=${skin}`);
    await reset(page);
    const from = await fireAtDrone(page, 2);
    if (skin === 'navy') {
      // (The fore gun sits 64 ahead of the centre, the aft one 70 astern.)
      check(!!from[0] && Math.abs(from[0].dx - 64) < 12 && !!from[1] && Math.abs(from[1].dx + 70) < 12, `${tag}: shots leave the fore gun then the aft gun (${JSON.stringify(from)})`);
    }
    await shoot(page, skin === 'navy' ? 'firing' : `skin-${skin}`, vw, vh);
    if (skin !== 'navy') continue;
    // Hull low: the hits, smoke and fire.
    await reset(page, { hp: 2 });
    await tick(page, 30);
    await shoot(page, 'hull-low', vw, vh);
    // Overdrive (the heal from the hull put back played out first).
    await reset(page);
    await tick(page, 150);
    await fireAtDrone(page, 1, 'g.overdriveT = 4;');
    await shoot(page, 'overdrive', vw, vh);
    // Heal and ammo, caught with the number up.
    await reset(page, { hp: 3 });
    await tick(page, 150);
    await page.evaluate(() => { const g = window.__v3.game(); g.carrierHp = Math.min(g.stats.carrierHp, g.carrierHp + 6); });
    await tick(page, 1);
    check((await page.evaluate(() => window.__v3.mends().some((m) => m.kind === 'heal' && m.on === 'c'))), `${tag}: the heal plays on the cruiser`);
    await tick(page, 60);
    await shoot(page, 'heal', vw, vh);
    await tick(page, 120);
    await reset(page, { ammo: 1 });
    await tick(page, 20);
    await page.evaluate(() => { const g = window.__v3.game(); g.ammo = g.stats.rack; g.events.push({ kind: 'pickup', pickup: 'ammo' }); });
    await tick(page, 1);
    check((await page.evaluate(() => window.__v3.mends().some((m) => m.kind === 'ammo'))), `${tag}: the ammo resupply plays on the cruiser`);
    await tick(page, 44);
    await shoot(page, 'ammo', vw, vh);
    await tick(page, 120);
    // The weapon looks (pick-swap), each firing.
    for (const w of ['flak', 'railgun', 'tesla', 'seeker', 'scatter', 'lance', 'thermo']) {
      await reset(page, { weapon: w });
      await tick(page, 30);
      await fireAtDrone(page, 2);
      await shoot(page, `weapon-${w}`, vw, vh);
    }
  }

  // The Armory's Paint tab and the main menu's backdrop.
  await page.goto(`${BASE_URL}/v3.html?seed=7`, { waitUntil: 'networkidle' });
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('straitwatch.v3.progress', JSON.stringify(s)); }, SAVE);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-screen="menu"]');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${SHOT_DIR}/menu-${tag}.png` });
  // The backdrop alone (the menu hidden): the map sailing behind it, the
  // cruiser on it.
  const hide = await page.addStyleTag({ content: '.v2-overlay { visibility: hidden !important; }' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOT_DIR}/menu-backdrop-${tag}.png` });
  await hide.evaluate((e) => e.remove());
  await page.tap('.v3-armory-btn');
  await page.waitForSelector('[data-screen="armory"]');
  await page.tap('.v3-paint-tab');
  await page.waitForTimeout(400);
  const night = await page.$('[data-skin="night"]');
  if (night) await night.tap();
  await page.waitForTimeout(800);
  check((await page.$$('[data-skin] canvas')).length >= 2, `${tag}: the Paint tab draws a cruiser on each card`);
  await page.screenshot({ path: `${SHOT_DIR}/paint-tab-${tag}.png` });
  await ctx.close();
}

await browser.close();
if (errors.length) {
  console.error('FAIL:', errors.join('\n'));
  process.exitCode = 1;
} else console.log('ok: cruiser shots in', SHOT_DIR);
