// The heal and ammo animations (concept round dec10: heal-weld picked, ammo
// in its style; ui/mend.ts, ui/mendFx.ts): a still at the number's peak and
// a frame strip of each, at two phone sizes held sideways (874×402,
// 667×375): the carrier mended, a cargo ship mended, rounds from an ammo
// crate; and the carrier's heal with reduced motion. The scenes are set by
// hand (hull points, the rack) on a run's first wave, the frame loop on the
// test's clock, so each frame is the same every time. Fails on any page
// error.
//
// Usage:  npm run build && npm run preview -- --port 4173 &  node e2e/v3-heal-ammo-shots.mjs
// Env:    BASE_URL (default http://localhost:4173), SHOT_DIR (default docs/design/img/heal-ammo)

import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4173';
const SHOT_DIR = process.env.SHOT_DIR ?? 'docs/design/img/heal-ammo';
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

const browser = await chromium.launch({ executablePath: findChromium(), args: ['--no-sandbox'] });
const errors = [];

async function startRun(page) {
  await page.goto(`${BASE_URL}/v3.html?seed=7`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.v2-map-card[data-map]');
  await page.click('.v2-map-card[data-map]');
  for (let i = 0; i < 10; i++) {
    await page.waitForTimeout(700);
    if ((await page.evaluate(() => window.__v3?.game()?.phase)) === 'wave' && !(await page.$('.v2-overlay.open'))) break;
    const b = await page.$('.v2-overlay.open .v2-btn.primary');
    if (b) await b.click().catch(() => {});
  }
  // Let the convoy sail in, then hold the clock and clear the sky.
  await page.waitForTimeout(4000);
  // The first-time tip would sit over the field: kept out of the shots.
  await page.addStyleTag({ content: '*:has(> .v3-tip-text) { display: none !important; }' });
  // The first-time tip would sit over the field: put it away.
  await page.evaluate(() => document.querySelectorAll('.v3-tip-close').forEach((b) => b.click()));
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    window.__v3.clock(true);
    const g = window.__v3.game();
    g.queue = [{ at: 1e9, kind: 'drone', base: 0 }];
    g.raiderQueue = [];
    g.threats = [];
    g.pickups = [];
  });
}

const tick = (page, n) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__v3.tick(1000 / 60); }, n);

/** The scene: hurt (or empty) first, a few frames to be seen so, then the mend. */
async function scene(page, kind) {
  return page.evaluate((kind) => {
    const g = window.__v3.game();
    g.threats = [];
    g.fx = [];
    if (kind === 'carrier') {
      for (const s of g.ships) s.hp = g.stats.shipHp;
      g.carrierHp = 3;
    } else if (kind === 'cargo') {
      // A ship well on screen, middle of the field.
      const s = [...g.ships].sort((a, b) => Math.abs(a.x - 800) + Math.abs(a.y - 450) - (Math.abs(b.x - 800) + Math.abs(b.y - 450)))[0];
      s.hp = 1;
      window.__mendShip = s.id;
    } else {
      g.ammo = 1;
      g.reloadT = 0;
    }
    return kind;
  }, kind);
}

async function mend(page, kind) {
  return page.evaluate((kind) => {
    const g = window.__v3.game();
    if (kind === 'carrier') g.carrierHp = Math.min(g.stats.carrierHp, g.carrierHp + 6);
    else if (kind === 'cargo') {
      const s = g.ships.find((o) => o.id === window.__mendShip);
      s.hp = g.stats.shipHp;
    } else {
      // As an ammo crate does (sim collect): the rack full, the pickup event.
      g.ammo = g.stats.rack;
      g.events.push({ kind: 'pickup', pickup: 'ammo' });
    }
  }, kind);
}

/** The anchor's spot on screen (CSS px). */
function anchorOf(page, kind) {
  return page.evaluate((kind) => {
    const g = window.__v3.game();
    if (kind === 'cargo') {
      const s = g.ships.find((o) => o.id === window.__mendShip);
      return window.__v3.toClient(s.x, s.y);
    }
    return window.__v3.toClient(g.map.carrier.x, g.map.carrier.y);
  }, kind);
}

/** A strip of `n` frames of the canvas around (cx, cy), `every` frames apart,
 *  composed in the page (one image). */
async function strip(page, kind, n, every, w, h) {
  return page.evaluate(
    async ([kind, n, every, w, h]) => {
      const cv = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
      const dpr = cv.width / cv.getBoundingClientRect().width;
      const out = document.createElement('canvas');
      const pad = 4;
      out.width = Math.round(n * w * dpr + (n + 1) * pad);
      out.height = Math.round(h * dpr + 2 * pad + 22);
      const o = out.getContext('2d');
      o.fillStyle = '#0b1218';
      o.fillRect(0, 0, out.width, out.height);
      for (let i = 0; i < n; i++) {
        const g = window.__v3.game();
        const at = kind === 'cargo' ? g.ships.find((s) => s.id === window.__mendShip) : g.map.carrier;
        const c = window.__v3.toClient(at.x, at.y);
        const r = cv.getBoundingClientRect();
        const sx = (c.x - r.left - w / 2) * dpr;
        const sy = (c.y - r.top - h * 0.62) * dpr;
        const dx = pad + i * (w * dpr + pad);
        o.drawImage(cv, sx, sy, w * dpr, h * dpr, dx, pad, w * dpr, h * dpr);
        const m = window.__v3.mends()[0];
        o.fillStyle = '#9fb3c4';
        o.font = `${Math.round(11 * dpr)}px sans-serif`;
        o.fillText(m ? `${m.age.toFixed(2)} s` : 'done', dx + 4, out.height - 6);
        for (let k = 0; k < every; k++) window.__v3.tick(1000 / 60);
      }
      return out.toDataURL('image/png');
    },
    [kind, n, every, w, h],
  );
}

const save = (name, url) => writeFileSync(`${SHOT_DIR}/${name}`, Buffer.from(url.split(',')[1], 'base64'));

for (const [vw, vh] of [[874, 402], [667, 375]]) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await startRun(page);
  for (const kind of ['carrier', 'cargo', 'ammo', 'carrier-still']) {
    const k = kind === 'carrier-still' ? 'carrier' : kind;
    await page.evaluate((on) => window.__v3.mendStill(on), kind === 'carrier-still');
    await page.evaluate(() => document.querySelectorAll('.v3-tip-close').forEach((b) => b.click()));
    await scene(page, k);
    await tick(page, 20);
    await mend(page, k);
    // One frame: the watch sees it.
    await tick(page, 1);
    const seen = await page.evaluate(() => window.__v3.mends().map((m) => `${m.kind}:${m.on}:${m.n}`));
    console.log(`${vw}x${vh} ${kind}: ${seen.join(' ')}`);
    if (!seen.length) errors.push(`${vw}x${vh} ${kind}: nothing played`);
    // A still with the number up (about 60% through), then the strip from the start.
    await tick(page, k === 'ammo' ? 44 : 62);
    await page.screenshot({ path: `${SHOT_DIR}/${kind}-${vw}x${vh}.png` });
    // Let it finish, then play it again for the strip.
    await tick(page, 120);
    await scene(page, k);
    await tick(page, 20);
    await mend(page, k);
    await tick(page, 1);
    const box = k === 'cargo' ? [150, 110] : [240, 150];
    const scale = vw / 874;
    save(`${kind}-strip-${vw}x${vh}.png`, await strip(page, k, 7, k === 'ammo' ? 13 : 16, Math.round(box[0] * scale), Math.round(box[1] * scale)));
    await tick(page, 120);
  }
  await ctx.close();
}

await browser.close();
if (errors.length) {
  console.error('FAIL:', errors.join('\n'));
  process.exitCode = 1;
} else console.log('ok: heal and ammo shots in', SHOT_DIR);
