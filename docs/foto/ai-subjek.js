/* F6.20 — Segmentasi Subjek AI Lokal (RMBG-1.4 ONNX On-Demand + Mesin Cadangan Instan 0 MB)
   Membuka 4 fitur non-destruktif sekaligus:
   1. Hapus & Ganti Latar 1-Ketuk (Transparan PNG, Warna Solid/Pas Foto, Gradien Estetik)
   2. Portrait Bokeh Otomatis AI (buramkan latar mengikuti kontur subjek)
   3. Auto Subject Mask & Auto Background Mask di tab Selektif (termasuk Color Pop Subjek)
   4. Teks di Belakang Subjek (Depth Text) di tab Teks */

import { GRADIEN_BINGKAI } from './logika.js?v=20261215054346';
import { ambilAtauBuatSesiOnnx } from './ai-manajer.js?v=20261215054346';
import { terapkanBayanganKontakDanJatuhData } from './komposit-pro.js?v=20261215054346';

const jepit = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));

/* Cache hasil dekode masker supaya render ulang 60 FPS saat geser slider tanpa dekode berulang */
const cacheDekode = new Map();
const MAKS_CACHE_DEKODE = 12;

/* ── Serialisasi Masker Ringkas & Deterministik (`hm1:<w>x<h>:<base64>`) ── */

function u8KeBase64(u8) {
  if (typeof Buffer !== 'undefined') return Buffer.from(u8).toString('base64');
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) {
    bin += String.fromCharCode(...u8.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64KeU8(b64) {
  if (typeof Buffer !== 'undefined') return new Uint8ClampedArray(Buffer.from(b64, 'base64'));
  const bin = atob(b64);
  const out = new Uint8ClampedArray(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function enkodeMaskerKompak(maskObj, maksSisi = 224) {
  if (!maskObj || !maskObj.data || !maskObj.w || !maskObj.h) return '';
  let w = maskObj.w, h = maskObj.h, src = maskObj.data;
  if (Math.max(w, h) > maksSisi) {
    const sk = maksSisi / Math.max(w, h);
    const nw = Math.max(8, Math.round(w * sk));
    const nh = Math.max(8, Math.round(h * sk));
    src = skalaMaskerBilinear(src, w, h, nw, nh);
    w = nw; h = nh;
  }
  return `hm1:${w}x${h}:${u8KeBase64(src)}`;
}

export function dekodeMaskerKompak(str) {
  if (typeof str !== 'string' || !str.startsWith('hm1:')) return null;
  if (cacheDekode.has(str)) return cacheDekode.get(str);
  const m = str.match(/^hm1:(\d+)x(\d+):(.+)$/);
  if (!m) return null;
  const w = Number(m[1]), h = Number(m[2]);
  if (!w || !h || w > 1024 || h > 1024) return null;
  try {
    const data = base64KeU8(m[3]);
    if (data.length !== w * h) return null;
    const obj = { w, h, data };
    if (cacheDekode.size >= MAKS_CACHE_DEKODE) {
      const firstKey = cacheDekode.keys().next().value;
      if (firstKey) cacheDekode.delete(firstKey);
    }
    cacheDekode.set(str, obj);
    return obj;
  } catch {
    return null;
  }
}

export function skalaMaskerBilinear(src, sw, sh, dw, dh) {
  if (sw === dw && sh === dh) return new Uint8ClampedArray(src);
  const out = new Uint8ClampedArray(dw * dh);
  const rx = sw > 1 ? (sw - 1) / Math.max(1, dw - 1) : 0;
  const ry = sh > 1 ? (sh - 1) / Math.max(1, dh - 1) : 0;
  for (let y = 0; y < dh; y++) {
    const fy = y * ry;
    const y0 = Math.floor(fy), y1 = Math.min(sh - 1, y0 + 1);
    const ty = fy - y0;
    const r0 = y0 * sw, r1 = y1 * sw;
    for (let x = 0; x < dw; x++) {
      const fx = x * rx;
      const x0 = Math.floor(fx), x1 = Math.min(sw - 1, x0 + 1);
      const tx = fx - x0;
      const v00 = src[r0 + x0], v10 = src[r0 + x1];
      const v01 = src[r1 + x0], v11 = src[r1 + x1];
      const top = v00 + (v10 - v00) * tx;
      const bot = v01 + (v11 - v01) * tx;
      out[y * dw + x] = Math.round(top + (bot - top) * ty);
    }
  }
  return out;
}

/* ── Operasi Morfologi & Penghalusan Tepi Alpha ── */

function koreksiTepiMasker(mask, w, h, koreksi) {
  const langkah = Math.min(6, Math.abs(Math.round(koreksi || 0)));
  if (!langkah) return mask;
  const perluas = koreksi > 0;
  let cur = new Uint8ClampedArray(mask);
  let nxt = new Uint8ClampedArray(w * h);
  for (let it = 0; it < langkah; it++) {
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - 1), y1 = Math.min(h - 1, y + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - 1), x1 = Math.min(w - 1, x + 1);
        let best = perluas ? 0 : 255;
        for (let ny = y0; ny <= y1; ny++) {
          const row = ny * w;
          for (let nx = x0; nx <= x1; nx++) {
            const v = cur[row + nx];
            if (perluas) { if (v > best) best = v; }
            else { if (v < best) best = v; }
          }
        }
        nxt[y * w + x] = best;
      }
    }
    const tmp = cur; cur = nxt; nxt = tmp;
  }
  return cur;
}

function blurMaskerBox(mask, w, h, radius) {
  const r = Math.min(18, Math.max(0, Math.round(radius || 0)));
  if (!r) return mask;
  const tmp = new Float32Array(w * h);
  const out = new Uint8ClampedArray(w * h);
  const diam = r * 2 + 1;
  /* Horizontal */
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -r; k <= r; k++) sum += mask[row + jepit(k, 0, w - 1)];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / diam;
      sum += mask[row + Math.min(w - 1, x + r + 1)] - mask[row + Math.max(0, x - r)];
    }
  }
  /* Vertikal */
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -r; k <= r; k++) sum += tmp[jepit(k, 0, h - 1) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = Math.round(jepit(sum / diam, 0, 255));
      sum += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/* ── Mesin 1 (Utama): Inferensi ONNX RMBG-1.4 On-Demand ── */

export async function deteksiMaskerSubjekOnnx(sumber, onProgress = null) {
  const t0 = Date.now();
  const { ort, sesi } = await ambilAtauBuatSesiOnnx('rmbg-1.4', onProgress);

  const sw = sumber.naturalWidth || sumber.width || 0;
  const sh = sumber.naturalHeight || sumber.height || 0;
  if (!sw || !sh) throw new Error('Sumber gambar kosong');

  /* Adaptasi ukuran input agar tetap cepat & aman RAM di HP kelas menengah */
  const memGb = (typeof navigator !== 'undefined' && Number(navigator.deviceMemory)) || 6;
  const S = memGb <= 4 ? 512 : 1024;

  onProgress?.({ fase: 'proses', persen: 60, label: 'Mendeteksi subjek AI...' });

  const tmp = document.createElement('canvas');
  tmp.width = S; tmp.height = S;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sumber, 0, 0, S, S);
  const rgba = ctx.getImageData(0, 0, S, S).data;

  /* Pre-process RMBG-1.4: NCHW Float32, (rgb/255 - 0.5) */
  const nPix = S * S;
  const tensorData = new Float32Array(3 * nPix);
  for (let i = 0, p = 0; p < nPix; p++, i += 4) {
    tensorData[p] = rgba[i] / 255 - 0.5;
    tensorData[nPix + p] = rgba[i + 1] / 255 - 0.5;
    tensorData[2 * nPix + p] = rgba[i + 2] / 255 - 0.5;
  }

  const inputName = sesi.inputNames?.[0] || 'input';
  const inputTensor = new ort.Tensor('float32', tensorData, [1, 3, S, S]);
  const hasil = await sesi.run({ [inputName]: inputTensor });

  const outName = sesi.outputNames?.[0] || Object.keys(hasil)[0];
  const outTensor = hasil[outName];
  const outData = outTensor?.data;
  const dims = outTensor?.dims || [1, 1, S, S];
  const oh = dims[dims.length - 2] || S;
  const ow = dims[dims.length - 1] || S;
  if (!outData || outData.length < ow * oh) throw new Error('Output tensor AI tidak valid');

  let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < ow * oh; i++) {
    const v = outData[i];
    if (v < mn) mn = v;
    if (v > mx) mx = v;
  }
  const span = Math.max(1e-6, mx - mn);
  const maskSq = new Uint8ClampedArray(ow * oh);
  for (let i = 0; i < ow * oh; i++) {
    maskSq[i] = Math.round(jepit((outData[i] - mn) / span, 0, 1) * 255);
  }

  /* Kembalikan ke proporsi asli (maks sisi 224 px untuk penyimpanan resep yang ringan & tajam) */
  const sk = Math.min(1, 224 / Math.max(sw, sh));
  const fw = Math.max(16, Math.round(sw * sk));
  const fh = Math.max(16, Math.round(sh * sk));
  const maskFinal = skalaMaskerBilinear(maskSq, ow, oh, fw, fh);

  onProgress?.({ fase: 'proses', persen: 100, label: 'Selesai' });
  return {
    w: fw,
    h: fh,
    data: maskFinal,
    mesin: 'onnx-rmbg',
    waktuMs: Date.now() - t0,
  };
}

/* ── Mesin 2 (Cadangan Instan 0 MB): CIE Lab Multi-Seed Border Graph + Saliency Matting ── */

function rgbKeLab(r, g, b) {
  let rl = r / 255, gl = g / 255, bl = b / 255;
  rl = rl > 0.04045 ? Math.pow((rl + 0.055) / 1.055, 2.4) : rl / 12.92;
  gl = gl > 0.04045 ? Math.pow((gl + 0.055) / 1.055, 2.4) : gl / 12.92;
  bl = bl > 0.04045 ? Math.pow((bl + 0.055) / 1.055, 2.4) : bl / 12.92;
  let x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  let y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750);
  let z = (rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041) / 1.08883;
  const f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x), fy = f(y), fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function deteksiMaskerSubjekLokal(sumber) {
  const t0 = Date.now();
  const sw = sumber.naturalWidth || sumber.width || 0;
  const sh = sumber.naturalHeight || sumber.height || 0;
  if (!sw || !sh) return { w: 16, h: 16, data: new Uint8ClampedArray(256), mesin: 'lokal-saliency', waktuMs: 0 };

  const sk = Math.min(1, 144 / Math.max(sw, sh));
  const w = Math.max(16, Math.round(sw * sk));
  const h = Math.max(16, Math.round(sh * sk));

  const tmp = document.createElement('canvas');
  tmp.width = w; tmp.height = h;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sumber, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;

  const n = w * h;
  const labL = new Float32Array(n);
  const labA = new Float32Array(n);
  const labB = new Float32Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const [L, a, b] = rgbKeLab(d[i], d[i + 1], d[i + 2]);
    labL[p] = L; labA[p] = a; labB[p] = b;
  }

  /* 1. Kumpulkan sampel piksel latar dari pita tepi foto (atas, kiri, kanan, + pojok bawah) */
  const pita = Math.max(2, Math.round(Math.min(w, h) * 0.06));
  const sampel = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const diTepiAtas = y < pita;
      const diTepiSamping = x < pita || x >= w - pita;
      const diPojokBawah = y >= h - pita && (x < w * 0.22 || x > w * 0.78);
      if (diTepiAtas || diTepiSamping || diPojokBawah) {
        sampel.push(y * w + x);
      }
    }
  }

  /* 2. Klasterisasi warna latar (K=6 K-Means ringan di CIE Lab) */
  const K = Math.min(6, Math.max(1, sampel.length));
  const cL = new Float32Array(K), cA = new Float32Array(K), cB = new Float32Array(K);
  for (let k = 0; k < K; k++) {
    const idx = sampel[Math.floor((k * sampel.length) / K)];
    cL[k] = labL[idx]; cA[k] = labA[idx]; cB[k] = labB[idx];
  }
  const sL = new Float64Array(K), sA = new Float64Array(K), sB = new Float64Array(K), cnt = new Int32Array(K);
  for (let it = 0; it < 4; it++) {
    sL.fill(0); sA.fill(0); sB.fill(0); cnt.fill(0);
    for (let si = 0; si < sampel.length; si++) {
      const p = sampel[si];
      let bk = 0, bd = Infinity;
      for (let k = 0; k < K; k++) {
        const dL = labL[p] - cL[k], dA = labA[p] - cA[k], dB = labB[p] - cB[k];
        const dist = dL * dL + dA * dA + dB * dB;
        if (dist < bd) { bd = dist; bk = k; }
      }
      sL[bk] += labL[p]; sA[bk] += labA[p]; sB[bk] += labB[p]; cnt[bk]++;
    }
    for (let k = 0; k < K; k++) {
      if (cnt[k] > 0) { cL[k] = sL[k] / cnt[k]; cA[k] = sA[k] / cnt[k]; cB[k] = sB[k] / cnt[k]; }
    }
  }

  /* 3. Hitung jarak warna tiap piksel ke latar terdekat */
  const distBg = new Float32Array(n);
  let maxDist = 1;
  for (let p = 0; p < n; p++) {
    let bd = Infinity;
    for (let k = 0; k < K; k++) {
      const dL = labL[p] - cL[k], dA = labA[p] - cA[k], dB = labB[p] - cB[k];
      const dist = Math.sqrt(dL * dL + dA * dA + dB * dB);
      if (dist < bd) bd = dist;
    }
    distBg[p] = bd;
    if (bd > maxDist) maxDist = bd;
  }

  /* Ambang adaptif latar berbasis sebaran jarak di tepi */
  let sumTepi = 0;
  for (let si = 0; si < sampel.length; si++) sumTepi += distBg[sampel[si]];
  const rataTepi = sumTepi / Math.max(1, sampel.length);
  const ambangBg = Math.max(11, Math.min(34, rataTepi * 2.1 + 9));

  /* 4. Border Flood-Fill (BFS) dari tepi foto: tandai area yang terhubung ke tepi sebagai Latar */
  const adalahLatar = new Uint8Array(n);
  const antrean = new Int32Array(n);
  let head = 0, tail = 0;
  const tambahBenih = p => {
    if (!adalahLatar[p] && distBg[p] <= ambangBg) {
      adalahLatar[p] = 1;
      antrean[tail++] = p;
    }
  };
  for (let x = 0; x < w; x++) {
    tambahBenih(x);
    if (x < w * 0.25 || x > w * 0.75) tambahBenih((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    tambahBenih(y * w);
    tambahBenih(y * w + (w - 1));
  }

  const ambangLanjut = ambangBg * 1.15;
  while (head < tail) {
    const p = antrean[head++];
    const x = p % w, y = (p - x) / w;
    const tetangga = [];
    if (x > 0) tetangga.push(p - 1);
    if (x + 1 < w) tetangga.push(p + 1);
    if (y > 0) tetangga.push(p - w);
    if (y + 1 < h) tetangga.push(p + w);
    for (const q of tetangga) {
      if (adalahLatar[q]) continue;
      if (distBg[q] <= ambangLanjut) {
        const dL = labL[q] - labL[p], dA = labA[q] - labA[p], dB = labB[q] - labB[p];
        const bedaLokal = Math.sqrt(dL * dL + dA * dA + dB * dB);
        if (bedaLokal <= 24) {
          adalahLatar[q] = 1;
          antrean[tail++] = q;
        }
      }
    }
  }

  /* 5. Bangun peta alpha lembut: subjek = 255, latar terhubung tepi = 0, transisi halus di tepi */
  let mask = new Uint8ClampedArray(n);
  for (let p = 0; p < n; p++) {
    if (adalahLatar[p]) {
      mask[p] = 0;
    } else {
      const f = jepit((distBg[p] - ambangBg * 0.45) / Math.max(8, ambangBg * 0.8), 0, 1);
      /* Area tertutup di dalam subjek tetap dianggap subjek meski warnanya agak mirip latar */
      mask[p] = Math.round(Math.max(0.85, f) * 255);
    }
  }

  /* Morphological closing (dilate -> erode) tutup lubang kecil & haluskan tepi */
  mask = koreksiTepiMasker(mask, w, h, 1);
  mask = koreksiTepiMasker(mask, w, h, -1);
  mask = blurMaskerBox(mask, w, h, 1);

  return {
    w,
    h,
    data: mask,
    mesin: 'lokal-saliency',
    waktuMs: Date.now() - t0,
  };
}

/**
 * Titik masuk utama F6.20:
 * - Coba jalankan model AI ONNX `RMBG-1.4` (otomatis mengunduh tanpa konfirmasi jika belum di cache).
 * - Jika opsi.paksaLokal = true atau perangkat sedang offline total pada pemakaian pertama -> jatuh balik mulus ke Mesin Instan Lokal.
 */
export async function deteksiSubjekCerdas(sumber, opsi = {}) {
  const { onProgress = null, paksaLokal = false } = opsi;
  if (!paksaLokal) {
    try {
      const hasil = await deteksiMaskerSubjekOnnx(sumber, onProgress);
      return { ...hasil, maskKompak: enkodeMaskerKompak(hasil) };
    } catch {
      /* Jatuh balik otomatis ke mesin lokal instan agar fitur selalu berhasil dipakai */
    }
  }
  onProgress?.({ fase: 'proses', persen: 80, label: 'Mendeteksi subjek (Mode Instan)...' });
  const lokal = deteksiMaskerSubjekLokal(sumber);
  onProgress?.({ fase: 'proses', persen: 100, label: 'Selesai' });
  return { ...lokal, maskKompak: enkodeMaskerKompak(lokal) };
}

/* ── Bangun Peta Alpha Target Resolusi Kanvas + Feather & Koreksi Tepi ── */

function siapkanAlphaKanvas(maskStr, w, h, feather = 2, koreksi = 0) {
  const m = dekodeMaskerKompak(maskStr);
  if (!m) return null;
  let alpha = skalaMaskerBilinear(m.data, m.w, m.h, w, h);
  if (koreksi) alpha = koreksiTepiMasker(alpha, w, h, koreksi);
  if (feather > 0) {
    const r = Math.max(1, Math.round((feather / 100) * Math.min(w, h) * 0.14));
    alpha = blurMaskerBox(alpha, w, h, Math.min(14, r));
  }
  return alpha;
}

/* ── Fitur 1 & 2: Hapus/Ganti Latar AI & Portrait Bokeh Otomatis AI ── */

function parseHexRgb(hex) {
  const s = String(hex || '#ffffff').replace('#', '');
  const full = s.length === 3 ? s.split('').map(c => c + c).join('') : s.padEnd(6, 'f').slice(0, 6);
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function blurRgbaCepat(src, w, h, radius) {
  const r = Math.min(28, Math.max(1, Math.round(radius)));
  const diam = r * 2 + 1;
  const tmp = new Float32Array(w * h * 4);
  const out = new Uint8ClampedArray(w * h * 4);

  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sr = 0, sg = 0, sb = 0, sa = 0;
    for (let k = -r; k <= r; k++) {
      const i = (row + jepit(k, 0, w - 1)) * 4;
      sr += src[i]; sg += src[i + 1]; sb += src[i + 2]; sa += src[i + 3];
    }
    for (let x = 0; x < w; x++) {
      const o = (row + x) * 4;
      tmp[o] = sr / diam; tmp[o + 1] = sg / diam; tmp[o + 2] = sb / diam; tmp[o + 3] = sa / diam;
      const iAdd = (row + Math.min(w - 1, x + r + 1)) * 4;
      const iSub = (row + Math.max(0, x - r)) * 4;
      sr += src[iAdd] - src[iSub];
      sg += src[iAdd + 1] - src[iSub + 1];
      sb += src[iAdd + 2] - src[iSub + 2];
      sa += src[iAdd + 3] - src[iSub + 3];
    }
  }
  for (let x = 0; x < w; x++) {
    let sr = 0, sg = 0, sb = 0, sa = 0;
    for (let k = -r; k <= r; k++) {
      const i = (jepit(k, 0, h - 1) * w + x) * 4;
      sr += tmp[i]; sg += tmp[i + 1]; sb += tmp[i + 2]; sa += tmp[i + 3];
    }
    for (let y = 0; y < h; y++) {
      const o = (y * w + x) * 4;
      out[o] = Math.round(jepit(sr / diam, 0, 255));
      out[o + 1] = Math.round(jepit(sg / diam, 0, 255));
      out[o + 2] = Math.round(jepit(sb / diam, 0, 255));
      out[o + 3] = Math.round(jepit(sa / diam, 0, 255));
      const iAdd = (Math.min(h - 1, y + r + 1) * w + x) * 4;
      const iSub = (Math.max(0, y - r) * w + x) * 4;
      sr += tmp[iAdd] - tmp[iSub];
      sg += tmp[iAdd + 1] - tmp[iSub + 1];
      sb += tmp[iAdd + 2] - tmp[iSub + 2];
      sa += tmp[iAdd + 3] - tmp[iSub + 3];
    }
  }
  return out;
}

export function terapkanLatarAiSubjek(kanvas, efek) {
  if (!efek || !efek.aiSubjekMask || !efek.aiSubjekMode || efek.aiSubjekMode === 'asli') return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  if (!w || !h) return;

  const alpha = siapkanAlphaKanvas(efek.aiSubjekMask, w, h, efek.aiSubjekFeather ?? 2, efek.aiSubjekKoreksi ?? 0);
  if (!alpha) return;

  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const d = img.data;
  const mode = efek.aiSubjekMode;

  if (mode === 'hapus') {
    for (let p = 0, i = 0; p < w * h; p++, i += 4) {
      d[i + 3] = Math.round((d[i + 3] * alpha[p]) / 255);
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  const opsiBay = (efek.aiBayanganKuat || 0) > 0 ? {
    kuat: efek.aiBayanganKuat,
    sudut: efek.aiBayanganSudut ?? 25,
    panjang: efek.aiBayanganPanjang ?? 45,
    lembut: efek.aiBayanganLembut ?? 14,
  } : null;

  if (mode === 'warna') {
    const [br, bg, bb] = parseHexRgb(efek.aiSubjekWarna || '#ffffff');
    const latar = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < latar.length; i += 4) {
      latar[i] = br; latar[i + 1] = bg; latar[i + 2] = bb; latar[i + 3] = 255;
    }
    if (opsiBay) terapkanBayanganKontakDanJatuhData(latar, alpha, w, h, opsiBay);
    for (let p = 0, i = 0; p < w * h; p++, i += 4) {
      const a = alpha[p] / 255;
      d[i] = Math.round(d[i] * a + latar[i] * (1 - a));
      d[i + 1] = Math.round(d[i + 1] * a + latar[i + 1] * (1 - a));
      d[i + 2] = Math.round(d[i + 2] * a + latar[i + 2] * (1 - a));
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  if (mode === 'gradien') {
    const gr = GRADIEN_BINGKAI.find(g => g.id === efek.aiSubjekGradien) || GRADIEN_BINGKAI[0];
    const [r1, g1, b1] = parseHexRgb(gr.dari);
    const [r2, g2, b2] = parseHexRgb(gr.ke);
    const rad = ((gr.sudut || 135) * Math.PI) / 180;
    const dx = Math.cos(rad), dy = Math.sin(rad);
    const latar = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      const ny = y / Math.max(1, h - 1) - 0.5;
      for (let x = 0; x < w; x++) {
        const nx = x / Math.max(1, w - 1) - 0.5;
        const t = jepit(nx * dx + ny * dy + 0.5, 0, 1);
        const i = (y * w + x) * 4;
        latar[i] = Math.round(r1 + (r2 - r1) * t);
        latar[i + 1] = Math.round(g1 + (g2 - g1) * t);
        latar[i + 2] = Math.round(b1 + (b2 - b1) * t);
        latar[i + 3] = 255;
      }
    }
    if (opsiBay) terapkanBayanganKontakDanJatuhData(latar, alpha, w, h, opsiBay);
    for (let p = 0, i = 0; p < w * h; p++, i += 4) {
      const a = alpha[p] / 255;
      d[i] = Math.round(d[i] * a + latar[i] * (1 - a));
      d[i + 1] = Math.round(d[i + 1] * a + latar[i + 1] * (1 - a));
      d[i + 2] = Math.round(d[i + 2] * a + latar[i + 2] * (1 - a));
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  if (mode === 'bokeh') {
    const kuat = jepit(efek.aiSubjekBokeh ?? 55, 5, 100);
    const radius = Math.max(2, Math.round((kuat / 100) * Math.min(w, h) * 0.045));
    /* Dua lintasan box blur mendekati Gaussian bokeh halus */
    let buram = blurRgbaCepat(d, w, h, radius);
    buram = blurRgbaCepat(buram, w, h, Math.max(1, Math.round(radius * 0.65)));
    if (opsiBay) terapkanBayanganKontakDanJatuhData(buram, alpha, w, h, opsiBay);
    for (let p = 0, i = 0; p < w * h; p++, i += 4) {
      const a = alpha[p] / 255;
      d[i] = Math.round(d[i] * a + buram[i] * (1 - a));
      d[i + 1] = Math.round(d[i + 1] * a + buram[i + 1] * (1 - a));
      d[i + 2] = Math.round(d[i + 2] * a + buram[i + 2] * (1 - a));
    }
    ctx.putImageData(img, 0, 0);
  }
}

/* ── Fitur 3: Auto Subject Mask & Auto Background Mask (Tab Selektif) ── */

export function ambilBobotMaskerSubjek(w, h, maskStr, adalahLatar = false, balik = false) {
  const alpha = siapkanAlphaKanvas(maskStr, w, h, 2, 0);
  if (!alpha) return null;
  const out = new Float32Array(w * h);
  const invertAkhir = Boolean(adalahLatar) !== Boolean(balik);
  for (let i = 0; i < w * h; i++) {
    const v = alpha[i] / 255;
    out[i] = invertAkhir ? (1 - v) : v;
  }
  return out;
}

/* ── Fitur 4: Teks di Belakang Subjek (Depth Text) ── */

export function gambarTeksDenganDepthSubjek(kanvas, daftarTeks, efek, gambarLapisanTeksFn) {
  if (!Array.isArray(daftarTeks) || !daftarTeks.length) return;
  const teksBelakang = daftarTeks.filter(t => t && t.belakangSubjek);
  const teksDepan = daftarTeks.filter(t => t && !t.belakangSubjek);

  if (!teksBelakang.length || !efek || !efek.aiSubjekMask) {
    gambarLapisanTeksFn(kanvas, daftarTeks);
    return;
  }

  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  const w = kanvas.width, h = kanvas.height;
  if (!ctx || !w || !h) {
    gambarLapisanTeksFn(kanvas, daftarTeks);
    return;
  }

  const alpha = siapkanAlphaKanvas(efek.aiSubjekMask, w, h, efek.aiSubjekFeather ?? 2, efek.aiSubjekKoreksi ?? 0);
  if (!alpha) {
    gambarLapisanTeksFn(kanvas, daftarTeks);
    return;
  }

  /* 1. Simpan piksel foto sebelum teks (khusus subjek akan dikomposit ulang di atas teks) */
  let fotoAsli;
  try { fotoAsli = ctx.getImageData(0, 0, w, h); } catch {
    gambarLapisanTeksFn(kanvas, daftarTeks);
    return;
  }
  const srcPix = new Uint8ClampedArray(fotoAsli.data);

  /* 2. Gambar teks yang disetel Di Belakang Subjek */
  gambarLapisanTeksFn(kanvas, teksBelakang);

  /* 3. Tempel ulang lapisan Subjek tepat di atas teks tersebut */
  const pascaTeks = ctx.getImageData(0, 0, w, h);
  const dst = pascaTeks.data;
  for (let p = 0, i = 0; p < w * h; p++, i += 4) {
    const a = alpha[p] / 255;
    if (a <= 0.01) continue;
    dst[i] = Math.round(dst[i] * (1 - a) + srcPix[i] * a);
    dst[i + 1] = Math.round(dst[i + 1] * (1 - a) + srcPix[i + 1] * a);
    dst[i + 2] = Math.round(dst[i + 2] * (1 - a) + srcPix[i + 2] * a);
  }
  ctx.putImageData(pascaTeks, 0, 0);

  /* 4. Gambar teks biasa di lapisan paling depan */
  if (teksDepan.length) gambarLapisanTeksFn(kanvas, teksDepan);
}
