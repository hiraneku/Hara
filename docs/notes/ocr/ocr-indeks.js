/* Indeks teks OCR ringan di localStorage (Gelombang 3).
   Menyimpan ringkasan teks hasil OCR PDF per blobId agar pencarian global
   (baik Web Worker maupun thread utama) bisa mengindeks teks hasil OCR
   secara sinkron tanpa perlu membuka IndexedDB untuk setiap catatan. */

const KUNCI = 'hara.ocr.idx.v1';
const BATAS_PER_BLOB = 16000;
const BATAS_TOTAL_BLOB = 80;

let _rawCache = null;
let _mapCache = null;

function bacaPeta() {
  try {
    const raw = localStorage.getItem(KUNCI);
    if (raw === _rawCache && _mapCache) return _mapCache;
    _rawCache = raw;
    if (!raw) { _mapCache = {}; return _mapCache; }
    const obj = JSON.parse(raw);
    _mapCache = (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
    return _mapCache;
  } catch {
    _rawCache = null;
    _mapCache = {};
    return _mapCache;
  }
}

function tulisPeta(peta) {
  try {
    /* Jaga ukuran agar tidak memenuhi kuota localStorage */
    const keys = Object.keys(peta);
    if (keys.length > BATAS_TOTAL_BLOB) {
      for (const k of keys.slice(0, keys.length - BATAS_TOTAL_BLOB)) delete peta[k];
    }
    const raw = JSON.stringify(peta);
    localStorage.setItem(KUNCI, raw);
    _rawCache = raw;
    _mapCache = peta;
  } catch { /* kuota penuh atau mode privat: abaikan tanpa error */ }
}

/** Rangkai & simpan teks hasil OCR halaman-halaman PDF ke indeks pencarian global. */
export function simpanIndeksOcr(blobId, hal) {
  if (!blobId || !hal || typeof hal !== 'object') return '';
  const teks = Object.keys(hal)
    .sort((a, b) => Number(a) - Number(b))
    .map(k => String(hal[k] || '').trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .slice(0, BATAS_PER_BLOB);
  const peta = { ...bacaPeta() };
  if (teks) peta[String(blobId)] = teks;
  else delete peta[String(blobId)];
  tulisPeta(peta);
  return teks;
}

/** Baca teks OCR terindeks untuk satu blobId (O(1) dari cache memori). */
export function bacaTeksOcrBlob(blobId) {
  if (!blobId) return '';
  const peta = bacaPeta();
  return String(peta[String(blobId)] || '');
}

/** Hapus indeks OCR milik satu blobId. */
export function hapusIndeksOcr(blobId) {
  if (!blobId) return;
  const peta = { ...bacaPeta() };
  if (!(String(blobId) in peta)) return;
  delete peta[String(blobId)];
  tulisPeta(peta);
}

/** Kumpulkan seluruh teks OCR dari lampiran berkas di sebuah catatan. */
export function teksOcrCatatan(note) {
  if (!note || !Array.isArray(note.blocks) || !note.blocks.length) return '';
  const peta = bacaPeta();
  if (!Object.keys(peta).length) return '';
  const bagian = [];
  for (const b of note.blocks) {
    const id = b && b.meta && b.meta.blobId;
    if (!id) continue;
    const t = peta[String(id)];
    if (t) bagian.push(t);
  }
  return bagian.join(' ');
}

/** Reset cache internal (dipakai saat pengujian). */
export function _resetCacheOcrIndeks() {
  _rawCache = null;
  _mapCache = null;
}
