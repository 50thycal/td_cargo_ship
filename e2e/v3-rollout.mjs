// The rollout, chapter 1 (log v79, docs/design/v3-rollout.md): the campaign's
// chapter 1 plays the rebuilt waves; chapters 2-4 too from log v97 (a map
// played before the update says once what is new, "Rebuilt: ..."; the save
// is kept); "Campaign with Test Lab tools" is a
// setting, off; with it on the campaign plays the Test Lab Armory, shows
// LAB TOOLS, and the pause menu has 44 px Skip wave and Skip map keys; Skip
// wave goes straight to the draft after it; nothing is banked. The switch is in
// Test Lab, Tools. On a landscape
// phone (874 x 402, DPR 2), by touch. Screenshots go to OUT_DIR.
//
// Usage:  npm run build && npm run preview -- --port 4173 &  node e2e/v3-rollout.mjs

import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4173';
const OUT_DIR = process.env.OUT_DIR ?? 'e2e/shots/v3-rollout';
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

try {
  const page = await browser.newPage(PHONE);
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${BASE_URL}/v3.html?seed=7`, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-screen="menu"]');

  // ---- The plain campaign: chapter 1 plays the rebuilt waves ----
  await page.tap('[data-map="strait"]');
  await page.waitForSelector('[data-screen="loadout"]');
  await page.tap('[data-start]');
  await page.waitForSelector('.playing');
  const plain = await page.evaluate(() => {
    const g = window.__v3.game();
    return { enc: !!g.enc, rev: g.enc?.setup.rev, policy: g.convoy?.setup.policy, map: g.map.id, hud: document.querySelector('[data-tools-hud]') !== null };
  });
  check(plain.enc && plain.rev === 4 && plain.policy === 'tactical' && plain.map === 'strait' && !plain.hud, `the campaign's Strait plays its authored encounters and convoy, with no lab mark (${JSON.stringify(plain)})`);
  await page.waitForTimeout(500);
  await page.locator('.v2-pause').click();
  await page.waitForSelector('.v2-pause-panel');
  const pausePlain = await page.evaluate(() => ({ script: !!document.querySelector('.v3-enc-script'), skip: !!document.querySelector('[data-tools-skip-wave]'), line: !!document.querySelector('[data-tools-line]') }));
  check(!pausePlain.script && !pausePlain.skip && !pausePlain.line, `the plain campaign's pause menu shows no encounter script and no skip (${JSON.stringify(pausePlain)})`);
  const log0 = await page.evaluate(() => window.__v3.log());
  check(log0.encounters?.rev === 4 && log0.convoy?.policy === 'tactical' && !log0.tools && log0.v === 101, 'its log carries the encounters and convoy, and no tools');
  await page.screenshot({ path: `${OUT_DIR}/pause-plain.png` });
  await page.evaluate(() => document.querySelector('.v2-pause-panel .v2-btn:last-child').click());
  await page.waitForSelector('[data-screen="quit"], .v3-quit');
  await page.tap('[data-quit-abandon]');
  await page.waitForSelector('[data-screen="menu"]');

  // ---- Chapters 2-4 (log v97): a player who cleared chapters 1-3 on the old maps ----
  await page.evaluate(() => {
    const order = ['strait', 'kesh', 'marrow', 'gauntlet', 'harbor', 'island', 'behemoth', 'needle', 'archipelago', 'saltgate', 'battery', 'sowers', 'rigs', 'lantern', 'dreadnought'];
    const best = Object.fromEntries(order.map((m) => [m, { score: 20000, wave: 13 }]));
    localStorage.setItem('straitwatch.v3.progress', JSON.stringify({ unlocked: 16, best, cards: 49, armory: { reload: 5, plating: 3, drops: 4 }, equipped: { gun: 'reload', hull: 'plating', supply: 'drops' }, cleared: order, armoryV: 3, scrap: 2035, scrapEarned: 14000, open: [], mapsV: 2, economyV: 2 }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-screen="menu"]');
  await page.tap('[data-chapter="2"]');
  await page.waitForSelector('[data-map="island"]');
  await page.tap('[data-map="island"]');
  await page.waitForSelector('[data-screen="loadout"]');
  const rb = await page.evaluate(() => {
    const n = document.querySelector('[data-rebuilt="island"]');
    const r = n?.getBoundingClientRect();
    const pic = n?.parentElement?.getBoundingClientRect();
    const sail = document.querySelector('[data-start]')?.getBoundingClientRect();
    return { text: n?.textContent ?? '', inPic: !!r && !!pic && r.top >= pic.top && r.bottom <= pic.bottom + 1, sailInView: !!sail && sail.bottom <= innerHeight + 1 };
  });
  check(/^Rebuilt: Attack helicopters off the island from wave 6/.test(rb.text) && rb.inPic && rb.sailInView, `the first briefing of a map played before the update says what is new, once (${JSON.stringify(rb)})`);
  await page.screenshot({ path: `${OUT_DIR}/briefing-rebuilt.png` });
  await page.tap('[data-screen="loadout"] [data-back]');
  await page.waitForSelector('[data-screen="menu"]');
  await page.tap('[data-map="island"]');
  await page.waitForSelector('[data-screen="loadout"]');
  const rb2 = await page.evaluate(() => ({ note: !!document.querySelector('[data-rebuilt]'), blurb: document.querySelector('.v3-brief-blurb')?.textContent ?? '', sail: document.querySelector('[data-start]').getBoundingClientRect().bottom, h: innerHeight }));
  check(!rb2.note && rb2.blurb.length > 20, `opened again, the briefing has its blurb and no notice (${JSON.stringify(rb2)})`);
  await page.tap('[data-screen="loadout"] [data-back]');
  await page.waitForSelector('[data-screen="menu"]');
  await page.tap('[data-map="saltgate"]');
  await page.waitForSelector('[data-screen="loadout"]');
  const sg = await page.evaluate(() => ({ boss: document.querySelector('[data-brief-event]')?.textContent ?? '', note: document.querySelector('[data-rebuilt]')?.textContent ?? '' }));
  check(/Gatecrashers/.test(sg.boss) && /^Rebuilt: No torpedo subs/.test(sg.note), `Saltgate's briefing names its rebuilt boss and its own notice (${JSON.stringify(sg)})`);
  await page.tap('[data-start]');
  await page.waitForSelector('.playing');
  const ch2 = await page.evaluate(() => {
    const g = window.__v3.game();
    const l = window.__v3.log();
    return { enc: g.enc?.setup.rev, convoy: !!g.convoy, map: g.map.id, v: l.v, logEnc: l.encounters?.rev, logConvoy: !!l.convoy };
  });
  check(ch2.map === 'saltgate' && ch2.enc === 4 && ch2.convoy && ch2.v === 101 && ch2.logEnc === 4 && ch2.logConvoy, `the campaign's Saltgate plays its rebuilt waves, and its v101 log says so (${JSON.stringify(ch2)})`);
  await page.waitForTimeout(500);
  await page.locator('.v2-pause').click();
  await page.waitForSelector('.v2-pause-panel');
  await page.evaluate(() => document.querySelector('.v2-pause-panel .v2-btn:last-child').click());
  await page.waitForSelector('[data-screen="quit"], .v3-quit');
  await page.tap('[data-quit-abandon]');
  await page.waitForSelector('[data-screen="menu"]');
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('straitwatch.v3.progress')));
  check(kept.cleared.length === 15 && kept.unlocked === 16 && kept.scrap === 2035 && kept.armory.reload === 5, 'the save is as it was: 15 maps cleared, 16 open, 2,035 Scrap, the same cards');
  await page.tap('[data-chapter="1"]');

  // ---- The setting: off, in Test Lab, Tools ----
  await page.tap('[data-lab]');
  await page.waitForSelector('[data-screen="lab"]');
  await page.tap('[data-lab-tools-open]');
  await page.waitForSelector('[data-lab-tools]:not([hidden])');
  const t0 = await page.evaluate(() => ({ on: document.querySelector('[data-lab-campaign]').getAttribute('aria-checked'), h: document.querySelector('[data-lab-campaign]').getBoundingClientRect().height }));
  check(t0.on === 'false' && t0.h >= 44, `Test Lab, Tools has the switch, off, 44 px (${JSON.stringify(t0)})`);
  await page.tap('[data-lab-campaign]');
  const t1 = await page.evaluate(() => ({ on: document.querySelector('[data-lab-campaign]').getAttribute('aria-checked'), saved: JSON.parse(localStorage.getItem('straitwatch.v3.lab') ?? '{}').campaignTools, notes: localStorage.getItem('straitwatch.v3.notes') }));
  check(t1.on === 'true' && t1.saved === true, `turning it on is kept (${JSON.stringify(t1)})`);
  await page.screenshot({ path: `${OUT_DIR}/tools-switch.png` });
  await page.tap('[data-lab-tools-close]');
  await page.tap('[data-screen="lab"] [data-back]');
  await page.waitForSelector('[data-screen="menu"]');

  // ---- With the tools: straight in, the Test Lab Armory, LAB TOOLS, the skips ----
  const before = await page.evaluate(() => localStorage.getItem('straitwatch.v3.progress'));
  await page.tap('[data-map="strait"]');
  await page.waitForSelector('.playing');
  const run = await page.evaluate(() => {
    const g = window.__v3.game();
    const l = window.__v3.log();
    return { armory: l.armory, tools: l.tools, hud: document.querySelector('[data-tools-hud]')?.textContent, enc: !!g.enc };
  });
  check(run.hud === 'LAB TOOLS' && run.tools?.chapter === 1 && run.tools?.auto === true && run.enc && Object.keys(run.armory).length === 3, `the briefing is skipped, the run plays the chapter's Test Lab Armory (${JSON.stringify(run.armory)}) and says LAB TOOLS`);
  await page.waitForTimeout(800);
  await page.locator('.v2-pause').click();
  await page.waitForSelector('[data-tools-skip-wave]');
  const pause = await page.evaluate(() => {
    const w = document.querySelector('[data-tools-skip-wave]').getBoundingClientRect();
    const m = document.querySelector('[data-tools-skip-map]')?.getBoundingClientRect();
    return { wh: w.height, ww: w.width, mh: m?.height, next: document.querySelector('[data-tools-skip-map]')?.dataset.toolsSkipMap, line: document.querySelector('[data-tools-line]')?.textContent, script: !!document.querySelector('.v3-enc-script'), fits: document.querySelector('.v2-pause-panel').getBoundingClientRect().bottom <= innerHeight, disabled: document.querySelector('[data-tools-skip-wave]').disabled };
  });
  check(pause.wh >= 44 && pause.ww >= 44 && pause.mh >= 44 && pause.next === 'kesh' && !pause.disabled, `Skip wave and Skip map are 44 px keys on the pause menu; Skip map goes to Kesh (${JSON.stringify(pause)})`);
  check(/Test Lab Armory, chapter 1/.test(pause.line) && /nothing is banked/.test(pause.line), `the pause menu says what is played and that nothing is banked: ${pause.line}`);
  await page.screenshot({ path: `${OUT_DIR}/pause-tools.png` });

  // Skip wave: straight to the draft after it; no history, score or loss.
  const w0 = await page.evaluate(() => ({ wave: window.__v3.game().wave, hist: window.__v3.game().history.length, score: window.__v3.game().score }));
  await page.tap('[data-tools-skip-wave]');
  await page.waitForSelector('.v2-draft, .v3-rate', { timeout: 5000 });
  const d = await page.evaluate(() => {
    const g = window.__v3.game();
    return { phase: g.phase, wave: g.wave, hist: g.history.length, score: g.score, title: document.querySelector('.v2-draft-eyebrow')?.textContent, rate: !!document.querySelector('.v3-rate'), log: window.__v3.log().tools, cmds: window.__v3.log().commands.filter((c) => c[1] === 'w').length, paused: document.querySelector('.v2-pause').textContent };
  });
  check(d.phase === 'draft' && d.wave === w0.wave && d.hist === w0.hist && d.score === w0.score && !d.rate, `Skip wave goes straight to the weapon draft; the wave has no record or score, no rating row (${JSON.stringify(d)})`);
  check(/skipped/.test(d.title ?? '') && d.cmds === 1 && JSON.stringify(d.log.skipped) === JSON.stringify([w0.wave]) && d.paused === 'II', `the draft says the wave was skipped, the log has the skip (${d.title})`);
  await page.screenshot({ path: `${OUT_DIR}/draft-after-skip.png` });
  await page.locator('.v2-card-row .v2-card').first().tap();
  await page.waitForFunction(() => window.__v3.game().phase === 'wave' && window.__v3.game().wave === 2, null, { timeout: 8000 });
  check(true, 'a pick starts the next wave');

  // Skip map: the next map starts, the run left as a quit.
  await page.waitForTimeout(500);
  await page.locator('.v2-pause').click();
  await page.waitForSelector('[data-tools-skip-map]');
  await page.tap('[data-tools-skip-map]');
  await page.waitForFunction(() => window.__v3.game()?.map.id === 'kesh' && window.__v3.game().wave === 1, null, { timeout: 8000 });
  const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('straitwatch.v3.playlogs') ?? '[]').map((l) => ({ map: l.map, end: l.end, tools: l.tools })));
  check(logs.some((l) => l.map === 'strait' && l.end === 'quit' && l.tools?.mapSkipped === true), `the skipped map's log is sealed as a quit, marked mapSkipped (${JSON.stringify(logs.map((l) => `${l.map}:${l.end}:${l.tools?.mapSkipped ?? ''}`))})`);
  const after = await page.evaluate(() => localStorage.getItem('straitwatch.v3.progress'));
  check(before === after, 'nothing was banked: the campaign progress is as it was');

  // Off again: the next run is the plain campaign.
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
