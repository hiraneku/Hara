/* Koleksi 18 Preset Editorial & Film Profesional + Preset Kustom Pengguna
   serta fitur Salin/Tempel Resep Edit antar foto. */

import { KUNCI_ATUR, BATAS_ATUR, jepit, normalisasiResep } from './logika.js?v=20261212033629';

const KUNCI_PRESET_KUSTOM = 'hara.v1.foto.preset';
export const MAKS_PRESET_KUSTOM = 30;

export const GRUP_PRESET = Object.freeze([
  { id: 'semua',    label: 'Semua' },
  { id: 'film',     label: 'Film' },
  { id: 'sinematik', label: 'Sinematik' },
  { id: 'potret',   label: 'Potret' },
  { id: 'estetik',  label: 'Estetik' },
  { id: 'monokrom', label: 'Monokrom' },
  { id: 'kustom',   label: 'Kustom' },
]);

/* 18 preset bawaan yang dikalibrasi secara fotografis. */
export const PRESET_BAWAAN = Object.freeze([
  {
    id: 'asli',
    nama: 'Asli',
    grup: 'semua',
    nilai: {},
  },
  {
    id: 'vivid',
    nama: 'Cerah Hidup',
    grup: 'estetik',
    nilai: { exposure: 6, contrast: 14, vibrance: 28, saturation: 10, clarity: 12, highlights: -8, shadows: 10 },
  },
  {
    id: 'hangat-film',
    nama: 'Film Hangat',
    grup: 'film',
    nilai: { exposure: 4, contrast: 8, temperature: 22, tint: 6, vibrance: 10, fade: 22, grain: 22, shadows: 12, highlights: -14 },
    tintBayangan: [0.03, 0.015, -0.02],
    tintSorot: [0.04, 0.025, -0.01],
  },
  {
    id: 'fuji-sejuk',
    nama: 'Fuji Sejuk',
    grup: 'film',
    nilai: { contrast: 12, temperature: -10, tint: -8, vibrance: 18, saturation: -4, shadows: 10, highlights: -10, fade: 14, grain: 14 },
    tintBayangan: [-0.02, 0.03, 0.025],
    tintSorot: [0.02, 0.01, -0.01],
  },
  {
    id: 'matte-editorial',
    nama: 'Matte Editorial',
    grup: 'estetik',
    nilai: { contrast: -8, blacks: 16, highlights: -16, saturation: -14, vibrance: 8, fade: 34, clarity: 6 },
    tintBayangan: [0.01, 0.01, 0.02],
  },
  {
    id: 'moody-gelap',
    nama: 'Moody Gelap',
    grup: 'sinematik',
    nilai: { exposure: -16, contrast: 24, highlights: -22, shadows: -12, blacks: -14, saturation: -24, vibrance: 10, clarity: 18, vignette: -32 },
    tintBayangan: [-0.02, 0.01, 0.03],
    tintSorot: [0.02, 0.01, -0.01],
  },
  {
    id: 'teal-orange',
    nama: 'Teal & Oranye',
    grup: 'sinematik',
    nilai: { contrast: 20, temperature: 12, vibrance: 22, saturation: 6, shadows: 8, highlights: -14, clarity: 14, vignette: -18 },
    tintBayangan: [-0.055, 0.025, 0.06],
    tintSorot: [0.065, 0.025, -0.045],
  },
  {
    id: 'pastel-lembut',
    nama: 'Pastel Lembut',
    grup: 'estetik',
    nilai: { exposure: 12, contrast: -14, highlights: -18, shadows: 24, saturation: -16, vibrance: 16, fade: 26, temperature: 6, tint: 8 },
    tintSorot: [0.03, 0.01, 0.03],
  },
  {
    id: 'senja-emas',
    nama: 'Senja Emas',
    grup: 'sinematik',
    nilai: { exposure: 4, contrast: 14, temperature: 34, tint: 10, vibrance: 20, highlights: -16, shadows: 14, vignette: -14 },
    tintBayangan: [0.02, -0.01, 0.02],
    tintSorot: [0.07, 0.035, -0.03],
  },
  {
    id: 'nordik',
    nama: 'Nordik',
    grup: 'estetik',
    nilai: { exposure: 4, contrast: 10, temperature: -24, tint: -4, saturation: -18, vibrance: 10, whites: 10, highlights: -8, clarity: 10 },
    tintBayangan: [-0.02, 0.01, 0.035],
  },
  {
    id: 'retro-90',
    nama: 'Retro 90an',
    grup: 'film',
    nilai: { contrast: 6, temperature: 18, tint: 14, saturation: -12, fade: 36, grain: 36, vignette: -20, highlights: -18 },
    tintBayangan: [0.035, 0.0, 0.025],
    tintSorot: [0.04, 0.03, -0.02],
  },
  {
    id: 'potret-alami',
    nama: 'Potret Alami',
    grup: 'potret',
    nilai: { exposure: 6, contrast: 6, highlights: -18, shadows: 18, temperature: 8, tint: 4, vibrance: 14, clarity: -6, vignette: -10 },
    tintSorot: [0.02, 0.01, 0.0],
  },
  {
    id: 'potret-studio',
    nama: 'Potret Studio',
    grup: 'potret',
    nilai: { exposure: 4, contrast: 16, highlights: -12, shadows: 12, whites: 8, blacks: -6, vibrance: 10, sharpen: 18, vignette: -16 },
  },
  {
    id: 'arsitektur',
    nama: 'Arsitektur',
    grup: 'sinematik',
    nilai: { contrast: 22, clarity: 34, sharpen: 26, highlights: -16, shadows: 14, saturation: -8, vibrance: 12 },
  },
  {
    id: 'kuliner',
    nama: 'Kuliner',
    grup: 'estetik',
    nilai: { exposure: 8, contrast: 12, temperature: 16, vibrance: 26, saturation: 12, clarity: 16, sharpen: 16, shadows: 14 },
  },
  {
    id: 'bw-klasik',
    nama: 'B&W Klasik',
    grup: 'monokrom',
    nilai: { saturation: -100, contrast: 18, highlights: -8, shadows: 8, clarity: 14 },
  },
  {
    id: 'bw-dramatis',
    nama: 'B&W Dramatis',
    grup: 'monokrom',
    nilai: { saturation: -100, contrast: 42, whites: 18, blacks: -24, clarity: 32, sharpen: 20, vignette: -28 },
  },
  {
    id: 'bw-film',
    nama: 'B&W Film',
    grup: 'monokrom',
    nilai: { saturation: -100, contrast: 14, fade: 28, grain: 34, shadows: 12, highlights: -12 },
  },
  {
    id: 'dokumen',
    nama: 'Pindai Jernih',
    grup: 'estetik',
    nilai: { exposure: 14, contrast: 38, whites: 36, blacks: -22, saturation: -30, clarity: 24, sharpen: 32 },
  },
]);

function bacaKustom() {
  try {
    const raw = localStorage.getItem(KUNCI_PRESET_KUSTOM);
    const arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return [];
    return arr
      .filter(x => x && typeof x.id === 'string' && typeof x.nama === 'string' && x.nilai && typeof x.nilai === 'object')
      .slice(0, MAKS_PRESET_KUSTOM);
  } catch {
    return [];
  }
}

function tulisKustom(arr) {
  try { localStorage.setItem(KUNCI_PRESET_KUSTOM, JSON.stringify(arr.slice(0, MAKS_PRESET_KUSTOM))); } catch {}
}

export function daftarPresetKustom() {
  return bacaKustom();
}

export function semuaPreset() {
  return [...PRESET_BAWAAN, ...bacaKustom()];
}

export function ambilPreset(id) {
  return semuaPreset().find(p => p.id === id) || PRESET_BAWAAN[0];
}

export function simpanPresetKustom(nama, resep) {
  const bersihNama = String(nama || '').trim().slice(0, 32);
  if (!bersihNama) return { ok: false, alasan: 'Nama preset tidak boleh kosong' };
  const daftar = bacaKustom();
  if (daftar.length >= MAKS_PRESET_KUSTOM) {
    return { ok: false, alasan: 'Jumlah preset kustom sudah mencapai batas' };
  }
  const r = normalisasiResep(resep);
  const nilai = {};
  for (const k of KUNCI_ATUR) {
    const [min, max] = BATAS_ATUR[k];
    const v = Math.round(jepit(r[k], min, max));
    if (v !== 0) nilai[k] = v;
  }
  const baru = {
    id: 'kustom-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5),
    nama: bersihNama,
    grup: 'kustom',
    kustom: true,
    nilai,
    dibuat: Date.now(),
  };
  daftar.unshift(baru);
  tulisKustom(daftar);
  return { ok: true, preset: baru };
}

export function hapusPresetKustom(id) {
  const daftar = bacaKustom();
  const sisa = daftar.filter(x => x.id !== id);
  if (sisa.length === daftar.length) return false;
  tulisKustom(sisa);
  return true;
}

/* Clipboard lokal untuk Salin & Tempel Resep antar foto dalam 1 sesi. */
let resepTersalin = null;

export function salinResep(resep) {
  const r = normalisasiResep(resep);
  /* Hanya salin penyesuaian warna/cahaya/detail/preset (bukan crop spesifik foto). */
  const potong = {};
  for (const k of KUNCI_ATUR) potong[k] = r[k];
  potong.presetId = r.presetId;
  potong.presetIntensitas = r.presetIntensitas;
  resepTersalin = potong;
  return { ...potong };
}

export function ambilResepTersalin() {
  return resepTersalin ? { ...resepTersalin } : null;
}

export function adaResepTersalin() {
  return !!resepTersalin;
}
