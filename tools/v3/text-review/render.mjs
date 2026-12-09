// Text review renders: every piece of player-facing text the round asks
// about, shown where the player meets it. For the text swipe page
// (page.mjs), the words' version of the art review (tools/v3/art-review).
//
// Each item opens the game at the right place (a menu, a screen, or a real
// run on the Strait driven through the browser test hook, window.__v3, see
// src/v3/ui/app.ts), and takes one or more shots of the whole landscape
// phone screen (874 x 402, DPR 2: 1748 x 804 JPEG) with the text on it. For
// each shot it records:
//   - the boxes round the text (fractions of the shot) for the page to
//     highlight;
//   - the exact strings read off the page (textContent, so in the source's
//     own case; `caps` marks one the game shows in capitals);
// and for each item where in the code the strings come from (file:line,
// found by searching the source for `src` anchors, so the lines stay right
// as the code moves; an anchor not found fails the item).
//
// Usage:
//   npx vite build && npx vite preview --port 4174 &
//   node tools/v3/text-review/render.mjs [id ...]
//   ROUND=2 node tools/v3/text-review/render.mjs
// Env: ROUND (1, the default; see ROUNDS at the end of the lists), BASE_URL
//   (default http://localhost:4174), OUT_DIR (default
//   tools/v3/text-review/round<ROUND>), CHROMIUM_PATH (default
//   /opt/pw-browsers/chromium), DEBUG (print the screen's text tree when a
//   box is not found).
// With ids, only those items are rendered; the others keep what the manifest
// on disk has for them.
//
// An item: { id, name, group, where, when, src: [[file, anchor], ...],
// run(page, h) } where run drives the page and calls h.shot(specs, caption)
// once per screen; a spec is
//   { sel, has?, up?, label?, parts?: [[label, selector, own?], ...] }:
// the first element matching `sel` whose text contains `has`, `up` levels
// up from it, boxed; its strings are its own text (label) or each part's
// (`own`: only the part's own text nodes, not its children's).

import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const ROUND = process.env.ROUND ?? '1';
const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4174';
const OUT_DIR = process.env.OUT_DIR ?? `tools/v3/text-review/round${ROUND}`;
const CHROMIUM = process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
const PHONE = { width: 874, height: 402 };
const DPR = 2;
const PAD = 4; // CSS px round each box

// --- Getting there -------------------------------------------------------------

/** The main menu on a fresh save (seed 7, as the art review). */
async function menu(page) {
  await page.goto(`${BASE_URL}/v3.html?seed=7`, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-screen="menu"]');
  await page.waitForTimeout(700);
}

/** Map 1's briefing, from the menu. */
async function briefing(page) {
  await menu(page);
  await page.tap('[data-map="strait"]');
  await page.waitForSelector('[data-screen="loadout"]');
  await page.waitForTimeout(600);
}

/** A campaign run on the Strait, as the player starts one (menu, map card,
 *  Sail), with the frame loop handed to the test (it runs only on ticks).
 *  The convoy is kept afloat while the test plays (the run's own count of
 *  ships sunk is moved up with the losses, and the carrier's hull kept
 *  full), so a long walk to a moment never ends the run. */
async function startRun(page) {
  await briefing(page);
  await page.tap('[data-start]');
  await page.waitForSelector('.playing');
  await page.evaluate(() => {
    window.__v3.clock(true);
    window.__keep = true;
    window.__guard = () => {
      const g = window.__v3.game();
      if (!g || !window.__keep) return;
      g.lossBase = g.lost;
      g.carrierHp = g.stats.carrierHp;
    };
  });
}

/** Run the game frame by frame (16 ms) until `test` (page-side source,
 *  given the game) holds; max seconds of game frames. */
async function until(page, test, max = 60) {
  for (let done = 0; done < max * 60; done += 300) {
    const ok = await page.evaluate(`(() => {
      const v = window.__v3; const test = ${test};
      v.freeze(false);
      for (let i = 0; i < 300; i++) {
        window.__guard?.();
        if (test(v.game())) { v.freeze(true); return true; }
        v.tick(16);
      }
      v.freeze(true);
      return test(v.game());
    })()`);
    if (ok) return;
  }
  throw new Error(`not reached: ${test}`);
}

/** A call-out card whose text contains `text` is up. */
const alertUp = (text) => `() => [...document.querySelectorAll('.v2-alert')].some((a) => a.textContent.includes(${JSON.stringify(text)}))`;

/** The wave's own launches dropped, so it ends (as the art review's draft). */
async function endWave(page) {
  await page.evaluate(() => {
    const g = window.__v3.game();
    g.queue = [];
    if (g.enc) g.enc.calls = [];
    g.raiderQueue = [];
    for (const t of g.threats) t.dead = true;
  });
}

/** Ticks with real time between them (the beats between screens run on the
 *  page's own clock and timers) until `sel` is on the page. */
async function waitFor(page, sel, tries = 120, skipRate = true) {
  for (let i = 0; i < tries; i++) {
    if (await page.$(sel)) return;
    await page.evaluate(() => {
      window.__v3.freeze(false);
      for (let k = 0; k < 8; k++) {
        window.__guard?.();
        window.__v3.tick(16);
      }
    });
    // The optional "Rate wave N" screen (playtest notes on) is skipped, as
    // the player can.
    if (skipRate) {
      const skip = await page.$('[data-rate-skip]');
      if (skip) await skip.click();
    }
    await page.waitForTimeout(80);
  }
  throw new Error(`${sel} never showed`);
}

/** From a run's start to wave 1's draft, the cards dealt and settled. */
async function toDraft(page) {
  await until(page, '(g) => g.waveT > 2', 5);
  await endWave(page);
  await waitFor(page, '.v2-card');
  await page.evaluate(() => window.__v3.freeze(true));
  await page.waitForTimeout(1600);
}

/** Play a wave through as cleared (its launches dropped), take the draft's
 *  first card, and on into the next wave. */
async function clearWave(page) {
  await until(page, '(g) => g.waveT > 2', 5);
  await endWave(page);
  await waitFor(page, '.v2-card');
  await page.waitForTimeout(1300);
  await page.evaluate(() => document.querySelector('.v2-card:not([disabled])').click());
  await page.waitForTimeout(800);
  await until(page, "(g) => g.phase === 'wave'", 10);
}

/** Fire the main gun at a threat as the player does (a tap on it). */
async function shootAt(page, find, lead = 0.25) {
  const at = await page.evaluate(`(() => { const g = window.__v3.game(); const t = (${find})(g); if (!t) return null; return window.__v3.toClient(t.x + t.vx * ${lead}, t.y + t.vy * ${lead}); })()`);
  if (!at) throw new Error('nothing to shoot at');
  await page.evaluate(() => window.__v3.freeze(false));
  await page.touchscreen.tap(at.x, at.y);
  await page.evaluate(() => {
    window.__v3.tick(16);
    window.__v3.freeze(true);
  });
}

// --- Shots -------------------------------------------------------------------------

/** Read each spec's box and strings off the page (CSS px). */
async function readSpecs(page, specs) {
  return page.evaluate((specs) => {
    const norm = (s) => s.replace(/\s+/g, ' ').trim();
    // Text with a space at each element's edge (an eyebrow's <b> runs into
    // its line otherwise), then " :" and " ," closed up.
    const words = (e, own) => {
      if (own) return norm([...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' '));
      const out = [];
      const walk = (n) => {
        if (n.nodeType === 3) out.push(n.textContent);
        else if (n.nodeType === 1 && getComputedStyle(n).display !== 'none') {
          out.push(' ');
          n.childNodes.forEach(walk);
          out.push(' ');
        }
      };
      walk(e);
      return norm(out.join('')).replace(/ ([:,.])/g, '$1');
    };
    const caps = (e) => getComputedStyle(e).textTransform === 'uppercase';
    const res = [];
    for (const s of specs) {
      let e = [...document.querySelectorAll(s.sel)].find((x) => !s.has || x.textContent.includes(s.has) && x.getBoundingClientRect().width > 0);
      if (!e) return { missing: s };
      for (let i = 0; i < (s.up ?? 0); i++) e = e.parentElement;
      const r = e.getBoundingClientRect();
      const strings = [];
      if (s.parts) {
        for (const [label, sel, own] of s.parts) {
          const els = sel === ':scope' ? [e] : [...e.querySelectorAll(sel)];
          for (const p of els) {
            const text = words(p, own);
            if (text && !strings.some((x) => x.text === text)) strings.push({ label, text, ...(caps(p) ? { caps: true } : {}) });
          }
        }
      } else strings.push({ label: s.label ?? 'Text', text: words(e), ...(caps(e) ? { caps: true } : {}) });
      res.push({ box: { x: r.x, y: r.y, w: r.width, h: r.height }, strings });
    }
    return { res };
  }, specs);
}

/** The screen's text, as a tree (DEBUG, when a spec isn't found). */
async function dump(page) {
  return page.evaluate(() => {
    const out = [];
    const walk = (e, d) => {
      const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ');
      if (own) out.push(`${'  '.repeat(Math.min(d, 10))}${e.tagName.toLowerCase()}.${[...e.classList].join('.')} :: ${own.slice(0, 100)}`);
      for (const c of e.children) walk(c, d + 1);
    };
    walk(document.body, 0);
    return out.join('\n');
  });
}

/** Is the battlefield blank (the canvas cleared)? Mostly page black. */
async function blank(tool, buf) {
  return tool.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/jpeg;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const x = c.getContext('2d');
    // The field: the left four fifths (the right rail is dark by design).
    x.drawImage(img, 0, 0, img.width * 0.8, img.height, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 50) n++;
    return n / (d.length / 4) > 0.5;
  }, buf.toString('base64'));
}

/** Two frames drawn (paused, a tick redraws when the layout or the step
 *  count changed). */
async function draw(page) {
  await page.evaluate(() => {
    if (!window.__v3.game()) return;
    window.__v3.tick(16);
    window.__v3.tick(16);
  });
}

function helper(page, tool, item, errors) {
  const shots = [];
  return {
    shots,
    /** One shot of the whole screen, with these specs boxed. `field`: a
     *  run is on screen (a blank field is retaken). */
    async shot(specs, caption, { field = false, wait = field ? 1200 : 700 } = {}) {
      await page.waitForTimeout(wait);
      await draw(page);
      let buf;
      for (let i = 0; i < 6; i++) {
        buf = await page.screenshot({ type: 'jpeg', quality: 82 });
        if (!field || !(await blank(tool, buf))) break;
        if (i === 5) throw new Error('the field stays blank');
        const vp = page.viewportSize();
        await page.setViewportSize({ width: vp.width + 1, height: vp.height });
        await page.waitForTimeout(120);
        await draw(page);
        await page.setViewportSize(vp);
        await page.waitForTimeout(120);
        await draw(page);
      }
      const read = await readSpecs(page, specs);
      if (read.missing) {
        if (process.env.DEBUG) console.log(await dump(page));
        throw new Error(`not on screen: ${JSON.stringify(read.missing)}`);
      }
      const n = shots.length;
      const img = `context/${item.id}${n ? `-${n + 1}` : ''}.jpg`;
      writeFileSync(`${OUT_DIR}/${img}`, buf);
      const f = (v, of) => +Math.max(0, Math.min(1, v / of)).toFixed(4);
      shots.push({
        img,
        caption,
        boxes: read.res.map(({ box: b }) => {
          const x0 = Math.max(0, b.x - PAD), y0 = Math.max(0, b.y - PAD);
          const x1 = Math.min(PHONE.width, b.x + b.w + PAD), y1 = Math.min(PHONE.height, b.y + b.h + PAD);
          return { x: f(x0, PHONE.width), y: f(y0, PHONE.height), w: f(x1 - x0, PHONE.width), h: f(y1 - y0, PHONE.height) };
        }),
        strings: read.res.flatMap((r) => r.strings),
      });
      if (errors.length) console.warn(`${item.id}: page errors`, errors.splice(0));
    },
  };
}

// --- The items ---------------------------------------------------------------------
// `src` anchors: a literal from the code (searched for as it is written).

const ALERT_PARTS = [
  ['Title', 'strong > span'],
  ['Line', '.v2-alert-sub'],
];
const alert = (has) => ({ sel: '.v2-alert', has, parts: ALERT_PARTS });
const DRAFT_PARTS = [
  ['Good against', '.v2-card-answers'],
  ['Badge', '.v2-badge'],
  ['Kind', '.v3-card-kind b'],
  ['Name', '.v2-card-name'],
  ['Level', '.v2-card-level span'],
  ['Description', '.v2-card-text'],
];
const draftCard = (name) => ({ sel: '.v2-card', has: name, parts: DRAFT_PARTS });

const ITEMS1 = [
  {
    id: 'menu-title',
    name: 'Main menu: title and chapters',
    group: 'Main menu',
    where: 'The main menu, the first screen of every visit.',
    when: 'Every time the game opens, and on the way back from any run or screen.',
    src: [
      ['src/v3/ui/app.ts', "'Convoy defence · combat information centre'"],
      ['src/v3/ui/app.ts', '`SECTOR ${this.menuChapter}'],
      ['src/v3/data/maps.ts', "{ n: 1, name: 'Home Waters' }"],
    ],
    async run(page, h) {
      await menu(page);
      await h.shot(
        [
          { sel: '.v3-title-words', parts: [['Title', 'h1'], ['Subtitle', '.v3-title-sub', true]] },
          { sel: '.v3-cic-status', parts: [['Status line', 'b'], ['Status line', 'span']] },
          { sel: '.v3-chapter-tabs', parts: [['Chapter', '.v3-chapter-tab > span']] },
        ],
        'The main menu on a fresh save',
      );
    },
  },
  {
    id: 'brief-strait',
    name: 'Map 1 briefing: The Strait',
    group: 'Map briefing',
    where: 'The briefing screen of map 1, The Strait (tap its card on the menu).',
    when: 'Before every run of the first map, the first thing a new player reads.',
    src: [
      ['src/v3/data/maps.ts', "blurb: 'Enemy on the north shore."],
      ['src/v3/ui/app.ts', 'Bonus boss rounds:'],
    ],
    async run(page, h) {
      await briefing(page);
      await h.shot(
        [
          { sel: '[data-screen] .v3-eyebrow', has: 'Map 1', label: 'Eyebrow' },
          { sel: '[data-screen] h2', has: 'Strait', label: 'Map name' },
          { sel: '.v3-brief-blurb', label: 'Pitch' },
          { sel: '.v3-brief-event', label: 'Boss rounds line' },
          { sel: '[data-start]', label: 'Button' },
        ],
        'The Strait\'s briefing, fresh save',
      );
    },
  },
  {
    id: 'brief-panels',
    name: 'Briefing panels: new enemies and loadout',
    group: 'Map briefing',
    where: 'The right side of every map briefing.',
    when: 'Before every run. On a fresh save every chapter-1 enemy is a "?" chip until met.',
    src: [
      ['src/v3/ui/app.ts', '`New enemies in ${'],
      ['src/v3/ui/app.ts', "'not met yet'"],
      ['src/v3/ui/app.ts', 'win an Armory card. Equip cards here'],
    ],
    async run(page, h) {
      await briefing(page);
      await h.shot(
        [
          { sel: '.v3-eyebrow', has: 'New enemies', up: 1, parts: [['Heading', '.v3-eyebrow'], ['Chip', 'b:not(.v3-hidden-mark)'], ['Chip note', 'i']] },
          { sel: '.v3-eyebrow', has: 'Loadout', up: 2, parts: [['Heading', '.v3-eyebrow'], ['Gun', 'strong'], ['Line', 'span:not(.v3-eyebrow)']] },
        ],
        'The Strait\'s briefing, fresh save',
      );
    },
  },
  {
    id: 'wave1-tip',
    name: 'Wave 1 call-out and first tip',
    group: 'In a run: call-outs',
    where: 'The call-out stack, bottom right of the battlefield.',
    when: 'Wave 1 of the first campaign run on a fresh save (the tip shows once a save; later waves say only "WAVE N").',
    src: [
      ['src/v3/ui/app.ts', "'Tap threats to shoot them down. Hold to keep firing.'"],
      ['src/v3/ui/app.ts', 'this.showBanner(`WAVE ${ev.wave}`'],
    ],
    async run(page, h) {
      await startRun(page);
      await until(page, alertUp('Tap threats'), 10);
      await h.shot([alert('Tap threats')], 'The Strait, wave 1, as it starts', { field: true });
    },
  },
  {
    id: 'encounter-callout',
    name: 'Encounter call-out (wave 1: Ranging Shots)',
    group: 'In a run: call-outs',
    where: 'The call-out stack, under the wave card.',
    when: 'At the start of each wave that plays an authored encounter: its name and what it does. On the Strait, waves 1 to 4 at least.',
    src: [
      ['src/v3/ui/app.ts', 'this.showBanner(`ENCOUNTER: ${enc.name.toUpperCase()}`, enc.premise'],
      ['src/v3/data/encounters.ts', 'lights up alone and lobs a single shell'],
    ],
    async run(page, h) {
      await startRun(page);
      await until(page, alertUp('ENCOUNTER'), 10);
      await h.shot([alert('ENCOUNTER')], 'The Strait, wave 1, as it starts', { field: true });
    },
  },
  {
    id: 'raid-swarm',
    name: 'Raid warning: Swarm inbound',
    group: 'In a run: warnings',
    where: 'The call-out stack; the launch bases ring in the raid\'s colour at the same time.',
    when: 'Before every raid, in every wave on every map (SWARM, BARRAGE, VOLLEY, AIR STRIKE; a repeat shows ×2, ×3).',
    src: [
      ['src/v3/ui/render.ts', "swarm: { color: '255,255,255', name: 'SWARM', tip: 'drones' }"],
      ['src/v3/ui/app.ts', 'this.alerts.notify(`${look.name} INBOUND`, tip'],
    ],
    async run(page, h) {
      await startRun(page);
      await until(page, alertUp('SWARM INBOUND'), 15);
      await h.shot([alert('SWARM INBOUND')], 'The Strait, wave 1, the first raid', { field: true });
    },
  },
  {
    id: 'debut-drone',
    name: 'New enemy: Attack drone',
    group: 'In a run: warnings',
    where: 'The call-out stack.',
    when: 'The first time a drone flies in, wave 1 of the first run (once a save).',
    src: [
      ['src/v3/ui/app.ts', "drone: 'Slow, in swarms. Tap each one, or hold on the swarm.'"],
      ['src/v3/ui/app.ts', '`NEW: ${THREATS[ev.threat].label}`'],
    ],
    async run(page, h) {
      await startRun(page);
      await until(page, alertUp('Slow, in swarms'), 20);
      await h.shot([alert('Slow, in swarms')], 'The Strait, wave 1, the first drones', { field: true });
    },
  },
  {
    id: 'debut-ballistic',
    name: 'New enemy: Ballistic missile',
    group: 'In a run: warnings',
    where: 'The call-out stack.',
    when: 'The first time a ballistic missile is fired, wave 1 of the first run (once a save).',
    src: [
      ['src/v3/ui/app.ts', "ballistic: 'Fast arc. The red circle is where it lands.'"],
      ['src/v3/ui/app.ts', '`NEW: ${THREATS[ev.threat].label}`'],
    ],
    async run(page, h) {
      await startRun(page);
      await until(page, alertUp('Fast arc'), 40);
      await h.shot([alert('Fast arc')], 'The Strait, wave 1, the first barrage', { field: true });
    },
  },
  {
    id: 'weapon-drop',
    name: 'Tip: Weapon drop',
    group: 'In a run: tips',
    where: 'The call-out stack; the drop itself is a crate on the water where the enemy went down.',
    when: 'The first time a weapon drops in a run you hold a weapon in (from wave 2 of the first run, once a save).',
    src: [['src/v3/ui/app.ts', "return ['WEAPON DROP', `Tap it: the gun fires that weapon for ${seconds} s."]],
    async run(page, h) {
      await startRun(page);
      // A weapon held (as after wave 1's draft) and the drop clock run out:
      // the next drone shot down leaves a weapon drop (as the art review's).
      await page.evaluate(() => {
        const g = window.__v3.game();
        g.slots = ['railgun'];
        g.levels.railgun = 1;
        g.weaponDropT = 1e9;
        g.queue.unshift({ at: g.waveT, kind: 'drone', base: 1 });
      });
      await until(page, "(g) => g.threats.some((t) => t.kind === 'drone' && t.y > 330)", 15);
      await shootAt(page, "(g) => g.threats.find((t) => t.kind === 'drone' && t.y > 330)");
      await until(page, alertUp('WEAPON DROP'), 6);
      await h.shot([alert('WEAPON DROP')], 'The Strait, a drone shot down with the Railgun held', { field: true });
    },
  },
  {
    id: 'draft-head',
    name: 'Wave cleared and the draft\'s heading',
    group: 'Weapon draft',
    where: 'The stamp across the field as a wave ends, then the top and bottom of the weapon draft.',
    when: 'After every wave of every run (the "Rate wave" screen between them, with playtest notes on, is skipped here).',
    src: [
      ['src/v3/ui/app.ts', 'this.setStamp(\'won\', `WAVE ${wave} CLEARED`'],
      ['src/v3/ui/app.ts', "'Choose your weapon'"],
      ['src/v3/ui/app.ts', "el('span', 'v2-loadout-label', 'WEAPONS')"],
    ],
    async run(page, h) {
      await startRun(page);
      await until(page, '(g) => g.waveT > 2', 5);
      await endWave(page);
      await waitFor(page, '.v2-stamp.show', 120);
      await page.evaluate(() => window.__v3.freeze(true));
      await h.shot([{ sel: '.v2-stamp', parts: [['Stamp', '.v2-stamp-main'], ['Stamp line', '.v2-stamp-sub']] }], 'Wave 1 ends', { field: true, wait: 900 });
      await waitFor(page, '.v2-card');
      await page.evaluate(() => window.__v3.freeze(true));
      await h.shot(
        [
          { sel: '.v2-draft-head', parts: [['Eyebrow', '.v2-draft-eyebrow'], ['Heading', 'h2']] },
          { sel: '.v2-loadout', parts: [['Label', '.v2-loadout-label'], ['Slot', '.v2-slot']] },
        ],
        'The draft after wave 1',
        { wait: 1600 },
      );
    },
  },
  {
    id: 'draft-point-defense',
    name: 'Draft card: Point Defense',
    group: 'Weapon draft',
    where: 'A card of the weapon draft (shown: the first draft of a run, level 1).',
    when: 'Between waves, when the draft deals it. Its line changes with each level.',
    src: [
      ['src/v3/data/abilities.ts', "name: 'Point Defense'"],
      ['src/v3/data/abilities.ts', "'Every ship carries 1 interceptor"],
      ['src/v3/ui/app.ts', '`vs ${ABILITIES[id].answers}`'],
    ],
    async run(page, h) {
      await startRun(page);
      await toDraft(page);
      await h.shot([draftCard('Point Defense')], 'The draft after wave 1', { wait: 200 });
    },
  },
  {
    id: 'draft-railgun',
    name: 'Draft card: Railgun',
    group: 'Weapon draft',
    where: 'A card of the weapon draft (shown: the first draft of a run, level 1).',
    when: 'Between waves, when the draft deals it. Its line changes with each level.',
    src: [
      ['src/v3/data/abilities.ts', "name: 'Railgun'"],
      ['src/v3/data/abilities.ts', "'Each shot is a beam that pierces everything in line, 1 hit each'"],
    ],
    async run(page, h) {
      await startRun(page);
      await toDraft(page);
      await h.shot([draftCard('Railgun')], 'The draft after wave 1', { wait: 200 });
    },
  },
  {
    id: 'draft-supply-run',
    name: 'Draft card: Supply Run',
    group: 'Weapon draft',
    where: 'A card of the weapon draft (shown: the first draft of a run, level 1).',
    when: 'Between waves, when the draft deals it. Its line changes with each level.',
    src: [
      ['src/v3/data/abilities.ts', "name: 'Supply Run'"],
      ['src/v3/data/abilities.ts', "'A cargo plane drops 3 crates"],
    ],
    async run(page, h) {
      await startRun(page);
      await toDraft(page);
      await h.shot([draftCard('Supply Run')], 'The draft after wave 1', { wait: 200 });
    },
  },
  {
    id: 'boss-intro',
    name: 'Boss round intro (the bonus)',
    group: 'Boss rounds',
    where: 'The card in the middle of the field, four cards one after another.',
    when: 'After wave 10 of any map with boss rounds: the map is cleared, and waves 11 to 13 are a bonus for one more card.',
    src: [
      ['src/v3/data/events.ts', "{ key: 'cleared', title: 'Map cleared'"],
      ['src/v3/data/events.ts', "{ key: 'boss', title: 'Boss round', sub: 'Bonus' }"],
      ['src/v3/data/events.ts', "{ key: 'name', eyebrow: 'The boss', title: name }"],
      ['src/v3/data/events.ts', 'sub: `Survive ${runs} rounds for the bonus card`'],
    ],
    async run(page, h) {
      await startRun(page);
      await until(page, '(g) => g.waveT > 2', 5);
      // Wave 10 of the run, ended: the map cleared, the boss rounds next.
      await page.evaluate(() => {
        const g = window.__v3.game();
        g.wave = 10;
      });
      await endWave(page);
      await waitFor(page, '.v2-stamp.show', 120);
      await page.evaluate(() => window.__v3.freeze(true));
      await h.shot([{ sel: '.v2-stamp', parts: [['Stamp', '.v2-stamp-main'], ['Stamp line', '.v2-stamp-sub']] }], 'Wave 10 ends: the map is cleared', { field: true });
      // (Then the draft, and the boss rounds' calm.)
      for (let k = 0; k < 4; k++) {
        await waitFor(page, '.v2-card, .v3-event-card.show', 160);
        if (await page.$('.v3-event-card.show')) break;
        await page.waitForTimeout(1200);
        await page.evaluate(() => document.querySelector('.v2-card:not([disabled])')?.click());
        await page.waitForTimeout(900);
      }
      const PARTS = [['Eyebrow', '.v3-event-eyebrow'], ['Title', '.v3-event-name'], ['Line', '.v3-event-boss'], ['Note', '.v3-event-note'], ['Rule', '.v3-event-rules i']];
      for (let n = 1; n <= 4; n++) {
        await until(page, `() => document.querySelector('.v3-event-card')?.dataset.bossCard === '${n}/4'`, 20);
        await h.shot([{ sel: '.v3-event-card', parts: PARTS }], `Boss intro, card ${n} of 4`, { field: true });
      }
    },
  },
  {
    id: 'result-lost',
    name: 'Run lost: stamp and result screen',
    group: 'Result screens',
    where: 'The stamp over the greyed field, then the result screen.',
    when: 'Every lost run: too many ships sunk (shown) or the carrier down ("CARRIER DOWN").',
    src: [
      ['src/v3/ui/app.ts', "'CARRIER DOWN' : 'CONVOY LOST'"],
      ['src/v3/ui/app.ts', '`${capFirst(waveName(g.wave))} failed`'],
      ['src/v3/ui/app.ts', "resultLine('Most losses'"],
      ['src/v3/ui/app.ts', "stat(String(g.delivered), 'ships through')"],
    ],
    async run(page, h) {
      await startRun(page);
      // Waves 1 and 2 cleared; in wave 3 the convoy is shot to pieces, the
      // drones doing the most damage.
      await clearWave(page);
      await clearWave(page);
      await until(page, "(g) => g.threats.some((t) => t.kind === 'ballistic')", 40);
      await page.evaluate(() => {
        window.__keep = false;
        const g = window.__v3.game();
        g.lost = g.lossBase + g.tempo.lossLimit;
        g.sunkBy.drone = (g.sunkBy.drone ?? 0) + 4;
        g.sunkBy.ballistic = (g.sunkBy.ballistic ?? 0) + 2;
        // The loss's beat runs on the page's own clock: back to real frames.
        window.__v3.clock(false);
        window.__v3.freeze(false);
      });
      await page.waitForSelector('.v2-stamp.show', { timeout: 20000 });
      await h.shot([{ sel: '.v2-stamp', parts: [['Stamp', '.v2-stamp-main']] }], 'The run ends', { wait: 1000 });
      await page.waitForSelector('[data-screen="result"]', { timeout: 20000 });
      await h.shot(
        [
          { sel: '[data-screen="result"] h2', label: 'Heading' },
          { sel: '[data-screen="result"] .v3-res-head .v2-sub', label: 'Why' },
          { sel: '.v2-stats', parts: [['Stat', 'span', true]] },
          { sel: '[data-result-section="debrief"]', parts: [['Debrief', '.v3-res-line'], ['Assessment', '.v3-res-assess']] },
          { sel: '[data-result-section="next"]', parts: [['Next run', '.v3-res-line']] },
          { sel: '.v3-won', parts: [['Scrap', '.v3-scrap-ledger b'], ['Scrap', '.v3-scrap-ledger span'], ['No card', '.v2-sub']] },
          { sel: '[data-screen="result"] .v2-btn-row', parts: [['Button', '.v2-btn']] },
        ],
        'The result screen',
        { wait: 1500 },
      );
    },
  },
  {
    id: 'result-won',
    name: 'Map cleared: stamp and result screen',
    group: 'Result screens',
    where: 'The gold stamp over the field, then the result screen with the cards found.',
    when: 'Every won run: every wave and boss round survived (shown). Losing a boss round shows "Bonus lost on boss round N" instead.',
    src: [
      ['src/v3/ui/app.ts', "this.setStamp('won', 'MAP CLEARED'"],
      ['src/v3/ui/app.ts', '`${g.map.name} cleared!`'],
      ['src/v3/ui/app.ts', '`All ${bossRuns} boss rounds survived'],
      ['src/v3/ui/app.ts', '`${MAPS[next].name} unlocked.`'],
    ],
    async run(page, h) {
      await startRun(page);
      await until(page, '(g) => g.waveT > 2', 5);
      // The last boss round (wave 13), ended: the run is won.
      await page.evaluate(() => {
        const g = window.__v3.game();
        g.wave = 13;
        g.cleared = true;
        g.delivered = 46;
        g.kills.drone = (g.kills.drone ?? 0) + 88;
        g.kills.ballistic = (g.kills.ballistic ?? 0) + 30;
        g.kills.guided = (g.kills.guided ?? 0) + 14;
      });
      await endWave(page);
      await waitFor(page, '.v2-stamp.show', 160);
      await h.shot([{ sel: '.v2-stamp', parts: [['Stamp', '.v2-stamp-main'], ['Stamp line', '.v2-stamp-sub']] }], 'The last boss round ends', { field: true, wait: 900 });
      await waitFor(page, '[data-screen="result"]', 200);
      await h.shot(
        [
          { sel: '[data-screen="result"] h2', label: 'Heading' },
          { sel: '[data-screen="result"] .v3-res-head .v2-sub', label: 'Unlocked' },
          { sel: '.v3-result-bonus', label: 'Boss rounds line' },
          { sel: '.v2-stats', parts: [['Stat', 'span', true]] },
          { sel: '[data-result-section="reward"]', parts: [['Cards heading', '.v3-res-h'], ['Card note', '.v3-flip-note'], ['Scrap', '.v3-scrap-ledger b'], ['Scrap', '.v3-scrap-ledger span']] },
          { sel: '[data-screen="result"] .v2-btn-row', parts: [['Button', '.v2-btn']] },
        ],
        'The result screen',
        { wait: 3500 },
      );
    },
  },
  {
    id: 'armory-empty',
    name: 'Armory: how cards are found',
    group: 'Armory',
    where: 'The Armory (the anchor button, top of the menu), Gun bay.',
    when: 'Opening the Armory before any card is found: every card greyed, the line under them says how to get one.',
    src: [
      ['src/v3/ui/app.ts', 'waves in a run to find a card (a first clear finds two)'],
      ['src/v3/ui/app.ts', "'No cards yet'"],
    ],
    async run(page, h) {
      await menu(page);
      await page.tap('.v3-armory-btn');
      await page.waitForSelector('[data-screen="armory"]');
      await h.shot(
        [
          { sel: '.v3-bay-tab', has: 'Gun', parts: [['Bay', 'strong'], ['Count', 'i'], ['Status', ':scope > span:not(.v3-bay-tab-top)']] },
          { sel: '.v3-armory-card', parts: [['Badge', '.v2-card-top b'], ['Name', '.v2-card-name'], ['Line', '.v2-card-text'], ['First card', '.v3-card-now']] },
          { sel: '.v3-hint', label: 'Explanation' },
        ],
        'The Armory, fresh save',
      );
    },
  },
  {
    id: 'armory-paint',
    name: 'Armory: Paint tab unlock line',
    group: 'Armory',
    where: 'The Armory\'s Paint tab, the locked Night Ops skin tapped.',
    when: 'Until chapter 1 is cleared: the skin card and its bar say what unlocks it.',
    src: [
      ['src/v3/data/skins.ts', 'Clear every Chapter ${n}'],
      ['src/v3/ui/app.ts', '`Locked · ${skinUnlockText(pick, true)}'],
      ['src/v3/data/skins.ts', "'Dark charcoal, blue deck marks, red safety lines.'"],
    ],
    async run(page, h) {
      await menu(page);
      await page.tap('.v3-armory-btn');
      await page.waitForSelector('[data-screen="armory"]');
      await page.tap('[data-bay="paint"]');
      await page.waitForTimeout(300);
      await page.tap('.v3-skin-card:not(.chosen)');
      await page.waitForTimeout(300);
      await h.shot(
        [
          { sel: '.v3-skin-card', has: 'Unlock', parts: [['Name', '.v2-card-name'], ['Line', '.v2-card-text'], ['Unlock', '.v3-card-now']] },
          { sel: '[data-paint-bar]', parts: [['Name', 'strong'], ['Status', '.v3-armory-bar-what span'], ['Button', '.v2-btn']] },
        ],
        'The Paint tab, Night Ops picked, fresh save',
      );
    },
  },
  {
    id: 'settings-gameplay',
    name: 'Settings: Gameplay rows',
    group: 'Settings',
    where: 'Settings (the gear, top right of the menu), the Gameplay card.',
    when: 'Whenever Settings is opened. The Call-outs line changes with the level picked.',
    src: [
      ['src/v3/ui/app.ts', "all: 'Every notice: waves, tips and each new threat the first time.'"],
      ['src/v3/ui/app.ts', "this.infoRow('Show tips again', `Each new type is explained once."],
      ['src/v3/ui/app.ts', "'Skip wave and Skip map on the pause menu, to speed up a playthrough."],
    ],
    async run(page, h) {
      await menu(page);
      await page.tap('.v2-settings-btn');
      await page.waitForSelector('[data-screen="settings"]');
      await h.shot(
        [{ sel: '.v2-setting-group', has: 'Gameplay', up: 1, parts: [['Card', 'h3'], ['Row', 'strong'], ['Option', '.v2-dev-chip'], ['Line', '.v2-setting > span, .v2-setting-text > span'], ['Button', '.v2-btn']] }],
        'Settings, fresh save',
      );
    },
  },
  {
    id: 'settings-reset',
    name: 'Settings: Reset progress',
    group: 'Settings',
    where: 'Settings, the Playtest card; then the confirm screen.',
    when: 'Whenever Settings is opened; the confirm after tapping Reset.',
    src: [
      ['src/v3/ui/app.ts', "this.infoRow('Reset progress', 'Locks every map but the first and clears scores and Armory cards. Your notes and logs stay.')"],
      ['src/v3/ui/app.ts', "el('h2', '', 'Reset progress?')"],
      ['src/v3/ui/app.ts', "'Every map but the first locks again, and best scores and Armory cards are cleared. This cannot be undone.'"],
    ],
    async run(page, h) {
      await menu(page);
      await page.tap('.v2-settings-btn');
      await page.waitForSelector('[data-screen="settings"]');
      await h.shot([{ sel: '[data-reset]', up: 1, parts: [['Row', 'strong'], ['Line', '.v2-setting-text > span'], ['Button', '.v2-btn']] }], 'Settings, the Playtest card');
      await page.tap('[data-reset]');
      await page.waitForTimeout(300);
      await h.shot(
        [
          { sel: '[data-screen] h2', has: 'Reset progress?', label: 'Heading' },
          { sel: '[data-screen] .v2-sub', label: 'Warning' },
          { sel: '[data-screen] .v2-btn-row', parts: [['Button', '.v2-btn']] },
        ],
        'After tapping Reset',
      );
    },
  },
];

const ROUNDS = { 1: ITEMS1 };

// --- Main ----------------------------------------------------------------------------

/** `file:line` of each anchor (the first line that has it). */
function sources(item) {
  return item.src.map(([file, anchor]) => {
    const lines = readFileSync(file, 'utf8').split('\n');
    const i = lines.findIndex((l) => l.includes(anchor));
    if (i < 0) throw new Error(`${item.id}: "${anchor}" not found in ${file}`);
    return `${file}:${i + 1}`;
  });
}

async function renderItem(browser, tool, item) {
  const ctx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
  try {
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const h = helper(page, tool, item, errors);
    await item.run(page, h);
    return h.shots;
  } finally {
    await ctx.close();
  }
}

async function main() {
  const only = process.argv.slice(2);
  const items = ROUNDS[ROUND];
  if (!items) throw new Error(`no round ${ROUND}`);
  mkdirSync(`${OUT_DIR}/context`, { recursive: true });
  const manifestPath = `${OUT_DIR}/manifest.json`;
  const old = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : [];
  const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] });
  const tool = await (await browser.newContext({ deviceScaleFactor: 1 })).newPage();
  const manifest = [];
  const failed = [];
  try {
    for (const item of items) {
      const was = old.find((o) => o.id === item.id);
      let shots = was?.shots;
      if (!only.length || only.includes(item.id)) {
        try {
          shots = await renderItem(browser, tool, item);
          console.log(`${item.id}: ok, ${shots.length} shot${shots.length > 1 ? 's' : ''}: ${shots.flatMap((s) => s.strings.map((x) => x.text)).join(' | ')}`);
        } catch (e) {
          failed.push(item.id);
          console.error(`${item.id}: FAILED`, e.message);
        }
      }
      // The item's strings: every shot's, once each, in order.
      const strings = [];
      for (const s of shots ?? []) for (const x of s.strings) if (!strings.some((y) => y.text === x.text)) strings.push(x);
      manifest.push({ id: item.id, name: item.name, group: item.group, where: item.where, when: item.when, source: sources(item), strings, shots: shots ?? [] });
    }
  } finally {
    await browser.close();
  }
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`wrote ${manifestPath}: ${manifest.length} items`);
  if (failed.length) {
    console.error(`failed: ${failed.join(' ')}`);
    process.exitCode = 1;
  }
}

await main();
