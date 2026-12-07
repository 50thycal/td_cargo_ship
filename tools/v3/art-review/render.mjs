// Art review renders: real frames of in-game assets, for the art review page
// (a swipe page the player approves or rejects art on). Each asset is put on
// screen in a real run through the browser test hook (window.__v3, see
// src/v3/ui/app.ts), the clock is frozen, and two shots are taken of the same
// frame on a landscape phone (874 x 402, DPR 2):
//   close/<id>.png    a square crop around the asset, 640 x 640. For crispness
//                     the window is blown up (the game redraws the same frozen
//                     frame bigger) so the crop needs no upscaling.
//   context/<id>.jpg  a 16:9 crop of the phone screen around it, 1280 x 720,
//                     and the asset's place in it ({x, y, r} as fractions,
//                     r of the image width) for the page to circle.
// Call-outs (the alert stack) are hidden so they don't cover the asset.
// manifest.json is written from ASSETS below (the words) plus the marks.
//
// Usage:
//   npx vite build && npx vite preview --port 4174 &
//   node tools/v3/art-review/render.mjs [id ...]
// Env: BASE_URL (default http://localhost:4174), OUT_DIR (default
//   tools/v3/art-review/round1), CHROMIUM_PATH (default /opt/pw-browsers/chromium).
// With ids, only those assets are rendered; the manifest keeps the others'
// marks from the manifest already on disk.
//
// To add an asset: add an entry to ASSETS with a `setup` that runs in the page
// (it gets the live game `g` and the hook `v`, may spawn and advance, and
// returns the asset's world position and a rough world size), or `act`
// (Node side, for taps), and its manifest words.

import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4174';
const OUT_DIR = process.env.OUT_DIR ?? 'tools/v3/art-review/round1';
const CHROMIUM = process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
const PHONE = { width: 874, height: 402 };
const DPR = 2;
const CLOSE_PX = 640;
const CTX_W = 1280;
const CTX_H = 720;

// --- Page-side helpers (strings evaluated in the page) ----------------------

/** Step the frozen sim by single steps until `test(g)` holds (max seconds). */
const STEP_UNTIL = `(test, max = 20) => {
  const v = window.__v3;
  for (let i = 0; i < max * 60; i++) {
    const g = v.game();
    if (test(g)) return true;
    v.advance(1 / 60);
  }
  return test(v.game());
}`;

const onScreen = (p, m = 60) => p.x > m && p.x < 1600 - m && p.y > m && p.y < 900 - m;

// --- The assets --------------------------------------------------------------
// setup(g, v, until) runs in the page with the clock frozen; it returns
// { x, y, size } in world units (size: the asset's rough diameter; the close
// crop is `zoom` x size, default 3.5).

const ASSETS = [
  {
    id: 'cargo-ship',
    name: 'Cargo Ship',
    group: 'Your fleet',
    where: 'The Strait (Home Waters, map 1)',
    when: 'Every run: the convoy sails in from the left down the shipping lanes, a group at a time.',
    what: 'The container ship you escort across the map; every ship that gets through scores, and too many sunk ends the run.',
    source: 'src/v3/ui/render.ts:drawShip',
    zoom: 3,
    setup: (g, v, until) => {
      until((g) => g.ships.some((s) => s.x > 600 && s.x < 900), 90);
      const s = g.ships.filter((s) => s.x > 600 && s.x < 900)[0];
      return { x: s.x, y: s.y, size: 90 };
    },
  },
  {
    id: 'carrier',
    name: 'The Carrier',
    group: 'Your fleet',
    where: 'The Strait (Home Waters, map 1)',
    when: 'Always on screen, holding station near the bottom of the map; every shot you fire leaves from it.',
    what: 'Your base ship: it launches your interceptors and weapons, and loses hull (the green bar) when enemies hit it.',
    source: 'src/v3/ui/render.ts:drawCarrier',
    zoom: 2.6,
    setup: (g, v, until) => {
      until((g) => g.t > 2, 3);
      return { x: g.map.carrier.x, y: g.map.carrier.y - 10, size: 180 };
    },
  },
  {
    id: 'weapon-pickup',
    name: 'Weapon Pickup',
    group: 'Pickups',
    where: 'The Strait (Home Waters, map 1), from wave 2 once you hold a weapon',
    when: 'Dropped on the water where an enemy is shot down, once you hold a weapon; tap it before it fades to load that weapon.',
    what: 'A hexagon crate with your weapon\'s icon and name that loads it into the main gun when tapped (shown: Airstrike).',
    source: 'src/v3/ui/render.ts:drawWeaponPickup',
    zoom: 3.5,
    // A drone killed with a weapon held and the drop clock run out leaves a
    // weapon drop (sim weaponDue/dropWeapon): the game's own drop.
    act: async (page) => {
      await page.evaluate(() => {
        const g = window.__v3.game();
        g.slots = ['airstrike'];
        g.weaponDropT = 1e9;
        g.queue.unshift({ at: g.waveT, kind: 'drone', base: 1 });
      });
      await page.evaluate(`(${STEP_UNTIL})((g) => g.threats.some((t) => t.kind === 'drone' && t.y > 330), 15)`);
      await shootAt(page, (g) => g.threats.find((t) => t.kind === 'drone'));
      await page.evaluate(`(${STEP_UNTIL})((g) => g.pickups.some((p) => p.kind === 'weapon' && p.age > 0.6), 6)`);
      return page.evaluate(() => {
        const p = window.__v3.game().pickups.find((p) => p.kind === 'weapon');
        return p ? { x: p.x, y: p.y + 14, size: 110 } : null;
      });
    },
  },
  {
    id: 'attack-heli',
    name: 'Attack Helicopter',
    group: 'Enemies',
    foe: 'attackHeli',
    source: 'src/v3/ui/foes.ts:drawAttackHeli',
    zoom: 3.5,
    setup: (g, v, until) => {
      v.foe('attackHeli', 1);
      const find = (g) => g.threats.find((t) => t.kind === 'attackHeli');
      until((g) => { const t = find(g); return t && t.x > 200 && t.x < 1400 && t.y > 150 && t.y < 750 && t.age > 4; }, 20);
      const t = find(g);
      return { x: t.x, y: t.y, size: 70 };
    },
  },
  {
    id: 'torpedo-sub',
    name: 'Torpedo Sub',
    group: 'Enemies',
    foe: 'torpedoSub',
    source: 'src/v3/ui/foes.ts:drawTorpedoSub',
    zoom: 2.4,
    setup: (g, v, until) => {
      v.foe('torpedoSub', 1);
      const find = (g) => g.threats.find((t) => t.kind === 'torpedoSub');
      until((g) => { const t = find(g); return t && t.foe && t.foe.t > 1.2; }, 20);
      const t = find(g);
      return { x: t.x, y: t.y, size: 120 };
    },
  },
  {
    id: 'armored-drone',
    name: 'Armored Drone',
    group: 'Enemies',
    foe: 'armored',
    source: 'src/v3/ui/foes.ts:drawArmored',
    zoom: 4,
    setup: (g, v, until) => {
      v.foe('armored', 1);
      const find = (g) => g.threats.find((t) => t.kind === 'armored');
      until((g) => { const t = find(g); return t && t.y > 300; }, 20);
      const t = find(g);
      return { x: t.x, y: t.y, size: 50 };
    },
  },
  {
    id: 'rocket-truck',
    name: 'Rocket Truck',
    group: 'Enemies',
    foe: 'rocketTruck',
    source: 'src/v3/ui/foes.ts:drawRocketTruck',
    zoom: 3.5,
    setup: (g, v, until) => {
      // Down the middle hill road (popups[1]), as a wave's launch.
      g.queue.unshift({ at: g.waveT, kind: 'rocketTruck', base: 1, road: 1 });
      const find = (g) => g.threats.find((t) => t.kind === 'rocketTruck');
      // Its launcher raised (state 2), a salvo just away.
      until((g) => { const t = find(g); return t && t.foe && t.foe.state === 2 && t.foe.t > 0.5; }, 30);
      const t = find(g);
      return { x: t.x, y: t.y, size: 60 };
    },
  },
  {
    id: 'stealth-bomber',
    name: 'Stealth Bomber',
    group: 'Enemies',
    foe: 'stealthBomber',
    source: 'src/v3/ui/foes.ts:drawStealthBomber',
    zoom: 3,
    setup: (g, v, until) => {
      v.foe('stealthBomber');
      const find = (g) => g.threats.find((t) => t.kind === 'stealthBomber');
      until((g) => { const t = find(g); return t && t.x > 500 && t.x < 1100 && t.y > 150 && t.y < 750; }, 30);
      const t = find(g);
      return { x: t.x + 12, y: t.y + 18, size: 120 };
    },
  },
  {
    id: 'enemy-missile',
    name: 'Ballistic Missile',
    group: 'Projectiles',
    where: 'The Strait (Home Waters, map 1)',
    when: 'From the first waves: launched from an enemy base on the far shore, it arcs over the water at a ship and can be shot down in flight.',
    what: 'An enemy missile on a high arc trailing smoke; shoot it before it lands on the convoy.',
    source: 'src/v3/ui/render.ts:drawThreat (ballistic) + missile',
    zoom: 4,
    setup: (g, v, until) => {
      g.queue.unshift({ at: g.waveT, kind: 'ballistic', base: 1 });
      const find = (g) => g.threats.find((t) => t.kind === 'ballistic');
      until((g) => { const t = find(g); return t && t.age / t.dur > 0.72; }, 15);
      const t = find(g);
      return { x: t.x, y: t.y, size: 55 };
    },
  },
  {
    id: 'player-shot',
    name: 'Interceptor Shot',
    group: 'Projectiles',
    where: 'The Strait (Home Waters, map 1)',
    when: 'Every time you tap a threat: the carrier fires an interceptor that flies to where you tapped and bursts.',
    what: 'Your main gun\'s interceptor round in flight, from the carrier to the tap point.',
    source: 'src/v3/ui/render.ts:drawFrame (the interceptors loop)',
    zoom: 4,
    act: async (page) => {
      await page.evaluate(() => {
        const g = window.__v3.game();
        g.queue.unshift({ at: g.waveT, kind: 'drone', base: 1 });
      });
      await page.evaluate(`(${STEP_UNTIL})((g) => g.threats.some((t) => t.kind === 'drone' && t.y > 260), 15)`);
      await shootAt(page, (g) => g.threats.find((t) => t.kind === 'drone'), 0);
      // Half way out from the carrier.
      await page.evaluate(`(${STEP_UNTIL})((g) => g.interceptors.some((i) => i.y < g.map.carrier.y - 150), 3)`);
      return page.evaluate(() => {
        const i = window.__v3.game().interceptors[0];
        return i ? { x: i.x, y: i.y + 10, size: 50 } : null;
      });
    },
  },
];

// The enemies' words from the game (src/v3/data/foes.ts), set in main().
const FOE_WORDS = {
  attackHeli: { when: 'Flies in from the map edge, hovers beside the lane and fires missile pairs at any ship in range, then moves on.' },
  torpedoSub: { when: 'Surfaces to periscope depth in open water, fires two torpedoes down a line at a ship, then dives away.' },
  armored: { when: 'Launched from an enemy base on the far shore in a wave, flying straight at a ship with its armour plate forward.' },
  rocketTruck: { when: 'Drives along the shore road, stops, raises its launcher and fires red rockets at the convoy.' },
  stealthBomber: { when: 'Sweeps across the map with no warning, three missiles under its wings, until it is shot down (six hits).' },
};

// --- Browser -----------------------------------------------------------------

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
    // A clean field: the wave's own launches are put off (not dropped: an
    // empty queue ends the wave), so the asset is what's on screen (plus the
    // convoy).
    for (const q of v.game().queue) q.at += 10000;
    const st = document.createElement('style');
    st.textContent = '.v2-alert { display: none !important; }';
    document.head.append(st);
  });
}

/** Fire the main gun at a threat as the player does (a tap on it). */
async function shootAt(page, find, lead = 0.25) {
  const at = await page.evaluate(`(() => { const g = window.__v3.game(); const t = (${find})(g); if (!t) return null; return window.__v3.toClient(t.x + t.vx * ${lead}, t.y + t.vy * ${lead}); })()`);
  if (!at) throw new Error('nothing to shoot at');
  await page.evaluate(() => window.__v3.freeze(false));
  await page.touchscreen.tap(at.x, at.y);
  await page.evaluate(() => {
    window.__v3.tick(16);
    window.__v3.freeze(true);
  });
}

async function draw(page) {
  // Paused, a tick only redraws (when the layout or the step count has
  // changed since the last frame drawn).
  await page.evaluate(() => {
    window.__v3.tick(16);
    window.__v3.tick(16);
  });
}

/** Is this screenshot blank (the canvas cleared, nothing drawn)? Mostly
 *  page black. */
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
    // The page behind the canvas (and the rail) is near black (#070d12);
    // the sea, the land and the art are not.
    let dark = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 50) dark++;
    return dark / (d.length / 4) > 0.5;
  }, buf.toString('base64'));
}

/** A screenshot of the frozen frame. A resize can clear the canvas and a
 *  frozen frame isn't redrawn on its own (it is drawn once per step count
 *  and layout), so a blank shot is retaken after nudging the window a pixel
 *  and back (a new layout: the same frame drawn again). */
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

async function resize(page, toPng, buf, w, h, type) {
  const url = await toPng.evaluate(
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

async function renderAsset(browser, tool, a) {
  const ctx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await startRun(page);
  let pos;
  if (a.act) pos = await a.act(page);
  else pos = await page.evaluate(`(() => { const v = window.__v3; const until = ${STEP_UNTIL}; return (${a.setup})(v.game(), v, until); })()`);
  if (!pos) throw new Error(`${a.id}: not on screen`);
  if (!onScreen(pos, 20)) console.warn(`${a.id}: near the edge`, pos);
  await draw(page);
  if (process.env.DEBUG) await page.screenshot({ path: `${OUT_DIR}/debug-${a.id}.png` });

  // Context: a 16:9 crop of the phone screen, the full height, round the asset.
  const c = await page.evaluate(({ x, y }) => window.__v3.toClient(x, y), pos);
  const ch = PHONE.height;
  const cw = Math.round((ch * 16) / 9);
  const cx = Math.max(0, Math.min(PHONE.width - cw, c.x - cw / 2));
  const shot = await shoot(page, tool, { x: cx, y: 0, width: cw, height: ch });
  const ctxJpg = await resize(page, tool, shot, CTX_W, CTX_H, 'image/jpeg');
  writeFileSync(`${OUT_DIR}/context/${a.id}.jpg`, ctxJpg);
  const scale1 = (await page.evaluate(() => window.__v3.toClient(100, 0).x - window.__v3.toClient(0, 0).x)) / 100;
  const mark = {
    x: +((c.x - cx) / cw).toFixed(3),
    y: +(c.y / ch).toFixed(3),
    r: +((pos.size * 0.75 * scale1) / cw).toFixed(3),
  };

  // Close: blow the window up so the square crop is CLOSE_PX device pixels
  // wide (CLOSE_PX / DPR CSS px), the same frozen frame drawn bigger.
  const side = pos.size * (a.zoom ?? 3.5);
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
  writeFileSync(`${OUT_DIR}/close/${a.id}.png`, await resize(page, tool, closeRaw, CLOSE_PX, CLOSE_PX, 'image/png'));
  if (errors.length) console.warn(`${a.id}: page errors`, errors);
  await ctx.close();
  return mark;
}

// --- Main ----------------------------------------------------------------------

/** The foes' names, chapters and blurbs, read from the game's data. */
function foeData() {
  const src = readFileSync('src/v3/data/foes.ts', 'utf8');
  const maps = readFileSync('src/v3/data/maps.ts', 'utf8');
  const chapters = [...maps.matchAll(/\{ n: (\d), name: '([^']+)' \}/g)].map((m) => m[2]);
  const out = {};
  for (const m of src.matchAll(/^\s+(\w+): \{ id: '\w+', name: '([^']+)', chapter: (\d).*?blurb: '((?:[^'\\]|\\.)*)' \},$/gm)) {
    out[m[1]] = { name: m[2], chapter: +m[3], chapterName: chapters[+m[3] - 1], blurb: m[4].replace(/\\'/g, "'") };
  }
  return out;
}

// The map each foe debuts on: data/foes.ts DEBUT_SLOTS, or else the chapter's
// new enemies in turn over its maps in data/maps.ts MAP_ORDER (the rule in
// data/mapRules.ts leadStart). Kept by hand: check it when adding a foe.
const DEBUT_MAP = {
  attackHeli: 'The Island',
  torpedoSub: 'The Behemoth Run',
  armored: 'The Needle of Bosk',
  rocketTruck: 'The Gauntlet',
  stealthBomber: "Sowers' Reach",
};

async function main() {
  const only = process.argv.slice(2);
  mkdirSync(`${OUT_DIR}/close`, { recursive: true });
  mkdirSync(`${OUT_DIR}/context`, { recursive: true });
  const manifestPath = `${OUT_DIR}/manifest.json`;
  const old = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : [];
  const foes = foeData();
  const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] });
  const tool = await (await browser.newContext({ deviceScaleFactor: 1 })).newPage();
  const manifest = [];
  try {
    for (const a of ASSETS) {
      let mark = old.find((o) => o.id === a.id)?.mark;
      if (!only.length || only.includes(a.id)) {
        mark = await renderAsset(browser, tool, a);
        console.log(`${a.id}: ok`, JSON.stringify(mark));
      }
      const f = a.foe ? foes[a.foe] : null;
      manifest.push({
        id: a.id,
        name: f?.name ?? a.name,
        group: a.group,
        where: f ? `Debuts on ${DEBUT_MAP[a.foe]} (chapter ${f.chapter}, ${f.chapterName})` : a.where,
        when: a.foe ? FOE_WORDS[a.foe].when : a.when,
        what: f?.blurb ?? a.what,
        source: a.source,
        close: `close/${a.id}.png`,
        context: `context/${a.id}.jpg`,
        mark,
      });
    }
  } finally {
    await browser.close();
  }
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`wrote ${manifestPath}`);
}

await main();
