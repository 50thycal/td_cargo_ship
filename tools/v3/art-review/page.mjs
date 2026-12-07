// The art review page (V1 release checklist, swipe review 1: art).
// Builds a self-contained HTML page from a round's manifest; the page is
// published as a claude.ai artifact with the round's images beside it and the
// `db` capability. Each mark is saved at `art/<asset id>` as
// { verdict: 'good' | 'fix', note, tags, round, at }.
//
//   node tools/v3/art-review/page.mjs <round dir> <out.html>
//   e.g. node tools/v3/art-review/page.mjs tools/v3/art-review/round1 /tmp/art.html

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, out] = process.argv.slice(2);
if (!dir || !out) throw new Error('usage: page.mjs <round dir> <out.html>');
const assets = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
const round = Number((dir.match(/round(\d+)/) ?? [])[1] ?? 1);
const data = JSON.stringify({ round, assets }).replace(/</g, '\\u003c');

const html = `<title>Straitwatch Art Review</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
/* VOICE work tool in the game's own world: a pre-launch inspection deck
   IDEA the game's Settings/briefing panels: navy sea glass, cyan readouts, corner-bracket frames
   PICTURE the asset itself, drawn by the game, large on a swipeable card; "In play" shows it circled in a real frame
   COLOUR sea navy #04080b ground, panel #0c1820, cyan #5fe1ff lead, green #4fe39a good, coral #ff6b5a fix
   TYPE Chakra Petch (the game's squared display feel) + Inter
   LAYOUT phone: title bar, card fills the screen, two big buttons under it; laptop: card centred, list of the round on the right */
:root{color-scheme:dark;--bg:#04080b;--panel:#0c1820;--panel2:#10212b;--line:#1d3846;--ink:#e8f4f8;--mute:#8aa6b3;--cyan:#5fe1ff;--good:#4fe39a;--fix:#ff6b5a;--r:14px}
*{box-sizing:border-box;min-width:0}
html,body{height:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Inter,system-ui,sans-serif;overflow-x:clip;-webkit-tap-highlight-color:transparent}
body::before{content:"";position:fixed;inset:0;pointer-events:none;background:linear-gradient(rgb(95 225 255/.035) 1px,transparent 1px) 0 0/100% 40px,linear-gradient(90deg,rgb(95 225 255/.035) 1px,transparent 1px) 0 0/40px 100%}
.wrap{position:relative;max-width:1080px;margin:0 auto;min-height:100%;display:flex;flex-direction:column;padding:max(14px,env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) max(16px,env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px))}
header{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding-bottom:12px}
h1{font:700 clamp(22px,4.4vw,32px)/1.05 "Chakra Petch",sans-serif;letter-spacing:.06em;margin:0;text-transform:uppercase}
.sub{color:var(--mute);font-size:14px}
.prog{margin-left:auto;display:flex;align-items:center;gap:10px;font:600 14px "Chakra Petch",sans-serif;color:var(--mute)}
.bar{width:120px;height:6px;border-radius:3px;background:var(--line);overflow:hidden}
.bar i{display:block;height:100%;background:var(--cyan);transition:width .3s}
.save{font-size:13px;color:var(--mute);min-width:64px;text-align:right}
.save.ok{color:var(--good)}.save.err{color:var(--fix)}
main{flex:1;display:grid;grid-template-columns:minmax(0,1fr);gap:18px}
@media(min-width:900px){main{grid-template-columns:minmax(0,1fr) 300px;align-items:start}}
.stage{position:relative;display:flex;flex-direction:column;align-items:center;gap:14px}
.deck{position:relative;width:min(100%,440px);aspect-ratio:440/600;max-height:calc(100svh - 190px);min-height:420px}
.card{position:absolute;inset:0;border-radius:var(--r);background:var(--panel);border:1px solid var(--line);overflow:hidden;display:flex;flex-direction:column;touch-action:pan-y;user-select:none;-webkit-user-select:none;will-change:transform;transition:transform .32s cubic-bezier(.2,.8,.2,1),opacity .32s}
.card.drag{transition:none;cursor:grabbing}
.card.under{transform:scale(.95) translateY(14px);opacity:.55;pointer-events:none}
.card.under2{transform:scale(.9) translateY(28px);opacity:.25;pointer-events:none}
.pic{position:relative;flex:1 1 auto;min-height:0;background:#071017}
.pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;-webkit-user-drag:none}
.pic img.ctx{object-fit:contain;background:#071017}
.pic svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.corner{position:absolute;width:18px;height:18px;border:2px solid var(--cyan);opacity:.8}
.c1{top:10px;left:10px;border-right:0;border-bottom:0}.c2{top:10px;right:10px;border-left:0;border-bottom:0}.c3{bottom:10px;left:10px;border-right:0;border-top:0}.c4{bottom:10px;right:10px;border-left:0;border-top:0}
.views{position:absolute;top:12px;left:50%;transform:translateX(-50%);display:flex;background:rgb(4 8 11/.78);border:1px solid var(--line);border-radius:999px;padding:3px;z-index:2}
.views button{all:unset;cursor:pointer;font:600 13px Inter,sans-serif;padding:6px 14px;border-radius:999px;color:var(--mute)}
.views button[aria-pressed=true]{background:var(--cyan);color:#04121a}
.stamp{position:absolute;top:58px;font:700 30px/1 "Chakra Petch",sans-serif;letter-spacing:.08em;padding:6px 14px;border:3px solid;border-radius:8px;opacity:0;z-index:3;pointer-events:none}
.stamp.good{left:20px;color:var(--good);transform:rotate(-12deg)}
.stamp.fix{right:20px;color:var(--fix);transform:rotate(12deg)}
.info{padding:14px 18px 16px;border-top:1px solid var(--line);background:linear-gradient(var(--panel2),var(--panel))}
.tag{display:inline-block;font:600 12px "Chakra Petch",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan);margin-bottom:2px}
.info h2{font:700 24px/1.1 "Chakra Petch",sans-serif;margin:0 0 6px}
.info p{margin:0;color:#c3d6de;font-size:14.5px;line-height:1.45}
.info dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 10px;margin:8px 0 0;font-size:13.5px}
.info dt{color:var(--mute)}.info dd{margin:0;color:#c3d6de}
.was{position:absolute;right:14px;top:16px;font:600 12px "Chakra Petch",sans-serif;letter-spacing:.06em;padding:3px 8px;border-radius:6px;z-index:2}
.was.good{background:rgb(79 227 154/.16);color:var(--good)}.was.fix{background:rgb(255 107 90/.16);color:var(--fix)}
.acts{display:flex;align-items:center;justify-content:center;gap:16px;width:min(100%,440px)}
.btn{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;font:600 15px Inter,sans-serif;border-radius:999px;transition:transform .12s,background .15s}
.btn:active{transform:scale(.94)}
.btn:focus-visible{outline:2px solid var(--cyan);outline-offset:3px}
.big{height:60px;flex:1;border:2px solid;white-space:nowrap;padding:0 12px}
.big.fix{color:var(--fix);border-color:rgb(255 107 90/.55)}.big.fix:hover{background:rgb(255 107 90/.1)}
.big.good{color:var(--good);border-color:rgb(79 227 154/.55)}.big.good:hover{background:rgb(79 227 154/.1)}
.round{width:46px;height:46px;flex:none;border:1px solid var(--line);color:var(--mute)}
.round:hover{color:var(--ink);border-color:var(--mute)}
.round:disabled{opacity:.35;cursor:default}
.hint{color:var(--mute);font-size:13px;text-align:center}
kbd{font:12px Inter;border:1px solid var(--line);border-radius:4px;padding:0 5px}
aside{background:var(--panel);border:1px solid var(--line);border-radius:var(--r);padding:14px}
aside h3{font:700 14px "Chakra Petch",sans-serif;letter-spacing:.08em;text-transform:uppercase;margin:0 0 8px;color:var(--mute)}
.list{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.list button{all:unset;box-sizing:border-box;cursor:pointer;width:100%;display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:10px;align-items:center;padding:5px;border-radius:10px;border:1px solid transparent}
.list button:hover{background:var(--panel2)}
.list button[aria-current=true]{border-color:var(--cyan)}
.list img{width:44px;height:44px;border-radius:8px;object-fit:cover;background:#071017}
.list b{font:600 14px Inter;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.list small{color:var(--mute);font-size:12px}
.dot{font:600 12px "Chakra Petch";padding:2px 7px;border-radius:6px;color:var(--mute);background:var(--line)}
.dot.good{color:var(--good);background:rgb(79 227 154/.14)}.dot.fix{color:var(--fix);background:rgb(255 107 90/.14)}
@media(max-width:899px){aside{display:none}aside.open{display:block}}
.sheet{position:fixed;inset:0;z-index:20;display:flex;align-items:flex-end;justify-content:center;background:rgb(2 5 7/.66)}
.sheet[hidden]{display:none}
.panel{width:min(100%,520px);background:var(--panel);border:1px solid var(--line);border-bottom:0;border-radius:18px 18px 0 0;padding:18px 18px max(18px,env(safe-area-inset-bottom,0px));animation:up .22s ease-out}
@media(min-width:600px){.sheet{align-items:center}.panel{border-radius:18px;border-bottom:1px solid var(--line)}}
@keyframes up{from{transform:translateY(40px);opacity:0}}
.panel h3{font:700 20px "Chakra Petch",sans-serif;margin:0 0 4px}
.panel p{margin:0 0 12px;color:var(--mute);font-size:14px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}
.chip{all:unset;cursor:pointer;font:500 14px Inter;padding:8px 12px;border-radius:999px;border:1px solid var(--line);color:#c3d6de}
.chip[aria-pressed=true]{border-color:var(--fix);color:var(--fix);background:rgb(255 107 90/.1)}
.sheet.good .chip[aria-pressed=true]{border-color:var(--good);color:var(--good);background:rgb(79 227 154/.1)}
textarea{width:100%;min-height:96px;resize:vertical;background:#071017;color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:16px/1.45 Inter,sans-serif}
textarea:focus{outline:none;border-color:var(--cyan)}
.row{display:flex;gap:10px;margin-top:12px}
.row .btn{height:50px;flex:1;border:1px solid var(--line)}
.row .primary{background:var(--fix);color:#1a0603;border-color:var(--fix)}
.sheet.good .row .primary{background:var(--good);color:#03170c;border-color:var(--good)}
.done{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:10px;padding:24px;border-radius:var(--r);border:1px solid var(--line);background:var(--panel)}
.done h2{font:700 28px "Chakra Petch",sans-serif;margin:0}
.tally{display:flex;gap:22px;margin:6px 0 8px}
.tally div{font:700 40px/1 "Chakra Petch",sans-serif}
.tally small{display:block;font:500 13px Inter;color:var(--mute);margin-top:4px}
.toast{position:fixed;left:50%;bottom:max(20px,env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:var(--panel2);border:1px solid var(--line);border-radius:999px;padding:8px 16px;font-size:14px;z-index:30}
.listbtn{display:none}
@media(max-width:899px){.listbtn{display:inline-flex}}
@media(max-width:600px){.hint{display:none}.acts{gap:10px}.big{font-size:15px;height:56px}.round{width:44px;height:44px}.sub{font-size:13px}.deck{aspect-ratio:auto;height:calc(100svh - 180px);max-height:none;min-height:440px}.info{padding:12px 14px 14px}.info h2{font-size:22px}.info p{font-size:14px}}
@media(prefers-reduced-motion:reduce){.card,.panel{transition:none;animation:none}}
@media(max-height:560px) and (orientation:landscape){header{padding-bottom:8px}.sub,.hint{display:none}.card.under,.card.under2{display:none}.big{height:48px}.round{width:44px;height:44px}.deck{max-height:none;aspect-ratio:auto;height:calc(100svh - 128px);min-height:260px;width:min(100%,720px)}.card{flex-direction:row}.info{border-top:0;border-left:1px solid var(--line);width:46%;overflow:auto}.acts{width:min(100%,720px)}}
</style>

<div class="wrap">
  <header>
    <div><h1>Art Review</h1><div class="sub" id="sub">Round 1 · swipe right if it looks good, left if it needs work</div></div>
    <div class="prog"><span id="count">0 / 0</span><span class="bar"><i id="fill" style="width:0"></i></span><span class="save" id="save"></span></div>
  </header>
  <main>
    <section class="stage">
      <div class="deck" id="deck" aria-live="polite"></div>
      <div class="acts">
        <button class="btn round" id="undo" title="Back (Backspace)" aria-label="Back to the last card">&#8630;</button>
        <button class="btn big fix" id="no">&#10005;&nbsp; Needs work</button>
        <button class="btn big good" id="yes">&#10003;&nbsp; Looks good</button>
        <button class="btn round listbtn" id="listbtn" aria-label="All assets in this round">&#9776;</button>
      </div>
      <div class="hint">Drag the card, or use the buttons. Keys: <kbd>&larr;</kbd> needs work, <kbd>&rarr;</kbd> looks good, <kbd>Space</kbd> close-up / in play.</div>
    </section>
    <aside id="aside"><h3>This round</h3><ul class="list" id="list"></ul></aside>
  </main>
</div>

<div class="sheet" id="sheet" hidden>
  <form class="panel" id="form">
    <h3 id="shTitle">What needs work?</h3>
    <p id="shSub">Pick any that fit and say what you'd change.</p>
    <div class="chips" id="chips"></div>
    <textarea id="note" placeholder="e.g. make the rotor easier to see"></textarea>
    <div class="row"><button type="button" class="btn" id="cancel">Cancel</button><button type="submit" class="btn primary" id="saveBtn">Save</button></div>
  </form>
</div>

<script id="data" type="application/json">${data}</script>
<script>
{
  const DATA = JSON.parse(document.getElementById('data').textContent);
  const A = DATA.assets;
  const FIX_TAGS = ['Hard to see', 'Too small', 'Too big', 'Unclear what it is', 'Wrong colour', 'Off style', 'Needs detail', 'Too busy'];
  const GOOD_TAGS = ['Love it', 'Clear at a glance', 'Fits the style'];
  const KEY = 'artReview.r' + DATA.round;
  const marks = {};
  let idx = 0, view = 'close', db = null, pendingFix = null;
  const $ = (id) => document.getElementById(id);
  const the = (n) => (/^The /.test(n) ? n : 'the ' + n);
  const deck = $('deck');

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
      if (m) await db.doc('art/' + id).set({ verdict: m.verdict, note: m.note || '', tags: m.tags || [], round: DATA.round, at: m.at });
      else await db.doc('art/' + id).delete();
      if (marks[id]) delete marks[id].pending;
      keepLocal();
      status('Saved', 'ok');
    } catch (e) { status('Not saved', 'err'); }
  }

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function cardFor(a, layer) {
    const c = el('article', 'card' + (layer ? ' ' + layer : ''));
    const pic = el('div', 'pic');
    const img = el('img'); img.alt = a.name; img.src = view === 'ctx' && !layer ? a.context : a.close; if (view === 'ctx' && !layer) img.className = 'ctx'; img.draggable = false;
    pic.append(img);
    if (view === 'ctx' && !layer && a.mark) {
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      const ring = document.createElementNS(ns, 'circle');
      ring.setAttribute('fill', 'none'); ring.setAttribute('stroke', '#5fe1ff'); ring.setAttribute('stroke-width', '2.5'); ring.setAttribute('stroke-dasharray', '6 5');
      svg.append(ring); pic.append(svg);
      const place = () => { const W = pic.clientWidth, H = pic.clientHeight; const ar = 16 / 9; let w = W, h = W / ar; if (h > H) { h = H; w = H * ar; } const ox = (W - w) / 2, oy = (H - h) / 2; ring.setAttribute('cx', ox + a.mark.x * w); ring.setAttribute('cy', oy + a.mark.y * h); ring.setAttribute('r', Math.max(16, a.mark.r * w)); };
      requestAnimationFrame(place); new ResizeObserver(place).observe(pic);
    }
    for (const k of ['c1', 'c2', 'c3', 'c4']) pic.append(el('span', 'corner ' + k));
    if (!layer) {
      const v = el('div', 'views');
      for (const [k, label] of [['close', 'Close-up'], ['ctx', 'In play']]) {
        const b = el('button', '', label); b.type = 'button'; b.setAttribute('aria-pressed', String(view === k));
        b.addEventListener('pointerdown', (e) => e.stopPropagation());
        b.onclick = () => { view = k; render(); };
        v.append(b);
      }
      pic.append(v);
      pic.append(el('div', 'stamp good', 'GOOD'), el('div', 'stamp fix', 'FIX'));
      const m = marks[a.id];
      if (m) pic.append(el('div', 'was ' + m.verdict, m.verdict === 'good' ? 'MARKED GOOD' : 'MARKED FIX'));
    }
    const info = el('div', 'info');
    info.append(el('span', 'tag', a.group), el('h2', '', a.name), el('p', '', a.what));
    const dl = el('dl');
    for (const [k, v] of [['Where', a.where], ['When', a.when]]) { if (v) dl.append(el('dt', '', k), el('dd', '', v)); }
    info.append(dl);
    c.append(pic, info);
    return c;
  }

  function render() {
    deck.replaceChildren();
    const n = Object.keys(marks).filter((k) => A.some((a) => a.id === k)).length;
    $('count').textContent = n + ' / ' + A.length;
    $('fill').style.width = (100 * n / A.length) + '%';
    $('undo').disabled = idx === 0;
    $('yes').disabled = $('no').disabled = idx >= A.length;
    if (idx >= A.length) {
      const good = A.filter((a) => marks[a.id]?.verdict === 'good').length, fix = A.filter((a) => marks[a.id]?.verdict === 'fix').length;
      const d = el('div', 'done');
      d.append(el('h2', '', n === A.length ? 'Round done' : 'End of the deck'));
      const t = el('div', 'tally');
      const g = el('div'); g.style.color = 'var(--good)'; g.textContent = good; g.append(el('small', '', 'look good'));
      const f = el('div'); f.style.color = 'var(--fix)'; f.textContent = fix; f.append(el('small', '', 'need work'));
      t.append(g, f); d.append(t);
      d.append(el('p', 'sub', n === A.length ? 'Your marks are saved. Tell Claude the round is done and it will read them back. Tap any asset in the list to change a mark.' : (A.length - n) + ' still unmarked: pick them from the list.'));
      const again = el('button', 'btn big good', 'Go through again'); again.style.flex = 'none'; again.style.padding = '0 24px'; again.onclick = () => { idx = 0; render(); };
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
      const im = el('img'); im.src = a.close; im.alt = '';
      const t = el('span'); t.append(el('b', '', a.name), el('small', '', a.group));
      const m = marks[a.id];
      b.append(im, t, el('span', 'dot ' + (m ? m.verdict : ''), m ? (m.verdict === 'good' ? 'Good' : 'Fix') : '—'));
      b.onclick = () => { idx = i; view = 'close'; $('aside').classList.remove('open'); render(); };
      li.append(b); ul.append(li);
    });
  }

  function decide(verdict, extra) {
    const a = A[idx]; if (!a) return;
    marks[a.id] = { verdict, note: extra?.note || '', tags: extra?.tags || [], at: new Date().toISOString(), pending: true };
    keepLocal(); void push(a.id);
    idx = A.findIndex((x, i) => i > idx && !marks[x.id]);
    if (idx < 0) idx = A.findIndex((x) => !marks[x.id]);
    if (idx < 0) idx = A.length;
    view = 'close';
  }

  function fly(dir, then) {
    const top = deck.querySelector('.card:not(.under):not(.under2)');
    if (!top) { then(); return; }
    top.classList.remove('drag');
    top.style.transform = 'translateX(' + (dir * 130) + '%) rotate(' + (dir * 18) + 'deg)';
    top.style.opacity = '0';
    setTimeout(then, 230);
  }

  function snapBack(top) { top.style.transform = ''; top.querySelectorAll('.stamp').forEach((s) => (s.style.opacity = 0)); }

  function good() { if (idx >= A.length) return; fly(1, () => { decide('good'); render(); }); }
  function fix() { if (idx >= A.length) return; openSheet('fix'); }

  function openSheet(kind, a = A[idx]) {
    pendingFix = { kind, id: a.id };
    const sh = $('sheet'); sh.className = 'sheet ' + kind; sh.hidden = false;
    const prev = marks[a.id];
    $('shTitle').textContent = kind === 'fix' ? 'What needs work on ' + the(a.name) + '?' : 'A note on ' + the(a.name);
    $('shSub').textContent = kind === 'fix' ? 'Pick any that fit and say what you would change.' : 'Optional: what works about it.';
    $('saveBtn').textContent = kind === 'fix' ? 'Save: needs work' : 'Save: looks good';
    const chips = $('chips'); chips.replaceChildren();
    for (const t of kind === 'fix' ? FIX_TAGS : GOOD_TAGS) {
      const c = el('button', 'chip', t); c.type = 'button';
      c.setAttribute('aria-pressed', String(!!prev?.tags?.includes(t) && prev.verdict === kind));
      c.onclick = () => c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true'));
      chips.append(c);
    }
    $('note').value = prev && prev.verdict === kind ? prev.note : '';
    setTimeout(() => $('note').focus({ preventScroll: true }), 60);
  }
  function closeSheet() { $('sheet').hidden = true; pendingFix = null; const top = deck.querySelector('.card:not(.under):not(.under2)'); if (top) snapBack(top); }

  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!pendingFix) return;
    const tags = [...$('chips').querySelectorAll('[aria-pressed=true]')].map((c) => c.textContent);
    const note = $('note').value.trim();
    const kind = pendingFix.kind;
    $('sheet').hidden = true; pendingFix = null;
    fly(kind === 'fix' ? -1 : 1, () => { decide(kind, { note, tags }); render(); });
  });
  $('cancel').onclick = closeSheet;
  $('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) closeSheet(); });

  function drag(card) {
    let x0 = 0, y0 = 0, dx = 0, id = null, t0 = 0;
    const W = () => card.clientWidth;
    card.addEventListener('pointerdown', (e) => { if (e.button > 0) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = 0; t0 = performance.now(); card.setPointerCapture(id); card.classList.add('drag'); });
    card.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      dx = e.clientX - x0; const dy = (e.clientY - y0) * 0.25;
      card.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + (dx / W()) * 14 + 'deg)';
      const k = Math.min(1, Math.abs(dx) / (W() * 0.3));
      card.querySelector('.stamp.good').style.opacity = dx > 0 ? k : 0;
      card.querySelector('.stamp.fix').style.opacity = dx < 0 ? k : 0;
    });
    const end = (e) => {
      if (e.pointerId !== id) return; id = null; card.classList.remove('drag');
      const v = Math.abs(dx) / Math.max(1, performance.now() - t0);
      if (dx > W() * 0.3 || (dx > 40 && v > 0.6)) good();
      else if (dx < -W() * 0.3 || (dx < -40 && v > 0.6)) { card.style.transform = 'translateX(-38%) rotate(-8deg)'; fix(); }
      else snapBack(card);
    };
    card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
  }

  $('yes').onclick = good;
  $('no').onclick = fix;
  $('undo').onclick = () => { if (idx > 0) { idx = Math.min(idx, A.length) - 1; view = 'close'; render(); } };
  $('listbtn').onclick = () => { $('aside').classList.toggle('open'); };
  document.addEventListener('keydown', (e) => {
    if (!$('sheet').hidden) { if (e.key === 'Escape') closeSheet(); return; }
    if (e.target.closest && e.target.closest('textarea,input')) return;
    if (e.key === 'ArrowRight') good();
    else if (e.key === 'ArrowLeft') fix();
    else if (e.key === 'Backspace') $('undo').click();
    else if (e.key === ' ') { e.preventDefault(); view = view === 'close' ? 'ctx' : 'close'; render(); }
  });
  // A long press on "Looks good" adds a note to it.
  let lp; $('yes').addEventListener('pointerdown', () => { lp = setTimeout(() => { lp = 'fired'; openSheet('good'); }, 550); });
  $('yes').addEventListener('pointerup', () => { if (lp !== 'fired') clearTimeout(lp); });
  $('yes').addEventListener('click', (e) => { if (lp === 'fired') { e.stopImmediatePropagation(); lp = null; } }, true);

  render();

  (async () => {
    status('Connecting…');
    const timer = setTimeout(() => status('Kept here', ''), 10000);
    try {
      db = await window.claude?.use?.('db');
    } catch { db = null; }
    clearTimeout(timer);
    if (!db) { status('Kept here'); return; }
    try {
      const snap = await db.collection('art').get();
      for (const d of snap.docs) {
        const v = d.data(); if (!v || v.round !== DATA.round) continue;
        if (!marks[d.id] || !marks[d.id].pending) marks[d.id] = { verdict: v.verdict, note: v.note, tags: v.tags, at: v.at };
      }
      keepLocal();
      for (const id of Object.keys(marks)) if (marks[id].pending) await push(id);
      if (idx < A.length && marks[A[idx].id]) idx = firstOpen();
      status('Saved', 'ok');
      render();
    } catch { status('Not saved', 'err'); }
  })();
}
</script>
`;
writeFileSync(out, html);
console.log(`wrote ${out}: round ${round}, ${assets.length} assets`);
