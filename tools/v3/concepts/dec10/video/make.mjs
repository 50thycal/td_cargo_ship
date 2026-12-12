// Ship poll video (dec10): "Which warship should guard the convoy?" A short
// social-media poll: the hook (today's carrier, really playing), one beat for
// each concept ship A to E (in a real game frame, turrets tracking a finger and
// firing in turn, then a close-up), the line-up, and the vote card.
//
//   # the patched build (as ../render.mjs), served:
//   git apply tools/v3/concepts/dec10/ship-hook.patch
//   npx vite build --outDir /tmp/dec10-dist && git checkout src/v3/ui/render.ts
//   (cd /tmp/dec10-dist && python3 -m http.server 4192) &
//   BASE_URL=http://localhost:4192 node tools/v3/concepts/dec10/video/make.mjs [--plates] [--only v|h]
//
// Writes docs/design/video/ship-poll-9x16.mp4 (1080x1920), ship-poll-16x9.mp4
// (1920x1080), both 30 fps H.264 yuv420p with faststart and no audio, and
// ship-poll-poster.jpg; plus ship-poll.timeline.json (the beats).
//   plates.mjs  the game frames (once; --plates renders them again)
//   sim.js      the concept ships' firing in those frames
//   compose.js  the edit: cameras, type, the line-up and the end card
// Needs node, ffmpeg (libx264) and Playwright's chromium. About 15 minutes.

import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { FPS, P, PLATE_LEN, REGION, renderPlates } from './plates.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const DEC10 = join(HERE, '..');
const ROOT = resolve(HERE, '../../../../..');
const OUT = process.env.OUT_DIR ?? join(ROOT, 'docs/design/video');
const WORK = process.env.WORK ?? join(tmpdir(), 'ship-poll');
const CHROMIUM = process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const range = args.includes('--frames') ? args[args.indexOf('--frames') + 1].split(',').map(Number) : null; // test: render only these times (s) as stills

// The edit. Letters, names and lines as the player wrote them (dec10 round).
const OPTIONS = [
  ['cv', 'A', 'Carrier, armed', 'Twin turrets on the deck edge'],
  ['bb', 'B', 'Battleship', 'Three triple turrets, fired in turn'],
  ['cg', 'C', 'Missile cruiser', 'A shell, then a missile, then a shell'],
  ['bc', 'D', 'Battlecarrier', 'Guns forward, flight deck aft'],
  ['ar', 'E', 'Arcade flagship', 'Chunky guns, cyan trim'],
];
const HOOK = 3.0, BEAT = 4.6, LINEUP = 3.6, END = 3.4;
const beats = [{ kind: 'hook', id: 'today', name: 'Hook: today’s carrier', start: 0, len: HOOK }];
let at = HOOK;
for (const [id, letter, name, cap] of OPTIONS) {
  beats.push({ kind: 'option', id, letter, name, cap, start: at, len: BEAT });
  at += BEAT;
}
beats.push({ kind: 'lineup', name: 'Line-up', start: at, len: LINEUP });
at += LINEUP;
beats.push({ kind: 'end', name: 'End card: vote', start: at, len: END });
at += END;
const TOTAL = at;

function ffmpeg(a) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a], { stdio: 'inherit' });
  if (r.status) throw new Error('ffmpeg failed');
}

/** Serve WORK (the plates) to the compositor page. */
function serve() {
  return new Promise((ok) => {
    const s = createServer((req, res) => {
      const f = join(WORK, decodeURIComponent(req.url.split('?')[0]));
      if (!f.startsWith(WORK) || !existsSync(f)) {
        res.writeHead(404);
        return res.end();
      }
      res.writeHead(200, { 'content-type': 'image/jpeg', 'access-control-allow-origin': '*' });
      res.end(readFileSync(f));
    });
    s.listen(0, '127.0.0.1', () => ok(s));
  });
}

async function compose(browser, base, W, H, tag) {
  const dir = join(WORK, `frames-${tag}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setContent('<body style="margin:0;background:#050b11"><canvas id="c"></canvas></body>');
  for (const f of ['../dec9/carriers.js', 'ships.js', 'video/compose.js']) await page.addScriptTag({ content: readFileSync(join(DEC10, f), 'utf8') });
  await page.evaluate(() => Promise.all(['800 40px Inter', '700 40px Inter', '650 40px Inter', '700 20px "DejaVu Sans Mono"'].map((f) => document.fonts.load(f))));
  const plateFrames = Object.fromEntries(Object.keys(PLATE_LEN).map((id) => [id, existsSync(join(WORK, 'plates', id)) ? readdirSync(join(WORK, 'plates', id)).length : 0]));
  await page.evaluate((cfg) => window.COMPOSE.setup(cfg), { W, H, base, fps: FPS, P, region: REGION, plateFrames, beats });
  const times = range ?? [...Array(Math.round(TOTAL * FPS)).keys()].map((i) => i / FPS);
  for (let i = 0; i < times.length; i++) {
    const url = await page.evaluate(async (T) => {
      await window.COMPOSE.frame(T);
      return document.getElementById('c').toDataURL('image/jpeg', 0.94);
    }, times[i]);
    const name = range ? `t${times[i].toFixed(2)}.jpg` : `f${String(i).padStart(5, '0')}.jpg`;
    writeFileSync(join(dir, name), Buffer.from(url.split(',')[1], 'base64'));
  }
  if (errors.length) console.warn(`${tag}: page errors`, errors);
  await page.close();
  return dir;
}

async function main() {
  mkdirSync(WORK, { recursive: true });
  const need = Object.keys(PLATE_LEN).filter((id) => !existsSync(join(WORK, 'plates', id)) || readdirSync(join(WORK, 'plates', id)).length < Math.round(PLATE_LEN[id] * FPS));
  if (args.includes('--plates') || (need.length && !range)) await renderPlates(WORK, args.includes('--plates') ? Object.keys(PLATE_LEN) : need);
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] });
  mkdirSync(OUT, { recursive: true });
  try {
    for (const [tag, W, H, file] of [['v', 1080, 1920, 'ship-poll-9x16.mp4'], ['h', 1920, 1080, 'ship-poll-16x9.mp4']]) {
      if (only && only !== tag) continue;
      const t0 = Date.now();
      const dir = await compose(browser, base, W, H, tag);
      console.log(`${tag}: composed in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
      if (range) continue;
      const mp4 = join(OUT, file);
      ffmpeg(['-framerate', String(FPS), '-i', join(dir, 'f%05d.jpg'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-r', String(FPS), mp4]);
      console.log(`${file}: ${(statSync(mp4).size / 1e6).toFixed(1)} MB, ${TOTAL.toFixed(1)} s`);
      // The poster: the line-up, all six with their letters (vertical cut).
      if (tag === 'v') {
        const lu = beats.find((b) => b.kind === 'lineup');
        ffmpeg(['-ss', (lu.start + 1.6).toFixed(2), '-i', mp4, '-frames:v', '1', '-q:v', '3', join(OUT, 'ship-poll-poster.jpg')]);
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (!range) {
    const tl = { fps: FPS, duration: TOTAL, beats: beats.map((b) => ({ start: +b.start.toFixed(2), end: +(b.start + b.len).toFixed(2), what: b.kind === 'option' ? `${b.letter} · ${b.name}: ${b.cap}` : b.name })) };
    writeFileSync(join(OUT, 'ship-poll.timeline.json'), JSON.stringify(tl, null, 2) + '\n');
  }
}

await main();
