// Pack ice on the water (log v104, sim/ice.ts): the same floes the sim
// shoves mines and subs with, drawn where the sim has them, fading out as
// a floe drifts towards a lane or the shore (where the sim drops it).

import type { Game } from '../sim/game';
import { floeOpen, floeX, iceField } from '../sim/ice';

const FILL = 'rgba(150,178,198,0.30)';
const EDGE = 'rgba(210,230,245,0.25)';

export function drawIce(ctx: CanvasRenderingContext2D, g: Game): void {
  const field = iceField(g.map);
  if (!field.length) return;
  ctx.save();
  ctx.lineWidth = 1.2;
  ctx.fillStyle = FILL;
  ctx.strokeStyle = EDGE;
  for (const f of field) {
    const x = floeX(f, g.t);
    const a = floeOpen(f, x);
    if (a <= 0) continue;
    ctx.globalAlpha = a;
    ctx.beginPath();
    f.shape.forEach((s, i) => {
      const px = x + Math.cos(s.a) * f.rad * s.k;
      const py = f.y + Math.sin(s.a) * f.rad * s.k * 0.8;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
