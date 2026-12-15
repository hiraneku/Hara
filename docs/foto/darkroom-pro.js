/* Darkroom Pro DSP — Studio Foto Fase 6 Gelombang 1 (100% Offline):
   - F6.2: Dehaze (Dark Channel Prior lokal + kabut atmosferik)
   - F6.4: Noise Reduction (Bilateral Edge-Preserving Denoise) & Sharpen Pro (Radius + Edge Masking)
   - F6.5: Koreksi Lensa (Distorsi Barrel/Pincushion Brown-Conrady + Defringe Ungu/Hijau)
   - F6.6: Analisis Pro (Clipping Warning Zebra, RGB Parade, Luma Waveform, & Color Inspector) */

import { jepit, rgbKeHsl } from './logika.js?v=20261215054346';

/* Separable box blur 1-kanal (Float32Array) — sangat cepat O(W×H) untuk dark channel & unsharp mask */
function boxBlur1Kanal(src, w, h, radius) {
  const r = Math.max(1, Math.min(24, Math.round(radius)));
  const tmp = new Float32Array(w * h);
  const dst = new Float32Array(w * h);
  const diam = 2 * r + 1;

  for (let y = 0; y < h; y++) {
    const off = y * w;
    let sum = 0;
    for (let dx = -r; dx <= r; dx++) sum += src[off + jepit(dx, 0, w - 1)];
    for (let x = 0; x < w; x++) {
      tmp[off + x] = sum / diam;
      const keluar = src[off + jepit(x - r, 0, w - 1)];
      const masuk = src[off + jepit(x + r + 1, 0, w - 1)];
      sum += masuk - keluar;
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let dy = -r; dy <= r; dy++) sum += tmp[jepit(dy, 0, h - 1) * w + x];
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = sum / diam;
      const keluar = tmp[jepit(y - r, 0, h - 1) * w + x];
      const masuk = tmp[jepit(y + r + 1, 0, h - 1) * w + x];
      sum += masuk - keluar;
    }
  }
  return dst;
}

/* ── F6.2: Dehaze (Dark Channel Prior lokal) ── */
export function terapkanDehazeData(data, w, h, kuat) {
  const k = jepit(Number(kuat) || 0, -100, 100);
  if (k === 0 || w < 2 || h < 2) return;
  const n = w * h;

  /* Nilai negatif: tambah kabut atmosferik halus (mist) */
  if (k < 0) {
    const a = (-k / 100) * 0.58;
    const inv = 1 - a;
    for (let i = 0; i < data.length; i += 4) {
      data[i]     = jepit(Math.round(data[i]     * inv + 236 * a), 0, 255);
      data[i + 1] = jepit(Math.round(data[i + 1] * inv + 240 * a), 0, 255);
      data[i + 2] = jepit(Math.round(data[i + 2] * inv + 246 * a), 0, 255);
    }
    return;
  }

  /* Nilai positif: Dark Channel Prior untuk menembus kabut & memulihkan kedalaman */
  const dc = new Float32Array(n);
  const histDc = new Uint32Array(256);
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    const m = Math.min(data[i], data[i + 1], data[i + 2]);
    dc[p] = m;
    histDc[m]++;
  }

  /* Estimasi ambang 0.5% terterang di dark channel untuk menghitung airlight atmosfer */
  let target = Math.max(1, Math.round(n * 0.005));
  let ambang = 255;
  for (let b = 255; b >= 0; b--) {
    target -= histDc[b];
    if (target <= 0) { ambang = b; break; }
  }
  let sumR = 0, sumG = 0, sumB = 0, cnt = 0;
  for (let p = 0; p < n; p++) {
    if (dc[p] >= ambang) {
      const i = p * 4;
      sumR += data[i]; sumG += data[i + 1]; sumB += data[i + 2];
      cnt++;
    }
  }
  const ar = Math.max(195, cnt ? sumR / cnt : 235);
  const ag = Math.max(195, cnt ? sumG / cnt : 235);
  const ab = Math.max(195, cnt ? sumB / cnt : 240);
  const airMin = Math.min(ar, ag, ab);

  const rad = jepit(Math.round(Math.min(w, h) / 42), 3, 12);
  const dcHalus = boxBlur1Kanal(dc, w, h, rad);
  const omega = (k / 100) * 0.84;
  const tMin = 0.24;

  for (let p = 0; p < n; p++) {
    const i = p * 4;
    const normDc = dcHalus[p] / Math.max(1, airMin);
    const t = Math.max(tMin, 1 - omega * normDc);
    const invT = 1 / t;
    const nr = (data[i]     - ar) * invT + ar;
    const ng = (data[i + 1] - ag) * invT + ag;
    const nb = (data[i + 2] - ab) * invT + ab;
    data[i]     = jepit(Math.round(nr), 0, 255);
    data[i + 1] = jepit(Math.round(ng), 0, 255);
    data[i + 2] = jepit(Math.round(nb), 0, 255);
  }
}

/* ── F6.4a: Noise Reduction (Bilateral Edge-Preserving Denoise) ── */
export function terapkanDenoiseBilateralData(data, w, h, kuat) {
  const k = jepit(Number(kuat) || 0, 0, 100);
  if (k <= 0 || w < 3 || h < 3) return;
  const salin = new Uint8ClampedArray(data);
  const t = k / 100;
  /* Sigma rentang luma dijaga ketat agar tepi tajam tidak melebur; chroma sedikit lebih longgar */
  const sigmaL = 10 + t * 40;
  const inv2SigL = 1 / (2 * sigmaL * sigmaL);
  const sigmaC = 18 + t * 55;
  const inv2SigC = 1 / (2 * sigmaC * sigmaC);
  const rad = k > 55 ? 2 : 1;
  const campur = 0.35 + t * 0.65;

  /* Bobot spasial Gaussian prahitung */
  const offs = [];
  for (let dy = -rad; dy <= rad; dy++) {
    for (let dx = -rad; dx <= rad; dx++) {
      const ws = Math.exp(-(dx * dx + dy * dy) / (2 * (rad * 0.9 + 0.5) ** 2));
      offs.push([dx, dy, ws]);
    }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ci = (y * w + x) * 4;
      const cr = salin[ci], cg = salin[ci + 1], cb = salin[ci + 2];
      const cL = 0.299 * cr + 0.587 * cg + 0.114 * cb;
      let sumR = 0, sumG = 0, sumB = 0, sumW = 0;

      for (let m = 0; m < offs.length; m++) {
        const [dx, dy, ws] = offs[m];
        const sx = jepit(x + dx, 0, w - 1);
        const sy = jepit(y + dy, 0, h - 1);
        const si = (sy * w + sx) * 4;
        const sr = salin[si], sg = salin[si + 1], sb = salin[si + 2];
        const sL = 0.299 * sr + 0.587 * sg + 0.114 * sb;
        const dL = sL - cL;
        const dC = Math.abs((sr - sL) - (cr - cL)) + Math.abs((sb - sL) - (cb - cL));
        const wr = Math.exp(-(dL * dL) * inv2SigL - (dC * dC) * inv2SigC);
        const wTot = ws * wr;
        sumR += sr * wTot; sumG += sg * wTot; sumB += sb * wTot;
        sumW += wTot;
      }
      if (sumW > 0) {
        data[ci]     = jepit(Math.round(cr + (sumR / sumW - cr) * campur), 0, 255);
        data[ci + 1] = jepit(Math.round(cg + (sumG / sumW - cg) * campur), 0, 255);
        data[ci + 2] = jepit(Math.round(cb + (sumB / sumW - cb) * campur), 0, 255);
      }
    }
  }
}

/* ── F6.4b: Sharpen Pro (Unsharp Mask dengan Radius + Edge Masking) ── */
export function terapkanSharpenProData(data, w, h, kuat, radiusNilai = 10, masking = 0) {
  const k = jepit(Number(kuat) || 0, 0, 100);
  if (k <= 0 || w < 3 || h < 3) return;
  const n = w * h;
  const luma = new Float32Array(n);
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    luma[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  const rad = jepit(Math.round((Number(radiusNilai) || 10) / 8), 1, 5);
  /* Dua pass box blur mendekati Gaussian halus untuk meminimalkan artefak halo */
  const blur1 = boxBlur1Kanal(luma, w, h, rad);
  const blur = boxBlur1Kanal(blur1, w, h, rad);

  const gain = (k / 100) * 1.9;
  const thresh = (jepit(Number(masking) || 0, 0, 100) / 100) * 32;
  const soft = Math.max(2, thresh * 0.45);

  for (let p = 0; p < n; p++) {
    const diff = luma[p] - blur[p];
    const absD = Math.abs(diff);
    let mask = 1;
    if (thresh > 0) {
      if (absD <= thresh) mask = 0;
      else if (absD < thresh + soft) {
        const u = (absD - thresh) / soft;
        mask = u * u * (3 - 2 * u);
      }
    }
    if (mask <= 0.001) continue;
    const delta = jepit(diff * gain * mask, -75, 75);
    const i = p * 4;
    data[i]     = jepit(Math.round(data[i]     + delta), 0, 255);
    data[i + 1] = jepit(Math.round(data[i + 1] + delta), 0, 255);
    data[i + 2] = jepit(Math.round(data[i + 2] + delta), 0, 255);
  }
}

/* ── F6.5a: Koreksi Distorsi Lensa Barrel / Pincushion (Brown-Conrady + Auto-Scale) ── */
export function terapkanDistorsiLensaKeKanvas(sumber, distorsi) {
  const val = jepit(Number(distorsi) || 0, -50, 50);
  if (Math.abs(val) < 0.5) return null;
  const sw = sumber.naturalWidth || sumber.width || 1;
  const sh = sumber.naturalHeight || sumber.height || 1;
  if (sw < 4 || sh < 4) return null;

  const srcC = document.createElement('canvas');
  srcC.width = sw; srcC.height = sh;
  const sctx = srcC.getContext('2d', { willReadFrequently: true });
  if (!sctx) return null;
  sctx.drawImage(sumber, 0, 0, sw, sh);
  const sData = sctx.getImageData(0, 0, sw, sh).data;

  const outC = document.createElement('canvas');
  outC.width = sw; outC.height = sh;
  const octx = outC.getContext('2d');
  if (!octx) return null;
  const outImg = octx.getImageData(0, 0, sw, sh);
  const d = outImg.data;

  /* k > 0 meluruskan distorsi barrel (ultrawide); k < 0 meluruskan pincushion */
  const k = (val / 50) * 0.26;
  const cx = (sw - 1) * 0.5;
  const cy = (sh - 1) * 0.5;
  const rNorm = Math.hypot(cx, cy) || 1;
  /* Auto-scale agar pojok gambar tidak meninggalkan tepi hitam */
  const faktorPojok = 1 - k;
  const autoScale = k > 0 ? Math.min(1, faktorPojok) : (1 / Math.max(1, 1 - k));
  const sw1 = sw - 1, sh1 = sh - 1;

  for (let y = 0; y < sh; y++) {
    const dy = (y - cy) * autoScale;
    const ny = dy / rNorm;
    const ny2 = ny * ny;
    for (let x = 0; x < sw; x++) {
      const dx = (x - cx) * autoScale;
      const nx = dx / rNorm;
      const r2 = nx * nx + ny2;
      const f = 1 - k * r2;
      const u = jepit(cx + dx * f, 0, sw1);
      const v = jepit(cy + dy * f, 0, sh1);

      const x0 = u | 0, y0 = v | 0;
      const x1 = x0 < sw1 ? x0 + 1 : sw1;
      const y1 = y0 < sh1 ? y0 + 1 : sh1;
      const fx = u - x0, fy = v - y0;
      const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy,       w11 = fx * fy;
      const i00 = (y0 * sw + x0) * 4, i10 = (y0 * sw + x1) * 4;
      const i01 = (y1 * sw + x0) * 4, i11 = (y1 * sw + x1) * 4;
      const di = (y * sw + x) * 4;
      d[di]     = (sData[i00]     * w00 + sData[i10]     * w10 + sData[i01]     * w01 + sData[i11]     * w11) + 0.5;
      d[di + 1] = (sData[i00 + 1] * w00 + sData[i10 + 1] * w10 + sData[i01 + 1] * w01 + sData[i11 + 1] * w11) + 0.5;
      d[di + 2] = (sData[i00 + 2] * w00 + sData[i10 + 2] * w10 + sData[i01 + 2] * w01 + sData[i11 + 2] * w11) + 0.5;
      d[di + 3] = (sData[i00 + 3] * w00 + sData[i10 + 3] * w10 + sData[i01 + 3] * w01 + sData[i11 + 3] * w11) + 0.5;
    }
  }
  octx.putImageData(outImg, 0, 0);
  return outC;
}

/* ── F6.5b: Redam Chromatic Aberration / Fringing Ungu & Hijau di Tepi Kontras Tinggi ── */
export function terapkanDefringeData(data, w, h, kuat) {
  const k = jepit(Number(kuat) || 0, 0, 100);
  if (k <= 0 || w < 3 || h < 3) return;
  const salin = new Uint8ClampedArray(data);
  const n = w * h;
  const luma = new Float32Array(n);
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    luma[p] = 0.299 * salin[i] + 0.587 * salin[i + 1] + 0.114 * salin[i + 2];
  }
  const t = k / 100;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      /* Deteksi gradien tepi di lingkungan 3×3 */
      const lMin = Math.min(luma[p - 1], luma[p + 1], luma[p - w], luma[p + w]);
      const lMax = Math.max(luma[p - 1], luma[p + 1], luma[p - w], luma[p + w]);
      const edge = lMax - lMin;
      if (edge < 24) continue;

      const i = p * 4;
      const r = salin[i], g = salin[i + 1], b = salin[i + 2];
      /* Skor fringing ungu/magenta (R & B jauh lebih tinggi dari G) atau hijau neon (G jauh lebih tinggi dari R & B) */
      const skorUngu = Math.min(r - g, b - g);
      const skorHijau = Math.min(g - r, g - b);
      const skor = Math.max(skorUngu, skorHijau);
      if (skor <= 14) continue;

      const bobotTepi = jepit((edge - 24) / 70, 0, 1);
      const bobotWarna = jepit((skor - 14) / 45, 0, 1);
      const desat = jepit(t * bobotTepi * bobotWarna * 0.95, 0, 0.96);
      const l = luma[p];
      data[i]     = jepit(Math.round(r + (l - r) * desat), 0, 255);
      data[i + 1] = jepit(Math.round(g + (l - g) * desat), 0, 255);
      data[i + 2] = jepit(Math.round(b + (l - b) * desat), 0, 255);
    }
  }
}

/* ── F6.6a: Overlay Clipping Warning (Zebra Merah Overexposed / Biru Crushed Black) ── */
export function terapkanOverlayClippingData(data) {
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 20) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (r >= 252 || g >= 252 || b >= 252) {
      data[i] = 255; data[i + 1] = 42; data[i + 2] = 42;
    } else if (r <= 3 && g <= 3 && b <= 3) {
      data[i] = 37; data[i + 1] = 99; data[i + 2] = 235;
    }
  }
}

/* ── F6.6b: Hitung RGB Parade & Luma Waveform dari Kanvas ── */
export function hitungParadeDanWaveform(kanvas, kolom = 60, baris = 36) {
  const sw = Math.min(120, kanvas.width || 1);
  const sh = Math.min(72, kanvas.height || 1);
  const tmp = document.createElement('canvas');
  tmp.width = sw; tmp.height = sh;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  if (!tctx) return null;
  tctx.drawImage(kanvas, 0, 0, sw, sh);
  const d = tctx.getImageData(0, 0, sw, sh).data;

  const size = kolom * baris;
  const rGrid = new Uint16Array(size);
  const gGrid = new Uint16Array(size);
  const bGrid = new Uint16Array(size);
  const lGrid = new Uint16Array(size);
  let maxRgb = 1, maxL = 1;

  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4;
      const col = Math.min(kolom - 1, Math.floor((x / sw) * kolom));
      const rRow = Math.min(baris - 1, Math.floor((d[i] / 255) * (baris - 1)));
      const gRow = Math.min(baris - 1, Math.floor((d[i + 1] / 255) * (baris - 1)));
      const bRow = Math.min(baris - 1, Math.floor((d[i + 2] / 255) * (baris - 1)));
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const lRow = Math.min(baris - 1, Math.floor((lum / 255) * (baris - 1)));

      const ri = rRow * kolom + col;
      const gi = gRow * kolom + col;
      const bi = bRow * kolom + col;
      const li = lRow * kolom + col;
      if (++rGrid[ri] > maxRgb) maxRgb = rGrid[ri];
      if (++gGrid[gi] > maxRgb) maxRgb = gGrid[gi];
      if (++bGrid[bi] > maxRgb) maxRgb = bGrid[bi];
      if (++lGrid[li] > maxL) maxL = lGrid[li];
    }
  }
  return { kolom, baris, rGrid, gGrid, bGrid, lGrid, maxRgb, maxL };
}

/* ── F6.6c: Color Inspector — Konversi RGB ke info HEX / RGB / HSL lengkap ── */
export function rgbKeInfoWarna(r, g, b) {
  const R = jepit(Math.round(r), 0, 255);
  const G = jepit(Math.round(g), 0, 255);
  const B = jepit(Math.round(b), 0, 255);
  const hex = '#' + [R, G, B].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  const [h, s, l] = rgbKeHsl(R / 255, G / 255, B / 255);
  const hDeg = Math.round(((h % 360) + 360) % 360);
  const sPct = Math.round(s * 100);
  const lPct = Math.round(l * 100);
  return {
    r: R, g: G, b: B,
    hex,
    h: hDeg, s: sPct, l: lPct,
    rgbTeks: `RGB(${R}, ${G}, ${B})`,
    hslTeks: `HSL(${hDeg}°, ${sPct}%, ${lPct}%)`,
  };
}

/* ════════════════════════════════════════════════════════════════
   FASE 6 GELOMBANG 2: MASKING & RETOUCH KELAS STUDIO (F6.7–F6.9)
   ════════════════════════════════════════════════════════════════ */

export function parseHexRgb(hex) {
  const s = String(hex || '#3b82f6').replace('#', '');
  if (s.length !== 6) return [59, 130, 246];
  return [
    parseInt(s.slice(0, 2), 16) || 0,
    parseInt(s.slice(2, 4), 16) || 0,
    parseInt(s.slice(4, 6), 16) || 0,
  ];
}

function smoothstep01(t) {
  const u = jepit(t, 0, 1);
  return u * u * (3 - 2 * u);
}

/* ── F6.7: Luminance Range Mask & Color Range Mask ── */
export function hitungBobotMaskerRentang(r, g, b, m, rgbTarget = null) {
  let w = 0;
  if (m.jenis === 'luminance') {
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 2.55; /* 0..100 */
    const lMin = m.lMin ?? 60;
    const lMax = Math.max(lMin, m.lMax ?? 100);
    const halus = Math.max(1, m.lHalus ?? 16);
    if (lum >= lMin && lum <= lMax) {
      w = 1;
    } else if (lum < lMin) {
      w = 1 - smoothstep01((lMin - lum) / halus);
    } else {
      w = 1 - smoothstep01((lum - lMax) / halus);
    }
  } else if (m.jenis === 'color') {
    const [tr, tg, tb] = rgbTarget || parseHexRgb(m.cTarget);
    const rmean = (r + tr) * 0.5;
    const dr = r - tr, dg = g - tg, db = b - tb;
    const dist = Math.sqrt(
      (2 + rmean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rmean) / 256) * db * db
    ) / 7.65; /* ~0..100 */
    const rentang = m.cRentang ?? 34;
    const halus = Math.max(2, m.cHalus ?? 18);
    if (dist <= rentang) w = 1;
    else if (dist < rentang + halus) w = 1 - smoothstep01((dist - rentang) / halus);
    else w = 0;
  }
  return m.balik ? 1 - w : w;
}

/* ── F6.8: Kuas Retouch Pro (Dodge, Burn, Soft Skin, Detail Brush, Red-Eye Fix) ── */
export function terapkanRetouchProData(data, salin, w, h, r) {
  const minSisi = Math.min(w, h);
  const rad = Math.max(2, Math.round(((r.ukuran ?? 7) / 100) * minSisi * 0.5));
  const lembut = jepit((r.lembut ?? 65) / 100, 0.05, 1);
  const opas = jepit((r.opasitas ?? 100) / 100, 0.1, 1);
  const titik = Array.isArray(r.titik) && r.titik.length ? r.titik : [[r.dx ?? 0.5, r.dy ?? 0.5]];

  /* Hitung bounding box sapuan agar proses bilateral/sharpen hanya berjalan di area yang disapu */
  let bx0 = w - 1, by0 = h - 1, bx1 = 0, by1 = 0;
  for (const [nx, ny] of titik) {
    const cx = Math.round(nx * w), cy = Math.round(ny * h);
    bx0 = Math.min(bx0, Math.max(0, cx - rad));
    by0 = Math.min(by0, Math.max(0, cy - rad));
    bx1 = Math.max(bx1, Math.min(w - 1, cx + rad));
    by1 = Math.max(by1, Math.min(h - 1, cy + rad));
  }
  if (bx1 < bx0 || by1 < by0) return;

  const bw = bx1 - bx0 + 1;
  const bh = by1 - by0 + 1;
  const peta = new Float32Array(bw * bh);
  const inti = rad * (1 - lembut * 0.85);
  const bentang = Math.max(1, rad - inti);

  for (const [nx, ny] of titik) {
    const cx = Math.round(nx * w), cy = Math.round(ny * h);
    const x0 = Math.max(bx0, cx - rad), x1 = Math.min(bx1, cx + rad);
    const y0 = Math.max(by0, cy - rad), y1 = Math.min(by1, cy + rad);
    for (let py = y0; py <= y1; py++) {
      const dy = py - cy;
      for (let px = x0; px <= x1; px++) {
        const dist = Math.hypot(px - cx, dy);
        if (dist > rad) continue;
        let a = 1;
        if (dist > inti) {
          const t = (dist - inti) / bentang;
          a = 0.5 * (1 + Math.cos(Math.PI * jepit(t, 0, 1)));
        }
        const pi = (py - by0) * bw + (px - bx0);
        if (a > peta[pi]) peta[pi] = a;
      }
    }
  }

  /* Ambil snapshot data saat ini sebagai sumber lokal agar sapuan berurutan menumpuk mulus */
  const snap = new Uint8ClampedArray(data);
  const jenis = r.jenis;

  for (let py = by0; py <= by1; py++) {
    for (let px = bx0; px <= bx1; px++) {
      const a0 = peta[(py - by0) * bw + (px - bx0)];
      if (a0 <= 0.004) continue;
      const a = a0 * opas;
      const i = (py * w + px) * 4;
      const sr = snap[i], sg = snap[i + 1], sb = snap[i + 2];

      if (jenis === 'dodge') {
        const k = 0.54 * a;
        const lift = v => {
          const n = v / 255;
          return jepit(Math.round((n + (1 - n) * (0.32 + 0.68 * n) * k) * 255), 0, 255);
        };
        data[i] = lift(sr); data[i + 1] = lift(sg); data[i + 2] = lift(sb);
      } else if (jenis === 'burn') {
        const f = 1 - 0.48 * a;
        data[i]     = jepit(Math.round(sr * f), 0, 255);
        data[i + 1] = jepit(Math.round(sg * f), 0, 255);
        data[i + 2] = jepit(Math.round(sb * f), 0, 255);
      } else if (jenis === 'redeye') {
        const avgGB = 0.5 * (sg + sb);
        const redness = sr / (avgGB + 1);
        /* Hanya netralkan piksel merah pupil & lindungi catchlight putih */
        if (sr > 55 && redness > 1.35 && Math.min(sg, sb) < 175) {
          const faktor = jepit((redness - 1.35) / 0.85, 0, 1) * a;
          const targetGelap = Math.round(avgGB * 0.52);
          data[i]     = jepit(Math.round(sr + (targetGelap - sr) * faktor), 0, 255);
          data[i + 1] = jepit(Math.round(sg + (targetGelap - sg) * faktor * 0.45), 0, 255);
          data[i + 2] = jepit(Math.round(sb + (targetGelap - sb) * faktor * 0.45), 0, 255);
        }
      } else if (jenis === 'skin') {
        /* Bilateral edge-preserving lokal 5×5 khusus area kuas: haluskan kulit, jaga tepi mata/bibir */
        const cL = 0.299 * sr + 0.587 * sg + 0.114 * sb;
        let sumR = 0, sumG = 0, sumB = 0, sumW = 0;
        const inv2Sig = 1 / (2 * 28 * 28);
        for (let dy = -2; dy <= 2; dy++) {
          const sy = jepit(py + dy, 0, h - 1);
          for (let dx = -2; dx <= 2; dx++) {
            const sx = jepit(px + dx, 0, w - 1);
            const si = (sy * w + sx) * 4;
            const tr = snap[si], tg = snap[si + 1], tb = snap[si + 2];
            const tL = 0.299 * tr + 0.587 * tg + 0.114 * tb;
            const dL = tL - cL;
            const wr = Math.exp(-(dL * dL) * inv2Sig);
            const ws = Math.exp(-(dx * dx + dy * dy) / 6.5);
            const wt = wr * ws;
            sumR += tr * wt; sumG += tg * wt; sumB += tb * wt; sumW += wt;
          }
        }
        if (sumW > 0) {
          const campur = a * 0.85;
          data[i]     = jepit(Math.round(sr + (sumR / sumW - sr) * campur), 0, 255);
          data[i + 1] = jepit(Math.round(sg + (sumG / sumW - sg) * campur), 0, 255);
          data[i + 2] = jepit(Math.round(sb + (sumB / sumW - sb) * campur), 0, 255);
        }
      } else if (jenis === 'detail') {
        /* Unsharp Mask mikro lokal 3×3 untuk pertajam mata/rambut/detail produk */
        let sR = 0, sG = 0, sB = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const sy = jepit(py + dy, 0, h - 1);
          for (let dx = -1; dx <= 1; dx++) {
            const sx = jepit(px + dx, 0, w - 1);
            const si = (sy * w + sx) * 4;
            sR += snap[si]; sG += snap[si + 1]; sB += snap[si + 2];
          }
        }
        const gain = 1.65 * a;
        data[i]     = jepit(Math.round(sr + (sr - sR / 9) * gain), 0, 255);
        data[i + 1] = jepit(Math.round(sg + (sg - sG / 9) * gain), 0, 255);
        data[i + 2] = jepit(Math.round(sb + (sb - sB / 9) * gain), 0, 255);
      }
    }
  }
}

/* ── F6.9: Liquify / Warp Mesh Non-Destruktif (Push, Bloat, Pinch, Reconstruct) ── */
export function terapkanLiquifyKeKanvas(kanvas, daftarLiquify) {
  if (!Array.isArray(daftarLiquify) || !daftarLiquify.length) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  if (w < 4 || h < 4) return;

  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const src = new Uint8ClampedArray(img.data);
  const dst = img.data;

  /* Grid displacement field beresolusi 64×64 (sangat cepat & mulus diinterpolasi bilinear) */
  const gw = Math.min(w, 64);
  const gh = Math.min(h, 64);
  const nGrid = gw * gh;
  const mapX = new Float32Array(nGrid);
  const mapY = new Float32Array(nGrid);
  for (let gy = 0; gy < gh; gy++) {
    const ny = gy / (gh - 1);
    for (let gx = 0; gx < gw; gx++) {
      const idx = gy * gw + gx;
      mapX[idx] = gx / (gw - 1);
      mapY[idx] = ny;
    }
  }

  const rasio = w / h;
  const skalaR = Math.min(1, rasio);
  for (const stroke of daftarLiquify) {
    const pts = stroke.titik;
    if (!pts || !pts.length) continue;
    const R = ((stroke.ukuran ?? 16) / 100) * 0.55 * skalaR;
    const R2 = R * R;
    const kuat = (stroke.kuat ?? 55) / 100;
    const mode = stroke.mode || 'push';

    if (mode === 'push') {
      if (pts.length < 2) continue;
      for (let s = 1; s < pts.length; s++) {
        const [x0, y0] = pts[s - 1];
        const [x1, y1] = pts[s];
        const vx = x1 - x0;
        const vy = y1 - y0;
        if (Math.hypot(vx, vy) < 1e-4) continue;
        for (let gy = 0; gy < gh; gy++) {
          const py = gy / (gh - 1);
          const dy = py - y1;
          if (Math.abs(dy) > R) continue;
          for (let gx = 0; gx < gw; gx++) {
            const px = gx / (gw - 1);
            const dx = (px - x1) * rasio;
            const d2 = dx * dx + dy * dy;
            if (d2 >= R2) continue;
            const f = 1 - d2 / R2;
            const wgt = f * f * kuat * 0.9;
            const idx = gy * gw + gx;
            /* Inverse mapping: dorong piksel ke arah (vx,vy) -> ambil sampel dari arah berlawanan */
            mapX[idx] = jepit(mapX[idx] - vx * wgt, 0, 1);
            mapY[idx] = jepit(mapY[idx] - vy * wgt, 0, 1);
          }
        }
      }
    } else {
      /* Bloat, Pinch, atau Reconstruct di setiap titik stroke */
      const langkah = Math.max(1, Math.floor(pts.length / 24));
      for (let s = 0; s < pts.length; s += langkah) {
        const [cx, cy] = pts[s];
        for (let gy = 0; gy < gh; gy++) {
          const py = gy / (gh - 1);
          const dy = py - cy;
          if (Math.abs(dy) > R) continue;
          for (let gx = 0; gx < gw; gx++) {
            const px = gx / (gw - 1);
            const dxRaw = px - cx;
            const dx = dxRaw * rasio;
            const d2 = dx * dx + dy * dy;
            if (d2 >= R2) continue;
            const f = 1 - d2 / R2;
            const idx = gy * gw + gx;
            if (mode === 'reconstruct') {
              const t = jepit(f * kuat * 0.78, 0, 1);
              mapX[idx] += (px - mapX[idx]) * t;
              mapY[idx] += (py - mapY[idx]) * t;
            } else {
              /* Bloat (-): tarik sampel dari dekat pusat agar gambar membesar; Pinch (+): dorong dari tepi agar mengecil */
              const tanda = mode === 'bloat' ? -1 : 1;
              const amp = tanda * jepit(0.38 * f * kuat, 0, 0.55);
              mapX[idx] = jepit(mapX[idx] + dxRaw * amp, 0, 1);
              mapY[idx] = jepit(mapY[idx] + dy * amp, 0, 1);
            }
          }
        }
      }
    }
  }

  /* Interpolasi bilinear dari grid displacement -> piksel kanvas output */
  const sw1 = w - 1, sh1 = h - 1;
  const gw1 = gw - 1, gh1 = gh - 1;
  for (let y = 0; y < h; y++) {
    const gyF = (y / sh1) * gh1;
    const gy0 = Math.min(gh1, gyF | 0);
    const gy1 = Math.min(gh1, gy0 + 1);
    const fyG = gyF - gy0;
    const row0 = gy0 * gw, row1 = gy1 * gw;

    for (let x = 0; x < w; x++) {
      const gxF = (x / sw1) * gw1;
      const gx0 = Math.min(gw1, gxF | 0);
      const gx1 = Math.min(gw1, gx0 + 1);
      const fxG = gxF - gx0;

      const wg00 = (1 - fxG) * (1 - fyG), wg10 = fxG * (1 - fyG);
      const wg01 = (1 - fxG) * fyG,       wg11 = fxG * fyG;
      const uNorm = mapX[row0 + gx0] * wg00 + mapX[row0 + gx1] * wg10 + mapX[row1 + gx0] * wg01 + mapX[row1 + gx1] * wg11;
      const vNorm = mapY[row0 + gx0] * wg00 + mapY[row0 + gx1] * wg10 + mapY[row1 + gx0] * wg01 + mapY[row1 + gx1] * wg11;

      const u = jepit(uNorm * sw1, 0, sw1);
      const v = jepit(vNorm * sh1, 0, sh1);
      const x0 = u | 0, y0 = v | 0;
      const x1 = x0 < sw1 ? x0 + 1 : sw1;
      const y1 = y0 < sh1 ? y0 + 1 : sh1;
      const fx = u - x0, fy = v - y0;
      const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy,       w11 = fx * fy;
      const i00 = (y0 * w + x0) * 4, i10 = (y0 * w + x1) * 4;
      const i01 = (y1 * w + x0) * 4, i11 = (y1 * w + x1) * 4;
      const di = (y * w + x) * 4;
      dst[di]     = (src[i00]     * w00 + src[i10]     * w10 + src[i01]     * w01 + src[i11]     * w11) + 0.5;
      dst[di + 1] = (src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11) + 0.5;
      dst[di + 2] = (src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11) + 0.5;
      dst[di + 3] = (src[i00 + 3] * w00 + src[i10 + 3] * w10 + src[i01 + 3] * w01 + src[i11 + 3] * w11) + 0.5;
    }
  }
  ctx.putImageData(img, 0, 0);
}

