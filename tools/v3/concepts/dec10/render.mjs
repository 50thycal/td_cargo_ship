// Concept round 2026-12-10 (dec10): the player's ship as a gunship (or the
// carrier with guns), how it fires, how a weapon pickup changes it, the ammo
// and healing animations, and new looks for the enemy Strike Jet. Concepts
// only: nothing here changes the game. Everything is drawn in code:
//   ships.js   the five ships, their mounts, shells, flashes, the tug, the
//              helicopter, the supply launch, damage and repair effects
//   jets.js    the Strike Jet: the original (copied from vectors.ts before
//              art round 2) and five new airframes
//   scenes.js  what each concept shows at time t through its loop
// The frames are real game frames (The Strait, seed 7, frozen) with the
// carrier swapped for the concept: build the game with ship-hook.patch
// applied (drawCarrier hands over to window.__shipConcept when it is set;
// drawFrame calls window.__conceptOverlay after the pickups), then revert:
//   git apply tools/v3/concepts/dec10/ship-hook.patch
//   npx vite build --outDir /tmp/dec10-dist && git checkout src/v3/ui/render.ts
//   (cd /tmp/dec10-dist && python3 -m http.server 4192) &
//   BASE_URL=http://localhost:4192 node tools/v3/concepts/dec10/render.mjs [group ...]
// Groups: ship fire pick ammo heal jet extra (all when none given).
// Outputs (beside this file):
//   close/<id>.png     the concept up close (960 x 600)
//   anim/<id>.webp     the motion, looping (animated WebP, 960 x 600)
//   strip/<id>.jpg     four frames of it, numbered (1280 x 800)
//   context/<id>.jpg   in play: the phone's frame, cropped to 16:10
//   extra/*.png        the hulls over the hit area, the jets side by side

import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4192';
const OUT = process.env.OUT_DIR ?? HERE;
const CHROMIUM = process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
const PHONE = { width: 874, height: 402 };
const DPR = 2;
const SRC = ['../dec9/carriers.js', 'ships.js', 'jets.js', 'scenes.js'].map((f) => readFileSync(join(HERE, f), 'utf8')).join('\n;\n');
const ANIM_FRAMES = 20;
const ANIM_FPS = 10;

// --- The frozen game frame ---------------------------------------------------------

async function startRun(page) {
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
    st.textContent = '.v2-alert, .v3-tip { display: none !important; }';
    document.head.append(st);
    for (let i = 0; i < 30 * 60 && !v.game().ships.some((s) => s.x > 520); i++) v.advance(1 / 60);
    v.advance(1 / 60);
    (0, eval)(src);
    // The drones that would sit over the convoy ship being mended: away.
    const g = v.game();
    g.threats = g.threats.filter((t) => !(Math.abs(t.x - 440) < 90 && Math.abs(t.y - 400) < 40));
  }, SRC);
}

/** Show scene `id` at time t (args: extra scene arguments, e.g. a weapon). */
async function show(page, id, t, args = []) {
  await page.evaluate(
    ({ id, t, args }) => {
      const g = window.__v3.game();
      const sc = window.SCENES10[id](t, g, ...args);
      const { x, y } = g.map.carrier;
      window.__shipConcept = sc.today ? undefined : (c) => window.D10.drawShip(c, x, y, sc.st);
      window.__conceptOverlay = (c, gg) => {
        if (!sc.today) window.D10.drawShots(c, gg, sc.st);
        if (sc.over) sc.over(c, gg);
      };
      // A paused frame is drawn once per step count (app.ts draw()): bump
      // the count so the new scene is drawn.
      g.steps += 1;
      window.__v3.tick(16);
      window.__v3.tick(16);
    },
    { id, t, args },
  );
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
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 30) dark++;
    return dark / (d.length / 4) > 0.5;
  }, buf.toString('base64'));
}

async function shoot(page, tool, clip, redraw) {
  for (let i = 0; i < 5; i++) {
    const buf = await page.screenshot({ clip });
    if (!(await blank(tool, buf))) return buf;
    const vp = page.viewportSize();
    await page.setViewportSize({ width: vp.width + 1, height: vp.height });
    await page.waitForTimeout(100);
    await redraw();
    await page.setViewportSize(vp);
    await page.waitForTimeout(100);
    await redraw();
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
      return c.toDataURL(type, 0.86);
    },
    { b64: buf.toString('base64'), w, h, type },
  );
  return Buffer.from(url.split(',')[1], 'base64');
}

/** Four frames as a 2 x 2 sheet, each numbered, with a caption under each. */
async function stripSheet(tool, bufs, captions) {
  const url = await tool.evaluate(
    async ({ imgs, captions }) => {
      const W = 1280, H = 800;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const x = c.getContext('2d');
      x.fillStyle = '#04080b';
      x.fillRect(0, 0, W, H);
      const pad = 8, cw = (W - pad * 3) / 2, ch = (H - pad * 3) / 2;
      for (let i = 0; i < imgs.length; i++) {
        const img = new Image();
        img.src = `data:image/png;base64,${imgs[i]}`;
        await img.decode();
        const px = pad + (i % 2) * (cw + pad), py = pad + Math.floor(i / 2) * (ch + pad);
        x.drawImage(img, px, py, cw, ch);
        x.fillStyle = 'rgba(4,8,11,0.82)';
        x.beginPath();
        x.roundRect(px + 10, py + 10, 40, 40, 20);
        x.fill();
        x.fillStyle = '#5fe1ff';
        x.font = '700 24px Inter, sans-serif';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText(String(i + 1), px + 30, py + 31);
        if (captions[i]) {
          x.font = '600 20px Inter, sans-serif';
          const tw = x.measureText(captions[i]).width;
          x.fillStyle = 'rgba(4,8,11,0.82)';
          x.beginPath();
          x.roundRect(px + 58, py + 12, tw + 24, 36, 18);
          x.fill();
          x.fillStyle = '#e8f4f8';
          x.textAlign = 'left';
          x.fillText(captions[i], px + 70, py + 31);
        }
      }
      return c.toDataURL('image/jpeg', 0.86);
    },
    { imgs: bufs.map((b) => b.toString('base64')), captions },
  );
  return Buffer.from(url.split(',')[1], 'base64');
}

// --- Views ---------------------------------------------------------------------------

/** A zoomed page: the same run at k times the phone's size, so a region of
 *  the world `w` units wide fills 960 CSS px... at DPR 1. */
class Zoom {
  constructor(page, tool) {
    this.page = page;
    this.tool = tool;
    this.w = 0;
  }
  async at(w) {
    if (this.w === w) return;
    const s1 = 874 / 1600 > 402 / 900 ? 402 / 900 : 874 / 1600;
    const k = 480 / (w * s1);
    await this.page.setViewportSize({ width: Math.round(PHONE.width * k), height: Math.round(PHONE.height * k) });
    await this.page.waitForTimeout(200);
    this.w = w;
  }
  /** One frame of scene `id` at t, the region (cx, cy, w) of the world. */
  async frame(id, t, { cx, cy, w }, args = []) {
    await this.at(w);
    await show(this.page, id, t, args);
    const r = await this.page.evaluate(({ cx, cy }) => ({ c: window.__v3.toClient(cx, cy), s: (window.__v3.toClient(100, 0).x - window.__v3.toClient(0, 0).x) / 100 }), { cx, cy });
    const vp = this.page.viewportSize();
    const W = w * r.s, H = (W * 10) / 16;
    const clip = { x: Math.max(0, Math.min(vp.width - W, r.c.x - W / 2)), y: Math.max(0, Math.min(vp.height - H, r.c.y - H / 2)), width: W, height: H };
    const raw = await shoot(this.page, this.tool, clip, () => show(this.page, id, t, args));
    return resize(this.tool, raw, 960, 600, 'image/png');
  }
}

async function phoneFrame(page, tool, id, t, focusX, args = []) {
  await page.setViewportSize(PHONE);
  await page.waitForTimeout(150);
  await show(page, id, t, args);
  const c = await page.evaluate((fx) => window.__v3.toClient(fx, 450), focusX);
  const ch = PHONE.height;
  const cw = Math.round((ch * 16) / 10);
  const cx = Math.max(0, Math.min(PHONE.width - 72 - cw, c.x - cw / 2));
  const shot = await shoot(page, tool, { x: cx, y: 0, width: cw, height: ch }, () => show(page, id, t, args));
  return resize(tool, shot, 1280, 800, 'image/jpeg');
}

function webp(frames, out) {
  const dir = join(tmpdir(), `dec10-${process.pid}-${Math.random().toString(36).slice(2)}`);
  mkdirSync(dir, { recursive: true });
  frames.forEach((f, i) => writeFileSync(join(dir, `f${String(i).padStart(3, '0')}.png`), f));
  // Pillow writes the animated WebP (ffmpeg's muxer kept one frame only).
  const py = 'import sys,glob\nfrom PIL import Image\nfs=[Image.open(f).convert("RGB").resize((800,500),Image.LANCZOS) for f in sorted(glob.glob(sys.argv[1]+"/f*.png"))]\nfs[0].save(sys.argv[2],save_all=True,append_images=fs[1:],duration=int(sys.argv[3]),loop=0,quality=74,method=5)';
  execFileSync('python3', ['-I', '-c', py, dir, out, String(Math.round(1000 / ANIM_FPS))]);
  rmSync(dir, { recursive: true, force: true });
}

const SHIP_REGION = { cx: 800, cy: 676, w: 250 };
const WIDE_REGION = { cx: 820, cy: 625, w: 340 };
const FIRE_REGION = { cx: 800, cy: 642, w: 330 };

/** Close-up still, the looping animation, a four-frame strip and in play. */
async function motion(zoom, page, tool, id, { context = true, ctxId = id, region = SHIP_REGION, still = 0.08, strip = [0.05, 0.3, 0.55, 0.8], captions = [], ctxT = still, focusX = 800, args = [], anim = true, name = id, animRegion = region } = {}) {
  writeFileSync(`${OUT}/close/${name}.png`, await zoom.frame(id, still, region, args));
  if (anim) {
    const frames = [];
    for (let i = 0; i < ANIM_FRAMES; i++) frames.push(await zoom.frame(id, i / ANIM_FRAMES, animRegion, args));
    webp(frames, `${OUT}/anim/${name}.webp`);
  }
  if (strip) {
    const bufs = [];
    for (const t of strip) bufs.push(await zoom.frame(id, t, animRegion, args));
    writeFileSync(`${OUT}/strip/${name}.jpg`, await stripSheet(tool, bufs, captions));
  }
  zoom.w = 0;
  if (context) writeFileSync(`${OUT}/context/${name}.jpg`, await phoneFrame(page, tool, ctxId, ctxT, focusX, args));
  console.log(`${name}: ok`);
}

// --- Groups ----------------------------------------------------------------------------

async function shipShots(zoom, page, tool) {
  await motion(zoom, page, tool, 'ship-today', { anim: false, strip: null });
  const caps = {
    cv: ['Fore turret fires', 'Aft turret fires', 'Next fore turret', 'Last aft turret'],
    bb: ['Turret 2 fires', 'Then the aft turret', 'Then turret 1', 'Shells on their way'],
    cg: ['Bow gun fires', 'A missile leaves its cell', 'Stern gun', 'Aft cells'],
    bc: ['Turret 2 fires', 'Turret 1 fires', 'And again', 'Shells on their way'],
    ar: ['Middle turret fires', 'Aft turret', 'Bow turret', 'Shells on their way'],
  };
  const strips = { cv: [0.03, 0.28, 0.53, 0.78], bb: [0.04, 0.37, 0.7, 0.9], cg: [0.04, 0.32, 0.53, 0.78], bc: [0.04, 0.54, 0.8, 0.95], ar: [0.04, 0.37, 0.7, 0.9] };
  for (const id of ['cv', 'bb', 'cg', 'bc', 'ar']) await motion(zoom, page, tool, `ship-${id}`, { still: 0.06, strip: strips[id], captions: caps[id], ctxT: 0.4, animRegion: WIDE_REGION });
}

async function fireShots(zoom, page, tool) {
  await motion(zoom, page, tool, 'fire-ripple', { region: FIRE_REGION, still: 0.03, strip: [0.02, 0.19, 0.36, 0.6], captions: ['Turret 2, left barrel', 'Aft turret', 'Turret 1', 'Round again, next barrels'], ctxT: 0.4, animRegion: FIRE_REGION });
  await motion(zoom, page, tool, 'fire-track', { still: 0.22, strip: [0.05, 0.2, 0.32, 0.62], captions: ['Finger moves', 'Turrets swing', 'On target: fire', 'Back the other way'], ctxT: 0.38, region: FIRE_REGION, animRegion: FIRE_REGION });
  await motion(zoom, page, tool, 'fire-salvo', { region: FIRE_REGION, still: 0.04, strip: [0.03, 0.12, 0.36, 0.7], captions: ['Three barrels at once', 'Three shells close in', 'Next turret', 'And the aft one'], ctxT: 0.2, animRegion: FIRE_REGION });
  await motion(zoom, page, tool, 'fire-shell', { still: 0.18, strip: [0.03, 0.18, 0.36, 0.52], captions: ['Big flash, blast ring', 'Shell climbs, shadow under it', 'Comes down on the finger', 'Splash, next turret fires'], ctxT: 0.2, region: FIRE_REGION, animRegion: FIRE_REGION });
}

async function pickShots(zoom, page, tool, browser) {
  for (const look of ['swap', 'glow', 'module', 'refit']) {
    // In play and the change, with the railgun; the sheet shows the three.
    await motion(zoom, page, tool, `pick-${look}-change`, { ctxId: `pick-${look}`, name: `pick-${look}`, still: 0.75, strip: [0.1, 0.32, 0.4, 0.7], captions: ['Weapon pickup tapped', 'It reaches the ship', 'The change', 'Firing the new weapon'], ctxT: 0.04 });
    writeFileSync(`${OUT}/sheet/pick-${look}.png`, await weaponSheet(browser, look));
  }
}

async function ammoShots(zoom, page, tool) {
  await motion(zoom, page, tool, 'ammo-crane', { region: { cx: 770, cy: 705, w: 280 }, still: 0.3, strip: [0.12, 0.3, 0.4, 0.7], captions: ['Launch comes alongside', 'Crane swings a crate over', 'Lands: +2 in the rack', 'Second crate: rack full'], ctxT: 0.3 });
  await motion(zoom, page, tool, 'ammo-helo', { region: { cx: 770, cy: 680, w: 300 }, still: 0.36, strip: [0.12, 0.36, 0.46, 0.75], captions: ['Helicopter flies in', 'Hovers, lowers the pallet', 'Set down: rack refills', 'Flies off'], ctxT: 0.36 });
  await motion(zoom, page, tool, 'ammo-shells', { region: { cx: 770, cy: 650, w: 300 }, still: 0.36, strip: [0.1, 0.3, 0.45, 0.66], captions: ['Ammo pickup tapped', 'Six shells arc to the turrets', 'Each one fills a round', '+6, rack full'], ctxT: 0.36 });
}

async function healShots(zoom, page, tool) {
  const cargo = await page.evaluate(() => {
    const s = window.__v3.game().ships[1];
    return { x: s.x, y: s.y };
  });
  const cRegion = { cx: cargo.x, cy: cargo.y - 8, w: 150 };
  const caps = {
    'heal-weld': ['Damaged, smoking', 'Welders at work: sparks, glints', 'Damage closing up', 'Green pulse: +2'],
    'heal-plates': ['Damaged, smoking', 'Smoke thins and clears', 'Plates snap back', 'Hull lit green: mended'],
    'heal-tug': ['Tug runs in', 'Hoses on the fires', 'Steam, damage gone', 'Tug pulls away: +2'],
  };
  const strips = { 'heal-weld': [0.05, 0.3, 0.55, 0.8], 'heal-plates': [0.05, 0.3, 0.55, 0.76], 'heal-tug': [0.15, 0.4, 0.62, 0.86] };
  for (const id of ['heal-weld', 'heal-plates', 'heal-tug']) {
    const region = id === 'heal-tug' ? { ...SHIP_REGION, w: 300, cy: 690 } : SHIP_REGION;
    const cr = id === 'heal-tug' ? { ...cRegion, w: 220, cy: cargo.y - 16 } : cRegion;
    // Your ship: close, animated, strip, in play (the in-play frame has the
    // convoy ship mending too).
    await motion(zoom, page, tool, id, { region, still: 0.4, strip: strips[id], captions: caps[id], ctxT: id === 'heal-plates' ? 0.74 : 0.8, focusX: 680 });
    // The convoy ship: close and animated.
    await motion(zoom, page, tool, id, { name: `${id}-cargo`, region: cr, still: 0.4, strip: strips[id], captions: caps[id], ctxT: 0.45, focusX: 680, context: false });
  }
}

async function jetShots(zoom, page, tool, browser) {
  const s = await page.evaluate(() => {
    const s = window.__v3.game().ships[0];
    return { x: s.x, y: s.y };
  });
  for (const id of ['refit', 'sharp', 'flanker', 'fulcrum', 'striker']) {
    await motion(zoom, page, tool, `jet-${id}`, { region: { cx: s.x - 95, cy: s.y + 6, w: 230 }, still: 0.62, strip: null, ctxT: 0.62, focusX: s.x - 60, anim: false });
    writeFileSync(`${OUT}/sheet/jet-${id}.png`, await jetSheet(browser, id));
  }
}

// --- Sheets drawn on their own (no game frame) -------------------------------------------

async function canvasPage(browser, w, h, fn, arg) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  try {
    await page.setContent(`<body style="margin:0;background:#04080b"><canvas id="c" width="${w}" height="${h}"></canvas></body>`);
    await page.evaluate(SRC);
    await page.evaluate(() => document.fonts.load('600 20px Inter'));
    await page.evaluate(fn, arg);
    return await page.screenshot({ type: 'png' });
  } finally {
    await page.close();
  }
}

/** The sea as the game paints it, roughly: navy with faint wave marks. */
const SEA = `
  window.sea = (c, W, H) => {
    c.fillStyle = '#10293a';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(120,180,210,0.10)';
    c.lineWidth = 2;
    for (let y = 30; y < H; y += 60)
      for (let x = ((y / 60) % 2) * 80; x < W; x += 160) {
        c.beginPath();
        c.arc(x, y + 20, 40, -2.3, -0.84);
        c.stroke();
      }
  };`;

/** One look with three weapons: flak, railgun, tesla, a row each. */
async function weaponSheet(browser, look) {
  return canvasPage(
    browser,
    960,
    600,
    ({ look, SEA }) => {
      (0, eval)(SEA);
      const c = document.getElementById('c').getContext('2d');
      window.sea(c, 960, 600);
      const rows = [['flak', 'Flak Cannon'], ['railgun', 'Railgun'], ['tesla', 'Tesla Arc']];
      rows.forEach(([w, name], i) => {
        const y = 112 + i * 186;
        const st = window.SCENES10.armed(look, w, 0.3);
        st.noBars = true;
        st.aim = { x: 800 + 60, y: 705 - 400 };
        if (st.angles) st.angles = [0, -1.35, Math.PI];
        c.save();
        c.translate(600, y);
        c.scale(3, 3);
        c.translate(-800, -705);
        window.D10.drawShip(c, 800, 705, st);
        c.restore();
        c.fillStyle = window.D10.WCOL[w];
        c.font = '700 26px Inter, sans-serif';
        c.textBaseline = 'middle';
        c.fillText(name, 24, y - 70);
      });
    },
    { look, SEA },
  );
}

/** One jet: big, at twice game size, and at game size, over the sea. */
async function jetSheet(browser, id) {
  return canvasPage(
    browser,
    960,
    600,
    ({ id, SEA }) => {
      (0, eval)(SEA);
      const c = document.getElementById('c').getContext('2d');
      window.sea(c, 960, 600);
      const J = window.JETS;
      c.save();
      c.translate(380, 300);
      c.scale(7, 7);
      J.JETS[id].paint(c, false);
      c.restore();
      // The phone: the world is 0.447 CSS px a unit; at DPR 2 the jet's
      // 1.35 scale makes it about 1.2 device px a unit.
      for (const [x, y, k, label] of [[820, 180, 1.2 * 2, '2x'], [820, 400, 1.2, 'Game size (phone)']]) {
        c.save();
        c.translate(x, y);
        c.scale(k, k);
        c.globalAlpha = 0.3;
        c.save();
        c.translate(22, 37);
        c.scale(0.9, 0.9);
        J.JETS[id].paint(c, true);
        c.restore();
        c.globalAlpha = 1;
        J.JETS[id].paint(c, false);
        c.restore();
        c.fillStyle = '#c3d6de';
        c.font = '600 18px Inter, sans-serif';
        c.textAlign = 'center';
        c.fillText(label, x, y + 88);
      }
    },
    { id, SEA },
  );
}

async function extraShots(browser) {
  // The hulls over the hit area.
  writeFileSync(
    `${OUT}/extra/lineup.png`,
    await canvasPage(
      browser,
      1280,
      800,
      ({ SEA }) => {
        (0, eval)(SEA);
        const c = document.getElementById('c').getContext('2d');
        window.sea(c, 1280, 800);
        const ids = [['today', 'Today'], ['cv', 'A · Carrier, armed'], ['bb', 'B · Battleship'], ['cg', 'C · Missile cruiser'], ['bc', 'D · Battlecarrier'], ['ar', 'E · Arcade flagship']];
        ids.forEach(([id, name], i) => {
          const cx = 320 + (i % 2) * 640, cy = 120 + Math.floor(i / 2) * 250;
          c.save();
          c.translate(cx, cy);
          c.scale(3.2, 3.2);
          c.translate(-800, -705);
          window.D10.drawShip(c, 800, 705, { ship: id, aim: { x: 860, y: 300 }, noBars: true, t: 0.3 });
          c.setLineDash([3, 2]);
          c.strokeStyle = 'rgba(255,90,200,0.95)';
          c.lineWidth = 0.6;
          c.beginPath();
          c.ellipse(800, 705, 86, 22, 0, 0, Math.PI * 2);
          c.stroke();
          c.restore();
          c.fillStyle = '#e8f4f8';
          c.font = '600 22px Inter, sans-serif';
          c.fillText(name, cx - 290, cy + 104);
        });
        c.fillStyle = 'rgba(255,90,200,0.95)';
        c.font = '600 18px Inter, sans-serif';
        c.textAlign = 'right';
        c.fillText('- - -  hit area (today’s, the same for every ship)', 1265, 790);
      },
      { SEA },
    ),
  );
  // The jets side by side: the original, then the five, big and at game size.
  writeFileSync(
    `${OUT}/extra/jets.png`,
    await canvasPage(
      browser,
      1280,
      560,
      ({ SEA }) => {
        (0, eval)(SEA);
        const c = document.getElementById('c').getContext('2d');
        window.sea(c, 1280, 560);
        const ids = [['original', 'The original'], ['refit', 'A · Refitted'], ['sharp', 'B · Sharpened'], ['flanker', 'C · Flanker'], ['fulcrum', 'D · Fulcrum'], ['striker', 'E · Striker']];
        ids.forEach(([id, name], i) => {
          const x = 110 + i * 212;
          c.save();
          c.translate(x, 170);
          c.scale(3.1, 3.1);
          window.JETS.JETS[id].paint(c, false);
          c.restore();
          c.save();
          c.translate(x, 380);
          c.scale(1.2, 1.2);
          window.JETS.JETS[id].paint(c, false);
          c.restore();
          c.fillStyle = id === 'original' ? '#ffc857' : '#e8f4f8';
          c.font = '600 20px Inter, sans-serif';
          c.textAlign = 'center';
          c.fillText(name, x, 480);
        });
        c.fillStyle = '#8aa6b3';
        c.font = '500 17px Inter, sans-serif';
        c.textAlign = 'left';
        c.fillText('Top: 3.1x. Middle: the size on a phone (2x pixels).', 24, 535);
      },
      { SEA },
    ),
  );
  console.log('extra: ok');
}

async function main() {
  const only = process.argv.slice(2);
  const want = (g) => !only.length || only.includes(g);
  for (const d of ['close', 'context', 'anim', 'strip', 'sheet', 'extra']) mkdirSync(`${OUT}/${d}`, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] });
  const tool = await (await browser.newContext({ deviceScaleFactor: 1 })).newPage();
  try {
    if (want('extra')) await extraShots(browser);
    // No isMobile: the zoomed viewport must stay as large as asked.
    const ctx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: DPR, hasTouch: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await startRun(page);
    const zoom = new Zoom(page, tool);
    if (want('ship')) await shipShots(zoom, page, tool);
    if (want('fire')) await fireShots(zoom, page, tool);
    if (want('pick')) await pickShots(zoom, page, tool, browser);
    if (want('ammo')) await ammoShots(zoom, page, tool);
    if (want('heal')) await healShots(zoom, page, tool);
    if (want('jet')) await jetShots(zoom, page, tool, browser);
    if (errors.length) console.warn('page errors', errors);
    await ctx.close();
  } finally {
    await browser.close();
  }
}

await main();
