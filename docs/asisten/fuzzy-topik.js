/* Fuzzy lokal untuk topik (19K.10).
   Gunakan Damerau-Levenshtein yang sudah diaudit di bahasa-cermin, tetapi
   ambang topik lebih konservatif daripada matcher Lorebook umum. */

import { jarakEditDamerau, normalisasiTeksCari } from './bahasa-cermin.js?v=20261216024527';
import { KELOMPOK_TOPIK, keluargaKata, normalisasiKata } from './kamus-topik.js?v=20261216024527';

const LATIN = /^[a-z\u00c0-\u024f]+$/i;
const BATAS_KANDIDAT_LOKASI = 512;
const BATAS_CACHE_KAMUS = 256;
const KOSONG = Object.freeze([]);
const bentuk = k => normalisasiTeksCari(k, { ekspansiSingkatan: false });

// Resolusi typo terhadap kamus dilakukan sekali per token, bukan per catatan.
const KANDIDAT_KAMUS = [];
for (const kata of KELOMPOK_TOPIK) {
  for (const alias of kata) {
    if (LATIN.test(alias)) KANDIDAT_KAMUS.push({ alias: bentuk(alias), kata });
  }
}
const cacheKamus = new Map();
const cacheLokasi = new WeakMap();

function ambangFuzzy(a, b) {
  const pendek = Math.min(a.length, b.length);
  const panjang = Math.max(a.length, b.length);
  if (pendek < 6) return 0; // hindari false-positive pada kata pendek
  return panjang <= 8 ? 1 : 2;
}

function jarakJikaCocok(a, b) {
  const ambang = ambangFuzzy(a, b);
  if (!ambang || Math.abs(a.length - b.length) > ambang) return null;
  const jarak = jarakEditDamerau(a, b);
  return jarak <= ambang ? jarak : null;
}

/* Kembalikan seluruh keluarga alias bila typo paling dekat mengarah ke satu
   kelompok. Jika dua kelompok sama-sama terdekat, jangan memilih secara acak. */
export function keluargaFuzzyKamus(k) {
  const token = normalisasiKata(k);
  if (cacheKamus.has(token)) return cacheKamus.get(token) || KOSONG;
  if (token.length < 6) {
    cacheKamus.set(token, null);
    return KOSONG;
  }
  const bentukToken = bentuk(token);
  let hasil = null;
  if (bentukToken && LATIN.test(bentukToken)) {
    let jarakTerbaik = Infinity;
    let ambigu = false;
    for (const { alias, kata } of KANDIDAT_KAMUS) {
      const jarak = jarakJikaCocok(bentukToken, alias);
      if (jarak === null) continue;
      const kanonik = kata[0];
      if (jarak < jarakTerbaik) {
        jarakTerbaik = jarak;
        hasil = kata;
        ambigu = false;
      } else if (jarak === jarakTerbaik && kanonik !== hasil?.[0]) {
        ambigu = true;
      }
    }
    if (ambigu) hasil = null;
  }
  if (cacheKamus.size >= BATAS_CACHE_KAMUS) cacheKamus.clear();
  cacheKamus.set(token, hasil);
  return hasil || KOSONG;
}

function kandidatLokasi(lokasi) {
  const tersimpan = cacheLokasi.get(lokasi);
  if (tersimpan) return tersimpan;
  const daftar = [...lokasi.entries()]
    .filter(([k]) => LATIN.test(k) && k.length >= 6 && k.length <= 64)
    .sort((a, b) => (b[1].nilai || 0) - (a[1].nilai || 0) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .slice(0, BATAS_KANDIDAT_LOKASI)
    .map(([k]) => k);
  cacheLokasi.set(lokasi, daftar);
  return daftar;
}

/* Fallback hanya untuk typo di dalam catatan. Kandidat dibatasi dan diurutkan
   berdasarkan bobot agar pencarian tetap terkendali pada vault besar. */
export function pilihTokenFuzzy(k, lokasi, kanonikIzin = null) {
  const token = normalisasiKata(k);
  if (token.length < 6) return null;
  const bentukToken = bentuk(token);
  if (!bentukToken || !LATIN.test(bentukToken)) return null;
  let terbaik = null;
  let jarakTerbaik = Infinity;
  let bobotTerbaik = -1;
  for (const calon of kandidatLokasi(lokasi)) {
    if (kanonikIzin) {
      const keluargaCalon = keluargaFuzzyKamus(calon);
      const kanonikCalon = keluargaCalon.length ? keluargaCalon[0] : keluargaKata(calon)[0];
      if (kanonikCalon !== kanonikIzin) continue;
    }
    const jarak = jarakJikaCocok(bentukToken, bentuk(calon));
    if (jarak === null) continue;
    const bobot = lokasi.get(calon)?.nilai || 0;
    if (jarak < jarakTerbaik
      || (jarak === jarakTerbaik && bobot > bobotTerbaik)
      || (jarak === jarakTerbaik && bobot === bobotTerbaik && calon < terbaik)) {
      terbaik = calon;
      jarakTerbaik = jarak;
      bobotTerbaik = bobot;
    }
  }
  return terbaik;
}
