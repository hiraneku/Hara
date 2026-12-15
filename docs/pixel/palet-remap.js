/* Studio Piksel Hara — Palette Remap, Indexed Color Swap & Quantize (Fase 6 · P6.3):
   - Ekstrak palet warna dari cel aktif / seluruh proyek (urut frekuensi)
   - Palette Swap manual (ganti satu atau banyak warna sekaligus lintas frame/layer)
   - Remap instan ke palet target (palet kurasi / palet suasana Siang→Malam, Sepia, Cyberpunk, Es)
     dengan jarak warna perseptual Redmean + opsi dithering Bayer 4×4
   - Kurangi jumlah warna (Posterize / Quantize Median-Cut ke 4 / 8 / 12 / 16 / 24 / 32 warna) */

import { kunciCel, resolveKunciCel } from './mesin.js?v=20261215002824';
import { hexKeU32, u32KeHex } from './warna.js?v=20261215002824';

export const PRESET_SUASANA_PALET = Object.freeze([
  {
    id: 'malam',
    nama: 'Malam Bulan',
    warna: ['#0b1020', '#16203b', '#22355c', '#365585', '#537cb0', '#7ca7d6', '#b0d4f0', '#e3f1ff'],
  },
  {
    id: 'senja',
    nama: 'Senja Hangat',
    warna: ['#1f0e1c', '#451933', '#7a2843', '#b54446', '#dc6e47', '#f3a154', '#fbd27c', '#fff4c7'],
  },
  {
    id: 'cyber',
    nama: 'Cyber Neon',
    warna: ['#0b0717', '#1a1033', '#36195b', '#7b1fa2', '#e91e63', '#00bcd4', '#18ffff', '#f5f5ff'],
  },
  {
    id: 'sepia',
    nama: 'Sepia Klasik',
    warna: ['#1c140d', '#382819', '#594128', '#7d5c3a', '#a37c52', '#c7a277', '#e3c7a1', '#f7ead5'],
  },
  {
    id: 'es',
    nama: 'Kristal Es',
    warna: ['#0d1a26', '#183247', '#26506e', '#3c7799', '#5da3c4', '#8ccce3', '#c2ebf7', '#eefbff'],
  },
]);

const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

function jarakRedmean(r1, g1, b1, r2, g2, b2) {
  const rm = (r1 + r2) * 0.5;
  const dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
  return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
}

/** Kumpulkan buffer target unik (`Uint32Array`) berdasarkan cakupan `'cel' | 'layer' | 'semua'`. */
export function kumpulkanBufferTarget(proyek, cakupan = 'cel') {
  const hasil = [];
  const sudah = new Set();
  const tambah = k => {
    if (!k || sudah.has(k)) return;
    const b = proyek.cels[k];
    if (b instanceof Uint32Array) {
      sudah.add(k);
      hasil.push({ kunci: k, buf: b });
    }
  };

  if (cakupan === 'cel') {
    const l = proyek.layer[proyek.layerAktif];
    const f = proyek.frame[proyek.frameAktif];
    if (l && f) tambah(resolveKunciCel(proyek, l.id, f.id));
    return hasil;
  }

  if (cakupan === 'layer') {
    const l = proyek.layer[proyek.layerAktif];
    if (l) {
      for (const f of proyek.frame) tambah(resolveKunciCel(proyek, l.id, f.id));
    }
    return hasil;
  }

  /* 'semua' */
  for (const l of proyek.layer) {
    for (const f of proyek.frame) tambah(resolveKunciCel(proyek, l.id, f.id));
  }
  return hasil;
}

/**
 * Ekstrak daftar warna unik dari proyek (mengabaikan piksel transparan alpha === 0).
 * Mengembalikan array `{ hex, u32, jumlah }` terurut dari frekuensi tertinggi.
 */
export function ekstrakPaletDariProyek(proyek, { cakupan = 'semua', maks = 64 } = {}) {
  const freq = new Map();
  const targets = kumpulkanBufferTarget(proyek, cakupan);
  for (const { buf } of targets) {
    for (let i = 0; i < buf.length; i++) {
      const c = buf[i];
      if (((c >>> 24) & 255) === 0) continue;
      const rgb = (c & 0x00ffffff) >>> 0;
      freq.set(rgb, (freq.get(rgb) || 0) + 1);
    }
  }
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, maks)
    .map(([rgb, jumlah]) => {
      const u32 = ((0xff << 24) | rgb) >>> 0;
      return { hex: u32KeHex(u32), u32, rgb, jumlah };
    });
}

/**
 * Ganti peta warna manual (Indexed Color Swap):
 * `petaHex` berupa `{ '#rrggbb_lama': '#rrggbb_baru' }`. Alpha asli piksel dipertahankan!
 * Mengembalikan jumlah piksel yang diubah.
 */
export function terapkanPaletteSwap(proyek, petaHex, { cakupan = 'semua' } = {}) {
  const mapRgb = new Map();
  for (const [kLama, kBaru] of Object.entries(petaHex || {})) {
    const uLama = hexKeU32(kLama) & 0x00ffffff;
    const uBaru = hexKeU32(kBaru) & 0x00ffffff;
    if (uLama !== uBaru) mapRgb.set(uLama, uBaru);
  }
  if (!mapRgb.size) return 0;

  let berubah = 0;
  for (const { buf } of kumpulkanBufferTarget(proyek, cakupan)) {
    for (let i = 0; i < buf.length; i++) {
      const c = buf[i];
      const a = (c >>> 24) & 255;
      if (a === 0) continue;
      const rgb = c & 0x00ffffff;
      const baru = mapRgb.get(rgb);
      if (baru !== undefined) {
        buf[i] = ((a << 24) | baru) >>> 0;
        berubah++;
      }
    }
  }
  return berubah;
}

/**
 * Remap seluruh piksel ke daftar warna `paletHex` (palet kurasi / preset suasana / kustom).
 * `mode`: `'terdekat'` (jarak Redmean terdekat) atau `'luminansi'` (petakan gelap→terang palet target,
 * sangat efektif untuk ganti tema Siang→Malam / Sepia / GameBoy!).
 */
export function remapKePalet(proyek, paletHex, {
  cakupan = 'semua',
  mode = 'terdekat',
  dither = false,
} = {}) {
  if (!Array.isArray(paletHex) || paletHex.length === 0) return 0;
  const pal = paletHex.map(h => {
    const u = hexKeU32(h);
    const r = u & 255, g = (u >>> 8) & 255, b = (u >>> 16) & 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return { r, g, b, rgb: u & 0x00ffffff, lum };
  });
  const palLum = mode === 'luminansi' ? [...pal].sort((a, b) => a.lum - b.lum) : pal;

  const w = proyek.lebar;
  const cache = new Map();
  let berubah = 0;

  const cariTerdekat = (r, g, b) => {
    let best = pal[0].rgb;
    let bestD = Infinity;
    for (let i = 0; i < pal.length; i++) {
      const d = jarakRedmean(r, g, b, pal[i].r, pal[i].g, pal[i].b);
      if (d < bestD) { bestD = d; best = pal[i].rgb; }
    }
    return best;
  };

  for (const { buf } of kumpulkanBufferTarget(proyek, cakupan)) {
    for (let i = 0; i < buf.length; i++) {
      const c = buf[i];
      const a = (c >>> 24) & 255;
      if (a === 0) continue;
      let r = c & 255, g = (c >>> 8) & 255, b = (c >>> 16) & 255;

      let bias = 0;
      if (dither) {
        const x = i % w, y = Math.floor(i / w);
        bias = (BAYER4[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 34;
        r = Math.max(0, Math.min(255, Math.round(r + bias)));
        g = Math.max(0, Math.min(255, Math.round(g + bias)));
        b = Math.max(0, Math.min(255, Math.round(b + bias)));
      }

      let rgbBaru;
      if (mode === 'luminansi') {
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        const idx = Math.max(0, Math.min(palLum.length - 1, Math.round(lum * (palLum.length - 1))));
        rgbBaru = palLum[idx].rgb;
      } else {
        const key = (r << 16) | (g << 8) | b;
        rgbBaru = cache.get(key);
        if (rgbBaru === undefined) {
          rgbBaru = cariTerdekat(r, g, b);
          cache.set(key, rgbBaru);
        }
      }

      const baru = ((a << 24) | rgbBaru) >>> 0;
      if (baru !== c) {
        buf[i] = baru;
        berubah++;
      }
    }
  }
  return berubah;
}

/** Median-Cut kuantisasi warna dari daftar piksel RGB `[r,g,b][]` ke `maksWarna` palet HEX. */
function medianCutHex(sampel, maksWarna) {
  if (!sampel.length) return [];
  const k = Math.max(2, Math.min(64, Math.round(maksWarna) || 8));
  const boxes = [sampel];

  while (boxes.length < k) {
    let bestIdx = -1, bestSpan = -1, bestCh = 0;
    for (let i = 0; i < boxes.length; i++) {
      const bx = boxes[i];
      if (bx.length < 2) continue;
      let rMin = 255, rMax = 0, gMin = 255, gMax = 0, bMin = 255, bMax = 0;
      for (let j = 0; j < bx.length; j++) {
        const p = bx[j];
        if (p[0] < rMin) rMin = p[0]; if (p[0] > rMax) rMax = p[0];
        if (p[1] < gMin) gMin = p[1]; if (p[1] > gMax) gMax = p[1];
        if (p[2] < bMin) bMin = p[2]; if (p[2] > bMax) bMax = p[2];
      }
      const sr = rMax - rMin, sg = gMax - gMin, sb = bMax - bMin;
      const span = Math.max(sr, sg, sb);
      if (span > bestSpan) {
        bestSpan = span;
        bestIdx = i;
        bestCh = sr >= sg && sr >= sb ? 0 : (sg >= sb ? 1 : 2);
      }
    }
    if (bestIdx < 0 || bestSpan === 0) break;
    const bx = boxes.splice(bestIdx, 1)[0];
    bx.sort((a, b) => a[bestCh] - b[bestCh]);
    const mid = bx.length >> 1;
    boxes.push(bx.slice(0, mid), bx.slice(mid));
  }

  return boxes.map(bx => {
    let sr = 0, sg = 0, sb = 0;
    for (let i = 0; i < bx.length; i++) { sr += bx[i][0]; sg += bx[i][1]; sb += bx[i][2]; }
    const n = Math.max(1, bx.length);
    const r = Math.round(sr / n), g = Math.round(sg / n), b = Math.round(sb / n);
    return u32KeHex(((0xff << 24) | (b << 16) | (g << 8) | r) >>> 0);
  });
}

/**
 * Kurangi jumlah warna proyek/cel (Quantize / Posterize Median-Cut) ke `jumlahWarna` (4–32),
 * mengembalikan `{ paletHex, berubah }`.
 */
export function kuantisasiWarnaProyek(proyek, jumlahWarna = 8, {
  cakupan = 'semua',
  dither = false,
} = {}) {
  const sampel = [];
  const targets = kumpulkanBufferTarget(proyek, cakupan);
  for (const { buf } of targets) {
    const stride = Math.max(1, Math.floor(buf.length / 4096));
    for (let i = 0; i < buf.length; i += stride) {
      const c = buf[i];
      if (((c >>> 24) & 255) === 0) continue;
      sampel.push([c & 255, (c >>> 8) & 255, (c >>> 16) & 255]);
    }
  }
  if (!sampel.length) return { paletHex: [], berubah: 0 };
  const paletHex = medianCutHex(sampel, jumlahWarna);
  const berubah = remapKePalet(proyek, paletHex, { cakupan, mode: 'terdekat', dither });
  return { paletHex, berubah };
}

/** Pastikan cel tersedia sebelum remap (alias util). */
export { kunciCel };
