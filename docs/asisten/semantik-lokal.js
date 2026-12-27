/* Lapisan semantik lokal opsional untuk pencarian pengetahuan (19K.14).
   Modul daun murni (tanpa DOM/state): hanya menghitung dari token, peta
   lokasi indeks 19A/B, dan frekuensi dokumen yang disuntik pemanggil.

   Batas yang disengaja, sama dengan tahap 19F–19K.13:
   - Semantik hanya membantu peringkat dan, sebagai fallback saat hasil
     persis kosong, mengusulkan kandidat lewat kelompok sinonim RAG yang
     sudah dideklarasikan. Ia tidak pernah menjadi bukti: sumber yang
     ditampilkan tetap blok literal dari indeks, dan label hasil tetap
     membedakan kata persis dari padanan.
   - Kueri dikutip, identitas, tag, folder, proyek, relasi, dan aksi tulis
     tidak pernah diperluas oleh modul ini; pemanggil yang memutuskan
     kapan fungsi-fungsi di sini boleh dipanggil.
   - Tanpa jaringan, tanpa model yang diunduh, tanpa penyimpanan baru.
     Semua hitungan dibatasi agar tidak membuka seluruh vault secara bebas. */

import {
  KELOMPOK_SINONIM, keluargaKata, normalisasiKata,
} from './kamus-topik.js?v=20261216024527';
import { keluargaFuzzyKamus } from './fuzzy-topik.js?v=20261216024527';

export const MAKS_TOKEN_SEMANTIK = 512;

/* Saklar pengguna: lokal deterministik, bawaan aktif, dimatikan eksplisit
   berarti perilaku pencarian pengetahuan kembali persis seperti sebelum
   19K.14 (urutan lama, tanpa fallback konsep). */
export function semantikAktif(pref = null) {
  return !pref || pref.semantikLokalAktif !== false;
}

/* IDF halus ala BM25: selalu >= 0, turun monoton terhadap df. */
export function idfHalus(df = 0, totalDok = 1) {
  const n = Math.max(1, Math.floor(Number(totalDok) || 1));
  const d = Math.min(n, Math.max(0, Math.floor(Number(df) || 0)));
  return Math.log(1 + (n - d + 0.5) / (d + 0.5));
}

/* Himpunan token yang frekuensi dokumennya layak dihitung: istilah asli
   selalu ikut; perluasan hanya dari keluarga kamus topik (19K.9) dan
   keluarga fuzzy kamus (19K.10) yang sudah teridentifikasi. Token yang
   sama sekali tidak dikenal tidak memicu pemindaian keluarga baru. */
export function tokenRelevanSemantik(istilah = [], { perluas = false } = {}) {
  const hasil = new Set();
  for (const mentah of istilah || []) {
    const k = normalisasiKata(mentah);
    if (!k) continue;
    hasil.add(k);
    if (perluas) {
      for (const alt of keluargaKata(k, 'topik')) {
        if (hasil.size >= MAKS_TOKEN_SEMANTIK) return hasil;
        hasil.add(alt);
      }
      for (const alt of keluargaFuzzyKamus(k)) {
        if (hasil.size >= MAKS_TOKEN_SEMANTIK) return hasil;
        hasil.add(alt);
      }
    }
    if (hasil.size >= MAKS_TOKEN_SEMANTIK) break;
  }
  return hasil;
}

/* Kelompok sinonim RAG yang memuat kata ini (lebih luas dari kamus topik;
   hanya dipakai sebagai fallback konsep di jalur pencarian topik). */
export function kelompokSinonimKata(kata = '') {
  const k = normalisasiKata(kata);
  if (!k) return [];
  for (const grup of KELOMPOK_SINONIM) {
    if (grup.includes(k)) return grup;
  }
  return [];
}

/* Fallback konsep: setiap istilah kueri wajib menemukan dirinya sendiri
   atau satu padanan dari kelompok sinonimnya di dalam lokasi catatan.
   Pilihan padanan deterministik mengikuti urutan grup (bobot lokasi
   terbesar menang; seri mempertahankan padanan grup yang lebih awal). */
export function cocokKonsepSemantik(istilah = [], lokasi = null) {
  if (!lokasi || typeof lokasi.get !== 'function' || !istilah?.length) return null;
  const refs = [], via = [];
  let skor = 0;
  for (const mentah of istilah) {
    const k = normalisasiKata(mentah);
    if (!k) return null;
    const grup = kelompokSinonimKata(k);
    const calon = grup.length ? grup : [k];
    let terbaik = null, refTerbaik = null;
    for (const alt of calon) {
      const ref = lokasi.get(alt);
      if (!ref) continue;
      if (!refTerbaik || (ref.nilai || 0) > (refTerbaik.nilai || 0)) {
        terbaik = alt;
        refTerbaik = ref;
      }
    }
    if (!refTerbaik) return null;
    refs.push(refTerbaik);
    skor += refTerbaik.nilai || 0;
    if (terbaik !== k) via.push(`${k} → ${terbaik}`);
  }
  return { refs, via, skor };
}

/* Skor statistik per dokumen untuk istilah yang sudah terbukti cocok.
   BM25 ringan: IDF x saturasi frekuensi x faktor bidang (judul/tag/isi
   mengikuti nilai lokasi indeks 4/2/1), dengan normalisasi panjang
   dokumen terhadap rata-rata cakupan. Token target yang sama dari dua
   istilah kueri hanya dihitung sekali. */
export function skorSemantik({
  sasaran = [], lokasi = null, df = null, totalDok = 1, rerataPanjang = 0,
} = {}) {
  if (!lokasi || typeof lokasi.get !== 'function' || !sasaran.length) return 0;
  const total = Math.max(1, Math.floor(Number(totalDok) || 1));
  const rata = Number(rerataPanjang) > 0 ? Number(rerataPanjang) : Math.max(1, lokasi.size || 1);
  const panjang = Math.max(1, lokasi.size || 1);
  const k1 = 1.2, b = 0.35;
  const terpakai = new Set();
  let totalSkor = 0;
  for (const item of sasaran) {
    const token = normalisasiKata(item?.token ?? '');
    if (!token || terpakai.has(token)) continue;
    terpakai.add(token);
    const ref = item.ref || lokasi.get(token);
    if (!ref) continue;
    const idf = idfHalus(df?.get ? df.get(token) || 0 : 0, total);
    const tf = Math.max(1, Math.floor(Number(ref.frekuensi) || 1));
    const norma = 1 - b + b * (panjang / rata);
    const jenuh = (tf * (k1 + 1)) / (tf + k1 * norma);
    const bidang = ref.nilai >= 4 ? 1.75 : ref.nilai >= 2 ? 1.25 : 1;
    totalSkor += idf * jenuh * bidang;
  }
  return Math.round(totalSkor * 1e6) / 1e6;
}
