// Drawing for round 4's attack vectors: submarines surfacing in open water,
// missile trucks on the enemy roads, and aircraft coming in from the screen
// edges. The sim says where everything is and what state it is in; this file
// turns that into motion the player can read at a glance — a periscope and
// wake before a sub breaks the surface, dust behind a moving truck and its
// launcher swinging up before it fires, an arrow and a dashed flight line
// before a jet arrives, then its shadow, tracers and water spouts.
//
// The only state kept here is cosmetic (dust puffs), keyed by raider id.

import { sizeK } from './scale';
import { PLANE, SUB, TRUCK, VIEW } from '../data/config';
import { FOE } from '../data/foes';
import { BATTERY_PASS } from '../data/encounters';
import { paradeShip } from '../sim/foes';
import { drawMarkLine, drawRaiseRing } from './foes';
import { passPath, planeEntry, routePose, type Ally, type Game, type Launch, type Raider, type Threat } from '../sim/game';
import { laneAt, laneLength } from '../sim/lanes';
import { poly, stamp } from './art';
import { LAUNCH_SUB_BOX, LAUNCH_SUB_HATCHES, MTRUCK_BOX, paintLaunchSub, paintMissileTruck } from './art3';
import { popupPath, roadsOf } from '../sim/roadShape';
import { H6_BOX, H6_NOZZLES, HORNET_BOX, STRIKE_JET_BOX, STRIKE_JET_NOZZLES, paintH6, paintHornet, paintStrikeJet } from './planes';

/** The missile truck, drawn to the one scale (ui/scale.ts): its sprite at
 *  1.3 was 65 px long, as long as a cargo ship. */
export const TRUCK_SCALE = 1.3 * sizeK('missileTruck');
const ROAD = '#6e5845';
/** Aircraft are drawn this much larger than their 1:1 airframe (round 4
 *  frame review: at phone size they read no bigger than a cargo ship). */
const PLANE_SCALE = 1.35;
/** The enemy jets and bombers on the one scale (ui/scale.ts): at PLANE_SCALE
 *  the Strike Jet was 83 px, longer than a cargo ship. */
export const JET_SCALE = PLANE_SCALE * sizeK('strikeJet');
export const H6_SCALE = PLANE_SCALE * sizeK('h6');
export const HORNET_SCALE = PLANE_SCALE * 1.1 * sizeK('hornet');
const WARN_JET = '255,150,70';
const WARN_BOMBER = '255,120,230';

// ---------------------------------------------------------------------------
// Dust behind moving trucks (cosmetic, per frame)

interface Puff {
  x: number;
  y: number;
  t: number;
}

const dust = new Map<number, { puffs: Puff[]; lastX: number; lastY: number; clock: number }>();

function trailDust(r: Raider, now: number): Puff[] {
  let d = dust.get(r.id);
  if (!d) {
    d = { puffs: [], lastX: r.x, lastY: r.y, clock: now };
    dust.set(r.id, d);
  }
  const moved = Math.hypot(r.x - d.lastX, r.y - d.lastY);
  if (moved > 7) {
    // Dust kicks up behind the wheels: behind when driving, in front when
    // reversing (the truck backs into its own dust).
    const back = r.state === 'reverse' ? 1 : -1;
    d.puffs.push({ x: r.x + Math.cos(r.heading) * 22 * back, y: r.y + Math.sin(r.heading) * 22 * back, t: now });
    d.lastX = r.x;
    d.lastY = r.y;
  }
  d.puffs = d.puffs.filter((p) => now - p.t < 0.9);
  return d.puffs;
}

/** Forget trucks that have left (call once per frame). */
function pruneDust(g: Game): void {
  if (dust.size === 0) return;
  const live = new Set(g.raiders.map((r) => r.id));
  for (const id of dust.keys()) if (!live.has(id)) dust.delete(id);
}

// ---------------------------------------------------------------------------
// Entry points (called from render.ts)

const onScreen = (p: { x: number; y: number }): boolean => p.x > 0 && p.x < VIEW.width && p.y > 0 && p.y < VIEW.height;

/** The truck roads (round 13): a dirt track under every route a truck can
 *  drive, so it is clear where they will come from. Drawn with the land. */
export function drawRoads(ctx: CanvasRenderingContext2D, g: Game): void {
  const routes = [...roadsOf(g).runners, ...roadsOf(g).popups.map(popupPath)];
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const [width, color] of [
    [24, 'rgba(20,14,10,0.55)'],
    [19, ROAD],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (const path of routes) {
      ctx.beginPath();
      path.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    }
  }
  // Wheel ruts.
  ctx.strokeStyle = 'rgba(30,22,16,0.35)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([10, 8]);
  for (const path of routes) {
    ctx.beginPath();
    path.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.lineCap = 'butt';
}

/** Tunnel mouths (round 13): wherever a truck road starts or ends on screen
 *  it goes into the hillside. Drawn after the trucks, so one coming out is
 *  seen nosing out of the dark and one going in disappears into it. */
export function drawTunnels(ctx: CanvasRenderingContext2D, g: Game): void {
  for (const m of tunnelMouths(g)) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.facing);
    // The hillside the road runs into, then the dark mouth facing the road.
    ctx.fillStyle = '#4d3a2f';
    ctx.beginPath();
    ctx.ellipse(-12, 0, 18, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#0a0705';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 9, 15, 0, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(-14, 15);
    ctx.lineTo(-14, -15);
    ctx.closePath();
    ctx.fill();
    // A stone arch around it.
    ctx.strokeStyle = '#9b8468';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 10, 17, 0, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.restore();
  }
}

/** Every on-screen road end, facing out along the road. */
function tunnelMouths(g: Game): { x: number; y: number; facing: number }[] {
  const out: { x: number; y: number; facing: number }[] = [];
  const face = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.atan2(q.y - p.y, q.x - p.x);
  for (const path of roadsOf(g).runners) {
    const a = path[0];
    const z = path[path.length - 1];
    if (onScreen(a)) out.push({ ...a, facing: face(a, path[1]) });
    if (onScreen(z)) out.push({ ...z, facing: face(z, path[path.length - 2]) });
  }
  for (const p of roadsOf(g).popups) if (onScreen(p.from)) out.push({ ...p.from, facing: face(p.from, popupPath(p)[1]) });
  return out;
}

/** Submarines and trucks: drawn after the land and before the ships. */
export function drawRaiders(ctx: CanvasRenderingContext2D, g: Game): void {
  pruneDust(g);
  for (const r of g.raiders) {
    if (r.kind === 'sub') drawSub(ctx, g, r);
    else drawTruck(ctx, g, r);
  }
}

/** Log v76 (the player: a notice must not "go in a place that is on top of
 *  enemy launchers so it isn't hidden"): where a text label of `w` x 22 px
 *  (centred on x, baseline y) stands clear of every shore pad, rig, truck
 *  and siege gun: its own place if that is clear, else the nearest of a
 *  few steps up or down the screen. */
export function labelSpot(g: Game, x: number, y: number, w: number): { x: number; y: number } {
  const pads: { x: number; y: number; hx: number; hy: number }[] = [];
  for (const b of g.map.bases) if (!b.generator) pads.push({ x: b.x, y: b.y, hx: b.rig || b.core ? 44 : 30, hy: b.rig || b.core ? 44 : 25 });
  for (const r of g.raiders) if (r.kind !== 'sub') pads.push({ x: r.x, y: r.y, hx: 36, hy: 36 });
  for (const t of g.threats) if (!t.dead && (t.kind === 'rocketTruck' || t.kind === 'siege')) pads.push({ x: t.x, y: t.y, hx: 36, hy: 30 });
  const hit = (cx: number, cy: number) => pads.some((p) => Math.abs(p.x - cx) < p.hx + w / 2 + 4 && Math.abs(p.y - (cy - 8)) < p.hy + 15);
  for (const dy of [0, 34, -34, 68, -68, 102, -102]) {
    const ny = Math.max(28, Math.min(VIEW.height - 12, y + dy));
    if (!hit(x, ny)) return { x, y: ny };
  }
  return { x, y };
}

/** Arrows at the entry edge and the dashed flight line, while an aircraft is
 *  on its way (PLANE.warn seconds ahead). */
export function drawPlaneWarnings(ctx: CanvasRenderingContext2D, g: Game): void {
  if (g.phase !== 'wave') return;
  const warn = PLANE.warn;
  for (const l of g.queue) {
    const ahead = l.at - g.waveT;
    if (ahead > warn) break;
    // Log v94: a Blackout pass on Battery Point, its whole path.
    if (l.pass) {
      if (ahead <= BATTERY_PASS.warn) passWarning(ctx, g, l, 1 - ahead / BATTERY_PASS.warn);
      continue;
    }
    if ((l.kind !== 'strafer' && l.kind !== 'bomber') || l.y === undefined) continue;
    const side = l.side ?? 1;
    const p = 1 - ahead / warn;
    const col = l.kind === 'strafer' ? WARN_JET : WARN_BOMBER;
    const flash = 0.55 + 0.45 * Math.sin(g.t * 16);
    if (l.lane !== undefined) {
      routeWarning(ctx, g, l, p, col, flash);
      continue;
    }
    // The line it will fly: which lane is about to be strafed.
    ctx.save();
    ctx.strokeStyle = `rgba(${col},${l.kind === 'strafer' ? 0.1 + 0.18 * p : 0.3 + 0.4 * p})`;
    ctx.lineWidth = l.kind === 'strafer' ? PLANE.band * 2 * (0.25 + 0.75 * p) : 3;
    ctx.setLineDash(l.kind === 'strafer' ? [] : [14, 12]);
    ctx.beginPath();
    ctx.moveTo(0, l.y);
    ctx.lineTo(VIEW.width, l.y);
    ctx.stroke();
    if (l.kind === 'strafer') {
      // The band's edges, dashed: every hull between them will be hit.
      ctx.strokeStyle = `rgba(${col},${0.4 + 0.4 * p})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([14, 10]);
      ctx.lineDashOffset = -g.t * 120 * side;
      const half = PLANE.band * (0.25 + 0.75 * p);
      for (const dy of [-half, half]) {
        ctx.beginPath();
        ctx.moveTo(0, l.y + dy);
        ctx.lineTo(VIEW.width, l.y + dy);
        ctx.stroke();
      }
    }
    ctx.restore();
    // Chevrons at the edge it comes in from, sliding inward.
    const ex = side > 0 ? 14 : VIEW.width - 14;
    ctx.save();
    ctx.translate(ex, l.y);
    ctx.scale(side, 1);
    for (let k = 0; k < 3; k++) {
      const off = ((g.t * 60 + k * 18) % 54) - 6;
      ctx.fillStyle = `rgba(${col},${flash * (1 - off / 60)})`;
      ctx.beginPath();
      ctx.moveTo(off, -16);
      ctx.lineTo(off + 16, 0);
      ctx.lineTo(off, 16);
      ctx.lineTo(off + 6, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Label just inside the edge.
    ctx.save();
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.textAlign = side > 0 ? 'left' : 'right';
    ctx.fillStyle = `rgba(${col},${0.6 + 0.4 * flash})`;
    const spot = labelSpot(g, side > 0 ? 78 + 75 : VIEW.width - 78 - 75, l.y - 24, 150);
    ctx.fillText(l.kind === 'strafer' ? '✈ STRAFING RUN' : '✈ BOMBER', spot.x + (side > 0 ? -75 : 75), spot.y);
    ctx.restore();
  }
}

/** Log v94: the warning for a Blackout pass (Launch `pass`): the band its
 *  guns will rake drawn along its whole path, the top edge's turn and all,
 *  chevrons where it comes on pointing its way, and "STEALTH RUN" beside
 *  them. Drawn over the night (render.ts), as every aircraft warning. */
function passWarning(ctx: CanvasRenderingContext2D, g: Game, l: Launch, p: number): void {
  const side = l.side ?? 1;
  const pts = passPath(l.pass!, side);
  const col = WARN_JET;
  const flash = 0.55 + 0.45 * Math.sin(g.t * 16);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = `rgba(${col},${0.12 + 0.2 * p})`;
  ctx.lineWidth = PLANE.band * 2 * (0.25 + 0.75 * p);
  strokePath(ctx, pts);
  // The line down its middle, dashed and running its way.
  ctx.strokeStyle = `rgba(${col},${0.45 + 0.45 * p})`;
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -g.t * 140;
  strokePath(ctx, pts);
  ctx.restore();
  // Chevrons where it comes on, pointing along its first leg.
  const a = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
  const cx = Math.max(14, Math.min(VIEW.width - 14, pts[0].x + Math.cos(a) * 14));
  const cy = Math.max(14, Math.min(VIEW.height - 14, pts[0].y + Math.sin(a) * 14));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  for (let k = 0; k < 3; k++) {
    const off = ((g.t * 60 + k * 18) % 54) - 6;
    ctx.fillStyle = `rgba(${col},${flash * (1 - off / 60)})`;
    ctx.beginPath();
    ctx.moveTo(off, -16);
    ctx.lineTo(off + 16, 0);
    ctx.lineTo(off, 16);
    ctx.lineTo(off + 6, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = `rgba(${col},${0.6 + 0.4 * flash})`;
  // Beside the chevrons, inside the screen: under a top-edge entry, past
  // the chevrons of a side one.
  const top = l.pass!.entry !== 'side';
  const lx = Math.max(90, Math.min(VIEW.width - 90, top ? cx + 90 * (l.pass!.dir >= 0 ? 1 : -1) : cx + Math.cos(a) * 110));
  const ly = Math.max(28, Math.min(VIEW.height - 12, top ? cy + 40 : cy - 28));
  const spot = labelSpot(g, lx, ly, 160);
  ctx.fillText('✈ STEALTH RUN', spot.x, spot.y);
  ctx.restore();
}

/** Points of an aircraft's route `lat` across lane `lane`, every 16 world
 *  units, from distance s0 to s1 (either way round). */
function routePoints(g: Game, lane: number, lat: number, s0: number, s1: number): { x: number; y: number }[] {
  const ch = g.map.channels[lane];
  const n = Math.max(1, Math.ceil(Math.abs(s1 - s0) / 16));
  const out: { x: number; y: number }[] = [];
  for (let k = 0; k <= n; k++) out.push(laneAt(ch, s0 + ((s1 - s0) * k) / n, lat));
  return out;
}

function strokePath(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[]): void {
  ctx.beginPath();
  pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
  ctx.stroke();
}

/** The warning for an aircraft on a curved lane: its band drawn round the
 *  lane it will fly, and the chevrons where it comes on, pointing its way. */
function routeWarning(ctx: CanvasRenderingContext2D, g: Game, l: Launch, p: number, col: string, flash: number): void {
  const side = l.side ?? 1;
  const lane = l.lane!;
  const lat = l.lat ?? 0;
  const L = laneLength(g.map.channels[lane]);
  const strafer = l.kind === 'strafer';
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = `rgba(${col},${strafer ? 0.1 + 0.18 * p : 0.3 + 0.4 * p})`;
  ctx.lineWidth = strafer ? PLANE.band * 2 * (0.25 + 0.75 * p) : 3;
  ctx.setLineDash(strafer ? [] : [14, 12]);
  ctx.lineDashOffset = strafer ? 0 : -g.t * 60 * side;
  strokePath(ctx, routePoints(g, lane, lat, 0, L));
  if (strafer) {
    ctx.strokeStyle = `rgba(${col},${0.4 + 0.4 * p})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -g.t * 120 * side;
    const half = PLANE.band * (0.25 + 0.75 * p);
    for (const d of [-half, half]) strokePath(ctx, routePoints(g, lane, lat + d, 0, L));
  }
  ctx.restore();
  // Chevrons where it comes on screen, pointing the way it will fly.
  const at = planeEntry(g, l);
  const ch = g.map.channels[lane];
  const near = laneAt(ch, side > 0 ? 0 : L, lat);
  let s = side > 0 ? 0 : L;
  for (let k = 0; k <= L; k += 10) {
    const q = laneAt(ch, side > 0 ? k : L - k, lat);
    if (Math.hypot(q.x - at.x, q.y - at.y) < 6) {
      s = side > 0 ? k : L - k;
      break;
    }
  }
  void near;
  const pose = routePose(g, { lane, s, dir: side, lat });
  const a = Math.atan2(pose.ty, pose.tx);
  // Pulled in from the very edge so they show.
  const cx = Math.max(14, Math.min(VIEW.width - 14, at.x + pose.tx * 14));
  const cy = Math.max(14, Math.min(VIEW.height - 14, at.y + pose.ty * 14));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  for (let k = 0; k < 3; k++) {
    const off = ((g.t * 60 + k * 18) % 54) - 6;
    ctx.fillStyle = `rgba(${col},${flash * (1 - off / 60)})`;
    ctx.beginPath();
    ctx.moveTo(off, -16);
    ctx.lineTo(off + 16, 0);
    ctx.lineTo(off, 16);
    ctx.lineTo(off + 6, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // The label beside the chevrons, inside the screen.
  ctx.save();
  ctx.font = '800 18px system-ui, sans-serif';
  const lx = Math.max(90, Math.min(VIEW.width - 90, cx + pose.tx * 70 - pose.ty * 34));
  const ly = Math.max(28, Math.min(VIEW.height - 12, cy + pose.ty * 70 + pose.tx * 34));
  ctx.textAlign = 'center';
  ctx.fillStyle = `rgba(${col},${0.6 + 0.4 * flash})`;
  const spot = labelSpot(g, lx, ly, 160);
  ctx.fillText(strafer ? '✈ STRAFING RUN' : '✈ BOMBER', spot.x, spot.y);
  ctx.restore();
}

/** Aircraft (threats 'strafer' and 'bomber'): shadow on the water, contrails,
 *  the airframe, and a strafing jet's guns. */
export function drawPlane(ctx: CanvasRenderingContext2D, g: Game, th: Threat): void {
  const side = th.side ?? 1;
  // On a curved lane it points along its route and banks into the turn.
  const heading = th.route ? th.heading : side > 0 ? 0 : Math.PI;
  const bank = th.bank ?? 0;
  const roll = Math.cos(bank);
  const hx = Math.cos(heading);
  const hy = Math.sin(heading);
  const big = th.kind === 'bomber';
  const ps = big ? H6_SCALE : JET_SCALE;
  // Shadow far below: sells the altitude (thrown wider when banked).
  ctx.save();
  ctx.translate(th.x + 30, th.y + 50);
  ctx.rotate(heading);
  ctx.scale(ps * 0.9, ps * 0.9 * roll);
  ctx.globalAlpha = 0.3;
  enemyAirframe(ctx, big, true);
  ctx.restore();
  // Contrails from the wingtips, following the way it came.
  ctx.save();
  const span = (big ? 34 : 20) * ps * roll;
  if (th.route) {
    const r = th.route;
    for (const s of [-1, 1]) {
      const pts = routePoints(g, r.lane, r.lat + s * span * (r.dir > 0 ? 1 : -1), r.s - r.dir * 8, r.s - r.dir * 170);
      for (let i = 1; i < pts.length; i++) {
        ctx.strokeStyle = `rgba(235,240,245,${0.55 * (1 - i / pts.length)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
        ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
    }
  } else {
    for (const s of [-1, 1]) {
      const grad = ctx.createLinearGradient(th.x, 0, th.x - side * 170, 0);
      grad.addColorStop(0, 'rgba(235,240,245,0.55)');
      grad.addColorStop(1, 'rgba(235,240,245,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(th.x - side * 8, th.y + s * span);
      ctx.lineTo(th.x - side * 170, th.y + s * span);
      ctx.stroke();
    }
  }
  ctx.restore();
  // Guns: muzzle flash, tracer streams to where the rounds land.
  if (th.kind === 'strafer' && th.firing) {
    const gp = th.route ? routePose(g, { ...th.route, s: th.route.s + th.route.dir * PLANE.gunLead }) : { x: th.x + side * PLANE.gunLead, y: th.y };
    const nose = 26 * ps;
    const flick = Math.floor(g.t * 30) % 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,224,120,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 9]);
    ctx.lineDashOffset = -g.t * 400;
    for (const dy of [-6, 6]) {
      ctx.beginPath();
      ctx.moveTo(th.x + hx * nose - hy * dy, th.y + hy * nose + hx * dy);
      ctx.lineTo(gp.x - hy * dy * 4, gp.y + hx * dy * 4);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = flick ? 'rgba(255,240,170,0.95)' : 'rgba(255,190,90,0.9)';
    star(ctx, th.x + hx * (nose + 4), th.y + hy * (nose + 4), flick ? 9 : 6);
    ctx.restore();
  }
  // The airframe, with an engine glow that flickers; banked, its wings
  // foreshorten and the low wing shows darker.
  ctx.save();
  ctx.translate(th.x, th.y);
  ctx.rotate(heading);
  ctx.scale(ps, ps * roll);
  // Art round 2: the glow at each of its two engines' exhausts.
  const glow = 0.6 + 0.4 * Math.sin(g.t * 40 + th.id);
  ctx.fillStyle = `rgba(255,170,80,${glow})`;
  ctx.beginPath();
  for (const [nx, ny] of big ? H6_NOZZLES : STRIKE_JET_NOZZLES) {
    ctx.moveTo(nx + (big ? 2.6 : 2.1), ny);
    ctx.arc(nx, ny, big ? 2.6 : 2.1, 0, Math.PI * 2);
  }
  ctx.fill();
  enemyAirframe(ctx, big, false);
  if (Math.abs(bank) > 0.08) {
    // The lowered wing in shade: the airframe again, darkened, on that side.
    ctx.beginPath();
    ctx.rect(-60, bank > 0 ? 0 : -60, 120, 60);
    ctx.clip();
    ctx.globalAlpha = Math.min(0.4, Math.abs(bank) * 0.45);
    enemyAirframe(ctx, big, true);
  }
  ctx.restore();
}

/** The enemy airframes from the sprite cache, in the old shapes' footprint:
 *  the bomber an H-6 (art round 2: "needs update just like enemy jet"), the
 *  Strike Jet the original jet sharpened (concept 'jet-sharp', the player's
 *  pick of 2026-12-11, in place of round 2's J-20); `shadow` stamps the bare
 *  silhouette. */
function enemyAirframe(ctx: CanvasRenderingContext2D, big: boolean, shadow: boolean): void {
  const b = big ? H6_BOX : STRIKE_JET_BOX;
  const key = (big ? 'h6' : 'jet-sharp') + (shadow ? ':s' : '');
  stamp(ctx, key, b.w, b.h, b.ox, b.oy, (c) => (big ? paintH6 : paintStrikeJet)(c, shadow));
}

/** A friendly Air Strike jet: pale blue with blue roundels, low over the
 *  water (a short shadow), the band it is sweeping lit faintly ahead of it,
 *  and its guns flashing while it is hitting something. Drawn in the jet's
 *  own frame, so it can fly any line the player swiped. */
export function drawAlly(ctx: CanvasRenderingContext2D, g: Game, a: Ally): void {
  const lead = 260;
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(Math.atan2(a.dy, a.dx));
  const sweep = ctx.createLinearGradient(0, 0, lead, 0);
  sweep.addColorStop(0, a.knock ? 'rgba(251,146,60,0.25)' : 'rgba(96,165,250,0.22)');
  sweep.addColorStop(1, 'rgba(96,165,250,0)');
  ctx.fillStyle = sweep;
  ctx.fillRect(0, -a.band, lead, a.band * 2);
  ctx.strokeStyle = 'rgba(147,197,253,0.5)';
  ctx.setLineDash([12, 10]);
  ctx.lineWidth = 2;
  for (const dy of [-a.band, a.band]) {
    ctx.beginPath();
    ctx.moveTo(0, dy);
    ctx.lineTo(lead, dy);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Contrail behind.
  const trail = ctx.createLinearGradient(0, 0, -220, 0);
  trail.addColorStop(0, 'rgba(235,245,255,0.7)');
  trail.addColorStop(1, 'rgba(235,245,255,0)');
  ctx.strokeStyle = trail;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(-220, 0);
  ctx.stroke();
  ctx.restore();
  // Shadow, then the jet.
  for (const shadow of [true, false]) {
    ctx.save();
    ctx.translate(a.x + (shadow ? 14 : 0), a.y + (shadow ? 22 : 0));
    ctx.rotate(Math.atan2(a.dy, a.dx));
    ctx.scale(HORNET_SCALE, HORNET_SCALE);
    // Art round 2 (the player: "more detail like the other planes but ...
    // the style of the player's planes"): a Super Hornet in our pale blue
    // with blue roundels, from the sprite cache.
    if (shadow) ctx.globalAlpha = 0.3;
    else {
      // Its two afterburners, flickering.
      const glow = 0.55 + 0.45 * Math.sin(g.t * 42 + a.id);
      ctx.fillStyle = `rgba(255,190,110,${glow})`;
      ctx.beginPath();
      for (const s of [-1, 1]) {
        ctx.moveTo(-31 + 2.4, s * 2.1);
        ctx.arc(-31, s * 2.1, 2.4, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    const hb = HORNET_BOX;
    stamp(ctx, shadow ? 'hornet:s' : 'hornet', hb.w, hb.h, hb.ox, hb.oy, (c) => paintHornet(c, shadow));
    ctx.restore();
  }
  // Log v91: while it is firing, two streams of tracer out of the nose, the
  // enemy strafer's look (the rounds themselves are 'rounds' fx).
  if (a.shots && g.t - a.firedT < 0.22) {
    const nose = 34;
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(Math.atan2(a.dy, a.dx));
    ctx.strokeStyle = 'rgba(255,224,120,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 9]);
    ctx.lineDashOffset = -g.t * 600;
    for (const dy of [-6, 6]) {
      ctx.beginPath();
      ctx.moveTo(nose, dy);
      ctx.lineTo(nose + 200, dy * 3);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (g.t - a.firedT < 0.15) {
    const flick = Math.floor(g.t * 30) % 2;
    ctx.fillStyle = flick || !a.shots ? 'rgba(255,240,170,0.95)' : 'rgba(255,190,90,0.9)';
    star(ctx, a.x + a.dx * 40, a.y + a.dy * 40, 10);
  }
}

// ---------------------------------------------------------------------------
// Submarine

function drawSub(ctx: CanvasRenderingContext2D, g: Game, r: Raider): void {
  const { x, y } = r;
  // How much of the hull is above water (0..1), and the phase's progress.
  let up = 0;
  let p = 0;
  if (r.state === 'warn') p = r.t / SUB.warn;
  else if (r.state === 'surface') {
    p = r.t / SUB.surface;
    up = easeOut(p);
  } else if (r.state === 'fire') up = 1;
  else if (r.state === 'dive') {
    p = r.t / SUB.dive;
    up = 1 - easeIn(p);
  }
  // Rings spreading from the spot the whole time it is near the surface.
  for (let k = 0; k < 3; k++) {
    const u = (g.t * 0.9 + k / 3) % 1;
    ctx.strokeStyle = `rgba(200,230,240,${0.35 * (1 - u)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, 30 + u * 70, 12 + u * 28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (r.state === 'warn') {
    // Where it will come up: a red dashed ring that tightens and brightens.
    ctx.save();
    ctx.strokeStyle = `rgba(255,77,61,${0.25 + 0.55 * p})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 7]);
    ctx.lineDashOffset = -g.t * 30;
    ctx.beginPath();
    ctx.ellipse(x, y, 74 - 16 * p, 30 - 6 * p, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // A dark shape rising under the water.
    ctx.fillStyle = `rgba(3,10,14,${0.2 + 0.45 * p})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 40 + 14 * p, 9 + 4 * p, 0, 0, Math.PI * 2);
    ctx.fill();
    // The periscope cutting through, a foam feather and V-wake behind it.
    const px = x - 40 + 48 * p;
    ctx.strokeStyle = 'rgba(240,248,252,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(px - 46, y - 16);
    ctx.lineTo(px - 2, y);
    ctx.lineTo(px - 46, y + 16);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.ellipse(px + 2, y, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10181a';
    ctx.fillRect(px - 2.5, y - 16, 5, 15);
    ctx.fillStyle = Math.floor(g.t * 6) % 2 ? '#ff4d3d' : '#ffb0a8';
    ctx.fillRect(px - 3, y - 19, 6, 5);
    return;
  }
  // Foam around the hull as it breaks the surface, and again as it goes down.
  if (r.state === 'surface' || r.state === 'dive') {
    ctx.fillStyle = `rgba(235,245,250,${0.55 * (1 - Math.abs(up - 0.5) * 1.2)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 64, 20, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = Math.max(0, up);
  ctx.scale(0.85 + 0.15 * up, 0.85 + 0.15 * up);
  // Art round 3 (marked "needs detail"): a missile boat from the sprite
  // cache (art3.ts): the hull with its stern planes, the sail and its
  // planes, the raised missile deck, tiles, a red star, the sea washing
  // over the ends.
  const sb = LAUNCH_SUB_BOX;
  stamp(ctx, 'launchsub', sb.w, sb.h, sb.ox, sb.oy, paintLaunchSub);
  // The missile hatches, two rows aft of the sail: shut (a lid with its
  // hinge) until it fires, then open, the lids swung outboard and the tubes
  // glowing, the one firing now flaring.
  const firing = r.state === 'fire';
  const now = Math.floor(g.t * 8) % LAUNCH_SUB_HATCHES.length;
  LAUNCH_SUB_HATCHES.forEach((h, k) => {
    if (firing) {
      const out = h.y < 0 ? -1 : 1;
      ctx.fillStyle = '#4a5658';
      ctx.beginPath();
      ctx.ellipse(h.x, h.y + out * 4.6, 2.5, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
      const hot = k === now;
      ctx.fillStyle = hot ? '#ffd27a' : '#6b2c1c';
      ctx.beginPath();
      ctx.arc(h.x, h.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      if (hot) {
        ctx.fillStyle = 'rgba(255,170,80,0.45)';
        ctx.beginPath();
        ctx.arc(h.x, h.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#1c2525';
      ctx.beginPath();
      ctx.arc(h.x, h.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,190,195,0.45)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(h.x - 1.6, h.y);
      ctx.lineTo(h.x + 1.6, h.y);
      ctx.stroke();
    }
  });
  ctx.restore();
  // Water sheeting off as it rises: white streaks along the hull.
  if (r.state === 'surface') {
    ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - p)})`;
    ctx.lineWidth = 2;
    for (const dy of [-13, 13]) {
      ctx.beginPath();
      ctx.moveTo(x - 46, y + dy);
      ctx.lineTo(x + 46, y + dy);
      ctx.stroke();
    }
  }
  if (r.state === 'dive') {
    // Bubbles as it goes down.
    for (let k = 0; k < 6; k++) {
      const a = k * 1.7 + g.t * 3;
      ctx.fillStyle = `rgba(230,245,250,${0.6 * (1 - p)})`;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 40 * p, y + Math.sin(a) * 14 * p, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---------------------------------------------------------------------------
// Missile truck

function drawTruck(ctx: CanvasRenderingContext2D, g: Game, r: Raider): void {
  for (const puff of trailDust(r, g.t)) {
    const u = (g.t - puff.t) / 0.9;
    ctx.fillStyle = `rgba(190,165,120,${0.35 * (1 - u)})`;
    ctx.beginPath();
    ctx.arc(puff.x, puff.y, 6 + u * 14, 0, Math.PI * 2);
    ctx.fill();
  }
  // Launcher elevation 0..1 through raise / fire / lower.
  let elev = 0;
  if (r.kind === 'parade') {
    // Log v71: a parade truck raises its missile on the move (the ring
    // filling and the dashed line to its ship), then the rail comes down.
    const lift = r.lift ?? TRUCK.raise;
    if (r.state === 'raise') {
      elev = easeOut(Math.min(1, r.t / lift));
      const marked = paradeShip(g, r);
      if (marked) drawMarkLine(ctx, g, r, marked);
      drawRaiseRing(ctx, g, r, Math.min(1, r.t / lift), 44);
    } else if (r.state === 'lower') elev = 1 - easeIn(Math.min(1, r.t / FOE.parade.lower));
  } else if (r.state === 'raise') elev = easeOut(Math.min(1, r.t / TRUCK.raise));
  else if (r.state === 'fire') elev = 1;
  else if (r.state === 'lower') elev = 1 - easeIn(Math.min(1, r.t / TRUCK.lower));
  // Out of a tunnel it fades up from the dark; into one, it fades away.
  let fade = 1;
  if (onScreen(r.path[0])) fade = Math.min(fade, r.dist / 22);
  if (r.kind === 'runner' && onScreen(r.path[r.path.length - 1])) fade = Math.min(fade, (r.length - r.dist) / 22);
  fade = Math.max(0, Math.min(1, fade));
  if (fade <= 0) return;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(r.x, r.y);
  ctx.rotate(r.heading);
  ctx.scale(TRUCK_SCALE, TRUCK_SCALE);
  // Shadow, a pale halo so it stands off the dark ground, wheels, bed, cab.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(-22, -6, 46, 18);
  ctx.strokeStyle = 'rgba(240,228,190,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-25, -13, 51, 26, 5);
  ctx.stroke();
  // Art round 3 (marked "needs detail"): an 8x8 missile launcher from the
  // sprite cache (art3.ts): four axles, twin cabs either side of the
  // missile's nose, the engine deck, the erector rails, stowage, camouflage.
  const tb = MTRUCK_BOX;
  stamp(ctx, 'mtruck', tb.w, tb.h, tb.ox, tb.oy, paintMissileTruck);
  if (r.state === 'drive' || r.state === 'reverse') {
    // The tyres turning: their tread runs.
    const roll = (g.t * 14) % 1;
    ctx.fillStyle = 'rgba(170,165,140,0.5)';
    for (const wx of [-17.5, -9.5, 7.5, 15.5]) for (const s of [-1, 1]) ctx.fillRect(wx - 2.8 + roll * 1.7, s > 0 ? 8.2 : -11, 0.7, 2.8);
  }
  // Headlights forward; reversing lights aft while it backs out.
  ctx.fillStyle = 'rgba(255,240,190,0.9)';
  ctx.fillRect(24, -10, 1.6, 2.6);
  ctx.fillRect(24, 7.4, 1.6, 2.6);
  if (r.state === 'reverse') {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillRect(-24.6, -7, 1.6, 2.6);
    ctx.fillRect(-24.6, 4.4, 1.6, 2.6);
  }
  if (elev >= 0.05) {
    // Stopped to fire: the stabiliser jacks down, a pad each side.
    ctx.fillStyle = '#3a3828';
    ctx.strokeStyle = '#1b1a14';
    ctx.lineWidth = 0.6;
    for (const jx of [-19, 3.5]) for (const s of [-1, 1]) {
      ctx.fillRect(jx, s * 9.5 - 0.6, 2, 1.2 * s);
      ctx.beginPath();
      ctx.rect(jx - 1, s > 0 ? 10.6 : -12.6, 4, 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  // The missile lying on the bed while it drives: its nose between the
  // cabs, the enemy's red cone, its fins at the back, the clamps.
  if (elev < 0.05) {
    ctx.fillStyle = '#d6cfb2';
    ctx.strokeStyle = '#2a271c';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-20, -2.6);
    ctx.lineTo(9, -2.6);
    ctx.quadraticCurveTo(15, -2.4, 17, 0);
    ctx.quadraticCurveTo(15, 2.4, 9, 2.6);
    ctx.lineTo(-20, 2.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(-19.5, 0.6, 28, 1.8);
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(11, -2.3);
    ctx.quadraticCurveTo(15, -2.2, 17, 0);
    ctx.quadraticCurveTo(15, 2.2, 11, 2.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7d7457';
    ctx.beginPath();
    poly(ctx, [-15, -2.6, -19, -5, -21, -5, -20, -2.6], true);
    ctx.fill();
    ctx.fillStyle = '#3a3828';
    for (const cx of [-8, 3]) ctx.fillRect(cx, -3.4, 1.4, 6.8);
  }
  if (elev > 0.6) {
    // Raised: a red beacon blinks — this truck is about to fire.
    const blink = Math.floor(g.t * 8) % 2 === 0;
    ctx.fillStyle = blink ? '#ff4d3d' : '#7a1f17';
    ctx.beginPath();
    ctx.arc(14, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (elev >= 0.05) {
    // Raised, it stands up off the bed: drawn upright in screen space (a 3/4
    // view) with its shadow thrown across the ground, so the swing up from
    // lying flat to firing reads clearly from above.
    const back = 14 * TRUCK_SCALE;
    const pivot = { x: r.x - Math.cos(r.heading) * back, y: r.y - Math.sin(r.heading) * back };
    // (The missile on its erector to the truck's scale, ui/scale.ts.)
    const kt = sizeK('missileTruck');
    ctx.save();
    ctx.translate(pivot.x, pivot.y);
    ctx.scale(kt, kt);
    ctx.translate(-pivot.x, -pivot.y);
    const h = 36 * elev;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.save();
    ctx.translate(pivot.x, pivot.y);
    ctx.rotate(0.6);
    ctx.fillRect(0, -3, h * 1.3, 6);
    ctx.restore();
    // Art round 3: the erector's frame behind it, then the missile, a
    // shaded round body with its band, the red nose cone, the fins.
    const px = pivot.x;
    const py = pivot.y;
    ctx.fillStyle = '#4f4931';
    ctx.strokeStyle = '#1b1a14';
    ctx.lineWidth = 1;
    ctx.fillRect(px - 6, py - h * 0.86, 2, h * 0.86 + 2);
    ctx.fillRect(px + 4, py - h * 0.86, 2, h * 0.86 + 2);
    for (const k of [0.25, 0.6]) ctx.fillRect(px - 6, py - h * k - 1, 12, 2);
    const body = ctx.createLinearGradient(px - 4, 0, px + 4, 0);
    body.addColorStop(0, '#f1ead0');
    body.addColorStop(0.45, '#d6cfb2');
    body.addColorStop(1, '#8f876a');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(px - 4, py + 2);
    ctx.lineTo(px - 4, py - h + 7 * elev);
    ctx.quadraticCurveTo(px - 3.6, py - h - 1, px, py - h - 3 * elev);
    ctx.quadraticCurveTo(px + 3.6, py - h - 1, px + 4, py - h + 7 * elev);
    ctx.lineTo(px + 4, py + 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2a271c';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // The nose cone, red.
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(px - 3.8, py - h + 7 * elev);
    ctx.quadraticCurveTo(px - 3.4, py - h - 1, px, py - h - 3 * elev);
    ctx.quadraticCurveTo(px + 3.4, py - h - 1, px + 3.8, py - h + 7 * elev);
    ctx.closePath();
    ctx.fill();
    // The stage band, the fins at the base.
    ctx.fillStyle = '#5c5640';
    ctx.fillRect(px - 4, py - h * 0.45, 8, 1.6);
    ctx.fillStyle = '#7d7457';
    ctx.beginPath();
    poly(ctx, [px - 4, py - 6, px - 7.5, py - 1, px - 7.5, py + 2, px - 4, py + 2]);
    poly(ctx, [px + 4, py - 6, px + 7.5, py - 1, px + 7.5, py + 2, px + 4, py + 2]);
    ctx.fill();
    ctx.restore();
  }
  if (elev > 0.6) {
    // A ring around a raised launcher, like the bases' warning ring.
    ctx.strokeStyle = `rgba(255,77,61,${0.35 + 0.35 * Math.sin(g.t * 14)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 36 * sizeK('missileTruck'), 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------------
// Shapes

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const rr = k % 2 ? r * 0.4 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function easeOut(u: number): number {
  return 1 - (1 - u) * (1 - u);
}

function easeIn(u: number): number {
  return u * u;
}
