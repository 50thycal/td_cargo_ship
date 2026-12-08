// Art review renders: real frames of in-game assets, for the art review page
// (a swipe page the player approves or rejects art on). Each asset is put on
// screen in a real run through the browser test hook (window.__v3, see
// src/v3/ui/app.ts), the clock is frozen, and two shots are taken of the same
// frame on a landscape phone (874 x 402, DPR 2):
//   close/<id>.png    a square crop around the asset, 640 x 640. For crispness
//                     the window is blown up (the game redraws the same frozen
//                     frame bigger) so the crop needs no upscaling.
//   context/<id>.jpg  a 16:9 crop of the phone screen around it, 1280 x 720,
//                     and the asset's place in it ({x, y, r} as fractions,
//                     r of the image width) for the page to circle.
// Call-outs (the alert stack) are hidden so they don't cover the asset.
// manifest.json is written from ASSETS below (the words) plus the marks.
//
// Usage:
//   npx vite build && npx vite preview --port 4174 &
//   node tools/v3/art-review/render.mjs [id ...]
//   ROUND=2 node tools/v3/art-review/render.mjs [id ...]
// Env: ROUND (the asset list: 1, the default, or 2; see ROUNDS at the end of
//   the list), BASE_URL (default http://localhost:4174), OUT_DIR (default
//   tools/v3/art-review/round<ROUND>), CHROMIUM_PATH (default
//   /opt/pw-browsers/chromium), DEBUG (also save each full phone frame),
//   SHIFT_T (seconds to move the draw clock on before the shots, nothing
//   else: a second frame of an animation).
// With ids, only those assets are rendered; the manifest keeps the others'
// marks from the manifest already on disk.
//
// To add an asset: add an entry to ASSETS (round 1) or ASSETS2 (round 2) with
// a `setup` that runs in the page
// (it gets the live game `g` and the hook `v`, may spawn and advance, and
// returns the asset's world position and a rough world size), or `act`
// (Node side, for taps), and its manifest words. `start` (round 2) opens
// another map instead of the Strait: a Test Lab link's query (e.g.
// 'lab=map-rigs&plays=slice', the map card's quick slice), straight into
// the run; `keepQueue` leaves the wave's own launches on (the asset is one
// of them). An asset that fails is reported and skipped (exit code 1).

import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const ROUND = process.env.ROUND ?? '1';
const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4174';
const OUT_DIR = process.env.OUT_DIR ?? `tools/v3/art-review/round${ROUND}`;
const CHROMIUM = process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
const PHONE = { width: 874, height: 402 };
const DPR = 2;
const CLOSE_PX = 640;
const CTX_W = 1280;
const CTX_H = 720;

// --- Page-side helpers (strings evaluated in the page) ----------------------

/** Step the frozen sim by single steps until `test(g)` holds (max seconds). */
const STEP_UNTIL = `(test, max = 20) => {
  const v = window.__v3;
  for (let i = 0; i < max * 60; i++) {
    const g = v.game();
    if (test(g)) return true;
    v.advance(1 / 60);
  }
  return test(v.game());
}`;

const onScreen = (p, m = 60) => p.x > m && p.x < 1600 - m && p.y > m && p.y < 900 - m;

// --- The assets --------------------------------------------------------------
// setup(g, v, until) runs in the page with the clock frozen; it returns
// { x, y, size } in world units (size: the asset's rough diameter; the close
// crop is `zoom` x size, default 3.5).

const ASSETS = [
  {
    id: 'cargo-ship',
    name: 'Cargo Ship',
    group: 'Your fleet',
    where: 'The Strait (Home Waters, map 1)',
    when: 'Every run: the convoy sails in from the left down the shipping lanes, a group at a time.',
    what: 'The container ship you escort across the map; every ship that gets through scores, and too many sunk ends the run.',
    source: 'src/v3/ui/render.ts:drawShip',
    zoom: 3,
    setup: (g, v, until) => {
      until((g) => g.ships.some((s) => s.x > 600 && s.x < 900), 90);
      const s = g.ships.filter((s) => s.x > 600 && s.x < 900)[0];
      return { x: s.x, y: s.y, size: 90 };
    },
  },
  {
    id: 'carrier',
    name: 'The Carrier',
    group: 'Your fleet',
    where: 'The Strait (Home Waters, map 1)',
    when: 'Always on screen, holding station near the bottom of the map; every shot you fire leaves from it.',
    what: 'Your base ship: it launches your interceptors and weapons, and loses hull (the green bar) when enemies hit it.',
    source: 'src/v3/ui/render.ts:drawCarrier',
    zoom: 2.6,
    setup: (g, v, until) => {
      until((g) => g.t > 2, 3);
      return { x: g.map.carrier.x, y: g.map.carrier.y - 10, size: 180 };
    },
  },
  {
    id: 'weapon-pickup',
    name: 'Weapon Pickup',
    group: 'Pickups',
    where: 'The Strait (Home Waters, map 1), from wave 2 once you hold a weapon',
    when: 'Dropped on the water where an enemy is shot down, once you hold a weapon; tap it before it fades to load that weapon.',
    what: 'A hexagon crate with your weapon\'s icon and name that loads it into the main gun when tapped (shown: Airstrike).',
    source: 'src/v3/ui/render.ts:drawWeaponPickup',
    zoom: 3.5,
    // A drone killed with a weapon held and the drop clock run out leaves a
    // weapon drop (sim weaponDue/dropWeapon): the game's own drop.
    act: async (page) => {
      await page.evaluate(() => {
        const g = window.__v3.game();
        g.slots = ['airstrike'];
        g.weaponDropT = 1e9;
        g.queue.unshift({ at: g.waveT, kind: 'drone', base: 1 });
      });
      await page.evaluate(`(${STEP_UNTIL})((g) => g.threats.some((t) => t.kind === 'drone' && t.y > 330), 15)`);
      await shootAt(page, (g) => g.threats.find((t) => t.kind === 'drone'));
      await page.evaluate(`(${STEP_UNTIL})((g) => g.pickups.some((p) => p.kind === 'weapon' && p.age > 0.6), 6)`);
      return page.evaluate(() => {
        const p = window.__v3.game().pickups.find((p) => p.kind === 'weapon');
        return p ? { x: p.x, y: p.y + 14, size: 110 } : null;
      });
    },
  },
  {
    id: 'attack-heli',
    name: 'Attack Helicopter',
    group: 'Enemies',
    foe: 'attackHeli',
    source: 'src/v3/ui/foes.ts:drawAttackHeli',
    zoom: 3.5,
    setup: (g, v, until) => {
      v.foe('attackHeli', 1);
      const find = (g) => g.threats.find((t) => t.kind === 'attackHeli');
      until((g) => { const t = find(g); return t && t.x > 200 && t.x < 1400 && t.y > 150 && t.y < 750 && t.age > 4; }, 20);
      const t = find(g);
      return { x: t.x, y: t.y, size: 70 };
    },
  },
  {
    id: 'torpedo-sub',
    name: 'Torpedo Sub',
    group: 'Enemies',
    foe: 'torpedoSub',
    source: 'src/v3/ui/foes.ts:drawTorpedoSub',
    zoom: 2.4,
    setup: (g, v, until) => {
      v.foe('torpedoSub', 1);
      const find = (g) => g.threats.find((t) => t.kind === 'torpedoSub');
      until((g) => { const t = find(g); return t && t.foe && t.foe.t > 1.2; }, 20);
      const t = find(g);
      return { x: t.x, y: t.y, size: 120 };
    },
  },
  {
    id: 'armored-drone',
    name: 'Armored Drone',
    group: 'Enemies',
    foe: 'armored',
    source: 'src/v3/ui/foes.ts:drawArmored',
    zoom: 4,
    setup: (g, v, until) => {
      v.foe('armored', 1);
      const find = (g) => g.threats.find((t) => t.kind === 'armored');
      until((g) => { const t = find(g); return t && t.y > 300; }, 20);
      const t = find(g);
      return { x: t.x, y: t.y, size: 50 };
    },
  },
  {
    id: 'rocket-truck',
    name: 'Rocket Truck',
    group: 'Enemies',
    foe: 'rocketTruck',
    source: 'src/v3/ui/foes.ts:drawRocketTruck',
    zoom: 3.5,
    setup: (g, v, until) => {
      // Down the middle hill road (popups[1]), as a wave's launch.
      g.queue.unshift({ at: g.waveT, kind: 'rocketTruck', base: 1, road: 1 });
      const find = (g) => g.threats.find((t) => t.kind === 'rocketTruck');
      // Its launcher raised (state 2), a salvo just away.
      until((g) => { const t = find(g); return t && t.foe && t.foe.state === 2 && t.foe.t > 0.5; }, 30);
      const t = find(g);
      return { x: t.x, y: t.y, size: 60 };
    },
  },
  {
    id: 'stealth-bomber',
    name: 'Stealth Bomber',
    group: 'Enemies',
    foe: 'stealthBomber',
    source: 'src/v3/ui/foes.ts:drawStealthBomber',
    zoom: 3,
    setup: (g, v, until) => {
      v.foe('stealthBomber');
      const find = (g) => g.threats.find((t) => t.kind === 'stealthBomber');
      until((g) => { const t = find(g); return t && t.x > 500 && t.x < 1100 && t.y > 150 && t.y < 750; }, 30);
      const t = find(g);
      return { x: t.x + 12, y: t.y + 18, size: 120 };
    },
  },
  {
    id: 'enemy-missile',
    name: 'Ballistic Missile',
    group: 'Projectiles',
    where: 'The Strait (Home Waters, map 1)',
    when: 'From the first waves: launched from an enemy base on the far shore, it arcs over the water at a ship and can be shot down in flight.',
    what: 'An enemy missile on a high arc trailing smoke; shoot it before it lands on the convoy.',
    source: 'src/v3/ui/render.ts:drawThreat (ballistic) + missile',
    zoom: 4,
    setup: (g, v, until) => {
      g.queue.unshift({ at: g.waveT, kind: 'ballistic', base: 1 });
      const find = (g) => g.threats.find((t) => t.kind === 'ballistic');
      until((g) => { const t = find(g); return t && t.age / t.dur > 0.72; }, 15);
      const t = find(g);
      return { x: t.x, y: t.y, size: 55 };
    },
  },
  {
    id: 'player-shot',
    name: 'Interceptor Shot',
    group: 'Projectiles',
    where: 'The Strait (Home Waters, map 1)',
    when: 'Every time you tap a threat: the carrier fires an interceptor that flies to where you tapped and bursts.',
    what: 'Your main gun\'s interceptor round in flight, from the carrier to the tap point.',
    source: 'src/v3/ui/render.ts:drawFrame (the interceptors loop)',
    zoom: 4,
    act: async (page) => {
      await page.evaluate(() => {
        const g = window.__v3.game();
        g.queue.unshift({ at: g.waveT, kind: 'drone', base: 1 });
      });
      await page.evaluate(`(${STEP_UNTIL})((g) => g.threats.some((t) => t.kind === 'drone' && t.y > 260), 15)`);
      await shootAt(page, (g) => g.threats.find((t) => t.kind === 'drone'), 0);
      // Half way out from the carrier.
      await page.evaluate(`(${STEP_UNTIL})((g) => g.interceptors.some((i) => i.y < g.map.carrier.y - 150), 3)`);
      return page.evaluate(() => {
        const i = window.__v3.game().interceptors[0];
        return i ? { x: i.x, y: i.y + 10, size: 50 } : null;
      });
    },
  },
];

// The enemies' words from the game (src/v3/data/foes.ts), set in main().
const FOE_WORDS = {
  attackHeli: { when: 'Flies in from the map edge, hovers beside the lane and fires missile pairs at any ship in range, then moves on.' },
  torpedoSub: { when: 'Surfaces to periscope depth in open water, fires two torpedoes down a line at a ship, then dives away.' },
  armored: { when: 'Launched from an enemy base on the far shore in a wave, flying straight at a ship with its armour plate forward.' },
  rocketTruck: { when: 'Drives along the shore road, stops, raises its launcher and fires red rockets at the convoy.' },
  stealthBomber: { when: 'Sweeps across the map with no warning, three missiles under its wings, until it is shot down (six hits).' },
};

// --- Round 2 -----------------------------------------------------------------
// Forty more: the rest of the enemies, the enemy structures, the weapons in
// flight, pickups and effects. Same shots and manifest as round 1.

/** A setup (as source, for the page) that brings an enemy in with the hook
 *  (`foe`) or the wave's queue (`queue`), steps until one of `kind` is well
 *  on screen and `test` (an expression of the threat `t` and game `g`)
 *  holds, and frames it. */
function foeSetup(kind, { via = 'foe', base = 1, test = 'true', size = 60, max = 30, dx = 0, dy = 0, find = kind, m = 150 } = {}) {
  const bring = via === 'foe' ? `v.foe('${kind}', ${base});` : via === 'queue' ? `g.queue.unshift({ at: g.waveT, kind: '${kind}', base: ${base} });` : '';
  return `(g, v, until) => {
    ${bring}
    const find = (g) => g.threats.find((t) => t.kind === '${find}' && !t.dead && t.x > ${m} && t.x < ${1600 - m} && t.y > ${m * 0.8} && t.y < ${900 - m * 0.8} && (${test}));
    until((g) => !!find(g), ${max});
    const t = find(g);
    return t ? { x: t.x + ${dx}, y: t.y + ${dy}, size: ${size} } : null;
  }`;
}

/** A tap on the field at a world point, as the player's finger. */
async function tapWorld(page, x, y) {
  const at = await page.evaluate(({ x, y }) => window.__v3.toClient(x, y), { x, y });
  await page.evaluate(() => window.__v3.freeze(false));
  await page.touchscreen.tap(at.x, at.y);
  await page.evaluate(() => {
    window.__v3.tick(16);
    window.__v3.freeze(true);
  });
}

/** Hold a weapon at `level` and load it as the player does: its drop on the
 *  water, tapped. */
async function loadGun(page, id, level = 1, at = { x: 1000, y: 600 }) {
  await page.evaluate(({ id, level, at }) => {
    const g = window.__v3.game();
    g.levels[id] = level;
    if (!g.slots.includes(id)) g.slots.push(id);
    g.pickups.push({ id: g.nextId++, kind: 'weapon', weapon: id, x: at.x, y: at.y, age: 1 });
  }, { id, level, at });
  await tapWorld(page, at.x, at.y);
}

/** A finger on the field: down at the first point, moved through the rest,
 *  `hold` frames at each, and lifted (or kept down, `lift` false), as
 *  pointer events on the canvas (the gesture weapons). */
async function gesture(page, pts, hold = 4, lift = true) {
  await page.evaluate(
    ({ pts, hold, lift }) => {
      const v = window.__v3;
      const c = document.querySelector('canvas');
      v.freeze(false);
      const ev = (type, p) => {
        const at = v.toClient(p.x, p.y);
        c.dispatchEvent(new PointerEvent(type, { clientX: at.x, clientY: at.y, pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true }));
      };
      ev('pointerdown', pts[0]);
      for (let i = 0; i < hold; i++) v.tick(16);
      for (const p of pts.slice(1)) {
        ev('pointermove', p);
        for (let i = 0; i < hold; i++) v.tick(16);
      }
      if (lift) {
        ev('pointerup', pts[pts.length - 1]);
        v.tick(16);
      }
      v.freeze(true);
    },
    { pts, hold, lift },
  );
}

const STEP = (test, max) => `(${STEP_UNTIL})(${test}, ${max})`;

const ASSETS2 = [
  // Your fleet.
  {
    id: 'supertanker',
    name: 'Supertanker',
    group: 'Your fleet',
    where: 'The Behemoth Run (The Narrows, chapter 2)',
    when: 'Once a wave on The Behemoth Run, a few seconds in: it sails its own lane, slow and long.',
    what: 'The VIP ship: a huge tanker with a hull bar of its own. Losing it costs several ships at once.',
    source: 'src/v3/ui/render.ts:drawShip (vip)',
    start: 'lab=map-behemoth&plays=slice',
    zoom: 2,
    setup: (g, v, until) => {
      until((g) => g.ships.some((s) => s.vip && s.x > 500 && s.x < 1100), 90);
      const s = g.ships.find((s) => s.vip);
      return s ? { x: s.x, y: s.y, size: 160 } : null;
    },
  },
  {
    id: 'supply-tanker',
    name: 'Supply Tanker',
    group: 'Your fleet',
    where: 'Any map, once the Armory has the Supply Tanker',
    when: 'Hold a weapon drop to store it: the next cargo ship to sail carries it, a gold crate over its deck; tap the crate to fire it.',
    what: 'A cargo ship carrying a stored weapon drop (shown: Air Strike), the gold crate and dashed tap ring over it.',
    source: 'src/v3/ui/render.ts:drawStash',
    zoom: 2.6,
    setup: (g, v, until) => {
      g.levels.airstrike = 2;
      if (!g.slots.includes('airstrike')) g.slots.push('airstrike');
      g.stashQueue = ['airstrike'];
      until((g) => g.ships.some((s) => s.stash && s.x > 500 && s.x < 1000), 90);
      const s = g.ships.find((s) => s.stash);
      return s ? { x: s.x, y: s.y - 10, size: 110 } : null;
    },
  },

  // Enemies: the shared table and the aircraft.
  {
    id: 'attack-drone',
    name: 'Attack Drone',
    group: 'Enemies',
    where: 'Every map, from wave 1',
    when: 'Launched in swarms from the enemy bases on the far shore; each flies slowly at a ship and weaves.',
    what: 'A one-way attack drone: slow, cheap, comes in swarms. One hit downs it.',
    source: 'src/v3/ui/render.ts:drawThreat (drone)',
    zoom: 4.5,
    setup: foeSetup('drone', { via: 'queue', test: 't.y > 300', size: 40 }),
  },
  {
    id: 'sprint-drones',
    foe: 'sprinter',
    name: 'Sprint Drones',
    group: 'Enemies',
    when: 'A swarm of four out of an enemy base; near its ship each one flares its booster and sprints the rest of the way.',
    source: 'src/v3/ui/foes.ts:drawSprinter',
    zoom: 4,
    setup: foeSetup('sprinter', { test: 't.foe && t.foe.state === 1 && t.foe.t > 0.35', size: 70, max: 40 }),
  },
  {
    id: 'hydra-missile',
    foe: 'hydra',
    name: 'Hydra Missile',
    group: 'Enemies',
    when: 'Launched from an enemy base at a ship; shot down, it splits into two fast darts.',
    source: 'src/v3/ui/foes.ts:drawHydra',
    zoom: 4,
    setup: foeSetup('hydra', { test: 't.y > 260', size: 50 }),
  },
  {
    id: 'guided-missile',
    name: 'Guided Missile',
    group: 'Enemies',
    where: 'Every map, from the first waves',
    when: 'Launched from an enemy base; it homes on a ship and turns after it, and takes two hits.',
    what: 'A homing missile: re-targets if its ship goes down, takes two hits.',
    source: 'src/v3/ui/render.ts:drawThreat (guided) + missile',
    zoom: 4,
    setup: foeSetup('guided', { via: 'queue', test: 't.y > 280', size: 50 }),
  },
  {
    id: 'supersonic-missile',
    name: 'Supersonic Missile',
    group: 'Enemies',
    where: 'From chapter 1 maps with a supersonic base (e.g. Harbor Mouth)',
    when: 'Locks on visibly (a red line to its ship), then crosses the screen in about a second.',
    what: 'A supersonic missile: you see the lock, then it is there. One hit downs it, if you are fast.',
    source: 'src/v3/ui/render.ts:drawSupersonic',
    zoom: 3.5,
    setup: foeSetup('supersonic', { via: 'queue', test: 't.y > 280', size: 70 }),
  },
  {
    id: 'heavy-missile',
    name: 'Heavy Cruise Missile',
    group: 'Enemies',
    where: 'Every map from mid-campaign waves',
    when: 'Launched from an enemy base; slow and armoured, it crawls to a ship and bursts wide.',
    what: 'Slow, armoured, a big splash: it needs several hits (its pips show how many are left).',
    source: 'src/v3/ui/render.ts:drawThreat (heavy) + missile',
    zoom: 3.5,
    setup: foeSetup('heavy', { via: 'queue', test: 't.y > 300', size: 70 }),
  },
  {
    id: 'cluster-missile',
    name: 'Cluster Missile',
    group: 'Enemies',
    where: 'Maps with a cluster base (chapter 1 on)',
    when: 'Launched from an enemy base; close to its target it splits into a spray of bomblets unless it is hit first.',
    what: 'Splits into bomblets close to its target unless it is hit first.',
    source: 'src/v3/ui/render.ts:drawThreat (cluster) + missile',
    zoom: 4,
    setup: foeSetup('cluster', { via: 'queue', test: 't.y > 260', size: 50 }),
  },
  {
    id: 'mothership',
    name: 'Drone Mothership',
    group: 'Enemies',
    where: 'Maps with a mothership base (chapter 1 on)',
    when: 'Drifts out from an enemy base towards the carrier, dropping mini-drones as it goes, until shot down.',
    what: 'Drifts at the carrier dropping mini-drones until it is shot down.',
    source: 'src/v3/ui/render.ts:drawThreat (mothership)',
    zoom: 3,
    setup: foeSetup('mothership', { via: 'queue', test: 't.y > 260', size: 80 }),
  },
  {
    id: 'strike-jet',
    name: 'Strike Jet',
    group: 'Enemies',
    where: 'Every map, from its aircraft wave',
    when: 'Warned by an arrow at the screen edge, it flies a strafing run along the convoy; its guns hit every hull under its line.',
    what: 'A jet on a strafing run along the convoy: guns hit every hull under its line. Three hits down it.',
    source: 'src/v3/ui/render.ts:drawPlane (strafer)',
    zoom: 3,
    setup: foeSetup('strafer', { via: 'queue', test: 't.x > 500 && t.x < 1100', size: 90, m: 120, max: 45 }),
  },
  {
    id: 'missile-bomber',
    name: 'Missile Bomber',
    group: 'Enemies',
    where: 'Every map, from its bomber wave',
    when: 'Warned at the edge, it crosses the map slower than a jet and drops guided missiles on the convoy as it passes.',
    what: 'A slower aircraft that drops guided missiles on the convoy as it passes. Three hits down it.',
    source: 'src/v3/ui/render.ts:drawPlane (bomber)',
    zoom: 3,
    setup: foeSetup('bomber', { via: 'queue', test: 't.x > 400 && t.x < 1200', size: 100, m: 120, max: 45 }),
  },

  // Enemies: the enemy build (data/foes.ts).
  {
    id: 'scavenger-drone',
    foe: 'scavenger',
    group: 'Enemies',
    when: 'Flies in from the top edge and hovers over your pickups, its ring locking every one inside it.',
    source: 'src/v3/ui/foes.ts:drawScavenger',
    zoom: 3.2,
    setup: (g, v, until) => {
      // A drop on the water for it to sit over.
      g.pickups.push({ id: g.nextId++, kind: 'repair', x: 700, y: 330, age: 1 });
      v.foe('scavenger', 1);
      const find = (g) => g.threats.find((t) => t.kind === 'scavenger' && t.y > 160);
      until((g) => { const t = find(g); return t && t.age > 7; }, 20);
      const t = find(g);
      return t ? { x: t.x, y: t.y, size: 80 } : null;
    },
  },
  {
    id: 'stealth-strafer',
    foe: 'stealthJet',
    group: 'Enemies',
    when: 'No warning arrow: it comes in low from a screen edge on a short strafing run over the convoy.',
    source: 'src/v3/ui/foes.ts:drawStealthJet',
    zoom: 3,
    setup: foeSetup('stealthJet', { test: 't.x > 500 && t.x < 1100', size: 80, m: 120 }),
  },
  {
    id: 'dive-bomber',
    foe: 'diveBomber',
    group: 'Enemies',
    when: 'A target circle appears on the water ahead of a ship; then the plane dives in out of nowhere and drops its red bomb.',
    source: 'src/v3/ui/foes.ts:drawDiveBomber',
    zoom: 3.2,
    setup: (g, v, until) => {
      v.foe('diveBomber', 1);
      const find = (g) => g.threats.find((t) => t.kind === 'diveBomber' && t.x > 250 && t.x < 1350 && t.y > 260 && t.y < 700);
      until((g) => !!find(g), 30);
      const t = find(g);
      return t ? { x: t.x, y: t.y, size: 80 } : null;
    },
  },
  {
    id: 'siege-battery',
    foe: 'siege',
    group: 'Enemies',
    when: 'A hatch opens on the enemy shore and the gun rises out of it to shell circles on the lane, then sinks back.',
    source: 'src/v3/ui/foes.ts:drawSiege',
    zoom: 3.2,
    setup: (g, v, until) => {
      v.foe('siege', 1);
      const find = (g) => g.threats.find((t) => t.kind === 'siege' && !t.dead);
      until((g) => { const t = find(g); return t && t.age > 2.5; }, 30);
      const t = find(g);
      return t ? { x: t.x, y: t.y, size: 70 } : null;
    },
  },
  {
    id: 'spotter-plane',
    foe: 'spotter',
    group: 'Enemies',
    when: 'Flies in from an edge, circles over a ship and paints it; artillery from off the map falls on the painted ship.',
    source: 'src/v3/ui/foes.ts:drawSpotter',
    zoom: 3,
    setup: foeSetup('spotter', { test: 't.age > 4', size: 80, m: 200 }),
  },
  {
    id: 'repair-ship',
    foe: 'tender',
    group: 'Enemies',
    when: 'Sails in from the edge to a spot in open water and mends the most damaged enemy near it, a pulse at a time.',
    source: 'src/v3/ui/foes.ts:drawTender',
    zoom: 2.8,
    setup: foeSetup('tender', { test: 't.age > 8', size: 100, max: 40 }),
  },
  {
    id: 'bodyguard-ring',
    foe: 'bodyguard',
    group: 'Enemies',
    when: 'A heavy missile out of an enemy base with a ring of guard drones circling it, taking your shots for it.',
    source: 'src/v3/ui/foes.ts (guard) + render.ts:drawThreat (heavy)',
    zoom: 2.6,
    setup: foeSetup('guard', { find: 'heavy', test: 't.y > 300', size: 120 }),
  },
  {
    id: 'lure-beacon',
    foe: 'lure',
    group: 'Enemies',
    when: 'Rises out of the water near the lane; its ring pulls every Auto weapon inside it onto itself.',
    source: 'src/v3/ui/foes.ts:drawLure',
    zoom: 2.6,
    setup: foeSetup('lure', { test: 't.age > 3', size: 110 }),
  },
  {
    id: 'incendiary-missile',
    foe: 'cloud',
    group: 'Enemies',
    when: 'A slow firebomb out of an enemy base; where it bursts, a fireball burns on the water.',
    source: 'src/v3/ui/foes.ts:drawCloud',
    zoom: 3.5,
    setup: foeSetup('cloud', { test: 't.y > 280', size: 60 }),
  },
  {
    id: 'drifting-mine',
    name: 'Drifting Mine',
    group: 'Enemies',
    where: "Sowers' Reach (Dark Water, chapter 3)",
    when: 'Laid unseen (rings on the water), it drifts across the lane on the current; a ship that touches it takes three.',
    what: 'A mine adrift on the current: a ship that touches it takes 3 damage. Shoot it first.',
    source: 'src/v3/ui/render.ts:drawThreat (mine)',
    // The quick slice without its encounters: their mines are laid unseen
    // (shown only as a ship nears one).
    start: 'lab=map-sowers&plays=slice&enc=0',
    keepQueue: true,
    zoom: 4,
    setup: foeSetup('mine', { via: 'none', test: '!t.hidden && t.age > 1', size: 50, max: 90 }),
  },
  {
    id: 'fast-attack-boat',
    name: 'Fast Attack Boat',
    group: 'Enemies',
    where: "Smugglers' Coves (Open War, chapter 4)",
    when: 'Bursts out of a cove on the shore and rams a ship, leaving a white wake behind it.',
    what: 'A fast attack boat out of a cove: it rams a ship. Two hits sink it.',
    source: 'src/v3/ui/boats.ts:drawAttackBoat',
    start: 'lab=map-coves&plays=slice',
    keepQueue: true,
    zoom: 3.5,
    setup: foeSetup('fastboat', { via: 'none', test: 't.age > 1.5', size: 60, max: 60 }),
  },

  // Enemy structures.
  {
    id: 'enemy-silo',
    name: 'Enemy Launch Site',
    group: 'Enemy structures',
    where: 'Every map: the enemy shore across the water',
    when: 'Always there; its hatch opens as it launches what the wave sends.',
    what: 'An enemy launch base on the far shore: the drones and missiles of a wave leave from its hatch.',
    source: 'src/v3/ui/render.ts:drawBases',
    zoom: 3,
    setup: (g, v, until) => {
      g.queue.unshift({ at: g.waveT + 0.3, kind: 'heavy', base: 1 });
      until((g) => g.threats.some((t) => t.kind === 'heavy'), 5);
      const b = g.map.bases[1];
      return { x: b.x, y: b.y + 10, size: 80 };
    },
  },
  {
    id: 'oil-rig',
    name: 'Oil Rig',
    group: 'Enemy structures',
    where: 'The Rig Field (Dark Water, chapter 3)',
    when: 'Stands in the water from the start; enemies launch off it until you bring it down (it takes forty hits).',
    what: 'An enemy oil rig: a launch site out on the water. Shot down, it always drops something.',
    source: 'src/v3/ui/render.ts:drawBases (rig)',
    start: 'lab=map-rigs&plays=slice',
    zoom: 2.4,
    setup: (g, v, until) => {
      until((g) => g.t > 1, 2);
      const rigs = g.map.bases.filter((b) => b.rig);
      const b = rigs.sort((a, b) => Math.abs(a.x - 800) - Math.abs(b.x - 800))[0] ?? g.threats.find((t) => t.kind === 'rig');
      return b ? { x: b.x, y: b.y, size: 120 } : null;
    },
  },
  {
    id: 'dreadnought',
    name: 'Dreadnought',
    group: 'Enemy structures',
    where: 'Dreadnought Pass (Dark Water, chapter 3)',
    when: 'Its boss passes: the battleship sails across the map, its deck turrets firing on the convoy; shoot the turrets out, then the hull.',
    what: 'The enemy battleship: fifty hits of hull, with gun turrets on its deck that can be shot out one by one.',
    source: 'src/v3/ui/dread.ts:drawDreadnought + drawTurret',
    start: 'lab=map-dreadnought&plays=slice',
    zoom: 1.5,
    setup: (g, v, until) => {
      const find = (g) => g.threats.find((t) => t.kind === 'dreadnought' && !t.dead);
      until((g) => { const t = find(g); return t && t.x > 600 && t.x < 1000; }, 120);
      const t = find(g);
      return t ? { x: t.x, y: t.y, size: 330 } : null;
    },
  },
  {
    id: 'citadel',
    name: 'The Citadel',
    group: 'Enemy structures',
    where: 'Citadel of Vey (Open War, chapter 4, the last map)',
    when: 'The fortress on the far shore launches the map\'s heaviest salvos; shield generators raise a dome over it.',
    what: 'The enemy keep: forty hits, under a dome while its shield generators stand.',
    source: 'src/v3/ui/citadel.ts:drawKeep',
    start: 'lab=map-citadel&plays=slice',
    zoom: 2.5,
    setup: (g, v, until) => {
      until((g) => g.t > 1, 2);
      const t = g.threats.find((t) => t.kind === 'citadel' && !t.dead);
      return t ? { x: t.x, y: t.y, size: 170 } : null;
    },
  },
  {
    id: 'shield-generator',
    name: 'Shield Generator',
    group: 'Enemy structures',
    where: 'Citadel of Vey (Open War, chapter 4, the last map)',
    when: 'Stand round the Citadel and hold its dome up; bring them down to open the keep to your shots.',
    what: 'A shield generator: ten hits. While any stands, the Citadel is under its dome.',
    source: 'src/v3/ui/citadel.ts:drawGenerator',
    start: 'lab=map-citadel&plays=slice',
    zoom: 2.6,
    setup: (g, v, until) => {
      until((g) => g.t > 1, 2);
      const t = g.threats.filter((t) => t.kind === 'generator' && !t.dead).sort((a, b) => Math.abs(a.x - 800) - Math.abs(b.x - 800))[0];
      return t ? { x: t.x, y: t.y, size: 90 } : null;
    },
  },

  // Your weapons.
  {
    id: 'airstrike-jet',
    name: 'Air Strike',
    group: 'Your weapons',
    where: 'Any map, once Air Strike is drafted',
    when: 'Loaded from a weapon drop: each tap sends one of your jets low across that row of the map.',
    what: 'Each tap sends a jet down that row: 2 hits on everything under it. 2 rounds a jet.',
    source: 'src/v3/ui/render.ts:drawFrame (allies) / drawAlly',
    zoom: 3,
    act: async (page) => {
      await loadGun(page, 'airstrike', 1);
      await tapWorld(page, 800, 330);
      await page.evaluate(STEP('(g) => g.allies.some((a) => a.x > 650 && a.x < 950)', 5));
      return page.evaluate(() => {
        const a = window.__v3.game().allies.find((a) => a.x > 600 && a.x < 1000);
        return a ? { x: a.x, y: a.y, size: 90 } : null;
      });
    },
  },
  {
    id: 'flak-cloud',
    name: 'Flak Cannon',
    group: 'Your weapons',
    where: 'Any map, once Flak Cannon is drafted',
    when: 'Loaded from a weapon drop: each tap fires a shell that bursts into a cloud where you tapped.',
    what: 'Each shell leaves a flak cloud for 1.5 s; anything in it takes 1 hit every 0.7 s.',
    source: 'src/v3/ui/render.ts:drawFields (flak)',
    zoom: 2.4,
    act: async (page) => {
      await loadGun(page, 'flak', 2);
      await tapWorld(page, 800, 330);
      await page.evaluate(STEP("(g) => g.fields.some((f) => f.kind === 'flak' && f.t > 0.35)", 5));
      return page.evaluate(() => {
        const f = window.__v3.game().fields.find((f) => f.kind === 'flak');
        return f ? { x: (f.x1 + f.x2) / 2, y: (f.y1 + f.y2) / 2, size: 120 } : null;
      });
    },
  },
  {
    id: 'charge-lance',
    name: 'Charge Lance',
    group: 'Your weapons',
    where: 'Any map, once Charge Lance is drafted',
    when: 'Loaded from a weapon drop: hold a finger on the water to charge it, let go to fire a bolt from the carrier through everything in line.',
    what: 'Tap: a normal shot. Hold 0.35 s: a 3-hit bolt. Hold 0.7 s: a 6-hit lance through everything in line. (Shown: level 3, Sunspear, a full lance that leaves a burning line.)',
    source: 'src/v3/ui/render.ts:drawFx (lance) + drawFields (sun)',
    zoom: 1.4,
    act: async (page) => {
      await loadGun(page, 'lance', 3);
      await gesture(page, [{ x: 1040, y: 230 }], 60);
      await page.evaluate(() => {
        window.__v3.freeze(false);
        window.__v3.tick(16);
        window.__v3.tick(16);
        window.__v3.freeze(true);
      });
      return page.evaluate(() => {
        const g = window.__v3.game();
        const c = g.map.carrier;
        // The carrier's charge ring and the start of the lance.
        return { x: c.x + (1040 - c.x) * 0.28, y: c.y + (230 - c.y) * 0.28, size: 300 };
      });
    },
  },
  {
    id: 'laser-cutter',
    name: 'Laser Cutter',
    group: 'Your weapons',
    where: 'Any map, once Laser Cutter is drafted',
    when: 'Loaded from a weapon drop: swipe a finger across the water and the laser cuts along it.',
    what: 'Swipe across threats: 1 hit on everything under your finger. Keep it down to keep cutting. (Shown: level 3, Searing Edge, the cut left lit.)',
    source: 'src/v3/ui/render.ts:drawPlanWeapons (cutter) + drawFields (laser)',
    zoom: 1.7,
    act: async (page) => {
      await loadGun(page, 'cutter', 3);
      const pts = [];
      for (let i = 0; i <= 10; i++) pts.push({ x: 640 + i * 32, y: 300 + Math.sin(i / 3) * 30 });
      await gesture(page, pts, 2, false);
      return { x: 800, y: 310, size: 220 };
    },
  },
  {
    id: 'boomerang',
    name: 'Boomerang',
    group: 'Your weapons',
    where: 'Any map, once Boomerang is drafted',
    when: 'Loaded from a weapon drop: each tap throws a spinning blade from the carrier out to the tap and back.',
    what: 'Each tap throws a blade to the threat and back: 1 hit on everything it passes, both ways.',
    source: 'src/v3/ui/render.ts:drawBlade',
    zoom: 4,
    act: async (page) => {
      await loadGun(page, 'boomerang', 2);
      await tapWorld(page, 800, 260);
      await page.evaluate(STEP('(g) => g.blades.some((b) => b.y < g.map.carrier.y - 200)', 4));
      return page.evaluate(() => {
        const b = window.__v3.game().blades[0];
        return b ? { x: b.x, y: b.y, size: 50 } : null;
      });
    },
  },
  {
    id: 'frigate-escort',
    name: 'Frigate Escort',
    group: 'Your weapons',
    where: 'Any map, once Frigate Escort is drafted',
    when: 'Loaded from a weapon drop: frigates sail in beside the convoy and fire on their own while it lasts.',
    what: 'Two frigates sail in and fire on their own, a shot every 0.9 s each.',
    source: 'src/v3/ui/render.ts:drawEscort',
    zoom: 3,
    act: async (page) => {
      await loadGun(page, 'frigate', 1);
      await page.evaluate(STEP('(g) => g.escorts.some((e) => e.x > 450 && e.x < 1150)', 15));
      return page.evaluate(() => {
        const e = window.__v3.game().escorts.find((e) => e.x > 450 && e.x < 1150);
        return e ? { x: e.x, y: e.y, size: 80 } : null;
      });
    },
  },
  {
    id: 'gunship-pair',
    name: 'Gunship Pair',
    group: 'Your weapons',
    where: 'Any map, once Gunship Pair is drafted',
    when: 'Loaded from a weapon drop: two helicopters lift off and hover over the convoy, firing rockets on their own.',
    what: 'Two helicopters hover over the convoy, each firing a rocket at the thickest cluster every 1.25 s.',
    source: 'src/v3/ui/render.ts:drawGunship',
    zoom: 3.2,
    act: async (page) => {
      // They hover over the convoy: wait for it to be well in.
      await page.evaluate(STEP('(g) => g.ships.length && g.ships.reduce((a, s) => a + s.x, 0) / g.ships.length > 600', 90));
      await loadGun(page, 'gunships', 1);
      await page.evaluate(STEP('(g) => g.helis.length && g.helis.every((h) => h.x > 250 && h.x < 1350)', 12));
      return page.evaluate(() => {
        const h = window.__v3.game().helis[0];
        return h ? { x: h.x, y: h.y, size: 80 } : null;
      });
    },
  },
  {
    id: 'shield-boost',
    name: 'Shield',
    group: 'Your weapons',
    where: 'Any map, once the Shield boost is drafted',
    when: 'A boost from a weapon drop: every ship and the carrier glow under a shield bubble while it lasts.',
    what: 'For 15 s, ships and the carrier take no damage from missiles, drones and boats; breaks after 2 hits.',
    source: 'src/v3/ui/render.ts:drawShields',
    zoom: 2.6,
    act: async (page) => {
      await page.evaluate(STEP('(g) => g.ships.some((s) => s.x > 600 && s.x < 900)', 90));
      await loadGun(page, 'shield', 1, { x: 1100, y: 620 });
      await page.evaluate(STEP('(g) => true', 1));
      await page.evaluate(() => window.__v3.advance(0.6));
      return page.evaluate(() => {
        const s = window.__v3.game().ships.filter((s) => s.x > 550 && s.x < 950)[0];
        return s ? { x: s.x, y: s.y, size: 110 } : null;
      });
    },
  },

  // Pickups.
  {
    id: 'repair-crate',
    name: 'Repair Pickup',
    group: 'Pickups',
    where: 'Every map',
    when: 'Dropped on the water where an enemy is shot down (now and then); tap it before it fades.',
    what: 'A repair drop: tapped, it mends the most damaged ship.',
    source: 'src/v3/ui/render.ts:drawPickup (repair)',
    zoom: 3.5,
    setup: (g, v, until) => {
      g.pickups.push({ id: g.nextId++, kind: 'repair', x: 900, y: 330, age: 0 });
      until((g) => g.pickups[g.pickups.length - 1].age > 0.8, 2);
      return { x: 900, y: 330, size: 70 };
    },
  },
  {
    id: 'cargo-plane-drop',
    name: 'Supply Run Cargo Plane',
    group: 'Pickups',
    where: 'Any map, once the Supply Run boost is drafted',
    when: 'A boost from a weapon drop: a cargo plane crosses the map and drops crates on parachutes; tap the crates you want.',
    what: 'A cargo plane drops 3 crates: ammo, a repair and one of your weapons or boosts. Tap the crates you want.',
    source: 'src/v3/ui/render.ts:drawCargoPlane + drawChute',
    zoom: 2.2,
    act: async (page) => {
      await loadGun(page, 'flak', 1);
      await loadGun(page, 'supplyRun', 1, { x: 1100, y: 620 });
      await page.evaluate(STEP('(g) => g.pickups.some((p) => p.chute) && g.planes.length', 20));
      await page.evaluate(STEP('(g) => g.planes.length && Math.abs(g.planes[0].x - 800) < 140', 10));
      return page.evaluate(() => {
        const g = window.__v3.game();
        const p = g.planes[0];
        return p ? { x: p.x, y: p.y + 30, size: 150 } : null;
      });
    },
  },

  // Effects.
  {
    id: 'nuke-blast',
    name: 'Nuke',
    group: 'Effects',
    where: 'Every map, from wave 3 (the rarest drop)',
    when: 'Tap the Nuke drop: a flash and a shock wave clear the screen of enemies.',
    what: 'The Nuke: one tap and everything on screen is destroyed (structures take 3 hits).',
    source: 'src/v3/ui/render.ts:drawFx (nuke) + drawPickup (nuke)',
    zoom: 1.3,
    act: async (page) => {
      await page.evaluate(() => {
        const g = window.__v3.game();
        for (let i = 0; i < 4; i++) g.queue.unshift({ at: g.waveT, kind: 'drone', base: i % g.map.bases.length });
        g.pickups.push({ id: g.nextId++, kind: 'nuke', x: 800, y: 380, age: 1 });
      });
      await page.evaluate(STEP("(g) => g.threats.filter((t) => t.kind === 'drone' && t.y > 250).length > 2", 15));
      await tapWorld(page, 800, 380);
      // Early: the flash still up and the shock ring rolling out of the
      // carrier (where the blast is centred).
      await page.evaluate(STEP("(g) => g.fx.some((f) => f.kind === 'nuke' && f.age > 0.14)", 3));
      return page.evaluate(() => {
        const c = window.__v3.game().map.carrier;
        return { x: c.x, y: c.y - 120, size: 460 };
      });
    },
  },
  {
    id: 'dreadnought-sinking',
    name: 'Dreadnought Sinking',
    group: 'Effects',
    where: 'Dreadnought Pass (Dark Water, chapter 3)',
    when: 'When the Dreadnought\'s hull runs out: it lists, burns, breaks in two at the waist and slips under.',
    what: 'The battleship\'s end (about 3 s): secondary explosions, black smoke, the hull breaking in two, then a splash and an oil slick.',
    source: 'src/v3/ui/sinking.ts:drawSinking',
    start: 'lab=map-dreadnought&plays=slice',
    zoom: 1.5,
    act: async (page) => {
      // (Left alone it reaches the convoy's line at about x 940 and the run
      // is lost: it is sunk on its way in.)
      await page.evaluate(STEP("(g) => g.threats.some((t) => t.kind === 'dreadnought' && t.x < 1150)", 60));
      // Its hull and turrets down to their last point, then shot as the
      // player would: the turrets first, then the hull.
      await page.evaluate(() => {
        for (const t of window.__v3.game().threats) if (t.kind === 'dreadnought' || t.kind === 'turret') t.hp = 1;
      });
      for (let i = 0; i < 12; i++) {
        const t = await page.evaluate(() => {
          const g = window.__v3.game();
          const live = g.threats.filter((t) => (t.kind === 'turret' || t.kind === 'dreadnought') && !t.dead);
          const t = live.find((t) => t.kind === 'turret') ?? live[0];
          return t ? { x: t.x, y: t.y } : null;
        });
        if (!t || (await page.evaluate(() => window.__v3.game().fx.some((f) => f.kind === 'wreck')))) break;
        await tapWorld(page, t.x, t.y);
        await page.evaluate(STEP("(g) => g.fx.some((f) => f.kind === 'wreck') || !g.interceptors.length", 3));
      }
      // The break: fire in the gap, the stern going.
      // Run on as frames (not sim steps alone), so the kills' gold call-outs
      // over the hull (the screen's impact rings, 0.75 s) have faded too.
      await page.evaluate(() => {
        const v = window.__v3;
        v.freeze(false);
        for (let i = 0; i < 400 && !v.game().fx.some((f) => f.kind === 'wreck' && f.age / f.life > 0.45); i++) v.tick(16);
        v.freeze(true);
      });
      return page.evaluate(() => {
        const g = window.__v3.game();
        // The kill call-outs ("TURRET DOWN", "DREADNOUGHT SUNK") and the
        // drops they left are over the hull: cleared from the frame.
        g.fx = g.fx.filter((f) => f.kind !== 'text');
        g.pickups = [];
        const f = g.fx.find((f) => f.kind === 'wreck');
        return f ? { x: f.x, y: f.y, size: 330 } : null;
      });
    },
  },
];

// The Rocket Truck's cycle (the player asked, Dec 8, whether the launcher
// raises and then fires): driving, half raised, raised, firing. Each setup
// runs in the page, so its test is written out in full.
const TRUCK_STAGES = [
  {
    id: 'truck-1-driving', name: 'Rocket Truck: driving', group: 'Enemies', foe: 'rocketTruck', source: 'src/v3/ui/foes.ts:drawRocketTruck', zoom: 3.5,
    setup: (g, v, until) => {
      g.queue.unshift({ at: g.waveT, kind: 'rocketTruck', base: 1, road: 1 });
      const find = (g) => g.threats.find((t) => t.kind === 'rocketTruck');
      until((g) => { const t = find(g); const f = (t && t.foe) || {}; return !!t && (f.state ?? 0) === 0 && (f.t ?? 0) > 2.5; }, 30);
      const t = find(g);
      return { x: t.x, y: t.y, size: 60 };
    },
  },
  {
    id: 'truck-2-raising', name: 'Rocket Truck: raising', group: 'Enemies', foe: 'rocketTruck', source: 'src/v3/ui/foes.ts:drawRocketTruck', zoom: 3.5,
    setup: (g, v, until) => {
      g.queue.unshift({ at: g.waveT, kind: 'rocketTruck', base: 1, road: 1 });
      const find = (g) => g.threats.find((t) => t.kind === 'rocketTruck');
      until((g) => { const t = find(g); const f = (t && t.foe) || {}; return !!t && f.state === 1 && f.t >= 1.2; }, 30);
      const t = find(g);
      return { x: t.x, y: t.y, size: 60 };
    },
  },
  {
    id: 'truck-3-raised', name: 'Rocket Truck: raised', group: 'Enemies', foe: 'rocketTruck', source: 'src/v3/ui/foes.ts:drawRocketTruck', zoom: 3.5,
    setup: (g, v, until) => {
      g.queue.unshift({ at: g.waveT, kind: 'rocketTruck', base: 1, road: 1 });
      const find = (g) => g.threats.find((t) => t.kind === 'rocketTruck');
      until((g) => { const t = find(g); const f = (t && t.foe) || {}; return !!t && f.state === 1 && f.t >= 2.3; }, 30);
      const t = find(g);
      return { x: t.x, y: t.y, size: 60 };
    },
  },
  {
    id: 'truck-4-firing', name: 'Rocket Truck: firing', group: 'Enemies', foe: 'rocketTruck', source: 'src/v3/ui/foes.ts:drawRocketTruck', zoom: 3.5,
    setup: (g, v, until) => {
      g.queue.unshift({ at: g.waveT, kind: 'rocketTruck', base: 1, road: 1 });
      const find = (g) => g.threats.find((t) => t.kind === 'rocketTruck');
      until((g) => { const t = find(g); const f = (t && t.foe) || {}; return !!t && f.state === 2 && f.t > 0.12; }, 30);
      const t = find(g);
      return { x: t.x, y: t.y, size: 60 };
    },
  },
];
const ROUNDS = { 1: ASSETS, 2: ASSETS2, truck: TRUCK_STAGES };

// --- Browser -----------------------------------------------------------------

async function startRun(page, a = {}) {
  await page.goto(`${BASE_URL}/v3.html?seed=7`, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  if (a.start) {
    // A Test Lab link: the map's run starts as the page opens.
    await page.goto(`${BASE_URL}/v3.html?seed=7&${a.start}`, { waitUntil: 'networkidle' });
  } else {
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-screen="menu"]');
    await page.tap('[data-map="strait"]');
    await page.waitForSelector('[data-screen="loadout"]');
    await page.tap('[data-start]');
  }
  await page.waitForSelector('.playing');
  await page.evaluate((keep) => {
    const v = window.__v3;
    v.clock(true);
    v.freeze(true);
    // A clean field: the wave's own launches are put off (not dropped: an
    // empty queue ends the wave), so the asset is what's on screen (plus the
    // convoy). `keep` (round 2): an asset that is the wave's own launch.
    if (!keep) {
      for (const q of v.game().queue) q.at += 10000;
      for (const c of v.game().enc?.calls ?? []) c.at += 10000;
    }
    const st = document.createElement('style');
    st.textContent = '.v2-alert { display: none !important; }';
    document.head.append(st);
  }, !!a.keepQueue);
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

async function draw(page) {
  // Paused, a tick only redraws (when the layout or the step count has
  // changed since the last frame drawn).
  await page.evaluate(() => {
    window.__v3.tick(16);
    window.__v3.tick(16);
  });
}

/** Is this screenshot blank (the canvas cleared, nothing drawn)? Mostly
 *  page black. */
async function blank(tool, buf) {
  return tool.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data;
    // The page behind the canvas (and the rail) is near black (#070d12);
    // the sea, the land and the art are not.
    let dark = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 50) dark++;
    return dark / (d.length / 4) > 0.5;
  }, buf.toString('base64'));
}

/** A screenshot of the frozen frame. A resize can clear the canvas and a
 *  frozen frame isn't redrawn on its own (it is drawn once per step count
 *  and layout), so a blank shot is retaken after nudging the window a pixel
 *  and back (a new layout: the same frame drawn again). */
async function shoot(page, tool, clip) {
  for (let i = 0; i < 5; i++) {
    const buf = await page.screenshot({ clip });
    if (!(await blank(tool, buf))) return buf;
    const vp = page.viewportSize();
    await page.setViewportSize({ width: vp.width + 1, height: vp.height });
    await page.waitForTimeout(100);
    await draw(page);
    await page.setViewportSize(vp);
    await page.waitForTimeout(100);
    await draw(page);
  }
  throw new Error('the frame stays blank');
}

async function resize(page, toPng, buf, w, h, type) {
  const url = await toPng.evaluate(
    async ({ b64, w, h, type }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(img, 0, 0, w, h);
      return c.toDataURL(type, 0.88);
    },
    { b64: buf.toString('base64'), w, h, type },
  );
  return Buffer.from(url.split(',')[1], 'base64');
}

async function renderAsset(browser, tool, a) {
  const ctx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
  try {
    return await renderIn(ctx, tool, a);
  } finally {
    await ctx.close();
  }
}

async function renderIn(ctx, tool, a) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await startRun(page, a);
  let pos;
  if (a.act) pos = await a.act(page);
  // (A setup is a function, or its source as a string: foeSetup below.)
  else pos = await page.evaluate(`(() => { const v = window.__v3; const until = ${STEP_UNTIL}; return (${a.setup})(v.game(), v, until); })()`);
  if (!pos) throw new Error(`${a.id}: not on screen`);
  if (!onScreen(pos, 20)) console.warn(`${a.id}: near the edge`, pos);
  // SHIFT_T (seconds): move only the draw clock on, nothing in the sim, to
  // see an animation (a prop turning) at another moment of the same frame.
  if (process.env.SHIFT_T) await page.evaluate((dt) => { window.__v3.game().t += dt; }, +process.env.SHIFT_T);
  await draw(page);
  if (process.env.DEBUG) await page.screenshot({ path: `${OUT_DIR}/debug-${a.id}.png` });

  // Context: a 16:9 crop of the phone screen, the full height, round the asset.
  const c = await page.evaluate(({ x, y }) => window.__v3.toClient(x, y), pos);
  const ch = PHONE.height;
  const cw = Math.round((ch * 16) / 9);
  const cx = Math.max(0, Math.min(PHONE.width - cw, c.x - cw / 2));
  const shot = await shoot(page, tool, { x: cx, y: 0, width: cw, height: ch });
  const ctxJpg = await resize(page, tool, shot, CTX_W, CTX_H, 'image/jpeg');
  writeFileSync(`${OUT_DIR}/context/${a.id}.jpg`, ctxJpg);
  const scale1 = (await page.evaluate(() => window.__v3.toClient(100, 0).x - window.__v3.toClient(0, 0).x)) / 100;
  const mark = {
    x: +((c.x - cx) / cw).toFixed(3),
    y: +(c.y / ch).toFixed(3),
    r: +((pos.size * 0.75 * scale1) / cw).toFixed(3),
  };

  // Close: blow the window up so the square crop is CLOSE_PX device pixels
  // wide (CLOSE_PX / DPR CSS px), the same frozen frame drawn bigger.
  const side = pos.size * (a.zoom ?? 3.5);
  const k = Math.max(1, Math.min(7, CLOSE_PX / DPR / (side * scale1)));
  await page.setViewportSize({ width: Math.round(PHONE.width * k), height: Math.round(PHONE.height * k) });
  await page.waitForTimeout(150);
  await draw(page);
  const big = await page.evaluate(({ x, y }) => ({ c: window.__v3.toClient(x, y), s: (window.__v3.toClient(100, 0).x - window.__v3.toClient(0, 0).x) / 100 }), pos);
  const sideCss = side * big.s;
  const vp = page.viewportSize();
  const bx = Math.max(0, Math.min(vp.width - sideCss, big.c.x - sideCss / 2));
  const by = Math.max(0, Math.min(vp.height - sideCss, big.c.y - sideCss / 2));
  const closeRaw = await shoot(page, tool, { x: bx, y: by, width: sideCss, height: sideCss });
  writeFileSync(`${OUT_DIR}/close/${a.id}.png`, await resize(page, tool, closeRaw, CLOSE_PX, CLOSE_PX, 'image/png'));
  if (errors.length) console.warn(`${a.id}: page errors`, errors);
  return mark;
}

// --- Main ----------------------------------------------------------------------

/** The foes' names, chapters and blurbs, read from the game's data. */
function foeData() {
  const src = readFileSync('src/v3/data/foes.ts', 'utf8');
  const maps = readFileSync('src/v3/data/maps.ts', 'utf8');
  const chapters = [...maps.matchAll(/\{ n: (\d), name: '([^']+)' \}/g)].map((m) => m[2]);
  const out = {};
  for (const m of src.matchAll(/^\s+(\w+): \{ id: '\w+', name: '([^']+)', chapter: (\d).*?blurb: '((?:[^'\\]|\\.)*)' \},$/gm)) {
    out[m[1]] = { name: m[2], chapter: +m[3], chapterName: chapters[+m[3] - 1], blurb: m[4].replace(/\\'/g, "'") };
  }
  return out;
}

// The map each foe debuts on: data/foes.ts DEBUT_SLOTS, or else the chapter's
// new enemies in turn over its maps in data/maps.ts MAP_ORDER (the rule in
// data/mapRules.ts leadStart). Kept by hand: check it when adding a foe.
const DEBUT_MAP = {
  attackHeli: 'The Island',
  torpedoSub: 'The Behemoth Run',
  armored: 'The Needle of Bosk',
  rocketTruck: 'The Gauntlet',
  stealthBomber: "Sowers' Reach",
  // Round 2.
  sprinter: 'The Strait',
  hydra: 'Lee of Marrow',
  scavenger: 'The Archipelago',
  stealthJet: 'Battery Point',
  diveBomber: 'The Rig Field',
  siege: 'The Black Strait',
  spotter: 'Dreadnought Pass',
  tender: "Smugglers' Coves",
  bodyguard: 'The Sharra Delta',
  lure: 'Dunmar Crossing',
  cloud: 'Tidewater Flats',
};

async function main() {
  const only = process.argv.slice(2);
  mkdirSync(`${OUT_DIR}/close`, { recursive: true });
  mkdirSync(`${OUT_DIR}/context`, { recursive: true });
  const manifestPath = `${OUT_DIR}/manifest.json`;
  const old = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : [];
  const foes = foeData();
  const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] });
  const tool = await (await browser.newContext({ deviceScaleFactor: 1 })).newPage();
  const manifest = [];
  const failed = [];
  try {
    for (const a of ROUNDS[ROUND]) {
      let mark = old.find((o) => o.id === a.id)?.mark;
      if (!only.length || only.includes(a.id)) {
        try {
          mark = await renderAsset(browser, tool, a);
          console.log(`${a.id}: ok`, JSON.stringify(mark));
        } catch (e) {
          // The rest still render; the manifest keeps its old mark, if any.
          failed.push(a.id);
          console.error(`${a.id}: FAILED`, e.message);
        }
      }
      const f = a.foe ? foes[a.foe] : null;
      manifest.push({
        id: a.id,
        name: f?.name ?? a.name,
        group: a.group,
        where: a.where ?? `Debuts on ${DEBUT_MAP[a.foe]} (chapter ${f.chapter}, ${f.chapterName})`,
        when: a.when ?? FOE_WORDS[a.foe].when,
        what: a.what ?? f.blurb,
        source: a.source,
        close: `close/${a.id}.png`,
        context: `context/${a.id}.jpg`,
        mark,
      });
    }
  } finally {
    await browser.close();
  }
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`wrote ${manifestPath}`);
  if (failed.length) {
    console.error(`failed: ${failed.join(' ')}`);
    process.exitCode = 1;
  }
}

await main();
