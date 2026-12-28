// COS trainer app: routing, notes, quiz engine, spaced repetition, mock exam.
{
const EXAM = new Date(2027, 0, 6, 9, 0); // Wed 6 Jan 2027
const CH = { 0: 'Kap. 0 Intro', 1: 'Kap. 1 Data', 2: 'Kap. 2 CPU & Vole', 3: 'Kap. 3 OS', 4: 'Kap. 4 Netværk', 5: 'Kap. 5 Algoritmer', py: 'Python', g: 'Begreber' };
const CHS = [0, 1, 2, 3, 4, 5, 'py'];
const NOTES = [
  { k: 'k0', file: 'COS Kapitel 0 - Introduction.md', title: 'Kap. 0 – Introduction', ch: 0 },
  { k: 'k1', file: 'COS Kapitel 1 - Data Storage.md', title: 'Kap. 1 – Data Storage', ch: 1 },
  { k: 'k2', file: 'COS Kapitel 2 - Data Manipulation.md', title: 'Kap. 2 – Data Manipulation (Vole)', ch: 2 },
  { k: 'k3', file: 'COS Kapitel 3 - Operating Systems.md', title: 'Kap. 3 – Operating Systems', ch: 3 },
  { k: 'k4', file: 'COS Kapitel 4 - Networking and the Internet.md', title: 'Kap. 4 – Networking & Internet', ch: 4 },
  { k: 'k5', file: 'COS Kapitel 5 - Algorithms.md', title: 'Kap. 5 – Algorithms', ch: 5 },
  { k: 'py', file: 'COS Python til eksamen.md', title: 'Python til eksamen', ch: 'py' },
];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const view = document.getElementById('view');
const DAY = 864e5;
const pick = a => a[Math.floor(Math.random() * a.length)];
const BANK = window.QB.filter(q => !q.x);
const GENS = window.GENS.filter(g => !g.x);

// ---------- storage ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
let P = store.get('cos-progress-v1', {}); // id -> {box, due, n, c}
const INTERVALS = [0, 1, 2, 4, 7, 14]; // days per Leitner box
function record(key, frac) {
  const p = P[key] || { box: 0, due: 0, n: 0, c: 0 };
  p.n++; p.c += frac; p.last = Date.now();
  if (frac >= 0.999) { p.box = Math.min(5, p.box + 1); } else if (frac >= 0.5) { p.box = Math.max(1, p.box); } else { p.box = 0; }
  p.due = Date.now() + INTERVALS[p.box] * DAY - 3600e3;
  P[key] = p; store.set('cos-progress-v1', P);
}
const keyOf = q => q.gen ? 'gen-' + q.gen : q.id;
function mastery(ch) {
  const items = BANK.filter(q => q.ch === ch).map(q => q.id).concat(GENS.filter(g => g.ch === ch).map(g => 'gen-' + g.k));
  if (!items.length) return { pct: 0, seen: 0, total: 0 };
  let sum = 0, seen = 0; for (const k of items) { const p = P[k]; if (p) { seen++; sum += p.box / 5; } }
  return { pct: Math.round(100 * sum / items.length), seen, total: items.length };
}

// ---------- scoring (like the exam: partial credit, wrong picks cost) ----------
function score(q, a) {
  if (a == null && q.type === 'order') a = q.start;
  if (a == null) return 0;
  if (q.type === 'single') return a === q.ok[0] ? 1 : 0;
  if (q.type === 'fill') return normAns(a) === normAns(q.answer) ? 1 : 0;
  if (q.type === 'multi') { let s = 0; for (const i of a) s += q.ok.includes(i) ? 1 : -1; return Math.max(0, s / q.ok.length); }
  if (q.type === 'match') { let s = 0; q.pairs.forEach((p, i) => { if (a[i] === p[1]) s++; }); return s / q.pairs.length; }
  if (q.type === 'order') { let s = 0; a.forEach((it, i) => { if (it === q.items[i]) s++; }); return s / q.items.length; }
  return 0;
}
// typed answers: ignore spaces, case, 0x/0b prefixes, thousand dots and decimal comma vs point
const normAns = v => String(v == null ? '' : v).toLowerCase().replace(/\s+/g, '').replace(/^0[xb](?=[0-9a-f])/, '').replace(/(\d)\.(?=\d{3}(\D|$))/g, '$1').replace(',', '.').replace(/^\+/, '').replace(/−/g, '-').replace(/^['"]|['"]$/g, '');
const FILLABLE = q => q.opts[q.ok[0]].length <= 24 && !/^(vole_decode|vole_type|tc_overflow|gloss_|demorgan|sortpass|subnet_attr|float_missing|tc_range)/.test(q.gen || 'x');
const diffOf = q => q.diff || (ptsOf(q) >= 5 ? 'svær' : ptsOf(q) === 4 ? 'middel' : 'let');
// points like the itslearning test: easy single 3, code/multi 4, match 5, order 2
const ptsOf = q => q.pts || (q.type === 'match' ? 5 : q.type === 'order' ? 2 : q.type === 'multi' ? 4 : q.code ? 4 : 3);
// prepare a question instance (shuffle options once, keep mapping)
function inst(q) {
  q = { ...q };
  if (q.type === 'single' || q.type === 'multi') {
    if (!q.gen && !/^(0|1) og/.test(q.opts[0]) && !q.keepOrder) { const idx = shuffle(q.opts.map((_, i) => i)); q.opts = idx.map(i => q.opts[i]); q.ok = q.ok.map(o => idx.indexOf(o)); }
  }
  if (q.type === 'match') q.rights = shuffle(q.pairs.map(p => p[1]));
  if (q.type === 'order') q.start = (() => { let s; do s = shuffle(q.items); while (s.join() === q.items.join() && q.items.length > 1); return s; })();
  return q;
}

// ---------- question rendering ----------
function qHTML(q, ans, reveal) {
  let h = `<p class="qtext">${esc(q.q)}</p>${q.code ? `<pre><code>${esc(q.code)}</code></pre>` : ''}`;
  if (q.type === 'single' || q.type === 'multi') {
    h += `<p class="small mute">${q.type === 'multi' ? 'Vælg alle rigtige (forkerte valg giver minuspoint)' : 'Vælg ét svar'}</p><div class="opts">`;
    q.opts.forEach((o, i) => {
      const on = q.type === 'multi' ? (ans || []).includes(i) : ans === i;
      const cls = reveal ? (q.ok.includes(i) ? ' right' : on ? ' wrong' : '') : '';
      h += `<label class="opt${on ? ' sel' : ''}${cls}"><input type="${q.type === 'multi' ? 'checkbox' : 'radio'}" name="o" value="${i}" ${on ? 'checked' : ''} ${reveal ? 'disabled' : ''}>${o.includes('\n') ? `<pre><code>${esc(o)}</code></pre>` : `<span>${esc(o)}</span>`}</label>`;
    });
    h += '</div>';
  } else if (q.type === 'fill') {
    h += `<p class="small mute">Skriv svaret (mellemrum og store/små bogstaver er ligegyldige)</p><input type="text" id="fillin" autocomplete="off" spellcheck="false" value="${esc(ans || '')}" ${reveal ? 'disabled' : ''} style="width:100%;max-width:420px;font:600 18px var(--mono);padding:8px" aria-label="Dit svar">`;
    if (reveal) h += `<p class="small">Rigtigt svar: <b>${esc(q.answer)}</b></p>`;
  } else if (q.type === 'match') {
    h += '<p class="small mute">Vælg det rigtige match for hver linje</p>';
    q.pairs.forEach((p, i) => {
      const cur = ans ? ans[i] : '';
      const mark = reveal ? (cur === p[1] ? ' ✓' : ` ✗ rigtigt: ${esc(p[1])}`) : '';
      h += `<div class="matchrow">${p[0].includes('\n') ? `<pre><code>${esc(p[0])}</code></pre>` : `<span>${esc(p[0])}</span>`}<span><select data-i="${i}" ${reveal ? 'disabled' : ''} aria-label="Match for ${esc(p[0])}"><option value="">– vælg –</option>${q.rights.map(r => `<option ${cur === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select><span class="small">${mark}</span></span></div>`;
    });
  } else if (q.type === 'order') {
    const list = ans || q.start;
    h += '<p class="small mute">Brug pilene til at sætte rækkefølgen</p><ol class="ordl">';
    list.forEach((it, i) => { const ok = reveal ? (q.items[i] === it ? ' ✓' : ' ✗') : ''; h += `<li><span>${esc(it)}${ok}</span>${reveal ? '' : `<button data-up="${i}" aria-label="Flyt op">↑</button><button data-dn="${i}" aria-label="Flyt ned">↓</button>`}</li>`; });
    h += '</ol>';
    if (reveal) h += `<p class="small">Rigtig rækkefølge: ${q.items.map(esc).join(' → ')}</p>`;
  }
  return h;
}
function readAns(box, q, prev) {
  if (q.type === 'single') { const c = box.querySelector('input[name=o]:checked'); return c ? +c.value : null; }
  if (q.type === 'multi') return [...box.querySelectorAll('input[name=o]:checked')].map(c => +c.value);
  if (q.type === 'fill') return box.querySelector('#fillin').value;
  if (q.type === 'match') return [...box.querySelectorAll('select[data-i]')].map(s => s.value || null);
  if (q.type === 'order') return prev || q.start.slice();
}
function bindQ(box, q, getAns, setAns, onChange) {
  const fi = box.querySelector('#fillin'); if (fi) { fi.focus(); fi.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const b = view.querySelector('#ck,#nx'); if (b) b.click(); } }; }
  box.oninput = () => { setAns(readAns(box, q, getAns())); onChange && onChange(); box.querySelectorAll('.opt').forEach(l => l.classList.toggle('sel', l.querySelector('input').checked)); };
  box.onclick = e => {
    const u = e.target.dataset.up, d = e.target.dataset.dn; if (u === undefined && d === undefined) return;
    const a = (getAns() || q.start).slice(); const i = +(u ?? d), j = u !== undefined ? i - 1 : i + 1; if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]]; setAns(a); onChange && onChange(true);
  };
}
const answered = (q, a) => a != null && (q.type === 'fill' ? String(a).trim() !== '' : q.type === 'multi' ? a.length > 0 : q.type === 'match' ? a.some(Boolean) : true);
function fbHTML(q, f) {
  const cls = f >= .999 ? 'ok' : 'no';
  const head = f >= .999 ? 'Rigtigt!' : f > 0 ? `Delvist rigtigt (${Math.round(f * 100)} %)` : 'Ikke rigtigt';
  const ex = q.ex ? (q.exCode ? `<pre>${esc(q.ex)}</pre>` : `<p>${esc(q.ex)}</p>`) : '';
  const note = noteFor(q);
  return `<div class="fb ${cls}"><b>${head}</b>${ex}<p class="small mute">${q.ref ? 'Kilde: ' + esc(q.ref) + '. ' : ''}${note ? `<a href="#note-${note}">Læs noten</a>` : ''}</p></div>`;
}
const noteFor = q => (NOTES.find(n => n.ch === q.ch) || {}).k;

// ---------- practice session (immediate feedback) ----------
function session(title, items, opts = {}) {
  // items: array of question objects or {gen:k}
  let i = 0, done = 0, total = 0, sum = 0, requeued = new Set();
  const queue = items.slice();
  const next = () => {
    if (i >= queue.length) return finish();
    const raw = queue[i]; let q = inst(raw.genKey ? window.genQuestion(raw.genKey, raw.arg) : raw);
    if (raw.fill && q.type === 'single' && FILLABLE(q)) q = { ...q, type: 'fill', answer: q.opts[q.ok[0]] };
    let a = null, checked = false;
    const draw = () => {
      view.innerHTML = `<div class="qwrap"><div class="qhead"><span>${esc(title)} · ${i + 1} / ${queue.length}</span><span>${esc(CH[q.ch] || '')} · ${esc(q.t || '')} · ${diffOf(q)} · ${ptsOf(q)} p</span></div>
        <div id="qb">${qHTML(q, a, checked)}</div><div id="fb">${checked ? fbHTML(q, score(q, a)) : ''}</div>
        <div class="row">${checked ? '<button class="pri" id="nx">Næste →</button>' : '<button class="pri" id="ck">Tjek svar</button><button id="sk">Spring over</button>'}<a href="#home" class="small">Afslut</a>
        <span class="small mute">${total ? `Score: ${Math.round(100 * sum / total)} %` : ''}</span></div></div>`;
      const box = view.querySelector('#qb');
      if (!checked) bindQ(box, q, () => a, v => { a = v; }, re => { if (re) draw(); });
      const ck = view.querySelector('#ck'); if (ck) ck.onclick = () => { if (!answered(q, a) && q.type !== 'order') { ck.textContent = 'Vælg et svar først'; return; } checked = true; const f = score(q, a); total++; sum += f; record(keyOf(q), f); if (f < .999 && !requeued.has(keyOf(q)) && !opts.noRequeue) { requeued.add(keyOf(q)); queue.splice(Math.min(queue.length, i + 4), 0, raw); } draw(); };
      const sk = view.querySelector('#sk'); if (sk) sk.onclick = () => { i++; next(); };
      const nx = view.querySelector('#nx'); if (nx) { nx.onclick = () => { i++; next(); }; nx.focus(); }
    };
    draw();
  };
  const finish = () => {
    view.innerHTML = `<h1>Færdig: ${esc(title)}</h1><p class="score">${total ? Math.round(100 * sum / total) : 0} %</p><p class="lead">${total} svar. Spørgsmål du havde forkert kom igen et par spørgsmål senere – og planlægges igen i morgen (spaced repetition).</p>
      <div class="row"><a href="#home"><button class="pri">Til overblikket</button></a>${opts.again ? '<button id="ag">En runde til</button>' : ''}</div>`;
    const ag = view.querySelector('#ag'); if (ag) ag.onclick = opts.again;
  };
  next();
}

// keyboard: 1–9 pick an option, Enter = check / next
addEventListener('keydown', e => {
  if (e.target.matches('input[type=text],input:not([type]),textarea,select') || e.ctrlKey || e.metaKey || e.altKey) return;
  const opts = view.querySelectorAll('.opt input:not(:disabled)');
  if (/^[1-9]$/.test(e.key) && opts[+e.key - 1]) { const o = opts[+e.key - 1]; o.type === 'radio' ? (o.checked = true) : (o.checked = !o.checked); o.dispatchEvent(new Event('input', { bubbles: true })); e.preventDefault(); }
  else if (e.key === 'Enter' && !e.target.matches('button,a')) { const b = view.querySelector('#ck,#nx,#rv'); if (b) { b.click(); e.preventDefault(); } }
});

// ---------- spaced repetition: today's set ----------
function todaysItems(n = 20) {
  const now = Date.now();
  const all = BANK.map(q => ({ key: q.id, item: q, ch: q.ch })).concat(GENS.map(g => ({ key: 'gen-' + g.k, item: { genKey: g.k }, ch: g.ch })));
  const due = shuffle(all.filter(x => P[x.key] && P[x.key].due <= now)).sort((a, b) => P[a.key].box - P[b.key].box);
  const fresh = all.filter(x => !P[x.key]);
  // interleave fresh items across chapters
  const byCh = {}; for (const x of shuffle(fresh)) (byCh[x.ch] = byCh[x.ch] || []).push(x);
  const inter = []; let more = true; while (more) { more = false; for (const c of [...CHS, 'g']) { const a = byCh[c]; if (a && a.length) { inter.push(a.shift()); more = true; } } }
  const pick = due.slice(0, Math.ceil(n * .7)); for (const x of inter) { if (pick.length >= n) break; pick.push(x); }
  for (const x of due.slice(pick.length)) { if (pick.length >= n) break; if (!pick.includes(x)) pick.push(x); }
  return { items: shuffle(pick).map(x => x.item), dueCount: due.length, freshCount: fresh.length };
}

// ---------- mock exam ----------
const MIX = { 0: 1, 1: 6, 2: 5, 3: 4, 4: 6, 5: 3, py: 5 };
const FMT = { vole_multi: 2, py_never: 'py', code_match: 'py', subnet_match: 4, fetch_order: 2, py_bitwise: 'py', tc_range: 1, order_values: 1 };
function buildExam(cfg) {
  const chs = cfg.chs, n = cfg.n; const qs = [];
  const tot = chs.reduce((s, c) => s + MIX[c], 0);
  for (const c of chs) {
    const want = Math.max(1, Math.round(MIX[c] / tot * 34));
    const pool = shuffle(BANK.filter(q => q.ch === c)); const gens = GENS.filter(g => g.ch === c);
    const nGen = gens.length ? Math.round(want * .3) : 0;
    for (const q of pool.slice(0, want - nGen)) qs.push(q);
    for (let k = 0; k < nGen; k++) qs.push(window.genQuestion(pick(gens).k));
  }
  // like the real test: always some multi-select, matching and ordering questions
  const fk = shuffle(Object.keys(FMT).filter(k => chs.includes(FMT[k]))).slice(0, Math.round(n / 5));
  const ex = fk.map(k => window.genQuestion(k)).concat(shuffle(qs)).slice(0, n - 1);
  ex.push(window.genQuestion(Math.random() < .5 ? 'gloss_term' : 'gloss_def', pick(chs.filter(c => typeof c === 'number' && c >= 1).concat([1]))));
  return shuffle(ex).map(inst);
}
const fmtP = v => (Math.round(v * 100) / 100).toString().replace('.', ',');
function examView() {
  let ex = store.get('cos-exam-cur', null);
  if (ex && !ex.cfg) ex.cfg = { mins: 90, n: ex.qs.length, chs: CHS, bonus: 0, practice: false };
  if (!ex) {
    const hist = store.get('cos-exam-hist', []);
    const cfg = store.get('cos-exam-cfg', { mins: 90, n: 30, chs: CHS, bonus: 0, practice: false });
    const sel = new Set(cfg.chs);
    view.innerHTML = `<h1>Eksamenssimulering</h1><p class="lead">Standard er som den rigtige eksamen: 30 spørgsmål, 90 minutter, ingen feedback undervejs. Point som på itslearning: 2–5 point pr. spørgsmål. Flere rigtige svar giver delpoint, og forkerte valg trækker fra.</p>
      <div class="card" style="margin-bottom:16px"><h3>Indstillinger</h3>
      <div class="row"><label>Tid <select id="cm"><option value="90">90 min (standard)</option><option value="120">120 min (ekstra tid)</option><option value="45">45 min (som PA)</option><option value="0">Ubegrænset</option></select></label>
      <label>Antal spørgsmål <select id="cn"><option>30</option><option>20</option><option>10</option></select></label>
      <label>PA1+PA2-bonus <input id="cb" type="number" min="0" max="10" step="0.5" value="${cfg.bonus}" style="width:80px"></label></div>
      <p class="small mute" style="margin:12px 0 4px">Kapitler</p><div class="pills" id="cc">${CHS.map(c => `<span class="pill ${sel.has(c) ? 'on' : ''}" data-c="${c}" role="checkbox" aria-checked="${sel.has(c)}" tabindex="0">${esc(CH[c])}</span>`).join('')}</div>
      <label style="display:block;margin-top:12px"><input type="checkbox" id="cp" ${cfg.practice ? 'checked' : ''} style="min-height:auto"> Øvelsestilstand: tjek svaret efter hvert spørgsmål (ikke som til eksamen)</label></div>
      <div class="plane"><h3>Brug det som til eksamen</h3><ul><li>Hav dine noter, Håndbogen, Vole-simulatoren og Thonny klar. De er tilladte hjælpemidler. Ingen lommeregner.</li><li>Tag de nemme først, markér de svære og kom tilbage.</li><li>Ved "vælg alle rigtige": vælg kun de muligheder du er sikker på.</li></ul></div>
      <button class="pri" id="st">Start eksamen</button>
      ${hist.length ? `<h2>Tidligere forsøg</h2><div class="bars">${hist.slice(-8).reverse().map(h => `<div class="bar"><span>${new Date(h.t).toLocaleDateString('da-DK')} ${new Date(h.t).toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit' })}${h.n && h.n !== 30 ? ` · ${h.n} spm.` : ''}</span><span class="tr"><i class="y" style="width:${h.pct}%"></i></span><span>${h.pct} %</span></div>`).join('')}</div>` : ''}`;
    view.querySelector('#cm').value = String(cfg.mins); view.querySelector('#cn').value = String(cfg.n);
    view.querySelector('#cc').onclick = e => { const p = e.target.closest('.pill'); if (!p) return; const c = p.dataset.c === 'py' ? 'py' : +p.dataset.c; sel.has(c) ? sel.delete(c) : sel.add(c); p.classList.toggle('on', sel.has(c)); p.setAttribute('aria-checked', sel.has(c)); };
    view.querySelector('#cc').onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.target.click(); } };
    view.querySelector('#st').onclick = () => {
      if (!sel.size) return;
      const c = { mins: +view.querySelector('#cm').value, n: +view.querySelector('#cn').value, chs: CHS.filter(x => sel.has(x)), bonus: Math.min(10, Math.max(0, +view.querySelector('#cb').value || 0)), practice: view.querySelector('#cp').checked };
      store.set('cos-exam-cfg', c);
      store.set('cos-exam-cur', { cfg: c, qs: buildExam(c), ans: {}, flag: {}, chk: {}, cur: 0, start: Date.now(), paused: 0, pauseAt: null }); examView();
    };
    return;
  }
  const N = ex.qs.length, cfg = ex.cfg; ex.chk = ex.chk || {}; ex.paused = ex.paused || 0;
  const save = () => store.set('cos-exam-cur', ex);
  const leftMs = () => cfg.mins ? Math.max(0, ex.start + cfg.mins * 60e3 + ex.paused + (ex.pauseAt ? Date.now() - ex.pauseAt : 0) - Date.now()) : null;
  const draw = () => {
    if (ex.pauseAt) {
      view.innerHTML = `<div class="hero"><div><h1>Pause</h1><p class="lead">Tiden står stille, og spørgsmålene er skjult.</p><button class="pri" id="rs">Fortsæt eksamen</button></div></div>`;
      view.querySelector('#rs').onclick = () => { ex.paused += Date.now() - ex.pauseAt; ex.pauseAt = null; save(); draw(); };
      return;
    }
    const q = ex.qs[ex.cur]; const locked = !!ex.chk[ex.cur];
    view.innerHTML = `<div class="row" style="justify-content:space-between"><h2 style="margin:0">Spørgsmål ${ex.cur + 1} af ${N} <span class="small mute">· ${ptsOf(q)} point</span></h2><span class="row"><span class="timer" id="tm">${cfg.mins ? '' : '∞'}</span>${cfg.mins ? '<button id="pz" title="Pause">Pause</button>' : ''}</span></div>
      <div class="qnav">${ex.qs.map((x, i) => `<button class="${answered(x, ex.ans[i]) ? 'ans' : ''}${i === ex.cur ? ' cur' : ''}${ex.flag[i] ? ' flag' : ''}" data-go="${i}">${i + 1}${ex.flag[i] ? '⚑' : ''}</button>`).join('')}</div>
      <p class="small mute">Besvaret ${ex.qs.filter((x, i) => answered(x, ex.ans[i])).length} · mangler ${ex.qs.filter((x, i) => !answered(x, ex.ans[i])).length} · markeret ${Object.values(ex.flag).filter(Boolean).length}</p>
      <div class="qwrap"><div id="qb">${qHTML(q, ex.ans[ex.cur], locked)}</div>${locked ? fbHTML(q, score(q, ex.ans[ex.cur])) : ''}
      <div class="row"><button id="pv" ${ex.cur ? '' : 'disabled'}>← Forrige</button>${cfg.practice && !locked ? '<button class="pri" id="ck">Tjek svar</button>' : ''}<button class="${cfg.practice && !locked ? '' : 'pri'}" id="nx">${ex.cur < N - 1 ? 'Næste →' : 'Til aflevering'}</button><button id="fl">${ex.flag[ex.cur] ? 'Fjern markering' : 'Markér ⚑'}</button><button id="sub">Aflever</button><button id="ab" class="small">Slet og start forfra</button></div></div>`;
    const box = view.querySelector('#qb');
    if (!locked) bindQ(box, q, () => ex.ans[ex.cur], v => { ex.ans[ex.cur] = v; save(); }, re => { if (re) draw(); else view.querySelectorAll('.qnav button')[ex.cur].classList.toggle('ans', answered(q, ex.ans[ex.cur])); });
    view.querySelector('.qnav').onclick = e => { const g = e.target.closest('button'); if (g) { ex.cur = +g.dataset.go; save(); draw(); } };
    view.querySelector('#pv').onclick = () => { ex.cur--; save(); draw(); };
    view.querySelector('#nx').onclick = () => { if (ex.cur < N - 1) { ex.cur++; save(); draw(); } else confirmSubmit(); };
    const ck = view.querySelector('#ck'); if (ck) ck.onclick = () => { if (!answered(q, ex.ans[ex.cur]) && q.type !== 'order') { ck.textContent = 'Vælg et svar først'; return; } ex.chk[ex.cur] = true; save(); draw(); };
    view.querySelector('#fl').onclick = () => { ex.flag[ex.cur] = !ex.flag[ex.cur]; save(); draw(); };
    view.querySelector('#sub').onclick = confirmSubmit;
    view.querySelector('#ab').onclick = () => { const b = view.querySelector('#ab'); if (b.dataset.sure) { clearInterval(timer); store.set('cos-exam-cur', null); examView(); } else { b.dataset.sure = 1; b.textContent = 'Klik igen for at slette forsøget'; } };
    const pz = view.querySelector('#pz'); if (pz) pz.onclick = () => { ex.pauseAt = Date.now(); save(); draw(); };
    tick();
  };
  const confirmSubmit = () => {
    const open = ex.qs.filter((q, i) => !answered(q, ex.ans[i])).length;
    const box = document.createElement('div'); box.className = 'fb no';
    box.innerHTML = `<b>Aflever nu?</b> ${open ? `Du mangler at svare på ${open} spørgsmål.` : 'Alle spørgsmål er besvaret.'} <div class="row" style="margin-top:8px"><button class="pri" id="yes">Ja, aflever</button><button id="no">Fortsæt</button></div>`;
    view.querySelector('.qwrap').appendChild(box); box.querySelector('#yes').onclick = submit; box.querySelector('#no').onclick = () => box.remove(); box.scrollIntoView({ block: 'nearest' });
  };
  let timer;
  const tick = () => { clearInterval(timer); if (!cfg.mins) return; const t = () => { const el = document.getElementById('tm'); if (!el || location.hash !== '#eksamen') return clearInterval(timer); const left = leftMs(); el.textContent = `${Math.floor(left / 60e3)}:${String(Math.floor(left / 1e3) % 60).padStart(2, '0')}`; el.classList.toggle('low', left < 5 * 60e3); if (!left) { clearInterval(timer); submit(); } }; t(); timer = setInterval(t, 1000); };
  const submit = () => {
    clearInterval(timer);
    const res = ex.qs.map((q, i) => ({ q, a: ex.ans[i], f: score(q, ex.ans[i]) }));
    const tot = res.reduce((s, r) => s + r.f * ptsOf(r.q), 0), max = res.reduce((s, r) => s + ptsOf(r.q), 0); const pct = Math.round(100 * tot / max);
    const used = Math.round((Date.now() - ex.start - ex.paused) / 60e3);
    res.forEach(r => { if (answered(r.q, r.a)) record(keyOf(r.q), r.f); });
    const hist = store.get('cos-exam-hist', []); hist.push({ t: Date.now(), pct, n: N, mins: used }); store.set('cos-exam-hist', hist);
    store.set('cos-exam-cur', null);
    const per = {}; res.forEach(r => { const c = r.q.ch; per[c] = per[c] || { s: 0, n: 0 }; per[c].s += r.f * ptsOf(r.q); per[c].n += ptsOf(r.q); });
    view.innerHTML = `<h1>Resultat</h1><div class="hero"><div><p class="score">${pct} %</p><p class="lead">${fmtP(tot)} af ${max} point${cfg.bonus ? ` · med PA-bonus: ${fmtP(tot + cfg.bonus)} point` : ''} · ${used} min brugt</p></div>
      <div class="bars">${[...CHS, 'g'].filter(c => per[c]).map(c => `<div class="bar"><span>${esc(CH[c])}</span><span class="tr"><i class="${per[c].s / per[c].n < .6 ? 'y' : ''}" style="width:${Math.round(100 * per[c].s / per[c].n)}%"></i></span><span>${Math.round(100 * per[c].s / per[c].n)} %</span></div>`).join('')}</div></div>
      <p class="small mute">Gule søjler = under 60 %: start der i morgen. Forkerte spørgsmål er lagt i din repetitionskø.</p>
      <h2>Gennemgang</h2>${res.map((r, i) => `<div class="card" style="margin:12px 0"><p class="small mute">${i + 1}. ${esc(CH[r.q.ch])} · ${esc(r.q.t || '')} · ${fmtP(r.f * ptsOf(r.q))} af ${ptsOf(r.q)} point</p>${qHTML(r.q, r.a, true)}${fbHTML(r.q, r.f)}</div>`).join('')}
      <a href="#home"><button class="pri">Til overblikket</button></a>`;
    window.scrollTo(0, 0);
  };
  draw();
}

// ---------- notes ----------
const noteCache = {};
async function loadNote(n) {
  if (noteCache[n.k]) return noteCache[n.k];
  const r = await fetch('notes/' + n.k + '.md'); if (!r.ok) throw new Error('Kunne ikke hente noten');
  return (noteCache[n.k] = await r.text());
}
function mdToHTML(src) {
  src = src.replace(/^---\n[\s\S]*?\n---\n/, '');
  // wikilinks
  src = src.replace(/\[\[([^\]|#]+)(#[^\]|]+)?(\|[^\]]+)?\]\]/g, (m, file, sec, alias) => {
    const n = NOTES.find(x => x.file === file.trim() + '.md'); const label = alias ? alias.slice(1) : file.replace(/^COS /, '');
    return n ? `[${label}](#note-${n.k})` : `*${label}*`;
  });
  // callouts: group blockquote lines
  const lines = src.split('\n'); const out = []; let i = 0;
  while (i < lines.length) {
    const m = lines[i].match(/^>\s*\[!(\w+)\](-?)\s*(.*)$/);
    if (m) {
      const body = []; i++; while (i < lines.length && /^>/.test(lines[i])) { body.push(lines[i].replace(/^>\s?/, '')); i++; }
      const type = m[1].toLowerCase(), fold = m[2] === '-', title = m[3] || type;
      const inner = window.marked.parse(body.join('\n'));
      out.push(fold ? `<details class="co ${type}"><summary>${window.marked.parseInline(title)}</summary>${inner}</details>` : `<div class="co ${type}"><div class="ct">${window.marked.parseInline(title)}</div>${inner}</div>`, '');
      continue;
    }
    out.push(lines[i]); i++;
  }
  return window.marked.parse(out.join('\n'));
}
function slug(t) { return 'h-' + t.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9æøå]+/g, '-').replace(/^-|-$/g, ''); }
async function noteView(k) {
  const n = NOTES.find(x => x.k === k) || NOTES[1];
  view.innerHTML = `<p class="wait">Henter noten…</p>`;
  let md; try { md = await loadNote(n); } catch (e) { view.innerHTML = `<p class="fb no">${esc(e.message)}</p>`; return; }
  const html = mdToHTML(md);
  view.innerHTML = `<div class="notes"><nav class="toc" id="toc"><a href="#noter">← Alle noter</a>${NOTES.map(x => `<a href="#note-${x.k}" class="${x.k === n.k ? 'on' : ''}">${esc(x.title)}</a>`).join('')}<div id="toch" style="margin-top:12px"></div></nav>
    <article class="md">${html}<div class="row" style="margin-top:24px"><button class="pri" id="pr">Øv ${esc(n.title.split('–')[0].trim())} nu</button></div></article></div>`;
  const hs = [...view.querySelectorAll('article h2')]; hs.forEach(h => h.id = slug(h.textContent));
  view.querySelector('#toch').innerHTML = hs.map(h => `<a href="#note-${n.k}" data-h="${h.id}" class="small">${esc(h.textContent)}</a>`).join('');
  view.querySelector('#toch').onclick = e => { const a = e.target.closest('a'); if (a) { e.preventDefault(); document.getElementById(a.dataset.h).scrollIntoView(); } };
  view.querySelector('#pr').onclick = () => practiceStart([n.ch], true);
  const hl = sessionStorage.getItem('cos-hl'); if (hl) { sessionStorage.removeItem('cos-hl'); highlight(view.querySelector('article'), hl); }
}
function highlight(root, term) {
  const re = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'); let first = null;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
  for (const t of nodes) { if (!re.test(t.data)) continue; re.lastIndex = 0; const span = document.createElement('span'); span.innerHTML = esc(t.data).replace(new RegExp(esc(term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), m => `<mark>${m}</mark>`); t.replaceWith(span); first = first || span; const d = span.closest('details'); if (d) d.open = true; }
  if (first) first.scrollIntoView({ block: 'center' });
}
async function notesIndex() {
  view.innerHTML = `<h1>Noter</h1><p class="lead">Detaljerede noter pr. kapitel, skrevet efter lektionsplanerne og slides. Søg efter et begreb for at finde det hurtigt – som du skal kunne til eksamen. (Noterne findes også som Obsidian-filer, så du har dem offline til eksamen.)</p>
    <input class="search" id="q" placeholder="Søg fx DMA, bind, excess, deadlock…" aria-label="Søg i noterne"><div class="hits" id="hits"></div>
    <div class="grid">${NOTES.map(n => { const m = mastery(n.ch); return `<a class="card" href="#note-${n.k}" style="text-decoration:none"><h3>${esc(n.title)}</h3><p class="small mute">Mestring: ${m.pct} %</p></a>`; }).join('')}</div>`;
  const all = await Promise.all(NOTES.map(n => loadNote(n).then(t => ({ n, t })).catch(() => ({ n, t: '' }))));
  const q = view.querySelector('#q'); q.focus();
  q.oninput = () => {
    const term = q.value.trim(); const hits = view.querySelector('#hits'); if (term.length < 2) { hits.innerHTML = ''; return; }
    const res = []; for (const { n, t } of all) { const L = t.split('\n'); let sec = ''; L.forEach(l => { if (/^##\s/.test(l)) sec = l.replace(/^#+\s*/, ''); if (l.toLowerCase().includes(term.toLowerCase())) res.push({ n, sec, l: l.replace(/[>#*`|]/g, ' ').trim() }); }); }
    hits.innerHTML = res.slice(0, 30).map((r, i) => `<a href="#note-${r.n.k}" data-i="${i}"><b>${esc(r.n.title)}</b> <span class="small mute">${esc(r.sec)}</span><br><span class="small">${esc(r.l.slice(0, 160))}</span></a>`).join('') || '<p class="mute">Ingen træf.</p>';
    hits.onclick = () => sessionStorage.setItem('cos-hl', term);
  };
}

// ---------- practice setup ----------
function practiceStart(chs, mixGen, n = 15, extra = false, diff = '') {
  let items = shuffle((extra ? window.QB : BANK).filter(q => chs.includes(q.ch) && (!diff || diffOf(q) === diff)));
  // weak/unseen first
  items.sort((a, b) => ((P[a.id] || { box: -1 }).box) - ((P[b.id] || { box: -1 }).box));
  items = items.slice(0, n);
  if (diff && diff !== 'let') mixGen = false;
  const gch = diff && diff !== 'let' ? [] : chs.filter(c => typeof c === 'number' && c >= 1); for (let k = 0; k < Math.round(n / 6) && gch.length; k++) items.push({ genKey: Math.random() < .5 ? 'gloss_term' : 'gloss_def', arg: gch[Math.floor(Math.random() * gch.length)] });
  if (mixGen) { const gs = GENS.filter(g => chs.includes(g.ch)); for (let k = 0; k < Math.round(n / 3) && gs.length; k++) items.push({ genKey: gs[Math.floor(Math.random() * gs.length)].k }); }
  session('Øv ' + chs.map(c => CH[c]).join(', '), shuffle(items), { again: () => practiceStart(chs, mixGen, n, extra, diff) });
}
function practiceView() {
  const sel = new Set(store.get('cos-sel', [1, 2]));
  const draw = () => {
    view.innerHTML = `<h1>Øv emner</h1><p class="lead">Vælg kapitler. Du får spørgsmål med det samme svar og forklaring – de svageste og usete først. Bland kapitler (interleaving): det føles sværere, men giver bedre hukommelse.</p>
      <div class="pills" id="pl">${CHS.map(c => `<span class="pill ${sel.has(c) ? 'on' : ''}" data-c="${c}" role="checkbox" aria-checked="${sel.has(c)}" tabindex="0">${esc(CH[c])} <span class="small">${mastery(c).pct} %</span></span>`).join('')}</div>
      <div class="row" style="margin:16px 0"><label><input type="checkbox" id="mg" checked style="min-height:auto"> Bland regneøvelser ind</label>
      <label><input type="checkbox" id="xp" style="min-height:auto"> Medtag ikke-pensum (1.3, billeder/lyd, 1.9–1.10)</label>
      <label>Sværhed <select id="df"><option value="">Alle</option><option value="let">Let</option><option value="middel">Middel</option><option value="svær">Svær</option></select></label>
      <label>Antal <select id="nq"><option>10</option><option selected>15</option><option>25</option><option value="999">Alle</option></select></label>
      <button class="pri" id="go">Start</button></div>
      <h2>Emner i spørgsmålsbanken</h2><div class="grid">${CHS.map(c => { const ts = {}; BANK.filter(q => q.ch === c).forEach(q => ts[q.t] = (ts[q.t] || 0) + 1); return `<div class="card"><h3>${esc(CH[c])}</h3><p class="small">${Object.entries(ts).map(([t, k]) => `<a href="#oev" data-t="${esc(t)}" data-ch="${c}">${esc(t)}</a> (${k})`).join(' · ')}</p></div>`; }).join('')}</div>`;
    view.querySelector('#pl').onclick = e => { const p = e.target.closest('.pill'); if (!p) return; const c = p.dataset.c === 'py' ? 'py' : +p.dataset.c; sel.has(c) ? sel.delete(c) : sel.add(c); store.set('cos-sel', [...sel]); draw(); };
    view.querySelector('#pl').onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.target.click(); } };
    view.querySelector('#go').onclick = () => { if (!sel.size) return; practiceStart([...sel], view.querySelector('#mg').checked, +view.querySelector('#nq').value, view.querySelector('#xp').checked, view.querySelector('#df').value); };
    view.querySelectorAll('[data-t]').forEach(a => a.onclick = e => { e.preventDefault(); const c = a.dataset.ch === 'py' ? 'py' : +a.dataset.ch; session('Emne: ' + a.dataset.t, shuffle(BANK.filter(q => q.ch === c && q.t === a.dataset.t))); });
  };
  draw();
}
function genView() {
  view.innerHTML = `<h1>Regneøvelser</h1><p class="lead">Uendelig mange nye opgaver af de typer der kommer til eksamen. Øv dem i hånden (ingen lommeregner til eksamen) – forklaringen viser metoden.</p>
    <div class="row" style="margin-bottom:16px"><button class="pri" id="mix">Blandet: 15 tilfældige</button><label><input type="checkbox" id="fm" ${store.get('cos-fill', false) ? 'checked' : ''} style="min-height:auto"> Skriv selv svaret (ingen svarmuligheder – sværere, men bedre træning)</label></div>
    <div class="grid">${CHS.filter(c => GENS.some(g => g.ch === c)).map(c => `<div class="card"><h3>${esc(CH[c])}</h3><div class="row">${GENS.filter(g => g.ch === c).map(g => { const p = P['gen-' + g.k]; return `<button data-g="${g.k}" style="text-align:left">${esc(g.label)}${p ? ` <span class="small mute">${'●'.repeat(p.box)}${'○'.repeat(5 - p.box)}</span>` : ''}</button>`; }).join('')}</div></div>`).join('')}</div>
    <details class="co" style="margin-top:20px"><summary>Ikke pensum (kun til baggrund)</summary><div class="row">${window.GENS.filter(g => g.x).map(g => `<button data-g="${g.k}">${esc(g.label)}</button>`).join('')}</div></details>`;
  view.onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; view.onclick = null; const k = b.dataset.g; const lbl = window.GENS.find(g => g.k === k).label; const fill = store.get('cos-fill', false); session(lbl, Array.from({ length: 10 }, () => ({ genKey: k, fill })), { noRequeue: true, again: () => { location.hash = '#regn'; } }); };
  view.querySelector('#mix').onclick = e => { e.stopPropagation(); view.onclick = null; const fill = store.get('cos-fill', false); session('Blandede regneøvelser', Array.from({ length: 15 }, () => ({ genKey: GENS[Math.floor(Math.random() * GENS.length)].k, fill })), { noRequeue: true }); };
  view.querySelector('#fm').onclick = e => { e.stopPropagation(); store.set('cos-fill', e.target.checked); };
}


// ---------- lectures: what each lecture covered (from the lecture plans) ----------
const LECT = [
  { n: 1, title: 'Intro, kap. 0 og bits', secs: '0.1–0.4, 1.1', note: 'k0', topics: [[0, '*'], [1, 'Boolske operationer'], [1, 'Flip-flops'], [1, 'Hexadecimal']], gens: ['logic', 'demorgan'] },
  { n: 2, title: 'Repræsentation af data', secs: '1.1, 1.2, 1.4 (tekst og tal), 1.5–1.7 grundigt', note: 'k1', topics: [[1, 'Binære tal'], [1, "2's complement"], [1, 'Excess-notation'], [1, 'Floating-point'], [1, 'Overflow'], [1, 'Tekst'], [1, 'Hukommelse'], [1, 'Adder']], gens: ['tc_encode', 'tc_decode', 'tc_overflow', 'tc_range', 'excess', 'float_decode', 'float_encode', 'float_missing', 'base_conv', 'ascii', 'mem', 'order_values'] },
  { n: 3, title: 'Opsamling kap. 1 + intro til Python', secs: '1.1–1.7 (ikke 1.3), 1.8; 1.9–1.10 er ikke pensum', note: 'py', topics: [['py', '*'], [1, 'Python-fejl'], [1, 'Fortolkning']], gens: ['py_while', 'py_for', 'py_if', 'py_ops', 'py_str', 'py_nested', 'py_func', 'py_never', 'py_bitwise', 'code_match'] },
  { n: 4, title: 'CPU, maskinsprog og Vole', secs: '2.1–2.4 + App. C (bitvise operationer i detaljer)', note: 'k2', topics: [[2, 'Arkitektur'], [2, 'Maskinsprog'], [2, 'Maskincyklus'], [2, 'Vole'], [2, 'Logiske operationer'], [2, 'Rotation og shift']], gens: ['vole_decode', 'vole_type', 'vole_encode', 'vole_trace', 'vole_multi', 'jump', 'mask', 'rotate', 'fetch_order'] },
  { n: 5, title: 'Perifere enheder og andre arkitekturer (PA1)', secs: '2.5–2.7', note: 'k2', topics: [[2, 'I/O'], [2, 'Andre arkitekturer']], gens: [] },
  { n: 6, title: 'Operativsystemer', secs: '3.1 (skim), 3.2, 3.3 grundigt, 3.4, 3.5 (skim); boot i detaljer', note: 'k3', topics: [[3, '*']], gens: [] },
  { n: 7, title: 'Netværk og internettet', secs: '4.1–4.2 + NAT, DHCP, DNS, subnetting', note: 'k4', topics: [[4, 'Netværkstyper'], [4, 'Netværksudstyr'], [4, 'Protokoller'], [4, 'Kommunikation'], [4, 'Internettet'], [4, 'IP-adresser'], [4, 'NAT og DHCP'], [4, 'Subnetting'], [4, 'Distribuerede systemer']], gens: ['subnet_hosts', 'subnet_mask', 'subnet_attr', 'subnet_match'] },
  { n: 8, title: 'WWW, internetprotokoller, TCP/UDP i Python', secs: '4.3 (HTML/XML), 4.4, 4.5 grundigt + sockets', note: 'k4', topics: [[4, 'WWW'], [4, 'HTTP'], [4, 'TCP/IP'], [4, 'Sockets'], [4, 'Applikationer'], [4, 'Sikkerhed']], gens: [] },
  { n: 9, title: 'Algoritmer: definition, repræsentation, problemløsning', secs: '5.1–5.3', note: 'k5', topics: [[5, 'Algoritmer'], [5, 'Repræsentation'], [5, 'Problemløsning'], [5, 'Euklid'], ['py', 'Algoritme ↔ kode']], gens: ['code_match'] },
  { n: 10, title: 'Iterative og rekursive algoritmer + miniprojekt', secs: '5.4, 5.5, overblik over 5.6; bubble/merge sort, lineær/binær søgning', note: 'k5', topics: [[5, 'Løkker'], [5, 'Rekursion'], [5, 'Sortering'], [5, 'Søgning'], [5, 'Effektivitet'], [5, 'Pre/postconditions'], [5, 'Verifikation']], gens: ['binsearch', 'sortpass'] },
  { n: 11, title: 'Miniprojekt (intet nyt stof)', secs: '–', topics: [], gens: [] },
  { n: 12, title: 'Opsamling og PA2 (eksamensformat)', secs: 'alt ovenfor', topics: [], gens: [], all: true },
];
const inLect = (L, q) => L.topics.some(([c, t]) => q.ch === c && (t === '*' || q.t === t));
function lectView() {
  view.innerHTML = `<h1>Lektioner</h1><p class="lead">Pensum følger lektionsplanerne (L1–L12). Hver lektion viser afsnit i bogen, hvor meget du kan, og en knap der øver netop den lektion. Ikke pensum: 1.3, billeder og lyd i 1.4, 1.9–1.10 og kapitel 6–12.</p>
    ${LECT.map(L => { const qs = L.all ? BANK : BANK.filter(q => inLect(L, q)); const seen = qs.filter(q => P[q.id]); const pct = qs.length ? Math.round(100 * qs.reduce((s, q) => s + (P[q.id] ? P[q.id].box / 5 : 0), 0) / qs.length) : 0;
      const tps = [...new Set(qs.map(q => q.t))];
      return `<div class="lect"><h3>Lektion ${L.n}: ${esc(L.title)}</h3><p class="small">Bog: ${esc(L.secs)}${L.note ? ` · <a href="#note-${L.note}">Noter</a>` : ''}</p>
      ${qs.length ? `<p class="small mute">${qs.length} spørgsmål${L.gens.length ? ` + ${L.gens.length} typer regneøvelser` : ''} · set ${seen.length} · beherskelse ${pct} %${L.all ? '' : ' · emner: ' + tps.map(esc).join(', ')}</p><button data-l="${L.n}">${L.all ? 'Tag en eksamenssimulering' : 'Øv lektion ' + L.n}</button>` : ''}</div>`; }).join('')}`;
  view.onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; const L = LECT.find(x => x.n === +b.dataset.l); if (L.all) { location.hash = '#eksamen'; return; }
    view.onclick = null; let items = shuffle(BANK.filter(q => inLect(L, q))); items.sort((a, b) => ((P[a.id] || { box: -1 }).box) - ((P[b.id] || { box: -1 }).box)); items = items.slice(0, 15);
    for (let k = 0; k < 5 && L.gens.length; k++) items.push({ genKey: pick(L.gens) });
    session('Lektion ' + L.n + ': ' + L.title, shuffle(items), { again: () => { location.hash = '#lektioner'; } }); };
}


// ---------- handbook: every question with its answer, for lookup (also offline/printed at the exam) ----------
function ansText(q) {
  if (q.type === 'single' || q.type === 'multi') return q.ok.map(i => q.opts[i]);
  if (q.type === 'match') return q.pairs.map(p => (p[0].includes('\n') ? p[0].split('\n')[0] + ' …' : p[0]) + ' → ' + p[1]);
  if (q.type === 'order') return [q.items.join(' → ')];
  return [];
}
function handbookView() {
  const chs = store.get('cos-hb-ch', '');
  view.innerHTML = `<h1>Håndbog</h1><p class="lead">Alle ${BANK.length} spørgsmål med rigtige svar og forklaring. Brug søgefeltet (eller Ctrl+F) til at slå op. Til eksamen må du bruge egne noter offline: tryk "Print / gem som PDF" og gem den på din computer.</p>
    <div class="row" style="margin-bottom:12px"><input id="hs" type="search" placeholder="Søg, fx bind, DMA, ROM, excess …" style="flex:1;min-width:200px" aria-label="Søg i håndbogen">
    <select id="hc" aria-label="Kapitel"><option value="">Alle kapitler</option>${CHS.map(c => `<option value="${c}" ${String(c) === chs ? 'selected' : ''}>${esc(CH[c])}</option>`).join('')}</select>
    <button id="hp">Print / gem som PDF</button></div><p class="small mute" id="hn"></p><div id="hl"></div>`;
  const items = BANK.slice().sort((a, b) => String(a.ch).localeCompare(String(b.ch)) || a.t.localeCompare(b.t));
  const html = items.map(q => `<div class="hbq" data-ch="${q.ch}" data-s="${esc((q.q + ' ' + (q.code || '') + ' ' + ansText(q).join(' ') + ' ' + (q.ex || '') + ' ' + q.t).toLowerCase())}"><p class="small mute">${esc(CH[q.ch])} · ${esc(q.t)}${q.ref ? ' · ' + esc(q.ref) : ''}</p><p><b>${esc(q.q)}</b></p>${q.code ? `<pre><code>${esc(q.code)}</code></pre>` : ''}<ul>${ansText(q).map(a => `<li>${a.includes('\n') ? `<pre><code>${esc(a)}</code></pre>` : esc(a)}</li>`).join('')}</ul>${q.ex ? `<p class="small">${esc(q.ex)}</p>` : ''}</div>`).join('');
  view.querySelector('#hl').innerHTML = html;
  const filter = () => { const t = view.querySelector('#hs').value.trim().toLowerCase(); const c = view.querySelector('#hc').value; store.set('cos-hb-ch', c); let n = 0;
    view.querySelectorAll('.hbq').forEach(d => { const on = (!c || d.dataset.ch === c) && (!t || t.split(/\s+/).every(w => d.dataset.s.includes(w))); d.hidden = !on; if (on) n++; });
    view.querySelector('#hn').textContent = `${n} spørgsmål vist`; };
  view.querySelector('#hs').oninput = filter; view.querySelector('#hc').onchange = filter; view.querySelector('#hp').onclick = () => window.print(); filter();
}

// ---------- key terms (flashcards) ----------
function termsView() {
  const sel = store.get('cos-gsel', [1, 2, 3, 4, 5]);
  const stat = c => { const L = window.GLOSS.filter(g => g.ch === c); const known = L.filter(g => (P['g:' + g.t] || {}).box >= 2).length; return `${known}/${L.length}`; };
  view.innerHTML = `<h1>Begreber</h1><p class="lead">Lektionsplanerne siger at betydningen af begreberne med fed skrift skal kendes. Prøv at forklare begrebet med dine egne ord <b>før</b> du vender kortet – og vær ærlig når du bedømmer dig selv.</p>
    <div class="pills" id="gp">${[0, 1, 2, 3, 4, 5].map(c => `<span class="pill ${sel.includes(c) ? 'on' : ''}" data-c="${c}" tabindex="0" role="checkbox" aria-checked="${sel.includes(c)}">${esc(CH[c])} <span class="small">${stat(c)}</span></span>`).join('')}</div>
    <div class="row" style="margin:16px 0"><button class="pri" id="fc">Flashcards (20)</button><button id="mq">Quiz: definition → begreb</button><button id="md">Quiz: begreb → definition</button><button id="ls">Vis liste</button></div><div id="gl"></div>`;
  const chosen = () => window.GLOSS.filter(g => sel.includes(g.ch));
  view.querySelector('#gp').onclick = e => { const p = e.target.closest('.pill'); if (!p) return; const c = +p.dataset.c; const i = sel.indexOf(c); i >= 0 ? sel.splice(i, 1) : sel.push(c); store.set('cos-gsel', sel); termsView(); };
  view.querySelector('#fc').onclick = () => flash(chosen());
  view.querySelector('#mq').onclick = () => session('Begreber: definition → begreb', Array.from({ length: 15 }, () => ({ genKey: 'gloss_term', arg: sel[Math.floor(Math.random() * sel.length)] })), { noRequeue: true });
  view.querySelector('#md').onclick = () => session('Begreber: begreb → definition', Array.from({ length: 15 }, () => ({ genKey: 'gloss_def', arg: sel[Math.floor(Math.random() * sel.length)] })), { noRequeue: true });
  view.querySelector('#ls').onclick = () => { view.querySelector('#gl').innerHTML = `<div class="md"><table>${chosen().map(g => `<tr><td><b>${esc(g.t)}</b><br><span class="small mute">${esc(CH[g.ch])}</span></td><td>${esc(g.d)}</td></tr>`).join('')}</table></div>`; };
}
function flash(list) {
  if (!list.length) return;
  const now = Date.now(); const key = g => 'g:' + g.t;
  const deck = shuffle(list).sort((a, b) => { const pa = P[key(a)], pb = P[key(b)]; const da = pa ? (pa.due <= now ? pa.box : 9) : -1, db = pb ? (pb.due <= now ? pb.box : 9) : -1; return da - db; }).slice(0, 20);
  let i = 0, shown = false, again = [];
  const draw = () => {
    if (i >= deck.length) { if (again.length) { deck.push(...again); again = []; } else { view.innerHTML = `<h1>Færdig</h1><p class="lead">Kortene du ikke kunne, kommer igen i morgen.</p><a href="#begreber"><button class="pri">Tilbage til begreber</button></a>`; return; } }
    const g = deck[i];
    view.innerHTML = `<div class="qwrap"><div class="qhead"><span>Flashcards · ${i + 1} / ${deck.length}</span><span>${esc(CH[g.ch])}</span></div>
      <div class="card" style="min-height:220px;display:grid;place-content:center;text-align:center;padding:28px"><p class="qtext" style="font-size:28px">${esc(g.t)}</p>${shown ? `<p style="font-size:18px">${esc(g.d)}</p>` : '<p class="mute">Forklar begrebet højt, før du vender kortet.</p>'}</div>
      <div class="row" style="margin-top:12px">${shown ? '<button class="pri" data-r="1">Kunne det (1)</button><button data-r=".5">Delvist (2)</button><button data-r="0">Kunne ikke (3)</button>' : '<button class="pri" id="rv">Vend kortet (Enter)</button>'}<a href="#begreber" class="small">Afslut</a></div></div>`;
    const rv = view.querySelector('#rv'); if (rv) { rv.onclick = () => { shown = true; draw(); }; rv.focus(); }
    view.querySelectorAll('[data-r]').forEach(b => b.onclick = () => rate(+b.dataset.r));
  };
  const rate = f => { const g = deck[i]; record('g:' + g.t, f); if (f < 1) again.push(g); i++; shown = false; draw(); };
  view.onkeydown = null;
  flashKeys = e => { if (location.hash !== '#begreber' || !view.querySelector('[data-r]')) return; const m = { '1': 1, '2': .5, '3': 0 }[e.key]; if (m !== undefined) { e.stopImmediatePropagation(); rate(m); } };
  draw();
}
let flashKeys = null; addEventListener('keydown', e => flashKeys && flashKeys(e), true);

// ---------- home + learning ----------
function days() { const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(2027, 0, 6) - t) / DAY); }
function homeView() {
  const d = days(); const t = todaysItems(); const hist = store.get('cos-exam-hist', []);
  const weak = CHS.map(c => ({ c, m: mastery(c) })).sort((a, b) => a.m.pct - b.m.pct).slice(0, 2);
  view.innerHTML = `<div class="hero"><div><h1>Klar til COS-eksamen</h1>
    <p class="lead">30 multiple choice-spørgsmål på 90 minutter. Træn som du skal præstere: hent svaret frem fra hukommelsen, spred træningen ud over dagene, og bland emnerne.</p>
    <div class="row"><a href="#dagens"><button class="pri">Dagens træning · ${t.items.length} spørgsmål</button></a><a href="#eksamen"><button>Eksamenssimulering</button></a></div>
    <p class="small mute">${t.dueCount} spørgsmål skal repeteres i dag · ${t.freshCount} har du ikke set endnu.</p></div>
    <div class="count"><span>${d > 0 ? 'dage til eksamen' : d === 0 ? 'Eksamen er i dag' : 'Eksamen er overstået'}</span><b>${Math.max(0, d)}</b><span>Onsdag 6. januar 2027${hist.length ? ` · seneste simulering ${hist[hist.length - 1].pct} %` : ''}</span></div></div>
    <h2>Din mestring pr. emne</h2>
    <div class="bars">${CHS.map(c => { const m = mastery(c); return `<div class="bar"><a href="#note-${(NOTES.find(n => n.ch === c) || {}).k}">${esc(CH[c])}</a><span class="tr"><i class="${m.pct < 40 ? 'y' : ''}" style="width:${m.pct}%"></i></span><span>${m.pct} %</span></div>`; }).join('')}</div>
    <p class="small mute">Mestring stiger når du svarer rigtigt på et spørgsmål flere dage i træk. Svageste lige nu: ${weak.map(w => esc(CH[w.c])).join(' og ')}.</p>
    <h2>Værktøjer</h2>
    <div class="grid">
      <a class="card" href="#vole" style="text-decoration:none"><h3>Vole-simulator</h3><p>Kør maskinkode trin for trin og se PC og IR ændre sig i fetch, decode og execute.</p></a>
      <a class="card" href="#bits" style="text-decoration:none"><h3>Tal &amp; bits</h3><p>2's complement, excess og 8-bit floating-point – klik på bits og se betydningen.</p></a>
      <a class="card" href="#subnet" style="text-decoration:none"><h3>Subnet-beregner</h3><p>De 7 attributter for et subnet, med metoden til at regne i hånden.</p></a>
      <a class="card" href="#begreber" style="text-decoration:none"><h3>Begreber</h3><p>${window.GLOSS.length} fagbegreber som flashcards og quiz – de "fede ord" fra bogen og slides.</p></a>
      <a class="card" href="#regn" style="text-decoration:none"><h3>Regneøvelser</h3><p>${GENS.filter(g => g.ch !== 'g').length} typer opgaver der genereres på ny hver gang.</p></a>
    </div>
    <h2>Plan frem til eksamen</h2>${planHTML()}`;
}
const PLAN = [
  ['2026-12-28', 'Kap. 1: tal og bits', "2's complement, excess, floating-point. Tag en kort diagnose i Dagens træning."],
  ['2026-12-29', 'Kap. 2: CPU og Vole', 'Maskincyklus (IR før PC), instruktionstyper, masker. Kør eksemplerne i Vole-simulatoren.'],
  ['2026-12-30', 'Kap. 3: OS + Python-læsning', 'Kernekomponenter, boot, processtilstande, deadlock. Spor Python-kode i hånden.'],
  ['2026-12-31', 'Kap. 4.1–4.2: netværk', 'Netværksudstyr, IP, subnetting (7 attributter), NAT, DHCP, DNS.'],
  ['2027-01-01', 'Let dag', 'Kun Dagens træning (20 min). Hvile er en del af læringen.'],
  ['2027-01-02', 'Kap. 4.3–4.6: lag, HTTP, sockets', 'TCP/IP-lag og indkapsling, TCP vs UDP, socket-kald i rækkefølge, angreb.'],
  ['2027-01-03', 'Kap. 5: algoritmer', 'Definitionen, Polya, løkker, rekursion, søgning og sortering, effektivitet.'],
  ['2027-01-04', 'Eksamenssimulering 1', 'Fuld simulering under eksamensforhold. Gennemgå hvert forkert svar og læs noten.'],
  ['2027-01-05', 'Svage emner + simulering 2', 'Øv de gule emner. Ny simulering om eftermiddagen. Gå tidligt i seng.'],
  ['2027-01-06', 'Eksamen', 'Kort opvarmning med 10 spørgsmål. Hav noter, Vole-simulator og Thonny klar offline.'],
];
function planHTML() {
  const today = new Date(); const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return `<div class="bars">${PLAN.map(p => { const dt = new Date(p[0] + 'T12:00'); const on = p[0] === iso; return `<div class="card" style="${on ? 'border-color:var(--acc);box-shadow:inset 8px 0 0 var(--acc)' : ''}${p[0] < iso ? ';opacity:.55' : ''}"><b>${dt.toLocaleDateString('da-DK', { weekday: 'short', day: 'numeric', month: 'short' })} · ${esc(p[1])}</b>${on ? ' <span class="acc">i dag</span>' : ''}<br><span class="small">${esc(p[2])} Start hver dag med Dagens træning (15–20 min).</span></div>`; }).join('')}</div>`;
}
function learnView() {
  view.innerHTML = `<article class="md"><h1>Sådan lærer du bedst</h1>
  <p class="lead">Forskningen i læring er ret entydig om hvad der virker – og det er ikke at genlæse noterne. Siden her er bygget op om de teknikker der virker bedst.</p>
  <h2>1. Hent svaret frem (retrieval practice)</h2><p>Hver gang du <b>prøver at huske</b> noget, styrker du vejen til det i hukommelsen – også når du svarer forkert og får rettelsen bagefter. Det kaldes <i>testing-effekten</i>. Derfor er siden fuld af spørgsmål, og derfor skal du svare <b>før</b> du kigger i noten.</p>
  <h2>2. Spred det ud (spaced repetition)</h2><p>Det du øver i små portioner over flere dage, husker du meget længere end det du terper på én aften. "Dagens træning" bruger et Leitner-system: rigtige svar kommer igen efter 1, 2, 4, 7 dage; forkerte svar kommer igen samme dag og i morgen.</p>
  <h2>3. Bland emnerne (interleaving)</h2><p>Til eksamen kommer emnerne i tilfældig rækkefølge. Hvis du øver dem blandet, lærer du også at <b>genkende hvilken metode</b> et spørgsmål kræver. Det føles sværere end at øve ét emne ad gangen – og det er netop derfor det virker.</p>
  <h2>4. Forklar hvorfor (elaboration)</h2><p>Spørg dig selv "hvorfor er det sådan?" Fx: <i>hvorfor øges PC med 2 i Vole?</i> (fordi en instruktion fylder 2 celler). Forklaringerne efter hvert svar og noternes "Key insight"-bokse er til det.</p>
  <h2>5. Gennemregnede eksempler først, så selv</h2><p>Til regneopgaver (2's complement, floating-point, subnet): se metoden én gang i noten eller simulatoren, og regn derefter selv mange varianter i <a href="#regn">Regneøvelser</a>.</p>
  <h2>Det der ikke virker særlig godt</h2><p>Genlæsning, overstregning og at skrive resuméer giver en følelse af at kunne det, men lav effekt i undersøgelserne. Brug noterne til at <b>slå op</b> efter du har prøvet at svare.</p>
  <h2>Strategi til selve eksamen</h2><ul>
  <li><b>3 minutter pr. spørgsmål.</b> Tag de nemme først, spring de svære over og kom tilbage (det er tilladt).</li>
  <li><b>"Vælg alle rigtige":</b> forkerte valg trækker point. Vælg kun det du er sikker på.</li>
  <li><b>Hjælpemidler:</b> dine egne noter offline, bogen som PDF, slides, Vole-simulatoren og Thonny. <b>Ingen lommeregner</b> og intet internet. Øv dig i at bruge Vole-simulatoren og Thonny hurtigt – fx kan du køre et Python-spørgsmål i Thonny for at tjekke det.</li>
  <li>Hav noterne åbne i Obsidian og brug søgning (Ctrl+Shift+F) – noterne er skrevet så du kan finde et begreb på sekunder.</li></ul>
  <h2>Din plan</h2>${planHTML()}
  <h2>Kilder</h2><ul class="small"><li>Dunlosky m.fl. (2013), <i>Improving Students' Learning With Effective Learning Techniques</i>, Psychological Science in the Public Interest – praktisk testning og spredt øvelse har "høj nytte"; genlæsning og overstregning "lav nytte".</li>
  <li>Weinstein, Madan &amp; Sumeracki (2018), <a href="https://cognitiveresearchjournal.springeropen.com/articles/10.1186/s41235-017-0087-y">Teaching the science of learning</a>, Cognitive Research: Principles and Implications – seks strategier: spacing, interleaving, retrieval, elaboration, konkrete eksempler, dual coding.</li></ul></article>`;
}

// ---------- router ----------
function route() {
  const h = location.hash.slice(1) || 'home';
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + h || (h.startsWith('note-') && a.getAttribute('href') === '#noter')));
  view.onclick = null; flashKeys = null; window.scrollTo(0, 0);
  if (h === 'home') homeView();
  else if (h === 'dagens') { const t = todaysItems(); session('Dagens træning', t.items, { again: () => session('Dagens træning', todaysItems().items) }); }
  else if (h === 'oev') practiceView();
  else if (h === 'lektioner') lectView();
  else if (h === 'haandbog') handbookView();
  else if (h === 'regn') genView();
  else if (h === 'eksamen') examView();
  else if (h === 'noter') notesIndex();
  else if (h.startsWith('note-')) noteView(h.slice(5));
  else if (h === 'vole') window.SIMS.vole(view);
  else if (h === 'bits') window.SIMS.bits(view);
  else if (h === 'subnet') window.SIMS.subnet(view);
  else if (h === 'laer') learnView();
  else if (h === 'begreber') { flashKeys = null; termsView(); }
  else homeView();
}
addEventListener('hashchange', route);
route();
}
