// Art round 2 (docs/design/v3-art-redraw-r2.md): the ships the player
// marked in art review round 2, painted for the sprite cache (art.ts) in the
// round-1 style: top-down, flat vector, panel lines and a few shading planes
// (the light from the upper left, the far side a shade darker). Each painter
// draws one hull about its centre, bow along +x, inside the footprint of the
// shape it replaces. What moves (the destroyer's gun, the tender's lights and
// welding, smoke, wakes) is drawn live by the callers.
//
//   paintDestroyer   the player's Frigate Escort (an Arleigh Burke-style
//                    destroyer: VLS forward and aft, angular superstructure,
//                    mast, two stacks, hangar and helo deck aft)
//   paintSupertanker the player's convoy supertanker (a modern crude carrier)
//   paintTender      the enemy Repair Ship (a repair tender: work deck,
//                    gantry, crane, spares, fenders)

import { poly } from './art';

/** Thin lines from flat [x0, y0, x1, y1, ...] segments. */
function lines(c: CanvasRenderingContext2D, segs: readonly number[], style: string, w: number): void {
  c.strokeStyle = style;
  c.lineWidth = w;
  c.beginPath();
  for (let i = 0; i < segs.length; i += 4) {
    c.moveTo(segs[i], segs[i + 1]);
    c.lineTo(segs[i + 2], segs[i + 3]);
  }
  c.stroke();
}

/** A grid of missile cells: a dark block, each hatch a square with a lit
 *  edge. */
function vls(c: CanvasRenderingContext2D, x0: number, x1: number, y0: number, y1: number, cols: number, rows: number): void {
  c.fillStyle = '#2f3943';
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  const cw = (x1 - x0) / cols;
  const rh = (y1 - y0) / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const x = x0 + i * cw + 0.35;
      const y = y0 + j * rh + 0.35;
      c.fillStyle = '#56636f';
      c.fillRect(x, y, cw - 0.7, rh - 0.7);
      c.fillStyle = 'rgba(255,255,255,0.16)';
      c.fillRect(x, y, cw - 0.7, 0.35);
    }
  }
}

// --- The Frigate Escort: an Arleigh Burke-style destroyer --------------------

/** Footprint: x -74..78, y -12..12 (the old frigate's). */
export const DESTROYER_BOX = { w: 160, h: 32, ox: 78, oy: 16 };
/** Where its gun turns (frame units): the caller draws the mount live. */
export const DESTROYER_GUN = { x: 50, y: 0 };
const DD = {
  deck: '#46525d',
  house: '#8796a3',
  houseHi: '#a3b1bd',
  stack: '#66737f',
  flight: '#36414b',
};
const DD_HULL = [78, 0, 70, -4.2, 58, -9, 44, -11.8, 30, -12, -52, -12, -66, -11.2, -74, -10.2, -74, 0];

export function paintDestroyer(c: CanvasRenderingContext2D, edge: string): void {
  c.lineJoin = 'round';
  c.fillStyle = DD.deck;
  c.beginPath();
  poly(c, DD_HULL, true);
  c.fill();
  c.save();
  c.clip();
  // The far side in shade; a deck-edge walk along the near rail.
  c.fillStyle = 'rgba(0,0,0,0.17)';
  c.fillRect(-76, 0, 156, 14);
  // The flight deck aft, its edge lines, the landing circle and line.
  c.fillStyle = DD.flight;
  c.fillRect(-76, -12, 23.5, 24);
  c.strokeStyle = 'rgba(240,244,248,0.75)';
  c.lineWidth = 0.6;
  c.beginPath();
  c.arc(-63, 0, 6.2, 0, Math.PI * 2);
  c.moveTo(-73.5, 0);
  c.lineTo(-53.5, 0);
  c.moveTo(-73, -9.6);
  c.lineTo(-53, -9.6);
  c.moveTo(-73, 9.6);
  c.lineTo(-53, 9.6);
  c.stroke();
  c.fillStyle = 'rgba(250,204,21,0.8)';
  c.fillRect(-53.4, -9.6, 0.8, 19.2);
  c.restore();
  // The forecastle: anchor chains from the windlasses to the hawse pipes,
  // the breakwater, the jackstaff.
  lines(c, [62, -2.6, 70.5, -3.4, 62, 2.6, 70.5, 3.4], 'rgba(20,24,28,0.7)', 0.8);
  c.fillStyle = '#2b333b';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.arc(61.5, s * 2.6, 1.2, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = 'rgba(203,213,225,0.55)';
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(57, -8.4);
  c.lineTo(60.5, 0);
  c.lineTo(57, 8.4);
  c.stroke();
  // The gun's foundation ring (the mount itself turns, drawn live).
  c.fillStyle = '#3a4550';
  c.beginPath();
  c.arc(DESTROYER_GUN.x, 0, 7, 0, Math.PI * 2);
  c.fill();
  // The forward missile cells.
  vls(c, 28.5, 41.5, -6.4, 6.4, 8, 4);
  // The raised blocks' shadows on the deck (the light from the upper left).
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.beginPath();
  poly(c, [27.5, -2.2, 24, -8.4, -3.8, -8.4, -3.8, 11, 23.5, 11, 27.5, 4.6]);
  c.rect(-34.8, -6.8, 14.5, 16);
  c.rect(-51.3, -8.8, 6.5, 20);
  c.fill();
  // The superstructure: the angular deckhouse, the bridge on it, the
  // bridge wings; the radar faces on its forward corners.
  c.fillStyle = DD.house;
  c.beginPath();
  poly(c, [26.5, -3.4, 22.5, -9.6, -5, -9.6], true);
  c.fill();
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.beginPath();
  poly(c, [26.5, 0, 26.5, 3.4, 22.5, 9.6, -5, 9.6, -5, 0]);
  c.fill();
  c.strokeStyle = 'rgba(20,26,32,0.6)';
  c.lineWidth = 0.5;
  c.beginPath();
  poly(c, [26.5, -3.4, 22.5, -9.6, -5, -9.6], true);
  c.stroke();
  c.fillStyle = DD.houseHi;
  c.beginPath();
  poly(c, [24, -2.4, 20.8, -7, 8, -7], true);
  c.fill();
  c.stroke();
  c.fillStyle = 'rgba(0,0,0,0.12)';
  c.fillRect(8, 0, 16, 7);
  c.fillStyle = '#9fb0bf';
  c.fillRect(17.4, -11.4, 2.2, 22.8);
  // The bridge windows round the front, a glint.
  c.strokeStyle = '#1d2630';
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(20.6, -6.7);
  c.lineTo(23.6, -2.3);
  c.lineTo(23.6, 2.3);
  c.lineTo(20.6, 6.7);
  c.stroke();
  c.strokeStyle = 'rgba(160,205,235,0.6)';
  c.lineWidth = 0.4;
  c.beginPath();
  c.moveTo(21.2, -5.6);
  c.lineTo(23.2, -2.6);
  c.stroke();
  for (const s of [-1, 1]) {
    c.save();
    c.translate(24.2, s * 6.8);
    c.rotate(s * -0.98);
    c.fillStyle = '#26303a';
    c.beginPath();
    poly(c, [-2.8, -0.9, 2.8, -0.9, 3.4, 0, 2.8, 0.9, -2.8, 0.9, -3.4, 0]);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.fillRect(-2.8, -0.9, 5.6, 0.4);
    c.restore();
  }
  // The close-in weapon on its tub over the bow end of the house.
  c.fillStyle = '#5b6874';
  c.beginPath();
  c.arc(27.6, 0, 2.6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#f1f5f9';
  c.beginPath();
  c.arc(27.9, 0, 1.7, 0, Math.PI * 2);
  c.fill();
  // The mast: a tripod with its yard and a radar on top.
  c.fillStyle = '#2b343d';
  c.beginPath();
  poly(c, [9, 0, 3.4, -3.6, 3.4, 3.6]);
  c.fill();
  lines(c, [5.4, -7.6, 5.4, 7.6], '#2b343d', 1);
  c.fillStyle = '#d7dee5';
  c.fillRect(4.6, -2.4, 1.8, 4.8);
  // The forward stack: angular, its uptakes.
  c.fillStyle = DD.stack;
  c.beginPath();
  poly(c, [-1.5, -3.8, -3, -5, -9.5, -5, -10.5, -3.8, -10.5, 3.8, -9.5, 5, -3, 5, -1.5, 3.8]);
  c.fill();
  c.fillStyle = '#14191e';
  for (const y of [-3.4, -0.9, 1.6]) c.fillRect(-8.6, y, 5.6, 1.8);
  // Amidships: the boats on their davits, the Harpoon canisters crossed.
  for (const s of [-1, 1]) {
    c.fillStyle = '#e2e8f0';
    c.beginPath();
    c.roundRect(-20, s * 9.2 - 1.5, 7, 3, 1.4);
    c.fill();
    c.fillStyle = '#f97316';
    c.fillRect(-18.5, s * 9.2 - 0.6, 4, 1.2);
  }
  c.fillStyle = '#5a6672';
  for (const s of [-1, 1]) {
    c.save();
    c.translate(-15.5, s * 3.6);
    c.rotate(s * 0.55);
    c.fillRect(-4.5, -1.6, 9, 3.2);
    lines(c, [-4.5, -0.8, 4.5, -0.8, -4.5, 0, 4.5, 0, -4.5, 0.8, 4.5, 0.8], 'rgba(0,0,0,0.35)', 0.3);
    c.restore();
  }
  // The aft deckhouse with the aft stack on it.
  c.fillStyle = DD.house;
  c.fillRect(-36, -8, 14.5, 16);
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.fillRect(-36, 0, 14.5, 8);
  c.fillStyle = DD.stack;
  c.beginPath();
  poly(c, [-23.5, -3.8, -25, -5, -31.5, -5, -32.5, -3.8, -32.5, 3.8, -31.5, 5, -25, 5, -23.5, 3.8]);
  c.fill();
  c.fillStyle = '#14191e';
  for (const y of [-3.4, -0.9, 1.6]) c.fillRect(-30.6, y, 5.6, 1.8);
  // The aft missile cells.
  vls(c, -45, -37.5, -6.4, 6.4, 4, 4);
  // The hangar: its roof, the doors aft, the aft close-in weapon.
  c.fillStyle = DD.house;
  c.fillRect(-52.5, -10, 6.5, 20);
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.fillRect(-52.5, 0, 6.5, 10);
  lines(c, [-52.5, -9, -52.5, -0.4, -52.5, 0.4, -52.5, 9], '#26303a', 1.2);
  c.fillStyle = '#f1f5f9';
  c.beginPath();
  c.arc(-48.6, 0, 1.7, 0, Math.PI * 2);
  c.fill();
  // The hull number on the bow, the outline last.
  c.fillStyle = 'rgba(241,245,249,0.85)';
  c.font = '700 5px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.save();
  c.translate(66, 0);
  c.rotate(Math.PI / 2);
  c.fillText('68', 0, 0);
  c.restore();
  c.strokeStyle = edge;
  c.lineWidth = 2;
  c.beginPath();
  poly(c, DD_HULL, true);
  c.stroke();
}

/** The gun mount, live: a faceted turret and its barrel toward `aim`. */
export function destroyerGun(ctx: CanvasRenderingContext2D, aim: number): void {
  const { x, y } = DESTROYER_GUN;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(aim);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.lineTo(24, 0);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  poly(ctx, [7, -2.6, 3.6, -5.6, -5, -5.6, -6.2, -4, -6.2, 4, -5, 5.6, 3.6, 5.6, 7, 2.6]);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  poly(ctx, [7, 0, 7, 2.6, 3.6, 5.6, -5, 5.6, -6.2, 4, -6.2, 0]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,41,59,0.5)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(3.6, -5.6);
  ctx.lineTo(3.6, 5.6);
  ctx.stroke();
  ctx.restore();
}

// --- The supertanker: a modern crude carrier ---------------------------------

/** Footprint: x -70..70, y -16..16 (the VIP hull, shipHull(true)). */
export const TANKER_BOX = { w: 148, h: 40, ox: 74, oy: 20 };
const TL = 70;
const TB = 16;
function tankerHull(p: CanvasPath): void {
  p.moveTo(-TL, -TB + 2);
  p.quadraticCurveTo(-TL, -TB, -TL + 2, -TB);
  p.lineTo(TL - 18, -TB);
  p.bezierCurveTo(TL - 6, -TB, TL, -TB * 0.55, TL, 0);
  p.bezierCurveTo(TL, TB * 0.55, TL - 6, TB, TL - 18, TB);
  p.lineTo(-TL + 2, TB);
  p.quadraticCurveTo(-TL, TB, -TL, TB - 2);
  p.closePath();
}

export function paintSupertanker(c: CanvasRenderingContext2D, hull: string, edge: string, edgeW: number): void {
  c.lineJoin = 'round';
  c.fillStyle = hull;
  c.beginPath();
  tankerHull(c);
  c.fill();
  c.save();
  c.clip();
  // The cargo deck: the red of a crude carrier, its far side in shade.
  c.fillStyle = '#7a2e26';
  c.fillRect(-TL + 15, -TB + 1.8, 2 * TL - 27, 2 * TB - 3.6);
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.fillRect(-TL, 0, 2 * TL, TB);
  // The forecastle, raised and grey.
  c.fillStyle = '#4a545e';
  c.beginPath();
  c.moveTo(TL - 12, -TB);
  c.lineTo(TL + 2, -TB);
  c.lineTo(TL + 2, TB);
  c.lineTo(TL - 12, TB);
  c.quadraticCurveTo(TL - 14.5, 0, TL - 12, -TB);
  c.fill();
  c.restore();
  // The tank boundaries: six pairs of tanks, a hatch at each corner.
  const x0 = -TL + 16;
  const x1 = TL - 13;
  const n = 6;
  const tw = (x1 - x0) / n;
  lines(c, Array.from({ length: n - 1 }, (_, i) => [x0 + (i + 1) * tw, -TB + 2, x0 + (i + 1) * tw, TB - 2]).flat(), 'rgba(0,0,0,0.25)', 0.6);
  for (let i = 0; i < n; i++) {
    for (const s of [-1, 1]) {
      const hx = x0 + i * tw + tw * 0.3;
      c.fillStyle = '#5e231d';
      c.beginPath();
      c.arc(hx, s * (TB - 5), 1.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,220,190,0.35)';
      c.beginPath();
      c.arc(hx - 0.3, s * (TB - 5) - 0.3, 0.6, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#9a3d33';
      c.fillRect(x0 + i * tw + tw * 0.62, s * (TB - 4.4) - 1, 2.2, 2);
    }
  }
  // The cargo pipelines along the deck, the vapour line beside them.
  lines(
    c,
    [x0, 1.6, x1, 1.6, x0, 3.2, x1, 3.2, x0, 4.8, x1, 4.8, x0, 6.4, x1 - 6, 6.4],
    '#d8c7a0',
    0.8,
  );
  lines(c, [x0, 1.6 + 0.35, x1, 1.6 + 0.35, x0, 4.8 + 0.35, x1, 4.8 + 0.35], 'rgba(0,0,0,0.25)', 0.3);
  lines(c, [x0, -5.2, x1, -5.2], '#b9a77f', 0.9);
  // The catwalk: a raised walkway from the house to the forecastle, its
  // cross-ties.
  c.fillStyle = '#cfd4d8';
  c.fillRect(x0 - 1, -2.6, x1 - x0 + 2, 1.7);
  const ties: number[] = [];
  for (let x = x0 + 2; x < x1; x += 3.5) ties.push(x, -2.6, x, -0.9);
  lines(c, ties, 'rgba(60,66,72,0.55)', 0.35);
  c.fillStyle = 'rgba(0,0,0,0.25)';
  c.fillRect(x0 - 1, -0.9, x1 - x0 + 2, 0.6);
  // The midship manifold: the crossover pipes out to both rails, their
  // valves, the hose cranes either side.
  const mx = -2;
  lines(c, [mx - 3, -TB + 2.4, mx - 3, TB - 2.4, mx - 1, -TB + 2.4, mx - 1, TB - 2.4, mx + 1, -TB + 2.4, mx + 1, TB - 2.4, mx + 3, -TB + 2.4, mx + 3, TB - 2.4], '#e6d7b2', 0.9);
  c.fillStyle = '#2f6f4f';
  for (const s of [-1, 1]) for (const dx of [-3, -1, 1, 3]) c.fillRect(mx + dx - 0.8, s * (TB - 3) - 0.8, 1.6, 1.6);
  c.fillStyle = '#5c4a2e';
  c.fillRect(mx - 4.5, -1.8, 9, 3.6);
  for (const s of [-1, 1]) {
    c.fillStyle = '#e8e4da';
    c.beginPath();
    c.arc(mx + 8, s * (TB - 4), 1.8, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#e8e4da';
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(mx + 8, s * (TB - 4));
    c.lineTo(mx - 6, s * (TB - 2.6));
    c.stroke();
    c.fillStyle = '#1b1b1b';
    c.fillRect(mx - 6.6, s * (TB - 2.6) - 0.5, 1.2, 1);
  }
  // A store house and the foremast at the fore end of the deck.
  c.fillStyle = '#d4d0c4';
  c.fillRect(x1 - 4.5, -4.5, 4, 9);
  c.fillStyle = 'rgba(0,0,0,0.15)';
  c.fillRect(x1 - 4.5, 0, 4, 4.5);
  c.fillStyle = '#e8e4da';
  c.beginPath();
  c.arc(TL - 8, 0, 1.1, 0, Math.PI * 2);
  c.fill();
  // The forecastle's windlasses and bitts.
  c.fillStyle = '#8d969e';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.arc(TL - 5.5, s * 4.5, 1.6, 0, Math.PI * 2);
    c.fill();
    c.fillRect(TL - 11, s * 9 - 0.8, 2.6, 1.6);
  }
  // The house aft: the accommodation block, its roof, the bridge wings out
  // to the rails, the windows along its front, the funnel, the lifeboat.
  const hx0 = -TL + 2;
  const hx1 = -TL + 14;
  c.fillStyle = '#e8e4da';
  c.fillRect(hx0, -TB + 2.2, hx1 - hx0, 2 * TB - 4.4);
  c.fillStyle = '#d4d0c4';
  c.fillRect(hx1 - 3, -TB + 0.4, 2.8, 2 * TB - 0.8);
  c.fillStyle = '#f4f1e8';
  c.fillRect(hx0 + 2, -TB + 4, hx1 - hx0 - 6, 2 * TB - 8);
  c.fillStyle = 'rgba(0,0,0,0.13)';
  c.fillRect(hx0, 0, hx1 - hx0 + 0.2, TB - 0.4);
  c.fillStyle = '#26323c';
  c.fillRect(hx1 - 0.6, -TB + 1.2, 0.9, 2 * TB - 2.4);
  c.fillStyle = 'rgba(160,205,235,0.6)';
  c.fillRect(hx1 - 0.6, -TB + 2, 0.9, 3);
  c.fillStyle = '#1f2a33';
  c.beginPath();
  c.roundRect(hx0 + 2.4, -3, 5, 6, 1.5);
  c.fill();
  c.fillStyle = '#3f7cac';
  c.fillRect(hx0 + 2.4, -3, 5, 1.8);
  c.fillStyle = '#f4f1e8';
  c.fillRect(hx0 + 2.4, -1.2, 5, 0.6);
  c.fillStyle = '#0f1418';
  c.fillRect(hx0 + 3.4, 0.2, 1.4, 1.4);
  c.fillRect(hx0 + 5.2, 0.2, 1.4, 1.4);
  c.fillStyle = '#9aa3ab';
  for (const s of [-1, 1]) c.fillRect(hx1 - 6, s * 8 - 0.4, 3, 0.8);
  // The free-fall lifeboat on its ramp at the stern.
  c.fillStyle = '#9aa3ab';
  c.fillRect(-TL - 0.5, -2.4, 3.4, 4.8);
  c.fillStyle = '#f97316';
  c.beginPath();
  c.roundRect(-TL - 1, -1.8, 4.4, 3.6, 1.6);
  c.fill();
  // The outline.
  c.strokeStyle = edge;
  c.lineWidth = edgeW;
  c.beginPath();
  tankerHull(c);
  c.stroke();
}

// --- The enemy Repair Ship: a repair tender ---------------------------------

/** Footprint: x -28..32, y -11..11 (the old tender's). */
export const TENDER_BOX = { w: 66, h: 28, ox: 31, oy: 14 };
const TENDER_HULL = [32, 0, 27, -6.4, 19, -10.6, 13, -11, -27, -11, -28, -10, -28, 0];
const CRANE = '#e0a526';

export function paintTender(c: CanvasRenderingContext2D): void {
  c.lineJoin = 'round';
  c.fillStyle = '#5d646e';
  c.beginPath();
  poly(c, TENDER_HULL, true);
  c.fill();
  c.save();
  c.clip();
  // The work deck aft: steel plate, its seams; the far side in shade.
  c.fillStyle = '#4a5059';
  c.fillRect(-29, -9.4, 31, 18.8);
  const seams: number[] = [];
  for (let x = -24; x < 2; x += 5) seams.push(x, -9.4, x, 9.4);
  seams.push(-28, -4.7, 2, -4.7, -28, 4.7, 2, 4.7);
  lines(c, seams, 'rgba(0,0,0,0.25)', 0.35);
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.fillRect(-30, 0, 64, 12);
  c.restore();
  // The repair pad: a pale ring and the green cross (the repair's colour).
  c.strokeStyle = 'rgba(240,240,225,0.55)';
  c.lineWidth = 0.8;
  c.beginPath();
  c.arc(-11, 0, 8.4, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#4ade80';
  c.fillRect(-20, -3, 18, 6);
  c.fillRect(-14, -9, 6, 18);
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.fillRect(-20, 1.2, 18, 1.8);
  c.fillRect(-14, 1.2, 6, 7.8);
  // Spares on the deck: crates, a spare screw, hose reels.
  c.fillStyle = '#7c6f4c';
  c.fillRect(-26.6, 5.2, 4, 3.4);
  c.fillRect(-3.8, 5.6, 3.4, 3);
  c.strokeStyle = 'rgba(0,0,0,0.4)';
  c.lineWidth = 0.35;
  c.strokeRect(-26.6, 5.2, 4, 3.4);
  c.strokeRect(-3.8, 5.6, 3.4, 3);
  c.fillStyle = '#a07a3a';
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3 + 0.3;
    c.beginPath();
    c.ellipse(-2.4 + Math.cos(a) * 1.6, -6.6 + Math.sin(a) * 1.6, 1.6, 0.8, a, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#6b4f22';
  c.beginPath();
  c.arc(-2.4, -6.6, 0.8, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#1f2937';
  c.lineWidth = 0.8;
  for (const [hx, hy] of [[-25, -6.4], [-21.6, -6.4]]) {
    c.beginPath();
    c.arc(hx, hy, 1.4, 0, Math.PI * 2);
    c.stroke();
  }
  // The pedestal crane amidships, its jib swung aft over the deck, the hook.
  c.strokeStyle = CRANE;
  c.lineWidth = 1.8;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(3, 7);
  c.lineTo(-7, 2.2);
  c.stroke();
  c.lineCap = 'butt';
  lines(c, [2, 6.5, -6, 2.7, 0.5, 6.2, -1, 5.0, -2.5, 5, -4, 3.8], 'rgba(90,60,10,0.7)', 0.3);
  c.fillStyle = '#c48a1a';
  c.beginPath();
  c.arc(3, 7, 2.3, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#1f2937';
  c.fillRect(2.2, 6.4, 1.6, 1.2);
  // The gantry over the stern: two legs at the rails, the beam across.
  c.fillStyle = '#b07c18';
  c.fillRect(-27, -10.4, 3.6, 3.2);
  c.fillRect(-27, 7.2, 3.6, 3.2);
  c.fillStyle = CRANE;
  c.fillRect(-26.4, -10, 2.4, 20);
  c.fillStyle = 'rgba(0,0,0,0.2)';
  c.fillRect(-26.4, 0, 2.4, 10);
  lines(c, [-26.4, -6, -24, -3, -26.4, -3, -24, 0, -26.4, 3, -24, 6], 'rgba(90,60,10,0.6)', 0.3);
  c.fillStyle = '#374151';
  c.fillRect(-26.8, -1.6, 3.2, 3.2);
  // The funnels, red-banded (the enemy's), sooty tops.
  for (const s of [-1, 1]) {
    c.fillStyle = '#7b828b';
    c.beginPath();
    c.roundRect(3.2, s * 4.4 - 1.9, 4.6, 3.8, 1);
    c.fill();
    c.fillStyle = '#b91c1c';
    c.fillRect(3.2, s * 4.4 - 1.9, 1.4, 3.8);
    c.fillStyle = '#16191d';
    c.fillRect(5.4, s * 4.4 - 1.1, 1.8, 2.2);
  }
  // The house forward: the bridge with its windows round the front, the
  // wings, the roof; the far side in shade.
  c.fillStyle = '#b9c0c8';
  c.beginPath();
  poly(c, [21, -5.4, 19, -8.4, 9, -8.4], true);
  c.fill();
  c.fillStyle = 'rgba(0,0,0,0.16)';
  c.beginPath();
  poly(c, [21, 0, 21, 5.4, 19, 8.4, 9, 8.4, 9, 0]);
  c.fill();
  c.fillStyle = '#d5dae0';
  c.fillRect(11, -5.6, 7, 11.2);
  c.fillStyle = '#a3abb4';
  c.fillRect(16, -10.6, 1.8, 21.2);
  c.strokeStyle = '#111827';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(18.8, -8);
  c.lineTo(20.8, -5.2);
  c.lineTo(20.8, 5.2);
  c.lineTo(18.8, 8);
  c.stroke();
  c.strokeStyle = 'rgba(160,205,235,0.6)';
  c.lineWidth = 0.4;
  c.beginPath();
  c.moveTo(20.8, -4.6);
  c.lineTo(20.8, -1.4);
  c.stroke();
  // The mast's foot and the forecastle's windlass and bitts.
  c.fillStyle = '#2b3138';
  c.fillRect(13.2, -0.8, 1.6, 1.6);
  c.fillStyle = '#8d969e';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.arc(25, s * 2.4, 1, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = 'rgba(232,228,218,0.5)';
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(22.6, -7);
  c.quadraticCurveTo(24.4, 0, 22.6, 7);
  c.stroke();
  // The outline last.
  c.strokeStyle = '#111827';
  c.lineWidth = 1.8;
  c.beginPath();
  poly(c, TENDER_HULL, true);
  c.stroke();
  // Fenders hung over both sides: it comes alongside what it mends.
  for (const s of [-1, 1]) for (const fx of [-18, -8, 4]) {
    c.fillStyle = '#26292e';
    c.beginPath();
    c.ellipse(fx, s * 11.6, 2.2, 1.2, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.fillRect(fx - 1.4, s * 11.6 - 0.8, 2.8, 0.4);
  }
}

/** The tender's live parts: the radar turning on the mast, an amber work
 *  beacon blinking, and (stopped, at work) the welding at the gantry. */
export function tenderLive(ctx: CanvasRenderingContext2D, t: number, working: boolean): void {
  const a = t * 3;
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(14 - Math.cos(a) * 3.4, -Math.sin(a) * 3.4);
  ctx.lineTo(14 + Math.cos(a) * 3.4, Math.sin(a) * 3.4);
  ctx.stroke();
  if (Math.floor(t * 2.5) % 2 === 0) {
    ctx.fillStyle = 'rgba(251,191,36,0.95)';
    ctx.beginPath();
    ctx.arc(16.9, -10.6, 1.1, 0, Math.PI * 2);
    ctx.arc(16.9, 10.6, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!working) return;
  // The arc: a blue-white flicker under the gantry's trolley, sparks.
  const f = 0.5 + 0.5 * Math.sin(t * 37) * Math.sin(t * 23);
  ctx.fillStyle = `rgba(186,230,253,${0.25 + 0.35 * f})`;
  ctx.beginPath();
  ctx.arc(-25.2, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255,255,255,${0.6 + 0.4 * f})`;
  ctx.beginPath();
  ctx.arc(-25.2, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(253,224,71,0.85)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    const sa = k * 1.7 + Math.floor(t * 12) * 2.3;
    const r = 2.5 + ((k * 1.3 + t * 9) % 2.5);
    ctx.moveTo(-25.2 + Math.cos(sa) * 1.2, Math.sin(sa) * 1.2);
    ctx.lineTo(-25.2 + Math.cos(sa) * r, Math.sin(sa) * r);
  }
  ctx.stroke();
}
