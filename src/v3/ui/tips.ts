// New player tips (the notifications round, docs/design/v3-notifications.md;
// the player's text review: "this type of message is more of like a
// tutorial ... it should be like across the main screen here and should be
// able to easily dismissed by hitting a little X ... glow one of the attacks
// coming to tap it and then as soon as they [do], that message would
// disappear").
//
// A tip is a card across the middle of the battlefield, one at a time, with
// an X. Taps go through it to the water (only the X takes a tap), so the
// player can do what it says with the card still up. A tip can point at
// something on the field (a threat to tap, a drop to pick up): a ring
// pulses round it (drawn by the app over the frame). It goes the moment the
// player does the thing, at the X, or after its time. Each is shown once a
// save (platform/seen.ts; Settings → Show tips again), and only at
// Call-outs: All.
//
// The first time a tip that asks for a tap has its target on the field, the
// game eases into a short slow-motion (TIP_SLOW of normal speed for
// TIP_SLOW_HOLD real seconds, then back), so a new player has a moment to
// read and tap without the game stopping. Never while a bot plays, never in
// a replay, and a sim step is a sim step: only how many run per real second
// changes, so play logs and replays are untouched.

import { iconSvg, type CalloutIcon } from './alerts';

/** A point on the field (world units) and the ring's radius there. */
export interface TipMark {
  x: number;
  y: number;
  r: number;
}

/** A tip, as the app asks for one. `G` is the game (kept generic so this
 *  file stays free of the sim, for the unit tests). */
export interface TipSpec<G = unknown> {
  /** Stable name (data-tip on the card, tests). */
  id: string;
  title: string;
  sub?: string;
  icon?: CalloutIcon;
  /** Where it points this frame (null: nothing to point at right now). */
  target?: (g: G) => TipMark | null;
  /** The player has done what it asks: it goes. */
  done?: (g: G) => boolean;
  /** Slow the game while its target is first up (a tap it asks for). */
  slow?: boolean;
  /** Stop the game while its target is up, until the tip is done or closed
   *  (CrazyGames resubmission: the first map's first threat waits for the
   *  first shot, so no ship is lost before the player has fired). No time
   *  limit while it holds. */
  hold?: boolean;
  /** Real seconds up, at the most. */
  ttl?: number;
}

/** A tip that only says something: up this long (real s). */
export const TIP_TTL = 6;
/** A tip that asks for a tap stays until it is done, or this long. */
export const TIP_ACTION_TTL = 18;
/** Slow motion: this fraction of the normal speed ... */
export const TIP_SLOW = 0.35;
/** ... held this long (real s) once the target is up ... */
export const TIP_SLOW_HOLD = 2.2;
/** ... eased in and out over this long (real s). */
export const TIP_SLOW_EASE = 0.3;

/** The game's speed under a tip that slows it, `t` real seconds after its
 *  target first showed: in, held, out, then normal. */
export function tipTimeScale(t: number): number {
  if (t < 0) return 1;
  const k = (x: number) => Math.max(0, Math.min(1, x));
  if (t < TIP_SLOW_EASE) return 1 - (1 - TIP_SLOW) * k(t / TIP_SLOW_EASE);
  if (t < TIP_SLOW_EASE + TIP_SLOW_HOLD) return TIP_SLOW;
  return TIP_SLOW + (1 - TIP_SLOW) * k((t - TIP_SLOW_EASE - TIP_SLOW_HOLD) / TIP_SLOW_EASE);
}

/** A tip that holds the game: eased down to a stop over TIP_SLOW_EASE real
 *  seconds once its target is up, then stopped until it is done. */
export function tipHoldScale(t: number): number {
  if (t < 0) return 1;
  return Math.max(0, 1 - t / TIP_SLOW_EASE);
}

/** Why a tip went. */
export type TipEnd = 'done' | 'closed' | 'timeout' | 'cleared';

/** The tips waiting and the one up, without the page (unit tests drive it;
 *  TipCard draws it). */
export class TipQueue<G = unknown> {
  current: TipSpec<G> | null = null;
  private waiting: TipSpec<G>[] = [];
  /** Real seconds the current tip has been up. */
  private age = 0;
  /** Real seconds since its target first showed (-1: not yet). */
  private slowT = -1;
  /** Where the current tip points (last frame). */
  mark: TipMark | null = null;
  /** How each tip went, in order (tests, the session report). */
  readonly ended: { id: string; how: TipEnd }[] = [];

  offer(spec: TipSpec<G>): void {
    if (this.current?.id === spec.id || this.waiting.some((w) => w.id === spec.id)) return;
    if (!this.current) this.start(spec);
    else this.waiting.push(spec);
  }

  /** Per frame while the game runs, with real seconds elapsed. */
  update(real: number, g: G): void {
    const c = this.current;
    if (!c) return;
    this.age += real;
    if (c.done?.(g)) return this.end('done');
    this.mark = c.target?.(g) ?? null;
    if (this.mark && this.slowT < 0) this.slowT = 0;
    else if (this.slowT >= 0) this.slowT += real;
    if (c.hold && this.mark) return;
    if (this.age >= (c.ttl ?? (c.done ? TIP_ACTION_TTL : TIP_TTL))) this.end('timeout');
  }

  /** The game's speed now (1: not slowed). */
  get timeScale(): number {
    const c = this.current;
    if (c?.hold && this.slowT >= 0) return this.mark ? tipHoldScale(this.slowT) : 1;
    return c?.slow && this.slowT >= 0 ? tipTimeScale(this.slowT) : 1;
  }

  /** The X. */
  close(): void {
    if (this.current) this.end('closed');
  }

  /** Everything off (a run ends, a wave ends). */
  clear(): void {
    this.waiting = [];
    if (this.current) this.end('cleared');
  }

  /** Called when the current tip changes (the card redraws). */
  onChange: (spec: TipSpec<G> | null, how?: TipEnd) => void = () => {};

  private start(spec: TipSpec<G>): void {
    this.current = spec;
    this.age = 0;
    this.slowT = -1;
    this.mark = null;
    this.onChange(spec);
  }

  private end(how: TipEnd): void {
    const c = this.current!;
    this.ended.push({ id: c.id, how });
    this.current = null;
    this.mark = null;
    this.onChange(null, how);
    const next = how === 'cleared' ? undefined : this.waiting.shift();
    if (next) this.start(next);
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

/** The card itself: eyebrow (the category), the words, the X. */
export class TipCard<G = unknown> {
  readonly el = el('div', 'v3-tip');
  readonly queue = new TipQueue<G>();

  constructor() {
    this.el.setAttribute('role', 'status');
    this.queue.onChange = (spec) => {
      if (!spec) {
        this.el.classList.remove('show');
        delete this.el.dataset.tip;
        return;
      }
      const icon = el('i', 'v3-tip-icon');
      icon.innerHTML = iconSvg(spec.icon ?? 'bulb');
      const eyebrow = el('span', 'v3-tip-eyebrow', 'New player tip');
      const text = el('div', 'v3-tip-text');
      text.append(eyebrow, el('strong', '', spec.title), ...(spec.sub ? [el('span', 'v3-tip-sub', spec.sub)] : []));
      const x = el('button', 'v3-tip-close');
      x.type = 'button';
      x.dataset.tipClose = '1';
      x.setAttribute('aria-label', 'Dismiss tip');
      x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
      // The X takes its tap; it never reaches the water as a shot.
      x.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.queue.close();
      });
      x.addEventListener('click', (ev) => ev.stopPropagation());
      // A tip that holds the game (the first shot, for a new player) has no
      // X: the logs (Dec 23 2026) had a new player close it, never fire,
      // and lose the run. It goes at the shot it asks for.
      this.el.replaceChildren(icon, text, ...(spec.hold ? [] : [x]));
      this.el.dataset.tip = spec.id;
      this.band = 'mid';
      this.el.dataset.band = 'mid';
      this.el.classList.remove('show');
      void this.el.offsetWidth;
      this.el.classList.add('show');
    };
  }

  /** Where the card stands: the middle of the field, unless that would
   *  cover the very thing it points at; then a band above or below it,
   *  chosen when the target first shows and kept (it does not chase it). */
  private band: TipBand = 'mid';

  /** Per frame: `y` the target's screen y (null: none), the field's top and
   *  height on the screen (px). */
  place(y: number | null, top: number, height: number): void {
    if (!this.queue.current) return;
    if (this.band === 'mid' && y !== null) {
      const band = tipBand(y, top, height, this.el.offsetHeight);
      if (band !== 'mid') {
        this.band = band;
        this.el.dataset.band = band;
      }
    }
    this.el.style.top = `${top + height * TIP_BAND_Y[this.band]}px`;
  }
}

/** The card's bands on the field: the middle, or clear above or below. */
export type TipBand = 'mid' | 'up' | 'down';
export const TIP_BAND_Y: Record<TipBand, number> = { mid: 0.5, up: 0.27, down: 0.72 };

/** The band for a card `h` px tall with its target at screen y: the middle
 *  unless the target is under it (or within 40 px of it). */
export function tipBand(y: number, top: number, height: number, h: number): TipBand {
  const mid = top + height * TIP_BAND_Y.mid;
  if (Math.abs(y - mid) >= h / 2 + 40) return 'mid';
  return y < mid ? 'down' : 'up';
}
