// Art round 1 (docs/design/v3-art-redraw-r1.md): a sprite cache for the
// static parts of the redrawn units. A unit's fixed detail (panel lines,
// shading, fittings) is painted once into an offscreen canvas at the screen's
// pixel scale and stamped each frame with one drawImage, so the extra detail
// costs no more per frame than the old flat shapes did (dozens of drones on a
// phone at 60 fps). What moves (rotors, props, flames, rings, the launcher's
// raise) is still drawn live on top.

interface Sprite {
  canvas: HTMLCanvasElement;
  /** Device pixels per world unit it was painted at. */
  s: number;
}
const sprites = new Map<string, Sprite>();
const MAX_SPRITES = 256;
let spritesOn = true;

/** Test hook: paint the units directly again (no sprite cache). */
export function setSprites(on: boolean): void {
  spritesOn = on;
}

/**
 * Stamp a cached picture at the current origin, in the current (rotated,
 * scaled) frame. The picture covers x in [-ox, w - ox] and y in [-oy, h - oy]
 * (world units); `paint` draws it about that origin. `key` names everything
 * the picture depends on (kind, fill, variant). Without a DOM (unit tests) or
 * with the cache off, `paint` draws straight onto `ctx`.
 */
export function stamp(
  ctx: CanvasRenderingContext2D,
  key: string,
  w: number,
  h: number,
  ox: number,
  oy: number,
  paint: (c: CanvasRenderingContext2D) => void,
): void {
  if (!spritesOn || typeof document === 'undefined' || typeof ctx.getTransform !== 'function') {
    paint(ctx);
    return;
  }
  const m = ctx.getTransform();
  // The frame's pixel scale, rounded up to a step so a slow zoom doesn't
  // repaint every frame; a touch over 1:1 keeps it crisp.
  const raw = Math.hypot(m.a, m.b);
  if (!(raw > 0)) return;
  const s = Math.min(8, Math.ceil(raw * 4) / 4);
  const id = `${key}@${s}`;
  let sp = sprites.get(id);
  if (!sp) {
    const c = document.createElement('canvas');
    const pad = 2;
    c.width = Math.ceil(w * s) + pad * 2;
    c.height = Math.ceil(h * s) + pad * 2;
    const cx = c.getContext('2d');
    if (!cx) {
      paint(ctx);
      return;
    }
    cx.setTransform(s, 0, 0, s, ox * s + pad, oy * s + pad);
    paint(cx);
    if (sprites.size >= MAX_SPRITES) sprites.clear();
    sp = { canvas: c, s };
    sprites.set(id, sp);
  }
  const pad = 2 / sp.s;
  ctx.drawImage(sp.canvas, -ox - pad, -oy - pad, sp.canvas.width / sp.s, sp.canvas.height / sp.s);
}

/** A closed polygon from flat [x, y, x, y, ...] points, mirrored across the
 *  x axis when `mirror` (the points then run down one side, nose to tail). */
export function poly(ctx: CanvasPath, pts: readonly number[], mirror = false): void {
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  if (mirror) for (let i = pts.length - 2; i >= 0; i -= 2) ctx.lineTo(pts[i], -pts[i + 1]);
  ctx.closePath();
}
