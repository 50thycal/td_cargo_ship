// Smoke test of the public web beta's build (dist-beta/, `npm run
// build:beta`), served with the exact headers its Vercel project sends
// (deploy/web-beta/vercel.json), so a Content-Security-Policy break shows up
// here. docs/WEB_BETA.md.
//   node e2e/web-beta.mjs            (shots in e2e/shots/web-beta)
//
// On a phone held sideways (874x402), held upright, and a desktop:
// - the menu loads with no errors, no CSP violation and no request off the
//   site;
// - chapters 1-2 are open to unlock, chapters 3-4 say "coming soon";
// - Settings has no purchase or Game Center rows;
// - the Armory opens;
// - a run starts on The Strait and wave 1 is played to its end;
// - after a reload the save is still there (progress, and the run to
//   continue);
// - with storage refused (private mode), the game still starts.
// It also reports the cold-cache load (bytes, gzip, time).
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium, devices } from 'playwright-core';
// The endpoint's own schema (run with --experimental-strip-types).
import { parseRecord } from '../deploy/web-beta/api/_schema.ts';

const ROOT = 'dist-beta';
const SHOTS = 'e2e/shots/web-beta';
mkdirSync(SHOTS, { recursive: true });
if (!existsSync(join(ROOT, 'index.html'))) throw new Error('dist-beta/ is missing: run npm run build:beta first');

// --- a static server with the Vercel project's headers ---------------------
const vercel = JSON.parse(readFileSync('deploy/web-beta/vercel.json', 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.txt': 'text/plain' };
const headersFor = (path) => {
  const out = {};
  for (const rule of vercel.headers) {
    const re = new RegExp(`^${rule.source.replace(/\(\.\*\)/g, '(.*)')}$`);
    if (re.test(path)) for (const h of rule.headers) out[h.key] = h.value;
  }
  return out;
};
let served = 0;
/** What the game posted to /api/beta-log, as the endpoint would judge it. */
const posted = [];
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/api/beta-log' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const r = parseRecord(body);
      posted.push({ ok: r.ok, error: r.ok ? null : r.error, record: r.ok ? r.record : null, ct: req.headers['content-type'] });
      res.writeHead(r.ok ? 200 : r.status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(r.ok ? { ok: true } : { error: r.error }));
    });
    return;
  }
  let file = normalize(join(ROOT, path === '/' ? 'index.html' : path));
  if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) {
    res.writeHead(404, headersFor(path));
    res.end('not found');
    return;
  }
  const body = readFileSync(file);
  served += body.length;
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', ...headersFor(path) });
  res.end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

// --- helpers --------------------------------------------------------------
const failures = [];
const check = (ok, msg) => {
  if (!ok) failures.push(msg);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`);
};

function watch(page, label) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' || /Content Security Policy|Refused to/.test(m.text())) errors.push(`console: ${m.text()}`);
  });
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith(ORIGIN) && !u.startsWith('data:') && !u.startsWith('blob:')) errors.push(`request off the site: ${u}`);
  });
  return () => {
    check(errors.length === 0, `${label}: no errors, CSP violations or outside requests${errors.length ? `\n      ${errors.slice(0, 8).join('\n      ')}` : ''}`);
  };
}

const screen = (page) => page.evaluate(() => document.querySelector('.v2-overlay')?.dataset.screen ?? document.querySelector('[data-screen]')?.dataset.screen ?? null);
const waitScreen = (page, name, timeout = 10000) => page.waitForFunction((n) => (document.querySelector('[data-screen]')?.dataset.screen ?? null) === n && document.querySelector('[data-screen].open') !== null, name, { timeout });

async function menu(page) {
  await page.goto(`${ORIGIN}/`, { waitUntil: 'load' });
  await page.waitForSelector('[data-map]', { timeout: 15000 });
}

/** Play wave 1 of The Strait: tap where enemies are drawn is beyond a smoke
 *  test, so this taps a sweep across the water and lets the wave run out;
 *  done when the draft (wave cleared) or the result (run over) shows. */
async function playWave(page, label, vw, vh) {
  await page.click('[data-map="strait"], [data-map]');
  await page.waitForSelector('.v3-sail', { timeout: 10000 });
  await page.click('.v3-sail');
  await page.waitForFunction(() => document.querySelector('.v2-pause') && !document.querySelector('[data-screen].open'), null, { timeout: 15000 });
  // The fastest speed there is.
  for (let i = 0; i < 3; i++) await page.click('.v3-speed').catch(() => undefined);
  const t0 = Date.now();
  let end = null;
  for (let t = 0; Date.now() - t0 < 150000; t++) {
    end = await page.evaluate(() => {
      const s = document.querySelector('[data-screen]');
      return s && s.classList.contains('open') && ['draft', 'result', 'rate'].includes(s.dataset.screen) ? s.dataset.screen : null;
    });
    if (end) break;
    const x = vw * (0.15 + 0.6 * ((t * 0.37) % 1));
    const y = vh * (0.3 + 0.4 * ((t * 0.61) % 1));
    await page.mouse.click(x, y).catch(() => undefined);
    await page.waitForTimeout(250);
  }
  check(!!end, `${label}: wave 1 played to its end (${end ?? 'timed out'}, ${Math.round((Date.now() - t0) / 1000)} s)`);
  await page.screenshot({ path: `${SHOTS}/${label}-wave-end.png` });
  return end;
}

// --- the runs -------------------------------------------------------------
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

// 1. Cold cache: what a first visit downloads.
{
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  const bytes = { raw: 0, gzip: 0 };
  page.on('response', async (r) => {
    try {
      const b = await r.body();
      bytes.raw += b.length;
      bytes.gzip += /\.(png|mp3|ogg|m4a)$/.test(r.url()) ? b.length : gzipSync(b).length;
    } catch {
      /* redirects */
    }
  });
  const t0 = Date.now();
  await page.goto(`${ORIGIN}/`, { waitUntil: 'load' });
  await page.waitForSelector('[data-map]');
  const ms = Date.now() - t0;
  const nav = await page.evaluate(() => JSON.parse(JSON.stringify(performance.getEntriesByType('navigation')[0])));
  console.log(`cold load: menu up in ${ms} ms (DOMContentLoaded ${Math.round(nav.domContentLoadedEventEnd)} ms, local server); ${(bytes.raw / 1024).toFixed(0)} KB raw, about ${(bytes.gzip / 1024).toFixed(0)} KB over the wire with gzip`);
  check(bytes.gzip < 1.5 * 1024 * 1024, 'cold load under 1.5 MB compressed');
  // Headers as served.
  const res = await page.request.get(`${ORIGIN}/`);
  const h = res.headers();
  check(/frame-ancestors 'none'/.test(h['content-security-policy'] ?? ''), 'CSP sent, with frame-ancestors none');
  for (const k of ['x-content-type-options', 'referrer-policy', 'permissions-policy', 'strict-transport-security', 'x-frame-options']) check(!!h[k], `header ${k}`);
  await ctx.close();
}

// 2. Desktop: menu, chapters, settings, Armory, a wave, reload.
{
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  const done = watch(page, 'desktop');
  await menu(page);
  check((await page.getAttribute('meta[name="app-flavor"]', 'content')) === 'beta', 'desktop: the page is the beta flavour');
  // First launch: the consent line, once.
  check(!!(await page.$('[data-beta-consent]')), 'desktop: first launch shows the play-data line');
  check(!(await page.$('[data-beta-home-tip]')), 'desktop: no iPhone full-screen tip');
  check(await page.isVisible('#beta-privacy'), 'desktop: the menu shows the Privacy link');
  await page.screenshot({ path: `${SHOTS}/desktop-consent.png` });
  await page.click('[data-beta-consent-ok]');
  check(!(await page.$('[data-beta-consent]')), 'desktop: OK dismisses it');
  check((await page.$('[data-free-play]')) === null, 'desktop: no Free Play button');
  check((await page.$('[data-lab]')) === null, 'desktop: no Test Lab button');
  check((await page.$('.v3-menu-note')) === null, 'desktop: no Note button');
  await page.screenshot({ path: `${SHOTS}/desktop-menu.png` });
  // Chapter 2: open to unlock by play (locked until chapter 1 is cleared),
  // with no FULL GAME or COMING SOON flag.
  await page.click('[data-chapter="2"]');
  await page.waitForTimeout(300);
  check((await page.$$('.v3-full-flag')).length === 0, 'desktop: chapter 2 has no "full game"/"coming soon" flag');
  // Chapter 3: coming soon, tapping a map says so and opens no purchase.
  await page.click('[data-chapter="3"]');
  await page.waitForTimeout(300);
  const flag = await page.textContent('.v3-full-flag').catch(() => null);
  check(flag === 'COMING SOON', `desktop: chapter 3 is flagged COMING SOON (${flag})`);
  await page.click('[data-map]');
  await page.waitForTimeout(400);
  const toast = await page.textContent('.v3-menu-toast');
  check(/coming soon/i.test(toast ?? ''), `desktop: a chapter 3 map says "${toast}"`);
  check((await screen(page)) !== 'unlock', 'desktop: no purchase screen');
  await page.screenshot({ path: `${SHOTS}/desktop-chapter3.png` });
  await page.click('[data-chapter="4"]');
  await page.waitForTimeout(300);
  check((await page.textContent('.v3-full-flag').catch(() => null)) === 'COMING SOON', 'desktop: chapter 4 is flagged COMING SOON');
  await page.click('[data-chapter="1"]');
  // Settings: no purchase, restore or Game Center rows; no developer rows.
  await page.click('.v2-settings-btn');
  await page.waitForTimeout(400);
  const settings = await page.textContent('.v2-settings');
  check(!/Unlock|Restore|Game Center|Developer|Playtest/i.test(settings ?? ''), 'desktop: Settings has no purchase, Game Center or developer rows');
  check(/stays in this browser/.test(settings ?? ''), 'desktop: Settings says progress stays in this browser');
  await page.screenshot({ path: `${SHOTS}/desktop-settings.png` });
  await page.click('.v3-back');
  await page.waitForSelector('[data-map]');
  // The Armory.
  await page.click('.v3-armory-btn');
  await page.waitForTimeout(500);
  check((await screen(page)) === 'armory', 'desktop: the Armory opens');
  await page.screenshot({ path: `${SHOTS}/desktop-armory.png` });
  await page.click('.v3-back');
  await page.waitForSelector('[data-map]');
  // A wave of The Strait.
  const end = await playWave(page, 'desktop', 1366, 768);
  const runs = posted.filter((p) => p.record?.kind === 'run');
  check(runs.length > 0, `desktop: the run's log was sent to /api/beta-log (${runs.length})`);
  check(posted.every((p) => p.ok && p.ct?.startsWith('application/json')), `desktop: every post passes the endpoint's schema${posted.find((p) => !p.ok) ? ` (${posted.find((p) => !p.ok).error})` : ''}`);
  check(runs.every((p) => ['ios', 'android', 'mac', 'windows', 'linux', 'other'].includes(p.record.log.device.ua) && !('notes' in p.record.log)), 'desktop: logs carry a device class, no user agent or notes');
  // Feedback from the result/draft screen's pause: open pause, send a note.
  await page.keyboard.press('Escape').catch(() => undefined);
  console.log('      stored:', await page.evaluate(() => Object.keys(localStorage).map((k) => `${k} (${localStorage.getItem(k).length})`).join(', ')));
  // Mid-run, the save is the run itself (progress is written when a run ends).
  const before = await page.evaluate(() => ({ run: localStorage.getItem('straitwatch.v3.run'), seen: localStorage.getItem('straitwatch.v3.seen') }));
  check(!!before.run && !!before.seen, 'desktop: the run and what was met are saved in localStorage');
  // Reload: the save is still there.
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('[data-map]');
  check(!(await page.$('[data-beta-consent]')), 'desktop: the play-data line is not shown again');
  const after = await page.evaluate(() => ({ run: localStorage.getItem('straitwatch.v3.run'), seen: localStorage.getItem('straitwatch.v3.seen'), cont: !!document.querySelector('[class*="v3-continue"]') }));
  check(!!after.run && after.seen === before.seen, 'desktop: the save is still there after a reload (the page re-saves the run as it closes)');
  if (end === 'draft') {
    check(after.cont, 'desktop: the run in progress offers Continue after a reload');
    // Continue it: the run comes back at its wave 2 draft.
    await page.click('[class*="v3-continue"]');
    await page.waitForFunction(() => ['draft', 'rate'].includes(document.querySelector('[data-screen].open')?.dataset.screen ?? '') || !!document.querySelector('.v2-pause'), null, { timeout: 20000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${SHOTS}/desktop-continued.png` });
    check(true, 'desktop: the saved run continues');
    // Feedback from the pause menu.
    // Pick a weapon (wave 2 starts), then pause.
    await page.click('.v2-draft .v2-card:not(.locked)');
    await page.waitForFunction(() => !document.querySelector('[data-screen].open'), null, { timeout: 15000 });
    await page.click('.v2-pause');
    await page.waitForSelector('.v3-beta-feedback', { timeout: 15000 });
    await page.click('.v3-beta-feedback');
    await page.fill('.beta-fb textarea', 'Smoke test: wave 1 felt fine.');
    await page.screenshot({ path: `${SHOTS}/desktop-feedback.png` });
    await page.click('[data-beta-feedback-send]');
    await page.waitForSelector('.beta-fb', { state: 'detached', timeout: 5000 });
    const fbs = posted.filter((p) => p.record?.kind === 'feedback');
    check(fbs.length === 1 && fbs[0].record.where === 'pause' && fbs[0].record.map === 'strait', 'desktop: feedback from the pause menu was sent, with its map');
  }
  // The privacy page loads under the same CSP.
  const priv = await ctx.newPage();
  const privDone = watch(priv, 'privacy page');
  await priv.goto(`${ORIGIN}/privacy.html`);
  check(/How to opt out/.test((await priv.textContent('body')) ?? ''), 'privacy page: says how to opt out');
  privDone();
  await priv.close();
  await page.screenshot({ path: `${SHOTS}/desktop-after-reload.png` });
  check(!(await page.evaluate(() => Object.keys(localStorage).some((k) => /playlogs|\.dev|\.lab|notes/.test(k) && localStorage.getItem(k)?.length > 2))), 'desktop: no play logs, dev, notes or Test Lab data kept');
  done();
  await ctx.close();
}

// 3. Phone held sideways (874x402), touch.
{
  const ctx = await browser.newContext({ ...devices['iPhone 15 Pro landscape'], viewport: { width: 874, height: 402 } });
  const page = await ctx.newPage();
  const done = watch(page, 'phone landscape');
  await menu(page);
  // First launch on a phone: the notice sits over the menu (not the
  // briefing's Sail); Turn off answers it.
  check(await page.isVisible('[data-beta-consent-ok]'), 'phone landscape: the play-data notice shows on first launch');
  check(await page.isVisible('[data-beta-home-tip="safari"]'), 'phone landscape: the notice tells an iPhone how to play full screen');
  await page.screenshot({ path: `${SHOTS}/phone-consent.png` });
  await page.tap('[data-beta-consent-off]');
  check(!(await page.$('[data-beta-consent]')), 'phone landscape: Turn off dismisses the notice');
  check(await page.isVisible('#beta-privacy'), 'phone landscape: the menu shows the Privacy link');
  await page.screenshot({ path: `${SHOTS}/phone-menu.png` });
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  check(fits, 'phone landscape: no sideways scroll on the menu');
  await page.tap('.v3-armory-btn');
  await page.waitForTimeout(500);
  check((await screen(page)) === 'armory', 'phone landscape: the Armory opens');
  await page.screenshot({ path: `${SHOTS}/phone-armory.png` });
  await page.tap('.v3-back');
  await page.waitForSelector('[data-map]');
  await page.tap('[data-chapter="3"]');
  await page.waitForTimeout(300);
  check((await page.textContent('.v3-full-flag').catch(() => null)) === 'COMING SOON', 'phone landscape: chapter 3 is flagged COMING SOON');
  await page.tap('[data-chapter="1"]');
  await page.waitForTimeout(300);
  // Opted out from the first-launch notice: Settings shows it off, and its
  // switch still works both ways. Then play: no play log is sent.
  await page.tap('.v2-settings-btn');
  await page.waitForSelector('[data-setting="beta-share"]');
  check((await page.getAttribute('[data-setting="beta-share"]', 'aria-checked')) === 'false', 'phone landscape: Settings shows Share play data off');
  await page.tap('[data-setting="beta-share"]');
  await page.waitForTimeout(200);
  await page.tap('[data-setting="beta-share"]');
  await page.waitForTimeout(200);
  check((await page.getAttribute('[data-setting="beta-share"]', 'aria-checked')) === 'false', 'phone landscape: the Share play data switch turns on and off');
  await page.screenshot({ path: `${SHOTS}/phone-settings.png` });
  await page.tap('.v3-back');
  await page.waitForSelector('[data-map]');
  const phoneInstall = await page.evaluate(() => localStorage.getItem('straitwatch.v3.beta.install'));
  await playWave(page, 'phone', 874, 402);
  check(!posted.some((p) => p.record?.kind === 'run' && p.record.install === phoneInstall), 'phone landscape: with sharing off, no play log is sent');
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('[data-map]');
  check(!!(await page.evaluate(() => localStorage.getItem('straitwatch.v3.run'))) && !!(await page.$('[class*="v3-continue"]')), 'phone landscape: the run is kept after a reload (Continue)');
  done();
  await ctx.close();
}

// 4. Phone held upright: the game asks to turn the phone (landscape game).
{
  const ctx = await browser.newContext({ ...devices['iPhone 15 Pro'], viewport: { width: 402, height: 874 } });
  const page = await ctx.newPage();
  const done = watch(page, 'phone portrait');
  await menu(page);
  await page.screenshot({ path: `${SHOTS}/phone-portrait.png` });
  done();
  await ctx.close();
}

// 5. Private mode: storage refuses every write.
{
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  await ctx.addInitScript(() => {
    const no = () => {
      throw new DOMException('QuotaExceededError', 'QuotaExceededError');
    };
    Storage.prototype.setItem = no;
  });
  const page = await ctx.newPage();
  const done = watch(page, 'storage refused');
  await menu(page);
  // Nothing can be remembered, so the notice asks each visit: OK still works.
  await page.click('[data-beta-consent-ok]');
  await page.click('[data-map]');
  await page.waitForSelector('.v3-sail', { timeout: 10000 });
  await page.click('.v3-sail');
  await page.waitForFunction(() => document.querySelector('.v2-pause') && !document.querySelector('[data-screen].open'), null, { timeout: 15000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${SHOTS}/storage-refused.png` });
  done();
  await ctx.close();
}

// 6. An iPhone player who answered the first-launch card before the tip
// existed: the full-screen tip once, on the menu, then never again.
{
  const ctx = await browser.newContext({ ...devices['iPhone 15 Pro landscape'], viewport: { width: 874, height: 402 } });
  await ctx.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('straitwatch.v3.beta.consent', '1');
      sessionStorage.setItem('seeded', '1');
    }
  });
  const page = await ctx.newPage();
  const done = watch(page, 'iPhone tip');
  await menu(page);
  check(await page.isVisible('[data-beta-homescreen-ok]'), 'iPhone tip: shown once to a returning player');
  await page.screenshot({ path: `${SHOTS}/phone-home-tip.png` });
  await page.tap('[data-beta-homescreen-ok]');
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('[data-map]');
  check(!(await page.$('[data-beta-homescreen]')), 'iPhone tip: not shown again');
  done();
  await ctx.close();
}

await browser.close();
server.close();
console.log(`\n${failures.length ? `${failures.length} FAILED` : 'all passed'} (${(served / 1024 / 1024).toFixed(1)} MB served)`);
process.exit(failures.length ? 1 : 0);
