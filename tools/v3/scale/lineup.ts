// Sprite scale lineup (2026-12-22, the player's playtest note: "the heavy
// missile is wildly bigger than the launcher it comes from ... make sure
// it's all consistent"). Prints the size each enemy and launcher is drawn
// at in play (world px, nose along +x: length by width, opaque paint only,
// so shadows, smoke and glows don't count), measured with the game's own
// drawing code through a recording canvas (bboxCtx.ts).
//   npx vite-node tools/v3/scale/print.ts
// tests/v3/spriteScale.test.ts holds the heavy missile to its truck.

import { BBoxCtx, asCtx, size } from './bboxCtx';
import { HEAVY_SCALE, drawHeavyMissile } from '../../../src/v3/ui/heavyMissile';
import { paintMissileTruck, paintLaunchSub, paintTorpedo, paintB52 } from '../../../src/v3/ui/art3';
import { C130_SCALE, paintStrikeJet, paintH6, paintHornet, paintC130, paintPredator, paintStealthJet } from '../../../src/v3/ui/planes';
import { paintDestroyer, paintTender } from '../../../src/v3/ui/hulls';
import { missile } from '../../../src/v3/ui/render';

/** In-game draw scales of the stamped sprites (vectors.ts, foes.ts). */
const TRUCK_SCALE = 1.3;
const PLANE_SCALE = 1.35;

export interface Measured {
  name: string;
  length: number;
  width: number;
}

export function measure(name: string, draw: (c: CanvasRenderingContext2D) => void, k = 1): Measured {
  const b = new BBoxCtx();
  const ctx = asCtx(b);
  ctx.scale(k, k);
  draw(ctx);
  const s = size(b.solid);
  return { name, length: Math.round(s.w), width: Math.round(s.h) };
}

export function lineup(): Measured[] {
  return [
    measure('Missile Truck (launches heavies)', paintMissileTruck, TRUCK_SCALE),
    measure('Heavy cruise missile', (c) => drawHeavyMissile(c, 0, 0, 0, 1, 1, HEAVY_SCALE)),
    measure('Heavy cruise missile at 1:1 (before)', (c) => drawHeavyMissile(c, 0, 0, 0, 1, 1)),
    measure('Guided missile', (c) => missile(c, 0, 0, 0, 28, 6, '#fff', '#f00')),
    measure('Ballistic missile', (c) => missile(c, 0, 0, 0, 32, 7, '#fff', '#f00')),
    measure('Torpedo', (c) => paintTorpedo(c, false)),
    measure('Launch sub', paintLaunchSub),
    measure('Strike Jet', (c) => paintStrikeJet(c, false), PLANE_SCALE),
    measure('Missile Bomber', (c) => paintH6(c, false), PLANE_SCALE),
    measure('Stealth Strafer', (c) => paintStealthJet(c, false)),
    measure('Spotter Plane', (c) => paintPredator(c, false)),
    measure('Air Strike jet (yours)', (c) => paintHornet(c, false), PLANE_SCALE * 1.1),
    measure('Bomber Wing (yours)', (c) => paintB52(c, false)),
    measure('Supply Run plane (yours)', (c) => paintC130(c, false), C130_SCALE),
    measure('Supply Run plane at 1:1 (before)', (c) => paintC130(c, false)),
    measure('Frigate Escort (yours)', (c) => paintDestroyer(c, '#7fe9ff')),
    measure('Repair Ship', paintTender),
  ];
}
