/* Sandbox Hitung & Analisis Deterministik (0 dependensi, 100% bebas eval/Function).
   Dipakai oleh tool `hitung_presisi`, `analisis_tanggal`, dan verifikasi mandiri Maou
   agar perhitungan angka, persen, bunga majemuk, tanggal, & statistik tidak pernah ditebak LLM. */

function parseAngkaLokal(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return NaN;
  /* Format ribuan Indonesia: multi-titik (1.500.000), atau titik tunggal diikuti 000/500 (15.000, 2.500), atau dengan koma desimal (12.500,50) */
  if (/^-?[1-9]\d{0,2}(?:\.\d{3}){2,}(?:,\d+)?$/.test(s)
    || /^-?[1-9]\d{0,2}(?:\.\d{3})+,\d+$/.test(s)
    || /^-?[1-9]\d{0,2}\.\d00$/.test(s)) {
    return Number(s.replace(/\./g, '').replace(',', '.'));
  }
  if (/^-?\d+,\d+$/.test(s)) return Number(s.replace(',', '.'));
  return Number(s);
}

/* ── Parser Ekspresi Matematika Rekursif-Turun (aman, mendukung + - * / ^ % tanda kurung) ── */
function tokenisasiAngka(ekspresi = '') {
  const s = String(ekspresi || '')
    .replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-')
    /* Multi-titik ribuan (1.500.000) & titik tunggal ribuan bulat (15.000, 2.500) -> integer;
       desimal seperti 0.125, 3.141, 2.718 tetap desimal! */
    .replace(/(?<![0-9.])([1-9]\d{0,2}(?:\.\d{3}){2,})(?!\d)/g, m => m.replace(/\./g, ''))
    .replace(/(?<![0-9.])([1-9]\d{0,2}\.\d00)(?![0-9.])/g, m => m.replace(/\./g, ''))
    .replace(/(\d),(\d+)/g, '$1.$2')         // 2,5 -> 2.5
    .replace(/\s+/g, '');
  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < s.length && /[0-9.]/.test(s[i])) num += s[i++];
      if (s[i] === '%') {
        i++;
        tokens.push({ t: 'num', v: Number(num) / 100 });
      } else {
        const val = Number(num);
        if (!Number.isFinite(val)) throw new Error('Angka tidak valid');
        tokens.push({ t: 'num', v: val });
      }
      continue;
    }
    if ('+-*/^()'.includes(ch)) {
      tokens.push({ t: ch });
      i++;
      continue;
    }
    throw new Error(`Karakter tidak dikenali: ${ch}`);
  }
  return tokens;
}

export function hitungMatematikaAman(ekspresi = '') {
  const bersih = String(ekspresi || '').trim();
  if (!bersih || bersih.length > 160) return { ok: false, galat: 'Ekspresi kosong atau terlalu panjang.' };
  // Pola cepat: "15% dari 240000" / "15% of 240"
  const mPersen = bersih.match(/^(-?[\d.,]+)\s*%\s*(?:dari|of)\s*(-?[\d.,]+)$/i);
  if (mPersen) {
    const p = parseAngkaLokal(mPersen[1]);
    const b = parseAngkaLokal(mPersen[2]);
    if (Number.isFinite(p) && Number.isFinite(b)) {
      const hasil = Math.round(((p / 100) * b) * 1e6) / 1e6;
      return { ok: true, ekspresi: bersih, hasil };
    }
  }
  try {
    const tokens = tokenisasiAngka(bersih);
    if (!tokens.length) return { ok: false, galat: 'Ekspresi kosong.' };
    let pos = 0;
    const peek = () => tokens[pos];
    const next = () => tokens[pos++];

    function parseExpr() {
      let left = parseTerm();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        const op = next().t;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }
    function parseTerm() {
      let left = parsePower();
      while (peek() && (peek().t === '*' || peek().t === '/')) {
        const op = next().t;
        const right = parsePower();
        if (op === '/' && right === 0) throw new Error('Pembagian dengan nol');
        left = op === '*' ? left * right : left / right;
      }
      return left;
    }
    function parsePower() {
      let base = parseUnary();
      if (peek() && peek().t === '^') {
        next();
        const exp = parsePower();
        if (Math.abs(exp) > 100) throw new Error('Pangkat terlalu besar');
        base = Math.pow(base, exp);
      }
      return base;
    }
    function parseUnary() {
      if (peek() && peek().t === '-') { next(); return -parseUnary(); }
      if (peek() && peek().t === '+') { next(); return parseUnary(); }
      const tok = peek();
      if (!tok) throw new Error('Ekspresi tidak lengkap');
      if (tok.t === 'num') { next(); return tok.v; }
      if (tok.t === '(') {
        next();
        const val = parseExpr();
        if (!peek() || peek().t !== ')') throw new Error('Kurung tidak tertutup');
        next();
        return val;
      }
      throw new Error('Sintaks tidak valid');
    }

    const raw = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(raw)) throw new Error('Ekspresi tidak valid');
    const hasil = Math.round(raw * 1e6) / 1e6;
    return { ok: true, ekspresi: bersih, hasil };
  } catch (e) {
    return { ok: false, galat: e?.message || 'Gagal menghitung ekspresi.' };
  }
}

export function hitungStatistikDaftar(daftar = []) {
  const nums = (Array.isArray(daftar) ? daftar : [])
    .map(Number)
    .filter(n => Number.isFinite(n));
  if (!nums.length) return { ok: false, galat: 'Tidak ada angka valid.' };
  const urut = [...nums].sort((a, b) => a - b);
  const jumlah = urut.length;
  const total = nums.reduce((a, b) => a + b, 0);
  const rata = total / jumlah;
  const tengah = Math.floor(jumlah / 2);
  const median = jumlah % 2 ? urut[tengah] : (urut[tengah - 1] + urut[tengah]) / 2;
  return {
    ok: true,
    jumlah,
    total: Math.round(total * 1e6) / 1e6,
    rata: Math.round(rata * 1e6) / 1e6,
    median: Math.round(median * 1e6) / 1e6,
    min: urut[0],
    max: urut[jumlah - 1],
  };
}

export function hitungTanggalDeterministik({ dari = '', ke = '', tambahHari = null } = {}) {
  const parseIso = s => {
    const m = String(s || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) return null;
    return d;
  };
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const sekarang = new Date();
  const base = dari ? parseIso(dari) : new Date(Date.UTC(sekarang.getFullYear(), sekarang.getMonth(), sekarang.getDate()));
  if (!base) return { ok: false, galat: 'Format tanggal awal harus YYYY-MM-DD.' };

  if (Number.isFinite(Number(tambahHari)) && tambahHari !== null && tambahHari !== '') {
    const n = Math.round(Number(tambahHari));
    const tujuan = new Date(base.getTime() + n * 86400000);
    const iso = tujuan.toISOString().slice(0, 10);
    return { ok: true, mode: 'tambah', awal: base.toISOString().slice(0, 10), hari: n, hasil: iso, namaHari: HARI[tujuan.getUTCDay()] };
  }
  const target = parseIso(ke);
  if (!target) return { ok: false, galat: 'Format tanggal tujuan harus YYYY-MM-DD.' };
  const selisihHari = Math.round((target.getTime() - base.getTime()) / 86400000);
  return {
    ok: true,
    mode: 'selisih',
    awal: base.toISOString().slice(0, 10),
    tujuan: target.toISOString().slice(0, 10),
    selisihHari,
    namaHariTujuan: HARI[target.getUTCDay()],
  };
}

export function validasiJsonAtauRegex({ mode = 'json', teks = '', pola = '' } = {}) {
  if (mode === 'regex') {
    const p = String(pola || '');
    if (p.length > 200) return { ok: true, mode: 'regex', valid: false, galat: 'Pola regex terlalu panjang (maks 200 karakter).' };
    try {
      const re = new RegExp(p, 'i');
      const cocok = re.test(String(teks || '').slice(0, 4000));
      return { ok: true, mode: 'regex', valid: true, cocok };
    } catch (e) {
      return { ok: true, mode: 'regex', valid: false, galat: e?.message || 'Regex tidak valid' };
    }
  }
  try {
    const obj = JSON.parse(String(teks || ''));
    const kunci = obj && typeof obj === 'object' ? Object.keys(obj).slice(0, 12) : [];
    return { ok: true, mode: 'json', valid: true, tipe: Array.isArray(obj) ? 'array' : typeof obj, kunci };
  } catch (e) {
    return { ok: true, mode: 'json', valid: false, galat: e?.message || 'JSON tidak valid' };
  }
}

export function hitungBungaMajemuk({ pokok = 0, persenTahunan = 0, tahun = 1 } = {}) {
  const p = Number(pokok);
  const r = Number(persenTahunan) / 100;
  const t = Number(tahun);
  if (!Number.isFinite(p) || p < 0 || !Number.isFinite(r) || !Number.isFinite(t) || t < 0 || t > 100) {
    return { ok: false, galat: 'Parameter bunga majemuk tidak valid.' };
  }
  const akhir = Math.round(p * Math.pow(1 + r, t) * 100) / 100;
  return { ok: true, pokok: p, persenTahunan: Number(persenTahunan), tahun: t, akhir, bunga: Math.round((akhir - p) * 100) / 100 };
}
