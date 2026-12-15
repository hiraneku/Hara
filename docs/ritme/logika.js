/* Ritme Harian (Kebiasaan & Jurnal Mood) — Logika Murni (0 DOM, 100% offline).
   - Selaras dengan ID mood & struktur habit Beranda Bento Hara
   - Streak manusiawi: dukung target fleksibel X×/minggu, jadwal hari spesifik & mode Hari Istirahat
   - Rutinitas Pagi/Siang/Malam, tipe kebiasaan cek/ukur/hindari & arsip (Batch 1)
   - Multi check-in harian, kurva ganda Mood/Energi, Tag kustom & Pattern Finder (Batch 1)
   - Filter Heatmap per kebiasaan (26/52 minggu) & Year in Pixels (Batch 1) */

import {
  SLOT_WAKTU, TIPE_HABIT, HARI_MINGGU_LIST,
  deteksiSlotSekarang, hariKeIso, habitDijadwalkanPada,
  normalisasiEkstraHabit, normalisasiCheckins, normalisasiTagKustom,
  seriKurvaMoodEnergi, hitungKorelasiTag, bangunYearInPixels,
} from './fitur-b1.js?v=20261215141012';
import {
  PROMPT_REFLEKSI, MODE_NAPAS, pilihPromptRefleksi, normalisasiSyukur,
  deteksiModeLembut, saranAdaptifHabit, saringRiwayatRitme, ambilOnThisDay,
  hitungMilestonesRitme, hitungWeeklyReview,
} from './fitur-b2.js?v=20261215141012';
import {
  hitungKorelasiLintasModul, ringkasRitmeUntukBeranda,
  eksporRingkasanMingguanMd, uraiCheckInCepat, imporRitmeDariCsv,
} from './fitur-b3.js?v=20261215141012';

export {
  SLOT_WAKTU, TIPE_HABIT, HARI_MINGGU_LIST,
  deteksiSlotSekarang, hariKeIso, habitDijadwalkanPada,
  seriKurvaMoodEnergi, hitungKorelasiTag, bangunYearInPixels,
  PROMPT_REFLEKSI, MODE_NAPAS, pilihPromptRefleksi, normalisasiSyukur,
  deteksiModeLembut, saranAdaptifHabit, saringRiwayatRitme, ambilOnThisDay,
  hitungMilestonesRitme, hitungWeeklyReview,
  hitungKorelasiLintasModul, ringkasRitmeUntukBeranda,
  eksporRingkasanMingguanMd, uraiCheckInCepat, imporRitmeDariCsv,
};

export const VERSI_SKEMA_RITME = 4;

export const MOOD_RITME = Object.freeze([
  { id: 'cerah',  nama: 'Cerah',  skor: 5, warna: '#E8B84B', ikon: 'i-mood-5' },
  { id: 'tenang', nama: 'Tenang', skor: 4, warna: '#5CA88B', ikon: 'i-mood-4' },
  { id: 'fokus',  nama: 'Fokus',  skor: 4, warna: '#4A8EC2', ikon: 'i-mood-3' },
  { id: 'biasa',  nama: 'Biasa',  skor: 3, warna: '#8E82C4', ikon: 'i-mood-2' },
  { id: 'lelah',  nama: 'Lelah',  skor: 2, warna: '#CC7889', ikon: 'i-mood-1' },
]);

export const TAG_AKTIVITAS = Object.freeze([
  'Tidur cukup', 'Olahraga', 'Karya', 'Belajar', 'Sosial', 'Alam', 'Membaca', 'Istirahat',
]);

export const WARNA_HABIT = Object.freeze([
  '#3F6F5B', '#4A6B8A', '#B5723A', '#8C5B9A', '#B84B4B', '#2F6E8F',
]);

const PETA_MOOD = new Map(MOOD_RITME.map(m => [m.id, m]));

export function infoMood(id) {
  return PETA_MOOD.get(id) || MOOD_RITME[3];
}

export function tanggalHariIniISO(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function tanggalISOValid(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

export function geserTanggalISO(iso, hari) {
  const base = tanggalISOValid(iso) ? iso : tanggalHariIniISO();
  const [y, m, d] = base.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + (Number(hari) || 0)));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

export function awalMingguSeninISO(iso) {
  const base = tanggalISOValid(iso) ? iso : tanggalHariIniISO();
  const [y, m, d] = base.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const offset = wd === 0 ? -6 : 1 - wd;
  return geserTanggalISO(base, offset);
}

export function idAcakRitme(prefiks = 'r') {
  const r = globalThis.crypto?.randomUUID?.()?.slice(0, 10)
    || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return `${prefiks}-${r}`;
}

export function habitBawaanRitme() {
  return [
    { id: 'h-air',   nama: 'Minum Air',    slot: 'pagi',  tipe: 'ukur', targetUkur: 8, satuan: 'gelas', targetMingguan: 7, warna: WARNA_HABIT[0], riwayat: [], progres: {} },
    { id: 'h-baca',  nama: 'Baca 15m',     slot: 'malam', tipe: 'cek',  targetMingguan: 5, warna: WARNA_HABIT[1], riwayat: [] },
    { id: 'h-gerak', nama: 'Gerak Tubuh',  slot: 'pagi',  tipe: 'cek',  targetMingguan: 4, warna: WARNA_HABIT[2], riwayat: [] },
    { id: 'h-karya', nama: 'Karya Harian', slot: 'siang', tipe: 'cek',  targetMingguan: 5, warna: WARNA_HABIT[3], riwayat: [] },
  ];
}

export function normalisasiHabit(item, idx = 0) {
  if (!item || typeof item !== 'object') return null;
  const nama = String(item.nama || '').trim().slice(0, 48);
  if (!nama) return null;
  const riwayat = [...new Set((Array.isArray(item.riwayat) ? item.riwayat : []).filter(tanggalISOValid))]
    .sort()
    .slice(-500);
  const target = Math.min(7, Math.max(1, Math.floor(Number(item.targetMingguan) || 7)));
  const warna = typeof item.warna === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.warna)
    ? item.warna
    : WARNA_HABIT[idx % WARNA_HABIT.length];
  const ekstra = normalisasiEkstraHabit(item);
  return {
    id: String(item.id || idAcakRitme('h')).slice(0, 64),
    nama,
    targetMingguan: target,
    warna,
    riwayat,
    ...ekstra,
  };
}

export function normalisasiEntriMood(item, isoKey = '') {
  if (!item) return null;
  if (typeof item === 'string') {
    if (!PETA_MOOD.has(item)) return null;
    const tgl = tanggalISOValid(isoKey) ? isoKey : tanggalHariIniISO();
    const waktu = Date.now();
    const base = {
      tanggal: tgl,
      mood: item,
      energi: PETA_MOOD.get(item).skor,
      catatan: '',
      tags: [],
      fokusMenit: 0,
      waktu,
    };
    return { ...base, checkins: normalisasiCheckins([], base, PETA_MOOD) };
  }
  if (typeof item !== 'object') return null;
  const tanggal = tanggalISOValid(item.tanggal || isoKey) ? (item.tanggal || isoKey) : null;
  if (!tanggal) return null;
  const mood = PETA_MOOD.has(item.mood) ? item.mood : 'biasa';
  const energi = Math.min(5, Math.max(1, Math.round(Number(item.energi) || PETA_MOOD.get(mood).skor)));
  const catatan = String(item.catatan || '').trim().slice(0, 280);
  const tags = [...new Set((Array.isArray(item.tags) ? item.tags : []).map(x => String(x || '').trim().slice(0, 24)).filter(Boolean))].slice(0, 8);
  const fokusMenit = Math.max(0, Math.min(1440, Math.round(Number(item.fokusMenit) || 0)));
  const syukur = normalisasiSyukur(item.syukur);
  const waktu = Number.isFinite(item.waktu) ? item.waktu : Date.now();
  const base = { tanggal, mood, energi, catatan, tags, ...(syukur.length ? { syukur } : {}), fokusMenit, waktu };
  const checkins = normalisasiCheckins(item.checkins, { ...base, slot: item.slot }, PETA_MOOD);
  return { ...base, checkins };
}

export function normalisasiRitmeData(mentah) {
  const src = mentah && typeof mentah === 'object' ? mentah : {};
  const habits = [];
  const ids = new Set();
  const sumberHabits = Array.isArray(src.habits) ? src.habits : habitBawaanRitme();
  sumberHabits.slice(0, 40).forEach((h, i) => {
    const ok = normalisasiHabit(h, i);
    if (ok && !ids.has(ok.id)) { ids.add(ok.id); habits.push(ok); }
  });
  const hariIstirahat = [...new Set((Array.isArray(src.hariIstirahat) ? src.hariIstirahat : []).filter(tanggalISOValid))]
    .sort()
    .slice(-366);
  const jurnalMood = {};
  if (src.jurnalMood && typeof src.jurnalMood === 'object') {
    for (const [k, v] of Object.entries(src.jurnalMood)) {
      const ok = normalisasiEntriMood(v, k);
      if (ok) jurnalMood[ok.tanggal] = ok;
    }
  }
  const tagKustom = normalisasiTagKustom(src.tagKustom, TAG_AKTIVITAS);
  const autoLockMenit = [0, 5, 15, 30].includes(Number(src.autoLockMenit)) ? Number(src.autoLockMenit) : 0;
  return {
    v: VERSI_SKEMA_RITME,
    habits,
    hariIstirahat,
    jurnalMood,
    tagKustom,
    autoLockMenit,
  };
}

export function dataRitmeAwal() {
  return normalisasiRitmeData({});
}

export function hitungStreakManusiawi(habit, hariIstirahat = [], hariIniISO = tanggalHariIniISO()) {
  const doneSet = new Set(habit?.riwayat || []);
  const restSet = new Set(hariIstirahat || []);
  const target = Math.min(7, Math.max(1, Number(habit?.targetMingguan) || 7));

  const seninIni = awalMingguSeninISO(hariIniISO);
  let selesaiMingguIni = 0;
  for (let i = 0; i < 7; i++) {
    if (doneSet.has(geserTanggalISO(seninIni, i))) selesaiMingguIni++;
  }

  if (target === 7) {
    let cursor = (doneSet.has(hariIniISO) || restSet.has(hariIniISO) || !habitDijadwalkanPada(habit, hariIniISO))
      ? hariIniISO
      : geserTanggalISO(hariIniISO, -1);
    let streak = 0;
    let guard = 0;
    while (guard++ < 366) {
      if (doneSet.has(cursor)) { streak++; cursor = geserTanggalISO(cursor, -1); }
      else if (restSet.has(cursor) || !habitDijadwalkanPada(habit, cursor)) { cursor = geserTanggalISO(cursor, -1); }
      else break;
    }
    return {
      nilai: streak,
      satuan: 'hari',
      selesaiMingguIni,
      targetMingguan: target,
      tercapaiMingguIni: selesaiMingguIni >= target,
    };
  }

  let mingguStreak = selesaiMingguIni >= target ? 1 : 0;
  let senin = geserTanggalISO(seninIni, -7);
  for (let w = 0; w < 52; w++) {
    let hit = 0, rest = 0;
    for (let i = 0; i < 7; i++) {
      const t = geserTanggalISO(senin, i);
      if (doneSet.has(t)) hit++;
      else if (restSet.has(t)) rest++;
    }
    const targetEfektif = Math.max(1, target - Math.min(target - 1, Math.floor(rest / 2)));
    if (hit >= targetEfektif) {
      mingguStreak++;
      senin = geserTanggalISO(senin, -7);
    } else break;
  }
  return {
    nilai: mingguStreak,
    satuan: 'minggu',
    selesaiMingguIni,
    targetMingguan: target,
    tercapaiMingguIni: selesaiMingguIni >= target,
  };
}

export function bangunHeatmapRitme(data, hariIniISO = tanggalHariIniISO(), jumlahMinggu = 26, habitFilterId = 'semua') {
  const semuaAktif = (data?.habits || []).filter(h => !h.arsip);
  const habits = habitFilterId && habitFilterId !== 'semua'
    ? semuaAktif.filter(h => h.id === habitFilterId)
    : semuaAktif;
  const restSet = new Set(data?.hariIstirahat || []);
  const jmlMgg = jumlahMinggu === 52 ? 52 : 26;
  const totalHari = jmlMgg * 7;
  const mulai = geserTanggalISO(hariIniISO, -(totalHari - 1));
  const petaHitung = new Map();
  for (const h of habits) {
    for (const t of h.riwayat || []) {
      petaHitung.set(t, (petaHitung.get(t) || 0) + 1);
    }
  }
  const jmlHabit = Math.max(1, habits.length);
  const sel = [];
  for (let i = 0; i < totalHari; i++) {
    const tanggal = geserTanggalISO(mulai, i);
    const selesai = petaHitung.get(tanggal) || 0;
    const istirahat = restSet.has(tanggal);
    const entri = data?.jurnalMood?.[tanggal] || null;
    let level = 0;
    if (istirahat && selesai === 0) level = -1;
    else if (selesai > 0) {
      const rasio = selesai / jmlHabit;
      level = rasio >= 0.85 ? 4 : (rasio >= 0.6 ? 3 : (rasio >= 0.35 ? 2 : 1));
    } else if (entri && (!habitFilterId || habitFilterId === 'semua')) {
      level = 1;
    }
    sel.push({
      tanggal,
      kolom: Math.floor(i / 7),
      baris: i % 7,
      selesai,
      istirahat,
      mood: entri?.mood || null,
      energi: entri?.energi || 0,
      level,
    });
  }
  return sel;
}

export function hitungWawasanRitme(data, hariIniISO = tanggalHariIniISO(), hariRentang = 30) {
  const entriList = [];
  const restSet = new Set(data?.hariIstirahat || []);
  let hariIstirahatRentang = 0;
  for (let i = 0; i < hariRentang; i++) {
    const t = geserTanggalISO(hariIniISO, -i);
    if (restSet.has(t)) hariIstirahatRentang++;
    if (data?.jurnalMood?.[t]) entriList.push(data.jurnalMood[t]);
  }
  const rataMood = entriList.length
    ? Math.round((entriList.reduce((a, e) => a + infoMood(e.mood).skor, 0) / entriList.length) * 10) / 10
    : 0;
  const rataEnergi = entriList.length
    ? Math.round((entriList.reduce((a, e) => a + (e.energi || 3), 0) / entriList.length) * 10) / 10
    : 0;

  const denganFokus = entriList.filter(e => (e.fokusMenit || 0) >= 25);
  const tanpaFokus = entriList.filter(e => (e.fokusMenit || 0) < 25);
  const avg = arr => arr.length ? arr.reduce((a, e) => a + infoMood(e.mood).skor, 0) / arr.length : 0;
  const selisihFokus = (denganFokus.length >= 2 && tanpaFokus.length >= 2)
    ? Math.round((avg(denganFokus) - avg(tanpaFokus)) * 10) / 10
    : null;

  const distribusi = MOOD_RITME.map(m => ({
    ...m,
    jumlah: entriList.filter(e => e.mood === m.id).length,
  }));
  const moodDominan = [...distribusi].sort((a, b) => b.jumlah - a.jumlah)[0];

  let habitTerbaik = null;
  for (const h of (data?.habits || []).filter(x => !x.arsip)) {
    const set = new Set(h.riwayat || []);
    let c = 0;
    for (let i = 0; i < 14; i++) if (set.has(geserTanggalISO(hariIniISO, -i))) c++;
    if (!habitTerbaik || c > habitTerbaik.jumlah) habitTerbaik = { nama: h.nama, jumlah: c, persen: Math.round((c / 14) * 100) };
  }

  return {
    totalCheckIn: entriList.length,
    hariRentang,
    rataMood,
    rataEnergi,
    hariIstirahatRentang,
    selisihFokus,
    distribusi,
    moodDominan: moodDominan?.jumlah > 0 ? moodDominan : null,
    habitTerbaik: habitTerbaik?.jumlah > 0 ? habitTerbaik : null,
  };
}

export function jawabTanyaRitme(data, hariIniISO = tanggalHariIniISO()) {
  const w = hitungWawasanRitme(data, hariIniISO, 7);
  const hariIni = data?.jurnalMood?.[hariIniISO];
  const bagian = [];
  if (hariIni) {
    bagian.push(`Hari ini tercatat mood "${infoMood(hariIni.mood).nama}" (energi ${hariIni.energi}/5).`);
  } else {
    bagian.push('Belum ada check-in mood hari ini — luangkan 5 detik bila sempat.');
  }
  if (w.totalCheckIn > 0) {
    bagian.push(`7 hari terakhir (${w.totalCheckIn} check-in): rata-rata mood ${w.rataMood}/5, energi ${w.rataEnergi}/5.`);
  }
  if (w.habitTerbaik) {
    bagian.push(`Kebiasaan paling terjaga: ${w.habitTerbaik.nama} (${w.habitTerbaik.persen}% dalam 14 hari).`);
  }
  if (w.hariIstirahatRentang > 0) {
    bagian.push(`Mode istirahat dipakai ${w.hariIstirahatRentang} hari — streak tetap aman.`);
  }
  return bagian.join(' ');
}

function selCsvAman(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function eksporRitmeCsv(data) {
  const baris = ['tanggal,mood,energi,fokus_menit,istirahat,tags,catatan'];
  const restSet = new Set(data?.hariIstirahat || []);
  const semuaTgl = [...new Set([...Object.keys(data?.jurnalMood || {}), ...restSet])].sort().reverse();
  for (const t of semuaTgl) {
    const e = data?.jurnalMood?.[t];
    baris.push([
      selCsvAman(t),
      selCsvAman(e?.mood || ''),
      String(e?.energi || ''),
      String(e?.fokusMenit || 0),
      restSet.has(t) ? 'ya' : 'tidak',
      selCsvAman((e?.tags || []).join('; ')),
      selCsvAman(e?.catatan || ''),
    ].join(','));
  }
  return '\uFEFF' + baris.join('\r\n');
}
