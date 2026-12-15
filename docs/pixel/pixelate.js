/* Studio Piksel Hara — Mesin Konversi Foto / Gambar ke Pixel Art (Fase 5 — P5.2):
   - Box-Average Downsampling (cover / contain) dari resolusi foto ke dimensi kanvas piksel
   - Penyesuaian Kontras & Saturasi sebelum kuantisasi
   - Kuantisasi Warna Perseptual (Redmean Distance) ke Palet Kurasi / Kustom / Adaptif Median-Cut
   - 3 Mode Dithering: Tanpa Dither ('none'), Bayer 4×4 ('bayer4'), & Floyd-Steinberg ('floyd') */

import { hexKeU32, u32KeRgba, rgbaKeU32 } from './warna.js?v=20261215152734';

const BAYER_4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

function jepit255(v) { return v < 0 ? 0 : v > 255 ? 255 : Math.round(v); }

/** Jarak warna perseptual Redmean (lebih akurat secara penglihatan manusia dibanding RGB polos). */
function jarakPerseptual(r1, g1, b1, r2, g2, b2) {
  const rm = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
}

function cariWarnaTerdekat(r, g, b, paletRgb) {
  let best = paletRgb[0];
  let bestD = Infinity;
  for (let i = 0; i < paletRgb.length; i++) {
    const p = paletRgb[i];
    const d = jarakPerseptual(r, g, b, p.r, p.g, p.b);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** Ekstrak palet adaptif `jumlahWarna` (4..64) dari sampel piksel RGB memakai Median-Cut ringan. */
export function ekstrakPaletAdaptif(sampelRgb, jumlahWarna = 16) {
  const k = Math.max(2, Math.min(64, Math.round(jumlahWarna) || 16));
  if (!sampelRgb.length) return [{ r: 26, g: 28, b: 44, u32: rgbaKeU32(26, 28, 44, 255) }];

  let buckets = [sampelRgb.slice()];
  while (buckets.length < k) {
    /* Cari bucket dengan rentang kanal terbesar */
    let bestIdx = -1, bestSpan = -1, bestCh = 'r';
    for (let i = 0; i < buckets.length; i++) {
      const bk = buckets[i];
      if (bk.length < 2) continue;
      let minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0;
      for (const c of bk) {
        if (c.r < minR) minR = c.r; if (c.r > maxR) maxR = c.r;
        if (c.g < minG) minG = c.g; if (c.g > maxG) maxG = c.g;
        if (c.b < minB) minB = c.b; if (c.b > maxB) maxB = c.b;
      }
      const sR = maxR - minR, sG = maxG - minG, sB = maxB - minB;
      const span = Math.max(sR, sG, sB);
      if (span > bestSpan) {
        bestSpan = span;
        bestIdx = i;
        bestCh = sG >= sR && sG >= sB ? 'g' : (sR >= sB ? 'r' : 'b');
      }
    }
    if (bestIdx < 0 || bestSpan <= 1) break;
    const target = buckets.splice(bestIdx, 1)[0];
    target.sort((a, b) => a[bestCh] - b[bestCh]);
    const mid = Math.floor(target.length / 2);
    buckets.push(target.slice(0, mid), target.slice(mid));
  }

  return buckets.map(bk => {
    let sr = 0, sg = 0, sb = 0;
    for (const c of bk) { sr += c.r; sg += c.g; sb += c.b; }
    const n = bk.length || 1;
    const r = Math.round(sr / n), g = Math.round(sg / n), b = Math.round(sb / n);
    return { r, g, b, u32: rgbaKeU32(r, g, b, 255) };
  });
}

/**
 * Konversi piksel RGBA foto `(srcW × srcH)` menjadi buffer pixel art `Uint32Array(targetW * targetH)`.
 * - `paletHex`: array warna hex (mis. `['#1a1c2c', ...]`); bila kosong/null → pakai Palet Adaptif `jumlahWarna`.
 * - `dither`: `'none' | 'bayer4' | 'floyd'`
 * - `fit`: `'cover' | 'contain'`
 */
export function pixelateRgbaKeBuffer(rgba, srcW, srcH, targetW, targetH, {
  paletHex = null,
  jumlahWarna = 16,
  dither = 'bayer4',
  kekuatanDither = 0.55,
  kontras = 0,
  saturasi = 0,
  fit = 'contain',
} = {}) {
  const tw = Math.max(4, Math.min(512, Math.round(targetW)));
  const th = Math.max(4, Math.min(512, Math.round(targetH)));

  /* 1. Hitung proyeksi fit ('contain' atau 'cover') dari sumber ke target */
  const scaleX = srcW / tw;
  const scaleY = srcH / th;
  const scale = fit === 'cover' ? Math.min(scaleX, scaleY) : Math.max(scaleX, scaleY);
  const offX = (srcW - tw * scale) / 2;
  const offY = (srcH - th * scale) / 2;

  /* 2. Box-Average Downsampling + Pra-olah Kontras & Saturasi */
  const workR = new Float32Array(tw * th);
  const workG = new Float32Array(tw * th);
  const workB = new Float32Array(tw * th);
  const workA = new Uint8Array(tw * th);
  const sampel = [];

  const kFaktor = 1 + (kontras / 100);
  const sFaktor = 1 + (saturasi / 100);

  for (let y = 0; y < th; y++) {
    const sy0 = offY + y * scale;
    const sy1 = sy0 + scale;
    const iy0 = Math.max(0, Math.floor(sy0));
    const iy1 = Math.min(srcH - 1, Math.max(iy0, Math.ceil(sy1) - 1));

    for (let x = 0; x < tw; x++) {
      const idx = y * tw + x;
      const sx0 = offX + x * scale;
      const sx1 = sx0 + scale;
      if (sx1 <= 0 || sx0 >= srcW || sy1 <= 0 || sy0 >= srcH) {
        workA[idx] = 0;
        continue;
      }
      const ix0 = Math.max(0, Math.floor(sx0));
      const ix1 = Math.min(srcW - 1, Math.max(ix0, Math.ceil(sx1) - 1));

      let sr = 0, sg = 0, sb = 0, sa = 0, cnt = 0;
      for (let py = iy0; py <= iy1; py++) {
        for (let px = ix0; px <= ix1; px++) {
          const p = (py * srcW + px) * 4;
          const a = rgba[p + 3];
          sa += a;
          if (a > 0) {
            sr += rgba[p] * a;
            sg += rgba[p + 1] * a;
            sb += rgba[p + 2] * a;
          }
          cnt++;
        }
      }
      const avgA = cnt ? sa / cnt : 0;
      if (avgA < 64) { workA[idx] = 0; continue; }

      let r = sr / sa;
      let g = sg / sa;
      let b = sb / sa;

      if (kontras !== 0) {
        r = (r - 128) * kFaktor + 128;
        g = (g - 128) * kFaktor + 128;
        b = (b - 128) * kFaktor + 128;
      }
      if (saturasi !== 0) {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = lum + (r - lum) * sFaktor;
        g = lum + (g - lum) * sFaktor;
        b = lum + (b - lum) * sFaktor;
      }

      workR[idx] = jepit255(r);
      workG[idx] = jepit255(g);
      workB[idx] = jepit255(b);
      workA[idx] = 255;
      sampel.push({ r: workR[idx], g: workG[idx], b: workB[idx] });
    }
  }

  /* 3. Siapkan tabel palet RGB */
  let paletRgb;
  if (Array.isArray(paletHex) && paletHex.length >= 2) {
    paletRgb = paletHex.map(hx => {
      const u = hexKeU32(hx);
      const c = u32KeRgba(u);
      return { r: c.r, g: c.g, b: c.b, u32: rgbaKeU32(c.r, c.g, c.b, 255) };
    });
  } else {
    paletRgb = ekstrakPaletAdaptif(sampel, jumlahWarna);
  }

  /* 4. Kuantisasi + Dithering ('none' | 'bayer4' | 'floyd') */
  const out = new Uint32Array(tw * th);
  const str = Math.max(0, Math.min(1, kekuatanDither));

  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      const idx = y * tw + x;
      if (workA[idx] === 0) continue;

      let r = workR[idx];
      let g = workG[idx];
      let b = workB[idx];

      if (dither === 'bayer4') {
        const m = ((BAYER_4[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5) * 64 * str;
        r = jepit255(r + m);
        g = jepit255(g + m);
        b = jepit255(b + m);
      }

      const pilih = cariWarnaTerdekat(r, g, b, paletRgb);
      out[idx] = pilih.u32;

      if (dither === 'floyd') {
        const er = (r - pilih.r) * str;
        const eg = (g - pilih.g) * str;
        const eb = (b - pilih.b) * str;
        const sebar = (nx, ny, bobot) => {
          if (nx < 0 || ny < 0 || nx >= tw || ny >= th) return;
          const ni = ny * tw + nx;
          if (workA[ni] === 0) return;
          workR[ni] = jepit255(workR[ni] + er * bobot);
          workG[ni] = jepit255(workG[ni] + eg * bobot);
          workB[ni] = jepit255(workB[ni] + eb * bobot);
        };
        sebar(x + 1, y, 7 / 16);
        sebar(x - 1, y + 1, 3 / 16);
        sebar(x, y + 1, 5 / 16);
        sebar(x + 1, y + 1, 1 / 16);
      }
    }
  }
  return out;
}

/** Baca objek HTMLImageElement menjadi ImageData RGBA memakai offscreen canvas (pra-skala maks 512px agar 60 FPS di HP). */
export function gambarKeRgba(img, maksSisi = 512) {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  const rasio = maksSisi > 0 && Math.max(natW, natH) > maksSisi ? maksSisi / Math.max(natW, natH) : 1;
  const w = Math.max(1, Math.round(natW * rasio));
  const h = Math.max(1, Math.round(natH * rasio));
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  return { data: ctx.getImageData(0, 0, w, h).data, w, h };
}
