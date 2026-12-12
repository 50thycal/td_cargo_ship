// A concept round's review page (Dec 8: enemy health bars, the heavy missile,
// carrier skins). Builds one HTML page from <dir>/concepts.json; the page is
// published as a claude.ai artifact with the round's images beside it and the
// `db` capability. Marks: concepts/<concept id> = { verdict: 'pick' | 'maybe' |
// 'drop', note, at }; answers/<question id> = { choice, note, at };
// answers/<round>-else = { note, at }.
//
// Optional, per topic (dec9 on): `aspect` (the pictures' CSS aspect ratio,
// default 16/10), `flip` ({ close, context }: what the picture's switch says
// it shows; default In play / Close-up), `baseline: null` with `todayText`
// (nothing to compare against yet), `extras` ([{ img, title, text }]: more
// pictures under the cards); per concept, `tag` (default Concept A, B, ...).
//
// Dec 10 on: a concept may give `views` ([{ img, label }], two or more): the
// picture then has a row of labelled chips to switch between them (e.g.
// Close-up, an animated WebP loop, the frame strip, In play) in place of
// the two-way switch; `close` stays the first view for older readers.
//
//   node tools/v3/concepts/page.mjs tools/v3/concepts/dec8 /tmp/concepts.html

import { readFileSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';

const [dir, out] = process.argv.slice(2);
if (!dir || !out) throw new Error('usage: page.mjs <round dir> <out.html>');
const data = JSON.parse(readFileSync(join(dir, 'concepts.json'), 'utf8'));
const round = basename(dir);
const json = JSON.stringify({ round, ...data }).replace(/</g, '\\u003c');

const html = `<title>Straitwatch Concepts</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
/* VOICE work tool in the game's own world: a design-board of options to choose between
   IDEA the game's briefing panels: navy sea glass, cyan readouts, corner-bracket frames
   PICTURE each concept drawn by the game itself, large, side by side with today's look
   COLOUR sea navy #04080b ground, panel #0c1820, cyan #5fe1ff lead, green #4fe39a pick, amber #ffc857 maybe, coral #ff6b5a drop
   TYPE Chakra Petch + Inter
   LAYOUT tabs per topic; phone: today's look then one concept card per screen; laptop: three cards in a row */
:root{color-scheme:dark;--bg:#04080b;--panel:#0c1820;--panel2:#10212b;--line:#1d3846;--ink:#e8f4f8;--mute:#8aa6b3;--cyan:#5fe1ff;--pick:#4fe39a;--maybe:#ffc857;--drop:#ff6b5a;--r:14px}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Inter,system-ui,sans-serif;overflow-x:clip}
body::before{content:"";position:fixed;inset:0;pointer-events:none;background:linear-gradient(rgb(95 225 255/.035) 1px,transparent 1px) 0 0/100% 40px,linear-gradient(90deg,rgb(95 225 255/.035) 1px,transparent 1px) 0 0/40px 100%}
.wrap{position:relative;max-width:1240px;margin:0 auto;padding:max(14px,env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) 40px max(16px,env(safe-area-inset-left,0px))}
header{display:flex;align-items:flex-end;gap:16px;flex-wrap:wrap;padding-bottom:10px}
h1{font:700 clamp(24px,4.6vw,34px)/1.05 "Chakra Petch",sans-serif;letter-spacing:.06em;margin:0;text-transform:uppercase}
.sub{color:var(--mute);font-size:14px;margin-top:4px}
.tally{margin-left:auto;font:600 14px "Chakra Petch",sans-serif;color:var(--mute);display:flex;gap:14px;align-items:center}
.save{font-size:13px}.save.ok{color:var(--pick)}.save.err{color:var(--drop)}
nav{position:sticky;top:0;z-index:5;background:linear-gradient(var(--bg) 80%,rgb(4 8 11/0));padding:8px 0 12px;display:flex;gap:8px;overflow-x:auto}
nav button{all:unset;cursor:pointer;white-space:nowrap;font:600 15px Inter;padding:9px 16px;border-radius:999px;border:1px solid var(--line);color:#c3d6de}
nav button[aria-selected=true]{background:var(--cyan);color:#04121a;border-color:var(--cyan)}
nav button .n{font-size:12px;opacity:.75;margin-left:6px}
.note{background:var(--panel);border:1px solid var(--line);border-left:3px solid var(--cyan);border-radius:10px;padding:12px 16px;margin:0 0 16px;color:#c3d6de}
.note b{display:block;font:600 12px "Chakra Petch",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan);margin-bottom:2px}
.today{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin-bottom:18px}
@media(min-width:760px){.today{grid-template-columns:260px minmax(0,1fr);align-items:center}}
.lbl{font:700 18px "Chakra Petch",sans-serif}
.extra p{margin:4px 0 0;color:var(--mute);font-size:14px}
.today p{margin:4px 0 0;color:var(--mute);font-size:14px}
.cards{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
@media(min-width:980px){.cards{grid-template-columns:repeat(3,minmax(0,1fr))}}
.card{background:var(--panel);border:1px solid var(--line);border-radius:var(--r);overflow:hidden;display:flex;flex-direction:column;transition:border-color .2s}
.card.pick{border-color:var(--pick)}.card.maybe{border-color:var(--maybe)}.card.drop{opacity:.72}
.pic{position:relative;aspect-ratio:16/10;background:#071017;cursor:zoom-in}
.pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.pic .flip{position:absolute;right:10px;bottom:10px;font:600 12px Inter;background:rgb(4 8 11/.8);border:1px solid var(--line);border-radius:999px;padding:4px 10px;color:#c3d6de}
.views{position:absolute;left:8px;right:8px;bottom:8px;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:5px}
.views button{all:unset;cursor:pointer;font:600 12px Inter;background:rgb(4 8 11/.82);border:1px solid var(--line);border-radius:999px;padding:5px 10px;color:#c3d6de;white-space:nowrap}
.views button[aria-pressed=true]{background:var(--cyan);color:#04121a;border-color:var(--cyan)}
.views button:focus-visible{outline:2px solid var(--cyan);outline-offset:1px}
.corner{position:absolute;width:16px;height:16px;border:2px solid var(--cyan);opacity:.75}
.c1{top:8px;left:8px;border-right:0;border-bottom:0}.c2{top:8px;right:8px;border-left:0;border-bottom:0}
.body{padding:14px 16px 16px;display:flex;flex-direction:column;gap:8px;flex:1}
.tag{font:600 12px "Chakra Petch",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan)}
.card h3{font:700 22px/1.1 "Chakra Petch",sans-serif;margin:0}
.pitch{margin:0;font-weight:500}
.how{margin:0;color:#c3d6de;font-size:14.5px}
.pc{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;font-size:13.5px}
.pc ul{margin:0;padding-left:16px;color:#c3d6de}.pc li{margin:2px 0}
.pc b{display:block;font:600 12px "Chakra Petch";letter-spacing:.06em;text-transform:uppercase}
.pc .p b{color:var(--pick)}.pc .c b{color:var(--drop)}
.verdict{display:flex;gap:8px;margin-top:auto;padding-top:6px}
.verdict button{all:unset;cursor:pointer;flex:1;text-align:center;font:600 15px Inter;padding:11px 0;border-radius:999px;border:1px solid var(--line);color:#c3d6de}
.verdict button:focus-visible,nav button:focus-visible,.opt:focus-within{outline:2px solid var(--cyan);outline-offset:2px}
.verdict [data-v=pick][aria-pressed=true]{background:var(--pick);color:#03170c;border-color:var(--pick)}
.verdict [data-v=maybe][aria-pressed=true]{background:var(--maybe);color:#1d1400;border-color:var(--maybe)}
.verdict [data-v=drop][aria-pressed=true]{background:var(--drop);color:#1a0603;border-color:var(--drop)}
textarea{width:100%;min-height:64px;resize:vertical;background:#071017;color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:9px 11px;font:16px/1.45 Inter,sans-serif}
textarea:focus{outline:none;border-color:var(--cyan)}
.q{background:var(--panel);border:1px solid var(--line);border-radius:var(--r);padding:16px;margin-top:18px}
.q h3{font:700 19px/1.2 "Chakra Petch",sans-serif;margin:0 0 10px}
.opt{display:flex;gap:10px;align-items:flex-start;padding:9px 10px;border-radius:10px;border:1px solid var(--line);margin-bottom:8px;cursor:pointer}
.opt input{accent-color:var(--cyan);width:18px;height:18px;margin-top:3px;flex:none}
.opt:has(input:checked){border-color:var(--cyan);background:rgb(95 225 255/.06)}
.lightbox{position:fixed;inset:0;z-index:20;background:rgb(2 5 7/.92);display:flex;align-items:center;justify-content:center;padding:16px}
.lightbox[hidden]{display:none}
.lightbox img{max-width:100%;max-height:100%;border-radius:10px}
.extra{margin-top:16px;display:grid;grid-template-columns:minmax(0,1fr);gap:12px;align-items:center}
@media(min-width:760px){.extra{grid-template-columns:360px minmax(0,1fr)}}
.extra img{width:100%;border-radius:10px;border:1px solid var(--line);cursor:zoom-in}
</style>

<div class="wrap">
  <header>
    <div><h1>Concepts</h1><div class="sub" id="sub">Three options each, drawn by the game. Pick, maybe or drop each one, and answer the questions.</div></div>
    <div class="tally"><span id="count"></span><span class="save" id="save"></span></div>
  </header>
  <nav id="tabs" role="tablist"></nav>
  <main id="main"></main>
  <section class="q" id="else"><h3>Anything else on this round?</h3><textarea id="elseNote" placeholder="Mix two concepts, a different idea, what to try next…"></textarea></section>
</div>
<div class="lightbox" id="lb" hidden><img id="lbImg" alt=""></div>

<script id="data" type="application/json">${json}</script>
<script>
{
  const D = JSON.parse(document.getElementById('data').textContent);
  const KEY = 'concepts.' + D.round;
  const st = { concepts: {}, answers: {} };
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
  let db = null, tab = D.topics[0].id;
  try { const h = location.hash.slice(1); if (D.topics.some((t) => t.id === h)) tab = h; } catch {}
  const $ = (id) => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  function status(t, c) { const s = $('save'); s.textContent = t; s.className = 'save ' + (c || ''); }
  const timers = {};
  function queue(path, body) {
    clearTimeout(timers[path]);
    timers[path] = setTimeout(async () => {
      if (!db) { status('Kept here'); return; }
      status('Saving…');
      try { await db.doc(path).set(body); status('Saved', 'ok'); } catch { status('Not saved', 'err'); }
    }, 500);
  }
  function setConcept(id, patch) {
    const c = Object.assign({ verdict: null, note: '' }, st.concepts[id], patch, { at: new Date().toISOString() });
    st.concepts[id] = c; keep(); queue('concepts/' + id, { verdict: c.verdict, note: c.note || '', round: D.round, at: c.at }); tally();
  }
  function setAnswer(id, patch) {
    const a = Object.assign({ choice: null, note: '' }, st.answers[id], patch, { at: new Date().toISOString() });
    st.answers[id] = a; keep(); queue('answers/' + id, { choice: a.choice, note: a.note || '', round: D.round, at: a.at }); tally();
  }
  function tally() {
    const all = D.topics.flatMap((t) => t.concepts);
    const marked = all.filter((c) => st.concepts[c.id]?.verdict).length;
    const qs = D.questions.filter((q) => st.answers[q.id]?.choice != null || st.answers[q.id]?.note).length;
    $('count').textContent = marked + ' / ' + all.length + ' marked · ' + qs + ' / ' + D.questions.length + ' answered';
    for (const b of $('tabs').children) { const t = D.topics.find((x) => x.id === b.dataset.id); b.querySelector('.n').textContent = t.concepts.filter((c) => st.concepts[c.id]?.verdict).length + '/' + t.concepts.length; }
  }
  function zoom(src) { $('lbImg').src = src; $('lb').hidden = false; }
  $('lb').onclick = () => { $('lb').hidden = true; };

  function pic(close, context, t, views) {
    const p = el('div', 'pic'); const im = el('img'); im.src = views ? views[0].img : close; im.alt = ''; p.append(im, el('span', 'corner c1'), el('span', 'corner c2'));
    if (t && t.aspect) p.style.aspectRatio = t.aspect;
    if (views) {
      const row = el('div', 'views');
      views.forEach((v, i) => {
        const b = el('button', '', v.label); b.type = 'button'; b.setAttribute('aria-pressed', String(i === 0));
        b.onclick = (e) => { e.stopPropagation(); im.src = v.img; for (const x of row.children) x.setAttribute('aria-pressed', String(x === b)); };
        row.append(b);
      });
      p.onclick = () => zoom(im.src); p.append(row); return p;
    }
    const fl = Object.assign({ close: 'Close-up', context: 'In play' }, t && t.flip);
    let ctx = false; const f = el('span', 'flip', fl.context + ' ⇄');
    f.onclick = (e) => { e.stopPropagation(); ctx = !ctx; im.src = ctx ? context : close; f.textContent = (ctx ? fl.close : fl.context) + ' ⇄'; };
    p.onclick = () => zoom(im.src); p.append(f); return p;
  }

  function render() {
    const tabs = $('tabs'); tabs.replaceChildren();
    for (const t of D.topics) {
      const b = el('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.id = t.id; b.setAttribute('aria-selected', String(t.id === tab));
      b.append(document.createTextNode(t.title), el('span', 'n'));
      b.onclick = () => { tab = t.id; try { history.replaceState(null, '', '#' + t.id); } catch {} render(); scrollTo({ top: 0 }); };
      tabs.append(b);
    }
    const on = tabs.querySelector('[aria-selected=true]');
    if (on && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = Math.max(0, on.offsetLeft - tabs.offsetLeft - 16);
    const t = D.topics.find((x) => x.id === tab);
    const m = $('main'); m.replaceChildren();
    const n = el('div', 'note'); n.append(el('b', '', 'Your note'), document.createTextNode(t.note)); m.append(n);
    if (t.baseline) {
      const today = el('div', 'today'); const tp = pic(t.baseline.close, t.baseline.context, t, t.baseline.views);
      const tl = el('div'); tl.append(el('div', 'lbl', 'Today'), el('p', '', t.todayText || 'How it looks now, in the same scene, for comparison. Tap a picture to see it bigger; “In play” shows the full frame.'));
      today.append(tp, tl); m.append(today);
    } else if (t.todayText) {
      const today = el('div', 'today'); const tl = el('div'); tl.append(el('div', 'lbl', 'Today'), el('p', '', t.todayText)); today.append(tl); m.append(today);
    }
    const cards = el('div', 'cards');
    t.concepts.forEach((c, i) => {
      const mk = st.concepts[c.id] || {};
      const card = el('article', 'card ' + (mk.verdict || ''));
      card.append(pic(c.close, c.context, t, c.views));
      const b = el('div', 'body');
      b.append(el('span', 'tag', c.tag || 'Concept ' + String.fromCharCode(65 + i)), el('h3', '', c.name), el('p', 'pitch', c.pitch), el('p', 'how', c.how));
      const pc = el('div', 'pc');
      const pr = el('div', 'p'); pr.append(el('b', '', 'Good')); const ul1 = el('ul'); (c.pros || []).forEach((x) => ul1.append(el('li', '', x))); pr.append(ul1);
      const co = el('div', 'c'); co.append(el('b', '', 'Watch out')); const ul2 = el('ul'); (c.cons || []).forEach((x) => ul2.append(el('li', '', x))); co.append(ul2);
      pc.append(pr, co); b.append(pc);
      const v = el('div', 'verdict');
      for (const [k, label] of [['pick', 'Pick'], ['maybe', 'Maybe'], ['drop', 'Drop']]) {
        const btn = el('button', '', label); btn.type = 'button'; btn.dataset.v = k; btn.setAttribute('aria-pressed', String(mk.verdict === k));
        btn.onclick = () => { setConcept(c.id, { verdict: (st.concepts[c.id]?.verdict === k) ? null : k }); render(); };
        v.append(btn);
      }
      const ta = el('textarea'); ta.id = 'n-' + c.id; ta.placeholder = 'What to keep, change or combine'; ta.value = mk.note || '';
      ta.oninput = () => { st.concepts[c.id] = Object.assign({}, st.concepts[c.id], { note: ta.value }); setConcept(c.id, { note: ta.value }); };
      b.append(v, ta); card.append(b); cards.append(card);
    });
    m.append(cards);
    if (t.extra && t.extra.boss) {
      const x = el('div', 'extra'); const im = el('img'); im.src = t.extra.boss; im.alt = ''; im.onclick = () => zoom(im.src);
      const tx = el('div'); tx.append(el('div', 'lbl', 'Bosses'), el('p', '', 'The Dreadnought with concept B on: its big boss bar stays as it is. The question below decides what bosses do.'));
      x.append(im, tx); m.append(x);
    }
    for (const xt of t.extras || []) {
      const x = el('div', 'extra'); const im = el('img'); im.src = xt.img; im.alt = xt.title || ''; im.onclick = () => zoom(im.src);
      const tx = el('div'); tx.append(el('div', 'lbl', xt.title || ''), el('p', '', xt.text || ''));
      x.append(im, tx); m.append(x);
    }
    for (const q of D.questions.filter((q) => q.topic === t.id)) {
      const a = st.answers[q.id] || {};
      const box = el('section', 'q'); box.append(el('h3', '', q.text));
      q.options.forEach((o, i) => {
        const lab = el('label', 'opt'); const r = el('input'); r.type = 'radio'; r.name = q.id; r.id = q.id + '-' + i; r.checked = a.choice === i;
        r.onchange = () => setAnswer(q.id, { choice: i }); lab.append(r, el('span', '', o)); box.append(lab);
      });
      const ta = el('textarea'); ta.id = 'q-' + q.id; ta.placeholder = 'Notes'; ta.value = a.note || ''; ta.oninput = () => setAnswer(q.id, { note: ta.value });
      box.append(ta); m.append(box);
    }
    tally();
  }
  if (D.subtitle) $('sub').textContent = D.subtitle;
  const elseId = D.round + '-else';
  $('elseNote').value = st.answers[elseId]?.note || '';
  $('elseNote').oninput = () => setAnswer(elseId, { note: $('elseNote').value });
  render();

  (async () => {
    status('Connecting…');
    try { db = await window.claude?.use?.('db'); } catch { db = null; }
    if (!db) { status('Kept here'); return; }
    try {
      const [cs, as] = await Promise.all([db.collection('concepts').get(), db.collection('answers').get()]);
      for (const d of cs.docs) { const v = d.data(); if (v && v.round === D.round) st.concepts[d.id] = Object.assign({}, v); }
      for (const d of as.docs) { const v = d.data(); if (v && v.round === D.round) st.answers[d.id] = Object.assign({}, v); }
      keep(); $('elseNote').value = st.answers[elseId]?.note || ''; render(); status('Saved', 'ok');
    } catch { status('Not saved', 'err'); }
  })();
}
</script>
`;
writeFileSync(out, html);
console.log(`wrote ${out}: ${data.topics.length} topics, ${data.questions.length} questions`);
