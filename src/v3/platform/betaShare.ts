// The public web beta's sharing (docs/WEB_BETA.md): anonymous play logs and
// feedback, sent to the beta's own endpoint (deploy/web-beta/api/beta-log.ts,
// its own Blob store; never the playtest log store). Only the beta build uses
// this (playlogStore.beta.ts, ui/betaFeedback.ts, main.ts).
//
// Anonymous: a random install id made on this device, a coarse device class
// instead of the browser's user agent, and nothing typed but the feedback a
// tester chooses to send. Play logs are on by default, said once on first
// launch (showConsentOnce), and turned off in Settings.

import type { PlayLog } from '../sim/playlog';
import { kv } from './store';

export const ENDPOINT = '/api/beta-log';
const INSTALL_KEY = 'straitwatch.v3.beta.install';
const SHARE_KEY = 'straitwatch.v3.beta.share';
const SEEN_KEY = 'straitwatch.v3.beta.consent';
const PENDING_KEY = 'straitwatch.v3.beta.pending';
const HOME_KEY = 'straitwatch.v3.beta.homescreen';
/** The owner's own device (?owner=1), kept out of the report's headline. */
const OWNER_KEY = 'straitwatch.v3.beta.owner';
/** A test device (?test=1), left out of the report. */
const TEST_KEY = 'straitwatch.v3.beta.test';
/** The public address new players are sent to (docs/WEB_BETA.md). */
export const CANONICAL_ORIGIN = 'https://straitwatch-game.vercel.app';
/** The first public address: still served, for players who already have a
 *  save there. */
const OLD_HOST = 'straitwatch-lake.vercel.app';
/** Play-log parts the beta never sends: playtest notes and ratings, dev,
 *  Test Lab and tools records (the beta has none; dropped to be sure). */
const DROP = ['notes', 'rating', 'notesOnly', 'dev', 'lab', 'tools', 'skips', 'control', 'campaign'] as const;
/** Under the endpoint's 1 MB cap, with room. */
const MAX_BODY = 900 * 1024;

function read(key: string): string | null {
  try {
    return kv.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string): void {
  try {
    kv.setItem(key, value);
  } catch {
    // storage refused (private mode): this session only
  }
}

let sessionInstall: string | null = null;

/** This device's random id (a v4 UUID), made on first use. */
export function installId(): string {
  const kept = read(INSTALL_KEY);
  if (kept && /^[0-9a-f-]{36}$/.test(kept)) return kept;
  sessionInstall ??= crypto.randomUUID();
  write(INSTALL_KEY, sessionInstall);
  return sessionInstall;
}

/** How this device is marked: the owner's own (`owner`), or a test
 *  browser (`test`: marked with ?test=1, or driven by automation, as the
 *  e2e runs are). Sent on every record so the report can sort them out. */
export function deviceFlags(): { owner?: true; test?: true } {
  const out: { owner?: true; test?: true } = {};
  if (read(OWNER_KEY) === '1') out.owner = true;
  if (read(TEST_KEY) === '1' || (typeof navigator !== 'undefined' && navigator.webdriver === true)) out.test = true;
  return out;
}

/** Launch: `?owner=1` (or `0`) marks this device as the owner's (or not),
 *  `?test=1` (or `0`) as a test device. The mark stays on the device; the
 *  address loses the parameter so a bookmark or a home-screen icon made
 *  after doesn't carry it. Returns what was changed, if anything. */
export function applyDeviceMarks(loc: Location = location, hist: History = history): 'owner-on' | 'owner-off' | 'test-on' | 'test-off' | null {
  let url: URL;
  try {
    url = new URL(loc.href);
  } catch {
    return null;
  }
  let changed: 'owner-on' | 'owner-off' | 'test-on' | 'test-off' | null = null;
  for (const [param, key, on, off] of [
    ['owner', OWNER_KEY, 'owner-on', 'owner-off'],
    ['test', TEST_KEY, 'test-on', 'test-off'],
  ] as const) {
    const v = url.searchParams.get(param);
    if (v === null) continue;
    write(key, v === '0' ? '0' : '1');
    changed = v === '0' ? off : on;
    url.searchParams.delete(param);
  }
  if (changed) {
    try {
      hist.replaceState(hist.state, '', url.pathname + url.search + url.hash);
    } catch {
      // the mark is kept either way
    }
  }
  return changed;
}

/** One public address: a new visitor on the first address (no save there,
 *  not a home-screen launch) goes to the current one, so a player isn't
 *  counted once per address. A player with a save on the old address stays
 *  there with it. True when the page is leaving. */
export function toCanonicalHost(loc: Location = location, storage: Storage | null = safeLocalStorage()): boolean {
  if (loc.hostname !== OLD_HOST) return false;
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches);
  if (standalone || !storage) return false;
  for (let i = 0; i < storage.length; i++) if (storage.key(i)?.startsWith('straitwatch')) return false;
  loc.replace(CANONICAL_ORIGIN + loc.pathname + loc.search + loc.hash);
  return true;
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Are play logs shared? On unless turned off in Settings. */
export function shareOn(): boolean {
  return read(SHARE_KEY) !== 'off';
}

export function setShare(on: boolean): void {
  write(SHARE_KEY, on ? 'on' : 'off');
  if (!on) write(PENDING_KEY, '[]');
}

/** The browser's family, in place of its user agent. */
export function uaClass(ua = navigator.userAgent): 'ios' | 'android' | 'mac' | 'windows' | 'linux' | 'other' {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  if (/Macintosh|Mac OS X/.test(ua)) return 'mac';
  if (/Windows/.test(ua)) return 'windows';
  if (/Linux|CrOS/.test(ua)) return 'linux';
  return 'other';
}

/** How the game fitted the screen (the player's phone, Dec 13: the game
 *  sat 62 px short of an 874×402 screen): a home-screen launch or not, the
 *  screen, and the game's own size. No more than a size. */
export function fitInfo(): { app?: boolean; sw?: number; sh?: number; gw?: number; gh?: number } {
  if (typeof document === 'undefined' || typeof screen === 'undefined') return {};
  const app =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches);
  const root = document.getElementById('app')?.getBoundingClientRect();
  return { app, sw: Math.round(screen.width) || 0, sh: Math.round(screen.height) || 0, gw: Math.round(root?.width ?? 0), gh: Math.round(root?.height ?? 0) };
}

/** The log as the beta sends it: no notes or dev parts, a device class for a
 *  user agent, and the inputs dropped if it would not fit. */
export function anonymize(log: PlayLog): PlayLog {
  const out = { ...log } as Record<string, unknown>;
  for (const k of DROP) delete out[k];
  const d = log.device;
  out.device = { w: Math.round(d?.w ?? 0) || 1, h: Math.round(d?.h ?? 0) || 1, dpr: d?.dpr || 1, touch: !!d?.touch, ua: uaClass(), ...fitInfo() };
  const fits = JSON.stringify(out).length < MAX_BODY;
  return (fits ? out : { ...out, commands: [], truncated: true }) as unknown as PlayLog;
}

/** The page is being hidden or closed: on iPhone the page is usually
 *  frozen moments later, before an ordinary request can finish. */
let leavingNow = false;
let watchingLeave = false;
function watchLeave(): void {
  if (watchingLeave || typeof addEventListener !== 'function') return;
  watchingLeave = true;
  addEventListener('pagehide', () => (leavingNow = true), { capture: true });
  addEventListener('pageshow', () => (leavingNow = false), { capture: true });
}
function leaving(): boolean {
  watchLeave();
  return leavingNow || (typeof document !== 'undefined' && document.visibilityState === 'hidden');
}

/** sendBeacon's limit is 64 KB in flight; keep under it. */
const BEACON_MAX = 60_000;

/** 'sent': the endpoint took it (or refused it for good: a bad record won't
 *  get better by resending). 'queued': handed to the browser as the page
 *  left; it most likely arrives, but nothing confirms it, so it is kept and
 *  sent again on the next launch (a run's record is overwritten, so a
 *  repeat is harmless). 'failed': try again later. */
async function post(body: unknown): Promise<'sent' | 'queued' | 'failed'> {
  const text = JSON.stringify(body);
  // Leaving: a beacon is the one send the browser finishes after the page is
  // frozen or gone (a fetch, even keepalive, is often cut off on iPhone).
  if (leaving() && text.length < BEACON_MAX && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      if (navigator.sendBeacon(ENDPOINT, new Blob([text], { type: 'application/json' }))) return 'queued';
    } catch {
      // fall through to fetch
    }
  }
  try {
    // same-origin: the public site sets no cookies, and on a protected
    // preview Vercel's own login cookie lets a test run's posts through.
    const res = await fetch(ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json' }, body: text, keepalive: text.length < BEACON_MAX, credentials: 'same-origin' });
    if (res.ok) return 'sent';
    // Too many, or a timeout: worth sending again. Any other 4xx (a bad
    // record) won't get better by resending.
    if (res.status === 408 || res.status === 429) return 'failed';
    return res.status >= 400 && res.status < 500 ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

interface Pending {
  id: string;
  body: unknown;
}

function pending(): Pending[] {
  try {
    const list = JSON.parse(read(PENDING_KEY) ?? '[]') as Pending[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** The largest run record kept ahead of a send on leaving (most go out in
 *  a beacon, under 60 KB; the save shares the device's storage). */
const KEEP_MAX = 250 * 1024;

/** Keep a record to send again (the newest few; a run keeps only its last). */
function keep(p: Pending): void {
  write(PENDING_KEY, JSON.stringify([...pending().filter((x) => x.id !== p.id), p].slice(-5)));
}

function drop(id: string): void {
  write(PENDING_KEY, JSON.stringify(pending().filter((x) => x.id !== id)));
}

/** Send a run's log (early in wave 1, each wave, on leaving, and at the
 *  end; one record per run, overwritten as it goes). */
export async function shareRun(log: PlayLog): Promise<boolean> {
  if (!shareOn()) return false;
  const body = { kind: 'run', install: installId(), log: anonymize(log), ...deviceFlags() };
  const id = `run:${log.id}`;
  // Leaving: kept first, so if the page is frozen mid-send (or the beacon
  // is lost) the next launch sends it again.
  if (leaving() && JSON.stringify(body).length < KEEP_MAX) keep({ id, body });
  const state = await post(body);
  if (state === 'sent') drop(id);
  else if (state === 'failed') keep({ id, body });
  return state !== 'failed';
}

/** Send a tester's feedback. Sent even with play logs off: they typed it to
 *  send it. */
export async function shareFeedback(f: { where: 'pause' | 'result' | 'menu'; text: string; build: string; map?: string; wave?: number; runId?: string }): Promise<boolean> {
  const body = { kind: 'feedback', install: installId(), at: new Date().toISOString(), ...f, text: f.text.trim().slice(0, 2000), ...deviceFlags() };
  const state = await post(body);
  // (A queued note isn't kept: sending it again would show it twice.)
  if (state === 'failed') keep({ id: `fb:${body.at}`, body });
  return state !== 'failed';
}

/** Launch: send what didn't get through last time. */
export async function flushPending(): Promise<number> {
  let n = 0;
  for (const p of pending()) {
    if ((p.body as { kind?: string }).kind === 'run' && !shareOn()) continue;
    if ((await post(p.body)) === 'sent') {
      drop(p.id);
      n++;
    }
  }
  return n;
}

/** A visit (one record per device per day, sent once play data is shared):
 *  so the owner can count players who opened the game, came back, or left
 *  without starting a run. `first`: this device's first visit. */
export async function shareSession(first = false): Promise<boolean> {
  if (!shareOn()) return false;
  const d = { w: Math.round(innerWidth) || 1, h: Math.round(innerHeight) || 1, dpr: devicePixelRatio || 1, touch: navigator.maxTouchPoints > 0, ua: uaClass(), ...fitInfo() };
  const body = { kind: 'session', install: installId(), at: new Date().toISOString(), day: new Date().toISOString().slice(0, 10), build: __BUILD__, first, device: d, ...deviceFlags() };
  return (await post(body)) !== 'failed';
}

/** Launch, for a player who already answered the first-launch card (a new
 *  player's first visit is sent when they press OK). */
export function shareSessionOnLaunch(): void {
  if (read(SEEN_KEY)) void shareSession(false);
}

/** A file name and position from a stack line, nothing more (no page
 *  address, no query). */
function frame(line: string): string | null {
  const m = /([A-Za-z0-9_.-]+\.(?:js|ts|mjs|html)):(\d+)(?::(\d+))?/.exec(line);
  return m ? `${m[1]}:${m[2]}${m[3] ? `:${m[3]}` : ''}` : null;
}

/** Scrub an error message: no addresses, at most 200 characters. */
function cleanMessage(msg: string): string {
  return msg.replace(/https?:\/\/\S+/g, '<url>').replace(/\s+/g, ' ').trim().slice(0, 200) || 'unknown error';
}

const ERRORS_PER_SESSION = 5;
let errorsSent = 0;
const errorsSeen = new Set<string>();

/** Send one script error (play data on, a few per visit, each message once). */
export function shareError(err: unknown, kind: 'error' | 'rejection', where: { map?: string; wave?: number } = {}): void {
  if (!shareOn() || errorsSent >= ERRORS_PER_SESSION) return;
  const e = err instanceof Error ? err : null;
  const message = cleanMessage(e ? `${e.name}: ${e.message}` : String(err));
  if (errorsSeen.has(message)) return;
  errorsSeen.add(message);
  errorsSent++;
  const stack = (e?.stack ?? '').split('\n').map(frame).filter((f): f is string => !!f).slice(0, 6);
  const body: Record<string, unknown> = { kind: 'error', install: installId(), at: new Date().toISOString(), build: __BUILD__, type: kind, message, stack, ...deviceFlags() };
  if (where.map && /^[a-z0-9-]{1,32}$/.test(where.map)) body.map = where.map;
  if (typeof where.wave === 'number' && Number.isFinite(where.wave)) body.wave = Math.max(0, Math.min(999, Math.round(where.wave)));
  void post(body);
}

/** Report uncaught script errors and promise rejections from the page. */
export function watchErrors(where: () => { map?: string; wave?: number }): void {
  const at = (): { map?: string; wave?: number } => {
    try {
      return where();
    } catch {
      return {};
    }
  };
  addEventListener('error', (ev) => shareError((ev as ErrorEvent).error ?? (ev as ErrorEvent).message ?? 'script error', 'error', at()));
  addEventListener('unhandledrejection', (ev) => shareError((ev as PromiseRejectionEvent).reason, 'rejection', at()));
}

/** First launch: a small card over the menu saying what is shared, with
 *  OK and Turn off, and the privacy page linked. Shown once; it only shows
 *  on the menu (ui/betaFeedback.ts styles), so it never covers a run or the
 *  briefing's Sail button. */
export function showConsentOnce(root: HTMLElement): void {
  if (read(SEEN_KEY)) return;
  const wrap = document.createElement('div');
  wrap.className = 'beta-consent';
  wrap.dataset.betaConsent = '1';
  const card = document.createElement('div');
  card.className = 'beta-consent-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Play data');
  const h = document.createElement('strong');
  h.textContent = 'Play data';
  const text = document.createElement('p');
  text.append('Straitwatch sends anonymous play logs (no names or emails) to help tune the game. You can change this any time in Settings. ');
  const link = document.createElement('a');
  link.href = './privacy.html';
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = 'Privacy';
  text.append(link);
  const row = document.createElement('div');
  row.className = 'beta-consent-row';
  const done = (share: boolean): void => {
    setShare(share);
    write(SEEN_KEY, '1');
    wrap.remove();
    if (share) void shareSession(true);
  };
  const off = document.createElement('button');
  off.type = 'button';
  off.textContent = 'Turn off';
  off.dataset.betaConsentOff = '1';
  off.addEventListener('click', () => done(false));
  const ok = document.createElement('button');
  ok.type = 'button';
  ok.className = 'go';
  ok.textContent = 'OK';
  ok.dataset.betaConsentOk = '1';
  ok.addEventListener('click', () => done(true));
  row.append(off, ok);
  // On an iPhone in the browser: how to play full screen, in the same card
  // (so a new player gets one card, not two).
  const ios = iosBrowser();
  if (ios) write(HOME_KEY, '1');
  card.append(h, text, ...(ios ? [homeScreenTip(ios)] : []), row);
  wrap.append(card);
  root.append(wrap);
  ok.focus();
}

/** After ?owner= or ?test=: a small card saying what this device is now
 *  marked as (on the owner's phone only; players never see it). */
export function showDeviceMark(root: HTMLElement, mark: NonNullable<ReturnType<typeof applyDeviceMarks>>): void {
  const text: Record<typeof mark, [string, string]> = {
    'owner-on': ['Marked as your device', "Your play on this device shows on its own in the player report, apart from other players'. Each browser and home-screen icon is marked separately."],
    'owner-off': ['Owner mark removed', "This device's play counts as a player's again."],
    'test-on': ['Marked as a test device', 'Play on this device is left out of the player report.'],
    'test-off': ['Test mark removed', "This device's play counts again."],
  };
  const wrap = document.createElement('div');
  wrap.className = 'beta-consent';
  wrap.dataset.betaMark = mark;
  const card = document.createElement('div');
  card.className = 'beta-consent-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', text[mark][0]);
  const h = document.createElement('strong');
  h.textContent = text[mark][0];
  const p = document.createElement('p');
  p.textContent = text[mark][1];
  const row = document.createElement('div');
  row.className = 'beta-consent-row';
  const ok = document.createElement('button');
  ok.type = 'button';
  ok.className = 'go';
  ok.textContent = 'OK';
  ok.addEventListener('click', () => wrap.remove());
  row.append(ok);
  card.append(h, p, row);
  wrap.append(card);
  root.append(wrap);
}

/** An iPhone or iPad page outside the home screen: 'safari' (Share → Add to
 *  Home Screen works), 'inapp' (an app's own browser, such as X's, which has
 *  no Add to Home Screen), or null (not iOS, or already on the home screen). */
export function iosBrowser(nav: Navigator = navigator, standalone = matchMedia('(display-mode: standalone)').matches): 'safari' | 'inapp' | null {
  const ua = nav.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  if (!ios || standalone || (nav as Navigator & { standalone?: boolean }).standalone === true) return null;
  // Safari, and Chrome/Firefox/Edge for iOS (which also offer Add to Home
  // Screen), carry a "Safari/" token; apps' own browsers don't.
  return /Safari\//.test(ua) && !/Twitter|FBAN|FBAV|Instagram|Line\//.test(ua) ? 'safari' : 'inapp';
}

function homeScreenTip(kind: 'safari' | 'inapp'): HTMLElement {
  const tip = document.createElement('p');
  tip.className = 'beta-tip';
  tip.dataset.betaHomeTip = kind;
  tip.textContent =
    kind === 'safari'
      ? 'For full screen on iPhone: tap Share (the square with the arrow), then Add to Home Screen, and play from the new icon.'
      : 'For full screen on iPhone: open this page in Safari (the ⋯ or compass button), then tap Share, Add to Home Screen, and play from the new icon.';
  return tip;
}

/** Players who answered the first-launch card before the full-screen tip
 *  existed (or on a later visit): the tip once, on the menu, on an iPhone
 *  that isn't playing from the home screen. */
export function showHomeScreenHintOnce(root: HTMLElement): void {
  const ios = iosBrowser();
  if (!ios || read(HOME_KEY) || !read(SEEN_KEY)) return;
  const wrap = document.createElement('div');
  wrap.className = 'beta-consent';
  wrap.dataset.betaHomescreen = '1';
  const card = document.createElement('div');
  card.className = 'beta-consent-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Play full screen');
  const h = document.createElement('strong');
  h.textContent = 'Play full screen';
  const row = document.createElement('div');
  row.className = 'beta-consent-row';
  const ok = document.createElement('button');
  ok.type = 'button';
  ok.className = 'go';
  ok.textContent = 'Got it';
  ok.dataset.betaHomescreenOk = '1';
  ok.addEventListener('click', () => {
    write(HOME_KEY, '1');
    wrap.remove();
  });
  row.append(ok);
  card.append(h, homeScreenTip(ios), row);
  wrap.append(card);
  root.append(wrap);
  ok.focus();
}
