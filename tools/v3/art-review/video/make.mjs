// The art review promo video: 9:16 (1080x1920), H.264, about 75 s.
// It records the real review page (tools/v3/art-review/<round>/index.html) inside a phone frame with scripted
// touches (real pointer drags, so the cards fly as they do under a thumb), with captions and title cards on
// the stage page (stage.html) around it.
//
//   node tools/v3/art-review/video/make.mjs [round dir] [out dir]
//   default: tools/v3/art-review/round1 -> tools/v3/art-review/video/out/
//
// Writes art-review.mp4, art-review-poster.png and art-review.timeline.json (the captions, and the pace
// measured from this recording: the stats in the captions come from it, nothing is typed in by hand).
//
// Smooth by construction, like video/make-clips.mjs's frames mode: Chromium's headless shell runs with
// begin-frame control, so it draws a frame only when asked, each exactly 1/60 s apart, and nothing is dropped
// however slow the machine is. The page's setTimeout is moved onto that frame clock too (an init script), so
// the card's fly-off timer and the CSS transitions agree. The page's database is a stand-in held in memory:
// marks "save" as they do on claude.ai, and the end of the video shows exactly what was saved.
//
// Needs: node, ffmpeg (libx264), Playwright's chromium headless shell (/opt/pw-browsers or PLAYWRIGHT_BROWSERS_PATH).

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { extname } from 'node:path';

// The repo's playwright-core (npm ci); falls back to a global Playwright (as in Claude's cloud sessions).
const PW = await import('playwright-core').catch(() => import(createRequire(import.meta.url).resolve('playwright', { paths: [process.env.NODE_PATH, '/opt/node-tools/node_modules'].filter(Boolean) })));
const chromium = PW.chromium ?? PW.default.chromium;

const HERE = dirname(fileURLToPath(import.meta.url));
const ROUND = resolve(process.argv[2] ?? join(HERE, '..', 'round1'));
const OUT = resolve(process.argv[3] ?? join(HERE, 'out'));
const WORK = join(OUT, 'work');
const FPS = 60;
const IF = { x: 60, y: 430, s: 2 }; // where the iframe sits on the stage, and its scale (see stage.html)
const MANIFEST = JSON.parse(readFileSync(join(ROUND, 'manifest.json'), 'utf8'));
const N = MANIFEST.length;

function headlessShell() {
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '/opt/pw-browsers';
  for (const d of readdirSync(root)) {
    const exe = `${root}/${d}/chrome-headless-shell-linux64/chrome-headless-shell`;
    if (d.startsWith('chromium_headless_shell-') && existsSync(exe)) return exe;
  }
  throw new Error(`needs Playwright's chromium headless shell in ${root}`);
}

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status) throw new Error('ffmpeg failed');
}

// Runs in every frame before the page's own scripts.
const INIT = () => {
  // setTimeout on the frame clock: a timer fires on the first frame at or after its due time.
  const q = new Map();
  let seq = 1;
  const now = () => document.timeline.currentTime ?? 0;
  const tick = (t) => {
    for (const [k, v] of [...q]) {
      if (t >= v.at) {
        q.delete(k);
        try { typeof v.fn === 'function' ? v.fn(...v.args) : null; } catch (e) { console.error(e); }
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.setTimeout = (fn, ms = 0, ...args) => { const k = seq++; q.set(k, { fn, args, at: now() + Math.max(1, ms) }); return k; };
  window.clearTimeout = (k) => q.delete(k);
  // The page's database, held in memory (the real page gets it from claude.ai).
  const store = {};
  window.__store = store;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const db = {
    doc: (path) => ({
      set: async (v) => { await wait(260); store[path] = v; },
      delete: async () => { await wait(200); delete store[path]; },
    }),
    collection: () => ({ get: async () => ({ docs: [] }) }),
  };
  // The asset store (sketches and reference photos are uploaded there on claude.ai).
  let up = 0;
  const assets = { upload: async (blob) => { await wait(300); up++; return { id: 'asset' + up, url: URL.createObjectURL(blob) }; } };
  window.claude = { use: async (cap) => (cap === 'db' ? db : cap === 'assets' ? assets : null) };
};

async function main() {
  rmSync(WORK, { recursive: true, force: true });
  mkdirSync(join(WORK, 'f'), { recursive: true });

  const browser = await chromium.launch({
    executablePath: headlessShell(),
    args: ['--no-sandbox', '--enable-begin-frame-control', '--run-all-compositor-stages-before-draw', '--disable-new-content-rendering-timeout', '--disable-threaded-animation', '--disable-threaded-scrolling', '--disable-checker-imaging', '--disable-image-animation-resync'],
  });
  const ctx = await browser.newContext({ viewport: { width: 1080, height: 1920 } });
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // ---- the frame pump: one frame per call, exactly 1/60 s apart; changed frames go to disk as they come
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('HeadlessExperimental.enable');
  await cdp.send('Performance.enable');
  const ticks0 = (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'Timestamp').value * 1000;
  let nframes = 0;
  let pumping = true;
  let rec = false; // frames count toward the video only between start() and stop()
  const tl = []; // [{ file, n }]: each written frame and how many frames it is held for
  let shots = 0;
  let last = null;
  const pump = (async () => {
    while (pumping) {
      try {
        const r = await cdp.send('HeadlessExperimental.beginFrame', { frameTimeTicks: ticks0 + nframes * (1000 / FPS), interval: 1000 / FPS, screenshot: { format: 'jpeg', quality: 92 } });
        nframes++;
        if (r.screenshotData) last = r.screenshotData;
        if (!rec || !last) continue;
        if (r.screenshotData || !tl.length) {
          const file = join(WORK, 'f', `${String(shots++).padStart(6, '0')}.jpg`);
          writeFileSync(file, Buffer.from(last, 'base64'));
          tl.push({ file, n: 1 });
        } else tl.at(-1).n++;
      } catch {
        await new Promise((r) => setTimeout(r, 15));
      }
    }
  })();

  // ---- the director's clock is the frame counter
  let f0 = 0;
  const t = () => (nframes - f0) / FPS;
  const wait = async (sec) => {
    const target = nframes + Math.round(sec * FPS);
    while (nframes < target) await new Promise((r) => setTimeout(r, 3));
  };
  const timeline = { cues: [], pace: {} };
  const cue = async (c) => {
    timeline.cues.push({ at: +t().toFixed(2), ...c });
    await page.evaluate((c) => stage.cue(c), c);
  };
  const full = (html) => page.evaluate((h) => stage.full(h), html);

  // Served over http (one origin, as on claude.ai): over file:// the sketch pad's canvas would be tainted and not save.
  const TYPES = { '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
  const server = createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const [base, rest] = u.startsWith('/round/') ? [ROUND, u.slice(7)] : [HERE, u.slice(1)];
    const file = resolve(base, rest);
    if (!file.startsWith(base) || !existsSync(file)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const ORIGIN = `http://127.0.0.1:${server.address().port}`;
  await page.goto(`${ORIGIN}/stage.html`);
  await page.evaluate((src) => stage.load(src), `${ORIGIN}/round/index.html`);
  await page.waitForFunction(() => document.getElementById('app').contentDocument?.querySelector('.card'), null, { timeout: 30000 }).catch(() => {});
  const fr = page.frames().find((x) => x !== page.mainFrame());
  if (!fr) throw new Error('the review page did not load');
  await fr.waitForSelector('.card');
  await page.evaluate(() => document.fonts.ready);
  await fr.evaluate(() => document.fonts.ready);
  await fr.waitForFunction(() => document.getElementById('save').textContent !== 'Connecting…');
  const fonts = await page.evaluate(async () => (await document.fonts.load('700 40px "Chakra Petch"')).length > 0);
  if (!fonts) console.warn('warning: Chakra Petch did not load (no network?); captions fall back to a system font');

  // ---- touch helpers (stage pixels; the finger dot follows the real pointer)
  let fx = 540, fy = 1500;
  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
  const box = async (sel, nth = 0) => {
    const r = await fr.evaluate(([s, i]) => {
      const e = document.querySelectorAll(s)[i];
      if (!e) return null;
      const b = e.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height };
    }, [sel, nth]);
    if (!r) throw new Error(`no ${sel} [${nth}] on the page`);
    return { x: IF.x + r.x * IF.s, y: IF.y + r.y * IF.s, w: r.w * IF.s, h: r.h * IF.s, cx: IF.x + (r.x + r.w / 2) * IF.s, cy: IF.y + (r.y + r.h / 2) * IF.s };
  };
  const finger = (x, y, state) => page.evaluate(([x, y, s]) => stage.finger(x, y, s), [x, y, state]);
  async function moveTo(x, y, sec = 0.45, state = 'on', pressed = false, curve = ease) {
    const x0 = fx, y0 = fy, n = Math.max(1, Math.round(sec * FPS));
    for (let i = 1; i <= n; i++) {
      const k = curve(i / n);
      fx = x0 + (x - x0) * k; fy = y0 + (y - y0) * k;
      if (pressed) await page.mouse.move(fx, fy);
      await finger(fx, fy, state);
      await wait(1 / FPS);
    }
  }
  async function tap(sel, nth = 0, sec = 0.45) {
    const b = await box(sel, nth);
    await moveTo(b.cx, b.cy, sec);
    await page.mouse.move(b.cx, b.cy);
    await finger(b.cx, b.cy, 'down');
    await page.mouse.down();
    await wait(0.1);
    await page.mouse.up();
    await finger(b.cx, b.cy, 'on');
    await wait(0.12);
  }
  async function tapText(sel, text, sec) {
    const i = await fr.evaluate(([s, tx]) => [...document.querySelectorAll(s)].findIndex((e) => e.textContent.trim() === tx), [sel, text]);
    if (i < 0) throw new Error(`no ${sel} "${text}"`);
    await tap(sel, i, sec);
  }
  const TOP = '.card:not(.under):not(.under2)';
  const current = () => fr.evaluate((s) => document.querySelector(s + ' h2')?.textContent, TOP);
  // A thumb swipe: press on the card, drag sideways (a slight arc), let go. Right = looks good; left opens "needs work".
  async function swipe(dir, { reach = 230, sec = 0.42, approach = 0.35 } = {}) {
    const b = await box(TOP);
    const sx = b.cx - dir * 70, sy = b.y + b.h * 0.42;
    await moveTo(sx, sy, approach);
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await finger(sx, sy, 'down');
    await wait(0.06);
    const ex = sx + dir * reach * IF.s;
    const n = Math.round(sec * FPS);
    for (let i = 1; i <= n; i++) {
      const k = (i / n) ** 1.6; // speeds up as it goes, like a flick
      fx = sx + (ex - sx) * k; fy = sy + 40 * Math.sin(Math.PI * k * 0.5);
      await page.mouse.move(fx, fy);
      await finger(fx, fy, 'down');
      await wait(1 / FPS);
    }
    await page.mouse.up();
    await finger(fx, fy, 'on');
  }
  async function type(text, cps = 16) {
    for (const ch of text) {
      await page.keyboard.type(ch);
      await wait(1 / cps);
    }
  }
  const decisions = []; // { name, verdict, shownAt, at }
  let shownAt = 0;
  const decided = async (verdict) => {
    decisions.push({ name: await current(), verdict, shownAt: +shownAt.toFixed(2), at: +t().toFixed(2) });
  };
  const nextShown = async () => { await wait(0.4); shownAt = t(); };

  // ============================================================= the script
  await full(`<div class="brand in">Straitwatch · Art Review</div>`);
  await wait(0.6);
  rec = true;
  f0 = nframes;

  // 1. Hook
  await full(`<div class="brand in">Straitwatch · V1 launch</div>
    <div class="big in" style="animation-delay:.15s">Every asset<br>in the game.</div>
    <div class="mid in" style="animation-delay:.9s;color:var(--cyan)">Reviewed in minutes.</div>`);
  await wait(3.4);

  // 2. The problem
  const imgs = MANIFEST.slice(0, 9).map((a, i) => `<img src="${ORIGIN}/round/${a.context}" style="animation-delay:${(0.5 + i * 0.12).toFixed(2)}s">`).join('');
  await full(`<div class="num in">${DRAW_FNS}</div>
    <div class="mid in" style="animation-delay:.2s">things drawn in code</div>
    <div class="lede in" style="animation-delay:.35s">Ships, enemies, shots, pickups, effects.</div>
    <div class="grid">${imgs}</div>
    <div class="lede in" style="animation-delay:2.2s">Checking them by playing is slow,<br>and <b style="color:var(--fix)">easy to miss one.</b></div>`);
  await wait(5.4);

  // 3. The card
  await cue({ kick: 'The fix', head: 'One card per asset', sub: 'drawn by the game itself' });
  await full(null);
  shownAt = t();
  await wait(2.6);
  await cue({ kick: 'Close-up ↔ In play', head: 'See it in a real frame', sub: 'circled where it shows up in the game' });
  await wait(0.5);
  await tapText(`${TOP} .views button`, 'In play');
  await wait(2.2);
  await tapText(`${TOP} .views button`, 'Close-up', 0.35);
  await wait(0.5);

  // 4. Swipe right
  await cue({ kick: 'Looks good?', head: 'Swipe right', sub: 'the card stamps GOOD and flies' });
  await wait(0.7);
  await decided('good'); await swipe(1); await nextShown();
  await wait(0.9);
  await decided('good'); await swipe(1, { sec: 0.36 }); await nextShown();
  await wait(0.8);
  await decided('good'); await swipe(1, { sec: 0.36 }); await nextShown();

  // 5. Swipe left: needs work
  await cue({ kick: 'Needs work?', head: 'Swipe left', sub: 'tap what’s wrong, say what you’d change' });
  await wait(1.2);
  const fixName = await current();
  await swipe(-1, { reach: 150, sec: 0.4 });
  await wait(0.6);
  await tapText('#chips .chip', 'Hard to see', 0.4);
  await wait(0.25);
  await tapText('#chips .chip', 'Too small', 0.35);
  await wait(0.3);
  await tap('#note', 0, 0.35);
  await type('make the rotor easier to see');
  await wait(0.5);
  // (sketch + reference photo go here once the page has them: see FEATURES below)
  if (await fr.$('#sketchBtn')) {
    // Sketch over the asset: a ring round the rotor and an arrow at it.
    await cue({ kick: 'Show, don’t tell', head: 'Sketch on it', sub: 'draw right over the asset' });
    await wait(0.5);
    await tap('#sketchBtn', 0, 0.4);
    await wait(0.9);
    const c = await box('#cv');
    const P = (u, v) => [c.x + u * c.w, c.y + v * c.h];
    const stroke = async (pts, sec) => {
      const [x0, y0] = pts[0];
      await moveTo(x0, y0, 0.3);
      await page.mouse.move(x0, y0); await page.mouse.down(); await finger(x0, y0, 'down');
      const n = Math.round(sec * FPS);
      for (let i = 1; i <= n; i++) {
        const k = (i / n) * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(k)), r = k - j;
        fx = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * r; fy = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * r;
        await page.mouse.move(fx, fy); await finger(fx, fy, 'down'); await wait(1 / FPS);
      }
      await page.mouse.up(); await finger(fx, fy, 'on');
    };
    const ring = []; for (let i = 0; i <= 40; i++) { const a = -2.2 + (i / 40) * Math.PI * 2.1; ring.push(P(0.5 + 0.2 * Math.cos(a), 0.5 + 0.2 * Math.sin(a))); }
    await stroke(ring, 1.1);
    await tapText('#tools .tool', 'Thick', 0.3);
    await stroke([P(0.86, 0.12), P(0.7, 0.3)], 0.35);
    await stroke([P(0.7, 0.21), P(0.7, 0.3), P(0.79, 0.3)], 0.35);
    await wait(0.6);
    await tapText('#tools .tool', 'Done', 0.4);
    await wait(0.8);
    // A reference photo for the style wanted.
    await cue({ kick: 'The look you want', head: 'Add a reference', sub: 'a photo of the style, right on the mark' });
    await wait(0.6);
    const lbl = await box('label[for=refIn]');
    await moveTo(lbl.cx, lbl.cy, 0.4);
    await finger(lbl.cx, lbl.cy, 'down');
    const chooser = page.waitForEvent('filechooser');
    await page.mouse.click(lbl.cx, lbl.cy);
    await finger(lbl.cx, lbl.cy, 'on');
    await (await chooser).setFiles(join(HERE, 'refs', 'rotor-ref.jpg'));
    await wait(1.6);
  }
  decisions.push({ name: fixName, verdict: 'fix', shownAt: +shownAt.toFixed(2), at: +t().toFixed(2) });
  await tap('#saveBtn', 0, 0.4);
  await nextShown();
  await wait(0.6);

  // 6. Undo
  await cue({ kick: 'Second thoughts?', head: 'Undo', sub: 'back a card: everything you added is still there' });
  await wait(0.8);
  await tap('#undo', 0, 0.45);
  await wait(1.0);
  await swipe(-1, { reach: 150, sec: 0.36, approach: 0.3 });
  await wait(1.3);
  await tap('#saveBtn', 0, 0.4);
  decisions.at(-1).at = +t().toFixed(2);
  await nextShown();

  // 7. The rest at full speed
  await cue({ kick: '02 · Fun', head: 'Swipe, stamp, next', sub: 'a progress bar, not a checklist' });
  const fastFrom = decisions.length;
  while ((await fr.evaluate((s) => !!document.querySelector(s), TOP))) {
    const name = await current();
    await wait(0.75);
    if (/Stealth/.test(name)) {
      shownAt = t();
      decisions.push({ name, verdict: 'fix', shownAt: +shownAt.toFixed(2), at: 0 });
      await swipe(-1, { reach: 150, sec: 0.34, approach: 0.25 });
      await wait(0.45);
      await tapText('#chips .chip', 'Hard to see', 0.3);
      await wait(0.15);
      decisions.at(-1).at = +t().toFixed(2);
      await tap('#saveBtn', 0, 0.3);
    } else {
      decisions.push({ name, verdict: 'good', shownAt: +shownAt.toFixed(2), at: +t().toFixed(2) });
      await swipe(1, { sec: 0.32, approach: 0.25 });
    }
    await nextShown();
  }
  await moveTo(fx + 60, fy + 200, 0.3, 'off');

  // 8. The tally, with the pace measured from this recording
  const first = decisions[0].shownAt, lastAt = decisions.at(-1).at;
  const fast = decisions.slice(fastFrom);
  const per = fast.map((d, i) => d.at - (i ? fast[i - 1].at : decisions[fastFrom - 1].at));
  const avg = per.reduce((a, b) => a + b, 0) / per.length;
  timeline.pace = { assets: N, roundSeconds: +(lastAt - first).toFixed(1), fastCards: fast.length, fastSecondsPerCard: +avg.toFixed(2), decisions };
  await wait(0.3);
  await cue({ kick: '01 · Saves time', head: `${N} assets in ${Math.round(lastAt - first)} s`, sub: `typed note included · <b>${avg.toFixed(1)} s</b> a card at full speed` });
  await wait(3.6);

  // 9. Every asset seen
  await cue({ kick: '03 · Confidence', head: `${N} / ${N} marked`, sub: 'every asset seen, nothing skipped' });
  await wait(0.4);
  await tap('#listbtn', 0, 0.45);
  await moveTo(fx + 120, fy + 160, 0.3, 'off');
  await fr.evaluate(() => document.getElementById('aside').scrollIntoView({ behavior: 'smooth', block: 'end' }));
  await wait(3.8);

  // 10. The loop: what was saved, read back
  const store = await fr.evaluate(() => window.__store);
  const rows = MANIFEST.map((a) => [a, store['art/' + a.id]]).filter(([, v]) => v);
  if (rows.length !== N) throw new Error(`only ${rows.length} of ${N} marks were saved`);
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const fixes = rows.filter(([, v]) => v.verdict === 'fix');
  const term = [
    `<span class="m">$ read art/* · round ${store['art/' + MANIFEST[0].id].round}</span>`,
    `<span class="g">${rows.length - fixes.length} good</span> · <span class="f">${fixes.length} need work</span>`,
    ...fixes.map(([a, v]) => `<span class="k">${esc(a.id)}</span> <span class="f">fix</span> ${esc(v.tags.join(', '))}${v.note ? ` · “${esc(v.note)}”` : ''}${v.sketch ? ' · <span class="k">+sketch</span>' : ''}${v.refs?.length ? ` · <span class="k">+${v.refs.length} photo</span>` : ''}`),
  ].join('<br>');
  await cue(null);
  await full(`<div class="brand in">The loop</div>
    <div class="steps">
      <div class="step" style="animation-delay:.2s"><i>1</i><div><b>You swipe</b><span>each mark saves as you go</span></div></div>
      <div class="step" style="animation-delay:1.1s"><i>2</i><div><b>Claude reads them back</b><span>verdict, tags, note, sketch, photos</span></div></div>
    </div>
    <div class="term" style="animation-delay:1.8s">${term}</div>
    <div class="steps">
      <div class="step" style="animation-delay:3.0s"><i>3</i><div><b>The fixes get built</b><span>then the next round of cards</span></div></div>
    </div>`);
  await wait(6.2);

  // 11. End card
  await full(`<div class="brand in">Straitwatch · Art Review</div>
    <div class="big in" style="animation-delay:.15s">Eyes on<br>every asset.</div>
    <div class="pill in" style="animation-delay:.6s"><div style="color:var(--good)">${rows.length - fixes.length}<small>look good</small></div><div style="color:var(--fix)">${fixes.length}<small>need work</small></div><div style="color:var(--cyan)">${N}/${N}<small>reviewed</small></div></div>
    <div class="lede in" style="animation-delay:1s;margin-top:40px">Fast. Fun. Nothing missed.</div>`);
  await wait(3.6);
  rec = false;
  const total = t();
  pumping = false;
  await pump;
  await browser.close();
  server.close();
  if (errors.length) console.warn('page errors:', errors.join(' | '));

  // ---- encode: the held frames on an exact 60 fps timeline, H.264, a silent audio track (some uploaders want one)
  const list = tl.map((x) => `file '${x.file}'\nduration ${(x.n / FPS).toFixed(6)}`).join('\n') + `\nfile '${tl.at(-1).file}'\n`;
  writeFileSync(join(WORK, 'list.txt'), list);
  const mp4 = join(OUT, 'art-review.mp4');
  ffmpeg(['-f', 'concat', '-safe', '0', '-i', join(WORK, 'list.txt'), '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo',
    '-vf', `fps=${FPS},format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-profile:v', 'high', '-c:a', 'aac', '-b:a', '64k', '-shortest', '-movflags', '+faststart', '-t', total.toFixed(3), mp4]);
  const posterAt = timeline.cues.find((c) => /In play/.test(c.kick ?? ''))?.at ?? 12;
  ffmpeg(['-ss', String(posterAt + 2.2), '-i', mp4, '-frames:v', '1', join(OUT, 'art-review-poster.png')]);
  timeline.seconds = +total.toFixed(2);
  timeline.frames = tl.reduce((a, x) => a + x.n, 0);
  writeFileSync(join(OUT, 'art-review.timeline.json'), JSON.stringify(timeline, null, 2));
  if (!process.env.KEEP_FRAMES) rmSync(WORK, { recursive: true, force: true });
  console.log(`wrote ${mp4}: ${total.toFixed(1)} s, ${timeline.frames} frames; round ${timeline.pace.roundSeconds} s, ${timeline.pace.fastSecondsPerCard} s a card at full speed`);
}

// How many draw functions the game has (the "things drawn in code" number), counted from the source.
const DRAW_FNS = (() => {
  const names = new Set();
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(e.name)) for (const m of readFileSync(p, 'utf8').matchAll(/function (draw[A-Z]\w*)/g)) names.add(m[1]);
    }
  };
  walk(join(HERE, '..', '..', '..', '..', 'src', 'v3'));
  return names.size;
})();


main().catch((e) => {
  console.error(e);
  process.exit(1);
});
