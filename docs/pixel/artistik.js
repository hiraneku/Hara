/* Studio Piksel Hara — Mesin Alat Artistik Advanced (Fase 3):
   - P3.1 Simetri Real-Time: Horizontal, Vertikal, 4-Arah, Diagonal, & Radial/Mandala (sumbu bebas digeser)
   - P3.2 Dithering Brush & Gradient Dither (Bayer 2×2 / 4×4 / 8×8, Checker, & Noise)
   - P3.3 Shading Brush (Lighten / Darken + Auto Hue-Shift) & Custom Stamp Brush
   - P3.4 Efek 1-Ketuk: Auto-Outline (4/8-arah, luar/dalam), Drop Shadow, Color Swap,
          Hue/Saturation/Brightness, Invert Warna, & Desaturate */

import { u32KeRgba, rgbaKeU32, rgbKeHsv, hsvKeRgb } from './warna.js?v=20261214150756';

/* ── Matriks Ordered Dithering (Bayer 2×2, 4×4, 8×8) ── */
const BAYER_2 = [
  0, 2,
  3, 1,
];

const BAYER_4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

const BAYER_8 = [
  0, 32, 8, 40, 2, 34, 10, 42,
  48, 16, 56, 24, 50, 18, 58, 26,
  12, 44, 4, 36, 14, 46, 6, 38,
  60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41,
  51, 19, 59, 27, 49, 17, 57, 25,
  15, 47, 7, 39, 13, 45, 5, 37,
  63, 31, 55, 23, 61, 29, 53, 21,
];

export const MODE_SIMETRI = Object.freeze([
  { id: 'off', label: 'Mati' },
  { id: 'h', label: 'Horizontal' },
  { id: 'v', label: 'Vertikal' },
  { id: 'hv', label: '4-Arah' },
  { id: 'diag', label: 'Diagonal' },
  { id: 'radial', label: 'Radial' },
]);

export const POLA_DITHER = Object.freeze([
  { id: 'checker', label: 'Checker' },
  { id: 'bayer2', label: 'Bayer 2×2' },
  { id: 'bayer4', label: 'Bayer 4×4' },
  { id: 'bayer8', label: 'Bayer 8×8' },
  { id: 'noise', label: 'Noise' },
]);

/* ══════════════ P3.1: SIMETRI REAL-TIME ══════════════ */

/**
 * Hitung semua koordinat simetri untuk 1 titik (x, y).
 * `sumbuX` & `sumbuY` berada dalam koordinat piksel (default tengah kanvas `w / 2`, `h / 2`).
 */
export function hitungTitikSimetri(x, y, w, h, {
  mode = 'off',
  sumbuX = w / 2,
  sumbuY = h / 2,
  segmenRadial = 6,
} = {}) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  if (!mode || mode === 'off') return [[rx, ry]];

  const seen = new Set();
  const out = [];
  const tambah = (px, py) => {
    const ix = Math.round(px);
    const iy = Math.round(py);
    const k = `${ix},${iy}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push([ix, iy]);
  };

  /* Pusat refleksi: jika sumbu = w/2 (mis. 16 utk lebar 32), cermin dari x=0 adalah 31 => 2*sumbu - 1 - x */
  const mx = 2 * sumbuX - 1 - rx;
  const my = 2 * sumbuY - 1 - ry;

  tambah(rx, ry);
  if (mode === 'h') {
    tambah(mx, ry);
  } else if (mode === 'v') {
    tambah(rx, my);
  } else if (mode === 'hv') {
    tambah(mx, ry);
    tambah(rx, my);
    tambah(mx, my);
  } else if (mode === 'diag') {
    const dx = rx - (sumbuX - 0.5);
    const dy = ry - (sumbuY - 0.5);
    /* Cermin terhadap diagonal utama (dx <-> dy) & anti-diagonal (-dy, -dx) + 180° */
    tambah(sumbuX - 0.5 + dy, sumbuY - 0.5 + dx);
    tambah(sumbuX - 0.5 - dy, sumbuY - 0.5 - dx);
    tambah(sumbuX - 0.5 - dx, sumbuY - 0.5 - dy);
  } else if (mode === 'radial') {
    const n = Math.max(3, Math.min(12, Math.round(segmenRadial) || 6));
    const cx = sumbuX - 0.5;
    const cy = sumbuY - 0.5;
    const dx = rx - cx;
    const dy = ry - cy;
    for (let k = 1; k < n; k++) {
      const ang = (k * Math.PI * 2) / n;
      const cs = Math.cos(ang);
      const sn = Math.sin(ang);
      tambah(cx + dx * cs - dy * sn, cy + dx * sn + dy * cs);
    }
  }
  return out;
}

/* ══════════════ P3.2: DITHERING BRUSH & GRADIENT DITHER ══════════════ */

function hashNoise(x, y) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Nilai ambang [0..1) pola dither di koordinat piksel (x, y). */
export function nilaiPolaDither(x, y, pola = 'bayer4') {
  const px = ((x | 0) % 8 + 8) % 8;
  const py = ((y | 0) % 8 + 8) % 8;
  if (pola === 'checker') return ((px + py) & 1) ? 0.75 : 0.25;
  if (pola === 'bayer2') return (BAYER_2[(py & 1) * 2 + (px & 1)] + 0.5) / 4;
  if (pola === 'bayer4') return (BAYER_4[(py & 3) * 4 + (px & 3)] + 0.5) / 16;
  if (pola === 'bayer8') return (BAYER_8[py * 8 + px] + 0.5) / 64;
  return hashNoise(x, y);
}

/** Tulis 1 titik kuas Dithering (memilih warnaA bila densitas > ambang pola, selainnya warnaB). */
export function tulisKuasDither(buf, w, h, cx, cy, warnaA, warnaB, {
  ukuran = 2,
  bentuk = 'kotak',
  pola = 'bayer4',
  densitas = 0.5,
  alphaLock = false,
  mask = null,
  wrap = false,
} = {}) {
  const r0 = -Math.floor((ukuran - 1) / 2);
  const r1 = Math.ceil((ukuran - 1) / 2);
  const radSq = (ukuran / 2) * (ukuran / 2);
  const mid = (r0 + r1) / 2;
  const d = Math.max(0, Math.min(1, densitas));
  let berubah = 0;

  for (let dy = r0; dy <= r1; dy++) {
    for (let dx = r0; dx <= r1; dx++) {
      if (bentuk === 'bulat' && ukuran > 2) {
        const ox = dx - mid, oy = dy - mid;
        if (ox * ox + oy * oy > radSq) continue;
      }
      let px = Math.round(cx) + dx;
      let py = Math.round(cy) + dy;
      if (wrap) {
        px = ((px % w) + w) % w;
        py = ((py % h) + h) % h;
      } else if (px < 0 || py < 0 || px >= w || py >= h) {
        continue;
      }
      const idx = py * w + px;
      if (mask && !mask[idx]) continue;
      const pakaiA = d > nilaiPolaDither(px, py, pola);
      const warna = (pakaiA ? warnaA : warnaB) >>> 0;
      if (alphaLock) {
        const da = (buf[idx] >>> 24) & 255;
        if (da === 0) continue;
        const baru = ((da << 24) | (warna & 0x00ffffff)) >>> 0;
        if (buf[idx] !== baru) { buf[idx] = baru; berubah++; }
      } else if (buf[idx] !== warna) {
        buf[idx] = warna;
        berubah++;
      }
    }
  }
  return berubah;
}

/** Gambar Gradient Dither linear dari (x0, y0) ke (x1, y1) memakai hanya 2 warna (tanpa blur/warna baru). */
export function gambarGradienDither(buf, w, h, x0, y0, x1, y1, warnaA, warnaB, {
  pola = 'bayer4',
  alphaLock = false,
  mask = null,
} = {}) {
  const vx = x1 - x0;
  const vy = y1 - y0;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 0.001) return 0;
  let berubah = 0;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      if (mask && !mask[idx]) continue;
      const t = Math.max(0, Math.min(1, ((x - x0) * vx + (y - y0) * vy) / lenSq));
      /* t=0 => 100% warnaA, t=1 => 100% warnaB */
      const pakaiA = (1 - t) > nilaiPolaDither(x, y, pola);
      const col = (pakaiA ? warnaA : warnaB) >>> 0;
      if (alphaLock) {
        const da = (buf[idx] >>> 24) & 255;
        if (da === 0) continue;
        const baru = ((da << 24) | (col & 0x00ffffff)) >>> 0;
        if (buf[idx] !== baru) { buf[idx] = baru; berubah++; }
      } else if (buf[idx] !== col) {
        buf[idx] = col;
        berubah++;
      }
    }
  }
  return berubah;
}

/* ══════════════ P3.3: SHADING BRUSH (HUE-SHIFT) & CUSTOM STAMP BRUSH ══════════════ */

/** Geser 1 warna menjadi lebih terang (sorotan hangat) atau lebih gelap (bayangan dingin). */
export function geserShadingWarna(u32, { mode = 'darken', kekuatan = 0.14, hueShift = true } = {}) {
  const { r, g, b, a } = u32KeRgba(u32);
  if (a === 0) return 0;
  let { h, s, v } = rgbKeHsv(r, g, b);
  const k = Math.max(0.03, Math.min(0.45, kekuatan));

  if (mode === 'lighten') {
    v = Math.min(1, v + k);
    s = Math.max(0, s - k * 0.35);
    if (hueShift) {
      /* Geser perlahan ke arah kuning (60°) untuk sorotan alami */
      const delta = ((60 - h + 540) % 360) - 180;
      h = (h + Math.sign(delta) * Math.min(Math.abs(delta), 14 * (k / 0.14)) + 360) % 360;
    }
  } else {
    v = Math.max(0.04, v - k);
    s = Math.min(1, s + k * 0.3);
    if (hueShift) {
      /* Geser perlahan ke arah biru/ungu dingin (245°) untuk bayangan artistik */
      const delta = ((245 - h + 540) % 360) - 180;
      h = (h + Math.sign(delta) * Math.min(Math.abs(delta), 16 * (k / 0.14)) + 360) % 360;
    }
  }
  const rgb = hsvKeRgb(h, s, v);
  return rgbaKeU32(rgb.r, rgb.g, rgb.b, a);
}

/**
 * Tulis kuas Shading (Lighten / Darken + Hue-Shift) pada piksel non-transparan.
 * `sudahDisentuh` (Set opsional per goresan) mencegah piksel digelapkan berkali-kali dalam 1 drag!
 */
export function tulisKuasShading(buf, w, h, cx, cy, {
  ukuran = 2,
  bentuk = 'kotak',
  mode = 'darken',
  kekuatan = 0.14,
  hueShift = true,
  mask = null,
  wrap = false,
  sudahDisentuh = null,
} = {}) {
  const r0 = -Math.floor((ukuran - 1) / 2);
  const r1 = Math.ceil((ukuran - 1) / 2);
  const radSq = (ukuran / 2) * (ukuran / 2);
  const mid = (r0 + r1) / 2;
  let berubah = 0;

  for (let dy = r0; dy <= r1; dy++) {
    for (let dx = r0; dx <= r1; dx++) {
      if (bentuk === 'bulat' && ukuran > 2) {
        const ox = dx - mid, oy = dy - mid;
        if (ox * ox + oy * oy > radSq) continue;
      }
      let px = Math.round(cx) + dx;
      let py = Math.round(cy) + dy;
      if (wrap) {
        px = ((px % w) + w) % w;
        py = ((py % h) + h) % h;
      } else if (px < 0 || py < 0 || px >= w || py >= h) {
        continue;
      }
      const idx = py * w + px;
      if (mask && !mask[idx]) continue;
      if (sudahDisentuh && sudahDisentuh.has(idx)) continue;
      const cur = buf[idx];
      if ((cur >>> 24) === 0) continue; // Shading hanya menyentuh piksel berisi!
      const baru = geserShadingWarna(cur, { mode, kekuatan, hueShift });
      if (sudahDisentuh) sudahDisentuh.add(idx);
      if (baru !== cur) {
        buf[idx] = baru;
        berubah++;
      }
    }
  }
  return berubah;
}

/** Cap Custom Stamp Brush (fragmen `{ w, h, data }`) berpusat pada (cx, cy). */
export function tulisStamp(buf, w, h, cx, cy, stamp, {
  alphaLock = false,
  mask = null,
  wrap = false,
} = {}) {
  if (!stamp || !stamp.data || stamp.w < 1 || stamp.h < 1) return 0;
  const ox = Math.round(cx) - Math.floor(stamp.w / 2);
  const oy = Math.round(cy) - Math.floor(stamp.h / 2);
  let berubah = 0;

  for (let sy = 0; sy < stamp.h; sy++) {
    for (let sx = 0; sx < stamp.w; sx++) {
      const col = stamp.data[sy * stamp.w + sx];
      if ((col >>> 24) === 0) continue;
      let px = ox + sx;
      let py = oy + sy;
      if (wrap) {
        px = ((px % w) + w) % w;
        py = ((py % h) + h) % h;
      } else if (px < 0 || py < 0 || px >= w || py >= h) {
        continue;
      }
      const idx = py * w + px;
      if (mask && !mask[idx]) continue;
      if (alphaLock) {
        const da = (buf[idx] >>> 24) & 255;
        if (da === 0) continue;
        const baru = ((da << 24) | (col & 0x00ffffff)) >>> 0;
        if (buf[idx] !== baru) { buf[idx] = baru; berubah++; }
      } else if (buf[idx] !== col) {
        buf[idx] = col;
        berubah++;
      }
    }
  }
  return berubah;
}

/* ══════════════ P3.4: EFEK 1-KETUK PRO ══════════════ */

/**
 * Auto-Outline 1-Ketuk:
 * - `arah`: 4 (ortogonal bersih) atau 8 (termasuk sudut diagonal)
 * - `posisi`: 'luar' (outline klasik di sekeliling siluet) atau 'dalam' (ubah tepi siluet jadi warna garis)
 */
export function efekAutoOutline(buf, w, h, warnaGaris, { arah = 4, posisi = 'luar', mask = null } = {}) {
  const src = buf.slice();
  const col = warnaGaris >>> 0;
  const tetangga = arah === 8
    ? [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]
    : [[-1, 0], [1, 0], [0, -1], [0, 1]];
  let berubah = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (mask && !mask[idx]) continue;
      const terisi = (src[idx] >>> 24) > 0;

      if (posisi === 'luar') {
        if (terisi) continue;
        let sentuh = false;
        for (const [dx, dy] of tetangga) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && (src[ny * w + nx] >>> 24) > 0) {
            sentuh = true;
            break;
          }
        }
        if (sentuh && buf[idx] !== col) { buf[idx] = col; berubah++; }
      } else {
        if (!terisi) continue;
        let tepi = false;
        for (const [dx, dy] of tetangga) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || (src[ny * w + nx] >>> 24) === 0) {
            tepi = true;
            break;
          }
        }
        if (tepi && buf[idx] !== col) { buf[idx] = col; berubah++; }
      }
    }
  }
  return berubah;
}

/** Drop Shadow 1-Ketuk di belakang siluet non-transparan. */
export function efekDropShadow(buf, w, h, {
  dx = 2,
  dy = 2,
  warna = 0xff181414,
  opacity = 0.65,
  mask = null,
} = {}) {
  const src = buf.slice();
  const { r, g, b } = u32KeRgba(warna);
  const shA = Math.round(Math.max(0.05, Math.min(1, opacity)) * 255);
  const shCol = rgbaKeU32(r, g, b, shA);
  let berubah = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if ((src[y * w + x] >>> 24) === 0) continue;
      const tx = x + Math.round(dx);
      const ty = y + Math.round(dy);
      if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
      const tidx = ty * w + tx;
      if (mask && !mask[tidx]) continue;
      /* Hanya gambar bayangan pada area yang sebelumnya kosong (di belakang sprite asli) */
      if ((src[tidx] >>> 24) > 0) continue;
      if (buf[tidx] !== shCol) {
        buf[tidx] = shCol;
        berubah++;
      }
    }
  }
  return berubah;
}

/** Tukar dua warna (A <-> B) sekaligus pada cel atau area seleksi. */
export function efekColorSwap(buf, warnaA, warnaB, { mask = null } = {}) {
  const a = warnaA >>> 0;
  const b = warnaB >>> 0;
  if (a === b) return 0;
  let berubah = 0;
  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    if (buf[i] === a) { buf[i] = b; berubah++; }
    else if (buf[i] === b) { buf[i] = a; berubah++; }
  }
  return berubah;
}

/** Sesuaikan Hue (-180..+180), Saturation (-100..+100), & Brightness (-100..+100). */
export function efekHSB(buf, { hue = 0, sat = 0, bright = 0, mask = null } = {}) {
  let berubah = 0;
  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    const cur = buf[i];
    const a = (cur >>> 24) & 255;
    if (a === 0) continue;
    const { r, g, b } = u32KeRgba(cur);
    let { h, s, v } = rgbKeHsv(r, g, b);
    h = (h + hue + 3600) % 360;
    s = Math.max(0, Math.min(1, s + sat / 100));
    v = Math.max(0, Math.min(1, v + bright / 100));
    const rgb = hsvKeRgb(h, s, v);
    const baru = rgbaKeU32(rgb.r, rgb.g, rgb.b, a);
    if (baru !== cur) { buf[i] = baru; berubah++; }
  }
  return berubah;
}

/** Invert warna RGB (menjaga transparansi alpha utuh). */
export function efekInvert(buf, { mask = null } = {}) {
  let berubah = 0;
  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    const cur = buf[i];
    const a = (cur >>> 24) & 255;
    if (a === 0) continue;
    const { r, g, b } = u32KeRgba(cur);
    const baru = rgbaKeU32(255 - r, 255 - g, 255 - b, a);
    if (baru !== cur) { buf[i] = baru; berubah++; }
  }
  return berubah;
}

/** Desaturate (skala abu-abu Rec.709, menjaga alpha utuh). */
export function efekDesaturate(buf, { mask = null } = {}) {
  let berubah = 0;
  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    const cur = buf[i];
    const a = (cur >>> 24) & 255;
    if (a === 0) continue;
    const { r, g, b } = u32KeRgba(cur);
    const lum = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
    const baru = rgbaKeU32(lum, lum, lum, a);
    if (baru !== cur) { buf[i] = baru; berubah++; }
  }
  return berubah;
}
