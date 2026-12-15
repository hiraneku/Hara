/* Koleksi 45 Preset Editorial, Film Analog, Kuliner, Jalanan, Lanskap, & Artistik
   + Filter Favorit (Pin Bintang) + Preset Kustom + Ekspor/Impor JSON + Salin/Tempel Resep. */

import { KUNCI_ATUR, BATAS_ATUR, jepit, normalisasiResep } from './logika.js?v=20261215140844';

const KUNCI_PRESET_KUSTOM = 'hara.v1.foto.preset';
const KUNCI_PRESET_FAVORIT = 'hara.v1.foto.preset.fav';
export const MAKS_PRESET_KUSTOM = 30;

export const GRUP_PRESET = Object.freeze([
  { id: 'semua',     label: 'Semua' },
  { id: 'favorit',   label: 'Favorit' },
  { id: 'film',      label: 'Film' },
  { id: 'sinematik', label: 'Sinematik' },
  { id: 'kuliner',   label: 'Kuliner' },
  { id: 'jalanan',   label: 'Jalanan' },
  { id: 'lanskap',   label: 'Lanskap' },
  { id: 'potret',    label: 'Potret' },
  { id: 'estetik',   label: 'Estetik' },
  { id: 'artistik',  label: 'Artistik' },
  { id: 'monokrom',  label: 'Monokrom' },
  { id: 'lut',       label: 'LUT' },
  { id: 'kustom',    label: 'Kustom' },
]);

/* 45 preset bawaan yang dikalibrasi secara fotografis (18 asli + 27 koleksi ekspansi Fase 5A). */
export const PRESET_BAWAAN = Object.freeze([
  {
    id: 'asli',
    nama: 'Asli',
    grup: 'semua',
    nilai: {},
  },

  /* ── Film Analog Ikonik ── */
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
    id: 'retro-90',
    nama: 'Retro 90-an',
    grup: 'film',
    nilai: { exposure: -4, contrast: 12, temperature: 16, tint: -6, saturation: -14, vibrance: 8, fade: 28, grain: 28, vignette: -20 },
    tintBayangan: [0.01, 0.02, -0.01],
    tintSorot: [0.04, 0.03, -0.02],
  },
  {
    id: 'portra-400',
    nama: 'Portra 400',
    grup: 'film',
    nilai: { exposure: 8, contrast: 6, highlights: -16, shadows: 18, temperature: 14, tint: 6, vibrance: 14, saturation: -4, fade: 14, grain: 16 },
    tintBayangan: [0.015, 0.01, 0.0],
    tintSorot: [0.035, 0.02, -0.005],
  },
  {
    id: 'kodak-gold',
    nama: 'Kodak Gold 200',
    grup: 'film',
    nilai: { exposure: 6, contrast: 14, highlights: -12, shadows: 10, temperature: 28, tint: 4, vibrance: 20, saturation: 6, fade: 12, grain: 20 },
    tintBayangan: [0.02, 0.01, -0.025],
    tintSorot: [0.06, 0.04, -0.03],
  },
  {
    id: 'cinestill-800t',
    nama: 'CineStill 800T',
    grup: 'film',
    nilai: { exposure: -6, contrast: 20, highlights: -10, shadows: 12, temperature: -24, tint: -6, vibrance: 22, saturation: 8, fade: 10, grain: 26, vignette: -18 },
    tintBayangan: [-0.04, 0.025, 0.055],
    tintSorot: [0.055, 0.01, -0.02],
  },
  {
    id: 'fuji-velvia',
    nama: 'Fuji Velvia',
    grup: 'film',
    nilai: { contrast: 24, highlights: -14, shadows: -6, whites: 10, blacks: -10, vibrance: 34, saturation: 18, clarity: 16, sharpen: 14 },
    tintBayangan: [-0.01, 0.01, 0.03],
    tintSorot: [0.025, 0.01, -0.01],
  },
  {
    id: 'agfa-vista',
    nama: 'Agfa Vista',
    grup: 'film',
    nilai: { exposure: 4, contrast: 16, highlights: -12, shadows: 8, temperature: 8, tint: 10, vibrance: 24, fade: 16, grain: 22 },
    tintBayangan: [0.01, 0.02, 0.02],
    tintSorot: [0.04, 0.015, 0.0],
  },

  /* ── Sinematik ── */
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
    id: 'senja-emas',
    nama: 'Senja Emas',
    grup: 'sinematik',
    nilai: { exposure: 4, contrast: 14, temperature: 34, tint: 10, vibrance: 20, highlights: -16, shadows: 14, vignette: -14 },
    tintBayangan: [0.02, -0.01, 0.02],
    tintSorot: [0.07, 0.035, -0.03],
  },
  {
    id: 'arsitektur',
    nama: 'Arsitektur',
    grup: 'sinematik',
    nilai: { contrast: 22, clarity: 34, sharpen: 26, highlights: -16, shadows: 14, saturation: -8, vibrance: 12 },
  },
  {
    id: 'blokbuster',
    nama: 'Layar Lebar',
    grup: 'sinematik',
    nilai: { exposure: -4, contrast: 26, highlights: -20, shadows: 10, blacks: -12, saturation: -10, vibrance: 18, clarity: 20, vignette: -24 },
    tintBayangan: [-0.035, 0.015, 0.04],
    tintSorot: [0.05, 0.025, -0.025],
  },
  {
    id: 'senja-ungu',
    nama: 'Senja Lembayung',
    grup: 'sinematik',
    nilai: { exposure: -6, contrast: 16, highlights: -16, shadows: 14, temperature: 6, tint: 24, vibrance: 22, fade: 14, vignette: -20 },
    tintBayangan: [0.02, -0.015, 0.05],
    tintSorot: [0.06, 0.015, 0.025],
  },

  /* ── Kuliner (Foodie) ── */
  {
    id: 'kuliner',
    nama: 'Kuliner',
    grup: 'kuliner',
    nilai: { exposure: 8, contrast: 12, temperature: 16, vibrance: 26, saturation: 12, clarity: 16, sharpen: 16, shadows: 14 },
  },
  {
    id: 'kopi-hangat',
    nama: 'Kopi Hangat',
    grup: 'kuliner',
    nilai: { exposure: -4, contrast: 18, highlights: -16, shadows: 12, blacks: -8, temperature: 24, tint: 6, vibrance: 14, clarity: 18, fade: 10, vignette: -18 },
    tintBayangan: [0.03, 0.015, -0.015],
    tintSorot: [0.045, 0.025, -0.02],
  },
  {
    id: 'segar-cerah',
    nama: 'Segar Cerah',
    grup: 'kuliner',
    nilai: { exposure: 14, brightness: 6, contrast: 10, highlights: -10, shadows: 22, whites: 12, temperature: 4, vibrance: 28, saturation: 8, clarity: 12, sharpen: 18 },
  },
  {
    id: 'kafe-estetik',
    nama: 'Kafe Estetik',
    grup: 'kuliner',
    nilai: { exposure: 4, contrast: 8, highlights: -18, shadows: 16, temperature: 14, tint: 4, saturation: -10, vibrance: 14, fade: 22, grain: 10 },
    tintBayangan: [0.02, 0.015, 0.005],
    tintSorot: [0.03, 0.02, 0.0],
  },
  {
    id: 'bakery-emas',
    nama: 'Bakery Emas',
    grup: 'kuliner',
    nilai: { exposure: 6, contrast: 14, highlights: -12, shadows: 16, temperature: 28, tint: 8, vibrance: 24, saturation: 10, clarity: 16, sharpen: 16 },
    tintSorot: [0.055, 0.03, -0.025],
  },

  /* ── Jalanan & Malam (Street / Night) ── */
  {
    id: 'cyber-neon',
    nama: 'Cyber Neon',
    grup: 'jalanan',
    nilai: { exposure: -8, contrast: 28, highlights: -12, shadows: 8, blacks: -14, temperature: -18, tint: 24, vibrance: 36, saturation: 18, clarity: 22, vignette: -26 },
    tintBayangan: [-0.04, 0.02, 0.07],
    tintSorot: [0.07, -0.01, 0.055],
  },
  {
    id: 'tokyo-hujan',
    nama: 'Tokyo Hujan',
    grup: 'jalanan',
    nilai: { exposure: -10, contrast: 22, highlights: -16, shadows: 14, temperature: -26, tint: -8, vibrance: 24, saturation: -6, clarity: 24, sharpen: 16, vignette: -22 },
    tintBayangan: [-0.045, 0.03, 0.055],
    tintSorot: [0.02, 0.03, 0.04],
  },
  {
    id: 'lampu-jalan',
    nama: 'Lampu Jalan',
    grup: 'jalanan',
    nilai: { exposure: -12, contrast: 24, highlights: -18, shadows: 10, blacks: -12, temperature: 20, tint: -4, vibrance: 18, clarity: 20, grain: 22, vignette: -28 },
    tintBayangan: [-0.02, 0.01, 0.03],
    tintSorot: [0.07, 0.035, -0.035],
  },
  {
    id: 'jalanan-grit',
    nama: 'Urban Grit',
    grup: 'jalanan',
    nilai: { exposure: -6, contrast: 30, highlights: -20, shadows: 16, blacks: -16, saturation: -26, vibrance: 10, clarity: 36, sharpen: 22, grain: 18, vignette: -24 },
  },

  /* ── Lanskap & Travel (Landscape) ── */
  {
    id: 'hutan-kabut',
    nama: 'Hutan Kabut',
    grup: 'lanskap',
    nilai: { exposure: -6, contrast: 14, highlights: -18, shadows: 16, temperature: -12, tint: -14, saturation: -14, vibrance: 16, fade: 22, clarity: 14, vignette: -18 },
    tintBayangan: [-0.025, 0.035, 0.015],
    tintSorot: [0.01, 0.02, 0.015],
  },
  {
    id: 'pantai-tropis',
    nama: 'Pantai Tropis',
    grup: 'lanskap',
    nilai: { exposure: 10, contrast: 14, highlights: -16, shadows: 18, temperature: 10, tint: -8, vibrance: 34, saturation: 14, clarity: 14, sharpen: 12 },
    tintBayangan: [-0.03, 0.03, 0.04],
    tintSorot: [0.04, 0.025, -0.015],
  },
  {
    id: 'puncak-salju',
    nama: 'Puncak Salju',
    grup: 'lanskap',
    nilai: { exposure: 8, contrast: 18, highlights: -10, shadows: 14, whites: 18, temperature: -24, tint: -4, saturation: -10, vibrance: 18, clarity: 20, sharpen: 18 },
    tintBayangan: [-0.03, 0.01, 0.045],
  },
  {
    id: 'langit-dramatis',
    nama: 'Langit Dramatis',
    grup: 'lanskap',
    nilai: { exposure: -4, contrast: 28, highlights: -32, shadows: 22, whites: 10, blacks: -12, vibrance: 28, clarity: 30, sharpen: 18, vignette: -16 },
    tintBayangan: [-0.02, 0.01, 0.035],
    tintSorot: [0.035, 0.015, -0.01],
  },

  /* ── Potret ── */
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
    id: 'kulit-cerah',
    nama: 'Kulit Cerah',
    grup: 'potret',
    nilai: { exposure: 14, brightness: 4, contrast: -6, highlights: -14, shadows: 24, temperature: 6, tint: 8, vibrance: 12, saturation: -6, clarity: -10, fade: 10 },
    tintSorot: [0.03, 0.015, 0.02],
  },
  {
    id: 'potret-editorial',
    nama: 'Potret Editorial',
    grup: 'potret',
    nilai: { exposure: -2, contrast: 18, highlights: -20, shadows: 14, blacks: -8, temperature: 4, saturation: -16, vibrance: 12, clarity: 10, grain: 12, vignette: -18 },
    tintBayangan: [-0.015, 0.005, 0.02],
    tintSorot: [0.03, 0.02, 0.0],
  },

  /* ── Estetik ── */
  {
    id: 'vivid',
    nama: 'Cerah Hidup',
    grup: 'estetik',
    nilai: { exposure: 6, contrast: 14, vibrance: 28, saturation: 10, clarity: 12, highlights: -8, shadows: 10 },
  },
  {
    id: 'matte-editorial',
    nama: 'Matte Editorial',
    grup: 'estetik',
    nilai: { contrast: -8, blacks: 16, highlights: -16, saturation: -14, vibrance: 8, fade: 34, clarity: 6 },
    tintBayangan: [0.01, 0.01, 0.02],
  },
  {
    id: 'pastel-lembut',
    nama: 'Pastel Lembut',
    grup: 'estetik',
    nilai: { exposure: 12, contrast: -14, highlights: -18, shadows: 24, saturation: -16, vibrance: 16, fade: 26, temperature: 6, tint: 8 },
    tintSorot: [0.03, 0.01, 0.03],
  },
  {
    id: 'nordik',
    nama: 'Nordik',
    grup: 'estetik',
    nilai: { exposure: 4, contrast: 10, temperature: -24, tint: -4, saturation: -18, vibrance: 10, whites: 10, highlights: -8, clarity: 10 },
    tintBayangan: [-0.02, 0.01, 0.035],
  },
  {
    id: 'susu-hangat',
    nama: 'Susu Hangat',
    grup: 'estetik',
    nilai: { exposure: 12, contrast: -10, highlights: -20, shadows: 22, temperature: 16, tint: 4, saturation: -14, vibrance: 10, fade: 24 },
    tintBayangan: [0.025, 0.02, 0.01],
    tintSorot: [0.04, 0.03, 0.015],
  },
  {
    id: 'dokumen',
    nama: 'Pindai Jernih',
    grup: 'estetik',
    nilai: { exposure: 14, contrast: 38, whites: 36, blacks: -22, saturation: -30, clarity: 24, sharpen: 32 },
  },

  /* ── Duotone & Artistik (Color-Science Khusus) ── */
  {
    id: 'duotone-senja',
    nama: 'Duotone Senja',
    grup: 'artistik',
    nilai: { contrast: 18, clarity: 10 },
    duotone: { gelap: [0.14, 0.08, 0.32], terang: [1.0, 0.62, 0.42] },
  },
  {
    id: 'duotone-mint',
    nama: 'Duotone Mint',
    grup: 'artistik',
    nilai: { contrast: 16, clarity: 10 },
    duotone: { gelap: [0.06, 0.17, 0.24], terang: [0.64, 0.96, 0.85] },
  },
  {
    id: 'cyanotype',
    nama: 'Cyanotype',
    grup: 'artistik',
    nilai: { contrast: 22, grain: 14 },
    duotone: { gelap: [0.04, 0.12, 0.28], terang: [0.88, 0.95, 0.99] },
  },
  {
    id: 'sepia-kuno',
    nama: 'Sepia Kuno',
    grup: 'artistik',
    nilai: { contrast: 14, fade: 18, grain: 22, vignette: -20 },
    duotone: { gelap: [0.16, 0.10, 0.05], terang: [0.96, 0.88, 0.72] },
  },
  {
    id: 'infrared-pink',
    nama: 'Infrared Pink',
    grup: 'artistik',
    nilai: { contrast: 16, vibrance: 18, clarity: 12 },
    /* Emulasi Kodak Aerochrome: saluran hijau diarahkan kuat ke merah/magenta */
    channelMix: [
      0.28, 0.82, -0.08,
      0.38, 0.18,  0.34,
      0.16, 0.36,  0.56,
    ],
  },
  {
    id: 'solaris-emas',
    nama: 'Solaris Emas',
    grup: 'artistik',
    nilai: { contrast: 20, vignette: -18 },
    duotone: { gelap: [0.12, 0.06, 0.08], terang: [0.99, 0.84, 0.38] },
  },

  /* ── Monokrom ── */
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
    id: 'ilford-hp5',
    nama: 'Ilford HP5',
    grup: 'monokrom',
    nilai: { saturation: -100, exposure: 4, contrast: 20, highlights: -10, shadows: 16, blacks: -8, fade: 18, grain: 38, clarity: 12 },
  },
  {
    id: 'trix-400',
    nama: 'Tri-X 400',
    grup: 'monokrom',
    nilai: { saturation: -100, contrast: 34, highlights: -6, shadows: -6, whites: 14, blacks: -20, clarity: 24, sharpen: 16, grain: 42, vignette: -18 },
  },
  {
    id: 'bw-noir',
    nama: 'Noir Kontras',
    grup: 'monokrom',
    nilai: { saturation: -100, exposure: -12, contrast: 48, highlights: -14, shadows: -18, blacks: -28, clarity: 28, vignette: -36 },
  },
]);

/* ── F5.2: Filter Favorit (Pin Bintang 1-Ketuk) ── */
function bacaFavorit() {
  try {
    const raw = localStorage.getItem(KUNCI_PRESET_FAVORIT);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter(x => typeof x === 'string' && x.trim()) : [];
  } catch {
    return [];
  }
}

function tulisFavorit(arr) {
  try { localStorage.setItem(KUNCI_PRESET_FAVORIT, JSON.stringify([...new Set(arr)])); } catch {}
}

export function daftarFavoritPreset() {
  return bacaFavorit();
}

export function adalahFavoritPreset(id) {
  if (!id || id === 'asli') return false;
  return bacaFavorit().includes(id);
}

export function toggleFavoritPreset(id) {
  if (!id || id === 'asli') return false;
  const fav = bacaFavorit();
  const idx = fav.indexOf(id);
  if (idx >= 0) {
    fav.splice(idx, 1);
    tulisFavorit(fav);
    return false;
  }
  fav.unshift(id);
  tulisFavorit(fav);
  return true;
}

let _rawKustomTerakhir = null;
let _cacheKustom = null;
let _cacheSemua = null;

function bacaKustom() {
  try {
    const raw = localStorage.getItem(KUNCI_PRESET_KUSTOM);
    if (raw === _rawKustomTerakhir && _cacheKustom) return _cacheKustom;
    const arr = raw ? JSON.parse(raw) : [];
    const bersih = Array.isArray(arr)
      ? arr
          .filter(x => x && typeof x.id === 'string' && typeof x.nama === 'string' && x.nilai && typeof x.nilai === 'object')
          .slice(0, MAKS_PRESET_KUSTOM)
      : [];
    _rawKustomTerakhir = raw;
    _cacheKustom = bersih;
    _cacheSemua = null;
    return bersih;
  } catch {
    return [];
  }
}

function tulisKustom(arr) {
  const bersih = arr.slice(0, MAKS_PRESET_KUSTOM);
  const raw = JSON.stringify(bersih);
  try { localStorage.setItem(KUNCI_PRESET_KUSTOM, raw); } catch {}
  _rawKustomTerakhir = raw;
  _cacheKustom = bersih;
  _cacheSemua = null;
}

export function daftarPresetKustom() {
  return bacaKustom();
}

export function semuaPreset() {
  const kustom = bacaKustom();
  if (!_cacheSemua) _cacheSemua = [...PRESET_BAWAAN, ...kustom];
  return _cacheSemua;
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
  /* Bersihkan juga dari daftar favorit bila ada */
  const fav = bacaFavorit();
  if (fav.includes(id)) tulisFavorit(fav.filter(x => x !== id));
  return true;
}

/* F4.9: Ekspor & Impor Preset Kustom (.json) antar perangkat 100% offline */
export function eksporPresetKustomJson() {
  const daftar = bacaKustom();
  return JSON.stringify({
    versi: 1,
    aplikasi: 'Hara Studio Foto',
    dieksporPada: new Date().toISOString(),
    preset: daftar.map(p => ({
      nama: p.nama,
      nilai: p.nilai || {},
      tintGelap: p.tintGelap || undefined,
      tintTerang: p.tintTerang || undefined,
    })),
  }, null, 2);
}

export function imporPresetKustomJson(teksJson) {
  let data;
  try {
    data = typeof teksJson === 'string' ? JSON.parse(teksJson) : teksJson;
  } catch {
    return { ok: false, galat: 'Format JSON tidak valid' };
  }
  const mentah = Array.isArray(data) ? data : (Array.isArray(data?.preset) ? data.preset : null);
  if (!mentah || !mentah.length) {
    return { ok: false, galat: 'Tidak ada preset di dalam berkas' };
  }

  const ada = bacaKustom();
  const namaAda = new Set(ada.map(x => x.nama.toLowerCase()));
  let ditambah = 0;

  for (const item of mentah) {
    if (ada.length >= MAKS_PRESET_KUSTOM) break;
    if (!item || typeof item !== 'object') continue;
    let nama = String(item.nama || '').trim().slice(0, 28);
    if (!nama) continue;
    if (namaAda.has(nama.toLowerCase())) {
      let n = 2;
      while (namaAda.has(`${nama} (${n})`.toLowerCase()) && n < 20) n++;
      nama = `${nama.slice(0, 22)} (${n})`;
    }
    const nilai = {};
    const srcNilai = item.nilai && typeof item.nilai === 'object' ? item.nilai : {};
    for (const k of KUNCI_ATUR) {
      if (srcNilai[k] == null) continue;
      const [min, max] = BATAS_ATUR[k];
      const v = Math.round(jepit(srcNilai[k], min, max));
      if (v !== 0) nilai[k] = v;
    }
    const baru = {
      id: 'kustom-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      nama,
      grup: 'kustom',
      kustom: true,
      nilai,
      dibuat: Date.now(),
    };
    if (Array.isArray(item.tintGelap) && item.tintGelap.length === 4) {
      baru.tintGelap = item.tintGelap.map(Number);
    }
    if (Array.isArray(item.tintTerang) && item.tintTerang.length === 4) {
      baru.tintTerang = item.tintTerang.map(Number);
    }
    ada.unshift(baru);
    namaAda.add(nama.toLowerCase());
    ditambah++;
  }

  if (!ditambah) return { ok: false, galat: 'Tidak ada preset baru yang bisa diimpor' };
  tulisKustom(ada);
  return { ok: true, ditambah, total: ada.length };
}

/* Clipboard lokal untuk Salin & Tempel Resep antar foto dalam 1 sesi. */
let resepTersalin = null;

export function salinResep(resep) {
  const r = normalisasiResep(resep);
  /* Hanya salin penyesuaian warna/cahaya/detail/preset/LUT (bukan crop spesifik foto). */
  const potong = {};
  for (const k of KUNCI_ATUR) potong[k] = r[k];
  potong.presetId = r.presetId;
  potong.presetIntensitas = r.presetIntensitas;
  potong.lutId = r.lutId;
  potong.lutIntensitas = r.lutIntensitas;
  resepTersalin = potong;
  return { ...potong };
}

export function ambilResepTersalin() {
  return resepTersalin ? { ...resepTersalin } : null;
}

export function adaResepTersalin() {
  return !!resepTersalin;
}
