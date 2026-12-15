/* Studio Piksel Hara — Mesin Fase 7: Finishing Touches, Color Mastering & Clean-Up Suite
   - Zero-dependency algorithm leaf module (100% offline, pure Uint32Array ABGR, ramah WebView HP).
   - Semua fungsi menghormati `mask` seleksi (bila aktif) dan opsi `kunciPalet` (Palette-Lock via Redmean).
   - P7.1 Finishing Touches: Smart Auto-AA, Sel-Out (Selective Outlining), Rim Light,
     Double-Outline, Colored Inline, Bevel/Emboss 3D Retro, & Inner Glow/Shadow.
   - P7.2 Color Mastering & Post-FX: Histogram, Levels, Curves (Spline + 6 Preset),
     Color Balance, Gradient Map (+ Bayer Dither), Posterize, Threshold 1-Bit,
     Chromatic Aberration (RGB Split), Pixel Bloom/Glow, Vignette (+ Dither), & Sharpen.
   - P7.3 Clean-Up Suite: Deteksi Jaggies, Doubles, Orphan Pixels, Banding, Pillow-Shading,
     serta Perbaikan Otomatis Doubles & Orphans + Inspeksi Non-Destruktif Grayscale/Siluet. */

import { rgbaKeU32, u32KeRgba, hexKeU32, rgbKeHsv, hsvKeRgb } from './warna.js?v=20261215154837';

const BAYER4 = [
   0,  8,  2, 10,
  12,  4, 14,  6,
   3, 11,  1,  9,
  15,  7, 13,  5,
];

const clamp255 = v => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

function bayer4Threshold(x, y) {
  return (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
}

export function luminansiRec709(r, g, b) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Jarak perseptual Redmean antar dua warna RGB (cepat & akurat untuk pixel art). */
export function jarakRedmean(r1, g1, b1, r2, g2, b2) {
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
}

/** Kembalikan warna terdekat di `paletU32` (mempertahankan alpha asli `a`). */
export function terdekatDiPalet(r, g, b, a, paletU32) {
  if (!paletU32 || !paletU32.length || a === 0) return rgbaKeU32(r, g, b, a);
  let best = paletU32[0];
  let bestD = Infinity;
  for (let i = 0; i < paletU32.length; i++) {
    const u = paletU32[i] >>> 0;
    const pa = (u >>> 24) & 255;
    if (pa === 0) continue;
    const pr = u & 255;
    const pg = (u >>> 8) & 255;
    const pb = (u >>> 16) & 255;
    const d = jarakRedmean(r, g, b, pr, pg, pb);
    if (d < bestD) {
      bestD = d;
      best = rgbaKeU32(pr, pg, pb, a);
      if (d === 0) break;
    }
  }
  return best;
}

/** Kunci seluruh piksel terlihat pada `buf` ke palet warna `paletU32` (Palette-Lock). */
export function kunciBufferKePalet(buf, paletU32, { mask = null } = {}) {
  if (!buf || !paletU32 || !paletU32.length) return 0;
  let berubah = 0;
  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    const u = buf[i] >>> 0;
    const a = (u >>> 24) & 255;
    if (a === 0) continue;
    const nv = terdekatDiPalet(u & 255, (u >>> 8) & 255, (u >>> 16) & 255, a, paletU32);
    if (nv !== u) { buf[i] = nv; berubah++; }
  }
  return berubah;
}

function tulisDenganKunci(u, paletU32, kunciPalet) {
  if (!kunciPalet || !paletU32 || !paletU32.length) return u >>> 0;
  const a = (u >>> 24) & 255;
  if (a === 0) return 0;
  return terdekatDiPalet(u & 255, (u >>> 8) & 255, (u >>> 16) & 255, a, paletU32);
}

function mixU32(a, b, t) {
  const k = clamp01(t);
  const ra = u32KeRgba(a);
  const rb = u32KeRgba(b);
  return rgbaKeU32(
    clamp255(ra.r + (rb.r - ra.r) * k),
    clamp255(ra.g + (rb.g - ra.g) * k),
    clamp255(ra.b + (rb.b - ra.b) * k),
    clamp255(ra.a + (rb.a - ra.a) * k),
  );
}

function vektorCahaya(sudutDerajat = 225) {
  const rad = ((Number(sudutDerajat) || 0) * Math.PI) / 180;
  return { lx: Math.cos(rad), ly: Math.sin(rad) };
}

function geserNada(u, faktor = 0, geserHue = true) {
  const { r, g, b, a } = u32KeRgba(u);
  if (a === 0) return 0;
  const hsv = rgbKeHsv(r, g, b);
  let { h, s, v } = hsv;
  if (faktor > 0) {
    v = clamp01(v + faktor);
    if (geserHue && s > 0.04) {
      const diff = ((55 - h + 540) % 360) - 180;
      h = (h + diff * Math.min(0.42, faktor * 0.6) + 360) % 360;
      s = Math.max(0.02, s * (1 - faktor * 0.25));
    }
  } else if (faktor < 0) {
    const d = -faktor;
    v = Math.max(0.04, v * (1 - Math.min(0.85, d * 1.15)));
    if (geserHue && s > 0.04) {
      const diff = ((255 - h + 540) % 360) - 180;
      h = (h + diff * Math.min(0.46, d * 0.65) + 360) % 360;
      s = Math.min(1, s + (1 - s) * Math.min(0.28, d * 0.35));
    }
  }
  const rgb = hsvKeRgb(h, s, v);
  return rgbaKeU32(rgb.r, rgb.g, rgb.b, a);
}

function petaJarakKeTepi(src, w, h, maksRadius = 8) {
  const dist = new Uint8Array(w * h);
  dist.fill(255);
  const qx = new Int16Array(w * h);
  const qy = new Int16Array(w * h);
  let head = 0, tail = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (((src[i] >>> 24) & 255) === 0) continue;
      const tepi = (x === 0 || y === 0 || x === w - 1 || y === h - 1)
        || ((src[i - 1] >>> 24) & 255) === 0
        || ((src[i + 1] >>> 24) & 255) === 0
        || ((src[i - w] >>> 24) & 255) === 0
        || ((src[i + w] >>> 24) & 255) === 0;
      if (tepi) {
        dist[i] = 0;
        qx[tail] = x;
        qy[tail] = y;
        tail++;
      }
    }
  }
  while (head < tail) {
    const x = qx[head];
    const y = qy[head];
    head++;
    const dNext = dist[y * w + x] + 1;
    if (dNext > maksRadius) continue;
    const tetangga = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
    for (let k = 0; k < 4; k++) {
      const nx = tetangga[k][0], ny = tetangga[k][1];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (((src[ni] >>> 24) & 255) === 0 || dist[ni] <= dNext) continue;
      dist[ni] = dNext;
      qx[tail] = nx;
      qy[tail] = ny;
      tail++;
    }
  }
  return dist;
}

/* ══════════════════ P7.1 — FINISHING TOUCHES KHAS PIXEL ART ══════════════════ */

/**
 * Smart Auto-Anti-Aliasing: menghaluskan sudut tangga (*staircase* / L-junction)
 * secara selektif dengan mempertahankan ketajaman siluet luar.
 */
export function efekAutoAA(buf, w, h, {
  intensitas = 'sedang', // 'halus' (0.26) | 'sedang' (0.40) | 'tajam' (0.55)
  jagaSiluet = true,
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf || w < 3 || h < 3) return 0;
  const src = buf.slice();
  const berat = intensitas === 'halus' ? 0.26 : intensitas === 'tajam' ? 0.55 : 0.40;
  let berubah = 0;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (mask && !mask[i]) continue;
      const c = src[i] >>> 0;
      const ca = (c >>> 24) & 255;
      if (ca === 0 && jagaSiluet) continue;

      const u = src[i - w] >>> 0;
      const d = src[i + w] >>> 0;
      const l = src[i - 1] >>> 0;
      const r = src[i + 1] >>> 0;
      const ua = (u >>> 24) & 255, da = (d >>> 24) & 255;
      const la = (l >>> 24) & 255, ra = (r >>> 24) & 255;

      /* Deteksi sudut L pada tangga (staircase): hindari membulatkan sudut kotak solid 90°
         (kotak solid punya diagOpp === c), namun tetap haluskan tip tangga diagonal. */
      const sudut = [
        [u, l, ua, la, d, r, src[i + w + 1] >>> 0],
        [u, r, ua, ra, d, l, src[i + w - 1] >>> 0],
        [d, l, da, la, u, r, src[i - w + 1] >>> 0],
        [d, r, da, ra, u, l, src[i - w - 1] >>> 0],
      ];
      let targetWarna = 0;
      let ketemu = false;
      for (let s = 0; s < 4; s++) {
        const [p1, p2, a1, a2, op1, op2, diagOpp] = sudut[s];
        if (a1 === 0 || a2 === 0) continue;
        if (p1 === p2 && p1 !== c && op1 !== p1 && op2 !== p1 && diagOpp !== c) {
          const cObj = u32KeRgba(c);
          const pObj = u32KeRgba(p1);
          const kontras = ca === 0 ? 1e6 : jarakRedmean(cObj.r, cObj.g, cObj.b, pObj.r, pObj.g, pObj.b);
          if (kontras > 2600) {
            targetWarna = p1;
            ketemu = true;
            break;
          }
        }
      }
      if (!ketemu) continue;

      let baru;
      if (ca === 0) {
        /* Anti-alias luar (hanya jika jagaSiluet = false): semi-alpha transisi */
        const pr = u32KeRgba(targetWarna);
        baru = rgbaKeU32(pr.r, pr.g, pr.b, clamp255(255 * berat));
      } else {
        baru = mixU32(c, targetWarna, berat);
      }
      baru = tulisDenganKunci(baru, paletU32, kunciPalet);
      if (baru !== c) { buf[i] = baru; berubah++; }
    }
  }
  return berubah;
}

/**
 * Sel-Out (Selective Outlining): mewarnai piksel outline mengikuti warna tetangga dalam
 * yang terpengaruh sudut cahaya (sisi terang lebih hangat/cerah, sisi gelap lebih dingin/pekat).
 */
export function efekSelOut(buf, w, h, {
  sudutDerajat = 225, // kiri-atas default
  kekuatan = 0.62,
  geserHue = true,
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf || w < 2 || h < 2) return 0;
  const src = buf.slice();
  const { lx, ly } = vektorCahaya(sudutDerajat);
  const k = clamp01(kekuatan);
  let berubah = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mask && !mask[i]) continue;
      const c = src[i] >>> 0;
      const ca = (c >>> 24) & 255;
      if (ca === 0) continue;

      let tepiLuar = false;
      let sumR = 0, sumG = 0, sumB = 0, cnt = 0;
      let nx = 0, ny = 0;
      const cObj = u32KeRgba(c);
      const lumC = luminansiRec709(cObj.r, cObj.g, cObj.b);

      const tet = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let t = 0; t < 4; t++) {
        const tx = x + tet[t][0], ty = y + tet[t][1];
        if (tx < 0 || ty < 0 || tx >= w || ty >= h) {
          tepiLuar = true;
          nx += tet[t][0]; ny += tet[t][1];
          continue;
        }
        const nb = src[ty * w + tx] >>> 0;
        if (((nb >>> 24) & 255) === 0) {
          tepiLuar = true;
          nx += tet[t][0]; ny += tet[t][1];
        } else {
          const nObj = u32KeRgba(nb);
          const lumN = luminansiRec709(nObj.r, nObj.g, nObj.b);
          if (lumN > lumC + 10) {
            sumR += nObj.r; sumG += nObj.g; sumB += nObj.b; cnt++;
          }
        }
      }
      if (!tepiLuar || cnt === 0) continue;

      const avg = rgbaKeU32(clamp255(sumR / cnt), clamp255(sumG / cnt), clamp255(sumB / cnt), ca);
      const len = Math.hypot(nx, ny) || 1;
      const dot = (nx / len) * lx + (ny / len) * ly; // +1 menghadap cahaya, -1 membelakangi cahaya
      const warnaDalam = geserNada(avg, dot > 0.2 ? -0.18 + dot * 0.26 : -0.44 + dot * 0.14, geserHue);
      const baru = tulisDenganKunci(mixU32(c, warnaDalam, k), paletU32, kunciPalet);
      if (baru !== c) { buf[i] = baru; berubah++; }
    }
  }
  return berubah;
}

/**
 * Auto-Highlight / Rim Light 1px: menambahkan garis kilau tipis pada tepi siluet
 * yang menghadap arah datang cahaya.
 */
export function efekRimLight(buf, w, h, warnaCahaya, {
  sudutDerajat = 225,
  kekuatan = 0.72,
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf || w < 2 || h < 2) return 0;
  const src = buf.slice();
  const rimCol = (warnaCahaya ?? hexKeU32('#fff5cc')) >>> 0;
  const { lx, ly } = vektorCahaya(sudutDerajat);
  const k = clamp01(kekuatan);
  let berubah = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mask && !mask[i]) continue;
      const c = src[i] >>> 0;
      if (((c >>> 24) & 255) === 0) continue;

      let nx = 0, ny = 0, tepi = false;
      const tet = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let t = 0; t < 4; t++) {
        const tx = x + tet[t][0], ty = y + tet[t][1];
        if (tx < 0 || ty < 0 || tx >= w || ty >= h || ((src[ty * w + tx] >>> 24) & 255) === 0) {
          tepi = true;
          nx += tet[t][0];
          ny += tet[t][1];
        }
      }
      if (!tepi) continue;
      const len = Math.hypot(nx, ny) || 1;
      const dot = (nx / len) * lx + (ny / len) * ly;
      if (dot < 0.35) continue;

      const lokal = k * Math.min(1, (dot - 0.15) / 0.85);
      const baru = tulisDenganKunci(mixU32(c, rimCol, lokal), paletU32, kunciPalet);
      if (baru !== c) { buf[i] = baru; berubah++; }
    }
  }
  return berubah;
}

/**
 * Double-Outline (gaya stiker / badge UI): lapisan outline dalam 1px + lapisan luar 1px.
 */
export function efekDoubleOutline(buf, w, h, warnaDalam, warnaLuar, {
  arah = 4,
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf || w < 2 || h < 2) return 0;
  const dirs = arah === 8
    ? [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]
    : [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const w1 = tulisDenganKunci((warnaDalam ?? hexKeU32('#1a1c2c')) >>> 0, paletU32, kunciPalet);
  const w2 = tulisDenganKunci((warnaLuar ?? hexKeU32('#f4f4f4')) >>> 0, paletU32, kunciPalet);

  const layer1 = buf.slice();
  let berubah = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mask && !mask[i]) continue;
      if (((buf[i] >>> 24) & 255) > 0) continue;
      for (let d = 0; d < dirs.length; d++) {
        const nx = x + dirs[d][0], ny = y + dirs[d][1];
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && ((buf[ny * w + nx] >>> 24) & 255) > 0) {
          layer1[i] = w1;
          berubah++;
          break;
        }
      }
    }
  }
  const hasil = layer1.slice();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mask && !mask[i]) continue;
      if (((layer1[i] >>> 24) & 255) > 0) continue;
      for (let d = 0; d < dirs.length; d++) {
        const nx = x + dirs[d][0], ny = y + dirs[d][1];
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && ((layer1[ny * w + nx] >>> 24) & 255) > 0) {
          hasil[i] = w2;
          berubah++;
          break;
        }
      }
    }
  }
  buf.set(hasil);
  return berubah;
}

/**
 * Colored Inner-Line (Inline): garis highlight tipis 1px tepat di sisi dalam tepi siluet.
 */
export function efekInlineHighlight(buf, w, h, warnaGaris, {
  kekuatan = 0.55,
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf || w < 3 || h < 3) return 0;
  const src = buf.slice();
  const col = (warnaGaris ?? hexKeU32('#ffffff')) >>> 0;
  const k = clamp01(kekuatan);
  const dist = petaJarakKeTepi(src, w, h, 2);
  let berubah = 0;

  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    if (dist[i] !== 1) continue;
    const baru = tulisDenganKunci(mixU32(src[i], col, k), paletU32, kunciPalet);
    if (baru !== src[i]) { buf[i] = baru; berubah++; }
  }
  return berubah;
}

/**
 * Bevel / Emboss 3D Retro: menonjolkan tepi siluet berdasarkan arah datang cahaya.
 */
export function efekBevelEmboss(buf, w, h, {
  sudutDerajat = 225,
  kekuatan = 0.42,
  ketebalan = 1,
  terbenam = false,
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf || w < 2 || h < 2) return 0;
  const src = buf.slice();
  const radMaks = Math.max(1, Math.min(4, Math.round(ketebalan)));
  const dist = petaJarakKeTepi(src, w, h, radMaks);
  const { lx, ly } = vektorCahaya(sudutDerajat);
  const k = clamp01(kekuatan);
  const arah = terbenam ? -1 : 1;
  let berubah = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mask && !mask[i]) continue;
      if (((src[i] >>> 24) & 255) === 0 || dist[i] >= radMaks) continue;

      /* Gradien jarak ke luar (normal permukaan tepi) */
      const dl = x > 0 && ((src[i - 1] >>> 24) & 255) > 0 ? dist[i - 1] : -1;
      const dr = x < w - 1 && ((src[i + 1] >>> 24) & 255) > 0 ? dist[i + 1] : -1;
      const du = y > 0 && ((src[i - w] >>> 24) & 255) > 0 ? dist[i - w] : -1;
      const dd = y < h - 1 && ((src[i + w] >>> 24) & 255) > 0 ? dist[i + w] : -1;
      const gx = dl - dr;
      const gy = du - dd;
      const len = Math.hypot(gx, gy) || 1;
      const dot = ((gx / len) * lx + (gy / len) * ly) * arah;
      const bobot = (radMaks - dist[i]) / radMaks;
      const delta = dot * k * bobot;
      if (Math.abs(delta) < 0.03) continue;

      const baru = tulisDenganKunci(geserNada(src[i], delta, true), paletU32, kunciPalet);
      if (baru !== src[i]) { buf[i] = baru; berubah++; }
    }
  }
  return berubah;
}

/**
 * Inner Glow / Inner Shadow berbasis peta jarak dari tepi siluet.
 */
export function efekInnerGlowShadow(buf, w, h, warna, {
  mode = 'glow', // 'glow' | 'shadow'
  radius = 2,
  kekuatan = 0.55,
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf || w < 2 || h < 2) return 0;
  const src = buf.slice();
  const rMaks = Math.max(1, Math.min(6, Math.round(radius)));
  const dist = petaJarakKeTepi(src, w, h, rMaks);
  const col = (warna ?? hexKeU32(mode === 'shadow' ? '#120f1e' : '#7ee8fa')) >>> 0;
  const k = clamp01(kekuatan);
  let berubah = 0;

  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    if (((src[i] >>> 24) & 255) === 0 || dist[i] >= rMaks) continue;
    const falloff = (rMaks - dist[i]) / rMaks;
    const baru = tulisDenganKunci(mixU32(src[i], col, k * falloff), paletU32, kunciPalet);
    if (baru !== src[i]) { buf[i] = baru; berubah++; }
  }
  return berubah;
}

/* ══════════════════ P7.3 — CLEAN-UP SUITE (DETEKSI & AUTO-FIX) ══════════════════ */

/**
 * Memindai buffer untuk cacat klasik pixel art:
 * - doubles: piksel sudut L tak sengaja di lineart 1px
 * - orphans: piksel nyasar 1×1 tanpa tetangga 4-arah
 * - jaggies: segmen tangga yang panjangnya tidak konsisten
 * - banding: dua strip paralel tepi yang sejajar kaku
 * - pillowShading: indikasi terang radial di tengah tanpa arah cahaya
 */
export function deteksiCleanUp(buf, w, h, { mask = null } = {}) {
  const jaggies = [];
  const doubles = [];
  const orphans = [];
  const banding = [];
  if (!buf || w < 2 || h < 2) {
    return { jaggies, doubles, orphans, banding, pillowShading: { terdeteksi: false, skor: 0 } };
  }

  const ada = (x, y) => x >= 0 && y >= 0 && x < w && y < h && ((buf[y * w + x] >>> 24) & 255) > 0;
  const sama = (x, y, col) => x >= 0 && y >= 0 && x < w && y < h && (buf[y * w + x] >>> 0) === (col >>> 0);

  /* 1. Orphans (0 tetangga 4-arah dengan warna terlihat) & Doubles (L-corner 1 warna tipis) */
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mask && !mask[i]) continue;
      const c = buf[i] >>> 0;
      if (((c >>> 24) & 255) === 0) continue;

      const u = ada(x, y - 1), d = ada(x, y + 1), l = ada(x - 1, y), r = ada(x + 1, y);
      const adaDiag = ada(x - 1, y - 1) || ada(x + 1, y - 1) || ada(x - 1, y + 1) || ada(x + 1, y + 1);
      if (!u && !d && !l && !r && !adaDiag) {
        orphans.push({ x, y });
        continue;
      }

      /* Deteksi L-corner ganda: sama dengan 2 tetangga ortogonal tegak lurus, diagonal dalam kosong/beda,
         dan diagonal luar berseberangan juga warna sama (menghindari blok penuh 2×2) */
      const su = sama(x, y - 1, c), sd = sama(x, y + 1, c), sl = sama(x - 1, y, c), sr = sama(x + 1, y, c);
      const cntSama = (su ? 1 : 0) + (sd ? 1 : 0) + (sl ? 1 : 0) + (sr ? 1 : 0);
      if (cntSama === 2) {
        const l1 = su && sl && !sama(x - 1, y - 1, c) && !sama(x + 1, y + 1, c);
        const l2 = su && sr && !sama(x + 1, y - 1, c) && !sama(x - 1, y + 1, c);
        const l3 = sd && sl && !sama(x - 1, y + 1, c) && !sama(x + 1, y - 1, c);
        const l4 = sd && sr && !sama(x + 1, y + 1, c) && !sama(x - 1, y - 1, c);
        if (l1 || l2 || l3 || l4) doubles.push({ x, y });
      }
    }
  }

  /* 2. Jaggies sederhana pada garis tepi luar/kontras: perubahan panjang run 1 -> >=3 -> 1 */
  const jagSet = new Set();
  for (let y = 1; y < h - 1; y++) {
    let x = 1;
    while (x < w - 1) {
      const c = buf[y * w + x] >>> 0;
      if (((c >>> 24) & 255) === 0 || sama(x, y - 1, c) || sama(x, y + 1, c)) { x++; continue; }
      let len = 1;
      while (x + len < w - 1 && sama(x + len, y, c) && !sama(x + len, y - 1, c) && !sama(x + len, y + 1, c)) len++;
      if (len >= 1) {
        const kiriAtas = sama(x - 1, y - 1, c), kiriBawah = sama(x - 1, y + 1, c);
        const kananAtas = sama(x + len, y - 1, c), kananBawah = sama(x + len, y + 1, c);
        if (len === 1 && ((kiriAtas && kananBawah) || (kiriBawah && kananAtas))) {
          /* Cek apakah di kedua sisi terdapat run panjang (>2) -> potensi jaggy */
          const runKiri = sama(x - 2, y - 1, c) || sama(x - 2, y + 1, c);
          const runKanan = sama(x + len + 1, y - 1, c) || sama(x + len + 1, y + 1, c);
          if (runKiri !== runKanan) {
            const k = `${x},${y}`;
            if (!jagSet.has(k) && (!mask || mask[y * w + x])) { jagSet.add(k); jaggies.push({ x, y }); }
          }
        }
      }
      x += len;
    }
  }

  /* 3. Banding: dua kolom/baris warna berbeda bertemu tegak dengan tepi identik >= 4 piksel berurutan */
  const bandSet = new Set();
  for (let y = 1; y < h - 1; y++) {
    let run = 0;
    for (let x = 0; x < w; x++) {
      const a = buf[y * w + x] >>> 0;
      const b = buf[(y + 1) * w + x] >>> 0;
      const c = buf[(y - 1) * w + x] >>> 0;
      if (((a >>> 24) & 255) > 0 && ((b >>> 24) & 255) > 0 && ((c >>> 24) & 255) > 0 && a !== b && a !== c && b !== c) {
        const kiriA = x > 0 ? buf[y * w + x - 1] >>> 0 : 0;
        const kiriB = x > 0 ? buf[(y + 1) * w + x - 1] >>> 0 : 0;
        if (kiriA === a && kiriB === b) run++;
        else run = 1;
        if (run >= 4) {
          for (let dx = 0; dx < run; dx++) {
            const bx = x - dx;
            const k = `${bx},${y}`;
            if (!bandSet.has(k) && (!mask || mask[y * w + bx])) { bandSet.add(k); banding.push({ x: bx, y }); }
          }
        }
      } else {
        run = 0;
      }
    }
  }

  /* 4. Pillow-Shading heuristic: bandingkan rata-rata luminansi tepi vs dalam & asimetri kiri/kanan */
  const dist = petaJarakKeTepi(buf, w, h, 4);
  let sumTepi = 0, nTepi = 0, sumDalam = 0, nDalam = 0;
  let lumKiri = 0, nKiri = 0, lumKanan = 0, nKanan = 0;
  const midX = w / 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const u = buf[i] >>> 0;
      if (((u >>> 24) & 255) === 0) continue;
      const o = u32KeRgba(u);
      const l = luminansiRec709(o.r, o.g, o.b);
      if (dist[i] === 0) { sumTepi += l; nTepi++; }
      else if (dist[i] >= 2) { sumDalam += l; nDalam++; }
      if (x < midX) { lumKiri += l; nKiri++; } else { lumKanan += l; nKanan++; }
    }
  }
  const avgTepi = nTepi ? sumTepi / nTepi : 0;
  const avgDalam = nDalam ? sumDalam / nDalam : 0;
  const bedaSimetri = (nKiri && nKanan) ? Math.abs(lumKiri / nKiri - lumKanan / nKanan) : 99;
  const selisihRadial = avgDalam - avgTepi;
  const skorPillow = nDalam >= 12 ? Math.max(0, Math.min(100, Math.round((selisihRadial - 18) * 1.6 - bedaSimetri * 1.8))) : 0;

  return {
    jaggies: jaggies.slice(0, 400),
    doubles: doubles.slice(0, 400),
    orphans: orphans.slice(0, 400),
    banding: banding.slice(0, 400),
    pillowShading: {
      terdeteksi: skorPillow >= 45,
      skor: skorPillow,
    },
  };
}

/** Hapus piksel doubles (L-corner berlebih) di seluruh buffer secara aman. */
export function perbaikiDoubles(buf, w, h, { mask = null } = {}) {
  const { doubles } = deteksiCleanUp(buf, w, h, { mask });
  let berubah = 0;
  /* Evaluasi ulang per piksel agar tidak memutus garis saat menghapus berdekatan */
  for (let idx = 0; idx < doubles.length; idx++) {
    const { x, y } = doubles[idx];
    const i = y * w + x;
    if (mask && !mask[i]) continue;
    const c = buf[i] >>> 0;
    if (((c >>> 24) & 255) === 0) continue;
    const sama = (ax, ay) => ax >= 0 && ay >= 0 && ax < w && ay < h && (buf[ay * w + ax] >>> 0) === c;
    const su = sama(x, y - 1), sd = sama(x, y + 1), sl = sama(x - 1, y), sr = sama(x + 1, y);
    if (((su ? 1 : 0) + (sd ? 1 : 0) + (sl ? 1 : 0) + (sr ? 1 : 0)) === 2 && ((su && sl) || (su && sr) || (sd && sl) || (sd && sr))) {
      buf[i] = 0;
      berubah++;
    }
  }
  return berubah;
}

/** Hapus piksel orphan / nyasar 1×1 yang tidak tersambung (default 8-arah agar garis diagonal 1px tetap aman). */
export function perbaikiOrphans(buf, w, h, { arah = 8, mask = null } = {}) {
  if (!buf || w < 1 || h < 1) return 0;
  const src = buf.slice();
  const dirs = arah === 8
    ? [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]
    : [[-1, 0], [1, 0], [0, -1], [0, 1]];
  let berubah = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mask && !mask[i]) continue;
      if (((src[i] >>> 24) & 255) === 0) continue;
      let adaTet = false;
      for (let d = 0; d < dirs.length; d++) {
        const nx = x + dirs[d][0], ny = y + dirs[d][1];
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && ((src[ny * w + nx] >>> 24) & 255) > 0) {
          adaTet = true;
          break;
        }
      }
      if (!adaTet) { buf[i] = 0; berubah++; }
    }
  }
  return berubah;
}

/* ══════════════════ P7.2 — COLOR MASTERING & POST-PROCESSING ══════════════════ */

/** Hitung histogram R, G, B, dan Luminance Rec.709 (256 bin) dari buffer piksel. */
export function hitungHistogram(buf, mask = null) {
  const r = new Uint32Array(256);
  const g = new Uint32Array(256);
  const b = new Uint32Array(256);
  const a = new Uint32Array(256);
  const lum = new Uint32Array(256);
  let totalPiksel = 0;
  if (!buf) return { r, g, b, a, lum, totalPiksel };

  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    const u = buf[i] >>> 0;
    const ca = (u >>> 24) & 255;
    if (ca === 0) continue;
    const cr = u & 255, cg = (u >>> 8) & 255, cb = (u >>> 16) & 255;
    r[cr]++; g[cg]++; b[cb]++; a[ca]++;
    lum[clamp255(luminansiRec709(cr, cg, cb))]++;
    totalPiksel++;
  }
  return { r, g, b, a, lum, totalPiksel };
}

/** Levels Adjustment (Black, Gamma, White, Output Min/Max) per channel `rgb|r|g|b|a`. */
export function efekLevels(buf, {
  channel = 'rgb',
  inBlack = 0,
  inWhite = 255,
  gamma = 1,
  outBlack = 0,
  outWhite = 255,
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf) return 0;
  const ib = Math.max(0, Math.min(254, Number(inBlack) || 0));
  const iw = Math.max(ib + 1, Math.min(255, Number(inWhite) || 255));
  const gm = Math.max(0.15, Math.min(4, Number(gamma) || 1));
  const ob = Math.max(0, Math.min(255, Number(outBlack) || 0));
  const ow = Math.max(0, Math.min(255, Number(outWhite) || 255));
  const invG = 1 / gm;

  const lut = new Uint8Array(256);
  for (let v = 0; v < 256; v++) {
    const n = clamp01((v - ib) / (iw - ib));
    const g = Math.pow(n, invG);
    lut[v] = clamp255(ob + g * (ow - ob));
  }

  let berubah = 0;
  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    const u = buf[i] >>> 0;
    const a = (u >>> 24) & 255;
    if (a === 0) continue;
    let cr = u & 255, cg = (u >>> 8) & 255, cb = (u >>> 16) & 255, ca = a;
    if (channel === 'rgb' || channel === 'r') cr = lut[cr];
    if (channel === 'rgb' || channel === 'g') cg = lut[cg];
    if (channel === 'rgb' || channel === 'b') cb = lut[cb];
    if (channel === 'a') ca = lut[ca];
    const baru = channel === 'a'
      ? rgbaKeU32(cr, cg, cb, ca)
      : tulisDenganKunci(rgbaKeU32(cr, cg, cb, ca), paletU32, kunciPalet);
    if (baru !== u) { buf[i] = baru; berubah++; }
  }
  return berubah;
}

export const PRESET_CURVES = Object.freeze([
  { id: 'linear',  nama: 'Linear',        titik: [0, 64, 128, 192, 255] },
  { id: 'scurve',  nama: 'S-Curve',       titik: [0, 44, 128, 212, 255] },
  { id: 'kontras', nama: 'Kontras Tinggi', titik: [0, 26, 128, 232, 255] },
  { id: 'pudar',   nama: 'Pudar Hitam',   titik: [28, 78, 134, 194, 246] },
  { id: 'terang',  nama: 'Cerah Lembut',  titik: [8, 86, 156, 214, 255] },
  { id: 'gelap',   nama: 'Dramatis Gelap', titik: [0, 38, 98, 168, 240] },
]);

/** Bangun LUT 256 langkah dari 5 titik kontrol Y (pada X = 0, 64, 128, 192, 255) dengan interpolasi halus. */
export function bangunLutKurva(titik = [0, 64, 128, 192, 255]) {
  const ys = [0, 1, 2, 3, 4].map(i => clamp255(Number(titik[i] ?? i * 64)));
  const xs = [0, 64, 128, 192, 255];
  const lut = new Uint8Array(256);
  for (let x = 0; x < 256; x++) {
    let seg = 0;
    while (seg < 3 && x > xs[seg + 1]) seg++;
    const x0 = xs[seg], x1 = xs[seg + 1];
    const t = (x - x0) / (x1 - x0);
    /* Cosine-smoothed interpolation supaya bebas overshoot tajam */
    const s = (1 - Math.cos(t * Math.PI)) * 0.5;
    lut[x] = clamp255(ys[seg] + (ys[seg + 1] - ys[seg]) * (t * 0.55 + s * 0.45));
  }
  return lut;
}

export function efekCurves(buf, titik = [0, 64, 128, 192, 255], {
  channel = 'rgb',
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf) return 0;
  const lut = bangunLutKurva(titik);
  let berubah = 0;
  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    const u = buf[i] >>> 0;
    const a = (u >>> 24) & 255;
    if (a === 0) continue;
    let cr = u & 255, cg = (u >>> 8) & 255, cb = (u >>> 16) & 255;
    if (channel === 'rgb' || channel === 'r') cr = lut[cr];
    if (channel === 'rgb' || channel === 'g') cg = lut[cg];
    if (channel === 'rgb' || channel === 'b') cb = lut[cb];
    const baru = tulisDenganKunci(rgbaKeU32(cr, cg, cb, a), paletU32, kunciPalet);
    if (baru !== u) { buf[i] = baru; berubah++; }
  }
  return berubah;
}

/** Color Balance per rentang nada (Shadows / Midtones / Highlights: r, g, b dalam -100..+100). */
export function efekColorBalance(buf, {
  shadow = { r: 0, g: 0, b: 0 },
  mid = { r: 0, g: 0, b: 0 },
  highlight = { r: 0, g: 0, b: 0 },
  jagaLuminansi = true,
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf) return 0;
  let berubah = 0;
  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    const u = buf[i] >>> 0;
    const a = (u >>> 24) & 255;
    if (a === 0) continue;
    const r0 = u & 255, g0 = (u >>> 8) & 255, b0 = (u >>> 16) & 255;
    const l = luminansiRec709(r0, g0, b0) / 255;
    const wSh = clamp01(1 - l * 2.1);
    const wHi = clamp01((l - 0.52) * 2.1);
    const wMid = clamp01(1 - Math.abs(l - 0.5) * 2.0);
    const sr = Number(shadow?.r) || 0, sg = Number(shadow?.g) || 0, sb = Number(shadow?.b) || 0;
    const mr = Number(mid?.r) || 0, mg = Number(mid?.g) || 0, mb = Number(mid?.b) || 0;
    const hr = Number(highlight?.r) || 0, hg = Number(highlight?.g) || 0, hb = Number(highlight?.b) || 0;
    let r = r0 + (sr * wSh + mr * wMid + hr * wHi) * 0.85;
    let g = g0 + (sg * wSh + mg * wMid + hg * wHi) * 0.85;
    let b = b0 + (sb * wSh + mb * wMid + hb * wHi) * 0.85;
    if (jagaLuminansi) {
      const lAsli = luminansiRec709(r0, g0, b0);
      const lBaru = luminansiRec709(clamp255(r), clamp255(g), clamp255(b));
      const dL = lAsli - lBaru;
      r += dL; g += dL; b += dL;
    }
    const baru = tulisDenganKunci(rgbaKeU32(clamp255(r), clamp255(g), clamp255(b), a), paletU32, kunciPalet);
    if (baru !== u) { buf[i] = baru; berubah++; }
  }
  return berubah;
}

export const PRESET_GRADIENT_MAP = Object.freeze([
  { id: 'malam',   nama: 'Midnight Moon', stops: ['#0e1326', '#283d6b', '#6d9dc5', '#eef6ff'] },
  { id: 'sakura',  nama: 'Sakura Dusk',   stops: ['#221324', '#6b335c', '#df8fa8', '#fff2f6'] },
  { id: 'sepia',   nama: 'Warm Sepia',    stops: ['#1e140e', '#5d3e28', '#b88c60', '#f7ead0'] },
  { id: 'gameboy', nama: 'Game Boy',      stops: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'] },
  { id: 'sunset',  nama: 'Sunset Gold',   stops: ['#1f102b', '#8d2b57', '#f07c41', '#fff2a6'] },
  { id: 'cyber',   nama: 'Cyber Neon',    stops: ['#120b29', '#5a1e8c', '#00d9f5', '#f8fffc'] },
]);

/** Gradient Map: memetakan luminansi gambar ke gradasi warna (opsional Bayer 4×4 Dither). */
export function efekGradientMap(buf, w, h, stopsHex, {
  dither = false,
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf || !Array.isArray(stopsHex) || stopsHex.length < 2) return 0;
  const stops = stopsHex.map(s => (typeof s === 'number' ? s >>> 0 : hexKeU32(s)));
  const nSeg = stops.length - 1;
  let berubah = 0;

  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    const u = buf[i] >>> 0;
    const a = (u >>> 24) & 255;
    if (a === 0) continue;
    const l = luminansiRec709(u & 255, (u >>> 8) & 255, (u >>> 16) & 255) / 255;
    const pos = l * nSeg;
    let idx = Math.min(nSeg - 1, Math.floor(pos));
    let frac = pos - idx;
    if (dither) {
      const x = w ? i % w : 0;
      const y = w ? Math.floor(i / w) : 0;
      const mapped = frac > bayer4Threshold(x, y) ? stops[idx + 1] : stops[idx];
      const o = u32KeRgba(mapped);
      const baru = tulisDenganKunci(rgbaKeU32(o.r, o.g, o.b, a), paletU32, kunciPalet);
      if (baru !== u) { buf[i] = baru; berubah++; }
    } else {
      const mix = mixU32(stops[idx], stops[idx + 1], frac);
      const o = u32KeRgba(mix);
      const baru = tulisDenganKunci(rgbaKeU32(o.r, o.g, o.b, a), paletU32, kunciPalet);
      if (baru !== u) { buf[i] = baru; berubah++; }
    }
  }
  return berubah;
}

/** Posterize: kurangi jumlah tingkat warna per channel (2..16). */
export function efekPosterize(buf, level = 4, {
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf) return 0;
  const lv = Math.max(2, Math.min(16, Math.round(level)));
  const step = 255 / (lv - 1);
  let berubah = 0;
  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    const u = buf[i] >>> 0;
    const a = (u >>> 24) & 255;
    if (a === 0) continue;
    const r = clamp255(Math.round((u & 255) / step) * step);
    const g = clamp255(Math.round(((u >>> 8) & 255) / step) * step);
    const b = clamp255(Math.round(((u >>> 16) & 255) / step) * step);
    const baru = tulisDenganKunci(rgbaKeU32(r, g, b, a), paletU32, kunciPalet);
    if (baru !== u) { buf[i] = baru; berubah++; }
  }
  return berubah;
}

/** Threshold 1-Bit (manga / retro noir) dengan opsi Bayer 4×4 Dither. */
export function efekThreshold(buf, w, h, ambang = 128, {
  warnaGelap = hexKeU32('#14141c'),
  warnaTerang = hexKeU32('#f6f4ec'),
  dither = false,
  mask = null,
} = {}) {
  if (!buf) return 0;
  const dg = u32KeRgba(warnaGelap);
  const dt = u32KeRgba(warnaTerang);
  const amb = Math.max(0, Math.min(255, Number(ambang) || 128));
  let berubah = 0;
  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    const u = buf[i] >>> 0;
    const a = (u >>> 24) & 255;
    if (a === 0) continue;
    let l = luminansiRec709(u & 255, (u >>> 8) & 255, (u >>> 16) & 255);
    if (dither) {
      const x = w ? i % w : 0;
      const y = w ? Math.floor(i / w) : 0;
      l += (bayer4Threshold(x, y) - 0.5) * 96;
    }
    const c = l >= amb ? dt : dg;
    const baru = rgbaKeU32(c.r, c.g, c.b, a);
    if (baru !== u) { buf[i] = baru; berubah++; }
  }
  return berubah;
}

/** Chromatic Aberration (RGB Split): geser channel Merah & Biru untuk efek glitch / retro. */
export function efekChromaticAberration(buf, w, h, {
  dx = 1,
  dy = 0,
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf || w < 2 || h < 2) return 0;
  const sx = Math.max(-4, Math.min(4, Math.round(dx)));
  const sy = Math.max(-4, Math.min(4, Math.round(dy)));
  if (sx === 0 && sy === 0) return 0;
  const src = buf.slice();
  const sample = (x, y) => {
    const cx = Math.max(0, Math.min(w - 1, x));
    const cy = Math.max(0, Math.min(h - 1, y));
    return src[cy * w + cx] >>> 0;
  };
  let berubah = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mask && !mask[i]) continue;
      const u = src[i] >>> 0;
      const pr = sample(x - sx, y - sy);
      const pb = sample(x + sx, y + sy);
      const a = Math.max((u >>> 24) & 255, (pr >>> 24) & 255, (pb >>> 24) & 255);
      if (a === 0) continue;
      const baru = tulisDenganKunci(rgbaKeU32(pr & 255, (u >>> 8) & 255, (pb >>> 16) & 255, a), paletU32, kunciPalet);
      if (baru !== u) { buf[i] = baru; berubah++; }
    }
  }
  return berubah;
}

/** Pixel Bloom / Glow: pendar cahaya aditif lembut di sekeliling piksel terang. */
export function efekPixelBloom(buf, w, h, {
  ambang = 185,
  radius = 2,
  intensitas = 0.55,
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf || w < 2 || h < 2) return 0;
  const src = buf.slice();
  const rad = Math.max(1, Math.min(5, Math.round(radius)));
  const k = clamp01(intensitas);
  const thr = Math.max(40, Math.min(250, Number(ambang) || 185));

  const glowR = new Float32Array(w * h);
  const glowG = new Float32Array(w * h);
  const glowB = new Float32Array(w * h);
  const glowA = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = src[y * w + x] >>> 0;
      const a = (u >>> 24) & 255;
      if (a === 0) continue;
      const r = u & 255, g = (u >>> 8) & 255, b = (u >>> 16) & 255;
      const lum = luminansiRec709(r, g, b);
      if (lum < thr) continue;
      const boost = ((lum - thr) / Math.max(1, 255 - thr)) * 0.65 + 0.35;

      for (let dy = -rad; dy <= rad; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -rad; dx <= rad; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w || (dx === 0 && dy === 0)) continue;
          const dist = Math.hypot(dx, dy);
          if (dist > rad + 0.25) continue;
          const falloff = (1 - dist / (rad + 0.75)) * boost * k;
          const ni = ny * w + nx;
          glowR[ni] += r * falloff;
          glowG[ni] += g * falloff;
          glowB[ni] += b * falloff;
          glowA[ni] += falloff;
        }
      }
    }
  }

  let berubah = 0;
  for (let i = 0; i < buf.length; i++) {
    if (mask && !mask[i]) continue;
    if (glowA[i] <= 0.02) continue;
    const u = src[i] >>> 0;
    const a = (u >>> 24) & 255;
    const r = u & 255, g = (u >>> 8) & 255, b = (u >>> 16) & 255;
    const nr = clamp255(r + glowR[i] * 0.75);
    const ng = clamp255(g + glowG[i] * 0.75);
    const nb = clamp255(b + glowB[i] * 0.75);
    const na = a > 0 ? a : clamp255(Math.min(200, glowA[i] * 140));
    const baru = tulisDenganKunci(rgbaKeU32(nr, ng, nb, na), paletU32, kunciPalet);
    if (baru !== u) { buf[i] = baru; berubah++; }
  }
  return berubah;
}

/** Vignette Piksel (halus atau Bayer 4×4 Dithered). */
export function efekVignette(buf, w, h, {
  kekuatan = 0.55,
  radius = 0.52,
  dither = true,
  warnaU32 = hexKeU32('#110d1b'),
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf || w < 2 || h < 2) return 0;
  const cx = (w - 1) / 2, cy = (h - 1) / 2;
  const maksD = Math.hypot(cx, cy) || 1;
  const rad = Math.max(0.15, Math.min(0.9, Number(radius) || 0.52));
  const k = clamp01(kekuatan);
  let berubah = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mask && !mask[i]) continue;
      const u = buf[i] >>> 0;
      const a = (u >>> 24) & 255;
      if (a === 0) continue;
      const d = Math.hypot(x - cx, y - cy) / maksD;
      const amt = clamp01((d - rad) / Math.max(0.1, 1 - rad)) * k;
      if (amt <= 0.01) continue;
      if (dither && amt < bayer4Threshold(x, y)) continue;
      const colMix = dither ? Math.min(0.85, 0.35 + amt * 0.5) : amt;
      const mixed = mixU32(u, warnaU32, colMix);
      const o = u32KeRgba(mixed);
      const baru = tulisDenganKunci(rgbaKeU32(o.r, o.g, o.b, a), paletU32, kunciPalet);
      if (baru !== u) { buf[i] = baru; berubah++; }
    }
  }
  return berubah;
}

/** Sharpen / Unsharp Mask piksel dengan kontrol kekuatan. */
export function efekSharpen(buf, w, h, {
  kekuatan = 0.45,
  paletU32 = null,
  kunciPalet = false,
  mask = null,
} = {}) {
  if (!buf || w < 3 || h < 3) return 0;
  const src = buf.slice();
  const k = clamp01(kekuatan) * 1.4;
  let berubah = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (mask && !mask[i]) continue;
      const c = src[i] >>> 0;
      const a = (c >>> 24) & 255;
      if (a === 0) continue;
      const nbs = [src[i - 1], src[i + 1], src[i - w], src[i + w]];
      let ar = 0, ag = 0, ab = 0, cnt = 0;
      for (let t = 0; t < 4; t++) {
        const nb = nbs[t] >>> 0;
        if (((nb >>> 24) & 255) === 0) continue;
        ar += nb & 255; ag += (nb >>> 8) & 255; ab += (nb >>> 16) & 255; cnt++;
      }
      if (!cnt) continue;
      const cr = c & 255, cg = (c >>> 8) & 255, cb = (c >>> 16) & 255;
      const nr = clamp255(cr + (cr - ar / cnt) * k);
      const ng = clamp255(cg + (cg - ag / cnt) * k);
      const nb = clamp255(cb + (cb - ab / cnt) * k);
      const baru = tulisDenganKunci(rgbaKeU32(nr, ng, nb, a), paletU32, kunciPalet);
      if (baru !== c) { buf[i] = baru; berubah++; }
    }
  }
  return berubah;
}

/* ══════════════════ MODE INSPEKSI NON-DESTRUKTIF VIEWPORT ══════════════════ */

/** Ubah buffer tampilan sementara ke Grayscale Rec.709 untuk mengecek nilai terang-gelap (Value Check). */
export function ubahBufferGrayscaleCek(buf) {
  for (let i = 0; i < buf.length; i++) {
    const u = buf[i] >>> 0;
    const a = (u >>> 24) & 255;
    if (a === 0) continue;
    const g = clamp255(luminansiRec709(u & 255, (u >>> 8) & 255, (u >>> 16) & 255));
    buf[i] = rgbaKeU32(g, g, g, a);
  }
  return buf;
}

/** Ubah buffer tampilan sementara menjadi siluet gelap pekat untuk mengecek keterbacaan pose. */
export function ubahBufferSiluetCek(buf, warnaSiluet = hexKeU32('#141722')) {
  const s = u32KeRgba(warnaSiluet);
  for (let i = 0; i < buf.length; i++) {
    const u = buf[i] >>> 0;
    const a = (u >>> 24) & 255;
    if (a === 0) continue;
    buf[i] = rgbaKeU32(s.r, s.g, s.b, a > 120 ? 255 : a);
  }
  return buf;
}
