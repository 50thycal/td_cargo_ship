// The text review page (V1 release checklist, swipe review 2: text). A fork
// of the art review's swipe page (tools/v3/art-review/page.mjs): one card at
// a time, the words large, the real in-game screen under them with the words
// boxed. Built from a round's manifest (render.mjs); published as a claude.ai
// artifact with the round's context images beside it and the `db`
// capability only (no sketch pad, no uploads).
//
// Each mark is saved at `text/<item id>` as
//   { verdict: 'good' | 'fix' | 'cut', note, tags, suggestion, round, at }
// `suggestion` is the player's wording, one line per string, as edited in the
// "Suggested wording" box (pre-filled with the current text); '' when it was
// left as it is.
//
//   node tools/v3/text-review/page.mjs <round dir> <out.html> [label] [round]
//   e.g. node tools/v3/text-review/page.mjs tools/v3/text-review/round1 tools/v3/text-review/round1/index.html

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, out] = process.argv.slice(2);
if (!dir || !out) throw new Error('usage: page.mjs <round dir> <out.html> [label] [round]');
const items = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
const label = process.argv[4];
const round = Number(process.argv[5] ?? (dir.match(/round(\d+)/) ?? [])[1] ?? 1);
// The page needs only what it shows (not the boxes' strings per shot).
const slim = items.map((a) => ({
  id: a.id,
  name: a.name,
  group: a.group,
  where: a.where,
  when: a.when,
  source: a.source,
  strings: a.strings,
  shots: a.shots.map((s) => ({ img: s.img, caption: s.caption, boxes: s.boxes })),
}));
const data = JSON.stringify({ round, items: slim }).replace(/</g, '\\u003c');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const html = `<title>Straitwatch Text Review</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
/* VOICE the art review's inspection deck, for words: the same cards, buttons and stamps
   IDEA the game's briefing panels: navy sea glass, cyan readouts, corner-bracket frames
   PICTURE the words set large on the card; under them the real phone screen with the words boxed
   COLOUR sea navy ground, cyan lead, green good, coral fix, violet cut (light: paper and ink, same roles)
   TYPE Chakra Petch (the game's squared display feel) + Inter
   LAYOUT phone: title bar, card fills the screen, verdict buttons under it; landscape phone: screen left, words right; laptop: card centred, the round's list on the right */
:root{color-scheme:dark;--bg:#04080b;--panel:#0c1820;--panel2:#10212b;--line:#1d3846;--ink:#e8f4f8;--soft:#c3d6de;--mute:#8aa6b3;--cyan:#5fe1ff;--good:#4fe39a;--fix:#ff6b5a;--cut:#b39cff;--well:#071017;--glass:rgb(4 8 11/.8);--grid:rgb(95 225 255/.035);--onc:#04121a;--r:14px}
@media (prefers-color-scheme:light){:root:not([data-theme="dark"]){color-scheme:light;--bg:#eef3f5;--panel:#ffffff;--panel2:#f4f8fa;--line:#cfdde3;--ink:#0b1a22;--soft:#29414d;--mute:#5a7280;--cyan:#0a7fa3;--good:#13804f;--fix:#c8402f;--cut:#6a4fc9;--well:#dfe8ec;--glass:rgb(255 255 255/.88);--grid:rgb(10 127 163/.05);--onc:#ffffff}}
:root[data-theme="light"]{color-scheme:light;--bg:#eef3f5;--panel:#ffffff;--panel2:#f4f8fa;--line:#cfdde3;--ink:#0b1a22;--soft:#29414d;--mute:#5a7280;--cyan:#0a7fa3;--good:#13804f;--fix:#c8402f;--cut:#6a4fc9;--well:#dfe8ec;--glass:rgb(255 255 255/.88);--grid:rgb(10 127 163/.05);--onc:#ffffff}
*{box-sizing:border-box;min-width:0}
html,body{height:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Inter,system-ui,sans-serif;overflow-x:clip;-webkit-tap-highlight-color:transparent}
body::before{content:"";position:fixed;inset:0;pointer-events:none;background:linear-gradient(var(--grid) 1px,transparent 1px) 0 0/100% 40px,linear-gradient(90deg,var(--grid) 1px,transparent 1px) 0 0/40px 100%}
.wrap{position:relative;max-width:1120px;margin:0 auto;min-height:100%;display:flex;flex-direction:column;padding:max(14px,env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) max(16px,env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px))}
header{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding-bottom:12px}
h1{font:700 clamp(22px,4.4vw,32px)/1.05 "Chakra Petch",sans-serif;letter-spacing:.06em;margin:0;text-transform:uppercase}
.sub{color:var(--mute);font-size:14px}
.prog{margin-left:auto;display:flex;align-items:center;gap:10px;font:600 14px "Chakra Petch",sans-serif;color:var(--mute)}
.bar{width:120px;height:6px;border-radius:3px;background:var(--line);overflow:hidden}
.bar i{display:block;height:100%;background:var(--cyan);transition:width .3s}
.save{font-size:13px;color:var(--mute);min-width:64px;text-align:right}
.save.ok{color:var(--good)}.save.err{color:var(--fix)}
.offline{margin:0 0 12px;padding:10px 14px;border:1px solid var(--line);border-left:3px solid var(--cut);border-radius:10px;background:var(--panel);color:var(--soft);font-size:14px}
.offline[hidden]{display:none}
main{flex:1;display:grid;grid-template-columns:minmax(0,1fr);gap:18px}
@media(min-width:900px){main{grid-template-columns:minmax(0,1fr) 300px;align-items:start}}
.stage{position:relative;display:flex;flex-direction:column;align-items:center;gap:14px}
.deck{position:relative;width:min(100%,560px);height:min(calc(100svh - 190px),680px);min-height:440px}
.card{position:absolute;inset:0;border-radius:var(--r);background:var(--panel);border:1px solid var(--line);overflow:hidden;display:flex;flex-direction:column;touch-action:pan-y;user-select:none;-webkit-user-select:none;will-change:transform;transition:transform .32s cubic-bezier(.2,.8,.2,1),opacity .32s}
.card.drag{transition:none;cursor:grabbing}
.card.under{transform:scale(.95) translateY(14px);opacity:.55;pointer-events:none}
.card.under2{transform:scale(.9) translateY(28px);opacity:.25;pointer-events:none}
.pic{position:relative;flex:none;background:var(--well);padding:10px 10px 8px;border-bottom:1px solid var(--line)}
.frame{position:relative;width:100%;aspect-ratio:874/402;border-radius:8px;overflow:hidden;background:#071017}
.frame img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;-webkit-user-drag:none}
.hl{position:absolute;border:2px solid #5fe1ff;border-radius:6px;box-shadow:0 0 0 1px rgb(4 8 11/.7),0 0 14px rgb(95 225 255/.55);pointer-events:none;animation:glow 1.8s ease-in-out infinite}
@keyframes glow{50%{box-shadow:0 0 0 1px rgb(4 8 11/.7),0 0 4px rgb(95 225 255/.25)}}
.picbar{display:flex;align-items:center;gap:8px;margin-top:6px;min-height:30px}
.cap{flex:1;color:var(--mute);font-size:12.5px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.views{display:flex;background:var(--glass);border:1px solid var(--line);border-radius:999px;padding:2px}
.views button{all:unset;cursor:pointer;white-space:nowrap;font:600 12.5px Inter,sans-serif;padding:4px 10px;border-radius:999px;color:var(--mute)}
.views button[aria-pressed=true]{background:var(--cyan);color:var(--onc)}
.zoom{all:unset;cursor:pointer;font:600 12.5px Inter,sans-serif;padding:4px 10px;border-radius:999px;border:1px solid var(--line);color:var(--soft);white-space:nowrap}
.zoom:focus-visible,.views button:focus-visible{outline:2px solid var(--cyan);outline-offset:2px}
.stamp{position:absolute;top:44px;font:700 30px/1 "Chakra Petch",sans-serif;letter-spacing:.08em;padding:6px 14px;border:3px solid;border-radius:8px;opacity:0;z-index:3;pointer-events:none;background:var(--glass)}
.stamp.good{left:20px;color:var(--good);transform:rotate(-12deg)}
.stamp.fix{right:20px;color:var(--fix);transform:rotate(12deg)}
.stamp.cut{left:50%;top:30%;color:var(--cut);transform:translateX(-50%)}
.info{flex:1;min-height:0;overflow:auto;padding:12px 18px 16px;background:linear-gradient(var(--panel2),var(--panel))}
.tag{display:inline-block;font:600 12px "Chakra Petch",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan)}
.info h2{font:700 19px/1.15 "Chakra Petch",sans-serif;margin:0 0 10px;color:var(--soft)}
.words{display:grid;gap:9px;margin:0 0 12px;padding:0;list-style:none}
.words li{display:grid;gap:1px}
.words small{font:600 11px "Chakra Petch",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}
.words small em{font-style:normal;color:var(--cyan);margin-left:6px}
.words q{quotes:none;font:500 20px/1.32 Inter,sans-serif;color:var(--ink);overflow-wrap:anywhere}
.words q.short{font:600 24px/1.2 "Chakra Petch",sans-serif}
.info dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:3px 10px;margin:0;font-size:13.5px;border-top:1px solid var(--line);padding-top:10px}
.info dt{color:var(--mute)}.info dd{margin:0;color:var(--soft)}
.info code{font:12px ui-monospace,Menlo,monospace;color:var(--mute);overflow-wrap:anywhere}
.was{display:inline-block;margin-left:8px;font:600 12px "Chakra Petch",sans-serif;letter-spacing:.06em;padding:2px 8px;border-radius:6px;vertical-align:1px}
.was.good,.dot.good{background:color-mix(in srgb,var(--good) 16%,transparent);color:var(--good)}
.was.fix,.dot.fix{background:color-mix(in srgb,var(--fix) 16%,transparent);color:var(--fix)}
.was.cut,.dot.cut{background:color-mix(in srgb,var(--cut) 16%,transparent);color:var(--cut)}
.acts{display:flex;align-items:center;justify-content:center;gap:10px;width:min(100%,560px)}
.btn{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;font:600 15px Inter,sans-serif;border-radius:999px;transition:transform .12s,background .15s}
.btn:active{transform:scale(.94)}
.btn:focus-visible{outline:2px solid var(--cyan);outline-offset:3px}
.btn:disabled{opacity:.35;cursor:default}
.big{height:58px;flex:1;border:2px solid;white-space:nowrap;padding:0 10px}
.big.fix{color:var(--fix);border-color:color-mix(in srgb,var(--fix) 55%,transparent)}.big.fix:hover{background:color-mix(in srgb,var(--fix) 10%,transparent)}
.big.cut{color:var(--cut);border-color:color-mix(in srgb,var(--cut) 55%,transparent)}.big.cut:hover{background:color-mix(in srgb,var(--cut) 10%,transparent)}
.big.good{color:var(--good);border-color:color-mix(in srgb,var(--good) 55%,transparent)}.big.good:hover{background:color-mix(in srgb,var(--good) 10%,transparent)}
.round{width:46px;height:46px;flex:none;border:1px solid var(--line);color:var(--mute)}
.round:hover{color:var(--ink);border-color:var(--mute)}
.hint{color:var(--mute);font-size:13px;text-align:center}
kbd{font:12px Inter;border:1px solid var(--line);border-radius:4px;padding:0 5px}
aside{background:var(--panel);border:1px solid var(--line);border-radius:var(--r);padding:14px}
aside h3{font:700 14px "Chakra Petch",sans-serif;letter-spacing:.08em;text-transform:uppercase;margin:0 0 8px;color:var(--mute)}
.list{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.list button{all:unset;box-sizing:border-box;cursor:pointer;width:100%;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:6px 8px;border-radius:10px;border:1px solid transparent}
.list button:hover{background:var(--panel2)}
.list button[aria-current=true]{border-color:var(--cyan)}
.list b{font:600 14px Inter;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.list small{display:block;color:var(--mute);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dot{font:600 12px "Chakra Petch";padding:2px 7px;border-radius:6px;color:var(--mute);background:var(--line)}
@media(max-width:899px){aside{display:none}aside.open{display:block}}
.sheet{position:fixed;inset:0;z-index:20;display:flex;align-items:flex-end;justify-content:center;background:rgb(2 5 7/.66)}
.sheet[hidden]{display:none}
.panel{width:min(100%,560px);max-height:100%;overflow:auto;background:var(--panel);border:1px solid var(--line);border-bottom:0;border-radius:18px 18px 0 0;padding:18px 18px max(18px,env(safe-area-inset-bottom,0px));animation:up .22s ease-out}
@media(min-width:600px){.sheet{align-items:center;padding:12px}.panel{border-radius:18px;border-bottom:1px solid var(--line)}}
@keyframes up{from{transform:translateY(40px);opacity:0}}
.panel h3{font:700 20px "Chakra Petch",sans-serif;margin:0 0 4px}
.panel p{margin:0 0 12px;color:var(--mute);font-size:14px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}
.chip{all:unset;cursor:pointer;font:500 14px Inter;padding:8px 12px;border-radius:999px;border:1px solid var(--line);color:var(--soft)}
.chip:focus-visible{outline:2px solid var(--cyan);outline-offset:2px}
.sheet.fix .chip[aria-pressed=true]{border-color:var(--fix);color:var(--fix);background:color-mix(in srgb,var(--fix) 10%,transparent)}
.sheet.cut .chip[aria-pressed=true]{border-color:var(--cut);color:var(--cut);background:color-mix(in srgb,var(--cut) 10%,transparent)}
.sheet.good .chip[aria-pressed=true]{border-color:var(--good);color:var(--good);background:color-mix(in srgb,var(--good) 10%,transparent)}
label.fl{display:block;font:600 12px "Chakra Petch",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--mute);margin:10px 0 4px}
label.fl[hidden],.reset[hidden]{display:none}
.fl button{all:unset;cursor:pointer;float:right;text-transform:none;letter-spacing:0;font:500 12.5px Inter;color:var(--cyan)}
textarea{width:100%;min-height:84px;resize:vertical;background:var(--well);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:16px/1.45 Inter,sans-serif}
textarea#sug{min-height:110px}
textarea[hidden]{display:none}
textarea:focus{outline:none;border-color:var(--cyan)}
.row{display:flex;gap:10px;margin-top:14px}
.row .btn{height:50px;flex:1;border:1px solid var(--line)}
.sheet.fix .row .primary{background:var(--fix);color:var(--onc);border-color:var(--fix)}
.sheet.cut .row .primary{background:var(--cut);color:var(--onc);border-color:var(--cut)}
.sheet.good .row .primary{background:var(--good);color:var(--onc);border-color:var(--good)}
.done{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:10px;padding:24px;border-radius:var(--r);border:1px solid var(--line);background:var(--panel)}
.done h2{font:700 28px "Chakra Petch",sans-serif;margin:0}
.tally{display:flex;gap:22px;margin:6px 0 8px}
.tally div{font:700 40px/1 "Chakra Petch",sans-serif}
.tally small{display:block;font:500 13px Inter;color:var(--mute);margin-top:4px}
.lightbox{position:fixed;inset:0;z-index:40;background:rgb(2 5 7/.94);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:max(10px,env(safe-area-inset-top,0px)) max(10px,env(safe-area-inset-right,0px)) max(10px,env(safe-area-inset-bottom,0px)) max(10px,env(safe-area-inset-left,0px))}
.lightbox[hidden]{display:none}
.lightbox .frame{width:min(100%,calc((100svh - 80px) * 874 / 402));border-radius:10px}
.lightbox .cap{color:#c3d6de;white-space:normal;text-align:center;flex:none}
.lightbox .zoom{color:#e8f4f8;border-color:#1d3846}
.toast{position:fixed;left:50%;bottom:max(20px,env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:var(--panel2);border:1px solid var(--line);border-radius:999px;padding:8px 16px;font-size:14px;z-index:30}
.listbtn{display:none}
@media(max-width:899px){.listbtn{display:inline-flex}}
@media(max-width:600px){.hint{display:none}.acts{gap:8px}.big{font-size:15px;height:54px;padding:0 6px}.round{width:42px;height:42px}.sub{font-size:13px}.info{padding:10px 14px 14px}.words q{font-size:18px}.words q.short{font-size:21px}}
/* Phones (either way up): the page is one screen tall and the card takes what the header and buttons leave. */
@media(max-width:899px),(max-height:560px) and (orientation:landscape){.wrap{height:100svh;min-height:0}main{min-height:0;grid-template-rows:minmax(0,1fr)}.stage{min-height:0;height:100%}.deck{flex:1;height:auto;min-height:0;max-height:none}aside.open{position:fixed;left:0;right:0;bottom:0;max-height:72svh;overflow:auto;z-index:15;border-radius:18px 18px 0 0;padding-bottom:max(14px,env(safe-area-inset-bottom,0px));box-shadow:0 -10px 40px rgb(0 0 0/.5)}}
@media(prefers-reduced-motion:reduce){.card,.panel{transition:none;animation:none}.hl{animation:none}}
@media(max-height:560px) and (orientation:landscape){header{padding-bottom:8px}.sub,.hint{display:none}.offline{margin-bottom:8px;padding:6px 12px;font-size:13px}.card.under,.card.under2{display:none}.big{height:46px}.round{width:42px;height:42px}.deck{width:min(100%,980px)}.card{flex-direction:row}.pic{width:54%;border-bottom:0;border-right:1px solid var(--line);container-type:size;display:flex;flex-direction:column;justify-content:center}.pic .frame{width:min(100%,calc((100cqh - 56px) * 874 / 402));margin:0 auto}.info{border-left:0}.acts{width:min(100%,980px)}.words q{font-size:17px}.words q.short{font-size:20px}main{grid-template-columns:minmax(0,1fr)}aside{display:none}aside.open{display:block}.listbtn{display:inline-flex}.offline{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
</style>

<div class="wrap">
  <header>
    <div><h1>Text Review</h1><div class="sub" id="sub">${esc(label || 'Round ' + round)} · ${items.length} items · swipe right if it reads well, left to fix, up to cut</div></div>
    <div class="prog"><span id="count">0 / 0</span><span class="bar"><i id="fill" style="width:0"></i></span><span class="save" id="save"></span></div>
  </header>
  <p class="offline" id="offline" hidden>Not connected: your marks are kept in this browser only, and sent once the page can save them.</p>
  <main>
    <section class="stage">
      <div class="deck" id="deck" aria-live="polite"></div>
      <div class="acts">
        <button class="btn round" id="undo" title="Back (Backspace)" aria-label="Back to the last card">&#8630;</button>
        <button class="btn big fix" id="fix">&#9998;&nbsp;Fix</button>
        <button class="btn big cut" id="cut">&#10005;&nbsp;Cut</button>
        <button class="btn big good" id="good">&#10003;&nbsp;Good</button>
        <button class="btn round listbtn" id="listbtn" aria-label="All items in this round">&#9776;</button>
      </div>
      <div class="hint">Drag the card, or use the buttons. Keys: <kbd>&larr;</kbd> fix, <kbd>&uarr;</kbd> cut, <kbd>&rarr;</kbd> good, <kbd>Space</kbd> next screen, <kbd>Z</kbd> zoom. Hold Good to add a note.</div>
    </section>
    <aside id="aside"><h3>This round</h3><ul class="list" id="list"></ul></aside>
  </main>
</div>

<div class="sheet" id="sheet" hidden>
  <form class="panel" id="form">
    <h3 id="shTitle">What needs fixing?</h3>
    <p id="shSub">Pick any that fit.</p>
    <div class="chips" id="chips"></div>
    <label class="fl" for="sug" id="sugLbl">Suggested wording <button type="button" class="reset" id="sugReset">Put back the current text</button></label>
    <textarea id="sug" spellcheck="true"></textarea>
    <label class="fl" for="note">Note</label>
    <textarea id="note" placeholder="Anything else about it"></textarea>
    <div class="row"><button type="button" class="btn" id="cancel">Cancel</button><button type="submit" class="btn primary" id="saveBtn">Save</button></div>
  </form>
</div>

<div class="lightbox" id="lightbox" hidden></div>

<script id="data" type="application/json">${data}</script>
<script>
{
  const DATA = JSON.parse(document.getElementById('data').textContent);
  const A = DATA.items;
  const TAGS = {
    fix: ['Too long', 'Unclear', 'Wrong tone', 'Typo', 'Jargon', 'Too small to read', 'Wrong or out of date', 'Says the obvious'],
    cut: ['Not needed', 'Says the obvious', 'Too much on screen', 'Shows too often', 'Covers the action'],
    good: ['Clear', 'Right tone', 'Love it'],
  };
  const WORD = { good: 'Good', fix: 'Fix', cut: 'Cut' };
  const KEY = 'textReview.r' + DATA.round;
  const marks = {};
  let idx = 0, shot = 0, db = null, pending = null;
  const $ = (id) => document.getElementById(id);
  const deck = $('deck');
  const current = (a) => a.strings.map((s) => s.text).join('\\n');

  try { Object.assign(marks, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
  const keepLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(marks)); } catch {} };
  const firstOpen = () => { const i = A.findIndex((a) => !marks[a.id]); return i < 0 ? A.length : i; };
  idx = firstOpen();

  function status(text, cls) { const s = $('save'); s.textContent = text; s.className = 'save ' + (cls || ''); }
  function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 1800); }

  async function push(id) {
    const m = marks[id];
    if (!db) { status(m ? 'Kept here' : ''); return; }
    status('Saving…');
    try {
      if (m) await db.doc('text/' + id).set({ verdict: m.verdict, note: m.note || '', tags: m.tags || [], suggestion: m.suggestion || '', round: DATA.round, at: m.at });
      else await db.doc('text/' + id).delete();
      if (marks[id]) delete marks[id].pending;
      keepLocal();
      status('Saved', 'ok');
    } catch (e) { status('Not saved', 'err'); }
  }

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /** The screenshot with its boxes (percentages of the frame). */
  function frameFor(a, k) {
    const s = a.shots[k] || a.shots[0];
    const f = el('div', 'frame');
    if (!s) return f;
    const img = el('img'); img.alt = 'In game: ' + (s.caption || a.name); img.src = s.img; img.draggable = false; img.decoding = 'async';
    f.append(img);
    for (const b of s.boxes) { const h = el('span', 'hl'); h.style.cssText = 'left:' + b.x * 100 + '%;top:' + b.y * 100 + '%;width:' + b.w * 100 + '%;height:' + b.h * 100 + '%'; f.append(h); }
    return f;
  }

  function cardFor(a, layer) {
    const c = el('article', 'card' + (layer ? ' ' + layer : ''));
    const pic = el('div', 'pic');
    const k = layer ? 0 : Math.min(shot, a.shots.length - 1);
    pic.append(frameFor(a, k));
    if (!layer) {
      const bar = el('div', 'picbar');
      if (a.shots.length > 1) {
        const v = el('div', 'views');
        a.shots.forEach((s, i) => {
          const b = el('button', '', String(i + 1)); b.type = 'button'; b.setAttribute('aria-pressed', String(i === k)); b.setAttribute('aria-label', 'Screen ' + (i + 1) + ': ' + s.caption);
          b.addEventListener('pointerdown', (e) => e.stopPropagation());
          b.onclick = () => { shot = i; render(); };
          v.append(b);
        });
        bar.append(v);
      }
      bar.append(el('span', 'cap', a.shots[k] ? a.shots[k].caption : ''));
      const z = el('button', 'zoom', '\\u2922 Zoom'); z.type = 'button'; z.setAttribute('aria-label', 'Show the screen full size');
      z.addEventListener('pointerdown', (e) => e.stopPropagation());
      z.onclick = () => openZoom(a, k);
      bar.append(z);
      pic.append(bar);
      c.append(el('div', 'stamp good', 'GOOD'), el('div', 'stamp fix', 'FIX'), el('div', 'stamp cut', 'CUT'));
    }
    const info = el('div', 'info');
    const tag = el('span', 'tag', a.group);
    const m = marks[a.id];
    const head = el('div'); head.append(tag);
    if (m) head.append(el('span', 'was ' + m.verdict, 'MARKED ' + WORD[m.verdict].toUpperCase()));
    info.append(head, el('h2', '', a.name));
    const ul = el('ul', 'words');
    for (const s of a.strings) {
      const li = el('li');
      const lab = el('small', '', s.label);
      if (s.caps) lab.append(el('em', '', 'shown in capitals'));
      const q = el('q', s.text.length <= 28 ? 'short' : '', s.text);
      li.append(lab, q); ul.append(li);
    }
    info.append(ul);
    const dl = el('dl');
    for (const [k2, v] of [['Where', a.where], ['When', a.when]]) if (v) dl.append(el('dt', '', k2), el('dd', '', v));
    const src = el('dd'); for (const [i, s] of a.source.entries()) { if (i) src.append(document.createTextNode(', ')); src.append(el('code', '', s)); }
    dl.append(el('dt', '', 'Code'), src);
    if (m && (m.note || m.suggestion || (m.tags && m.tags.length))) {
      const said = [m.tags && m.tags.length ? m.tags.join(', ') : '', m.suggestion ? 'Wording: ' + m.suggestion.replace(/\\n/g, ' / ') : '', m.note || ''].filter(Boolean).join(' · ');
      dl.append(el('dt', '', 'You said'), el('dd', '', said));
    }
    info.append(dl);
    c.append(pic, info);
    return c;
  }

  function openZoom(a, k) {
    const lb = $('lightbox'); lb.replaceChildren();
    const s = a.shots[k];
    lb.append(frameFor(a, k), el('span', 'cap', a.name + (s ? ' · ' + s.caption : '')));
    const close = el('button', 'zoom', 'Close'); close.type = 'button'; close.onclick = closeZoom;
    lb.append(close);
    lb.hidden = false;
    close.focus({ preventScroll: true });
  }
  function closeZoom() { $('lightbox').hidden = true; }
  $('lightbox').addEventListener('click', (e) => { if (e.target === $('lightbox') || e.target.closest('.frame')) closeZoom(); });

  function render() {
    deck.replaceChildren();
    const n = Object.keys(marks).filter((k) => A.some((a) => a.id === k)).length;
    $('count').textContent = n + ' / ' + A.length;
    $('fill').style.width = (100 * n / A.length) + '%';
    $('undo').disabled = idx === 0;
    $('good').disabled = $('fix').disabled = $('cut').disabled = idx >= A.length;
    if (idx >= A.length) {
      const count = (v) => A.filter((a) => marks[a.id]?.verdict === v).length;
      const d = el('div', 'done');
      d.append(el('h2', '', n === A.length ? 'Round done' : 'End of the deck'));
      const t = el('div', 'tally');
      for (const [v, words] of [['good', 'read well'], ['fix', 'to fix'], ['cut', 'to cut']]) { const x = el('div'); x.style.color = 'var(--' + v + ')'; x.textContent = count(v); x.append(el('small', '', words)); t.append(x); }
      d.append(t);
      d.append(el('p', 'sub', n === A.length ? (db ? 'Your marks are saved. Tell Claude the round is done and it will read them back. Pick any item in the list to change a mark.' : 'Your marks are kept in this browser; they are sent once the page connects. Pick any item in the list to change a mark.') : (A.length - n) + ' still unmarked: pick them from the list.'));
      const again = el('button', 'btn big good', 'Go through again'); again.style.flex = 'none'; again.style.padding = '0 24px'; again.onclick = () => { idx = 0; shot = 0; render(); };
      d.append(again);
      deck.append(d);
    } else {
      if (A[idx + 2]) deck.append(cardFor(A[idx + 2], 'under2'));
      if (A[idx + 1]) deck.append(cardFor(A[idx + 1], 'under'));
      const top = cardFor(A[idx]);
      deck.append(top);
      drag(top);
    }
    renderList();
  }

  function renderList() {
    const ul = $('list'); ul.replaceChildren();
    A.forEach((a, i) => {
      const li = el('li'); const b = el('button'); b.type = 'button';
      if (i === idx) b.setAttribute('aria-current', 'true');
      const t = el('span'); t.append(el('b', '', a.name), el('small', '', a.strings.map((s) => s.text).join(' · ')));
      const m = marks[a.id];
      b.append(t, el('span', 'dot ' + (m ? m.verdict : ''), m ? WORD[m.verdict] : '—'));
      b.onclick = () => { idx = i; shot = 0; $('aside').classList.remove('open'); render(); };
      li.append(b); ul.append(li);
    });
  }

  function decide(verdict, extra) {
    const a = A[idx]; if (!a) return;
    marks[a.id] = { verdict, note: extra?.note || '', tags: extra?.tags || [], suggestion: extra?.suggestion || '', at: new Date().toISOString(), pending: true };
    keepLocal(); void push(a.id);
    idx = A.findIndex((x, i) => i > idx && !marks[x.id]);
    if (idx < 0) idx = A.findIndex((x) => !marks[x.id]);
    if (idx < 0) idx = A.length;
    shot = 0;
  }

  const DIRS = { good: [1, 0], fix: [-1, 0], cut: [0, -1] };
  function fly(kind, then) {
    const top = deck.querySelector('.card:not(.under):not(.under2)');
    if (!top) { then(); return; }
    const [dx, dy] = DIRS[kind];
    top.classList.remove('drag');
    top.style.transform = 'translate(' + (dx * 130) + '%,' + (dy * 120) + '%) rotate(' + (dx * 18) + 'deg)';
    top.style.opacity = '0';
    setTimeout(then, 230);
  }
  function snapBack(top) { top.style.transform = ''; top.querySelectorAll('.stamp').forEach((s) => (s.style.opacity = 0)); }

  function good() { if (idx >= A.length) return; fly('good', () => { decide('good'); render(); }); }
  function fix() { if (idx >= A.length) return; openSheet('fix'); }
  function cut() { if (idx >= A.length) return; openSheet('cut'); }

  function openSheet(kind, a = A[idx]) {
    pending = { kind, id: a.id };
    const sh = $('sheet'); sh.className = 'sheet ' + kind; sh.hidden = false;
    const prev = marks[a.id];
    const same = prev && prev.verdict === kind;
    $('shTitle').textContent = kind === 'fix' ? 'What needs fixing in "' + a.name + '"?' : kind === 'cut' ? 'Cut "' + a.name + '"?' : 'A note on "' + a.name + '"';
    $('shSub').textContent = kind === 'fix' ? 'Pick any that fit, and edit the wording below if you know what it should say.' : kind === 'cut' ? 'Optional: why it should go.' : 'Optional: what works about it.';
    $('saveBtn').textContent = 'Save: ' + WORD[kind].toLowerCase();
    const chips = $('chips'); chips.replaceChildren();
    for (const t of TAGS[kind]) {
      const c = el('button', 'chip', t); c.type = 'button';
      c.setAttribute('aria-pressed', String(!!(same && prev.tags && prev.tags.includes(t))));
      c.onclick = () => c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true'));
      chips.append(c);
    }
    const showSug = kind === 'fix';
    $('sugLbl').hidden = !showSug; $('sug').hidden = !showSug;
    $('sug').value = same && prev.suggestion ? prev.suggestion : current(a);
    $('sug').rows = Math.min(8, a.strings.length + 1);
    $('note').value = same ? prev.note || '' : '';
    $('note').placeholder = kind === 'cut' ? 'e.g. the wave number is already in the corner' : kind === 'fix' ? 'Anything else about it' : 'Optional';
    setTimeout(() => (showSug ? $('sug') : $('note')).focus({ preventScroll: true }), 60);
  }
  function closeSheet() { $('sheet').hidden = true; pending = null; const top = deck.querySelector('.card:not(.under):not(.under2)'); if (top) snapBack(top); }
  $('sugReset').onclick = () => { const a = A.find((x) => x.id === pending?.id); if (a) $('sug').value = current(a); };

  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!pending) return;
    const a = A.find((x) => x.id === pending.id);
    const tags = [...$('chips').querySelectorAll('[aria-pressed=true]')].map((c) => c.textContent);
    const note = $('note').value.trim();
    const kind = pending.kind;
    // Left as it was: no suggestion.
    const sug = kind === 'fix' ? $('sug').value.trim() : '';
    const suggestion = sug && sug !== current(a).trim() ? sug : '';
    $('sheet').hidden = true; pending = null;
    fly(kind, () => { decide(kind, { note, tags, suggestion }); render(); });
  });
  $('cancel').onclick = closeSheet;
  $('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) closeSheet(); });

  function drag(card) {
    let x0 = 0, y0 = 0, dx = 0, dy = 0, id = null, t0 = 0;
    const W = () => card.clientWidth, H = () => card.clientHeight;
    card.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || e.target.closest('.info')) return;
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = dy = 0; t0 = performance.now(); card.setPointerCapture(id); card.classList.add('drag');
    });
    card.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      dx = e.clientX - x0; dy = e.clientY - y0;
      const up = dy < 0 && Math.abs(dy) > Math.abs(dx) * 1.2;
      card.style.transform = up ? 'translateY(' + dy + 'px)' : 'translate(' + dx + 'px,' + dy * 0.25 + 'px) rotate(' + (dx / W()) * 14 + 'deg)';
      const kx = Math.min(1, Math.abs(dx) / (W() * 0.3)), ky = Math.min(1, -dy / (H() * 0.25));
      card.querySelector('.stamp.good').style.opacity = !up && dx > 0 ? kx : 0;
      card.querySelector('.stamp.fix').style.opacity = !up && dx < 0 ? kx : 0;
      card.querySelector('.stamp.cut').style.opacity = up ? ky : 0;
    });
    const end = (e) => {
      if (e.pointerId !== id) return; id = null; card.classList.remove('drag');
      const t = Math.max(1, performance.now() - t0);
      const up = dy < 0 && Math.abs(dy) > Math.abs(dx) * 1.2;
      if (up && (-dy > H() * 0.25 || (-dy > 40 && -dy / t > 0.6))) { card.style.transform = 'translateY(-30%)'; cut(); }
      else if (!up && (dx > W() * 0.3 || (dx > 40 && dx / t > 0.6))) good();
      else if (!up && (dx < -W() * 0.3 || (dx < -40 && -dx / t > 0.6))) { card.style.transform = 'translateX(-38%) rotate(-8deg)'; fix(); }
      else snapBack(card);
    };
    card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
  }

  $('good').onclick = good;
  $('fix').onclick = fix;
  $('cut').onclick = cut;
  $('undo').onclick = () => { if (idx > 0) { idx = Math.min(idx, A.length) - 1; shot = 0; render(); } };
  $('listbtn').onclick = () => { $('aside').classList.toggle('open'); };
  document.addEventListener('keydown', (e) => {
    if (!$('lightbox').hidden) { if (e.key === 'Escape' || e.key === 'z' || e.key === 'Z') closeZoom(); return; }
    if (!$('sheet').hidden) { if (e.key === 'Escape') closeSheet(); return; }
    if (e.target.closest && e.target.closest('textarea,input')) return;
    const a = A[idx];
    if (e.key === 'ArrowRight') { e.preventDefault(); good(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); fix(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); cut(); }
    else if (e.key === 'Backspace') $('undo').click();
    else if (e.key === ' ' && a) { e.preventDefault(); shot = (shot + 1) % a.shots.length; render(); }
    else if ((e.key === 'z' || e.key === 'Z') && a) openZoom(a, Math.min(shot, a.shots.length - 1));
  });
  // A long press on Good adds a note to it (as the art review).
  let lp; $('good').addEventListener('pointerdown', () => { lp = setTimeout(() => { lp = 'fired'; openSheet('good'); }, 550); });
  $('good').addEventListener('pointerup', () => { if (lp !== 'fired') clearTimeout(lp); });
  $('good').addEventListener('pointerleave', () => { if (lp !== 'fired') clearTimeout(lp); });
  $('good').addEventListener('click', (e) => { if (lp === 'fired') { e.stopImmediatePropagation(); lp = null; } }, true);

  render();

  // The store (the same runtime call as the art review): marks at text/<id>.
  // Without it the page still works, keeping marks in this browser.
  (async () => {
    status('Connecting…');
    const offline = () => { status('Kept here'); $('offline').hidden = false; };
    const timer = setTimeout(offline, 10000);
    try { db = await window.claude?.use?.('db'); } catch { db = null; }
    clearTimeout(timer);
    if (!db) { offline(); return; }
    $('offline').hidden = true;
    try {
      const snap = await db.collection('text').get();
      for (const d of snap.docs) {
        const v = d.data(); if (!v || v.round !== DATA.round) continue;
        if (!marks[d.id] || !marks[d.id].pending) marks[d.id] = { verdict: v.verdict, note: v.note || '', tags: v.tags || [], suggestion: v.suggestion || '', at: v.at };
      }
      keepLocal();
      for (const id of Object.keys(marks)) if (marks[id].pending) await push(id);
      if (idx < A.length && marks[A[idx].id]) idx = firstOpen();
      status('Saved', 'ok');
      render();
    } catch { status('Not saved', 'err'); $('offline').hidden = false; }
  })();
}
</script>
`;
writeFileSync(out, html);
console.log(`wrote ${out}: round ${round}, ${items.length} items`);
