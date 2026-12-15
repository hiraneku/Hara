/* Ritme Harian — Penyimpanan Lokal Terpadu dengan Beranda Bento.
   - Kunci utama: 'hara.v1.ritme' (menyimpan target fleksibel, hari istirahat, energi, tag, catatan).
   - Sinkron dua arah dengan kunci Beranda Bento yang sudah ada:
       • 'hara.beranda.bento.mood.v1' (id mood 1-ketuk)
       • 'hara.beranda.habit.v1' (daftar kebiasaan & riwayat)
       • membaca 'hara.beranda.bento.fokus.v1' untuk korelasi fokus harian! */

import {
  dataRitmeAwal, normalisasiRitmeData, normalisasiEntriMood, normalisasiHabit,
  tanggalHariIniISO, idAcakRitme,
} from './logika.js?v=20261215135143';

const KUNCI_RITME = 'hara.v1.ritme';
const KUNCI_BENTO_MOOD = 'hara.beranda.bento.mood.v1';
const KUNCI_BENTO_HABIT = 'hara.beranda.habit.v1';
const KUNCI_BENTO_FOKUS = 'hara.beranda.bento.fokus.v1';

let cacheRitme = null;

function bacaJson(k, fallback = null) {
  try {
    const raw = localStorage.getItem(k);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}
function tulisJson(k, val) {
  try { localStorage.setItem(k, JSON.stringify(val)); return true; } catch { return false; }
}

export function bacaFokusHariIni() {
  const f = bacaJson(KUNCI_BENTO_FOKUS, null);
  if (!f || f.hari !== tanggalHariIniISO()) return 0;
  return Math.max(0, Math.round(Number(f.menitHari) || 0));
}

function gabungDariBeranda(data) {
  // Tarik mood Beranda Bento bila belum tercatat atau berbeda tanggal
  const moodBento = bacaJson(KUNCI_BENTO_MOOD, null);
  if (moodBento && typeof moodBento === 'object') {
    for (const [tgl, moodId] of Object.entries(moodBento)) {
      if (!data.jurnalMood[tgl]) {
        const ok = normalisasiEntriMood(moodId, tgl);
        if (ok) data.jurnalMood[tgl] = ok;
      }
    }
  }
  // Tarik riwayat kebiasaan Beranda bila belum ada di habit Ritme
  const habitBento = bacaJson(KUNCI_BENTO_HABIT, null);
  if (Array.isArray(habitBento) && habitBento.length) {
    const peta = new Map(data.habits.map(h => [h.id, h]));
    habitBento.forEach((hb, i) => {
      if (!hb?.id) return;
      const lokal = peta.get(hb.id);
      if (lokal) {
        const gabung = new Set([...lokal.riwayat, ...(Array.isArray(hb.riwayat) ? hb.riwayat : [])]);
        lokal.riwayat = [...gabung].sort().slice(-500);
      } else {
        const baru = normalisasiHabit(hb, i);
        if (baru) { data.habits.push(baru); peta.set(baru.id, baru); }
      }
    });
  }
  // Rekam menit fokus hari ini bila ada check-in hari ini
  const ini = tanggalHariIniISO();
  const menit = bacaFokusHariIni();
  if (menit > 0 && data.jurnalMood[ini]) {
    data.jurnalMood[ini].fokusMenit = Math.max(data.jurnalMood[ini].fokusMenit || 0, menit);
  }
}

function cerminkanKeBeranda(data) {
  // Sinkronkan 45 hari mood terbaru ke Beranda Bento
  const petaMood = {};
  for (const k of Object.keys(data.jurnalMood).sort().slice(-45)) {
    petaMood[k] = data.jurnalMood[k].mood;
  }
  tulisJson(KUNCI_BENTO_MOOD, petaMood);
  // Sinkronkan maks 6 habit pertama ke Beranda Habit Dots
  const habitDots = data.habits.slice(0, 6).map(h => ({
    id: h.id,
    nama: h.nama,
    riwayat: h.riwayat.slice(-90),
  }));
  tulisJson(KUNCI_BENTO_HABIT, habitDots);
}

export function muatRitme() {
  if (!cacheRitme) {
    const mentah = bacaJson(KUNCI_RITME, null);
    cacheRitme = mentah ? normalisasiRitmeData(mentah) : dataRitmeAwal();
  }
  gabungDariBeranda(cacheRitme);
  return cacheRitme;
}

export function simpanRitme(dataBaru = cacheRitme) {
  const bersih = normalisasiRitmeData(dataBaru);
  cacheRitme = bersih;
  tulisJson(KUNCI_RITME, bersih);
  cerminkanKeBeranda(bersih);
  return bersih;
}

export function simpanCheckInMood(input) {
  const d = muatRitme();
  const tgl = input?.tanggal || tanggalHariIniISO();
  const menitFokus = tgl === tanggalHariIniISO() ? bacaFokusHariIni() : (input?.fokusMenit || 0);
  const ok = normalisasiEntriMood({
    ...d.jurnalMood[tgl],
    ...input,
    tanggal: tgl,
    fokusMenit: Math.max(menitFokus, Number(d.jurnalMood[tgl]?.fokusMenit) || 0),
    waktu: Date.now(),
  }, tgl);
  if (!ok) return null;
  d.jurnalMood[tgl] = ok;
  simpanRitme(d);
  return ok;
}

export function toggleHabitTanggal(habitId, tanggalISO = tanggalHariIniISO()) {
  const d = muatRitme();
  const h = d.habits.find(x => x.id === habitId);
  if (!h) return null;
  const i = h.riwayat.indexOf(tanggalISO);
  if (i >= 0) h.riwayat.splice(i, 1);
  else { h.riwayat.push(tanggalISO); h.riwayat.sort(); }
  simpanRitme(d);
  return h;
}

export function toggleHariIstirahat(tanggalISO = tanggalHariIniISO()) {
  const d = muatRitme();
  const i = d.hariIstirahat.indexOf(tanggalISO);
  if (i >= 0) d.hariIstirahat.splice(i, 1);
  else { d.hariIstirahat.push(tanggalISO); d.hariIstirahat.sort(); }
  simpanRitme(d);
  return d.hariIstirahat.includes(tanggalISO);
}

export function tambahHabit(input) {
  const d = muatRitme();
  const h = normalisasiHabit({ id: idAcakRitme('h'), ...input, riwayat: [] }, d.habits.length);
  if (!h) return null;
  d.habits.push(h);
  simpanRitme(d);
  return h;
}

export function ubahHabit(id, patch) {
  const d = muatRitme();
  const i = d.habits.findIndex(x => x.id === id);
  if (i < 0) return null;
  const ok = normalisasiHabit({ ...d.habits[i], ...patch, id }, i);
  if (!ok) return null;
  d.habits[i] = ok;
  simpanRitme(d);
  return ok;
}

export function hapusHabit(id) {
  const d = muatRitme();
  const i = d.habits.findIndex(x => x.id === id);
  if (i < 0) return false;
  d.habits.splice(i, 1);
  simpanRitme(d);
  return true;
}

export function resetCacheRitmeUntukUji() {
  cacheRitme = null;
}
