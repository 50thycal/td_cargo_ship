// Ship poll video, step 1: the plates. Real game frames (The Strait, seed 7)
// rendered at 4.5 device px a world unit, one JPEG a video frame (30 fps),
// of the world region x 230..1250, y 0..900 (the union of what the vertical
// and the landscape cuts frame). The compositor (make.mjs) zooms and crops
// them, so the close-ups are drawn, not upscaled.
//
//   today: the game as it plays, the carrier firing for real (taps on the
//          drones through the touchscreen; the game's own interceptors).
//   cv bb cg bc ar: the concept ship in the berth (ship-hook.patch build),
//          turrets tracking a finger and firing in turn (sim.js).
//
// Needs the patched build served at BASE_URL (see ../render.mjs's header).

import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DEC10 = join(HERE, '..');
const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4192';
const CHROMIUM = process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
export const FPS = 30;
/** Device px a world unit, and the region of the world in the plates. */
export const P = 4.5;
export const REGION = { x: 230, y: 0, w: 1020, h: 900 };
/** Plate length (s) of each beat. */
export const PLATE_LEN = { today: 3.2, cv: 4.8, bb: 4.8, cg: 4.8, bc: 4.8, ar: 4.8 };

const SRC = ['../dec9/carriers.js', 'ships.js', 'jets.js', 'scenes.js', 'video/sim.js'].map((f) => readFileSync(join(DEC10, f), 'utf8')).join('\n;\n');

async function startRun(page) {
  await page.setViewportSize({ width: 874, height: 402 });
  await page.goto(`${BASE_URL}/v3.html?seed=7`, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-screen="menu"]');
  await page.tap('[data-map="strait"]');
  await page.waitForSelector('[data-screen="loadout"]');
  await page.tap('[data-start]');
  await page.waitForSelector('.playing');
  await page.evaluate((src) => {
    const v = window.__v3;
    v.clock(true);
    v.freeze(true);
    const st = document.createElement('style');
    st.textContent = '.v2-alert, .v3-tip, .v3-hud, .v2-hud { opacity: 0 !important; }';
    document.head.append(st);
    for (let i = 0; i < 30 * 60 && !v.game().ships.some((s) => s.x > 520); i++) v.advance(1 / 60);
    (0, eval)(src);
  }, SRC);
  // The big page: the world at P device px a unit (DPR 2).
  const css = P / 2;
  await page.setViewportSize({ width: Math.round(1600 * css + 72), height: Math.round(900 * css) });
  await page.waitForTimeout(300);
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => {
      window.__v3.game().steps += 1;
      window.__v3.tick(16);
    });
    await page.waitForTimeout(100);
  }
}

async function clipOf(page) {
  const r = await page.evaluate(() => ({ a: window.__v3.toClient(0, 0), b: window.__v3.toClient(1600, 0) }));
  const k = (r.b.x - r.a.x) / 1600;
  if (Math.abs(k * 2 - P) > 0.01) throw new Error(`scale ${k * 2}, wanted ${P}`);
  return { x: r.a.x + REGION.x * k, y: r.a.y + REGION.y * k, width: REGION.w * k, height: REGION.h * k };
}

async function concept(page, id, dir) {
  await page.evaluate((id) => {
    window.__beat = window.PV.concept(id);
  }, id);
  const clip = await clipOf(page);
  const n = Math.round(PLATE_LEN[id] * FPS);
  for (let f = 0; f < n; f++) {
    await page.evaluate((dt) => window.__beat.step(dt), 1 / FPS);
    writeFileSync(join(dir, `f${String(f).padStart(4, '0')}.jpg`), await page.screenshot({ clip, type: 'jpeg', quality: 90 }));
  }
}

/** Today: the game runs on its own clock (two 60 Hz frames a video frame),
 *  and a finger taps the drones in turn, as a player would. */
async function today(page, dir) {
  await page.evaluate(() => {
    const v = window.__v3;
    window.__shipConcept = undefined;
    window.__mk = { x: 905, y: 330, k: 1 };
    window.__conceptOverlay = (c) => window.PV.finger(c, window.__mk.x, window.__mk.y, window.__mk.k);
    v.freeze(false);
  });
  const clip = await clipOf(page);
  const n = Math.round(PLATE_LEN.today * FPS);
  let next = 0.35;
  let aim = null;
  for (let f = 0; f < n; f++) {
    const t = f / FPS;
    // The finger follows its drone; taps it every 0.5 s (the rack never runs dry).
    const tap = await page.evaluate(
      ({ t, next, aimId }) => {
        const v = window.__v3;
        const g = v.game();
        let th = g.threats.find((x) => x.id === aimId && !x.dead);
        if (!th) {
          const live = g.threats.filter((x) => window.PV.inView(x));
          live.sort((a, b) => Math.hypot(a.x - window.__mk.x, a.y - window.__mk.y) - Math.hypot(b.x - window.__mk.x, b.y - window.__mk.y));
          th = live[0];
        }
        if (!th) return { aimId: null };
        const k = 0.35;
        window.__mk.x += (th.x - window.__mk.x) * k;
        window.__mk.y += (th.y - window.__mk.y) * k;
        window.__mk.k = Math.min(1, window.__mk.k + 1 / 30 / 0.35);
        const close = Math.hypot(th.x - window.__mk.x, th.y - window.__mk.y) < 10;
        const go = close && t >= next;
        if (go) window.__mk.k = 0;
        return { aimId: th.id, go, at: v.toClient(th.x, th.y) };
      },
      { t, next, aimId: aim },
    );
    aim = tap.aimId;
    if (tap.go) {
      await page.touchscreen.tap(tap.at.x, tap.at.y);
      next = t + 0.5;
    }
    await page.evaluate(() => {
      window.__v3.tick(1000 / 60);
      window.__v3.tick(1000 / 60);
    });
    writeFileSync(join(dir, `f${String(f).padStart(4, '0')}.jpg`), await page.screenshot({ clip, type: 'jpeg', quality: 90 }));
  }
  const cw = await page.evaluate(() => document.querySelector('canvas').width);
  console.log(`today: canvas ${cw} px wide at the end`);
}

export async function renderPlates(work, ids) {
  const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] });
  try {
    for (const id of ids) {
      const dir = join(work, 'plates', id);
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
      const ctx = await browser.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 2, hasTouch: true });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await startRun(page);
      const t0 = Date.now();
      if (id === 'today') await today(page, dir);
      else await concept(page, id, dir);
      console.log(`plates ${id}: ${((Date.now() - t0) / 1000).toFixed(0)} s${errors.length ? ' errors: ' + errors.join(' | ') : ''}`);
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const work = process.env.WORK ?? '/tmp/ship-poll';
  const ids = process.argv.slice(2);
  await renderPlates(work, ids.length ? ids : Object.keys(PLATE_LEN));
}
