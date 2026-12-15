/* Studio Zine & Komik — IndexedDB Penyimpanan Proyek Besar (pola struk-db.js).
   - DB: 'hara-zine-v1', store 'proyek' (keyPath: 'id')
   - Fallback memori/localStorage aman di lingkungan tanpa IndexedDB (mis. jsdom). */

const DB_NAME = 'hara-zine-v1';
const DB_VER = 1;
const STORE_PROYEK = 'proyek';

let dbPromise = null;
const memFallback = new Map();

const adaIdb = () => typeof globalThis.indexedDB !== 'undefined' && globalThis.indexedDB !== null;

function bukaDb() {
  if (!adaIdb()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((ok, gagal) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PROYEK)) {
          db.createObjectStore(STORE_PROYEK, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => ok(req.result);
      req.onerror = () => { dbPromise = null; gagal(req.error); };
    } catch (e) { dbPromise = null; gagal(e); }
  });
  return dbPromise;
}

export async function idbSimpanProyek(proyek) {
  if (!proyek?.id) return false;
  memFallback.set(proyek.id, proyek);
  const db = await bukaDb().catch(() => null);
  if (!db) return false;
  return await new Promise(ok => {
    try {
      const tx = db.transaction(STORE_PROYEK, 'readwrite');
      tx.objectStore(STORE_PROYEK).put(proyek);
      tx.oncomplete = () => ok(true);
      tx.onerror = () => ok(false);
    } catch { ok(false); }
  });
}

export async function idbDaftarProyek() {
  const db = await bukaDb().catch(() => null);
  if (!db) return [...memFallback.values()];
  return await new Promise(ok => {
    try {
      const tx = db.transaction(STORE_PROYEK, 'readonly');
      const req = tx.objectStore(STORE_PROYEK).getAll();
      req.onsuccess = () => ok(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => ok([...memFallback.values()]);
    } catch { ok([...memFallback.values()]); }
  });
}

export async function idbHapusProyek(id) {
  memFallback.delete(id);
  const db = await bukaDb().catch(() => null);
  if (!db) return false;
  return await new Promise(ok => {
    try {
      const tx = db.transaction(STORE_PROYEK, 'readwrite');
      tx.objectStore(STORE_PROYEK).delete(id);
      tx.oncomplete = () => ok(true);
      tx.onerror = () => ok(false);
    } catch { ok(false); }
  });
}

export async function kompresGambarDataUrl(fileOrDataUrl, maksSisi = 1280, kualitas = 0.84) {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return typeof fileOrDataUrl === 'string' ? fileOrDataUrl : '';
  }
  const src = typeof fileOrDataUrl === 'string'
    ? fileOrDataUrl
    : await new Promise(res => {
        const r = new FileReader();
        r.onload = () => res(typeof r.result === 'string' ? r.result : '');
        r.onerror = () => res('');
        r.readAsDataURL(fileOrDataUrl);
      });
  if (!src || src.length < 180000) return src;
  return await new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const skala = Math.min(1, maksSisi / Math.max(w, h, 1));
      if (skala >= 1 && src.startsWith('data:image/jpeg')) { resolve(src); return; }
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(w * skala));
      cv.height = Math.max(1, Math.round(h * skala));
      const ctx = cv.getContext('2d');
      if (!ctx) { resolve(src); return; }
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      const out = cv.toDataURL('image/jpeg', kualitas);
      resolve(out.length < src.length ? out : src);
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

export function resetMemDbZineUntukUji() {
  memFallback.clear();
}
