// Exercise generators: each returns a fresh question in the same shape as the bank (window.QB).
// They make unlimited practice for the calculation-type exam questions.
{
const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[R(0, a.length - 1)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = R(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const bin = (v, n) => (v >>> 0).toString(2).padStart(n, '0').slice(-n);
const group = s => s.replace(/(.{4})(?=.)/g, '$1 ');
const hex2 = v => '0x' + (v & 255).toString(16).toUpperCase().padStart(2, '0');
const hex4 = v => '0x' + (v & 0xffff).toString(16).toUpperCase().padStart(4, '0');

// Build a single-choice question from a right answer and candidate distractors (deduplicated).
function mc(right, wrongs, extra) {
  const set = [String(right)];
  for (const w of wrongs) { const s = String(w); if (!set.includes(s) && set.length < 4) set.push(s); }
  let guard = 0;
  while (set.length < 4 && extra && guard++ < 50) { const s = String(extra()); if (!set.includes(s)) set.push(s); }
  const opts = shuffle(set);
  return { type: 'single', opts, ok: [opts.indexOf(String(right))] };
}

// two's complement helpers
const tcEncode = (v, n) => bin(v < 0 ? (1 << n) + v : v, n);
const tcDecode = (s) => { const n = s.length; const u = parseInt(s, 2); return s[0] === '1' ? u - (1 << n) : u; };
const flipAll = s => s.replace(/[01]/g, c => c === '0' ? '1' : '0');

// fractions for the 8-bit float format
function frac(num, den) { // num/den -> "2 3/4", "-3/8"
  const g = (a, b) => b ? g(b, a % b) : a;
  const sign = num < 0 ? '-' : ''; num = Math.abs(num);
  const whole = Math.floor(num / den), r = num % den;
  if (!r) return sign + whole;
  const d = g(r, den);
  return sign + (whole ? whole + ' ' : '') + (r / d) + '/' + (den / d);
}
// value of a float byte as a fraction over 128
function floatVal(byte) {
  const s = byte >> 7, e = ((byte >> 4) & 7) - 4, m = byte & 15;
  // value = m/16 * 2^e  -> over 128: m * 2^(e+3)
  const num = m * Math.pow(2, e + 3);
  return { num: s ? -num : num, den: 128, s, e, m };
}
const floatStr = b => { const f = floatVal(b); return frac(f.num, f.den); };

const G = {};
G.tc_encode = () => {
  const n = pick([8, 8, 16]); const v = -R(1, n === 8 ? 128 : 3000) * (Math.random() < .85 ? 1 : -1);
  const right = tcEncode(v, n);
  const mag = bin(Math.abs(v), n);
  const signMag = '1' + mag.slice(1);
  const ones = v < 0 ? flipAll(mag) : '1' + mag.slice(1);
  const q = mc(group(right), [group(signMag), group(ones), group(mag)], () => group(bin(R(0, (1 << n) - 1), n)));
  return { ...q, ch: 1, t: "2's complement", q: `Hvordan repræsenteres ${v} i ${n}-bit 2's complement?`,
    ex: v < 0 ? `|${v}| = ${group(mag)}. Kopiér bits fra højre til og med første 1, inverter resten → ${group(right)}.` : `Positivt tal: almindelig binær med 0 forrest → ${group(right)}.`, ref: '1.6 s. 70' };
};
G.tc_decode = () => {
  const n = pick([4, 8, 8]); const s = '1' + bin(R(0, (1 << (n - 1)) - 1), n - 1);
  const v = tcDecode(s); const u = parseInt(s, 2);
  const q = mc(v, [u, -(u - (1 << (n - 1))), v + 1, -(parseInt(flipAll(s), 2))], () => -R(1, 1 << (n - 1)));
  return { ...q, ch: 1, t: "2's complement", q: `Hvilken værdi har ${group(s)} i ${n}-bit 2's complement?`,
    ex: `Fortegnsbit 1 → negativ. Venstre bit vejer −${1 << (n - 1)}: −${1 << (n - 1)} + ${u - (1 << (n - 1))} = ${v}.`, ref: '1.6 s. 70' };
};
G.tc_overflow = () => {
  const n = 4; const a = R(-8, 7), b = R(-8, 7); const sum = a + b; const over = sum > 7 || sum < -8;
  const res = tcEncode(((sum % 16) + 16 + 8) % 16 - 8, n);
  const right = `${res}${over ? ' – overflow' : ' – ingen overflow'}`;
  const wrong = [`${res}${over ? ' – ingen overflow' : ' – overflow'}`, `${tcEncode(((sum + 1 + 16 + 8) % 16) - 8, 4)} – ingen overflow`, `${tcEncode(((sum - 1 + 16 + 8) % 16) - 8, 4)} – overflow`];
  const q = mc(right, wrong);
  return { ...q, ch: 1, t: 'Overflow', q: `Læg ${tcEncode(a, 4)} og ${tcEncode(b, 4)} sammen i 4-bit 2's complement. Resultat?`,
    ex: `${a} + ${b} = ${sum}. Interval −8…7 → ${over ? 'uden for → overflow (samme fortegn ind, andet fortegn ud)' : 'passer'}. Mønster: ${res}.`, ref: '1.6 s. 71' };
};
G.excess = () => {
  const n = pick([3, 4]); const bias = 1 << (n - 1); const s = bin(R(0, (1 << n) - 1), n); const v = parseInt(s, 2) - bias;
  const q = mc(v, [parseInt(s, 2), tcDecode(s), -v, v + 1], () => R(-bias, bias - 1));
  return { ...q, ch: 1, t: 'Excess-notation', q: `Hvilken værdi har ${s} i excess-${bias} notation?`, ex: `Binær værdi ${parseInt(s, 2)} − ${bias} = ${v}.`, ref: '1.6 s. 73' };
};
function randFloatByte() { // normalized (mantissa starts with 1)
  return (R(0, 1) << 7) | (R(0, 7) << 4) | (8 | R(0, 7));
}
G.float_decode = () => {
  const b = randFloatByte(); const s = bin(b, 8); const f = floatVal(b);
  const wrongExp = frac(f.m * Math.pow(2, -f.e + 3) * (f.s ? -1 : 1), 128);
  const noSign = frac(Math.abs(f.num), 128);
  const q = mc(floatStr(b), [wrongExp, f.s ? noSign : frac(-f.num, 128), floatStr(b ^ 0x10), floatStr(b ^ 0x01)], () => floatStr(randFloatByte()));
  const expBits = s.slice(1, 4);
  return { ...q, ch: 1, t: 'Floating-point', q: `Hvilken værdi repræsenterer ${s.slice(0, 1)} ${expBits} ${s.slice(4)} i bogens 8-bit floating-point (1 fortegn, 3 excess-4 eksponent, 4 mantisse)?`,
    ex: `Fortegn ${s[0]}, eksponent ${expBits} = ${f.e >= 0 ? '+' : ''}${f.e}, mantisse .${s.slice(4)} → flyt kommaet ${Math.abs(f.e)} ${f.e >= 0 ? 'til højre' : 'til venstre'} → ${floatStr(b)}.`, ref: '1.7 s. 78' };
};
G.float_encode = () => {
  const b = randFloatByte(); const s = bin(b, 8);
  const q = mc(s, [bin(b ^ 0x80, 8), bin(b ^ 0x30, 8), bin((b & 0xF0) | ((b & 15) >> 1), 8)], () => bin(randFloatByte(), 8));
  const f = floatVal(b);
  return { ...q, ch: 1, t: 'Floating-point', q: `Hvordan gemmes ${floatStr(b)} i bogens 8-bit floating-point notation?`,
    ex: `Mantisse fra første 1: ${s.slice(4)}. Kommaet flyttes ${Math.abs(f.e)} ${f.e >= 0 ? 'til højre' : 'til venstre'} → eksponent ${f.e} = ${s.slice(1, 4)} (excess-4). Fortegn ${s[0]}. → ${s}.`, ref: '1.7 s. 79' };
};
G.float_missing = () => {
  const b = randFloatByte(); const s = bin(b, 8); const i = R(1, 7);
  const shown = '_' + s.slice(1, i) + '_' + s.slice(i + 1);
  const right = `${s[0]} og ${s[i]}`;
  const opts = ['0 og 0', '0 og 1', '1 og 0', '1 og 1'];
  return { type: 'single', opts, ok: [opts.indexOf(right)], ch: 1, t: 'Floating-point',
    q: `Hvilke bits mangler på de tomme pladser for at ${shown} repræsenterer ${floatStr(b)} i floating-point notation?`,
    ex: `Fuldt mønster: ${s} (fortegn ${s[0]}, eksponent ${s.slice(1, 4)}, mantisse ${s.slice(4)}).`, ref: '1.7 s. 78' };
};
G.base_conv = () => {
  const v = R(16, 255); const kind = R(0, 2);
  if (kind === 0) { const q = mc(hex2(v), [hex2(((v & 15) << 4) | (v >> 4)), hex2(v + 1), hex2(v ^ 0x10)]); return { ...q, ch: 1, t: 'Hexadecimal', q: `Hvad er ${group(bin(v, 8))} i hexadecimal?`, ex: 'Del i grupper af 4 bits fra højre.', ref: '1.1 s. 44' }; }
  if (kind === 1) { const q = mc(v, [v + 16, v - 2, parseInt(bin(v, 8).split('').reverse().join(''), 2)]); return { ...q, ch: 1, t: 'Binære tal', q: `Hvad er ${group(bin(v, 8))}₂ i decimal?`, ex: `Læg vægtene sammen: ${bin(v, 8).split('').map((c, i) => c === '1' ? 128 >> i : 0).filter(Boolean).join(' + ')} = ${v}.`, ref: '1.5 s. 65' }; }
  const q = mc(group(bin(v, 8)), [group(bin(v ^ 1, 8)), group(bin(v ^ 0x80, 8)), group(bin(v, 8).split('').reverse().join(''))]);
  return { ...q, ch: 1, t: 'Binære tal', q: `Hvad er ${v} i binær (8 bit)?`, ex: 'Divider gentagne gange med 2 og læs resterne nedefra og op.', ref: '1.5 s. 65' };
};
G.hamming = () => {
  const a = R(0, 63); let b = a ^ (1 << R(0, 5)); if (Math.random() < .7) b ^= (1 << R(0, 5)); if (Math.random() < .5) b ^= (1 << R(0, 5));
  const d = bin(a ^ b, 6).split('').filter(c => c === '1').length;
  const q = mc(d, [d + 1, Math.max(0, d - 1), d + 2, 6 - d].filter(x => x !== d));
  return { ...q, ch: 1, t: 'Fejlkorrektion', q: `Hvad er Hamming-afstanden mellem ${bin(a, 6)} og ${bin(b, 6)}?`, ex: `XOR: ${bin(a ^ b, 6)} → antal 1-taller = ${d}.`, ref: '1.10 s. 98' };
};
G.hamming_decode = () => {
  const code = { A: '000000', B: '001111', C: '010011', D: '011100', E: '100110', F: '101001', G: '110101', H: '111010' };
  const L = pick(Object.keys(code)); const p = parseInt(code[L], 2) ^ (1 << R(0, 5)); const s = bin(p, 6);
  const opts = shuffle(Object.keys(code)).slice(0, 4); if (!opts.includes(L)) opts[R(0, 3)] = L;
  return { type: 'single', opts, ok: [opts.indexOf(L)], ch: 1, t: 'Fejlkorrektion', q: `Med bogens fejlkorrigerende kode (A=000000, B=001111, C=010011, D=011100, E=100110, F=101001, G=110101, H=111010) modtages ${s}. Hvilket tegn blev sendt?`, ex: `${s} har afstand 1 til ${L} = ${code[L]}.`, ref: '1.10 s. 99' };
};
G.parity = () => {
  const v = R(1, 127); const s = bin(v, 7); const ones = s.split('').filter(c => c === '1').length; const odd = Math.random() < .5;
  const pbit = odd ? (ones % 2 ? 0 : 1) : (ones % 2);
  return { type: 'single', opts: ['0', '1'], ok: [pbit], ch: 1, t: 'Fejlkorrektion', q: `Med ${odd ? 'ulige' : 'lige'} paritet: hvilken paritetsbit tilføjes ${s}?`, ex: `${ones} ettere → paritetsbit ${pbit} giver ${ones + pbit} (${(ones + pbit) % 2 ? 'ulige' : 'lige'}).`, ref: '1.10 s. 97' };
};
G.mem = () => {
  const n = R(8, 24); const v = Math.pow(2, n);
  const q = mc(v.toLocaleString('da-DK'), [(v / 2).toLocaleString('da-DK'), (v * 2).toLocaleString('da-DK'), (n * 8).toLocaleString('da-DK')]);
  return { ...q, ch: 1, t: 'Hukommelse', q: `Hvor mange hukommelsesceller kan adresseres med ${n}-bit adresser?`, ex: `2^${n} = ${v.toLocaleString('da-DK')}.`, ref: '1.2 s. 48' };
};
G.disk = () => {
  const rpm = pick([3000, 3600, 5400, 6000, 7200, 12000, 15000]); const ms = 60000 / rpm / 2; const f = x => (Math.round(x * 100) / 100).toLocaleString('da-DK') + ' ms';
  const q = mc(f(ms), [f(ms * 2), f(ms / 2), f(ms * 4)]);
  return { ...q, ch: 1, t: 'Masselager', q: `En disk roterer med ${rpm} rpm. Hvad er den gennemsnitlige rotationsforsinkelse (latency)?`, ex: `${rpm} rpm = ${rpm / 60} omdr./s → én omdrejning = ${f(ms * 2)} → gennemsnit = en halv omdrejning = ${f(ms)}.`, ref: '1.3 s. 51' };
};

// ---- Vole ----
const VOLE = {
  1: ['LOAD', 'R%R ← indholdet af celle %XY', 'Dataoverførsel'], 2: ['LOAD', 'R%R ← værdien %XY', 'Dataoverførsel'], 3: ['STORE', 'celle %XY ← R%R', 'Dataoverførsel'],
  4: ['MOVE', 'R%T ← R%S', 'Dataoverførsel'], 5: ['ADD', "R%R ← R%S + R%T (2's complement)", 'Aritmetik/logik'], 6: ['ADDF', 'R%R ← R%S + R%T (floating-point)', 'Aritmetik/logik'],
  7: ['OR', 'R%R ← R%S OR R%T', 'Aritmetik/logik'], 8: ['AND', 'R%R ← R%S AND R%T', 'Aritmetik/logik'], 9: ['XOR', 'R%R ← R%S XOR R%T', 'Aritmetik/logik'],
  10: ['ROTATE', 'Rotér R%R %T bit til højre', 'Aritmetik/logik'], 11: ['JUMP', 'Hop til %XY hvis R%R = R0', 'Kontrol'], 12: ['HALT', 'Stop', 'Kontrol'] };
window.voleDescribe = function (ins) {
  const op = ins >> 12, r = (ins >> 8) & 15, s = (ins >> 4) & 15, t = ins & 15, xy = ins & 255;
  const d = VOLE[op]; if (!d) return 'Ukendt op-code';
  const H = v => v.toString(16).toUpperCase();
  return d[1].replace('%XY', hex2(xy)).replace('%R', H(r)).replace('%S', H(op === 4 ? r : s)).replace('%T', H(t)).replace('R%T ← R' + H(r), 'R' + H(t) + ' ← R' + H(s))
    .replace(/R(\w) ← R(\w)$/, (m) => m);
};
function voleText(ins) { // clearer description used in questions
  const op = ins >> 12, r = (ins >> 8) & 15, s = (ins >> 4) & 15, t = ins & 15, xy = ins & 255, H = v => v.toString(16).toUpperCase();
  switch (op) {
    case 1: return `Loader R${H(r)} med indholdet af celle ${hex2(xy)}`;
    case 2: return `Loader R${H(r)} med værdien ${hex2(xy)}`;
    case 3: return `Gemmer R${H(r)} i celle ${hex2(xy)}`;
    case 4: return `Kopierer R${H(s)} til R${H(t)}`;
    case 5: return `R${H(r)} = R${H(s)} + R${H(t)} (2's complement)`;
    case 6: return `R${H(r)} = R${H(s)} + R${H(t)} (floating-point)`;
    case 7: return `R${H(r)} = R${H(s)} OR R${H(t)}`;
    case 8: return `R${H(r)} = R${H(s)} AND R${H(t)}`;
    case 9: return `R${H(r)} = R${H(s)} XOR R${H(t)}`;
    case 10: return `Roterer R${H(r)} ${t} bit til højre`;
    case 11: return `Hopper til ${hex2(xy)} hvis R${H(r)} = R0`;
    case 12: return 'Stopper (HALT)';
  }
}
window.voleText = voleText;
function randIns(op) {
  op = op || R(1, 12);
  if (op === 4) return (4 << 12) | (R(0, 15) << 4) | R(0, 15);
  if (op === 10) return (10 << 12) | (R(0, 15) << 8) | R(1, 7);
  if (op === 12) return 0xC000;
  return (op << 12) | R(0, 0xFFF);
}
G.vole_decode = () => {
  const op = pick([1, 2, 3, 4, 5, 7, 8, 9, 10, 11]); const ins = randIns(op);
  const r = (ins >> 8) & 15, xy = ins & 255;
  const swaps = { 1: (2 << 12) | (ins & 0xFFF), 2: (1 << 12) | (ins & 0xFFF), 3: (1 << 12) | (ins & 0xFFF) };
  const w = [swaps[op] ? voleText(swaps[op]) : voleText(randIns()), voleText(randIns()), voleText(randIns())];
  if (op === 4) w.unshift(`Kopierer R${((ins >> 0) & 15).toString(16).toUpperCase()} til R${((ins >> 4) & 15).toString(16).toUpperCase()}`);
  if (op === 3) w.unshift(`Gemmer værdien ${hex2(xy)} i R${r.toString(16).toUpperCase()}`);
  const q = mc(voleText(ins), w, () => voleText(randIns()));
  return { ...q, ch: 2, t: 'Vole', q: `Hvad gør Vole-instruktionen ${hex4(ins)}?`, ex: `Op-code ${(ins >> 12).toString(16).toUpperCase()} = ${VOLE[ins >> 12][0]}. Operand: ${hex4(ins).slice(3)}.`, ref: 'App. C s. 675' };
};
G.vole_type = () => {
  const ins = randIns(); const c = VOLE[ins >> 12][2]; const opts = ['Dataoverførsel', 'Aritmetik/logik', 'Kontrol'];
  return { type: 'single', opts, ok: [opts.indexOf(c)], ch: 2, t: 'Vole', q: `Hvilken instruktionstype er ${hex4(ins)}?`, ex: `Op-code ${(ins >> 12).toString(16).toUpperCase()} = ${VOLE[ins >> 12][0]} → ${c}. (1–4 overførsel, 5–A aritmetik/logik, B–C kontrol.)`, ref: '2.2 s. 116' };
};
G.vole_trace = () => {
  // small straight-line program using immediate loads + ALU ops; ask for one register at the end
  const regs = new Array(16).fill(0); const lines = []; const used = [];
  const nLoads = R(2, 3);
  for (let i = 0; i < nLoads; i++) { let r; do { r = R(1, 9); } while (used.includes(r)); used.push(r); const v = R(1, 255); regs[r] = v; lines.push((2 << 12) | (r << 8) | v); }
  const nOps = R(1, 3); let last = 0;
  for (let i = 0; i < nOps; i++) {
    const op = pick([5, 7, 8, 9, 10, 4]); const d = R(1, 9);
    const s = pick(used), t = pick(used);
    if (op === 4) { regs[t === d ? d : d] = regs[s]; lines.push((4 << 12) | (s << 4) | d); }
    else if (op === 10) { const x = R(1, 7); const v = regs[s]; regs[s] = ((v >> x) | (v << (8 - x))) & 255; lines.push((10 << 12) | (s << 8) | x); last = s; continue; }
    else { const a = regs[s], b = regs[t]; regs[d] = op === 5 ? (a + b) & 255 : op === 7 ? a | b : op === 8 ? a & b : a ^ b; lines.push((op << 12) | (d << 8) | (s << 4) | t); }
    last = d; if (!used.includes(d)) used.push(d);
  }
  lines.push(0xC000);
  const ans = regs[last];
  const q = mc(hex2(ans), [hex2(ans ^ 0x0F), hex2((ans + 1) & 255), hex2(ans ^ 0xF0), hex2(((ans << 1) | (ans >> 7)) & 255)], () => hex2(R(0, 255)));
  const code = lines.map((ins, i) => `${hex2(i * 2).slice(2)}: ${hex4(ins).slice(2)}   ; ${voleText(ins)}`).join('\n');
  return { ...q, ch: 2, t: 'Vole', q: `Programmet starter i adresse 00. Hvad er i R${last.toString(16).toUpperCase()} når det stopper?`, code: lines.map((ins, i) => `${hex2(i * 2).slice(2)}: ${hex4(ins).slice(2)}`).join('\n'), ex: 'Spor programmet:\n' + code, exCode: true, ref: 'App. C' };
};
G.mask = () => {
  const x = R(0, 255), m = pick([0x0F, 0xF0, 0x3C, 0x81, 0xFF, 0xAA, 0x55, R(1, 254)]); const op = pick(['AND', 'OR', 'XOR']);
  const r = op === 'AND' ? x & m : op === 'OR' ? x | m : x ^ m;
  const alt = [x & m, x | m, x ^ m, (~x) & 255].filter(v => v !== r).map(v => group(bin(v, 8)));
  const q = mc(group(bin(r, 8)), alt, () => group(bin(R(0, 255), 8)));
  return { ...q, ch: 2, t: 'Logiske operationer', q: `Hvad er ${group(bin(x, 8))} ${op} ${group(bin(m, 8))}?`, ex: op === 'AND' ? 'AND: 1 kun hvor begge er 1 (maske 0 nulstiller).' : op === 'OR' ? 'OR: 1 hvor mindst én er 1 (maske 1 sætter).' : 'XOR: 1 hvor de er forskellige (maske 1 inverterer).', ref: '2.4 s. 130' };
};
G.rotate = () => {
  const x = R(1, 255), k = R(1, 7); const r = ((x >> k) | (x << (8 - k))) & 255; const sh = x >> k; const l = ((x << k) | (x >> (8 - k))) & 255;
  const q = mc(hex2(r), [hex2(sh), hex2(l), hex2((x << k) & 255)], () => hex2(R(0, 255)));
  return { ...q, ch: 2, t: 'Rotation og shift', q: `Register R3 indeholder ${hex2(x)}. Hvad indeholder det efter 0xA30${k}?`, ex: `0xA30${k} = rotér R3 ${k} bit til højre: ${bin(x, 8)} → ${bin(r, 8)}.`, ref: 'App. C / 2.4' };
};
G.jump = () => {
  const pc = R(0, 0x70) & 0xFE, target = R(0x80, 0xF0) & 0xFE, r = R(1, 15), r0 = R(0, 3), rv = Math.random() < .5 ? r0 : R(0, 3);
  const ins = (11 << 12) | (r << 8) | target; const res = rv === r0 ? target : pc + 2;
  const q = mc(hex2(res), [hex2(res === target ? pc + 2 : target), hex2(pc), hex2(pc + 1)]);
  return { ...q, ch: 2, t: 'Vole', q: `PC = ${hex2(pc)}, R0 = ${hex2(r0)}, R${r.toString(16).toUpperCase()} = ${hex2(rv)}. Instruktionen i ${hex2(pc)} er ${hex4(ins)}. Hvad er PC efter at instruktionen er udført?`, ex: `Fetch øger PC til ${hex2(pc + 2)}. ${rv === r0 ? 'Registrene er ens → hop: PC = ' + hex2(target) : 'Ikke ens → intet hop: PC forbliver ' + hex2(pc + 2)}.`, ref: 'App. C s. 676' };
};

// ---- Networks ----
G.subnet_hosts = () => {
  const n = R(16, 30); const ip = `${R(1, 223)}.${R(0, 255)}.${R(0, 255)}.${R(0, 255)}/${n}`; const h = Math.pow(2, 32 - n) - 2;
  const f = v => v.toLocaleString('da-DK');
  const q = mc(f(h), [f(h + 2), f(Math.pow(2, 32 - n - 1) - 2), f(Math.pow(2, 32 - n + 1) - 2), f(h + 1)]);
  return { ...q, ch: 4, t: 'Subnetting', q: `Hvor mange host-adresser er der i subnettet ${ip}?`, ex: `32 − ${n} = ${32 - n} host-bits → 2^${32 - n} − 2 = ${f(h)}.`, ref: 'Forelæsning' };
};
G.subnet_mask = () => {
  const n = R(16, 30); const m = n >= 32 ? 0xFFFFFFFF : (0xFFFFFFFF << (32 - n)) >>> 0; const dot = v => [24, 16, 8, 0].map(s => (v >>> s) & 255).join('.');
  const q = mc(dot(m), [dot((m << 1) >>> 0), dot((0xFFFFFFFF << (32 - n + 1)) >>> 0 === m ? m : (m | (1 << (31 - n))) >>> 0), dot((m << 8) >>> 0)], () => dot((0xFFFFFFFF << R(2, 16)) >>> 0));
  return { ...q, ch: 4, t: 'Subnetting', q: `Hvad er subnetmasken for /${n}?`, ex: `${n} ettere efterfulgt af ${32 - n} nuller → ${dot(m)}.`, ref: 'Forelæsning' };
};

// ---- Python tracing ----
G.py_while = () => {
  const a = R(2, 6), step = R(1, 3), lim = R(10, 30);
  let x = a, c = 0; while (x < lim) { x += step; c++; }
  const kind = R(0, 1);
  const code = `x = ${a}\ncount = 0\nwhile x < ${lim}:\n    x = x + ${step}\n    count = count + 1\nprint(${kind ? 'count' : 'x'})`;
  const ans = kind ? c : x;
  const q = mc(ans, [ans + 1, ans - 1, kind ? c + 1 : x - step, kind ? Math.floor((lim - a) / step) : lim], () => R(1, 40));
  return { ...q, ch: 'py', t: 'Løkker', q: 'Hvad printes?', code, ex: `Løkken kører ${c} gange; x ender på ${x} (første værdi ≥ ${lim}).`, ref: '5.4' };
};
G.py_for = () => {
  const s = R(0, 3), e = R(5, 10), st = R(1, 3); let sum = 0, n = 0; for (let i = s; i < e; i += st) { sum += i; n++; }
  const code = `total = 0\nfor i in range(${s}, ${e}, ${st}):\n    total += i\nprint(total)`;
  let sum2 = 0; for (let i = s; i <= e; i += st) sum2 += i;
  const q = mc(sum, [sum2 === sum ? sum + e : sum2, sum - s, sum + st], () => R(1, 50));
  const vals = []; for (let i = s; i < e; i += st) vals.push(i);
  return { ...q, ch: 'py', t: 'Løkker', q: 'Hvad printes?', code, ex: `range(${s}, ${e}, ${st}) = ${vals.join(', ')} (${e} er ikke med) → sum ${sum}.`, ref: '5.4' };
};
G.py_if = () => {
  const x = R(-5, 15); const a = R(0, 5), b = R(6, 12);
  const code = `x = ${x}\nif x > ${b}:\n    print('A')\nelif x > ${a}:\n    print('B')\nelif x == ${b}:\n    print('C')\nelse:\n    print('D')`;
  const ans = x > b ? 'A' : x > a ? 'B' : x === b ? 'C' : 'D';
  const opts = ['A', 'B', 'C', 'D'];
  return { type: 'single', opts, ok: [opts.indexOf(ans)], ch: 'py', t: 'Betingelser', q: 'Hvad printes?', code, ex: `Første sande betingelse vinder. Bemærk: 'C' kan aldrig printes, fordi x == ${b} allerede fanges af x > ${a}.`, ref: 'Python-note §3' };
};
G.py_ops = () => {
  const a = R(5, 60), b = R(2, 9); const op = pick(['//', '%', '&', '|', '^', '<<', '>>']);
  const v = { '//': Math.floor(a / b), '%': a % b, '&': a & b, '|': a | b, '^': a ^ b, '<<': a << (b % 4), '>>': a >> (b % 4) }[op];
  const bb = (op === '<<' || op === '>>') ? b % 4 : b;
  const alts = [Math.floor(a / b), a % b, a & b, a | b, a ^ b, a * bb].filter(x => x !== v);
  const q = mc(v, shuffle(alts), () => R(0, 99));
  return { ...q, ch: 'py', t: 'Operatorer', q: `Hvad printer print(${a} ${op} ${bb})?`, ex: `${a} = ${bin(a, 8)}, ${bb} = ${bin(bb, 8)}. ${op} giver ${v}.`, ref: '2.6' };
};


G.subnet_attr = () => {
  const n = R(20, 30); const a = [R(10, 192), R(0, 255), R(0, 255), R(0, 255)];
  const ip = ((a[0] << 24) >>> 0) + (a[1] << 16) + (a[2] << 8) + a[3]; const size = Math.pow(2, 32 - n);
  const net = Math.floor(ip / size) * size, bc = net + size - 1; const dot = v => [24, 16, 8, 0].map(s => Math.floor(v / Math.pow(2, s)) % 256).join('.');
  const kind = pick(['net', 'bc', 'first', 'last', 'next']);
  const val = { net, bc, first: net + 1, last: bc - 1, next: bc + 1 }[kind];
  const name = { net: 'netværks-ID', bc: 'broadcast-adressen', first: 'første host-adresse', last: 'sidste host-adresse', next: 'næste netværk' }[kind];
  const q = mc(dot(val), [dot(net), dot(bc), dot(net + 1), dot(bc - 1), dot(bc + 1), dot(ip)].filter(x => x !== dot(val)));
  return { ...q, ch: 4, t: 'Subnetting', q: `Hvad er ${name} for ${dot(ip)}/${n}?`, ex: `Blokstørrelse 2^${32 - n} = ${size}. Netværk ${dot(net)} … broadcast ${dot(bc)}. Hosts ${dot(net + 1)}–${dot(bc - 1)}, næste net ${dot(bc + 1)}.`, ref: 'Slides L7' };
};
G.binsearch = () => {
  const k = R(3, 20); const n = R(Math.pow(2, k - 1), Math.pow(2, k) - 1); const ans = k; const f = v => v.toLocaleString('da-DK');
  const q = mc(ans, [ans - 1, ans + 1, Math.ceil(n / 2), n].map(String), () => R(1, 40));
  return { ...q, ch: 5, t: 'Søgning', q: `En sorteret liste har ${f(n)} elementer. Hvor mange sammenligninger kræver binær søgning højst?`, ex: `Hver sammenligning halverer listen: 2^${k - 1} ≤ ${f(n)} < 2^${k} → højst ${k} sammenligninger (⌊log₂ n⌋ + 1).`, ref: '5.6' };
};
G.sortpass = () => {
  const a = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9].slice(0, R(4, 6))); const algo = pick(['insertion', 'bubble']); const passes = R(1, 2);
  const b = a.slice();
  if (algo === 'bubble') { for (let p = 0; p < passes; p++) for (let i = 0; i < b.length - 1 - p; i++) if (b[i] > b[i + 1]) [b[i], b[i + 1]] = [b[i + 1], b[i]]; }
  else { for (let N = 1; N <= passes; N++) { const piv = b[N]; let j = N - 1; while (j >= 0 && b[j] > piv) { b[j + 1] = b[j]; j--; } b[j + 1] = piv; } }
  const str = x => '[' + x.join(', ') + ']'; const sorted = a.slice().sort((x, y) => x - y);
  const alt = a.slice(); [alt[0], alt[alt.length - 1]] = [alt[alt.length - 1], alt[0]];
  const other = a.slice(); if (algo === 'insertion') { for (let p = 0; p < passes; p++) for (let i = 0; i < other.length - 1 - p; i++) if (other[i] > other[i + 1]) [other[i], other[i + 1]] = [other[i + 1], other[i]]; } else { for (let N = 1; N <= passes; N++) { const piv = other[N]; let j = N - 1; while (j >= 0 && other[j] > piv) { other[j + 1] = other[j]; j--; } other[j + 1] = piv; } }
  const q = mc(str(b), [str(other), str(sorted), str(a), str(alt)], () => str(shuffle(a)));
  return { ...q, ch: 5, t: 'Sortering', q: `${algo === 'bubble' ? 'Bubble sort' : 'Insertion sort'} på ${str(a)} (stigende). Hvordan ser listen ud efter ${passes} gennemløb?`, ex: algo === 'bubble' ? 'Bubble sort: sammenlign naboer fra venstre og byt hvis forkert orden; største element ender bagerst hvert gennemløb.' : 'Insertion sort: tag næste element (pivot) og flyt større elementer én plads ned, indtil pivot kan sættes ind.', ref: '5.4 / Slides L10' };
};


// ---- key terms (glossary) ----
G.gloss_term = (ch) => {
  const all = window.GLOSS; const g = pick(all.filter(x => ch != null ? x.ch === ch : x.ch >= 1)); const same = shuffle(all.filter(x => x.ch === g.ch && x.t !== g.t));
  const q = mc(g.t, same.map(x => x.t));
  return { ...q, ch: g.ch, t: 'Begreber', q: `Hvilket begreb passer til: "${g.d}"`, ex: `${g.t}: ${g.d}`, ref: 'Begreber' };
};
G.gloss_def = (ch) => {
  const all = window.GLOSS; const g = pick(all.filter(x => ch != null ? x.ch === ch : x.ch >= 1)); const same = shuffle(all.filter(x => x.ch === g.ch && x.t !== g.t));
  const q = mc(g.d, same.map(x => x.d));
  return { ...q, ch: g.ch, t: 'Begreber', q: `Hvad betyder "${g.t}"?`, ex: `${g.t}: ${g.d}`, ref: 'Begreber' };
};
// ---- logic ----
G.logic = () => {
  const A = R(0, 1), B = R(0, 1), C = R(0, 1);
  const forms = [
    ['(A AND B) OR C', (A & B) | C], ['NOT (A OR B)', 1 - (A | B)], ['A XOR (B AND C)', A ^ (B & C)], ['NOT A AND (B OR C)', (1 - A) & (B | C)],
    ['(A NAND B) XOR C', (1 - (A & B)) ^ C], ['(A NOR B) OR C', (1 - (A | B)) | C], ['(A XOR B) AND NOT C', (A ^ B) & (1 - C)], ['NOT (A AND B AND C)', 1 - (A & B & C)]];
  const [f, v] = pick(forms);
  return { type: 'single', opts: ['0', '1'], ok: [v], ch: 1, t: 'Boolske operationer', q: `A = ${A}, B = ${B}, C = ${C}. Hvad er ${f}?`, ex: 'Regn indefra og ud. AND: 1 kun hvis begge er 1. OR: 1 hvis mindst én er 1. XOR: 1 hvis de er forskellige. NAND/NOR: AND/OR inverteret.', ref: '1.1 / Slides L2' };
};
G.demorgan = () => {
  const cases = [
    ['NOT (A OR B)', 'NOT A AND NOT B', ['NOT A OR NOT B', 'A AND B', 'NOT A OR B']],
    ['NOT (A AND B)', 'NOT A OR NOT B', ['NOT A AND NOT B', 'A OR B', 'A AND NOT B']],
    ['NOT (NOT A AND NOT B)', 'A OR B', ['A AND B', 'NOT A OR NOT B', 'NOT (A OR B)']],
    ['NOT (NOT A OR NOT B)', 'A AND B', ['A OR B', 'NOT A AND NOT B', 'NOT (A AND B)']]];
  const [e, r, w] = pick(cases); const q = mc(r, w);
  return { ...q, ch: 1, t: 'Boolske operationer', q: `Hvilket udtryk er ækvivalent med ${e}?`, ex: 'De Morgan: "bryd stregen, skift tegnet" – NOT(X OR Y) = NOT X AND NOT Y, NOT(X AND Y) = NOT X OR NOT Y. To NOT\'er ophæver hinanden.', ref: 'Slides L2' };
};
G.ascii = () => {
  const c = pick('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.split('')); const v = c.charCodeAt(0);
  if (Math.random() < .5) { const q = mc(hex2(v), [hex2(v ^ 0x20), hex2(v + 1), hex2(v - 1), hex2(v ^ 0x10)]); return { ...q, ch: 1, t: 'Tekst', q: `Hvad er ASCII-koden for '${c}' i hexadecimal?`, ex: `'A' = 0x41, 'a' = 0x61, '0' = 0x30 – tæl frem derfra. '${c}' = ${hex2(v)} (${v}).`, ref: '1.4 / ASCII-tabel' }; }
  const alt = [String.fromCharCode(v ^ 0x20), String.fromCharCode(v + 1), String.fromCharCode(v - 1)].filter(x => x !== c).map(x => `'${x}'`);
  const q = mc(`'${c}'`, alt); return { ...q, ch: 1, t: 'Tekst', q: `Hvilket tegn har ASCII-koden ${hex2(v)}?`, ex: `'A' = 0x41, 'a' = 0x61, '0' = 0x30. ${hex2(v)} = '${c}'.`, ref: '1.4 / ASCII-tabel' };
};
G.vole_encode = () => {
  const op = pick([1, 2, 3, 4, 5, 7, 8, 9, 10, 11]); const ins = randIns(op);
  const w = [hex4((ins & 0x0FFF) | ((op === 1 ? 2 : op === 2 ? 1 : op === 3 ? 1 : op === 4 ? 4 : op) << 12)), hex4(((ins & 0xF000) | ((ins & 0xF) << 8) | (ins & 0xF0) | ((ins >> 8) & 0xF))), hex4(randIns(op)), hex4(randIns())];
  const q = mc(hex4(ins), w.filter(x => x !== hex4(ins)), () => hex4(randIns()));
  return { ...q, ch: 2, t: 'Vole', q: `Hvilken Vole-instruktion gør dette: ${voleText(ins)}?`, ex: `Op-code ${(ins >> 12).toString(16).toUpperCase()} = ${VOLE[ins >> 12][0]}, operand ${hex4(ins).slice(3)} → ${hex4(ins)}.`, ref: 'App. C' };
};
// ---- more Python ----
G.py_str = () => {
  const words = ['datalogi', 'computer', 'netværk', 'proces', 'python', 'socket', 'kernel'];
  const w = pick(words); const a = R(0, 3), b = R(a + 1, Math.min(w.length, a + 4));
  const kind = R(0, 2);
  if (kind === 0) { const ans = w.slice(a, b); const q = mc(`'${ans}'`, [`'${w.slice(a, b + 1)}'`, `'${w.slice(a + 1, b + 1)}'`, `'${w.slice(Math.max(0, a - 1), b)}'`].filter(x => x !== `'${ans}'`)); return { ...q, ch: 'py', t: 'Strenge', q: `Hvad giver '${w}'[${a}:${b}]?`, ex: `Indeks starter ved 0; slutindekset ${b} er ikke med → tegn ${a}…${b - 1} = '${ans}'.`, ref: 'Python-note §2' }; }
  if (kind === 1) { const ans = w.length; const q = mc(ans, [ans - 1, ans + 1, ans + 2]); return { ...q, ch: 'py', t: 'Strenge', q: `Hvad printer print(len('${w}'))?`, ex: `Tæl tegnene: ${ans}.`, ref: 'Python-note §2' }; }
  const i = R(-3, w.length - 1); const ans = w.at(i); const q = mc(`'${ans}'`, [`'${w.at(i - 1) || w[0]}'`, `'${w.at((i + 1) % w.length)}'`, `'${w[Math.abs(i) % w.length]}'`].filter(x => x !== `'${ans}'`), () => `'${pick(w.split(''))}'`);
  return { ...q, ch: 'py', t: 'Strenge', q: `Hvad giver '${w}'[${i}]?`, ex: i < 0 ? `Negative indeks tæller bagfra: [-1] er sidste tegn → '${ans}'.` : `Indeks ${i} (første er 0) → '${ans}'.`, ref: 'Python-note §2' };
};
G.py_nested = () => {
  const a = R(2, 4), b = R(2, 4); const kind = R(0, 1);
  const code = kind ? `count = 0\nfor i in range(${a}):\n    for j in range(i, ${b}):\n        count += 1\nprint(count)` : `count = 0\nfor i in range(${a}):\n    for j in range(${b}):\n        count += 1\nprint(count)`;
  let c = 0; for (let i = 0; i < a; i++) for (let j = kind ? i : 0; j < b; j++) c++;
  const q = mc(c, [a * b, a + b, c + 1, Math.max(0, c - 1)].filter(x => x !== c));
  return { ...q, ch: 'py', t: 'Løkker', q: 'Hvad printes?', code, ex: kind ? `Den indre løkke kører fra i til ${b - 1}, så den bliver kortere for hvert i. I alt ${c}.` : `Indre løkke ${b} gange for hver af de ${a} ydre → ${a}·${b} = ${c}.`, ref: '5.4' };
};
G.py_func = () => {
  const x = R(2, 6), y = R(1, 4); const kind = R(0, 2);
  let code, ans, ex;
  if (kind === 0) { code = `def f(a, b):\n    if a > b:\n        return a - b\n    return a + b\n\nprint(f(${x}, ${y}) + f(${y}, ${x}))`; const f = (a, b) => a > b ? a - b : a + b; ans = f(x, y) + f(y, x); ex = `f(${x}, ${y}) = ${f(x, y)}, f(${y}, ${x}) = ${f(y, x)} → ${ans}.`; }
  else if (kind === 1) { code = `def g(n):\n    if n <= 1:\n        return 1\n    return n * g(n - 1)\n\nprint(g(${x}))`; ans = [1, 1, 2, 6, 24, 120, 720][x]; ex = `g er fakultet: ${x}! = ${ans}.`; }
  else { code = `def h(lst):\n    total = 0\n    for v in lst:\n        if v % 2 == 0:\n            total += v\n    return total\n\nprint(h([${x}, ${y}, ${x + y}, ${x * y}]))`; ans = [x, y, x + y, x * y].filter(v => v % 2 === 0).reduce((a, b) => a + b, 0); ex = `Summen af de lige tal i listen = ${ans}.`; }
  const q = mc(ans, [ans + 1, ans - 1, ans * 2, ans + x].filter(v => v !== ans));
  return { ...q, ch: 'py', t: 'Funktioner', q: 'Hvad printes?', code, ex, ref: '5.2 / 5.5' };
};

// registry with labels
// ---- exam-style generators: multi-select, match and order (like the itslearning test) ----
const ms = (opts, okIdx) => ({ type: 'multi', opts, ok: okIdx, keepOrder: true });
G.vole_multi = () => {
  const V = [
    ['er kontrolinstruktioner (kan ændre programforløbet)', op => op === 11 || op === 12, 'Kun B (JUMP) og C (HALT) styrer programforløbet. Alt andet er dataoverførsel (1–4) eller aritmetik/logik (5–A).'],
    ['ændrer indholdet af et register (R0–RF)', op => [1, 2, 4, 5, 6, 7, 8, 9, 10].includes(op), '1, 2 og 4 loader/kopierer ind i et register, 5–A skriver resultatet i et register. 3 (STORE) ændrer en hukommelsescelle, B og C ændrer kun PC/stopper.'],
    ['læser fra eller skriver til hovedhukommelsen (ikke kun registre)', op => op === 1 || op === 3, '1 (LOAD fra celle XY) læser hukommelsen og 3 (STORE) skriver i den. 2 loader en konstant fra selve instruktionen – den rører ikke en celle.'],
    ['bruger ALU’en til at beregne et resultat', op => op >= 5 && op <= 10, '5–A (ADD, ADDF, OR, AND, XOR, ROTATE) er aritmetik/logik og udføres af ALU’en.'],
  ];
  const [txt, f, why] = pick(V);
  let ins, ok;
  do {
    const ops = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).slice(0, 5);
    ins = ops.map(o => randIns(o)); ok = ins.map((x, i) => f(x >> 12) ? i : -1).filter(i => i >= 0);
  } while (!ok.length || ok.length === ins.length);
  return { ...ms(ins.map(hex4), ok), ch: 2, t: 'Vole', pts: 4, q: `Hvilke af disse Vole-instruktioner ${txt}?`, ex: why + ' Her: ' + ins.map(x => `${hex4(x)} = ${VOLE[x >> 12][0]}`).join(', ') + '.', ref: 'App. C s. 675, 2.2' };
};
G.subnet_match = () => {
  const ns = shuffle([20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30]).slice(0, 4);
  const f = v => v.toLocaleString('da-DK');
  const pairs = ns.map(n => [`${R(10, 223)}.${R(0, 255)}.${R(0, 255)}.${R(0, 255)}/${n}`, f(Math.pow(2, 32 - n) - 2)]);
  return { type: 'match', pairs, ch: 4, t: 'Subnetting', pts: 5, q: 'Match hvert subnet med antallet af brugbare host-adresser.', ex: 'Host-bits = 32 − prefix. Hosts = 2^(host-bits) − 2 (netværks- og broadcastadressen kan ikke bruges). ' + ns.map(n => `/${n}: 2^${32 - n} − 2 = ${f(Math.pow(2, 32 - n) - 2)}`).join('; ') + '.', ref: 'Forelæsning 8 (subnetting)' };
};
G.py_never = () => {
  for (;;) {
    const x = R(1, 20), t1 = R(3, 15), dead = Math.random() < .4, t2 = dead ? t1 + R(1, 4) : R(1, t1 - 1);
    const k = R(2, 6), m = R(0, 8), z = R(1, 25), w = R(2, 18);
    const code = `x = ${x}\nif x > ${t1}:\n    print("A")\nelif x > ${t2}:\n    print("B")\nelse:\n    print("C")\n\nfor i in range(${k}):\n    if i == ${m}:\n        print("D")\n\ny = x\nwhile y < ${z}:\n    y = y + 3\n    print("E")\n\nif x % 2 == 0 and x > ${w}:\n    print("F")`;
    const runs = { A: x > t1, B: !(x > t1) && x > t2, C: !(x > t1) && !(x > t2), D: m < k, E: x < z, F: x % 2 === 0 && x > w };
    const L = Object.keys(runs); const ok = L.map((l, i) => runs[l] ? -1 : i).filter(i => i >= 0);
    if (!ok.length || ok.length > 4) continue;
    const why = [`x = ${x}: ${x > t1 ? `x > ${t1} → A` : x > t2 ? `x > ${t2} → B` : 'ingen af betingelserne → C'} (kun én gren i if/elif/else kører${dead ? `; B kan aldrig køre, for x > ${t2} betyder også x > ${t1}` : ''})`,
      `range(${k}) giver 0..${k - 1}, så D ${m < k ? 'kører (i = ' + m + ')' : 'kører aldrig'}`, `while: ${x} < ${z} er ${x < z ? 'sand → E kører' : 'falsk fra start → E kører aldrig'}`, `F kræver lige x og x > ${w}: ${runs.F ? 'opfyldt' : 'ikke opfyldt'}`];
    return { ...ms(L.map(l => `print("${l}")`), ok), ch: 'py', t: 'Betingelser', pts: 4, q: 'Hvilke print-sætninger bliver ALDRIG udført, når programmet køres?', code, ex: why.join('. ') + '.', ref: '1.8 + wikibooks' };
  }
};
G.py_bitwise = () => {
  const a = R(1, 15), b = R(1, 15);
  const E = { [`${a} | ${b}`]: a | b, [`${a} & ${b}`]: a & b, [`${a} ^ ${b}`]: a ^ b, [`${a} and ${b}`]: b, [`${a} or ${b}`]: a, [`${a} + ${b}`]: a + b, [`${a} << 1`]: a << 1, [`${b} >> 1`]: b >> 1 };
  const keys = shuffle(Object.keys(E)).slice(0, 5); const V = E[pick(keys)];
  const ok = keys.map((k, i) => E[k] === V ? i : -1).filter(i => i >= 0);
  return { ...ms(keys, ok), ch: 'py', t: 'Operatorer', pts: 4, q: `Hvilke af disse Python-udtryk giver værdien ${V}?`, ex: `${a} = ${bin(a, 4)}, ${b} = ${bin(b, 4)}. | er bitvis OR, & bitvis AND, ^ bitvis XOR (ikke potens!). "and" giver sidste værdi hvis begge er sande (${b}), "or" giver første sande (${a}). ` + keys.map(k => `${k} = ${E[k]}`).join(', ') + '.', ref: '1.8, 2.4' };
};
G.tc_range = () => {
  const n = pick([4, 6, 8, 8]); const lo = -(1 << (n - 1)), hi = (1 << (n - 1)) - 1;
  const cand = shuffle([lo, hi, lo - 1, hi + 1, R(lo + 1, -1), R(1, hi - 1), hi * 2, -(hi + 2) * 2]).filter((v, i, a) => a.indexOf(v) === i).slice(0, 5);
  const ok = cand.map((v, i) => v >= lo && v <= hi ? i : -1).filter(i => i >= 0);
  if (!ok.length || ok.length === cand.length) return G.tc_range();
  return { ...ms(cand.map(String), ok), ch: 1, t: "2's complement", pts: 3, q: `Hvilke af disse tal kan repræsenteres i ${n}-bit 2's complement?`, ex: `n bits giver området −2^(n−1) … 2^(n−1) − 1, altså ${lo} … ${hi}. Der er ét negativt tal mere end positivt.`, ref: '1.6 s. 70' };
};
G.order_values = () => {
  const vals = []; while (vals.length < 4) { const v = R(5, 250); if (!vals.includes(v)) vals.push(v); }
  const fmt = shuffle(['hex', 'bin', 'dec', pick(['hex', 'bin'])]);
  const show = (v, f) => f === 'hex' ? hex2(v) : f === 'bin' ? bin(v, 8) : String(v);
  const items0 = vals.map((v, i) => [v, show(v, fmt[i])]);
  const items = items0.slice().sort((p, q) => p[0] - q[0]).map(p => p[1]);
  return { type: 'order', items, ch: 1, t: 'Binære tal', pts: 2, q: 'Sortér tallene fra mindst til størst (binær er uden fortegn).', ex: items0.slice().sort((p, q) => p[0] - q[0]).map(p => `${p[1]} = ${p[0]}`).join(' < ') + '.', ref: '1.5 s. 63, 1.1' };
};
const CODEALG = [
  ['s = 0\nfor i in range(1, n + 1):\n    s = s + i\nprint(s)', 'Summen af tallene 1 til n'],
  ['i = y + 1\nc = 0\nwhile c < x:\n    if i % 2 == 0:\n        print(i)\n        c = c + 1\n    i = i + 1', 'Print de næste x lige tal efter y'],
  ['for i in range(x):\n    print(y + 2 * i)', 'Print x tal startende i y, med spring på 2'],
  ['m = L[0]\nfor v in L:\n    if v > m:\n        m = v\nprint(m)', 'Find det største tal i listen'],
  ['r = 1\nfor i in range(2, n + 1):\n    r = r * i\nprint(r)', 'Beregn n! (fakultet)'],
  ['while n > 0:\n    print(n)\n    n = n - 1', 'Tæl ned fra n til 1'],
  ['c = 0\nfor v in L:\n    if v == x:\n        c = c + 1\nprint(c)', 'Tæl hvor mange gange x står i listen'],
  ['while b != 0:\n    a, b = b, a % b\nprint(a)', 'Største fælles divisor (Euklid)'],
  ['print(s[::-1])', 'Print strengen baglæns'],
  ['for i in range(len(L)):\n    if L[i] == x:\n        print(i)\n        break', 'Lineær søgning: print første indeks hvor x findes'],
];
G.code_match = () => {
  const p = shuffle(CODEALG).slice(0, 4);
  return { type: 'match', pairs: p.map(x => [x[0], x[1]]), ch: 'py', t: 'Algoritme ↔ kode', pts: 5, q: 'Match hvert stykke Python-kode med den algoritme det udfører.', ex: 'Spor koden med små tal (fx n = 3, x = 2, y = 5) i hovedet eller i Thonny, og se hvad der bliver printet. Kig efter: hvad tæller/akkumulerer variablen, og hvornår stopper løkken?', ref: '5.2, 1.8' };
};
G.fetch_order = () => {
  const V = [
    ['Sæt maskincyklussens trin i rækkefølge (start med at hente instruktionen).', ['Kopiér instruktionen fra cellen PC peger på til IR', 'Læg 2 til PC', 'Afkod bitmønstret i IR (op-code + operander)', 'Udfør instruktionen (fx ALU-operation eller JUMP)'], 'Fetch: IR får instruktionen FØRST, derefter øges PC med 2. Så decode, så execute. En JUMP ændrer PC igen i execute-fasen.', '2.3 s. 117'],
    ['Sæt boot-processen i rækkefølge.', ['Strøm på: CPU starter i ROM (BIOS/UEFI)', 'Boot loader i ROM kører selvtest og finder bootdisken', 'Boot loader kopierer OS-kernen fra disk til RAM', 'CPU hopper til OS-kernen, som starter systemprocesser'], 'RAM er tom ved opstart, så det første program må ligge i ikke-flygtig ROM. Det henter OS’et ind i RAM og overlader styringen.', '3.2 s. 166'],
    ['Sæt TCP/IP-lagene i rækkefølge, fra øverst (tættest på brugeren) til nederst.', ['Application', 'Transport', 'Network', 'Link', 'Physical'], 'Application (HTTP), Transport (TCP/UDP, porte), Network (IP, routing), Link (MAC, frames), Physical (signaler).', '4.4 s. 239'],
    ['Sæt kaldene i en TCP-server i den rigtige rækkefølge.', ['socket()', 'bind()', 'listen()', 'accept()', 'recv()/send()', 'close()'], 'Serveren skal binde til en adresse+port, lytte, acceptere en klient og så kommunikere. Klienten bruger connect() i stedet for bind/listen/accept.', 'Forelæsning 8 (sockets)'],
    ['Sæt Polyas problemløsningsfaser i rækkefølge.', ['Forstå problemet', 'Lav en plan', 'Udfør planen', 'Evaluér løsningen'], 'Polya: forstå → planlæg → udfør → se tilbage (evaluér).', '5.3 s. 279'],
    ['Sæt processens tilstande i rækkefølge for en proces der venter på I/O én gang.', ['New', 'Ready', 'Running', 'Waiting', 'Ready', 'Running', 'Terminated'].filter((x, i, a) => a.indexOf(x) === i), 'New → Ready → Running → (Waiting på I/O → Ready → Running) → Terminated.', 'Forelæsning 6'],
  ];
  const [q, items, ex, ref] = pick(V);
  const ch = ref.startsWith('2') ? 2 : ref.startsWith('3') || ref.includes('6') ? 3 : ref.startsWith('5') ? 5 : 4;
  return { type: 'order', items, ch, t: 'Rækkefølge', pts: 2, q, ex, ref };
};

window.GENS = [
  ['tc_encode', "2's complement: kod tal", 1], ['tc_decode', "2's complement: læs mønster", 1], ['tc_overflow', 'Addition og overflow', 1], ['excess', 'Excess-notation', 1],
  ['float_decode', 'Floating-point: læs', 1], ['float_encode', 'Floating-point: kod', 1], ['float_missing', 'Floating-point: manglende bits', 1],
  ['base_conv', 'Binær / hex / decimal', 1], ['logic', 'Logiske gates: regn udtryk', 1], ['demorgan', 'De Morgans love', 1], ['ascii', 'ASCII ↔ hex', 1], ['mem', 'Adresser og hukommelse', 1], ['hamming', 'Hamming-afstand (ikke pensum)', 1, 1], ['hamming_decode', 'Fejlkorrigerende kode (ikke pensum)', 1, 1], ['parity', 'Paritetsbit (ikke pensum)', 1, 1], ['disk', 'Disk-latency (ikke pensum)', 1, 1],
  ['vole_decode', 'Vole: hvad gør instruktionen', 2], ['vole_type', 'Vole: instruktionstype', 2], ['vole_encode', 'Vole: find instruktionen', 2], ['vole_trace', 'Vole: spor et program', 2], ['jump', 'Vole: JUMP og PC', 2], ['mask', 'Masker (AND/OR/XOR)', 2], ['rotate', 'Rotation', 2],
  ['subnet_hosts', 'Subnet: antal hosts', 4], ['subnet_mask', 'Subnetmaske', 4], ['subnet_attr', 'Subnet: netværk/broadcast/hosts', 4], ['binsearch', 'Binær søgning: antal sammenligninger', 5], ['sortpass', 'Sortering: gennemløb', 5],
  ['py_while', 'Python: while-løkker', 'py'], ['py_for', 'Python: for/range', 'py'], ['py_if', 'Python: if/elif', 'py'], ['py_ops', 'Python: operatorer', 'py'], ['py_str', 'Python: strenge og indeks', 'py'], ['py_nested', 'Python: løkker i løkker', 'py'], ['py_func', 'Python: funktioner og rekursion', 'py'], ['vole_multi', 'Vole: hvilke instruktioner…? (flere svar)', 2], ['subnet_match', 'Subnet: match til antal hosts', 4], ['py_never', 'Python: hvilke prints kører aldrig?', 'py'], ['py_bitwise', 'Python: | & ^ and or (flere svar)', 'py'], ['tc_range', "2's complement: hvilke tal kan repræsenteres?", 1], ['order_values', 'Sortér hex/binær/decimal', 1], ['code_match', 'Match kode med algoritme', 'py'], ['fetch_order', 'Rækkefølge: cyklus, boot, lag, sockets', 2], ['gloss_term', 'Begreber: definition → begreb', 'g'], ['gloss_def', 'Begreber: begreb → definition', 'g'],
].map(([k, label, ch, x]) => ({ k, label, ch, x: !!x }));
window.genQuestion = function (k, arg) { const q = G[k](arg); q.id = 'gen-' + k; q.gen = k; return q; };
window.bitsUtil = { bin, tcEncode, tcDecode, floatVal, floatStr, frac, hex2, hex4 };
}
