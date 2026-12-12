// The concepts the player picked on 2026-12-08, built for real: before and
// after phone screenshots (docs/design/v3-concepts-dec8.md, "Picked").
//   <tag>-hp.jpg          several enemies over the water, one just hit
//   <tag>-hp-last.jpg     the same some 2.5 s on: a heavy on its last hit
//   <tag>-hp-plate.jpg    the armoured drone's plate chipped (and a close-up)
//   <tag>-heavy.jpg       two heavy cruise missiles (and a close-up, .png)
//   <tag>-carrier.jpg     the carrier in a run (after: in Night Ops)
//   after-paint-<w>.png   the Armory's Paint tab (874x402, 667x375)
//   after-paint-locked.png  the Paint tab before chapter 1 is cleared
//   after-skin-toast.png  the menu's "New carrier skin" toast
// <tag> is `before` (a build of the base branch) or `after` (this one).
// Usage:
//   npx vite build && npx vite preview --port 4472 &
//   BASE_URL=http://localhost:4472 TAG=after node tools/v3/concepts/dec8/picked.mjs
// The frame helpers are copied from tools/v3/concepts/dec8/render.mjs.

import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4472';
const TAG = process.env.TAG ?? 'after';
const OUT_DIR = process.env.OUT_DIR ?? 'docs/design/img/concepts-picked';
const CHROMIUM = process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
const PHONE = { width: 874, height: 402 };
const DPR = 2;

// A player with chapter 1 cleared (Night Ops unlocked) and it painted on.
const CLEARED = ['strait', 'kesh', 'marrow', 'gauntlet', 'harbor'];
const SAVE = (cleared, skin) => ({
  unlocked: cleared.length + 1,
  best: {},
  cards: 16,
  armory: { reload: 5, warhead: 2, plating: 3, repair: 4, stockpile: 5 },
  equipped: { gun: 'reload', hull: 'repair', supply: 'stockpile' },
  cleared,
  armoryV: 3,
  economyV: 2,
  scrap: 420,
  scrapEarned: 3870,
  open: [],
  mapsV: 2,
  ...(skin ? { skin, skinsSeen: ['night'] } : {}),
});

const STEP_UNTIL = `(test, max = 20) => {
  const v = window.__v3;
  for (let i = 0; i < max * 60; i++) {
    const g = v.game();
    if (test(g)) return true;
    v.advance(1 / 60);
  }
  return test(v.game());
}`;

/** Six enemies over open water, drawn once untouched, then one heavy is
 *  hit (8 to 5): the frame after the hit. `later` runs the sim on 2.5 s
 *  with the other heavy hit down to its last (the ring stays on it). */
const HP_SCENE = (later, plate = false) => `async (g, v, until) => {
  const want = { heavy: 2, mothership: 1, bomber: 1 };
  for (const [kind, n] of Object.entries(want)) for (let i = 0; i < n; i++) g.queue.unshift({ at: g.waveT + i * 0.2, kind, base: kind === 'bomber' ? -1 : 1 });
  v.foe('attackHeli', 1);
  v.foe('armored', 1);
  const count = (g, k) => g.threats.filter((t) => t.kind === k && !t.dead).length;
  until((g) => count(g, 'heavy') >= 2 && count(g, 'mothership') >= 1 && count(g, 'bomber') >= 1 && count(g, 'attackHeli') >= 1 && count(g, 'armored') >= 1, 30);
  const keep = new Set(['heavy', 'mothership', 'bomber', 'attackHeli', 'armored']);
  g.threats = g.threats.filter((t) => keep.has(t.kind) && !t.dead);
  const one = (k, i = 0) => g.threats.filter((t) => t.kind === k)[i];
  const place = (t, x, y, a) => { if (!t) return; t.x = x; t.y = y; t.heading = a; const s = Math.hypot(t.vx, t.vy) || 40; t.vx = Math.cos(a) * s; t.vy = Math.sin(a) * s; };
  const h1 = one('heavy', 0), h2 = one('heavy', 1), m = one('mothership'), b = one('bomber'), heli = one('attackHeli'), ar = one('armored');
  place(h1, 630, 320, 0.35);
  place(h2, 915, 300, 2.5);
  place(m, 775, 470, 1.2);
  place(heli, 985, 470, 2.9);
  place(ar, 570, 480, 0.5);
  place(b, 790, 165, 0);
  g.threats = g.threats.filter((t) => t === h1 || t === h2 || t === m || t === b || t === heli || t === ar);
  v.advance(1 / 60); v.tick(16);
  ${plate ? `
  // The armoured drone's plate chipped (4 to 3), nothing else.
  if (ar.foe) ar.foe.n = Math.max(0, ar.foe.n - 1);
  v.advance(1 / 60);
  return { x: ar.x, y: ar.y, size: 120, zoom: 1 };
  ` : ''}
  ${later ? `
  // h2 down to its last hit, then 2.5 s on (its ring stays; h1's is gone).
  h1.hp = 5;
  h2.hp = 1;
  v.advance(1 / 60); v.tick(16);
  v.advance(2.5);
  ` : `
  // One hit: the heavy on the left, 8 to 5.
  h1.hp = 5;
  v.advance(1 / 60);
  `}
  return { x: 775, y: 340 };
}`;

const HEAVY_SCENE = `async (g, v, until) => {
  g.queue.unshift({ at: g.waveT, kind: 'heavy', base: 1 });
  g.queue.unshift({ at: g.waveT + 0.3, kind: 'heavy', base: 1 });
  until((g) => g.threats.filter((t) => t.kind === 'heavy').length >= 2, 20);
  g.threats = g.threats.filter((t) => t.kind === 'heavy');
  const [a, b] = g.threats;
  const place = (t, x, y, ang) => { t.x = x; t.y = y; t.heading = ang; const s = Math.hypot(t.vx, t.vy) || 55; t.vx = Math.cos(ang) * s; t.vy = Math.sin(ang) * s; };
  place(a, 760, 380, 0.55);
  place(b, 1040, 300, 2.3);
  v.advance(1 / 60); v.tick(16);
  return { x: 760, y: 380, size: 70, zoom: 3 };
}`;

const CARRIER_SCENE = `async (g, v, until) => {
  until((g) => g.ships.some((s) => s.x > 500), 30);
  return { x: g.map.carrier.x, y: g.map.carrier.y - 10, size: 180, zoom: 1.25 };
}`;

const SHOTS = [
  { id: 'hp', scene: HP_SCENE(false) },
  { id: 'hp-last', scene: HP_SCENE(true) },
  { id: 'hp-plate', scene: HP_SCENE(false, true), close: true },
  { id: 'heavy', scene: HEAVY_SCENE, close: true },
  { id: 'carrier', scene: CARRIER_SCENE, keepQueue: true, skin: 'night', close: true },
];

async function startRun(page, a) {
  await page.goto(`${BASE_URL}/v3.html?seed=7`, { waitUntil: 'networkidle' });
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('straitwatch.v3.progress', JSON.stringify(s));
  }, SAVE(CLEARED, a.skin));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-screen="menu"]');
  await page.tap('[data-chapter="1"]').catch(() => {});
  await page.tap('[data-map="strait"]');
  await page.waitForSelector('[data-screen="loadout"]');
  await page.tap('[data-start]');
  await page.waitForSelector('.playing');
  await page.evaluate((keep) => {
    const v = window.__v3;
    v.clock(true);
    v.freeze(true);
    if (!keep) {
      for (const q of v.game().queue) q.at += 10000;
      for (const c of v.game().enc?.calls ?? []) c.at += 10000;
    }
    const st = document.createElement('style');
    st.textContent = '.v2-alert { display: none !important; }';
    document.head.append(st);
  }, !!a.keepQueue);
}

async function draw(page) {
  await page.evaluate(() => {
    window.__v3.tick(16);
    window.__v3.tick(16);
  });
}

async function blank(tool, buf) {
  return tool.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data;
    let dark = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 50) dark++;
    return dark / (d.length / 4) > 0.5;
  }, buf.toString('base64'));
}

async function shoot(page, tool, clip) {
  for (let i = 0; i < 5; i++) {
    const buf = await page.screenshot(clip ? { clip } : {});
    if (!(await blank(tool, buf))) return buf;
    const vp = page.viewportSize();
    await page.setViewportSize({ width: vp.width + 1, height: vp.height });
    await page.waitForTimeout(100);
    await draw(page);
    await page.setViewportSize(vp);
    await page.waitForTimeout(100);
    await draw(page);
  }
  throw new Error('the frame stays blank');
}

async function jpeg(tool, buf) {
  const url = await tool.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/jpeg', 0.88);
  }, buf.toString('base64'));
  return Buffer.from(url.split(',')[1], 'base64');
}

async function render(browser, tool, a) {
  const ctx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
  try {
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await startRun(page, a);
    const pos = await page.evaluate(`(async () => { const v = window.__v3; const until = ${STEP_UNTIL}; return (${a.scene})(v.game(), v, until); })()`);
    if (!pos) throw new Error(`${a.id}: not on screen`);
    await draw(page);
    // The whole phone screen, as the player sees it.
    writeFileSync(`${OUT_DIR}/${TAG}-${a.id}.jpg`, await jpeg(tool, await shoot(page, tool, null)));
    if (a.close) {
      // A close crop round it at the phone's own pixels.
      const c = await page.evaluate(({ x, y }) => window.__v3.toClient(x, y), pos);
      const s = (await page.evaluate(() => window.__v3.toClient(100, 0).x - window.__v3.toClient(0, 0).x)) / 100;
      const side = Math.min(PHONE.height, pos.size * pos.zoom * s);
      const bx = Math.max(0, Math.min(PHONE.width - side, c.x - side / 2));
      const by = Math.max(0, Math.min(PHONE.height - side, c.y - side / 2));
      writeFileSync(`${OUT_DIR}/${TAG}-${a.id}-close.png`, await shoot(page, tool, { x: bx, y: by, width: side, height: side }));
    }
    if (errors.length) console.warn(`${a.id}: page errors`, errors);
  } finally {
    await ctx.close();
  }
}

/** The Armory's Paint tab (this build only). */
async function paintShots(browser) {
  for (const [w, h, cleared, name] of [
    [874, 402, CLEARED, 'after-paint-874.png'],
    [667, 375, CLEARED, 'after-paint-667.png'],
    [874, 402, ['strait', 'kesh', 'marrow'], 'after-paint-locked.png'],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/v3.html`, { waitUntil: 'networkidle' });
    await page.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('straitwatch.v3.progress', JSON.stringify(s));
    }, { ...SAVE(cleared), skinsSeen: ['night'] });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-screen="menu"]');
    await page.locator('.v3-armory-btn').tap();
    await page.waitForSelector('[data-screen="armory"]');
    await page.locator('[data-bay="paint"]').tap();
    await page.locator('.v3-skin-card[data-skin="night"]').tap();
    if (cleared.length >= 5) await page.locator('[data-paint-skin="night"]').tap();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT_DIR}/${name}` });
    await ctx.close();
  }
  // The menu's toast for a skin just unlocked.
  const ctx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${BASE_URL}/v3.html`, { waitUntil: 'networkidle' });
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('straitwatch.v3.progress', JSON.stringify(s));
  }, SAVE(CLEARED));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-skin-unlocked]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT_DIR}/after-skin-toast.png` });
  await ctx.close();
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] });
  const tool = await (await browser.newContext({ deviceScaleFactor: 1 })).newPage();
  const failed = [];
  try {
    for (const a of SHOTS) {
      try {
        await render(browser, tool, a);
        console.log(`${TAG}-${a.id}: ok`);
      } catch (e) {
        failed.push(a.id);
        console.error(`${a.id}: FAILED`, e.message);
      }
    }
    if (TAG === 'after') await paintShots(browser);
  } finally {
    await browser.close();
  }
  if (failed.length) {
    console.error(`failed: ${failed.join(' ')}`);
    process.exitCode = 1;
  }
}

await main();
