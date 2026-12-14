/* Penyimpanan proyek Studio Foto.
   - Berkas foto asli: IndexedDB database TERPISAH ('hara-foto') agar sapuan
     blob yatim milik Catatan (bersihkanBlobYatim pada 'hara-files') tidak
     pernah menghapus proyek foto.
   - Metadata proyek & resep non-destruktif: localStorage ('hara.v1.foto.proyek'). */

import { normalisasiResep } from './logika.js?v=20261214152934';

const DB = 'hara-foto';
const TOKO = 'berkas';
const KUNCI_META = 'hara.v1.foto.proyek';
export const MAKS_PROYEK = 24;

let dbp = null;

function bukaDb() {
  if (dbp) return dbp;
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('IndexedDB tidak tersedia'));
  dbp = new Promise((res, rej) => {
    let req;
    try { req = indexedDB.open(DB, 1); } catch (e) { rej(e); return; }
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(TOKO)) req.result.createObjectStore(TOKO);
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => { dbp = null; rej(req.error); };
  });
  return dbp;
}

export async function simpanBlobFoto(id, blob) {
  const db = await bukaDb();
  return new Promise((res, rej) => {
    const tx = db.transaction(TOKO, 'readwrite');
    tx.objectStore(TOKO).put(blob, id);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

export async function ambilBlobFoto(id) {
  try {
    const db = await bukaDb();
    return await new Promise((res, rej) => {
      const req = db.transaction(TOKO, 'readonly').objectStore(TOKO).get(id);
      req.onsuccess = () => res(req.result || null);
      req.onerror = () => rej(req.error);
    });
  } catch {
    return null;
  }
}

export async function hapusBlobFoto(id) {
  try {
    const db = await bukaDb();
    await new Promise((res, rej) => {
      const tx = db.transaction(TOKO, 'readwrite');
      tx.objectStore(TOKO).delete(id);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch { /* abaikan bila tidak ada */ }
}

function bacaDaftar() {
  try {
    const raw = localStorage.getItem(KUNCI_META);
    const arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return [];
    return arr
      .filter(x => x && typeof x.id === 'string')
      .map(x => ({
        id: x.id,
        nama: String(x.nama || 'Foto').slice(0, 120),
        lebar: Math.max(1, Math.round(Number(x.lebar) || 1)),
        tinggi: Math.max(1, Math.round(Number(x.tinggi) || 1)),
        ukuran: Math.max(0, Math.round(Number(x.ukuran) || 0)),
        resep: normalisasiResep(x.resep),
        thumb: typeof x.thumb === 'string' ? x.thumb : '',
        semantik: x.semantik && typeof x.semantik === 'object' ? x.semantik : null,
        dibuat: Number(x.dibuat) || Date.now(),
        diubah: Number(x.diubah) || Date.now(),
      }))
      .sort((a, b) => b.diubah - a.diubah);
  } catch {
    return [];
  }
}

function tulisDaftar(arr) {
  try { localStorage.setItem(KUNCI_META, JSON.stringify(arr.slice(0, MAKS_PROYEK))); } catch {}
}

export function daftarProyek() {
  return bacaDaftar();
}

export function ambilProyek(id) {
  return bacaDaftar().find(x => x.id === id) || null;
}

export async function buatProyek({ nama, blob, lebar, tinggi, resep, thumb = '', semantik = null }) {
  const id = 'ft_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  if (blob) {
    try { await simpanBlobFoto(id, blob); } catch { /* tetap simpan meta bila IDB tak tersedia */ }
  }
  const daftar = bacaDaftar();
  const kini = Date.now();
  const entri = {
    id,
    nama: String(nama || 'Foto').slice(0, 120),
    lebar: Math.max(1, Math.round(Number(lebar) || 1)),
    tinggi: Math.max(1, Math.round(Number(tinggi) || 1)),
    ukuran: blob && Number.isFinite(blob.size) ? blob.size : 0,
    resep: normalisasiResep(resep),
    thumb: typeof thumb === 'string' ? thumb : '',
    semantik: semantik && typeof semantik === 'object' ? semantik : null,
    dibuat: kini,
    diubah: kini,
  };
  daftar.unshift(entri);
  /* Bersihkan blob proyek paling lama bila melampaui batas. */
  if (daftar.length > MAKS_PROYEK) {
    const dibuang = daftar.splice(MAKS_PROYEK);
    for (const d of dibuang) hapusBlobFoto(d.id);
  }
  tulisDaftar(daftar);
  return entri;
}

export function perbaruiProyek(id, patch = {}) {
  const daftar = bacaDaftar();
  const idx = daftar.findIndex(x => x.id === id);
  if (idx < 0) return null;
  const lama = daftar[idx];
  const baru = {
    ...lama,
    nama: typeof patch.nama === 'string' && patch.nama.trim() ? patch.nama.trim().slice(0, 120) : lama.nama,
    resep: patch.resep ? normalisasiResep(patch.resep) : lama.resep,
    thumb: typeof patch.thumb === 'string' ? patch.thumb : lama.thumb,
    semantik: patch.semantik && typeof patch.semantik === 'object' ? patch.semantik : lama.semantik,
    diubah: Date.now(),
  };
  daftar.splice(idx, 1);
  daftar.unshift(baru);
  tulisDaftar(daftar);
  return baru;
}

export async function hapusProyek(id) {
  const daftar = bacaDaftar();
  const sisa = daftar.filter(x => x.id !== id);
  if (sisa.length === daftar.length) return false;
  tulisDaftar(sisa);
  await hapusBlobFoto(id);
  return true;
}

/* F3.4: Duplikat proyek (menyalin blob foto di IndexedDB hara-foto + klon resep non-destruktif) */
export async function duplikatProyek(id, sufiks = '(Salinan)') {
  const asal = ambilProyek(id);
  if (!asal) return null;
  const blob = await ambilBlobFoto(id);
  const namaBaru = `${asal.nama.replace(/\s*\(Salinan\)\s*$/i, '')} ${sufiks}`.trim().slice(0, 120);
  const salinan = await buatProyek({
    nama: namaBaru,
    blob,
    lebar: asal.lebar,
    tinggi: asal.tinggi,
    resep: asal.resep,
    thumb: asal.thumb,
  });
  return salinan;
}

/* F3.4: Ubah nama proyek secara instan */
export function ubahNamaProyek(id, namaBaru) {
  const bersih = String(namaBaru || '').trim();
  if (!bersih) return null;
  return perbaruiProyek(id, { nama: bersih });
}

/* F4.7: Watermark Preset Sekali Simpan di localStorage (untuk 1-ketuk di editor & Batch Edit) */
const KUNCI_WATERMARK = 'hara.v1.foto.watermark';

export function muatWatermarkTersimpan() {
  try {
    const raw = localStorage.getItem(KUNCI_WATERMARK);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object' || !String(obj.teks || '').trim()) return null;
    return {
      aktif: true,
      teks: String(obj.teks).slice(0, 64),
      posisi: ['br', 'bl', 'tr', 'tl', 'tengah', 'pola'].includes(obj.posisi) ? obj.posisi : 'br',
      warna: typeof obj.warna === 'string' ? obj.warna : '#ffffff',
      ukuran: Math.max(1.5, Math.min(10, Number(obj.ukuran ?? 3.6) || 3.6)),
      opasitas: Math.max(10, Math.min(100, Math.round(Number(obj.opasitas ?? 55) || 55))),
    };
  } catch {
    return null;
  }
}

export function simpanWatermarkTersimpan(wm) {
  const teks = String(wm?.teks || '').trim().slice(0, 64);
  if (!teks) {
    try { localStorage.removeItem(KUNCI_WATERMARK); } catch {}
    return null;
  }
  const bersih = {
    aktif: true,
    teks,
    posisi: ['br', 'bl', 'tr', 'tl', 'tengah', 'pola'].includes(wm.posisi) ? wm.posisi : 'br',
    warna: typeof wm.warna === 'string' ? wm.warna : '#ffffff',
    ukuran: Math.max(1.5, Math.min(10, Number(wm.ukuran ?? 3.6) || 3.6)),
    opasitas: Math.max(10, Math.min(100, Math.round(Number(wm.opasitas ?? 55) || 55))),
  };
  try { localStorage.setItem(KUNCI_WATERMARK, JSON.stringify(bersih)); } catch {}
  return bersih;
}
