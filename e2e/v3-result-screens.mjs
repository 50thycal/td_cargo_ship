// The three result screens (text review round 1, art review round 4): a run
// lost, the map cleared with its boss rounds still to beat, and the boss
// rounds beaten. At each phone held sideways (874×402, 844×390, 667×375) it
// checks the screen is in its sections (Stats, Debrief, Next run, and the
// cards found), the title says "Wave N failed", nothing says "bonus" for the
// boss rounds, everything fits without the panel scrolling (the buttons on
// screen), the animated backdrop is there and moving, no card's "+ UPGRADE"
// pill shows over a card found again, and no button retries the boss rounds
// (that is the Test Lab's alone) in the campaign or in Free Play.
// Screenshots of each screen and frames of each backdrop go to SHOT_DIR.
//
// Usage:  npx vite build && npx vite preview --port 4173 &  node e2e/v3-result-screens.mjs
// Env:    BASE_URL (default http://localhost:4173), SHOT_DIR (default
//         e2e/shots/v3-results; docs/design/img/result-screens for the doc)

import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4173';
const SHOT_DIR = process.env.SHOT_DIR ?? 'e2e/shots/v3-results';
// ONLY=boss-874,lost: just those screens (name-width prefixes), for a quick look.
const ONLY = process.env.ONLY;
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
let failed = 0;
const check = (ok, msg) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!ok) failed++;
};

const SIZES = [
  { width: 874, height: 402 },
  { width: 844, height: 390 },
  { width: 667, height: 375 },
];

/** A campaign run on the Strait from a fresh save, `cleared` maps already
 *  done (so a clear is not a first clear: fewer cards); `free`: Free Play. */
async function startRun(page, { free = false } = {}) {
  await page.goto(`${BASE_URL}/v3.html?seed=7`, { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.removeItem('straitwatch.v3.run');
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-screen="menu"]');
  if (free) {
    await page.click('[data-free-play]');
    await page.waitForSelector('[data-screen="freeplay"]');
    await page.click('[data-free-start]');
  } else {
    await page.tap('[data-map="strait"]');
    await page.waitForSelector('[data-screen="loadout"]');
    await page.tap('[data-start]');
  }
  await page.waitForSelector('.playing');
  await page.waitForFunction(() => window.__v3.game()?.waveT > 1.5, null, { timeout: 15000 });
}

/** Waves 1..n on the run's record as cleared (as the e2e's card drop). */
const fakeWaves = (n) => `(() => {
  const g = window.__v3.game();
  const k = { ...g.kills };
  for (let w = 1; w <= ${n}; w++) {
    k.drone = (k.drone ?? 0) + 6 + (w % 4) * 3;
    k.ballistic = (k.ballistic ?? 0) + 2 + (w % 3);
    g.history.push({ wave: w, t: w * 60, outcome: 'cleared', score: w * 300, delivered: w * 4, lost: w === 7 ? 2 : w > 7 ? 2 : 0, carrierHp: g.carrierHp, shots: w * 20, kills: { ...k }, sunkBy: { ...g.sunkBy }, taps: { ...g.taps } });
  }
  g.kills = k;
  g.score = ${n} * 300 + 120;
  g.delivered = ${n} * 4 + 2;
})()`;

/** End the run as a loss: the convoy's last ship gone, the drones the worst. */
const loseRun = `(() => {
  const g = window.__v3.game();
  g.sunkBy.drone = (g.sunkBy.drone ?? 0) + 4;
  g.sunkBy.ballistic = (g.sunkBy.ballistic ?? 0) + 2;
  g.lost = g.lossBase + g.tempo.lossLimit;
})()`;

async function toLost(page, cards) {
  await startRun(page);
  await page.evaluate(`(() => { ${fakeWaves(cards ? 3 : 2)}; window.__v3.game().wave = ${cards ? 4 : 3}; })()`);
  await page.evaluate(loseRun);
}

/** The map cleared (wave 10), then lost in boss round 2. */
async function toWon(page) {
  await startRun(page);
  await page.evaluate(`(() => {
    ${fakeWaves(11)};
    const g = window.__v3.game();
    g.wave = 12;
    g.cleared = true;
    g.eventLog.push({ wave: 11, id: 'rush', step: 0, end: 0, seconds: 60, sent: {}, outcome: 'clean', run: 1, runs: 3, lost: 0, carrierHit: false });
  })()`);
  await page.evaluate(loseRun);
}

/** The last boss round (wave 13) survived: the boss rounds beaten. */
async function toBoss(page) {
  await startRun(page);
  await page.evaluate(`(() => {
    ${fakeWaves(12)};
    const g = window.__v3.game();
    g.wave = 13;
    g.cleared = true;
    for (const run of [1, 2]) g.eventLog.push({ wave: 10 + run, id: 'rush', step: 0, end: 0, seconds: 60, sent: {}, outcome: run === 2 ? 'held' : 'clean', run, runs: 3, lost: 0, carrierHit: false });
    g.queue = [];
    if (g.enc) g.enc.calls = [];
    g.raiderQueue = [];
    for (const t of g.threats) t.dead = true;
  })()`);
}

/** The result screen up, its cards dealt and flipped. */
async function settle(page) {
  await page.waitForSelector('[data-screen="result"]', { timeout: 30000 });
  await page.waitForTimeout(2600);
}

/** What the screen holds and whether it fits. */
const readScreen = () =>
  page_eval(() => {
    const panel = document.querySelector('.v2-panel.v3-res');
    const body = panel?.querySelector('.v3-res-body');
    const row = panel?.querySelector('.v3-res-buttons');
    const rb = row?.getBoundingClientRect();
    const buttons = [...(row?.querySelectorAll('.v2-btn') ?? [])].map((b) => {
      const r = b.getBoundingClientRect();
      return { text: b.textContent.trim(), right: r.right, bottom: r.bottom };
    });
    // A "+ UPGRADE" pill showing over a card's Scrap face: the topmost thing
    // at the pill's centre is not the pill.
    const pills = [...document.querySelectorAll('.v3-won-cards .v2-card.dup .v3-card-kind')].map((p) => {
      const r = p.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!top && p.contains(top);
    });
    return {
      kind: [...(panel?.classList ?? [])].find((c) => c.startsWith('res-')),
      title: panel?.querySelector('h2')?.textContent,
      kicker: panel?.querySelector('.v3-res-kicker')?.textContent,
      sections: [...(panel?.querySelectorAll('[data-result-section]') ?? [])].map((s) => s.dataset.resultSection),
      text: panel?.innerText ?? '',
      panelScrolls: panel ? panel.scrollHeight > panel.clientHeight + 1 : true,
      // The three parts don't run into each other.
      overlap: (() => {
        const h = panel?.querySelector('.v3-res-head')?.getBoundingClientRect();
        const b = body?.getBoundingClientRect();
        const f = panel?.querySelector('.v3-res-foot')?.getBoundingClientRect();
        return !h || !b || !f || b.top < h.bottom - 1 || b.bottom > f.top + 1 || f.bottom > innerHeight + 1;
      })(),
      bodyScrolls: body ? body.scrollHeight > body.clientHeight + 1 : true,
      rowBottom: rb ? rb.bottom : 1e9,
      rowRight: rb ? rb.right : 1e9,
      buttons,
      vw: innerWidth,
      vh: innerHeight,
      scene: document.querySelector('.v3-result-scene')?.dataset.scene,
      pillsShowing: pills.filter(Boolean).length,
      retry: [...document.querySelectorAll('.v2-overlay .v2-btn')].filter((b) => /retry|try the bonus|bonus again|boss.*again/i.test(b.textContent) || b.matches('[data-lab-retry], [data-lab-skip]')).map((b) => b.textContent),
    };
  });
let page_eval;

/** The scene draws: two moments differ. */
async function sceneMoves(page) {
  return page.evaluate(() => {
    const c = document.querySelector('.v3-result-scene');
    if (!c?.seek) return false;
    c.seek(1.2);
    const a = c.toDataURL();
    c.seek(3.7);
    const b = c.toDataURL();
    c.seek(null);
    return a !== b && a.length > 5000;
  });
}

const RUNS = [
  ['lost', (p) => toLost(p, false)],
  ['won', toWon],
  ['boss', toBoss],
];

for (const size of SIZES) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${size.width}: ${e.message}`));
  page_eval = (fn) => page.evaluate(fn);
  const runs = size.width === 667 ? [...RUNS, ['lost-card', (p) => toLost(p, true)]] : RUNS;
  for (const [name, go] of runs) {
    if (ONLY && !ONLY.split(',').some((o) => `${name}-${size.width}`.startsWith(o))) continue;
    await go(page);
    await settle(page);
    const s = await readScreen();
    const tag = `${name} ${size.width}×${size.height}`;
    const kind = name.startsWith('lost') ? 'lost' : name;
    check(s.kind === `res-${kind}` && s.scene === kind, `${tag}: the ${kind} screen over its ${kind} backdrop (${s.kind}, ${s.scene})`);
    check(['stats', 'debrief', 'next'].every((k) => s.sections.includes(k)) && (kind === 'lost' && name === 'lost' ? true : s.sections.includes('reward')), `${tag}: in sections (${s.sections.join(', ')})`);
    check(!s.panelScrolls && !s.bodyScrolls && !s.overlap, `${tag}: fits without scrolling or overlapping`);
    check(s.rowBottom <= s.vh && s.rowRight <= s.vw && s.buttons.every((b) => b.bottom <= s.vh && b.right <= s.vw), `${tag}: every button on screen (row bottom ${Math.round(s.rowBottom)} of ${s.vh}: ${s.buttons.map((b) => b.text).join(' | ')})`);
    check(!/\bbonus\b/i.test(s.text.replace(/Bonus event/g, '')), `${tag}: the boss rounds are never called a bonus`);
    check(s.retry.length === 0, `${tag}: no button retries the boss rounds or a wave in the campaign (${s.retry.join(', ')})`);
    check(s.pillsShowing === 0, `${tag}: no "+ UPGRADE" pill over a card found again`);
    if (kind === 'lost') {
      check(/^Wave \d+ failed$/.test(s.title ?? ''), `${tag}: the title says the wave failed (${s.title})`);
      check(/Most losses\s*Attack drones \(4 ships\)/i.test(s.text) && /Answer/i.test(s.text), `${tag}: the debrief names the biggest loss and the answer to it`);
    } else {
      check(/cleared!$/.test(s.title ?? ''), `${tag}: the title says the map is cleared (${s.title})`);
      check(/Next map/i.test(s.text), `${tag}: Next run points at the next map`);
    }
    if (name === 'won') check(s.buttons.some((b) => b.text === 'Play the map again') && /Lost in boss round 2 of 3/.test(s.text), `${tag}: lost in boss round 2: Play the map again, never a boss retry`);
    if (name === 'boss') check(/Boss rounds beaten/i.test(s.kicker ?? '') && /BOSS CARD/.test(s.text), `${tag}: the boss rounds beaten, the boss card marked (${s.kicker})`);
    if (size.width === 874) check(await sceneMoves(page), `${tag}: the backdrop is animated`);
    await page.screenshot({ path: `${SHOT_DIR}/${name}-${size.width}x${size.height}.png` });
    // Check both views for each result without re-entering the run.
    const report = page.locator('.v3-report-toggle');
    const ledger = page.locator('.v3-res .v3-scrap-ledger');
    check(await ledger.isHidden(), `${tag}: the summary omits the itemized ledger`);
    await report.tap();
    check(await ledger.isVisible() && (name === 'won' || await page.locator('.v3-res-assess').isVisible()), `${tag}: report shows the breakdown and assessment (none after a boss-round loss: the head says it)`);
    const full = await readScreen();
    check(!full.overlap && !full.panelScrolls && full.rowBottom <= full.vh, `${tag}: report leaves actions in reach`);
    await page.screenshot({ path: `${SHOT_DIR}/${name}-report-${size.width}x${size.height}.png` });
    await report.tap();
    check(await ledger.isHidden() && await page.locator('.v3-res-stats').isVisible(), `${tag}: back to the same summary`);
    // Frames of the backdrop alone (the panel hidden), at the biggest size.
    if (size.width === 874 && !name.includes('card')) {
      for (const t of [1.2, 4.4]) {
        await page.evaluate((t) => {
          document.querySelector('.v3-res').style.visibility = 'hidden';
          document.querySelector('.v3-result-scene').seek(t);
        }, t);
        await page.screenshot({ path: `${SHOT_DIR}/${name}-scene-${String(t).replace('.', '_')}s.png` });
      }
      await page.evaluate(() => {
        document.querySelector('.v3-res').style.visibility = '';
        document.querySelector('.v3-result-scene').seek(null);
      });
    }
  }
  // Free Play: the result offers to play again, never a retry of the boss
  // rounds.
  if (size.width === 844 && !ONLY) {
    await startRun(page, { free: true });
    await page.evaluate(loseRun);
    await settle(page);
    const s = await readScreen();
    check(s.retry.length === 0 && s.buttons.some((b) => b.text === 'Play it again'), `Free Play: Play it again, no boss retry (${s.buttons.map((b) => b.text).join(' | ')})`);
  }
  await ctx.close();
}

// Reduced motion: one still frame, drawn.
if (!ONLY) {
  const ctx = await browser.newContext({ viewport: SIZES[0], reducedMotion: 'reduce', hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`still: ${e.message}`));
  await toLost(page, false);
  await settle(page);
  const still = await page.evaluate(async () => {
    const c = document.querySelector('.v3-result-scene');
    const a = c.toDataURL();
    await new Promise((r) => setTimeout(r, 600));
    return { drawn: a.length > 5000, same: a === c.toDataURL() };
  });
  check(still.drawn && still.same, `reduced motion: the backdrop is one still frame (${JSON.stringify(still)})`);
  await ctx.close();
}

check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await browser.close();
console.log(failed ? `${failed} check(s) failed` : 'all result-screen checks passed');
process.exit(failed ? 1 : 0);
