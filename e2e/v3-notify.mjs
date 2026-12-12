// The notifications round (docs/design/v3-notifications.md), in the browser.
// Expects `vite preview` (or dev) at BASE_URL.
//
// A fresh save's first campaign run on the Strait:
// - wave 1's New player tip crosses the middle of the field, a ring on one
//   incoming threat and the game slowed a moment; the first shot ends it;
// - the X ends it too, without firing a shot;
// - it shows once a save (a second run has none; Show tips again brings it
//   back);
// - the first weapon drop's tip glows the drop and goes when it is taken;
// - each new enemy's card says "NEW ENEMY · <name>" once, nothing under it;
// - no raid warning ("SWARM INBOUND") and no encounter premise
//   ("ENCOUNTER: ...") is ever shown.
// With SHOTS=1 it also saves the screenshots for the design doc at 874x402,
// 844x390 and 667x375 (docs/design/img/notify-overhaul/).
//
// Usage:  npx vite build && npx vite preview --port 4173 &  node e2e/v3-notify.mjs

import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4173';
const SHOTS = process.env.SHOTS === '1';
const SHOT_DIR = process.env.SHOT_DIR ?? 'docs/design/img/notify-overhaul';
if (SHOTS) mkdirSync(SHOT_DIR, { recursive: true });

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

const VIEWPORTS = [
  { width: 874, height: 402 },
  { width: 844, height: 390 },
  { width: 667, height: 375 },
];

/** Every call-out card the page makes, as it is made (title and line). */
function watchCards() {
  const read = (n) => ({ title: n.querySelector('strong')?.textContent ?? '', sub: n.querySelector('.v2-alert-sub')?.textContent ?? '', kind: n.dataset.kind });
  // The cards already up (the run's first frame makes wave 1's).
  window.__cards = [...document.querySelectorAll('.v2-alert')].map(read);
  new MutationObserver((list) => {
    for (const m of list)
      for (const n of m.addedNodes) {
        if (!(n instanceof HTMLElement) || !n.classList.contains('v2-alert')) continue;
        window.__cards.push({ title: n.querySelector('strong')?.textContent ?? '', sub: n.querySelector('.v2-alert-sub')?.textContent ?? '', kind: n.dataset.kind });
      }
  }).observe(document.querySelector('.v2-alerts'), { childList: true });
}

/** A campaign run on the Strait from the menu, the frame loop handed to the
 *  test, the convoy kept afloat. `fresh`: a new save. */
async function startRun(page, fresh) {
  await page.goto(`${BASE_URL}/v3.html?seed=7`, { waitUntil: 'networkidle' });
  if (fresh) {
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
  }
  await page.waitForSelector('[data-screen="menu"]');
  await page.tap('[data-map="strait"]');
  await page.waitForSelector('[data-screen="loadout"]');
  await page.tap('[data-start]');
  await page.waitForSelector('.playing');
  await page.evaluate(watchCards);
  await page.evaluate(() => {
    window.__v3.clock(true);
    window.__guard = () => {
      const g = window.__v3.game();
      if (!g) return;
      g.lossBase = g.lost;
      g.carrierHp = g.stats.carrierHp;
    };
  });
}

/** Run frame by frame (16 ms) until `test` (page-side source, given the
 *  game) holds; at most `max` seconds of frames. */
async function until(page, test, max = 60) {
  const n = Math.max(1, Math.min(120, Math.round(max * 60)));
  for (let done = 0; done < max * 60; done += n) {
    const ok = await page.evaluate(`(() => {
      const v = window.__v3; const test = ${test};
      v.freeze(false);
      for (let i = 0; i < ${n}; i++) {
        window.__guard?.();
        if (test(v.game())) { v.freeze(true); return true; }
        v.tick(16);
      }
      v.freeze(true);
      return test(v.game());
    })()`);
    if (ok) return true;
  }
  return false;
}

/** A few frames, so the cards' transitions settle for a picture. */
async function settle(page, ms = 450) {
  await page.evaluate(() => {
    window.__v3.freeze(false);
    for (let i = 0; i < 4; i++) {
      window.__guard?.();
      window.__v3.tick(16);
    }
    window.__v3.freeze(true);
  });
  await page.waitForTimeout(ms);
  // One more frame after the wait: a resize in between leaves the canvas
  // blank until the next frame draws it.
  await page.evaluate(() => {
    window.__v3.freeze(false);
    window.__v3.tick(16);
    window.__v3.freeze(true);
  });
}

/** A tap where the game shows world point (x, y). */
async function tapWorld(page, x, y) {
  const at = await page.evaluate(([x, y]) => window.__v3.toClient(x, y), [x, y]);
  await page.evaluate(() => window.__v3.freeze(false));
  await page.touchscreen.tap(at.x, at.y);
  await page.evaluate(() => {
    window.__v3.tick(16);
    window.__v3.tick(16);
    window.__v3.freeze(true);
  });
}

const tipBox = (page) =>
  page.evaluate(() => {
    const t = document.querySelector('.v3-tip.show');
    if (!t) return null;
    const r = t.getBoundingClientRect();
    const x = t.querySelector('[data-tip-close]').getBoundingClientRect();
    const canvas = document.querySelector('canvas').getBoundingClientRect();
    return { id: t.dataset.tip, text: t.textContent, cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, vw: innerWidth, vh: innerHeight, x: { w: t.querySelector("[data-tip-close]").offsetWidth, h: t.querySelector("[data-tip-close]").offsetHeight, cx: x.left + x.width / 2, cy: x.top + x.height / 2 }, pe: getComputedStyle(t).pointerEvents, canvasH: canvas.height };
  });

const browser = await chromium.launch({ executablePath: findChromium(), args: ['--no-sandbox'] });
try {
  for (const [vi, vp] of VIEWPORTS.slice(0, Number(process.env.ONLY ?? 3)).entries()) {
    const full = vi === 0; // every behaviour check on the first size; pictures on all three
    const tag = `${vp.width}x${vp.height}`;
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    // A run left mid-game is kept to continue, and a new one over it asks
    // first: each page here starts with no saved run.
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

    // ---- (a) Wave 1's tip, the ring on an incoming threat ----
    await startRun(page, true);
    await until(page, '(g) => g.waveT > 0.3', 3);
    const t0 = await tipBox(page);
    check(t0?.id === 'basics' && /New player tip/i.test(t0.text) && /Tap a threat/.test(t0.text), `${tag}: a fresh save's first run opens with the New player tip across the field (${t0?.text})`);
    check(!!t0 && Math.abs(t0.cy - t0.vh / 2) < t0.vh * 0.12 && t0.w > t0.vw * 0.3 && t0.pe === 'none' && t0.x.w >= 36 && t0.x.h >= 36, `${tag}: it sits in the middle, wide, lets taps through, with an X of 36 px or more (${JSON.stringify(t0 && { cy: Math.round(t0.cy), vh: t0.vh, w: Math.round(t0.w), pe: t0.pe, x: t0.x })})`);
    const wave1 = await page.evaluate(() => window.__cards.filter((c) => c.title === 'WAVE 1'));
    check(wave1.length === 1 && wave1[0].sub === '' && wave1[0].kind === 'status', `${tag}: the WAVE 1 card is one line, the tip is no longer in it (${JSON.stringify(wave1)})`);
    const marked = await until(page, '(g) => !!window.__v3.tip().mark', 30);
    const ring = await page.evaluate(() => window.__v3.tip());
    check(marked && ring.id === 'basics' && ring.mark, `${tag}: once a threat is on the field the tip rings it (${JSON.stringify(ring.mark)})`);
    if (full) {
      await until(page, '(g) => window.__v3.tip().scale < 0.5', 1);
      const slow = await page.evaluate(() => window.__v3.tip().scale);
      check(slow < 0.5, `the game eases into slow motion while the tip's threat first shows (speed ${slow})`);
    }
    // A moment on, so the ring is round the threat as the player sees it.
    await until(page, '(g) => false', 0.4);
    await settle(page);
    if (SHOTS) await page.screenshot({ path: `${SHOT_DIR}/a-wave1-tip-${tag}.png` });
    if (full) {
      // The slow motion is brief: a couple of seconds on, full speed again.
      await until(page, '(g) => window.__v3.tip().scale === 1', 4);
      check((await page.evaluate(() => window.__v3.tip().scale)) === 1, 'the slow motion ends after a moment, the tip still up');
    }
    // The player does the thing: a tap on the ringed threat.
    const m = await page.evaluate(() => {
      const g = window.__v3.game();
      const t = g.threats.find((o) => !o.dead && o.x > 40 && o.x < 1560 && o.y > 40 && o.y < 860);
      return t ? { x: t.x + t.vx * 0.05, y: t.y + t.vy * 0.05 } : window.__v3.tip().mark;
    });
    await tapWorld(page, m.x, m.y);
    await until(page, '(g) => !window.__v3.tip().id', 1);
    const after = await page.evaluate(() => ({ tip: window.__v3.tip(), shown: !!document.querySelector('.v3-tip.show') }));
    check(!after.shown && after.tip.ended.some((e) => e.id === 'basics' && e.how === 'done'), `${tag}: the first shot ends the tip (${JSON.stringify(after.tip.ended)})`);

    // ---- (c) A New enemy card ----
    // Mid wave 1 the drones' debut card has come (or comes): its title only.
    await until(page, "(g) => window.__cards.some((c) => c.title.startsWith('NEW ENEMY'))", 40);
    // Put the next New enemy card up for the picture (Ballistic missile).
    await until(page, "(g) => [...document.querySelectorAll('.v2-alert.show:not(.leaving)')].some((a) => a.textContent.startsWith('NEW ENEMY'))", 40);
    await settle(page, 300);
    if (SHOTS) await page.screenshot({ path: `${SHOT_DIR}/c-new-enemy-${tag}.png` });

    // Play the rest of wave 1 and into wave 2 (with nobody shooting).
    await until(page, "(g) => g.waveT > 70 || g.phase !== 'wave'", 80);
    const cards = await page.evaluate(() => window.__cards);
    const enemy = cards.filter((c) => c.title.startsWith('NEW ENEMY'));
    const names = enemy.map((c) => c.title);
    check(enemy.length > 0 && new Set(names).size === names.length && enemy.every((c) => c.sub === '' && c.kind === 'enemy'), `${tag}: each new enemy's card once, "NEW ENEMY · <name>" and nothing under it (${names.join(' | ')})`);
    check(names.includes('NEW ENEMY · Attack drone'), `${tag}: the drones' card reads "NEW ENEMY · Attack drone"`);
    check(!cards.some((c) => /INBOUND/.test(c.title) && !/DREADNOUGHT/.test(c.title)), `${tag}: no raid warning card in wave 1 (${cards.map((c) => c.title).join(' | ')})`);
    check(!cards.some((c) => /^ENCOUNTER/.test(c.title)), `${tag}: no encounter premise card`);

    // ---- (d) Mid-run: nothing cluttering ----
    // Wave 1 cleared as the player would (its launches dropped), a weapon
    // picked, and a little way into wave 2.
    await page.evaluate(() => {
      const g = window.__v3.game();
      g.queue = [];
      if (g.enc) g.enc.calls = [];
      g.raiderQueue = [];
      for (const t of g.threats) t.dead = true;
    });
    for (let i = 0; i < 160 && !(await page.$('.v2-card:not([disabled])')); i++) {
      await page.evaluate(() => {
        window.__v3.freeze(false);
        for (let k = 0; k < 8; k++) {
          window.__guard?.();
          window.__v3.tick(16);
        }
      });
      const skip = await page.$('[data-rate-skip]');
      if (skip) await skip.click();
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(1300);
    await page.evaluate(() => document.querySelector('.v2-card:not([disabled])').click());
    await page.waitForTimeout(800);
    await until(page, "(g) => g.phase === 'wave' && g.wave === 2", 10);
    await until(page, '(g) => g.waveT > 14 && g.threats.filter((t) => !t.dead).length >= 2', 40);
    await settle(page, 300);
    const clutter = await page.evaluate(() => ({ cards: [...document.querySelectorAll('.v2-alert.show:not(.leaving)')].map((a) => a.textContent), tip: !!document.querySelector('.v3-tip.show') }));
    check(clutter.cards.length === 0 && !clutter.tip, `${tag}: mid wave 2, nothing on the field but the game (${clutter.cards.join(' | ') || 'no cards'})`);
    if (SHOTS) await page.screenshot({ path: `${SHOT_DIR}/d-mid-run-${tag}.png` });

    // ---- (b) The weapon drop's tip, the drop glowing ----
    // A weapon drop on the water, as a kill leaves one (sim/game.ts
    // addPickup: the run's first one says so with a 'newPickup' event).
    await page.evaluate(() => {
      const g = window.__v3.game();
      const weapon = g.slots.find((id) => id !== 'aegis') ?? 'railgun';
      g.pickups.push({ id: 99901, kind: 'weapon', weapon, x: 820, y: 330, age: 0 });
      g.seenPickups.add('weapon');
      g.events.push({ kind: 'newPickup', pickup: 'weapon' });
    });
    const dropped = await until(page, "(g) => window.__v3.tip().id === 'pickup-weapon' && !!window.__v3.tip().mark", 4);
    const dropTip = await tipBox(page);
    const pk = await page.evaluate(() => ({ tip: window.__v3.tip(), drop: window.__v3.game().pickups.find((p) => p.kind === 'weapon') }));
    check(dropped && /Tap the weapon drop/.test(dropTip?.text ?? '') && pk.drop && Math.hypot(pk.tip.mark.x - pk.drop.x, pk.tip.mark.y - pk.drop.y) < 1, `${tag}: the first weapon drop gets the New player tip, the ring on the drop (${dropTip?.text})`);
    await until(page, '(g) => false', 0.3);
    await settle(page);
    if (SHOTS) await page.screenshot({ path: `${SHOT_DIR}/b-weapon-drop-tip-${tag}.png` });
    if (full && pk.drop) {
      await tapWorld(page, pk.drop.x, pk.drop.y);
      await until(page, '(g) => !window.__v3.tip().id', 1);
      const took = await page.evaluate(() => window.__v3.tip().ended);
      check(took.some((e) => e.id === 'pickup-weapon' && e.how === 'done'), `picking up the drop ends its tip (${JSON.stringify(took)})`);
    }

    if (full) {
      // ---- Once a save: a second run has no basics tip, no drone card ----
      const seen = await page.evaluate(() => JSON.parse(localStorage.getItem('straitwatch.v3.seen')).ids);
      check(seen.includes('tip:basics') && seen.includes('threat:drone') && seen.includes('pickup:weapon'), `the save remembers the tips and the enemies met (${seen.join(', ')})`);
      await page.evaluate(() => localStorage.removeItem('straitwatch.v3.run'));
      await startRun(page, false);
      await until(page, '(g) => g.waveT > 25', 30);
      const again = await page.evaluate(() => ({ tip: window.__v3.tip(), cards: window.__cards.map((c) => c.title) }));
      check(!again.tip.id && again.tip.ended.length === 0 && !again.cards.some((t) => t.startsWith('NEW ENEMY · Attack drone')), `a second run: no tip, no drone card again (${again.cards.join(' | ')})`);

      // ---- Show tips again, then the X ----
      await page.evaluate(() => {
        localStorage.removeItem('straitwatch.v3.seen');
        localStorage.removeItem('straitwatch.v3.run');
      });
      await startRun(page, false);
      await until(page, '(g) => g.waveT > 0.3', 3);
      const x0 = await tipBox(page);
      const shots0 = await page.evaluate(() => window.__v3.game().taps.fire);
      check(x0?.id === 'basics', 'Show tips again: the tip is back on the next run');
      await page.evaluate(() => window.__v3.freeze(false));
      await page.touchscreen.tap(x0.x.cx, x0.x.cy);
      await page.evaluate(() => {
        window.__v3.tick(16);
        window.__v3.freeze(true);
      });
      const closed = await page.evaluate(() => ({ tip: window.__v3.tip(), shown: !!document.querySelector('.v3-tip.show'), fire: window.__v3.game().taps.fire }));
      check(!closed.shown && closed.tip.ended.at(-1)?.how === 'closed' && closed.fire === shots0, `the X dismisses the tip, and its tap fires no shot (${JSON.stringify(closed.tip.ended)}; shots ${shots0} -> ${closed.fire})`);

      // ---- Call-outs: Off: no tip, no New enemy card ----
      await page.evaluate(() => {
        localStorage.removeItem('straitwatch.v3.seen');
        localStorage.removeItem('straitwatch.v3.run');
        localStorage.setItem('straitwatch.v3.callouts', 'off');
      });
      await startRun(page, false);
      await until(page, '(g) => g.waveT > 25', 30);
      const off = await page.evaluate(() => ({ tip: window.__v3.tip(), cards: window.__cards.map((c) => c.title) }));
      check(!off.tip.id && off.tip.ended.length === 0 && off.cards.length === 0, `Call-outs: Off: no tip and no card (${off.cards.join(' | ') || 'none'})`);
      // Essential: a new enemy's name, no tip, no wave card.
      await page.evaluate(() => {
        localStorage.removeItem('straitwatch.v3.seen');
        localStorage.removeItem('straitwatch.v3.run');
        localStorage.setItem('straitwatch.v3.callouts', 'essential');
      });
      await startRun(page, false);
      await until(page, "(g) => window.__cards.some((c) => c.title.startsWith('NEW ENEMY')) || g.waveT > 40", 45);
      const ess = await page.evaluate(() => ({ tip: window.__v3.tip(), cards: window.__cards.map((c) => c.title) }));
      check(!ess.tip.id && ess.tip.ended.length === 0 && ess.cards.some((t) => t.startsWith('NEW ENEMY')) && !ess.cards.some((t) => t.startsWith('WAVE')), `Call-outs: Essential: New enemy cards, no tip, no wave card (${ess.cards.join(' | ')})`);
      await page.evaluate(() => localStorage.removeItem('straitwatch.v3.callouts'));
    }
    check(errs.length === 0, `${tag}: no page errors (${errs[0] ?? 'none'})`);
    await ctx.close();
  }
} finally {
  await browser.close();
}
