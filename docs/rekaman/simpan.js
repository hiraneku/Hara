import { simpanPosisi } from './posisi.js?v=20261216024527';
/* Penyimpanan lokal Voice Recorder Hara (IndexedDB, offline).
   Metadata ada di object store `state`; blob + waveform di `media` agar daftar
   rekaman tetap ringan. Tidak ada audio yang dikirim ke jaringan. */

import {
  normalisasiBookmarks,
  normalisasiMetadata,
  normalisasiPeaks,
  normalisasiTrim,
} from './audio.js?v=20261216024527';
import { t as tr, LOKALE } from '../core/i18n.js?v=20261216024527';

const DB = 'hara-rekaman-v1';
const VERSI_DB = 1;
const KUNCI_ROOT = 'root';
const KUNCI_META_RINGKAS = 'hara.v1.rekaman.ringkas';

export const FOLDER_REKAMAN_DEFAULT = Object.freeze([
  { id: 'umum', nama: 'Umum' },
  { id: 'ide', nama: 'Ide & Proyek' },
  { id: 'kuliah', nama: 'Kuliah & Rapat' },
  { id: 'jurnal', nama: 'Jurnal Suara' },
]);

const PREF_DEFAULT = {
  format: 'webm-opus',
  kualitas: 'standar',
  folderId: 'umum',
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  kecepatan: 1,
  durasiMaksMenit: 0,
  sort: 'terbaru',
};

let dbPromise = null;
let cache = null;
let memoriMedia = new Map();
let antreanTulis = Promise.resolve();

const uid = (p = 'vr') => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

function adaIdb() {
  return typeof indexedDB !== 'undefined';
}

function bukaDb() {
  if (!adaIdb()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, VERSI_DB);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('state')) db.createObjectStore('state');
      if (!db.objectStoreNames.contains('media')) db.createObjectStore('media');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { dbPromise = null; reject(req.error || new Error('Gagal membuka penyimpanan rekaman')); };
    req.onblocked = () => { dbPromise = null; reject(new Error('Penyimpanan rekaman diblokir')); };
  });
  return dbPromise;
}

async function idbGet(store, key) {
  const db = await bukaDb();
  if (!db) return null;
  return new Promise((res, rej) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(key);
    req.onsuccess = () => res(req.result ?? null);
    req.onerror = () => rej(req.error);
  });
}

async function idbSet(store, key, nilai) {
  const db = await bukaDb();
  if (!db) return false;
  return new Promise((res, rej) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(nilai, key);
    tx.oncomplete = () => res(true);
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error || new Error('Transaksi rekaman dibatalkan'));
  });
}

async function idbDel(store, key) {
  const db = await bukaDb();
  if (!db) return false;
  return new Promise((res, rej) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => res(true);
    tx.onerror = () => rej(tx.error);
  });
}

function stateKosong() {
  return {
    versi: 1,
    folder: FOLDER_REKAMAN_DEFAULT.map(f => ({ ...f })),
    rekaman: [],
    pref: { ...PREF_DEFAULT },
  };
}

function tulisRingkasan() {
  try {
    localStorage.setItem(KUNCI_META_RINGKAS, JSON.stringify({
      jumlah: cache?.rekaman?.length || 0,
      durasi: (cache?.rekaman || []).reduce((s, r) => s + (Number(r.durasi) || 0), 0),
      diubah: Date.now(),
    }));
  } catch { /* privat/Node: abaikan */ }
}

async function simpanRoot() {
  if (!cache) return false;
  const salinan = {
    ...cache,
    folder: cache.folder.map(f => ({ ...f })),
    rekaman: cache.rekaman.map(r => ({
      ...r,
      bookmarks: (r.bookmarks || []).map(b => ({ ...b })),
      metadata: { ...(r.metadata || {}) },
      trim: { ...(r.trim || {}) },
    })),
    pref: { ...cache.pref },
  };
  /* Serialisasi tulis berurutan: pembaruan cepat (slider/pref) tidak boleh saling menimpa. */
  antreanTulis = antreanTulis.catch(() => {}).then(async () => {
    const ok = await idbSet('state', KUNCI_ROOT, salinan);
    if (ok !== false) tulisRingkasan();
    return ok;
  });
  return antreanTulis;
}

export async function muatStateRekaman() {
  if (cache) return cache;
  let tersimpan = null;
  try { tersimpan = await idbGet('state', KUNCI_ROOT); } catch { tersimpan = null; }
  const dasar = stateKosong();
  cache = tersimpan ? {
    ...dasar,
    ...tersimpan,
    folder: Array.isArray(tersimpan.folder) && tersimpan.folder.length ? tersimpan.folder.map(f => ({ id: String(f.id), nama: String(f.nama || 'Folder') })) : dasar.folder,
    rekaman: Array.isArray(tersimpan.rekaman) ? tersimpan.rekaman.map(r => normalisasiRekamanTersimpan(r)) : [],
    pref: { ...dasar.pref, ...(tersimpan.pref || {}) },
  } : dasar;
  tulisRingkasan();
  return cache;
}

function normalisasiRekamanTersimpan(r = {}) {
  const durasi = Math.max(0, Number(r.durasi) || 0);
  return {
    id: String(r.id || uid()),
    judul: String(r.judul || 'Rekaman').slice(0, 180),
    folderId: String(r.folderId || 'umum'),
    dibuat: Number(r.dibuat) || Date.now(),
    diubah: Number(r.diubah) || Number(r.dibuat) || Date.now(),
    durasi,
    ukuran: Math.max(0, Number(r.ukuran) || 0),
    mime: String(r.mime || 'audio/webm'),
    format: String(r.format || 'webm-opus'),
    kualitas: String(r.kualitas || 'standar'),
    bitrate: Math.max(0, Number(r.bitrate) || 0),
    sampleRate: Math.max(0, Number(r.sampleRate) || 0),
    channels: Math.max(0, Number(r.channels) || 0),
    catatan: String(r.catatan || '').slice(0, 20000),
    bookmarks: normalisasiBookmarks(r.bookmarks, durasi),
    metadata: normalisasiMetadata(r.metadata || { judul: r.judul }),
    trim: normalisasiTrim(r.trim, durasi),
    noteId: r.noteId ? String(r.noteId) : '',
    sumber: String(r.sumber || 'rekaman'),
    noiseReduced: !!r.noiseReduced,
    favorit: !!r.favorit,
    waveform: !!r.waveform,
  };
}

export async function daftarRekaman({ folderId = '', kueri = '', urut = 'terbaru', hanyaFavorit = false } = {}) {
  const st = await muatStateRekaman();
  const q = String(kueri || '').trim().toLowerCase();
  const list = st.rekaman.filter(r => {
    if (folderId && folderId !== 'semua' && r.folderId !== folderId) return false;
    if (hanyaFavorit && !r.favorit) return false;
    if (!q) return true;
    const isi = `${r.judul} ${r.catatan} ${r.metadata?.artis || ''} ${r.metadata?.album || ''} ${(r.bookmarks || []).map(b => b.label).join(' ')}`.toLowerCase();
    return isi.includes(q);
  });
  const copy = list.slice();
  if (urut === 'terlama') copy.sort((a, b) => a.dibuat - b.dibuat);
  else if (urut === 'durasi') copy.sort((a, b) => b.durasi - a.durasi);
  else if (urut === 'judul') copy.sort((a, b) => a.judul.localeCompare(b.judul));
  else copy.sort((a, b) => b.dibuat - a.dibuat);
  return copy;
}

export async function ambilRekaman(id) {
  const st = await muatStateRekaman();
  return st.rekaman.find(r => r.id === id) || null;
}

export async function tambahRekaman(meta = {}) {
  const st = await muatStateRekaman();
  const durasi = Math.max(0, Number(meta.durasi) || 0);
  const rek = normalisasiRekamanTersimpan({
    ...meta,
    id: meta.id || uid(),
    judul: meta.judul || `${tr('Rekaman')} ${new Date().toLocaleString(LOKALE)}`,
    metadata: meta.metadata || { judul: meta.judul || '' },
    dibuat: meta.dibuat || Date.now(),
    diubah: Date.now(),
    trim: meta.trim || { mulai: 0, akhir: durasi },
  });
  st.rekaman.unshift(rek);
  try {
    await simpanRoot();
  } catch (e) {
    /* Jangan sisakan metadata yatim di cache bila kuota/transaksi gagal. */
    st.rekaman = st.rekaman.filter(r => r.id !== rek.id);
    throw e;
  }
  return rek;
}

export async function perbaruiRekaman(id, patch = {}) {
  const st = await muatStateRekaman();
  const idx = st.rekaman.findIndex(r => r.id === id);
  if (idx < 0) return null;
  const lama = st.rekaman[idx];
  const durasi = patch.durasi != null ? Math.max(0, Number(patch.durasi) || 0) : lama.durasi;
  const gabung = {
    ...lama,
    ...patch,
    id: lama.id,
    dibuat: lama.dibuat,
    diubah: Date.now(),
    bookmarks: patch.bookmarks ? normalisasiBookmarks(patch.bookmarks, durasi) : lama.bookmarks,
    metadata: patch.metadata ? normalisasiMetadata({ ...lama.metadata, ...patch.metadata }) : lama.metadata,
    trim: patch.trim ? normalisasiTrim({ ...lama.trim, ...patch.trim }, durasi) : lama.trim,
  };
  st.rekaman[idx] = normalisasiRekamanTersimpan(gabung);
  try {
    await simpanRoot();
  } catch (e) {
    st.rekaman[idx] = lama;
    throw e;
  }
  return st.rekaman[idx];
}

export async function hapusRekaman(id) {
  const st = await muatStateRekaman();
  const ada = st.rekaman.some(r => r.id === id);
  if (!ada) return false;
  st.rekaman = st.rekaman.filter(r => r.id !== id);
  memoriMedia.delete(id);
  simpanPosisi(id,0);
  await Promise.all([simpanRoot(), idbDel('media', id).catch(() => false)]);
  return true;
}

export async function simpanMediaRekaman(id, blob, peaks = []) {
  const rec = { blob, peaks: normalisasiPeaks(peaks, Math.max(64, peaks.length || 240)) };
  if (adaIdb()) await idbSet('media', id, rec);
  else memoriMedia.set(id, rec);
  const st = await muatStateRekaman();
  const r = st.rekaman.find(x => x.id === id);
  if (r) {
    r.waveform = rec.peaks.length > 0;
    r.ukuran = blob.size || r.ukuran;
    await simpanRoot();
  }
  return rec;
}

export async function ambilMediaRekaman(id) {
  if (!adaIdb()) return memoriMedia.get(id) || null;
  try {
    const x = await idbGet('media', id);
    return x || memoriMedia.get(id) || null;
  } catch { return memoriMedia.get(id) || null; }
}

export async function ambilBlobRekaman(id) {
  const m = await ambilMediaRekaman(id);
  return m?.blob || null;
}

/* Dipakai Audio Editor dan impor berkas: simpan blob + metadata baru. */
export async function simpanRekamanDariBlob(meta = {}, blob, peaks = []) {
  const rek = await tambahRekaman({
    ...meta,
    ukuran: blob?.size || meta.ukuran || 0,
    mime: meta.mime || blob?.type || 'audio/wav',
  });
  if (blob) {
    try {
      await simpanMediaRekaman(rek.id, blob, peaks);
    } catch (e) {
      await hapusRekaman(rek.id).catch(() => false);
      throw e;
    }
  }
  return (await ambilRekaman(rek.id)) || rek;
}

export async function simpanPrefRekaman(patch = {}) {
  const st = await muatStateRekaman();
  st.pref = { ...st.pref, ...patch };
  await simpanRoot();
  return { ...st.pref };
}

export async function tambahFolderRekaman(nama) {
  const st = await muatStateRekaman();
  const bersih = String(nama || '').trim().slice(0, 60);
  if (!bersih) return null;
  const ada = st.folder.find(f => f.nama.toLowerCase() === bersih.toLowerCase());
  if (ada) return ada;
  const folder = { id: uid('folder'), nama: bersih };
  st.folder.push(folder);
  await simpanRoot();
  return folder;
}

export async function gantiNamaFolderRekaman(id, nama) {
  const st = await muatStateRekaman();
  const f = st.folder.find(x => x.id === id);
  const bersih = String(nama || '').trim().slice(0, 60);
  if (!f || !bersih) return null;
  f.nama = bersih;
  await simpanRoot();
  return f;
}

export async function hapusFolderRekaman(id) {
  const st = await muatStateRekaman();
  if (['umum', 'ide', 'kuliah', 'jurnal'].includes(id)) return false;
  st.rekaman.forEach(r => { if (r.folderId === id) r.folderId = 'umum'; });
  st.folder = st.folder.filter(f => f.id !== id);
  await simpanRoot();
  return true;
}

export async function ambilRingkasanRekaman() {
  const st = await muatStateRekaman();
  return {
    jumlah: st.rekaman.length,
    durasi: st.rekaman.reduce((s, r) => s + (Number(r.durasi) || 0), 0),
    ukuran: st.rekaman.reduce((s, r) => s + (Number(r.ukuran) || 0), 0),
    folder: st.folder.length,
    bookmark: st.rekaman.reduce((s, r) => s + (r.bookmarks?.length || 0), 0),
    terbaru: st.rekaman.slice().sort((a, b) => b.dibuat - a.dibuat)[0] || null,
  };
}

export async function ambilInfoPenyimpanan() {
  const st = await muatStateRekaman();
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  let usage = 0;
  let quota = 0;
  let persisted = false;
  let didukung = false;
  try {
    if (nav?.storage?.estimate) {
      didukung = true;
      const est = await nav.storage.estimate();
      usage = Math.max(0, Number(est?.usage) || 0);
      quota = Math.max(0, Number(est?.quota) || 0);
    }
    if (nav?.storage?.persisted) persisted = !!(await nav.storage.persisted());
  } catch { /* browser privat: info kuota tidak tersedia */ }
  return {
    idb: adaIdb(),
    didukung,
    usage,
    quota,
    tersedia: quota ? Math.max(0, quota - usage) : 0,
    persisted,
    ukuranRekaman: st.rekaman.reduce((n, r) => n + (Number(r.ukuran) || 0), 0),
    jumlah: st.rekaman.length,
  };
}

/* Hanya dipanggil dari gestur pengguna (tombol), bukan diam-diam saat boot. */
export async function mintaPenyimpananPersisten() {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  if (!nav?.storage?.persist) return null;
  try { return !!(await nav.storage.persist()); } catch { return false; }
}

export function resetCacheRekamanUntukUji() {
  cache = null;
  dbPromise = null;
  memoriMedia = new Map();
  antreanTulis = Promise.resolve();
}