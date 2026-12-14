/* Fase 7 Bagian 1 — Mesin Darkroom & Film Kelas Flagship (100% Lokal, 0 MB):
   - F7.1: Point Color Pro (Lightroom-style — jarak perseptual CIE Lab ΔE, hingga 6 warna target bebas)
   - F7.2: Real Film Emulation — True Halation (Cinestill 800T / Vision3) & Organic 3-Layer Film Grain
   - F7.3: Frequency Separation Retouch (Photoshop Beauty — Low Freq ratakan warna kulit + High Freq jaga pori) */

import { parseHexRgb } from './darkroom-pro.js?v=20261214223922';
import { dekodeMaskerKompak, skalaMaskerBilinear } from './ai-subjek.js?v=20261214223922';

const jepit = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));

/* ── Konversi Cepat sRGB -> CIE Lab (D65) & HSL ── */
function srgbKeLin(u) {
  const x = u / 255;
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

function fLab(t) {
  return t > 0.008856 ? Math.cbrt(t) : (7.787 * t + 16 / 116);
}

export function rgbKeLab(r, g, b) {
  const rl = srgbKeLin(r), gl = srgbKeLin(g), bl = srgbKeLin(b);
  const x = (0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / 0.95047;
  const y = (0.2126729 * rl + 0.7151522 * gl + 0.0721750 * bl);
  const z = (0.0193339 * rl + 0.1191920 * gl + 0.9503041 * bl) / 1.08883;
  const fx = fLab(x), fy = fLab(y), fz = fLab(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function rgbKeHsl(r, g, b) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return [h, s, l];
}

function hslKeRgb(h, s, l) {
  h = ((h % 1) + 1) % 1;
  s = jepit(s, 0, 1);
  l = jepit(l, 0, 1);
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const k = t => {
    t = ((t % 1) + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 0.5) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [Math.round(k(h + 1 / 3) * 255), Math.round(k(h) * 255), Math.round(k(h - 1 / 3) * 255)];
}

function smoothstep(edge0, edge1, x) {
  const t = jepit((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/* ════════════════════════════════════════════════════════════════
   F7.1: POINT COLOR PRO (LIGHTROOM-STYLE — CIE LAB ΔE PRESISI)
   ════════════════════════════════════════════════════════════════ */

export function terapkanPointColorData(data, w, h, daftarPointColor) {
  if (!Array.isArray(daftarPointColor) || !daftarPointColor.length) return;
  const aktif = [];
  for (const pc of daftarPointColor) {
    if (!pc || pc.aktif === false) continue;
    const dh = Number(pc.hue) || 0;
    const ds = Number(pc.sat) || 0;
    const dl = Number(pc.lum) || 0;
    if (dh === 0 && ds === 0 && dl === 0) continue;
    const [tr, tg, tb] = parseHexRgb(pc.target || '#ef4444');
    const [tL, ta, tbL] = rgbKeLab(tr, tg, tb);
    const rentang = jepit(pc.rentang ?? 42, 10, 100);
    /* Radius perseptual CIE Lab: kromatik penuh, L diberi bobot 0.42 agar area terang/bayangan ikut alami */
    const radMaks = 10 + rentang * 0.58;
    const radInti = radMaks * 0.30;
    aktif.push({ tL, ta, tbL, radMaks, radInti, dh: dh / 360, ds: ds / 100, dl: dl / 100 });
  }
  if (!aktif.length) return;

  const n = w * h * 4;
  for (let i = 0; i < n; i += 4) {
    let r = data[i], g = data[i + 1], b = data[i + 2];
    const [L, a, bL] = rgbKeLab(r, g, b);

    let ubah = false;
    let totalDh = 0, totalDs = 0, totalDl = 0;
    for (let k = 0; k < aktif.length; k++) {
      const p = aktif[k];
      const dL = (L - p.tL) * 0.42;
      const da = a - p.ta;
      const db = bL - p.tbL;
      const dist = Math.sqrt(dL * dL + da * da + db * db);
      if (dist >= p.radMaks) continue;
      const wgt = 1 - smoothstep(p.radInti, p.radMaks, dist);
      if (wgt <= 0.005) continue;
      ubah = true;
      totalDh += p.dh * wgt;
      totalDs += p.ds * wgt;
      totalDl += p.dl * wgt;
    }

    if (!ubah) continue;
    const [H, S, Lh] = rgbKeHsl(r, g, b);
    const nH = H + totalDh;
    const nS = totalDs >= 0 ? S + (1 - S) * totalDs : S * (1 + totalDs);
    const nL = totalDl >= 0 ? Lh + (1 - Lh) * totalDl * 0.65 : Lh * (1 + totalDl * 0.65);
    const [nr, ng, nb] = hslKeRgb(nH, nS, nL);
    data[i] = nr; data[i + 1] = ng; data[i + 2] = nb;
  }
}

/* ════════════════════════════════════════════════════════════════
   F7.2: REAL FILM EMULATION — TRUE HALATION & ORGANIC 3-LAYER GRAIN
   ════════════════════════════════════════════════════════════════ */

function blurFloat1Kanal(src, w, h, radius) {
  const r = Math.max(1, Math.min(28, Math.round(radius)));
  const diam = r * 2 + 1;
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -r; k <= r; k++) sum += src[row + jepit(k, 0, w - 1)];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / diam;
      sum += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -r; k <= r; k++) sum += tmp[jepit(k, 0, h - 1) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / diam;
      sum += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/**
 * True Optical Film Halation (Cinestill 800T / Kodak Vision3):
 * Mendeteksi cahaya terang di atas ambang -> pancaran dua-lapis (inti oranye-merah dekat + aura merah lebar)
 * -> komposit Optical Screen Blend.
 */
export function terapkanHalationData(data, w, h, kuatPct = 0, ambang = 205, radiusPct = 10) {
  const kuat = jepit(kuatPct, 0, 100) / 100;
  if (kuat <= 0.005 || !w || !h) return;

  const thr = jepit(ambang, 150, 250) / 255;
  const span = Math.max(0.05, 1 - thr);
  const n = w * h;
  const peta = new Float32Array(n);
  let adaCahaya = false;

  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
    if (lum > thr) {
      const ex = (lum - thr) / span;
      peta[p] = ex * ex;
      adaCahaya = true;
    }
  }
  if (!adaCahaya) return;

  const rDasar = Math.max(2, Math.round((jepit(radiusPct, 2, 24) / 100) * Math.min(w, h) * 0.25));
  const inti = blurFloat1Kanal(blurFloat1Kanal(peta, w, h, rDasar), w, h, Math.max(1, Math.round(rDasar * 0.7)));
  const aura = blurFloat1Kanal(inti, w, h, Math.min(28, Math.round(rDasar * 1.8)));

  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const hInti = inti[p];
    const hAura = aura[p];
    const tot = (hInti * 0.65 + hAura * 1.15) * kuat;
    if (tot <= 0.002) continue;

    /* Spektrum halasi film: merah kuat di aura jauh, sedikit oranye di inti dekat */
    const haloR = jepit(tot * 1.35, 0, 0.92);
    const haloG = jepit((hInti * 0.36 + hAura * 0.18) * kuat, 0, 0.55);
    const haloB = jepit(hInti * 0.08 * kuat, 0, 0.20);

    /* Optical Screen Blend: 1 - (1 - dst) * (1 - halo) */
    const dr = data[i] / 255, dg = data[i + 1] / 255, db = data[i + 2] / 255;
    data[i]     = Math.round((1 - (1 - dr) * (1 - haloR)) * 255);
    data[i + 1] = Math.round((1 - (1 - dg) * (1 - haloG)) * 255);
    data[i + 2] = Math.round((1 - (1 - db) * (1 - haloB)) * 255);
  }
}

/* Hash noise deterministik cepat (-1..+1) berbasis koordinat 2D */
function hashNoise(x, y, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  return (h / 2147483648) - 1;
}

/**
 * Organic 3-Layer Film Grain (Dehancer-style):
 * - 3 skala butiran (halus, clumped sedang, emulsi kasar)
 * - Kurva kepadatan tonal film (maksimal di midtone/bayangan bawah, bersih di putih & hitam pekat)
 * - Opsi Chromatic Dye Clouds (`warnaPct`: 0 = perak B&W, 100 = awan warna C-41 R/G/B)
 */
export function terapkanGrainFilmOrganikData(data, w, h, kuatPct = 0, ukuran = 2, warnaPct = 35) {
  const kuat = jepit(kuatPct, 0, 100) / 100;
  if (kuat <= 0.005 || !w || !h) return;

  const uk = jepit(ukuran, 1, 4);
  const warna = jepit(warnaPct, 0, 100) / 100;
  const amp = kuat * 46;
  const s2 = Math.max(1, Math.round(uk));
  const s3 = Math.max(2, Math.round(uk * 2));

  for (let y = 0; y < h; y++) {
    const y2 = (y / s2) | 0, y3 = (y / s3) | 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;

      /* Kurva kepadatan tonal: puncak di L ≈ 0.38, melandai ke 0 di hitam murni (0) & putih murni (1) */
      const density = Math.pow(4 * lum * (1 - lum), 0.72) * (1.18 - 0.35 * lum);
      if (density <= 0.02) continue;

      const x2 = (x / s2) | 0, x3 = (x / s3) | 0;
      const gHalus = hashNoise(x, y, 11);
      const gSedang = hashNoise(x2, y2, 23);
      const gKasar = hashNoise(x3, y3, 37);
      const mono = (gHalus * 0.45 + gSedang * 0.38 + gKasar * 0.17) * amp * density;

      if (warna <= 0.02) {
        data[i]     = jepit(Math.round(data[i] + mono), 0, 255);
        data[i + 1] = jepit(Math.round(data[i + 1] + mono), 0, 255);
        data[i + 2] = jepit(Math.round(data[i + 2] + mono), 0, 255);
      } else {
        const cr = hashNoise(x2, y2, 53) * amp * density * warna * 0.55;
        const cg = hashNoise(x2, y2, 71) * amp * density * warna * 0.45;
        const cb = hashNoise(x2, y2, 97) * amp * density * warna * 0.65;
        data[i]     = jepit(Math.round(data[i] + mono + cr), 0, 255);
        data[i + 1] = jepit(Math.round(data[i + 1] + mono + cg), 0, 255);
        data[i + 2] = jepit(Math.round(data[i + 2] + mono + cb), 0, 255);
      }
    }
  }
}

/* ════════════════════════════════════════════════════════════════
   F7.3: FREQUENCY SEPARATION RETOUCH (PHOTOSHOP BEAUTY)
   ════════════════════════════════════════════════════════════════ */

function skorKulitHalus(r, g, b) {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  if (y < 48 || cb < 75 || cb > 128 || cr < 133 || cr > 179 || !(r > g + 6 && r > b + 14)) return 0;
  const dc = Math.hypot((cb - 105) / 22, (cr - 152) / 20);
  return jepit(1 - dc * 0.65, 0, 1);
}

/**
 * Frequency Separation:
 * 1. Hitung Low Frequency dasar (L0 = Gaussian halus radius kecil) -> High Frequency H = I - L0 (pori & detail!)
 * 2. Hitung Low Frequency rata-warna (L_rata = Bilateral edge-preserving radius lebar -> ratakan noda/bayangan tanpa merusak tepi mata/bibir!)
 * 3. Rekonstruksi: Out = mix(L0, L_rata, ratakan) + H * (1 + tekstur)
 */
export function terapkanFrequencySeparationData(data, w, h, opsi = {}) {
  const ratakan = jepit(opsi.ratakan || 0, 0, 100) / 100;
  const tekstur = jepit(opsi.tekstur || 0, -50, 100) / 100;
  if (ratakan <= 0.005 && Math.abs(tekstur) <= 0.005) return;
  if (w < 4 || h < 4) return;

  const n = w * h;
  const rCh = new Float32Array(n), gCh = new Float32Array(n), bCh = new Float32Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    rCh[p] = data[i]; gCh[p] = data[i + 1]; bCh[p] = data[i + 2];
  }

  /* 1. Low Frequency pemisah pori (radius 2..4 px sesuai resolusi) */
  const radPori = Math.max(2, Math.min(5, Math.round(Math.min(w, h) * 0.008)));
  const l0R = blurFloat1Kanal(rCh, w, h, radPori);
  const l0G = blurFloat1Kanal(gCh, w, h, radPori);
  const l0B = blurFloat1Kanal(bCh, w, h, radPori);

  /* 2. Low Frequency perata warna kulit (edge-preserving radius lebih lebar) */
  const radWarna = Math.max(radPori + 2, Math.min(14, Math.round(Math.min(w, h) * 0.025)));
  const lRataR = ratakan > 0.005 ? blurFloat1Kanal(l0R, w, h, radWarna) : l0R;
  const lRataG = ratakan > 0.005 ? blurFloat1Kanal(l0G, w, h, radWarna) : l0G;
  const lRataB = ratakan > 0.005 ? blurFloat1Kanal(l0B, w, h, radWarna) : l0B;

  /* 3. Masker kulit (opsional dari aiKulitMask, atau deteksi kulit adaptif bila !seluruhFoto) */
  let maskAlpha = null;
  if (!opsi.seluruhFoto && opsi.aiKulitMask) {
    const m = dekodeMaskerKompak(opsi.aiKulitMask);
    if (m) maskAlpha = skalaMaskerBilinear(m.data, m.w, m.h, w, h);
  }

  const skalaH = 1 + tekstur;
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    let wMask = 1;
    if (!opsi.seluruhFoto) {
      wMask = maskAlpha ? (maskAlpha[p] / 255) : skorKulitHalus(rCh[p], gCh[p], bCh[p]);
      if (wMask <= 0.02) continue;
    }

    /* Proteksi tepi kontras besar (alis/mata/bibir) pada Low Frequency agar tidak luntur */
    const bedaLow = Math.abs(l0R[p] - lRataR[p]) + Math.abs(l0G[p] - lRataG[p]) + Math.abs(l0B[p] - lRataB[p]);
    const proteksiTepi = Math.exp(-(bedaLow * bedaLow) / (2 * 62 * 62));
    const kLow = ratakan * proteksiTepi * wMask;

    /* High Frequency (pori & detail halus murni) tetap terjaga atau dipertajam! */
    const hR = rCh[p] - l0R[p];
    const hG = gCh[p] - l0G[p];
    const hB = bCh[p] - l0B[p];
    const kHigh = 1 + (skalaH - 1) * wMask;

    const baseR = l0R[p] * (1 - kLow) + lRataR[p] * kLow;
    const baseG = l0G[p] * (1 - kLow) + lRataG[p] * kLow;
    const baseB = l0B[p] * (1 - kLow) + lRataB[p] * kLow;

    data[i]     = jepit(Math.round(baseR + hR * kHigh), 0, 255);
    data[i + 1] = jepit(Math.round(baseG + hG * kHigh), 0, 255);
    data[i + 2] = jepit(Math.round(baseB + hB * kHigh), 0, 255);
  }
}
