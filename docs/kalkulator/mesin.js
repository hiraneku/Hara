/* ══ Mesin Parser & Evaluator Matematika Aman (Pure-JS, ZERO eval/Function) ══
   - Shunting-Yard + RPN Evaluator dengan presisi desimal rapi (0.1 + 0.2 === 0.3)
   - Perkalian implisit: 2(3+4), 3π, 2sin(30), (2)(3), 5Ans
   - Persentase kalkulator pintar: 100 + 10% = 110, 200 - 25% = 150, 50% = 0.5
   - Trigonometri DEG/RAD, invers asin/acos/atan, log10, ln, exp, sqrt, cbrt, faktorial, hiperbolik */

const KONSTANTA = Object.freeze({
  pi: Math.PI,
  e: Math.E,
});

const FUNGSI = new Set([
  'sin', 'cos', 'tan', 'asin', 'acos', 'atan',
  'sinh', 'cosh', 'tanh',
  'log', 'ln', 'sqrt', 'cbrt', 'abs', 'exp', 'pow10', 'floor', 'ceil',
]);

/* Hilangkan artefak floating-point IEEE-754 (mis. 0.30000000000000004 -> 0.3) */
export function rapikanPresisi(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return n;
  if (Math.abs(n) < 1e-13) return 0;
  /* Pembulatan ke 12 digit signifikan bila dekat angka bersih */
  const str = n.toPrecision(12);
  return parseFloat(str);
}

export function formatAngka(v, { lokal = true, sci = false, maksDesimal = 10 } = {}) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 'Error';
  if (n === 0) return '0';
  if (sci || Math.abs(n) >= 1e12 || (Math.abs(n) > 0 && Math.abs(n) < 1e-7)) {
    return n.toExponential(Math.min(8, Math.max(2, maksDesimal))).replace(/\.?0+e/, 'e');
  }
  const rapi = rapikanPresisi(n);
  if (!lokal) return String(rapi);
  const [intPart, decPart] = String(rapi).split('.');
  const neg = intPart.startsWith('-');
  const digits = neg ? intPart.slice(1) : intPart;
  const ribuan = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const decBersih = decPart ? decPart.slice(0, maksDesimal).replace(/0+$/, '') : '';
  return `${neg ? '-' : ''}${ribuan}${decBersih ? ',' + decBersih : ''}`;
}

function faktorial(n) {
  if (!Number.isFinite(n) || n < 0) throw new Error('Domain faktorial tidak valid (harus ≥ 0).');
  if (!Number.isInteger(n)) throw new Error('Faktorial hanya mendukung bilangan bulat.');
  if (n > 170) throw new Error('Nilai terlalu besar (maks. 170!).');
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

/* Normalisasi input manusiawi: × -> *, ÷ -> /, − -> -, π -> pi, √ -> sqrt, koma desimal -> titik */
export function normalisasiEkspresi(ekspresi = '') {
  return String(ekspresi || '')
    .replace(/×|·/g, '*')
    .replace(/÷/g, '/')
    .replace(/−|–/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√\s*(\d+(?:\.\d+)?)/g, 'sqrt($1)')
    .replace(/∛\s*\(/g, 'cbrt(')
    .replace(/∛\s*(\d+(?:\.\d+)?)/g, 'cbrt($1)')
    .replace(/,/g, '.')
    .replace(/\s+/g, '');
}

function tokenize(raw, ans = 0) {
  const s = normalisasiEkspresi(raw);
  if (!s) return [];
  const tokens = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];

    /* Angka (termasuk notasi ilmiah 1e-5 / 1E+3) */
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let adaTitik = false;
      while (i < s.length && (/[0-9]/.test(s[i]) || (s[i] === '.' && !adaTitik))) {
        if (s[i] === '.') adaTitik = true;
        numStr += s[i++];
      }
      if (i < s.length && (s[i] === 'e' || s[i] === 'E') && /[0-9+-]/.test(s[i + 1] || '')) {
        let peek = i + 1;
        let expStr = s[i];
        if (s[peek] === '+' || s[peek] === '-') expStr += s[peek++];
        let digit = '';
        while (peek < s.length && /[0-9]/.test(s[peek])) digit += s[peek++];
        if (digit) { numStr += expStr + digit; i = peek; }
      }
      const val = parseFloat(numStr);
      if (!Number.isFinite(val)) throw new Error('Angka tidak valid.');
      tokens.push({ t: 'num', v: val });
      continue;
    }

    /* Nama fungsi / konstanta */
    if (/[A-Za-z]/.test(ch)) {
      let word = '';
      while (i < s.length && /[A-Za-z0-9]/.test(s[i])) word += s[i++];
      const low = word.toLowerCase();
      if (low === 'ans') tokens.push({ t: 'num', v: Number(ans) || 0 });
      else if (low in KONSTANTA) tokens.push({ t: 'num', v: KONSTANTA[low] });
      else if (FUNGSI.has(low)) tokens.push({ t: 'fn', v: low });
      else throw new Error(`Simbol tidak dikenal: ${word}`);
      continue;
    }

    if (ch === '(') { tokens.push({ t: 'lp', v: '(' }); i++; continue; }
    if (ch === ')') { tokens.push({ t: 'rp', v: ')' }); i++; continue; }
    if (ch === '!' || ch === '%') { tokens.push({ t: 'post', v: ch }); i++; continue; }
    if ('+-*/^'.includes(ch)) { tokens.push({ t: 'op', v: ch }); i++; continue; }

    throw new Error(`Karakter tidak valid: ${ch}`);
  }

  /* Sisipkan perkalian implisit: 2(3), (2)(3), 3pi, 2sin(30), 5!2, 50%2 */
  const out = [];
  for (let k = 0; k < tokens.length; k++) {
    const cur = tokens[k];
    const prev = out[out.length - 1];
    if (prev) {
      const prevNilai = prev.t === 'num' || prev.t === 'rp' || prev.t === 'post';
      const curMulai = cur.t === 'num' || cur.t === 'lp' || cur.t === 'fn';
      if (prevNilai && curMulai) out.push({ t: 'op', v: '*' });
    }
    /* Deteksi unary minus / plus */
    if (cur.t === 'op' && (cur.v === '-' || cur.v === '+')) {
      const awal = !prev || prev.t === 'op' || prev.t === 'lp' || prev.t === 'fn';
      if (awal) {
        if (cur.v === '-') out.push({ t: 'op', v: 'u-' });
        continue;
      }
    }
    out.push(cur);
  }
  return out;
}

const PREC = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 3, 'u-': 4 };
const KANAN = new Set(['^', 'u-']);

/* Hitung ekspresi matematika aman.
   opsi: { sudut: 'deg'|'rad', ans: number }
   mengembalikan { ok: true, nilai, format } atau { ok: false, galat } */
export function hitungEkspresi(ekspresi, { sudut = 'deg', ans = 0, sci = false } = {}) {
  try {
    const mentah = String(ekspresi || '').trim();
    if (!mentah) return { ok: false, galat: '' };
    const tokens = tokenize(mentah, ans);
    if (!tokens.length) return { ok: false, galat: '' };

    /* Shunting-yard ke Reverse Polish Notation */
    const output = [];
    const stack = [];
    for (const tk of tokens) {
      if (tk.t === 'num') {
        output.push(tk);
      } else if (tk.t === 'fn') {
        stack.push(tk);
      } else if (tk.t === 'post') {
        output.push(tk);
      } else if (tk.t === 'op') {
        while (stack.length) {
          const top = stack[stack.length - 1];
          if (top.t === 'fn') {
            output.push(stack.pop());
          } else if (
            top.t === 'op' &&
            (PREC[top.v] > PREC[tk.v] || (PREC[top.v] === PREC[tk.v] && !KANAN.has(tk.v)))
          ) {
            output.push(stack.pop());
          } else break;
        }
        stack.push(tk);
      } else if (tk.t === 'lp') {
        stack.push(tk);
      } else if (tk.t === 'rp') {
        let ketemu = false;
        while (stack.length) {
          const top = stack.pop();
          if (top.t === 'lp') { ketemu = true; break; }
          output.push(top);
        }
        if (!ketemu) throw new Error('Tanda kurung tidak seimbang.');
        if (stack.length && stack[stack.length - 1].t === 'fn') output.push(stack.pop());
      }
    }
    while (stack.length) {
      const top = stack.pop();
      if (top.t === 'lp' || top.t === 'rp') throw new Error('Tanda kurung tidak seimbang.');
      output.push(top);
    }

    /* Deteksi pola persen kalkulator klasik: A + B% atau A - B% -> A ± (A * B / 100) */
    const keRad = x => (sudut === 'deg' ? (x * Math.PI) / 180 : x);
    const dariRad = r => (sudut === 'deg' ? (r * 180) / Math.PI : r);

    const st = [];
    for (let idx = 0; idx < output.length; idx++) {
      const tk = output[idx];
      if (tk.t === 'num') {
        st.push({ v: tk.v, persen: false });
      } else if (tk.t === 'post') {
        if (st.length < 1) throw new Error('Ekspresi tidak lengkap.');
        const a = st.pop();
        if (tk.v === '!') st.push({ v: faktorial(a.v), persen: false });
        else st.push({ v: a.v / 100, persen: true, rawPersen: a.v });
      } else if (tk.t === 'fn') {
        if (st.length < 1) throw new Error(`Argumen ${tk.v} kosong.`);
        const a = st.pop().v;
        let r;
        switch (tk.v) {
          case 'sin': {
            const rad = keRad(a);
            r = sudut === 'deg' && Math.abs(((a % 180) + 180) % 180) < 1e-12 ? 0 : Math.sin(rad);
            break;
          }
          case 'cos': {
            const rad = keRad(a);
            const mod = ((a % 180) + 180) % 180;
            r = sudut === 'deg' && Math.abs(mod - 90) < 1e-12 ? 0 : Math.cos(rad);
            break;
          }
          case 'tan': {
            if (sudut === 'deg') {
              const mod = ((a % 180) + 180) % 180;
              if (Math.abs(mod - 90) < 1e-10) throw new Error('Domain tidak valid (tan 90° tak terdefinisi).');
              if (Math.abs(mod) < 1e-12) { r = 0; break; }
            } else if (Math.abs(Math.cos(a)) < 1e-12) {
              throw new Error('Domain tidak valid (tan tak terdefinisi).');
            }
            r = Math.tan(keRad(a));
            break;
          }
          case 'asin':
            if (a < -1 || a > 1) throw new Error('Domain asin harus antara -1 dan 1.');
            r = dariRad(Math.asin(a));
            break;
          case 'acos':
            if (a < -1 || a > 1) throw new Error('Domain acos harus antara -1 dan 1.');
            r = dariRad(Math.acos(a));
            break;
          case 'atan': r = dariRad(Math.atan(a)); break;
          case 'sinh': r = Math.sinh(a); break;
          case 'cosh': r = Math.cosh(a); break;
          case 'tanh': r = Math.tanh(a); break;
          case 'log':
            if (a <= 0) throw new Error('Domain log harus lebih dari 0.');
            r = Math.log10(a);
            break;
          case 'ln':
            if (a <= 0) throw new Error('Domain ln harus lebih dari 0.');
            r = Math.log(a);
            break;
          case 'sqrt':
            if (a < 0) throw new Error('Akar kuadrat bilangan negatif tidak terdefinisi.');
            r = Math.sqrt(a);
            break;
          case 'cbrt': r = Math.cbrt(a); break;
          case 'abs': r = Math.abs(a); break;
          case 'exp': r = Math.exp(a); break;
          case 'pow10': r = Math.pow(10, a); break;
          case 'floor': r = Math.floor(a); break;
          case 'ceil': r = Math.ceil(a); break;
          default: throw new Error(`Fungsi tidak dikenal: ${tk.v}`);
        }
        if (!Number.isFinite(r)) throw new Error('Hasil di luar batas numerik.');
        st.push({ v: r, persen: false });
      } else if (tk.t === 'op') {
        if (tk.v === 'u-') {
          if (st.length < 1) throw new Error('Ekspresi tidak lengkap.');
          const a = st.pop();
          st.push({ v: -a.v, persen: false });
          continue;
        }
        if (st.length < 2) throw new Error('Ekspresi tidak lengkap.');
        const b = st.pop();
        const a = st.pop();
        let r;
        switch (tk.v) {
          case '+': r = b.persen ? a.v + (a.v * b.v) : a.v + b.v; break;
          case '-': r = b.persen ? a.v - (a.v * b.v) : a.v - b.v; break;
          case '*': r = a.v * b.v; break;
          case '/':
            if (Math.abs(b.v) < 1e-18) throw new Error('Pembagian dengan nol tidak diperbolehkan.');
            r = a.v / b.v;
            break;
          case '^':
            r = Math.pow(a.v, b.v);
            if (!Number.isFinite(r)) throw new Error('Hasil pangkat tidak valid atau terlalu besar.');
            break;
          default: throw new Error('Operator tidak dikenal.');
        }
        st.push({ v: r, persen: false });
      }
    }

    if (st.length !== 1) throw new Error('Ekspresi tidak lengkap.');
    const nilai = rapikanPresisi(st[0].v);
    if (!Number.isFinite(nilai)) throw new Error('Hasil di luar batas numerik.');
    return {
      ok: true,
      nilai,
      format: formatAngka(nilai, { lokal: true, sci }),
    };
  } catch (e) {
    return { ok: false, galat: e?.message || 'Ekspresi tidak valid.' };
  }
}
