// A stand-in for CanvasRenderingContext2D that draws nothing and records the
// extent of what would be painted: every fill, stroke, rect, image and arc,
// through the current transform. `solid` holds only paint at least half
// opaque (globalAlpha x the colour's own alpha), so a faint shadow, smoke or
// glow doesn't count towards a sprite's size; `all` holds everything.
// Used by tools/v3/scale/lineup.ts and tests/v3/spriteScale.test.ts to
// measure each sprite at its in-game size without a browser (a gradient
// counts as opaque as its most opaque stop).

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

type M = [number, number, number, number, number, number];

/** A gradient's opacity: its most opaque stop. */
class Grad {
  alpha = 0;
  addColorStop(_at: number, colour: string): void {
    this.alpha = Math.max(this.alpha, alphaOf(colour));
  }
}

function alphaOf(style: unknown): number {
  if (style instanceof Grad) return style.alpha;
  if (typeof style !== 'string') return 1; // patterns
  const s = style.trim().toLowerCase();
  if (s === 'transparent') return 0;
  const m = s.match(/^rgba?\(([^)]*)\)$/) ?? s.match(/^hsla?\(([^)]*)\)$/);
  if (m) {
    const parts = m[1].split(/[,/\s]+/).filter(Boolean);
    if (parts.length >= 4) {
      const a = parts[3];
      return a.endsWith('%') ? Number(a.slice(0, -1)) / 100 : Number(a);
    }
    return 1;
  }
  if (/^#[0-9a-f]{8}$/.test(s)) return parseInt(s.slice(7, 9), 16) / 255;
  if (/^#[0-9a-f]{4}$/.test(s)) return parseInt(s[4] + s[4], 16) / 255;
  return 1;
}

export class BBoxCtx {
  solid: Box | null = null;
  all: Box | null = null;
  /** Every paint, in order: its extent and how opaque it is. */
  ops: { box: Box; alpha: number }[] = [];
  globalAlpha = 1;
  fillStyle: unknown = '#000';
  strokeStyle: unknown = '#000';
  lineWidth = 1;
  lineCap = 'butt';
  lineJoin = 'miter';
  font = '10px sans-serif';
  textAlign = 'start';
  textBaseline = 'alphabetic';
  globalCompositeOperation = 'source-over';
  shadowBlur = 0;
  shadowColor = 'transparent';
  shadowOffsetX = 0;
  shadowOffsetY = 0;
  filter = 'none';
  lineDashOffset = 0;
  imageSmoothingEnabled = true;
  miterLimit = 10;
  private m: M = [1, 0, 0, 1, 0, 0];
  private stack: { m: M; ga: number; fs: unknown; ss: unknown; lw: number; gco: string }[] = [];
  private path: [number, number][] = [];
  private cur: [number, number] = [0, 0];
  private start: [number, number] = [0, 0];
  canvas = { width: 2000, height: 2000 };

  reset(): void {
    this.solid = null;
    this.all = null;
    this.ops = [];
  }

  private tp(x: number, y: number): [number, number] {
    const [a, b, c, d, e, f] = this.m;
    return [a * x + c * y + e, b * x + d * y + f];
  }
  private grow(pts: [number, number][], alpha: number, pad = 0): void {
    if (this.globalCompositeOperation === 'destination-out' || this.globalCompositeOperation === 'destination-in') return;
    if (!pts.length || alpha <= 0.02) return;
    const op: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const [x, y] of pts) {
      op.x0 = Math.min(op.x0, x - pad);
      op.y0 = Math.min(op.y0, y - pad);
      op.x1 = Math.max(op.x1, x + pad);
      op.y1 = Math.max(op.y1, y + pad);
    }
    this.ops.push({ box: op, alpha });
    const add = (key: 'solid' | 'all') => {
      for (const [x, y] of pts) {
        const b = this[key];
        if (!b) this[key] = { x0: x - pad, y0: y - pad, x1: x + pad, y1: y + pad };
        else {
          b.x0 = Math.min(b.x0, x - pad);
          b.y0 = Math.min(b.y0, y - pad);
          b.x1 = Math.max(b.x1, x + pad);
          b.y1 = Math.max(b.y1, y + pad);
        }
      }
    };
    add('all');
    if (alpha >= 0.5) add('solid');
  }
  private scaleNow(): number {
    const [a, b] = this.m;
    return Math.hypot(a, b);
  }

  save(): void {
    this.stack.push({ m: [...this.m] as M, ga: this.globalAlpha, fs: this.fillStyle, ss: this.strokeStyle, lw: this.lineWidth, gco: this.globalCompositeOperation });
  }
  restore(): void {
    const s = this.stack.pop();
    if (!s) return;
    this.m = s.m;
    this.globalAlpha = s.ga;
    this.fillStyle = s.fs;
    this.strokeStyle = s.ss;
    this.lineWidth = s.lw;
    this.globalCompositeOperation = s.gco;
  }
  translate(x: number, y: number): void {
    this.transform(1, 0, 0, 1, x, y);
  }
  rotate(r: number): void {
    const c = Math.cos(r);
    const s = Math.sin(r);
    this.transform(c, s, -s, c, 0, 0);
  }
  scale(x: number, y: number): void {
    this.transform(x, 0, 0, y, 0, 0);
  }
  transform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    const [A, B, C, D, E, F] = this.m;
    this.m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F];
  }
  setTransform(a: number | DOMMatrix2DInit = 1, b = 0, c = 0, d = 1, e = 0, f = 0): void {
    if (typeof a === 'object') {
      const o = a as { a?: number; b?: number; c?: number; d?: number; e?: number; f?: number };
      this.m = [o.a ?? 1, o.b ?? 0, o.c ?? 0, o.d ?? 1, o.e ?? 0, o.f ?? 0];
    } else this.m = [a, b, c, d, e, f];
  }
  resetTransform(): void {
    this.m = [1, 0, 0, 1, 0, 0];
  }
  getTransform(): { a: number; b: number; c: number; d: number; e: number; f: number } {
    const [a, b, c, d, e, f] = this.m;
    return { a, b, c, d, e, f };
  }

  beginPath(): void {
    this.path = [];
  }
  moveTo(x: number, y: number): void {
    this.cur = [x, y];
    this.start = [x, y];
    this.path.push(this.tp(x, y));
  }
  lineTo(x: number, y: number): void {
    this.cur = [x, y];
    this.path.push(this.tp(x, y));
  }
  closePath(): void {
    this.cur = this.start;
  }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void {
    const [x0, y0] = this.cur;
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      const u = 1 - t;
      this.path.push(this.tp(u * u * x0 + 2 * u * t * cx + t * t * x, u * u * y0 + 2 * u * t * cy + t * t * y));
    }
    this.cur = [x, y];
  }
  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): void {
    const [x0, y0] = this.cur;
    for (let i = 1; i <= 10; i++) {
      const t = i / 10;
      const u = 1 - t;
      this.path.push(this.tp(u * u * u * x0 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x, u * u * u * y0 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * y));
    }
    this.cur = [x, y];
  }
  arcTo(x1: number, y1: number, x2: number, y2: number): void {
    this.lineTo(x1, y1);
    this.lineTo(x2, y2);
  }
  arc(x: number, y: number, r: number, a0 = 0, a1 = Math.PI * 2, ccw = false): void {
    this.ellipse(x, y, r, r, 0, a0, a1, ccw);
  }
  ellipse(x: number, y: number, rx: number, ry: number, rot = 0, a0 = 0, a1 = Math.PI * 2, ccw = false): void {
    let span = a1 - a0;
    if (ccw) span = -((a0 - a1) % (Math.PI * 2) || Math.PI * 2);
    if (Math.abs(span) > Math.PI * 2) span = Math.sign(span) * Math.PI * 2;
    const n = 24;
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    for (let i = 0; i <= n; i++) {
      const a = a0 + (span * i) / n;
      const ex = Math.cos(a) * rx;
      const ey = Math.sin(a) * ry;
      const px = x + ex * cr - ey * sr;
      const py = y + ex * sr + ey * cr;
      if (i === 0 && this.path.length === 0) this.start = [px, py];
      this.path.push(this.tp(px, py));
      this.cur = [px, py];
    }
  }
  rect(x: number, y: number, w: number, h: number): void {
    this.path.push(this.tp(x, y), this.tp(x + w, y), this.tp(x + w, y + h), this.tp(x, y + h));
    this.cur = [x, y];
  }
  roundRect(x: number, y: number, w: number, h: number): void {
    this.rect(x, y, w, h);
  }
  fill(): void {
    this.grow(this.path, this.globalAlpha * alphaOf(this.fillStyle));
  }
  stroke(): void {
    this.grow(this.path, this.globalAlpha * alphaOf(this.strokeStyle), (this.lineWidth * this.scaleNow()) / 2);
  }
  clip(): void {}
  fillRect(x: number, y: number, w: number, h: number): void {
    this.grow([this.tp(x, y), this.tp(x + w, y), this.tp(x + w, y + h), this.tp(x, y + h)], this.globalAlpha * alphaOf(this.fillStyle));
  }
  strokeRect(x: number, y: number, w: number, h: number): void {
    this.grow([this.tp(x, y), this.tp(x + w, y), this.tp(x + w, y + h), this.tp(x, y + h)], this.globalAlpha * alphaOf(this.strokeStyle), (this.lineWidth * this.scaleNow()) / 2);
  }
  clearRect(): void {}
  fillText(_t: string, x: number, y: number): void {
    this.grow([this.tp(x, y)], this.globalAlpha * alphaOf(this.fillStyle));
  }
  strokeText(): void {}
  measureText(t: string): { width: number } {
    return { width: t.length * 6 };
  }
  drawImage(img: unknown, ...args: number[]): void {
    let x = 0, y = 0, w = 0, h = 0;
    const im = img as { width?: number; height?: number };
    if (args.length === 2) [x, y, w, h] = [args[0], args[1], im.width ?? 0, im.height ?? 0];
    else if (args.length === 4) [x, y, w, h] = args;
    else if (args.length === 8) [x, y, w, h] = args.slice(4);
    this.grow([this.tp(x, y), this.tp(x + w, y), this.tp(x + w, y + h), this.tp(x, y + h)], this.globalAlpha);
  }
  setLineDash(): void {}
  getLineDash(): number[] {
    return [];
  }
  createLinearGradient(): Grad {
    return new Grad();
  }
  createRadialGradient(): Grad {
    return new Grad();
  }
  createConicGradient(): Grad {
    return new Grad();
  }
  createPattern(): null {
    return null;
  }
  isPointInPath(): boolean {
    return false;
  }
}

export function asCtx(b: BBoxCtx): CanvasRenderingContext2D {
  return b as unknown as CanvasRenderingContext2D;
}

export function size(b: Box | null): { w: number; h: number } {
  return b ? { w: +(b.x1 - b.x0).toFixed(1), h: +(b.y1 - b.y0).toFixed(1) } : { w: 0, h: 0 };
}
