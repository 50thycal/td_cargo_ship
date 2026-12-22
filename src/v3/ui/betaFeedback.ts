// The public web beta's feedback box (docs/WEB_BETA.md): a plain text box
// from the pause menu and the result screen, sent with the map and wave it
// was written on (platform/betaShare.ts). No voice notes, ratings or Test
// Lab tags: those stay in the playtest build.

import { shareFeedback } from '../platform/betaShare';

export interface FeedbackContext {
  where: 'pause' | 'result' | 'menu';
  map?: string;
  wave?: number;
  runId?: string;
}

const STYLE = `
.beta-fb{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-start;justify-content:center;padding:max(10px,env(safe-area-inset-top)) 16px 10px;background:rgba(3,8,12,.78);overflow-y:auto;overscroll-behavior:contain}
.beta-fb-card{width:min(560px,100%);background:#0c1820;border:1px solid #2a4552;border-radius:12px;padding:14px;color:#e6f0f4;font:15px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.5)}
.beta-fb-card h2{margin:0 0 4px;font-size:17px;letter-spacing:.04em}
.beta-fb-card p{margin:0 0 8px;color:#9fb3bd;font-size:13px}
.beta-fb-card textarea{display:block;box-sizing:border-box;width:100%;min-height:84px;max-height:30vh;resize:vertical;border-radius:8px;border:1px solid #2a4552;background:#071016;color:#e6f0f4;font:16px/1.35 system-ui,sans-serif;padding:8px}
.beta-fb-row{display:flex;gap:8px;justify-content:flex-end;align-items:center;margin-top:10px}
.beta-fb-row span{flex:1;color:#9fb3bd;font-size:13px}
.beta-fb-row button{min-height:44px;min-width:88px;border-radius:9px;border:1px solid #2a4552;background:transparent;color:#e6f0f4;font:600 15px system-ui,sans-serif;cursor:pointer}
.beta-fb-row button.go{background:#5fd4e6;border-color:#5fd4e6;color:#04121a}
.beta-fb-row button:disabled{opacity:.5}
.beta-consent{position:fixed;inset:0;z-index:55;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(3,8,12,.62)}
body:has(.open[data-screen="menu"]) .beta-consent{display:flex}
.beta-consent-card{width:min(440px,100%);box-sizing:border-box;padding:14px 16px;background:#0c1820;border:1px solid #2a4552;border-radius:12px;color:#cfdde3;font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.5)}
.beta-consent-card strong{display:block;color:#e6f0f4;font-size:15px;letter-spacing:.04em;margin-bottom:4px}
.beta-consent-card p{margin:0}
.beta-consent-card p.beta-tip{margin-top:10px;padding:8px 10px;border-radius:8px;background:#11232d;color:#e6f0f4}
.beta-consent-card a{color:#5fd4e6}
.beta-consent-row{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}
.beta-consent-row button{min-height:44px;min-width:88px;border-radius:9px;border:1px solid #2a4552;background:transparent;color:#e6f0f4;font:600 15px system-ui,sans-serif;cursor:pointer}
.beta-consent-row button.go{background:#5fd4e6;border-color:#5fd4e6;color:#04121a}
`;

/** The beta's own styles (the CSP allows inline styles, not scripts). */
export function betaStyles(): void {
  if (document.getElementById('beta-style')) return;
  const s = document.createElement('style');
  s.id = 'beta-style';
  s.textContent = STYLE;
  document.head.append(s);
}

/** Open the feedback box over whatever is showing; `onClose` when it goes. */
export function openFeedback(root: HTMLElement, ctx: FeedbackContext, onClose: () => void = () => undefined): void {
  betaStyles();
  root.querySelector('.beta-fb')?.remove();
  const wrap = document.createElement('div');
  wrap.className = 'beta-fb';
  wrap.dataset.betaFeedback = '1';
  const card = document.createElement('div');
  card.className = 'beta-fb-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-label', 'Send feedback');
  const h = document.createElement('h2');
  h.textContent = 'Send feedback';
  const p = document.createElement('p');
  p.textContent = `What felt good, too hard, unclear or broken? It is sent anonymously${ctx.where === 'menu' ? '' : ' with the map and wave'}. Please leave out names and contact details.`;
  const box = document.createElement('textarea');
  box.maxLength = 2000;
  box.setAttribute('aria-label', 'Your feedback');
  const row = document.createElement('div');
  row.className = 'beta-fb-row';
  const status = document.createElement('span');
  status.setAttribute('aria-live', 'polite');
  const close = (): void => {
    wrap.remove();
    root.classList.remove('noting');
    onClose();
  };
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', close);
  const send = document.createElement('button');
  send.type = 'button';
  send.className = 'go';
  send.textContent = 'Send';
  send.dataset.betaFeedbackSend = '1';
  send.addEventListener('click', () => {
    if (!box.value.trim()) {
      status.textContent = 'Write something first.';
      box.focus();
      return;
    }
    send.disabled = cancel.disabled = true;
    status.textContent = 'Sending…';
    void shareFeedback({ ...ctx, text: box.value, build: __BUILD__ }).then((ok) => {
      status.textContent = ok ? 'Thanks! Sent.' : 'Kept on this device; it will be sent next time.';
      setTimeout(close, ok ? 900 : 1800);
    });
  });
  row.append(status, cancel, send);
  card.append(h, p, box, row);
  wrap.append(card);
  // Keys stay in the box (Space, arrows, Escape don't reach the game).
  wrap.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') close();
  });
  wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
  // A text box may be used with the phone upright: no "turn your phone".
  root.classList.add('noting');
  root.append(wrap);
  // The keyboard comes when the player taps the box, not over the sheet as
  // it opens (Dec 21 playtest); Escape still closes it.
  card.tabIndex = -1;
  card.focus({ preventScroll: true });
}
