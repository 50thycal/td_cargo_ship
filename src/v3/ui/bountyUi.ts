// The web beta's bounty pieces (docs/BOUNTY.md): the sheet for the X handle
// (behind the menu's Bounty button, so the menu stays lean) and the claim
// strip on the end screen (the one screen a player screenshots as proof).

import type { Game } from '../sim/game';
import { BOUNTY_MAPS, WEIGHTS, projectScore } from '../../../deploy/web-beta/api/_bounty';
import { MAPS } from '../data/maps';
import type { MapId } from '../data/mapTypes';
import { DEV_HANDLE, bountyAsked, bountyHandle, bountyRun, bountyTag, claimRuns, clearBountyTag, endBountyRun, fetchStanding, lastStanding, setBountyAsked, setBountyHandle, type PlayerStanding, type RunEarned } from '../platform/bounty';
import { betaStyles } from './betaFeedback';

const STYLE = `
.bounty-in{display:block;box-sizing:border-box;width:100%;min-height:46px;border-radius:8px;border:1px solid #2a4552;background:#071016;color:#e6f0f4;font:17px/1.3 system-ui,sans-serif;padding:8px 10px}
.beta-fb[data-bounty-sheet],.beta-fb[data-bounty-ask]{overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.beta-fb[data-bounty-sheet] .beta-fb-card,.beta-fb[data-bounty-ask] .beta-fb-card{margin:auto 0;flex:none}
.bounty-head{display:flex;align-items:flex-start;gap:8px}
.bounty-head h2{flex:1}
.bounty-x{flex:none;width:40px;height:40px;margin:-8px -8px 0 0;border:0;border-radius:8px;background:none;color:#9fb3bd;font:22px/1 system-ui,sans-serif;cursor:pointer}
.bounty-x:hover{color:#e6f0f4;background:#11232d}
@media (orientation:landscape) and (max-height:540px){
.beta-fb[data-bounty-sheet],.beta-fb[data-bounty-ask]{padding:6px max(16px,env(safe-area-inset-right)) 6px max(16px,env(safe-area-inset-left))}
.beta-fb[data-bounty-sheet] .beta-fb-card,.beta-fb[data-bounty-ask] .beta-fb-card{width:min(620px,100%);padding:10px 14px}
.bounty-score{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:12px;padding:6px 10px}
.bounty-score .bs-num{font-size:22px}
.bounty-score details{flex-basis:100%}
.bounty-in{min-height:40px}
}
.bounty-lbl{display:block;margin:0 0 4px;font:600 13px system-ui,sans-serif;color:#e6f0f4}
.bounty-lbl small{display:block;font-weight:400;font-size:12px;color:#9fb3bd}
.v3-bounty-claim .bc-out{flex-basis:100%;font-size:12px;color:#ffc46b}
.bounty-tag{display:inline-block;margin:0 0 8px;padding:2px 8px;border-radius:6px;background:#11232d;color:#5fd4e6;font:600 12px system-ui,sans-serif;letter-spacing:.06em}
.bounty-tag button{margin-left:6px;border:0;background:none;color:#9fb3bd;font:12px system-ui,sans-serif;cursor:pointer;text-decoration:underline}
.bounty-score{margin:0 0 8px;padding:8px 10px;border-radius:8px;background:#11232d}
.bounty-score .bs-num{display:block;font:700 26px/1.1 ui-monospace,Menlo,Consolas,monospace;color:#fff}
.bounty-score .bs-code{display:block;margin-top:2px;font:700 18px/1.2 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.1em;color:#fff;user-select:all}
.bounty-score .bs-code .bs-label{display:inline;letter-spacing:.12em}
.bounty-score .bs-post{display:block;margin-top:2px;font-size:12px;color:#cfdde3}
.v3-bounty-claim .bc-post{flex-basis:100%;font-size:12px;color:#9fb3bd}
.bounty-score .bs-label{display:block;font:600 11px system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#5fd4e6}
.bounty-score details{margin-top:4px;font-size:13px;color:#cfdde3}
.bounty-score summary{cursor:pointer;color:#5fd4e6}
.bounty-score table{width:100%;border-collapse:collapse;margin-top:4px}
.bounty-score td{padding:2px 0}
.bounty-score td:last-child{text-align:right;font-family:ui-monospace,Menlo,Consolas,monospace}
.bounty-score .bs-maps td{color:#9fb3bd;font-size:12px}
.v3-bounty-claim .bc-score{border:0;background:none;padding:0;color:#e6f0f4;font:inherit;text-decoration:underline dotted;cursor:pointer}
.bounty-how{margin:0 0 8px;color:#9fb3bd;font-size:13px}
.bounty-how summary{cursor:pointer;color:#5fd4e6}
.bounty-how p{margin:6px 0 0}
.v3-bounty-claim{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:center;column-gap:10px;margin:6px 0 0;padding:6px 12px;border-radius:10px;border:1px solid #2a6b78;background:rgba(9,30,38,.92);text-align:center;color:#e6f0f4;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
.v3-bounty-claim .bc-label{font:600 11px system-ui,sans-serif;letter-spacing:.14em;color:#5fd4e6;text-transform:uppercase}
.v3-bounty-claim .bc-code{font:700 clamp(22px,5vw,32px)/1.15 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.12em;color:#fff;user-select:all}
.v3-bounty-claim .bc-who{flex-basis:100%;font-size:13px;color:#cfdde3}
.v3-bounty-claim .bc-who b{color:#9fb3bd;font-weight:400}
.v3-bounty-claim.wait .bc-who,.v3-bounty-claim.fail .bc-who{color:#ffc46b}
.v3-bounty-claim .bc-retry{margin:4px 0 2px;min-height:40px;min-width:96px;border-radius:9px;border:1px solid #5fd4e6;background:#5fd4e6;color:#04121a;font:600 14px system-ui,sans-serif;cursor:pointer}
`;

function styles(): void {
  betaStyles();
  if (document.getElementById('bounty-style')) return;
  const s = document.createElement('style');
  s.id = 'bounty-style';
  s.textContent = STYLE;
  document.head.append(s);
}

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

/** How the bounty is scored, in one line for players (docs/BOUNTY.md). */
export const BOUNTY_RULE = `The bounty is for the first area, Home Waters: maps 1 to 5, in any order. Maps after map 5 don't count. Each wave cleared ${WEIGHTS.wave} (once per map: replaying a wave you've cleared there adds nothing), each map cleared ${WEIGHTS.mapCleared.toLocaleString('en-US')}, each boss beaten ${WEIGHTS.bossBeaten.toLocaleString('en-US')}, each new Armory card ${WEIGHTS.card}, plus your best score on each map ÷ ${WEIGHTS.pointsDivisor}. Your score adds up all your runs. Highest verified bounty score wins.`;

/** What to post, and when: once, at the end (docs/BOUNTY.md). */
export const POST_ONCE = 'Post once, when you\'re done playing: a screenshot of your bounty score and its code. Your latest code counts.';

const fmt = (n: number) => n.toLocaleString('en-US');

/** The player's bounty score, big, and what it is made of behind a tap. */
function scoreBlock(s: PlayerStanding | null, loading: boolean): HTMLElement {
  const box = make('div', 'bounty-score');
  box.dataset.bountyScore = s ? String(s.score) : '';
  box.append(make('span', 'bs-label', 'Your bounty score'));
  if (!s) {
    box.append(make('span', 'bs-num', loading ? '…' : '0'));
    if (!loading) box.append(make('span', '', 'No bounty runs yet: play map 1 to start.'));
    return box;
  }
  box.append(make('span', 'bs-num', fmt(s.score)));
  // The score's code: what the player posts, once, when they're done.
  if (s.code) {
    const c = make('span', 'bs-code');
    c.dataset.bountyScoreCode = s.code;
    c.append(make('span', 'bs-label', 'Code '), make('b', '', s.code));
    box.append(c, make('span', 'bs-post', POST_ONCE));
  }
  const more = make('details');
  more.append(make('summary', '', 'Breakdown'));
  const t = make('table');
  const row = (label: string, value: string, cls = '') => {
    const tr = make('tr', cls);
    tr.append(make('td', '', label), make('td', '', value));
    t.append(tr);
  };
  if (s.waves !== undefined) row(`Waves cleared ${s.waves}/50`, fmt(s.waves * WEIGHTS.wave));
  row(`Maps cleared ${s.mapsCleared}/5`, fmt(s.mapsCleared * WEIGHTS.mapCleared));
  row(`Bosses beaten ${s.bosses}/5`, fmt(s.bosses * WEIGHTS.bossBeaten));
  row(`New Armory cards ${s.cards}`, fmt(s.cards * WEIGHTS.card));
  row(`Best scores ÷ ${WEIGHTS.pointsDivisor}`, fmt(s.points));
  for (const m of s.maps) {
    const name = MAPS[m.map as MapId]?.name ?? m.map;
    row(`${name}${m.waves !== undefined ? ` · wave ${m.waves}/10` : ''}${m.cleared ? ' ✓' : ''}${m.boss ? ' ☠' : ''}`, m.best ? fmt(m.best) : '–', 'bs-maps');
  }
  more.append(t);
  // Where the next points are: a map not cleared yet (any order).
  const next = s.maps.find((m) => !m.cleared);
  if (next) more.append(make('p', '', `Next: each new wave on ${MAPS[next.map as MapId]?.name ?? next.map} adds ${WEIGHTS.wave}, clearing it ${fmt(WEIGHTS.mapCleared)}, its boss rounds ${fmt(WEIGHTS.bossBeaten)} more.`));
  box.append(more);
  return box;
}

/** The menu button's label: the handle once set. */
export function bountyLabel(): string {
  const h = bountyHandle();
  return h ? `@${h}` : 'Bounty';
}

/** The handle sheet over whatever is showing; `onClose` when it goes. */
export function openBountySheet(root: HTMLElement, onClose: () => void = () => undefined): void {
  styles();
  root.querySelector('.beta-fb')?.remove();
  const wrap = make('div', 'beta-fb');
  wrap.dataset.bountySheet = '1';
  const card = make('div', 'beta-fb-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-label', 'Bounty runs');
  const tag = bountyTag();
  const tagEl = tag ? make('span', 'bounty-tag', `Bounty ${tag}`) : null;
  if (tagEl) {
    const drop = make('button', '', 'remove');
    drop.type = 'button';
    drop.addEventListener('click', () => {
      clearBountyTag();
      tagEl.remove();
    });
    tagEl.append(drop);
  }
  const h = make('h2', '', bountyHandle() ? 'Bounty: first area' : 'Playing for the bounty?');
  // A close button that stays at the top, whatever is open below it.
  const head = make('div', 'bounty-head');
  const x = make('button', 'bounty-x', '×');
  x.type = 'button';
  x.setAttribute('aria-label', 'Close');
  x.dataset.bountyClose = '1';
  head.append(h, x);
  // The player's score so far (the last one seen, then the server's now).
  let score: HTMLElement | null = null;
  if (bountyHandle()) {
    const seen = lastStanding();
    score = scoreBlock(seen, !seen);
    void fetchStanding().then((fresh) => {
      if (!score?.isConnected) return;
      const open = score.querySelector('details')?.open ?? false;
      const next = scoreBlock(fresh ?? seen, false);
      if (open) next.querySelector('details')?.setAttribute('open', '');
      score.replaceWith(next);
      score = next;
    });
  }
  const p = make('p', '', 'The bounty is for the first area, Home Waters (maps 1 to 5, any order). To be eligible, add your X handle: runs you already played in this browser count too. Your bounty score climbs with each new wave you clear; post it once, when you\'re done playing.');
  const box = make('input', 'bounty-in');
  box.type = 'text';
  box.inputMode = 'text';
  box.autocomplete = 'off';
  box.autocapitalize = 'off';
  box.spellcheck = false;
  box.maxLength = 40;
  box.placeholder = '@yourXhandle';
  box.id = 'bounty-handle';
  const lbl = make('label', 'bounty-lbl', 'Your X handle');
  lbl.htmlFor = 'bounty-handle';
  lbl.append(make('small', '', 'Needed to be eligible. Leave it empty to play without the bounty.'));
  box.value = bountyHandle() ? `@${bountyHandle()}` : '';
    box.dataset.bountyHandle = '1';
  const row = make('div', 'beta-fb-row');
  const status = make('span');
  status.setAttribute('aria-live', 'polite');
  const close = (): void => {
    wrap.remove();
    root.classList.remove('noting');
    onClose();
  };
  const cancel = make('button', '', 'Cancel');
  cancel.type = 'button';
  cancel.addEventListener('click', close);
  x.addEventListener('click', close);
  // A tap on the dimmed space around the card closes it too.
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap) close();
  });
  const save = make('button', 'go', 'Save');
  save.type = 'button';
  save.dataset.bountySave = '1';
  const commit = (): void => {
    const kept = setBountyHandle(box.value);
    if (kept === false) {
      status.textContent = 'That isn\'t an X handle (letters, numbers, _ ; up to 15).';
      box.focus();
      return;
    }
    status.textContent = kept ? `Runs now count for @${kept}.` : 'Handle cleared.';
    if (kept) {
      setBountyAsked('yes');
      // Runs this device played before the handle count now too.
      void claimRuns();
    }
    // The menu's button shows the handle (also when the sheet was opened by
    // a bounty link, not by the button).
    for (const b of document.querySelectorAll<HTMLElement>('.v3-bounty-btn')) {
      const label = b.querySelector('span');
      if (label) label.textContent = bountyLabel();
      if (kept) b.dataset.handle = kept;
      else delete b.dataset.handle;
    }
    setTimeout(close, 700);
  };
  save.addEventListener('click', commit);
  row.append(status, cancel, save);
  // How it's scored: behind a tap, the sheet stays short.
  const how = make('details', 'bounty-how');
  how.append(make('summary', '', 'How the bounty score works'), make('p', '', BOUNTY_RULE));
  card.append(...(tagEl ? [tagEl] : []), head, ...(score ? [score] : []), p, how, lbl, box, row);
  wrap.append(card);
  wrap.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') close();
    if (e.key === 'Enter') commit();
  });
  wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
  root.classList.add('noting');
  root.append(wrap);
  // Focus the card, not the field: on a phone a focused field brings the
  // keyboard up over the sheet before the player has read it (Dec 21
  // playtest). The keyboard comes when they tap the field.
  card.tabIndex = -1;
  card.focus({ preventScroll: true });
}

export type ClaimView =
  | { state: 'wait'; handle: string; bounty: string | null }
  | { state: 'code'; handle: string; bounty: string | null; code: string; score: number; wave: string; bountyScore?: number; scoreCode?: string; outside?: boolean }
  | { state: 'fail'; handle: string; bounty: string | null; message: string; retry: (() => void) | null };

/** The claim strip on the end screen: the bounty score's code big (the one
 *  thing a player posts, once, when done), the handle, bounty score, this
 *  run's score and wave under it, and the developer's handle. */
export function claimStrip(view: ClaimView): HTMLElement {
  styles();
  const el = make('div', `v3-bounty-claim ${view.state}`);
  el.dataset.bountyClaim = view.state;
  const bounty = view.bounty ? ` · ${view.bounty}` : '';
  // One line under the code: the run, then the developer's handle.
  const who = (text: string): HTMLElement => {
    const line = make('span', 'bc-who', text);
    line.append(make('b', '', ` · dev @${DEV_HANDLE}`));
    return line;
  };
  if (view.state === 'code') {
    // The whole bounty score's code when the server sent one; the run's own
    // claim code otherwise (still checkable on the owner's desk).
    const shown = view.scoreCode ?? view.code;
    el.dataset.claimCode = shown;
    el.append(
      make('span', 'bc-label', `${view.scoreCode ? 'Bounty score code · maps 1–5' : view.outside ? 'Claim code' : 'Bounty claim code · maps 1–5'}${bounty}`),
      make('span', 'bc-code', shown),
      who(`@${view.handle} · run ${view.score.toLocaleString('en-US')} pts, wave ${view.wave}`),
    );
    // The bounty score, after the handle: a tap opens the Bounty sheet with
    // its breakdown.
    if (view.bountyScore !== undefined) {
      const line = el.querySelector('.bc-who')!;
      const b = make('button', 'bc-score', `bounty score ${view.bountyScore.toLocaleString('en-US')}`);
      b.type = 'button';
      b.dataset.bountyScoreOpen = '1';
      b.addEventListener('click', () => {
        const root = document.getElementById('app');
        if (root) openBountySheet(root);
      });
      line.firstChild!.textContent = ` · run ${view.score.toLocaleString('en-US')} pts, wave ${view.wave}`;
      line.prepend(`@${view.handle} · `, b);
    }
    // A map past the first area: it gets a code, but adds nothing.
    if (view.outside) el.append(make('span', 'bc-out', "This map isn't part of the bounty: only maps 1 to 5 count."));
    else if (view.scoreCode) el.append(make('span', 'bc-post', 'No need to post every run: post once when you\'re done. Your latest code counts.'));
    return el;
  }
  el.append(make('span', 'bc-label', `Bounty run${bounty}`));
  if (view.state === 'wait') {
    el.append(who(`Logging this run for @${view.handle}…`));
    return el;
  }
  el.append(who(view.message));
  if (view.retry) {
    const retry = make('button', 'bc-retry', 'Retry');
    retry.type = 'button';
    retry.dataset.bountyRetry = '1';
    retry.addEventListener('click', view.retry);
    el.append(retry);
  }
  return el;
}

/** A bounty run ends: ask the server for the claim code and `show` it when
 *  it comes, or why not with a retry. The game never makes a code itself.
 *  Nothing happens for a run played without a handle. */
export function claimBounty(logId: string, g: Game, result: 'won' | 'lost', reached: string, earned: RunEarned, show: (view: ClaimView) => void): void {
  const run = bountyRun(logId);
  if (!run) return;
  const handle = run.handle ?? bountyHandle();
  // No handle: the run is logged quietly, to count if one is added later.
  if (!handle) {
    void endBountyRun(logId, g, result, earned);
    return;
  }
  show({ state: 'wait', handle, bounty: run.bounty });
  // A handle added during the run: attach the run to it before it ends.
  const ready = run.handle ? Promise.resolve(null) : claimRuns();
  void ready.then(() => endBountyRun(logId, g, result, earned)).then((r) => {
    if (!r) {
      show({ state: 'fail', handle, bounty: run.bounty, message: 'This run is logged and will count toward your bounty score.', retry: null });
      return;
    }
    if (r.ok) show({ state: 'code', handle: r.run.handle, bounty: r.run.bounty, code: r.code, score: g.score, wave: reached, bountyScore: r.run.bountyScore, scoreCode: r.run.scoreCode, outside: !BOUNTY_MAPS.includes(g.map.id) });
    else show({ state: 'fail', handle, bounty: run.bounty, message: r.message, retry: r.retry ? () => claimBounty(logId, g, result, reached, earned, show) : null });
  });
}

/** Bank a bounty run's progress between waves (and when it is left), so the
 *  score climbs wave by wave on the server too, not only at the run's end.
 *  Only on the bounty's maps and before Endless; nothing for other runs. */
export function bankBounty(logId: string, g: Game): void {
  if (!bountyRun(logId) || g.endless || !BOUNTY_MAPS.includes(g.map.id)) return;
  void endBountyRun(logId, g, 'quit', { cards: [], boss: false });
}

/** The line under a "Wave N cleared" stamp: the bounty score now and what
 *  the wave added, from the last score the server sent (the server's own
 *  count follows when the wave is banked). Null when the wave added
 *  nothing (a wave already cleared on this map) or it isn't a bounty run. */
export function bountyStampLine(logId: string, g: Game): string | null {
  const run = bountyRun(logId);
  if (!run || !(run.handle ?? bountyHandle()) || g.endless || !BOUNTY_MAPS.includes(g.map.id)) return null;
  const base: PlayerStanding = lastStanding() ?? { score: 0, mapsCleared: 0, bosses: 0, cards: 0, points: 0, maps: BOUNTY_MAPS.map((map) => ({ map, best: 0, waves: 0, cleared: false, boss: false })), runs: 0 };
  const wavesCleared = g.history.filter((h) => h.outcome === 'cleared').length;
  const now = projectScore(base, g.map.id, { wavesCleared, score: g.score, cleared: !!g.cleared });
  const added = now - base.score;
  return added > 0 ? `Bounty score ${fmt(now)} (+${fmt(added)})` : null;
}

/** The first run on this device asks once: "Playing for the bounty?". Yes
 *  opens the handle sheet and the run starts when it closes; No just plays
 *  (the Bounty button stays on the menu, and runs played before a handle is
 *  added still count once it is). `go` starts the run. */
export function askBountyFirst(root: HTMLElement, go: () => void): void {
  if (bountyHandle() || bountyAsked()) {
    go();
    return;
  }
  styles();
  root.querySelector('.beta-fb')?.remove();
  const wrap = make('div', 'beta-fb');
  wrap.dataset.bountyAsk = '1';
  const card = make('div', 'beta-fb-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-label', 'Playing for the bounty?');
  const p = make('p', '', 'The bounty is for the first area, Home Waters (maps 1 to 5). Add your X handle to take part, or just play: you can add it later from the Bounty button and your runs still count.');
  const done = (): void => {
    wrap.remove();
    root.classList.remove('noting');
  };
  const no = make('button', '', 'Just play');
  no.type = 'button';
  no.dataset.bountyAskNo = '1';
  no.addEventListener('click', () => {
    setBountyAsked('no');
    done();
    go();
  });
  const yes = make('button', 'go', 'Yes, add my handle');
  yes.type = 'button';
  yes.dataset.bountyAskYes = '1';
  yes.addEventListener('click', () => {
    setBountyAsked('yes');
    done();
    openBountySheet(root, go);
  });
  const row2 = make('div', 'beta-fb-row');
  row2.append(no, yes);
  card.append(make('h2', '', 'Playing for the bounty?'), p, row2);
  wrap.append(card);
  wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
  wrap.addEventListener('keydown', (e) => e.stopPropagation());
  root.classList.add('noting');
  root.append(wrap);
  yes.focus();
}
