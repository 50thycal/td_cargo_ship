// Concept round 2026-12-10 (dec10): what each concept shows, as a function of
// t (0..1 through its loop) in the frozen frame of The Strait (seed 7).
// Browser script after ships.js and jets.js: sets window.SCENES10[id] =
// (t, g) => { st, over }. `st` is the player's ship (D10.drawShip state),
// drawn in place of the carrier; `over(c, g)` draws on top of the frame
// (shells, the tug, the helicopter, the strike jet...).
(() => {
  const D = window.D10;
  const { lerp, clamp, ease, dot, rnd } = D;
  const TAU = Math.PI * 2;
  const S = {};
  const AIM = D.AIM;
  /** The convoy ship that gets damaged and mended (index in g.ships). */
  const CARGO = 1;

  // --- 1. The player's ship --------------------------------------------------------

  const order = { cv: [0, 1, 2, 3], bb: [1, 2, 0], cg: [0, 1, 2, 3], bc: [1, 0], ar: [1, 2, 0] };
  for (const id of ['cv', 'bb', 'cg', 'bc', 'ar']) {
    S[`ship-${id}`] = (t) => ({ st: D.shipScene(id, t, { order: order[id], flight: 0.42 }) });
  }
  S['ship-today'] = () => ({ st: { ship: 'today', t: 0 } });

  // --- 2. Firing (shown on the battleship) ---------------------------------------------

  // Ripple: one barrel at a time, turret to turret, each with its flash,
  // recoil and smoke; one round of the rack per shot, as today.
  S['fire-ripple'] = (t) => {
    const r = D.ripple([1, 2, 0, 1, 2, 0], t, 1 / 6, { flight: 0.22, barrels: [0, 1, 2, 2, 0, 1], aim: A });
    return { st: { ship: 'bb', aim: A, fire: r.fire, shots: r.shots, t, ammo: 6 - r.shots.length } };
  };

  // Tracking: the finger moves; each turret swings to it at its own speed
  // (the big ones slower) and fires as it comes on target.
  const A = { x: 905, y: 590 }, B = { x: 690, y: 588 };
  const ang = (m, p) => Math.atan2(p.y - (705 + m.y), p.x - (800 + m.x));
  S['fire-track'] = (t) => {
    const ship = D.SHIPS.bb;
    const k = t < 0.5 ? 0 : 1;
    const from = k ? A : B, to = k ? B : A;
    const tt = (t % 0.5) / 0.5;
    const lag = [0.35, 0.45, 0.6];
    const angles = ship.mounts.map((m, i) => {
      const a0 = ang(m, from), a1 = ang(m, to);
      const s = ease(clamp(tt / lag[i]));
      return a0 + Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) * s;
    });
    const fire = [], shots = [];
    ship.mounts.forEach((m, i) => {
      const at = lag[i] + 0.04;
      const kk = (tt - at) / 0.25;
      if (kk >= 0 && kk < 1.4) fire.push({ i, k: kk, b: 1 });
      if (kk >= 0) shots.push({ i, p: (tt - at) / 0.3, b: 1, to });
    });
    const over = (c) => {
      // The finger: a ring where it is now, a fading one where it was.
      const p = to;
      c.strokeStyle = 'rgba(255,255,255,0.9)';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(p.x, p.y, 18 + 6 * Math.sin(tt * 12), 0, TAU);
      c.stroke();
      c.strokeStyle = `rgba(255,255,255,${0.35 * (1 - tt)})`;
      c.beginPath();
      c.arc(from.x, from.y, 18, 0, TAU);
      c.stroke();
      // The arc each turret is swinging through, a dashed guide.
      ship.mounts.forEach((m, i) => {
        const s = ease(clamp(tt / lag[i]));
        if (s >= 1 || s <= 0) return;
        c.strokeStyle = 'rgba(255,255,255,0.55)';
        c.lineWidth = 1.2;
        c.setLineDash([3, 3]);
        c.beginPath();
        const a = angles[i];
        c.arc(800 + m.x, 705 + m.y, m.r * 2.9, Math.min(a, ang(m, to)), Math.max(a, ang(m, to)));
        c.stroke();
        c.setLineDash([]);
      });
    };
    return { st: { ship: 'bb', aim: to, angles, fire, shots, t, ammo: 6 - shots.length - (k ? 3 : 0) }, over };
  };

  // Salvo: a tap fires a whole turret, its three barrels at once; the three
  // shells close on the finger. The rack still pays one round.
  S['fire-salvo'] = (t) => {
    const fire = [], shots = [];
    [1, 2, 0].forEach((i, n) => {
      const kk = (t - n / 3) * 3;
      if (kk >= 0 && kk < 1.6) fire.push({ i, k: kk / 1.4 });
      if (kk >= 0) shots.push({ i, p: (t - n / 3) / 0.22, all: true });
    });
    return { st: { ship: 'bb', aim: A, fire, shots, t, ammo: 6 - shots.length } };
  };

  // The shell you can follow: a big flash and a blast ring on the water,
  // then the shell lobbed high (it grows as it climbs) with its shadow
  // running along the water under it, and a splash ring where it lands.
  S['fire-shell'] = (t) => {
    const fire = [], lob = [];
    [1, 0].forEach((i, n) => {
      const kk = (t - n / 2) * 2;
      if (kk >= 0 && kk < 1.5) fire.push({ i, k: kk / 1.2, b: 1, big: 1.5 });
      if (kk >= 0) lob.push({ i, p: (t - n / 2) / 0.5 });
    });
    const st = { ship: 'bb', aim: A, fire, t, ammo: 6 - lob.length };
    const AIM = A;
    const over = (c, g) => {
      const { x, y } = g.map.carrier;
      const ship = D.SHIPS.bb;
      const angles = D.mountAngles(ship, x, y, st);
      for (const s of lob) {
        if (s.p > 1.15) continue;
        const m0 = D.muzzle(ship, s.i, x, y, angles[s.i], 1);
        const p = Math.min(1, s.p);
        const gx = lerp(m0.x, AIM.x, p), gy = lerp(m0.y, AIM.y, p);
        const h = Math.sin(Math.PI * p) * 48;
        // The shadow on the water.
        c.fillStyle = 'rgba(0,0,0,0.35)';
        c.beginPath();
        c.ellipse(gx, gy, 5, 3, 0, 0, TAU);
        c.fill();
        if (s.p < 1) {
          // The tracer up to the shell, then the shell itself.
          c.strokeStyle = 'rgba(255,214,120,0.75)';
          c.lineWidth = 3;
          c.beginPath();
          for (let q = Math.max(0, p - 0.12); q <= p; q += 0.01) {
            const qx = lerp(m0.x, AIM.x, q), qy = lerp(m0.y, AIM.y, q) - Math.sin(Math.PI * q) * 48;
            if (q === Math.max(0, p - 0.12)) c.moveTo(qx, qy);
            else c.lineTo(qx, qy);
          }
          c.stroke();
          const r = 5 + Math.sin(Math.PI * p) * 3;
          dot(c, gx, gy - h, r + 3, 'rgba(255,220,140,0.35)');
          dot(c, gx, gy - h, r, '#2c3640');
          dot(c, gx - r * 0.3, gy - h - r * 0.3, r * 0.45, '#ffe7a8');
        } else {
          const k = (s.p - 1) / 0.15;
          c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`;
          c.lineWidth = 3;
          c.beginPath();
          c.arc(AIM.x, AIM.y, 8 + k * 26, 0, TAU);
          c.stroke();
        }
      }
    };
    return { st, over };
  };

  // --- 3. A weapon pickup changes the ship ---------------------------------------------

  const W = D.WCOL;
  /** The battleship with weapon `w` loaded in the style of `look`; `on`
   *  0..1 how far the change has gone (for the swap's pop). */
  function armed(look, w, t, { on = 1, timer = 0.7 } = {}) {
    const st = { ship: 'bb', aim: AIM, t };
    if (on <= 0 && look !== 'module') return st;
    const mw = {
      flak: ['flak', 'flak', 'flak'],
      railgun: [null, 'railgun', null],
      tesla: [null, 'tesla', null],
      seeker: ['seeker', 'seeker', 'seeker'],
    }[w];
    if (look === 'swap' || look === 'refit') st.mountWeapon = mw;
    if (look === 'glow' || look === 'refit') {
      st.turretGlow = W[w];
      st.glow = W[w];
      st.timer = timer;
    }
    if (look === 'refit') st.stripe = { col: W[w], a: 0.9 };
    if (look === 'module') st.module = { w, x: -71, y: 0, k: on, a: -1.3 };
    st.shotCol = W[w];
    // Rails and the coil sit on the raised turret: the others hold fire.
    if ((look === 'swap' || look === 'refit') && (w === 'railgun' || w === 'tesla')) st.angles = [0, null, Math.PI];
    return st;
  }
  S.armed = armed;

  const WEAPONS = ['flak', 'railgun', 'tesla'];
  for (const look of ['swap', 'glow', 'module', 'refit']) {
    // In play: the railgun loaded, mid-fire.
    S[`pick-${look}`] = (t, g, w = 'railgun') => {
      const st = armed(look, w, t);
      const firing = look === 'module' ? null : (st.mountWeapon ? 1 : 1);
      const kk = (t % 0.5) / 0.5;
      if (look === 'module') {
        st.under = null;
      } else st.fire = [{ i: firing, k: kk * 1.5, b: 1 }];
      const over = (c, gg) => {
        const { x, y } = gg.map.carrier;
        if (w === 'railgun') {
          // The game's railgun beam, pink, through the tap.
          const from = look === 'module' ? { x: x - 71, y } : D.muzzle(D.SHIPS.bb, 1, x, y, D.mountAngles(D.SHIPS.bb, x, y, st)[1], 1);
          const a = Math.atan2(AIM.y - from.y, AIM.x - from.x);
          const f = Math.max(0, 1 - kk * 2.5);
          if (f > 0) {
            c.strokeStyle = `rgba(244,114,182,${0.35 * f})`;
            c.lineWidth = 16;
            c.beginPath();
            c.moveTo(from.x, from.y);
            c.lineTo(from.x + Math.cos(a) * 900, from.y + Math.sin(a) * 900);
            c.stroke();
            c.strokeStyle = `rgba(255,230,245,${0.95 * f})`;
            c.lineWidth = 4;
            c.stroke();
          }
        }
      };
      return { st, over };
    };
    // The change itself: plain, the pickup flies in, the change, then firing.
    S[`pick-${look}-change`] = (t, g, w = 'railgun') => {
      const k = clamp((t - 0.28) / 0.2);
      const st = armed(look, w, t, { on: look === 'module' ? k : k > 0.5 ? 1 : 0 });
      if (look === 'module') {
        if (t < 0.28) delete st.module;
        else if (k < 1) st.module.drop = 1 - ease(clamp(k * 1.6));
      }
      const over = (c, gg) => {
        const { x, y } = gg.map.carrier;
        // The weapon pickup tapped: its chip flies down to the ship.
        if (t < 0.3) {
          const p = ease(clamp(t / 0.3));
          const px = lerp(x + 120, x, p), py = lerp(y - 95, y, p);
          dot(c, px, py, 17, 'rgba(10,16,22,0.85)');
          c.strokeStyle = W[w];
          c.lineWidth = 3;
          c.beginPath();
          c.arc(px, py, 17, 0, TAU);
          c.stroke();
          c.fillStyle = W[w];
          c.font = '800 15px Inter, sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(w === 'railgun' ? 'RG' : w === 'flak' ? 'FK' : 'TS', px, py + 1);
        }
        // The change: a ring of the weapon's colour out from the ship and a
        // white flash on each mount that changes.
        if (k > 0 && k < 1) {
          c.strokeStyle = W[w];
          c.globalAlpha = 1 - k;
          c.lineWidth = 4;
          c.beginPath();
          c.ellipse(x, y, 60 + k * 60, 20 + k * 30, 0, 0, TAU);
          c.stroke();
          c.globalAlpha = 1;
          for (const m of look === 'module' ? [] : D.SHIPS.bb.mounts) {
            const fl = Math.sin(k * Math.PI);
            dot(c, x + m.x, y + m.y, m.r * 1.6 * fl, `rgba(255,255,255,${0.7 * fl})`);
          }
          if (look === 'module') dot(c, x - 71, y, 12 * Math.sin(k * Math.PI), `rgba(255,255,255,${0.6 * Math.sin(k * Math.PI)})`);
        }
        // The weapon's name over the ship as it takes over (as the game's chip).
        if (t > 0.45) {
          const a = clamp((t - 0.45) * 6) * clamp((1 - t) * 6);
          c.globalAlpha = a;
          c.font = '800 20px Inter, sans-serif';
          c.textAlign = 'center';
          c.lineWidth = 4;
          c.strokeStyle = 'rgba(4,12,18,0.85)';
          const label = { flak: 'FLAK CANNON', railgun: 'RAILGUN', tesla: 'TESLA ARC' }[w];
          c.strokeText(label, x, y + 66);
          c.fillStyle = W[w];
          c.fillText(label, x, y + 66);
          c.globalAlpha = 1;
        }
      };
      if (t > 0.6) {
        const kk = ((t - 0.6) % 0.2) / 0.2;
        if (look !== 'module') st.fire = [{ i: 1, k: kk * 1.5, b: 1 }];
      }
      return { st, over };
    };
  }

  // --- 4. Ammo resupply (on the battleship) --------------------------------------------

  /** The rack fills from `from` to 6 between t0 and t1, a pop on each new round. */
  function refill(t, t0, t1, from = 1, steps = null) {
    const n = 6 - from;
    const pop = Array(6).fill(0);
    let ammo = from;
    for (let i = 0; i < n; i++) {
      const at = steps ? steps[i] : lerp(t0, t1, (i + 1) / n);
      if (t >= at) {
        ammo = from + i + 1;
        const k = (t - at) / 0.08;
        if (k < 1) pop[from + i] = 1 - k;
      }
    }
    return { ammo, pop };
  }

  S['ammo-crane'] = (t) => {
    // The launch runs in alongside to starboard, swings two crates aboard
    // on to the fantail, then pulls away.
    const bx = t < 0.2 ? lerp(600, 735, ease(t / 0.2)) : t > 0.85 ? lerp(735, 600, ease((t - 0.85) / 0.15)) : 735;
    const by = 752;
    const lift = [0.22, 0.52];
    const swing = (k) => (k < 0.5 ? ease(k * 2) : 1 - ease((k - 0.5) * 2));
    let sw = 0, load = true, drop = 0;
    for (const l of lift) {
      const k = (t - l) / 0.28;
      if (k >= 0 && k < 1) {
        sw = swing(k);
        drop = k > 0.45 && k < 0.55 ? (k - 0.45) * 10 : 0;
        load = k < 0.5;
      }
    }
    const landed = lift.filter((l) => t > l + 0.14).length;
    const r = refill(t, 0, 0, 1, [0.37, 0.39, 0.67, 0.69, 0.71]);
    const st = { ship: 'bb', t, ammo: r.ammo, pop: r.pop, under: (c) => {
      for (let i = 0; i < landed; i++) D.crate(c, -70 - i * 0, -3 + i * 6, 6);
    } };
    if (t > 0.37 && t < 0.6) st.rackLabel = { text: '+2', a: 1 - (t - 0.37) / 0.23, dy: (t - 0.37) * 60 };
    if (t > 0.67 && t < 0.9) st.rackLabel = { text: '+3', a: 1 - (t - 0.67) / 0.23, dy: (t - 0.67) * 60 };
    const over = (c, g) => {
      const { x, y } = g.map.carrier;
      D.supplyBoat(c, bx, by, { swing: sw, load, drop, tx: x - 70, ty: y + 2 });
    };
    return { st, over };
  };

  S['ammo-helo'] = (t) => {
    // A helicopter flies in from the left with a pallet slung under it,
    // hovers over the fantail, sets it down, and flies off.
    const hx = t < 0.3 ? lerp(560, 730, ease(t / 0.3)) : t > 0.62 ? lerp(730, 980, ease((t - 0.62) / 0.38)) : 730;
    const hy = t < 0.3 ? lerp(560, 690, ease(t / 0.3)) : t > 0.62 ? lerp(690, 560, ease((t - 0.62) / 0.38)) : 690;
    const set = t > 0.42;
    const r = refill(t, 0.44, 0.6, 1);
    const st = { ship: 'bb', t, ammo: r.ammo, pop: r.pop, under: (c) => {
      if (set) {
        c.fillStyle = 'rgba(0,0,0,0.3)';
        c.fillRect(-77 + 1, -6 + 1.6, 14, 12);
        c.fillStyle = '#6b5434';
        c.fillRect(-77, -6, 14, 12);
        for (const [cx, cy] of [[-73.5, -3], [-66.5, -3], [-73.5, 3], [-66.5, 3]]) D.crate(c, cx, cy, 5.6);
      }
    } };
    if (t > 0.44 && t < 0.7) st.rackLabel = { text: '+5', a: 1 - (t - 0.44) / 0.26, dy: (t - 0.44) * 60 };
    const over = (c, g) => {
      const { x, y } = g.map.carrier;
      // The rotor wash on the water while it hovers low.
      if (t > 0.3 && t < 0.62) {
        for (let i = 0; i < 3; i++) {
          const k = (t * 6 + i / 3) % 1;
          c.strokeStyle = `rgba(255,255,255,${0.35 * (1 - k)})`;
          c.lineWidth = 2;
          c.beginPath();
          c.arc(hx, hy + 4, 14 + k * 30, 0, TAU);
          c.stroke();
        }
      }
      const shadowOff = 24;
      // Shadow, then the sling and pallet, then the helicopter.
      c.save();
      c.globalAlpha = 0.3;
      D.helo(c, hx + shadowOff, hy + shadowOff, '#000', { k: 3.2 });
      c.restore();
      if (!set) {
        const px = hx, py = hy + 14;
        c.strokeStyle = 'rgba(30,30,30,0.9)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(hx, hy);
        c.lineTo(px, py);
        c.stroke();
        c.fillStyle = '#6b5434';
        c.fillRect(px - 9, py - 7, 18, 14);
        for (const [cx, cy] of [[-4.5, -3.5], [4.5, -3.5], [-4.5, 3.5], [4.5, 3.5]]) D.crate(c, px + cx, py + cy, 7);
      }
      D.helo(c, hx, hy, '#5d6a5a', { rotor: t * 60, k: 3.2, a: t > 0.62 ? -0.5 : 0.35 });
      void x;
      void y;
    };
    return { st, over };
  };

  S['ammo-shells'] = (t) => {
    // The ammo pickup bursts into six shells that arc into the turrets,
    // two to each; each lands with a flash and fills a round in the rack.
    const P = { x: 690, y: 610 };
    const lands = [0.3, 0.36, 0.42, 0.48, 0.54, 0.6];
    const to = [1, 2, 0, 1, 2, 0];
    const r = refill(t, 0, 0, 0, lands);
    const fl = to.map((i, n) => ({ i, k: (t - lands[n]) / 0.1 })).filter((f) => f.k >= 0 && f.k < 1);
    const st = { ship: 'bb', t, ammo: r.ammo, pop: r.pop, turretGlow: fl.length ? '#7fe9ff' : null };
    if (t > 0.6 && t < 0.92) st.rackLabel = { text: '+6', a: 1 - (t - 0.6) / 0.32, dy: (t - 0.6) * 60 };
    const over = (c, g) => {
      const { x, y } = g.map.carrier;
      // The pickup: a cyan ammo crate that pops.
      if (t < 0.18) {
        const k = t / 0.18;
        const s = 1 + 0.3 * Math.sin(k * Math.PI);
        dot(c, P.x, P.y, 20 * s, 'rgba(127,233,255,0.25)');
        D.crate(c, P.x, P.y, 18 * s, 0.1, { col: '#2a4f5e', mark: '#7fe9ff' });
      } else if (t < 0.26) {
        const k = (t - 0.18) / 0.08;
        c.strokeStyle = `rgba(127,233,255,${1 - k})`;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(P.x, P.y, 20 + k * 30, 0, TAU);
        c.stroke();
      }
      to.forEach((i, n) => {
        const m = D.SHIPS.bb.mounts[i];
        const start = 0.2 + n * 0.02, end = lands[n];
        const p = (t - start) / (end - start);
        const tx = x + m.x, ty = y + m.y;
        if (p >= 0 && p <= 1) {
          const cx = lerp(P.x, tx, 0.5) + (n - 2.5) * 14, cy = Math.min(P.y, ty) - 28;
          const q = p;
          const sx = (1 - q) * (1 - q) * P.x + 2 * (1 - q) * q * cx + q * q * tx;
          const sy = (1 - q) * (1 - q) * P.y + 2 * (1 - q) * q * cy + q * q * ty;
          const nx = 2 * (1 - q) * (cx - P.x) + 2 * q * (tx - cx), ny = 2 * (1 - q) * (cy - P.y) + 2 * q * (ty - cy);
          const a = Math.atan2(ny, nx);
          c.save();
          c.translate(sx, sy);
          c.rotate(a);
          c.strokeStyle = 'rgba(127,233,255,0.45)';
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(-18, 0);
          c.lineTo(0, 0);
          c.stroke();
          // A brass shell with a grey tip.
          c.fillStyle = '#d9a441';
          c.fillRect(-6, -2.2, 8, 4.4);
          c.fillStyle = '#8b98a5';
          c.beginPath();
          c.moveTo(2, -2.2);
          c.lineTo(6, 0);
          c.lineTo(2, 2.2);
          c.fill();
          c.restore();
        }
        const k = (t - end) / 0.1;
        if (k >= 0 && k < 1) {
          dot(c, tx, ty, m.r * (1.2 + k), `rgba(200,250,255,${0.8 * (1 - k)})`);
        }
      });
    };
    return { st, over };
  };

  // --- 5. Healing -----------------------------------------------------------------------

  /** The convoy ship that heals in these scenes and the player's ship. */
  function cargo(g) {
    const s = g.ships[CARGO];
    return { x: s.x, y: s.y, L: 34, B: 10 };
  }

  function healHp(t, t0, t1, from = 0.42) {
    return lerp(from, 1, ease(clamp((t - t0) / (t1 - t0))));
  }

  S['heal-weld'] = (t) => {
    const amt = 1 - ease(clamp((t - 0.15) / 0.55));
    const hp = healHp(t, 0.15, 0.75);
    const st = { ship: 'bb', t, hp, hpGlow: t > 0.72 && t < 0.9 ? 0.5 * (1 - (t - 0.72) / 0.18) : 0 };
    const over = (c, g) => {
      const { x, y } = g.map.carrier;
      const C = cargo(g);
      for (const [hx, hy, L, B, seed, big] of [[x, y, 60, 16, 3, 1], [C.x, C.y, C.L, C.B, 5, 0.85]]) {
        D.damage(c, hx, hy, L, B, { amt, t, seed, smoke: amt, spots: big > 0.9 ? 3 : 2 });
        if (t > 0.1 && t < 0.72) {
          for (let i = 0; i < (big > 0.9 ? 3 : 2); i++) {
            const sx = hx + (rnd(i, seed) - 0.5) * L * 1.3, sy = hy + (rnd(i, seed + 1) - 0.5) * B * 0.9;
            D.spark(c, sx, sy, t * 2 + i * 0.3, i + seed, { r: 20 * big, n: 12 });
            const gl = (t * 9 + i * 0.37) % 1;
            if (gl < 0.4) D.glint(c, sx + 2, sy - 2, 9 * big * Math.sin((gl / 0.4) * Math.PI), 1);
          }
        }
        D.greenPulse(c, hx, hy, 56 * big, (t - 0.68) / 0.3, { label: '+2', wrenchSize: 22 * big, labelSize: 22 * big });
      }
    };
    return { st, over };
  };

  S['heal-plates'] = (t) => {
    const smoke = 1 - ease(clamp((t - 0.12) / 0.3));
    const scorch = 1 - ease(clamp((t - 0.35) / 0.4));
    const hp = healHp(t, 0.3, 0.8);
    const st = { ship: 'bb', t, hp };
    const over = (c, g) => {
      const { x, y } = g.map.carrier;
      const C = cargo(g);
      for (const [hx, hy, L, B, seed, big] of [[x, y, 60, 16, 3, 1], [C.x, C.y, C.L, C.B, 5, 0.85]]) {
        const snap = clamp((t - 0.42) / 0.3);
        const flash = snap > 0.85 && snap < 1 ? 1 : t > 0.72 && t < 0.8 ? 1 - (t - 0.72) / 0.08 : 0;
        D.damage(c, hx, hy, L, B, { amt: scorch, snap, flash, t, seed, smoke, spots: big > 0.9 ? 3 : 2 });
        // The hull outline lit green as it comes good.
        if (t > 0.7 && t < 0.95) {
          const k = (t - 0.7) / 0.25;
          c.strokeStyle = `rgba(94,224,138,${0.9 * (1 - k)})`;
          c.lineWidth = 3;
          c.beginPath();
          c.ellipse(hx, hy, L * 1.2 + k * 8, B * 1.5 + k * 6, 0, 0, TAU);
          c.stroke();
        }
      }
    };
    return { st, over };
  };

  S['heal-tug'] = (t) => {
    const hp = healHp(t, 0.35, 0.8);
    const steam = clamp((t - 0.3) / 0.15) * (1 - clamp((t - 0.7) / 0.15));
    const amt = 1 - ease(clamp((t - 0.35) / 0.4));
    const st = { ship: 'bb', t, hp };
    const over = (c, g) => {
      const { x, y } = g.map.carrier;
      const C = cargo(g);
      for (const [hx, hy, L, B, seed, big, side] of [[x, y, 60, 16, 3, 1, 1], [C.x, C.y, C.L, C.B, 5, 0.85, -1]]) {
        D.damage(c, hx, hy, L, B, { amt, t, seed, smoke: amt * (1 - steam), spots: big > 0.9 ? 3 : 2 });
        // White steam where the water lands on the fires.
        if (steam > 0)
          for (let i = 0; i < 3; i++) {
            const sx = hx + (rnd(i, seed) - 0.5) * L * 1.3, sy = hy + (rnd(i, seed + 1) - 0.5) * B * 0.9;
            for (let k = 0; k < 3; k++) {
              const p = (t * 1.6 + k / 3 + i * 0.3) % 1;
              dot(c, sx - p * 20, sy - p * 22, 4 + p * 9, `rgba(240,245,250,${(0.55 * (1 - p) * steam).toFixed(3)})`);
            }
          }
        // The tug runs in alongside (below the ship, or above the convoy
        // ship), sprays, and runs off.
        const ty = hy + side * (B + 14) * (big > 0.9 ? 1.6 : 1.4);
        const tx0 = hx - L - 90, tx1 = hx + L * 0.1, tx2 = hx + L + 120;
        const tx = t < 0.3 ? lerp(tx0, tx1, ease(t / 0.3)) : t > 0.82 ? lerp(tx1, tx2, ease((t - 0.82) / 0.18)) : tx1;
        c.save();
        c.translate(tx, ty);
        c.scale(big * 1.2, big * 1.2);
        D.tug(c, 0, 0, 0, { wakeK: t < 0.3 || t > 0.82 ? 1 : 0.2 });
        c.restore();
        if (steam > 0) {
          const targets = [0, 1, 2].map((i) => ({ x: hx + (rnd(i, seed) - 0.5) * L * 1.3, y: hy + (rnd(i, seed + 1) - 0.5) * B * 0.9 }));
          const tg = targets[Math.floor(t * 9) % (big > 0.9 ? 3 : 2)];
          // The monitor's jet, drawn in world units from the wheelhouse.
          const mx = tx + 2 * big * 1.2, my = ty;
          const cx = (mx + tg.x) / 2, cy = Math.min(my, tg.y) - 26;
          c.save();
          c.lineCap = 'round';
          for (let j = 0; j < 2; j++) {
            c.strokeStyle = j ? `rgba(255,255,255,${0.85 * steam})` : `rgba(140,200,255,${0.45 * steam})`;
            c.lineWidth = j ? 1.8 : 5;
            c.setLineDash(j ? [5, 4] : []);
            c.lineDashOffset = -t * 160;
            c.beginPath();
            c.moveTo(mx, my);
            c.quadraticCurveTo(cx, cy, tg.x, tg.y);
            c.stroke();
          }
          c.restore();
        }
        D.greenPulse(c, hx, hy, 56 * big, (t - 0.74) / 0.26, { label: '+2', wrenchSize: 22 * big, labelSize: 22 * big });
      }
    };
    return { st, over };
  };

  // --- 6. The Strike Jet ------------------------------------------------------------------

  /** A strafing pass along the convoy's upper row, guns firing at the lead ship. */
  for (const id of ['refit', 'sharp', 'flanker', 'fulcrum', 'striker', 'original']) {
    S[`jet-${id}`] = (t, g) => {
      const s = g.ships[0];
      const over = (c) => {
        const jx = lerp(s.x - 210, s.x - 20, t);
        window.JETS.drawRun(c, id, jx, s.y, { t: t * 2 });
        // Hits sparking on the hull under the tracers.
        const hit = jx + 70;
        if (Math.abs(hit - s.x) < 36) for (let i = 0; i < 4; i++) D.spark(c, hit + (rnd(i, 2) - 0.5) * 20, s.y + (rnd(i, 3) - 0.5) * 12, t * 3 + i * 0.2, i, { r: 10, n: 6 });
      };
      return { st: { ship: 'today', t: 0 }, over, today: true };
    };
  }

  window.SCENES10 = S;
})();
