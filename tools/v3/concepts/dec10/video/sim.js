// Ship poll video (dec10): the firing in the plates. Browser script, loaded
// into the game page after ../../dec9/carriers.js, ../ships.js, ../jets.js and
// ../scenes.js. Sets window.PV:
//   PV.concept(id)  a concept ship in today's berth; its turrets track a
//                   finger that moves from drone to drone, and fire in turn
//                   when on target (the firing style the player picked).
//                   Returns { step(dt) }: runs the game on by dt (frozen
//                   clock, game.advance) and the ship's firing with it, and
//                   sets the hooks (window.__shipConcept, __conceptOverlay)
//                   that the patched build calls in drawFrame.
//   PV.finger(c, x, y, k, a) the finger marker, drawn in world units.
// Kills are the game's own: the drone is marked dead and the game's 'boom'
// effect is added, so the explosion is the one the game draws.
(() => {
  const TAU = Math.PI * 2;
  const D = window.D10;
  const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

  /** The finger: a soft pad where it touches, a ring that pulses, and a
   *  short tail where it came from. */
  function finger(c, x, y, k = 0, a = 1, tail = null) {
    c.save();
    c.globalAlpha = a;
    if (tail) {
      c.strokeStyle = 'rgba(255,255,255,0.35)';
      c.lineWidth = 4;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(tail.x, tail.y);
      c.lineTo(x, y);
      c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,0.28)';
    c.beginPath();
    c.arc(x, y, 13, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.95)';
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(x, y, 13, 0, TAU);
    c.stroke();
    // The tap ring, growing out and fading (k: 0..1 since the last shot).
    if (k < 1) {
      c.strokeStyle = `rgba(127,233,255,${(0.9 * (1 - k)).toFixed(3)})`;
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(x, y, 14 + k * 16, 0, TAU);
      c.stroke();
    }
    c.restore();
  }

  /** The drones in play inside the shot (the region the video frames). */
  const inView = (t) => !t.dead && t.x > 600 && t.x < 1100 && t.y > 150 && t.y < 600 && t.hp > 0;

  const ORDER = { cv: [0, 1, 2, 3], bb: [1, 2, 0], cg: [0, 1, 2, 3], bc: [1, 0], ar: [1, 2, 0] };
  /** Turn rates (rad/s): the big triples slowest, the small guns quickest. */
  const RATE = { triple: 2.6, twin: 3.6, mk45: 5 };
  const NEED = 2; // shots on a drone before it goes down
  const EVERY = 0.3; // seconds between shots, turret to turret

  function concept(id) {
    const v = window.__v3;
    const g = v.game();
    const ship = D.SHIPS[id];
    const C = g.map.carrier;
    const order = ORDER[id];
    const angles = ship.mounts.map((m) => (m.kind === 'vls' ? null : m.rest));
    const fires = []; // { i, b, age }
    const shots = []; // { i, b, x0, y0, th, age, dur, kind, spread }
    const sparks = []; // { x, y, age }
    const committed = new Map(); // threat id -> shots sent
    let target = null;
    let mk = { x: 905, y: 330 };
    let prev = { ...mk };
    let t = 0;
    let nextFire = 0.45;
    let oi = 0;
    let ammo = 6;
    let lastShot = -9;

    function pick() {
      const live = g.threats.filter((th) => inView(th) && (committed.get(th.id) ?? 0) < NEED);
      if (!live.length) return null;
      live.sort((a, b) => Math.hypot(a.x - mk.x, a.y - mk.y) - Math.hypot(b.x - mk.x, b.y - mk.y));
      return live[0];
    }

    function fire(i) {
      const m = ship.mounts[i];
      const n = m.kind === 'triple' ? 3 : m.kind === 'twin' ? 2 : 1;
      if (m.kind === 'vls') {
        const cell = D.muzzle(ship, i, C.x, C.y, 0);
        shots.push({ i, x0: cell.x, y0: cell.y, th: target, tx: target.x, ty: target.y, age: 0, dur: 0.75, kind: 'missile' });
      } else {
        for (let b = 0; b < n; b++) {
          const p = D.muzzle(ship, i, C.x, C.y, angles[i], b);
          const dist = Math.hypot(target.x - p.x, target.y - p.y);
          shots.push({ i, b, x0: p.x, y0: p.y, th: target, tx: target.x, ty: target.y, age: -b * 0.035, dur: Math.max(0.22, dist / 950), kind: 'shell', spread: (b - (n - 1) / 2) * 7 });
          fires.push({ i, b, age: -b * 0.035 });
        }
      }
      committed.set(target.id, (committed.get(target.id) ?? 0) + 1);
      ammo = Math.max(0, ammo - 1);
      lastShot = t;
    }

    function step(dt) {
      t += dt;
      v.advance(dt);
      if (!target || target.dead || (committed.get(target.id) ?? 0) >= NEED || !inView(target)) target = pick();
      // The finger glides to its drone and stays on it as it flies.
      prev = { ...mk };
      if (target) {
        const k = 1 - Math.exp(-dt * 11);
        mk = { x: mk.x + (target.x - mk.x) * k, y: mk.y + (target.y - mk.y) * k };
      }
      // Each turret turns to the finger at its own rate.
      ship.mounts.forEach((m, i) => {
        if (m.kind === 'vls') return;
        const want = Math.atan2(mk.y - (C.y + m.y), mk.x - (C.x + m.x));
        const d = angDiff(angles[i], want);
        const r = (RATE[m.kind] ?? 3.6) * (m.toy ? 1.2 : 1) * dt;
        angles[i] += Math.max(-r, Math.min(r, d));
      });
      // Fire in turn: the next turret in the order, once it is on the finger.
      if (target && t >= nextFire && Math.hypot(target.x - mk.x, target.y - mk.y) < 16 && ammo >= 1) {
        const i = order[oi % order.length];
        const m = ship.mounts[i];
        const want = Math.atan2(mk.y - (C.y + m.y), mk.x - (C.x + m.x));
        if (m.kind === 'vls' || Math.abs(angDiff(angles[i], want)) < 0.07) {
          fire(i);
          oi++;
          nextFire = t + EVERY;
        }
      }
      ammo = Math.min(6, ammo + dt * 1.8);
      for (const f of fires) f.age += dt;
      for (const s of sparks) s.age += dt;
      for (const s of shots) {
        s.age += dt;
        if (s.th && !s.th.dead) {
          s.tx = s.th.x;
          s.ty = s.th.y;
        }
        if (s.age >= s.dur && !s.done) {
          s.done = true;
          sparks.push({ x: s.tx + (s.spread ?? 0) * 0.3, y: s.ty, age: 0 });
          if (s.b == null || s.b === 0) {
            s.th.hitsIn = (s.th.hitsIn ?? 0) + 1;
            if (s.th.hitsIn >= NEED && !s.th.dead) {
              s.th.dead = true;
              s.th.hp = 0;
              g.fx.push({ kind: 'boom', x: s.th.x, y: s.th.y, x2: s.th.x, y2: s.th.y, r: 18, age: 0, life: 0.55 });
            }
          }
        }
      }
      while (fires.length && fires[0].age > 0.8) fires.shift();
      while (shots.length && shots[0].done && shots[0].age > shots[0].dur + 0.2) shots.shift();
      while (sparks.length && sparks[0].age > 0.3) sparks.shift();
      draw();
    }

    function draw() {
      const st = {
        ship: id,
        aim: mk,
        angles: angles.slice(),
        fire: fires.filter((f) => f.age >= 0).map((f) => ({ i: f.i, b: f.b, k: f.age / 0.55 })),
        t,
        ammo,
      };
      window.__shipConcept = (c) => D.drawShip(c, C.x, C.y, st);
      window.__conceptOverlay = (c) => {
        for (const s of shots) {
          if (s.done || s.age < 0) continue;
          const p = s.age / s.dur;
          if (s.kind === 'missile') D.missile(c, s.x0, s.y0, s.tx, s.ty, p);
          else D.shell(c, s.x0, s.y0, s.tx + s.spread * (1 - p), s.ty, p);
        }
        for (const s of sparks) {
          const k = s.age / 0.3;
          D.dot(c, s.x, s.y, 4 + k * 8, `rgba(255,230,150,${(0.85 * (1 - k)).toFixed(3)})`);
        }
        finger(c, mk.x, mk.y, (t - lastShot) / 0.35, 1, Math.hypot(mk.x - prev.x, mk.y - prev.y) > 1.5 ? { x: mk.x - (mk.x - prev.x) * 4, y: mk.y - (mk.y - prev.y) * 4 } : null);
      };
      g.steps += 1;
      v.tick(16);
      v.tick(16);
    }

    draw();
    return { step, state: () => ({ t, mk, target: target && target.id, ammo }) };
  }

  window.PV = { concept, finger, inView };
})();
