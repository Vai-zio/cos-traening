// Simulators: Vole machine, bit/number playground, subnet calculator.
{
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const H2 = v => (v & 255).toString(16).toUpperCase().padStart(2, '0');
const H4 = v => (v & 0xffff).toString(16).toUpperCase().padStart(4, '0');

// ---------- 8-bit float (book format) ----------
function fDecode(b) { const s = b >> 7, e = ((b >> 4) & 7) - 4, m = b & 15; const v = (m / 16) * Math.pow(2, e); return s ? -v : v; }
function fEncode(v) { // returns {byte, trunc}
  if (v === 0) return { byte: 0, trunc: false };
  const s = v < 0 ? 1 : 0; let a = Math.abs(v); let e = 0;
  while (a >= 1) { a /= 2; e++; } while (a < 0.5) { a *= 2; e--; }
  let over = false; if (e > 3) { e = 3; a = 15 / 16; over = true; }
  if (e < -4) { a = a * Math.pow(2, e + 4); e = -4; }
  const m = Math.floor(a * 16 + 1e-9); const trunc = over || Math.abs(m / 16 - a) > 1e-9;
  return { byte: (s << 7) | ((e + 4) << 4) | m, trunc, over };
}
window.floatCodec = { fDecode, fEncode };

// ---------- Vole ----------
const EXAMPLES = {
  'Læg to tal sammen (fig. 2.7)': '[PC] 00\n[00] 15 6C 16 6D 50 56 30 6E C0 00\n[6C] 05 07',
  'Gang 3 × 4 med en løkke (JUMP)': '[PC] 00\n; R1 = 3, R2 = tæller 4, R3 = -1, R0 = 0, R4 = resultat\n[00] 21 03 22 04 23 FF 20 00 24 00\n; 0A: hvis R2 = R0 så hop til 14\n[0A] B2 14 54 41 52 23 B0 0A\n; 14: gem R4 i celle 80 og stop\n[14] 34 80 C0 00',
  'Maskering (AND / OR / XOR)': '[PC] 00\n[00] 21 A5 22 0F 83 12 74 12 95 12 C0 00',
  'Rotation (0x65 roteret 1 til højre)': '[PC] 00\n[00] 21 65 A1 01 C0 00',
  'Floating-point addition (op 6)': '[PC] 00\n; 0x6B = 2 3/4, 0x4C = 3/4\n[00] 21 6B 22 4C 63 12 C0 00',
  'Selvmodificerende: data køres som kode': '[PC] 00\n[00] 21 C0 31 06 20 00 00 00',
};
function vole(el) {
  const st = { mem: new Uint8Array(256), R: new Uint8Array(16), PC: 0, IR: 0, phase: 'fetch', halted: false, chg: new Set(), log: [] };
  let saved = null; try { saved = JSON.parse(localStorage.getItem('cos-vole-src')); } catch (e) {}
  el.innerHTML = `
  <h1>Vole-simulator</h1>
  <p class="lead">Bogens maskine fra Appendix C: 16 registre, 256 celler, instruktioner på 2 bytes. Indtast programmet i samme syntaks som kursets Vole.jar, og kør det trin for trin for at se fetch → decode → execute.</p>
  <div class="vole">
    <div>
      <label class="small" for="vex">Eksempel</label>
      <div class="row"><select id="vex">${Object.keys(EXAMPLES).map(k => `<option>${esc(k)}</option>`).join('')}</select><button id="vexl">Indsæt</button></div>
      <p class="small mute">Syntaks: <code>[PC] 00</code> sætter PC, <code>[R7] 23</code> sætter register 7, <code>[30] 40 56 C0 00</code> skriver bytes fra adresse 30. Tekst efter <code>;</code> er kommentar.</p>
      <textarea id="vsrc" rows="9" spellcheck="false"></textarea>
      <div class="row"><button class="pri" id="vload">Indlæs i maskinen</button><button id="vclear">Ryd hukommelse</button></div>
      <div class="phase"><span data-p="fetch">1 Fetch</span><span data-p="decode">2 Decode</span><span data-p="execute">3 Execute</span></div>
      <div class="row"><button id="vphase">Næste fase</button><button class="pri" id="vstep">Hel instruktion</button><button id="vrun">Kør til HALT</button><button id="vreset">Nulstil PC/registre</button></div>
      <div class="special"><span>PC <b id="vpc">00</b></span><span>IR <b id="vir">0000</b></span></div>
      <p id="vdesc" class="small"></p>
      <h3>Registre</h3>
      <div class="regs" id="vregs"></div>
      <h3>Log</h3>
      <div class="log" id="vlog"></div>
    </div>
    <div>
      <h3 style="margin-top:0">Hovedhukommelse (klik en celle for at ændre den)</h3>
      <div class="scroll"><div class="mem" id="vmem" style="min-width:560px"></div></div>
      <details class="co tip" style="margin-top:16px"><summary>Instruktionssættet</summary>
      <div class="scroll"><table class="md"><tr><th>Op</th><th>Operand</th><th>Betydning</th></tr>
      ${[['1', 'RXY', 'LOAD R ← celle XY'], ['2', 'RXY', 'LOAD R ← værdien XY'], ['3', 'RXY', 'STORE R → celle XY'], ['4', '0RS', 'MOVE R → S'], ['5', 'RST', "R ← S + T (2's compl.)"], ['6', 'RST', 'R ← S + T (float)'], ['7', 'RST', 'R ← S OR T'], ['8', 'RST', 'R ← S AND T'], ['9', 'RST', 'R ← S XOR T'], ['A', 'R0X', 'Rotér R X bit til højre'], ['B', 'RXY', 'Hop til XY hvis R = R0'], ['C', '000', 'HALT']].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</table></div></details>
    </div>
  </div>`;
  const $ = id => el.querySelector('#' + id);
  $('vsrc').value = saved || EXAMPLES['Læg to tal sammen (fig. 2.7)'];
  const log = m => { st.log.unshift(m); st.log = st.log.slice(0, 80); };
  function parse(src) {
    const toks = src.replace(/;[^\n]*/g, ' ').split(/\s+/).filter(Boolean); let addr = null, target = null;
    for (const t of toks) {
      const m = t.match(/^\[(\w+)\]$/i);
      if (m) { const k = m[1].toUpperCase(); if (k === 'PC') target = 'PC'; else if (/^R[0-9A-F]$/.test(k)) target = 'R' + k[1]; else { target = 'M'; addr = parseInt(k, 16) & 255; } continue; }
      const v = parseInt(t, 16); if (isNaN(v)) throw new Error('Kan ikke læse "' + t + '"');
      if (target === 'PC') { st.PC = v & 255; target = null; }
      else if (target && target[0] === 'R') { st.R[parseInt(target[1], 16)] = v & 255; target = null; }
      else if (target === 'M') { st.mem[addr] = v & 255; addr = (addr + 1) & 255; }
      else throw new Error('Værdi uden [adresse] foran: ' + t);
    }
  }
  function fetch() { st.IR = (st.mem[st.PC] << 8) | st.mem[(st.PC + 1) & 255]; log(`FETCH: IR ← [${H2(st.PC)}][${H2(st.PC + 1)}] = ${H4(st.IR)}, PC ← ${H2(st.PC + 2)}`); st.PC = (st.PC + 2) & 255; st.chg.add('IR').add('PC'); }
  function decode() { log(`DECODE: ${H4(st.IR)} = ${window.voleText ? window.voleText(st.IR) : ''}`); }
  function execute() {
    const ins = st.IR, op = ins >> 12, r = (ins >> 8) & 15, s = (ins >> 4) & 15, t = ins & 15, xy = ins & 255; const R = st.R;
    const setR = (i, v) => { R[i] = v & 255; st.chg.add('R' + i); };
    switch (op) {
      case 1: setR(r, st.mem[xy]); break;
      case 2: setR(r, xy); break;
      case 3: st.mem[xy] = R[r]; st.chg.add('M' + xy); break;
      case 4: setR(t, R[s]); break;
      case 5: setR(r, R[s] + R[t]); break;
      case 6: { const e = fEncode(fDecode(R[s]) + fDecode(R[t])); setR(r, e.byte); if (e.trunc) log('  (floating-point: trunkeringsfejl/overflow i resultatet)'); break; }
      case 7: setR(r, R[s] | R[t]); break;
      case 8: setR(r, R[s] & R[t]); break;
      case 9: setR(r, R[s] ^ R[t]); break;
      case 10: { const x = t % 8; setR(r, (R[r] >> x) | (R[r] << (8 - x))); break; }
      case 11: if (R[r] === R[0]) { st.PC = xy; st.chg.add('PC'); log(`  R${r.toString(16).toUpperCase()} = R0 → hop: PC ← ${H2(xy)}`); } else log(`  R${r.toString(16).toUpperCase()} ≠ R0 → intet hop`); break;
      case 12: st.halted = true; log('HALT'); break;
      default: st.halted = true; log(`Ukendt op-code ${op.toString(16).toUpperCase()} – maskinen stopper`);
    }
    if (op !== 12 && op <= 12 && op >= 1) log(`EXECUTE: ${window.voleText(ins)}`);
  }
  function phaseStep() {
    if (st.halted) return;
    if (st.phase === 'fetch') { st.chg.clear(); fetch(); st.phase = 'decode'; }
    else if (st.phase === 'decode') { decode(); st.phase = 'execute'; }
    else { execute(); st.phase = 'fetch'; }
  }
  function fullStep() { if (st.halted) return; if (st.phase === 'fetch') st.chg.clear(); do phaseStep(); while (st.phase !== 'fetch' && !st.halted); }
  function draw() {
    $('vpc').textContent = H2(st.PC); $('vir').textContent = H4(st.IR);
    $('vpc').parentElement.className = st.chg.has('PC') ? 'acc' : ''; $('vir').parentElement.className = st.chg.has('IR') ? 'acc' : '';
    el.querySelectorAll('.phase span').forEach(s => s.classList.toggle('on', s.dataset.p === st.phase && !st.halted));
    $('vdesc').textContent = st.halted ? 'Maskinen er stoppet (HALT). Tryk "Nulstil" for at starte forfra.' : `Næste fase: ${st.phase}. ${st.phase !== 'fetch' ? 'IR betyder: ' + window.voleText(st.IR) : 'Næste instruktion hentes fra adresse ' + H2(st.PC) + '.'}`;
    $('vregs').innerHTML = [...st.R].map((v, i) => `<div class="${st.chg.has('R' + i) ? 'chg' : ''}"><b>R${i.toString(16).toUpperCase()}</b>${H2(v)}</div>`).join('');
    let h = '<div class="h"></div>' + [...Array(16)].map((_, i) => `<div class="h">${i.toString(16).toUpperCase()}</div>`).join('');
    for (let row = 0; row < 16; row++) {
      h += `<div class="h">${row.toString(16).toUpperCase()}0</div>`;
      for (let c = 0; c < 16; c++) { const a = row * 16 + c; h += `<div data-a="${a}" class="${st.chg.has('M' + a) ? 'chg' : ''}${a === st.PC || a === ((st.PC + 1) & 255) ? ' pc' : ''}" title="Adresse ${H2(a)}">${H2(st.mem[a])}</div>`; }
    }
    $('vmem').innerHTML = h; $('vlog').textContent = st.log.join('\n');
  }
  $('vexl').onclick = () => { $('vsrc').value = EXAMPLES[$('vex').value]; st.mem.fill(0); st.R.fill(0); st.PC = 0; $('vload').click(); };
  $('vload').onclick = () => { try { st.halted = false; st.phase = 'fetch'; st.chg.clear(); parse($('vsrc').value); try { localStorage.setItem('cos-vole-src', JSON.stringify($('vsrc').value)); } catch (e) {} log('Program indlæst.'); } catch (e) { log('Fejl: ' + e.message); } draw(); };
  $('vclear').onclick = () => { st.mem.fill(0); st.chg.clear(); log('Hukommelsen ryddet.'); draw(); };
  $('vreset').onclick = () => { st.R.fill(0); st.PC = 0; st.IR = 0; st.halted = false; st.phase = 'fetch'; st.chg.clear(); log('PC og registre nulstillet.'); draw(); };
  $('vphase').onclick = () => { phaseStep(); draw(); };
  $('vstep').onclick = () => { fullStep(); draw(); };
  $('vrun').onclick = () => { let n = 0; st.chg.clear(); while (!st.halted && n++ < 1000) fullStep(); if (n >= 1000) log('Stoppet efter 1000 instruktioner (uendelig løkke?)'); draw(); };
  $('vmem').onclick = e => { const a = e.target.dataset.a; if (a === undefined) return; const cell = e.target; const inp = document.createElement('input'); inp.value = H2(st.mem[a]); inp.style.cssText = 'width:100%;min-height:0;padding:0;font:inherit;text-align:center'; cell.textContent = ''; cell.appendChild(inp); inp.focus(); inp.select(); const done = () => { const v = parseInt(inp.value, 16); if (!isNaN(v)) st.mem[a] = v & 255; draw(); }; inp.onblur = done; inp.onkeydown = k => { if (k.key === 'Enter') inp.blur(); }; };
  $('vload').click();
}

// ---------- Bits playground ----------
function bits(el) {
  let n = 8, v = 0x6B;
  el.innerHTML = `<h1>Tal &amp; bits</h1>
  <p class="lead">Klik på bits for at se hvad det samme mønster betyder i hvert format – eller skriv et tal og se hvordan det kodes. Formatet afgør betydningen, ikke bitsene.</p>
  <div class="row"><label>Antal bits <select id="bn"><option>4</option><option selected>8</option><option>16</option></select></label>
  <label>Decimal → 2's complement <input id="bdec" inputmode="numeric" placeholder="fx -42" style="width:9em"></label>
  <label>Værdi → 8-bit float <input id="bflt" placeholder="fx 2.75 eller -3/8" style="width:11em"></label></div>
  <div class="bitrow" id="brow"></div>
  <div class="kv" id="bkv"></div>
  <div id="bfloat"></div>`;
  const $ = id => el.querySelector('#' + id);
  const draw = () => {
    const s = v.toString(2).padStart(n, '0');
    $('brow').innerHTML = s.split('').map((c, i) => `${i && i % 4 === 0 ? '<span class="gap"></span>' : ''}<button data-i="${n - 1 - i}" class="${c === '1' ? 'one' : ''}">${c}<small>${i === 0 ? (n === 8 ? '±' : '2^' + (n - 1)) : '2^' + (n - 1 - i)}</small></button>`).join('');
    const tc = s[0] === '1' ? v - (1 << n) : v; const bias = 1 << (n - 1);
    const mag = s[0] === '1' ? ((1 << n) - v) : v;
    $('bkv').innerHTML = `
      <span>Hex</span><b>0x${v.toString(16).toUpperCase().padStart(n / 4, '0')}</b>
      <span>Usigneret binær</span><b>${v}</b>
      <span>2's complement</span><b>${tc}${s[0] === '1' ? ` <span class="small mute">(fortegnsbit 1: −${bias} + ${v - bias} · eller kopiér-og-inverter giver ${mag})</span>` : ''}</b>
      <span>Excess-${bias}</span><b>${v - bias} <span class="small mute">(${v} − ${bias})</span></b>
      ${n === 8 ? `<span>ASCII</span><b>${v >= 32 && v < 127 ? "'" + esc(String.fromCharCode(v)) + "'" : '(ikke et synligt tegn)'}</b>` : ''}`;
    if (n === 8) {
      const e = ((v >> 4) & 7) - 4, m = s.slice(4); const val = fDecode(v);
      $('bfloat').innerHTML = `<div class="card" style="margin-top:16px"><h3>Som 8-bit floating-point</h3>
        <p><span class="tag">fortegn ${s[0]}</span><span class="tag">eksponent ${s.slice(1, 4)} = ${e >= 0 ? '+' : ''}${e} (excess-4)</span><span class="tag">mantisse .${m}</span></p>
        <p>.${m} → flyt kommaet ${Math.abs(e)} ${e >= 0 ? 'til højre' : 'til venstre'} → værdi <b>${window.bitsUtil.frac(Math.round(val * 128), 128)}</b> = ${val}${m[0] === '0' && v !== 0 ? ' <span class="acc">ikke normaliseret (mantissen starter med 0)</span>' : ''}</p></div>`;
    } else $('bfloat').innerHTML = '';
  };
  $('brow').onclick = e => { const b = e.target.closest('button'); if (!b) return; v ^= 1 << +b.dataset.i; draw(); };
  $('bn').onchange = () => { n = +$('bn').value; v &= (1 << n) - 1; draw(); };
  $('bdec').oninput = () => { const x = parseInt($('bdec').value, 10); if (isNaN(x)) return; const lo = -(1 << (n - 1)), hi = (1 << (n - 1)) - 1; if (x < lo || x > hi) { $('bkv').insertAdjacentHTML('afterbegin', `<span class="acc">Uden for intervallet ${lo}…${hi}</span><span></span>`); return; } v = x < 0 ? (1 << n) + x : x; draw(); };
  $('bflt').oninput = () => { const t = $('bflt').value.trim().replace(',', '.'); let x; const m = t.match(/^(-?)(?:(\d+)\s+)?(\d+)\/(\d+)$/); if (m) x = (m[1] ? -1 : 1) * ((+m[2] || 0) + (+m[3]) / (+m[4])); else x = parseFloat(t); if (isNaN(x)) return; if (n !== 8) { n = 8; $('bn').value = '8'; } const r = fEncode(x); v = r.byte; draw(); if (r.trunc) $('bfloat').insertAdjacentHTML('beforeend', `<p class="fb no">${r.over ? 'Overflow: værdien er for stor til formatet.' : 'Trunkeringsfejl: mantissen har kun 4 bits, så værdien gemmes som ' + window.bitsUtil.frac(Math.round(fDecode(v) * 128), 128) + '.'}</p>`); };
  draw();
}

// ---------- Subnet calculator ----------
function subnet(el) {
  el.innerHTML = `<h1>Subnet-beregner</h1>
  <p class="lead">Skriv en adresse i CIDR-notation. Du får de 7 attributter fra forelæsningen, og hvordan man regner dem i hånden (husk: ingen lommeregner til eksamen).</p>
  <div class="row"><input id="sip" value="192.168.1.0/27" style="width:16em" aria-label="CIDR-adresse"><button class="pri" id="sgo">Beregn</button></div>
  <div id="sout"></div>`;
  const $ = id => el.querySelector('#' + id);
  const go = () => {
    const m = $('sip').value.trim().match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d+)$/);
    if (!m || m.slice(1, 5).some(x => +x > 255) || +m[5] > 32) { $('sout').innerHTML = '<p class="fb no">Skriv fx 10.0.0.240/26</p>'; return; }
    const ip = m.slice(1, 5).reduce((a, x) => a * 256 + +x, 0), n = +m[5], size = Math.pow(2, 32 - n);
    const net = Math.floor(ip / size) * size, bc = net + size - 1, dot = v => [3, 2, 1, 0].map(i => Math.floor(v / Math.pow(256, i)) % 256).join('.');
    const mask = Math.pow(2, 32) - size; const bin = v => [3, 2, 1, 0].map(i => (Math.floor(v / Math.pow(256, i)) % 256).toString(2).padStart(8, '0')).join('.');
    const oct = Math.min(3, Math.floor(n / 8)); const bs = n % 8 === 0 && n < 32 ? 256 : Math.pow(2, 8 - (n % 8));
    const rows = [['Netværks-ID', dot(net)], ['Broadcast IP', dot(bc)], ['Første host', size > 2 ? dot(net + 1) : '–'], ['Sidste host', size > 2 ? dot(bc - 1) : '–'], ['Næste netværk', dot(bc + 1 >= Math.pow(2, 32) ? 0 : bc + 1)], ['Antal IP-adresser', size.toLocaleString('da-DK') + ` (2^${32 - n})`], ['Brugbare hosts', Math.max(0, size - 2).toLocaleString('da-DK') + ` (2^${32 - n} − 2)`], ['Subnetmaske', dot(mask)]];
    $('sout').innerHTML = `<div class="grid" style="margin-top:16px"><div class="card"><div class="kv">${rows.map(r => `<span>${r[0]}</span><b>${r[1]}</b>`).join('')}</div></div>
      <div class="card"><h3>Sådan regner du</h3><ol>
      <li>/${n} → ${n} netværksbits, <b>${32 - n} host-bits</b>.</li>
      <li>Maske i binær: <code>${bin(mask)}</code> → ${dot(mask)}.</li>
      <li>Blokstørrelse i byte ${oct + 1}: <b>${n % 8 === 0 ? 256 : bs}</b>. Netværkene starter ved multipla af den.</li>
      <li>Adressens byte ${oct + 1} er ${m[oct + 1]} → største multiplum ≤ den er ${Math.floor(+m[oct + 1] / bs) * bs} → netværks-ID ${dot(net)}.</li>
      <li>Broadcast = næste netværk − 1. Hosts = 2^${32 - n} − 2 (netværk og broadcast kan ikke bruges).</li></ol></div></div>`;
  };
  $('sgo').onclick = go; $('sip').onkeydown = e => { if (e.key === 'Enter') go(); }; go();
}
window.SIMS = { vole, bits, subnet };
}
