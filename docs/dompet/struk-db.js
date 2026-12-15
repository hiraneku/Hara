/* Dompet Pribadi — Penyimpanan Foto Struk Terkompresi (#5).
   - Menggunakan IndexedDB terdedikasi ('hara-dompet-struk-v1') sehingga localStorage tetap ringan.
   - Otomatis fallback ke Map memori bila IndexedDB tidak tersedia (mode privat / uji jsdom).
   - Saat Brankas AES-GCM 256-bit aktif (frasa sandi tersedia di memori), foto struk
     otomatis dienkripsi sebelum disimpan ke disk dan didekripsi hanya saat dibuka. */

const DB_NAME = 'hara-dompet-struk-v1';
const STORE = 'struk';
const memFallback = new Map();
let dbPromise = null;

function adaIDB() {
  try { return typeof indexedDB !== 'undefined' && !!indexedDB.open; } catch { return false; }
}

function bukaDb() {
  if (!adaIDB()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { dbPromise = null; resolve(null); };
    } catch { dbPromise = null; resolve(null); }
  });
  return dbPromise;
}

async function idbPut(k, v) {
  const db = await bukaDb();
  if (!db) { memFallback.set(k, v); return true; }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(v, k);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch { memFallback.set(k, v); resolve(true); }
  });
}

async function idbGet(k) {
  const db = await bukaDb();
  if (!db) return memFallback.get(k) || null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(k);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch { resolve(memFallback.get(k) || null); }
  });
}

async function idbDel(k) {
  const db = await bukaDb();
  if (!db) { memFallback.delete(k); return true; }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(k);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch { memFallback.delete(k); resolve(true); }
  });
}

export async function kompresFotoStruk(file, maxSisi = 960, kualitas = 0.72) {
  if (!file) throw new Error('Berkas kosong');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((ok, gagal) => { img.onload = ok; img.onerror = gagal; img.src = url; });
    const wAsli = img.naturalWidth || img.width || 1;
    const hAsli = img.naturalHeight || img.height || 1;
    const skala = Math.min(1, maxSisi / Math.max(wAsli, hAsli));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(wAsli * skala));
    canvas.height = Math.max(1, Math.round(hAsli * skala));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak tersedia');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', kualitas);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function simpanStrukTx(txId, dataUrl, frasaAktif = '') {
  if (!txId || !dataUrl) return false;
  if (frasaAktif) {
    const { enkripsiTeks } = await import('../core/enkripsi.js?v=20261215160235');
    const paket = await enkripsiTeks(dataUrl, frasaAktif);
    return idbPut(txId, { enc: true, paket, ukuran: dataUrl.length, ts: Date.now() });
  }
  return idbPut(txId, { enc: false, dataUrl, ukuran: dataUrl.length, ts: Date.now() });
}

export async function muatStrukTx(txId, frasaAktif = '') {
  if (!txId) return null;
  const rec = await idbGet(txId);
  if (!rec) return null;
  if (rec.enc) {
    if (!frasaAktif) return null;
    const { dekripsiTeks } = await import('../core/enkripsi.js?v=20261215160235');
    return await dekripsiTeks(rec.paket, frasaAktif);
  }
  return rec.dataUrl || null;
}

export async function hapusStrukTx(txId) {
  if (!txId) return false;
  return idbDel(txId);
}

export function resetStrukMemUntukUji() {
  memFallback.clear();
}
