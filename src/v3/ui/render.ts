// Canvas renderer. Reads a Game, draws one frame, mutates nothing. Everything
// is drawn in world units (VIEW is 1600×900); the caller sets the transform.

import { sizeK } from './scale';
import { BALLISTIC, CARRIER, MINE, PICKUPS, SHIP, SUPERSONIC, THREATS, VIEW, VIP, type PickupKind, type RaidTheme } from '../data/config';
import { FORMATIONS } from '../data/formations';
import { type Landmass, type MapDef, type Point } from '../data/maps';
import { CARRIER_TARGET, STASH_TAP, aground, beatClock, domed, boostLevel, focusBank, mineSight, held, highTide, lanceCharge, pickupLife, raidWarning, reticleVisible, supersonicPace, warping, type Blade, type Bomb, type Launchers, type Escort, type Field, type Fx, type Game, type Pickup, type Ship, type Threat } from '../sim/game';
import { AB, ABILITY_MAX, SHORT_NAME, type AbilityId } from '../data/abilities';
import { ICON_COLOR, iconImage } from './icons';
import { isBoost } from '../data/roster';
import { drawAlly, drawRoads, drawTunnels, drawPlane, drawPlaneWarnings, drawRaiders } from './vectors';
import { drawAground, drawMapUnder, drawNewThreat, drawNight, drawPosts, drawTideSea, drawTracked, lockLift } from './features';
import { drawEventOver, drawEventUnder } from './events';
import { drawSinking } from './sinking';
import { LOOKS } from './looks';
import { HEAVY_SCALE, drawHeavyMissile } from './heavyMissile';
import { drawHitRing, hpClock, type HpOwner, type Plate } from './hitRing';
import { MINI_FLY, MOTHER_K, drawAttackDrone, drawMiniDrone, drawMotherDrone } from './drones';
import { poly, stamp } from './art';
import { CARRIER_DECK, CRUISER_HULL, SHIP_LOOKS, carrierHits, shipHull, shipStage } from './deck';
import { cruiserOutline, drawCruiserMounts, paintCruiser, paintCruiserMountsAtRest, type AimPoint } from './cruiser';
import { drawMends } from './mendFx';
import type { Mend } from './mend';
import { C130_BOX, C130_ENGINES, C130_SCALE, c130PropX, paintC130, propDisc } from './planes';
import { B52_BAY, B52_BOX, B52_PODS, CARRIER_HITS, SCREEN_BOX, SCREEN_PROP, flame, paintB52, paintCarrierDamage, paintScreenDrone, paintShipDamage, rnd, shipHitSpots } from './art3';
import { DESTROYER_BOX, TANKER_BOX, destroyerGun, paintDestroyer, paintSupertanker } from './hulls';
import { drawBridge, drawSpanCut } from './bridge';
import { drawFoe, drawFoeAir, drawFoeGround, drawFoeShots, drawLockedPickup, drawWarningMarks, isFoeAircraft } from './foes';
import { pickupLocked } from '../sim/foes';
import { laneSamples } from '../sim/lanes';
import { holdable } from '../sim/convoy';
import { ROAD_STYLE, backdropOf, paintBackdropGround, paintBackdropSea, paintRoads, type BackdropId, type Mk } from './backdrop';
import { drawIce } from './ice';
import { popupPath, roadsOf } from '../sim/roadShape';

export const C = {
  waterDeep: '#0b2433',
  waterShallow: '#12384a',
  waveLine: 'rgba(160, 210, 230, 0.07)',
  lane: 'rgba(180, 220, 240, 0.08)',
  enemyLand: '#3b2b24',
  enemyEdge: '#6b4a38',
  friendlyLand: '#26362a',
  friendlyEdge: '#4d6a4a',
  beach: '#c9b78a',
  base: '#d94a3a',
  hull: '#2d3640',
  hullEdge: '#8b98a5',
  carrierDeck: '#5b6570',
  drone: '#e4dccb',
  missile: '#f0f0ea',
  flame: '#ffb347',
  danger: '#ff4d3d',
  interceptor: '#7fe9ff',
  text: '#f4f1e8',
};

const CONTAINER_TINTS = ['#c2523d', '#d39b3a', '#3f7cac', '#5b9a5b', '#8a6bb0'];

export interface Ripple {
  x: number;
  y: number;
  age: number;
  /** 'dry': the tap found nothing loaded — drawn red, optionally labelled. */
  dry?: boolean;
  label?: string;
  /** Watch mode: a tap the bot made — drawn as a gold fingertip. */
  bot?: boolean;
  /** A tough threat shot down: a flash, a shock ring and its name. */
  impact?: string;
}

export const IMPACT_LIFE = 0.75;

export const RIPPLE_LIFE = 0.4;
export const DRY_LIFE = 0.7;

/** `bannerUp`: the wave/new-threat banner is showing at the map's callout
 *  point, so a raid warning moves above it. */
/** `mends`: the heal and ammo animations playing (ui/mend.ts), drawn over
 *  the hulls and the field's effects, under the aircraft. */
/** Readability on a small screen (CrazyGames resubmission: at 800x450 the
 *  ships and threats were ~25 px across). Below READ_SCALE screen px per
 *  world unit, threats, aircraft and pickups are drawn larger, up to
 *  READ_MAX, and the cargo ships part of that, so what the player must read
 *  and tap stays readable. Drawing only: the sim, its hit boxes and the play
 *  logs are untouched (taps already use a radius in screen px). */
const READ_SCALE = 0.72;
const READ_MAX = 1.5;
let readK = 1;
let readKShip = 1;
/** The app's view scale (screen px per world unit), on every layout. */
export function setReadScale(screenScale: number): void {
  readK = Math.min(READ_MAX, Math.max(1, READ_SCALE / Math.max(0.01, screenScale)));
  readKShip = 1 + (readK - 1) * 0.5;
}
/** Test hook and the app's tap ring: the factor in use. */
export function readScale(): number {
  return readK;
}

function grown(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, draw: () => void): void {
  if (k === 1) return draw();
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.translate(-x, -y);
  draw();
  ctx.restore();
}

export function drawFrame(ctx: CanvasRenderingContext2D, g: Game, ripples: Ripple[], shake: number, mends?: readonly Mend[]): void {
  ctx.save();
  hpClock(g.t);
  if (shake > 0) {
    // Shake in whole device pixels. Terrain and moving units stay aligned
    // and the fixed layers keep their subpixel origin throughout a hit.
    const m = ctx.getTransform?.();
    const dx = (Math.random() - 0.5) * shake;
    const dy = (Math.random() - 0.5) * shake;
    if (m && !m.b && !m.c) ctx.setTransform(m.a, 0, 0, m.d, m.e + Math.round(dx * m.a), m.f + Math.round(dy * m.d));
    else ctx.translate(dx, dy);
  }
  drawWater(ctx, g);
  drawIce(ctx, g);
  if (g.map.tide) drawTideSea(ctx, g);
  drawGround(ctx, g);
  drawLanes(ctx, g);
  drawMapUnder(ctx, g);
  drawBases(ctx, g);
  drawRaiders(ctx, g);
  drawTunnels(ctx, g);
  drawRaidWarning(ctx, g);
  drawPlayerShip(ctx, g, ripples);
  drawLoaded(ctx, g);
  for (const th of g.threats) if (th.kind === 'ballistic') drawBallisticGround(ctx, g, th);
  drawFoeGround(ctx, g);
  drawEventUnder(ctx, g);
  if (g.steamT > 0 || boostLevel(g, 'fullSteam')) for (const s of g.ships) drawSteam(ctx, s.x, s.y, g.t);
  drawFields(ctx, g, 'burn');
  drawFields(ctx, g, 'well');
  drawFields(ctx, g, 'sun');
  drawFields(ctx, g, 'laser');
  if (g.map.tide) for (const s of g.ships) drawAground(ctx, s.x, s.y, aground(g, s), s.id);
  drawMineRings(ctx, g);
  for (const s of g.ships) {
    // In a lock (Saltgate, r38-saltgate-lock): a hull rising with the water
    // looks a little bigger, one going down a little smaller.
    const lift = g.map.locks ? lockLift(g, s.x, s.y) : null;
    if (lift && lift.scale !== 1) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(lift.scale, lift.scale);
      ctx.translate(-s.x, -s.y);
    }
    grown(ctx, s.x, s.y, readKShip, () => drawShip(ctx, s.x, s.y, s.hp, s.id, g.t, s.vip ? VIP.hp : g.stats.shipHp, false, s.heading, s.vip, !!s.stash));
    if (lift && lift.scale !== 1) ctx.restore();
    seeShip(g, s);
  }
  // Supply Tanker (log v100): the gold crate over the ship that carries a
  // stored drop.
  for (const s of g.ships) if (s.stash) drawStash(ctx, g, s);
  drawHeldShips(ctx, g);
  drawBridge(ctx, g);
  drawPosts(ctx, g);
  for (const e of g.escorts) drawEscort(ctx, e);
  if (g.shieldT > 0 || boostLevel(g, 'shield')) drawShields(ctx, g);
  drawAegis(ctx, g);
  for (const p of g.pickups) {
    grown(ctx, p.x, p.y, readK, () => {
      if (p.chute) drawChute(ctx, p.x, p.y, p.chute);
      if (p.kind === 'weapon') drawWeaponPickup(ctx, g, p);
      else drawPickup(ctx, p.kind, p.x, p.y, p.age, g.t, pickupLife(p));
      // Locked by a Scavenger's ring (round 8).
      if (pickupLocked(g, p)) drawLockedPickup(ctx, g, p);
    });
  }
  for (const th of g.threats) if (th.kind !== 'strafer' && th.kind !== 'bomber' && !isFoeAircraft(th.kind)) grown(ctx, th.x, th.y, readK, () => drawThreat(ctx, g, th));
  drawTracked(ctx, g);
  drawFields(ctx, g, 'flak');
  for (const it of g.interceptors) {
    if (it.life < 0) continue;
    const a = Math.atan2(it.ty - it.y, it.tx - it.x);
    if (it.src === 'seeker') {
      // A seeker: a lime dart with a halo and a long trail (round 4: at
      // 3.5 px they couldn't be followed to their targets).
      ctx.strokeStyle = 'rgba(163, 230, 53, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(it.x - Math.cos(a) * 38, it.y - Math.sin(a) * 38);
      ctx.lineTo(it.x, it.y);
      ctx.stroke();
      dot(ctx, it.x, it.y, 10, 'rgba(163, 230, 53, 0.25)');
      dot(ctx, it.x, it.y, 5.5, ICON_COLOR.seeker);
      continue;
    }
    // A weapon's shell trails that weapon's colour; Hyper Overdrive's second
    // shot trails Overdrive's gold, so the pair reads as two.
    const col = it.twin ? ICON_COLOR.overdrive : it.weapon ? ICON_COLOR[it.weapon.id] : null;
    ctx.strokeStyle = col ?? 'rgba(127, 233, 255, 0.45)';
    ctx.globalAlpha = col ? 0.7 : 1;
    // Heavy Shells (log v88): a bigger, darker round, a thicker and longer
    // trail, a bright rim so it still reads over the sea.
    const big = g.stats.shell;
    ctx.lineWidth = big > 1 ? 3 + big * 1.6 : 3;
    ctx.beginPath();
    ctx.moveTo(it.x - Math.cos(a) * 28 * (big > 1 ? 1.4 : 1), it.y - Math.sin(a) * 28 * (big > 1 ? 1.4 : 1));
    ctx.lineTo(it.x, it.y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (big > 1) {
      const r = 5.5 * big;
      dot(ctx, it.x, it.y, r + 3.5, col ?? 'rgba(127, 233, 255, 0.95)');
      dot(ctx, it.x, it.y, r, '#26394a');
      dot(ctx, it.x, it.y, r * 0.62, '#0b1620');
      dot(ctx, it.x + Math.cos(a) * r * 0.3, it.y + Math.sin(a) * r * 0.3, r * 0.25, col ?? C.interceptor);
    } else dot(ctx, it.x, it.y, col ? 6.5 : 5.5, col ?? C.interceptor);
  }
  drawFoeShots(ctx, g);
  drawFx(ctx, g);
  if (mends?.length) drawMends(ctx, g, mends);
  drawPlanWeapons(ctx, g);
  drawPassives(ctx, g);
  // Aircraft fly above everything else, their warnings on top of that.
  for (const th of g.threats) if (th.kind === 'strafer' || th.kind === 'bomber') {
    grown(ctx, th.x, th.y, readK, () => {
      drawPlane(ctx, g, th);
      hpPips(ctx, th.x, th.y - 44, th.hp, th.maxHp ?? THREATS[th.kind].hp, th);
    });
  }
  for (const th of g.threats) if (isFoeAircraft(th.kind)) grown(ctx, th.x, th.y, readK, () => drawFoeAir(ctx, g, th));
  for (const b of g.blades) drawBlade(ctx, b);
  for (const b of g.bombs) drawBomb(ctx, b);
  for (const a of g.allies) drawAlly(ctx, g, a);
  drawEventOver(ctx, g);
  drawNight(ctx, g, (th) => drawBallisticGround(ctx, g, th), () => drawWarningMarks(ctx, g));
  drawBoosts(ctx, g);
  drawPlaneWarnings(ctx, g);
  drawTimedPickups(ctx, g);
  for (const r of ripples) {
    if (r.impact) {
      const k = r.age / IMPACT_LIFE;
      const fade = 1 - k;
      // A white flash that collapses, a gold shock ring that opens out.
      if (k < 0.25) {
        ctx.fillStyle = `rgba(255,248,220,${0.85 * (1 - k / 0.25)})`;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 34 * (1 - k), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = `rgba(245,197,66,${0.9 * fade})`;
      ctx.lineWidth = 6 * fade + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 20 + k * 110, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(245,197,66,${Math.min(1, fade * 1.6)})`;
      ctx.strokeStyle = `rgba(7,13,18,${Math.min(1, fade * 1.6)})`;
      ctx.lineWidth = 5;
      ctx.font = '900 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText(r.impact, r.x, r.y - 40 - k * 30);
      ctx.fillText(r.impact, r.x, r.y - 40 - k * 30);
      continue;
    }
    const fade = 1 - r.age / (r.dry ? DRY_LIFE : RIPPLE_LIFE);
    if (r.bot) {
      // The bot's fingertip: a filled dot where it pressed, a ring opening out.
      ctx.fillStyle = `rgba(245,197,66,${0.55 * fade})`;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(245,197,66,${0.9 * fade})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 16 + r.age * 60, 0, Math.PI * 2);
      ctx.stroke();
      if (!r.dry) continue;
    }
    ctx.strokeStyle = r.dry ? `rgba(255,77,61,${0.9 * fade})` : `rgba(255,255,255,${0.5 * fade})`;
    ctx.lineWidth = r.dry ? 4 : 2;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.dry ? 26 + r.age * 30 : 10 + r.age * 70, 0, Math.PI * 2);
    ctx.stroke();
    if (r.label) {
      ctx.fillStyle = `rgba(255,120,110,${fade})`;
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(r.label, r.x, r.y - 40 - r.age * 20);
    }
  }
  ctx.restore();
}

/** A layer that never changes while a map is played (the sea's gradient, the
 *  land and the roads), painted once into its own canvas at the screen's own
 *  scale and then blitted: the vector paint of it was most of a frame's
 *  raster cost on a phone (Harbor Mouth wave 13: "really slowed down").
 *  Built only after the same scale has been drawn for a while, so a
 *  thumbnail, a zoom or a resize paints directly as before; never in a
 *  host without a DOM (the sim's tests). */
interface StaticLayer {
  owner: unknown;
  canvas: HTMLCanvasElement | null;
  /** The transform it was drawn under. It is built with that transform's
   *  sub-pixel offset and blitted at the whole pixel, so it matches a direct
   *  paint exactly. Only scale or fractional translation changes the pixels. */
  lastKey: string;
  stable: number;
}
const staticLayers: Record<string, StaticLayer> = {};
const LAYER_STABLE_FRAMES = 20;
let staticLayersOn = true;
/** Test hook: paint the fixed layers directly again (to compare a frame
 *  with and without the cache). */
export function setStaticLayers(on: boolean): void {
  staticLayersOn = on;
}

function drawStatic(ctx: CanvasRenderingContext2D, name: string, owner: unknown, paint: (c: CanvasRenderingContext2D) => void): void {
  if (!staticLayersOn || typeof document === 'undefined' || typeof ctx.getTransform !== 'function') {
    paint(ctx);
    return;
  }
  // A one-shot thumbnail must not evict a live, already warm scene.
  if (ctx.canvas?.dataset?.thumbnail) {
    paint(ctx);
    return;
  }
  const m = ctx.getTransform();
  const fx = m.e - Math.floor(m.e);
  const fy = m.f - Math.floor(m.f);
  const key = `${m.a.toFixed(5)}:${m.d.toFixed(5)}:${fx.toFixed(4)}:${fy.toFixed(4)}`;
  const L = (staticLayers[name] ??= { owner: null, canvas: null, lastKey: '', stable: 0 });
  if (L.owner !== owner) {
    L.owner = owner;
    L.canvas = null;
    L.stable = 0;
  }
  if (L.canvas && L.lastKey === key && m.b === 0 && m.c === 0) {
    // A plain pixel copy at a whole-pixel position is far cheaper than a
    // resampled draw.
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, Math.floor(m.e), Math.floor(m.f));
    ctx.drawImage(L.canvas, 0, 0);
    ctx.restore();
    return;
  }
  paint(ctx);
  if (L.lastKey !== key) {
    L.lastKey = key;
    L.canvas = null;
    L.stable = 0;
  } else if (!L.canvas && m.b === 0 && m.c === 0 && ++L.stable >= LAYER_STABLE_FRAMES && m.a > 0 && m.d > 0) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(VIEW.width * m.a + fx) + 1;
    c.height = Math.ceil(VIEW.height * m.d + fy) + 1;
    const cx = c.getContext('2d');
    if (cx) {
      cx.setTransform(m.a, 0, 0, m.d, fx, fy);
      paint(cx);
      L.canvas = c;
    }
  }
}

let seaGradient: CanvasGradient | null = null;

/** The chapter backdrops (2026-12-11, ui/backdrop.ts): each map's sea and
 *  its land with the roads painted once into a canvas of their own (at the
 *  screen's scale, up to 2×), then copied, so their detail costs nothing a
 *  frame. Map definitions live forever, so a WeakMap keyed by those
 *  definitions would also retain every full-size preview indefinitely.
 *  Reuse a pair of surfaces per scale, with a separate pair for small
 *  previews so opening a briefing never evicts the active playfield. */
const makeCanvas: Mk | null =
  typeof document === 'undefined'
    ? null
    : (w, h) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return c;
      };
const backdrops = new Map<string, { owner: object; canvas: HTMLCanvasElement }>();

/** `roads`: the ones this game's trucks drive (roadsOf), painted on the ground. */
function drawBackdrop(ctx: CanvasRenderingContext2D, map: MapDef, roads: MapDef['roads'], look: BackdropId, part: 'sea' | 'ground'): void {
  if (!makeCanvas) return;
  const a = typeof ctx.getTransform === 'function' ? Math.abs(ctx.getTransform()?.a ?? 1) : 1;
  const scale = a <= 1 ? 1 : a <= 1.5 ? 1.5 : 2;
  const key = `${part}:${scale}:${ctx.canvas?.dataset?.thumbnail ? 'preview' : 'play'}`;
  const owner = part === 'sea' ? map : roads;
  const cached = backdrops.get(key);
  const canvas = cached?.canvas ?? makeCanvas(Math.ceil(VIEW.width * scale), Math.ceil(VIEW.height * scale));
  if (cached?.owner !== owner) {
    // Reset the context state as well as clearing transparent ground.
    if (cached) canvas.width = canvas.width;
    const c = canvas.getContext('2d');
    if (c) {
      c.scale(scale, scale);
      if (part === 'sea') paintBackdropSea(c, map, look, makeCanvas);
      else {
        paintBackdropGround(c, map, look, makeCanvas);
        paintRoads(c, [...roads.runners, ...roads.popups.map(popupPath)], ROAD_STYLE[look]);
      }
      backdrops.set(key, { owner, canvas });
    }
  }
  ctx.drawImage(canvas, 0, 0, VIEW.width, VIEW.height);
}

/** The drifting wave lines' colour on each backdrop's water. */
const WAVE_LINE: Record<BackdropId, string> = {
  'c1-port': 'rgba(200,240,232,0.08)',
  'c2-isles': 'rgba(198,241,242,0.08)',
  'c3-pack': 'rgba(207,226,238,0.06)',
  'c3-fjord': 'rgba(207,226,238,0.07)',
  'c4-yards': 'rgba(200,220,216,0.08)',
};

function paintSea(ctx: CanvasRenderingContext2D): void {
  // (One gradient, kept: not one per frame.)
  if (!seaGradient) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, C.waterShallow);
    grad.addColorStop(0.5, C.waterDeep);
    grad.addColorStop(1, C.waterShallow);
    seaGradient = grad;
  }
  ctx.fillStyle = seaGradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawWater(ctx: CanvasRenderingContext2D, g: Game): void {
  const look = backdropOf(g.map.id);
  if (look && makeCanvas) drawStatic(ctx, 'sea', g.map, (c) => drawBackdrop(c, g.map, g.map.roads, look, 'sea'));
  else drawStatic(ctx, 'sea', null, paintSea);
  ctx.strokeStyle = look ? WAVE_LINE[look] : C.waveLine;
  ctx.lineWidth = 2;
  const drift = (g.t * 12) % 120;
  ctx.beginPath();
  for (let y = 40; y < VIEW.height; y += 46) {
    for (let x = -120 + drift + (y % 92 ? 60 : 0); x < VIEW.width; x += 120) {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 15, y - 5, x + 30, y);
    }
  }
  ctx.stroke();
}

/** The land and the truck roads: fixed for the map (see drawStatic). */
function drawGround(ctx: CanvasRenderingContext2D, g: Game): void {
  const look = backdropOf(g.map.id);
  const roads = roadsOf(g);
  drawStatic(ctx, 'ground', roads, (c) => {
    if (look && makeCanvas) {
      drawBackdrop(c, g.map, roads, look, 'ground');
      return;
    }
    for (const land of g.map.land) drawLand(c, land);
    drawRoads(c, g);
  });
  // What painting them directly leaves in the context, as the next layers
  // were drawn after it.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(30,22,16,0.35)';
  ctx.lineWidth = 1.5;
}

function drawLand(ctx: CanvasRenderingContext2D, land: Landmass): void {
  const enemy = land.side === 'enemy';
  ctx.beginPath();
  land.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = enemy ? C.enemyLand : C.friendlyLand;
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = C.beach;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = enemy ? C.enemyEdge : C.friendlyEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (land.hill) drawHill(ctx, land.points, enemy);
}

/** Round 13: the island as a hill, contour rings rising to a ridge, lit
 *  from the north-west so it reads as high ground at a glance. */
function drawHill(ctx: CanvasRenderingContext2D, pts: Point[], enemy: boolean): void {
  const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
  const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  const rings = enemy ? ['#45332a', '#4e3a30', '#584337', '#634c3f'] : ['#2c3e30', '#334736', '#3a503d', '#425944'];
  rings.forEach((fill, i) => {
    const k = 0.82 - i * 0.2;
    ctx.beginPath();
    pts.forEach((p, j) => {
      // Rings sit a little north of centre: the light side of the hill.
      const x = cx + (p.x - cx) * k;
      const y = cy - 6 * (i + 1) + (p.y - cy) * k;
      if (j) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,225,190,0.10)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
}

function drawLanes(ctx: CanvasRenderingContext2D, g: Game): void {
  const offsets = FORMATIONS[g.formation].offsets;
  ctx.strokeStyle = C.lane;
  ctx.lineWidth = 2;
  ctx.setLineDash([18, 22]);
  for (const ch of g.map.channels) {
    // Sampled along the lane so a funnel's lanes visibly converge and a
    // bend's lanes follow the turn. A tide lane fades out at low water.
    const samples = laneSamples(ch, 80);
    const dim = ch.tide && g.map.tide && !highTide(g);
    ctx.globalAlpha = dim ? 0.25 : 1;
    for (const o of ch.vip ? [0] : offsets) {
      ctx.beginPath();
      samples.forEach(({ p, hw }, k) => {
        const x = p.x - p.ty * o * hw;
        const y = p.y + p.tx * o * hw;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.setLineDash([]);
}

/** While a Hold is on, every hull it stopped carries a pause mark. Rev 3
 *  (round 11): that is every ship afloat; there is no hold line. */
/** Log v93 (Sowers' Reach, the player: "a bubble around the cargo ships
 *  for it to be detected"): the ring round each ship inside which a hidden
 *  mine surfaces (MINE.detect), faint, dashed, under the hull. */
function drawMineRings(ctx: CanvasRenderingContext2D, g: Game): void {
  if (!mineSight(g) || g.phase !== 'wave') return;
  ctx.save();
  ctx.setLineDash([6, 8]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(190,225,255,0.22)';
  for (const s of g.ships) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, MINE.detect + (s.vip ? 24 : 0), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHeldShips(ctx: CanvasRenderingContext2D, g: Game): void {
  // Log v66: a ship the map's own Hold has stopped in front of a mine
  // (sim/game.ts minePace) wears the same mark.
  const held = new Set<Ship>(g.convoy?.holding ? holdable(g) : []);
  for (const s of g.ships) if (s.mineHold) held.add(s);
  if (!held.size) return;
  ctx.save();
  for (const s of held) {
    const x = s.x;
    const y = s.y - 34;
    ctx.fillStyle = 'rgba(7,13,18,0.85)';
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5c542';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#f5c542';
    ctx.fillRect(x - 6, y - 7, 4, 14);
    ctx.fillRect(x + 2, y - 7, 4, 14);
  }
  ctx.restore();
}

/** Each raid's colour and name (the notes sheet names a raid by it). */
export const RAID_LOOK: Record<RaidTheme, { color: string; name: string; tip: string }> = {
  swarm: { color: '255,255,255', name: 'SWARM', tip: 'drones' },
  barrage: { color: '255,180,80', name: 'BARRAGE', tip: 'splash' },
  volley: { color: '255,120,230', name: 'VOLLEY', tip: 'guided' },
  strike: { color: '140,200,255', name: 'AIR STRIKE', tip: 'strafing' },
};

/** A raid is coming: its bases light up and its type is called out, so the
 *  player has a moment to get ready for it. */
function drawRaidWarning(ctx: CanvasRenderingContext2D, g: Game): void {
  const w = raidWarning(g);
  if (!w) return;
  const look = RAID_LOOK[w.raid.theme];
  const flash = 0.5 + 0.5 * Math.sin(g.t * 14);
  for (const i of w.raid.bases) {
    const b = g.map.bases[i];
    ctx.strokeStyle = `rgba(${look.color},${0.45 + 0.5 * flash})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 30 + 10 * w.p, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The call-out itself is a card in the notification tray (ui/alerts.ts).
}

/** Round 13: each base is a missile silo, a concrete pad with a hatch that
 *  slides open just before it fires and closes after. No symbol says what
 *  is inside: the raid warning (drawRaidWarning) still marks a raid's bases. */
function drawBases(ctx: CanvasRenderingContext2D, g: Game): void {
  g.map.bases.forEach((b, i) => {
    // Rigs, generators and the Citadel draw as themselves (features.ts);
    // coves and mine chutes are drawn under the convoy.
    if (b.rig || b.generator || b.core || b.cove || b.chute) return;
    const open = hatchOpen(g, i);
    ctx.save();
    ctx.translate(b.x, b.y);
    // Pad, with a red rim: enemy ground.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 4, 30, 25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a524b';
    ctx.strokeStyle = C.base;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(30,26,22,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 17, 0, 0, Math.PI * 2);
    ctx.stroke();
    // The shaft, lit from below while the hatch is open.
    ctx.fillStyle = open > 0 ? `rgb(${Math.round(40 + 120 * open)},${Math.round(18 + 40 * open)},10)` : '#141110';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Two hatch doors sliding apart.
    const slide = 15 * open;
    ctx.fillStyle = '#7d756c';
    ctx.strokeStyle = '#2d2925';
    ctx.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 12, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.beginPath();
      ctx.rect(side < 0 ? -16 - slide : slide, -13, 16, 26);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  });
}

/** How open a base's hatch is, 0..1: opening over the 0.7 s before a launch
 *  it has queued, held while it fires, closing over 0.6 s after. */
function hatchOpen(g: Game, i: number): number {
  let open = 0;
  if (g.phase === 'wave')
    for (const l of g.queue) {
      if (l.base !== i || l.kind === 'strafer' || l.kind === 'bomber') continue;
      const ahead = l.at - g.waveT;
      if (ahead > 0.7) break;
      open = Math.max(open, 1 - ahead / 0.7);
    }
  const b = g.map.bases[i];
  for (const f of g.fx) {
    if (f.kind !== 'launch' || Math.abs(f.x - b.x) > 2 || Math.abs(f.y - b.y) > 2) continue;
    open = Math.max(open, 1 - f.age / f.life);
  }
  return Math.min(1, open);
}

/** The carrier's paint. Art round 1 (the player: "skins that allow the
 *  player to change the look of their carrier", for later): every colour of
 *  the flight deck comes from one of these, so a skin is a new entry here
 *  (and the sprite cache keys on its id). */
export interface CarrierSkin {
  id: string;
  deck: string;
  /** The landing area's wear, laid over the deck. */
  landing: string;
  edge: string;
  island: string;
  islandTop: string;
  /** White deck markings. */
  marks: string;
  /** Yellow safety lines. */
  lines: string;
  jets: string;
  /** Painted camouflage over the deck (concept round 2026-12-08's dazzle):
   *  polygons in the deck's own units (CARRIER_DECK), each [colour, x, y, ...]. */
  camo?: [string, ...number[]][];
  /** The missile cruiser's own colours (ui/cruiser.ts ShipPaint): its side
   *  plating, superstructure and upper decks, and gunhouses. The same skin
   *  paints both hulls (the player, choosing the cruiser: carrier looks
   *  carry over). */
  hull?: string;
  house?: string;
  houseTop?: string;
  gun?: string;
}
export const CARRIER_SKINS = {
  navy: {
    id: 'navy',
    deck: C.carrierDeck,
    landing: 'rgba(0,0,0,0.12)',
    edge: C.hullEdge,
    island: '#6c7681',
    islandTop: '#808a95',
    marks: 'rgba(255,255,255,0.62)',
    lines: 'rgba(240,200,70,0.75)',
    jets: '#8e979f',
    hull: '#4b545e',
    house: '#8e99a3',
    houseTop: '#a7b1bb',
    gun: '#9aa5b0',
  },
  // Concept round 2026-12-08 (the player: "are we still going to make
  // skins for the carrier so the player can customize?"): three examples.
  // The player picked Night Ops, unlocked by clearing chapter 1
  // (data/skins.ts, picked in the Armory's Paint tab). Desert and Dazzle are
  // kept here but not offered; the playtest build's ?skin=<id> shows any.
  night: {
    id: 'night',
    deck: '#2f3640',
    landing: 'rgba(0,0,0,0.2)',
    edge: '#4f5a66',
    island: '#3b434d',
    islandTop: '#48515c',
    marks: 'rgba(150,200,255,0.5)',
    lines: 'rgba(255,90,80,0.7)',
    jets: '#5b636c',
    hull: '#22272e',
    house: '#48515b',
    houseTop: '#59636e',
    gun: '#66707b',
  },
  desert: {
    id: 'desert',
    deck: '#8f8268',
    landing: 'rgba(60,40,20,0.16)',
    edge: '#b3a483',
    island: '#a8996f',
    islandTop: '#bcae86',
    marks: 'rgba(255,250,235,0.6)',
    lines: 'rgba(120,70,30,0.75)',
    jets: '#9c9a84',
    hull: '#6f6450',
    house: '#b4a57e',
    houseTop: '#c8bb96',
    gun: '#a69a78',
  },
  dazzle: {
    id: 'dazzle',
    deck: '#7b858f',
    landing: 'rgba(0,0,0,0.1)',
    edge: '#cfd6dc',
    island: '#e6eaee',
    islandTop: '#2a323b',
    marks: 'rgba(255,255,255,0.7)',
    lines: 'rgba(240,200,70,0.8)',
    jets: '#aab3bb',
    hull: '#3a434c',
    house: '#e3e8ec',
    houseTop: '#c9d0d6',
    gun: '#c3cad1',
    camo: [
      ['#2a323b', -86, -22, -60, -22, -84, 22, -86, 22],
      ['#2a323b', -48, -22, -30, -22, -52, 22, -70, 22],
      ['#d9dee3', -30, -22, -14, -22, -38, 22, -52, 22],
      ['#2a323b', 6, -22, 26, -22, 4, 22, -14, 22],
      ['#4d5964', 26, -22, 44, -22, 64, 22, 40, 22],
      ['#d9dee3', 60, -22, 72, -22, 96, 22, 84, 22],
      ['#2a323b', 76, -22, 96, -22, 96, 0],
    ],
  },
} satisfies Record<string, CarrierSkin>;
function skinById(id: string | null | undefined): CarrierSkin | undefined {
  return id ? (CARRIER_SKINS as Record<string, CarrierSkin>)[id] : undefined;
}
let CARRIER_SKIN: CarrierSkin = skinById(LOOKS.skin) ?? CARRIER_SKINS.navy;

/** Paint the carrier in this skin from now on (the save's pick, set as a
 *  run starts). The playtest build's ?skin= wins over it. */
export function setCarrierSkin(id: string): void {
  CARRIER_SKIN = skinById(LOOKS.skin) ?? skinById(id) ?? CARRIER_SKINS.navy;
}

/** The skin the carrier is painted in now. */
export function carrierSkinId(): string {
  return CARRIER_SKIN.id;
}

/** A skin on the player's ship (the cruiser: its hull and its guns at rest),
 *  bow right, filling a canvas (the Armory's Paint cards): `css` wide in CSS pixels at the screen's pixel ratio. */
export function carrierSkinPreview(id: string, css: number): HTMLCanvasElement {
  const S = skinById(id) ?? CARRIER_SKINS.navy;
  const L = CARRIER.halfLength;
  const B = CARRIER.halfBeam;
  const w = 2 * L + 20;
  const h = 2 * B + 10;
  const k = css / w;
  const dpr = Math.min(3, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
  const c = document.createElement('canvas');
  c.width = Math.round(css * dpr);
  c.height = Math.round(h * k * dpr);
  c.style.width = `${css}px`;
  c.style.height = `${Math.round(h * k)}px`;
  const x = c.getContext('2d');
  if (!x) return c;
  x.scale(k * dpr, k * dpr);
  x.translate(w / 2, h / 2);
  if (LOOKS.hull === 'carrier') paintCarrierDeck(x, S);
  else {
    paintCruiser(x, S);
    paintCruiserMountsAtRest(x, S);
  }
  return c;
}

/** The deck-edge lifts: x, y, width, height (the platforms in the outline). */
const CARRIER_LIFTS: readonly [number, number, number, number][] = [[26, 17, 10, 4], [10, 17, 10, 4], [-40, 17, 12, 4], [-74, -21, 12, 3.5]];
/** The angled landing deck's centreline, stern to its forward port corner
 *  (canted about 9 degrees to port), and its half width. */
const LANDING = { ax: -86, ay: 3, bx: 30, by: -16, half: 7 };
/** The island: its block on the starboard deck edge, a little aft of
 *  midships (x0, y0, x1, y1). */
const ISLAND = [-22, 9, 4, 16.8] as const;

function carrierOutline(c: CanvasPath): void {
  const sx = CARRIER.halfLength / 86;
  const sy = CARRIER.halfBeam / 22;
  const p = CARRIER_DECK.map((v, i) => v * (i % 2 ? sy : sx));
  poly(c, p);
}

/** A parked strike fighter from above (folded wings, twin tails). */
function parkedJet(c: CanvasRenderingContext2D, x: number, y: number, a: number, fill: string): void {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(1.2, 1.2);
  c.fillStyle = fill;
  c.beginPath();
  poly(c, [5, 0, 3, -0.9, 0.5, -1.1, -0.6, -3.2, -2, -3.2, -2, -1.1, -3, -1.1, -4.3, -2.4, -5, -2.4, -4.7, -0.5], true);
  c.fill();
  c.strokeStyle = 'rgba(20,24,28,0.7)';
  c.lineWidth = 0.4;
  c.stroke();
  c.fillStyle = '#26323c';
  c.fillRect(1.6, -0.45, 1.8, 0.9);
  c.restore();
}

/** A helicopter on its spot from above: the body, tail boom and rotor. */
function parkedHelo(c: CanvasRenderingContext2D, x: number, y: number, fill: string): void {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, 2.8, 1.3, 0, 0, Math.PI * 2);
  c.fill();
  c.fillRect(x - 7, y - 0.4, 5, 0.8);
  c.strokeStyle = 'rgba(20,24,28,0.6)';
  c.lineWidth = 0.6;
  c.beginPath();
  c.moveTo(x - 4, y - 4);
  c.lineTo(x + 4, y + 4);
  c.moveTo(x - 4, y + 4);
  c.lineTo(x + 4, y - 4);
  c.stroke();
}

function paintCarrierDeck(c: CanvasRenderingContext2D, S: CarrierSkin): void {
  const sx = CARRIER.halfLength / 86;
  const sy = CARRIER.halfBeam / 22;
  c.save();
  c.scale(sx, sy);
  c.lineJoin = 'miter';
  // The hull's shadow on the water, then the catwalks and gun sponsons round
  // the deck edge (a dark rim just outside it).
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.save();
  c.translate(1.5, 2.5);
  c.beginPath();
  poly(c, CARRIER_DECK);
  c.fill();
  c.restore();
  c.fillStyle = '#2b333b';
  for (const [x0, y0, w, h] of [[-84, 16.5, 7, 3], [-84, -16.5, 5, 3], [60, 9.6, 6, 2.6], [70, -12.4, 7, 2.6], [-12, 16, 8, 2.8]] as const) c.fillRect(x0, y0, w, h);
  c.strokeStyle = '#2b333b';
  c.lineWidth = 2.6;
  c.beginPath();
  poly(c, CARRIER_DECK);
  c.stroke();
  // The flight deck.
  c.fillStyle = S.deck;
  c.beginPath();
  poly(c, CARRIER_DECK);
  c.fill();
  c.save();
  c.clip();
  if (S.camo)
    for (const [col, ...pts] of S.camo) {
      c.fillStyle = col;
      c.beginPath();
      poly(c, pts);
      c.fill();
    }
  // The non-skid: plates a shade lighter or darker, then faint seams.
  for (let i = 0; i < 60; i++) {
    const px = -86 + Math.floor(rnd(i, 31) * 22) * 8;
    const py = -22 + Math.floor(rnd(i, 32) * 8) * 5.5;
    c.fillStyle = rnd(i, 33) < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    c.fillRect(px, py, 8, 5.5);
  }
  c.strokeStyle = 'rgba(0,0,0,0.08)';
  c.lineWidth = 0.5;
  c.beginPath();
  for (let px = -78; px < 92; px += 8) {
    c.moveTo(px, -22);
    c.lineTo(px, 22);
  }
  c.stroke();
  // The angled landing deck: worn darker, a tyre streak where the jets come
  // down, a white round-down at the stern, white edge lines with the
  // runway's bars, the dashed centreline and the arresting wires.
  const { ax, ay, bx, by, half } = LANDING;
  const len = Math.hypot(bx - ax, by - ay);
  const ux = (bx - ax) / len, uy = (by - ay) / len;
  const nx = -uy, ny = ux;
  const at = (t: number, s: number): [number, number] => [ax + (bx - ax) * t + nx * s, ay + (by - ay) * t + ny * s];
  c.fillStyle = S.landing;
  c.beginPath();
  poly(c, [...at(0, -half), ...at(1.05, -half), ...at(1.05, half), ...at(0, half)]);
  c.fill();
  c.save();
  c.translate(...at(0.33, 0));
  c.rotate(Math.atan2(uy, ux));
  c.fillStyle = 'rgba(0,0,0,0.1)';
  c.fillRect(-14, -1.6, 28, 3.2);
  c.restore();
  c.fillStyle = S.marks;
  c.fillRect(-86, -6, 1.6, 15);
  c.strokeStyle = S.marks;
  c.lineWidth = 0.8;
  c.beginPath();
  for (const s of [-1, 1]) {
    c.moveTo(...at(0, half * s));
    c.lineTo(...at(1.05, half * s));
  }
  c.stroke();
  c.lineWidth = 1.6;
  c.beginPath();
  for (let t = 0.08; t < 1; t += 0.13)
    for (const s of [-1, 1]) {
      c.moveTo(...at(t, half * s));
      c.lineTo(...at(t + 0.025, half * s));
    }
  c.stroke();
  c.strokeStyle = S.lines;
  c.lineWidth = 0.9;
  c.setLineDash([5, 4]);
  c.beginPath();
  c.moveTo(...at(0.02, 0));
  c.lineTo(...at(1, 0));
  c.stroke();
  c.setLineDash([]);
  c.strokeStyle = 'rgba(20,24,28,0.55)';
  c.lineWidth = 0.6;
  c.beginPath();
  for (const t of [0.13, 0.17, 0.21, 0.25]) {
    c.moveTo(...at(t, -half + 1));
    c.lineTo(...at(t, half - 1));
  }
  c.stroke();
  // The foul line: yellow, along the landing area's starboard side.
  c.strokeStyle = S.lines;
  c.lineWidth = 0.7;
  c.setLineDash([3, 2]);
  c.beginPath();
  c.moveTo(...at(0, half + 3));
  c.lineTo(...at(1.05, half + 3));
  c.stroke();
  c.setLineDash([]);
  // The catapults: two down the bow, two in the waist along the angled
  // deck, each with its blast deflector behind it.
  const cats: [number, number, number, number][] = [
    [50, -6, 89, -6],
    [44, 1, 90, 1],
    [-22, -11, 22, -18],
    [-36, -15.5, 8, -20.5],
  ];
  c.lineCap = 'round';
  for (const [x0, y0, x1, y1] of cats) {
    c.strokeStyle = 'rgba(20,24,28,0.6)';
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.32)';
    c.lineWidth = 0.4;
    c.stroke();
    const a = Math.atan2(y1 - y0, x1 - x0);
    c.save();
    c.translate(x0 - Math.cos(a) * 3, y0 - Math.sin(a) * 3);
    c.rotate(a);
    c.fillStyle = '#3d454e';
    c.fillRect(-1, -3, 2, 6);
    c.restore();
  }
  c.lineCap = 'butt';
  // The bow's white edge line, and the hull number on the stern, read from
  // astern by a pilot coming in to land.
  c.strokeStyle = S.marks;
  c.lineWidth = 0.6;
  c.beginPath();
  c.moveTo(40, -10.5);
  c.lineTo(87, -9.3);
  c.lineTo(90, -7.6);
  c.lineTo(90, 4.6);
  c.lineTo(87.6, 6.8);
  c.lineTo(58, 8.8);
  c.stroke();
  c.save();
  c.translate(-77, 2);
  c.rotate(Math.PI / 2);
  c.fillStyle = S.marks;
  c.font = 'bold 7px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('88', 0, 0);
  c.restore();
  c.restore();
  // The lifts: platforms at the deck edge, their seams.
  c.strokeStyle = 'rgba(20,24,28,0.55)';
  c.lineWidth = 0.6;
  for (const [x0, y0, w, h] of CARRIER_LIFTS) c.strokeRect(x0 + 0.5, y0 < 0 ? y0 + 0.5 : y0 - 2.5, w - 1, h + 2);
  // Parked aircraft: a row up the bow's starboard side, more forward of the
  // island and aft of it, a helicopter forward to port.
  for (const [jx, jy] of [[60, 6.5], [68, 6], [76, 5.2], [84, 4.2]] as const) parkedJet(c, jx, jy, -2.3, S.jets);
  for (const [jx, jy] of [[12, 12.5], [20, 12.2], [30, 11.8]] as const) parkedJet(c, jx, jy, -2.4, S.jets);
  for (const [jx, jy] of [[-48, 13.2], [-56, 13.2], [-64, 13.4], [-72, 13.4]] as const) parkedJet(c, jx, jy, -2.5, S.jets);
  parkedHelo(c, 44, -7, S.jets);
  // The island to starboard: its shadow cast forward across the deck, the
  // block (its aft end chamfered), the bridge windows facing the deck, the
  // mast and the radar domes.
  const [i0, j0, i1, j1] = ISLAND;
  c.save();
  c.beginPath();
  poly(c, CARRIER_DECK);
  c.clip();
  c.fillStyle = 'rgba(0,0,0,0.3)';
  c.beginPath();
  poly(c, [i0 + 2, j0, i0 + 6, j0 - 3.5, i1 + 5, j0 - 3.5, i1 + 5, j1 - 4, i1, j1, i0 + 2, j1]);
  c.fill();
  c.restore();
  c.fillStyle = S.island;
  c.beginPath();
  poly(c, [i0 + 2.5, j0, i1, j0, i1, j1, i0, j1, i0, j0 + 2.5]);
  c.fill();
  c.strokeStyle = 'rgba(20,24,28,0.75)';
  c.lineWidth = 0.6;
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.3)';
  c.lineWidth = 0.5;
  c.beginPath();
  c.moveTo(i0 + 0.4, j1 - 0.4);
  c.lineTo(i0 + 0.4, j0 + 2.6);
  c.lineTo(i0 + 2.6, j0 + 0.4);
  c.lineTo(i1 - 0.4, j0 + 0.4);
  c.stroke();
  c.fillStyle = S.islandTop;
  c.fillRect(i0 + 3, j0 + 1.5, 9, 3.5);
  c.fillRect(i1 - 7, j0 + 1.5, 5, 4);
  c.fillStyle = '#1b2530';
  c.fillRect(i0 + 2.5, j0 + 0.2, i1 - i0 - 3, 0.9);
  c.fillRect(i0 + 14, j0 + 2, 3, 3.5);
  c.strokeStyle = '#1b2530';
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(i0 + 12, j0 + 3.75);
  c.lineTo(i0 + 19, j0 + 3.75);
  c.stroke();
  c.fillStyle = '#d8dde2';
  for (const [rx, ry, r] of [[i1 - 3.5, j0 + 3.4, 1.6], [i0 + 6, j0 + 3.2, 1.2]] as const) {
    c.beginPath();
    c.arc(rx, ry, r, 0, Math.PI * 2);
    c.fill();
  }
  // The deck edge.
  c.strokeStyle = S.edge;
  c.lineWidth = 1.2;
  c.beginPath();
  poly(c, CARRIER_DECK);
  c.stroke();
  c.restore();
}

/** The player's ship: the missile cruiser (since 2026-12-11), or with the
 *  playtest build's ?hull=carrier the carrier it replaced (kept for a later
 *  "armed carrier" look: data/skins.ts PLAYER_HULLS). */
function drawPlayerShip(ctx: CanvasRenderingContext2D, g: Game, ripples: readonly Ripple[]): void {
  if (LOOKS.hull === 'carrier') drawCarrier(ctx, g, null);
  else drawCarrier(ctx, g, aimOf(g, ripples));
}

/** Where the cruiser's guns look this frame: a finger held on the water (a
 *  gesture weapon's press), else a tap made this frame (the newest ripple,
 *  the bot's too in Watch mode). Null: nothing new (they keep their aim a
 *  while, then turn back to rest: ui/cruiser.ts). */
function aimOf(g: Game, ripples: readonly Ripple[]): AimPoint {
  if (g.finger && g.press) return { x: g.press.x, y: g.press.y };
  let best: Ripple | null = null;
  for (const r of ripples) if (!r.impact && r.age < 0.2 && (!best || r.age < best.age)) best = r;
  return best ? { x: best.x, y: best.y } : NO_AIM;
}
const NO_AIM: AimPoint = { x: NaN, y: NaN };

/** The cruiser's hull as drawCarrier draws it (tools/v3/scale/lineup.ts). */
export function paintCruiserForLineup(c: CanvasRenderingContext2D): void {
  c.save();
  c.scale(CARRIER.halfLength / 86, CARRIER.halfBeam / 22);
  paintCruiser(c, CARRIER_SKIN);
  c.restore();
}

/** The player's ship, its glow, damage, smoke and fire, its hull bar and
 *  rack. `aim` null: the carrier's deck (the old look); else the cruiser,
 *  its guns turned toward `aim` (NaN: no new aim this frame). */
function drawCarrier(ctx: CanvasRenderingContext2D, g: Game, aim: AimPoint | null): void {
  const cruiser = !!aim;
  const OUTLINE = cruiser ? CRUISER_HULL : CARRIER_DECK;
  const { x, y } = g.map.carrier;
  const L = CARRIER.halfLength;
  const B = CARRIER.halfBeam;
  ctx.save();
  ctx.translate(x, y);
  // Overdrive: the whole ship glows and pulses, ringed by a timer that
  // drains as it runs out (round 3: "some type of hue or glow on the
  // carrier when that is active").
  const od = g.overdriveT > 0 ? Math.min(1, g.overdriveT / (PICKUPS.overdriveTime * g.stats.powerTime)) : 0;
  if (od > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(g.t * 10);
    const halo = ctx.createRadialGradient(0, 0, B, 0, 0, L + 48);
    halo.addColorStop(0, `rgba(56,189,248,${0.55 + 0.25 * pulse})`);
    halo.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(0, 0, L + 48, B + 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125,211,252,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, L + 30, B + 24, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * od);
    ctx.stroke();
  }
  // The wash along the hull and the wake churned up off the stern.
  ctx.save();
  ctx.scale(L / 86, B / 22);
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  poly(ctx, OUTLINE);
  ctx.stroke();
  const wake = ctx.createLinearGradient(-86, 0, -128, 0);
  wake.addColorStop(0, 'rgba(255,255,255,0.12)');
  wake.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = wake;
  ctx.beginPath();
  poly(ctx, [-85, -8, -128, -13, -128, 15, -85, 10]);
  ctx.fill();
  ctx.strokeStyle = wake;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(-86, 1 + s * 4);
    ctx.lineTo(-124, 1 + s * (7 + Math.sin(g.t * 2 + s) * 1.2));
  }
  ctx.stroke();
  ctx.restore();
  // Art round 1 (the player: "I would like this to resemble a US modern
  // aircraft carrier"): the flight deck from the sprite cache (carrierDeck),
  // in the skin's colours.
  // The missile cruiser (2026-12-11, the player's pick c10-ship): its hull
  // and everything on it that doesn't move from the sprite cache, in the
  // skin's colours; its guns and missile cells drawn live (ui/cruiser.ts).
  const ksx = L / 86;
  const ksy = B / 22;
  if (cruiser) {
    stamp(ctx, `cruiser:${CARRIER_SKIN.id}`, 2 * L + 20, 2 * B + 6, L + 6, B + 3, (c) => {
      c.scale(ksx, ksy);
      paintCruiser(c, CARRIER_SKIN);
    });
    ctx.save();
    ctx.scale(ksx, ksy);
    drawCruiserMounts(ctx, g, CARRIER_SKIN, x, y, Number.isNaN(aim.x) ? null : aim);
    ctx.restore();
  } else stamp(ctx, `carrier:${CARRIER_SKIN.id}`, 2 * L + 20, 2 * B + 6, L + 6, B + 3, (c) => paintCarrierDeck(c, CARRIER_SKIN));
  // Art round 3 (the player: "add more detail for the carrier to actually
  // look damaged too"): the hits show on the deck as the hull drops, one
  // more for each fifth of it gone (art3.ts paintCarrierDamage: soot, holes
  // with the plating curled back and embers in them, a lifted deck plate),
  // dark soot and light metal so they read on either paint; smoke rises off
  // every hit, and from under half its hull the worst ones burn.
  const hurt = 1 - g.carrierHp / g.stats.carrierHp;
  const hits = carrierHits(g.carrierHp, g.stats.carrierHp, CARRIER_HITS.length);
  if (hits) {
    stamp(ctx, `${cruiser ? 'cruiserdmg' : 'carrierdmg'}:${hits}`, 2 * L + 20, 2 * B + 6, L + 6, B + 3, (c) => {
      c.scale(ksx, ksy);
      paintCarrierDamage(c, hits, (p) => poly(p, OUTLINE));
    });
  }
  if (od > 0) {
    ctx.beginPath();
    if (cruiser) {
      ctx.save();
      ctx.scale(ksx, ksy);
      cruiserOutline(ctx);
      ctx.restore();
    } else carrierOutline(ctx);
    ctx.fillStyle = `rgba(56,189,248,${0.18 + 0.12 * Math.sin(g.t * 10)})`;
    ctx.fill();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
  CARRIER_HITS.slice(0, hits).forEach((h, i) => {
    const hx = x + h.x * ksx;
    const hy = y + h.y * ksy;
    const fire = hurt >= 0.5 && i < hits - 1;
    for (let k = 0; k < 4; k++) {
      const p = (g.t * 0.7 + k / 4 + i * 0.37) % 1;
      const r = 4 + p * (fire ? 16 : 12);
      ctx.fillStyle = fire ? `rgba(38,34,34,${(0.62 * (1 - p)).toFixed(3)})` : `rgba(140,140,140,${(0.42 * (1 - p)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(hx - p * 40 + Math.sin(p * 5 + i) * 3, hy - p * 30, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (fire) flame(ctx, hx, hy + 1, 3.6, 0.5 + 0.5 * Math.sin(g.t * 15 + i * 1.9));
  });

  // HP bar and ammo rack, right where the player looks when firing.
  const hpFrac = g.carrierHp / g.stats.carrierHp;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x - 60, y + B + 8, 120, 6);
  ctx.fillStyle = hpFrac > 0.5 ? '#5ee08a' : hpFrac > 0.25 ? '#f5c542' : C.danger;
  ctx.fillRect(x - 60, y + B + 8, 120 * hpFrac, 6);
  drawRack(ctx, x, y - B - 8, g.stats.rack, g.ammo, g.reloadT / g.stats.reload, g.overdriveT > 0);
}

/** The Escort Frigate: a slim grey warship with a launcher aft and its own
 *  rack above it, a bow wave while it is under way. */
function drawRack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rack: number,
  ammo: number,
  loading: number,
  overdrive: boolean,
): void {
  const w = 9;
  const gap = 4;
  const total = rack * w + (rack - 1) * gap;
  for (let i = 0; i < rack; i++) {
    const rx = x - total / 2 + i * (w + gap);
    const full = i < ammo;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(rx, y - 14, w, 14);
    ctx.fillStyle = overdrive ? '#38bdf8' : full ? C.interceptor : 'rgba(127,233,255,0.35)';
    const h = full ? 14 : i === ammo ? 14 * loading : 0;
    ctx.fillRect(rx, y - h, w, h);
  }
}

export { shipHull };

/** Art round 1 (the player: "needs just a little more detail and variety
 *  between ships"): each freighter takes one of SHIP_LOOKS looks from its id:
 *  its hull paint, its line's funnel colours, five or six bays of containers
 *  stacked two across (now and then a slot empty), deck cranes on some, and
 *  on all a forecastle with its windlass and a white house aft with the
 *  bridge wings, its windows and the funnel. */
const HULL_PAINT = ['#2d3640', '#3a2c2a', '#233638', '#2c2f44', '#36383a'];
const FUNNELS: [string, string][] = [
  ['#c2523d', '#f4f1e8'],
  ['#3f7cac', '#f4f1e8'],
  ['#d39b3a', '#1f2a33'],
  ['#5b9a5b', '#f4f1e8'],
  ['#f4f1e8', '#3f7cac'],
];
const lookRand = (v: number, k: number) => {
  const r = Math.sin(v * 91.7 + k * 47.3 + 3.1) * 43758.5453;
  return r - Math.floor(r);
};

export function paintFreighter(c: CanvasRenderingContext2D, v: number, armored: boolean, supply = false): void {
  const { L, B } = shipHull(false);
  c.lineJoin = 'round';
  // The hull: a square stern, a raked bow.
  const hull = (p: CanvasPath) => {
    p.moveTo(-L, -B + 1.5);
    p.quadraticCurveTo(-L, -B, -L + 1.5, -B);
    p.lineTo(L - 12, -B);
    p.quadraticCurveTo(L - 3, -B + 1, L, 0);
    p.quadraticCurveTo(L - 3, B - 1, L - 12, B);
    p.lineTo(-L + 1.5, B);
    p.quadraticCurveTo(-L, B, -L, B - 1.5);
    p.closePath();
  };
  c.fillStyle = supply ? '#26333d' : HULL_PAINT[v % HULL_PAINT.length];
  c.beginPath();
  hull(c);
  c.fill();
  c.save();
  c.clip();
  // The far side in shade; a deck walk inside the rail.
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.fillRect(-L, 0, 2 * L, B);
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,0.12)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(-L + 2, -B + 1.6);
  c.lineTo(L - 13, -B + 1.6);
  c.quadraticCurveTo(L - 5, -B + 2.4, L - 2.5, 0);
  c.stroke();
  // Armored Hulls: a heavy steel-blue edge.
  c.strokeStyle = armored ? '#a3b8cc' : C.hullEdge;
  c.lineWidth = armored ? 3 : 1.5;
  c.beginPath();
  hull(c);
  c.stroke();
  // The forecastle: a raised deck, the windlass, the foremast.
  c.fillStyle = 'rgba(255,255,255,0.08)';
  c.beginPath();
  c.moveTo(L - 12, -B + 2);
  c.quadraticCurveTo(L - 4.5, -B + 2.5, L - 2.5, 0);
  c.quadraticCurveTo(L - 4.5, B - 2.5, L - 12, B - 2);
  c.closePath();
  c.fill();
  c.fillStyle = '#9aa3ab';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.arc(L - 7, s * 3.2, 1.1, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#e8e4da';
  c.fillRect(L - 11.5, -0.7, 1.4, 1.4);
  // A breakwater across the deck behind the forecastle.
  c.strokeStyle = 'rgba(232,228,218,0.55)';
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(L - 13.5, -B + 1.8);
  c.quadraticCurveTo(L - 10.5, 0, L - 13.5, B - 1.8);
  c.stroke();
  if (supply) {
    supplyDeck(c, L, B);
    return;
  }
  // The containers: five or six bays, four rows of boxes across each, laid
  // fore and aft. A line's ships carry mostly its own colour (how much
  // varies), the rest mixed; now and then a row is empty, its hatch cover
  // showing; some ships sail half loaded, the forward bays bare.
  const bays = lookRand(v, 1) < 0.5 ? 5 : 6;
  const x0 = -L + 11;
  const x1 = L - 14;
  const bw = (x1 - x0) / bays;
  const cranes = lookRand(v, 2) < 0.4;
  const own = Math.floor(lookRand(v, 4) * CONTAINER_TINTS.length);
  const loyal = 0.25 + 0.6 * lookRand(v, 5);
  const light = lookRand(v, 6) < 0.25 ? 2 : 0;
  const rows = 4;
  const rh = (2 * B - 4.4) / rows;
  for (let i = 0; i < bays; i++) {
    const bx = x0 + i * bw + 0.5;
    const w = bw - 1;
    const bare = i >= bays - light;
    for (let j = 0; j < rows; j++) {
      const by = -B + 2.2 + j * rh;
      const r = lookRand(v, 10 + i * rows + j);
      if (bare || r < 0.07) {
        c.fillStyle = '#48515a';
        c.fillRect(bx, by + 0.15, w, rh - 0.3);
        c.strokeStyle = 'rgba(0,0,0,0.3)';
        c.lineWidth = 0.4;
        c.beginPath();
        c.moveTo(bx + w / 2, by + 0.3);
        c.lineTo(bx + w / 2, by + rh - 0.3);
        c.stroke();
        continue;
      }
      const tint = r < loyal ? own : Math.floor(lookRand(v, 50 + i * rows + j) * CONTAINER_TINTS.length);
      c.fillStyle = CONTAINER_TINTS[tint];
      c.fillRect(bx, by + 0.15, w, rh - 0.3);
      // The light along the top of each box, its doors' end darker.
      c.fillStyle = 'rgba(255,255,255,0.2)';
      c.fillRect(bx, by + 0.15, w, 0.6);
      c.fillStyle = 'rgba(0,0,0,0.22)';
      c.fillRect(bx, by + 0.15, 0.8, rh - 0.3);
    }
    // The far side of the stack in shade.
    c.fillStyle = 'rgba(0,0,0,0.12)';
    c.fillRect(bx, 0, w, B - 2.2);
  }
  if (cranes) {
    // Two deck cranes between the bays, their jibs swung fore and aft.
    for (const i of [1, bays - 2]) {
      const cx = x0 + (i + 1) * bw;
      c.strokeStyle = '#d6b23a';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(cx, B - 1.8);
      c.lineTo(cx + (i === 1 ? -bw * 1.3 : bw * 1.3), -B + 3);
      c.stroke();
      c.fillStyle = '#e3c04a';
      c.fillRect(cx - 1.5, B - 3.4, 3, 3);
      c.strokeStyle = '#1b1b1b';
      c.lineWidth = 0.5;
      c.strokeRect(cx - 1.5, B - 3.4, 3, 3);
    }
  }
  // The house aft: the bridge wings out to the rail, the windows along its
  // front, the funnel in the line's colours.
  c.fillStyle = '#e8e4da';
  c.fillRect(-L + 2, -B + 2, 7, 2 * B - 4);
  c.fillStyle = '#d4d0c4';
  c.fillRect(-L + 7, -B + 0.6, 2.4, 2 * B - 1.2);
  c.fillStyle = 'rgba(0,0,0,0.12)';
  c.fillRect(-L + 2, 0, 7.4, B - 0.6);
  c.fillStyle = '#26323c';
  c.fillRect(-L + 9, -B + 1.5, 0.9, 2 * B - 3);
  const [band, top] = FUNNELS[Math.floor(lookRand(v, 3) * FUNNELS.length)];
  c.fillStyle = band;
  c.beginPath();
  c.roundRect(-L + 3, -2.2, 3.4, 4.4, 1.2);
  c.fill();
  c.fillStyle = top;
  c.fillRect(-L + 4, -1.2, 1.4, 2.4);
  c.fillStyle = '#1b1b1b';
  c.fillRect(-L + 3, -0.5, 1, 1);
}

/** Art round 2 (the player on the Supply Tanker: "just upgrade the look of
 *  this cargo ship with the new update"): the round-1 freighter's hull,
 *  forecastle and house, fitted out as a supply ship: a gold band along the
 *  rail (nothing else on the water is gold), product tanks and their pipes
 *  forward, the gold-rimmed hold amidships where the crate rides, a crane
 *  either side of it, and the house aft with a gold funnel. */
function supplyDeck(c: CanvasRenderingContext2D, L: number, B: number): void {
  // The gold band inside the rail.
  c.strokeStyle = 'rgba(245,197,66,0.8)';
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(-L + 9.5, -B + 1.4);
  c.lineTo(L - 13, -B + 1.4);
  c.moveTo(-L + 9.5, B - 1.4);
  c.lineTo(L - 13, B - 1.4);
  c.stroke();
  // Forward: product tanks under round domes, their pipes and valves.
  for (const tx of [L - 16.5, 11]) {
    c.fillStyle = '#5b6670';
    c.beginPath();
    c.arc(tx, 0, 4.6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#8b97a2';
    c.beginPath();
    c.arc(tx - 0.8, -0.8, 3.2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.beginPath();
    c.arc(tx - 1.6, -1.6, 1.1, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = '#d8c7a0';
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(4, -6.4);
  c.lineTo(L - 14, -6.4);
  c.moveTo(4, 6.4);
  c.lineTo(L - 14, 6.4);
  c.stroke();
  c.fillStyle = '#2f6f4f';
  for (const s of [-1, 1]) c.fillRect(L - 13.4, s * 6.4 - 0.8, 1.6, 1.6);
  // Amidships: the hold, rimmed in gold, where the crate rides.
  c.fillStyle = '#3c4650';
  c.fillRect(-15, -B + 2.4, 22, 2 * B - 4.8);
  c.strokeStyle = '#c89b2c';
  c.lineWidth = 0.9;
  c.strokeRect(-15, -B + 2.4, 22, 2 * B - 4.8);
  c.strokeStyle = 'rgba(0,0,0,0.3)';
  c.lineWidth = 0.4;
  c.beginPath();
  for (const hx of [-9.5, -4, 1.5]) {
    c.moveTo(hx, -B + 2.6);
    c.lineTo(hx, B - 2.6);
  }
  c.stroke();
  // Two deck cranes, either side of the hold, jibs swung over it.
  for (const [cx, cy, jx, jy] of [
    [-19, B - 3, -9, -B + 3.4],
    [-19, -B + 3, -26, -2],
  ]) {
    c.strokeStyle = '#d6b23a';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(jx, jy);
    c.stroke();
    c.fillStyle = '#e3c04a';
    c.fillRect(cx - 1.5, cy - 1.5, 3, 3);
    c.strokeStyle = '#1b1b1b';
    c.lineWidth = 0.5;
    c.strokeRect(cx - 1.5, cy - 1.5, 3, 3);
  }
  // The house aft, as every freighter's, its funnel in gold.
  c.fillStyle = '#e8e4da';
  c.fillRect(-L + 2, -B + 2, 7, 2 * B - 4);
  c.fillStyle = '#d4d0c4';
  c.fillRect(-L + 7, -B + 0.6, 2.4, 2 * B - 1.2);
  c.fillStyle = 'rgba(0,0,0,0.12)';
  c.fillRect(-L + 2, 0, 7.4, B - 0.6);
  c.fillStyle = '#26323c';
  c.fillRect(-L + 9, -B + 1.5, 0.9, 2 * B - 3);
  c.fillStyle = STASH_GOLD;
  c.beginPath();
  c.roundRect(-L + 3, -2.2, 3.4, 4.4, 1.2);
  c.fill();
  c.fillStyle = '#1f2a33';
  c.fillRect(-L + 4, -1.2, 1.4, 2.4);
}

function drawShip(ctx: CanvasRenderingContext2D, x: number, y: number, hp: number, id: number, t: number, maxHp: number = SHIP.hp, armored = false, heading = 0, vip = false, stash = false): void {
  // The supertanker: twice the length, a plain red deck.
  const { L, B } = shipHull(vip);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(-L - 26, 0);
  ctx.lineTo(-L, -B);
  ctx.lineTo(-L, B);
  ctx.closePath();
  ctx.fill();
  if (!vip) {
    // Art round 1: the freighter's detail, from the sprite cache (one look
    // per id mod SHIP_LOOKS).
    // Art round 2: a Supply Tanker (it carries a stored drop) has a look of
    // its own: supplyShip in paintFreighter.
    const v = id % SHIP_LOOKS;
    stamp(ctx, `ship:${stash ? 's' : v}:${armored ? 1 : 0}`, 2 * L + 8, 2 * B + 8, L + 4, B + 4, (c) => paintFreighter(c, v, armored, stash));
  } else {
    // Art round 2 (the player: "make it look more like a modern oil tanker"):
    // a crude carrier from the sprite cache (hulls.ts): the red cargo deck
    // with its tanks and hatches, the pipelines and the catwalk to the
    // forecastle, the midship manifold with its hose cranes, the house aft.
    const tb = TANKER_BOX;
    stamp(ctx, `tanker:${armored ? 1 : 0}`, tb.w, tb.h, tb.ox, tb.oy, (c) =>
      paintSupertanker(c, C.hull, armored ? '#a3b8cc' : C.hullEdge, armored ? 3 : 1.5),
    );
  }
  // Art round 3 (the player: "show more physical damage to the cargo
  // ship"): its hits on the hull, worse as it loses hit points (art3.ts
  // paintShipDamage, from the sprite cache): soot, burnt and toppled
  // containers, holes with the plating curled back, a breach in the side;
  // on its last hit point it burns at every hole and lists, the sea
  // lapping along its low side.
  const stage = shipStage(hp, maxHp);
  const spots = stage ? shipHitSpots(L, B, id % SHIP_LOOKS) : [];
  if (stage) {
    const seed = id % SHIP_LOOKS;
    stamp(ctx, `shipdmg:${vip ? 1 : 0}:${seed}:${stage}`, 2 * L + 8, 2 * B + 8, L + 4, B + 4, (c) => paintShipDamage(c, L, B, stage, seed));
    if (stage >= 3) {
      const lap = 0.5 + 0.5 * Math.sin(t * 3 + id);
      ctx.strokeStyle = `rgba(230,244,252,${(0.35 + 0.25 * lap).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-L + 2, B + 1.2);
      ctx.quadraticCurveTo(0, B + 2.6 + lap, L - 10, B + 1.2);
      ctx.stroke();
    }
  }
  ctx.restore();
  if (vip) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 40, y - 34, 80, 8);
    ctx.fillStyle = hp > maxHp / 2 ? '#5ee08a' : hp > 2 ? '#f5c542' : '#ff4d3d';
    ctx.fillRect(x - 40, y - 34, (80 * Math.max(0, hp)) / maxHp, 8);
    // No "TANKER" word over it (player: keep the water clean); its size and
    // health bar mark it, and the map's first-wave hint names it.
  }
  if (stage) {
    // Smoke off each hit, drifting downwind (up and to the left): grey while
    // it is only hurt, thick and black over orange fire on its last hit.
    const ch = Math.cos(heading);
    const sh = Math.sin(heading);
    const n = stage >= 3 ? 4 : 3;
    spots.slice(0, stage).forEach((s, i) => {
      const ox = x + s.x * ch - s.y * sh;
      const oy = y + s.x * sh + s.y * ch;
      for (let k = 0; k < n; k++) {
        const p = (t * (stage >= 3 ? 1.1 : 0.9) + k / n + i * 0.29) % 1;
        const r = (3 + p * (stage >= 3 ? 11 : 8)) * (vip ? 1.4 : 1);
        ctx.fillStyle =
          stage >= 3
            ? p < 0.18
              ? `rgba(255,130,50,${(0.7 * (1 - p / 0.18)).toFixed(3)})`
              : `rgba(34,30,30,${(0.7 * (1 - p)).toFixed(3)})`
            : stage === 2
              ? `rgba(70,66,64,${(0.6 * (1 - p)).toFixed(3)})`
              : `rgba(150,150,150,${(0.45 * (1 - p)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ox - p * 30 + Math.sin(p * 6 + i) * 2, oy - p * 19, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Fire in the holes: at the worst one once it is badly hurt, at every
      // one on its last hit point.
      if (stage >= 3 || (stage === 2 && i === 0)) {
        const f = 0.5 + 0.5 * Math.sin(t * 17 + i * 2.3 + id);
        flame(ctx, ox, oy + 1, (stage >= 3 ? 3.4 : 2.4) * (vip ? 1.5 : 1), f);
      }
    });
  }
}

/** Art round 3 (the player's cargo-ship-sinking mark): what each ship looked
 *  like the last frame it was drawn, so its sinking ('sink' fx, put where it
 *  was by the sim) can show that ship going down. Render-only, kept here. */
interface SeenShip {
  x: number;
  y: number;
  heading: number;
  id: number;
  vip: boolean;
  stash: boolean;
  t: number;
}
const seenShips = new Map<number, SeenShip>();
const sinkOf = new WeakMap<Fx, SeenShip>();
function seeShip(g: Game, s: Ship): void {
  seenShips.set(s.id, { x: s.x, y: s.y, heading: s.heading, id: s.id, vip: !!s.vip, stash: !!s.stash, t: g.t });
  if (seenShips.size > 64) {
    for (const [k, v] of seenShips) if (g.t - v.t > 2 || v.t > g.t) seenShips.delete(k);
  }
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (u: number, a: number, b: number) => {
  const v = clamp01((u - a) / (b - a));
  return v * v * (3 - 2 * v);
};
const SINK_SEA = '10,34,52';
const CRATE_COLS = ['#c2523d', '#3f7cac', '#d39b3a', '#5b9a5b', '#8a5a9e', '#d0d4d8'];

/** A cargo ship going down (about 2.2 s): a blast on deck, fire at its hits
 *  and black smoke; it lists onto its side and settles by the stern, the
 *  sea closing over it from aft to the bow (which tips up and shortens), a
 *  ring of foam; containers spill and float off, an oil slick spreads with
 *  its sheen, and bubbles boil up where it went. */
function drawShipSink(ctx: CanvasRenderingContext2D, g: Game, f: Fx): void {
  let ship = sinkOf.get(f);
  if (!ship) {
    let best: SeenShip | undefined;
    let bestD = 12;
    for (const s of seenShips.values()) {
      const d = Math.hypot(s.x - f.x, s.y - f.y);
      if (d < bestD && g.t - s.t < 1 && s.t <= g.t) {
        bestD = d;
        best = s;
      }
    }
    ship = best ?? { x: f.x, y: f.y, heading: 0, id: Math.floor(Math.abs(f.x * 7 + f.y * 13)), vip: false, stash: false, t: g.t };
    sinkOf.set(f, ship);
  }
  const u = f.age / f.life;
  const { L, B } = shipHull(ship.vip);
  const v = ship.id % SHIP_LOOKS;
  const list = smooth(u, 0.05, 0.45);
  const settle = smooth(u, 0.22, 0.92);
  const gone = 1 - smooth(u, 0.86, 1);
  const fire = smooth(u, 0, 0.06) * (1 - smooth(u, 0.45, 0.75));
  const k = ship.vip ? 1.6 : 1;

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(ship.heading);

  // The oil slick spreading round it: dark in the middle, soft at its edge,
  // a few rainbow streaks of sheen on it.
  const slick = smooth(u, 0.12, 0.6) * (1 - smooth(u, 0.9, 1));
  if (slick > 0) {
    const sx = L * (0.8 + 0.5 * u);
    const sy = B * (1.4 + 1.6 * u);
    ctx.save();
    ctx.translate(-L * 0.15, B * 0.3);
    ctx.scale(1, sy / sx);
    const oil = ctx.createRadialGradient(0, 0, 0, 0, 0, sx);
    oil.addColorStop(0, `rgba(6,6,8,${(0.62 * slick).toFixed(3)})`);
    oil.addColorStop(0.7, `rgba(8,8,10,${(0.45 * slick).toFixed(3)})`);
    oil.addColorStop(1, 'rgba(8,8,10,0)');
    ctx.fillStyle = oil;
    ctx.beginPath();
    ctx.arc(0, 0, sx, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a0 = rnd(i, 14) * Math.PI * 2;
      ctx.strokeStyle = i % 2 ? `rgba(120,190,200,${(0.4 * slick).toFixed(3)})` : `rgba(200,140,210,${(0.36 * slick).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, sx * (0.45 + 0.4 * rnd(i, 15)), a0, a0 + 0.5 + 0.6 * rnd(i, 16));
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    ctx.restore();
  }

  // The hull: listing onto its side (it narrows and slides to the low
  // side), the bow tipping up as the stern goes (it shortens), darker as
  // it goes under.
  if (gone > 0) {
    ctx.save();
    ctx.globalAlpha = gone;
    ctx.translate(L * 0.12 * settle, B * 0.35 * list);
    ctx.scale(1 - 0.18 * settle, 1 - 0.38 * list);
    ctx.transform(1, 0.05 * list, 0, 1, 0, 0);
    const hb = { w: 2 * L + 8, h: 2 * B + 8, ox: L + 4, oy: B + 4 };
    if (ship.vip) {
      const tb = TANKER_BOX;
      stamp(ctx, 'tanker:0', tb.w, tb.h, tb.ox, tb.oy, (c) => paintSupertanker(c, C.hull, C.hullEdge, 1.5));
    } else {
      stamp(ctx, `ship:${ship.stash ? 's' : v}:0`, hb.w, hb.h, hb.ox, hb.oy, (c) => paintFreighter(c, v, false, ship.stash));
    }
    stamp(ctx, `shipdmg:${ship.vip ? 1 : 0}:${v}:3`, hb.w, hb.h, hb.ox, hb.oy, (c) => paintShipDamage(c, L, B, 3, v));
    // Its bottom showing on the high side as it rolls: the red antifouling.
    if (list > 0.05) {
      ctx.fillStyle = `rgba(150,48,36,${(0.85 * list).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(-L, -B);
      ctx.lineTo(L - 12, -B);
      ctx.quadraticCurveTo(L - 4, -B + 1, L - 1, -B + 4 * list);
      ctx.lineTo(-L, -B + 4 * list);
      ctx.closePath();
      ctx.fill();
    }
    // The sea closing over it, from the stern to the bow, foam on its edge.
    if (settle > 0) {
      const front = -L - 6 + (2 * L + 14) * settle;
      const w = ctx.createLinearGradient(front, 0, front - 26, 0);
      w.addColorStop(0, `rgba(${SINK_SEA},0)`);
      w.addColorStop(1, `rgba(${SINK_SEA},0.97)`);
      ctx.fillStyle = w;
      ctx.fillRect(-L - 8, -B - 6, 2 * L + 16, 2 * B + 12);
      ctx.strokeStyle = `rgba(235,248,255,${(0.75 * (1 - settle * 0.6)).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(front - 2, -B - 2);
      ctx.bezierCurveTo(front + 3, -B * 0.4, front - 3, B * 0.4, front - 2, B + 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Containers spilling off the low side and drifting away, rocking.
  const spill = smooth(u, 0.18, 0.5);
  if (spill > 0) {
    const fade = 1 - smooth(u, 0.85, 1);
    for (let i = 0; i < (ship.vip ? 5 : 7); i++) {
      const drift = spill * (8 + 22 * rnd(i, 1)) + u * 6;
      const cx = (rnd(i, 2) - 0.5) * L * 1.5 - u * 6;
      const cy = B * 0.6 + drift * (0.6 + 0.4 * rnd(i, 3)) * (i % 3 === 0 ? -1.6 : 1);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rnd(i, 4) * 3 + Math.sin(g.t * 2 + i) * 0.12);
      ctx.globalAlpha = fade * (0.85 - 0.3 * settle * rnd(i, 5));
      ctx.fillStyle = ship.vip ? '#6b625a' : CRATE_COLS[i % CRATE_COLS.length];
      ctx.fillRect(-2.6, -1.5, 5.2, 3);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 0.6;
      ctx.strokeRect(-2.6, -1.5, 5.2, 3);
      ctx.strokeStyle = `rgba(235,248,255,0.35)`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2, 2.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Scraps of wreckage: dark planks and a life ring.
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = `rgba(40,30,24,${(0.8 * fade * spill).toFixed(3)})`;
      ctx.save();
      ctx.translate((rnd(i, 6) - 0.5) * L * 1.8, (rnd(i, 7) - 0.4) * B * 3.2 * (0.6 + spill));
      ctx.rotate(rnd(i, 8) * 3);
      ctx.fillRect(-2.5, -0.6, 5, 1.2);
      ctx.restore();
    }
    ctx.strokeStyle = `rgba(255,110,60,${(0.9 * fade * spill).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-L * 0.4, B * (1.6 + 1.2 * spill), 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Foam round it as it goes under, then the boil of bubbles where it went.
  for (let i = 0; i < 2; i++) {
    const w = (u - 0.5 - i * 0.16) / 0.42;
    if (w < 0 || w > 1) continue;
    ctx.strokeStyle = `rgba(235,248,255,${(0.38 * (1 - w)).toFixed(3)})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(L * 0.1, B * 0.3, L * (0.55 + 0.35 * w), B * (1 + 1.2 * w), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 18; i++) {
    const w = (u - (0.42 + 0.45 * rnd(i, 9))) / 0.18;
    if (w < 0 || w > 1) continue;
    const bx = (rnd(i, 10) - 0.4) * L * 1.4;
    const by = (rnd(i, 11) - 0.5) * B * 2.2;
    const r = (1.2 + 2.4 * rnd(i, 12)) * (1 + w * 0.7) * k;
    ctx.strokeStyle = `rgba(225,245,255,${(0.85 * (1 - w)).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.stroke();
    if (w > 0.75) {
      // It pops: a few drops.
      ctx.fillStyle = `rgba(235,248,255,${(0.8 * (1 - w) * 4).toFixed(3)})`;
      for (let d = 0; d < 3; d++) ctx.fillRect(bx + Math.cos(d * 2.1) * r * 1.4, by + Math.sin(d * 2.1) * r * 1.4, 0.9, 0.9);
    }
  }
  ctx.restore();

  // Fire at its hits and the first blast, then black smoke downwind (in
  // the field's frame: up and to the left).
  const ch = Math.cos(ship.heading);
  const sh = Math.sin(ship.heading);
  const spots = shipHitSpots(L, B, v);
  if (u < 0.16) {
    const s = u / 0.16;
    const bl = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, (14 + 30 * s) * k);
    bl.addColorStop(0, `rgba(255,250,220,${(1 - s).toFixed(3)})`);
    bl.addColorStop(0.4, `rgba(255,160,60,${(0.85 * (1 - s)).toFixed(3)})`);
    bl.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = bl;
    ctx.beginPath();
    ctx.arc(f.x, f.y, (14 + 30 * s) * k, 0, Math.PI * 2);
    ctx.fill();
  }
  const smokeA = smooth(u, 0.02, 0.15) * (1 - smooth(u, 0.7, 1));
  spots.forEach((s, i) => {
    const ox = f.x + (s.x * ch - s.y * sh) * (1 - 0.18 * settle);
    const oy = f.y + s.x * sh + s.y * ch + B * 0.35 * list;
    for (let j = 0; j < 4; j++) {
      const p = (j / 4 + u * 1.6 + i * 0.21) % 1;
      ctx.fillStyle = `rgba(58,54,54,${(0.62 * (1 - p) * smokeA).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(ox - p * 34 + Math.sin(p * 5 + i) * 3, oy - p * 26, (5 + p * 16) * k, 0, Math.PI * 2);
      ctx.fill();
    }
    if (fire > 0.02) flame(ctx, ox, oy, 3.8 * fire * k, 0.5 + 0.5 * Math.sin(g.t * 19 + i * 2));
  });
}

/** The result screens' backdrop (resultScene.ts): a freighter as the run
 *  draws one, at (x, y), nose along `heading`, hurt down to `hp`. */
export function drawFreighter(ctx: CanvasRenderingContext2D, x: number, y: number, id: number, t: number, heading = 0, hp: number = SHIP.hp): void {
  drawShip(ctx, x, y, hp, id, t, SHIP.hp, false, heading);
}

/** The same freighter going down, as the run's sinking draws it: `u` (0..1)
 *  how far through. Reads nothing of a game. */
export function drawFreighterSinking(ctx: CanvasRenderingContext2D, x: number, y: number, id: number, u: number, t: number, heading = 0): void {
  const f: Fx = { kind: 'sink', x, y, x2: x, y2: y, r: 34, age: Math.max(0, Math.min(1, u)), life: 1 };
  sinkOf.set(f, { x, y, heading, id, vip: false, stash: false, t });
  drawShipSink(ctx, { t } as Game, f);
}

/** Full Steam: a white bow wave and speed streaks behind every hull. */
function drawSteam(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  // A churned white wake fanning out astern, streaks racing back, a bow wave.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(x - 34, y - 9);
  ctx.lineTo(x - 120, y - 22);
  ctx.lineTo(x - 120, y + 22);
  ctx.lineTo(x - 34, y + 9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 3;
  for (let k = -1; k <= 1; k++) {
    const off = (t * 260 + k * 29) % 70;
    ctx.beginPath();
    ctx.moveTo(x - 40 - off, y + k * 9);
    ctx.lineTo(x - 72 - off, y + k * 13);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x + 30, y, 13, -1.1, 1.1);
  ctx.stroke();
}

/** What the weapons leave on the water: flak clouds (dark puffs sparking as
 *  they hit), gravity wells (a violet spiral turning inward, tightening as
 *  it closes) and Carpet Strike's burning row (flames along it). All fade in
 *  fast and out slowly. */
function drawFields(ctx: CanvasRenderingContext2D, g: Game, kind: Field['kind']): void {
  for (const f of g.fields) {
    if (f.kind !== kind) continue;
    const u = f.t / f.life;
    const a = u < 0.08 ? u / 0.08 : 1 - Math.max(0, (u - 0.7) / 0.3);
    if (kind === 'burn') drawBurn(ctx, f, a);
    else if (kind === 'sun' || kind === 'laser') {
      // Sunspear's burning line (gold) and Searing Edge's lit cut (pink).
      const col = kind === 'sun' ? [255, 222, 120] : [255, 79, 163];
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(${col.join(',')},${0.28 * a})`;
      ctx.lineWidth = f.hw * 2;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.lineTo(f.x2, f.y2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,250,240,${0.8 * a})`;
      ctx.lineWidth = 2 + Math.sin(f.t * 30) * 0.8;
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
    else if (kind === 'flak') {
      // Dark puffs filling the circle, sparks winking in them (evolved,
      // Flak Curtain: a touch warmer).
      ctx.fillStyle = f.level >= 3 ? `rgba(92,74,62,${0.5 * a})` : `rgba(78,82,90,${0.48 * a})`;
      for (let k = 0; k < 8; k++) {
        const ang = k * 2.39996 + f.t * 0.4;
        const rr = k === 0 ? 0 : f.hw * 0.55 * Math.sqrt(k / 7);
        const wob = Math.sin(k * 1.7 + f.t * 2);
        ctx.beginPath();
        ctx.arc(f.x1 + Math.cos(ang) * rr, f.y1 + Math.sin(ang) * rr, f.hw * (0.42 + 0.08 * wob), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = `rgba(255,200,120,${0.9 * a})`;
      for (let k = 0; k < 6; k++) {
        const ang = k * 1.9 + Math.floor(g.t * 12) * 0.7;
        const rr = f.hw * (0.2 + 0.7 * (((k * 37 + Math.floor(g.t * 12)) % 10) / 10));
        ctx.beginPath();
        ctx.arc(f.x1 + Math.cos(ang) * rr, f.y1 + Math.sin(ang) * rr, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // A gravity well: a haze, and a spiral turning in, shrinking to its
      // core as it closes.
      const glow = ctx.createRadialGradient(f.x1, f.y1, 0, f.x1, f.y1, f.hw);
      glow.addColorStop(0, `rgba(192,132,252,${0.3 * a})`);
      glow.addColorStop(1, 'rgba(192,132,252,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(f.x1, f.y1, f.hw, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(216,180,254,${0.8 * a})`;
      ctx.lineWidth = 2.5;
      const reach = f.hw * (1 - 0.6 * u);
      for (let arm = 0; arm < 3; arm++) {
        ctx.beginPath();
        for (let k = 0; k <= 24; k++) {
          const p = k / 24;
          const ang = arm * ((Math.PI * 2) / 3) + p * 4 + f.t * 5;
          const rr = reach * (1 - p);
          const x = f.x1 + Math.cos(ang) * rr;
          const y = f.y1 + Math.sin(ang) * rr;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // Its pull radius, faint (the haze alone faded out before an edge).
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = `rgba(216,180,254,${0.35 * a})`;
      ctx.beginPath();
      ctx.arc(f.x1, f.y1, f.hw, 0, Math.PI * 2);
      ctx.stroke();
      dot(ctx, f.x1, f.y1, 5, `rgba(250,245,255,${a})`);
    }
  }
}

/** Point Defense (the id: aegis): each hull's own interceptors, upright over it in the
 *  weapon's colour (one per round left); a reloading Bastion slot fills in
 *  as it comes back. */
function drawAegis(ctx: CanvasRenderingContext2D, g: Game): void {
  const col = ICON_COLOR.aegis;
  const one = (x: number, y: number, l: Launchers, max: number) => {
    // Round 8: half again as big, outlined: at the first size they were
    // ~4 px on a phone.
    for (let k = 0; k < max; k++) {
      const mx = x - (max - 1) * 10 + k * 20;
      const loaded = k < l.ammo;
      ctx.save();
      ctx.translate(mx, y);
      ctx.globalAlpha = loaded ? 1 : 0.25 + 0.5 * Math.min(1, l.reloadT / AB.aegis.reload) * (k === l.ammo ? 1 : 0);
      ctx.fillStyle = loaded ? col : 'rgba(255,255,255,0.35)';
      ctx.strokeStyle = '#0b2430';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(5.5, -5);
      ctx.lineTo(5.5, 9);
      ctx.lineTo(-5.5, 9);
      ctx.lineTo(-5.5, -5);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }
  };
  // Loaded, or brought by Wild Card (Test Lab round 8).
  const w = held(g, 'aegis');
  if (!w) return;
  const k = w.level - 1;
  for (const s of g.ships) if (s.aegis) one(s.x, s.y - 36, s.aegis, AB.aegis.missiles[k]);
  if (g.carrierAegis) one(g.map.carrier.x, g.map.carrier.y - CARRIER.halfBeam - 26, g.carrierAegis, AB.aegis.carrier);
}

/** Carpet Strike's napalm canisters: tumbling end over end as they fall
 *  behind the jet, shrinking towards the water, a shadow closing in under
 *  them. */
function drawBomb(ctx: CanvasRenderingContext2D, b: Bomb): void {
  const u = Math.min(1, b.t / AB.airstrike.fall);
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${0.15 + 0.25 * u})`;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 6, 10 - 4 * u, 4 - 1.5 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(b.x, b.y - 22 * (1 - u));
  ctx.rotate(b.t * 18);
  ctx.scale(1.25 - 0.45 * u, 1.25 - 0.45 * u);
  ctx.fillStyle = '#3b3f45';
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f97316';
  ctx.fillRect(-3, -4.5, 3, 9);
  ctx.fillStyle = '#2a2d31';
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(-15, -6);
  ctx.lineTo(-15, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A Frigate Escort frigate: a grey warship in the weapon's steel, bigger
 *  than a cargo hull, its gun turned to its last target. */
function drawEscort(ctx: CanvasRenderingContext2D, e: Escort): void {
  // Round 6: at cargo-hull size and grey it read as part of the convoy; a
  // frigate is half again as long, dark, outlined, with a wake.
  ctx.save();
  ctx.translate(e.x, e.y);
  // It sails its lane: around a bend the hull turns with it.
  ctx.rotate(e.heading);
  ctx.strokeStyle = 'rgba(226,240,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-74, -6);
  ctx.lineTo(-130, -16);
  ctx.moveTo(-74, 6);
  ctx.lineTo(-130, 16);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(4, 10, 76, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Art round 2 (the player: "needs a lot more detail and look like a
  // modern destroyer"): an Arleigh Burke-style destroyer from the sprite
  // cache (hulls.ts), in our grey with the weapon's steel outline; the gun
  // mount turns live to its last target.
  const b = DESTROYER_BOX;
  stamp(ctx, 'destroyer', b.w, b.h, b.ox, b.oy, (c) => paintDestroyer(c, ICON_COLOR.frigate));
  destroyerGun(ctx, e.aim - e.heading);
  ctx.restore();
}

/** A Boomerang blade: three curved arms spinning. */
function drawBlade(ctx: CanvasRenderingContext2D, b: Blade): void {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.spin);
  // Round 6 cycle 3: at phone size the first blade (22 px arms) read as a
  // small cyan dot; longer, outlined arms read as a spinning blade.
  const r = b.level >= 2 ? 40 : 34;
  ctx.fillStyle = ICON_COLOR.boomerang;
  ctx.globalAlpha = 0.18;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#0e3a44';
  ctx.lineWidth = 2.5;
  for (let k = 0; k < 3; k++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(r * 0.6, -r * 0.1, r, -r * 0.75);
    ctx.quadraticCurveTo(r * 0.45, -r * 0.02, -2, r * 0.3);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }
  dot(ctx, 0, 0, 5, '#ecfeff');
  ctx.restore();
}

/** Carpet Strike's row: a dim band of heat with small flames licking up
 *  along it (round 4: full-strength beads across the whole screen drowned
 *  out the threats). */
function drawBurn(ctx: CanvasRenderingContext2D, f: Field, a: number): void {
  ctx.strokeStyle = `rgba(255,120,40,${0.14 * a})`;
  ctx.lineWidth = f.hw * 2;
  ctx.beginPath();
  ctx.moveTo(f.x1, f.y1);
  ctx.lineTo(f.x2, f.y2);
  ctx.stroke();
  const len = Math.hypot(f.x2 - f.x1, f.y2 - f.y1);
  const n = Math.max(2, Math.round(len / 40));
  for (let k = 0; k <= n; k++) {
    const p = k / n;
    const x = f.x1 + (f.x2 - f.x1) * p;
    const y = f.y1 + (f.y2 - f.y1) * p;
    const wob = Math.sin(k * 1.7 + f.t * 6);
    ctx.fillStyle = `rgba(255,${130 + Math.round(60 * wob)},50,${0.32 * a})`;
    ctx.beginPath();
    ctx.arc(x, y + wob * 3, 6 + 4 * Math.abs(wob), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A weapon pickup: bigger than a power-up, a hexagon in the weapon's
 *  colour with its icon, its name under it and a spinning ring, so it reads
 *  as "a new gun", not another power-up. Blinks before it is gone. */
function drawWeaponPickup(ctx: CanvasRenderingContext2D, g: Game, p: Pickup): void {
  const life = pickupLife(p);
  if (p.age > life - 1.5 && Math.floor(g.t * 8) % 2) return;
  const id = p.weapon!;
  const col = ICON_COLOR[id];
  const r = PICKUPS.radius * 1.3 * (0.94 + 0.06 * Math.sin(g.t * 6));
  ctx.save();
  ctx.translate(p.x, p.y);
  const halo = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2);
  halo.addColorStop(0, `${col}55`);
  halo.addColorStop(1, `${col}00`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(10,20,28,0.88)';
  ctx.strokeStyle = col;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  // A boost is a diamond (it never replaces the loaded weapon); a weapon a
  // hexagon.
  if (isBoost(id)) {
    for (let k = 0; k < 4; k++) ctx.lineTo(Math.cos((k * Math.PI) / 2) * r * 1.15, Math.sin((k * Math.PI) / 2) * r * 1.15);
  } else {
    for (let k = 0; k < 6; k++) {
      const ang = Math.PI / 6 + (k * Math.PI) / 3;
      ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 7]);
  ctx.lineDashOffset = -g.t * 30;
  ctx.beginPath();
  ctx.arc(0, 0, r + 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const img = iconImage(id);
  if (img) ctx.drawImage(img, -r * 0.62, -r * 0.62, r * 1.24, r * 1.24);
  const lv = g.levels[id] ?? 1;
  const label = SHORT_NAME[id][lv >= ABILITY_MAX ? 1 : 0];
  // Round 4: at 15 px the name was ~7 px on a phone; 22 px reads at ~10.
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(7,13,18,0.9)';
  ctx.strokeText(label, 0, r + 30);
  ctx.fillStyle = col;
  ctx.fillText(label, 0, r + 30);
  ctx.restore();
}

/** The Supply Tanker (Armory, log v100): a ship carrying a stored weapon
 *  drop. A gold crate on its deck with the weapon's icon, the weapon's short
 *  name over it, and a slow gold pulse the size of the tap that fires it
 *  (STASH_TAP): it reads as something to tap, and nothing else on the water
 *  is gold. A soaked hit to come (level 3+) is a small shield pip. */
export const STASH_GOLD = '#f5c542';
function drawStash(ctx: CanvasRenderingContext2D, g: Game, s: Ship): void {
  const st = s.stash!;
  const id = st.weapon;
  const pulse = 0.5 + 0.5 * Math.sin(g.t * 4 + s.id);
  ctx.save();
  ctx.translate(s.x, s.y);
  // The tap ring.
  ctx.strokeStyle = `rgba(245,197,66,${0.35 + 0.35 * pulse})`;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 6]);
  ctx.lineDashOffset = -g.t * 24;
  ctx.beginPath();
  ctx.arc(0, 0, STASH_TAP - 10 + pulse * 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // The crate, upright whatever the ship's heading: bigger than the ship is
  // wide, so it reads on a phone. Art round 2: a touch smaller (34 to 28)
  // so the supply ship under it shows fore and aft.
  const w = 28;
  // Art round 2: a steel-framed crate sitting on the deck (its shadow on
  // it), the far side and lid edge in shade, corner brackets and straps.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-w / 2 + 4, -w / 2, w, w);
  ctx.fillStyle = STASH_GOLD;
  ctx.strokeStyle = '#7a5a12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.rect(-w / 2, -w / 2 - 4, w, w);
  ctx.fill();
  ctx.fillStyle = 'rgba(122,90,18,0.28)';
  ctx.fillRect(w / 2 - 5, -w / 2 - 4, 5, w);
  ctx.fillRect(-w / 2, w / 2 - 8, w, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(-w / 2 + 1, -w / 2 - 3, w - 2, 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(122,90,18,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const sx of [-w / 2 + 7, w / 2 - 7]) {
    ctx.moveTo(sx, -w / 2 - 4);
    ctx.lineTo(sx, w / 2 - 4);
  }
  ctx.stroke();
  ctx.fillStyle = '#9a7418';
  for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const px = (cx * w) / 2;
    const py = (cy * w) / 2 - 4;
    ctx.fillRect(cx > 0 ? px - 6 : px, cy > 0 ? py - 2 : py, 6, 2);
    ctx.fillRect(cx > 0 ? px - 2 : px, cy > 0 ? py - 6 : py, 2, 6);
  }
  ctx.strokeStyle = '#7a5a12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w / 2, -4);
  ctx.lineTo(w / 2, -4);
  ctx.stroke();
  const img = iconImage(id);
  if (img) {
    ctx.fillStyle = 'rgba(10,20,28,0.85)';
    ctx.beginPath();
    ctx.arc(0, -4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(img, -9.5, -13.5, 19, 19);
  }
  // The weapon's name over it (the level it will fire at: one up from
  // level 2 of the card).
  const lv = Math.min(ABILITY_MAX, (g.levels[id] ?? 1) + g.stats.tankerUp);
  const label = SHORT_NAME[id][lv >= ABILITY_MAX ? 1 : 0] + (g.stats.tankerUp ? ' +1' : '');
  // Kept on screen while the ship is still coming in at the edge.
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const half = ctx.measureText(label).width / 2 + 6;
  const lx = Math.min(VIEW.width - half - s.x, Math.max(half - s.x, 0));
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(7,13,18,0.9)';
  ctx.strokeText(label, lx, -w / 2 - 14);
  ctx.fillStyle = STASH_GOLD;
  ctx.fillText(label, lx, -w / 2 - 14);
  if (st.guard > 0) {
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.moveTo(w / 2 + 4, -12);
    ctx.lineTo(w / 2 + 12, -9);
    ctx.lineTo(w / 2 + 12, -2);
    ctx.quadraticCurveTo(w / 2 + 12, 4, w / 2 + 8, 6);
    ctx.quadraticCurveTo(w / 2 + 4, 4, w / 2 + 4, -2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The Supply Tanker's long press (log v100): a gold ring filling round the
 *  finger on a weapon drop, `k` from 0 to 1 (full: stored). */
export function drawStorePress(ctx: CanvasRenderingContext2D, x: number, y: number, k: number): void {
  const r = PICKUPS.radius * 1.3 + 26;
  ctx.save();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(7,13,18,0.7)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = STASH_GOLD;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, Math.min(1, k)));
  ctx.stroke();
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(7,13,18,0.9)';
  const ly = y - r - 12 < 24 ? y + r + 26 : y - r - 12;
  ctx.strokeText('HOLD TO STORE', x, ly);
  ctx.fillStyle = STASH_GOLD;
  ctx.fillText('HOLD TO STORE', x, ly);
  ctx.restore();
}

/** A weapon loaded: a ring in its colour around the carrier, draining with
 *  the seconds left (as Overdrive's does), and blinking in the last two. */
function drawLoaded(ctx: CanvasRenderingContext2D, g: Game): void {
  // Dual Wield: the second weapon's ring sits outside the first; a boost's
  // ring outside both.
  if (g.weapon2) drawLoadedRing(ctx, g, g.weapon2, 14);
  if (g.boost) drawLoadedRing(ctx, g, g.boost, g.weapon2 ? 28 : 14);
  if (g.weapon) drawLoadedRing(ctx, g, g.weapon, 0);
}

/** How full a loaded weapon's or boost's clock is, 0 to 1 (the ring around
 *  the carrier and the right rail's chip). A boost runs for its own time
 *  (Overdrive 8, 11 and 15 s of the plain 15, log v89; Dual Wield, Full Steam, Shield
 *  their own), so its full length is what it has run plus what is left:
 *  measured against the plain weapon time, the ring sat full for the first
 *  fifth of an 18 s Overdrive and then drained too fast (2026-12-04). */
export function loadedFill(g: Game, w: { t: number; age?: number }): number {
  // Dual Wield: both hands run on the boost's clock (updateWeapons), so their
  // full length is the boost's too.
  const own = g.boost && (g.boost === w || (g.boost.id === 'dualWield' && (g.weapon === w || g.weapon2 === w)));
  const full = own && g.boost ? g.boost.t + g.boost.age : g.stats.weaponTime;
  return full > 0 ? Math.max(0, Math.min(1, w.t / full)) : 0;
}

function drawLoadedRing(ctx: CanvasRenderingContext2D, g: Game, w: { id: AbilityId; t: number; age?: number }, out: number): void {
  const { id, t } = w;
  if (t < 2 && Math.floor(g.t * 8) % 2) return;
  const { x, y } = g.map.carrier;
  const col = ICON_COLOR[id];
  const rx = CARRIER.halfLength + 34 + out;
  const ry = CARRIER.halfBeam + 30 + out;
  const fill = loadedFill(g, w);
  // The dash is set inside save() so restore() clears it. Set before save(),
  // restore() put the dash back and every outline drawn after it (the
  // ships, the carrier) came out dotted while a boost was loaded (round 11).
  ctx.save();
  if (g.boost === w) ctx.setLineDash([10, 6]);
  ctx.strokeStyle = col;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.95;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fill);
  ctx.stroke();
  ctx.restore();
}

/** Phase 3: what the running boost looks like on the battlefield. Time
 *  Warp drains the colour and trails the threats; Focus darkens the edges
 *  while time is slowed. */
function drawBoosts(ctx: CanvasRenderingContext2D, g: Game): void {
  const c = g.map.carrier;
  if (warping(g)) {
    // Trails behind every threat, then the whole field drained of colour.
    ctx.save();
    ctx.lineCap = 'round';
    for (const th of g.threats) {
      if (th.dead || th.kind === 'ballistic' || THREATS[th.kind].hp >= 10) continue;
      const sp = Math.hypot(th.vx, th.vy);
      const ux = sp > 1 ? th.vx / sp : Math.cos(th.heading);
      const uy = sp > 1 ? th.vy / sp : Math.sin(th.heading);
      for (let k = 1; k <= 4; k++) {
        ctx.globalAlpha = 0.28 - k * 0.055;
        dot(ctx, th.x - ux * k * 14, th.y - uy * k * 14, 9 - k, '#c4b5fd');
      }
    }
    ctx.globalAlpha = 0.75;
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(167,139,250,0.55)';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, VIEW.width - 8, VIEW.height - 8);
    ctx.restore();
  }
  if (g.focusing) {
    ctx.save();
    const v = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.35, VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.62);
    v.addColorStop(0, 'rgba(10,20,40,0)');
    v.addColorStop(1, 'rgba(10,20,40,0.55)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.strokeStyle = 'rgba(147,197,253,0.7)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, VIEW.width - 6, VIEW.height - 6);
    ctx.restore();
  }
  // Focus: the bank of slow motion, a bar over the carrier.
  if (g.boost?.id === 'focus') {
    const full = focusBank(g, g.boost.level);
    const u = g.boost.bank / full;
    const w = 120;
    const y = c.y - CARRIER.halfBeam - 34;
    ctx.fillStyle = 'rgba(10,20,28,0.8)';
    ctx.fillRect(c.x - w / 2 - 2, y - 2, w + 4, 10);
    ctx.fillStyle = ICON_COLOR.focus;
    ctx.fillRect(c.x - w / 2, y, w * u, 6);
  }
}

/** The weapons plan's phase 1 weapons, drawn from the live sim state:
 *  Charge Lance's ring and aim, the Grapnel's cable and flings, Chain Shot's
 *  links, Fire Control's marks, Cadence Gun's beat. */
function drawPlanWeapons(ctx: CanvasRenderingContext2D, g: Game): void {
  const c = g.map.carrier;
  const w = g.weapon;
  const p = g.press;
  ctx.save();
  // Charge Lance: the ring on the carrier fills as the press charges; the
  // aim line follows the finger. Half and full are marked on the ring.
  if (w?.id === 'lance' && p) {
    const ch = lanceCharge(g, p, w);
    const u = Math.min(1, ch / AB.lance.full);
    const r = CARRIER.halfLength + 8;
    const full = ch >= AB.lance.full;
    const half = ch >= AB.lance.half;
    ctx.strokeStyle = 'rgba(255,243,176,0.25)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = full ? '#fffbe6' : half ? '#ffd84d' : 'rgba(255,216,77,0.7)';
    ctx.lineWidth = full ? 9 : 7;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * u);
    ctx.stroke();
    // The half mark.
    const ha = -Math.PI / 2 + Math.PI * 2 * (AB.lance.half / AB.lance.full);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(c.x + Math.cos(ha) * (r - 9), c.y + Math.sin(ha) * (r - 9));
    ctx.lineTo(c.x + Math.cos(ha) * (r + 9), c.y + Math.sin(ha) * (r + 9));
    ctx.stroke();
    if (p.mode === 'charge') {
      // The aim runs from the carrier through the finger all the way to the
      // edge of the sea, where the lance goes (the Dec 5 playtest, Saltgate:
      // "a full line of where it goes", so the thumb needn't reach the
      // screen's edge to see it). A dark under-stroke keeps it readable on
      // pale water and land; past the finger it is a little fainter.
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const d = Math.hypot(dx, dy);
      const ux = d > 1e-6 ? dx / d : 0;
      const uy = d > 1e-6 ? dy / d : -1;
      const tx = ux > 0 ? (VIEW.width - c.x) / ux : ux < 0 ? -c.x / ux : Infinity;
      const ty = uy > 0 ? (VIEW.height - c.y) / uy : uy < 0 ? -c.y / uy : Infinity;
      const len = Math.max(d, Math.min(tx, ty));
      const ex = c.x + ux * len;
      const ey = c.y + uy * len;
      const lw = full ? 4 : 3;
      ctx.lineCap = 'round';
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(10,16,28,0.4)';
      ctx.lineWidth = lw + 4;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([14, 10]);
      ctx.lineWidth = lw;
      ctx.strokeStyle = full ? 'rgba(255,251,230,0.9)' : 'rgba(255,216,77,0.75)';
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.lineDashOffset = d % 24;
      ctx.strokeStyle = full ? 'rgba(255,251,230,0.6)' : 'rgba(255,216,77,0.5)';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.lineDashOffset = 0;
      ctx.setLineDash([]);
      ctx.lineCap = 'butt';
      ctx.fillStyle = full ? '#fffbe6' : '#ffd84d';
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(full ? 'FULL ▸ 6' : half ? 'HALF ▸ 3' : 'CHARGING', c.x, c.y - r - 16);
    }
  }
  // Laser Cutter (the player's note): a thin red sight line from the
  // carrier's gun to the finger while it is down, so the cut looks like it
  // comes from the ship. Only a look: the cut is still where the finger is.
  if (w?.id === 'cutter' && p && (p.mode === 'pending' || p.mode === 'swipe')) {
    const gx = c.x;
    const gy = c.y - 6;
    const flick = 0.85 + 0.15 * Math.sin(g.t * 41);
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(255,30,40,${0.16 * flick})`;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,70,70,${0.8 * flick})`;
    ctx.lineWidth = 1.75;
    ctx.stroke();
    ctx.lineCap = 'butt';
    for (const [x, y, r] of [[gx, gy, 5], [p.x, p.y, 4]] as const) {
      ctx.fillStyle = `rgba(255,40,40,${0.3 * flick})`;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff4a4a';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,235,235,0.95)';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Grapnel: the cable from the carrier to the ball, and the ball's ring.
  if (p?.mode === 'hook') {
    const th = g.threats.find((t) => t.id === p.hook && !t.dead);
    if (th) {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - 6);
      ctx.quadraticCurveTo((c.x + th.x) / 2, Math.max(c.y, th.y) - 20, th.x, th.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(52,211,153,0.6)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(th.x, th.y, AB.grapnel.smackR, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const f of g.flings) {
    const th = g.threats.find((t) => t.id === f.id);
    if (!th) continue;
    ctx.strokeStyle = 'rgba(52,211,153,0.55)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(th.x - f.vx * 0.06, th.y - f.vy * 0.06);
    ctx.lineTo(th.x, th.y);
    ctx.stroke();
  }
  // Cadence Gun (the player's note): a ring closes in from the edges of the
  // sea onto the carrier and lands on the beat, and on the beat the whole
  // border of the sea pulses, so the beat is easy to see and to anticipate.
  if (w?.id === 'cadence') {
    const b = beatClock(g, w);
    const P = AB.cadence.period;
    const since = g.t - (w.t0 ?? g.t);
    const toNext = since < P ? P - since : (P - (since % P)) % P;
    const lead = 1 - toNext / P; // 0 just after a beat, 1 on the next
    const R0 = Math.hypot(VIEW.width, VIEW.height) * 0.55;
    const r = 30 + (R0 - 30) * (1 - lead);
    ctx.strokeStyle = `rgba(245,158,11,${0.25 + lead * 0.6})`;
    ctx.lineWidth = 3 + lead * 5;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.stroke();
    // The on-beat window: the border glows while a tap counts.
    const win = AB.cadence.window[w.level - 1];
    const glow = since >= P - win ? Math.max(0, 1 - b.off / Math.max(win, 1e-6)) : 0;
    const hit = g.fx.find((f) => f.kind === 'beat');
    const pulse = Math.max(glow, hit ? 1 - hit.age / hit.life : 0);
    if (pulse > 0) {
      const t = 10 + pulse * 22;
      ctx.strokeStyle = `rgba(245,158,11,${0.25 + pulse * 0.55})`;
      ctx.lineWidth = t;
      ctx.strokeRect(t / 2, t / 2, VIEW.width - t, VIEW.height - t);
    }
    // A thin progress bar along the top edge (the cue that survives Reduced
    // Motion, and a clock either way).
    ctx.fillStyle = 'rgba(245,158,11,0.85)';
    ctx.fillRect(VIEW.width / 2 - 160, 8, 320 * lead, 6);
    ctx.strokeStyle = 'rgba(245,158,11,0.4)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(VIEW.width / 2 - 160, 8, 320, 6);
  }
  ctx.restore();
}

/** The phase 2 passives: Drone Screen's drones, the gunships, Bomber Wing's
 *  bombers and the silos they silenced, Orbital Strike's laser dots. */
function drawPassives(ctx: CanvasRenderingContext2D, g: Game): void {
  ctx.save();
  // Drones. Art round 3 (the player: "give this little drone more details"):
  // a small delta-wing loitering drone in our cyan from the sprite cache
  // (art3.ts), its pusher prop turning, a faint exhaust trail and its shadow
  // on the water.
  for (const d of g.wings) {
    const ch = Math.cos(d.heading);
    const sh = Math.sin(d.heading);
    const grad = ctx.createLinearGradient(d.x - ch * 32, d.y - sh * 32, d.x - ch * 10, d.y - sh * 10);
    grad.addColorStop(0, 'rgba(125,211,252,0)');
    grad.addColorStop(1, 'rgba(186,230,253,0.5)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(d.x - ch * 32, d.y - sh * 32);
    ctx.lineTo(d.x - ch * 10, d.y - sh * 10);
    ctx.stroke();
    ctx.lineCap = 'butt';
    const sb = SCREEN_BOX;
    for (const shadow of [true, false]) {
      ctx.save();
      ctx.translate(d.x + (shadow ? 7 : 0), d.y + (shadow ? 11 : 0));
      ctx.rotate(d.heading);
      ctx.scale(1.15, 1.15);
      if (shadow) ctx.globalAlpha = 0.25;
      stamp(ctx, shadow ? 'screen:s' : 'screen', sb.w, sb.h, sb.ox, sb.oy, (c) => paintScreenDrone(c, shadow));
      if (!shadow) {
        // The pusher prop, edge-on across the tail: a pale blur and the
        // blade sweeping round in it.
        const { x: px, r: pr } = SCREEN_PROP;
        ctx.fillStyle = 'rgba(224,244,255,0.28)';
        ctx.beginPath();
        ctx.ellipse(px, 0, 1.1, pr, 0, 0, Math.PI * 2);
        ctx.fill();
        const sweep = Math.cos(g.t * 47 + d.id) * pr;
        ctx.strokeStyle = 'rgba(224,244,255,0.85)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, -sweep);
        ctx.lineTo(px, sweep);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  // Gunships: a helicopter (the phone check: a strong silhouette
  // and a rotor disc), its shadow on the water. The nose points along
  // `heading`; it dips into its acceleration (lean: the body shortens and
  // the shadow trails) and banks into turns (roll: the body skews), and
  // bobs gently in the hover.
  for (const h of g.helis) {
    const bob = Math.sin(g.t * 2.3 + h.id) * 1.6;
    for (const shadow of [true, false]) {
      ctx.save();
      ctx.translate(h.x + (shadow ? 16 - Math.cos(h.heading) * h.lean * 6 : 0), h.y + (shadow ? 26 - Math.sin(h.heading) * h.lean * 6 : bob));
      ctx.rotate(h.heading);
      // An Apache on the one scale (ui/scale.ts): it was drawn ship-sized.
      ctx.scale(sizeK('gunship'), sizeK('gunship'));
      ctx.scale(1 - Math.abs(h.lean) * 0.12, 1 - Math.abs(h.roll) * 0.18);
      ctx.transform(1, h.roll * 0.12, 0, 1, 0, 0);
      ctx.globalAlpha = shadow ? 0.28 : 1;
      drawGunship(ctx, g, h, shadow);
      ctx.restore();
    }
  }
  // Hellfires: a smoke streak behind each missile, then the missile itself
  // with its motor glowing.
  for (const m of g.hellfires) {
    const tr = m.trail;
    ctx.lineCap = 'round';
    for (let i = 2; i < tr.length; i += 2) {
      const u = i / tr.length;
      ctx.strokeStyle = `rgba(214,214,206,${0.12 + 0.45 * u})`;
      ctx.lineWidth = 2 + (1 - u) * 6;
      ctx.beginPath();
      ctx.moveTo(tr[i - 2], tr[i - 1]);
      ctx.lineTo(tr[i], tr[i + 1]);
      ctx.stroke();
    }
    if (tr.length) {
      ctx.strokeStyle = 'rgba(230,230,222,0.6)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(tr[tr.length - 2], tr[tr.length - 1]);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.heading);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.ellipse(-12, 0, 6 + Math.sin(g.t * 60 + m.id) * 1.5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d7d9cf';
    ctx.fillRect(-8, -2.2, 16, 4.4);
    ctx.beginPath();
    ctx.moveTo(8, -2.2);
    ctx.lineTo(13, 0);
    ctx.lineTo(8, 2.2);
    ctx.fill();
    ctx.fillStyle = '#7b8070';
    ctx.fillRect(-8, -4.5, 3, 9);
    ctx.restore();
  }
  // Supply Run: a big four-engine cargo plane crossing, its shadow far below.
  for (const pl of g.planes) drawCargoPlane(ctx, g, pl);
  // Bombers: a heavy bomber crossing, its shadow below. Art round 3 (the
  // player: "def needs some more work and details"): a B-52 in our pale blue
  // from the sprite cache (art3.ts): swept wings with four twin-engine pods,
  // drop tanks, roundels, the glazed nose, the fin edge-on; heat off the
  // engines, and the bomb bay open over its target.
  for (const b of g.sorties) {
    const bb = B52_BOX;
    for (const shadow of [true, false]) {
      ctx.save();
      ctx.translate(b.x + (shadow ? 22 : 0), b.y + (shadow ? 34 : 0));
      if (b.vx < 0) ctx.scale(-1, 1);
      ctx.globalAlpha = shadow ? 0.3 : 1;
      if (!shadow) {
        const glow = 0.32 + 0.14 * Math.sin(g.t * 30 + b.id);
        ctx.fillStyle = `rgba(255,214,160,${glow.toFixed(3)})`;
        ctx.beginPath();
        for (const p of B52_PODS) for (const s of [-1, 1]) for (const e of [-1.7, 1.7]) {
          ctx.moveTo(p.x - 13 + 0.5, s * p.y + e);
          ctx.ellipse(p.x - 16, s * p.y + e, 3.5, 1.1, 0, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      stamp(ctx, shadow ? 'b52:s' : 'b52', bb.w, bb.h, bb.ox, bb.oy, (c) => paintB52(c, shadow));
      if (!shadow && !b.hit && Math.abs(b.x - b.tx) < 140) {
        // The doors swung out, the bay dark, the bombs racked inside.
        const B = B52_BAY;
        ctx.fillStyle = '#1b2633';
        ctx.fillRect(B.x0, -B.y, B.x1 - B.x0, 2 * B.y);
        ctx.fillStyle = '#7d93ab';
        ctx.fillRect(B.x0, -B.y - 1.4, B.x1 - B.x0, 1.4);
        ctx.fillRect(B.x0, B.y, B.x1 - B.x0, 1.4);
        ctx.fillStyle = '#56626f';
        for (let k = 0; k < 4; k++) for (const e of [-1.6, 1.6]) {
          ctx.beginPath();
          ctx.ellipse(B.x0 + 2.6 + k * 4.5, e, 1.9, 1.1, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }
  // Silenced silos: a red cross and the seconds left.
  g.map.bases.forEach((b, i) => {
    const left = (g.quietUntil[i] ?? 0) - g.t;
    if (left <= 0) return;
    ctx.strokeStyle = '#ff4d3d';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(b.x - 22, b.y - 22);
    ctx.lineTo(b.x + 22, b.y + 22);
    ctx.moveTo(b.x + 22, b.y - 22);
    ctx.lineTo(b.x - 22, b.y + 22);
    ctx.stroke();
    ctx.fillStyle = 'rgba(8,16,24,0.85)';
    ctx.fillRect(b.x - 48, b.y + 28, 96, 26);
    ctx.fillStyle = '#ff6b5a';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SILENT ${Math.ceil(left)}`, b.x, b.y + 47);
  });
  // Orbital Strike locking on: three laser dots slide in from the edges of
  // the sea and close on the target, a shrinking triangle.
  const o = g.orbital;
  if (o) {
    const th = g.threats.find((t) => t.id === o.id && !t.dead);
    if (th) {
      const u = Math.min(1, o.t / AB.orbital.lock);
      const R = (1 - u) * 520 + 6;
      ctx.strokeStyle = `rgba(255,107,107,${0.35 + u * 0.5})`;
      ctx.fillStyle = '#ff4d4d';
      ctx.lineWidth = 2;
      const pts = [0, 1, 2].map((k) => {
        const a = -Math.PI / 2 + (k * Math.PI * 2) / 3 + (1 - u) * 1.2;
        return { x: th.x + Math.cos(a) * R, y: th.y + Math.sin(a) * R };
      });
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
      for (const p of pts) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,107,107,0.4)';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(th.x, th.y);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/** A Gunship Pair helicopter, seen from above, nose along +x (Test Lab round
 *  5, the player: "make it look more like an Apache attack helicopter"): a
 *  long narrow fuselage with a tandem cockpit (gunner ahead, pilot behind
 *  and higher), the sensor turret on the nose, engine pods either side of
 *  the mast, stub wings with a rocket pod and a missile rail at each tip, a
 *  long tail boom with its tailplane, the tail rotor on its side, and a
 *  four-blade main rotor. Generic: no markings. */
export function drawGunship(ctx: CanvasRenderingContext2D, g: Pick<Game, 't'>, h: { id: number; lean: number; roll: number }, shadow: boolean): void {
  const body = shadow ? '#000' : '#4f5a3a';
  const dark = shadow ? '#000' : '#363e28';
  const round = (x: number, y: number, w: number, hh: number, r: number) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, hh, r);
    ctx.fill();
  };
  ctx.fillStyle = body;
  // Tail boom, tailplane and fin.
  ctx.beginPath();
  ctx.moveTo(-14, -5);
  ctx.lineTo(-54, -2.5);
  ctx.lineTo(-54, 2.5);
  ctx.lineTo(-14, 5);
  ctx.fill();
  round(-52, -12, 7, 24, 2);
  // Fuselage: narrow, tapering to the nose.
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(28, -6, 18, -6.5);
  ctx.lineTo(-10, -7.5);
  ctx.quadraticCurveTo(-18, -6, -18, 0);
  ctx.quadraticCurveTo(-18, 6, -10, 7.5);
  ctx.lineTo(18, 6.5);
  ctx.quadraticCurveTo(28, 6, 30, 0);
  ctx.fill();
  // Engine pods either side behind the mast.
  ctx.fillStyle = dark;
  round(-14, -13, 16, 6, 3);
  round(-14, 7, 16, 6, 3);
  // Stub wings, a rocket pod and a missile rail at each tip.
  ctx.fillStyle = body;
  ctx.fillRect(-2, -24, 7, 48);
  ctx.fillStyle = dark;
  for (const s of [-1, 1]) {
    round(-5, s > 0 ? 15 : -21, 15, 6, 3);
    ctx.fillRect(-4, s > 0 ? 22 : -25, 13, 3);
  }
  if (shadow) return;
  // Rocket tubes on the pods' faces, and the nose turret.
  ctx.fillStyle = '#1f2418';
  for (const s of [-1, 1]) for (const k of [-1.5, 1.5]) {
    ctx.beginPath();
    ctx.arc(10, (s > 0 ? 18 : -18) + k, 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#2b3022';
  ctx.beginPath();
  ctx.arc(30, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  // Tandem cockpit: the gunner's pane ahead, the pilot's behind it.
  ctx.fillStyle = '#b9d7ef';
  round(13, -4, 9, 8, 3);
  ctx.fillStyle = '#9cc3e3';
  round(2, -4.5, 9, 9, 3);
  ctx.strokeStyle = '#2b3022';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(11.5, -4);
  ctx.lineTo(11.5, 4);
  ctx.stroke();
  // Tail rotor on the boom's side: a small blurred disc.
  ctx.strokeStyle = 'rgba(230,240,230,0.55)';
  ctx.lineWidth = 2;
  const ta = g.t * 50 + h.id;
  ctx.beginPath();
  ctx.moveTo(-50 + Math.cos(ta) * 7, -6 + Math.sin(ta) * 2);
  ctx.lineTo(-50 - Math.cos(ta) * 7, -6 - Math.sin(ta) * 2);
  ctx.stroke();
  // The main rotor: a disc and four blades spinning, tilted with the lean.
  ctx.strokeStyle = 'rgba(230,240,230,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(-4 + h.lean * 4, 0, 40, 40 * (1 - Math.abs(h.roll) * 0.15), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(235,245,235,0.5)';
  ctx.lineWidth = 2.5;
  const a = g.t * 30 + h.id;
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    const b = a + (k * Math.PI) / 2;
    ctx.moveTo(-4, 0);
    ctx.lineTo(-4 + Math.cos(b) * 40, Math.sin(b) * 40);
  }
  ctx.stroke();
  ctx.fillStyle = '#2b3022';
  ctx.beginPath();
  ctx.arc(-4, 0, 3, 0, Math.PI * 2);
  ctx.fill();
}

/** Shield pickup: a bubble over every ship and the carrier, flickering out.
 *  The Shield boost breaks after a number of hits (the 2026-11-20 playtest):
 *  its bubbles crack as hits land, and a row of pips over the carrier shows
 *  the hits it has left. */
function drawShields(ctx: CanvasRenderingContext2D, g: Game): void {
  const boost = g.boost?.id === 'shield' && g.shieldT <= 0 ? g.boost : null;
  const left = boost ? boost.t : g.shieldT;
  const ending = left < 1.2 && Math.floor(g.t * 10) % 2 === 0;
  if (ending) return;
  const max = boost ? AB.shield.hits[Math.min(ABILITY_MAX, boost.level) - 1] : 0;
  const hits = boost ? Math.max(0, boost.hits ?? max) : 0;
  // 0 whole, 1 about to break.
  const worn = boost && max ? 1 - hits / max : 0;
  const last = boost && hits === 1;
  ctx.strokeStyle = last ? 'rgba(254,202,202,0.9)' : 'rgba(226,232,240,0.85)';
  ctx.fillStyle = `rgba(186,230,253,${(0.16 * (1 - worn * 0.5)).toFixed(3)})`;
  ctx.lineWidth = 2;
  const bubble = (x: number, y: number, rx: number, ry: number, seed: number, heading = 0) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (worn > 0) shieldCracks(ctx, 0, 0, rx, ry, worn, seed);
    ctx.restore();
  };
  // Round 12 (the player: "The shield for the behemoth ship needs to be
  // updated. It only covers a small [part]"): each bubble fits its hull,
  // the supertanker's twice as long, and turns with the ship.
  for (const s of g.ships) {
    const h = shipHull(s.vip);
    bubble(s.x, s.y, h.L + 12, h.B + 12, s.id, s.heading);
  }
  const c = g.map.carrier;
  const crx = CARRIER.halfLength + 22;
  const cry = CARRIER.halfBeam + 20;
  bubble(c.x, c.y, crx, cry, 7);
  if (boost && max) shieldPips(ctx, c.x, c.y - cry - 30, hits, max);
}

/** Cracks across a shield bubble: more of them, and longer, the more hits
 *  it has taken (`worn` 0–1). The same cracks each frame (`seed`). */
function shieldCracks(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, worn: number, seed: number): void {
  const n = Math.ceil(worn * 5);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  for (let k = 0; k < n; k++) {
    // A fixed angle round the rim for each crack, from the seed.
    const a = ((seed * 2.39 + k * 2.1) % (Math.PI * 2)) - Math.PI;
    let px = x + Math.cos(a) * rx;
    let py = y + Math.sin(a) * ry;
    const len = 0.35 + 0.45 * worn;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let j = 1; j <= 3; j++) {
      const t = (len * j) / 3;
      const jag = (j % 2 ? 1 : -1) * 0.25;
      px = x + Math.cos(a + jag * t) * rx * (1 - t);
      py = y + Math.sin(a + jag * t) * ry * (1 - t);
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** The Shield's hits left, over the carrier: a pip for each hit it can
 *  still take, a hollow one for each it has taken. */
function shieldPips(ctx: CanvasRenderingContext2D, x: number, y: number, hits: number, max: number): void {
  const gap = 20;
  const x0 = x - ((max - 1) * gap) / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(7,17,25,0.7)';
  ctx.beginPath();
  ctx.roundRect(x0 - 14, y - 11, (max - 1) * gap + 28, 22, 11);
  ctx.fill();
  for (let k = 0; k < max; k++) {
    const on = k < hits;
    ctx.beginPath();
    ctx.arc(x0 + k * gap, y, 6.5, 0, Math.PI * 2);
    if (on) {
      ctx.fillStyle = hits === 1 ? '#fca5a5' : '#7dd3fc';
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(226,232,240,0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Time Warp tint, and a countdown chip for every timed pickup running. */
function drawTimedPickups(ctx: CanvasRenderingContext2D, g: Game): void {
  if (g.warpT > 0) {
    const a = Math.min(1, g.warpT / 0.5);
    ctx.fillStyle = `rgba(94,234,212,${0.1 * a})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.strokeStyle = `rgba(94,234,212,${0.6 * a})`;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, VIEW.width - 8, VIEW.height - 8);
  }
  // The countdowns themselves are in the left rail (app.ts syncTimers),
  // off the battlefield.
}

function drawBallisticGround(ctx: CanvasRenderingContext2D, g: Game, th: Threat): void {
  const p = Math.min(1, th.age / th.dur);
  const gx = th.sx + (th.ix - th.sx) * p;
  const gy = th.sy + (th.iy - th.sy) * p;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(gx, gy, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!reticleVisible(g, th)) return;
  const pulse = 0.5 + 0.5 * Math.sin(g.t * 14);
  ctx.strokeStyle = `rgba(255,77,61,${0.55 + 0.35 * pulse})`;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.arc(th.ix, th.iy, BALLISTIC.splash, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(th.ix, th.iy, BALLISTIC.splash * (1 - p), 0, Math.PI * 2);
  ctx.stroke();
}

function drawThreat(ctx: CanvasRenderingContext2D, g: Game, th: Threat): void {
  // Log v55: a hidden mine is out of sight until a ship comes close.
  if (th.hidden) return;
  // Log v60 (The Citadel): its own fire, shielded inside the dome, ringed
  // in the dome's cyan (it can't be shot until it leaves the dome).
  if (domed(g, th)) {
    ctx.strokeStyle = 'rgba(127,232,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i * Math.PI) / 3 + g.t * 2;
      const px = th.x + Math.cos(a) * 22;
      const py = th.y + Math.sin(a) * 22;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  if (drawNewThreat(ctx, g, th)) return;
  if (drawFoe(ctx, g, th)) return;
  const heading = Math.atan2(th.vy, th.vx) || th.heading;
  switch (th.kind) {
    case 'supersonic':
      return drawSupersonic(ctx, g, th, heading);
    case 'heavy':
      // The boosted heavy rocket (concept heavy-c, picked 2026-12-08), at
      // HEAVY_SCALE: no bigger than the truck that launches it.
      drawHeavyMissile(ctx, th.x, th.y, heading, g.t, th.id, HEAVY_SCALE);
      return hpPips(ctx, th.x, th.y - 32, th.hp, th.maxHp ?? THREATS.heavy.hp, th);
    case 'cluster': {
      const pulse = 0.5 + 0.5 * Math.sin(g.t * 9);
      ctx.strokeStyle = `rgba(255,210,74,${0.35 + 0.4 * pulse})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(th.x, th.y, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      missile(ctx, th.x, th.y, heading, 28, 8, '#ffd24a', C.danger);
      return;
    }
    case 'bomblet':
      ctx.strokeStyle = 'rgba(255,180,80,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(th.x, th.y);
      ctx.lineTo(th.x - Math.cos(heading) * 16, th.y - Math.sin(heading) * 16);
      ctx.stroke();
      ctx.fillStyle = '#ffb44f';
      ctx.strokeStyle = '#1b1b1b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(th.x, th.y, 9 * sizeK('bomblet'), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      return;
    case 'mothership':
      drawMotherDrone(ctx, th.x, th.y, heading, MOTHER_K, '#9fd0a8', g.t + th.id);
      return hpPips(ctx, th.x, th.y - 40, th.hp, th.maxHp ?? THREATS.mothership.hp, th);
    case 'minidrone':
      drawMiniDrone(ctx, th.x, th.y, heading, MINI_FLY, '#cfe8d2', g.t + th.id);
      return;
  }
  if (th.kind === 'ballistic') {
    // Smoke trail sampled back along the arc.
    ctx.strokeStyle = 'rgba(230,220,200,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) {
      const p = Math.max(0, th.age / th.dur - k * 0.025);
      const x = th.sx + (th.ix - th.sx) * p;
      const y = th.sy + (th.iy - th.sy) * p - 4 * th.apex * p * (1 - p);
      ctx[k ? 'lineTo' : 'moveTo'](x, y);
    }
    ctx.stroke();
    missile(ctx, th.x, th.y, heading, 32, 7, C.missile, C.flame);
    return;
  }
  if (th.kind === 'guided') {
    // A faint lock line to its target: the player can see who it is hunting.
    const target = th.target === CARRIER_TARGET ? g.map.carrier : g.ships.find((s) => s.id === th.target);
    if (target) {
      ctx.strokeStyle = 'rgba(255,77,61,0.22)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.moveTo(th.x, th.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = 'rgba(240,240,240,0.3)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(th.x, th.y);
    ctx.lineTo(th.x - Math.cos(heading) * 40, th.y - Math.sin(heading) * 40);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(th.x + 6, th.y + 12, 13, 4, heading, 0, Math.PI * 2);
    ctx.fill();
    // (A Kh-35 on the one scale, ui/scale.ts: 28 px nose to tail.)
    missile(ctx, th.x, th.y, heading, 22, 5, th.hp > 1 ? C.missile : '#ffb0a8', C.danger);
    return;
  }
  // A Shahed-style loitering munition (ui/drones.ts), with a shadow on the
  // water below it.
  drawAttackDrone(ctx, th.x, th.y, heading, sizeK('drone'), C.drone, g.t + th.id);
}

/** A multi-hit enemy's hits left. With its threat (`who`), the hit ring
 *  (ui/hitRing.ts, the player's pick of 2026-12-08): nothing until it is
 *  hit. Without one (the siege battery's gun pit, a boss part), or with the
 *  playtest build's ?hp=pips, the row of pips over it, in a bar of fixed
 *  width so an 8-hit heavy stays as compact as a 5-hit mothership. */
export function hpPips(ctx: CanvasRenderingContext2D, x: number, y: number, hp: number, max: number, who?: HpOwner, plate?: Plate): void {
  if (LOOKS.hp === 'ring' && who) return drawHitRing(ctx, who, y, hp, max, plate);
  const width = 66;
  const gap = 2;
  const w = (width - (max - 1) * gap) / max;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(x - width / 2 - 3, y - 3, width + 6, 13);
  for (let i = 0; i < max; i++) {
    ctx.fillStyle = i < hp ? '#ff8a7a' : 'rgba(255,138,122,0.18)';
    ctx.fillRect(x - width / 2 + i * (w + gap), y, w, 7);
  }
}

function drawSupersonic(ctx: CanvasRenderingContext2D, g: Game, th: Threat, heading: number): void {
  const onRail = th.age < SUPERSONIC.rail;
  if (th.age < SUPERSONIC.arming) {
    // Locking on: a flashing line marks where it will go, for the whole
    // lock. On the rail (no target yet, log v27: its first 0.4 s) the launch
    // site glows under it; once it lifts off it can be shot, and it flies
    // slowly out along the line.
    const target = th.target === CARRIER_TARGET ? g.map.carrier : g.ships.find((s) => s.id === th.target);
    const flash = Math.floor(g.t * 8) % 2 === 0;
    if (onRail) {
      ctx.fillStyle = `rgba(255,138,240,${0.25 + 0.25 * (th.age / SUPERSONIC.rail)})`;
      ctx.beginPath();
      ctx.arc(th.x, th.y, 30, 0, Math.PI * 2);
      ctx.fill();
    }
    if (target) {
      ctx.strokeStyle = flash ? 'rgba(255,77,61,0.85)' : 'rgba(255,77,61,0.35)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(th.x, th.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (onRail) {
      missile(ctx, th.x, th.y, th.heading, 30, 5, '#f4f1e8', '#ff8af0');
      return;
    }
  }
  // Its trail grows as it picks up speed off the rail.
  const trail = 90 * supersonicPace(th.age);
  ctx.strokeStyle = 'rgba(255,138,240,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(th.x, th.y);
  ctx.lineTo(th.x - Math.cos(heading) * trail, th.y - Math.sin(heading) * trail);
  ctx.stroke();
  missile(ctx, th.x, th.y, heading, 34, 5, '#f4f1e8', '#ff8af0');
}

export function missile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  heading: number,
  len: number,
  w: number,
  body: string,
  tip: string,
  flame = true,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  if (flame) {
    ctx.fillStyle = C.flame;
    ctx.beginPath();
    ctx.moveTo(-len / 2, -w / 2);
    ctx.lineTo(-len / 2 - 8 - Math.random() * 5, 0);
    ctx.lineTo(-len / 2, w / 2);
    ctx.fill();
  }
  ctx.fillStyle = body;
  ctx.fillRect(-len / 2, -w / 2, len, w);
  ctx.fillStyle = tip;
  ctx.beginPath();
  ctx.moveTo(len / 2, -w / 2);
  ctx.lineTo(len / 2 + 6, 0);
  ctx.lineTo(len / 2, w / 2);
  ctx.fill();
  ctx.fillRect(-len / 2, -w / 2 - 3, 4, w + 6);
  ctx.restore();
}

export const PICKUP_COLORS: Record<PickupKind, string> = {
  weapon: '#ffd166',
  ammo: '#f5c542',
  repair: '#4ade80',
  overdrive: '#38bdf8',
  timewarp: '#5eead4',
  shield: '#e2e8f0',
  steam: '#fb923c',
  starshell: '#fff1a8',
  nuke: '#ff6b4a',
};

function drawPickup(ctx: CanvasRenderingContext2D, kind: PickupKind, x: number, y: number, age: number, t: number, life: number = PICKUPS.life): void {
  const fading = age > life - 1.5;
  if (fading && Math.floor(t * 8) % 2) return;
  const r = PICKUPS.radius * (0.92 + 0.08 * Math.sin(t * 6));
  const col = PICKUP_COLORS[kind];
  ctx.fillStyle = 'rgba(10,20,28,0.8)';
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.strokeStyle = col;
  if (kind === 'ammo') {
    for (let i = -1; i <= 1; i++) ctx.fillRect(x + i * 7 - 2.5, y - 9, 5, 18);
  } else if (kind === 'repair') {
    ctx.fillRect(x - 10, y - 3.5, 20, 7);
    ctx.fillRect(x - 3.5, y - 10, 7, 20);
  } else if (kind === 'overdrive') {
    ctx.beginPath();
    ctx.moveTo(x + 3, y - 12);
    ctx.lineTo(x - 7, y + 2);
    ctx.lineTo(x, y + 2);
    ctx.lineTo(x - 3, y + 12);
    ctx.lineTo(x + 7, y - 2);
    ctx.lineTo(x, y - 2);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'timewarp') {
    // An hourglass.
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 12);
    ctx.lineTo(x + 9, y - 12);
    ctx.lineTo(x - 9, y + 12);
    ctx.lineTo(x + 9, y + 12);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'shield') {
    ctx.beginPath();
    ctx.moveTo(x, y - 13);
    ctx.lineTo(x + 10, y - 8);
    ctx.lineTo(x + 9, y + 2);
    ctx.quadraticCurveTo(x + 6, y + 9, x, y + 13);
    ctx.quadraticCurveTo(x - 6, y + 9, x - 9, y + 2);
    ctx.lineTo(x - 10, y - 8);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'starshell') {
    // A bursting star: the light it throws over the dark sea.
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rr = i % 2 ? 5 : 12;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'nuke') {
    // The trefoil: three blades round a hub.
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, 13, a - 0.5, a + 0.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(10,20,28,0.9)';
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'steam') {
    // Double chevron: full ahead.
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    for (const dx of [-6, 4]) {
      ctx.beginPath();
      ctx.moveTo(x + dx - 4, y - 9);
      ctx.lineTo(x + dx + 5, y);
      ctx.lineTo(x + dx - 4, y + 9);
      ctx.stroke();
    }
  } else {
    ctx.lineWidth = 2.5;
    for (const rr of [5, 11]) {
      ctx.beginPath();
      ctx.arc(x, y, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawFx(ctx: CanvasRenderingContext2D, g: Game): void {
  for (const f of g.fx) {
    const u = f.age / f.life;
    switch (f.kind) {
      case 'fireball': {
        // Log v69: a speedboat's end, a ball of fire that rolls up and out.
        const r = f.r * (0.35 + 0.9 * Math.min(1, u * 1.5));
        const a = 1 - u;
        ctx.fillStyle = `rgba(255,96,24,${0.75 * a})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255,190,70,${0.9 * a})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y - r * 0.12, r * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255,248,200,${a})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y - r * 0.2, r * 0.3 * (1 - u * 0.6), 0, Math.PI * 2);
        ctx.fill();
        // Flames licking up, and smoke rising off it.
        ctx.fillStyle = `rgba(255,130,30,${0.8 * a})`;
        for (let k = 0; k < 5; k++) {
          const ang = -Math.PI / 2 + (k - 2) * 0.5;
          const l = r * (0.9 + 0.5 * Math.sin(k * 3.1 + u * 8)) * (0.6 + u * 0.8);
          ctx.beginPath();
          ctx.moveTo(f.x + Math.cos(ang - 0.25) * r * 0.5, f.y + Math.sin(ang - 0.25) * r * 0.5);
          ctx.lineTo(f.x + Math.cos(ang) * (r * 0.5 + l * 0.6), f.y + Math.sin(ang) * (r * 0.5 + l * 0.6));
          ctx.lineTo(f.x + Math.cos(ang + 0.25) * r * 0.5, f.y + Math.sin(ang + 0.25) * r * 0.5);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = `rgba(40,40,40,${0.4 * Math.max(0, u - 0.2)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y - r * (0.6 + u * 1.2), r * (0.4 + u * 0.5), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'boom':
        ctx.fillStyle = `rgba(255,160,60,${0.8 * (1 - u)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (0.4 + u), 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'burst':
        ctx.strokeStyle = `rgba(127,233,255,${0.8 * (1 - u)})`;
        ctx.lineWidth = f.size ? 2.5 + f.size * 1.6 : 2.5;
        ctx.beginPath();
        ctx.arc(f.x, f.y, Math.max(2, f.r * Math.min(1, u * 1.6)), 0, Math.PI * 2);
        ctx.stroke();
        if (f.size) {
          // A heavy shell's flash: a short white core that collapses.
          ctx.fillStyle = `rgba(255,248,220,${0.8 * Math.max(0, 1 - u * 3)})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, 5 * f.size * (1 - u * 0.6), 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      case 'prox': {
        // Proximity Fuse: the shell's own flash where the fuse tripped, a
        // dashed amber ring and four spokes, and a thin line to what it popped.
        const a = 1 - u;
        ctx.strokeStyle = `rgba(255,214,90,${0.9 * a})`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(f.x, f.y, Math.max(8, f.r * (0.7 + u * 0.5)), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        const s0 = 6 + u * 8;
        const s1 = 18 + u * 12;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const an = Math.PI / 4 + (k * Math.PI) / 2;
          ctx.moveTo(f.x + Math.cos(an) * s0, f.y + Math.sin(an) * s0);
          ctx.lineTo(f.x + Math.cos(an) * s1, f.y + Math.sin(an) * s1);
        }
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,214,90,${0.5 * a})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x2, f.y2);
        ctx.stroke();
        ctx.fillStyle = `rgba(255,248,210,${a})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 5 * a + 2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'pierce': {
        // Armor Piercing: a ring and sparks thrown out of the hit along the
        // shell's line, a bright trail to the threat behind it, and a head that
        // runs down the trail.
        const a = 1 - u;
        const ang = Math.atan2(f.y2 - f.y, f.x2 - f.x);
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(150,225,255,${0.9 * a})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 10 + u * 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(220,245,255,${a})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        for (const off of [-0.6, 0, 0.6]) {
          const an = ang + off;
          const l0 = 8 + u * 8;
          const l1 = (off === 0 ? 40 : 26) + u * 18;
          ctx.moveTo(f.x + Math.cos(an) * l0, f.y + Math.sin(an) * l0);
          ctx.lineTo(f.x + Math.cos(an) * l1, f.y + Math.sin(an) * l1);
        }
        ctx.stroke();
        ctx.strokeStyle = `rgba(120,215,255,${0.85 * a})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x2, f.y2);
        ctx.stroke();
        const hx = f.x + (f.x2 - f.x) * Math.min(1, u * 2);
        const hy = f.y + (f.y2 - f.y) * Math.min(1, u * 2);
        ctx.fillStyle = `rgba(245,252,255,${a})`;
        ctx.beginPath();
        ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineCap = 'butt';
        break;
      }
      case 'splash':
        ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - u)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (0.3 + u), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(255,140,60,${0.6 * (1 - u)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * 0.6 * (1 - u * 0.5), 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'sink':
        // Art round 3: a cargo ship's end (r 34; a sub's is r 40, below).
        if (f.r === 34) {
          drawShipSink(ctx, g, f);
          break;
        }
        ctx.fillStyle = `rgba(20,20,20,${0.5 * (1 - u)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (0.5 + u), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255,90,40,${0.9 * (1 - u)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * 0.5 * (1 - u), 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'wreck':
        drawSinking(ctx, f);
        break;
      case 'spancut':
        drawSpanCut(ctx, f);
        break;
      case 'launch':
        ctx.fillStyle = `rgba(255,77,61,${0.7 * (1 - u)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (1 + u), 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'tracer':
        ctx.strokeStyle = `rgba(255,230,120,${1 - u})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x2, f.y2);
        ctx.stroke();
        break;
      case 'rounds': {
        // Log v91: an Air Strike jet's burst (the player: "shooting out ammo
        // like the strafing run"): the enemy strafer's tracer yellow, three
        // slugs streaming from the nose to the threat, a fading streak
        // behind them, then a spark where they hit.
        const fly = Math.max(0.06, f.life - 0.12);
        const k = Math.min(1, f.age / fly);
        const dx = f.x2 - f.x;
        const dy = f.y2 - f.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(255,224,120,${0.45 * (1 - u)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x + dx * k, f.y + dy * k);
        ctx.stroke();
        if (k < 1) {
          ctx.strokeStyle = 'rgba(255,240,170,0.95)';
          ctx.lineWidth = 4;
          for (const back of [0, 26, 52]) {
            const s = Math.max(0, len * k - back);
            if (s <= 0) continue;
            ctx.beginPath();
            ctx.moveTo(f.x + ux * s, f.y + uy * s);
            ctx.lineTo(f.x + ux * Math.max(0, s - 14), f.y + uy * Math.max(0, s - 14));
            ctx.stroke();
          }
        } else {
          const a = 1 - (f.age - fly) / Math.max(0.01, f.life - fly);
          ctx.fillStyle = `rgba(255,240,170,${0.95 * Math.max(0, a)})`;
          ctx.beginPath();
          ctx.arc(f.x2, f.y2, 4 + 6 * (1 - Math.max(0, a)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        break;
      }
      case 'frag': {
        // A fragment (Shrapnel) or a pellet (Scattergun, r = 1): a bright
        // streak from where it left to where it stopped, running out along
        // it, then fading.
        const k = Math.min(1, u * 3);
        const hx = f.x + (f.x2 - f.x) * k;
        const hy = f.y + (f.y2 - f.y) * k;
        // (Hyper Overdrive's second cone: Overdrive's yellow.)
        ctx.strokeStyle = f.twin && f.r ? `rgba(253,224,71,${1 - u})` : f.r ? `rgba(245,190,255,${1 - u})` : `rgba(250,204,21,${0.9 * (1 - u)})`;
        ctx.lineWidth = 4; // round 6 cycle 3: 2.5 px fragments were hair-thin on a phone
        ctx.beginPath();
        ctx.moveTo(f.x + (f.x2 - f.x) * Math.max(0, k - 0.45), f.y + (f.y2 - f.y) * Math.max(0, k - 0.45));
        ctx.lineTo(hx, hy);
        ctx.stroke();
        dot(ctx, hx, hy, 3.5, `rgba(255,250,220,${1 - u})`);
        break;
      }
      case 'thermo': {
        // Thermobaric: a white-hot flash filling the blast, a rose shock
        // ring racing to its edge.
        ctx.fillStyle = `rgba(255,236,210,${0.55 * Math.max(0, 1 - u * 2.2)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * Math.min(1, 0.4 + u * 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(251,113,133,${0.9 * (1 - u)})`;
        ctx.lineWidth = 8 * (1 - u) + 2;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * Math.min(1, 0.3 + u * 1.4), 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'flak':
        ctx.fillStyle = `rgba(70,75,82,${0.85 * (1 - u)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (0.6 + u), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255,200,120,${1 - u * 2})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'block':
        // A hit turned away by the Shield.
        ctx.strokeStyle = `rgba(226,232,240,${1 - u})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (1 + u * 0.5), 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 'spray': {
        // A missile leaving a submarine: a column of white water bursting up
        // (seen from above: a ring and droplets flung out) with a small flare.
        ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - u)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (0.6 + u * 0.8), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(220,240,250,${0.7 * (1 - u)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (1 + u * 2.4), 0, Math.PI * 2);
        ctx.stroke();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + f.x * 0.01;
          ctx.fillStyle = `rgba(255,255,255,${0.85 * (1 - u)})`;
          ctx.beginPath();
          ctx.arc(f.x + Math.cos(a) * f.r * 2.4 * u, f.y + Math.sin(a) * f.r * 1.6 * u, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(255,150,70,${0.9 * (1 - u * 2)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 5 * (1 - u), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'spout': {
        // A gun round hitting the water: a white splash ring and droplets.
        ctx.strokeStyle = `rgba(240,248,252,${0.85 * (1 - u)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (0.5 + u * 1.4), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${0.9 * (1 - u)})`;
        for (let k = 0; k < 3; k++) {
          const a = k * 2.1 + f.x;
          ctx.beginPath();
          ctx.arc(f.x + Math.cos(a) * f.r * u * 1.8, f.y + Math.sin(a) * f.r * u * 1.8 - u * 10, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'lance':
      case 'cut': {
        // Charge Lance (gold) and Laser Cutter (pink): a hot core in a sheath.
        // Hyper Overdrive's second one: Overdrive's yellow, slimmer, so the
        // two read apart.
        const col = f.twin ? '253,224,71' : f.kind === 'lance' ? '255,216,77' : '255,79,163';
        const w = f.r * (f.kind === 'lance' ? 2 : 0.9) * (1 - u * 0.6) * (f.twin ? 0.6 : 1);
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(${col},${0.6 * (1 - u)})`;
        ctx.lineWidth = w + 8;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x2, f.y2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,252,240,${1 - u})`;
        ctx.lineWidth = Math.max(2, w * 0.35);
        ctx.stroke();
        ctx.lineCap = 'butt';
        break;
      }
      case 'chain': {
        // The Grapnel's cable snapping taut on a hook.
        ctx.strokeStyle = `rgba(52,211,153,${1 - u})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x2, f.y2);
        ctx.stroke();
        ctx.setLineDash([]);
        break;
      }
      case 'nuke': {
        // A white flash over everything, then a shock ring rolling out.
        ctx.fillStyle = `rgba(255,248,235,${Math.max(0, 0.75 - u * 1.6)})`;
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        ctx.strokeStyle = `rgba(255,107,74,${0.8 * (1 - u)})`;
        ctx.lineWidth = 18 * (1 - u) + 2;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * u, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'beat':
        // Drawn by drawPlanWeapons (the aura), not here.
        break;
      case 'orbital': {
        // Orbital Strike: a red-white column from the top of the sea.
        const w = f.r * (1 - u * 0.5);
        ctx.fillStyle = `rgba(255,107,107,${0.45 * (1 - u)})`;
        ctx.fillRect(f.x - w / 2, 0, w, f.y);
        ctx.fillStyle = `rgba(255,245,245,${1 - u})`;
        ctx.fillRect(f.x - w / 6, 0, w / 3, f.y);
        ctx.strokeStyle = `rgba(255,107,107,${1 - u})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (0.6 + u), 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'shatter': {
        // Shield (level 2) takes a strafing run: the bubble cracks, then
        // its shards fly off.
        ctx.strokeStyle = `rgba(103,232,249,${1 - u})`;
        ctx.lineWidth = 3;
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2 + 0.3;
          const r0 = f.r * (0.55 + u * 0.9);
          const r1 = r0 + 14 + 10 * ((k * 7) % 3);
          ctx.beginPath();
          ctx.moveTo(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0 * 0.6);
          ctx.lineTo(f.x + Math.cos(a + 0.18) * r1, f.y + Math.sin(a + 0.18) * r1 * 0.6);
          ctx.stroke();
        }
        if (u < 0.35) {
          // The crack lines across the bubble before it breaks.
          ctx.strokeStyle = `rgba(255,255,255,${1 - u * 2.5})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(f.x - f.r, f.y - 6);
          ctx.lineTo(f.x - 10, f.y + 4);
          ctx.lineTo(f.x + 6, f.y - 8);
          ctx.lineTo(f.x + f.r, f.y + 2);
          ctx.moveTo(f.x - 10, f.y + 4);
          ctx.lineTo(f.x - 4, f.y + 16);
          ctx.stroke();
        }
        break;
      }
      case 'beam': {
        // Railgun: a white-hot core in a pink sheath, narrowing as it fades
        // (Hyper Overdrive's second beam: a slimmer yellow sheath).
        const w = f.r * 2 * (1 - u * 0.7) * (f.twin ? 0.6 : 1);
        ctx.lineCap = 'round';
        ctx.strokeStyle = f.twin ? `rgba(253,224,71,${0.6 * (1 - u)})` : `rgba(244,114,182,${0.55 * (1 - u)})`;
        ctx.lineWidth = w + 10;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x2, f.y2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,245,250,${1 - u})`;
        ctx.lineWidth = Math.max(2, w * 0.4);
        ctx.stroke();
        ctx.lineCap = 'butt';
        break;
      }
      case 'arc': {
        // Tesla Arc: a jagged bolt (jitter from the endpoints, no RNG).
        ctx.strokeStyle = `rgba(199,210,254,${1 - u})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        const n = 6;
        for (let k = 1; k < n; k++) {
          const p = k / n;
          const j = Math.sin(k * 12.9898 + f.x * 0.37 + f.y2 * 0.11) * 14;
          const dx = f.x2 - f.x;
          const dy = f.y2 - f.y;
          const l = Math.hypot(dx, dy) || 1;
          ctx.lineTo(f.x + dx * p - (dy / l) * j, f.y + dy * p + (dx / l) * j);
        }
        ctx.lineTo(f.x2, f.y2);
        ctx.stroke();
        break;
      }
      case 'emp':
        // Gravity Well closing: a violet ring snapping out from its core.
        ctx.strokeStyle = `rgba(192,132,252,${0.9 * (1 - u)})`;
        ctx.lineWidth = 10 * (1 - u) + 2;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * u, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 'implode': {
        // Gravity Well closing: the core it hits, drawn at that size and
        // pulled in on itself as it fades (it was a thick ring snapping
        // out past the core).
        ctx.fillStyle = `rgba(216,180,254,${0.2 * (1 - u)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * (1 - 0.6 * u), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(233,213,255,${0.8 * (1 - u)})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        break;
      }
      case 'ripple':
        // Log v93: mines laid unseen: rings spreading on the water.
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const v = Math.min(1, u * 1.3 + i * 0.18);
          if (v >= 1) continue;
          ctx.strokeStyle = `rgba(190,225,255,${0.65 * (1 - v)})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r * (0.2 + v), 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      case 'text':
        ctx.fillStyle = `rgba(244,241,232,${1 - u})`;
        ctx.font = 'bold 22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(f.text ?? '', f.x, f.y - u * 30);
        break;
    }
  }
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** A Supply Run crate on its parachute (`left`: seconds of descent left). */
function drawChute(ctx: CanvasRenderingContext2D, x: number, y: number, left: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = Math.min(1, left / 0.25);
  const sway = Math.sin(left * 7) * 0.12;
  ctx.rotate(sway);
  ctx.fillStyle = 'rgba(241,245,249,0.92)';
  ctx.strokeStyle = 'rgba(148,163,184,0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -58, 30, Math.PI, 0);
  ctx.quadraticCurveTo(15, -64, 0, -58);
  ctx.quadraticCurveTo(-15, -64, -30, -58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#86efac';
  ctx.beginPath();
  ctx.arc(0, -58, 30, Math.PI, Math.PI * 1.33);
  ctx.lineTo(0, -58);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-30, -58);
  ctx.lineTo(-10, -20);
  ctx.moveTo(30, -58);
  ctx.lineTo(10, -20);
  ctx.moveTo(0, -58);
  ctx.lineTo(0, -20);
  ctx.stroke();
  ctx.restore();
}

/** Supply Run's cargo plane: a high wing with four turning props, a fat
 *  fuselage and a high tail, its shadow on the water. Art round 2 (the
 *  player: "can the props on the plane have animations to make it look
 *  spinning"): a C-130 from the sprite cache (planes.ts), and each prop a
 *  blur disc with its four blades going round, drawn live every frame. */
function drawCargoPlane(ctx: CanvasRenderingContext2D, g: Game, pl: { x: number; y: number; vx: number }): void {
  const b = C130_BOX;
  for (const shadow of [true, false]) {
    ctx.save();
    ctx.translate(pl.x + (shadow ? 30 : 0), pl.y + (shadow ? 54 : 0));
    ctx.scale(C130_SCALE, C130_SCALE);
    if (pl.vx < 0) ctx.scale(-1, 1);
    ctx.globalAlpha = shadow ? 0.25 : 1;
    stamp(ctx, shadow ? 'c130:s' : 'c130', b.w, b.h, b.ox, b.oy, (c) => paintC130(c, shadow));
    if (!shadow) {
      for (const ey of C130_ENGINES) propDisc(ctx, c130PropX(ey) + 1.5, ey, 13, g.t * 13 + ey * 0.37, 4);
    }
    ctx.restore();
  }
}
