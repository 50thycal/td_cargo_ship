// Concept round 2026-12-08: real game frames of each concept (enemy hit
// points ?hp=, the heavy cruise missile ?heavy=, the carrier's skin ?skin=;
// src/v3/ui/looks.ts), next to the current look, for the review page.
// The browser helpers are copied from tools/v3/art-review/render.mjs (same
// phone, same frozen-frame shots and crops); see there for the details.
//   close/<id>.png    640 x 640 close-up
//   context/<id>.jpg  1280 x 720 in-play crop of the phone screen
// (The ?hp=a|b|c, ?heavy=a|b|c toggles were removed when the picks were
// built; re-render these from PR #334. See picked.mjs for the built looks.)
// Usage:
//   npx vite build && npx vite preview --port 4191 &
//   BASE_URL=http://localhost:4191 node tools/v3/concepts/dec8/render.mjs [id ...]

import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4191';
const OUT_DIR = process.env.OUT_DIR ?? 'tools/v3/concepts/dec8';
const CHROMIUM = process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
const PHONE = { width: 874, height: 402 };
const DPR = 2;
const CLOSE_PX = 640;
const CTX_W = 1280;
const CTX_H = 720;

const STEP_UNTIL = `(test, max = 20) => {
  const v = window.__v3;
  for (let i = 0; i < max * 60; i++) {
    const g = v.game();
    if (test(g)) return true;
    v.advance(1 / 60);
  }
  return test(v.game());
}`;

// --- Scenes (page side) --------------------------------------------------------

/** Several enemies over open water: two heavy missiles (one hit, one not),
 *  a mothership on its last hit, an attack helicopter untouched, an armoured
 *  drone with its plate chipped, and a missile bomber hit once. The scene is
 *  drawn once at full health (so the hit-flash concepts see the hits land),
 *  then the hits are taken. Returns the close-up's centre. */
const HP_SCENE = `async (g, v, until) => {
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
  // The hits.
  h1.hp = 5;
  m.hp = 1;
  b.hp = 2;
  if (ar.foe) ar.foe.n = Math.max(0, ar.foe.n - 1);
  // A step, so the frozen frame is drawn again with the hits.
  v.advance(1 / 60);
  return { x: 775, y: 360, size: 150, zoom: 3.6 };
}`;

/** Two heavy cruise missiles over the water, one framed close. */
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

/** The carrier. */
const CARRIER_SCENE = `async (g, v, until) => {
  until((g) => g.ships.some((s) => s.x > 500), 30);
  return { x: g.map.carrier.x, y: g.map.carrier.y - 10, size: 180, zoom: 1.25 };
}`;

/** The Dreadnought (boss bar kept), from its Test Lab slice. */
const BOSS_SCENE = `async (g, v, until) => {
  const find = (g) => g.threats.find((t) => t.kind === 'dreadnought' && !t.dead);
  until((g) => { const t = find(g); return !!t && t.x > 380 && t.x < 1200; }, 90);
  const t = find(g);
  v.advance(1 / 60); v.tick(16);
  t.hp = Math.round((t.maxHp ?? 50) * 0.55);
  for (const s of g.threats) if (s.kind === 'turret' && s.from === t.id) { s.hp = Math.max(1, s.hp - 2); break; }
  v.advance(1 / 60);
  return t ? { x: t.x, y: t.y, size: 260, zoom: 1.4 } : null;
}`;

const SHOTS = [
  { id: 'hp-base', q: '', scene: HP_SCENE },
  { id: 'hp-a', q: 'hp=a', scene: HP_SCENE },
  { id: 'hp-b', q: 'hp=b', scene: HP_SCENE },
  { id: 'hp-c', q: 'hp=c', scene: HP_SCENE },
  { id: 'hp-boss-b', q: 'hp=b', scene: BOSS_SCENE, start: 'lab=map-dreadnought&plays=slice', keepQueue: true },
  { id: 'heavy-base', q: '', scene: HEAVY_SCENE },
  { id: 'heavy-a', q: 'heavy=a', scene: HEAVY_SCENE },
  { id: 'heavy-b', q: 'heavy=b', scene: HEAVY_SCENE },
  { id: 'heavy-c', q: 'heavy=c', scene: HEAVY_SCENE },
  { id: 'skin-base', q: '', scene: CARRIER_SCENE, keepQueue: true },
  { id: 'skin-a', q: 'skin=night', scene: CARRIER_SCENE, keepQueue: true },
  { id: 'skin-b', q: 'skin=desert', scene: CARRIER_SCENE, keepQueue: true },
  { id: 'skin-c', q: 'skin=dazzle', scene: CARRIER_SCENE, keepQueue: true },
];

// (A paused tick only redraws when the step count has changed: hence the
// single steps above.)

// --- Browser (copied from tools/v3/art-review/render.mjs) ----------------------

async function startRun(page, a) {
  const q = a.q ? `&${a.q}` : '';
  await page.goto(`${BASE_URL}/v3.html?seed=7${q}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  if (a.start) {
    await page.goto(`${BASE_URL}/v3.html?seed=7${q}&${a.start}`, { waitUntil: 'networkidle' });
  } else {
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-screen="menu"]');
    await page.tap('[data-map="strait"]');
    await page.waitForSelector('[data-screen="loadout"]');
    await page.tap('[data-start]');
  }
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
    const buf = await page.screenshot({ clip });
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

async function resize(tool, buf, w, h, type) {
  const url = await tool.evaluate(
    async ({ b64, w, h, type }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(img, 0, 0, w, h);
      return c.toDataURL(type, 0.88);
    },
    { b64: buf.toString('base64'), w, h, type },
  );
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
    if (process.env.DEBUG) await page.screenshot({ path: `${OUT_DIR}/debug-${a.id}.png` });
    // Context: a 16:9 crop of the phone screen, the full height.
    const c = await page.evaluate(({ x, y }) => window.__v3.toClient(x, y), pos);
    const ch = PHONE.height;
    const cw = Math.round((ch * 16) / 9);
    const cx = Math.max(0, Math.min(PHONE.width - cw, c.x - cw / 2));
    const shot = await shoot(page, tool, { x: cx, y: 0, width: cw, height: ch });
    writeFileSync(`${OUT_DIR}/context/${a.id}.jpg`, await resize(tool, shot, CTX_W, CTX_H, 'image/jpeg'));
    // Close: the window blown up so the crop needs no upscaling.
    const scale1 = (await page.evaluate(() => window.__v3.toClient(100, 0).x - window.__v3.toClient(0, 0).x)) / 100;
    const side = pos.size * (pos.zoom ?? 3);
    const k = Math.max(1, Math.min(7, CLOSE_PX / DPR / (side * scale1)));
    await page.setViewportSize({ width: Math.round(PHONE.width * k), height: Math.round(PHONE.height * k) });
    await page.waitForTimeout(150);
    await draw(page);
    const big = await page.evaluate(({ x, y }) => ({ c: window.__v3.toClient(x, y), s: (window.__v3.toClient(100, 0).x - window.__v3.toClient(0, 0).x) / 100 }), pos);
    const sideCss = side * big.s;
    const vp = page.viewportSize();
    const bx = Math.max(0, Math.min(vp.width - sideCss, big.c.x - sideCss / 2));
    const by = Math.max(0, Math.min(vp.height - sideCss, big.c.y - sideCss / 2));
    const closeRaw = await shoot(page, tool, { x: bx, y: by, width: sideCss, height: sideCss });
    writeFileSync(`${OUT_DIR}/close/${a.id}.png`, await resize(tool, closeRaw, CLOSE_PX, CLOSE_PX, 'image/png'));
    if (errors.length) console.warn(`${a.id}: page errors`, errors);
  } finally {
    await ctx.close();
  }
}

async function main() {
  const only = process.argv.slice(2);
  mkdirSync(`${OUT_DIR}/close`, { recursive: true });
  mkdirSync(`${OUT_DIR}/context`, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] });
  const tool = await (await browser.newContext({ deviceScaleFactor: 1 })).newPage();
  const failed = [];
  try {
    for (const a of SHOTS) {
      if (only.length && !only.includes(a.id)) continue;
      try {
        await render(browser, tool, a);
        console.log(`${a.id}: ok`);
      } catch (e) {
        failed.push(a.id);
        console.error(`${a.id}: FAILED`, e.message);
      }
    }
  } finally {
    await browser.close();
  }
  if (failed.length) {
    console.error(`failed: ${failed.join(' ')}`);
    process.exitCode = 1;
  }
}

await main();
