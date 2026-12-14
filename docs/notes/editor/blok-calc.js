/* C3.5 · Blok Kalkulator & Konverter Pintar Inline (/calc — ala Soulver / Numi, 100% Offline & Aman):
   - Parser ekspresi matematika recursive-descent murni (TANPA eval / Function!).
   - Bahasa natural: "kopi 28rb + makan 45.000 * 2" -> "Rp 118.000"
   - Persen natural: "15% dari 2.400.000", "200rb + 10%", "500rb - 20%"
   - Variabel lintas baris: "gaji = 8jt", "tabung = 20% dari gaji", "sisa = gaji - tabung"
   - Agregasi otomatis: "total" / "sum", "rata" / "avg"
   - Konversi satuan: panjang (km/m/cm/mm/mil/ft/in), berat (kg/g/mg/lb/oz),
     suhu (C/F/K), data (TB/GB/MB/KB), waktu (hari/jam/mnt/dtk), & mata uang lokal. */

import { esc } from '../../core/dom.js?v=20261214160244';
import { t as tr } from '../../core/i18n.js?v=20261214160244';

/* Faktor konversi terhadap satuan dasar per kategori */
const SATUAN = {
  panjang: {
    mm: 0.001, cm: 0.01, m: 1, km: 1000,
    in: 0.0254, inci: 0.0254, ft: 0.3048, kaki: 0.3048,
    yd: 0.9144, mil: 1609.344, mi: 1609.344,
  },
  berat: {
    mg: 0.001, g: 1, gr: 1, gram: 1, ons: 100, kg: 1000, ton: 1_000_000,
    oz: 28.349523125, lb: 453.59237, lbs: 453.59237,
  },
  waktu: {
    dtk: 1, detik: 1, s: 1, sec: 1,
    mnt: 60, menit: 60, min: 60,
    jam: 3600, h: 3600, hr: 3600,
    hari: 86400, d: 86400, day: 86400,
    minggu: 604800, wk: 604800,
  },
  data: {
    b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4,
  },
};

/* Kurs referensi lokal offline terhadap 1 IDR (mudah diperbarui, tidak butuh jaringan) */
export const KURS_LOKAL_IDR = Object.freeze({
  idr: 1, rp: 1, rupiah: 1,
  usd: 16200, $: 16200,
  eur: 17500, '€': 17500,
  jpy: 108, yen: 108, '¥': 108,
  sgd: 12100,
  myr: 3650, rm: 3650,
  gbp: 20500, '£': 20500,
  aud: 10500,
});

function cariKategoriSatuan(u) {
  const k = String(u || '').toLowerCase();
  if (['c', '°c', 'celcius', 'celsius', 'f', '°f', 'fahrenheit', 'k', 'kelvin'].includes(k)) return 'suhu';
  if (k in KURS_LOKAL_IDR) return 'uang';
  for (const [kat, peta] of Object.entries(SATUAN)) {
    if (k in peta) return kat;
  }
  return '';
}

function normalSuhu(u) {
  const k = String(u || '').toLowerCase().replace('°', '');
  if (k.startsWith('c')) return 'C';
  if (k.startsWith('f')) return 'F';
  if (k.startsWith('k')) return 'K';
  return '';
}

function konversiNilai(nilai, dari, ke) {
  const katA = cariKategoriSatuan(dari);
  const katB = cariKategoriSatuan(ke);
  if (!katA || katA !== katB) return null;
  if (katA === 'suhu') {
    const a = normalSuhu(dari), b = normalSuhu(ke);
    let c = nilai;
    if (a === 'F') c = (nilai - 32) * 5 / 9;
    else if (a === 'K') c = nilai - 273.15;
    if (b === 'C') return { nilai: c, unit: '°C' };
    if (b === 'F') return { nilai: c * 9 / 5 + 32, unit: '°F' };
    return { nilai: c + 273.15, unit: 'K' };
  }
  if (katA === 'uang') {
    const idr = nilai * KURS_LOKAL_IDR[dari.toLowerCase()];
    const out = idr / KURS_LOKAL_IDR[ke.toLowerCase()];
    const uOut = ke.toUpperCase() === 'RP' || ke.toUpperCase() === 'RUPIAH' ? 'IDR' : ke.toUpperCase();
    return { nilai: out, unit: uOut, uang: true };
  }
  const peta = SATUAN[katA];
  const dasar = nilai * peta[dari.toLowerCase()];
  return { nilai: dasar / peta[ke.toLowerCase()], unit: ke };
}

/* Parse literal angka gaya Indonesia/internasional + suffix rb/jt/m/k */
export function parseAngkaPintar(raw) {
  let s = String(raw || '').trim().toLowerCase();
  if (!s) return NaN;
  let mult = 1;
  if (/(ribu|rb|k)$/.test(s)) { mult = 1000; s = s.replace(/(ribu|rb|k)$/, ''); }
  else if (/(juta|jt)$/.test(s)) { mult = 1_000_000; s = s.replace(/(juta|jt)$/, ''); }
  else if (/(miliar|milyar)$/.test(s)) { mult = 1_000_000_000; s = s.replace(/(miliar|milyar)$/, ''); }
  s = s.trim();
  /* Format ribuan titik gaya Indonesia: "2.400.000" atau "45.000" atau "1.250,5" */
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d+,\d+$/.test(s)) {
    s = s.replace(',', '.');
  } else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) {
    s = s.replace(/,/g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n * mult : NaN;
}

/* Format hasil agar ramah dibaca */
export function formatHasilCalc(nilai, opsi = {}) {
  if (!Number.isFinite(nilai)) return '';
  const unit = opsi.unit || '';
  const abs = Math.abs(nilai);
  const bulat = Math.abs(nilai - Math.round(nilai)) < 1e-9;
  const maksDes = opsi.uang && (unit === 'IDR' || unit === 'Rp' || unit === 'JPY')
    ? 0 : (bulat ? 0 : (abs >= 100 ? 2 : 4));
  const angka = nilai.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maksDes,
  });
  if (unit === 'Rp' || unit === 'IDR') return `Rp ${angka}`;
  if (unit === 'USD') return `$${angka}`;
  if (unit === 'EUR') return `€${angka}`;
  if (unit === 'JPY') return `¥${angka}`;
  if (unit) return `${angka} ${unit}`;
  return angka;
}

/* Tokenizer & Parser ekspresi aritmatika aman (tanpa eval) */
function tokenisasi(ekspresi, vars) {
  const tokens = [];
  let i = 0;
  const s = ekspresi;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if ('+-*/^()%'.includes(ch)) {
      tokens.push({ t: 'op', v: ch });
      i++; continue;
    }
    if (ch === '×' || ch === 'x' && /\d/.test(s[i - 1] || '') && /\d/.test(s[i + 1] || '')) {
      tokens.push({ t: 'op', v: '*' });
      i++; continue;
    }
    if (ch === '÷') { tokens.push({ t: 'op', v: '/' }); i++; continue; }
    if (ch === '−' || ch === '–') { tokens.push({ t: 'op', v: '-' }); i++; continue; }
    /* Angka (termasuk titik ribuan/desimal & suffix rb/jt/k) */
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(s[i + 1] || ''))) {
      let j = i;
      while (j < s.length && /[\d.,]/.test(s[j])) j++;
      const mSuf = s.slice(j).match(/^(miliar|milyar|ribu|juta|rb|jt|k)\b/i);
      if (mSuf) j += mSuf[0].length;
      const val = parseAngkaPintar(s.slice(i, j));
      if (!Number.isFinite(val)) return null;
      tokens.push({ t: 'num', v: val });
      i = j; continue;
    }
    /* Kata / variabel (diabaikan bila bukan variabel dikenal — mendukung bahasa natural seperti "kopi 28rb + makan 45rb") */
    if (/[a-zA-Z_\u00C0-\u024F]/.test(ch)) {
      let j = i;
      while (j < s.length && /[a-zA-Z0-9_\u00C0-\u024F]/.test(s[j])) j++;
      const kata = s.slice(i, j).toLowerCase();
      if (kata === 'dari' || kata === 'of') {
        tokens.push({ t: 'kw', v: 'dari' });
      } else if (kata === 'plus' || kata === 'tambah') {
        tokens.push({ t: 'op', v: '+' });
      } else if (kata === 'minus' || kata === 'kurang') {
        tokens.push({ t: 'op', v: '-' });
      } else if (kata === 'kali') {
        tokens.push({ t: 'op', v: '*' });
      } else if (kata === 'bagi') {
        tokens.push({ t: 'op', v: '/' });
      } else if (kata in vars) {
        tokens.push({ t: 'num', v: vars[kata] });
      }
      /* Kata label non-variabel seperti "kopi", "makan", "rp" dilewati halus */
      i = j; continue;
    }
    /* Simbol mata uang $ / € / ¥ / Rp di depan angka */
    if ('$€¥£'.includes(ch)) { i++; continue; }
    /* Karakter lain (seperti ':', ';') diabaikan */
    i++;
  }
  return tokens;
}

function evaluasiToken(tokens) {
  if (!tokens || !tokens.length) return NaN;
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function parseAddSub() {
    let kiri = parseMulDiv();
    while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = next().v;
      const kanan = parseMulDiv();
      /* Dukungan "200rb + 10%" / "500rb - 20%": bila kanan ditandai _isPct */
      if (typeof kanan === 'object' && kanan._pct) {
        kiri = op === '+' ? kiri * (1 + kanan.v / 100) : kiri * (1 - kanan.v / 100);
      } else {
        const kv = typeof kanan === 'object' ? kanan.v : kanan;
        kiri = op === '+' ? kiri + kv : kiri - kv;
      }
    }
    return kiri;
  }

  function parseMulDiv() {
    let kiri = parsePow();
    while (peek() && ((peek().t === 'op' && (peek().v === '*' || peek().v === '/')) || (peek().t === 'kw' && peek().v === 'dari'))) {
      const tok = next();
      const kanan = parsePow();
      const kv = typeof kanan === 'object' ? (kanan._pct ? kanan.v / 100 : kanan.v) : kanan;
      if (tok.t === 'kw') {
        const lv = typeof kiri === 'object' && kiri._pct ? kiri.v / 100 : (typeof kiri === 'object' ? kiri.v : kiri);
        kiri = lv * kv;
      } else {
        const lv = typeof kiri === 'object' ? (kiri._pct ? kiri.v / 100 : kiri.v) : kiri;
        kiri = tok.v === '*' ? lv * kv : (kv === 0 ? NaN : lv / kv);
      }
    }
    return kiri;
  }

  function parsePow() {
    let basis = parseUnary();
    if (peek() && peek().t === 'op' && peek().v === '^') {
      next();
      const eks = parsePow();
      const bv = typeof basis === 'object' ? basis.v : basis;
      const ev = typeof eks === 'object' ? eks.v : eks;
      return Math.pow(bv, ev);
    }
    return basis;
  }

  function parseUnary() {
    if (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = next().v;
      const v = parseUnary();
      const nv = typeof v === 'object' ? v.v : v;
      return op === '-' ? -nv : nv;
    }
    return parsePrimary();
  }

  function parsePrimary() {
    const t = peek();
    if (!t) return NaN;
    if (t.t === 'num') {
      next();
      if (peek() && peek().t === 'op' && peek().v === '%') {
        next();
        return { _pct: true, v: t.v };
      }
      return t.v;
    }
    if (t.t === 'op' && t.v === '(') {
      next();
      const val = parseAddSub();
      if (peek() && peek().t === 'op' && peek().v === ')') next();
      const nv = typeof val === 'object' ? (val._pct ? val.v / 100 : val.v) : val;
      if (peek() && peek().t === 'op' && peek().v === '%') {
        next();
        return { _pct: true, v: nv };
      }
      return nv;
    }
    return NaN;
  }

  const res = parseAddSub();
  if (pos < tokens.length) return NaN;
  if (typeof res === 'object') return res._pct ? res.v / 100 : res.v;
  return res;
}

/** Evaluasi satu baris kalkulator pintar. */
export function evaluasiBarisCalc(baris, konteks = { vars: {}, riwayat: [] }) {
  const asli = String(baris || '');
  const trim = asli.trim();
  if (!trim || trim.startsWith('//') || trim.startsWith('#')) {
    return { baris: asli, nilai: null, tampilan: '', komentar: true };
  }

  const vars = konteks.vars || {};
  const riwayat = konteks.riwayat || [];
  let namaVar = '';
  let ekspresi = trim;

  /* Cek penugasan variabel: "tabung = 20% dari gaji" */
  const mAssign = /^([a-zA-Z_\u00C0-\u024F][a-zA-Z0-9_\u00C0-\u024F]*)\s*=\s*(.+)$/.exec(trim);
  if (mAssign) {
    namaVar = mAssign[1].toLowerCase();
    ekspresi = mAssign[2].trim();
  }

  /* Agregasi kata kunci "total" / "sum" / "rata" / "avg" */
  const low = ekspresi.toLowerCase();
  if (low === 'total' || low === 'sum' || low === 'jumlah') {
    const sum = riwayat.reduce((a, x) => a + x.nilai, 0);
    const pakaiRp = riwayat.some(x => x.uang);
    if (namaVar) vars[namaVar] = sum;
    return { baris: asli, nilai: sum, uang: pakaiRp, tampilan: formatHasilCalc(sum, { unit: pakaiRp ? 'Rp' : '', uang: pakaiRp }) };
  }
  if (low === 'rata' || low === 'rata-rata' || low === 'avg' || low === 'average') {
    const avg = riwayat.length ? riwayat.reduce((a, x) => a + x.nilai, 0) / riwayat.length : 0;
    const pakaiRp = riwayat.some(x => x.uang);
    if (namaVar) vars[namaVar] = avg;
    return { baris: asli, nilai: avg, uang: pakaiRp, tampilan: formatHasilCalc(avg, { unit: pakaiRp ? 'Rp' : '', uang: pakaiRp }) };
  }

  /* Konversi satuan / mata uang: "<nilai/ekspresi> <unitA> ke/to/in <unitB>" */
  const mKonv = /^(.+?)\s*([°a-zA-Z$€¥£]+)\s+(?:ke|to|in|->)\s+([°a-zA-Z$€¥£]+)$/i.exec(ekspresi);
  if (mKonv) {
    const kiriRaw = mKonv[1].trim();
    const uDari = mKonv[2].trim();
    const uKe = mKonv[3].trim();
    if (cariKategoriSatuan(uDari) && cariKategoriSatuan(uKe)) {
      const tokKiri = tokenisasi(kiriRaw, vars);
      const valKiri = evaluasiToken(tokKiri);
      if (Number.isFinite(valKiri)) {
        const konv = konversiNilai(valKiri, uDari, uKe);
        if (konv) {
          if (namaVar) vars[namaVar] = konv.nilai;
          return {
            baris: asli,
            nilai: konv.nilai,
            unit: konv.unit,
            uang: !!konv.uang,
            tampilan: formatHasilCalc(konv.nilai, { unit: konv.unit, uang: !!konv.uang }),
          };
        }
      }
    }
  }
  /* Bentuk simbol di depan angka: "$49 ke IDR" atau "€10 to rp" */
  const mSimbol = /^([$€¥£])\s*([\d.,]+(?:rb|jt|k)?)\s+(?:ke|to|in|->)\s+([a-zA-Z$€¥£]+)$/i.exec(ekspresi);
  if (mSimbol) {
    const val = parseAngkaPintar(mSimbol[2]);
    const konv = Number.isFinite(val) ? konversiNilai(val, mSimbol[1], mSimbol[3]) : null;
    if (konv) {
      if (namaVar) vars[namaVar] = konv.nilai;
      return {
        baris: asli,
        nilai: konv.nilai,
        unit: konv.unit,
        uang: true,
        tampilan: formatHasilCalc(konv.nilai, { unit: konv.unit, uang: true }),
      };
    }
  }

  /* Ekspresi aritmatika & bahasa natural */
  const adaRp = /\b(rp|idr|rupiah)\b|\d+(rb|jt|ribu|juta)\b/i.test(ekspresi);
  const tokens = tokenisasi(ekspresi, vars);
  if (!tokens || !tokens.some(t => t.t === 'num')) {
    return { baris: asli, nilai: null, tampilan: '' };
  }
  const val = evaluasiToken(tokens);
  if (!Number.isFinite(val)) return { baris: asli, nilai: null, tampilan: '' };
  if (namaVar) vars[namaVar] = val;
  const item = {
    baris: asli,
    nilai: val,
    uang: adaRp,
    tampilan: formatHasilCalc(val, { unit: adaRp ? 'Rp' : '', uang: adaRp }),
  };
  riwayat.push(item);
  return item;
}

/** Evaluasi blok multi-baris kalkulator pintar. */
export function evaluasiDokumenCalc(teks) {
  const konteks = { vars: {}, riwayat: [] };
  const barisList = String(teks || '').split('\n');
  const hasil = barisList.map(b => evaluasiBarisCalc(b, konteks));
  const terakhir = [...hasil].reverse().find(h => h.nilai !== null && h.tampilan);
  return { hasil, ringkas: terakhir ? terakhir.tampilan : '', konteks };
}

export const CONTOH_CALC = `kopi 28rb + makan 45rb * 2
diskon = 15% dari 118rb
118rb - diskon
$25 ke IDR
12 km ke mil`;

export function renderIsiCalcHtml(teks) {
  const { hasil } = evaluasiDokumenCalc(teks);
  return hasil.map(h => `<div class="calc-row${h.komentar ? ' calc-cmt' : ''}">
    <span class="calc-expr">${esc(h.baris || ' ')}</span>
    <span class="calc-res">${esc(h.tampilan)}</span>
  </div>`).join('');
}

export function renderHtmlBlokCalc(teks = CONTOH_CALC) {
  const isi = String(teks || '');
  const { ringkas } = evaluasiDokumenCalc(isi);
  return `<div class="calc-hd" contenteditable="false">
      <span class="calc-lbl">∑ ${esc(tr('Kalkulator pintar'))}</span>
      <span class="calc-sum" data-calc-sum>${esc(ringkas)}</span>
      <button type="button" class="calc-btn" data-calc-edit>${esc(tr('Sunting'))}</button>
    </div>
    <div class="calc-view" data-calc-view contenteditable="false">${renderIsiCalcHtml(isi)}</div>
    <textarea class="calc-ta" data-calc-ta hidden spellcheck="false" rows="5" placeholder="${esc(tr('Contoh: kopi 28rb + makan 45rb, 15% dari 2jt, $25 ke IDR…'))}">${esc(isi)}</textarea>`;
}
