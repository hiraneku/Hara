/* Penyimpanan & antrean handoff modul Audio Editor Hara.
   Voice Recorder menaruh salinan blob di sini, lalu membuka route audio-editor.
   Audio Editor dapat juga menerima berkas audio langsung dari perangkat. */

import { normalisasiBookmarks, normalisasiMetadata, normalisasiPeaks } from '../rekaman/audio.js?v=20261216024527';

const DB = 'hara-audio-editor-v1';
let dbPromise = null;
let cacheDaftar = null;
const memori = new Map();

const uid = () => `ae_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
const adaIdb = () => typeof indexedDB !== 'undefined';

function bukaDb() {
  if (!adaIdb()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('proyek')) req.result.createObjectStore('proyek');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { dbPromise = null; reject(req.error || new Error('Gagal membuka Audio Editor')); };
  });
  return dbPromise;
}

async function get(id) {
  const db = await bukaDb();
  if (!db) return memori.get(id) || null;
  return new Promise((res, rej) => {
    const tx = db.transaction('proyek', 'readonly');
    const req = tx.objectStore('proyek').get(id);
    req.onsuccess = () => res(req.result || null);
    req.onerror = () => rej(req.error);
  });
}

async function all() {
  const db = await bukaDb();
  if (!db) return [...memori.values()];
  return new Promise((res, rej) => {
    const tx = db.transaction('proyek', 'readonly');
    const req = tx.objectStore('proyek').getAll();
    req.onsuccess = () => res(Array.isArray(req.result) ? req.result : []);
    req.onerror = () => rej(req.error);
  });
}

async function put(proyek) {
  const db = await bukaDb();
  if (!db) { memori.set(proyek.id, proyek); return proyek; }
  return new Promise((res, rej) => {
    const tx = db.transaction('proyek', 'readwrite');
    tx.objectStore('proyek').put(proyek, proyek.id);
    tx.oncomplete = () => res(proyek);
    tx.onerror = () => rej(tx.error);
  });
}

async function del(id) {
  const db = await bukaDb();
  if (!db) { memori.delete(id); return true; }
  return new Promise((res, rej) => {
    const tx = db.transaction('proyek', 'readwrite');
    tx.objectStore('proyek').delete(id);
    tx.oncomplete = () => res(true);
    tx.onerror = () => rej(tx.error);
  });
}

export async function buatHandoffAudioEditor(rekaman = {}, blob, peaks = []) {
  if (!blob) throw new Error('Blob audio untuk Audio Editor kosong.');
  const durasi = Math.max(0, Number(rekaman.durasi) || 0);
  const proyek = {
    id: uid(),
    judul: String(rekaman.judul || 'Audio tanpa judul').slice(0, 180),
    sumber: 'voice-recorder',
    sumberId: String(rekaman.id || ''),
    dibuat: Date.now(),
    diubah: Date.now(),
    durasi,
    mime: String(rekaman.mime || blob.type || 'audio/webm'),
    ukuran: blob.size || 0,
    metadata: normalisasiMetadata({ judul: rekaman.judul, ...(rekaman.metadata || {}) }),
    bookmarks: normalisasiBookmarks(rekaman.bookmarks || [], durasi),
    catatan: String(rekaman.catatan || '').slice(0, 20000),
    folderId: String(rekaman.folderId || 'umum'),
    trim: {
      mulai: Math.max(0, Number(rekaman.trim?.mulai) || 0),
      akhir: Math.max(0, Number(rekaman.trim?.akhir) || durasi),
    },
    efek: { gain: 1, fadeIn: 0, fadeOut: 0, normalize: false, noiseReduction: false },
    blob,
    peaks: normalisasiPeaks(peaks || [], Math.max(64, peaks?.length || 240)),
  };
  await put(proyek);
  cacheDaftar = null;
  return proyek;
}

export async function imporBerkasAudioEditor(file) {
  if (!file) throw new Error('Berkas audio tidak dipilih.');
  const judul = String(file.name || 'Audio impor').replace(/\.[^.]+$/, '');
  const proyek = {
    id: uid(),
    judul: judul.slice(0, 180),
    sumber: 'berkas',
    sumberId: '',
    dibuat: Date.now(),
    diubah: Date.now(),
    durasi: 0,
    mime: file.type || 'audio/mpeg',
    ukuran: file.size || 0,
    metadata: normalisasiMetadata({ judul }),
    bookmarks: [],
    catatan: '',
    folderId: 'umum',
    trim: { mulai: 0, akhir: 0 },
    efek: { gain: 1, fadeIn: 0, fadeOut: 0, normalize: false, noiseReduction: false },
    blob: file,
    peaks: [],
  };
  await put(proyek);
  cacheDaftar = null;
  return proyek;
}

export async function daftarProyekAudioEditor() {
  if (cacheDaftar) return cacheDaftar.slice();
  const list = await all();
  cacheDaftar = list.slice().sort((a, b) => (b.diubah || 0) - (a.diubah || 0));
  return cacheDaftar.slice();
}

export async function muatProyekAudioEditor(id) {
  const p = await get(id);
  return p || null;
}

export async function simpanProyekAudioEditor(proyek) {
  if (!proyek?.id) return null;
  const out = { ...proyek, diubah: Date.now() };
  await put(out);
  cacheDaftar = null;
  return out;
}

export async function hapusProyekAudioEditor(id) {
  await del(id);
  cacheDaftar = null;
  return true;
}

export function resetAudioEditorUntukUji() {
  dbPromise = null;
  cacheDaftar = null;
  memori.clear();
}