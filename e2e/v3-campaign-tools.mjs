// The Campaign tools (docs/design/v3-campaign-v1.md): a switch in Settings,
// off, puts Skip wave and Skip map on the pause menu of a normal campaign run
// (the one that saves progress). A skip pays nothing and is flagged in the play
// log and the journal; Skip map opens the next map but clears nothing. On a
// landscape phone (874 x 402, DPR 2), by touch. Screenshots go to OUT_DIR.
//
// Usage:  npm run build && npm run preview -- --port 4173 &  node e2e/v3-campaign-tools.mjs

import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4173';
const OUT_DIR = process.env.OUT_DIR ?? 'e2e/shots/v3-campaign-tools';
mkdirSync(OUT_DIR, { recursive: true });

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

let failed = 0;
function check(ok, msg) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!ok) failed++;
}

const browser = await chromium.launch({ executablePath: findChromium(), args: ['--no-sandbox'] });
const PHONE = { viewport: { width: 874, height: 402 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const progress = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('straitwatch.v3.progress') ?? '{}'));

try {
  const page = await browser.newPage(PHONE);
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${BASE_URL}/v3.html?seed=7`, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-screen="menu"]');

  // ---- Off: the pause menu has no skip keys ----
  check((await page.locator('[data-campaign-tools]').count()) === 0, 'the menu shows no SKIPS tag while the switch is off');
  await page.tap('[data-map="strait"]');
  await page.waitForSelector('[data-screen="loadout"]');
  await page.tap('[data-start]');
  await page.waitForSelector('.playing');
  await page.waitForTimeout(500);
  await page.locator('.v2-pause').click();
  await page.waitForSelector('.v2-pause-panel');
  const off = await page.evaluate(() => ({ skip: !!document.querySelector('[data-tools-skip-wave]'), map: !!document.querySelector('[data-tools-skip-map]'), line: !!document.querySelector('[data-tools-line]'), hud: !!document.querySelector('[data-skips-hud]'), log: window.__v3.log().skips }));
  check(!off.skip && !off.map && !off.line && !off.hud && off.log === undefined, `with the switch off the pause menu has no skip keys and the log no skips (${JSON.stringify(off)})`);
  await page.screenshot({ path: `${OUT_DIR}/pause-off.png` });
  await page.evaluate(() => document.querySelector('.v2-pause-panel .v2-btn:last-child').click());
  await page.tap('[data-quit-abandon]');
  await page.waitForSelector('[data-screen="menu"]');

  // ---- The switch: Settings, Playtest ----
  await page.tap('.v2-settings-btn');
  await page.waitForSelector('[data-setting="campaign-tools"]');
  const s0 = await page.evaluate(() => ({ on: document.querySelector('[data-setting="campaign-tools"]').getAttribute('aria-checked') }));
  check(s0.on === 'false', `Settings has the Campaign tools switch, off (${JSON.stringify(s0)})`);
  await page.tap('[data-setting="campaign-tools"]');
  const s1 = await page.evaluate(() => ({ on: document.querySelector('[data-setting="campaign-tools"]').getAttribute('aria-checked'), saved: localStorage.getItem('straitwatch.v3.campaignTools') }));
  check(s1.on === 'true' && s1.saved === '1', `turning it on is kept (${JSON.stringify(s1)})`);
  await page.screenshot({ path: `${OUT_DIR}/settings-switch.png` });
  // Reset progress is in the playtest build's Settings too (Dec 7), and the
  // whole screen fits a phone held sideways (nothing hidden below).
  const rs = await page.evaluate(() => { const pn = document.querySelector('.v2-panel.v2-settings'); return { reset: !!pn.querySelector('[data-reset]'), fits: pn.scrollHeight <= pn.clientHeight + 2 }; });
  check(rs.reset && rs.fits, `Settings has Reset progress and fits the screen (${JSON.stringify(rs)})`);
  await page.tap('[data-back]');
  await page.waitForSelector('[data-screen="menu"]');
  check((await page.locator('[data-campaign-tools]').count()) === 1, 'the menu shows the SKIPS tag beside V1');
  await page.screenshot({ path: `${OUT_DIR}/menu-on.png` });

  // ---- On: a normal run (briefing, own Armory), with the skip keys ----
  await page.tap('[data-map="strait"]');
  await page.waitForSelector('[data-screen="loadout"]');
  await page.tap('[data-start]');
  await page.waitForSelector('.playing');
  const run = await page.evaluate(() => ({ skips: window.__v3.log().skips, tools: window.__v3.log().tools, hud: document.querySelector('[data-skips-hud]')?.textContent, labHud: !!document.querySelector('[data-tools-hud]') }));
  check(JSON.stringify(run.skips) === '{"waves":[]}' && !run.tools && run.hud === 'SKIP KEYS' && !run.labHud, `a normal run, flagged for the log, says SKIP KEYS (${JSON.stringify(run)})`);
  await page.waitForTimeout(800);
  await page.locator('.v2-pause').click();
  await page.waitForSelector('[data-tools-skip-wave]');
  const pause = await page.evaluate(() => {
    const w = document.querySelector('[data-tools-skip-wave]').getBoundingClientRect();
    const m = document.querySelector('[data-tools-skip-map]')?.getBoundingClientRect();
    return { wh: w.height, mh: m?.height, next: document.querySelector('[data-tools-skip-map]')?.dataset.toolsSkipMap, line: document.querySelector('[data-tools-line]')?.textContent, fits: document.querySelector('.v2-pause-panel').getBoundingClientRect().bottom <= innerHeight };
  });
  check(pause.wh >= 44 && pause.mh >= 44 && pause.next === 'kesh' && pause.fits && /progress is saved/.test(pause.line), `Skip wave and Skip map are 44 px keys; the line says progress is saved (${JSON.stringify(pause)})`);
  await page.screenshot({ path: `${OUT_DIR}/pause-on.png` });

  const w0 = await page.evaluate(() => ({ wave: window.__v3.game().wave, hist: window.__v3.game().history.length, score: window.__v3.game().score }));
  const p0 = await progress(page);
  await page.tap('[data-tools-skip-wave]');
  await page.waitForSelector('.v2-draft', { timeout: 5000 });
  const d = await page.evaluate(() => {
    const g = window.__v3.game();
    return { phase: g.phase, wave: g.wave, hist: g.history.length, score: g.score, title: document.querySelector('.v2-draft-eyebrow')?.textContent, skips: window.__v3.log().skips };
  });
  check(d.phase === 'draft' && d.hist === w0.hist && d.score === w0.score && /skipped/.test(d.title) && JSON.stringify(d.skips.waves) === `[${w0.wave}]`, `Skip wave goes to the draft, pays no score, and the log flags it (${JSON.stringify(d)})`);
  await page.locator('.v2-card-row .v2-card').first().tap();
  await page.waitForFunction(() => window.__v3.game().phase === 'wave' && window.__v3.game().wave === 2, null, { timeout: 8000 });

  // Skip map: the next map opens, nothing else is banked.
  await page.waitForTimeout(500);
  await page.locator('.v2-pause').click();
  await page.waitForSelector('[data-tools-skip-map]');
  await page.tap('[data-tools-skip-map]');
  await page.waitForFunction(() => window.__v3.game()?.map.id === 'kesh' && window.__v3.game().wave === 1, null, { timeout: 8000 });
  const p1 = await progress(page);
  check(p1.unlocked === 2 && p1.cleared.length === 0 && p1.scrap === 0 && p1.cards === 0 && JSON.stringify(p1.best) === '{}' && (p0.scrap ?? 0) === 0, `Skip map opened Kesh and banked nothing (${JSON.stringify([p0, p1])})`);
  const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('straitwatch.v3.playlogs') ?? '[]').map((l) => ({ map: l.map, end: l.end, skips: l.skips, tools: l.campaign?.tools })));
  const sealed = logs.filter((l) => l.map === 'strait').pop();
  check(sealed?.end === 'quit' && sealed.skips?.mapSkipped === true && sealed.skips.waves.length === 1 && sealed.tools?.skippedMaps?.[0] === 'strait' && sealed.tools.skippedWaves.length === 1, `the skipped map's log is a quit, flagged in skips and campaign.tools (${JSON.stringify(sealed)})`);
  const journal = await page.evaluate(() => JSON.parse(localStorage.getItem('straitwatch.v3.journal') ?? '{}').entries ?? []);
  check(journal.some((e) => e.kind === 'run_started' && e.tools === true) && journal.some((e) => e.kind === 'run_ended' && e.result === 'quit' && e.skips?.skippedMaps?.[0] === 'strait' && e.skips.skippedWaves.length === 1), 'the journal marks the run as started with the tools and records its skips');

  // The next map is a run of its own: flagged from the start, no skips yet.
  const k = await page.evaluate(() => window.__v3.log().skips);
  check(JSON.stringify(k) === '{"waves":[]}', 'the next map is flagged for the log from the start');
  await page.locator('.v2-pause').click();
  await page.waitForSelector('.v2-pause-panel');
  await page.evaluate(() => document.querySelector('.v2-pause-panel .v2-btn:last-child').click());
  await page.tap('[data-quit-abandon]');
  await page.waitForSelector('[data-screen="menu"]');
  check(errs.length === 0, `no page errors (${errs.join(' | ')})`);
} finally {
  await browser.close();
}
if (failed) {
  console.log(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log('\nall checks passed');
