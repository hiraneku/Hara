/* ══════════════════════════════════════════════════════════════════════════
   Papan Klip Hara — logika murni (tanpa DOM & tanpa penyimpanan).

   Modul ini sengaja bebas efek samping supaya perilaku deteksi tipe, aksi teks,
   templat, pencarian, dan statistik bisa diuji langsung di Node. UI dan
   persistensi berada di `layar.js` dan `penyimpanan.js`.
   ══════════════════════════════════════════════════════════════════════════ */

export const VERSI_PAPAN = 1;
export const BATAS_KONTEN = 200000;
export const BATAS_JUDUL = 180;

export const TIPE_KLIP = [
  'teks', 'url', 'email', 'telepon', 'json', 'kode', 'markdown', 'warna', 'tanggal',
];

export const LABEL_TIPE = {
  teks: 'Teks', url: 'URL', email: 'Email', telepon: 'Telepon', json: 'JSON',
  kode: 'Kode', markdown: 'Markdown', warna: 'Warna', tanggal: 'Tanggal',
};

/* Aksi yang mengubah teks. `opsi` memberi konfigurasi tambahan dari UI. */
export const AKSI_TEKS = [
  { id: 'rapikan-spasi', label: 'Hapus spasi berlebih', grup: 'Spasi' },
  { id: 'pangkas-baris', label: 'Pangkas spasi tepi baris', grup: 'Spasi' },
  { id: 'hapus-baris-kosong', label: 'Hapus baris kosong', grup: 'Spasi' },
  { id: 'huruf-besar', label: 'HURUF BESAR', grup: 'Huruf' },
  { id: 'huruf-kecil', label: 'huruf kecil', grup: 'Huruf' },
  { id: 'huruf-judul', label: 'Huruf Judul', grup: 'Huruf' },
  { id: 'huruf-kalimat', label: 'Huruf kalimat', grup: 'Huruf' },
  { id: 'huruf-balik', label: 'bALIK hURUF', grup: 'Huruf' },
  { id: 'hapus-duplikat', label: 'Hapus baris duplikat', grup: 'Baris' },
  { id: 'urut-naik', label: 'Urutkan baris A–Z', grup: 'Baris' },
  { id: 'urut-turun', label: 'Urutkan baris Z–A', grup: 'Baris' },
  { id: 'urut-natural', label: 'Urutkan natural', grup: 'Baris' },
  { id: 'balik-teks', label: 'Balik teks', grup: 'Balik' },
  { id: 'balik-kata', label: 'Balik urutan kata', grup: 'Balik' },
  { id: 'balik-baris', label: 'Balik urutan baris', grup: 'Balik' },
  { id: 'format-json', label: 'Format JSON', grup: 'Struktur' },
  { id: 'ringkas-json', label: 'Ringkas JSON', grup: 'Struktur' },
  { id: 'hapus-pelacak', label: 'Hapus parameter pelacak URL', grup: 'Tautan' },
  { id: 'ekstrak-url', label: 'Ekstrak URL', grup: 'Tautan' },
  { id: 'ekstrak-email', label: 'Ekstrak email', grup: 'Tautan' },
];

export const AKSI_MAP = new Map(AKSI_TEKS.map(a => [a.id, a]));

const PELACAK = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'utm_id', 'utm_name', 'utm_cid', 'utm_reader', 'utm_referrer',
  'fbclid', 'gclid', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'twclid',
  'igshid', 'mc_cid', 'mc_eid', 'mkt_tok', 'ref', 'ref_src', 'spm',
  '_hsenc', '_hsmi', 'vero_id', 'oly_anon_id', 'oly_enc_id', 'yclid',
]);

const te = s => String(s ?? '');
const rapikanBaris = s => te(s).replace(/\r\n?/g, '\n');
const baris = s => rapikanBaris(s).split('\n');
const gabung = b => b.join('\n');
const potong = (s, n = BATAS_KONTEN) => te(s).slice(0, n);
const buangBOM = s => te(s).replace(/^\uFEFF/, '');

export function bersihkanKonten(teks) {
  return potong(buangBOM(rapikanBaris(teks)));
}

export function normalisasiKoleksiId(nama) {
  return te(nama).trim().toLowerCase()
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
}

export function kataKunci(teks) {
  return te(teks).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function tokenTeks(teks) {
  const k = kataKunci(teks);
  return k ? k.split(/\s+/).filter(Boolean) : [];
}

export function potongAman(teks, maks = 180) {
  const s = te(teks).trim();
  if (s.length <= maks) return s;
  return s.slice(0, Math.max(1, maks - 1)).trimEnd() + '…';
}

/* ── Deteksi tipe ────────────────────────────────────────────────────────── */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\/[^\s]+$/i;
const HEX_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const BULAN_ID = '(?:jan(?:uari)?|feb(?:ruari)?|mar(?:et)?|apr(?:il)?|mei|jun(?:i)?|jul(?:i)?|agu(?:stus)?|sep(?:tember)?|okt(?:ober)?|nov(?:ember)?|des(?:ember)?)';
const TANGGAL_RES = [
  /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/,
  /^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/,
  new RegExp(`^\\d{1,2}\\s+${BULAN_ID}\\s+\\d{4}$`, 'i'),
  new RegExp(`^${BULAN_ID}\\s+\\d{1,2},?\\s+\\d{4}$`, 'i'),
];
/* Pola deteksi dibatasi agar teks besar/malformed tidak menyebabkan
   backtracking kuadratik yang dapat membekukan WebView. */
const KODE_RE = /(?:^|\n)\s*(?:function|const|let|var|class|import|export|def|public|private|#include|package|SELECT|INSERT|UPDATE)\b|=>|\{\s*\n|\}\s*;?\s*$|<\/?[a-z][^>\n]{0,500}>/i;
const MD_RE = /(?:^|\n)\s{0,3}(?:#{1,6}\s|[-*+]\s|\d+\.\s|>\s)|```|\*\*[^*\n]{1,500}\*\*|\[[^\]\n]{1,500}\]\([^)\s\n]{1,1000}\)/;
const CUPLIKAN_DETEKSI = 20000;

export function deteksiTipe(teks) {
  const s = bersihkanKonten(teks).trim();
  if (!s) return 'teks';
  const satuBaris = !s.includes('\n');
  if (satuBaris && URL_RE.test(s)) return 'url';
  if (satuBaris && EMAIL_RE.test(s)) return 'email';
  if (satuBaris && HEX_RE.test(s)) return 'warna';
  if (satuBaris && TANGGAL_RES.some(re => re.test(s))) return 'tanggal';
  if (satuBaris && /^[+]?[\d\s().-]{7,22}$/.test(s)) {
    const digit = s.replace(/\D/g, '');
    if (digit.length >= 7 && digit.length <= 15) return 'telepon';
  }
  if ((s.startsWith('{') && s.endsWith('}')) || (s.startsWith('[') && s.endsWith(']'))) {
    try {
      const v = JSON.parse(s);
      if (v && typeof v === 'object') return 'json';
    } catch { /* bukan JSON valid: boleh jadi kode */ }
  }
  const cuplikan = s.length > CUPLIKAN_DETEKSI ? s.slice(0, CUPLIKAN_DETEKSI) : s;
  if (MD_RE.test(cuplikan)) return 'markdown';
  if (KODE_RE.test(cuplikan)) return 'kode';
  return 'teks';
}

export function domainDariTeks(teks) {
  const s = bersihkanKonten(teks).trim();
  if (!s) return '';
  try {
    const u = new URL(s.split(/\s/)[0]);
    return u.hostname.replace(/^www\./i, '').toLowerCase();
  } catch { return ''; }
}

export function normaliseUrl(teks) {
  const s = te(teks).trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    if (!/^https?:$/.test(u.protocol)) return s;
    return u.href;
  } catch { return s; }
}

export function hapusPelacakUrl(teks) {
  return te(teks).split(/(\s+)/).map(bagian => {
    if (!/^https?:\/\//i.test(bagian)) return bagian;
    try {
      const u = new URL(bagian);
      const hapus = [];
      for (const k of u.searchParams.keys()) {
        if (PELACAK.has(k.toLowerCase()) || k.toLowerCase().startsWith('utm_')) hapus.push(k);
      }
      hapus.forEach(k => u.searchParams.delete(k));
      /* Bersihkan juga fragmen pelacak yang umum, tanpa membuang jangkar bermakna. */
      if (/^(?:utm_|fbclid|gclid|igshid)/i.test(u.hash.replace(/^#/, ''))) u.hash = '';
      return u.href;
    } catch { return bagian; }
  }).join('');
}

export function ekstrakUrl(teks) {
  const cocok = te(teks).match(/https?:\/\/[^\s<>"']+/gi) || [];
  const bersih = cocok.map(u => u.replace(/[),.;!?\]]+$/g, ''));
  return [...new Set(bersih)];
}

export function ekstrakEmail(teks) {
  const cocok = te(teks).match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  return [...new Set(cocok.map(e => e.toLowerCase()))];
}

/* ── Statistik ───────────────────────────────────────────────────────────── */

export function hitungStatistik(teks) {
  const s = bersihkanKonten(teks);
  const tanpaSpasi = s.replace(/\s/g, '');
  const kata = (s.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) || []);
  const semuaBaris = s.length ? s.split('\n') : [];
  const barisIsi = semuaBaris.filter(b => b.trim());
  const kalimat = (s.match(/[^.!?。！？]+[.!?。！？]+|[^.!?。！？]+$/g) || [])
    .filter(x => x.trim()).length;
  const menit = kata.length ? Math.max(1, Math.ceil(kata.length / 200)) : 0;
  return {
    karakter: [...s].length,
    karakterTanpaSpasi: [...tanpaSpasi].length,
    kata: kata.length,
    baris: semuaBaris.length,
    barisIsi: barisIsi.length,
    kalimat,
    menitBaca: menit,
    byte: new TextEncoder().encode(s).length,
  };
}

/* ── Aksi teks ───────────────────────────────────────────────────────────── */

function olahBaris(s, fn) {
  const teks = String(s ?? '');
  const adaAkhir = teks.endsWith('\n');
  const arr = teks.split('\n');
  if (adaAkhir) arr.pop();
  const out = fn(arr);
  return out.join('\n') + (adaAkhir && out.length ? '\n' : '');
}

function dedupBaris(s, opsi = {}) {
  const insens = !!opsi.abaikanHuruf;
  const pangkas = opsi.pangkas !== false;
  const simpanTerakhir = opsi.simpan === 'terakhir';
  const lihat = new Map();
  const hasil = [];
  const adaAkhir = String(s ?? '').endsWith('\n');
  const arr = baris(s);
  if (adaAkhir) arr.pop();
  arr.forEach((b, i) => {
    const kunci = (insens ? b.toLowerCase() : b);
    const k = pangkas ? kunci.trim() : kunci;
    if (simpanTerakhir) lihat.set(k, i);
    else if (!lihat.has(k)) lihat.set(k, i);
  });
  const indeksDipakai = new Set(lihat.values());
  arr.forEach((b, i) => { if (indeksDipakai.has(i)) hasil.push(b); });
  return hasil.join('\n') + (adaAkhir && hasil.length ? '\n' : '');
}

function urutBaris(s, opsi = {}) {
  const arah = opsi.arah === 'turun' ? -1 : 1;
  const natural = opsi.natural !== false;
  const sensitivitas = opsi.abaikanHuruf === false ? 'variant' : 'base';
  const coll = typeof Intl !== 'undefined' && Intl.Collator
    ? new Intl.Collator(opsi.locale || 'id', { numeric: natural, sensitivity: sensitivitas })
    : null;
  return olahBaris(s, out => {
    out.sort((a, b) => (coll ? coll.compare(a, b) : (a < b ? -1 : a > b ? 1 : 0)) * arah);
    return out;
  });
}

function balikKata(s) {
  return baris(s).map(b => {
    const depan = (b.match(/^\s*/) || [''])[0];
    const belakang = (b.match(/\s*$/) || [''])[0];
    const isi = b.trim();
    return depan + (isi ? isi.split(/\s+/).reverse().join(' ') : '') + belakang;
  }).join('\n');
}

function titleCase(s) {
  return te(s).toLocaleLowerCase().replace(/(^|[\s\-–—([{"'])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase());
}
function sentenceCase(s) {
  return te(s).toLocaleLowerCase().replace(/(^|[.!?。！？]\s+|\n\s*)(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase());
}
function toggleCase(s) {
  return [...te(s)].map(c => {
    const up = c.toLocaleUpperCase();
    const low = c.toLocaleLowerCase();
    if (c === up && c !== low) return low;
    if (c === low && c !== up) return up;
    return c;
  }).join('');
}

/** Terapkan satu aksi. Selalu mengembalikan teks yang aman (tidak melempar). */
export function terapkanAksi(teks, aksiId, opsi = {}) {
  const sebelum = bersihkanKonten(teks);
  let sesudah = sebelum;
  try {
    switch (aksiId) {
      case 'rapikan-spasi': sesudah = sebelum.replace(/[^\S\n]+/g, ' ').trim(); break;
      case 'pangkas-baris': sesudah = baris(sebelum).map(b => b.trim()).join('\n'); break;
      case 'hapus-baris-kosong': sesudah = baris(sebelum).filter(b => b.trim()).join('\n'); break;
      case 'huruf-besar': sesudah = sebelum.toLocaleUpperCase(); break;
      case 'huruf-kecil': sesudah = sebelum.toLocaleLowerCase(); break;
      case 'huruf-judul': sesudah = titleCase(sebelum); break;
      case 'huruf-kalimat': sesudah = sentenceCase(sebelum); break;
      case 'huruf-balik': sesudah = toggleCase(sebelum); break;
      case 'hapus-duplikat': sesudah = dedupBaris(sebelum, opsi); break;
      case 'urut-naik': sesudah = urutBaris(sebelum, { ...opsi, arah: 'naik' }); break;
      case 'urut-turun': sesudah = urutBaris(sebelum, { ...opsi, arah: 'turun' }); break;
      case 'urut-natural': sesudah = urutBaris(sebelum, { ...opsi, natural: true, arah: opsi.arah || 'naik' }); break;
      case 'balik-teks': sesudah = [...sebelum].reverse().join(''); break;
      case 'balik-kata': sesudah = balikKata(sebelum); break;
      case 'balik-baris': sesudah = olahBaris(sebelum, b => b.reverse()); break;
      case 'format-json': {
        const v = JSON.parse(sebelum);
        sesudah = JSON.stringify(v, null, Number(opsi.spasi) || 2);
        break;
      }
      case 'ringkas-json': sesudah = JSON.stringify(JSON.parse(sebelum)); break;
      case 'hapus-pelacak': sesudah = hapusPelacakUrl(sebelum); break;
      case 'ekstrak-url': sesudah = ekstrakUrl(sebelum).join('\n'); break;
      case 'ekstrak-email': sesudah = ekstrakEmail(sebelum).join('\n'); break;
      default: return { ok: false, teks: sebelum, galat: 'Aksi tidak dikenal' };
    }
    return { ok: true, teks: bersihkanKonten(sesudah), berubah: sesudah !== sebelum };
  } catch (e) {
    return { ok: false, teks: sebelum, galat: e && e.message ? String(e.message) : 'Gagal menerapkan aksi' };
  }
}

/** Rantai aksi: berhenti pada langkah gagal dan mempertahankan teks terakhir yang valid. */
export function terapkanRantaiAksi(teks, langkah = []) {
  let sekarang = bersihkanKonten(teks);
  const jejak = [];
  for (const l of Array.isArray(langkah) ? langkah : []) {
    const id = typeof l === 'string' ? l : l && l.id;
    if (!id) continue;
    const opsi = (l && typeof l === 'object' && l.opsi) || {};
    const r = terapkanAksi(sekarang, id, opsi);
    jejak.push({ id, ok: r.ok, sebelum: sekarang, sesudah: r.teks, galat: r.galat || '' });
    if (!r.ok) return { ok: false, teks: sekarang, jejak, galat: r.galat || 'Aksi gagal' };
    sekarang = r.teks;
  }
  return { ok: true, teks: sekarang, jejak, berubah: sekarang !== bersihkanKonten(teks) };
}

/* ── Templat ─────────────────────────────────────────────────────────────── */

const VAR_RE = /\{\{\s*([\p{L}\p{N}_.-]+)\s*\}\}/gu;

export function ekstrakVariabelTemplat(teks) {
  const out = [];
  const s = te(teks);
  let m;
  VAR_RE.lastIndex = 0;
  while ((m = VAR_RE.exec(s))) {
    const nama = m[1];
    if (!out.includes(nama)) out.push(nama);
  }
  return out;
}

export function tanggalLokal(ts = Date.now(), locale = 'id-ID') {
  try { return new Date(ts).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }); }
  catch { return new Date(ts).toISOString().slice(0, 10); }
}

export function renderTemplat(teks, nilai = {}, opsi = {}) {
  const locale = opsi.locale || 'id-ID';
  const now = opsi.sekarang || Date.now();
  const bawaan = {
    tanggal: tanggalLokal(now, locale),
    waktu: (() => { try { return new Date(now).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }); } catch { return ''; } })(),
    clipboard: opsi.clipboard || '',
    nama: '',
  };
  const semua = { ...bawaan, ...(nilai || {}) };
  const hilang = [];
  const hasil = te(teks).replace(VAR_RE, (_, nama) => {
    if (semua[nama] == null || semua[nama] === '') { hilang.push(nama); return ''; }
    return String(semua[nama]);
  });
  return { teks: hasil, hilang: [...new Set(hilang)] };
}

/* ── Judul, ringkasan, kemiripan (offline, tanpa model eksternal) ─────────── */

export function buatJudulOtomatis(teks, tipe = '') {
  const s = bersihkanKonten(teks).trim();
  if (!s) return '';
  const jenis = tipe || deteksiTipe(s);
  if (jenis === 'url') {
    try {
      const u = new URL(s.split(/\s+/)[0]);
      const host = u.hostname.replace(/^www\./i, '');
      const path = u.pathname && u.pathname !== '/' ? u.pathname.split('/').filter(Boolean).slice(-1)[0] : '';
      return potongAman(path ? `${host} · ${decodeURIComponent(path).replace(/[-_]+/g, ' ')}` : host, BATAS_JUDUL);
    } catch { return potongAman(s, BATAS_JUDUL); }
  }
  if (jenis === 'email') return s.toLowerCase();
  if (jenis === 'telepon') return `Telepon ${s}`;
  if (jenis === 'warna') return `Warna ${s.toUpperCase()}`;
  if (jenis === 'json') {
    try {
      const v = JSON.parse(s);
      if (Array.isArray(v)) return `JSON · ${v.length} item`;
      const k = Object.keys(v).slice(0, 3).join(', ');
      return potongAman(`JSON · ${k || 'objek'}`, BATAS_JUDUL);
    } catch { return 'JSON'; }
  }
  const barisPertama = s.split('\n').map(b => b.trim()).find(Boolean) || s;
  return potongAman(barisPertama.replace(/\s+/g, ' '), BATAS_JUDUL);
}

export function buatRingkasan(teks, maks = 180) {
  const s = bersihkanKonten(teks).replace(/\s+/g, ' ').trim();
  if (!s) return '';
  if (s.length <= maks) return s;
  /* Batasi pencarian kalimat. Menjalankan pola global yang gagal pada ratusan
     ribu karakter tanpa tanda baca bisa kuadratik dan membekukan WebView. */
  const sumber = s.slice(0, Math.max(1000, maks * 4));
  const kalimat = sumber.match(/[^.!?。！？]+[.!?。！？]+/g);
  if (kalimat && kalimat.length) {
    let out = '';
    for (const k of kalimat) {
      if ((out + k).length > maks) break;
      out += k;
    }
    if (out.trim().length >= Math.min(40, maks / 2)) return out.trim();
  }
  return potongAman(s, maks);
}

/* Vektor fitur lokal: token + bigram + trigram karakter. Bukan model AI; ini
   pencarian kemiripan leksikal offline yang deterministik dan bisa diuji. */
const CACHE_VEKTOR = new Map();
export function vektorTeks(teks) {
  const sumber = bersihkanKonten(teks).slice(0, 4000);
  if (CACHE_VEKTOR.has(sumber)) return CACHE_VEKTOR.get(sumber);
  const v = new Map();
  const tambah = (k, b = 1) => v.set(k, (v.get(k) || 0) + b);
  const tokens = tokenTeks(sumber);
  tokens.forEach(t => { tambah('t:' + t, 2); tambah('s:' + t.slice(0, 4), 0.4); });
  for (let i = 0; i + 1 < tokens.length; i++) tambah('b:' + tokens[i] + '_' + tokens[i + 1], 1.4);
  const gab = tokens.join(' ');
  for (let i = 0; i + 2 < gab.length; i++) {
    const g = gab.slice(i, i + 3);
    if (!/\s{2,}/.test(g)) tambah('g:' + g, 0.25);
  }
  if (CACHE_VEKTOR.size > 500) CACHE_VEKTOR.clear();
  CACHE_VEKTOR.set(sumber, v);
  return v;
}

function norma(v) {
  let n = 0;
  for (const x of v.values()) n += x * x;
  return Math.sqrt(n);
}

export function kemiripanTeks(a, b) {
  if (a === b) return 1;
  const va = a instanceof Map ? a : vektorTeks(a);
  const vb = b instanceof Map ? b : vektorTeks(b);
  const na = norma(va); const nb = norma(vb);
  if (!na || !nb) return 0;
  let dot = 0;
  const [kecil, besar] = va.size <= vb.size ? [va, vb] : [vb, va];
  for (const [k, x] of kecil) { const y = besar.get(k); if (y) dot += x * y; }
  return dot / (na * nb);
}

export function skorFuzzy(teks, kueri) {
  const s = kataKunci(teks);
  const q = kataKunci(kueri);
  if (!q) return 1;
  if (!s) return 0;
  if (s === q) return 1;
  if (s.includes(q)) return 0.92;
  const qt = q.split(' ').filter(Boolean);
  const st = new Set(s.split(' '));
  const cocokToken = qt.filter(t => st.has(t) || s.includes(t)).length;
  if (cocokToken) return 0.55 + 0.35 * (cocokToken / qt.length);
  /* Subsequence longgar untuk salah ketik kecil. */
  let i = 0;
  for (const c of s) { if (c === q[i]) i++; if (i === q.length) break; }
  if (i === q.length) return 0.45;
  return 0;
}

export function segmenSorotan(teks, kueri) {
  const s = te(teks);
  const q = te(kueri).trim();
  if (!q) return [{ teks: s, cocok: false }];
  const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig');
  const out = [];
  let last = 0; let m;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ teks: s.slice(last, m.index), cocok: false });
    out.push({ teks: m[0], cocok: true });
    last = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  if (last < s.length) out.push({ teks: s.slice(last), cocok: false });
  return out.length ? out : [{ teks: s, cocok: false }];
}

/** Saring + urutkan daftar klip. `filter` mendukung tipe/tanggal/koleksi. */
export function cariKlip(daftar, opsi = {}) {
  const q = te(opsi.kueri).trim();
  const tipe = opsi.tipe || 'semua';
  const koleksi = opsi.koleksi || 'semua';
  const dari = Number(opsi.dari) || 0;
  const sampai = Number(opsi.sampai) || 0;
  const pintar = !!opsi.pintar;
  const ambang = Number.isFinite(opsi.ambang) ? opsi.ambang : 0.12;
  const out = [];
  for (const item of Array.isArray(daftar) ? daftar : []) {
    if (!item) continue;
    if (tipe !== 'semua' && item.tipe !== tipe) continue;
    if (koleksi !== 'semua') {
      if (koleksi === 'sering' && !(item.jumlahSalin >= 3)) continue;
      else if (koleksi === 'terkunci' && !item.terkunci) continue;
      else if (koleksi === 'sensitif' && !(Array.isArray(item.sensitif) && item.sensitif.length)) continue;
      else if (!['sering', 'terkunci', 'sensitif'].includes(koleksi) && !(item.koleksi || []).includes(koleksi)) continue;
    }
    const waktu = Number(item.dibuat) || 0;
    if (dari && waktu < dari) continue;
    if (sampai && waktu > sampai) continue;
    const isi = `${item.judul || ''}\n${item.konten || ''}\n${item.ringkasan || ''}\n${(item.tag || []).join(' ')}`;
    let skor = 1;
    if (q) {
      skor = skorFuzzy(isi, q);
      if (pintar && skor < 0.8) {
        const sem = Math.max(kemiripanTeks(isi, q), kemiripanTeks(item.judul || '', q));
        skor = Math.max(skor, sem);
      }
      if (skor < (pintar ? ambang : 0.4)) continue;
    }
    out.push({ item, skor });
  }
  const urut = opsi.urut || 'terbaru';
  out.sort((a, b) => {
    if (q && Math.abs(b.skor - a.skor) > 0.02) return b.skor - a.skor;
    if (urut === 'terlama') return (a.item.dibuat || 0) - (b.item.dibuat || 0);
    if (urut === 'sering') return (b.item.jumlahSalin || 0) - (a.item.jumlahSalin || 0) || (b.item.terakhirDipakai || 0) - (a.item.terakhirDipakai || 0);
    if (urut === 'judul') return String(a.item.judul || '').localeCompare(String(b.item.judul || ''));
    if (urut === 'diperbarui') return (b.item.diubah || 0) - (a.item.diubah || 0);
    /* Sematan selalu di atas; lalu terbaru. */
    return (Number(!!b.item.disematkan) - Number(!!a.item.disematkan)) || (b.item.dibuat || 0) - (a.item.dibuat || 0);
  });
  return out.map(x => x.item);
}

/** Kelompokkan teks yang sangat mirip (union-find, dibatasi demi performa). */
export function kelompokkanSerupa(daftar, { ambang = 0.55, maks = 240 } = {}) {
  const items = (Array.isArray(daftar) ? daftar : []).slice(0, maks);
  const induk = items.map((_, i) => i);
  const cariAkar = i => { while (induk[i] !== i) { induk[i] = induk[induk[i]]; i = induk[i]; } return i; };
  const gabungAkar = (a, b) => { const ra = cariAkar(a); const rb = cariAkar(b); if (ra !== rb) induk[rb] = ra; };
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (kemiripanTeks(items[i].konten || items[i].judul || '', items[j].konten || items[j].judul || '') >= ambang) gabungAkar(i, j);
    }
  }
  const grup = new Map();
  items.forEach((it, i) => {
    const r = cariAkar(i);
    if (!grup.has(r)) grup.set(r, []);
    grup.get(r).push(it);
  });
  return [...grup.values()].filter(g => g.length > 1);
}

/* ── Keamanan & privasi ──────────────────────────────────────────────────── */

function luhnValid(angka) {
  let jumlah = 0; let dua = false;
  for (let i = angka.length - 1; i >= 0; i--) {
    let d = Number(angka[i]);
    if (dua) { d *= 2; if (d > 9) d -= 9; }
    jumlah += d; dua = !dua;
  }
  return jumlah % 10 === 0;
}

/** Deteksi indikasi konten sensitif. Tidak mengembalikan isi yang cocok. */
export function deteksiSensitif(teks) {
  const s = te(teks);
  const temuan = [];
  const tambah = jenis => { if (!temuan.some(t => t.jenis === jenis)) temuan.push({ jenis }); };
  if (/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/.test(s)) tambah('kunci-privat');
  if (/\b(?:password|passwd|pwd|kata\s*sandi|passphrase|pin|otp|token|api[-_ ]?key|secret|client[-_ ]?secret|bearer)\b/i.test(s)) tambah('kredensial');
  if (/\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/i.test(s)) tambah('token');
  if (/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/.test(s)) tambah('token');
  const kartu = s.match(/\b(?:\d[ -]?){13,19}\b/g) || [];
  if (kartu.some(k => { const d = k.replace(/\D/g, ''); return d.length >= 13 && d.length <= 19 && luhnValid(d); })) tambah('kartu');
  const otpKonteks = /(?:otp|kode|verifikasi|verification|one[- ]time|pin)\D{0,20}(\d{4,8})\b/i.test(s);
  if (otpKonteks) tambah('otp');
  return temuan;
}

export const LABEL_SENSITIF = {
  'kunci-privat': 'Kunci privat',
  kredensial: 'Kata sandi / kredensial',
  token: 'Token akses',
  kartu: 'Nomor kartu',
  otp: 'Kode OTP',
};

/* ── Normalisasi objek ───────────────────────────────────────────────────── */

export function normalisasiItem(mentah = {}, sekarang = Date.now()) {
  if (!mentah || typeof mentah !== 'object' || Array.isArray(mentah)) mentah = {};
  const konten = bersihkanKonten(mentah.konten ?? '');
  const tipe = TIPE_KLIP.includes(mentah.tipe) ? mentah.tipe : deteksiTipe(konten);
  const dibuat = Number(mentah.dibuat) || sekarang;
  const judulAsli = te(mentah.judul).trim();
  return {
    id: te(mentah.id) || `klip_${sekarang.toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    judul: potongAman(judulAsli || buatJudulOtomatis(konten, tipe) || 'Tanpa judul', BATAS_JUDUL),
    konten,
    tipe,
    tag: Array.isArray(mentah.tag) ? [...new Set(mentah.tag.map(t => te(t).trim()).filter(Boolean))].slice(0, 20) : [],
    koleksi: Array.isArray(mentah.koleksi) ? [...new Set(mentah.koleksi.map(String))].slice(0, 40) : [],
    disematkan: !!mentah.disematkan,
    adalahTemplat: !!mentah.adalahTemplat,
    dibuat,
    diubah: Number(mentah.diubah) || dibuat,
    jumlahSalin: Math.max(0, Math.floor(Number(mentah.jumlahSalin) || 0)),
    terakhirDipakai: Number(mentah.terakhirDipakai) || 0,
    sumber: mentah.sumber && typeof mentah.sumber === 'object' ? {
      jenis: te(mentah.sumber.jenis || 'manual').slice(0, 32),
      aplikasi: te(mentah.sumber.aplikasi || '').slice(0, 80),
      judul: te(mentah.sumber.judul || '').slice(0, 180),
      url: te(mentah.sumber.url || '').slice(0, 500),
    } : { jenis: 'manual', aplikasi: '', judul: '', url: '' },
    sensitif: Array.isArray(mentah.sensitif) ? mentah.sensitif.filter(x => x && typeof x.jenis === 'string').map(x => ({ jenis: String(x.jenis) })) : [],
    kedaluwarsa: Number(mentah.kedaluwarsa) || 0,
    versi: Array.isArray(mentah.versi) ? mentah.versi.filter(v => v && typeof v.konten === 'string').slice(-30).map(v => ({
      konten: bersihkanKonten(v.konten),
      diubah: Number(v.diubah) || dibuat,
      judul: te(v.judul || '').slice(0, BATAS_JUDUL),
    })) : [],
    ringkasan: te(mentah.ringkasan || '').slice(0, 400),
    terkunci: !!mentah.terkunci,
  };
}

export function normalisasiState(mentah = {}) {
  if (!mentah || typeof mentah !== 'object' || Array.isArray(mentah)) mentah = {};
  const sekarang = Date.now();
  const daftar = Array.isArray(mentah.items) ? mentah.items : [];
  const items = [];
  const idAda = new Set();
  for (const mentahItem of daftar) {
    const item = normalisasiItem(mentahItem, sekarang);
    /* ID ganda membuat operasi sunting/hapus ambigu. Pertahankan entri
       pertama; impor/backup rusak tidak boleh menggandakan identitas. */
    if (idAda.has(item.id)) continue;
    idAda.add(item.id);
    items.push(item);
  }
  return {
    versi: VERSI_PAPAN,
    items,
    koleksi: Array.isArray(mentah.koleksi) ? mentah.koleksi.filter(k => k && k.id).map(k => ({
      id: String(k.id),
      nama: te(k.nama || 'Koleksi').slice(0, 80),
      dibuat: Number(k.dibuat) || sekarang,
      diubah: Number(k.diubah) || Number(k.dibuat) || sekarang,
      terkunci: !!k.terkunci,
      brankas: k.brankas || null,
      biometrik: k.biometrik || null,
    })) : [],
    antrean: Array.isArray(mentah.antrean) ? mentah.antrean.map(String).filter(id => idAda.has(id)) : [],
    pref: normalisasiPref(mentah.pref),
    dibuat: Number(mentah.dibuat) || sekarang,
    diubah: Number(mentah.diubah) || sekarang,
  };
}

export function normalisasiPref(p = {}) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) p = {};
  const bilangan = (v, d, min, max) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : d;
  };
  return {
    maksItem: bilangan(p.maksItem, 1000, 20, 10000),
    retensiHari: bilangan(p.retensiHari, 0, 0, 3650),
    jedaRekam: !!p.jedaRekam,
    simpanShare: p.simpanShare !== false,
    tawarkanSaatMenyalin: p.tawarkanSaatMenyalin !== false,
    judulOtomatis: p.judulOtomatis !== false,
    ringkasanOtomatis: p.ringkasanOtomatis !== false,
    peringatanSensitif: p.peringatanSensitif !== false,
    sembunyikanSensitif: p.sembunyikanSensitif !== false,
    tipeDikecualikan: Array.isArray(p.tipeDikecualikan) ? p.tipeDikecualikan.filter(t => TIPE_KLIP.includes(t)) : [],
    kunciOtomatisMenit: bilangan(p.kunciOtomatisMenit, 15, 1, 240),
    enkripsiLokal: !!p.enkripsiLokal,
    pemisahGabung: ['baris', 'baris-kosong', 'koma', 'spasi', 'tab', 'kustom'].includes(p.pemisahGabung) ? p.pemisahGabung : 'baris',
    pemisahKustom: te(p.pemisahKustom).slice(0, 20),
  };
}

export function pemisahDariPref(pref = {}, kustom) {
  const p = pref.pemisahGabung || 'baris';
  if (p === 'baris-kosong') return '\n\n';
  if (p === 'koma') return ', ';
  if (p === 'spasi') return ' ';
  if (p === 'tab') return '\t';
  if (p === 'kustom') return kustom != null ? te(kustom) : te(pref.pemisahKustom || '');
  return '\n';
}

export function gabungkanKlip(items, pemisah = '\n') {
  return (Array.isArray(items) ? items : []).map(x => typeof x === 'string' ? x : (x && x.konten) || '').join(pemisah);
}

export function kedaluwarsaDariRetensi(hari, dari = Date.now()) {
  const n = Number(hari) || 0;
  return n > 0 ? dari + n * 86400000 : 0;
}

export function bolehRekamTipe(tipe, pref = {}) {
  if (pref.jedaRekam) return false;
  return !(pref.tipeDikecualikan || []).includes(tipe);
}