// Art redraw round 1: close-ups of the drone kinds, which render.mjs has no
// entry for (the attack drone, the mini-drone, the mothership, the guard
// drone; the sprinter and scavenger for comparison). Same method as
// render.mjs: a real run through the test hook (window.__v3), the clock
// frozen, the window blown up so the square crop needs no upscaling.
//
// Usage:
//   npx vite build && npx vite preview --port 4174 &
//   OUT_DIR=tools/v3/art-review/round1/redraw/after node tools/v3/art-review/round1/redraw/drones.mjs
// Writes <OUT_DIR>/close/drone-<kind>.png (640 x 640) and
// <OUT_DIR>/close/drones.png (all of them side by side, at phone scale).

import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4174';
const OUT_DIR = process.env.OUT_DIR ?? 'tools/v3/art-review/round1/redraw/after';
const CHROMIUM = process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
const PHONE = { width: 874, height: 402 };
const DPR = 2;
const CLOSE_PX = 640;

// kind: how it is launched ('queue': a wave launch from base 1; 'foe': the
// enemy build's hook), size: rough world diameter for the crop.
const KINDS = [
  { kind: 'drone', how: 'queue', size: 44 },
  { kind: 'minidrone', how: 'queue', size: 34 },
  { kind: 'mothership', how: 'queue', size: 80 },
  { kind: 'guard', how: 'foe', foe: 'guard', size: 40 },
  { kind: 'sprinter', how: 'foe', foe: 'sprinter', size: 44 },
  { kind: 'scavenger', how: 'foe', foe: 'scavenger', size: 60 },
];

async function startRun(page) {
  await page.goto(`${BASE_URL}/v3.html?seed=7`, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-screen="menu"]');
  await page.tap('[data-map="strait"]');
  await page.waitForSelector('[data-screen="loadout"]');
  await page.tap('[data-start]');
  await page.waitForSelector('.playing');
  await page.evaluate(() => {
    const v = window.__v3;
    v.clock(true);
    v.freeze(true);
    for (const q of v.game().queue) q.at += 10000;
    const st = document.createElement('style');
    st.textContent = '.v2-alert { display: none !important; }';
    document.head.append(st);
  });
}

async function draw(page) {
  await page.evaluate(() => {
    window.__v3.tick(16);
    window.__v3.tick(16);
  });
}

/** Is this shot blank (mostly page black: the canvas cleared)? */
async function blank(page, buf) {
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, 32, 32);
    const d = x.getImageData(0, 0, 32, 32).data;
    let dark = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 50) dark++;
    return dark / (d.length / 4) > 0.5;
  }, buf.toString('base64'));
}

/** A shot of the frozen frame; a blank one (a resize cleared the canvas) is
 *  retaken after nudging the window a pixel and back, as render.mjs does. */
async function shoot(page, clip) {
  for (let i = 0; i < 6; i++) {
    const buf = await page.screenshot({ clip });
    if (!(await blank(page, buf))) return buf;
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

async function capture(browser, k) {
  const ctx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await startRun(page);
  const pos = await page.evaluate(({ kind, how, foe }) => {
    const v = window.__v3;
    const g = v.game();
    if (how === 'queue') g.queue.unshift({ at: g.waveT, kind, base: 1 });
    else v.foe(foe, 1);
    const find = () => v.game().threats.find((t) => t.kind === kind && !t.dead);
    for (let i = 0; i < 40 * 60; i++) {
      const t = find();
      if (t && t.y > 260 && t.x > 200 && t.x < 1400 && t.age > 1) break;
      v.advance(1 / 60);
    }
    const t = find();
    return t ? { x: t.x, y: t.y } : null;
  }, k);
  if (!pos) throw new Error(`${k.kind}: not found`);
  await draw(page);
  const scale1 = (await page.evaluate(() => window.__v3.toClient(100, 0).x - window.__v3.toClient(0, 0).x)) / 100;
  // At phone scale: a crop for the line-up.
  const c0 = await page.evaluate(({ x, y }) => window.__v3.toClient(x, y), pos);
  const small = 70 * scale1;
  const phone = await shoot(page, { x: c0.x - small / 2, y: c0.y - small / 2, width: small, height: small });
  // Close: blown up.
  const side = k.size * 2.2;
  const z = Math.max(1, Math.min(7, CLOSE_PX / DPR / (side * scale1)));
  await page.setViewportSize({ width: Math.round(PHONE.width * z), height: Math.round(PHONE.height * z) });
  await page.waitForTimeout(150);
  await draw(page);
  const big = await page.evaluate(({ x, y }) => ({ c: window.__v3.toClient(x, y), s: (window.__v3.toClient(100, 0).x - window.__v3.toClient(0, 0).x) / 100 }), pos);
  const sideCss = side * big.s;
  const close = await shoot(page, { x: big.c.x - sideCss / 2, y: big.c.y - sideCss / 2, width: sideCss, height: sideCss });
  if (errors.length) console.warn(`${k.kind}: page errors`, errors);
  await ctx.close();
  return { close, phone };
}

const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] });
mkdirSync(`${OUT_DIR}/close`, { recursive: true });
const phones = [];
try {
  for (const k of KINDS) {
    const { close, phone } = await capture(browser, k);
    writeFileSync(`${OUT_DIR}/close/drone-${k.kind}.png`, close);
    phones.push(phone);
    console.log(`${k.kind}: ok`);
  }
  // The line-up: every kind at phone scale, side by side, blown up 3x.
  const page = await (await browser.newContext()).newPage();
  const strip = await page.evaluate(async (imgs) => {
    const els = await Promise.all(imgs.map(async (b64) => {
      const i = new Image();
      i.src = `data:image/png;base64,${b64}`;
      await i.decode();
      return i;
    }));
    const cell = 210;
    const c = document.createElement('canvas');
    c.width = cell * els.length;
    c.height = cell;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    els.forEach((im, k) => x.drawImage(im, k * cell, 0, cell, cell));
    return c.toDataURL('image/png').split(',')[1];
  }, phones.map((b) => b.toString('base64')));
  writeFileSync(`${OUT_DIR}/close/drones.png`, Buffer.from(strip, 'base64'));
} finally {
  await browser.close();
}
