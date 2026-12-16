/* QR & Barcode Toolkit — Penyimpanan Riwayat, Kartu Cepat, Ekspor CSV/MD & Brankas AES-GCM 256-bit.
   Mengikuti pola keamanan konsisten dengan docs/dompet/simpan.js & docs/ritme/simpan.js. */

import { analisisHasilScan } from './parser.js?v=20261216003849';

const KUNCI_QR = 'hara.v1.qr.v1';
const MAKS_RIWAYAT = 400;
const MAKS_KARTU = 40;
const ITERASI_PBKDF2 = 120000;

let cache = null;
let kunciAktifMem = null; // CryptoKey sementara saat brankas terbuka (tidak pernah ditulis ke disk)

function uid(pref = 'qr') {
  return `${pref}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function defaultState() {
  return {
    versi: 1,
    riwayat: [],
    kartu: [],
    pref: {
      lewatiSensitif: true,
      modeBatch: false,
      izinkanDuplikatBatch: false,
      suaraScan: true,
      getarScan: true,
      autoTutupKamera: true,
    },
    brankas: null, // { salt, iv, data } saat terkunci AES-GCM 256-bit
  };
}

function bufKeB64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function b64KeBuf(b64) {
  const bin = atob(String(b64 || ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function turunkanKunci(sandi, saltBytes) {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(sandi), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBytes, iterations: ITERASI_PBKDF2, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function simpanMentah(st) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KUNCI_QR, JSON.stringify(st));
  } catch { /* quota penuh / sandbox */ }
}

export function muatStateQr() {
  if (cache) return cache;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KUNCI_QR) : null;
    if (raw) {
      const p = JSON.parse(raw);
      cache = {
        ...defaultState(),
        ...p,
        riwayat: Array.isArray(p?.riwayat) ? p.riwayat : [],
        kartu: Array.isArray(p?.kartu) ? p.kartu : [],
        pref: { ...defaultState().pref, ...(p?.pref || {}) },
        brankas: p?.brankas || null,
      };
      return cache;
    }
  } catch { /* rusak -> reset aman */ }
  cache = defaultState();
  return cache;
}

export function simpanStateQr(st = muatStateQr()) {
  cache = st;
  if (st.brankas && kunciAktifMem) {
    /* Saat brankas terbuka dengan kunci di memori, perbarui blob terenkripsi di background async */
    void perbaruiBlobTerenkripsi(st);
    return st;
  }
  simpanMentah(st);
  return st;
}

async function perbaruiBlobTerenkripsi(st) {
  if (!kunciAktifMem || !st.brankas) return;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const payload = JSON.stringify({ riwayat: st.riwayat, kartu: st.kartu });
  const enc = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, kunciAktifMem, new TextEncoder().encode(payload));
  const disk = {
    versi: st.versi,
    riwayat: [],
    kartu: [],
    pref: st.pref,
    brankas: { salt: st.brankas.salt, iv: bufKeB64(iv), data: bufKeB64(enc) },
  };
  st.brankas = disk.brankas;
  simpanMentah(disk);
}

export function qrTerkunci() {
  const st = muatStateQr();
  return Boolean(st.brankas && !kunciAktifMem);
}

export function qrPunyaKunci() {
  return Boolean(muatStateQr().brankas);
}

/* Kunci seluruh riwayat & kartu cepat dengan PBKDF2 + AES-GCM 256-bit (plaintext dihapus dari localStorage!) */
export async function kunciBrankasQr(sandi) {
  const s = String(sandi || '');
  if (s.length < 4) throw new Error('Frasa sandi minimal 4 karakter.');
  const st = muatStateQr();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await turunkanKunci(s, salt);
  const payload = JSON.stringify({ riwayat: st.riwayat, kartu: st.kartu });
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(payload));
  kunciAktifMem = null;
  const disk = {
    versi: st.versi,
    riwayat: [],
    kartu: [],
    pref: st.pref,
    brankas: { salt: bufKeB64(salt), iv: bufKeB64(iv), data: bufKeB64(cipher) },
  };
  cache = disk;
  simpanMentah(disk);
  return true;
}

export async function bukaBrankasQr(sandi) {
  const st = muatStateQr();
  if (!st.brankas) return true;
  const key = await turunkanKunci(String(sandi || ''), b64KeBuf(st.brankas.salt));
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64KeBuf(st.brankas.iv) },
    key,
    b64KeBuf(st.brankas.data)
  );
  const parsed = JSON.parse(new TextDecoder().decode(plain));
  kunciAktifMem = key;
  st.riwayat = Array.isArray(parsed?.riwayat) ? parsed.riwayat : [];
  st.kartu = Array.isArray(parsed?.kartu) ? parsed.kartu : [];
  cache = st;
  return true;
}

export function kunciLagiBrankasQr() {
  const st = muatStateQr();
  if (!st.brankas) return false;
  kunciAktifMem = null;
  st.riwayat = [];
  st.kartu = [];
  cache = st;
  return true;
}

export async function hapusKunciBrankasQr(sandi) {
  if (qrTerkunci()) await bukaBrankasQr(sandi);
  const st = muatStateQr();
  kunciAktifMem = null;
  st.brankas = null;
  cache = st;
  simpanMentah(st);
  return true;
}

export function ubahPrefQr(patch = {}) {
  const st = muatStateQr();
  st.pref = { ...st.pref, ...patch };
  simpanStateQr(st);
  return st.pref;
}

/* Tambah hasil scan ke riwayat (menghormati opsi lewati sensitif & batch dedupe/qty). */
export function catatRiwayatQr(raw, {
  format = 'QR_CODE',
  sumber = 'kamera',
  kategori = '',
  batch = false,
  paksaSimpan = false,
  catatan = '',
} = {}) {
  if (qrTerkunci()) return { disimpan: false, alasan: 'terkunci' };
  const st = muatStateQr();
  const parsed = analisisHasilScan(raw, { format });
  if (!parsed.raw) return { disimpan: false, alasan: 'kosong', parsed };
  if (parsed.lewatiRiwayatDefault && st.pref.lewatiSensitif && !paksaSimpan) {
    return { disimpan: false, alasan: 'sensitif', parsed };
  }

  /* Pada batch mode, tambah qty jika item sudah ada (kecuali izinkanDuplikatBatch aktif) */
  if (batch && !st.pref.izinkanDuplikatBatch) {
    const ada = st.riwayat.find(x => x.raw === parsed.raw && x.format === parsed.format && x.batch);
    if (ada) {
      ada.qty = (ada.qty || 1) + 1;
      ada.waktu = Date.now();
      simpanStateQr(st);
      return { disimpan: true, duplikat: true, item: ada, parsed };
    }
  }

  const item = {
    id: uid('qrh'),
    raw: parsed.raw,
    format: parsed.format,
    jenis: parsed.jenis,
    kategori: kategori || parsed.kategori,
    label: parsed.label,
    ringkas: parsed.ringkas || parsed.raw.slice(0, 64),
    sensitif: Boolean(parsed.sensitif),
    sumber,
    batch: Boolean(batch),
    qty: 1,
    pin: false,
    catatan: String(catatan || '').slice(0, 200),
    waktu: Date.now(),
  };
  st.riwayat.unshift(item);
  if (st.riwayat.length > MAKS_RIWAYAT) {
    /* Pertahankan item yang di-pin lebih dulu */
    const pin = st.riwayat.filter(x => x.pin);
    const non = st.riwayat.filter(x => !x.pin).slice(0, Math.max(0, MAKS_RIWAYAT - pin.length));
    st.riwayat = [...pin, ...non].sort((a, b) => b.waktu - a.waktu);
  }
  simpanStateQr(st);
  return { disimpan: true, item, parsed };
}

export function daftarRiwayatQr({ kategori = 'semua', kueri = '', hanyaPin = false } = {}) {
  if (qrTerkunci()) return [];
  const q = String(kueri || '').trim().toLowerCase();
  return muatStateQr().riwayat
    .filter(x => (kategori === 'semua' || x.kategori === kategori))
    .filter(x => (!hanyaPin || x.pin))
    .filter(x => (!q || `${x.raw} ${x.ringkas} ${x.label} ${x.format} ${x.catatan || ''}`.toLowerCase().includes(q)))
    .sort((a, b) => (Number(b.pin) - Number(a.pin)) || (b.waktu - a.waktu));
}

export function togglePinRiwayatQr(id) {
  if (qrTerkunci()) return null;
  const st = muatStateQr();
  const it = st.riwayat.find(x => x.id === id);
  if (!it) return null;
  it.pin = !it.pin;
  simpanStateQr(st);
  return it;
}

export function hapusRiwayatQr(id) {
  if (qrTerkunci()) return false;
  const st = muatStateQr();
  const awal = st.riwayat.length;
  st.riwayat = st.riwayat.filter(x => x.id !== id);
  if (st.riwayat.length !== awal) simpanStateQr(st);
  return st.riwayat.length !== awal;
}

export function bersihkanRiwayatQr({ simpanPin = true } = {}) {
  if (qrTerkunci()) return false;
  const st = muatStateQr();
  st.riwayat = simpanPin ? st.riwayat.filter(x => x.pin) : [];
  simpanStateQr(st);
  return true;
}

/* ── Pinned Share Cards (Kartu QR Cepat) ── */
export function simpanKartuQr({ id = '', judul = '', raw = '', jenis = 'qr', format = 'QR_CODE', gaya = {} } = {}) {
  if (qrTerkunci()) return null;
  const st = muatStateQr();
  const teks = String(raw || '').trim();
  if (!teks) return null;
  if (id) {
    const ada = st.kartu.find(k => k.id === id);
    if (ada) {
      ada.judul = String(judul || ada.judul).slice(0, 60);
      ada.raw = teks;
      ada.jenis = jenis;
      ada.format = format;
      ada.gaya = { ...gaya };
      ada.diperbarui = Date.now();
      simpanStateQr(st);
      return ada;
    }
  }
  const kartu = {
    id: uid('qrc'),
    judul: String(judul || teks.slice(0, 32)).slice(0, 60),
    raw: teks,
    jenis,
    format,
    gaya: { ...gaya },
    dibuat: Date.now(),
    diperbarui: Date.now(),
  };
  st.kartu.unshift(kartu);
  if (st.kartu.length > MAKS_KARTU) st.kartu = st.kartu.slice(0, MAKS_KARTU);
  simpanStateQr(st);
  return kartu;
}

export function daftarKartuQr() {
  if (qrTerkunci()) return [];
  return [...muatStateQr().kartu];
}

export function hapusKartuQr(id) {
  if (qrTerkunci()) return false;
  const st = muatStateQr();
  const awal = st.kartu.length;
  st.kartu = st.kartu.filter(k => k.id !== id);
  if (st.kartu.length !== awal) simpanStateQr(st);
  return st.kartu.length !== awal;
}

/* ── Ekspor CSV aman dari formula injection Excel (=, +, -, @, tab, CR) ── */
function amanSelCsv(v = '') {
  let s = String(v ?? '').replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function eksporRiwayatCsv(daftar = daftarRiwayatQr()) {
  const header = ['Waktu', 'Format', 'Jenis', 'Kategori', 'Qty', 'Ringkasan', 'Isi'].map(amanSelCsv).join(',');
  const baris = (daftar || []).map(it => [
    new Date(it.waktu || Date.now()).toISOString(),
    it.format || '',
    it.jenis || '',
    it.kategori || '',
    String(it.qty || 1),
    it.ringkas || '',
    it.raw || '',
  ].map(amanSelCsv).join(','));
  return [header, ...baris].join('\n');
}

export function eksporRiwayatMarkdown(daftar = daftarRiwayatQr()) {
  const esc = v => String(v ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
  const head = '| Format | Jenis | Qty | Hasil |\n|---|---|---|---|';
  const rows = (daftar || []).map(it => `| ${esc(it.format)} | ${esc(it.label || it.jenis)} | ${it.qty || 1} | ${esc(it.sensitif ? '(Sensitif disamarkan)' : it.raw)} |`);
  return [head, ...rows].join('\n');
}

export function eksporJsonQr() {
  if (qrTerkunci()) throw new Error('Buka kunci brankas QR terlebih dahulu sebelum mengekspor.');
  const st = muatStateQr();
  return JSON.stringify({ jenis: 'hara-qr-backup', versi: 1, riwayat: st.riwayat, kartu: st.kartu, pref: st.pref }, null, 2);
}

export function imporJsonQr(rawJson) {
  if (qrTerkunci()) throw new Error('Buka kunci brankas QR terlebih dahulu sebelum mengimpor.');
  const p = JSON.parse(String(rawJson || ''));
  if (!p || typeof p !== 'object') throw new Error('Format cadangan JSON tidak valid.');
  const st = muatStateQr();
  const rAda = new Set(st.riwayat.map(x => x.id));
  const kAda = new Set(st.kartu.map(x => x.id));
  let tambahR = 0;
  let tambahK = 0;
  for (const r of (Array.isArray(p.riwayat) ? p.riwayat : [])) {
    if (!r?.raw || rAda.has(r.id)) continue;
    st.riwayat.push({ ...r, id: r.id || uid('qrh') });
    tambahR++;
  }
  for (const k of (Array.isArray(p.kartu) ? p.kartu : [])) {
    if (!k?.raw || kAda.has(k.id)) continue;
    st.kartu.push({ ...k, id: k.id || uid('qrc') });
    tambahK++;
  }
  st.riwayat = st.riwayat.sort((a, b) => (b.waktu || 0) - (a.waktu || 0)).slice(0, MAKS_RIWAYAT);
  st.kartu = st.kartu.slice(0, MAKS_KARTU);
  simpanStateQr(st);
  return { tambahR, tambahK };
}

export function resetCacheQrUntukUji() {
  cache = null;
  kunciAktifMem = null;
}
