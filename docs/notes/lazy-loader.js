/* Pemuat modul sekunder on-demand (Gelombang 2 — Code Splitting).
   Menunda unduhan & parsing modul berat hingga pengguna benar-benar membuka
   fiturnya. Setiap `import('...')` memakai string literal agar ikut diperbarui
   otomatis oleh `node tools/version.mjs` (mencegah cache mismatch / double module). */

const _cache = new Map();

function muat(kunci, loader) {
  let p = _cache.get(kunci);
  if (!p) {
    p = loader().catch(err => {
      _cache.delete(kunci);
      throw err;
    });
    _cache.set(kunci, p);
  }
  return p;
}

export const muatDataIo = () => muat('data-io', () => import('./data-io.js?v=20261212072122'));
export const muatFiturLanjutan = () => muat('fitur-lanjutan', () => import('./fitur-lanjutan-ui.js?v=20261212072122'));
export const muatAlatCerdas = () => muat('alat-cerdas', () => import('./alat-cerdas.js?v=20261212072122'));
export const muatStatistik = () => muat('statistik', () => import('./statistik-ui.js?v=20261212072122'));
export const muatPenampilPdf = () => muat('pdf-penampil', () => import('./pdf/penampil.js?v=20261212072122'));
export const muatShare = () => muat('share', () => import('./share.js?v=20261212072122'));
export const muatTemplat = () => muat('templat', () => import('./templat.js?v=20261212072122'));
export const muatKertas = () => muat('kertas', () => import('./kertas.js?v=20261212072122'));
export const muatInfoCatatan = () => muat('info-catatan', () => import('./info-catatan.js?v=20261212072122'));
export const muatRenamerAlat = () => muat('renamer-alat', () => import('../renamer/alat.js?v=20261212072122'));

export async function muatCariGanti() {
  const m = await muat('cari-ganti', () => import('./cari-ganti.js?v=20261212072122'));
  if (typeof m.bindCariGanti === 'function') m.bindCariGanti();
  return m;
}

export async function muatFokus() {
  const m = await muat('fokus', () => import('./fokus.js?v=20261212072122'));
  if (typeof m.pasangFokus === 'function') m.pasangFokus();
  return m;
}

export async function muatAmbience() {
  const m = await muat('ambience', () => import('./ambience.js?v=20261212072122'));
  if (typeof m.pasangAmbience === 'function') m.pasangAmbience();
  return m;
}

export async function muatSinkronisasi() {
  const m = await muat('sinkronisasi', () => import('./sinkronisasi-ui.js?v=20261212072122'));
  if (typeof m.bindSinkronisasi === 'function') m.bindSinkronisasi();
  return m;
}

export async function muatUjian() {
  const m = await muat('ujian', () => import('./ujian.js?v=20261212072122'));
  if (typeof m.pasangUjian === 'function') m.pasangUjian();
  return m;
}
