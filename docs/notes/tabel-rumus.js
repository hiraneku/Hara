/* MB2 + C3.14 · Logika murni tabel lanjutan & Spreadsheet V2:
   Tanpa DOM. Dipakai oleh note-model.js, blok-modern.js, & fitur-lanjutan-ui.js.

   Rumus (sel yang teksnya diawali "="):
     - Angka, string literal ("..."), referensi sel (A1), rentang (A1:B3)
     - Aritmatika (+ − * / kurung) & perbandingan (= <> != < <= > >=)
     - Fungsi: SUM · AVERAGE (AVG) · MIN · MAX · COUNT ·
       IF · ROUND · ABS · FLOOR · CEIL · SUMIF · COUNTIF · CONCAT · DATEDIF
   Galat: #RUMUS! (sintaks), #REF! (di luar tabel), #DIV/0!, #NILAI!, #SIKLUS!. */

/* ── alamat & angka ── */

export const kolomHuruf = i => {
  let s = '', n = i + 1;
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
};

/* 'B3' → { c: 1, r: 2 } (r 0-based). Null bila bukan alamat. */
export function parseAlamat(teks) {
  const m = /^([A-Z]{1,3})(\d{1,4})$/.exec(String(teks || '').toUpperCase());
  if (!m) return null;
  let c = 0;
  for (const ch of m[1]) c = c * 26 + (ch.charCodeAt(0) - 64);
  return { c: c - 1, r: Number(m[2]) - 1 };
}

/* Angka dari teks sel, atau null. Mendukung koma sebagai desimal. */
export function angkaSel(teks) {
  const t = String(teks ?? '').trim().replace(/\s+/g, '');
  if (!/^-?\d+([.,]\d+)?$/.test(t)) return null;
  const v = parseFloat(t.replace(',', '.'));
  return Number.isFinite(v) ? v : null;
}

export const adalahRumus = teks => String(teks ?? '').trim().startsWith('=');

/* Format hasil: string apa adanya; angka bulat apa adanya; pecahan maks 6 desimal. */
export function formatHasil(v) {
  if (typeof v === 'string') return v;
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (!Number.isFinite(v)) return '#NILAI!';
  if (Number.isInteger(v)) return String(v);
  return String(Math.round(v * 1e6) / 1e6);
}

/* ── tokenizer & parser rumus ── */

class GalatRumus extends Error {
  constructor(kode) { super(kode); this.kode = kode; }
}

function tokenkan(src) {
  const toks = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '"') {
      let j = i + 1, buf = '';
      while (j < src.length && src[j] !== '"') {
        if (src[j] === '\\' && j + 1 < src.length) { buf += src[j + 1]; j += 2; continue; }
        buf += src[j++];
      }
      if (j >= src.length) throw new GalatRumus('#RUMUS!');
      toks.push({ t: 'str', v: buf });
      i = j + 1;
      continue;
    }
    const op2 = src.slice(i, i + 2);
    if (op2 === '<=' || op2 === '>=' || op2 === '<>' || op2 === '!=') {
      toks.push({ t: 'cmp', v: op2 === '!=' ? '<>' : op2 });
      i += 2;
      continue;
    }
    if (ch === '=' || ch === '<' || ch === '>') {
      toks.push({ t: 'cmp', v: ch });
      i++;
      continue;
    }
    if ('+-*/(),:'.includes(ch)) { toks.push({ t: ch }); i++; continue; }
    const num = /^\d+(\.\d+)?/.exec(src.slice(i));
    if (num) { toks.push({ t: 'num', v: parseFloat(num[0]) }); i += num[0].length; continue; }
    const id = /^[A-Za-z][A-Za-z0-9]*/.exec(src.slice(i));
    if (id) { toks.push({ t: 'id', v: id[0].toUpperCase() }); i += id[0].length; continue; }
    throw new GalatRumus('#RUMUS!');
  }
  return toks;
}

const FUNGSI_NUM = {
  SUM: v => v.reduce((a, b) => a + b, 0),
  AVERAGE: v => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : (() => { throw new GalatRumus('#DIV/0!'); })()),
  AVG: null,
  MIN: v => (v.length ? Math.min(...v) : 0),
  MAX: v => (v.length ? Math.max(...v) : 0),
  COUNT: v => v.length,
};
FUNGSI_NUM.AVG = FUNGSI_NUM.AVERAGE;

const FUNGSI_KHUSUS = new Set(['IF', 'ROUND', 'ABS', 'FLOOR', 'CEIL', 'SUMIF', 'COUNTIF', 'CONCAT', 'DATEDIF']);

function keAngka(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string') {
    const n = angkaSel(v);
    if (n !== null) return n;
  }
  throw new GalatRumus('#NILAI!');
}

function cocokKriteria(nilaiMentah, nilaiAngka, kriteria) {
  const kStr = String(kriteria ?? '').trim();
  const mOp = /^(<=|>=|<>|!=|=|<|>)\s*(.+)$/.exec(kStr);
  if (mOp) {
    const op = mOp[1] === '!=' ? '<>' : mOp[1];
    const targetAng = angkaSel(mOp[2]);
    if (targetAng !== null) {
      if (nilaiAngka === null) return false;
      if (op === '=') return nilaiAngka === targetAng;
      if (op === '<>') return nilaiAngka !== targetAng;
      if (op === '<') return nilaiAngka < targetAng;
      if (op === '<=') return nilaiAngka <= targetAng;
      if (op === '>') return nilaiAngka > targetAng;
      if (op === '>=') return nilaiAngka >= targetAng;
    }
    const a = String(nilaiMentah ?? '').trim().toLowerCase();
    const b = mOp[2].trim().toLowerCase();
    return op === '<>' ? a !== b : a === b;
  }
  if (typeof kriteria === 'number') return nilaiAngka !== null && nilaiAngka === kriteria;
  const kAng = angkaSel(kStr);
  if (kAng !== null && nilaiAngka !== null) return nilaiAngka === kAng;
  return String(nilaiMentah ?? '').trim().toLowerCase() === kStr.toLowerCase();
}

function parseTanggalIso(v) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(v ?? '').trim());
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/* Evaluasi satu rumus terhadap matriks `rows` (baris 0 = header). */
function evaluasi(src, rows, nilaiSel, mentahSel, kosongSel) {
  const toks = tokenkan(src.trim().replace(/^=/, ''));
  let p = 0;
  const lihat = () => toks[p];
  const ambil = t => { if (!toks[p] || (t && toks[p].t !== t)) throw new GalatRumus('#RUMUS!'); return toks[p++]; };

  const maksKol = rows.length ? Math.max(...rows.map(x => x.length)) : 0;
  const alamat = (teks) => {
    const a = parseAlamat(teks);
    if (!a) throw new GalatRumus('#RUMUS!');
    if (a.r < 0 || a.r >= rows.length || a.c < 0 || a.c >= maksKol) throw new GalatRumus('#REF!');
    return a;
  };

  /* Rentang sel mentah & numerik */
  const daftarSelRentang = (a, b) => {
    const r1 = Math.min(a.r, b.r), r2 = Math.max(a.r, b.r);
    const c1 = Math.min(a.c, b.c), c2 = Math.max(a.c, b.c);
    const out = [];
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) {
      if (r < 0 || r >= rows.length || c < 0 || c >= maksKol) throw new GalatRumus('#REF!');
      out.push({ r, c, num: nilaiSel(r, c), raw: mentahSel(r, c) });
    }
    return out;
  };

  let perbandingan;

  const bacaArgumenMentah = () => {
    const awal = toks[p];
    if (awal && awal.t === 'id' && toks[p + 1] && toks[p + 1].t === ':') {
      p += 2;
      const akhir = ambil('id');
      return { jenis: 'rentang', sel: daftarSelRentang(alamat(awal.v), alamat(akhir.v)) };
    }
    return { jenis: 'nilai', v: perbandingan() };
  };

  const jalankanFungsiKhusus = (nama, args) => {
    if (nama === 'IF') {
      if (args.length < 2 || args.length > 3) throw new GalatRumus('#RUMUS!');
      const kond = args[0].v;
      const benar = typeof kond === 'boolean' ? kond : (typeof kond === 'number' ? kond !== 0 : Boolean(kond));
      return benar ? args[1].v : (args[2] ? args[2].v : false);
    }
    if (nama === 'ROUND') {
      if (args.length < 1 || args.length > 2) throw new GalatRumus('#RUMUS!');
      const x = keAngka(args[0].v);
      const d = args[1] ? Math.round(keAngka(args[1].v)) : 0;
      const f = Math.pow(10, d);
      return Math.round(x * f) / f;
    }
    if (nama === 'ABS') { if (args.length !== 1) throw new GalatRumus('#RUMUS!'); return Math.abs(keAngka(args[0].v)); }
    if (nama === 'FLOOR') { if (args.length !== 1) throw new GalatRumus('#RUMUS!'); return Math.floor(keAngka(args[0].v)); }
    if (nama === 'CEIL') { if (args.length !== 1) throw new GalatRumus('#RUMUS!'); return Math.ceil(keAngka(args[0].v)); }
    if (nama === 'CONCAT') {
      return args.map(a => a.jenis === 'rentang'
        ? a.sel.map(s => s.raw).join('')
        : (typeof a.v === 'number' ? formatHasil(a.v) : String(a.v ?? ''))
      ).join('');
    }
    if (nama === 'COUNTIF') {
      if (args.length !== 2 || args[0].jenis !== 'rentang') throw new GalatRumus('#RUMUS!');
      const krit = args[1].v;
      return args[0].sel.filter(s => cocokKriteria(s.raw, s.num, krit)).length;
    }
    if (nama === 'SUMIF') {
      if (args.length < 2 || args.length > 3 || args[0].jenis !== 'rentang') throw new GalatRumus('#RUMUS!');
      const krit = args[1].v;
      const sumList = args[2] && args[2].jenis === 'rentang' ? args[2].sel : args[0].sel;
      let total = 0;
      for (let i = 0; i < args[0].sel.length; i++) {
        const s = args[0].sel[i];
        if (cocokKriteria(s.raw, s.num, krit)) {
          const target = sumList[i];
          if (target && target.num !== null) total += target.num;
        }
      }
      return total;
    }
    if (nama === 'DATEDIF') {
      if (args.length !== 3) throw new GalatRumus('#RUMUS!');
      const d1 = parseTanggalIso(args[0].v);
      const d2 = parseTanggalIso(args[1].v);
      if (!d1 || !d2) throw new GalatRumus('#NILAI!');
      const unit = String(args[2].v || 'D').trim().toUpperCase();
      if (unit === 'D') return Math.round((d2.getTime() - d1.getTime()) / 86400_000);
      if (unit === 'M') return (d2.getUTCFullYear() - d1.getUTCFullYear()) * 12 + (d2.getUTCMonth() - d1.getUTCMonth());
      if (unit === 'Y') return d2.getUTCFullYear() - d1.getUTCFullYear();
      throw new GalatRumus('#NILAI!');
    }
    throw new GalatRumus('#RUMUS!');
  };

  const primer = () => {
    const t = lihat();
    if (!t) throw new GalatRumus('#RUMUS!');
    if (t.t === 'num') { p++; return t.v; }
    if (t.t === 'str') { p++; return t.v; }
    if (t.t === '-') { p++; return -keAngka(primer()); }
    if (t.t === '(') { p++; const v = perbandingan(); ambil(')'); return v; }
    if (t.t === 'id') {
      p++;
      if (t.v === 'TRUE' && !(lihat() && lihat().t === '(')) return true;
      if (t.v === 'FALSE' && !(lihat() && lihat().t === '(')) return false;
      if (lihat() && lihat().t === '(') {
        const nama = t.v;
        if (!(nama in FUNGSI_NUM) && !FUNGSI_KHUSUS.has(nama)) throw new GalatRumus('#RUMUS!');
        p++;
        const args = [];
        if (!(lihat() && lihat().t === ')')) {
          args.push(bacaArgumenMentah());
          while (lihat() && lihat().t === ',') { p++; args.push(bacaArgumenMentah()); }
        }
        ambil(')');
        if (FUNGSI_KHUSUS.has(nama)) return jalankanFungsiKhusus(nama, args);
        const daftarNum = [];
        for (const a of args) {
          if (a.jenis === 'rentang') {
            for (const s of a.sel) if (s.num !== null) daftarNum.push(s.num);
          } else {
            daftarNum.push(keAngka(a.v));
          }
        }
        return FUNGSI_NUM[nama](daftarNum);
      }
      const a = alamat(t.v);
      const v = nilaiSel(a.r, a.c);
      if (v !== null) return v;
      if (kosongSel(a.r, a.c)) return 0;
      /* Kembalikan string sel agar bisa dipakai oleh CONCAT / DATEDIF / perbandingan teks;
         operasi aritmatika akan tetap menolak string sebagai #NILAI! lewat keAngka(). */
      return mentahSel(a.r, a.c);
    }
    throw new GalatRumus('#RUMUS!');
  };

  const suku = () => {
    let v = primer();
    while (lihat() && (lihat().t === '*' || lihat().t === '/')) {
      const op = toks[p++].t;
      const r = keAngka(primer());
      const lv = keAngka(v);
      if (op === '/') { if (r === 0) throw new GalatRumus('#DIV/0!'); v = lv / r; }
      else v = lv * r;
    }
    return v;
  };

  const tambahKurang = () => {
    let v = suku();
    while (lihat() && (lihat().t === '+' || lihat().t === '-')) {
      const op = toks[p++].t;
      const r = keAngka(suku());
      const lv = keAngka(v);
      v = op === '+' ? lv + r : lv - r;
    }
    return v;
  };

  perbandingan = () => {
    let v = tambahKurang();
    if (lihat() && lihat().t === 'cmp') {
      const op = toks[p++].v;
      const r = tambahKurang();
      const numCmp = typeof v === 'number' && typeof r === 'number';
      const a = numCmp ? v : String(v ?? '').toLowerCase();
      const b = numCmp ? r : String(r ?? '').toLowerCase();
      if (op === '=') return a === b;
      if (op === '<>') return a !== b;
      if (op === '<') return a < b;
      if (op === '<=') return a <= b;
      if (op === '>') return a > b;
      if (op === '>=') return a >= b;
    }
    return v;
  };

  if (!toks.length) throw new GalatRumus('#RUMUS!');
  const hasil = perbandingan();
  if (p !== toks.length) throw new GalatRumus('#RUMUS!');
  return hasil;
}

/* Hitung seluruh tabel. Mengembalikan matriks string siap tampil. */
export function hitungTabel(rows) {
  const memo = new Map();
  const sedang = new Set();

  const teksSel = (r, c) => String((rows[r] && rows[r][c]) ?? '');

  const mentah = (r, c) => {
    const teks = teksSel(r, c);
    if (!adalahRumus(teks)) return teks;
    const kunci = r + ',' + c;
    if (sedang.has(kunci)) throw new GalatRumus('#SIKLUS!');
    return hitungSel(r, c);
  };

  const nilai = (r, c) => {
    const kunci = r + ',' + c;
    const teks = teksSel(r, c);
    if (!adalahRumus(teks)) return angkaSel(teks);
    if (sedang.has(kunci)) throw new GalatRumus('#SIKLUS!');
    const hasil = hitungSel(r, c);
    if (hasil.startsWith('#')) throw new GalatRumus(hasil);
    const v = angkaSel(hasil);
    if (v === null) return null;
    return v;
  };

  const hitungSel = (r, c) => {
    const kunci = r + ',' + c;
    if (memo.has(kunci)) return memo.get(kunci);
    sedang.add(kunci);
    let out;
    try {
      out = formatHasil(evaluasi(teksSel(r, c), rows, nilai, mentah, (rr, cc) => teksSel(rr, cc).trim() === ''));
    } catch (e) {
      out = e instanceof GalatRumus ? e.kode : '#RUMUS!';
    }
    sedang.delete(kunci);
    memo.set(kunci, out);
    return out;
  };

  return rows.map((baris, r) => baris.map((_, c) => {
    const teks = teksSel(r, c);
    return adalahRumus(teks) ? hitungSel(r, c) : teks;
  }));
}

/** C3.14 · Ringkasan otomatis per kolom (Summary Footer) dari hasil tabel terhitung. */
export function ringkasanKolomTabel(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return [];
  const terhitung = hitungTabel(rows);
  const jmlKol = Math.max(...rows.map(r => r.length), 0);
  const out = [];
  for (let c = 0; c < jmlKol; c++) {
    const angka = [];
    for (let r = 1; r < terhitung.length; r++) {
      const v = angkaSel(terhitung[r][c]);
      if (v !== null) angka.push(v);
    }
    if (!angka.length) {
      out.push(null);
    } else {
      const jumlah = angka.reduce((a, b) => a + b, 0);
      out.push({
        hitung: angka.length,
        jumlah: Math.round(jumlah * 1e6) / 1e6,
        rata: Math.round((jumlah / angka.length) * 1e6) / 1e6,
        min: Math.min(...angka),
        max: Math.max(...angka),
      });
    }
  }
  return out;
}

/* ── urut & saring (hanya baris data; header tetap di tempat) ── */

const cmpSel = (a, b) => {
  const na = angkaSel(a), nb = angkaSel(b);
  if (na !== null && nb !== null) return na - nb;
  if (na !== null) return -1;
  if (nb !== null) return 1;
  return String(a).localeCompare(String(b), 'id', { numeric: true, sensitivity: 'base' });
};

export function urutBaris(rows, kol, naik = true) {
  if (!rows.length) return rows;
  const [header, ...badan] = rows;
  const kosong = s => String(s ?? '').trim() === '';
  const urut = [...badan].sort((x, y) => {
    const a = x[kol] ?? '', b = y[kol] ?? '';
    if (kosong(a) && kosong(b)) return 0;
    if (kosong(a)) return 1;
    if (kosong(b)) return -1;
    const h = cmpSel(a, b);
    return naik ? h : -h;
  });
  return [header, ...urut];
}

export function lolosSaring(rows, kol, teks) {
  const cari = String(teks || '').trim().toLowerCase();
  return rows.slice(1).map(baris => {
    if (!cari) return true;
    const isi = String((baris[kol] ?? '')).toLowerCase();
    return isi.includes(cari);
  });
}

const keadaanTabel = new Map();
export const ambilKeadaanTabel = id => keadaanTabel.get(id) || { kol: 0, saring: '' };
export function simpanKeadaanTabel(id, kol, saring) {
  keadaanTabel.set(id, { kol: Number(kol) || 0, saring: String(saring || '') });
}
