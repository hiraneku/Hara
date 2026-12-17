import { samar } from './privat.js?v=20261216024527';
import { jamTenang } from './fase-harian.js?v=20261216024527';
import { ikutiDetak } from './detak.js?v=20261216024527';
/* Grid Bento 2-Kolom Estetik Beranda ("Bento Glass Deck"):
   1. Kartu Kiri — Zen Focus / Pomodoro Ring:
      • Progress Ring SVG real-time dengan soft accent glow
      • Preset cepat 15m / 25m / 45m + tukar Fokus ↔ Istirahat 5m
      • Persisten memakai timestamp `endAt` (tetap akurat saat pindah tab/layar)
      • Penghitung sesi & total menit fokus harian + lonceng Zen Web Audio API lembut
   2. Kartu Kanan — Dinamis 2-Tab Mungil (Progres & Mood ↔ Hitung Mundur):
      • Tab Pulse: cincin progres tugas nyata dari Catatan Hara + Mood Check-In 1-ketuk
        (5 ikon SVG vektor murni) + strip ritme 7 hari terakhir
      • Tab Countdown: hitung mundur ke momen penting + progress bar tipis + switcher
        multi-target + Mini Modal Liquid Glass untuk tambah/edit/hapus countdown. */

import { t as tr, bahasaSekarang } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { go, cur } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { aksiAgenda } from './aksi-agenda.js?v=20261216024527';
import { plainText } from '../notes/note-model.js?v=20261216024527';
import { state, onAfterSave } from '../core/store.js?v=20261216024527';
import { punyaKunci } from '../notes/kunci.js?v=20261216024527';
import { tenggatBlok } from '../notes/pengingat.js?v=20261216024527';
import {
  ambienceKeadaan, toggleAmbienceJenis, bukaAmbience, onAmbienceUbah,
} from '../notes/ambience-jembatan.js?v=20261216024527';
import { rincianDompet } from './bento-dompet.js?v=20261216024527';
import { ringkasUntukBerandaBento } from '../dompet/simpan.js?v=20261216024527';
import { catatPulse, ubahHabitBento, rincianRitme } from './bento-ritme.js?v=20261216024527';
import { deteksiSlotSekarang } from '../ritme/fitur-b1.js?v=20261216024527';
import { ringkasRitmeUntukBerandaBento, apakahRitmeTerkunci, apakahRitmeTerenkripsi, muatRitme } from '../ritme/simpan.js?v=20261216024527';
import { ringkasZineUntukBeranda } from '../zine/simpan.js?v=20261216024527';

const KUNCI_FOKUS = 'hara.beranda.bento.fokus.v1';
const KUNCI_MOOD = 'hara.beranda.bento.mood.v1';
const KUNCI_COUNTDOWN = 'hara.beranda.bento.countdown.v1';
const KUNCI_TAB_KANAN = 'hara.beranda.bento.tabkanan.v1';

export const PRESET_FOKUS_MENIT = [15, 25, 45];
const DURASI_ISTIRAHAT_MENIT = 5;

export const CHIP_AMBIENCE_FOKUS = Object.freeze([
  { jenis: 'cokelat',    label: 'Hujan', ikon: 'rain' },
  { jenis: 'merah-muda', label: 'Kafe',  ikon: 'coffee' },
  { jenis: 'putih',      label: 'Fokus', ikon: 'wave' },
]);

export const DAFTAR_MOOD = [
  { id: 'cerah',  nama: 'Cerah',  warna: '#F4C97A' },
  { id: 'tenang', nama: 'Tenang', warna: '#94D2B8' },
  { id: 'fokus',  nama: 'Fokus',  warna: '#8CC8F0' },
  { id: 'biasa',  nama: 'Biasa',  warna: '#BEB0F2' },
  { id: 'lelah',  nama: 'Lelah',  warna: '#EFA9B8' },
];

export const IKON_COUNTDOWN = [
  { id: 'star',   nama: 'Bintang' },
  { id: 'plane',  nama: 'Liburan' },
  { id: 'gift',   nama: 'Perayaan' },
  { id: 'target', nama: 'Target' },
  { id: 'heart',  nama: 'Momen' },
  { id: 'book',   nama: 'Belajar' },
];

const ICO = {
  play: '<path d="M7 5v14l12-7z"/>',
  pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  coffee: '<path d="M17 8h1.5a3.5 3.5 0 0 1 0 7H17"/><path d="M5 8h12v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V8z"/><path d="M8 3v2M12 3v2"/>',
  flame: '<path d="M12 3c2 3.2 5 5.6 5 9.5a5 5 0 0 1-10 0c0-2 .9-3.8 2-5 .3 1.4 1.3 2.2 2.2 2.2C10.5 7.6 11 5.2 12 3z"/>',
  pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
  hourglass: '<path d="M6 2h12M6 22h12M7 2v4.5a5 5 0 0 0 2.2 4.2L12 12l2.8-1.3A5 5 0 0 0 17 6.5V2M7 22v-4.5a5 5 0 0 1 2.2-4.2L12 12l2.8 1.3a5 5 0 0 1 2.2 4.2V22"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  chevL: '<path d="m15 18-6-6 6-6"/>',
  chevR: '<path d="m9 6 6 6-6 6"/>',
  rain: '<path d="M7 15h9.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.5A3 3 0 0 0 7 15z"/><path d="M9 18l-1 2M13 18l-1 2M17 18l-1 2"/>',
  wave: '<path d="M3 12h2l2-5 3 10 3-8 2 3h6"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  // Mood vector icons
  cerah: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><circle cx="9" cy="10" r=".9" fill="currentColor"/><circle cx="15" cy="10" r=".9" fill="currentColor"/>',
  tenang: '<circle cx="12" cy="12" r="9"/><path d="M9 14.5c1 .9 2 .9 3 .9s2 0 3-.9"/><path d="M8 10.5c.6-.7 1.4-.7 2 0M14 10.5c.6-.7 1.4-.7 2 0"/>',
  fokus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4l2.5 1.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  biasa: '<circle cx="12" cy="12" r="9"/><path d="M9 15h6"/><circle cx="9" cy="10" r=".9" fill="currentColor"/><circle cx="15" cy="10" r=".9" fill="currentColor"/>',
  lelah: '<circle cx="12" cy="12" r="9"/><path d="M9 16c1-1.1 2-1.4 3-1.4s2 .3 3 1.4"/><path d="M8 10.5h2.4M13.6 10.5H16"/>',
  // Countdown vector icons
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  plane: '<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8"/><path d="M12 8H8.5a2.2 2.2 0 1 1 0-4.4C11 3.6 12 8 12 8zm0 0h3.5a2.2 2.2 0 1 0 0-4.4C13 3.6 12 8 12 8z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
  heart: '<path d="M12 20s-7.5-4.6-9-9.2A5 5 0 0 1 12 6.8a5 5 0 0 1 9 4c-1.5 4.6-9 9.2-9 9.2z"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>',
};
const ico = (nama, cls = '') =>
  `<svg class="bh-bn-ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[nama] || ICO.star}</svg>`;

const isoLokal = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const awalHariMs = (d = new Date()) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
};
const lokAktif = () => ({ id: 'id-ID', en: 'en-US', ja: 'ja-JP' }[bahasaSekarang()] || 'id-ID');

/* ═══════════════════════════════════════════════════════════════════════════
   1. PURE LOGIC (PROGRES TUGAS, MOOD 7 HARI, & HITUNG MUNDUR)
   ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Hitung progres checklist tugas dari catatan aktif (menghormati catatan terkunci).
 * Prioritas: tugas bertenggat hari ini/terlambat; bila 0, fallback ke seluruh checklist aktif.
 */
export function hitungProgresTugas(notes = state.notes || [], sekarang = new Date(), cekTerlihat = n => !punyaKunci(n)) {
  const awal = awalHariMs(sekarang);
  const batasHariIni = awal + 86400000 - 1;

  let hariTotal = 0, hariSelesai = 0;
  let semuaTotal = 0, semuaSelesai = 0;

  for (const n of (notes || [])) {
    if (!n || n.deletedAt || n.archived || n.locked || n.trashed || n.trashedAt) continue;
    if (cekTerlihat && !cekTerlihat(n)) continue;
    for (const b of (n.blocks || [])) {
      if (!b || b.type !== 'todo') continue;
      const selesai = !!(b.meta && b.meta.checked);
      semuaTotal++;
      if (selesai) semuaSelesai++;

      const tg = tenggatBlok(b);
      if (tg && tg.waktu <= batasHariIni) {
        hariTotal++;
        if (selesai) hariSelesai++;
      }
    }
  }

  const pakaiHari = hariTotal > 0;
  const total = pakaiHari ? hariTotal : semuaTotal;
  const selesai = pakaiHari ? hariSelesai : semuaSelesai;
  const persen = total > 0 ? Math.round((selesai / total) * 100) : 0;
  return { selesai, total, persen, cakupan: pakaiHari ? 'hari' : 'semua' };
}

/**
 * Ambil 7 titik mood terakhir (termasuk hari ini di posisi paling kanan).
 */
export function ambilRiwayatMood7Hari(petaMood = {}, sekarang = new Date()) {
  const hasil = [];
  const lok = lokAktif();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(sekarang);
    d.setDate(d.getDate() - i);
    const iso = isoLokal(d);
    const moodId = petaMood[iso] || '';
    const info = DAFTAR_MOOD.find(m => m.id === moodId) || null;
    const labelHari = new Intl.DateTimeFormat(lok, { weekday: 'narrow' }).format(d);
    hasil.push({
      iso,
      hariIni: i === 0,
      labelHari,
      moodId,
      warna: info ? info.warna : '',
      namaMood: info ? tr(info.nama) : '',
    });
  }
  return hasil;
}

/**
 * Hitung detail hitung mundur untuk satu item `{ id, judul, targetIso, dibuatIso, ikon }`.
 */
export function hitungInfoCountdown(item, sekarang = new Date()) {
  if (!item || !item.targetIso || !/^\d{4}-\d{2}-\d{2}$/.test(item.targetIso)) return null;
  const [ty, tm, td] = item.targetIso.split('-').map(Number);
  const targetMs = new Date(ty, tm - 1, td, 0, 0, 0, 0).getTime();
  const hariIniMs = awalHariMs(sekarang);
  const selisihHari = Math.round((targetMs - hariIniMs) / 86400000);

  let persenProgres = 100;
  if (selisihHari > 0) {
    let mulaiMs = hariIniMs;
    if (item.dibuatIso && /^\d{4}-\d{2}-\d{2}$/.test(item.dibuatIso)) {
      const [sy, sm, sd] = item.dibuatIso.split('-').map(Number);
      mulaiMs = new Date(sy, sm - 1, sd, 0, 0, 0, 0).getTime();
    }
    const rentang = Math.max(86400000, targetMs - mulaiMs);
    const lewat = Math.max(0, hariIniMs - mulaiMs);
    persenProgres = Math.max(6, Math.min(98, Math.round((lewat / rentang) * 100)));
  }

  let tanggalTampil = item.targetIso;
  try {
    tanggalTampil = new Intl.DateTimeFormat(lokAktif(), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(targetMs));
  } catch { /* fallback ISO */ }

  let labelUnit = tr('hari lagi');
  let angkaTampil = String(selisihHari);
  if (selisihHari === 0) {
    angkaTampil = tr('Hari ini!');
    labelUnit = tr('Momen tiba');
  } else if (selisihHari < 0) {
    angkaTampil = String(Math.abs(selisihHari));
    labelUnit = tr('hari lalu');
  }

  return { selisihHari, angkaTampil, labelUnit, persenProgres, tanggalTampil };
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. STATE PERSISTEN (FOKUS POMODORO, MOOD, & COUNTDOWN)
   ═══════════════════════════════════════════════════════════════════════════ */

function bacaJson(kunci, def) {
  try {
    const raw = localStorage.getItem(kunci);
    return raw ? JSON.parse(raw) : def;
  } catch { return def; }
}
function tulisJson(kunci, val) {
  try { localStorage.setItem(kunci, JSON.stringify(val)); } catch { /* abaikan kuota */ }
}

function defaultFokus() {
  return {
    mode: 'fokus',       // 'fokus' | 'istirahat'
    menitPreset: 25,     // 15 | 25 | 45
    berjalan: false,
    endAt: 0,
    sisaMs: 25 * 60 * 1000,
    totalMs: 25 * 60 * 1000,
    hari: isoLokal(),
    sesiHari: 0,
    menitHari: 0,
    tugas: '', perTugas: {}, tawarkan: false,
  };
}

function muatFokus() {
  const f = { ...defaultFokus(), ...(bacaJson(KUNCI_FOKUS, null) || {}) };
  const hariIni = isoLokal();
  if (f.hari !== hariIni) {
    f.perTugas = {};
    f.hari = hariIni;
    f.sesiHari = 0;
    f.menitHari = 0;
  }
  if (!PRESET_FOKUS_MENIT.includes(f.menitPreset)) f.menitPreset = 25;
  if (f.berjalan && f.endAt > 0) {
    f.sisaMs = Math.max(0, f.endAt - Date.now());
  }
  return f;
}

let stFokus = muatFokus();

let stCountdown = (() => {
  const raw = bacaJson(KUNCI_COUNTDOWN, null);
  if (raw && Array.isArray(raw.daftar)) {
    return { daftar: raw.daftar, aktifIdx: Math.max(0, Math.min(raw.daftar.length - 1, Number(raw.aktifIdx) || 0)) };
  }
  return { daftar: [], aktifIdx: 0 };
})();
let tabKanan = (() => {
  try { return localStorage.getItem(KUNCI_TAB_KANAN) === 'countdown' ? 'countdown' : 'pulse'; }
  catch { return 'pulse'; }
})();

function simpanFokus() {
  tulisJson(KUNCI_FOKUS, stFokus);
  document.dispatchEvent(new window.Event('bh-profil-fokus'));
}
function simpanCountdown() { tulisJson(KUNCI_COUNTDOWN, stCountdown); }
function simpanTabKanan() { try { localStorage.setItem(KUNCI_TAB_KANAN, tabKanan); } catch {} }

/* Lonceng Zen lembut via Web Audio API (100% offline, gagal diam jika diblokir) */
function bunyiLoncengZen() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const nada = [523.25, 659.25, 783.99]; // C5 - E5 - G5
    nada.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.0001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.09, now + i * 0.14 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 1.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 1.2);
    });
    setTimeout(() => { ctx.close?.().catch?.(() => {}); }, 1800);
  } catch { /* abaikan bila audio tidak tersedia */ }
}

function durasiModeMs(mode = stFokus.mode, preset = stFokus.menitPreset) {
  return (mode === 'istirahat' ? DURASI_ISTIRAHAT_MENIT : preset) * 60 * 1000;
}

function formatMmSs(ms) {
  const totalDetik = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalDetik / 60);
  const s = totalDetik % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function aturPresetFokus(menit) {
  if (!PRESET_FOKUS_MENIT.includes(menit)) return;
  hentikanTickBento();
  stFokus.tawarkan = false;
  stFokus.mode = 'fokus';
  stFokus.menitPreset = menit;
  stFokus.berjalan = false;
  stFokus.endAt = 0;
  stFokus.totalMs = durasiModeMs('fokus', menit);
  stFokus.sisaMs = stFokus.totalMs;
  simpanFokus();
  segarBagian('bh-bn-fokus', kartuFokusHtml);
}

export function toggleModeFokus() {
  stFokus.tawarkan = false;
  hentikanTickBento();
  stFokus.mode = stFokus.mode === 'fokus' ? 'istirahat' : 'fokus';
  stFokus.berjalan = false;
  stFokus.endAt = 0;
  stFokus.totalMs = durasiModeMs(stFokus.mode, stFokus.menitPreset);
  stFokus.sisaMs = stFokus.totalMs;
  simpanFokus();
  segarBagian('bh-bn-fokus', kartuFokusHtml);
}

export function toggleMulaiFokus() {
  if (cekSelesaiFokus()) return;
  stFokus.tawarkan = false;
  const hariIni = isoLokal();
  if (stFokus.hari !== hariIni) {
    stFokus.perTugas = {}; stFokus.hari = hariIni;
    stFokus.sesiHari = 0;
    stFokus.menitHari = 0;
  }
  if (stFokus.berjalan) {
    stFokus.sisaMs = Math.max(0, stFokus.endAt - Date.now());
    stFokus.berjalan = false;
    stFokus.endAt = 0;
  } else {
    if (stFokus.sisaMs <= 1000) {
      stFokus.totalMs = durasiModeMs();
      stFokus.sisaMs = stFokus.totalMs;
    }
    stFokus.berjalan = true;
    stFokus.endAt = Date.now() + stFokus.sisaMs;
  }
  simpanFokus();
  segarBagian('bh-bn-fokus', kartuFokusHtml);
  if (stFokus.berjalan) mulaiTickBento();
  else hentikanTickBento();
}

export function resetFokus() {
  stFokus.tawarkan = false;
  stFokus.berjalan = false;
  stFokus.endAt = 0;
  stFokus.totalMs = durasiModeMs();
  stFokus.sisaMs = stFokus.totalMs;
  hentikanTickBento();
  simpanFokus();
  segarBagian('bh-bn-fokus', kartuFokusHtml);
}

export function ambilStatusFokus() {
  const sisaMs = stFokus.berjalan ? Math.max(0, stFokus.endAt - Date.now()) : stFokus.sisaMs;
  const totalMs = Math.max(1000, stFokus.totalMs || durasiModeMs());
  return {
    mode: stFokus.mode,
    berjalan: !!stFokus.berjalan,
    sisaMs,
    totalMs,
    teks: formatMmSs(sisaMs),
  };
}

function cekSelesaiFokus() {
  if (!stFokus.berjalan) return false;
  const sisa = stFokus.endAt - Date.now();
  if (sisa > 0) {
    stFokus.sisaMs = sisa;
    return false;
  }
  const hariSelesai = isoLokal(new Date(stFokus.endAt));
  // Sesi tuntas!
  hentikanTickBento();
  stFokus.berjalan = false;
  stFokus.endAt = 0;
  const baruSelesaiFokus = stFokus.mode === 'fokus';
  if (baruSelesaiFokus) {
    const hariIni = isoLokal();
    if (stFokus.hari !== hariIni) { stFokus.perTugas = {}; stFokus.hari = hariIni; stFokus.sesiHari = 0; stFokus.menitHari = 0; }
    stFokus.tawarkan = !!tugasAktif();
    if (hariSelesai === hariIni) {
      const menit = Math.round(stFokus.totalMs / 60000);
      stFokus.sesiHari++;
      stFokus.menitHari += menit;
      if (stFokus.tawarkan) {
        const data = stFokus.perTugas[stFokus.tugas] ||= {sesi:0,menit:0};
        data.sesi++;
        data.menit += menit;
      }
    }
    stFokus.mode = 'istirahat';
  } else {
    stFokus.mode = 'fokus';
  }
  stFokus.totalMs = durasiModeMs();
  stFokus.sisaMs = stFokus.totalMs;
  simpanFokus();
  if (baruSelesaiFokus) document.dispatchEvent(new window.Event('bh-fokus-berubah'));
  if (!jamTenang()) bunyiLoncengZen();
  toast(baruSelesaiFokus ? tr('Sesi fokus selesai! Waktunya istirahat 5 menit.') : tr('Istirahat selesai — siap fokus lagi!'));
  segarBagian('bh-bn-fokus', kartuFokusHtml);
  return true;
}

export function setMoodHariIni(moodId) {
  if (!DAFTAR_MOOD.some(m => m.id === moodId)) return;
  if (!catatPulse({mood:moodId})) return;
  document.dispatchEvent(new window.Event('bh-ritme-mood'));
  segarkanBentoDOM();
  document.querySelector(`[data-bn-mood="${moodId}"]`)?.focus({preventScroll:true});
}

export function tambahAtauUbahCountdown({ id = null, judul, targetIso, ikon = 'star' }) {
  const j = String(judul || '').trim().slice(0, 36);
  if (!j || !/^\d{4}-\d{2}-\d{2}$/.test(String(targetIso || ''))) return null;
  const icoValid = IKON_COUNTDOWN.some(x => x.id === ikon) ? ikon : 'star';

  if (id) {
    const idx = stCountdown.daftar.findIndex(x => x.id === id);
    if (idx >= 0) {
      stCountdown.daftar[idx] = { ...stCountdown.daftar[idx], judul: j, targetIso, ikon: icoValid };
      stCountdown.aktifIdx = idx;
      simpanCountdown();
      segarkanPulse();
      return stCountdown.daftar[idx];
    }
  }
  const baru = {
    id: `cd-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    judul: j,
    targetIso,
    dibuatIso: isoLokal(),
    ikon: icoValid,
  };
  stCountdown.daftar.push(baru);
  stCountdown.aktifIdx = stCountdown.daftar.length - 1;
  simpanCountdown();
  segarkanPulse();
  return baru;
}

export function hapusCountdown(id) {
  const idx = stCountdown.daftar.findIndex(x => x.id === id);
  if (idx < 0) return false;
  stCountdown.daftar.splice(idx, 1);
  stCountdown.aktifIdx = Math.max(0, Math.min(stCountdown.daftar.length - 1, stCountdown.aktifIdx));
  simpanCountdown();
  segarkanPulse();
  return true;
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. RENDER HTML KARTU BENTO 2-KOLOM
   ═══════════════════════════════════════════════════════════════════════════ */

const R_FOKUS = 34;
const KEL_FOKUS = 2 * Math.PI * R_FOKUS;
const R_PULSE = 25;
const KEL_PULSE = 2 * Math.PI * R_PULSE;

// Simpan pasangan ID saja; nama selalu dibaca dari catatan yang boleh tampil.
function daftarFokus() {
  const hasil = [];
  for (const n of state.notes || []) {
    if (!n?.id || n.deletedAt || n.archived || n.trashed || n.trashedAt || n.locked || punyaKunci(n)) continue;
    for (const b of n.blocks || []) {
      if (!b?.id || b.type !== 'todo' || b.meta?.checked) continue;
      const teks = plainText({blocks:[b]}).trim();
      if (teks) hasil.push({id:JSON.stringify([n.id,b.id]),note:n.id,bid:b.id,teks,judul:n.title});
    }
  }
  return hasil;
}
const tugasAktif = (daftar = daftarFokus()) => daftar.find(x => x.id === stFokus.tugas);
const bolehPilih = () => !stFokus.berjalan && stFokus.sisaMs === stFokus.totalMs;

function pilihanFokus() {
  const daftar = daftarFokus();
  if (!daftar.length) return '';
  const aktif = tugasAktif(daftar);
  const data = aktif && stFokus.perTugas[aktif.id];
  return `<div class="bn-target">
    <select aria-label="${tr('Tugas fokus')}" data-bn-target ${bolehPilih() ? '' : 'disabled'}>
      <option value="">${tr('Tanpa tugas')}</option>
      ${daftar.map(x => `<option value="${esc(x.id)}" ${x === aktif ? 'selected' : ''}>${esc(x.teks)}${x.judul ? ' · '+esc(x.judul) : ''}</option>`).join('')}
    </select>
    ${data ? `<small>${tr('Tugas fokus')} · ${Number(data.sesi)}× · ${Number(data.menit)}m</small>` : ''}
    ${aktif && stFokus.tawarkan ? `<button type="button" data-bn="target-done">✓ ${tr('Tuntaskan tugas')}</button>
      <button type="button" data-bn="target-next">${tr('Lanjut fokus')}</button>` : ''}
  </div>`;
}

function kartuFokusHtml() {
  const sisa = stFokus.berjalan ? Math.max(0, stFokus.endAt - Date.now()) : stFokus.sisaMs;
  const total = Math.max(1000, stFokus.totalMs || durasiModeMs());
  const rasio = Math.max(0, Math.min(1, 1 - sisa / total));
  const offset = KEL_FOKUS * (1 - rasio);
  const istirahat = stFokus.mode === 'istirahat';

  return `<article class="bh-kartu bh-bn-card bh-bn-fokus${stFokus.berjalan ? ' jalan' : ''}${istirahat ? ' rest' : ''}" id="bh-bn-fokus" aria-label="${esc(tr('Timer Fokus'))}">
    <div class="bh-bn-top">
      <button type="button" class="bh-bn-tag" data-bn="toggle-mode" title="${esc(tr('Ganti Fokus / Istirahat'))}">
        ${ico(istirahat ? 'coffee' : 'flame')}
        <span>${esc(istirahat ? tr('Istirahat') : tr('Fokus'))}</span>
      </button>
      <span class="bh-bn-stat" title="${esc(tr('Sesi fokus hari ini'))}">
        ${stFokus.sesiHari > 0 ? `${stFokus.sesiHari}× · ${stFokus.menitHari}m` : tr('Siap')}
      </span>
    </div>

    ${pilihanFokus()}
    <div class="bh-bn-ring-wrap">
      <svg class="bh-bn-ring" viewBox="0 0 84 84" aria-hidden="true">
        <circle class="bh-bn-trk" cx="42" cy="42" r="${R_FOKUS}"/>
        <circle class="bh-bn-bar" id="bh-bn-fbar" cx="42" cy="42" r="${R_FOKUS}"
          stroke-dasharray="${KEL_FOKUS.toFixed(2)}"
          stroke-dashoffset="${offset.toFixed(2)}"/>
      </svg>
      <div class="bh-bn-ring-mid">
        <b class="bh-bn-time" id="bh-bn-time">${formatMmSs(sisa)}</b>
      </div>
    </div>

    <div class="bh-bn-presets">
      ${PRESET_FOKUS_MENIT.map(m =>
        `<button type="button" class="bh-bn-pre${!istirahat && stFokus.menitPreset === m ? ' on' : ''}" data-bn-pre="${m}">${m}m</button>`
      ).join('')}
    </div>

    <div class="bh-bn-ctrl">
      <button type="button" class="bh-bn-play" data-bn="play-fokus" aria-label="${esc(stFokus.berjalan ? tr('Jeda fokus') : tr('Mulai fokus'))}">
        ${ico(stFokus.berjalan ? 'pause' : 'play')}
        <span>${esc(stFokus.berjalan ? tr('Jeda') : tr('Mulai'))}</span>
      </button>
      <button type="button" class="bh-bn-rst" data-bn="reset-fokus" title="${esc(tr('Reset timer'))}" aria-label="${esc(tr('Reset timer'))}">
        ${ico('reset')}
      </button>
    </div>

    ${(() => {
      const amb = ambienceKeadaan();
      const aktif = amb.status === 'putar';
      return `<div class="bh-bn-amb${aktif ? ' aktif' : ''}" id="bh-bn-amb" role="group" aria-label="${esc(tr('Suara latar'))}">
        ${CHIP_AMBIENCE_FOKUS.map(c => {
          const on = aktif && amb.suara === c.jenis;
          return `<button type="button" class="bh-bn-achip${on ? ' on' : ''}" data-bn-amb="${c.jenis}" aria-pressed="${on}" title="${esc(tr('Suara latar'))}: ${esc(tr(c.label))}">
            ${ico(c.ikon)}<span>${esc(tr(c.label))}</span>
          </button>`;
        }).join('')}
        <button type="button" class="bh-bn-aset" data-bn="amb-atur" title="${esc(tr('Atur suara latar'))}" aria-label="${esc(tr('Atur suara latar'))}">
          ${ico('sliders')}
        </button>
      </div>`;
    })()}
  </article>`;
}

export function segarkanAmbienceBentoDOM() {
  const wrap = document.getElementById('bh-bn-amb');
  if (!wrap) return;
  const amb = ambienceKeadaan();
  const aktif = amb.status === 'putar';
  wrap.classList.toggle('aktif', aktif);
  for (const btn of wrap.querySelectorAll('[data-bn-amb]')) {
    const on = aktif && amb.suara === btn.dataset.bnAmb;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
}

function kartuKananHtml() {
  const isCd = tabKanan === 'countdown';
  const prog = hitungProgresTugas();
  const offsetPulse = KEL_PULSE * (1 - prog.persen / 100);
  const terkunci = apakahRitmeTerkunci();
  const petaMood = apakahRitmeTerenkripsi()
    ? Object.fromEntries(Object.entries(muatRitme()?.jurnalMood || {}).map(([k,v]) => [k,v.mood]))
    : bacaJson(KUNCI_MOOD, {}) || {};
  const moodHariIni = petaMood[isoLokal()] || '';
  const tujuhHari = ambilRiwayatMood7Hari(petaMood);

  let isi = '';
  if (!isCd) {
    const ket = prog.total > 0
      ? (prog.selesai === prog.total ? tr('Semua selesai!') : `${prog.selesai}/${prog.total} ${prog.cakupan === 'hari' ? tr('hari ini') : tr('tugas')}`)
      : tr('Belum ada tugas');

    isi = `
      <button type="button" class="bh-bn-pulse-row" data-bn="buka-tugas" title="${esc(tr('Buka daftar Tugas'))}">
        <span class="bh-bn-mini-ring">
          <svg viewBox="0 0 60 60" aria-hidden="true">
            <circle class="bh-bn-trk" cx="30" cy="30" r="${R_PULSE}"/>
            <circle class="bh-bn-bar" cx="30" cy="30" r="${R_PULSE}"
              stroke-dasharray="${KEL_PULSE.toFixed(2)}"
              stroke-dashoffset="${offsetPulse.toFixed(2)}"/>
          </svg>
          <b>${prog.persen}%</b>
        </span>
        <span class="bh-bn-pulse-txt">
          <strong>${esc(tr('Progres'))}</strong>
          <small>${esc(ket)}</small>
        </span>
      </button>

      <div class="bh-bn-mood-sec">
        <div class="bh-bn-mood-row" role="group" aria-label="${esc(tr('Mood hari ini'))}">
          ${DAFTAR_MOOD.map(m =>
            `<button type="button" class="bh-bn-mood${moodHariIni === m.id ? ' on' : ''}" aria-pressed="${moodHariIni === m.id}" ${terkunci ? 'disabled' : ''} data-bn-mood="${m.id}" style="--md:${m.warna}" title="${esc(tr(m.nama))}" aria-label="${esc(tr(m.nama))}">${ico(m.id)}</button>`
          ).join('')}
        </div>
        <div class="bh-bn-week" aria-label="${esc(tr('Ritme mood 7 hari'))}">
          ${tujuhHari.map(d =>
            `<span class="bh-bn-day${d.hariIni ? ' now' : ''}" title="${esc(d.namaMood ? `${d.iso} · ${d.namaMood}` : d.iso)}">
              <i style="${d.warna ? `background:${d.warna};box-shadow:0 0 8px ${d.warna}66` : ''}"></i>
              <em>${esc(d.labelHari)}</em>
            </span>`
          ).join('')}
        </div>
      </div>
    `;
  } else {
    const daftar = stCountdown.daftar;
    const item = daftar[stCountdown.aktifIdx] || daftar[0] || null;
    const info = item ? hitungInfoCountdown(item) : null;

    if (!item || !info) {
      isi = `<button type="button" class="bh-bn-cd-empty" data-bn="cd-tambah">
        <span class="bh-bn-cd-plus">${ico('plus')}</span>
        <b>${esc(tr('Tambah Hitung Mundur'))}</b>
        <small>${esc(tr('Catat hari spesial atau targetmu'))}</small>
      </button>`;
    } else {
      isi = `
        <div class="bh-bn-cd-main">
          <div class="bh-bn-cd-badge">${ico(item.ikon)}<span>${esc(item.judul)}</span></div>
          <div class="bh-bn-cd-num">
            <strong>${esc(info.angkaTampil)}</strong>
            <span>${esc(info.labelUnit)}</span>
          </div>
          <div class="bh-bn-cd-bar"><i style="width:${info.persenProgres}%"></i></div>
          <div class="bh-bn-cd-foot">
            <small>${esc(info.tanggalTampil)}</small>
            <div class="bh-bn-cd-acts">
              ${daftar.length > 1 ? `<button type="button" class="bh-bn-mini-btn" data-bn="cd-next" title="${esc(tr('Target berikutnya'))}" aria-label="${esc(tr('Target berikutnya'))}">${ico('chevR')}</button>` : ''}
              <button type="button" class="bh-bn-mini-btn" data-bn="cd-atur" title="${esc(tr('Kelola hitung mundur'))}" aria-label="${esc(tr('Kelola hitung mundur'))}">${ico('edit')}</button>
            </div>
          </div>
        </div>
      `;
    }
  }

  return `<article class="bh-kartu bh-bn-card bh-bn-kanan" id="bh-bn-kanan" aria-label="${esc(isCd ? tr('Hitung Mundur') : tr('Progres & Mood'))}">
    <div class="bh-bn-top">
      <span class="bh-bn-lbl">${esc(isCd ? tr('Hitung Mundur') : tr('Hari Ini'))}</span>
      <div class="bh-bn-sw" role="tablist">
        <button type="button" class="bh-bn-swb${!isCd ? ' on' : ''}" data-bn-tab="pulse" title="${esc(tr('Progres & Mood'))}" aria-label="${esc(tr('Progres & Mood'))}">${ico('pulse')}</button>
        <button type="button" class="bh-bn-swb${isCd ? ' on' : ''}" data-bn-tab="countdown" title="${esc(tr('Hitung Mundur'))}" aria-label="${esc(tr('Hitung Mundur'))}">${ico('hourglass')}</button>
      </div>
    </div>
    ${samar("agenda","catatan") && (isCd || samar("mood")) ? `<p class="bh-bn-privat">${esc(tr("Widget privat"))}</p>` : ""}
    ${isi}
  </article>`;
}

function kartuDompetRingkasHtml() {
  let info = null;
  try { info = ringkasUntukBerandaBento(); } catch { return ''; }
  if (!info || !info.ada) return '';
  if (info.terkunci) {
    return `<button type="button" class="bh-kartu bh-bn-card bh-bn-dompet" data-bn="buka-dompet" aria-label="${esc(tr('Buka Dompet'))}">
      <span class="bh-bn-dp-l"><strong>${esc(tr('Dompet'))}</strong><small>${esc(tr('Terkunci dengan AES-256'))}</small></span>
      <span class="bh-bn-dp-r"><span class="bh-bn-dp-pill">${esc(tr('Buka'))}</span></span>
    </button>`;
  }
  if (samar('nominal')) info = {...info,sembunyi:true,saldoTeks:'Rp ••••••'};
  const subTxt = info.sembunyi ? tr('Nominal disembunyikan') : info.stsTersedia
    ? `${esc(tr('Aman belanja hari ini'))}: ${esc(info.stsTeks)}${info.stsDefisit ? ` (${esc(tr('Defisit'))})` : ''}`
    : `${esc(tr('Saldo Bersih Bulan Ini'))}: ${esc(info.saldoTeks)}`;
  return `<section class="bh-kartu bn-modul">
    <button type="button" class="bn-buka" data-bn="buka-dompet">
    <span class="bh-bn-dp-l"><strong>${esc(tr('Dompet'))}</strong><small>${subTxt}</small></span>
    <span class="bh-bn-dp-r">
      ${!info.sembunyi && info.mendesak > 0 ? `<span class="bh-bn-dp-pill warn">${esc(tr('{n} langganan H-3', { n: info.mendesak }))}</span>` : ''}
      <b class="bh-bn-dp-val">${esc(info.saldoTeks)}</b>
    </span>
  </button>
  ${info.sembunyi ? '' : `<details data-bn-dompet><summary>${tr('Rincian keuangan')}</summary><div class="bn-isi"></div></details>`}
  </section>`;
}

function kartuRitmeRingkasHtml() {
  let info = null;
  try { info = ringkasRitmeUntukBerandaBento(); } catch { return ''; }
  if (!info || !info.ada) return '';
  if (info.terkunci) {
    return `<button type="button" class="bh-kartu bh-bn-card bh-bn-dompet" data-bn="buka-ritme" aria-label="${esc(tr('Buka Ritme Harian'))}">
      <span class="bh-bn-dp-l"><strong>${esc(tr('Ritme Harian'))}</strong><small>${esc(tr('Terkunci dengan AES-256'))}</small></span>
      <span class="bh-bn-dp-r"><span class="bh-bn-dp-pill">${esc(tr('Buka'))}</span></span>
    </button>`;
  }
  const u = !info.istirahat && info.habitUkurCepat;
  const ket = info.istirahat ? tr('Hari Istirahat aktif') : tr('{a}/{b} kebiasaan terjadwal selesai', {a:info.selesai,b:info.total});
  return `<section class="bh-kartu bn-modul bn-ritme">
    <div class="bn-pasang"><button class="bn-buka" data-bn="buka-ritme"><span class="bh-bn-dp-l">
      <strong>${esc(tr('Ritme Harian'))}</strong><small>${esc(ket)}</small>
      ${u ? `<small>${esc(u.nama)} · ${u.progres}/${u.target} ${esc(u.satuan)}</small>` : ''}</span></button>
      ${u ? `<button data-bn="ritme-ukur-cepat" data-rt-item="${esc(u.id)}" data-rt-hari="${isoLokal()}" data-langkah="1" aria-label="${esc(tr('Tambah {nama}',{nama:u.nama}))}">+1</button>` : ''}</div>
    <div class="bn-rel"><i style="width:${100*info.selesai/(info.total || 1)}%"></i></div>
    <details data-bn-ritme><summary>${tr('Energi dan kebiasaan')}</summary><div class="bn-isi"></div></details>
  </section>`;
}

function kartuZineRingkasHtml() {
  let info = null;
  try { info = ringkasZineUntukBeranda(); } catch { return ''; }
  if (!info) return '';
  return `<button type="button" class="bh-kartu bh-bn-card bh-bn-dompet" data-bn="buka-zine" aria-label="${esc(tr('Lanjutkan Zine'))}">
    <span class="bh-bn-dp-l"><strong>${esc(tr('Studio Zine'))}: ${esc(info.judul)}</strong><small>${esc(tr('{n} halaman', { n: info.jumlahHal }))}${info.edisi ? ` · ${esc(info.edisi)}` : ''}</small></span>
    <span class="bh-bn-dp-r"><span class="bh-bn-dp-pill">${esc(tr('Lanjutkan'))}</span></span>
  </button>`;
}

export function bentoDeckHtml(tema) {
  if (tema?.kartu?.bento === false) return '';
  return `<section class="bh-bento" id="bh-bento" data-periode="${periodeBento()}" aria-label="${esc(tr('Ringkasan Fokus & Progres'))}">
    ${kartuFokusHtml()}
    ${kartuKananHtml()}
    ${kartuDompetRingkasHtml()}
    ${kartuRitmeRingkasHtml()}
    ${kartuZineRingkasHtml()}
  </section>`;
}

function periodeBento() { return `${isoLokal()}:${deteksiSlotSekarang()}`; }

// Pakai detak sapaan yang sudah ada, bukan interval tambahan per kartu.
export function cekPeriodeBento() {
  const deck = document.getElementById('bh-bento');
  if (!deck || deck.dataset.periode === periodeBento()) return;
  const hariBaru = !deck.dataset.periode?.startsWith(isoLokal());
  if (hariBaru && stFokus.hari !== isoLokal()) {
    stFokus.perTugas = {}; stFokus.hari = isoLokal();
    stFokus.sesiHari = stFokus.menitHari = 0;
    simpanFokus();
  }
  segarkanBentoDOM();
  if (hariBaru) document.dispatchEvent(new window.Event('bh-ritme-habit'));
}

// Perubahan tugas atau timer tidak perlu membangun ulang kartu pribadi.
function segarBagian(id, render) {
  const bagian = document.getElementById(id);
  if (!bagian) return;
  const tombol = [...bagian.querySelectorAll('button')].indexOf(document.activeElement);
  bagian.outerHTML = render();
  if (tombol >= 0) document.getElementById(id)?.querySelectorAll('button')[tombol]?.focus({preventScroll:true});
}
export function segarkanPulse() { segarBagian('bh-bn-kanan', kartuKananHtml); }

export function segarkanBentoDOM() {
  const wadah = document.getElementById('bh-bento-wadah');
  if (!wadah?.querySelector('#bh-bento')) return;
  const dompet = wadah.querySelector('[data-bn-dompet]')?.open;
  const ritme = wadah.querySelector('[data-bn-ritme]');
  const atas = ritme?.querySelector('ul')?.scrollTop || 0;
  wadah.innerHTML = bentoDeckHtml({ kartu: { bento: true } });
  // Jangan salin HTML lama: saat kunci aktif, panel baru tidak tersedia.
  const dp = wadah.querySelector('[data-bn-dompet]');
  if (dompet && dp) dp.open = true;
  const rt = wadah.querySelector('[data-bn-ritme]');
  if (ritme?.open && rt) bukaPanelRitme(rt, atas);
}

function bukaPanelRitme(panel, atas) {
  panel.open = true;
  panel.querySelector('.bn-isi').innerHTML = rincianRitme();
  const daftar = panel.querySelector('ul');
  if (daftar) daftar.scrollTop = atas;
}

/* Update super ringan per detik: hanya ubah teks angka & stroke-dashoffset tanpa rebuild DOM */
function perbaruiDetikFokusInPlace() {
  if (cur !== 'home' || !stFokus.berjalan) return;
  if (cekSelesaiFokus()) return;
  const timeEl = document.getElementById('bh-bn-time');
  const barEl = document.getElementById('bh-bn-fbar');
  if (!timeEl || !barEl) return;
  const sisa = Math.max(0, stFokus.endAt - Date.now());
  const total = Math.max(1000, stFokus.totalMs || durasiModeMs());
  const rasio = Math.max(0, Math.min(1, 1 - sisa / total));
  timeEl.textContent = formatMmSs(sisa);
  barEl.setAttribute('stroke-dashoffset', (KEL_FOKUS * (1 - rasio)).toFixed(2));
}

let lepasTick = null;
export function mulaiTickBento() {
  hentikanTickBento();
  if (!stFokus.berjalan) return;
  if (cekSelesaiFokus()) return;
  lepasTick = ikutiDetak(perbaruiDetikFokusInPlace);
}

export function hentikanTickBento() {
  if (lepasTick) { lepasTick(); lepasTick = null; }
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. MINI MODAL KELOLA HITUNG MUNDUR (LIQUID GLASS)
   ═══════════════════════════════════════════════════════════════════════════ */

let modalCdEl = null;

export function tutupModalCountdown() {
  if (modalCdEl) {
    modalCdEl.remove();
    modalCdEl = null;
  }
}

export function bukaModalCountdown({ editId = null } = {}) {
  tutupModalCountdown();
  const itemEdit = editId ? stCountdown.daftar.find(x => x.id === editId) : null;
  const defaultBesok = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return isoLokal(d);
  })();

  let ikonPilih = itemEdit?.ikon || 'star';
  let judulVal = itemEdit?.judul || '';
  let tglVal = itemEdit?.targetIso || defaultBesok;
  let idSedangEdit = itemEdit?.id || null;

  const bg = document.createElement('div');
  bg.id = 'bh-cd-bg';
  bg.className = 'bh-sp-bg';
  bg.setAttribute('role', 'dialog');
  bg.setAttribute('aria-modal', 'true');
  bg.setAttribute('aria-label', tr('Kelola Hitung Mundur'));

  const rootBh = document.getElementById('bh-root');
  if (rootBh) {
    if (rootBh.style.getPropertyValue('--bh-aksen')) bg.style.setProperty('--bh-aksen', rootBh.style.getPropertyValue('--bh-aksen'));
    if (rootBh.style.getPropertyValue('--bh-aksen-rgb')) bg.style.setProperty('--bh-aksen-rgb', rootBh.style.getPropertyValue('--bh-aksen-rgb'));
  }

  const render = () => {
    bg.innerHTML = `<div class="bh-sp-box bh-cd-box">
      <div class="bh-sp-head">
        <h3 class="bh-cd-h">${ico('hourglass')}<span>${esc(idSedangEdit ? tr('Ubah Hitung Mundur') : tr('Hitung Mundur Baru'))}</span></h3>
        <button type="button" class="bh-sp-x" data-cd-tutup data-tutup aria-label="${esc(tr('Tutup'))}">${ico('x')}</button>
      </div>
      <div class="bh-sp-body">
        <div class="bh-cd-form">
          <label class="bh-cd-f">
            <span>${esc(tr('Nama momen / target'))}</span>
            <input id="bh-cd-judul" type="text" maxlength="36" placeholder="${esc(tr('Mis. Liburan, Ujian, Rilis Karya…'))}" value="${esc(judulVal)}">
          </label>
          <label class="bh-cd-f">
            <span>${esc(tr('Tanggal target'))}</span>
            <input id="bh-cd-tgl" type="date" value="${esc(tglVal)}">
          </label>
          <div class="bh-cd-f">
            <span>${esc(tr('Ikon'))}</span>
            <div class="bh-cd-icos">
              ${IKON_COUNTDOWN.map(k =>
                `<button type="button" class="bh-cd-icob${ikonPilih === k.id ? ' on' : ''}" data-cd-ico="${k.id}" title="${esc(tr(k.nama))}">${ico(k.id)}</button>`
              ).join('')}
            </div>
          </div>
          <div class="bh-cd-f-foot">
            ${idSedangEdit ? `<button type="button" class="bh-cd-sec" data-cd-batal-edit>${esc(tr('Buat Baru'))}</button>` : '<span></span>'}
            <button type="button" class="bh-sp-save" data-cd-simpan>${esc(idSedangEdit ? tr('Perbarui') : tr('Simpan'))}</button>
          </div>
        </div>

        ${stCountdown.daftar.length ? `
          <div class="bh-sp-sec">
            <div class="bh-sp-sec-h"><span>${esc(tr('Daftar Hitung Mundur'))}</span><em>${stCountdown.daftar.length}</em></div>
            <div class="bh-sp-list">
              ${stCountdown.daftar.map((x, idx) => {
                const inf = hitungInfoCountdown(x);
                const on = idx === stCountdown.aktifIdx;
                return `<div class="bh-cd-row${on ? ' on' : ''}">
                  <button type="button" class="bh-cd-row-sel" data-cd-pilih="${idx}">
                    <span class="bh-sp-ricon${on ? ' acc' : ''}">${ico(x.ikon)}</span>
                    <span class="bh-sp-rtxt">
                      <b>${esc(x.judul)}</b>
                      <small>${esc(inf ? `${inf.angkaTampil} ${inf.labelUnit} · ${inf.tanggalTampil}` : x.targetIso)}</small>
                    </span>
                  </button>
                  <button type="button" class="bh-bn-mini-btn" data-cd-edit="${esc(x.id)}" title="${esc(tr('Ubah'))}">${ico('edit')}</button>
                  <button type="button" class="bh-bn-mini-btn" data-cd-del="${esc(x.id)}" title="${esc(tr('Hapus'))}">${ico('trash')}</button>
                </div>`;
              }).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    </div>`;
  };

  modalCdEl = bg;
  document.body.appendChild(bg);
  render();

  bg.addEventListener('click', e => {
    if (e.target === bg || e.target.closest('[data-cd-tutup]')) { tutupModalCountdown(); return; }
    const icoB = e.target.closest('[data-cd-ico]');
    if (icoB) {
      judulVal = document.getElementById('bh-cd-judul')?.value ?? judulVal;
      tglVal = document.getElementById('bh-cd-tgl')?.value ?? tglVal;
      ikonPilih = icoB.dataset.cdIco;
      render();
      return;
    }
    if (e.target.closest('[data-cd-batal-edit]')) {
      idSedangEdit = null; judulVal = ''; tglVal = defaultBesok; ikonPilih = 'star';
      render();
      return;
    }
    if (e.target.closest('[data-cd-simpan]')) {
      const j = (document.getElementById('bh-cd-judul')?.value || '').trim();
      const tg = (document.getElementById('bh-cd-tgl')?.value || '').trim();
      if (!j) { toast(tr('Isi nama momen terlebih dahulu')); document.getElementById('bh-cd-judul')?.focus(); return; }
      if (!tg) { toast(tr('Pilih tanggal target')); return; }
      tambahAtauUbahCountdown({ id: idSedangEdit, judul: j, targetIso: tg, ikon: ikonPilih });
      tabKanan = 'countdown';
      simpanTabKanan();
      segarkanPulse();
      toast(tr('Hitung mundur disimpan'));
      tutupModalCountdown();
      return;
    }
    const selB = e.target.closest('[data-cd-pilih]');
    if (selB) {
      stCountdown.aktifIdx = Number(selB.dataset.cdPilih) || 0;
      simpanCountdown();
      tabKanan = 'countdown';
      simpanTabKanan();
      segarkanPulse();
      tutupModalCountdown();
      return;
    }
    const edB = e.target.closest('[data-cd-edit]');
    if (edB) {
      const target = stCountdown.daftar.find(x => x.id === edB.dataset.cdEdit);
      if (target) {
        idSedangEdit = target.id; judulVal = target.judul; tglVal = target.targetIso; ikonPilih = target.ikon;
        render();
      }
      return;
    }
    const delB = e.target.closest('[data-cd-del]');
    if (delB) {
      hapusCountdown(delB.dataset.cdDel);
      if (idSedangEdit === delB.dataset.cdDel) { idSedangEdit = null; judulVal = ''; }
      render();
      toast(tr('Hitung mundur dihapus'));
    }
  });

  bg.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); tutupModalCountdown(); }
  });
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. PEMASANGAN EVENT GLOBAL BENTO
   ═══════════════════════════════════════════════════════════════════════════ */

let bentoTerpasang = false;
export function pasangBentoBeranda(perbarui) {
  if (bentoTerpasang) return;
  bentoTerpasang = true;
  function sinkronTarget() {
    if (stFokus.tugas && !tugasAktif()) {
      stFokus.tugas = '';
      stFokus.tawarkan = false;
      simpanFokus();
    }
    segarBagian('bh-bn-fokus', kartuFokusHtml);
  }
  onAfterSave(sinkronTarget);
  document.addEventListener('hara-kunci-catatan',sinkronTarget);
  document.addEventListener('change',e => {
    if (!e.target.matches?.('#bh-bn-fokus [data-bn-target]') || !bolehPilih()) return;
    stFokus.tugas = e.target.value;
    stFokus.tawarkan = false;
    simpanFokus();
    sinkronTarget();
    document.querySelector('[data-bn-target]')?.focus({preventScroll:true});
  });
  document.addEventListener('hara-kunci-catatan', segarkanPulse);
  document.addEventListener('bh-habit-ubah', segarkanBentoDOM);
  document.addEventListener('bh-ritme-kunci', segarkanBentoDOM);
  document.addEventListener('bh-dompet-privasi', segarkanBentoDOM);
  document.addEventListener('toggle', e => {
    const panel = e.target;
    if (panel.matches?.('[data-bn-ritme]')) {
      const isi = panel.querySelector('.bn-isi');
      if (!panel.open) isi.replaceChildren();
      else if (!isi.childElementCount) isi.innerHTML = rincianRitme();
      return;
    }
    if (!panel.matches?.('[data-bn-dompet]')) return;
    panel.querySelector('.bn-isi').innerHTML = panel.open ? rincianDompet() : '';
  },true);

  onAmbienceUbah(() => {
    if (cur === 'home') segarkanAmbienceBentoDOM();
  });

  document.addEventListener('click', e => {
    if (cur !== 'home') return;

    const ambBtn = e.target.closest?.('[data-bn-amb]');
    if (ambBtn) {
      toggleAmbienceJenis(ambBtn.dataset.bnAmb);
      return;
    }

    const pre = e.target.closest?.('[data-bn-pre]');
    if (pre) { aturPresetFokus(Number(pre.dataset.bnPre)); return; }

    const aksi = e.target.closest?.('.bn-ritme [data-rt-item], .bn-ritme [data-bn-energi]');
    if (aksi) {
      const a = aksi.dataset;
      const panel = aksi.closest('details');
      const hasil = a.rtItem ? ubahHabitBento(a.rtItem,a.rtHari,Number(a.langkah || 0))
        : a.hari === isoLokal() && a.slot === deteksiSlotSekarang() && catatPulse({energi:Number(a.bnEnergi)});
      const kartu = aksi.closest('.bn-ritme');
      const terbuka = kartu.querySelector('details')?.open;
      const atas = kartu.querySelector('ul')?.scrollTop || 0;
      kartu.outerHTML = kartuRitmeRingkasHtml();
      const baru = document.querySelector('.bn-ritme');
      if (!baru) return;
      if (terbuka) bukaPanelRitme(baru.querySelector('details'), atas);
      const tombol = [...baru.querySelectorAll('button')].find(b => b.dataset.rtItem === a.rtItem && b.dataset.langkah === a.langkah && b.dataset.bnEnergi === a.bnEnergi && !!b.closest('details') === !!panel);
      (tombol && !tombol.disabled ? tombol : baru.querySelector('summary')).focus({preventScroll:true});
      if (hasil && a.bnEnergi) document.dispatchEvent(new window.Event('bh-ritme-mood'));
      if (hasil && a.rtItem) document.dispatchEvent(new window.Event('bh-ritme-habit'));
      return;
    }
    const mood = e.target.closest?.('[data-bn-mood]');
    if (mood) { setMoodHariIni(mood.dataset.bnMood); return; }

    const sw = e.target.closest?.('[data-bn-tab]');
    if (sw) {
      tabKanan = sw.dataset.bnTab === 'countdown' ? 'countdown' : 'pulse';
      simpanTabKanan();
      segarkanPulse();
      return;
    }

    const act = e.target.closest?.('[data-bn]');
    if (!act) return;
    const cmd = act.dataset.bn;
    if (cmd === 'target-done' || cmd === 'target-next') {
      const x = tugasAktif();
      if (!x || !stFokus.tawarkan) return;
      stFokus.tawarkan = false;
      simpanFokus();
      if (cmd === 'target-done') aksiAgenda(x.note,x.bid,null,perbarui);
      else { aturPresetFokus(stFokus.menitPreset); toggleMulaiFokus(); }
    }
    else if (cmd === 'play-fokus') toggleMulaiFokus();
    else if (cmd === 'reset-fokus') resetFokus();
    else if (cmd === 'toggle-mode') toggleModeFokus();
    else if (cmd === 'amb-atur') bukaAmbience();
    else if (cmd === 'buka-tugas') go('task');
    else if (cmd === 'buka-dompet') go('dompet');
    else if (cmd === 'jurnal-ritme' || cmd === 'napas-ritme') {
      import('../ritme/layar.js?v=20261216024527').then(m => {
        if (cur !== 'home') return;
        m.siapkanDariBento(cmd === 'napas-ritme');
        go('ritme');
      });
    }
    else if (cmd === 'buka-ritme') go('ritme');
    else if (cmd === 'buka-zine') go('zine');
    else if (cmd === 'cd-tambah' || cmd === 'cd-atur') bukaModalCountdown();
    else if (cmd === 'cd-next' && stCountdown.daftar.length > 1) {
      stCountdown.aktifIdx = (stCountdown.aktifIdx + 1) % stCountdown.daftar.length;
      simpanCountdown();
      segarkanPulse();
    }
  });
}
