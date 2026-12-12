// The Sharra Delta's boss in the browser (docs/design/v3-ch4-delta.md, log
// v80): the Sharra Bridge. On a landscape phone (874 x 402 @2x), from the
// Delta's Test Lab card, skipped to the boss:
// - the bridge is built across the river (the deck rolls out), the span's
//   water is lit before it drops, and a span stands across the middle leg
//   with its shot count over it;
// - the ships wait short of it (they do not sail through), and a drone guard
//   goes for them off the bridge;
// - shots at the span count down its number (any weapon's shot is one), and
//   at 0 it splits (the 'spancut' effect) and the ships sail on;
// - a charged Lance cuts a whole span in one shot; the same round with no
//   Lance in the kit can be won by taps;
// - the round's end lifts a span left standing.
// Screenshots for the doc go to docs/design/img/delta/.
// Fails on any page error.
//
// Usage:  npm run build && npm run preview -- --port 4173 &  BASE_URL=http://localhost:4173 node e2e/v3-delta-bridge.mjs

import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4173';
const OUT_DIR = process.env.OUT_DIR ?? 'e2e/shots/v3-delta-bridge';
const DOC_DIR = process.env.DOC_DIR ?? 'docs/design/img/delta';
mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(DOC_DIR, { recursive: true });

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

const fail = (msg) => {
  console.error('FAIL:', msg);
  process.exitCode = 1;
};
const check = (ok, msg) => {
  if (!ok) fail(msg);
  else console.log('ok:', msg);
};
const PHONE = { viewport: { width: 874, height: 402 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

const browser = await chromium.launch({ executablePath: findChromium(), args: ['--no-sandbox'] });

/** A fresh page on the Delta's card, skipped to the boss's first round, the
 *  cards over it tapped away. */
async function toBoss(seed, weapons) {
  const ctx = await browser.newContext(PHONE);
  await ctx.addInitScript(() => {
    try {
      localStorage.removeItem('straitwatch.v3.run');
    } catch {
      // no storage
    }
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${BASE_URL}/v3.html?lab=map-delta&seed=${seed}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.playing.lab-on');
  await page.waitForFunction(() => !!document.querySelector('.v2-pause-panel [data-lab-skip]') || (window.__v3.game()?.phase === 'wave' && !document.querySelector('.v2-overlay.open')), null, { timeout: 15000 });
  if (!(await page.$('.v2-pause-panel [data-lab-skip]'))) await page.evaluate(() => document.querySelector('.v2-pause').click());
  await page.waitForSelector('.v2-pause-panel [data-lab-skip]');
  await page.evaluate(() => document.querySelector('.v2-pause-panel [data-lab-skip]').click());
  await page.waitForFunction(() => window.__v3.game()?.wave === 11 && !document.querySelector('.v2-overlay.open'), null, { timeout: 10000 });
  if (weapons) {
    // A kit set by hand: the weapons the run carries, the first loaded.
    await page.evaluate((w) => {
      const g = window.__v3.game();
      g.slots = w.map((x) => x.id);
      g.levels = Object.fromEntries(w.map((x) => [x.id, x.level]));
      g.weapon = { id: w[0].id, level: w[0].level, t: 99, t0: g.t };
      g.ammo = g.stats.rack;
    }, weapons);
  }
  return { page, errs };
}

const sh = (page, name, doc = false) => page.screenshot({ path: `${doc ? DOC_DIR : OUT_DIR}/${name}.png` });
const spans = (page) =>
  page.evaluate(() => {
    const g = window.__v3.game();
    return g.threats.filter((t) => t.kind === 'span' && !t.dead).map((t) => ({ id: t.id, hp: t.hp, x: t.x, y: t.y, leg: t.span.leg, d: t.span.d }));
  });

try {
  const { page, errs } = await toBoss(7);
  // The intro cards hold the round: tap through, small steps.
  const step = async (s) => {
    if (await page.evaluate(() => window.__v3.game().phase !== 'wave')) await page.mouse.click(437, 300);
    await page.evaluate((x) => window.__v3.advance(x), s);
    await page.waitForTimeout(15);
  };
  let built = false;
  for (let k = 0; k < 600 && !built; k++) {
    await step(0.1);
    built = await page.evaluate(() => !!window.__v3.game().bridge);
  }
  check(built, 'the bridge is built as the round opens (g.bridge)');
  await step(0.9);
  await page.evaluate(() => window.__v3.freeze?.(true));
  await sh(page, 'bridge-rolling', true);
  await page.evaluate(() => window.__v3.freeze?.(false));
  let lit = false;
  for (let k = 0; k < 300 && !(await spans(page)).length; k++) {
    await step(0.1);
    // The water where the span will drop, ringed: a second after it is lit.
    if (!lit && (await page.evaluate(() => window.__v3.game().fx.some((f) => f.kind === 'launch' && f.r === 96 && f.age > 0.9)))) {
      lit = true;
      await page.evaluate(() => window.__v3.freeze?.(true));
      await sh(page, 'bridge-lit', true);
      await page.evaluate(() => window.__v3.freeze?.(false));
    }
  }
  check(lit, 'the span\'s water is lit before it drops');
  const up = await spans(page);
  check(up.length === 1 && up[0].leg === 1, `round 1 drops one span, across the middle leg (${JSON.stringify(up)})`);
  const span0 = up[0];
  // The lab's skip leaves the convoy at the river's start: bring six hulls up
  // to the span (a run in progress has them there).
  await page.evaluate((d) => {
    const g = window.__v3.game();
    const ships = [...g.ships].sort((a, b) => b.d - a.d).slice(0, 6);
    ships.forEach((s, i) => (s.d = d - 200 - 40 * i));
  }, span0.d);
  await step(0.5);
  const crop = async (name, doc) => {
    await page.evaluate(() => window.__v3.freeze?.(true));
    const c = await page.evaluate(([x, y]) => window.__v3.toClient(x, y), [span0.x, span0.y]);
    await page.screenshot({ path: `${doc ? DOC_DIR : OUT_DIR}/${name}.png`, clip: { x: Math.max(0, c.x - 150), y: Math.max(0, c.y - 105), width: 300, height: 210 } });
    await page.evaluate(() => window.__v3.freeze?.(false));
  };
  await step(2.2);
  await crop('bridge-span-close', true);
  await page.evaluate(() => window.__v3.freeze?.(true));
  await sh(page, 'bridge-span', true);
  await page.evaluate(() => window.__v3.freeze?.(false));
  // The ships wait short of the span.
  await step(2);
  const held = await page.evaluate((d) => {
    const g = window.__v3.game();
    return g.ships.filter((s) => s.d < d + 100 && s.d > d - 700).map((s) => Math.round(d - s.d));
  }, span0.d);
  check(held.length >= 4 && held.every((x) => x >= 55), `hulls brought up to the span wait short of it, the first 56 px from it (${held.join(', ')} px short)`);
  await crop('bridge-held', true);
  // Shots at the span: each is one, whatever the weapon.
  const hp = () => page.evaluate((id) => window.__v3.game().threats.find((t) => t.id === id && !t.dead)?.hp ?? 0, span0.id);
  const before = await hp();
  const c = await page.evaluate(([x, y]) => window.__v3.toClient(x, y), [span0.x, span0.y]);
  await page.mouse.click(c.x, c.y);
  await step(1.2);
  const after = await hp();
  check(before === 6 && after === 5, `a tap is one shot (the span took ${before} to ${after})`);
  let cracked = false;
  for (let k = 0; k < 60 && (await hp()) > 0; k++) {
    await page.mouse.click(c.x, c.y);
    await step(0.3);
    if (!cracked && (await hp()) <= 3 && (await hp()) > 0) {
      cracked = true;
      await crop('bridge-cracked', true);
    }
  }
  check((await hp()) === 0, 'six shots cut the span');
  await page.evaluate(() => window.__v3.freeze?.(true));
  await crop('bridge-cut-1', true);
  await page.evaluate(() => window.__v3.freeze?.(false));
  await step(0.45);
  await crop('bridge-cut-2', true);
  await step(0.5);
  await crop('bridge-cut-3', true);
  const lead0 = await page.evaluate(() => Math.max(...window.__v3.game().ships.map((s) => s.d)));
  await step(5);
  const lead1 = await page.evaluate(() => Math.max(...window.__v3.game().ships.map((s) => s.d)));
  check(lead1 - lead0 > 100, `the ships sail on once it is cut (the lead hull ${Math.round(lead1 - lead0)} px further in 5 s)`);
  console.log('errors:', errs.join(' | ') || 'none');
  check(errs.length === 0, 'no page errors');
  await page.context().close();

  // A round nobody shoots at: the guards send drones off the bridge at the
  // held ships, and when the round's script is done the span is lifted clear.
  {
    const { page: p2, errs: errs2 } = await toBoss(7);
    const st = async (s) => {
      if (await p2.evaluate(() => window.__v3.game().phase !== 'wave')) await p2.mouse.click(437, 300);
      await p2.evaluate((x) => window.__v3.advance(x), s);
      await p2.waitForTimeout(10);
    };
    let sp = [];
    for (let k = 0; k < 600 && !sp.length; k++) {
      await st(0.1);
      sp = await spans(p2);
    }
    await p2.evaluate((d) => {
      const g = window.__v3.game();
      [...g.ships].sort((a, b) => b.d - a.d).slice(0, 4).forEach((s, i) => (s.d = d - 200 - 40 * i));
    }, sp[0].d);
    let drones = 0;
    for (let k = 0; k < 120 && !drones; k++) {
      await st(0.1);
      drones = await p2.evaluate(([x, y]) => window.__v3.game().threats.filter((t) => t.kind === 'drone' && !t.dead && Math.abs(t.sx - x) < 40 && Math.abs(Math.abs(t.sy - y) - 124) < 6).length, [sp[0].x, sp[0].y]);
    }
    check(drones > 0, `with the span standing, the bridge's guards launch drones off its abutments (${drones})`);
    await p2.evaluate(() => {
      const g = window.__v3.game();
      g.tempo = { ...g.tempo, lossLimit: 999 };
      g.carrierHp = 999;
    });
    for (let k = 0; k < 800 && (await spans(p2)).length; k++) await st(0.25);
    check(!(await spans(p2)).length, 'a span left standing is lifted clear when the round ends');
    check(errs2.length === 0, `no page errors in the unshot round (${errs2[0] ?? 'none'})`);
    await p2.context().close();
  }

  // The Charge Lance: held, one shot cuts the whole span (the taps above are
  // the kit with no Lance: a shot at a time).
  {
    const { page: p3, errs: errs3 } = await toBoss(7, [{ id: 'lance', level: 3 }]);
    const st = async (s) => {
      if (await p3.evaluate(() => window.__v3.game().phase !== 'wave')) await p3.mouse.click(437, 300);
      await p3.evaluate((x) => window.__v3.advance(x), s);
      await p3.waitForTimeout(10);
    };
    let sp = [];
    for (let k = 0; k < 600 && !sp.length; k++) {
      await st(0.1);
      sp = await spans(p3);
    }
    await p3.evaluate((d) => {
      const g = window.__v3.game();
      g.weapon = { id: 'lance', level: 3, t: 99, t0: g.t };
      g.ammo = g.stats.rack;
      [...g.ships].sort((a, b) => b.d - a.d).slice(0, 4).forEach((s, i) => (s.d = d - 200 - 40 * i));
    }, sp[0].d);
    await st(2);
    const c = await p3.evaluate(([x, y]) => window.__v3.toClient(x, y), [sp[0].x, sp[0].y]);
    const taps0 = await p3.evaluate(() => window.__v3.game().taps.fire);
    await p3.mouse.move(c.x, c.y);
    await p3.mouse.down();
    await st(0.8);
    await p3.mouse.up();
    await p3.evaluate(() => window.__v3.advance(0.12));
    await p3.evaluate(() => window.__v3.freeze?.(true));
    await p3.screenshot({ path: `${DOC_DIR}/bridge-lance.png` });
    await p3.evaluate(() => window.__v3.freeze?.(false));
    await st(0.3);
    const left = await spans(p3);
    const shots = (await p3.evaluate(() => window.__v3.game().taps.fire)) - taps0;
    check(!left.length && shots === 1, `one full Charge Lance cut the span (${shots} shot, ${left.length} spans left)`);
    check(errs3.length === 0, `no page errors with the Lance (${errs3[0] ?? 'none'})`);
    await p3.context().close();
  }
} finally {
  await browser.close();
}
