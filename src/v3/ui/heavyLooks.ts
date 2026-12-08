// Heavy cruise missile concepts (concept round 2026-12-08, the player: "I've
// always thought this is weird looking; come up with three concepts ... that
// will more closely match a large, heavy-hitting, slow object"). Switched by
// ?heavy=a|b|c (ui/looks.ts); off, render.ts draws the old flat missile.
// Each fits the old one's footprint (about 70 long, nose at +x) and keeps
// the enemy's colours: a dark olive-grey body, a tan nose, red markings.
//   a  Turbofan cruise missile (Tomahawk / Kh-55): a long tube, swept wings
//      out from mid-body, a belly air scoop, a small hot exhaust and a long,
//      heavy grey smoke trail.
//   b  Glide bomb (a stand-off weapon): a fat finned bomb on long straight
//      wings, no motor: it sails in, its big shadow on the water below.
//   c  Boosted heavy rocket: a chunky core with two strap-on boosters, a
//      blunt nose, banded, a big fire and a thick dark plume.

const BODY = '#5d5a52';
const BODY_LIT = '#7d796d';
const BODY_DARK = '#3b3933';
const NOSE = '#c9a26b';
const RED = '#ff4d3d';
const EDGE = 'rgba(15,14,12,0.85)';

function shade(c: CanvasRenderingContext2D, half: number): CanvasGradient {
  // Lit from the upper left in screen space is close enough: lit on its
  // port side, dark to starboard.
  const g = c.createLinearGradient(0, -half, 0, half);
  g.addColorStop(0, BODY_LIT);
  g.addColorStop(0.45, BODY);
  g.addColorStop(1, BODY_DARK);
  return g;
}

/** Smoke puffs streaming back from (bx, 0) in the missile's frame. */
function smokeTrail(c: CanvasRenderingContext2D, bx: number, t: number, seed: number, n: number, size: number, dark: number, alpha: number, gap: number): void {
  const drift = (t * 40) % gap;
  // A soft continuous plume under the puffs, thinning out behind.
  const end = bx - n * gap;
  const plume = c.createLinearGradient(bx, 0, end, 0);
  plume.addColorStop(0, `rgba(${dark},${dark - 3},${dark - 6},${alpha * 0.7})`);
  plume.addColorStop(1, `rgba(${dark + 70},${dark + 67},${dark + 64},0)`);
  c.strokeStyle = plume;
  c.lineCap = 'round';
  c.lineWidth = size * 1.6;
  c.beginPath();
  c.moveTo(bx, 0);
  c.quadraticCurveTo((bx + end) / 2, Math.sin(t * 1.7 + seed) * 6, end, Math.sin(t * 1.1 + seed) * 10);
  c.stroke();
  c.lineCap = 'butt';
  for (let i = n - 1; i >= 0; i--) {
    const d = i * gap + drift;
    const k = d / (n * gap);
    const wob = Math.sin(t * 2.3 + i * 1.3 + seed) * (2 + d * 0.06);
    const r = size * (0.6 + k * 1.4);
    const grey = Math.round(dark + 70 * k);
    c.fillStyle = `rgba(${grey},${grey - 3},${grey - 6},${(alpha * (1 - k)).toFixed(3)})`;
    c.beginPath();
    c.arc(bx - d, wob, r, 0, Math.PI * 2);
    c.fill();
  }
}

function flame(c: CanvasRenderingContext2D, x: number, y: number, len: number, w: number, t: number, seed: number): void {
  const f = 0.8 + 0.2 * Math.sin(t * 31 + seed);
  c.fillStyle = 'rgba(255,120,40,0.9)';
  c.beginPath();
  c.moveTo(x, y - w);
  c.quadraticCurveTo(x - len * 0.5 * f, y - w * 0.8, x - len * f, y);
  c.quadraticCurveTo(x - len * 0.5 * f, y + w * 0.8, x, y + w);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255,236,150,0.95)';
  c.beginPath();
  c.moveTo(x, y - w * 0.55);
  c.quadraticCurveTo(x - len * 0.3 * f, y - w * 0.4, x - len * 0.55 * f, y);
  c.quadraticCurveTo(x - len * 0.3 * f, y + w * 0.4, x, y + w * 0.55);
  c.closePath();
  c.fill();
}

export function drawHeavyLook(c: CanvasRenderingContext2D, style: 'a' | 'b' | 'c', x: number, y: number, heading: number, t: number, seed: number): void {
  c.save();
  // Its shadow on the water: offset down-right, as the other fliers'.
  c.save();
  c.translate(x + 10, y + 16);
  c.rotate(heading);
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.beginPath();
  c.ellipse(0, 0, 34, style === 'b' ? 7 : 6, 0, 0, Math.PI * 2);
  c.fill();
  if (style === 'b' || style === 'a') {
    const span = style === 'b' ? 30 : 16;
    c.beginPath();
    c.moveTo(4, 0);
    c.lineTo(-4, -span);
    c.lineTo(-9, -span);
    c.lineTo(-6, 0);
    c.lineTo(-9, span);
    c.lineTo(-4, span);
    c.closePath();
    c.fill();
  }
  c.restore();
  c.translate(x, y);
  c.rotate(heading);
  c.lineJoin = 'round';
  if (style === 'a') cruise(c, t, seed);
  else if (style === 'b') glide(c, t, seed);
  else boosted(c, t, seed);
  c.restore();
}

// --- a: turbofan cruise missile ----------------------------------------------

function cruise(c: CanvasRenderingContext2D, t: number, seed: number): void {
  const L = 34; // half length
  const R = 6.5; // body radius
  smokeTrail(c, -L - 3, t, seed, 14, 4.5, 110, 0.45, 6);
  // The turbofan's exhaust: a small hot glow, no rocket flame.
  c.fillStyle = 'rgba(255,170,90,0.85)';
  c.beginPath();
  c.ellipse(-L - 4, 0, 7 + Math.sin(t * 23 + seed), 3.6, 0, 0, Math.PI * 2);
  c.fill();
  // Tail fins: a cross, two seen flat and the top one edge-on.
  c.fillStyle = BODY_DARK;
  c.strokeStyle = EDGE;
  c.lineWidth = 1.2;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(-L + 8, s * R * 0.6);
    c.lineTo(-L + 1, s * (R + 6));
    c.lineTo(-L - 3, s * (R + 6));
    c.lineTo(-L - 1, s * R * 0.6);
    c.closePath();
    c.fill();
    c.stroke();
  }
  // The swept wings, out from mid-body.
  c.fillStyle = BODY;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(6, s * R * 0.7);
    c.lineTo(-1, s * (R + 13));
    c.lineTo(-6, s * (R + 13));
    c.lineTo(-3, s * R * 0.7);
    c.closePath();
    c.fill();
    c.stroke();
  }
  // The body: a long tube with an ogive nose.
  c.fillStyle = shade(c, R);
  c.beginPath();
  c.moveTo(-L, -R);
  c.lineTo(L - 12, -R);
  c.quadraticCurveTo(L + 4, -R * 0.7, L + 6, 0);
  c.quadraticCurveTo(L + 4, R * 0.7, L - 12, R);
  c.lineTo(-L, R);
  c.closePath();
  c.fill();
  c.stroke();
  // The nose cone (seeker) in tan.
  c.fillStyle = NOSE;
  c.beginPath();
  c.moveTo(L - 4, -R * 0.82);
  c.quadraticCurveTo(L + 4, -R * 0.6, L + 6, 0);
  c.quadraticCurveTo(L + 4, R * 0.6, L - 4, R * 0.82);
  c.closePath();
  c.fill();
  // The belly air scoop, aft: a dark slot in a fairing.
  c.fillStyle = BODY_DARK;
  c.beginPath();
  c.roundRect(-L + 6, -3, 14, 6, 2.5);
  c.fill();
  c.fillStyle = '#121110';
  c.fillRect(-L + 17, -2, 3, 4);
  // Panel lines and a red warhead band.
  c.strokeStyle = 'rgba(0,0,0,0.35)';
  c.lineWidth = 1;
  c.beginPath();
  for (const px of [-14, 6, 18]) {
    c.moveTo(px, -R);
    c.lineTo(px, R);
  }
  c.stroke();
  c.fillStyle = RED;
  c.fillRect(L - 16, -R, 3, R * 2);
}

// --- b: glide bomb -------------------------------------------------------------

function glide(c: CanvasRenderingContext2D, t: number, seed: number): void {
  const L = 31;
  const R = 9;
  // Wingtip vapour: two faint lines streaming off the tips.
  c.strokeStyle = 'rgba(235,240,245,0.35)';
  c.lineWidth = 1.5;
  c.beginPath();
  for (const s of [-1, 1]) {
    c.moveTo(-6, s * 31);
    c.lineTo(-48 - 4 * Math.sin(t * 3 + seed), s * 32);
  }
  c.stroke();
  // The long straight wings, swung out on a pivot over the body.
  c.fillStyle = BODY_DARK;
  c.strokeStyle = EDGE;
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(2, -32);
  c.lineTo(7, -32);
  c.lineTo(7, 32);
  c.lineTo(2, 32);
  c.lineTo(-5, 31);
  c.lineTo(-5, -31);
  c.closePath();
  c.fill();
  c.stroke();
  // The tail: an X of fins in a box (a strap-on guidance kit).
  c.fillStyle = BODY;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(-L + 10, s * R * 0.5);
    c.lineTo(-L - 2, s * (R + 7));
    c.lineTo(-L - 6, s * (R + 7));
    c.lineTo(-L - 3, s * R * 0.5);
    c.closePath();
    c.fill();
    c.stroke();
  }
  c.strokeStyle = 'rgba(15,14,12,0.7)';
  c.strokeRect(-L - 6, -(R + 7), 5, 2 * (R + 7));
  // The fat bomb body, rounded at both ends.
  c.fillStyle = shade(c, R);
  c.strokeStyle = EDGE;
  c.beginPath();
  c.moveTo(-L, -R * 0.55);
  c.quadraticCurveTo(-L + 4, -R, -L + 12, -R);
  c.lineTo(L - 12, -R);
  c.quadraticCurveTo(L + 4, -R, L + 5, 0);
  c.quadraticCurveTo(L + 4, R, L - 12, R);
  c.lineTo(-L + 12, R);
  c.quadraticCurveTo(-L + 4, R, -L, R * 0.55);
  c.closePath();
  c.fill();
  c.stroke();
  // The wing pivot fairing over it.
  c.fillStyle = BODY_DARK;
  c.beginPath();
  c.roundRect(-7, -4, 16, 8, 3);
  c.fill();
  // A tan nose cap and two red bands: a big warhead.
  c.fillStyle = NOSE;
  c.beginPath();
  c.moveTo(L - 5, -R * 0.86);
  c.quadraticCurveTo(L + 4, -R * 0.8, L + 5, 0);
  c.quadraticCurveTo(L + 4, R * 0.8, L - 5, R * 0.86);
  c.closePath();
  c.fill();
  c.fillStyle = RED;
  c.fillRect(L - 14, -R, 2.5, R * 2);
  c.fillRect(L - 19, -R, 2.5, R * 2);
  // A glint on the body.
  c.strokeStyle = 'rgba(255,255,255,0.25)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(-L + 12, -R * 0.55);
  c.lineTo(L - 14, -R * 0.55);
  c.stroke();
}

// --- c: boosted heavy rocket ---------------------------------------------------

function boosted(c: CanvasRenderingContext2D, t: number, seed: number): void {
  const L = 30;
  const R = 9;
  const bR = 4.5; // a booster's radius
  const bY = R + bR - 1;
  smokeTrail(c, -L - 14, t, seed, 14, 7, 55, 0.55, 7);
  // Three fires: the core and both boosters.
  flame(c, -L - 2, 0, 28, 7.5, t, seed);
  for (const s of [-1, 1]) flame(c, -L + 4, s * bY, 20, 4.2, t, seed + s * 3);
  c.strokeStyle = EDGE;
  c.lineWidth = 1.2;
  // Stubby fins at the core's tail.
  c.fillStyle = BODY_DARK;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(-L + 8, s * R);
    c.lineTo(-L - 1, s * (R + bR * 2 + 5));
    c.lineTo(-L - 4, s * (R + bR * 2 + 5));
    c.lineTo(-L - 2, s * R);
    c.closePath();
    c.fill();
    c.stroke();
  }
  // The strap-on boosters, each with a pointed cap.
  for (const s of [-1, 1]) {
    c.save();
    c.translate(0, s * bY);
    c.fillStyle = shade(c, bR);
    c.beginPath();
    c.moveTo(-L + 6, -bR);
    c.lineTo(8, -bR);
    c.lineTo(15, 0);
    c.lineTo(8, bR);
    c.lineTo(-L + 6, bR);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#2a2925';
    c.fillRect(-L + 4, -bR + 0.8, 3, bR * 2 - 1.6);
    c.restore();
  }
  // The core: a chunky can with a blunt rounded nose.
  c.fillStyle = shade(c, R);
  c.beginPath();
  c.moveTo(-L, -R);
  c.lineTo(L - 8, -R);
  c.quadraticCurveTo(L + 6, -R, L + 6, 0);
  c.quadraticCurveTo(L + 6, R, L - 8, R);
  c.lineTo(-L, R);
  c.closePath();
  c.fill();
  c.stroke();
  // Nozzle ring, stage bands, the tan nose and its red ring.
  c.fillStyle = '#2a2925';
  c.fillRect(-L - 2, -R * 0.7, 4, R * 1.4);
  c.fillStyle = 'rgba(0,0,0,0.4)';
  for (const px of [-12, 6]) c.fillRect(px, -R, 2.5, R * 2);
  c.fillStyle = NOSE;
  c.beginPath();
  c.moveTo(L - 4, -R * 0.95);
  c.quadraticCurveTo(L + 6, -R * 0.9, L + 6, 0);
  c.quadraticCurveTo(L + 6, R * 0.9, L - 4, R * 0.95);
  c.closePath();
  c.fill();
  c.fillStyle = RED;
  c.fillRect(L - 9, -R, 3, R * 2);
  c.strokeStyle = 'rgba(255,255,255,0.22)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(-L + 3, -R * 0.55);
  c.lineTo(L - 10, -R * 0.55);
  c.stroke();
}
