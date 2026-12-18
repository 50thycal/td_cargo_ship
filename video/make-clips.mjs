// Straitwatch promo-clip pipeline.
//
//   npm run video                      # every clip  -> video/out/
//   npm run video -- railgun           # one clip by name
//   npm run video -- --list
//
// 1. Serves the built game (builds it first if dist/ is missing).
// 2. Plays a scripted session in headless Chromium through real mouse clicks
//    (the same hooks e2e/v3.mjs uses) while Playwright records the page.
// 3. ffmpeg trims the menu dead-air, burns the captions in, and encodes two
//    X-ready H.264/AAC MP4s per clip:
//      <name>-16x9.mp4   1280x720   (timeline / default X video)
//      <name>-9x16.mp4   1080x1920  (vertical: the game on a blurred copy of itself)
//
// Needs: node, ffmpeg, Chromium (Playwright's, at /opt/pw-browsers or CHROMIUM_PATH).

import { chromium } from 'playwright-core';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.env.VIDEO_OUT ?? join(ROOT, 'video', 'out');
const WORK = join(OUT, '.work');
const PORT = Number(process.env.VIDEO_PORT ?? 4180);
const W = 1280;
const H = 720;
const FONT = ['/usr/share/fonts/opentype/inter/Inter-Bold.otf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'].find(existsSync);

function findChromium() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '/opt/pw-browsers';
  if (existsSync(`${root}/chromium`)) return `${root}/chromium`;
  return undefined; // let Playwright look for its own
}

/** Playwright's chromium headless shell: the build that can draw a frame only when asked (frames mode). */
function findHeadlessShell() {
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '/opt/pw-browsers';
  for (const d of readdirSync(root)) {
    if (!d.startsWith('chromium_headless_shell-')) continue;
    const exe = `${root}/${d}/chrome-headless-shell-linux64/chrome-headless-shell`;
    if (existsSync(exe)) return exe;
  }
  throw new Error(`frames mode needs Playwright's chromium headless shell (chromium_headless_shell-*) in ${root}`);
}

// The director's clock. Normally real time. In frames mode (see recordTake) it is the number of frames rendered so far
// (exactly 1/60 s of game time each), so a 0.8 s hold is always 48 frames however slow the machine is.
let VCLOCK = null;
const nowMs = () => (VCLOCK ? (VCLOCK() * 1000) / 60 : Date.now());
const sleep = (ms) =>
  VCLOCK
    ? (async () => {
        const target = VCLOCK() + Math.ceil((ms * 60) / 1000);
        while (VCLOCK() < target) await new Promise((r) => setTimeout(r, 2));
      })()
    : new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- game moves
// Everything here plays the way a person does: taps on threats and pickups
// the game itself spawned. Nothing is placed or spawned by the script. The
// only setup is Free Play's own screen (wave, weapons held, frequent drops).

const g = (page, fn, arg) => page.evaluate(fn, arg);

const NAMES = {
  railgun: ['Railgun', 'every tap fires a beam'],
  airstrike: ['Air Strike', 'calls in a jet'],
  thermo: ['Thermobaric Shell', 'big blast, slow shell'],
  well: ['Gravity Well', 'pulls the swarm together'],
};

/** Live threats on screen with no interceptor on them yet, nearest the carrier first (client coords). */
const openThreats = (page) =>
  g(page, () => {
    const gm = window.__v3.game();
    if (!gm || gm.phase !== 'wave') return [];
    return gm.threats
      .filter((t) => !t.dead && !gm.interceptors.some((i) => i.target === t.id))
      .sort((a, b) => b.y - a.y)
      .map((t) => window.__v3.toClient(t.x, t.y))
      .filter((p) => p.x > 5 && p.x < innerWidth - 90 && p.y > 5 && p.y < innerHeight - 5);
  });

let lastTap = 0;
/**
 * Tap the nearest open threat with the normal gun: only with rounds in the rack, at most one tap
 * every `gap` ms, and not while several interceptors are already in the air. (A bot that taps
 * constantly just drains the rack into the reload, which looks like spam.)
 */
async function defend(page, max = 1, gap = 420, cap = 3, armed = false) {
  // The frame clock starts again at 0 with each take's page, so a tap time left over from the last take is in the
  // future: it held the gun silent for whole takes (Dec 18: 0 shots in both busy shots, with a full rack and 12+ threats).
  if (lastTap > nowMs()) lastTap = 0;
  if (nowMs() - lastTap < gap) return 0;
  const pts = await g(page, ([cap, armed]) => {
    const gm = window.__v3.game();
    // With a weapon loaded a tap fires the weapon, so only an armed call (the guard in Dec 18's first three shots) taps:
    // the weapon shots fire on their beats, as they did while the stale tap clock kept this silent.
    if (gm?.weapon && !armed) return [];
    // Only the gun's own taps count against the cap: an escort's batteries and point defense fill gm.interceptors too,
    // and counting theirs kept the gun silent through the busy shots (Dec 18 render: 0 shots in both).
    if (!gm || gm.phase !== 'wave' || gm.ammo < 1 || gm.interceptors.filter((i) => i.tap).length >= cap) return [];
    return gm.threats
      .filter((t) => !t.dead && !gm.interceptors.some((i) => i.target === t.id))
      .sort((a, b) => b.y - a.y)
      .map((t) => window.__v3.toClient(t.x, t.y))
      .filter((p) => p.x > 5 && p.x < innerWidth - 90 && p.y > 140 && p.y < innerHeight - 5);
  }, [cap, armed]);
  for (const p of pts.slice(0, max)) {
    await page.mouse.click(p.x, p.y);
    lastTap = nowMs();
  }
  return Math.min(max, pts.length);
}

/**
 * Dec 18 (Calvin, on the first three shots: "the ship should be shooting. It looks like it's just taking the beating"):
 * in those shots the gun keeps a full rack and fires steadily at the threats nearest the convoy, two at a time, with the
 * gun's own sound under each shot. `sound`: the cue for a tap (a loaded weapon's own, else the gun's).
 */
async function guardFire(page, t, sound = 'gun.fire', gap = 300) {
  await g(page, () => {
    const gm = window.__v3.game();
    if (gm?.phase === 'wave') gm.ammo = gm.stats.rack;
  });
  const n = await defend(page, 1, gap, 6, true);
  for (let i = 0; i < n; i++) t.fx.push({ at: t.now() + i * 0.03, cue: sound });
  return n;
}

/** A weapon pickup lying on the water, if any (client coords). */
const weaponPickup = (page) =>
  g(page, () => {
    const gm = window.__v3.game();
    const p = gm?.phase === 'wave' ? gm.pickups.find((q) => q.kind === 'weapon' && !q.chute) : null;
    return p ? { ...window.__v3.toClient(p.x, p.y), weapon: p.weapon } : null;
  });

/** How many live threats are out over the water (not just launched at the top edge). */
const fieldThreats = (page) =>
  g(page, () => {
    const gm = window.__v3.game();
    return gm?.phase === 'wave' ? gm.threats.filter((t) => !t.dead && window.__v3.toClient(t.x, t.y).y > 150).length : 0;
  });

/** Tap any non-weapon pickup (ammo, repair) like a player would. */
async function grabSupplies(page) {
  const pts = await g(page, () => {
    const gm = window.__v3.game();
    return gm?.phase === 'wave' ? gm.pickups.filter((q) => q.kind !== 'weapon' && !q.chute).map((q) => window.__v3.toClient(q.x, q.y)) : [];
  });
  for (const p of pts) await page.mouse.click(p.x, p.y);
}

/** The loaded weapon, the rounds left and the score, read from the game. */
const state = (page) =>
  g(page, () => {
    const gm = window.__v3.game();
    return gm ? { weapon: gm.weapon?.id ?? null, ammo: gm.ammo, score: gm.score, phase: gm.phase, threats: gm.threats.filter((t) => !t.dead).length, ints: gm.interceptors.length } : null;
  });

/** Counts real threats taken down (gone from play) so a clip can prove its shots hit. */
async function installCounter(page) {
  await page.addInitScript(([evenClock, virtualNow]) => {
    // An even 60 Hz clock for the game. Its loop adds the time since the last frame to an accumulator and takes a fixed
    // 1/60 s step each time it passes one; on a real phone display that is one step per frame, but headless Chromium's
    // frame timestamps wobble by a fraction of a millisecond, and every wobble gives a frame with no step (everything
    // freezes) followed by one with two (everything jumps). Reporting exact 1/60 s frame times (a hair over, so float
    // rounding can never fall short) makes it one step per frame, like a real display.
    // Frames mode draws each frame on a virtual clock that falls behind the wall clock (a frame takes longer than 1/60 s to
    // capture). A game that times its loop by requestAnimationFrame alone is fine, but one that seeds its frame timer
    // from performance.now() (V1's transit view does) sees its first frame come seconds "before" it started: the time
    // step goes hugely negative and the round sits frozen on screen. A page that opts in gets one clock: every frame is
    // reported exactly 1/60 s after the one before, and performance.now() reads the current frame's time.
    if (virtualNow) {
      const orig = window.requestAnimationFrame.bind(window);
      const origNow = performance.now.bind(performance);
      const STEP = 1000 / 60 + 0.003; // a hair over, so a fixed 1/30 s sim step at 2x never falls a float short
      let virt = null;
      let lastReal = -1;
      performance.now = () => virt ?? origNow();
      window.requestAnimationFrame = (cb) =>
        orig((t) => {
          if (t !== lastReal) {
            lastReal = t;
            virt = virt === null ? t : virt + STEP;
          }
          cb(virt);
        });
    }
    if (evenClock) {
      const orig = window.requestAnimationFrame.bind(window);
      const STEP = 1000 / 60 + 0.003;
      let virt = 0;
      let lastReal = -1;
      window.requestAnimationFrame = (cb) =>
        orig((t) => {
          if (t !== lastReal) {
            lastReal = t;
            virt = virt ? virt + STEP : t;
          }
          cb(virt);
        });
    }
    const seen = new Set();
    let prev = new Set();
    window.__vc = { kills: 0, seen: 0, log: [], dt: [], frames: 0 };
    { let l = performance.now(); const f = (n) => { window.__vc.dt.push(n - l); l = n; requestAnimationFrame(f); }; requestAnimationFrame(f); }
    const tick = () => {
      window.__vc.frames++;
      const gm = window.__v3?.game?.();
      if (gm) {
        // Scene filter (a clip opts in): only ammo and repair pickups stay on the water.
        if (window.__onlySupplies) for (let i = gm.pickups.length - 1; i >= 0; i--) if (gm.pickups[i].kind !== 'ammo' && gm.pickups[i].kind !== 'repair' && !(window.__allowWeapon && gm.pickups[i].kind === 'weapon')) gm.pickups.splice(i, 1);
        const stamp = window.__vc.frames;
        if (!window.__vc.last || stamp - window.__vc.last >= 15) {
          window.__vc.last = stamp;
          window.__vc.log.push([stamp, [...new Set(gm.threats.filter((x) => !x.dead).map((x) => x.kind))]]);
        }
        const now = new Set();
        for (const t of gm.threats) {
          if (!seen.has(t.id)) { seen.add(t.id); window.__vc.seen++; }
          if (!t.dead) now.add(t.id);
        }
        // Gone from play (shot down, or flown into the convoy: the carrier's hull tells the two apart in the notes).
        for (const id of prev) if (!now.has(id)) window.__vc.kills++;
        prev = now;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [!page.__frames, !!(page.__frames && page.__virtualNow)]);
}
const kills = (page) => page.evaluate(() => ({ kills: window.__vc.kills, seen: window.__vc.seen }));
/** Which enemy kinds were on the water between two animation frames (counted by the page). */
const pageFrames = (page) => page.evaluate(() => window.__vc.frames);
const kindsBetween = (page, a, b) => page.evaluate(([a, b]) => [...new Set(window.__vc.log.filter(([ts]) => ts >= a && ts <= b).flatMap(([, k]) => k))], [a, b]);

async function openMenu(page) {
  await installCounter(page);
  await page.goto(`http://localhost:${PORT}/v3.html`, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.removeItem('straitwatch.v3.run'));
  await page.waitForSelector('[data-screen="menu"]');
}

/** Free Play's own setup (the player's Free Play screen), then Start. */
async function startFreePlay(page, { wave, weapons = [], map = 'strait', frequentDrops = true, speedClicks = 0, callouts = null }) {
  if (page.url() === 'about:blank') await openMenu(page);
  await page.evaluate(
    (fp) => localStorage.setItem('straitwatch.v3.freeplay', JSON.stringify(fp)),
    { map, wave, weapons: [0, 1, 2].map((i) => (weapons[i] ? { id: weapons[i], level: 1 } : null)), armory: { gun: null, hull: null, supply: null }, frequentDrops, enemies: 'campaign' },
  );
  // The clips are silent, and the game's sound effects hitch the frame (about 270 ms the first time each plays): mute them.
  await page.evaluate(() => localStorage.setItem('straitwatch-v3-audio', JSON.stringify({ volume: 0, music: 0, muted: true })));
  // The game's playtest notes (Note buttons, the "Rate wave" scorecard after each wave) are not part of the game a viewer sees.
  await page.evaluate(() => localStorage.setItem('straitwatch.v3.notes', '0'));
  // The Call-outs setting, if the clip sets one ('off': no tips, so no tip slow motion; see quietPage).
  if (callouts) await page.evaluate((c) => localStorage.setItem('straitwatch.v3.callouts', c), callouts);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-screen="menu"]');
  await sleep(600);
  await page.click('[data-free-play]');
  await page.waitForSelector('[data-free-start]');
  await sleep(500);
  await page.click('[data-free-start]');
  await page.waitForSelector('.playing');
  for (let i = 0; i < speedClicks; i++) await page.click('.v3-speed');
}

const sinceS = (t0) => (nowMs() - t0) / 1000;

/** Play the normal gun until `until()` says stop, with a hard timeout. */
async function playUntil(page, until, { limit = 45, tapEvery = 140, hold = false } = {}) {
  const t0 = nowMs();
  for (;;) {
    if (sinceS(t0) > limit) throw new Error(`timed out after ${limit}s waiting for the moment`);
    if (!hold) await defend(page, 2);
    await grabSupplies(page);
    if (await until(sinceS(t0))) return;
    await sleep(tapEvery);
  }
}

/** Threats that are worth a shot: air and missile threats in the open, not subs, mines or shore kit. */
const SKIP = ['torpedoSub', 'mine', 'rig', 'generator', 'citadel', 'dreadnought', 'rocketTruck', 'missileTruck'];

/**
 * Aim the loaded weapon the way a player would: the beam through the most
 * threats (railgun), or the densest cluster (shells, well, air strike). Returns
 * the number of threats the shot should hit, or 0 when it did not fire
 * (nothing worth a round, so no shot goes into empty water).
 */
async function fireAt(page, weapon, minHits = 1) {
  const aim = await g(page, ([weapon, SKIP]) => {
    const gm = window.__v3.game();
    if (!gm || gm.phase !== 'wave') return null;
    let th = gm.threats.filter((t) => !t.dead && !SKIP.includes(t.kind) && window.__v3.toClient(t.x, t.y).y > 120 && window.__v3.toClient(t.x, t.y).x < innerWidth - 90);
    // A second well goes to threats no open well is already pulling (the Dec 18 render dropped it on the first one's).
    if (weapon === 'well') th = th.filter((t) => !(gm.fields ?? []).some((f) => f.kind === 'well' && Math.hypot(t.x - f.x1, t.y - f.y1) < 300));
    if (!th.length) return null;
    const c = gm.map.carrier;
    let best = null;
    if (weapon === 'railgun' || weapon === 'lance') {
      for (let a = -Math.PI * 0.98; a <= -Math.PI * 0.02; a += Math.PI / 180) {
        const ux = Math.cos(a), uy = Math.sin(a);
        let n = 0;
        for (const t of th) {
          const along = (t.x - c.x) * ux + (t.y - c.y) * uy;
          if (along < 0) continue;
          if (Math.abs((t.x - c.x) * uy - (t.y - c.y) * ux) <= 30) n++;
        }
        if (!best || n > best.n) best = { n, x: c.x + ux * 300, y: c.y + uy * 300 };
      }
    } else {
      const R = weapon === 'well' ? 130 : weapon === 'thermo' ? 70 : 110;
      for (const t of th) {
        const near = th.filter((u) => Math.hypot(u.x - t.x, u.y - t.y) <= R);
        const n = near.length;
        if (!best || n > best.n) best = { n, x: near.reduce((a, u) => a + u.x, 0) / n, y: near.reduce((a, u) => a + u.y, 0) / n };
      }
    }
    return best && { n: best.n, ...window.__v3.toClient(best.x, best.y) };
  }, [weapon, SKIP]);
  if (!aim || aim.n < minHits) return 0;
  page.__aim = { x: aim.x, y: aim.y, n: aim.n }; // where the shot went (the trailer's camera looks there)
  if (weapon === 'lance') {
    // Charge Lance: hold to charge (0.7 s is a full lance), let go to fire.
    await page.mouse.move(aim.x, aim.y);
    await page.mouse.down();
    await sleep(800);
    await page.mouse.up();
  } else await page.mouse.click(aim.x, aim.y);
  return aim.n;
}

// ------------------------------------------------------------------- the trailer's camera
// Trailer v3 (Dec 16, Calvin: the v2 camera felt like "random zoom ins and out and jittery zooming"; he wants "a nice fluid
// motion"). The v2 camera chased the densest knot of threats ten times a second and zoomed in on every shot and back out
// between them. Now each shot's camera is planned once, after the scene is recorded, from where its hits landed:
// hold, one eased move (smootherstep) or none, hold. Zoom only goes one way inside a shot (1.0x to 1.45x, 1.0x is the
// whole game band), and every shot fires on the music's beat. The move is drawn with ffmpeg's perspective filter, which
// samples between pixels, so slow moves glide (zoompan rounds to whole pixels and shimmers). No added shake or flash.

/** The carrier and the boss or heavy (if one is up) now, client px: what a wide shot keeps in frame. */
const focusNow = (page) =>
  g(page, () => {
    const gm = window.__v3.game();
    if (!gm) return null;
    const c = gm.map.carrier;
    const heavy = gm.threats.find((t) => !t.dead && ['dreadnought', 'citadel', 'mothership', 'tanker'].includes(t.kind));
    return { carrier: window.__v3.toClient(c.x, c.y), heavy: heavy ? window.__v3.toClient(heavy.x, heavy.y) : null };
  });

/** Kills so far (the page's counter), for the hit sounds laid under the trailer. */
const killCount = (page) => g(page, () => window.__vc?.kills ?? 0);

/** Each weapon's own sound in the game (public/v3/audio), laid under the trailer where it fired. */
const WEAPON_FX = { railgun: 'rail.beam', thermo: 'thermo.burst', airstrike: 'jet.flyby', well: 'well.open', lance: 'lance.full', orbital: 'orbital.beam', bomberWing: 'sortie.bomb', flak: 'flak.burst', shrapnel: 'shrapnel.burst', scatter: 'scatter.blast', tesla: 'tesla.arc', cutter: 'cutter.swipe', seeker: 'seeker.launch' };

/**
 * The game's own muting and no playtest notes, as Free Play's setup does, and Call-outs off (Settings): with them on, a
 * fresh save's first tips ease the game into slow motion (ui/tips.ts) and one holds it still, and the trailer showed
 * both (Dec 17, Calvin: "the slow downs or slow motion do not make sense").
 */
async function quietPage(page) {
  await page.evaluate(() => {
    localStorage.setItem('straitwatch-v3-audio', JSON.stringify({ volume: 0, music: 0, muted: true }));
    localStorage.setItem('straitwatch.v3.notes', '0');
    localStorage.setItem('straitwatch.v3.callouts', 'off');
  });
}

/**
 * A map's boss rounds, the way the Test Lab plays them: the map's card (?lab=map-<id>, the campaign's own map and waves),
 * holding one weapon, then the pause menu's "Skip to boss". Weapons drop as often as Free Play's frequent drops.
 */
async function startBossRounds(page, map, weapon, level) {
  if (page.url() === 'about:blank') await openMenu(page);
  await quietPage(page);
  await page.goto(`http://localhost:${PORT}/v3.html?lab=map-${map}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.playing', { timeout: 20000 });
  await sleep(400);
  await holdOnly(page, weapon, level);
  await page.click('.v2-pause');
  await page.waitForSelector('[data-lab-skip]', { timeout: 8000 });
  await page.click('[data-lab-skip]');
  await page.waitForFunction(() => {
    const gm = window.__v3?.game();
    return !!gm && gm.phase === 'wave' && gm.wave > 10;
  }, null, { timeout: 20000 });
  await holdOnly(page, weapon, level);
}

/**
 * The run stays alive while a scene films (the first render lost wave 9 and a boss round before the weapon fired):
 * spare lifeboats and a carrier that never drops under half. Nothing on screen changes but the SUNK pips, hidden.
 */
const keepAlive = (page) =>
  g(page, () => {
    window.__keepAlive ??= setInterval(() => {
      const g2 = window.__v3?.game();
      if (!g2 || g2.phase !== 'wave') return;
      g2.extraLives = Math.max(g2.extraLives ?? 0, 40);
      if (g2.carrierHp < g2.stats.carrierHp * 0.5) g2.carrierHp = g2.stats.carrierHp * 0.5;
    }, 50);
    const gm = window.__v3.game();
    if (gm) gm.extraLives = Math.max(gm.extraLives ?? 0, 40);
  });

/** Hold just this weapon, at this level (3 is its evolution), with Free Play's frequent drops: every drop is this weapon. */
const holdOnly = async (page, weapon, level) => {
  await g(page, ([w, lv]) => {
    const gm = window.__v3.game();
    gm.levels = { [w]: lv };
    gm.slots = [w];
    gm.stats = { ...gm.stats, dropPity: Math.min(gm.stats.dropPity, 8), dropShare: gm.stats.dropShare * 2 };
  }, [weapon, level]);
  await keepAlive(page);
};

/** The Auto weapons (roster.ts calls the passives "Auto"): they work on their own once a pickup loads them. */
const AUTO = ['gunships', 'orbital', 'droneScreen', 'bomberWing', 'frigate', 'aegis'];
/** The game's own sounds an Auto weapon makes, laid under its shot where the game played them. */
const AUTO_FX = ['heli.arrive', 'heli.rockets', 'orbital.lock', 'orbital.beam', 'screen.launch', 'sortie.bomb'];

/**
 * The game's sound cues since the last call (ids, oldest first). The page's game pushes every sound it plays to
 * gm.cues, which the app drains each frame; a hook on that array keeps a copy.
 */
const drainCues = (page) =>
  g(page, () => {
    const gm = window.__v3?.game();
    window.__cueLog ??= [];
    if (gm && !gm.cues.__hooked) {
      const c = gm.cues;
      const push = c.push.bind(c);
      c.push = (...a) => {
        for (const x of a) window.__cueLog.push(x.id);
        return push(...a);
      };
      c.__hooked = true;
    }
    const l = window.__cueLog;
    window.__cueLog = [];
    return l;
  });

/** The middle of the threats out over the water now (client px), and how many: the camera's point for a shot with no weapon. */
const threatMid = (page) =>
  g(page, () => {
    const gm = window.__v3.game();
    if (!gm || gm.phase !== 'wave') return null;
    const pts = gm.threats.filter((t) => !t.dead).map((t) => window.__v3.toClient(t.x, t.y)).filter((p) => p.x > 0 && p.x < innerWidth - 90 && p.y > 150 && p.y < innerHeight);
    if (!pts.length) return null;
    return { x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length, n: pts.length };
  });

/** Where an Auto weapon is working now (client px): the helicopters and their rockets' targets, the orbital lock. */
const autoPoint = (page) =>
  g(page, () => {
    const gm = window.__v3.game();
    if (!gm) return null;
    const tc = (x, y) => window.__v3.toClient(x, y);
    const pts = [];
    for (const h of gm.helis ?? []) if (!h.leaving) pts.push(tc(h.x, h.y));
    for (const f of gm.hellfires ?? []) pts.push(tc(f.tx, f.ty));
    if (gm.orbital) {
      const th = gm.threats.find((x) => x.id === gm.orbital.id && !x.dead);
      if (th) pts.push(tc(th.x, th.y));
    }
    const vis = pts.filter((p) => p.x > 0 && p.x < innerWidth - 90 && p.y > 60 && p.y < innerHeight);
    if (!vis.length) return null;
    return { x: vis.reduce((a, p) => a + p.x, 0) / vis.length, y: vis.reduce((a, p) => a + p.y, 0) / vis.length, n: vis.length };
  });

/** How long after a shot its weapon can still be killing (s): the well pulls for 2 s, the jet's row burns for 2 s. */
const KILL_WINDOW = { well: 4, airstrike: 4, thermo: 1.5, shrapnel: 1.5, railgun: 1, tesla: 1.2 };

/** The trailer's music: 96 BPM (tools/v3/audio/synth.py), a beat every 0.625 s, a bar every 2.5 s. */
const BEAT = 60 / 96;
/** A beat of the trailer, as a whole frame at 60 fps from its first frame (a beat is 37.5 frames, so they round). */
const beatFrame = (b) => Math.round(b * BEAT * 60);

/**
 * One trailer shot, on the music's grid: it runs from beat `from` to beat `to` of the trailer, the weapon fires on each
 * beat in `fire`, and `cam` is its one camera move (see shotRects; its `move` is in the trailer's beats too). A scene is a designed wave (Free Play, the
 * campaign's own waves) or a map's boss rounds, with one evolved weapon.
 */
function scene({ id, title, map, weapon = null, level = 3, wave = 10, boss = false, from, to, fire = [], cam, caption = null, minHits = 2, open = 'fire', tap = null, busy = 6, guard = false }) {
  // `guard`: true, or the gap in ms between the guard's shots (a loaded weapon fires on each, so a big blast wants a longer gap).
  const f0 = beatFrame(from);
  const seconds = (beatFrame(to) - f0) / 60;
  // Dec 17 (Calvin: the shots "cut off before ... the actual enemy is destroyed", and should run "5 to 8 seconds"): a
  // shot runs at least to its planned beat, and past it to the first beat that comes 0.6 s after its weapon's last kill,
  // but never past 12 beats (7.5 s).
  const capBeats = Math.max(to - from, 12);
  const capSeconds = (beatFrame(from + capBeats) - f0) / 60;
  const window_ = KILL_WINDOW[weapon] ?? 1.5;
  const fireAt_ = fire.map((b) => (beatFrame(b) - f0) / 60);
  const move = cam.move ? cam.move.map((b) => (beatFrame(b) - f0) / 60) : null;
  return {
    id,
    title,
    takes: 3,
    vertical: true,
    viewport: { width: 1600, height: 900 },
    async play(page, t) {
      t.maxSeconds = capSeconds;
      t.vp = { width: 1600, height: 900 };
      t.shot = { ...cam, move, seconds };
      t.cam = []; // where each shot went (client px), for the camera plan
      t.fx = [];
      let where = null;
      if (boss) {
        try {
          await startBossRounds(page, map, weapon, level);
          where = 'boss rounds';
        } catch (e) {
          t.note(`boss rounds not reached (${e.message.split('\n')[0]}); played wave ${wave} instead`);
        }
      }
      if (!where) {
        await startFreePlay(page, { wave, weapons: open === 'busy' ? [] : [weapon], map, callouts: 'off' });
        if (open === 'busy') await keepAlive(page);
        else await holdOnly(page, weapon, level);
        where = `wave ${wave}`;
      }
      // No words over the game: the new-player tips and call-out cards are hidden (the play is the same).
      await page.addStyleTag({ content: '.v3-tip, .v2-alerts, .v2-hud-lost { display: none !important; }' });
      const tPlay = t.now();
      // Dec 18 (the explainer cut): a shot with no weapon, or one that opens on the weapon's drop being picked up.
      const c = { from, to, f0, fireAt_, capSeconds, capBeats, weapon, level, map, where, tap, busy, caption, window_, tPlay, auto: AUTO.includes(weapon) };
      if (open === 'busy') return busyShot(page, t, c);
      if (open === 'pickup') return pickupShot(page, t, c);
      // The normal gun until the field is busy and the weapon is loaded.
      const ready = async (since = 0) => {
        if ((await fieldThreats(page)) < (since > 40 ? 2 : 3)) return false;
        const s = await state(page);
        if (s?.weapon) return true;
        const pk = await weaponPickup(page);
        if (pk) {
          await page.mouse.click(pk.x, pk.y);
          await sleep(120);
        } else if (since > 8) {
          // A drop is luck (four renders lost a scene waiting 90 s for one). After 8 s the weapon loads the way a
          // pickup loads it (the game's loadWeapon: this weapon, this level, a full clock), with no pickup to fly in.
          await g(page, ([w, lv]) => {
            const gm = window.__v3.game();
            if (!gm.weapon) gm.weapon = { id: w, level: lv, t: gm.stats.weaponTime, t0: gm.t };
          }, [weapon, level]);
        }
        return !!(await state(page))?.weapon;
      };
      await playUntil(page, async (since) => t.now() - tPlay > 1.5 && (await ready(since)), { limit: 90 });
      let shots = 0;
      let hits = 0;
      let late = 0;
      const landed = (n, planned) => {
        const a = page.__aim;
        if (a) t.cam.push({ at: t.now(), x: a.x, y: a.y, n });
        if (WEAPON_FX[weapon]) t.fx.push({ at: t.now(), cue: WEAPON_FX[weapon] });
        shots++;
        hits += n;
        if (planned != null) late += Math.max(0, t.now() - planned);
      };
      // The shot opens on the first shot that takes out two or more (a clean single after 10 s rather than losing the
      // take), placed so it fires on its beat: the clip's first frame is fire[0] seconds before it.
      // `minHits`: a scene can wait for a bigger pack (Dec 18: the well's first render caught 2 drones while the swarm
      // behind them flew through the rest of the shot untouched); after 12 s it settles for 2, after 20 s for 1.
      for (const w0 = nowMs(); !shots && nowMs() - w0 < 26000; ) {
        const el = nowMs() - w0;
        const n = await fireAt(page, (await state(page))?.weapon ?? weapon, el < 12000 ? minHits : el < 20000 ? 2 : 1);
        if (n) {
          t.start = t.now() - fireAt_[0] + 0.1; // the encode starts 0.1 s before t.start
          landed(n, null);
          const f = await focusNow(page);
          t.carrier = f?.carrier ?? null;
          t.boss = f?.heavy ?? null;
        } else {
          await defend(page, 1);
          await sleep(90);
        }
      }
      if (!shots) throw new Error(`${weapon} never had a shot worth taking`);
      const v0 = t.start - 0.1; // the shot's first frame on the director's clock
      let next = 1;
      let kills = await killCount(page);
      while (t.now() - v0 < capSeconds) {
        const s = await state(page);
        if (s?.phase !== 'wave') break;
        const k = await killCount(page);
        if (k > kills) t.fx.push({ at: t.now(), cue: k - kills > 2 ? 'kill.big' : 'kill.small' });
        kills = k;
        const due = next < fireAt_.length ? v0 + fireAt_[next] : Infinity;
        if (t.now() >= due && s?.weapon && s.ammo > 0) {
          const n = await fireAt(page, s.weapon, 1);
          if (n) {
            landed(n, due);
            next++;
            continue;
          }
        }
        if (!s?.weapon) {
          const pk = await weaponPickup(page);
          if (pk) await page.mouse.click(pk.x, pk.y);
        }
        // Close to a beat: just wait for it, so the shot goes off on time.
        if (due - t.now() < 0.25) {
          await sleep(16);
          continue;
        }
        if (guard) await guardFire(page, t, 'gun.fire', guard === true ? 300 : guard);
        else await defend(page, 1);
        await grabSupplies(page);
        await sleep(guard ? 40 : 60);
      }
      t.stopAt = Math.min(t.now(), v0 + capSeconds);
      // Where the shot ends: the weapon's kills are the ones within its window after its last shot (the normal gun
      // keeps shooting between beats; its kills do not hold the shot open).
      const lastShot = (t.cam.at(-1)?.at ?? v0) - v0;
      const ownKills = t.fx.filter((f) => f.cue.startsWith('kill.')).map((f) => f.at - v0).filter((s) => s >= lastShot - 0.05 && s <= lastShot + window_);
      const lastKill = ownKills.length ? Math.max(...ownKills) : null;
      const plannedBeats = to - from;
      const needBeats = lastKill == null ? plannedBeats : Math.ceil((lastKill + 0.6) / BEAT - 1e-6);
      const beats = Math.min(capBeats, Math.max(plannedBeats, needBeats));
      t.shot.seconds = (beatFrame(from + beats) - f0) / 60;
      const killedInShot = lastKill != null && lastKill + 0.3 <= t.shot.seconds;
      if (caption) t.cues.push({ atStart: true, head: caption[0], sub: caption[1] ?? null, dur: t.shot.seconds + 1 });
      // Best take: hits, every planned shot fired and on the beat, and the last shot's kills landing inside the shot.
      t.score = hits + shots * 2 + (next >= fireAt_.length ? 4 : 0) - late * 4 + (killedInShot ? 6 : -6) - Math.max(0, beats - plannedBeats);
      t.note(`shot length ${beats} beats (${t.shot.seconds.toFixed(2)} s, planned ${plannedBeats}); the weapon's last kill ${lastKill == null ? 'none after its last shot' : `${lastKill.toFixed(2)} s in, ${(t.shot.seconds - lastKill).toFixed(2)} s before the cut`}`);
      t.note(`${MAPS_NAME[map] ?? map}, ${where}, ${weapon} level ${level}: ${shots} shots at ${hits} threats; ${next}/${fireAt_.length} shots on the beat (${late.toFixed(2)} s late in all)`);
    },
  };
}
/** Where an active weapon's shot ends (see scene()): at its planned beat, or on to the first beat 0.6 s after its last kill. */
function shotLength(t, c, v0) {
  const lastShot = (t.cam.filter((q) => q.n > 0).at(-1)?.at ?? v0) - v0;
  const ownKills = t.fx.filter((f) => f.cue.startsWith('kill.')).map((f) => f.at - v0).filter((s) => s >= lastShot - 0.05 && s <= lastShot + c.window_);
  const lastKill = ownKills.length ? Math.max(...ownKills) : null;
  const planned = c.to - c.from;
  const need = lastKill == null ? planned : Math.ceil((lastKill + 0.6) / BEAT - 1e-6);
  const beats = Math.min(c.capBeats, Math.max(planned, need));
  return { beats, lastKill, seconds: (beatFrame(c.from + beats) - c.f0) / 60 };
}

/**
 * A shot with no weapon (Dec 18, Calvin: open on "a convoy defense game", "relentless waves of enemies"): the normal
 * gun on a busy wave, from the moment the field has `busy` threats out. The camera's points are the middle of the
 * threats every 0.4 s, so a 'wide' shot holds the carrier and the wave.
 */
async function busyShot(page, t, c) {
  await playUntil(page, async (since) => t.now() - c.tPlay > 1.5 && (await fieldThreats(page)) >= (since > 30 ? 3 : c.busy), { limit: 60, hold: true });
  t.start = t.now() + 0.1;
  const v0 = t.start - 0.1;
  const seconds = (beatFrame(c.to) - c.f0) / 60;
  const f = await focusNow(page);
  t.carrier = f?.carrier ?? null;
  t.boss = f?.heavy ?? null;
  let kills = await killCount(page);
  let killed = 0;
  let crowd = 0;
  let samples = 0;
  let lastSample = -1;
  let taps = 0;
  while (t.now() - v0 < seconds) {
    const s = await state(page);
    if (s?.phase !== 'wave') break;
    const k = await killCount(page);
    if (k > kills) {
      t.fx.push({ at: t.now(), cue: k - kills > 2 ? 'kill.big' : 'kill.small' });
      killed += k - kills;
    }
    kills = k;
    if (t.now() - lastSample > 0.4) {
      lastSample = t.now();
      const m = await threatMid(page);
      if (m) {
        t.cam.push({ at: t.now(), ...m });
        crowd += m.n;
        samples++;
      }
    }
    taps += await guardFire(page, t);
    await grabSupplies(page);
    await sleep(40);
  }
  t.stopAt = Math.min(t.now(), v0 + seconds);
  t.shot.seconds = seconds;
  if (c.caption) t.cues.push({ atStart: true, head: c.caption[0], sub: c.caption[1] ?? null, dur: seconds + 1 });
  const avg = samples ? crowd / samples : 0;
  if (!taps) {
    const why = await g(page, () => {
      const gm = window.__v3.game();
      const pts = gm.threats.filter((t) => !t.dead).map((t) => window.__v3.toClient(t.x, t.y));
      return { phase: gm.phase, ammo: gm.ammo, rack: gm.stats.rack, icp: gm.interceptors.length, tapIcp: gm.interceptors.filter((i) => i.tap).length, threats: pts.length, inView: pts.filter((p) => p.x > 5 && p.x < innerWidth - 90 && p.y > 140 && p.y < innerHeight - 5).length, w: innerWidth, h: innerHeight };
    });
    t.note(`no gun shots: ${JSON.stringify(why)}`);
  }
  t.score = killed * 2 + avg * 3 + Math.min(taps, 20) * 0.5 + (t.now() - v0 >= seconds - 0.1 ? 6 : -20);
  t.note(`${MAPS_NAME[c.map] ?? c.map}, ${c.where}, the normal gun: ${taps} shots, ${killed} threats down in the shot, ${avg.toFixed(1)} on the water on average`);
}

/**
 * A shot that opens on a weapon drop (Dec 18, Calvin: "weapon pickups", and the Auto weapons): the first frame is 0.3 s
 * before the drop shows, the pickup is tapped on beat `tap`, and then an active weapon fires on its beats while an Auto
 * weapon works on its own (the gun stops tapping, so what goes down is the Auto weapon's). The drop is the game's own:
 * the pity clock is run out so the next kill drops it (every drop is this weapon; see holdOnly). Nothing is loaded
 * before the shot, and a drop out of frame is taken off the water, so the one filmed is in view.
 */
async function pickupShot(page, t, c) {
  await playUntil(page, async (since) => t.now() - c.tPlay > 1.5 && (await fieldThreats(page)) >= (since > 25 ? 2 : c.busy), { limit: 60, hold: true });
  // The first render (Dec 18) never saw a drop in view in 30 s on any of the three pickup shots, so: the game's own drop
  // if one comes in view in the first 8 s, else one is laid where a threat just went down in view, as the game lays a
  // drop (gm.pickups, its 'weapon.drop' sound). The note says which it was.
  let seen = null;
  const w0 = nowMs();
  await g(page, () => {
    window.__pk = { spliced: 0, early: 0, laid: 0, last: new Map() };
  });
  while (!seen && nowMs() - w0 < 30000) {
    seen = await g(page, (lay) => {
      const gm = window.__v3.game();
      if (!gm || gm.phase !== 'wave') return null;
      const pk = window.__pk;
      if (gm.weapon) {
        pk.early++;
        gm.weapon = null;
        gm.helis.length = 0;
        gm.hellfires.length = 0;
        gm.orbital = null;
      }
      const inView = (x, y) => {
        const q = window.__v3.toClient(x, y);
        return q.x > 90 && q.x < innerWidth - 170 && q.y > 180 && q.y < innerHeight - 100 ? q : null;
      };
      for (let i = gm.pickups.length - 1; i >= 0; i--) {
        const p = gm.pickups[i];
        if (p.kind === 'weapon' && (p.chute || !inView(p.x, p.y))) {
          gm.pickups.splice(i, 1);
          pk.spliced++;
        }
      }
      const p = gm.pickups.find((q) => q.kind === 'weapon');
      if (p) return { ...inView(p.x, p.y), how: p.laid ? 'laid' : 'game' };
      gm.weaponDropT = 1e9;
      // Threats in view now; one that was in view last time and is gone went down there.
      const now = new Map(gm.threats.filter((t) => !t.dead && inView(t.x, t.y)).map((t) => [t.id, { x: t.x, y: t.y }]));
      const gone = [...pk.last.entries()].filter(([id]) => !gm.threats.some((t) => t.id === id && !t.dead));
      pk.last = now;
      if (lay && gone.length && gm.slots[0]) {
        const [, at] = gone[0];
        gm.pickups.push({ id: gm.nextId++, kind: 'weapon', weapon: gm.slots[0], x: at.x, y: at.y, age: 0, laid: true });
        gm.cues.push({ id: 'weapon.drop', x: at.x, y: at.y });
        pk.laid++;
        return { ...inView(at.x, at.y), how: 'laid' };
      }
      return null;
    }, nowMs() - w0 > 8000);
    if (!seen) {
      await defend(page, 1);
      await grabSupplies(page);
      await sleep(50);
    }
  }
  const pkDiag = await g(page, () => ({ spliced: window.__pk.spliced, early: window.__pk.early }));
  t.note(`the drop: ${seen ? (seen.how === 'laid' ? 'laid where a threat went down' : "the game's own") : 'none'} after ${((nowMs() - w0) / 1000).toFixed(1)} s (${pkDiag.spliced} game drops out of frame taken off, ${pkDiag.early} loaded by a stray tap before the shot)`);
  if (!seen) throw new Error(`no ${c.weapon} drop came down in view`);
  // The pity clock back to normal, so the next kill doesn't drop a second one (the Dec 18 render's Railgun shot had a
  // second Mass Driver drop sitting on the water to the end).
  await g(page, () => {
    window.__v3.game().weaponDropT = 0;
  });
  t.start = t.now() - 0.3 + 0.1;
  const v0 = t.start - 0.1;
  t.cam.push({ at: t.now(), x: seen.x, y: seen.y, n: 0 });
  t.fx.push({ at: t.now(), cue: 'weapon.drop' });
  const f = await focusNow(page);
  t.carrier = f?.carrier ?? null;
  t.boss = f?.heavy ?? null;
  await drainCues(page);
  const tapAt = v0 + (beatFrame(c.tap) - c.f0) / 60;
  const planned = (beatFrame(c.to) - c.f0) / 60;
  const until = c.auto ? planned : c.capSeconds;
  let tLoad = null;
  let next = 0;
  let shots = 0;
  let hits = 0;
  let late = 0;
  let tapLate = 0;
  let autoKills = 0;
  let autoHits = 0;
  let lastSample = -1;
  let kills = await killCount(page);
  let ended = null;
  let emptySince = null;
  while (t.now() - v0 < until) {
    const s = await state(page);
    if (s?.phase !== 'wave') {
      ended = t.now() - v0;
      break;
    }
    const k = await killCount(page);
    if (k > kills) {
      t.fx.push({ at: t.now(), cue: k - kills > 2 ? 'kill.big' : 'kill.small' });
      if (tLoad != null) autoKills += k - kills;
    }
    kills = k;
    for (const id of await drainCues(page)) {
      if (!AUTO_FX.includes(id)) continue;
      t.fx.push({ at: t.now(), cue: id });
      if (id === 'heli.rockets' || id === 'orbital.beam') autoHits++;
    }
    if (tLoad == null) {
      // Hands off until the beat: a tap on a threat next to the drop would take it early.
      if (t.now() < tapAt) {
        await sleep(16);
        continue;
      }
      const pk = await weaponPickup(page);
      if (pk) await page.mouse.click(pk.x, pk.y);
      await sleep(20);
      if ((await state(page))?.weapon) {
        tLoad = t.now();
        tapLate = tLoad - tapAt;
        t.fx.push({ at: tLoad, cue: 'weapon.load' });
        if (pk) t.cam.push({ at: tLoad, x: pk.x, y: pk.y, n: 0 });
      } else if (!pk) break;
      continue;
    }
    // The game only drops a weapon when none is on the water, so once the drop is taken a placeholder far off the map
    // stands in for one (the Dec 18 3rd render showed a second Mass Driver drop 4.5 s into the Railgun shot).
    await g(page, () => {
      const gm = window.__v3.game();
      if (!gm.pickups.some((q) => q.kind === 'weapon')) gm.pickups.push({ id: gm.nextId++, kind: 'weapon', weapon: gm.slots[0], x: -4000, y: -4000, age: 0, offMap: true });
    });
    if (c.auto) {
      // A boss round can clear while the phase stays 'wave' (the Dec 18 3rd render held 2 s of empty water under the
      // "BOSS 2/3" card), so an empty field for 0.4 s also ends the shot, at the moment it went empty.
      const live = await fieldThreats(page);
      if (live > 0) emptySince = null;
      else if (emptySince == null) emptySince = t.now() - v0;
      else if (t.now() - v0 - emptySince > 0.4) {
        ended = emptySince;
        break;
      }
      if (t.now() - lastSample > 0.3) {
        lastSample = t.now();
        const m = await autoPoint(page);
        if (m) t.cam.push({ at: t.now(), ...m, n: 0, auto: true });
      }
      await grabSupplies(page);
      await sleep(40);
      continue;
    }
    const due = next < c.fireAt_.length ? v0 + c.fireAt_[next] : Infinity;
    if (t.now() >= due && s.weapon && s.ammo > 0) {
      const n = await fireAt(page, s.weapon, 1);
      if (n) {
        const a = page.__aim;
        t.cam.push({ at: t.now(), x: a.x, y: a.y, n });
        if (WEAPON_FX[c.weapon]) t.fx.push({ at: t.now(), cue: WEAPON_FX[c.weapon] });
        shots++;
        hits += n;
        late += Math.max(0, t.now() - due);
        next++;
        continue;
      }
    }
    if (due - t.now() < 0.25) {
      await sleep(16);
      continue;
    }
    await defend(page, 1);
    await grabSupplies(page);
    await sleep(60);
  }
  t.stopAt = Math.min(t.now(), v0 + until);
  const name = `${MAPS_NAME[c.map] ?? c.map}, ${c.where}, ${c.weapon} level ${c.level}`;
  const loaded = tLoad == null ? 'the drop was never picked up' : `picked up ${(tLoad - v0).toFixed(2)} s in (${tapLate.toFixed(2)} s after its beat)`;
  if (c.auto) {
    // A round that clears inside the shot ends it on the last beat before the clear (the Dec 18 render held 2 s of empty
    // water and the next round's card), but never under 6 beats.
    const planBeats = c.to - c.from;
    const beats = ended == null ? planBeats : Math.max(6, Math.min(planBeats, Math.floor((ended - 0.15) / BEAT)));
    t.shot.seconds = (beatFrame(c.from + beats) - c.f0) / 60;
    t.score = autoKills * 2 + autoHits * 2 + (tLoad != null ? 10 : -40) - tapLate * 4 - (planBeats - beats) * 2;
    t.note(`${name}: ${loaded}; then ${autoHits} strikes and ${autoKills} threats down with the gun idle; ${ended == null ? 'the wave ran past the cut' : `the round cleared ${ended.toFixed(2)} s in`}, shot length ${beats} beats`);
  } else {
    const L = shotLength(t, c, v0);
    t.shot.seconds = L.seconds;
    const killedInShot = L.lastKill != null && L.lastKill + 0.3 <= L.seconds;
    t.score = hits + shots * 2 + (next >= c.fireAt_.length ? 4 : 0) - late * 4 - tapLate * 4 + (tLoad != null ? 6 : -40) + (killedInShot ? 6 : -6) - Math.max(0, L.beats - (c.to - c.from));
    t.note(`${name}: ${loaded}; ${shots} shots at ${hits} threats, ${next}/${c.fireAt_.length} on the beat (${late.toFixed(2)} s late in all); shot length ${L.beats} beats, the last kill ${L.lastKill == null ? 'none' : `${L.lastKill.toFixed(2)} s in`}`);
  }
  if (c.caption) t.cues.push({ atStart: true, head: c.caption[0], sub: c.caption[1] ?? null, dur: t.shot.seconds + 1 });
}
const MAPS_NAME = { strait: 'The Strait', crossing: 'The Crossing', kesh: 'Kesh', island: 'The Island', delta: 'Sharra Delta', sowers: "Sowers' Reach", behemoth: 'The Behemoth Run', dreadnought: 'Dreadnought Pass', citadel: 'The Citadel' };

/** The trailer's game band in the 9:16 frame: 1080 x FG_H, over a blurred copy of the game. */
const FG_H = 820;
const BAND = 1080 / FG_H;

/**
 * A shot's camera as two rectangles of the capture (client px) and when it moves between them, from the shot's plan
 * (`t.shot`) and where its hits landed (`t.cam`, seconds from the shot's first frame):
 *  - z: [start, end] zoom, 1.0 = the whole band's height of the game (as wide as v2 ever got), never zooming back out;
 *  - from / to: what each end frames: 'hits' (the middle of every hit in the shot), 'first' (the first hit), 'boss'
 *    (between the boss or heavy and the last hit, else the last hit) or 'wide' (halfway between the carrier and the boss or the hits);
 *  - drift: a sideways move, as a share of the frame's width, along the line of the hits (the jets' way);
 *  - move: [from, to] seconds of the eased move. No move: the camera is locked.
 * A rectangle never leaves the picture, and the end zoom backs off just enough to keep every hit in frame.
 */
function shotRects(t, vp) {
  const p = t.shot;
  const v0 = t.start - 0.1;
  const hits = (t.cam ?? []).filter((c) => c.at - v0 >= -0.05 && c.at - v0 <= p.seconds + 0.05);
  if (!hits.length) return null;
  const mid = (pts) => ({ x: pts.reduce((a, q) => a + q.x, 0) / pts.length, y: pts.reduce((a, q) => a + q.y, 0) / pts.length });
  const focusOf = (what) => {
    if (what === 'first') return hits[0];
    if (what === 'boss') return t.boss ? mid([t.boss, hits.at(-1)]) : hits.at(-1); // the boss and the last blast both in frame
    if (what === 'wide') return mid([t.carrier ?? mid(hits), t.boss ?? mid(hits)]);
    return mid(hits);
  };
  // The tightest zoom that still holds every hit (and the boss, if the shot ends on it) with a margin.
  const pad = 110;
  const held = p.to === 'boss' && t.boss ? [...hits, t.boss] : hits;
  const bw = Math.max(...held.map((q) => q.x)) - Math.min(...held.map((q) => q.x)) + 2 * pad;
  const bh = Math.max(...held.map((q) => q.y)) - Math.min(...held.map((q) => q.y)) + 2 * pad;
  const zFit = Math.min(vp.height / bh, (vp.height * BAND) / bw);
  // The game's own HUD rail (wave, score, pause, speed) runs down the right edge: the camera keeps it out of frame.
  const RAIL = 80;
  const uw = vp.width - RAIL;
  const zMax = 1.45;
  const z1 = Math.max(1, Math.min(p.z.at(-1), zFit, Math.max(zMax, 1)));
  const z0 = Math.min(p.z[0], z1);
  const rect = (c, z) => {
    const h = vp.height / z;
    const w = Math.min(h * BAND, uw);
    return { x: Math.max(0, Math.min(uw - w, c.x - w / 2)), y: Math.max(0, Math.min(vp.height - h, c.y - h / 2)), w, h };
  };
  const a = rect(focusOf(p.from ?? 'hits'), z0);
  let b = rect(focusOf(p.to ?? p.from ?? 'hits'), z1);
  if (p.drift) {
    const f = hits[0], l = hits.at(-1);
    let dx = l.x - f.x, dy = l.y - f.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) [dx, dy] = [a.x + a.w / 2 < vp.width / 2 ? 1 : -1, 0];
    else [dx, dy] = [dx / d, dy / d];
    const s = p.drift * b.w;
    b = { ...b, x: Math.max(0, Math.min(uw - b.w, a.x + dx * s)), y: Math.max(0, Math.min(vp.height - b.h, a.y + dy * s)) };
  }
  return { a, b, move: p.move ?? [0, 0], hits: hits.length };
}

/**
 * The trailer's game band: the shot's camera over the capture (sub-pixel, cubic), framed 1080 x FG_H. The rectangle's
 * edges move from a to b with a smootherstep ease (still, then smooth, then still), so the camera starts and stops gently.
 */
function shotFilter(t, vp, fps) {
  const r = shotRects(t, vp);
  // The capture's own pixels per client pixel (read from the raw video: frames mode's screenshots come back at the
  // viewport's size whatever the page's pixel density).
  const sc = t.rawWidth ? t.rawWidth / vp.width : 1;
  if (!r) return `[b]scale=-2:${FG_H},crop=1080:${FG_H},setsar=1[fg]`;
  const f = (v) => (v * sc).toFixed(3);
  const [m0, m1] = r.move;
  const moving = m1 > m0 && (r.a.x !== r.b.x || r.a.y !== r.b.y || r.a.w !== r.b.w);
  const u = moving ? `clip((in/${fps}-${m0.toFixed(4)})/${(m1 - m0).toFixed(4)},0,1)` : '0';
  const S = moving ? `(${u})*(${u})*(${u})*((${u})*((${u})*6-15)+10)` : '0';
  const ex = (k0, k1) => (Math.abs(k1 - k0) < 1e-6 ? f(k0) : `${f(k0)}+${f(k1 - k0)}*${S}`);
  const L = ex(r.a.x, r.b.x);
  const T = ex(r.a.y, r.b.y);
  const R = ex(r.a.x + r.a.w, r.b.x + r.b.w);
  const B = ex(r.a.y + r.a.h, r.b.y + r.b.h);
  return `[b]perspective=x0='${L}':y0='${T}':x1='${R}':y1='${T}':x2='${L}':y2='${B}':x3='${R}':y3='${B}':interpolation=cubic:sense=source:eval=${moving ? 'frame' : 'init'},scale=1080:${FG_H}:flags=lanczos,setsar=1[fg]`;
}

// ------------------------------------------------------------------- studio mode
// A studio scene is a script: what appears, when, and what the caption says, so the
// footage matches the script instead of hunting through waves for it. It still runs
// the game's own simulation (its enemies, its interceptors, its draft screens) and the
// director still plays with real taps. What it adds is control over WHAT is launched
// and WHEN: it empties the wave's own spawn list and launches what the scene asks for.
// Clips made this way are flagged `studio: true` in <clip>.captions.json.

/** Take over the wave: drop its own launches, hold it open until the scene ends it. */
const studioBegin = (page) =>
  g(page, () => {
    const gm = window.__v3.game();
    gm.queue.length = 0;
    gm.raids.length = 0;
    gm.raiderQueue.length = 0;
    gm.queue.push({ at: 1e9, kind: 'drone', base: 0 }); // placeholder: keeps the wave open
  });
/** Let the wave finish once everything on the water is gone. */
const studioEnd = (page) => g(page, () => (window.__v3.game().queue.length = 0));
/** Launch `n` enemies of a kind from the map's bases, through the wave's own launch queue. */
const studioSpawn = (page, kind, n = 1) =>
  g(page, ([kind, n]) => {
    const gm = window.__v3.game();
    const bases = gm.map.bases.length;
    for (let i = 0; i < n; i++) gm.queue.push({ at: gm.waveT + 0.05 + i * 0.2, kind, base: i % bases });
    gm.queue.sort((a, b) => a.at - b.at); // the queue is read from the front; the placeholder stays last
  }, [kind, n]);
/** Deal a chosen weapon card first in the upgrade draft (as the game's own Test Lab does for a weapon under test). */
const studioOffer = (page, id) =>
  g(page, (id) => {
    const gm = window.__v3.game();
    gm.offer = [id, ...gm.offer.filter((x) => x !== id)].slice(0, 3);
  }, id);
/** Hold a weapon with no draft (a studio rehearsal), and put it away again. */
const studioGive = (page, id) => g(page, (id) => { const gm = window.__v3.game(); gm.levels = { ...gm.levels, [id]: 1 }; gm.slots = [id]; }, id);
const studioTake = (page) => g(page, () => { const gm = window.__v3.game(); gm.levels = {}; gm.slots = []; gm.weapon = null; gm.pickups = gm.pickups.filter((p) => p.kind !== 'weapon'); });
/** Drop a weapon pickup the player holds (as a kill would) at (x, y). */
const studioDropWeapon = (page, x, y) =>
  g(page, ([x, y]) => {
    const gm = window.__v3.game();
    const id = gm.slots[gm.slots.length - 1];
    if (id) gm.pickups.push({ id: 80500 + Math.floor(Math.random() * 999), kind: 'weapon', weapon: id, x, y, age: 0 });
    return id ?? null;
  }, [x, y]);
/** Put an ammo or repair drop on the water (world coordinates). */
const studioDrop = (page, kind, x, y) =>
  g(page, ([kind, x, y]) => window.__v3.game().pickups.push({ id: 80000 + Math.floor(Math.random() * 9999), kind, x, y, age: 0 }), [kind, x, y]);

/**
 * Run a timeline while the director plays. Events: { at, spawn: [kind, n] } | { at, drop: [kind, x, y] }
 * | { at, cue: [head, sub, secs] } | { at, end: true }. `at` is seconds from this call.
 * Returns when the wave has ended (phase no longer 'wave') or `limit` seconds pass.
 */
async function runTimeline(page, t, events, { limit = 60, tick = null } = {}) {
  const todo = [...events].sort((a, b) => a.at - b.at);
  const t0 = nowMs();
  while (sinceS(t0) < limit) {
    while (todo.length && todo[0].at <= sinceS(t0)) {
      const e = todo.shift();
      if (e.spawn) await studioSpawn(page, ...e.spawn);
      if (e.drop) await studioDrop(page, ...e.drop);
      if (e.weaponDrop) await studioDropWeapon(page, ...e.weaponDrop);
      if (e.cue) t.cue(...e.cue);
      if (e.end) await studioEnd(page);
    }
    if (tick) await tick(sinceS(t0));
    else await defend(page, 1);
    await grabSupplies(page);
    if ((await state(page))?.phase !== 'wave') return;
    await sleep(140);
  }
}

// ------------------------------------------------------------ explain beats (for viewers with no context)
// Reading a caption while watching action is hard when you do not know the game. So the key moments are "explain beats": the game
// pauses, a ring and a short label are drawn ON the thing being explained (your carrier, a cargo ship, an incoming missile, the
// new weapon), it holds long enough to read, then play carries on. The top captions stay short and sit in their own area.

/** Pause or resume the game's clock (the game's own test hook; the scene stays drawn). */
const freeze = (page, on) => g(page, (on) => window.__v3.freeze(on), on);

/** Draw rings and labels over things in the game. Each spec: { what: 'carrier'|'ship'|'threat'|'pickup'|'card', kind?, idx?, head, sub? }. */
const showLabels = (page, specs) =>
  g(page, (specs) => {
    document.getElementById('vc-labels')?.remove();
    const gm = window.__v3.game();
    const tc = (x, y) => window.__v3.toClient(x, y);
    const root = document.createElement('div');
    root.id = 'vc-labels';
    root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:99999;font-family:Inter,system-ui,sans-serif';
    const css = document.createElement('style');
    css.textContent = '@keyframes vcpulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.12);opacity:.75}}';
    root.append(css);
    const W = innerWidth;
    for (const sp of specs) {
      let p = null;
      let r = 44;
      if (sp.what === 'carrier') { p = tc(gm.map.carrier.x, gm.map.carrier.y); r = 78; }
      else if (sp.what === 'ship') { const sh = gm.ships.filter((q) => !q.sunk)[sp.idx ?? 0]; if (sh) { p = tc(sh.x, sh.y); r = 40; } }
      else if (sp.what === 'threat') { const th = gm.threats.find((q) => !q.dead && q.kind === sp.kind); if (th) { p = tc(th.x, th.y); r = 44; } }
      else if (sp.what === 'pickup') { const pk = gm.pickups.find((q) => q.kind === 'weapon') ?? gm.pickups[0]; if (pk) { p = tc(pk.x, pk.y); r = 48; } }
      else if (sp.what === 'card') { const c = document.querySelectorAll('.v2-draft .v2-card')[sp.idx ?? 0]; if (c) { const b = c.getBoundingClientRect(); p = { x: b.left + b.width / 2, y: b.top + b.height / 2 }; r = Math.max(b.width, b.height) / 2 + 6; } }
      if (!p) continue;
      const x = Math.min(W - 100, Math.max(60, p.x));
      const y = p.y;
      const ring = document.createElement('div');
      ring.style.cssText = `position:absolute;left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px;border:5px solid #8fe3ff;border-radius:50%;box-shadow:0 0 18px #8fe3ff,inset 0 0 12px rgba(143,227,255,.5);animation:vcpulse .9s ease-in-out infinite`;
      const box = document.createElement('div');
      box.style.cssText = 'position:absolute;background:rgba(8,18,28,.94);border:2px solid #8fe3ff;border-radius:12px;padding:8px 16px;text-align:center;white-space:nowrap';
      box.innerHTML = `<div style="font:800 30px/1.15 Inter,system-ui,sans-serif;color:#fff;letter-spacing:.02em">${sp.head}</div>${sp.sub ? `<div style="font:700 21px/1.2 Inter,system-ui,sans-serif;color:#8fe3ff;margin-top:2px">${sp.sub}</div>` : ''}`;
      root.append(ring, box);
      // below the ring when there is room under it, else above
      const below = y + r + 110 < innerHeight;
      document.body.append(root);
      const bw = box.offsetWidth;
      const left = Math.min(W - 100 - bw, Math.max(8, x - bw / 2));
      box.style.left = `${left}px`;
      box.style.top = below ? `${y + r + 10}px` : `${Math.max(150, y - r - 10 - box.offsetHeight)}px`;
    }
    document.body.append(root);
  }, specs);
const hideLabels = (page) => g(page, () => document.getElementById('vc-labels')?.remove());

/** An explain beat: pause the game, label things, hold, carry on. `ms` is game-free time (frames). */
async function explain(page, specs, ms) {
  await freeze(page, true);
  await showLabels(page, specs);
  await sleep(ms);
  await hideLabels(page);
  await freeze(page, false);
}

/** Wait (without shooting) until a live threat of this kind is out over the water, so a beat can point at it. */
async function waitForThreat(page, kind, limitS = 5) {
  const t0 = nowMs();
  while ((nowMs() - t0) / 1000 < limitS) {
    const ok = await g(page, (kind) => {
      const gm = window.__v3.game();
      const th = gm.threats.find((q) => !q.dead && q.kind === kind);
      return !!th && window.__v3.toClient(th.x, th.y).y > 190;
    }, kind);
    if (ok) return true;
    await sleep(60);
  }
  return false;
}

/** Play with the normal gun for a number of seconds. Returns false if the wave ended meanwhile. */
async function playFor(page, secs) {
  const end = nowMs() + secs * 1000;
  while (nowMs() < end) {
    await defend(page, 1);
    await grabSupplies(page);
    if ((await state(page))?.phase !== 'wave') return false;
    await sleep(140);
  }
  return true;
}

/** Deal a chosen weapon card first, whenever the game next opens the upgrade draft (it deals, then sets the phase). */
const studioDealOnDraft = (page, id) =>
  g(page, (id) => {
    const gm = window.__v3.game();
    let ph = gm.phase;
    Object.defineProperty(gm, 'phase', {
      configurable: true,
      enumerable: true,
      get: () => ph,
      set: (v) => {
        if (v === 'draft' && ph !== 'draft') gm.offer = [id, ...gm.offer.filter((x) => x !== id)].slice(0, 3);
        ph = v;
      },
    });
  }, id);

// ------------------------------------------------------------ devlog #1: V1 -> V2 -> V3
// A composite clip: one recording per version (each page is its own game), cut together with a
// hook and an end card. Every segment is real play with real taps, rendered in frames mode.
// V1 (index.html?legacy=1) and V2 (v2.html) were never built for this pipeline, so they get
// their own small drivers: V1 reads the round through window.__v1 (a read-only hook in
// src/ui/transitView.ts), V2 through the window.__v2 hook its browser test already uses.
// On-screen text is the hook and the version labels only; the story goes in the post.

/** A fresh profile on one of the older pages, with the even 60 Hz clock and the counter installed. */
async function openPage(page, path, { virtualNow = false } = {}) {
  page.__virtualNow = virtualNow;
  await installCounter(page);
  await page.goto(`http://localhost:${PORT}${path}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
}

/** A pulsing ring (no text) on a point for a moment, so a viewer sees where the tap goes. */
const ring = (page, p, r = 46) =>
  g(page, ([p, r]) => {
    document.getElementById('vc-ring')?.remove();
    const el = document.createElement('div');
    el.id = 'vc-ring';
    el.innerHTML = '<style>@keyframes vcring{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.15);opacity:.7}}</style>';
    el.style.cssText = `position:fixed;left:${p.x - r}px;top:${p.y - r}px;width:${2 * r}px;height:${2 * r}px;border:5px solid #8fe3ff;border-radius:50%;box-shadow:0 0 18px #8fe3ff,inset 0 0 12px rgba(143,227,255,.5);pointer-events:none;z-index:99999;animation:vcring .5s ease-in-out infinite`;
    document.body.append(el);
  }, [p, r]);
const unring = (page) => g(page, () => document.getElementById('vc-ring')?.remove());

/** A version label (or the hook) shown from the segment's first frame to its last, no fade, no pause. */
const label = (t, head, sub = null, dur = 30) => t.cues.push({ atStart: true, head, sub, dur, noFade: true });

// ---- V1: the classic game

/** Missiles in the air on screen, the ones with no interceptor on them yet first, then nearest the convoy (client coords). */
const v1Targets = (page) =>
  g(page, () => {
    const s = window.__v1?.state();
    if (!s || s.over) return [];
    const inbound = new Set(s.interceptors.map((i) => i.targetThreatId));
    return s.threats
      .filter((th) => th.alive && (th.kind === 'missile' || th.kind === 'guidedMissile'))
      .sort((a, b) => (inbound.has(a.id) ? 1 : 0) - (inbound.has(b.id) ? 1 : 0) || b.y - a.y)
      .map((th) => window.__v1.toClient(th.x, th.y))
      .filter((p) => p.x > 20 && p.x < innerWidth - 20 && p.y > 60 && p.y < innerHeight - 70);
  });
/** What the V1 round has out (for the notes when a take fails): live threats by kind, and how many are on screen. */
const v1Census = (page) =>
  g(page, () => {
    const s = window.__v1?.state();
    if (!s) return 'no round';
    const by = {};
    for (const th of s.threats) if (th.alive) by[th.kind] = (by[th.kind] ?? 0) + 1;
    const on = s.threats.filter((th) => th.alive).map((th) => window.__v1.toClient(th.x, th.y)).filter((p) => p.x > 0 && p.x < innerWidth && p.y > 0 && p.y < innerHeight).length;
    return `t=${s.time?.toFixed?.(0)} ${JSON.stringify(by)} on screen ${on}, interceptors ${s.interceptors.length}`;
  });

let v1LastTap = 0;
async function v1Defend(page, gap = 380) {
  if (nowMs() - v1LastTap < gap) return;
  const pts = await v1Targets(page);
  if (pts[0]) {
    await page.mouse.click(pts[0].x, pts[0].y);
    v1LastTap = nowMs();
  }
}

/** Scroll a screen's body slowly, the way a player reads down it. */
async function readDown(page, secs, px = 70) {
  // Scrolls px a second, a little every frame, inside the page (six jumps a second used to look like lag).
  await g(page, ([secs, px]) => {
    const els = [...document.querySelectorAll('.prep-content, [data-screen] .screen-body')].map((el) => [el, el.scrollTop]);
    const n = Math.round(secs * 60);
    let k = 0;
    const f = () => {
      k++;
      for (const [el, top0] of els) el.scrollTo({ top: Math.round(top0 + (px * k) / 60), behavior: 'instant' });
      if (k < n) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }, [secs, px]);
  await sleep(secs * 1000);
}

const DEVLOG1 = [
  // 0-3 s hook over V3 play. The first frame is the X thumbnail: live action and the hook text, no fade.
  {
    id: 'hook',
    title: 'Hook: V3 play',
    takes: 3,
    vertical: true,
    viewport: { width: 1080, height: 608 },
    async play(page, t) {
      t.maxSeconds = 3.1;
      // The hook (and the X thumbnail) opens on chapter 3's pack ice, so the new chapter looks show from the first frame.
      await startFreePlay(page, { wave: 8, weapons: ['thermo', 'airstrike', 'railgun'], map: 'sowers' });
      const tPlay = t.now();
      // Normal gun until the game drops a weapon over a busy sea, then load it.
      let loaded = null;
      while (!loaded) {
        if (t.now() - tPlay > 70) throw new Error('no weapon dropped');
        await playUntil(page, async () => t.now() - tPlay > 3 && !!(await weaponPickup(page)) && (await fieldThreats(page)) >= 3, { limit: 70 });
        const pk = await weaponPickup(page);
        if (!pk) continue;
        await page.mouse.click(pk.x, pk.y);
        await sleep(120);
        loaded = (await state(page))?.weapon ?? null;
      }
      // The clip opens on the first shot that hits two or more, then keeps firing.
      let hits = 0;
      let shots = 0;
      for (const w0 = nowMs(); !shots && nowMs() - w0 < 6000; ) {
        const n = await fireAt(page, loaded, 2);
        if (n) {
          t.start = t.now() - 0.25;
          shots++;
          hits += n;
        } else {
          await defend(page, 1);
          await sleep(100);
        }
      }
      if (!shots) throw new Error('the loaded weapon never had a shot worth taking');
      label(t, "I've rebuilt my game", '3 times', 3.2);
      let last = nowMs();
      while (t.now() - t.start < 3.1) {
        const s = await state(page);
        if (s?.weapon && s.ammo > 0 && nowMs() - last > 700) {
          const n = await fireAt(page, s.weapon, 1);
          if (n) {
            shots++;
            hits += n;
            last = nowMs();
          }
        } else if (!s?.weapon) await defend(page, 1);
        await sleep(100);
      }
      t.stopAt = t.start + 3.1;
      t.score = hits + shots;
      t.note(`hook: natural wave 8, the game dropped ${loaded}; ${shots} shots at ${hits} threats`);
    },
  },

  // V1 (Jul-Sep): real transit play, then the screens between rounds (the draft, then the prep loadout).
  {
    id: 'v1',
    title: 'V1 · July',
    takes: 1,
    vertical: true,
    viewport: { width: 1080, height: 608 },
    async play(page, t) {
      t.maxSeconds = 10;
      await openPage(page, '/?legacy=1', { virtualNow: true }); // V1 times its loop partly by performance.now(): see installCounter
      await page.waitForSelector('[data-screen="menu"]');
      await sleep(400);
      await page.getByRole('button', { name: 'Begin Regional Run' }).click();
      await page.waitForSelector('[data-screen="regionSelect"]');
      await page.getByRole('button', { name: /^Deploy to / }).first().click();
      await page.waitForSelector('[data-screen="loadout"]');
      await page.getByRole('button', { name: 'Equip' }).first().click().catch(() => {});
      await page.getByRole('button', { name: /Start Run/ }).click();
      await page.waitForSelector('[data-screen="prep"]');
      await sleep(900);
      await page.getByRole('button', { name: 'Begin Transit' }).click();
      await page.waitForSelector('#hud-bottom');
      await page.locator('.tutorial-tip').click({ timeout: 1500 }).catch(() => {});
      await page.getByRole('button', { name: '1×' }).click(); // the speed button steps 1× -> 2×
      // Wait (cut out) for missiles out over the water.
      const w0 = t.now();
      const census = [];
      let lastCensus = -9;
      while ((await v1Targets(page)).length < 1) {
        if (t.now() - lastCensus > 8) {
          census.push(await v1Census(page));
          lastCensus = t.now();
        }
        if (t.now() - w0 > 120) throw new Error(`V1: no missile came (${census.join(' | ')})`);
        await sleep(100);
      }
      t.start = t.now() - 0.3;
      label(t, 'V1 · July');
      let taps = 0;
      while (t.now() - t.start < 5.4) {
        const before = v1LastTap;
        await v1Defend(page, 300);
        if (v1LastTap !== before) taps++;
        await sleep(100);
      }
      // Fast-forward the rest of the round (cut out), then the after-action report (cut out).
      const cutFrom = t.now();
      await page.getByRole('button', { name: '2×' }).click().catch(() => {}); // -> 3×
      let reached = 'draft';
      for (const r0 = t.now(); !(await page.locator('[data-screen="aar"]').count()); ) {
        if (t.now() - r0 > 150 || (await g(page, () => !window.__v1?.state() && !document.querySelector('#hud-bottom')))) {
          reached = 'prep';
          break;
        }
        await v1Defend(page, 250);
        await sleep(150);
      }
      if (reached === 'draft') {
        for (const a0 = t.now(); t.now() - a0 < 30; ) {
          const cont = page.getByRole('button', { name: /Continue to Technology Draft/ });
          if (await cont.isVisible().catch(() => false)) {
            await cont.click();
            break;
          }
          await page.locator('[data-screen="aar"] .screen-body').click({ position: { x: 30, y: 30 } }).catch(() => {});
          await sleep(200);
        }
        if (!(await page.waitForSelector('[data-screen="draft"]', { timeout: 10000 }).catch(() => null))) reached = 'prep';
      }
      if (reached === 'prep' && !(await page.locator('[data-screen="prep"]').count())) {
        // The round would not end in time: stop the clock and restart it, which goes back to preparation.
        await page.getByRole('button', { name: 'II' }).click();
        await page.getByRole('button', { name: 'RESTART' }).click();
        await page.getByRole('button', { name: 'SURE?' }).click();
        await page.waitForSelector('[data-screen="prep"]');
      }
      await sleep(700); // the screen's entry stagger (cut out)
      t.cuts.push([cutFrom, t.now()]);
      if (reached === 'draft') {
        await readDown(page, 2.2, 40);
        await page.locator('.draft-option button').first().click();
        await page.waitForSelector('[data-screen="prep"]');
        const c = t.now();
        await sleep(500);
        t.cuts.push([c, t.now()]);
      }
      await readDown(page, reached === 'draft' ? 2.4 : 4.4, 90);
      t.stopAt = t.now();
      t.score = taps;
      t.note(`V1: ${taps} taps on real missiles at 2×, then the ${reached === 'draft' ? 'technology draft and the prep loadout (after the round played out, cut)' : 'prep loadout (the round was restarted, cut)'}`);
    },
  },

  // V2 (late Oct): real play with the side rails in use (formation, ships, speed).
  {
    id: 'v2',
    title: 'V2 · October',
    takes: 2,
    vertical: true,
    viewport: { width: 1080, height: 608 },
    async play(page, t) {
      t.maxSeconds = 10;
      await openPage(page, '/v2.html');
      await page.waitForSelector('[data-screen="menu"]');
      await sleep(400);
      await page.click('[data-map="strait"]');
      await page.waitForSelector('.playing');
      const v2Targets = () =>
        g(page, () => {
          const gm = window.__v2.game();
          if (!gm || gm.phase !== 'wave') return { threats: [], pickups: [] };
          return {
            threats: gm.threats
              .filter((th) => !th.dead && !gm.interceptors.some((i) => i.target === th.id))
              .sort((a, b) => b.y - a.y)
              .map((th) => window.__v2.toClient(th.x, th.y))
              .filter((p) => p.x > 130 && p.x < innerWidth - 130 && p.y > 20 && p.y < innerHeight - 20),
            pickups: gm.pickups.map((q) => window.__v2.toClient(q.x, q.y)).filter((p) => p.x > 130 && p.x < innerWidth - 130),
          };
        });
      let last = 0;
      let taps = 0;
      const play = async () => {
        const { threats, pickups } = await v2Targets();
        for (const p of pickups) await page.mouse.click(p.x, p.y);
        if (threats[0] && nowMs() - last > 360) {
          await page.mouse.click(threats[0].x, threats[0].y);
          last = nowMs();
          taps++;
        }
      };
      const w0 = t.now();
      while ((await v2Targets()).threats.length < 2) {
        if (t.now() - w0 > 60) throw new Error('V2: no threats came');
        await sleep(100);
      }
      t.start = t.now();
      label(t, 'V2 · October');
      const formations = await page.$$eval('[data-formation]', (els) => els.map((e) => e.dataset.formation));
      const used = [];
      const rail = async (sel, frac) => {
        const box = await page.locator(sel).boundingBox();
        if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height * (1 - frac));
        used.push(sel);
      };
      const script = [
        [1.0, () => rail('.v2-rail-right .v2-track', 1)], // speed up
        [2.4, () => page.click('.v2-formation-btn')], // open the formation picker
        [3.6, () => page.click(`[data-formation="${formations[1] ?? formations[0]}"]`)],
        [5.4, () => rail('.v2-rail-left .v2-track', 0.75)], // more ships
        [7.2, () => page.click('.v2-formation-btn')],
        [8.3, () => page.click(`[data-formation="${formations[2] ?? formations[0]}"]`)],
      ];
      while (t.now() - t.start < 10) {
        while (script.length && t.now() - t.start >= script[0][0]) await script.shift()[1]().catch(() => {});
        // While the formation picker is open the player is choosing, not shooting.
        if (!(await page.locator('.open').count())) await play();
        if ((await g(page, () => window.__v2.game()?.phase)) !== 'wave') break;
        await sleep(100);
      }
      t.stopAt = t.now();
      const s = await g(page, () => ({ shots: window.__v2.game().shots, formation: window.__v2.game().formation, flow: window.__v2.game().flow }));
      t.score = taps;
      t.note(`V2: ${taps} taps, ${s.shots} interceptors fired; side rail used: speed, formation (${s.formation}), ships flow (step ${s.flow})`);
    },
  },

  // V3 (now): weapons drop as pickups, a tap loads one, the main gun fires it. Natural waves.
  {
    id: 'v3',
    title: 'V3 · now',
    takes: 3,
    vertical: true,
    viewport: { width: 1080, height: 608 },
    async play(page, t) {
      t.maxSeconds = 19;
      await startFreePlay(page, { wave: 8, weapons: ['railgun', 'thermo', 'airstrike'] });
      const tPlay = t.now();
      let tTake = tPlay; // where usable footage begins (after any draft screen)
      const seen = [];
      let tFirst = null;
      let shots = 0;
      let hits = 0;
      let lastShot = 0;
      let lastLoad = nowMs() - 4000;
      for (;;) {
        if (tFirst !== null && t.now() - tFirst > 15.5) break;
        if (t.now() - tPlay > 120) break;
        const s = await state(page);
        if (s?.phase !== 'wave' && tFirst === null) {
          // The wave ended before a weapon dropped: take a card and carry on (the footage starts in the next wave).
          if (!(await page.waitForSelector('.v2-draft .v2-card', { timeout: 12000 }).catch(() => null))) throw new Error(`V3: wave ended (${s?.phase}) and no draft came`);
          await sleep(900);
          await page.locator('.v2-draft .v2-card').first().click().catch(() => {});
          await page.waitForFunction(() => window.__v3.game()?.phase === 'wave', null, { timeout: 15000 }).catch(() => {});
          tTake = t.now();
          continue;
        }
        if (s?.phase !== 'wave') break;
        if (s.weapon) {
          if (s.ammo > 0 && nowMs() - lastShot > 900) {
            const n = await fireAt(page, s.weapon, s.weapon === 'airstrike' ? 1 : 2);
            if (n) {
              lastShot = nowMs();
              shots++;
              hits += n;
            }
          }
        } else await defend(page, 2, 300);
        await grabSupplies(page);
        const pk = (!s.weapon || nowMs() - lastLoad > 6500) && nowMs() - lastLoad > 3000 && t.now() - tTake > 4 && (await fieldThreats(page)) >= 2 ? await weaponPickup(page) : null;
        if (pk && !seen.includes(pk.weapon)) {
          // The drop is ringed for a beat (no pause), then tapped.
          await ring(page, pk);
          await sleep(650);
          await unring(page);
          const p2 = await weaponPickup(page);
          if (p2) {
            await page.mouse.click(p2.x, p2.y);
            await sleep(120);
            const w = (await state(page))?.weapon;
            if (w) {
              seen.push(w);
              if (tFirst === null) tFirst = t.now() - 0.8;
              lastLoad = nowMs();
              lastShot = 0;
            }
          }
        }
        await sleep(120);
      }
      if (tFirst === null) throw new Error('V3: no weapon was loaded');
      t.start = Math.max(tTake, tFirst - 3);
      t.stopAt = Math.min(t.now(), t.start + 19);
      label(t, 'V3 · now');
      t.score = hits + 10 * seen.length;
      t.note(`V3: natural wave ${await g(page, () => window.__v3.game()?.wave)}; the game dropped ${seen.join(', ')}; ${shots} shots at ${hits} threats; the ring on each drop is a video overlay`);
    },
  },
];

// The beta launch trailer (Dec 16, Calvin): "more trailer like", high action, built on the X video study (open on the
// first shot, something moving every second, short, words in the post not the video) and his notes on the first cut:
// no added shakes or flashes, a different weapon every scene, and the game's own designed waves, the intense ones: boss
// rounds and waves 9 and 10. Six maps across all four chapters.
// v3 (Dec 16, his "nice fluid motion"): every cut and every shot lands on the music's beat (96 BPM, 0.625 s), and each
// shot has one planned camera move or none: a slow push, a locked frame or a drift with the jets. Cuts on beats
// 0, 4, 9, 12, 15, 17 and 24 (17.5 s with the end card).
const TRAILER = [
  // Dec 18 (Calvin): a game explainer, not a weapon showcase. Open on "a convoy defense game" and "relentless waves",
  // then the full campaign, weapon pickups and boss waves, then two of the Auto weapons ("passive" in the code). The
  // captions never name a weapon. He keeps the Railgun and Air Strike scenes, and asked for Orbital Strike or the
  // gunships (the helicopters): both are in. Cuts on beats 0, 8, 16, 24, 34, 44, 54, 64 (a weapon's shot can run on
  // to a later beat when its last kill comes late; see scene()). The "wave 10, one blast" Thermobaric shot is gone.
  // The normal gun on a busy early wave: wide on the carrier and the convoy, one slow push in to the wave.
  scene({ id: 'convoy', title: 'The Strait wave 9: the normal gun', map: 'strait', wave: 9, open: 'busy', busy: 8, from: 0, to: 8, cam: { from: 'wide', to: 'hits', z: [1, 1.12], move: [0.5, 7] }, caption: ['A convoy defense game', 'get the cargo ships through'] }),
  // A late wave on the Crossing (chapter 4): two convoys, fire off both shores and drone swarms, the normal gun against them.
  scene({ id: 'waves', title: 'The Crossing wave 10: the normal gun', map: 'crossing', wave: 10, open: 'busy', busy: 8, from: 8, to: 16, cam: { from: 'wide', to: 'wide', z: [1, 1.1], move: [8.5, 15] }, caption: ['Relentless waves', 'every wave hits harder'] }),
  // Locked frame: the arcs move, the camera does not.
  // Dec 18 (Calvin: "instead of the Tesla coil use the Thermo blast for that same scene"); between the beats the ship
  // keeps firing, and with the Thermobaric loaded each of those is a blast too, so they come 0.7 s apart.
  scene({ id: 'thermo', title: 'Sharra Delta wave 9: Thermobaric', map: 'delta', weapon: 'thermo', wave: 9, from: 16, to: 24, fire: [17, 19, 21], guard: 700, cam: { from: 'hits', z: [1.25] }, caption: ['Play the full campaign', '4 chapters, 20 maps'] }),
  // Opens on the Railgun's drop, tapped on beat 26, then three beams; the push goes from the drop to the beams.
  scene({ id: 'railgun', title: 'The Island boss rounds: the Railgun pickup', map: 'island', weapon: 'railgun', boss: true, open: 'pickup', busy: 3, tap: 26, from: 24, to: 34, fire: [27, 29, 31], cam: { from: 'first', to: 'hits', z: [1.25, 1.35], move: [26.5, 32] }, caption: ['Weapon pickups', 'tap a drop to load it'] }),
  // A slow drift the way the jets fly, held while the row burns.
  scene({ id: 'airstrike', title: "Sowers' Reach boss rounds: Air Strike (Carpet Strike)", map: 'sowers', weapon: 'airstrike', boss: true, from: 34, to: 44, fire: [35], cam: { from: 'hits', z: [1.2], drift: 0.08, move: [34.4, 39] }, caption: ['Boss waves', 'every map ends in a boss fight'] }),
  // The gunships' drop, tapped on beat 46; the helicopters fly in and work the swarms with the gun idle.
  scene({ id: 'gunships', title: 'Kesh boss rounds: the Gunship Pair (Auto)', map: 'kesh', weapon: 'gunships', boss: true, open: 'pickup', busy: 10, tap: 46, from: 44, to: 54, cam: { from: 'wide', to: 'hits', z: [1, 1.15], move: [46.5, 52] }, caption: ['Auto weapons', 'they fight on their own'] }),
  // Orbital Strike's drop, tapped on beat 56; strikes on the toughest threats. The Citadel's wave 10 (heavies and packs,
  // and a wave long enough for the strikes): The Behemoth Run's boss round cleared 2 s before the cut on Dec 18.
  scene({ id: 'orbital', title: 'The Citadel wave 10: Orbital Strike (Auto)', map: 'citadel', weapon: 'orbital', wave: 10, open: 'pickup', busy: 9, tap: 56, from: 54, to: 64, cam: { from: 'wide', to: 'hits', z: [1, 1.2], move: [56.5, 62] }, caption: ['Unlock new weapons', 'every chapter brings more'] }),
];

/** The end card: the game's mark and wordmark, what is next, the handle. Drawn in the browser, held still. */
async function endCard(browser, file, secs, card = {}) {
  const { top = 'Next: public playtest,', bottom = 'then the App Store', handle = '@50th_ETH' } = card;
  const icon = readFileSync(join(ROOT, 'public', 'icons', 'icon.svg'), 'utf8');
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.setContent(`<!doctype html><html><body style="margin:0;width:1080px;height:1920px;overflow:hidden;background:radial-gradient(ellipse at 50% 42%,#123247 0%,#0a1b27 55%,#050b11 100%);font-family:Inter,'DejaVu Sans',system-ui,sans-serif;color:#eef3f4">
    <div style="position:absolute;left:0;right:0;top:500px;display:flex;flex-direction:column;align-items:center">
      <div style="width:300px;height:300px;border-radius:66px;overflow:hidden;box-shadow:0 0 60px rgba(111,230,255,.35),0 0 0 3px rgba(111,230,255,.5)">${icon.replace('<svg ', '<svg width="300" height="300" ')}</div>
      <div style="margin-top:70px;font-weight:800;font-size:96px;letter-spacing:.2em;padding-left:.2em;color:#eef3f4;text-shadow:0 0 26px rgba(111,230,255,.75),0 0 4px rgba(111,230,255,.9)">STRAITWATCH</div>
      <div style="margin-top:110px;font-weight:800;font-size:64px;line-height:1.25;text-align:center">${top}<br><span style="color:#6fe6ff">${bottom}</span></div>
    </div>
    <div style="position:absolute;left:0;right:0;bottom:300px;text-align:center;font-weight:700;font-size:40px;letter-spacing:.04em;color:#94aab5">${handle}</div>
  </body></html>`);
  const png = file.replace(/\.mp4$/, '.png');
  await page.screenshot({ path: png });
  await page.close();
  ffmpeg(['-loop', '1', '-framerate', '60', '-t', String(secs), '-i', png, '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-r', '60', '-c:a', 'aac', '-b:a', '128k', '-shortest', file]);
}

// ------------------------------------------------------------------- clips
// `t` is the director: t.mark() = where the clip starts (all before is cut),
// t.cue(head, sub, secs) = a caption from now, t.stop() = where it ends.
// Captions fire when the game event happens, so they always match the frame.

const CLIPS = {
  // Menu -> Free Play wave 3 -> real intercepts with the normal gun.
  // The launch clip, scripted for someone who has never seen the game (studio mode, frames mode). Storyboard:
  //   1 Title, game paused: rings on YOUR CARRIER and the CARGO SHIPS. 2 Wave 1: protect the ships; the first missile and the first
  //   supersonic missile are pointed at (pause, ring, label). 3 The upgrade draft, a card ringed. 4 Wave 2, harder: the new
  //   weapon drops (ringed), is loaded, and the carrier is ringed for "hold, then let go". 5 Still in development.
  // VIDEO_EXPLAIN=0 renders the captions-only version of the same footage (no pauses or rings) to compare.
  convoy: {
    title: 'Defend the convoy (studio)',
    studio: true,
    vertical: true,
    takes: 2,
    viewport: { width: 1080, height: 608 },
    async play(page, t) {
      const EXPLAIN = process.env.VIDEO_EXPLAIN !== '0';
      t.maxSeconds = 120;
      await startFreePlay(page, { wave: 1, weapons: [], frequentDrops: false });
      await page.evaluate(() => {
        window.__onlySupplies = true;
        window.__allowWeapon = true;
      });
      await studioBegin(page);
      await studioDealOnDraft(page, 'lance'); // the draft deals the Charge Lance first (studio)
      const k0 = (await kills(page)).kills;
      t.start = t.now();
      const cue = (head, sub, dur) => t.cue(head, sub, dur);
      // A beat: with explain on, pause and point; with it off, the same words as a top caption over live play.
      const beat = async (specs, secs, head, sub) => {
        if (EXPLAIN) await explain(page, specs, secs * 1000);
        else {
          cue(head, sub, secs + 0.4);
          await playFor(page, secs);
        }
      };

      // 1. Title (paused): what you are looking at.
      cue('Straitwatch', "a convoy defence game I'm building", 4.4);
      await beat([{ what: 'carrier', head: 'YOUR CARRIER', sub: 'it defends the convoy' }, { what: 'ship', idx: 0, head: 'CARGO SHIPS', sub: 'keep them alive' }], 4.2, 'Your carrier', 'it defends the cargo ships');

      // 2. Wave 1.
      await studioSpawn(page, 'drone', 2);
      cue('Protect the ships', 'survive every wave', 3.6);
      await playFor(page, 3.2);
      await studioSpawn(page, 'ballistic', 1);
      await waitForThreat(page, 'ballistic', 5);
      await beat([{ what: 'threat', kind: 'ballistic', head: 'ENEMY MISSILE', sub: 'tap it to shoot it down' }], 2.4, 'Enemy missiles', 'tap them to shoot them down');
      cue('Tap to shoot them down', 'before they hit', 3.4);
      await playFor(page, 4.5);
      await studioSpawn(page, 'supersonic', 1);
      await studioDrop(page, 'ammo', 760, 330);
      await waitForThreat(page, 'supersonic', 5);
      await beat([{ what: 'threat', kind: 'supersonic', head: 'SUPERSONIC MISSILE', sub: 'much faster' }], 1.6, 'Supersonic missiles', 'much faster');
      await playFor(page, 3);
      await studioSpawn(page, 'drone', 3);
      await playFor(page, 2.5);
      await studioSpawn(page, 'ballistic', 2);
      await studioDrop(page, 'repair', 900, 320);
      await playFor(page, 3);
      await studioEnd(page);
      for (const w0 = nowMs(); (await state(page))?.phase === 'wave' && nowMs() - w0 < 30000; ) {
        await defend(page, 1);
        await grabSupplies(page);
        await sleep(140);
      }
      if ((await state(page))?.phase !== 'draft') throw new Error('wave 1 did not clear');

      // 3. The upgrade draft.
      await page.waitForSelector('.v2-draft .v2-card', { timeout: 8000 });
      const cards = await page.$$eval('.v2-draft .v2-card', (cs) => cs.map((c) => ({ id: c.dataset.upgrade ?? '', name: c.querySelector('.v2-card-name')?.textContent?.trim() ?? '' })));
      const pickIx = Math.max(0, cards.findIndex((c) => c.id === 'lance'));
      const pickedName = cards[pickIx]?.name || 'New weapon';
      cue('Upgrade your defences', 'the attacks intensify each wave', 5.2);
      if (EXPLAIN) await showLabels(page, [{ what: 'card', idx: pickIx, head: 'PICK AN UPGRADE', sub: 'a new weapon each wave' }]);
      await sleep(3600);
      await hideLabels(page);
      await page.locator('.v2-draft .v2-card').nth(pickIx).click();
      await page.waitForFunction(() => window.__v3.game()?.wave === 2 && window.__v3.game()?.phase === 'wave', null, { timeout: 15000 });
      await studioBegin(page);

      // 4. Wave 2: harder; the new weapon drops and is used.
      await studioSpawn(page, 'drone', 4);
      await playFor(page, 2.2);
      await studioSpawn(page, 'ballistic', 2);
      await studioSpawn(page, 'supersonic', 1);
      await playFor(page, 2.6);
      await studioDropWeapon(page, 740, 320);
      await sleep(250);
      await beat([{ what: 'pickup', head: 'NEW WEAPON', sub: 'tap it to load your gun' }], 2.2, 'New weapon drops', 'tap it to load your gun');
      const wp = await weaponPickup(page);
      if (!wp) throw new Error('the new weapon pickup was gone');
      await page.mouse.click(wp.x, wp.y);
      await sleep(200);
      if ((await state(page))?.weapon == null) throw new Error('the weapon did not load');
      await beat([{ what: 'carrier', head: pickedName.toUpperCase(), sub: 'hold to charge, then let go' }], 2.2, pickedName, 'hold to charge, then let go');
      let shots = 0;
      let lastShot = 0;
      const until = nowMs() + 12000;
      let nextWave = nowMs();
      while (nowMs() < until) {
        if (nowMs() >= nextWave) {
          await studioSpawn(page, 'drone', 4);
          await studioSpawn(page, 'ballistic', 1);
          nextWave = nowMs() + 3600;
        }
        const s = await state(page);
        if (s?.weapon) {
          if (s.ammo > 0 && nowMs() - lastShot > 1100 && (await fireAt(page, s.weapon, nowMs() - lastShot > 2600 ? 1 : 2))) {
            lastShot = nowMs();
            shots++;
          }
        } else await defend(page, 1);
        await grabSupplies(page);
        await sleep(140);
      }

      // 5. Close.
      t.cues.push({ at: t.now() - 4.6, head: 'Still in development', sub: 'Free Play testing soon', dur: 4.8 });
      t.stopAt = t.now() - 0.1;
      const k = (await kills(page)).kills - k0;
      t.score = k + shots * 3;
      t.note(`studio scene (${EXPLAIN ? 'explain beats' : 'captions only'}): ${k} enemies shot down; ${pickedName} fired ${shots} aimed shots; ammo/repair drops and the weapon pickup placed`);
    },
  },

  // A real wave: normal gun, then a railgun pickup the game drops, then beams, then back to normal.
  railgun: {
    title: 'Railgun',
    takes: 4,
    async play(page, t) {
      await startFreePlay(page, { wave: 7, weapons: ['railgun'] });
      const tPlay = t.now();
      // Normal gun until the game drops a railgun pickup with a burst on the water. The clip
      // then starts ~5 s earlier (the footage is already recorded), so the lead-in is real play.
      let pk = null;
      let tCue = 0;
      for (let attempt = 0; attempt < 6 && !pk; attempt++) {
        await playUntil(page, async () => t.now() - tPlay > 5 && !!(await weaponPickup(page)), { limit: 60 });
        // The pickup floats for about 7 s: give a burst up to 2.5 s to come out over the water, then take it either way.
        const w0 = nowMs();
        while ((nowMs() - w0) / 1000 < 2.5 && (await fieldThreats(page)) < 2 && (await weaponPickup(page))) {
          await defend(page, 1);
          await sleep(140);
        }
        if (!(await weaponPickup(page))) continue; // it expired meanwhile: wait for the next drop
        tCue = t.now();
        t.cue('Weapons drop as pickups', 'tap one to grab it', 1.4);
        const c0 = nowMs();
        await playUntil(page, async () => sinceS(c0) > 1.2, { limit: 6 });
        pk = await weaponPickup(page);
        if (!pk) t.cues.pop(); // gone before it could be tapped: this attempt's caption is not used
      }
      if (!pk) throw new Error('no weapon pickup could be tapped in time');
      t.start = Math.max(tPlay, tCue - 3.6);
      t.cues.unshift({ at: t.start + 0.2, head: 'Tap a missile to intercept it', sub: 'normal main gun', dur: 3.4 });
      await page.mouse.click(pk.x, pk.y);
      await sleep(150);
      const loaded = await state(page);
      if (loaded?.weapon !== 'railgun') throw new Error(`railgun not loaded (${loaded?.weapon})`);
      t.cue('Railgun loaded for 15 seconds', 'every tap fires a beam', 3.5);
      // Beams at real threats until the 15 s run out and the gun reverts.
      let shots = 0;
      let hits = 0;
      const k0 = (await kills(page)).kills;
      const l0 = nowMs();
      let lastBeam = nowMs();
      let worstGap = 0;
      while (sinceS(l0) < 17) {
        const s = await state(page);
        if (!s || s.weapon !== 'railgun') break;
        worstGap = Math.max(worstGap, sinceS(lastBeam));
        const n = s.ammo > 0 ? await fireAt(page, 'railgun', sinceS(lastBeam) > 1.5 ? 1 : 2) : 0;
        if (n) {
          shots++;
          hits += n;
          lastBeam = nowMs();
        }
        await sleep(300);
      }
      worstGap = Math.max(worstGap, sinceS(lastBeam));
      t.score = hits * 2 - worstGap * 3;
      t.cue('Then it goes back to the normal gun', null, 3);
      await playUntil(page, async (s) => s > 3);
      t.note(`railgun: longest gap ${worstGap.toFixed(1)}s, ${shots} beams, ${hits} threats lined up in the beams, ${(await kills(page)).kills - k0} threats gone while loaded`);
      t.stop();
    },
  },

  // Three different weapons the game dropped, each used on real threats.
  arsenal: {
    title: 'Arsenal',
    takes: 4,
    async play(page, t) {
      await startFreePlay(page, { wave: 7, weapons: ['airstrike', 'thermo', 'well'] });
      const tPlay = t.now();
      const k0 = (await kills(page)).kills;
      const seen = [];
      let tFirst = null;
      let lastLoad = nowMs() - 2000;
      let shots = 0;
      let hits = 0;
      let lastShot = 0;
      const m0 = nowMs();
      // Normal gun, and whichever of the three weapons the game drops next. Load each on a real
      // threat count, then fire only where it will hit. Different weapons only.
      while (seen.length < 3 && sinceS(m0) < 70 && (tFirst === null || t.now() - tFirst < 17.5)) {
        const s = await state(page);
        if (s?.phase !== 'wave') break;
        const field = await fieldThreats(page);
        if (s?.weapon) {
          const n = s.ammo > 0 && nowMs() - lastShot > 1000 ? await fireAt(page, s.weapon, s.weapon === 'airstrike' ? 1 : 2) : 0;
          if (n) {
            lastShot = nowMs();
            shots++;
            hits += n;
          }
        } else {
          await defend(page, 2);
        }
        await grabSupplies(page);
        const pk = nowMs() - lastLoad > 3600 && field >= 2 && t.now() - tPlay > 5 ? await weaponPickup(page) : null;
        if (pk && !seen.includes(pk.weapon)) {
          await page.mouse.click(pk.x, pk.y);
          await sleep(120);
          const w = (await state(page))?.weapon;
          if (w) {
            seen.push(w);
            if (tFirst === null) tFirst = t.now();
            lastLoad = nowMs();
            lastShot = 0;
            const [head, sub] = NAMES[w] ?? [w, null];
            t.cue(head, sub, 3.2);
          }
        }
        await sleep(140);
      }
      if (tFirst === null) throw new Error('no weapon was loaded');
      t.start = Math.max(tPlay, tFirst - 4);
      t.cues.unshift({ at: t.start + 0.2, head: 'Tap a missile to intercept it', sub: 'normal main gun', dur: 3.3 });
      const kk = (await kills(page)).kills - k0;
      t.score = hits + 8 * seen.length;
      t.note(`loaded ${seen.join(', ')}; ${shots} shots aimed at ${hits} threats; ${kk} threats gone`);
      // End on the action, before the wave-cleared banner takes the screen.
      if ((await state(page))?.phase === 'wave') await sleep(1000);
      else t.cues = t.cues.filter((c) => c.at < t.now() - 0.6);
      t.stop();
      t.stopAt -= (await state(page))?.phase === 'wave' ? 0 : 0.9;
    },
  },

  // A short cut built on the Dec 11 video study (three clips that took off): open on the result, something moving every
  // second, the camera close with a jolt every 2 to 3 s, under 10 s, from the first shot, and no words burned in (the one
  // line goes in the post's caption). One natural wave 8 on Sowers' Reach's pack ice with the big weapons.
  short1: {
    title: 'Short: one wave, from the first shot',
    vertical: true,
    takes: 3,
    viewport: { width: 1080, height: 608 },
    async play(page, t) {
      t.maxSeconds = 9.5;
      t.zoom = 1.45;
      t.hits = [];
      await startFreePlay(page, { wave: 8, weapons: ['thermo', 'airstrike', 'railgun'], map: 'sowers' });
      // No words on screen: the new-player tips and the call-out cards are hidden (the play is the same).
      await page.addStyleTag({ content: '.v3-tip, .v2-alerts, .v2-hud-lost { display: none !important; }' });
      const tPlay = t.now();
      let loaded = null;
      while (!loaded) {
        if (t.now() - tPlay > 70) throw new Error('no weapon dropped');
        await playUntil(page, async () => t.now() - tPlay > 3 && !!(await weaponPickup(page)) && (await fieldThreats(page)) >= 3, { limit: 70 });
        const pk = await weaponPickup(page);
        if (!pk) continue;
        await page.mouse.click(pk.x, pk.y);
        await sleep(120);
        loaded = (await state(page))?.weapon ?? null;
      }
      // The clip opens on the first shot that takes out two or more.
      let shots = 0;
      let hits = 0;
      for (const w0 = nowMs(); !shots && nowMs() - w0 < 6000; ) {
        const n = await fireAt(page, loaded, 2);
        if (n) {
          t.start = t.now() - 0.15;
          t.hits.push(t.now());
          shots++;
          hits += n;
        } else {
          await defend(page, 1);
          await sleep(100);
        }
      }
      if (!shots) throw new Error('the loaded weapon never had a shot worth taking');
      // Then a shot every 1.5 to 2.5 s (each one a flash and a jolt), the main gun between, and a new weapon taken when one drops.
      let last = t.now();
      while (t.now() - t.start < 9.5) {
        const s = await state(page);
        if (s?.phase !== 'wave') break;
        const gap = t.now() - last;
        if (s?.weapon && s.ammo > 0 && gap > 1.5) {
          const n = await fireAt(page, s.weapon, gap > 2.5 ? 1 : 2);
          if (n) {
            t.hits.push(t.now());
            shots++;
            hits += n;
            last = t.now();
          }
        } else if (!s?.weapon) {
          const pk = await weaponPickup(page);
          if (pk) {
            await page.mouse.click(pk.x, pk.y);
            await sleep(120);
          } else {
            const n = await defend(page, 1);
            if (n && gap > 2.5) {
              t.hits.push(t.now());
              last = t.now();
            }
          }
        } else await defend(page, 1);
        await sleep(90);
      }
      t.stopAt = Math.min(t.now(), t.start + 9.5);
      // Every gap between jolts under 3 s scores best.
      const gaps = t.hits.slice(1).map((x, i) => x - t.hits[i]);
      t.score = hits + shots - 4 * gaps.filter((g) => g > 3).length;
      t.note(`short: natural wave 8 on Sowers' Reach, the game dropped ${loaded}; ${shots} shots at ${hits} threats; jolts at ${t.hits.map((x) => (x - t.start).toFixed(1)).join(', ')} s`);
    },
  },

  // Devlog #1: the hook, V1, V2 and V3 (each its own recording), then the end card. See DEVLOG1.
  devlog1: {
    title: 'Devlog #1: V1 -> V2 -> V3',
    vertical: true,
    segments: DEVLOG1,
    endSeconds: 3.2,
  },

  // The beta launch trailer: seven scenes, hard cuts, the end card, and the game's own music and sounds. See TRAILER.
  trailer: {
    title: 'Beta launch trailer',
    vertical: true,
    segments: TRAILER,
    fps: 60,
    endSeconds: 2.5, // four beats
    endCard: { top: 'Free beta, out now', bottom: 'Play it in your browser', handle: '@CalvinBuilding' },
    music: 'battle.intense.1',
  },
};

// ---------------------------------------------------------------- recording

async function serve() {
  if (!existsSync(join(ROOT, 'dist', 'v3.html'))) {
    console.log('building the game (dist/ missing)...');
    const b = spawnSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit' });
    if (b.status) throw new Error('build failed');
  }
  const proc = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`http://localhost:${PORT}/v3.html`)).ok) return proc;
    } catch {
      // not up yet
    }
    await sleep(250);
  }
  proc.kill();
  throw new Error('preview server did not start');
}

/**
 * Two ways to capture the page:
 *  - Playwright's recordVideo: a fixed 25 fps screen grab (simple, but steppy on fast motion).
 *  - 'cdp': Chromium's own frame stream (about 60 fps, each frame with its real timestamp),
 *    laid out on a constant 60 fps timeline by ffmpeg. Smooth; use it for fast scenes.
 * A clip picks with `capture: 'cdp'`, or set VIDEO_CAPTURE=cdp for all.
 */
async function recordTake(browser, name, clip, take) {
  const mode = process.env.VIDEO_CAPTURE ?? clip.capture ?? 'frames';
  const cdpMode = mode === 'cdp';
  const framesMode = mode === 'frames';
  const dir = join(WORK, `${name}-${take}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const vp = clip.viewport ?? { width: W, height: H };
  // Frames mode (the smooth one): the browser draws a frame only when told to, with an exact timestamp, so the game steps exactly
  // 1/60 s per frame and nothing can be dropped, however slow the machine is. See the README.
  const fbrowser = framesMode
    ? await chromium.launch({ executablePath: findHeadlessShell(), args: ['--no-sandbox', '--enable-begin-frame-control', '--run-all-compositor-stages-before-draw', '--disable-new-content-rendering-timeout', '--disable-threaded-animation', '--disable-threaded-scrolling', '--disable-checker-imaging', '--disable-image-animation-resync'] })
    : null;
  // clip.scale: the page's pixel density, if a clip sets one.
  const ctx = await (fbrowser ?? browser).newContext({ viewport: vp, ...(clip.scale ? { deviceScaleFactor: clip.scale } : {}), ...(cdpMode || framesMode ? {} : { recordVideo: { dir, size: { width: W, height: H } } }) });
  const page = await ctx.newPage();
  page.__frames = framesMode;
  const t0 = Date.now();
  let nframes = 0;
  const now = framesMode ? () => nframes / 60 : () => (nowMs() - t0) / 1000;
  const shots = [];
  let firstShotAt = -1;
  let pumping = false;
  let pump = null;
  if (framesMode) {
    const fcdp = await ctx.newCDPSession(page);
    await fcdp.send('HeadlessExperimental.enable');
    await fcdp.send('Performance.enable');
    const ticks0 = (await fcdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'Timestamp').value * 1000;
    const FR = 1000 / 60;
    let lastShot = null;
    mkdirSync(join(dir, 'f'), { recursive: true });
    pumping = true;
    VCLOCK = () => nframes;
    pump = (async () => {
      while (pumping) {
        try {
          const r = await fcdp.send('HeadlessExperimental.beginFrame', { frameTimeTicks: ticks0 + nframes * FR, interval: FR, screenshot: { format: 'jpeg', quality: 90 } });
          if (r.screenshotData) lastShot = r.screenshotData; // a frame with nothing changed returns no image: it is the previous one
          if (lastShot) {
            if (firstShotAt < 0) firstShotAt = nframes;
            // Each frame goes to disk as it is drawn (a scene can run a minute or more before its first shot, and that
            // much video held in memory runs the runner short). The game's clock waits for the write.
            writeFileSync(join(dir, 'f', `${String(shots.length).padStart(6, '0')}.jpg`), Buffer.from(lastShot, 'base64'));
            shots.push(1);
          }
          nframes++;
        } catch {
          await new Promise((r) => setTimeout(r, 20));
        }
      }
    })();
  }
  const t = { now, studio: !!clip.studio, vertical: !!clip.vertical, cuts: [], start: 0, stopAt: null, score: 0, notes: [], cues: [], mark: () => (t.start = now()), stop: () => (t.stopAt = now()), note: (n) => t.notes.push(n), cue: (head, sub, dur) => t.cues.push({ at: now(), head, sub, dur }) };
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  const frames = [];
  let cdp = null;
  if (cdpMode) {
    mkdirSync(join(dir, 'f'), { recursive: true });
    cdp = await ctx.newCDPSession(page);
    // Frames are only buffered while the scene plays (no disk work competing with the game); written afterwards.
    cdp.on('Page.screencastFrame', (f) => {
      frames.push({ data: f.data, ts: f.metadata.timestamp });
      cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: vp.width, maxHeight: vp.height, everyNthFrame: 1 });
  }

  let failed = null;
  try {
    await clip.play(page, t);
  } catch (e) {
    failed = e;
  }
  const end = t.stopAt ?? now();
  let raw;
  let rebuild = null;
  let fps = 30;
  let offset = 0; // seconds between the director's clock and the first captured frame
  if (framesMode) {
    pumping = false;
    await pump;
    VCLOCK = null;
    await ctx.close();
    await fbrowser.close();
    if (shots.length < 10) throw new Error('frames mode produced no frames');
    raw = join(dir, `${name}.mkv`);
    // The raw video starts half a second before the clip does (the warm-up before the first shot is never shown, and
    // across a trailer's eighteen takes it would fill the runner's disk).
    const skip = Math.max(0, Math.min(shots.length - 10, Math.round((t.start - 0.6) * 60) - firstShotAt));
    ffmpeg(['-framerate', '60', '-start_number', String(skip), '-i', join(dir, 'f', '%06d.jpg'), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', raw]);
    rmSync(join(dir, 'f'), { recursive: true, force: true }); // the raw video holds them now
    t.notes.push(`frames mode: ${shots.length} frames, every one exactly 1/60 s of game time (no dropped or repeated frames)`);
    fps = 60;
    offset = (firstShotAt + skip) / 60;
  } else if (cdpMode) {
    await cdp.send('Page.stopScreencast').catch(() => {});
    {
      const gaps = frames.slice(1).map((f, i) => (f.ts - frames[i].ts) * 1000);
      const raf = await page.evaluate(() => window.__vc.dt.slice(5)).catch(() => []);
      const q = (a, p) => [...a].sort((x, y) => x - y)[Math.floor(a.length * p)] ?? 0;
      const stalls = gaps.map((x, i) => [x, (frames[i].ts - frames[0].ts - (t.start - (frames[0].ts - t0 / 1000)))]).filter(([x]) => x > 50).map(([x, at]) => `${at.toFixed(0)}s:${x.toFixed(0)}ms`);
      t.notes.push(`stalls over 50ms (clip time): ${stalls.join(' ') || 'none'}`);
      t.notes.push(`capture: ${frames.length} frames, gaps p50 ${q(gaps, 0.5).toFixed(1)} p95 ${q(gaps, 0.95).toFixed(1)} max ${Math.max(0, ...gaps).toFixed(0)} ms, ${gaps.filter((x) => x > 25).length} over 25ms; game rAF p50 ${q(raf, 0.5).toFixed(1)} p95 ${q(raf, 0.95).toFixed(1)} ms, ${raf.filter((x) => x > 25).length}/${raf.length} over 25ms`);
    }
    await ctx.close();
    if (frames.length < 10) throw new Error('screencast produced no frames');
    // Every frame must be exactly the viewport's size (an odd one out would stop the encoder): read each JPEG's size and drop strays.
    const jpegSize = (b) => {
      for (let i = 2; i < b.length - 9; ) {
        if (b[i] !== 0xff) { i++; continue; }
        const m = b[i + 1];
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
        i += 2 + b.readUInt16BE(i + 2);
      }
      return [0, 0];
    };
    const sized = frames.filter((f) => {
      const [w, h] = jpegSize(Buffer.from(f.data, 'base64'));
      return w === vp.width && h === vp.height;
    });
    if (sized.length !== frames.length) t.notes.push(`dropped ${frames.length - sized.length} frames of the wrong size`);
    frames.length = 0;
    frames.push(...sized);
    frames.forEach((f, i) => {
      f.file = join(dir, 'f', `${String(i).padStart(6, '0')}.jpg`);
      writeFileSync(f.file, Buffer.from(f.data, 'base64'));
      f.data = null;
    });
    // A constant 60 fps timeline: each frame is held until the next one arrives.
    // The game renders at an even 60 fps (its own frame timer shows it), but the capture's timestamps jitter a few
    // milliseconds, and laying frames out by those timestamps turns the jitter into repeated frames followed by a jump.
    // So frames go on an even 1/60 s grid, in order; only a real hole (a frame or more missing) gets extra time.
    const FRAME = 1 / 60;
    const holeMs = 28;
    const writeList = (arr) => {
      const list = arr.map((f) => `file '${f.file}'\nduration ${(f.dur ?? FRAME).toFixed(6)}`).join('\n') + `\nfile '${arr.at(-1).file}'\n`;
      writeFileSync(join(dir, 'list.txt'), list);
    };
    raw = join(dir, `${name}.mkv`);
    const build = () => ffmpeg(['-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=60', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', raw]);
    // The capture stream drops a handful of frames at a time now and then (a Chromium headless quirk; the game keeps
    // running at 60 fps through them). A plain constant-60 fps version is made now, so takes can be judged. The kept take
    // is rebuilt with ONLY those holes filled by motion interpolation (every other frame is untouched, so nothing else
    // can smear or jump): see record().
    const holeAt = frames.map((f, i) => (frames[i + 1] ? (frames[i + 1].ts - f.ts) * 1000 : 0)).map((ms, i) => (ms > holeMs && ms <= 100 ? i : -1)).filter((i) => i >= 0);
    const longHoles = frames.filter((f, i) => frames[i + 1] && frames[i + 1].ts - f.ts > 0.1).length;
    t.notes.push(`capture holes: ${holeAt.length} short (${holeMs}-100 ms, filled), ${longHoles} long (held)`);
    const base = t0 / 1000;
    const cutEnds = t.cuts.map(([, b]) => b);
    const inClip = frames.filter((f, i) => {
      if (!(frames[i + 1] && frames[i + 1].ts - f.ts > 0.1)) return false;
      const x = f.ts - base; // director clock
      if (x < t.start || x > (t.stopAt ?? Infinity)) return false;
      return !t.cuts.some(([a, b]) => x >= a - 1 && x <= b + 3.5); // the cleared banner and draft screen are static anyway
    }).length;
    t.notes.push(`long holes (over 100 ms) inside the clip: ${inClip}`);
    t.score -= holeAt.length * 0.2 + inClip * 8 + longHoles * 0.5; // between near-equal takes, prefer the smoother capture
    // The plain version (for judging takes): even frames, and a hole simply holds the frame before it.
    // (A hole over 100 ms is held: motion interpolation cannot span fast movement, and a wrong fill looks like a jump.)
    frames.forEach((f, i) => (f.dur = holeAt.includes(i) || (frames[i + 1] && frames[i + 1].ts - f.ts > 0.1 && frames[i + 1].ts - f.ts < 1) ? frames[i + 1].ts - f.ts : FRAME));
    writeList(frames);
    build();
    rebuild = holeAt.length && process.env.VIDEO_FILL !== '0'
      ? () => {
          const hd = join(dir, 'h');
          mkdirSync(hd, { recursive: true });
          const out = [];
          frames.forEach((f, i) => {
            if (!holeAt.includes(i)) {
              const gapS = frames[i + 1] ? frames[i + 1].ts - f.ts : 0;
              out.push({ ...f, dur: gapS > 0.1 && gapS < 1 ? gapS : FRAME });
              return;
            }
            out.push({ ...f, dur: FRAME });
            const gap = frames[i + 1].ts - f.ts;
            const n = Math.round(gap * 60) - 1; // the in-between frames a 60 fps timeline needs here
            const lst = join(hd, `${i}.txt`);
            writeFileSync(lst, `file '${f.file}'\nduration ${gap.toFixed(5)}\nfile '${frames[i + 1].file}'\nduration 0.01667\nfile '${frames[i + 1].file}'\n`);
            ffmpeg(['-f', 'concat', '-safe', '0', '-i', lst, '-vf', 'minterpolate=fps=60:mi_mode=mci:mc_mode=obmc:me_mode=bidir:me=hexbs:vsbmc=0', '-q:v', '2', join(hd, `${i}-%03d.jpg`)]);
            for (let k = 1; k <= n; k++) {
              const file = join(hd, `${i}-${String(k + 1).padStart(3, '0')}.jpg`); // output 1 is the frame itself
              if (existsSync(file)) out.push({ file, ts: f.ts + k / 60, dur: FRAME });
            }
          });
          writeList(out);
          build();
        }
      : null;
    fps = 60;
    offset = frames[0].ts - t0 / 1000;
  } else {
    const video = page.video();
    await ctx.close();
    raw = join(dir, `${name}.webm`);
    renameSync(await video.path(), raw);
  }
  return { raw, t, end, failed, errors, take, fps, offset, rebuild };
}

/** Record `clip.takes` real runs (the game's waves are random) and keep the best-scoring one. */
async function record(browser, name, clip) {
  const takes = Number(process.env.VIDEO_TAKES ?? clip.takes ?? 1);
  let best = null;
  for (let i = 1; i <= takes; i++) {
    const r = await recordTake(browser, name, clip, i);
    const tag = r.failed ? `failed: ${r.failed.message}` : `score ${r.t.score}`;
    // A failed take of a composite segment leaves a sheet of what it saw (a frame every 4 s), to fix its driver from.
    if (r.failed && clip.id && existsSync(r.raw)) {
      try {
        ffmpeg(['-i', r.raw, '-vf', 'fps=1/4,scale=320:-2,tile=6x5:padding=4', '-frames:v', '1', '-q:v', '4', join(OUT, `debug-${name}-take${i}.jpg`)]);
      } catch {
        // best effort
      }
    }
    console.log(`  take ${i}/${takes}: ${tag}${r.t.notes.length ? ` (${r.t.notes.join('; ')})` : ''}`);
    if (r.errors.length) console.warn(`  page errors: ${r.errors.join(' | ')}`);
    if (!r.failed && (!best || r.t.score > best.t.score)) best = r;
  }
  if (!best) throw new Error(`${name}: every take failed`);
  console.log(`  keeping take ${best.take}`);
  if (best.rebuild) {
    console.log('  filling capture holes by motion interpolation (the slow step)...');
    best.rebuild();
  }
  return best;
}

// ---------------------------------------------------------------- encoding

const esc = (s) => s.replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\u2019").replace(/%/g, '\\%');

/** drawtext chain for the cues, shifted onto the trimmed clock. y/size/offsets differ per layout. */
function captionFilters(cues, start, { headSize, subSize, yHead, ySub, boxPad }) {
  const out = [];
  for (const [i, c] of cues.entries()) {
    const a = Math.max(0, c.at - start);
    const next = cues[i + 1] ? Math.max(0, cues[i + 1].at - start) - 0.15 : Infinity;
    const b = Math.min(a + c.dur, next);
    const en = `enable='between(t,${a.toFixed(2)},${b.toFixed(2)})'`;
    const fade = c.noFade ? '' : `:alpha='min(1,(t-${a.toFixed(2)})/0.25)'`;
    const common = `fontfile='${FONT}':fontcolor=white:${en}${fade}:x=(w-text_w)/2:shadowcolor=black@0.8:shadowx=0:shadowy=3`;
    out.push(`drawtext=text='${esc(c.head)}':fontsize=${headSize}:y=${yHead}:box=1:boxcolor=0x0a1620@0.72:boxborderw=${boxPad}:${common}`);
    for (const [li, line] of (c.sub ? c.sub.split('|') : []).entries()) {
      out.push(`drawtext=text='${esc(line)}':fontsize=${subSize}:y=${ySub}+${Math.round(li * subSize * 1.35)}:fontcolor=0x8fe3ff:${en}${fade}:x=(w-text_w)/2:fontfile='${FONT}':shadowcolor=black@0.8:shadowx=0:shadowy=2`);
    }
  }
  return out;
}

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status) throw new Error('ffmpeg failed');
}

function encode(name, { raw, t, end, fps = 30, offset = 0 }, { file = join(OUT, `${name}-9x16.mp4`), fadeOut: fade = true, json = join(OUT, `${name}.captions.json`) } = {}) {
  const start = Math.max(0, t.start - (t.studio ? 0 : 0.1));
  t.cues = t.cues.map((c) => (c.atStart ? { ...c, at: start } : c)); // a label from the clip's first frame
  t.cues = t.cues.filter((c) => c.at >= start); // nothing from before the clip starts
  const rawDur = Math.min(end - start + (t.studio ? 0.3 : 0.6), (t.maxSeconds ?? 25) + t.cuts.reduce((x, [a, b]) => x + (b - a), 0));
  // Cuts (seconds on the director's clock) are taken out of the video; later captions move up to match.
  const cuts = t.cuts.map(([a, b]) => [Math.max(a, start), Math.min(b, start + rawDur)]).filter(([a, b]) => b > a);
  const cutBefore = (x) => cuts.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(x, b) - a), 0);
  const m = (x) => x - cutBefore(x);
  t.cues = t.cues.map((c) => ({ ...c, at: m(c.at), dur: Math.max(2.8, m(c.at + c.dur) - m(c.at)) })); // never on screen for less than 2.8 s
  const mStart = m(start);
  const dur = rawDur - cuts.reduce((x, [a, b]) => x + (b - a), 0);
  const tail = Math.max(0, dur - 0.6);
  const cutFilter = cuts.length ? [`select='not(${cuts.map(([a, b]) => `between(t,${(a - start).toFixed(3)},${(b - start).toFixed(3)})`).join('+')})'`, `setpts=N/(${fps}*TB)`] : [];
  // Silent AAC track: X's uploader and some players reject video with no audio stream.
  const silent = ['-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100'];
  const enc = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-r', String(fps), '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart'];
  const fadeOut = fade ? `fade=t=out:st=${tail.toFixed(2)}:d=0.6` : 'null';
  const base = ['-ss', Math.max(0, start - offset).toFixed(3), '-t', rawDur.toFixed(3), '-i', raw];
  // A trailer shot is exactly its length in frames, so the cuts stay on the music's beat (a short take holds its last frame).
  const nShot = t.shot ? Math.round(t.shot.seconds * fps) : 0;
  if (t.shot) t.rawWidth = Number(spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width', '-of', 'csv=p=0', raw], { encoding: 'utf8' }).stdout.trim()) || null;

  // 16:9
  const land = captionFilters(t.cues, mStart, { headSize: 40, subSize: 24, yHead: 'h*0.80', ySub: 'h*0.80+62', boxPad: 14 });
  if (!t.vertical) ffmpeg([...base, ...silent, '-vf', [`fps=${fps}`, ...cutFilter, ...land, fadeOut].join(','), ...enc, join(OUT, `${name}-16x9.mp4`)]);

  // 9:16: sharp game in the middle band over a blurred, zoomed copy of itself.
  const vert = captionFilters(t.cues, mStart, { headSize: 62, subSize: 38, yHead: 'h*0.17', ySub: 'h*0.17+112', boxPad: 22 });
  const graph = [
    `[0:v]${[`fps=${fps}`, ...cutFilter, ...(nShot ? ['tpad=stop_mode=clone:stop_duration=2'] : [])].join(',')},split=2[a][b]`,
    `[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=28:4,eq=brightness=-0.12[bg]`,
    t.shot ? shotFilter(t, t.vp ?? { width: W, height: H }, fps) : fgFilter(t, m, mStart),
    `[bg][fg]overlay=0:(H-h)/2[v0]`,
    `[v0]${[...vert, fadeOut].join(',')}[v]`,
  ].join(';');
  const timeline = t.cues.map((c, i) => {
    const a = Math.max(0, c.at - mStart);
    const next = t.cues[i + 1] ? Math.max(0, t.cues[i + 1].at - mStart) - 0.15 : Infinity;
    return { from: +a.toFixed(1), to: +Math.min(a + c.dur, next, dur).toFixed(1), headline: c.head, sub: c.sub ?? null };
  });
  if (json) writeFileSync(json, JSON.stringify({ seconds: +dur.toFixed(1), studio: !!t.studio, notes: t.notes, captions: timeline }, null, 2));
  ffmpeg([...base, ...silent, '-filter_complex', graph, '-map', '[v]', '-map', '1:a', ...(nShot ? ['-frames:v', String(nShot)] : []), ...enc, file]);
  return nShot ? nShot / fps : dur;
}

/**
 * The sharp game band of a 9:16 frame. A clip with `t.zoom` (the short cuts) shows the game closer, `zoom` times the
 * band's width, cropped to the frame; each moment in `t.hits` (director's clock) gets a white flash (0.07 s) and a
 * camera shake (0.25 s) on top of the game's own, so something jolts every couple of seconds.
 */
function fgFilter(t, m, mStart) {
  const z = t.zoom ?? 1;
  const at = (t.hits ?? []).map((x) => m(x) - mStart).filter((x) => x >= 0);
  const within = (d) => (at.length ? at.map((a) => `between(t,${a.toFixed(3)},${(a + d).toFixed(3)})`).join('+') : '0');
  if (z === 1 && !at.length) return `[b]scale=1080:-2[fg]`;
  const w = Math.round((1080 * z) / 2) * 2;
  const shake = at.length ? `+if(${within(0.25)},14*sin(t*95),0)` : '';
  const shakeY = at.length ? `+if(${within(0.25)},9*cos(t*83),0)` : '';
  const flash = at.length ? `,eq=brightness=0.32:enable='${within(0.07)}'` : '';
  // A little height is kept back so the shake has room inside the scaled frame.
  return `[b]scale=${w}:-2,crop=1080:ih-24:x='(iw-1080)/2${shake}':y='12${shakeY}'${flash}[fg]`;
}

/**
 * A sound track from the game's own audio (public/v3/audio, all made for the game, CC0: see its CREDITS.json): the music
 * under the whole clip, each weapon's sound where it fired and a hit where threats went down. Replaces the silent track.
 */
function scoreAudio(file, total, parts, music) {
  const AUD = join(ROOT, 'public', 'v3', 'audio');
  const cue = (c) => [1, 2, 3].map((v) => join(AUD, `${c}.${v}.m4a`)).find(existsSync);
  const events = [];
  let at = 0;
  for (const p of parts) {
    for (const f of p.fx ?? []) if (cue(f.cue)) events.push({ file: cue(f.cue), s: at + f.s });
    at += p.dur;
  }
  const lastHit = [];
  const kept = events.filter((e) => {
    if (lastHit.some((x) => Math.abs(x - e.s) < 0.12)) return false; // no pile-ups of the same moment
    lastHit.push(e.s);
    return true;
  });
  const inputs = ['-i', file, '-stream_loop', '-1', '-i', join(AUD, `${music}.m4a`), ...kept.flatMap((e) => ['-i', e.file])];
  const fl = [`[1:a]atrim=0:${total.toFixed(2)},aformat=channel_layouts=stereo,volume=0.8,afade=t=out:st=${Math.max(0, total - 0.8).toFixed(2)}:d=0.8[m]`];
  kept.forEach((e, i) => {
    const ms = Math.round(e.s * 1000);
    fl.push(`[${i + 2}:a]aformat=channel_layouts=stereo,adelay=${ms}|${ms},volume=1.1[e${i}]`);
  });
  fl.push(`[m]${kept.map((_, i) => `[e${i}]`).join('')}amix=inputs=${kept.length + 1}:normalize=0:duration=first,alimiter=limit=0.9[a]`);
  const tmp = file.replace(/\.mp4$/, '.scored.mp4');
  ffmpeg([...inputs, '-filter_complex', fl.join(';'), '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', tmp]);
  renameSync(tmp, file);
}

// ---------------------------------------------------------------- composite clips (devlog)

/**
 * A clip made of segments (`clip.segments`, each recorded like a clip of its own and kept at its best take), cut
 * together hard with an end card. Writes <name>-9x16.mp4 (under 30 MB), <name>-9x16-small.mp4 (under 10 MB, for
 * uploading from a browser), <name>-contact.jpg (a frame every 2 s with its time) and <name>.beats.json.
 * VIDEO_ONLY=v1,v2 renders just those segments, each to its own <name>-<id>-9x16.mp4, to check a driver quickly.
 */
async function composite(browser, name, clip) {
  const list = (process.env.VIDEO_ONLY ?? '').split(',').filter(Boolean);
  const only = list.length ? list : null;
  const parts = [];
  const failed = [];
  for (const seg of clip.segments) {
    if (only && !only.includes(seg.id)) continue;
    console.log(`  segment ${seg.id} (${seg.title})...`);
    let rec;
    try {
      rec = await record(browser, `${name}-${seg.id}`, seg);
    } catch (e) {
      failed.push(`${seg.id}: ${e.message}`); // keep going, so one run shows every segment's state
      continue;
    }
    const file = only ? join(OUT, `${name}-${seg.id}-9x16.mp4`) : join(WORK, `${name}-${seg.id}.mp4`);
    const dur = encode(`${name}-${seg.id}`, { ...rec, fps: clip.fps ?? 30 }, { file, fadeOut: false, json: null });
    // The game's own sounds where the scene's weapon fired and threats went down (seconds from the segment's first frame).
    const st = Math.max(0, rec.t.start - 0.1);
    const fx = (rec.t.fx ?? []).map((f) => ({ cue: f.cue, s: f.at - st })).filter((f) => f.s >= 0 && f.s < dur);
    parts.push({ id: seg.id, title: seg.title, file, dur, notes: rec.t.notes, fx });
  }
  if (failed.length) throw new Error(`${name}: ${failed.join('; ')}`);
  if (only) {
    writeFileSync(join(OUT, `${name}.segments.json`), JSON.stringify(parts.map(({ file, ...p }) => p), null, 2));
    return parts.reduce((s, p) => s + p.dur, 0);
  }
  const ec = clip.endCard ?? {};
  const end = { id: 'end', title: `End card: ${ec.top ?? 'Next: public playtest,'} ${ec.bottom ?? 'then the App Store'}`, file: join(WORK, `${name}-end.mp4`), dur: clip.endSeconds ?? 3.2, notes: ['a still card'] };
  await endCard(browser, end.file, end.dur, ec);
  parts.push(end);

  // Hard cuts, one encode. The full file is capped at 4 Mbit/s so it stays under 30 MB.
  const out = join(OUT, `${name}-9x16.mp4`);
  const inputs = parts.flatMap((p) => ['-i', p.file]);
  const join_ = `${parts.map((_, i) => `[${i}:v]setsar=1,fps=60[v${i}];`).join('')}${parts.map((_, i) => `[v${i}][${i}:a]`).join('')}concat=n=${parts.length}:v=1:a=1[v][a]`;
  ffmpeg([...inputs, '-filter_complex', join_, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-maxrate', '4M', '-bufsize', '8M', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-r', '60', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out]);
  const total = parts.reduce((s, p) => s + p.dur, 0);
  if (clip.music) scoreAudio(out, total, parts, clip.music);

  // The small copy: 30 fps, two passes, at about half the full copy's bit rate, and never past about 9 MB.
  const small = join(OUT, `${name}-9x16-small.mp4`);
  const fullKbps = (statSync(out).size * 8) / total / 1000;
  const kbps = Math.floor(Math.min((9.0 * 8 * 1024 * 1024) / total / 1000, fullKbps * 0.55)) - 64;
  const pass = join(WORK, `${name}-pass`);
  const common = ['-i', out, '-vf', 'fps=30', '-c:v', 'libx264', '-preset', 'slow', '-b:v', `${kbps}k`, '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-passlogfile', pass];
  ffmpeg([...common, '-pass', '1', '-an', '-f', 'null', '/dev/null']);
  ffmpeg([...common, '-pass', '2', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', small]);

  // Contact sheet: one frame every 2 s, each with its time.
  const n = Math.ceil(total / 2);
  const cols = 6;
  ffmpeg(['-i', out, '-vf', `fps=1/2,scale=270:-2,drawtext=fontfile='${FONT}':text='%{pts\\:hms}':fontsize=22:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=6:x=8:y=8,tile=${cols}x${Math.ceil(n / cols)}:padding=6:margin=6:color=0x101820`, '-frames:v', '1', '-q:v', '3', join(OUT, `${name}-contact.jpg`)]);

  let at = 0;
  const beats = parts.map((p) => {
    const b = { beat: p.title, from: +at.toFixed(2), to: +(at + p.dur).toFixed(2), notes: p.notes };
    at += p.dur;
    return b;
  });
  writeFileSync(join(OUT, `${name}.beats.json`), JSON.stringify({ seconds: +total.toFixed(2), beats }, null, 2));
  for (const b of beats) console.log(`  ${b.from.toFixed(1).padStart(5)}-${b.to.toFixed(1).padStart(5)} s  ${b.beat}`);
  return total;
}

// -------------------------------------------------------------------- main

const args = process.argv.slice(2);
if (args.includes('--list')) {
  for (const [k, v] of Object.entries(CLIPS)) console.log(`${k.padEnd(10)} ${v.title}`);
  process.exit(0);
}
if (!FONT) throw new Error('no usable font found for captions');
const wanted = args.filter((a) => !a.startsWith('-'));
const names = wanted.length ? wanted : Object.keys(CLIPS);
for (const n of names) if (!CLIPS[n]) throw new Error(`unknown clip "${n}" (try --list)`);

mkdirSync(OUT, { recursive: true });
const server = await serve();
const browser = await chromium.launch({ executablePath: findChromium(), args: ['--no-sandbox'] });
try {
  for (const name of names) {
    console.log(`recording ${name}...`);
    if (CLIPS[name].segments) {
      const dur = await composite(browser, name, CLIPS[name]);
      console.log(`  -> ${name}-9x16.mp4, ${name}-9x16-small.mp4, ${name}-contact.jpg (${dur.toFixed(1)}s)`);
      continue;
    }
    const rec = await record(browser, name, CLIPS[name]);
    const dur = encode(name, rec);
    console.log(`  -> ${CLIPS[name].vertical ? '' : name + '-16x9.mp4, '}${name}-9x16.mp4 (${dur.toFixed(1)}s)`);
  }
  writeFileSync(join(OUT, 'index.json'), JSON.stringify(names.map((n) => ({ name: n, title: CLIPS[n].title, files: [`${n}-16x9.mp4`, `${n}-9x16.mp4`] })), null, 2));
} finally {
  await browser.close();
  server.kill();
  rmSync(WORK, { recursive: true, force: true });
}
