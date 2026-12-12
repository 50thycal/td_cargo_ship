// The fifteen maps the 20-map plan added (docs/design/v3-maps-plan.md),
// approved by the player's review. Laid out in the plan's diagrams
// (docs/design/v3-maps-plan/NN-id.svg); the unique system each one brings is
// named in its comment. MAP_ORDER (maps.ts) sets where each sits.

import { arc, bypass, closeBottom, closeTop, curve, islet, lens, rough, shore, smooth } from './geo';
import type { BaseDef, MapDef, MapId } from './mapTypes';


// ---------------------------------------------------------------------------
// 2. The Kesh Hook — the Hormuz-like bend.
// Ships come in low on the left and hook north round Cape Marrow, leaving off
// the top edge. The carrier sits inside the turn; the enemy holds only the
// OUTER bank (south and east), so threats come from one side, as on map 1.
const KC = { x: 700, y: 200 }; // centre of the turn
const KR = 520; // the lane's radius through the turn
const keshPath = [{ x: -40, y: KC.y + KR }, { x: KC.x, y: KC.y + KR }, ...arc(KC.x, KC.y, KR, 90, 0, 18).slice(1), { x: KC.x + KR, y: -40 }];
const KESH_BASES: BaseDef[] = [
  { x: 1150, y: 805, kinds: ['drone', 'ballistic'] },
  { x: 1510, y: 560, kinds: ['drone', 'guided', 'supersonic'] },
  { x: 1500, y: 190, kinds: ['ballistic', 'heavy'] },
];
const kesh: MapDef = {
  id: 'kesh',
  name: 'The Kesh Hook',
  blurb: 'The strait hooks north round Cape Marrow. Your carrier holds the inside of the turn; the enemy holds the outer bank.',
  land: [
    { side: 'friendly', points: [{ x: 0, y: 0 }, { x: 1010, y: 0 }, ...rough(arc(KC.x, KC.y, 290, -8, 100, 14), 6, 1.2), { x: 380, y: 505 }, { x: 0, y: 512 }] },
    { side: 'enemy', points: [{ x: 1600, y: 0 }, { x: 1352, y: 0 }, ...rough(arc(KC.x, KC.y, 652, 0, 90, 20), 7, 0.4), { x: 380, y: 858 }, { x: 0, y: 862 }, { x: 0, y: 900 }, { x: 1600, y: 900 }] },
  ],
  bases: KESH_BASES,
  carrier: { x: 915, y: 480 },
  frigate: { x: 610, y: 568 },
  channels: [{ y: 720, halfWidth: 95, path: keshPath }],
  threatScale: 0.8,
  extras: [{ kind: 'supersonic', from: 6, count: 1, growth: 0.3 }],
  callout: { x: 380, y: 300 },
  alerts: { x0: 40, x1: 760, y: 470 },
  roads: {
    runners: [[{ x: -60, y: 884 }, { x: 700, y: 884 }, ...arc(KC.x, KC.y, 712, 90, 0, 16).slice(1), { x: 1412, y: -60 }]],
    popups: [
      { from: { x: 1640, y: 400 }, to: { x: 1352, y: 420 } },
      { from: { x: 940, y: 940 }, to: { x: 940, y: 836 } },
    ],
  },
  subSpots: [{ x: 1075, y: 300 }, { x: 190, y: 572 }],
  bomberLines: [570],
  vectors: { trucks: 2, subs: 3, strafers: 5, bombers: 7 },
  escortStations: [{ x: 480, y: 640 }, { x: 1010, y: 590 }, { x: 300, y: 800 }],
};

// ---------------------------------------------------------------------------
// 3. Lee of Marrow — an allied radar tower on a friendly island.
// The Strait's layout plus a friendly island between the enemy shore and the
// lane, with a radar tower on it. While the tower stands its sweep covers the
// lane: threats inside it are tracked (an icy lock box) and slowed to about
// two thirds of their pace (log v29; before, your interceptors flew half as
// fast again at them). The enemy aims some launches at the tower (4
// hits); once it falls it is gone for the rest of the run (player's review).
const MARROW_BASES: BaseDef[] = [
  { x: 260, y: 105, kinds: ['drone', 'guided'] },
  { x: 800, y: 95, kinds: ['drone', 'ballistic', 'heavy'] },
  { x: 1340, y: 105, kinds: ['guided', 'supersonic', 'ballistic'] },
];
const marrow: MapDef = {
  id: 'marrow',
  name: 'Lee of Marrow',
  blurb: 'A radar tower on a friendly island sweeps the lane, slowing every enemy drone and missile inside it. The enemy wants it gone; once lost, it stays lost.',
  land: [
    { side: 'enemy', points: shore('top', 150, 14, 0.9) },
    { side: 'friendly', hill: true, points: lens(520, 1080, 325, 78) },
    { side: 'friendly', points: shore('bottom', 800, 12, 2.1) },
  ],
  bases: MARROW_BASES,
  carrier: { x: 800, y: 742 },
  frigate: { x: 570, y: 742 },
  channels: [{ y: 575, halfWidth: 115 }],
  threatScale: 0.95,
  extras: [
    { kind: 'supersonic', from: 6, count: 1, growth: 0.3 },
    { kind: 'heavy', from: 9, count: 1, growth: 0 },
  ],
  callout: { x: 800, y: 850 },
  alerts: { x0: 170, x1: 1430, y: 888 },
  roads: {
    runners: [bypass([{ x: -60, y: 122 }, { x: 800, y: 126 }, { x: 1660, y: 122 }], MARROW_BASES, -1)],
    popups: [
      { from: { x: 540, y: -40 }, to: { x: 540, y: 130 } },
      { from: { x: 1070, y: -40 }, to: { x: 1070, y: 132 } },
    ],
  },
  subSpots: [{ x: 180, y: 330 }, { x: 1420, y: 330 }, { x: 300, y: 742 }, { x: 1320, y: 742 }],
  bomberLines: [258, 742],
  vectors: { trucks: 2, subs: 3, strafers: 5, bombers: 7 },
  posts: [{ kind: 'radar', x: 800, y: 318, hp: 6, reach: 400 }],
};

// ---------------------------------------------------------------------------
// 7. The Behemoth Run — escort the supertanker.
// One supertanker a wave in its own slow deep-water lane. It soaks six hits,
// and losing it counts as three ships; heavies and guided missiles prefer it.
// Bringing it home pays a repair and a weapon drop.
const BEHEMOTH_BASES: BaseDef[] = [
  { x: 280, y: 95, kinds: ['drone', 'ballistic'] },
  { x: 760, y: 88, kinds: ['guided', 'heavy'] },
  { x: 1260, y: 95, kinds: ['drone', 'supersonic', 'heavy'] },
  { x: 1430, y: 810, kinds: ['ballistic', 'guided'] },
];
const behemoth: MapDef = {
  id: 'behemoth',
  name: 'The Behemoth Run',
  blurb: 'Once a wave a supertanker crawls through the deep lane. Eight hits to sink, worth three ships. Guard it, and the convoy, at once.',
  land: [
    { side: 'enemy', points: shore('top', 140, 13, 2.6) },
    { side: 'friendly', points: [{ x: 0, y: 900 }, ...curve(0, 800, 1150, 785, 1.1), { x: 1150, y: 900 }] },
    { side: 'enemy', points: [{ x: 1150, y: 900 }, ...curve(1150, 785, 1600, 700, 2.0), { x: 1600, y: 900 }] },
  ],
  bases: BEHEMOTH_BASES,
  carrier: { x: 700, y: 725 },
  frigate: { x: 470, y: 728 },
  channels: [
    { y: 362, halfWidth: 66, speed: 0.6, share: 0, vip: true },
    { y: 565, halfWidth: 98 },
  ],
  threatScale: 1.15,
  extras: [
    { kind: 'cluster', from: 4, count: 1, growth: 0.25 },
    { kind: 'heavy', from: 5, count: 1, growth: 0.15 },
    { kind: 'mothership', from: 8, count: 1, growth: 0.15 },
  ],
  callout: { x: 380, y: 852 },
  alerts: { x0: 30, x1: 1090, y: 890 },
  roads: {
    runners: [
      bypass([{ x: -60, y: 110 }, { x: 800, y: 112 }, { x: 1660, y: 110 }], BEHEMOTH_BASES.slice(0, 3), -1),
      bypass([{ x: 1660, y: 762 }, { x: 1400, y: 812 }, { x: 1180, y: 860 }], BEHEMOTH_BASES.slice(3), 1),
    ],
    popups: [
      { from: { x: 520, y: -40 }, to: { x: 520, y: 124 } },
      { from: { x: 1020, y: -40 }, to: { x: 1020, y: 120 } },
    ],
  },
  subSpots: [{ x: 160, y: 228 }, { x: 1450, y: 228 }, { x: 300, y: 735 }, { x: 960, y: 735 }],
  bomberLines: [228, 738],
  vectors: { trucks: 2, subs: 3, strafers: 4, bombers: 6 },
};

// ---------------------------------------------------------------------------
// 8. The Needle of Bosk — wide water, then single file.
// Open sea on the left funnels between two enemy headlands to a gap one hull
// wide. Ships close up into a column and queue (slowing) at the mouth: bunched
// targets for clusters and ballistics. Column formation doesn't have to merge.
const NEEDLE_HW: [number, number][] = [[-40, 190], [480, 190], [1000, 32], [1240, 32], [1420, 120], [1640, 140]];
const NEEDLE_BASES: BaseDef[] = [
  { x: 300, y: 92, kinds: ['drone', 'guided'] },
  { x: 700, y: 100, kinds: ['ballistic', 'supersonic'] },
  { x: 1120, y: 290, kinds: ['cluster', 'ballistic'] },
  { x: 1130, y: 650, kinds: ['drone', 'cluster', 'heavy'] },
  { x: 1490, y: 88, kinds: ['guided', 'supersonic'] },
];
const needle: MapDef = {
  id: 'needle',
  name: 'The Needle of Bosk',
  blurb: 'Open water narrows to a gap one ship wide. The convoy bunches and slows at the mouth: one cluster can catch them all.',
  land: [
    { side: 'enemy', points: closeTop(smooth([{ x: 0, y: 150 }, { x: 300, y: 140 }, { x: 600, y: 165 }, { x: 850, y: 255 }, { x: 985, y: 392 }, { x: 1120, y: 404 }, { x: 1245, y: 395 }, { x: 1335, y: 300 }, { x: 1450, y: 190 }, { x: 1600, y: 170 }], 8)) },
    { side: 'friendly', points: closeBottom(smooth([{ x: 0, y: 790 }, { x: 300, y: 800 }, { x: 600, y: 785 }, { x: 820, y: 745 }, { x: 905, y: 700 }], 6)) },
    { side: 'enemy', points: closeBottom(smooth([{ x: 905, y: 700 }, { x: 985, y: 508 }, { x: 1120, y: 496 }, { x: 1245, y: 505 }, { x: 1335, y: 600 }, { x: 1385, y: 700 }], 6)) },
    { side: 'friendly', points: closeBottom(smooth([{ x: 1385, y: 700 }, { x: 1450, y: 645 }, { x: 1600, y: 625 }], 6)) },
  ],
  bases: NEEDLE_BASES,
  carrier: { x: 760, y: 680 },
  frigate: { x: 520, y: 718 },
  channels: [{ y: 450, halfWidth: 190, widths: NEEDLE_HW }],
  threatScale: 0.95,
  extras: [
    { kind: 'cluster', from: 3, count: 1, growth: 0.3 },
    { kind: 'heavy', from: 6, count: 1, growth: 0.2 },
    { kind: 'mothership', from: 8, count: 1, growth: 0.15 },
  ],
  callout: { x: 300, y: 852 },
  alerts: { x0: 30, x1: 860, y: 890 },
  roads: {
    runners: [bypass([{ x: -60, y: 105 }, { x: 600, y: 118 }, { x: 850, y: 195 }, { x: 1000, y: 330 }, { x: 1240, y: 330 }, { x: 1350, y: 225 }, { x: 1660, y: 120 }], NEEDLE_BASES.filter((b) => b.y < 400), -1)],
    popups: [{ from: { x: 1190, y: 940 }, to: { x: 1190, y: 545 } }],
  },
  subSpots: [{ x: 200, y: 208 }, { x: 1460, y: 292 }, { x: 300, y: 718 }],
  bomberLines: [210, 735],
  vectors: { trucks: 2, subs: 3, strafers: 4, bombers: 6 },
};

// ---------------------------------------------------------------------------
// 10. Saltgate Canal — two lock gates.
// A canal cut across the land: West Sea, Lock A, the Bitter Lake (where the
// carrier anchors), Lock B, East Sea. In a lock the gates close and ships sit
// in the chamber while it fills (a gate light and a countdown say how long),
// then the far gate opens; ships behind queue. Enemy silos overlook each lock.
const SALT_BASES: BaseDef[] = [
  { x: 220, y: 150, kinds: ['drone', 'ballistic'] },
  { x: 580, y: 240, kinds: ['guided', 'cluster'] },
  { x: 900, y: 150, kinds: ['heavy', 'supersonic'] },
  { x: 1220, y: 240, kinds: ['drone', 'cluster'] },
  { x: 1460, y: 150, kinds: ['ballistic', 'guided'] },
];
const saltgate: MapDef = {
  id: 'saltgate',
  name: 'Saltgate Canal',
  blurb: 'Two locks. Ships wait in each chamber while it fills: sitting ducks under the silos. Time your rack to the gates.',
  land: [
    { side: 'enemy', points: [{ x: 0, y: 0 }, { x: 0, y: 270 }, { x: 200, y: 262 }, { x: 420, y: 276 }, { x: 438, y: 372 }, { x: 722, y: 372 }, ...smooth([{ x: 740, y: 330 }, { x: 900, y: 298 }, { x: 1060, y: 330 }], 6), { x: 1078, y: 372 }, { x: 1362, y: 372 }, { x: 1380, y: 276 }, { x: 1600, y: 268 }, { x: 1600, y: 0 }] },
    { side: 'friendly', points: [{ x: 0, y: 900 }, { x: 0, y: 702 }, { x: 200, y: 712 }, { x: 420, y: 700 }, { x: 438, y: 508 }, { x: 722, y: 508 }, ...smooth([{ x: 740, y: 700 }, { x: 900, y: 745 }, { x: 1060, y: 700 }], 6), { x: 1078, y: 508 }, { x: 1362, y: 508 }, { x: 1380, y: 702 }, { x: 1600, y: 708 }, { x: 1600, y: 900 }] },
  ],
  bases: SALT_BASES,
  carrier: { x: 880, y: 662 },
  frigate: { x: 1010, y: 622 },
  channels: [{ y: 440, halfWidth: 150, widths: [[-40, 150], [380, 150], [440, 66], [722, 66], [780, 108], [1020, 108], [1078, 66], [1362, 66], [1420, 150], [1640, 150]] }],
  threatScale: 0.9,
  extras: [
    { kind: 'cluster', from: 4, count: 1, growth: 0.25 },
    { kind: 'heavy', from: 5, count: 1, growth: 0.2 },
    { kind: 'mothership', from: 8, count: 1, growth: 0.15 },
  ],
  callout: { x: 900, y: 830 },
  alerts: { x0: 170, x1: 1430, y: 888 },
  roads: {
    runners: [bypass([{ x: -60, y: 198 }, { x: 800, y: 200 }, { x: 1660, y: 198 }], SALT_BASES, -1)],
    popups: [
      { from: { x: 690, y: -40 }, to: { x: 690, y: 345 } },
      { from: { x: 1330, y: -40 }, to: { x: 1330, y: 345 } },
    ],
  },
  subSpots: [{ x: 200, y: 610 }, { x: 1480, y: 610 }],
  bomberLines: [610],
  vectors: { trucks: 2, subs: 3, strafers: 4, bombers: 6 },
  locks: [
    { x0: 500, x1: 660, wait: 6 },
    { x0: 1140, x1: 1300, wait: 6 },
  ],
  // The player ("frigates must not pass the gates"): frigates come in from
  // the sides, onto berths on the friendly side of the open stretches west
  // and east of the locks, between the lane (it ends at y 590) and the
  // bank (y 700). Two at levels 1 and 2 (one each side), the third west.
  berths: [
    { x: 330, lat: 170, from: -1 },
    { x: 1490, lat: 170, from: 1 },
    { x: 130, lat: 170, from: -1 },
  ],
};

// ---------------------------------------------------------------------------
// 11. Battery Point — an allied shore battery fights with you.
// Two friendly gun turrets on a headland fire on their own at anything within
// reach. The enemy aims heavies and ballistics at them; a hit turret is out
// for ~12 s (smoking) and comes back. Guard the guns and they guard the lane.
const BATTERY_BASES: BaseDef[] = [
  { x: 260, y: 100, kinds: ['drone', 'guided', 'ballistic'] },
  { x: 700, y: 95, kinds: ['drone', 'heavy', 'cluster'] },
  { x: 1100, y: 95, kinds: ['ballistic', 'supersonic', 'guided'] },
  { x: 1450, y: 100, kinds: ['drone', 'heavy', 'mothership'] },
];
const battery: MapDef = {
  id: 'battery',
  name: 'Battery Point',
  blurb: 'Two allied shore guns on the headland fire on their own. The enemy wants them silenced first. Keep them firing.',
  land: [
    { side: 'enemy', points: shore('top', 150, 14, 1.3) },
    { side: 'friendly', points: closeBottom(smooth([{ x: 0, y: 800 }, { x: 400, y: 790 }, { x: 880, y: 782 }, { x: 990, y: 700 }, { x: 1060, y: 618 }, { x: 1200, y: 608 }, { x: 1275, y: 690 }, { x: 1360, y: 782 }, { x: 1600, y: 792 }], 8)) },
  ],
  bases: BATTERY_BASES,
  carrier: { x: 520, y: 702 },
  frigate: { x: 290, y: 706 },
  channels: [{ y: 430, halfWidth: 120 }],
  threatScale: 1.8,
  extras: [
    { kind: 'supersonic', from: 4, count: 1, growth: 0.25 },
    { kind: 'cluster', from: 4, count: 1, growth: 0.25 },
    { kind: 'mothership', from: 6, count: 1, growth: 0.17 },
    { kind: 'heavy', from: 3, count: 1, growth: 0.25 },
  ],
  callout: { x: 300, y: 850 },
  alerts: { x0: 30, x1: 960, y: 890 },
  roads: {
    runners: [bypass([{ x: -60, y: 122 }, { x: 800, y: 124 }, { x: 1660, y: 122 }], BATTERY_BASES, -1)],
    popups: [
      { from: { x: 480, y: -40 }, to: { x: 480, y: 128 } },
      { from: { x: 900, y: -40 }, to: { x: 900, y: 128 } },
      { from: { x: 1290, y: -40 }, to: { x: 1290, y: 128 } },
    ],
  },
  subSpots: [{ x: 180, y: 240 }, { x: 1440, y: 240 }, { x: 800, y: 690 }, { x: 1450, y: 690 }],
  bomberLines: [238, 680],
  vectors: { trucks: 1, subs: 2, strafers: 3, bombers: 5 },
  posts: [
    { kind: 'battery', x: 1085, y: 652, hp: 3, reach: 330 },
    { kind: 'battery', x: 1210, y: 646, hp: 3, reach: 330 },
  ],
};

// ---------------------------------------------------------------------------
// 12. Sowers' Reach — mines adrift.
// Mine chutes on the enemy shore drop mines that drift slowly across the lane
// on the current. A ship that touches one takes 3 damage; one interceptor
// clears a mine. Every round spent on a mine is one not spent on a missile.
const SOWERS_BASES: BaseDef[] = [
  { x: 220, y: 100, kinds: ['drone', 'ballistic'] },
  { x: 650, y: 95, kinds: ['guided', 'supersonic'] },
  { x: 1100, y: 95, kinds: ['drone', 'heavy'] },
  { x: 1480, y: 100, kinds: ['cluster', 'ballistic'] },
  { x: 1450, y: 805, kinds: ['guided', 'cluster'] },
  // Mine chutes: mines slide off the shore and drift south-east on the current.
  { x: 430, y: 170, kinds: ['mine'], chute: true },
  { x: 880, y: 172, kinds: ['mine'], chute: true },
  { x: 1270, y: 170, kinds: ['mine'], chute: true },
];
const sowers: MapDef = {
  id: 'sowers',
  name: "Sowers' Reach",
  blurb: 'Mines drift across the lane on the current. Shoot them before a ship sails into one, without starving the sky of rounds.',
  land: [
    { side: 'enemy', points: shore('top', 150, 13, 0.2) },
    { side: 'friendly', points: [{ x: 0, y: 900 }, ...curve(0, 800, 1200, 790, 2.2), { x: 1200, y: 900 }] },
    { side: 'enemy', points: closeBottom(smooth([{ x: 1200, y: 790 }, { x: 1350, y: 722 }, { x: 1600, y: 692 }], 6)) },
  ],
  bases: SOWERS_BASES,
  carrier: { x: 760, y: 718 },
  frigate: { x: 540, y: 720 },
  channels: [{ y: 480, halfWidth: 125 }],
  threatScale: 1.45,
  extras: [
    { kind: 'mine', from: 1, count: 2, growth: 0.5 },
    { kind: 'cluster', from: 5, count: 1, growth: 0.25 },
    { kind: 'mothership', from: 7, count: 1, growth: 0.17 },
  ],
  callout: { x: 400, y: 852 },
  alerts: { x0: 30, x1: 1180, y: 890 },
  roads: {
    runners: [
      bypass([{ x: -60, y: 122 }, { x: 800, y: 124 }, { x: 1660, y: 122 }], SOWERS_BASES.slice(0, 4), -1),
      bypass([{ x: 1660, y: 752 }, { x: 1400, y: 800 }, { x: 1230, y: 852 }], SOWERS_BASES.slice(4), 1),
    ],
    popups: [
      { from: { x: 440, y: -40 }, to: { x: 440, y: 128 } },
      { from: { x: 1300, y: -40 }, to: { x: 1300, y: 128 } },
    ],
  },
  subSpots: [{ x: 160, y: 262 }, { x: 1500, y: 262 }, { x: 300, y: 722 }],
  bomberLines: [258, 715],
  vectors: { trucks: 2, subs: 3, strafers: 4, bombers: 6 },
  current: { x: 7, y: 26 },
};

// ---------------------------------------------------------------------------
// 13. The Rig Field — knock out launchers for good.
// Four enemy oil rigs stand in the sea, each a launcher with hit points.
// A destroyed rig stays down for the rest of the run, so weapon time spent on
// rigs early buys quieter waves later. Two far silos on the shore can't be hit.
const RIGS_BASES: BaseDef[] = [
  { x: 300, y: 298, kinds: ['drone', 'guided'], rig: { hp: 40 } },
  { x: 690, y: 270, kinds: ['cluster', 'ballistic'], rig: { hp: 40 } },
  { x: 1080, y: 298, kinds: ['supersonic', 'guided'], rig: { hp: 40 } },
  { x: 1440, y: 270, kinds: ['drone', 'mothership'], rig: { hp: 40 } },
  { x: 500, y: 68, kinds: ['ballistic', 'heavy'] },
  { x: 1250, y: 68, kinds: ['heavy', 'ballistic'] },
];
const rigs: MapDef = {
  id: 'rigs',
  name: 'The Rig Field',
  blurb: 'Enemy oil rigs launch from the open sea. Each one you bring down stays down. Spend weapons on rigs now, or on missiles?',
  land: [
    { side: 'enemy', points: shore('top', 105, 10, 0.5) },
    { side: 'friendly', points: shore('bottom', 800, 12, 2.6) },
  ],
  bases: RIGS_BASES,
  carrier: { x: 900, y: 742 },
  frigate: { x: 660, y: 742 },
  channels: [{ y: 570, halfWidth: 110 }],
  threatScale: 1.7,
  extras: [
    { kind: 'cluster', from: 4, count: 1, growth: 0.25 },
    { kind: 'mothership', from: 5, count: 1, growth: 0.17 },
    { kind: 'supersonic', from: 6, count: 1, growth: 0.25 },
  ],
  callout: { x: 400, y: 852 },
  alerts: { x0: 170, x1: 1430, y: 888 },
  roads: {
    runners: [bypass([{ x: -60, y: 82 }, { x: 800, y: 84 }, { x: 1660, y: 82 }], RIGS_BASES.slice(4), -1)],
    popups: [{ from: { x: 880, y: -40 }, to: { x: 880, y: 88 } }],
  },
  subSpots: [{ x: 500, y: 405 }, { x: 1260, y: 405 }, { x: 250, y: 742 }, { x: 1400, y: 742 }],
  bomberLines: [188, 742],
  vectors: { trucks: 2, subs: 3, strafers: 4, bombers: 5 },
};

// ---------------------------------------------------------------------------
// 14. The Black Strait — night, and a lighthouse beam.
// Night: threats show only as a faint engine glow until they are lit by the
// lighthouse's sweeping beam, the carrier's own lamp, or a launch flash, so
// warnings are shorter. It is always dark (log v67: no Star Shell drops).
const LANTERN_BASES: BaseDef[] = [
  { x: 250, y: 95, kinds: ['drone', 'guided'] },
  { x: 650, y: 90, kinds: ['ballistic', 'supersonic'] },
  { x: 1050, y: 95, kinds: ['cluster', 'heavy'] },
  { x: 1420, y: 95, kinds: ['drone', 'supersonic'] },
  { x: 1150, y: 835, kinds: ['guided', 'ballistic'] },
  { x: 1460, y: 825, kinds: ['drone', 'cluster'] },
];
const lantern: MapDef = {
  id: 'lantern',
  name: 'The Black Strait',
  blurb: 'Night, always. Threats are a faint glow until the lighthouse beam sweeps over them. Watch the light.',
  land: [
    { side: 'enemy', points: shore('top', 140, 13, 1.9) },
    { side: 'friendly', points: closeBottom(smooth([{ x: 0, y: 790 }, { x: 300, y: 800 }, { x: 500, y: 772 }, { x: 610, y: 712 }, { x: 680, y: 694 }, { x: 760, y: 750 }, { x: 900, y: 792 }], 8)) },
    { side: 'enemy', points: closeBottom(smooth([{ x: 900, y: 792 }, { x: 1100, y: 765 }, { x: 1350, y: 745 }, { x: 1600, y: 752 }], 6)) },
  ],
  bases: LANTERN_BASES,
  carrier: { x: 905, y: 668 },
  frigate: { x: 380, y: 700 },
  channels: [{ y: 440, halfWidth: 120 }],
  threatScale: 1.45,
  extras: [
    { kind: 'cluster', from: 4, count: 1, growth: 0.25 },
    { kind: 'mothership', from: 6, count: 1, growth: 0.17 },
  ],
  callout: { x: 300, y: 855 },
  alerts: { x0: 30, x1: 880, y: 890 },
  roads: {
    runners: [
      bypass([{ x: -60, y: 115 }, { x: 800, y: 118 }, { x: 1660, y: 115 }], LANTERN_BASES.slice(0, 4), -1),
      bypass([{ x: 1660, y: 800 }, { x: 1300, y: 805 }, { x: 930, y: 845 }], LANTERN_BASES.slice(4), 1),
    ],
    popups: [
      { from: { x: 450, y: -40 }, to: { x: 450, y: 120 } },
      { from: { x: 1250, y: -40 }, to: { x: 1250, y: 120 } },
    ],
  },
  subSpots: [{ x: 180, y: 240 }, { x: 1460, y: 240 }, { x: 1260, y: 650 }],
  bomberLines: [238],
  vectors: { trucks: 2, subs: 3, strafers: 4, bombers: 6 },
  night: { light: { x: 652, y: 702 }, a0: -170, a1: -10, period: 8, width: 16, reach: 1000 },
  // Log v96 (the player: "The enemy should be able to attack the light
  // tower"): the lighthouse is a target. Two shells (2 points each) put it
  // out: the first dims the beam, the second puts it out for LIGHTHOUSE.dark
  // s. A log before 96 never targets it (game.ts postUp).
  posts: [{ kind: 'lighthouse', x: 652, y: 708, hp: 4, reach: 0 }],
};

// ---------------------------------------------------------------------------
// 15. Dreadnought Pass — a battleship crosses the map (chapter boss).
// On waves 3, 6 and 9 (and the finale) an enemy battleship steams right to
// left down the deep channel, firing broadside barrages at the convoy. It has
// a health bar (50 hits); sink it and it's gone until its next pass.
const DREAD_BASES: BaseDef[] = [
  { x: 350, y: 70, kinds: ['drone', 'ballistic'] },
  { x: 1250, y: 70, kinds: ['guided', 'supersonic'] },
];
const dreadnought: MapDef = {
  id: 'dreadnought',
  name: 'Dreadnought Pass',
  blurb: 'Every third wave a battleship steams through the deep channel, firing broadsides. Fifty hits to sink it. The convoy still needs you.',
  land: [
    { side: 'enemy', points: shore('top', 110, 10, 1.4) },
    { side: 'friendly', points: shore('bottom', 800, 12, 0.6) },
  ],
  bases: DREAD_BASES,
  carrier: { x: 800, y: 738 },
  frigate: { x: 560, y: 738 },
  channels: [{ y: 565, halfWidth: 110 }],
  threatScale: 0.85,
  extras: [
    { kind: 'heavy', from: 6, count: 1, growth: 0.15 },
    { kind: 'cluster', from: 5, count: 1, growth: 0.25 },
    { kind: 'mothership', from: 7, count: 1, growth: 0.17 },
  ],
  callout: { x: 300, y: 852 },
  alerts: { x0: 170, x1: 1430, y: 888 },
  roads: {
    runners: [bypass([{ x: -60, y: 82 }, { x: 800, y: 84 }, { x: 1660, y: 82 }], DREAD_BASES, -1)],
    popups: [
      { from: { x: 800, y: -40 }, to: { x: 800, y: 88 } },
      { from: { x: 1500, y: -40 }, to: { x: 1500, y: 88 } },
    ],
  },
  subSpots: [{ x: 300, y: 410 }, { x: 1300, y: 410 }, { x: 200, y: 742 }, { x: 1400, y: 742 }],
  bomberLines: [172, 742],
  vectors: { trucks: 2, subs: 3, strafers: 4, bombers: 5 },
  boss: { path: [{ x: 1720, y: 290 }, { x: -120, y: 290 }], hp: 50, waves: [3, 6, 9, 10] },
};

// ---------------------------------------------------------------------------
// 16. Smugglers' Coves — fast attack boats.
// Coves in the enemy coast hide fast attack boats that dart out and ram the
// convoy. A boat leaves a white wake (the warning), takes two hits, and is the
// first threat that comes over the water.
const COVES_BASES: BaseDef[] = [
  { x: 180, y: 100, kinds: ['drone', 'ballistic'] },
  { x: 640, y: 100, kinds: ['guided', 'supersonic'] },
  { x: 1150, y: 100, kinds: ['heavy', 'cluster'] },
  { x: 1480, y: 810, kinds: ['guided', 'ballistic', 'mothership'] },
  // The coves: fast boats come out of them.
  // Log v72: a boat surfaces at the inner end of its inlet (`inner`) and sails
  // out through the mouth (`mouth`, open water) before it turns for its ship.
  { x: 381, y: 150, kinds: ['fastboat'], cove: true, inner: { x: 381, y: 112 }, mouth: { x: 381, y: 208 } },
  { x: 911, y: 150, kinds: ['fastboat'], cove: true, inner: { x: 911, y: 112 }, mouth: { x: 911, y: 208 } },
  { x: 1401, y: 150, kinds: ['fastboat'], cove: true, inner: { x: 1401, y: 112 }, mouth: { x: 1401, y: 208 } },
  { x: 1238, y: 820, kinds: ['fastboat'], cove: true, inner: { x: 1238, y: 846 }, mouth: { x: 1238, y: 730 } },
];
const covesNorth = smooth([
  { x: 0, y: 165 }, { x: 200, y: 172 }, { x: 330, y: 170 }, { x: 352, y: 98 }, { x: 410, y: 86 }, { x: 432, y: 170 },
  { x: 700, y: 176 }, { x: 860, y: 168 }, { x: 882, y: 98 }, { x: 940, y: 88 }, { x: 962, y: 170 },
  { x: 1200, y: 172 }, { x: 1350, y: 168 }, { x: 1372, y: 98 }, { x: 1430, y: 86 }, { x: 1452, y: 170 }, { x: 1600, y: 165 },
], 5);
const coves: MapDef = {
  id: 'coves',
  name: "Smugglers' Coves",
  blurb: 'Fast attack boats burst out of hidden coves to ram the convoy. Watch for the white wake; two hits each.',
  land: [
    { side: 'enemy', points: closeTop(covesNorth) },
    { side: 'friendly', points: [{ x: 0, y: 900 }, ...curve(0, 790, 1000, 792, 0.9), { x: 1000, y: 900 }] },
    { side: 'enemy', points: closeBottom(smooth([{ x: 1000, y: 792 }, { x: 1170, y: 772 }, { x: 1205, y: 858 }, { x: 1272, y: 860 }, { x: 1305, y: 752 }, { x: 1600, y: 702 }], 5)) },
  ],
  bases: COVES_BASES,
  carrier: { x: 700, y: 722 },
  frigate: { x: 460, y: 722 },
  channels: [{ y: 470, halfWidth: 120 }],
  threatScale: 1.25,
  extras: [
    { kind: 'fastboat', from: 1, count: 2, growth: 0.6 },
    { kind: 'cluster', from: 4, count: 1, growth: 0.25 },
    { kind: 'mothership', from: 6, count: 1, growth: 0.17 },
  ],
  callout: { x: 300, y: 852 },
  alerts: { x0: 30, x1: 960, y: 890 },
  roads: {
    // Over the top of each cove, clear of its water (the road used to cut
    // across the inlet: map visual-check round).
    runners: [bypass([{ x: -60, y: 128 }, ...[381, 911, 1401].flatMap((cx) => [{ x: cx - 100, y: 128 }, { x: cx - 55, y: 50 }, { x: cx + 55, y: 50 }, { x: cx + 100, y: 128 }]), { x: 1660, y: 128 }], COVES_BASES.slice(0, 3), -1)],
    popups: [{ from: { x: 1550, y: 940 }, to: { x: 1550, y: 730 } }],
  },
  subSpots: [{ x: 150, y: 262 }, { x: 1520, y: 262 }, { x: 180, y: 705 }],
  bomberLines: [262, 705],
  vectors: { trucks: 2, subs: 3, strafers: 4, bombers: 6 },
};

// ---------------------------------------------------------------------------
// 17. The Sharra Delta — one very long river.
// Log v69 (the player, on the fork: "I don't see the point of the switching
// lanes ... drop that map design and let's make a map that is just really
// long for the ships to traverse ... triple the distance of the normal
// length"): the river is one channel that winds back on itself twice across
// the battlefield, about three times the usual path (a normal lane is about
// 1,700 px; this one is about 5,000). The ships come in on the north leg
// heading east, turn at the east bend and sail the middle leg west past the
// carrier's bay, turn at the west bend and sail the south leg east to the
// delivery at its end. No switch, no choice of lane: the question is how
// long they are under fire, and the silos, banks and islands along the way
// give each stretch its own danger.
const DL = 170; // the north leg's y (west to east)
const DM = 470; // the middle leg (east to west)
const DS = 770; // the south leg (west to east)
const DR = (DM - DL) / 2; // the bends' radius: 150
const DE = 1360; // the east bend's x (its centre)
const DW = 240; // the west bend's x
/** The lane's half-width (what the ships' files spread across) and the bank beyond it: the river is wider
 *  than the files by 56 px a side, so a frigate has room to sail beside the convoy (the Frigate Escort's
 *  tracks need the files' reach, a hull and a gap of clear water). */
const DHW = 36;
const BANK = DHW + 56;
// Three legs that wander a little (a river, not a ruler) and two bends that are true arcs: the arcs are not
// smoothed, whose rounded points would put a kink in a lane the ships and the planes steer by.
const DELTA_PATH = [
  ...smooth(
    [
      { x: -60, y: DL + 6 },
      { x: 250, y: DL - 14 },
      { x: 560, y: DL + 12 },
      { x: 900, y: DL - 10 },
      { x: 1140, y: DL + 8 },
      { x: DE - 80, y: DL },
      { x: DE, y: DL },
    ],
    8,
  ),
  ...arc(DE, (DL + DM) / 2, DR, -90, 90, 24).slice(1),
  ...smooth(
    [
      { x: DE, y: DM },
      { x: 1100, y: DM + 10 },
      { x: 860, y: DM - 12 },
      { x: 620, y: DM + 10 },
      { x: 430, y: DM - 6 },
      { x: DW + 80, y: DM },
      { x: DW, y: DM },
    ],
    8,
  ).slice(1),
  ...arc(DW, (DM + DS) / 2, DR, -90, -270, 24).slice(1),
  ...smooth(
    [
      { x: DW, y: DS },
      { x: 540, y: DS + 12 },
      { x: 800, y: DS - 12 },
      { x: 1100, y: DS + 10 },
      { x: 1400, y: DS - 8 },
      { x: 1660, y: DS },
    ],
    8,
  ).slice(1),
];
const DELTA_BASES: BaseDef[] = [
  // The north coast, over the first leg: far silos, long warnings, and no drones. A drone is the one threat a
  // ship far from the carrier cannot be covered against (its guns reach the bay in under a second, the river's
  // ends in two), so the drone silos are the two islets either side of the carrier's bay, and the drones fly out
  // to the ships on the north leg and at the ends: a long flight, the carrier's own guns in reach.
  { x: 330, y: 60, kinds: ['ballistic', 'guided'] },
  { x: 700, y: 56, kinds: ['guided', 'supersonic'] },
  { x: 1060, y: 58, kinds: ['heavy', 'ballistic'] },
  // The island between the first and second legs: point-blank on both.
  { x: 560, y: 330, kinds: ['cluster', 'ballistic'] },
  { x: 960, y: 330, kinds: ['guided', 'heavy', 'mothership'] },
  // The islets either side of the carrier's bay, between the second and third legs.
  { x: 1300, y: 610, kinds: ['drone', 'cluster', 'ballistic'] },
  { x: 400, y: 610, kinds: ['drone', 'guided', 'ballistic'] },
  // The marsh at the south-east, behind the last stretch.
  { x: 1400, y: 880, kinds: ['guided', 'ballistic', 'supersonic'] },
];
const delta: MapDef = {
  id: 'delta',
  name: 'The Sharra Delta',
  blurb: 'One river, three times the usual length, winding back on itself between marsh islands. The ships are under fire the whole way: every bend has a silo over it.',
  land: [
    // The north coast.
    { side: 'enemy', points: closeTop(rough(smooth([{ x: 0, y: DL - BANK - 2 }, { x: 400, y: DL - BANK - 6 }, { x: 800, y: DL - BANK + 2 }, { x: 1200, y: DL - BANK - 4 }, { x: 1600, y: DL - BANK }], 6), 3, 0.5)) },
    // The island between the first and second legs, the east bend round its tip.
    { side: 'enemy', hill: true, points: [{ x: 90, y: DL + BANK }, { x: DE, y: DL + BANK }, ...arc(DE, (DL + DM) / 2, DR - BANK, -90, 90, 12).slice(1), { x: 90, y: DM - BANK }] },
    // The two islets either side of the carrier's bay (the west one rounded by the west bend).
    { side: 'enemy', hill: true, points: [{ x: 1610, y: DM + BANK }, { x: 1150, y: DM + BANK }, ...arc(1150, (DM + DS) / 2, DR - BANK, -90, -270, 10).slice(1), { x: 1610, y: DS - BANK }] },
    { side: 'enemy', hill: true, points: [{ x: DW, y: DM + BANK }, { x: 560, y: DM + BANK }, ...arc(560, (DM + DS) / 2, DR - BANK, -90, 90, 10).slice(1), { x: DW, y: DS - BANK }, ...arc(DW, (DM + DS) / 2, DR - BANK, 90, 270, 12).slice(1)] },
    // The south bank: friendly marsh in the west, enemy in the south-east.
    { side: 'friendly', points: [{ x: 0, y: 900 }, ...smooth([{ x: 0, y: DS + BANK + 6 }, { x: 300, y: DS + BANK + 10 }, { x: 700, y: DS + BANK + 4 }, { x: 1150, y: DS + BANK + 8 }], 6), { x: 1150, y: 900 }] },
    { side: 'enemy', points: closeBottom(smooth([{ x: 1150, y: DS + BANK + 8 }, { x: 1300, y: DS + BANK + 4 }, { x: 1460, y: DS + BANK + 10 }, { x: 1600, y: DS + BANK + 4 }], 6)) },
  ],
  bases: DELTA_BASES,
  carrier: { x: 840, y: 610 },
  frigate: { x: 680, y: 610 },
  channels: [{ y: DM, halfWidth: DHW, path: DELTA_PATH }],
  threatScale: 1.5,
  extras: [
    { kind: 'cluster', from: 3, count: 1, growth: 0.25 },
    { kind: 'mothership', from: 5, count: 1, growth: 0.2 },
    { kind: 'supersonic', from: 5, count: 1, growth: 0.25 },
  ],
  callout: { x: 280, y: 845 },
  alerts: { x0: 20, x1: 560, y: 890, max: 1 },
  roads: {
    runners: [
      // Along the north coast, inland of its silos.
      bypass([{ x: -60, y: 12 }, { x: 800, y: 14 }, { x: 1660, y: 12 }], DELTA_BASES.slice(0, 3), -1),
      // Along the island between the first two legs, over its middle.
      smooth([{ x: 100, y: 296 }, { x: 400, y: 294 }, { x: 800, y: 298 }, { x: 1200, y: 295 }, { x: 1330, y: 297 }], 6),
    ],
    // Pop-up roads to the bank over each stretch: both banks of the north
    // leg, the island's south side over the middle leg, the islets over the
    // south leg, the south bank under it.
    popups: [
      { from: { x: 880, y: 20 }, to: { x: 880, y: DL - BANK - 4 } },
      { from: { x: 1200, y: 330 }, to: { x: 1200, y: DL + BANK + 6 } },
      { from: { x: 760, y: 330 }, to: { x: 760, y: DM - BANK - 6 } },
      { from: { x: 1300, y: 610 }, to: { x: 1300, y: DM + BANK + 8 } },
      { from: { x: 500, y: 610 }, to: { x: 500, y: DS - BANK - 2 } },
      { from: { x: 900, y: 892 }, to: { x: 900, y: DS + BANK + 10 } },
    ],
  },
  subSpots: [],
  bomberLines: [610],
  vectors: { trucks: 1, subs: 99, strafers: 3, bombers: 5 },
  escortStations: [{ x: 700, y: 610 }, { x: 980, y: 610 }, { x: 560, y: 610 }],
};

// ---------------------------------------------------------------------------
// 18. Dunmar Crossing — two-way traffic.
// Outbound ships sail east in the north lane while inbound ships sail west in
// the south lane, both ends home ports. The carrier holds the middle. Two
// entries and two exits mean danger at both edges at once.
const CROSS_BASES: BaseDef[] = [
  { x: 280, y: 95, kinds: ['drone', 'ballistic', 'guided'] },
  { x: 800, y: 90, kinds: ['heavy', 'supersonic', 'cluster'] },
  { x: 1320, y: 95, kinds: ['drone', 'guided', 'mothership'] },
  { x: 560, y: 838, kinds: ['ballistic', 'guided'] },
  { x: 1040, y: 838, kinds: ['drone', 'cluster', 'heavy'] },
];
const crossing: MapDef = {
  id: 'crossing',
  name: 'Dunmar Crossing',
  blurb: 'Two convoys at once: outbound sails east in the north lane, inbound sails west in the south. Both edges are a front.',
  land: [
    { side: 'enemy', points: shore('top', 140, 13, 0.3) },
    { side: 'friendly', points: closeBottom(smooth([{ x: 0, y: 770 }, { x: 200, y: 780 }, { x: 310, y: 800 }, { x: 345, y: 900 }], 4)) },
    { side: 'enemy', points: closeBottom(smooth([{ x: 345, y: 900 }, { x: 370, y: 790 }, { x: 800, y: 766 }, { x: 1230, y: 790 }, { x: 1255, y: 900 }], 6)) },
    { side: 'friendly', points: closeBottom(smooth([{ x: 1255, y: 900 }, { x: 1290, y: 800 }, { x: 1400, y: 780 }, { x: 1600, y: 770 }], 4)) },
  ],
  bases: CROSS_BASES,
  carrier: { x: 800, y: 455 },
  frigate: { x: 560, y: 455 },
  channels: [
    { y: 318, halfWidth: 86 },
    { y: 592, halfWidth: 86, path: [{ x: 1640, y: 592 }, { x: -40, y: 592 }] },
  ],
  threatScale: 1.65,
  extras: [
    { kind: 'cluster', from: 3, count: 1, growth: 0.25 },
    { kind: 'supersonic', from: 4, count: 1, growth: 0.3 },
    { kind: 'mothership', from: 6, count: 1, growth: 0.2 },
  ],
  callout: { x: 150, y: 845 },
  alerts: { x0: 1290, x1: 1590, y: 890, max: 1 },
  roads: {
    runners: [
      bypass([{ x: -60, y: 115 }, { x: 800, y: 118 }, { x: 1660, y: 115 }], CROSS_BASES.slice(0, 3), -1),
      bypass([{ x: 1250, y: 820 }, { x: 800, y: 808 }, { x: 350, y: 820 }], CROSS_BASES.slice(3), 1),
    ],
    popups: [
      { from: { x: 540, y: -40 }, to: { x: 540, y: 122 } },
      { from: { x: 1060, y: -40 }, to: { x: 1060, y: 120 } },
      { from: { x: 800, y: 940 }, to: { x: 800, y: 795 } },
    ],
  },
  subSpots: [{ x: 200, y: 455 }, { x: 1420, y: 455 }],
  bomberLines: [455],
  vectors: { trucks: 2, subs: 3, strafers: 4, bombers: 5 },
};

// ---------------------------------------------------------------------------
// 19. Tidewater Flats — the tide opens and closes the safe lane.
// The deep channel runs under the enemy shore and is always open. The flats
// lane, out by your carrier, floats only at high tide (a tide gauge counts
// it down). At low tide every ship has to take the deep channel: push the
// ship-flow slider up at high tide and ease it off before the ebb.
const TIDE_BASES: BaseDef[] = [
  { x: 250, y: 80, kinds: ['drone', 'guided', 'ballistic'] },
  { x: 650, y: 75, kinds: ['heavy', 'cluster'] },
  { x: 1000, y: 80, kinds: ['supersonic', 'guided'] },
  { x: 1400, y: 80, kinds: ['drone', 'mothership', 'ballistic'] },
];
const tide: MapDef = {
  id: 'tide',
  name: 'Tidewater Flats',
  blurb: 'The safe lane over the flats floats only at high tide. At low tide every ship runs the deep channel under the guns.',
  land: [
    { side: 'enemy', points: shore('top', 120, 11, 2.4) },
    { side: 'friendly', points: shore('bottom', 802, 11, 1.2) },
  ],
  bases: TIDE_BASES,
  carrier: { x: 800, y: 748 },
  frigate: { x: 560, y: 748 },
  channels: [
    { y: 282, halfWidth: 86 },
    { y: 575, halfWidth: 86, tide: true },
  ],
  threatScale: 1.4,
  extras: [
    { kind: 'cluster', from: 3, count: 1, growth: 0.25 },
    { kind: 'supersonic', from: 4, count: 1, growth: 0.3 },
    { kind: 'mothership', from: 6, count: 1, growth: 0.2 },
  ],
  callout: { x: 300, y: 852 },
  alerts: { x0: 170, x1: 1430, y: 888 },
  roads: {
    runners: [bypass([{ x: -60, y: 98 }, { x: 800, y: 100 }, { x: 1660, y: 98 }], TIDE_BASES, -1)],
    popups: [
      { from: { x: 450, y: -40 }, to: { x: 450, y: 104 } },
      { from: { x: 1200, y: -40 }, to: { x: 1200, y: 104 } },
    ],
  },
  subSpots: [{ x: 150, y: 392 }, { x: 1500, y: 392 }],
  bomberLines: [392, 742],
  vectors: { trucks: 2, subs: 3, strafers: 4, bombers: 5 },
  tide: { high: 55, low: 30 },
};

// ---------------------------------------------------------------------------
// 20. Citadel of Vey — the fortress (finale).
// A fortress island guards the harbour narrows at the east end, behind a
// shield fed by three generators placed round the map. Bring the generators
// down (they have hit points) and the shield drops; then the Citadel's own
// batteries can be silenced. It reuses the funnel (map 5) and destructible
// launchers (map 13), so the only new thing is the shield-and-core fight.
const CITADEL_BASES: BaseDef[] = [
  { x: 1250, y: 300, kinds: ['ballistic', 'heavy', 'supersonic', 'guided', 'cluster', 'mothership'], core: { hp: 40 } },
  { x: 450, y: 300, kinds: [], generator: { hp: 10 } },
  { x: 850, y: 82, kinds: [], generator: { hp: 10 } },
  { x: 1460, y: 812, kinds: [], generator: { hp: 10 } },
  { x: 250, y: 72, kinds: ['drone', 'ballistic'] },
  { x: 1500, y: 78, kinds: ['supersonic', 'guided'] },
];
const citadel: MapDef = {
  id: 'citadel',
  name: 'Citadel of Vey',
  blurb: 'The fortress guards the harbour narrows behind a shield. Destroy its three generators, then silence the Citadel itself.',
  land: [
    { side: 'enemy', points: shore('top', 120, 11, 1.0) },
    { side: 'enemy', points: islet(450, 300, 52) },
    { side: 'enemy', hill: true, points: islet(1250, 300, 122) },
    { side: 'friendly', points: [{ x: 0, y: 900 }, ...curve(0, 800, 1100, 792, 1.9), { x: 1100, y: 900 }] },
    { side: 'enemy', points: closeBottom(smooth([{ x: 1100, y: 792 }, { x: 1160, y: 780 }, { x: 1350, y: 742 }, { x: 1600, y: 722 }], 6)) },
  ],
  bases: CITADEL_BASES,
  carrier: { x: 720, y: 752 },
  frigate: { x: 480, y: 752 },
  channels: [{ y: 565, halfWidth: 125, widths: [[-40, 125], [900, 125], [1640, 66]] }],
  threatScale: 1.25,
  extras: [
    { kind: 'cluster', from: 3, count: 1, growth: 0.3 },
    { kind: 'supersonic', from: 3, count: 1, growth: 0.3 },
    { kind: 'mothership', from: 5, count: 1, growth: 0.2 },
    { kind: 'heavy', from: 4, count: 1, growth: 0.25 },
  ],
  callout: { x: 300, y: 852 },
  alerts: { x0: 30, x1: 1060, y: 890 },
  roads: {
    runners: [
      bypass([{ x: -60, y: 96 }, { x: 800, y: 98 }, { x: 1660, y: 96 }], CITADEL_BASES.filter((b) => b.y < 120), -1),
      bypass([{ x: 1660, y: 770 }, { x: 1400, y: 812 }, { x: 1150, y: 850 }], CITADEL_BASES.slice(3, 4), 1),
    ],
    popups: [
      // Stopping with the bumper at the shore, not in the sea (map
      // visual-check round).
      { from: { x: 1180, y: 330 }, to: { x: 1180, y: 355 } },
      { from: { x: 1320, y: 330 }, to: { x: 1320, y: 356 } },
    ],
  },
  subSpots: [{ x: 200, y: 330 }, { x: 700, y: 330 }, { x: 300, y: 752 }],
  bomberLines: [200, 752],
  vectors: { trucks: 1, subs: 2, strafers: 3, bombers: 4 },
  shield: { x: 1250, y: 300, r: 175 },
};

export const NEW_MAPS: Record<Exclude<MapId, 'strait' | 'gauntlet' | 'island' | 'archipelago' | 'harbor'>, MapDef> = {
  kesh, marrow, behemoth, needle, saltgate, battery, sowers, rigs, lantern, dreadnought, coves, delta, crossing, tide, citadel,
};
