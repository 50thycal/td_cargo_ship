// The missile cruiser: the player's ship since 2026-12-11 (the player's pick
// c10-ship of the Dec 10 concept round, "Missile cruiser ... I think that
// looks best overall so build that in"): tools/v3/concepts/dec10/ships.js
// SHIPS.cg, a Ticonderoga-like hull with a 5-inch gun at each end, a block of
// missile cells (VLS) behind each, the forward superstructure with its radar
// faces, two stacks and the aft deckhouse.
//
// Two layers, as the concept round's notes asked:
//   paintCruiser      everything that does not move, in the skin's colours,
//                     painted once into the sprite cache (render.ts stamps it).
//   drawCruiserMounts the guns and the missile cells, drawn live each frame:
//                     each gun turns toward the finger (fire-track), kicks back
//                     with a muzzle flash when a shot leaves it, and while a
//                     weapon pickup is loaded takes that weapon's look
//                     (pick-swap). Draw-only: the sim fires the shot from the
//                     mount at once (sim/game.ts gunAt) and the gun simply
//                     turns fast; nothing here is read back.
//
// Everything is in the hull's own frame: bow +x, port -y, the units of
// CARRIER's 86 by 22 (deck.ts CRUISER_HULL). The mounts sit where the sim
// fires from (data/config.ts CRUISER_MOUNTS), drawn bigger than life (the
// concept's 5.8 radius gun is 3 px on a phone) so they read at phone size.

import { CRUISER_MOUNTS, mountTurn } from '../data/config';
import type { AbilityId } from '../data/abilities';
import type { Game } from '../sim/game';
import { poly } from './art';
import { rnd } from './art3';
import { CRUISER_HULL } from './deck';
import { ICON_COLOR } from './icons';

const TAU = Math.PI * 2;

/** The colours a skin gives the cruiser (render.ts CARRIER_SKINS: the same
 *  entries paint the carrier; the cruiser's own fields are optional). */
export interface ShipPaint {
  id: string;
  deck: string;
  edge: string;
  island: string;
  islandTop: string;
  marks: string;
  lines: string;
  jets: string;
  camo?: [string, ...number[]][];
  /** The cruiser's side plating (else the deck a shade darker). */
  hull?: string;
  /** Its superstructure and the upper decks on it (else island / islandTop). */
  house?: string;
  houseTop?: string;
  /** Its gunhouses (else `jets`). */
  gun?: string;
}

/** The gun's size: the gunhouse's radius in hull units. */
const GUN_R = 8.4;
/** The missile cells: columns (along the ship), rows, a cell's side. */
const VLS = { cols: 6, rows: 4, cell: 2.6 };
/** Where each gun rests when it has nothing to track: the fore one ahead,
 *  the aft one astern. */
const REST = [0, Math.PI] as const;
/** How fast a gun turns (rad/s of game time): fast, so it is on the line by
 *  the time the shot is (firing never waits for it). */
const TURN = 9;
/** How long a gun keeps its aim after the last tap, s. */
const HOLD = 2.6;
/** A shot's recoil and flash, s. */
const KICK = 0.28;

// --- Colour helpers --------------------------------------------------------------

function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}
/** `a` mixed `k` of the way to `b` (hex colours). */
export function mixHex(a: string, b: string, k: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
const hullOf = (S: ShipPaint) => S.hull ?? mixHex(S.deck, '#000000', 0.2);
const gunOf = (S: ShipPaint) => S.gun ?? S.jets;

function fillPoly(c: CanvasRenderingContext2D, p: readonly number[], col: string): void {
  c.fillStyle = col;
  c.beginPath();
  poly(c, p);
  c.fill();
}

function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

/** A deckhouse block from above: chamfered corners, lit along its top edge,
 *  shaded along the bottom. */
function block(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, col: string, k = 1.5): void {
  fillPoly(c, [x0 + k, y0, x1 - k, y0, x1, y0 + k, x1, y1 - k, x1 - k, y1, x0 + k, y1, x0, y1 - k, x0, y0 + k], col);
  c.strokeStyle = 'rgba(12,16,20,0.75)';
  c.lineWidth = 0.55;
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.16)';
  c.fillRect(x0 + k, y0 + 0.1, x1 - x0 - 2 * k, 0.8);
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.fillRect(x0 + k, y1 - 1.1, x1 - x0 - 2 * k, 1);
}

/** A radar face (the SPY-1 arrays on the deckhouse corners): a dark octagon
 *  on edge, turned `a`. */
function radarFace(c: CanvasRenderingContext2D, x: number, y: number, a: number, len = 8.4): void {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.fillStyle = '#232a31';
  c.fillRect(-1.3, -len / 2, 2.4, len);
  c.strokeStyle = 'rgba(160,180,200,0.45)';
  c.lineWidth = 0.35;
  c.strokeRect(-1.3, -len / 2, 2.4, len);
  c.restore();
}

/** A Phalanx CIWS: the white radome on its mount, the gun pointing `a`. */
function ciws(c: CanvasRenderingContext2D, x: number, y: number, a: number): void {
  c.save();
  c.translate(x, y);
  dot(c, 0.5, 0.8, 2.9, 'rgba(0,0,0,0.3)');
  dot(c, 0, 0, 2.8, '#59636d');
  c.rotate(a);
  c.fillStyle = '#20262b';
  c.fillRect(1, -0.5, 3.8, 1);
  c.fillStyle = '#eef1f3';
  c.beginPath();
  c.ellipse(-0.4, 0, 2.1, 1.8, 0, 0, TAU);
  c.fill();
  c.strokeStyle = 'rgba(12,16,20,0.6)';
  c.lineWidth = 0.35;
  c.stroke();
  c.restore();
}

// --- The hull (sprite cache) -----------------------------------------------------

/** The deck: the hull's outline brought in from the sides. */
function deckOutline(): number[] {
  return CRUISER_HULL.map((v, i) => (i % 2 ? v * 0.84 : v * 0.975 - 0.6));
}

/** Everything of the cruiser that does not move, in skin `S`, about its
 *  centre (hull units). The mounts' barbettes and cell plates are left to
 *  drawCruiserMounts. */
export function paintCruiser(c: CanvasRenderingContext2D, S: ShipPaint): void {
  c.save();
  c.lineJoin = 'round';
  // The shadow on the water, then the side plating.
  c.save();
  c.translate(1.8, 2.8);
  fillPoly(c, CRUISER_HULL, 'rgba(0,0,0,0.32)');
  c.restore();
  fillPoly(c, CRUISER_HULL, hullOf(S));
  // The deck.
  const D = deckOutline();
  fillPoly(c, D, S.deck);
  c.save();
  c.beginPath();
  poly(c, CRUISER_HULL);
  c.clip();
  if (S.camo)
    for (const [col, ...pts] of S.camo) {
      c.globalAlpha = 0.92;
      fillPoly(c, pts, col);
      c.globalAlpha = 1;
    }
  // Non-skid patches and the seams across the deck.
  for (let i = 0; i < 15; i++) {
    c.fillStyle = rnd(i, 51) < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.03)';
    c.fillRect(-82 + i * 11.5, -10, 6, 20);
  }
  c.strokeStyle = 'rgba(0,0,0,0.1)';
  c.lineWidth = 0.4;
  c.beginPath();
  for (let x = -78; x < 84; x += 10) {
    c.moveTo(x, -16);
    c.lineTo(x, 16);
  }
  c.stroke();
  c.restore();
  // The safety lines (the skin's): a walkway down each side of the
  // forecastle and round the fantail.
  c.strokeStyle = S.lines;
  c.lineWidth = 0.6;
  c.setLineDash([2.2, 1.6]);
  c.beginPath();
  for (const s of [-1, 1]) {
    c.moveTo(74, s * 4.6);
    c.lineTo(56, s * 9.2);
    c.moveTo(-60, s * 11.2);
    c.lineTo(-79, s * 10.2);
  }
  c.stroke();
  c.setLineDash([]);
  // The anchors and the breakwater ahead of the fore gun.
  dot(c, 82, -2.4, 0.9, '#2b3137');
  dot(c, 82, 2.4, 0.9, '#2b3137');
  c.strokeStyle = 'rgba(20,24,28,0.6)';
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(76, -5);
  c.lineTo(79, 0);
  c.lineTo(76, 5);
  c.stroke();
  // The hull number on the bow, read from ahead.
  c.save();
  c.translate(84.5, 0);
  c.rotate(Math.PI / 2);
  c.fillStyle = S.marks;
  c.font = 'bold 5.4px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('52', 0, 0);
  c.restore();
  const house = S.house ?? S.island;
  const top = S.houseTop ?? S.islandTop;
  // The forward superstructure: its shadow, the block with a radar face on
  // each corner, the upper deck with the bridge windows facing forward, the
  // mast with its yards and dome.
  c.fillStyle = 'rgba(0,0,0,0.26)';
  c.beginPath();
  poly(c, [8, -9.5, 38, -9.5, 40, 12.5, 10, 12.5]);
  c.fill();
  block(c, 6, -10.6, 36, 10.6, house, 3.6);
  for (const [x, y, a] of [[35, -8, -0.65], [35, 8, 0.65], [8, -10.4, -1.57], [8, 10.4, 1.57]] as const) radarFace(c, x, y, a);
  block(c, 15, -6.6, 33, 6.6, top, 2.6);
  c.fillStyle = '#16202a';
  c.fillRect(31.2, -4.8, 1, 9.6);
  c.strokeStyle = '#262d34';
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(22, -7.4);
  c.lineTo(22, 7.4);
  c.moveTo(18, 0);
  c.lineTo(26, 0);
  c.stroke();
  dot(c, 22, 0, 1.9, '#eef1f4');
  // The stacks.
  for (const x of [0, -16]) {
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.fillRect(x - 4, -4, 10.5, 11);
    block(c, x - 5, -5.2, x + 5, 5.2, mixHex(house, '#000000', 0.12), 1.6);
    c.fillStyle = '#121619';
    for (const s of [-1, 1]) c.fillRect(x - 3.5, s * 2.5 - 1.4, 7, 2.8);
  }
  // The aft deckhouse (the hangar), its two radar faces looking aft.
  c.fillStyle = 'rgba(0,0,0,0.24)';
  c.fillRect(-41, -8, 17, 19.5);
  block(c, -43, -9.8, -26, 9.8, house, 3);
  for (const [x, y, a] of [[-42.6, -6.8, 0.62], [-42.6, 6.8, -0.62]] as const) radarFace(c, x, y, a, 7.6);
  block(c, -38, -5, -29, 5, top, 1.6);
  // Two Phalanx mounts, Harpoon canisters on the fantail.
  ciws(c, 39, -8, -Math.PI / 2);
  ciws(c, -45.5, 9.2, Math.PI / 2);
  c.fillStyle = '#3b444d';
  for (const s of [-1, 1]) {
    c.fillRect(-64, s * 9.4 - 1.6, 7, 3.2);
    c.strokeStyle = 'rgba(12,16,20,0.6)';
    c.lineWidth = 0.35;
    c.strokeRect(-64, s * 9.4 - 1.6, 7, 3.2);
  }
  // The deck edge.
  c.strokeStyle = S.edge;
  c.lineWidth = 1;
  c.beginPath();
  poly(c, CRUISER_HULL);
  c.stroke();
  c.restore();
}

/** The hull's outline, for the Overdrive glow and the heal/ammo lines. */
export function cruiserOutline(c: CanvasPath): void {
  poly(c, CRUISER_HULL);
}

// --- The mounts (live) --------------------------------------------------------------

/** The look the mounts take for a loaded weapon (pick-swap). */
export type MountLook = 'plain' | 'flak' | 'railgun' | 'tesla' | 'seeker' | 'scatter' | 'lance' | 'tint';

/** Which look a loaded weapon gives the mounts: six with a look of their
 *  own, the rest a tint of the weapon's colour on the plain guns. Passives
 *  and boosts (they don't load the gun) leave it plain. */
export function mountLook(id: AbilityId | null | undefined): MountLook {
  if (!id) return 'plain';
  switch (id) {
    case 'flak':
    case 'railgun':
    case 'tesla':
    case 'seeker':
    case 'scatter':
      return id;
    case 'lance':
    case 'cutter':
      return 'lance';
    case 'droneScreen':
    case 'gunships':
    case 'bomberWing':
    case 'orbital':
    case 'aegis':
    case 'frigate':
    case 'supplyRun':
    case 'dualWield':
    case 'focus':
    case 'overdrive':
    case 'shield':
    case 'fullSteam':
      return 'plain';
    default:
      return 'tint';
  }
}

interface MountState {
  /** Each gun's angle now (fore, aft). */
  ang: [number, number];
  /** Game time drawn last. */
  t: number;
  /** Game.gun seen last. */
  gun: number;
  /** When each gun last fired (game time), and each cell block. */
  fired: [number, number];
  cells: [number, number];
  /** Where the guns are aimed, and since when (game time). */
  aim: { x: number; y: number; t: number } | null;
  /** The look and when it last changed (the swap's pop). */
  look: MountLook;
  lookT: number;
}
const states = new WeakMap<Game, MountState>();

function stateOf(g: Game): MountState {
  let st = states.get(g);
  if (!st || g.t < st.t) {
    st = { ang: [REST[0], REST[1]], t: g.t, gun: g.gun ?? 0, fired: [-9, -9], cells: [-9, -9], aim: null, look: 'plain', lookT: -9 };
    states.set(g, st);
  }
  return st;
}

/** A point to aim at: a finger on the water, or a tap (world units). */
export interface AimPoint {
  x: number;
  y: number;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** A tap the player made since the last frame (app.ts fire: every tap, a
 *  shot or not, and a held finger's repeats), for the guns to turn to. */
let tapped: AimPoint | null = null;
export function noteTap(x: number, y: number): void {
  tapped = { x, y };
}

/** Where the newest shot from the gun is going (a shot with no tap seen:
 *  the bots', a held finger's): its threat, or the spot it was fired at. */
function shotAim(g: Game): AimPoint | null {
  let best: Game['interceptors'][number] | null = null;
  for (const it of g.interceptors) if (it.tap && (!best || it.id > best.id)) best = it;
  if (!best) return null;
  const th = best.target !== null ? g.threats.find((t) => t.id === best.target) : undefined;
  return th ? { x: th.x, y: th.y } : { x: best.tx, y: best.ty };
}

/** The weapon the gun has loaded now (the first hand's). */
function loadedId(g: Game): AbilityId | null {
  return g.weapon?.id ?? g.weapon2?.id ?? null;
}

/** Move the guns on to this frame: turn them toward the aim, and note a shot
 *  that has left a mount since the last frame (Game.gun moved on). `tap`:
 *  the newest tap or finger this frame, if any. (x, y): the ship's spot. */
function track(g: Game, x: number, y: number, tap: AimPoint | null): MountState {
  const st = stateOf(g);
  const dt = Math.min(0.1, Math.max(0, g.t - st.t));
  st.t = g.t;
  const fresh = tap ?? tapped;
  tapped = null;
  if (fresh) st.aim = { x: fresh.x, y: fresh.y, t: g.t };
  const look = mountLook(loadedId(g));
  if (look !== st.look) {
    st.look = look;
    st.lookT = g.t;
  }
  const want = (i: 0 | 1): number => {
    const m = CRUISER_MOUNTS.guns[i];
    if (!st.aim || g.t - st.aim.t > HOLD) return REST[i];
    return Math.atan2(st.aim.y - (y + m.y), st.aim.x - (x + m.x));
  };
  // Shots since the last frame: the mount whose turn it was kicks, already
  // on the line (it turned fast; the shot did not wait for it).
  const gun = g.gun ?? 0;
  if (gun < st.gun) st.gun = gun;
  const cells = look === 'seeker';
  if (gun > st.gun && (!st.aim || g.t - st.aim.t > 0.3)) {
    const p = shotAim(g);
    if (p) st.aim = { ...p, t: g.t };
  }
  for (let n = Math.max(st.gun + 1, gun - 1); n <= gun; n++) {
    const i = mountTurn(n);
    if (cells) st.cells[i] = g.t;
    else {
      st.fired[i] = g.t;
      st.ang[i] = want(i);
    }
  }
  st.gun = gun;
  for (const i of [0, 1] as const) {
    const d = wrap(want(i) - st.ang[i]);
    const step = TURN * dt;
    st.ang[i] = wrap(st.ang[i] + Math.max(-step, Math.min(step, d)));
  }
  return st;
}

/** The plain 5-inch gun: a faceted gunhouse, one long barrel. `kick` 0..1
 *  the recoil; `tint` a weapon colour on the roof and the muzzle. */
function mk45(c: CanvasRenderingContext2D, S: ShipPaint, r: number, kick: number, tint: string | null): void {
  const len = r * 2.4;
  const x0 = r * 0.3 - kick * len * 0.28;
  const bw = r * 0.36;
  c.fillStyle = '#1c2227';
  c.fillRect(x0, -bw / 2 - 0.35, len + 0.4, bw + 0.7);
  c.fillStyle = '#3a434b';
  c.fillRect(x0, -bw / 2, len, bw);
  c.fillStyle = 'rgba(255,255,255,0.22)';
  c.fillRect(x0, -bw / 2, len, bw * 0.3);
  c.fillStyle = tint ?? '#15191d';
  c.fillRect(x0 + len - r * 0.32, -bw * 0.7, r * 0.32, bw * 1.4);
  const col = gunOf(S);
  fillPoly(c, [r * 0.95, -r * 0.42, r * 0.95, r * 0.42, -r * 0.2, r * 0.86, -r, r * 0.62, -r, -r * 0.62, -r * 0.2, -r * 0.86], tint ? mixHex(col, tint, 0.3) : col);
  c.strokeStyle = 'rgba(8,12,16,0.9)';
  c.lineWidth = 0.7;
  c.stroke();
  fillPoly(c, [r * 0.72, -r * 0.26, r * 0.72, 0, -r * 0.72, 0, -r * 0.72, -r * 0.42, -r * 0.2, -r * 0.62], tint ? mixHex('#c3cbd3', tint, 0.55) : mixHex(col, '#ffffff', 0.35));
  if (tint) {
    c.fillStyle = tint;
    c.fillRect(-r * 0.62, -r * 0.1, r * 1.2, r * 0.2);
  }
}

/** Flak: a quad 40 mm mount in an open tub, four short barrels, orange. */
function quadAA(c: CanvasRenderingContext2D, r: number, kick: number, col: string): void {
  dot(c, 0, 0, r * 0.95, '#59636d');
  dot(c, 0, 0, r * 0.74, '#2a3137');
  for (const yy of [-0.62, -0.22, 0.22, 0.62]) {
    const x0 = r * 0.1 - kick * r * 0.4;
    c.fillStyle = '#1c2227';
    c.fillRect(x0, yy * r - r * 0.11, r * 1.6, r * 0.22);
    c.fillStyle = col;
    c.fillRect(x0 + r * 1.3, yy * r - r * 0.14, r * 0.36, r * 0.28);
  }
  fillPoly(c, [r * 0.38, -r * 0.8, r * 0.38, r * 0.8, -r * 0.6, r * 0.58, -r * 0.6, -r * 0.58], '#6f7a85');
  c.strokeStyle = 'rgba(8,12,16,0.9)';
  c.lineWidth = 0.6;
  c.stroke();
  c.fillStyle = col;
  c.fillRect(-r * 0.52, -r * 0.14, r * 0.86, r * 0.28);
}

/** Railgun: two long rails, the bore glowing pink between them. */
function railMount(c: CanvasRenderingContext2D, r: number, kick: number, col: string, t: number): void {
  const len = r * 3.2;
  const x0 = r * 0.2 - kick * r * 0.5;
  for (const s of [-1, 1]) {
    c.fillStyle = '#1f252b';
    c.fillRect(x0, s * r * 0.34 - r * 0.14, len, r * 0.28);
    c.fillStyle = '#9aa5b0';
    c.fillRect(x0, s * r * 0.34 - r * 0.14, len, r * 0.08);
  }
  const gr = c.createLinearGradient(x0, 0, x0 + len, 0);
  gr.addColorStop(0, col + '30');
  gr.addColorStop(1, col);
  c.fillStyle = gr;
  c.fillRect(x0, -r * 0.2, len, r * 0.4);
  for (let i = 1; i < 6; i++) {
    c.fillStyle = '#161b20';
    c.fillRect(x0 + (len * i) / 6.2, -r * 0.5, r * 0.2, r);
  }
  const f = r * 0.72;
  fillPoly(c, [f, -r * 0.72, f, r * 0.72, -r * 0.4, r * 0.95, -r * 1.05, r * 0.5, -r * 1.05, -r * 0.5, -r * 0.4, -r * 0.95], '#4e5862');
  c.strokeStyle = 'rgba(8,12,16,0.9)';
  c.lineWidth = 0.7;
  c.stroke();
  fillPoly(c, [f - 1, -r * 0.3, f - 1, r * 0.3, -r * 0.8, r * 0.3, -r * 0.8, -r * 0.3], col);
  c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 12);
  dot(c, -r * 0.25, 0, r * 0.2, '#ffffff');
  c.globalAlpha = 1;
}

/** Tesla: a coil mast, copper rings stacked up to a bright ball, sparks. */
function coilMast(c: CanvasRenderingContext2D, r: number, col: string, t: number, seed: number): void {
  dot(c, 0, 0, r * 0.95, '#5a646e');
  for (let i = 0; i < 4; i++) {
    const k = 1 - i * 0.2;
    c.strokeStyle = i % 2 ? '#c08a4a' : '#dba760';
    c.lineWidth = r * 0.17;
    c.beginPath();
    c.arc(-i * 0.5, -i * 0.7, r * 0.78 * k, 0, TAU);
    c.stroke();
  }
  const bx = -r * 0.3;
  const by = -r * 0.42;
  const halo = c.createRadialGradient(bx, by, 0, bx, by, r * 1.7);
  halo.addColorStop(0, col + 'cc');
  halo.addColorStop(1, col + '00');
  c.fillStyle = halo;
  c.beginPath();
  c.arc(bx, by, r * 1.7, 0, TAU);
  c.fill();
  dot(c, bx, by, r * 0.44, '#eef0ff');
  c.strokeStyle = '#eef0ff';
  c.lineWidth = 0.55;
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = rnd(i + Math.floor(t * 14), seed) * TAU;
    let px = bx;
    let py = by;
    c.moveTo(px, py);
    for (let s = 1; s <= 3; s++) {
      px = bx + Math.cos(a + (rnd(i, s + seed) - 0.5) * 0.8) * r * 0.48 * s;
      py = by + Math.sin(a + (rnd(i, s + seed) - 0.5) * 0.8) * r * 0.48 * s;
      c.lineTo(px, py);
    }
  }
  c.stroke();
}

/** Scattergun: a fan of six short barrels on a squat mount. */
function scatterMount(c: CanvasRenderingContext2D, r: number, kick: number, col: string): void {
  for (let i = 0; i < 6; i++) {
    const a = (i / 5 - 0.5) * 0.7;
    c.save();
    c.rotate(a);
    c.fillStyle = '#1c2227';
    c.fillRect(r * 0.3 - kick * r * 0.35, -r * 0.11, r * 1.55, r * 0.22);
    c.fillStyle = col;
    c.fillRect(r * 1.6 - kick * r * 0.35, -r * 0.15, r * 0.3, r * 0.3);
    c.restore();
  }
  fillPoly(c, [r * 0.7, -r * 0.85, r * 0.7, r * 0.85, -r * 0.6, r * 0.78, -r * 0.95, 0, -r * 0.6, -r * 0.78], '#6c7681');
  c.strokeStyle = 'rgba(8,12,16,0.9)';
  c.lineWidth = 0.7;
  c.stroke();
  c.fillStyle = col;
  c.fillRect(-r * 0.5, -r * 0.5, r * 0.9, r * 0.22);
  c.fillRect(-r * 0.5, r * 0.28, r * 0.9, r * 0.22);
}

/** Charge Lance (and the Laser Cutter): a long emitter housing, a lens at
 *  its end, glowing. */
function lanceMount(c: CanvasRenderingContext2D, r: number, kick: number, col: string, t: number): void {
  const x0 = r * 0.2 - kick * r * 0.3;
  fillPoly(c, [x0, -r * 0.42, x0 + r * 2.3, -r * 0.3, x0 + r * 2.3, r * 0.3, x0, r * 0.42], '#39424b');
  c.strokeStyle = 'rgba(8,12,16,0.9)';
  c.lineWidth = 0.6;
  c.stroke();
  c.fillStyle = col;
  c.globalAlpha = 0.55 + 0.35 * Math.sin(t * 9);
  c.fillRect(x0 + r * 0.3, -r * 0.12, r * 1.9, r * 0.24);
  c.globalAlpha = 1;
  const lx = x0 + r * 2.35;
  const halo = c.createRadialGradient(lx, 0, 0, lx, 0, r * 1.1);
  halo.addColorStop(0, col + 'dd');
  halo.addColorStop(1, col + '00');
  c.fillStyle = halo;
  c.beginPath();
  c.arc(lx, 0, r * 1.1, 0, TAU);
  c.fill();
  dot(c, lx, 0, r * 0.34, '#fff6e0');
  c.beginPath();
  c.arc(0, 0, r * 0.88, 0, TAU);
  c.fillStyle = '#5b6570';
  c.fill();
  c.strokeStyle = 'rgba(8,12,16,0.9)';
  c.lineWidth = 0.7;
  c.stroke();
  dot(c, 0, 0, r * 0.5, col);
  dot(c, 0, 0, r * 0.26, '#fff6e0');
}

/** A block of missile cells: `open` 0..1 how far the hatches are up (a
 *  Seeker Pod loaded), `fire` 0..1 the launch just made (a flash and the
 *  hatches thrown open), `tint` a weapon colour on the lids. */
function cells(c: CanvasRenderingContext2D, x: number, y: number, S: ShipPaint, open: number, fire: number, glow: string | null, tint: string | null, seed: number): void {
  const { cols, rows, cell } = VLS;
  const w = cols * cell;
  const h = rows * cell;
  c.fillStyle = '#1e242a';
  c.fillRect(x - w / 2 - 0.8, y - h / 2 - 0.8, w + 1.6, h + 1.6);
  const lid = tint ? mixHex('#5d6771', tint, 0.45) : mixHex(gunOf(S), '#5d6771', 0.5);
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const cx = x - w / 2 + i * cell;
      const cy = y - h / 2 + j * cell;
      // Open: every other cell with a Seeker loaded, the middle ones as a
      // salvo leaves.
      const up = (open > 0 && (i + j) % 2 === 0 ? open : 0) || (fire > 0 && rnd(i * rows + j, seed) < 0.45 ? fire : 0);
      if (up > 0.05) {
        c.fillStyle = '#07090b';
        c.fillRect(cx + 0.3, cy + 0.3, cell - 0.6, cell - 0.6);
        c.globalAlpha = Math.min(1, up);
        c.fillStyle = glow ?? '#ffcf7a';
        c.fillRect(cx + 0.75, cy + 0.75, cell - 1.5, cell - 1.5);
        c.globalAlpha = 1;
        // The hatch flipped up, foreshortened.
        c.fillStyle = '#a6b0ba';
        c.fillRect(cx + 0.3, cy - 0.8 * up, cell - 0.6, 0.8 * up);
      } else {
        c.fillStyle = lid;
        c.fillRect(cx + 0.3, cy + 0.3, cell - 0.6, cell - 0.6);
        c.fillStyle = 'rgba(255,255,255,0.14)';
        c.fillRect(cx + 0.3, cy + 0.3, cell - 0.6, 0.45);
      }
    }
}

/** A muzzle flash `k` 0..1 into its life, at the barrel's end (+x). */
function flash(c: CanvasRenderingContext2D, x: number, k: number, size: number, col = '255,214,120'): void {
  const a = 1 - k;
  const r = size * (0.6 + k * 0.8);
  const g = c.createRadialGradient(x, 0, 0, x, 0, r * 1.8);
  g.addColorStop(0, `rgba(255,250,225,${a})`);
  g.addColorStop(0.35, `rgba(${col},${0.85 * a})`);
  g.addColorStop(1, `rgba(${col},0)`);
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(x + r * 0.6, 0, r * 1.8, r * 1.1, 0, 0, TAU);
  c.fill();
  // The blast's three tongues.
  c.fillStyle = `rgba(255,244,200,${a})`;
  c.beginPath();
  c.moveTo(x, -r * 0.3);
  c.lineTo(x + r * 2.2, 0);
  c.lineTo(x, r * 0.3);
  c.moveTo(x, 0);
  c.lineTo(x + r * 0.9, -r * 1.1);
  c.lineTo(x + r * 0.35, 0);
  c.lineTo(x + r * 0.9, r * 1.1);
  c.closePath();
  c.fill();
}

/** Smoke after a shot: a few grey puffs drifting off the muzzle. */
function smoke(c: CanvasRenderingContext2D, x: number, k: number, size: number): void {
  for (let i = 0; i < 3; i++) {
    const p = Math.min(1, k * 1.2 + i * 0.12);
    c.fillStyle = `rgba(190,195,200,${(0.38 * (1 - p)).toFixed(3)})`;
    c.beginPath();
    c.arc(x + size * (0.6 + p * 2.2 + i * 0.7), (i - 1) * size * 0.5 * p, size * (0.5 + p * 1.1), 0, TAU);
    c.fill();
  }
}

/** The look's colour: the weapon's own (icons.ts ICON_COLOR). */
function lookColour(g: Game): string {
  const id = loadedId(g);
  return id ? ICON_COLOR[id] : '#7fe9ff';
}

/** Draw the guns and cells about the ship's centre (the caller has
 *  translated there and scaled to hull units). (x, y): the ship's spot in
 *  the world (to aim from); `tap`: the finger or the newest tap this frame. */
export function drawCruiserMounts(c: CanvasRenderingContext2D, g: Game, S: ShipPaint, x: number, y: number, tap: AimPoint | null): void {
  const st = track(g, x, y, tap);
  const look = st.look;
  const col = lookColour(g);
  // The swap: a quick pop as the new look comes on (and as it goes).
  const pop = Math.max(0, 1 - (g.t - st.lookT) / 0.35);
  const r = GUN_R * (1 + 0.25 * Math.sin(pop * Math.PI));
  // The missile cells, under the guns.
  CRUISER_MOUNTS.cells.forEach((m, i) => {
    const fk = (g.t - st.cells[i]) / 0.5;
    const fire = fk >= 0 && fk < 1 ? 1 - fk : 0;
    cells(c, m.x, m.y, S, look === 'seeker' ? Math.min(1, (g.t - st.lookT) / 0.3) : 0, fire, look === 'seeker' ? col : null, look === 'tint' ? col : null, i * 7 + Math.floor(st.cells[i] * 10));
    if (fire > 0) {
      // A launch: the flash in the cells, the exhaust cloud billowing aft.
      const k = 1 - fire;
      c.fillStyle = `rgba(255,230,170,${(0.85 * fire).toFixed(3)})`;
      c.beginPath();
      c.arc(m.x, m.y, 4 + k * 4, 0, TAU);
      c.fill();
      for (let p = 0; p < 4; p++) {
        c.fillStyle = `rgba(215,218,222,${(0.42 * fire).toFixed(3)})`;
        c.beginPath();
        c.arc(m.x - k * (8 + p * 5), m.y + (p - 1.5) * 3 * k, 3 + k * (5 + p), 0, TAU);
        c.fill();
      }
    }
  });
  // The guns: the barbette on the deck, then the gun turned to its angle.
  CRUISER_MOUNTS.guns.forEach((m, i) => {
    const since = g.t - st.fired[i];
    const kk = since >= 0 && since < KICK ? since / KICK : 1;
    const kick = kk < 1 ? (kk < 0.2 ? kk / 0.2 : 1 - (kk - 0.2) / 0.8) : 0;
    c.save();
    c.translate(m.x, m.y);
    dot(c, 0.7, 1.1, GUN_R * 1.12, 'rgba(0,0,0,0.35)');
    dot(c, 0, 0, GUN_R * 1.06, '#2f373f');
    dot(c, 0, 0, GUN_R * 0.98, look === 'tint' ? mixHex('#3c454e', col, 0.35) : '#3c454e');
    c.rotate(st.ang[i]);
    if (look === 'flak') quadAA(c, r, kick, col);
    else if (look === 'railgun') railMount(c, r, kick, col, g.t);
    else if (look === 'tesla') {
      c.rotate(-st.ang[i]);
      coilMast(c, r, col, g.t, i * 5 + 1);
      c.rotate(st.ang[i]);
    } else if (look === 'scatter') scatterMount(c, r, kick, col);
    else if (look === 'lance') lanceMount(c, r, kick, col, g.t);
    else mk45(c, S, r, kick, look === 'tint' ? col : null);
    if (kk < 1 && look !== 'tesla') {
      const tip = look === 'railgun' ? r * 3.4 : look === 'lance' ? r * 2.6 : look === 'flak' || look === 'scatter' ? r * 1.9 : r * 2.8;
      if (kk < 0.45) flash(c, tip, kk / 0.45, r * 0.55, look === 'plain' || look === 'seeker' ? '255,214,120' : hexTriplet(col));
      smoke(c, tip, kk, r * 0.5);
    } else if (kk < 1) {
      // Tesla: the ball flares.
      c.rotate(-st.ang[i]);
      dot(c, -r * 0.3, -r * 0.42, r * (0.5 + 0.9 * (1 - kk)), `rgba(238,240,255,${(0.9 * (1 - kk)).toFixed(3)})`);
    }
    c.restore();
  });
}

function hexTriplet(hex: string): string {
  return rgb(hex).join(',');
}

/** The mounts at rest, nothing loaded (the Paint tab's cards, a game-less
 *  picture). */
export function paintCruiserMountsAtRest(c: CanvasRenderingContext2D, S: ShipPaint): void {
  CRUISER_MOUNTS.cells.forEach((m, i) => cells(c, m.x, m.y, S, 0, 0, null, null, i));
  CRUISER_MOUNTS.guns.forEach((m, i) => {
    c.save();
    c.translate(m.x, m.y);
    dot(c, 0.7, 1.1, GUN_R * 1.12, 'rgba(0,0,0,0.35)');
    dot(c, 0, 0, GUN_R * 1.06, '#2f373f');
    dot(c, 0, 0, GUN_R * 0.98, '#3c454e');
    c.rotate(REST[i]);
    mk45(c, S, GUN_R, 0, null);
    c.restore();
  });
}
