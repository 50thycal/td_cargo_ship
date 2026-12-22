// Sprite scale lineup (2026-12-22, the player: "take a look at all the
// sprites and assets we have and compare them to one another and make sure
// they are all on the same scale"). Every unit in play, drawn with the
// game's own drawing code at its in-game size (world px, nose along +x),
// against the length the one scale (src/v3/ui/scale.ts) gives it. Measured
// through a recording canvas (bboxCtx.ts): opaque paint only, so shadows,
// smoke and glows don't count.
//   npx vite-node tools/v3/scale/print.ts
// tests/v3/spriteScale.test.ts holds every unit to the scale.

import { BBoxCtx, asCtx, size } from './bboxCtx';
import { HEAVY_SCALE, drawHeavyMissile } from '../../../src/v3/ui/heavyMissile';
import { paintMissileTruck, paintLaunchSub, paintTorpedo, paintB52 } from '../../../src/v3/ui/art3';
import { C130_SCALE, paintStrikeJet, paintH6, paintHornet, paintC130, paintPredator, paintStealthJet } from '../../../src/v3/ui/planes';
import { paintDestroyer, paintTender } from '../../../src/v3/ui/hulls';
import { drawGunship, missile, paintCruiserForLineup, paintFreighter } from '../../../src/v3/ui/render';
import { HIND_K, drawWarthog, paintB2, paintGrad, paintHind, paintIncendiary, paintScavenger, paintSub } from '../../../src/v3/ui/foes';
import { MINI_FLY, MOTHER_K, drawArmoredBody, drawAttackDrone, drawGuardDrone, drawMiniDrone, drawMotherDrone } from '../../../src/v3/ui/drones';
import { H6_SCALE, HORNET_SCALE, JET_SCALE, TRUCK_SCALE } from '../../../src/v3/ui/vectors';
import { drawMineShape } from '../../../src/v3/ui/features';
import { UNITS, drawnLength, sizeK, type UnitId } from '../../../src/v3/ui/scale';

export type Draw = (c: CanvasRenderingContext2D) => void;
const at = (k: number, d: Draw): Draw => (c) => {
  c.save();
  c.scale(k, k);
  d(c);
  c.restore();
};

/** Each unit, drawn as in play (nose along +x, at the origin). A missile's
 *  length is its body, nose to fins: its flame isn't part of it. */
export const DRAW: Record<UnitId, Draw> = {
  cruiser: paintCruiserForLineup,
  frigate: (c) => paintDestroyer(c, '#7fe9ff'),
  launchSub: paintLaunchSub,
  torpedoSub: (c) => paintSub(c, false),
  b52: (c) => paintB52(c, false),
  h6: at(H6_SCALE, (c) => paintH6(c, false)),
  c130: at(C130_SCALE, (c) => paintC130(c, false)),
  stealthBomber: at(1.15 * sizeK('stealthBomber'), (c) => paintB2(c, false)),
  hornet: at(HORNET_SCALE, (c) => paintHornet(c, false)),
  gunship: at(sizeK('gunship'), (c) => drawGunship(c, { t: 0 }, { id: 0, lean: 0, roll: 0 }, false)),
  attackHeli: at(HIND_K * sizeK('attackHeli'), (c) => paintHind(c, false)),
  diveBomber: (c) => drawWarthog(c, 0, 0, 0, 1.1 * sizeK('diveBomber'), 1, 1, '#8e979f', true, false),
  stealthJet: at(1.25 * sizeK('stealthJet'), (c) => paintStealthJet(c, false)),
  strikeJet: at(JET_SCALE, (c) => paintStrikeJet(c, false)),
  missileTruck: at(TRUCK_SCALE, paintMissileTruck),
  mothership: (c) => drawMotherDrone(c, 0, 0, 0, MOTHER_K, '#9fd0a8', 0),
  spotter: at(sizeK('spotter'), (c) => paintPredator(c, false)),
  supersonic: (c) => missile(c, 0, 0, 0, 34, 5, '#f4f1e8', '#ff8af0', false),
  heavy: (c) => drawHeavyMissile(c, 0, 0, 0, 1, 1, HEAVY_SCALE),
  rocketTruck: at(1.25 * sizeK('rocketTruck'), paintGrad),
  ballistic: (c) => missile(c, 0, 0, 0, 32, 7, '#fff', '#f00', false),
  cluster: (c) => missile(c, 0, 0, 0, 28, 8, '#ffd24a', '#f00', false),
  torpedo: (c) => paintTorpedo(c, false),
  hydra: (c) => missile(c, 0, 0, 0, 30, 7, '#e9d8ff', '#b07cff', false),
  cloud: at(1.35 * sizeK('cloud'), paintIncendiary),
  guided: (c) => missile(c, 0, 0, 0, 22, 5, '#fff', '#f00', false),
  drone: (c) => drawAttackDrone(c, 0, 0, 0, sizeK('drone'), '#cfd8dc', 0),
  sprinter: (c) => {
    // The sprint drone's paper dart (ui/foes.ts drawSprinter, drawn inline).
    c.fillStyle = '#f0a35e';
    c.beginPath();
    c.moveTo(14, 0);
    c.lineTo(-10, -10);
    c.lineTo(-6, 0);
    c.lineTo(-10, 10);
    c.closePath();
    c.fill();
    c.fillRect(-12, -2, 3, 4);
  },
  armored: (c) => drawArmoredBody(c, 0, 0, 0, 1.5 * sizeK('armored'), '#8a8f6a', 0),
  dart: (c) => missile(c, 0, 0, 0, 13, 4.5, '#f3e8ff', '#b07cff', false),
  scavenger: at(1.25 * sizeK('scavenger'), paintScavenger),
  heliRocket: (c) => missile(c, 0, 0, 0, 11, 4, '#f4e4dc', '#f00', false),
  guard: (c) => drawGuardDrone(c, 0, 0, 0, 0.62 * sizeK('guard'), '#fde68a', 0),
  mine: (c) => drawMineShape(c, 0, 0, sizeK('mine'), 0),
  minidrone: (c) => drawMiniDrone(c, 0, 0, 0, MINI_FLY, '#cfe8d2', 0),
  bomblet: (c) => {
    c.fillStyle = '#ffb44f';
    c.beginPath();
    c.arc(0, 0, 9 * sizeK('bomblet'), 0, Math.PI * 2);
    c.fill();
  },
};

/** Drawn off the scale on purpose (ui/scale.ts says why): shown beside the
 *  rest for reference. */
export const KEPT: Record<string, Draw> = {
  'Cargo ship (convoy)': (c) => paintFreighter(c, 0, false),
  'Repair Ship': paintTender,
};

export interface Measured {
  name: string;
  length: number;
  width: number;
}

export function measure(name: string, draw: Draw, k = 1): Measured {
  const b = new BBoxCtx();
  const ctx = asCtx(b);
  ctx.scale(k, k);
  draw(ctx);
  const s = size(b.solid);
  return { name, length: Math.round(s.w), width: Math.round(s.h) };
}

export interface Row extends Measured {
  id: UnitId;
  model: string;
  m: number;
  /** The length the one scale gives it (world px). */
  target: number;
  /** Its drawn length before 2026-12-22's pass. */
  was: number;
}

/** Every unit: its drawn size now, the length the scale gives it, and its
 *  drawn length before. */
export function lineup(): Row[] {
  return (Object.keys(UNITS) as UnitId[]).map((id) => {
    const u = UNITS[id];
    const m = measure(u.name, DRAW[id]);
    return { ...m, id, model: u.model, m: u.m, target: Math.round(drawnLength(u.m)), was: u.was };
  });
}
