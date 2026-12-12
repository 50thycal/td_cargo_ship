// The heal and ammo animations' triggers (concept round dec10: the player
// picked heal-weld, "Apply this to the cargo ship too", and for ammo "it
// should be like the heal animation I chose but make it ammo instead").
//
// Render-only: the sim is never asked for anything. Once a frame the app
// hands the game over (MendWatch.observe) and the watch compares it with what
// it saw last: a hull with more points than before was mended (a repair
// crate or a Supply Run repair kit, Damage Control, Lifeboats, a Resupply
// card, a supertanker home, the convoy restored before a boss round), and
// gets the weld; the rack with more rounds than before, when a pickup was
// collected since (an ammo crate, a Supply Run ammo crate, a weapon pickup
// that reloads with Long Loads), gets the loading glints. The rack's own
// reload, round by round (and Overdrive keeping it full, a wave's fresh rack,
// the Shield's refund), is not a pickup and plays nothing. Only the player's
// side: the carrier and the convoy's ships (a Repair Tender mending an enemy
// is a threat, never watched). Nothing here touches the game, so logs and
// replays are untouched.

import type { Game, GameEvent } from '../sim/game';
import { VIP } from '../data/config';

export type MendKind = 'heal' | 'ammo';

export interface Mend {
  kind: MendKind;
  /** 'c' the player's ship, 's' a cargo ship (`id`). */
  on: 'c' | 's';
  id: number;
  /** What came back: hull points (heal) or rounds (ammo). */
  n: number;
  /** The hull (or rack) before and after, and its most. */
  from: number;
  to: number;
  max: number;
  vip: boolean;
  /** Where it was last seen (a cargo ship sails on; one gone keeps this). */
  x: number;
  y: number;
  heading: number;
  /** Seconds played and in all. */
  age: number;
  life: number;
}

/** Seconds each animation runs. */
export const MEND_LIFE: Readonly<Record<MendKind, number>> = { heal: 1.7, ammo: 1.4 };

/** At most this many at once (a Resupply card mends every hull). */
export const MEND_CAP = 12;

/** A jump of more steps than this between two looks (a dev stride, a
 *  replay seek) is not shown: the hulls are taken as they are. */
const MAX_GAP = 600;

/** The pickups whose collection may put rounds in the rack. */
const AMMO_PICKUPS: ReadonlySet<string> = new Set(['ammo', 'weapon']);

/** "+N" for an amount: whole numbers plain, otherwise one decimal. */
export function mendLabel(n: number): string {
  const r = Math.round(n * 10) / 10;
  return `+${Number.isInteger(r) ? r : r.toFixed(1)}`;
}

export interface MendSnap {
  carrierHp: number;
  ammo: number;
  ships: Map<number, number>;
}

export function snapOf(g: Game): MendSnap {
  const ships = new Map<number, number>();
  for (const s of g.ships) ships.set(s.id, s.hp);
  return { carrierHp: g.carrierHp, ammo: g.ammo, ships };
}

/** What was mended between `before` and the game as it is now, given the
 *  events the sim raised in between (not yet drained). Pure. */
export function mendsBetween(before: MendSnap, g: Game, events: readonly GameEvent[]): Mend[] {
  const out: Mend[] = [];
  const c = g.map.carrier;
  const base = { age: 0, heading: 0, vip: false };
  // The carrier: alive, and up on what it had.
  const dc = g.carrierHp - before.carrierHp;
  if (dc >= 0.05 && before.carrierHp > 0) {
    out.push({ ...base, kind: 'heal', on: 'c', id: 0, n: dc, from: before.carrierHp, to: g.carrierHp, max: g.stats.carrierHp, x: c.x, y: c.y, life: MEND_LIFE.heal });
  }
  for (const s of g.ships) {
    const was = before.ships.get(s.id);
    if (was === undefined || was <= 0 || s.hp <= 0) continue;
    const d = s.hp - was;
    if (d < 0.05) continue;
    out.push({
      ...base,
      kind: 'heal',
      on: 's',
      id: s.id,
      n: d,
      from: was,
      to: s.hp,
      max: s.vip ? VIP.hp : g.stats.shipHp,
      vip: !!s.vip,
      x: s.x,
      y: s.y,
      heading: s.heading,
      life: MEND_LIFE.heal,
    });
  }
  // Rounds: only with a pickup collected since the last look. The reload's
  // own round-by-round refill raises no event, so it never plays.
  const da = g.ammo - before.ammo;
  if (da >= 0.5 && events.some((e) => e.kind === 'pickup' && AMMO_PICKUPS.has(e.pickup))) {
    out.push({ ...base, kind: 'ammo', on: 'c', id: 0, n: Math.round(da), from: before.ammo, to: g.ammo, max: g.stats.rack, x: c.x, y: c.y, life: MEND_LIFE.ammo });
  }
  return out;
}

/** The app's watch: looks at the game once a frame, keeps what is playing. */
export class MendWatch {
  list: Mend[] = [];
  private game: Game | null = null;
  private steps = 0;
  private snap: MendSnap | null = null;

  /** Call once a frame, before the frame's events are drained. */
  observe(g: Game): void {
    const fresh = g !== this.game || !this.snap || g.steps < this.steps || g.steps - this.steps > MAX_GAP;
    if (!fresh) {
      for (const m of mendsBetween(this.snap!, g, g.events)) this.add(m);
    } else if (g !== this.game) this.list = [];
    this.game = g;
    this.steps = g.steps;
    this.snap = snapOf(g);
  }

  private add(m: Mend): void {
    // A second mend on the same hull while the first is young: one weld,
    // the amounts summed.
    const same = this.list.find((o) => o.kind === m.kind && o.on === m.on && o.id === m.id && o.age < o.life * 0.4);
    if (same) {
      same.n += m.n;
      same.to = m.to;
      return;
    }
    this.list.push(m);
    if (this.list.length > MEND_CAP) this.list.shift();
  }

  /** Run the animations on by `dt` seconds. */
  tick(dt: number): void {
    if (!this.list.length) return;
    for (const m of this.list) m.age += dt;
    this.list = this.list.filter((m) => m.age < m.life);
  }

  clear(): void {
    this.list = [];
    this.game = null;
    this.snap = null;
  }
}
