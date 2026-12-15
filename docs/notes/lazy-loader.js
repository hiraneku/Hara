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

export const muatDataIo = () => muat('data-io', () => import('./data-io.js?v=20261215141012'));
export const muatFiturLanjutan = () => muat('fitur-lanjutan', () => import('./fitur-lanjutan-ui.js?v=20261215141012'));
export const muatAlatCerdas = () => muat('alat-cerdas', () => import('./alat-cerdas.js?v=20261215141012'));
export const muatStatistik = () => muat('statistik', () => import('./statistik-ui.js?v=20261215141012'));
export const muatPenampilPdf = () => muat('pdf-penampil', () => import('./pdf/penampil.js?v=20261215141012'));
export const muatShare = () => muat('share', () => import('./share.js?v=20261215141012'));
export const muatTemplat = () => muat('templat', () => import('./templat.js?v=20261215141012'));
export const muatKertas = () => muat('kertas', () => import('./kertas.js?v=20261215141012'));
export const muatInfoCatatan = () => muat('info-catatan', () => import('./info-catatan.js?v=20261215141012'));
export const muatRenamerAlat = () => muat('renamer-alat', () => import('../renamer/alat.js?v=20261215141012'));
export const muatTanyaVault = () => muat('tanya-vault', () => import('./tanya-vault.js?v=20261215141012'));
export const muatAsistenTulis = () => muat('asisten-tulis', () => import('./asisten-tulis.js?v=20261215141012'));
export const muatInboxCerdas = () => muat('inbox-cerdas', () => import('./inbox-cerdas.js?v=20261215141012'));
export const muatBlokV3 = () => muat('blok-v3', () => import('./editor/blok-v3-interaksi.js?v=20261215141012'));
export const muatKanvasSpasial = () => muat('kanvas-spasial', () => import('./kanvas-spasial.js?v=20261215141012'));
export const muatGrafCerdas = () => muat('graf-cerdas', () => import('./graf-cerdas.js?v=20261215141012'));
export const muatMindmapOutline = () => muat('mindmap-outline', () => import('./mindmap-outline.js?v=20261215141012'));
export const muatEntitasCerdas = () => muat('entitas-cerdas', () => import('./entitas-cerdas.js?v=20261215141012'));
export const muatSplitView = () => muat('split-view', () => import('./split-view.js?v=20261215141012'));
export const muatPresentasi = () => muat('presentasi', () => import('./presentasi.js?v=20261215141012'));
export const muatTextExpander = () => muat('text-expander', () => import('./text-expander.js?v=20261215141012'));
export const muatWritingCoach = () => muat('writing-coach', () => import('./writing-coach.js?v=20261215141012'));
export const muatRiwayatDiff = () => muat('riwayat-diff', () => import('./riwayat-diff.js?v=20261215141012'));
export const muatTimeBlocking = () => muat('time-blocking', () => import('./time-blocking.js?v=20261215141012'));
export const muatTugasLanjutan = () => muat('tugas-lanjutan', () => import('./tugas-lanjutan.js?v=20261215141012'));
export const muatPomodoroCatatan = () => muat('pomodoro-catatan', () => import('./pomodoro-catatan.js?v=20261215141012'));
export const muatJurnalCerdas = () => muat('jurnal-cerdas', () => import('./jurnal-cerdas.js?v=20261215141012'));
export const muatBelajarCloze = () => muat('belajar-cloze', () => import('./belajar-cloze.js?v=20261215141012'));
export const muatPemindaiDokumen = () => muat('pemindai-dokumen', () => import('./pemindai-dokumen.js?v=20261215141012'));
export const muatAudioBab = () => muat('audio-bab', () => import('./audio-bab.js?v=20261215141012'));
export const muatEksporPro = () => muat('ekspor-pro', () => import('./ekspor-pro.js?v=20261215141012'));
export const muatImporVault = () => muat('impor-vault', () => import('./impor-vault.js?v=20261215141012'));
export const muatSoundtrackCatatan = () => muat('soundtrack-catatan', () => import('./soundtrack-catatan.js?v=20261215141012'));

export async function muatCariGanti() {
  const m = await muat('cari-ganti', () => import('./cari-ganti.js?v=20261215141012'));
  if (typeof m.bindCariGanti === 'function') m.bindCariGanti();
  return m;
}

export async function muatFokus() {
  const m = await muat('fokus', () => import('./fokus.js?v=20261215141012'));
  if (typeof m.pasangFokus === 'function') m.pasangFokus();
  return m;
}

export async function muatAmbience() {
  const m = await muat('ambience', () => import('./ambience.js?v=20261215141012'));
  if (typeof m.pasangAmbience === 'function') m.pasangAmbience();
  return m;
}

export async function muatSinkronisasi() {
  const m = await muat('sinkronisasi', () => import('./sinkronisasi-ui.js?v=20261215141012'));
  if (typeof m.bindSinkronisasi === 'function') m.bindSinkronisasi();
  return m;
}

export async function muatUjian() {
  const m = await muat('ujian', () => import('./ujian.js?v=20261215141012'));
  if (typeof m.pasangUjian === 'function') m.pasangUjian();
  return m;
}
