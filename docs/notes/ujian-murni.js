/* Persiapan ujian (C8, Tahap 4) — model murni, tanpa impor UI.

   Ruang ujian: wadah belajar yang berisi
     • materi  : catatan pengguna yang dipilih sebagai bahan (judul disalin, supaya tetap terbaca bila catatan dihapus);
     • soal    : pertanyaan dan jawaban yang disusun pengguna sendiri.
   Latihan mengingat memakai antrean yang sama dengan flashcard (C7): berurutan dari soal tertua,
   "Belum" diantrekan lagi di akhir sesi. Tanpa spaced repetition (§2.7 ditunda).

   Versi awal sengaja tidak memuat layer, tape, atau bank soal bawaan (acuan §1.9). Materi bawaan bukan syarat. */

import { antrianAwal, langkahAntrean, ringkasSesi, catatNilai } from './kartu-murni.js?v=20261212052314';

export const MAKS_NAMA = 120;     /* karakter, nama ruang */
export const MAKS_TEKS = 2000;    /* karakter per sisi soal */
export const MAKS_MATERI = 200;   /* jumlah catatan materi per ruang */
export const MAKS_SOAL = 1000;    /* jumlah soal per ruang */

const pangkas = v => (typeof v === 'string' ? v : '').trim();
const bilangan = v => (Number.isInteger(v) && v > 0 ? v : 0);

/* Ruang baru dari isian formulir. Mengembalikan { ok: true, ruang } atau { ok: false, alasan }. */
export function buatRuang({ nama, id, sekarang = Date.now() }) {
  const n = pangkas(nama).slice(0, MAKS_NAMA);
  if (!n) return { ok: false, alasan: 'nama-kosong' };
  return {
    ok: true,
    ruang: {
      id: id || 'u' + sekarang.toString(36) + Math.random().toString(36).slice(2, 7),
      nama: n,
      dibuat: sekarang,
      materi: [],
      soal: [],
    },
  };
}

/* Soal baru. Pertanyaan dan jawaban wajib, dipangkas, maksimal MAKS_TEKS karakter per sisi. */
export function buatSoal({ pertanyaan, jawaban, sumberId = null, sumberJudul = '', id, sekarang = Date.now() }) {
  const p = pangkas(pertanyaan);
  const j = pangkas(jawaban);
  if (!p) return { ok: false, alasan: 'pertanyaan-kosong' };
  if (!j) return { ok: false, alasan: 'jawaban-kosong' };
  if (p.length > MAKS_TEKS || j.length > MAKS_TEKS) return { ok: false, alasan: 'terlalu-panjang' };
  return {
    ok: true,
    soal: {
      id: id || 's' + sekarang.toString(36) + Math.random().toString(36).slice(2, 7),
      pertanyaan: p,
      jawaban: j,
      sumberId: typeof sumberId === 'string' ? sumberId : null,
      sumberJudul: String(sumberJudul || '').slice(0, 300),
      dibuat: sekarang,
      benar: 0,
      salah: 0,
    },
  };
}

/* Membaca daftar ruang dari penyimpanan atau cadangan. Entri rusak dibuang, bukan dilempar. */
export function normalizeUjian(daftar) {
  if (!Array.isArray(daftar)) return [];
  const hasil = [];
  const dilihat = new Set();
  for (const r of daftar) {
    if (!r || typeof r !== 'object') continue;
    if (typeof r.id !== 'string' || !r.id || dilihat.has(r.id)) continue;
    const nama = pangkas(r.nama).slice(0, MAKS_NAMA);
    if (!nama) continue;
    dilihat.add(r.id);

    const materi = [];
    const materiDilihat = new Set();
    for (const m of Array.isArray(r.materi) ? r.materi : []) {
      if (!m || typeof m.id !== 'string' || !m.id || materiDilihat.has(m.id)) continue;
      materiDilihat.add(m.id);
      materi.push({ id: m.id, judul: String(m.judul || '').slice(0, 300) });
      if (materi.length >= MAKS_MATERI) break;
    }

    const soal = [];
    const soalDilihat = new Set();
    for (const s of Array.isArray(r.soal) ? r.soal : []) {
      if (!s || typeof s !== 'object') continue;
      if (typeof s.id !== 'string' || !s.id || soalDilihat.has(s.id)) continue;
      const p = pangkas(s.pertanyaan).slice(0, MAKS_TEKS);
      const j = pangkas(s.jawaban).slice(0, MAKS_TEKS);
      if (!p || !j) continue;
      soalDilihat.add(s.id);
      const item = {
        id: s.id,
        pertanyaan: p,
        jawaban: j,
        sumberId: typeof s.sumberId === 'string' ? s.sumberId : null,
        sumberJudul: String(s.sumberJudul || '').slice(0, 300),
        dibuat: Number.isFinite(s.dibuat) ? s.dibuat : 0,
        benar: bilangan(s.benar),
        salah: bilangan(s.salah),
      };
      if (typeof s.dueAt === 'number' && Number.isFinite(s.dueAt)) item.dueAt = s.dueAt;
      if (typeof s.lastReviewed === 'number' && Number.isFinite(s.lastReviewed)) item.lastReviewed = s.lastReviewed;
      if (typeof s.intervalDays === 'number' && Number.isFinite(s.intervalDays) && s.intervalDays >= 0) item.intervalDays = s.intervalDays;
      if (typeof s.ease === 'number' && Number.isFinite(s.ease) && s.ease >= 1.3) item.ease = s.ease;
      if (Number.isInteger(s.repetitions) && s.repetitions >= 0) item.repetitions = s.repetitions;
      if (Number.isInteger(s.lapses) && s.lapses >= 0) item.lapses = s.lapses;
      soal.push(item);
      if (soal.length >= MAKS_SOAL) break;
    }

    hasil.push({
      id: r.id,
      nama,
      dibuat: Number.isFinite(r.dibuat) ? r.dibuat : 0,
      materi,
      soal,
    });
  }
  return hasil;
}

/* Tambah catatan sebagai materi. Mengembalikan { ok, alasan? }. Mengubah ruang di tempat. */
export function tambahMateri(ruang, { id, judul }) {
  if (typeof id !== 'string' || !id) return { ok: false, alasan: 'catatan-tidak-valid' };
  if (ruang.materi.some(m => m.id === id)) return { ok: false, alasan: 'sudah-ada' };
  if (ruang.materi.length >= MAKS_MATERI) return { ok: false, alasan: 'terlalu-banyak' };
  ruang.materi.push({ id, judul: String(judul || '').slice(0, 300) });
  return { ok: true };
}

export function keluarkanMateri(ruang, id) {
  const sebelum = ruang.materi.length;
  ruang.materi = ruang.materi.filter(m => m.id !== id);
  return ruang.materi.length !== sebelum;
}

/* Tambah soal ke ruang. Mengembalikan { ok, soal? , alasan? }. Mengubah ruang di tempat. */
export function tambahSoal(ruang, isian) {
  if (ruang.soal.length >= MAKS_SOAL) return { ok: false, alasan: 'terlalu-banyak' };
  const hasil = buatSoal(isian);
  if (!hasil.ok) return hasil;
  ruang.soal.push(hasil.soal);
  return { ok: true, soal: hasil.soal };
}

/* Hapus soal. Mengembalikan soal yang dihapus (untuk Urungkan), atau null bila tidak ada. */
export function hapusSoal(ruang, id) {
  const i = ruang.soal.findIndex(s => s.id === id);
  if (i < 0) return null;
  return ruang.soal.splice(i, 1)[0];
}

/* Catat satu jawaban latihan pada soal. nilai: 'ingat' | 'belum'. Mengubah soal di tempat. */
export function catatNilaiSoal(soal, nilai) {
  if (nilai === 'ingat') soal.benar++;
  else if (nilai === 'belum') soal.salah++;
  return soal;
}

/* Urutan latihan: id soal dari yang tertua. Memakai antrean yang sama dengan flashcard. */
export function antrianLatihan(ruang) {
  return antrianAwal(ruang.soal);
}

export { langkahAntrean, ringkasSesi };

/* Ringkasan ruang untuk daftar dan kepala halaman. */
export function statistikRuang(ruang) {
  return {
    materi: ruang.materi.length,
    soal: ruang.soal.length,
    benar: ruang.soal.reduce((a, s) => a + s.benar, 0),
    salah: ruang.soal.reduce((a, s) => a + s.salah, 0),
  };
}

/* ── SRS SM-2 ringan untuk soal ujian (Gelombang 3) ──
   Memakai algoritma SM-2 teruji dari kartu-murni.js dengan 4 tingkat:
   'again' (ulang/belum), 'hard' (sulit), 'good' (ingat), 'easy' (mudah). */

const ALIAS_SRS = {
  belum: 'again',
  ulang: 'again',
  again: 'again',
  sulit: 'hard',
  hard: 'hard',
  ingat: 'good',
  good: 'good',
  mudah: 'easy',
  easy: 'easy',
};

/** Apakah soal sudah jatuh tempo untuk diulang (atau belum pernah dijadwalkan). */
export function soalJatuhTempo(soal, sekarang = Date.now()) {
  if (!soal || typeof soal !== 'object') return false;
  return !Number.isFinite(soal.dueAt) || soal.dueAt <= sekarang;
}

/** Catat nilai SRS SM-2 pada satu soal ujian sekaligus memperbarui penghitung benar/salah. */
export function catatNilaiSoalSrs(soal, nilai, sekarang = Date.now()) {
  if (!soal) return soal;
  const tingkat = ALIAS_SRS[String(nilai || '').toLowerCase()];
  if (!tingkat) return soal;
  return catatNilai({ ...soal }, tingkat, sekarang);
}

/** Antrian latihan berbasis SRS: prioritaskan soal jatuh tempo (paling lama lewat tempo dulu).
    Jika `hanyaJatuhTempo = false`, soal belum jatuh tempo menyusul di belakang. */
export function antrianLatihanSrs(daftar, sekarang = Date.now(), hanyaJatuhTempo = true) {
  if (!Array.isArray(daftar)) return [];
  const due = [];
  const nanti = [];
  for (const s of daftar) {
    if (!s || !s.id) continue;
    if (soalJatuhTempo(s, sekarang)) due.push(s);
    else nanti.push(s);
  }
  due.sort((a, b) => (a.dueAt || 0) - (b.dueAt || 0) || (a.dibuat || 0) - (b.dibuat || 0));
  if (hanyaJatuhTempo) return due.map(s => s.id);
  nanti.sort((a, b) => (a.dueAt || 0) - (b.dueAt || 0) || (a.dibuat || 0) - (b.dibuat || 0));
  return [...due, ...nanti].map(s => s.id);
}

/** Statistik SRS untuk satu ruang ujian. */
export function statistikSrsRuang(ruang, sekarang = Date.now()) {
  const daftar = (ruang && Array.isArray(ruang.soal)) ? ruang.soal : [];
  let jatuhTempo = 0;
  let dikuasai = 0;
  let totalEase = 0;
  for (const s of daftar) {
    if (soalJatuhTempo(s, sekarang)) jatuhTempo++;
    if ((s.intervalDays || 0) >= 6 && (s.repetitions || 0) >= 2) dikuasai++;
    totalEase += (typeof s.ease === 'number' && Number.isFinite(s.ease)) ? s.ease : 2.5;
  }
  return {
    total: daftar.length,
    jatuhTempo,
    dikuasai,
    rataEase: daftar.length ? Math.round((totalEase / daftar.length) * 100) / 100 : 2.5,
  };
}

/** Label singkat pratinjau interval berikutnya untuk tombol penilaian SRS (mis. '10m', '1h', '6h'). */
export function labelIntervalSrs(soal, tingkat, sekarang = Date.now()) {
  const hasil = catatNilaiSoalSrs(soal || {}, tingkat, sekarang);
  if (!hasil || typeof hasil.dueAt !== 'number') return '';
  const diffMnt = Math.max(1, Math.round((hasil.dueAt - sekarang) / 60000));
  if (diffMnt < 60) return `${diffMnt}m`;
  const hari = Math.max(1, Math.round(hasil.intervalDays || (diffMnt / 1440)));
  return `${hari}h`;
}
