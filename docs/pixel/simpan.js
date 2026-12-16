/* Studio Piksel Hara — Penyimpanan Proyek Offline (IndexedDB + Fallback Memori)
   Menyimpan proyek pixel art lengkap dengan seluruh cel Uint32Array & thumbnail tajam. */

import { buatProyekBaru, buatProyekStarter, renderKeKanvas, kunciCel, normalisasiLayer } from './mesin.js?v=20261216024527';

const DB_NAMA = 'hara.pixel.v1';
const DB_VERSI = 1;
const STORE_NAMA = 'proyek';
const KEY_TERAKHIR = 'hara.pixel.lastId';
const KEY_STARTER = 'hara.pixel.starterInit';

let dbPromise = null;
const memFallback = new Map();

function bukaDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise(res => {
    try {
      const req = indexedDB.open(DB_NAMA, DB_VERSI);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAMA)) {
          db.createObjectStore(STORE_NAMA, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => res(req.result);
      req.onerror = () => res(null);
    } catch {
      res(null);
    }
  });
  return dbPromise;
}

/** Ubah proyek ke bentuk terserialisasi (ArrayBuffer per cel + thumbnail dataURL). */
export function serialisasiProyek(proyek) {
  const cels = {};
  for (const [k, v] of Object.entries(proyek.cels || {})) {
    if (v instanceof Uint32Array) cels[k] = v.slice().buffer;
  }
  let thumb = proyek.thumb || '';
  if (typeof document !== 'undefined') {
    try {
      const skala = Math.max(1, Math.min(8, Math.floor(256 / Math.max(proyek.lebar, proyek.tinggi))));
      thumb = renderKeKanvas(proyek, { skala }).toDataURL('image/png');
    } catch {}
  }
  return {
    id: proyek.id,
    nama: proyek.nama,
    lebar: proyek.lebar,
    tinggi: proyek.tinggi,
    dibuat: proyek.dibuat,
    diubah: proyek.diubah || Date.now(),
    paletId: proyek.paletId || 'endesga32',
    paletKustom: Array.isArray(proyek.paletKustom) ? proyek.paletKustom.slice(0, 64) : [],
    layerAktif: proyek.layerAktif || 0,
    frameAktif: proyek.frameAktif || 0,
    layer: proyek.layer,
    frame: proyek.frame,
    tags: Array.isArray(proyek.tags) ? proyek.tags : [],
    celLinks: proyek.celLinks || {},
    pivot: proyek.pivot ? { ...proyek.pivot } : undefined,
    hitboxes: Array.isArray(proyek.hitboxes) ? proyek.hitboxes.map(h => ({ ...h })) : undefined,
    nineSlice: proyek.nineSlice ? { ...proyek.nineSlice } : undefined,
    rig: proyek.rig ? JSON.parse(JSON.stringify(proyek.rig)) : undefined,
    indeks: proyek.indeks ? JSON.parse(JSON.stringify(proyek.indeks)) : undefined,
    cels,
    thumb,
  };
}

/** Pulihkan proyek dari bentuk terserialisasi menjadi Uint32Array utuh. */
export function deserialisasiProyek(raw) {
  if (!raw || !raw.id) return buatProyekBaru();
  const p = buatProyekBaru({
    id: raw.id,
    nama: raw.nama,
    lebar: raw.lebar,
    tinggi: raw.tinggi,
    paletId: raw.paletId || 'endesga32',
    paletKustom: raw.paletKustom || [],
  });
  p.dibuat = raw.dibuat || p.dibuat;
  p.diubah = raw.diubah || p.diubah;
  p.thumb = raw.thumb || '';
  if (Array.isArray(raw.layer) && raw.layer.length) p.layer = raw.layer.map((l, i) => normalisasiLayer(l, i));
  if (Array.isArray(raw.frame) && raw.frame.length) p.frame = raw.frame;
  p.tags = Array.isArray(raw.tags) ? raw.tags.map(t => ({ ...t })) : [];
  p.celLinks = raw.celLinks && typeof raw.celLinks === 'object' ? { ...raw.celLinks } : {};
  if (raw.pivot && typeof raw.pivot === 'object') p.pivot = { ...raw.pivot };
  if (Array.isArray(raw.hitboxes)) p.hitboxes = raw.hitboxes.map(h => ({ ...h }));
  if (raw.nineSlice && typeof raw.nineSlice === 'object') p.nineSlice = { ...raw.nineSlice };
  if (raw.rig && typeof raw.rig === 'object') p.rig = JSON.parse(JSON.stringify(raw.rig));
  if (raw.indeks && typeof raw.indeks === 'object') p.indeks = JSON.parse(JSON.stringify(raw.indeks));
  p.layerAktif = Math.min(p.layer.length - 1, Math.max(0, raw.layerAktif || 0));
  p.frameAktif = Math.min(p.frame.length - 1, Math.max(0, raw.frameAktif || 0));
  p.cels = {};
  const len = p.lebar * p.tinggi;
  for (const [k, buf] of Object.entries(raw.cels || {})) {
    if (buf instanceof Uint32Array) p.cels[k] = buf.length === len ? buf.slice() : new Uint32Array(len);
    else if (buf instanceof ArrayBuffer) {
      const arr = new Uint32Array(buf);
      p.cels[k] = arr.length === len ? arr : new Uint32Array(len);
    }
  }
  const kUtama = kunciCel(p.layer[0].id, p.frame[0].id);
  if (!p.cels[kUtama]) p.cels[kUtama] = new Uint32Array(len);
  return p;
}

export async function simpanProyek(proyek) {
  proyek.diubah = Date.now();
  const data = serialisasiProyek(proyek);
  proyek.thumb = data.thumb;
  try { localStorage.setItem(KEY_TERAKHIR, proyek.id); } catch {}
  const db = await bukaDb();
  if (!db) {
    memFallback.set(data.id, data);
    return true;
  }
  return new Promise(res => {
    try {
      const tx = db.transaction(STORE_NAMA, 'readwrite');
      tx.objectStore(STORE_NAMA).put(data);
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    } catch {
      res(false);
    }
  });
}

export async function daftarProyek({ buatStarter = true } = {}) {
  const db = await bukaDb();
  let semua = [];
  if (!db) {
    semua = [...memFallback.values()];
  } else {
    semua = await new Promise(res => {
      try {
        const tx = db.transaction(STORE_NAMA, 'readonly');
        const req = tx.objectStore(STORE_NAMA).getAll();
        req.onsuccess = () => res(req.result || []);
        req.onerror = () => res([]);
      } catch {
        res([]);
      }
    });
  }
  if (!semua.length) {
    let sudahInit = false;
    try { sudahInit = localStorage.getItem(KEY_STARTER) === '1'; } catch {}
    if (!sudahInit && buatStarter) {
      const starter = buatProyekStarter();
      await simpanProyek(starter);
      try { localStorage.setItem(KEY_STARTER, '1'); } catch {}
      semua = [serialisasiProyek(starter)];
    }
  } else if (buatStarter) {
    try { localStorage.setItem(KEY_STARTER, '1'); } catch {}
  }
  return semua.sort((a, b) => (b.diubah || 0) - (a.diubah || 0));
}

export async function muatProyek(id) {
  const db = await bukaDb();
  let raw = null;
  if (!db) {
    raw = memFallback.get(id) || null;
  } else {
    raw = await new Promise(res => {
      try {
        const tx = db.transaction(STORE_NAMA, 'readonly');
        const req = tx.objectStore(STORE_NAMA).get(id);
        req.onsuccess = () => res(req.result || null);
        req.onerror = () => res(null);
      } catch {
        res(null);
      }
    });
  }
  return raw ? deserialisasiProyek(raw) : null;
}

export async function hapusProyek(id) {
  const db = await bukaDb();
  if (!db) {
    memFallback.delete(id);
    return true;
  }
  return new Promise(res => {
    try {
      const tx = db.transaction(STORE_NAMA, 'readwrite');
      tx.objectStore(STORE_NAMA).delete(id);
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    } catch {
      res(false);
    }
  });
}

export async function duplikatProyek(id) {
  const asal = await muatProyek(id);
  if (!asal) return null;
  const now = Date.now();
  const salin = deserialisasiProyek(serialisasiProyek(asal));
  salin.id = `px_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  salin.nama = `${asal.nama} (Salinan)`;
  salin.dibuat = now;
  salin.diubah = now;
  await simpanProyek(salin);
  return salin;
}

export function idProyekTerakhir() {
  try { return localStorage.getItem(KEY_TERAKHIR) || ''; } catch { return ''; }
}
