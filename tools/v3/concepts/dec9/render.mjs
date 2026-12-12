// Concept round 2026-12-09 (dec9): the app icon, the carrier's looks, and the
// loading screen with a studio splash. Concepts only: nothing here changes the
// game. Everything is drawn in code, like the game:
//   carriers.js  the eight carrier looks (browser script; today's deck copied
//                from src/v3/ui/render.ts as the 'cvn' hull)
//   brand.js     the app icons, the studio logos and the loading screens
//                (browser script, canvas 2D)
// Outputs (beside this file):
//   close/<id>.png     the concept up close (carriers 1280x800; icons 1280x800
//                      sheets; splash and loading 1748x804, the phone's 874x402)
//   context/<id>.jpg   the concept in place (carriers: the phone frame in play;
//                      icons: a home screen; splash: the 1.5 s as a strip;
//                      loading: the iPhone launch image and how the phone crops it)
//   extra/*.jpg|png    the Armory's Paint tab with the looks, the hulls over the
//                      hit area, the full-size icons
//   icons/<id>-1024.png, launch/<id>-2732.png   the full-size files themselves
//
// The carrier frames are real game frames with the deck swapped: build the
// game with carrier-hook.patch applied (one line in drawCarrier that calls
// window.__carrierConcept when it is set), then revert it:
//   git apply tools/v3/concepts/dec9/carrier-hook.patch
//   npx vite build --outDir /tmp/dec9-dist && git checkout src/v3/ui/render.ts
//   (cd /tmp/dec9-dist && python3 -m http.server 4191) &
//   BASE_URL=http://localhost:4191 node tools/v3/concepts/dec9/render.mjs [group ...]
// Groups: carrier armory lineup icon splash loading (all when none given).

import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4191';
const OUT = process.env.OUT_DIR ?? HERE;
const CHROMIUM = process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
const PHONE = { width: 874, height: 402 };
const DPR = 2;
const CARRIERS_JS = readFileSync(join(HERE, 'carriers.js'), 'utf8');
const BRAND_JS = readFileSync(join(HERE, 'brand.js'), 'utf8');
const ROOT = join(HERE, '../../../..');
/** Today's icons and launch image, for the "Today" pictures. */
const TODAY = {
  ios: 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png',
  web: 'public/icons/icon-512.png',
  splash: 'assets-src/splash-2732.png',
};
const TODAY_URLS = Object.fromEntries(Object.entries(TODAY).map(([k, f]) => [k, `data:image/png;base64,${readFileSync(join(ROOT, f)).toString('base64')}`]));

const LOOK_IDS = ['free-cvn', 'free-lhd', 'free-cvs', 'ch1-night', 'ch2-desert', 'ch3-ghost', 'ch4-ww2', 'boss-gold'];

// --- Game frames (copied from tools/v3/concepts/dec8/render.mjs) -----------------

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

/** Put a look on the carrier (null: today's deck). */
async function wear(page, id) {
  await page.evaluate(
    ({ src, id }) => {
      if (!window.paintCarrierLook) (0, eval)(src);
      window.__carrierConcept = id ? (ctx) => window.paintCarrierLook(ctx, id) : undefined;
    },
    { src: CARRIERS_JS, id },
  );
}

async function carrierShots(browser, tool) {
  const ctx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
  try {
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await startRun(page);
    // The convoy in view, the carrier in its berth.
    await page.evaluate(() => {
      const v = window.__v3;
      for (let i = 0; i < 30 * 60 && !v.game().ships.some((s) => s.x > 520); i++) v.advance(1 / 60);
      v.advance(1 / 60);
    });
    const pos = await page.evaluate(() => ({ x: window.__v3.game().map.carrier.x, y: window.__v3.game().map.carrier.y - 4 }));
    for (const id of [null, ...LOOK_IDS]) {
      const name = id ? `look-${id}` : 'look-base';
      await page.setViewportSize(PHONE);
      await wear(page, id);
      await page.waitForTimeout(80);
      await draw(page);
      // In play: a 16:9 crop of the phone screen, the full height.
      const c = await page.evaluate(({ x, y }) => window.__v3.toClient(x, y), pos);
      const ch = PHONE.height;
      const cw = Math.round((ch * 16) / 9);
      const cx = Math.max(0, Math.min(PHONE.width - cw, c.x - cw / 2));
      const shot = await shoot(page, tool, { x: cx, y: 0, width: cw, height: ch });
      writeFileSync(`${OUT}/context/${name}.jpg`, await resize(tool, shot, 1280, 720, 'image/jpeg'));
      // Close: 230 x 144 world units round the carrier, blown up.
      const s1 = (await page.evaluate(() => window.__v3.toClient(100, 0).x - window.__v3.toClient(0, 0).x)) / 100;
      const W = 230, H = 144;
      const k = Math.max(1, Math.min(7, 1280 / DPR / (W * s1)));
      await page.setViewportSize({ width: Math.round(PHONE.width * k), height: Math.round(PHONE.height * k) });
      await page.waitForTimeout(150);
      await draw(page);
      const big = await page.evaluate(({ x, y }) => ({ c: window.__v3.toClient(x, y), s: (window.__v3.toClient(100, 0).x - window.__v3.toClient(0, 0).x) / 100 }), pos);
      const vp = page.viewportSize();
      const w = W * big.s, h = H * big.s;
      const bx = Math.max(0, Math.min(vp.width - w, big.c.x - w / 2));
      const by = Math.max(0, Math.min(vp.height - h, big.c.y - h / 2));
      const raw = await shoot(page, tool, { x: bx, y: by, width: w, height: h });
      writeFileSync(`${OUT}/close/${name}.png`, await resize(tool, raw, 1280, 800, 'image/png'));
      console.log(`${name}: ok`);
    }
    if (errors.length) console.warn('page errors', errors);
  } finally {
    await ctx.close();
  }
}

// --- The Armory's Paint tab, with the looks on its cards (a mock) ----------------

async function armoryShots(browser) {
  const ctx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
  try {
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/v3.html?seed=7`, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-screen="menu"]');
    await page.tap('.v3-armory-btn');
    await page.waitForSelector('[data-bay="paint"]');
    await page.tap('.v3-paint-tab');
    await page.waitForSelector('.v3-paint-cards');
    await page.evaluate(({ src, ids }) => {
      (0, eval)(src);
      const LOOKS = window.CARRIER_LOOKS;
      const free = ids.filter((i) => i.startsWith('free'));
      const unlock = {
        'ch1-night': ['Clear Chapter 1 (0/5)', 'Dark charcoal, blue deck marks, red safety lines.'],
        'ch2-desert': ['Clear Chapter 2 (0/5)', 'The assault ship in sand, with splinter camo.'],
        'ch3-ghost': ['Clear Chapter 3 (0/5)', 'A faceted stealth hull. Drones, no jets.'],
        'ch4-ww2': ['Clear Chapter 4 (0/5)', 'A 1944 straight deck: teak planks, dazzle hull.'],
        'boss-gold': ['Beat every boss round', 'Black deck, gold trim, lit catapults.'],
      };
      const blurb = {
        'free-cvn': 'Today’s carrier: haze grey, angled deck.',
        'free-lhd': 'A straight deck, helicopters on six spots.',
        'free-cvs': 'A ski-jump bow and two islands.',
      };
      const row = document.querySelector('.v3-paint-cards');
      const tpl = row.querySelector('.v3-skin-card:not(.locked)');
      const lockTpl = row.querySelector('.v3-skin-card.locked');
      row.replaceChildren();
      for (const id of ids) {
        const card = (free.includes(id) ? tpl : lockTpl).cloneNode(true);
        card.classList.toggle('chosen', id === 'free-cvn');
        card.classList.toggle('picked', id === 'free-lhd');
        const top = card.querySelector('.v2-card-top');
        top.replaceChildren();
        if (id === 'free-cvn') {
          const b = document.createElement('span');
          b.className = 'v2-badge max';
          b.textContent = 'IN USE';
          top.append(b);
        } else if (!free.includes(id)) top.innerHTML = lockTpl.querySelector('.v2-card-top').innerHTML;
        const art = card.querySelector('.v3-skin-art');
        const old = art.querySelector('canvas');
        const cv = document.createElement('canvas');
        const css = old ? parseFloat(old.style.width) : 150;
        const k = css / 192;
        cv.width = Math.round(css * 2);
        cv.height = Math.round(54 * k * 2);
        cv.style.width = `${css}px`;
        cv.style.height = `${Math.round(54 * k)}px`;
        const x = cv.getContext('2d');
        x.scale(k * 2, k * 2);
        x.translate(96, 27);
        window.paintCarrierLook(x, id);
        art.replaceChildren(cv);
        card.querySelector('.v2-card-name').textContent = LOOKS[id].name;
        card.querySelector('.v2-card-text').textContent = blurb[id] ?? unlock[id][1];
        const now = card.querySelector('.v3-card-now');
        now.replaceChildren();
        const i = document.createElement('i');
        if (free.includes(id)) {
          i.textContent = 'Free';
          now.append(i);
        } else {
          i.textContent = 'Unlock: ';
          now.append(i, document.createTextNode(unlock[id][0]));
        }
        row.append(card);
      }
      // The bar: the assault ship picked, its button says Apply paint.
      const bar = document.querySelector('.v3-armory-bar');
      bar.querySelector('strong').textContent = LOOKS['free-lhd'].name;
      bar.querySelector('.v3-armory-bar-what span').textContent = 'Free · changes the hull’s shape, not how it plays';
      const btn = bar.querySelector('button');
      btn.textContent = 'Apply paint';
      btn.disabled = false;
      btn.className = 'v2-btn primary';
      const tab = document.querySelector('.v3-paint-tab i');
      if (tab) tab.textContent = '3/8';
      const tabName = document.querySelector('.v3-paint-tab > span:not(.v3-bay-tab-top)');
      if (tabName) tabName.textContent = LOOKS['free-cvn'].name;
    }, { src: CARRIERS_JS, ids: LOOK_IDS });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${OUT}/extra/armory-paint.png` });
    // Scrolled to the end of the row: the unlocks.
    await page.evaluate(() => {
      const row = document.querySelector('.v3-paint-cards');
      const sc = [row, row.parentElement, row.parentElement?.parentElement].find((e) => e && e.scrollWidth > e.clientWidth + 4);
      if (sc) sc.scrollLeft = sc.scrollWidth;
    });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${OUT}/extra/armory-paint-end.png` });
    console.log('armory: ok');
  } finally {
    await ctx.close();
  }
}

// --- The hulls over the hit area -----------------------------------------------

async function lineupShot(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  try {
    await page.setContent('<body style="margin:0;background:#0c2433"><canvas id="c" width="1280" height="800"></canvas></body>');
    await page.evaluate(({ src, ids }) => {
      (0, eval)(src);
      const x = document.getElementById('c').getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, 800);
      g.addColorStop(0, '#0f2d40');
      g.addColorStop(1, '#0a1d2a');
      x.fillStyle = g;
      x.fillRect(0, 0, 1280, 800);
      ids.forEach((id, i) => {
        const cx = 320 + (i % 2) * 640;
        const cy = 108 + Math.floor(i / 2) * 192;
        x.save();
        x.translate(cx, cy);
        x.scale(3.2, 3.2);
        window.paintCarrierLook(x, id);
        x.setLineDash([3, 2]);
        x.strokeStyle = 'rgba(255,90,200,0.95)';
        x.lineWidth = 0.6;
        x.beginPath();
        x.ellipse(0, 0, 86, 22, 0, 0, Math.PI * 2);
        x.stroke();
        x.restore();
        x.fillStyle = '#e8f4f8';
        x.font = '600 20px Inter, sans-serif';
        x.fillText(window.CARRIER_LOOKS[id].name, cx - 290, cy + 96);
      });
      x.fillStyle = 'rgba(255,90,200,0.95)';
      x.font = '600 18px Inter, sans-serif';
      x.textAlign = 'right';
      x.fillText('- - -  hit area (the same for every look)', 1265, 790);
    }, { src: CARRIERS_JS, ids: LOOK_IDS });
    await page.screenshot({ path: `${OUT}/extra/lineup.png` });
    console.log('lineup: ok');
  } finally {
    await page.close();
  }
}

// --- Brand: icons, studio splash, loading (brand.js) ------------------------------

/** Draw with brand.js on a canvas of w x h CSS px at dpr and save it. */
async function canvasShot(browser, { w, h, dpr = 1, call, out, type = 'png', bg = '#04080b' }) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  try {
    await page.setContent(`<body style="margin:0;background:${bg}"><canvas id="c" style="width:${w}px;height:${h}px;display:block"></canvas></body>`);
    await page.evaluate(async ({ src, w, h, dpr, call, imgs }) => {
      (0, eval)(src);
      window.IMG = {};
      for (const [k, url] of Object.entries(imgs)) {
        const im = new Image();
        im.src = url;
        await im.decode();
        window.IMG[k] = im;
      }
      await document.fonts.load('700 20px Inter');
      await document.fonts.load('700 20px "JetBrains Mono"');
      const c = document.getElementById('c');
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      const x = c.getContext('2d');
      x.scale(dpr, dpr);
      await window.BRAND[call.fn](x, w, h, ...(call.args ?? []));
    }, { src: CARRIERS_JS + '\n' + BRAND_JS, w, h, dpr, call, imgs: TODAY_URLS });
    const buf = await page.screenshot({ type: type === 'jpg' ? 'jpeg' : 'png', quality: type === 'jpg' ? 88 : undefined });
    writeFileSync(out, buf);
  } finally {
    await page.close();
  }
}

const ICONS = ['icon-base', 'icon-a', 'icon-b', 'icon-c'];
const STUDIOS = ['studio-a', 'studio-b', 'studio-c'];
const LOADERS = ['load-base', 'load-a', 'load-b', 'load-c'];

async function iconShots(browser) {
  for (const id of ICONS) {
    if (id !== 'icon-base') await canvasShot(browser, { w: 1024, h: 1024, call: { fn: 'icon', args: [id] }, out: `${OUT}/icons/${id}-1024.png` });
    await canvasShot(browser, { w: 1280, h: 800, call: { fn: 'iconSheet', args: [id] }, out: `${OUT}/close/${id}.png` });
    await canvasShot(browser, { w: 1280, h: 800, call: { fn: 'homeScreen', args: [id] }, out: `${OUT}/context/${id}.jpg`, type: 'jpg' });
    console.log(`${id}: ok`);
  }
  await canvasShot(browser, { w: 1280, h: 540, call: { fn: 'iconCompare', args: [ICONS] }, out: `${OUT}/extra/icons-compare.png` });
}

async function splashShots(browser) {
  for (const id of STUDIOS) {
    await canvasShot(browser, { w: 874, h: 402, dpr: 2, call: { fn: 'studio', args: [id, 1.1] }, out: `${OUT}/close/${id}.png` });
    await canvasShot(browser, { w: 874, h: 402, dpr: 2, call: { fn: 'studioStrip', args: [id] }, out: `${OUT}/context/${id}.jpg`, type: 'jpg' });
    console.log(`${id}: ok`);
  }
}

async function loadingShots(browser) {
  for (const id of LOADERS) {
    await canvasShot(browser, { w: 874, h: 402, dpr: 2, call: { fn: 'loading', args: [id, 0.62] }, out: `${OUT}/close/${id}.png` });
    if (id !== 'load-base') await canvasShot(browser, { w: 2732, h: 2732, call: { fn: 'launch', args: [id] }, out: `${OUT}/launch/${id}-2732.png` });
    await canvasShot(browser, { w: 874, h: 402, dpr: 2, call: { fn: 'launchSheet', args: [id] }, out: `${OUT}/context/${id}.jpg`, type: 'jpg' });
    console.log(`${id}: ok`);
  }
}

async function main() {
  const only = process.argv.slice(2);
  const want = (g) => !only.length || only.includes(g);
  for (const d of ['close', 'context', 'extra', 'icons', 'launch']) mkdirSync(`${OUT}/${d}`, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] });
  const tool = await (await browser.newContext({ deviceScaleFactor: 1 })).newPage();
  try {
    if (want('carrier')) await carrierShots(browser, tool);
    if (want('armory')) await armoryShots(browser);
    if (want('lineup')) await lineupShot(browser);
    if (want('icon')) await iconShots(browser);
    if (want('splash')) await splashShots(browser);
    if (want('loading')) await loadingShots(browser);
  } finally {
    await browser.close();
  }
}

await main();
