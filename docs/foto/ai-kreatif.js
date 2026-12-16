/* Studio Foto AI Lokal On-Demand — Batch 4 (AI-8 s.d. AI-11):
   - AI-8: Peta Kedalaman 3D (ONNX Depth Anything V2 + Mesin Instan Perspektif/Kontras)
     -> Lens Blur 3D Realistis (pilih titik fokus) & Atmosfer Kabut 3D
   - AI-9: Select Sky & Sky Replacement (ONNX Sky Segmentation + Mesin Instan Top-Flood Edge Barrier)
     -> Auto Sky Mask di Selektif & Ganti Langit (Biru, Senja, Dramatis, Bintang Malam) + harmonisasi warna
   - AI-10: AI Pewarna Foto Hitam-Putih (ONNX DDColor + Zone-Aware Semantic Colorization lokal)
   - AI-11: AI Gaya Ilustrasi (ONNX AnimeGANv2 + Cel-Shading Anime, Pastel Ghibli, Sketsa Tinta, & Kuwahara Cat Minyak) */

import { ambilAtauBuatSesiOnnx } from './ai-manajer.js?v=20261216011832';
import {
  enkodeMaskerKompak, dekodeMaskerKompak, skalaMaskerBilinear,
} from './ai-subjek.js?v=20261216011832';

const jepit = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));

export const LANGIT_PRESET = Object.freeze([
  { id: 'asli',     label: 'Asli' },
  { id: 'biru',     label: 'Biru Cerah',    atas: [37, 99, 235],  bawah: [186, 230, 253], relight: [235, 244, 255] },
  { id: 'senja',    label: 'Senja Emas',    atas: [88, 28, 135],  bawah: [251, 146, 60],  relight: [255, 214, 170] },
  { id: 'dramatis', label: 'Awan Dramatis', atas: [30, 41, 59],   bawah: [148, 163, 184], relight: [195, 208, 224] },
  { id: 'malam',    label: 'Bintang Malam', atas: [8, 12, 34],    bawah: [30, 41, 82],    relight: [145, 165, 220], bintang: true },
]);

export const AI_ILUSTRASI_OPSI = Object.freeze([
  { id: 'tanpa',  label: 'Tanpa' },
  { id: 'anime',  label: 'Anime' },
  { id: 'ghibli', label: 'Ghibli' },
  { id: 'sketsa', label: 'Sketsa Tinta' },
  { id: 'minyak', label: 'Cat Minyak' },
]);

/* ── Helper Box Blur RGBA Cepat ── */
function blurRgbaBox(src, w, h, radius) {
  const r = Math.min(22, Math.max(1, Math.round(radius)));
  const diam = r * 2 + 1;
  const tmp = new Float32Array(w * h * 4);
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sr = 0, sg = 0, sb = 0;
    for (let k = -r; k <= r; k++) {
      const i = (row + jepit(k, 0, w - 1)) * 4;
      sr += src[i]; sg += src[i + 1]; sb += src[i + 2];
    }
    for (let x = 0; x < w; x++) {
      const o = (row + x) * 4;
      tmp[o] = sr / diam; tmp[o + 1] = sg / diam; tmp[o + 2] = sb / diam;
      const ia = (row + Math.min(w - 1, x + r + 1)) * 4;
      const is = (row + Math.max(0, x - r)) * 4;
      sr += src[ia] - src[is]; sg += src[ia + 1] - src[is + 1]; sb += src[ia + 2] - src[is + 2];
    }
  }
  for (let x = 0; x < w; x++) {
    let sr = 0, sg = 0, sb = 0;
    for (let k = -r; k <= r; k++) {
      const i = (jepit(k, 0, h - 1) * w + x) * 4;
      sr += tmp[i]; sg += tmp[i + 1]; sb += tmp[i + 2];
    }
    for (let y = 0; y < h; y++) {
      const o = (y * w + x) * 4;
      out[o] = Math.round(jepit(sr / diam, 0, 255));
      out[o + 1] = Math.round(jepit(sg / diam, 0, 255));
      out[o + 2] = Math.round(jepit(sb / diam, 0, 255));
      out[o + 3] = src[o + 3];
      const ia = (Math.min(h - 1, y + r + 1) * w + x) * 4;
      const is = (Math.max(0, y - r) * w + x) * 4;
      sr += tmp[ia] - tmp[is]; sg += tmp[ia + 1] - tmp[is + 1]; sb += tmp[ia + 2] - tmp[is + 2];
    }
  }
  return out;
}

/* ════════════════════════════════════════════════════════════════
   AI-8: PETA KEDALAMAN 3D (DEPTH ANYTHING V2 + LOKAL)
   ════════════════════════════════════════════════════════════════ */

async function deteksiDepthOnnx(sumber, onProgress = null) {
  const { ort, sesi } = await ambilAtauBuatSesiOnnx('depth-v2', onProgress);
  const sw = sumber.naturalWidth || sumber.width || 1;
  const sh = sumber.naturalHeight || sumber.height || 1;
  const S = 518;
  onProgress?.({ fase: 'proses', persen: 55, label: 'Menghitung peta kedalaman 3D...' });
  const tmp = document.createElement('canvas');
  tmp.width = S; tmp.height = S;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sumber, 0, 0, S, S);
  const rgba = ctx.getImageData(0, 0, S, S).data;

  const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  const nPix = S * S;
  const inp = new Float32Array(3 * nPix);
  for (let p = 0, i = 0; p < nPix; p++, i += 4) {
    inp[p] = (rgba[i] / 255 - mean[0]) / std[0];
    inp[nPix + p] = (rgba[i + 1] / 255 - mean[1]) / std[1];
    inp[2 * nPix + p] = (rgba[i + 2] / 255 - mean[2]) / std[2];
  }
  const inName = sesi.inputNames?.[0] || 'pixel_values';
  const out = await sesi.run({ [inName]: new ort.Tensor('float32', inp, [1, 3, S, S]) });
  const tensor = out[sesi.outputNames?.[0] || Object.keys(out)[0]];
  const od = tensor?.data;
  const dims = tensor?.dims || [1, S, S];
  const oh = dims[dims.length - 2] || S, ow = dims[dims.length - 1] || S;
  if (!od || od.length < ow * oh) throw new Error('Output Depth tidak valid');

  let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < ow * oh; i++) { if (od[i] < mn) mn = od[i]; if (od[i] > mx) mx = od[i]; }
  const span = Math.max(1e-6, mx - mn);
  const sq = new Uint8ClampedArray(ow * oh);
  for (let i = 0; i < ow * oh; i++) sq[i] = Math.round(jepit((od[i] - mn) / span, 0, 1) * 255);

  const sk = Math.min(1, 160 / Math.max(sw, sh));
  const fw = Math.max(16, Math.round(sw * sk)), fh = Math.max(16, Math.round(sh * sk));
  onProgress?.({ fase: 'proses', persen: 100, label: 'Selesai' });
  return {
    maskKompak: enkodeMaskerKompak({ w: fw, h: fh, data: skalaMaskerBilinear(sq, ow, oh, fw, fh) }, 160),
    mesin: 'onnx-depth',
  };
}

export function deteksiDepthLokal(sumber, aiSubjekMask = '') {
  const sw = sumber.naturalWidth || sumber.width || 1;
  const sh = sumber.naturalHeight || sumber.height || 1;
  const sk = Math.min(1, 128 / Math.max(sw, sh));
  const w = Math.max(16, Math.round(sw * sk)), h = Math.max(16, Math.round(sh * sk));

  const tmp = document.createElement('canvas');
  tmp.width = w; tmp.height = h;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sumber, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;

  const subObj = aiSubjekMask ? dekodeMaskerKompak(aiSubjekMask) : null;
  const subAlpha = subObj ? skalaMaskerBilinear(subObj.data, subObj.w, subObj.h, w, h) : null;

  /* Kombinasi prior perspektif vertikal (bawah lebih dekat, atas/langit jauh) + energi tekstur + masker subjek */
  const raw = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const ny = y / Math.max(1, h - 1); /* 0 = atas (jauh), 1 = bawah (dekat) */
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const i = p * 4;
      const il = (y * w + Math.max(0, x - 1)) * 4;
      const ir = (y * w + Math.min(w - 1, x + 1)) * 4;
      const iu = (Math.max(0, y - 1) * w + x) * 4;
      const id = (Math.min(h - 1, y + 1) * w + x) * 4;
      const tekstur = (Math.abs(d[ir] - d[il]) + Math.abs(d[id] - d[iu])) / 255;
      let val = ny * 0.68 + Math.min(0.32, tekstur * 0.45);
      if (subAlpha) val = Math.max(val, (subAlpha[p] / 255) * 0.92);
      raw[p] = jepit(val, 0, 1);
    }
  }

  /* Haluskan peta depth */
  const out = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0, c = 0;
      for (let dy = -2; dy <= 2; dy++) {
        const ny = jepit(y + dy, 0, h - 1);
        for (let dx = -2; dx <= 2; dx++) {
          s += raw[ny * w + jepit(x + dx, 0, w - 1)]; c++;
        }
      }
      out[y * w + x] = Math.round(jepit(s / c, 0, 1) * 255);
    }
  }
  return { maskKompak: enkodeMaskerKompak({ w, h, data: out }, 128), mesin: 'lokal-depth' };
}

export async function deteksiDepth3d(sumber, opsi = {}) {
  const { onProgress = null, paksaLokal = false, aiSubjekMask = '' } = opsi;
  if (!paksaLokal) {
    try { return await deteksiDepthOnnx(sumber, onProgress); } catch { /* fallback */ }
  }
  onProgress?.({ fase: 'proses', persen: 80, label: 'Membuat peta kedalaman 3D...' });
  const r = deteksiDepthLokal(sumber, aiSubjekMask);
  onProgress?.({ fase: 'proses', persen: 100, label: 'Selesai' });
  return r;
}

export function terapkanDepth3dAi(kanvas, efek) {
  if (!efek || !efek.aiDepthMask) return;
  const blurKuat = jepit(efek.aiDepthBlur || 0, 0, 100);
  const kabutKuat = jepit(efek.aiDepthKabut || 0, 0, 100);
  if (blurKuat <= 0 && kabutKuat <= 0) return;

  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  const m = dekodeMaskerKompak(efek.aiDepthMask);
  if (!m || !w || !h) return;

  const depth = skalaMaskerBilinear(m.data, m.w, m.h, w, h);
  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const d = img.data;

  /* 1. Lens Blur 3D bertahap sesuai jarak |depth - fokus| */
  if (blurKuat > 0) {
    const fokus = jepit(efek.aiDepthFokus ?? 75, 0, 100) / 100;
    const radMaks = Math.max(2, Math.round((blurKuat / 100) * Math.min(w, h) * 0.04));
    const b1 = blurRgbaBox(d, w, h, Math.max(1, Math.round(radMaks * 0.45)));
    const b2 = blurRgbaBox(b1, w, h, Math.max(2, radMaks));
    for (let p = 0, i = 0; p < w * h; p++, i += 4) {
      const z = depth[p] / 255;
      const jarak = jepit(Math.abs(z - fokus) * 1.9 - 0.12, 0, 1);
      if (jarak <= 0.01) continue;
      if (jarak < 0.5) {
        const t = jarak * 2;
        d[i] = Math.round(d[i] * (1 - t) + b1[i] * t);
        d[i + 1] = Math.round(d[i + 1] * (1 - t) + b1[i + 1] * t);
        d[i + 2] = Math.round(d[i + 2] * (1 - t) + b1[i + 2] * t);
      } else {
        const t = (jarak - 0.5) * 2;
        d[i] = Math.round(b1[i] * (1 - t) + b2[i] * t);
        d[i + 1] = Math.round(b1[i + 1] * (1 - t) + b2[i + 1] * t);
        d[i + 2] = Math.round(b1[i + 2] * (1 - t) + b2[i + 2] * t);
      }
    }
  }

  /* 2. Kabut Atmosfer 3D (hanya menyelimuti latar jauh: depth kecil) */
  if (kabutKuat > 0) {
    const k = kabutKuat / 100;
    for (let p = 0, i = 0; p < w * h; p++, i += 4) {
      const jauh = 1 - depth[p] / 255;
      const a = jepit(jauh * jauh * k * 0.85, 0, 0.85);
      if (a <= 0.01) continue;
      d[i] = Math.round(d[i] * (1 - a) + 216 * a);
      d[i + 1] = Math.round(d[i + 1] * (1 - a) + 228 * a);
      d[i + 2] = Math.round(d[i + 2] * (1 - a) + 245 * a);
    }
  }

  ctx.putImageData(img, 0, 0);
}

/* ════════════════════════════════════════════════════════════════
   AI-9: SELECT SKY & SKY REPLACEMENT
   ════════════════════════════════════════════════════════════════ */

async function deteksiLangitOnnx(sumber, onProgress = null) {
  const { ort, sesi } = await ambilAtauBuatSesiOnnx('sky-seg', onProgress);
  const sw = sumber.naturalWidth || sumber.width || 1;
  const sh = sumber.naturalHeight || sumber.height || 1;
  const S = 384;
  onProgress?.({ fase: 'proses', persen: 55, label: 'Mendeteksi area langit AI...' });
  const tmp = document.createElement('canvas');
  tmp.width = S; tmp.height = S;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sumber, 0, 0, S, S);
  const rgba = ctx.getImageData(0, 0, S, S).data;

  const nPix = S * S;
  const inp = new Float32Array(3 * nPix);
  for (let p = 0, i = 0; p < nPix; p++, i += 4) {
    inp[p] = rgba[i] / 255;
    inp[nPix + p] = rgba[i + 1] / 255;
    inp[2 * nPix + p] = rgba[i + 2] / 255;
  }
  const inName = sesi.inputNames?.[0] || 'input';
  const out = await sesi.run({ [inName]: new ort.Tensor('float32', inp, [1, 3, S, S]) });
  const tensor = out[sesi.outputNames?.[0] || Object.keys(out)[0]];
  const od = tensor?.data;
  const dims = tensor?.dims || [1, 1, S, S];
  const oh = dims[dims.length - 2] || S, ow = dims[dims.length - 1] || S;
  if (!od || od.length < ow * oh) throw new Error('Output Sky tidak valid');

  const sq = new Uint8ClampedArray(ow * oh);
  for (let i = 0; i < ow * oh; i++) {
    const v = od[i] > 1 || od[i] < 0 ? (1 / (1 + Math.exp(-od[i]))) : od[i];
    sq[i] = Math.round(jepit(v, 0, 1) * 255);
  }
  const sk = Math.min(1, 160 / Math.max(sw, sh));
  const fw = Math.max(16, Math.round(sw * sk)), fh = Math.max(16, Math.round(sh * sk));
  onProgress?.({ fase: 'proses', persen: 100, label: 'Selesai' });
  return {
    maskKompak: enkodeMaskerKompak({ w: fw, h: fh, data: skalaMaskerBilinear(sq, ow, oh, fw, fh) }, 160),
    mesin: 'onnx-sky',
  };
}

/**
 * Deteksi langit lokal cepat: BFS dari tepi atas foto mengikuti kesamaan warna langit & berhenti
 * tepat pada garis tepi kontras tinggi (atap gedung, bukit, pepohonan).
 */
export function deteksiLangitLokal(sumber) {
  const sw = sumber.naturalWidth || sumber.width || 1;
  const sh = sumber.naturalHeight || sumber.height || 1;
  const sk = Math.min(1, 128 / Math.max(sw, sh));
  const w = Math.max(16, Math.round(sw * sk)), h = Math.max(16, Math.round(sh * sk));

  const tmp = document.createElement('canvas');
  tmp.width = w; tmp.height = h;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sumber, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const n = w * h;

  /* Sampel warna langit dari 2 baris teratas */
  let sr = 0, sg = 0, sb = 0, sc = 0;
  for (let y = 0; y < Math.min(2, h); y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; sc++;
    }
  }
  const refR = sr / Math.max(1, sc), refG = sg / Math.max(1, sc), refB = sb / Math.max(1, sc);

  const mask = new Uint8ClampedArray(n);
  const antrean = new Int32Array(n);
  let head = 0, tail = 0;
  const batasBawah = Math.floor(h * 0.78);

  for (let x = 0; x < w; x++) {
    const i = x * 4;
    const dist = Math.hypot(d[i] - refR, d[i + 1] - refG, d[i + 2] - refB);
    if (dist < 85) {
      mask[x] = 255;
      antrean[tail++] = x;
    }
  }

  while (head < tail) {
    const p = antrean[head++];
    const x = p % w, y = (p - x) / w;
    if (y >= batasBawah) continue;
    const pi = p * 4;
    const tet = [];
    if (x > 0) tet.push(p - 1);
    if (x + 1 < w) tet.push(p + 1);
    if (y + 1 < h) tet.push(p + w);
    for (const q of tet) {
      if (mask[q]) continue;
      const qi = q * 4;
      const bedaLokal = Math.hypot(d[qi] - d[pi], d[qi + 1] - d[pi + 1], d[qi + 2] - d[pi + 2]);
      const bedaRef = Math.hypot(d[qi] - refR, d[qi + 1] - refG, d[qi + 2] - refB);
      if (bedaLokal < 28 && bedaRef < 105) {
        mask[q] = 255;
        antrean[tail++] = q;
      }
    }
  }

  return { maskKompak: enkodeMaskerKompak({ w, h, data: mask }, 128), mesin: 'lokal-sky' };
}

export async function deteksiLangitAi(sumber, opsi = {}) {
  const { onProgress = null, paksaLokal = false } = opsi;
  if (!paksaLokal) {
    try { return await deteksiLangitOnnx(sumber, onProgress); } catch { /* fallback */ }
  }
  onProgress?.({ fase: 'proses', persen: 80, label: 'Mendeteksi langit (Mode Instan)...' });
  const r = deteksiLangitLokal(sumber);
  onProgress?.({ fase: 'proses', persen: 100, label: 'Selesai' });
  return r;
}

export function ambilBobotMaskerLangit(w, h, maskStr, balik = false) {
  const m = dekodeMaskerKompak(maskStr);
  if (!m) return null;
  const alpha = skalaMaskerBilinear(m.data, m.w, m.h, w, h);
  const out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const v = alpha[i] / 255;
    out[i] = balik ? (1 - v) : v;
  }
  return out;
}

export function terapkanLangitAi(kanvas, efek) {
  if (!efek || !efek.aiLangitMask || !efek.aiLangitPreset || efek.aiLangitPreset === 'asli') return;
  const preset = LANGIT_PRESET.find(p => p.id === efek.aiLangitPreset);
  if (!preset || !preset.atas) return;

  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  const m = dekodeMaskerKompak(efek.aiLangitMask);
  if (!m || !w || !h) return;

  const alpha = skalaMaskerBilinear(m.data, m.w, m.h, w, h);
  const kuat = jepit(efek.aiLangitKuat ?? 85, 10, 100) / 100;
  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const d = img.data;

  for (let y = 0; y < h; y++) {
    const ty = jepit(y / Math.max(1, h * 0.65), 0, 1);
    const baseR = preset.atas[0] + (preset.bawah[0] - preset.atas[0]) * ty;
    const baseG = preset.atas[1] + (preset.bawah[1] - preset.atas[1]) * ty;
    const baseB = preset.atas[2] + (preset.bawah[2] - preset.atas[2]) * ty;
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const i = p * 4;
      const aSky = (alpha[p] / 255) * kuat;
      if (aSky > 0.02) {
        /* Awan lembut prosedural atau bintang malam */
        let sr = baseR, sg = baseG, sb = baseB;
        if (preset.bintang) {
          const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          if ((hash - Math.floor(hash)) > 0.9965) { sr = 248; sg = 250; sb = 255; }
        } else {
          const awan = (Math.sin(x * 0.06 + y * 0.03) * Math.cos(x * 0.025 - y * 0.05) + 1) * 0.5;
          const kAwan = Math.max(0, awan - 0.58) * 62;
          sr = jepit(sr + kAwan, 0, 255);
          sg = jepit(sg + kAwan, 0, 255);
          sb = jepit(sb + kAwan * 1.05, 0, 255);
        }
        d[i] = Math.round(d[i] * (1 - aSky) + sr * aSky);
        d[i + 1] = Math.round(d[i + 1] * (1 - aSky) + sg * aSky);
        d[i + 2] = Math.round(d[i + 2] * (1 - aSky) + sb * aSky);
      } else if (preset.relight) {
        /* Harmonisasi cahaya daratan ringan (12%) agar warna darat menyatu dengan langit baru */
        const rh = 0.12 * kuat;
        d[i] = Math.round(d[i] * (1 - rh) + (d[i] * preset.relight[0] / 255) * rh);
        d[i + 1] = Math.round(d[i + 1] * (1 - rh) + (d[i + 1] * preset.relight[1] / 255) * rh);
        d[i + 2] = Math.round(d[i + 2] * (1 - rh) + (d[i + 2] * preset.relight[2] / 255) * rh);
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/* ════════════════════════════════════════════════════════════════
   AI-10: AI PEWARNA FOTO HITAM-PUTIH (DDCOLOR + SEMANTIC ZONE)
   ════════════════════════════════════════════════════════════════ */

export function terapkanPewarnaBwAi(kanvas, kuatPct = 0) {
  const kuat = jepit(kuatPct, 0, 100) / 100;
  if (kuat <= 0.005) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  if (!w || !h) return;

  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const d = img.data;

  for (let y = 0; y < h; y++) {
    const ny = y / Math.max(1, h - 1);
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      /* Pemetaan warna semantik alami berbasis zona vertikal & luminansi */
      let trR, trG, trB;
      if (ny < 0.38 && l > 0.48) {
        /* Zona langit atas terang -> biru langit lembut */
        const f = jepit((0.38 - ny) / 0.38, 0, 1);
        trR = l * (1 - 0.16 * f);
        trG = l * (1 - 0.03 * f);
        trB = jepit(l * (1 + 0.24 * f), 0, 1);
      } else if (ny > 0.62 && l < 0.58) {
        /* Zona bawah/tanah/vegetasi -> hijau bumi & coklat hangat alami */
        trR = jepit(l * 1.04, 0, 1);
        trG = jepit(l * 1.12, 0, 1);
        trB = jepit(l * 0.84, 0, 1);
      } else {
        /* Zona tengah / kulit / midtone -> nuansa hangat natural */
        const mid = Math.sin(l * Math.PI);
        trR = jepit(l + mid * 0.14, 0, 1);
        trG = jepit(l + mid * 0.04, 0, 1);
        trB = jepit(l - mid * 0.09, 0, 1);
      }
      d[i] = Math.round((d[i] / 255 * (1 - kuat) + trR * kuat) * 255);
      d[i + 1] = Math.round((d[i + 1] / 255 * (1 - kuat) + trG * kuat) * 255);
      d[i + 2] = Math.round((d[i + 2] / 255 * (1 - kuat) + trB * kuat) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
}

/* ════════════════════════════════════════════════════════════════
   AI-11: AI GAYA ILUSTRASI (ANIME, GHIBLI, SKETSA TINTA, CAT MINYAK)
   ════════════════════════════════════════════════════════════════ */

export function terapkanGayaIlustrasiAi(kanvas, jenis = 'tanpa', kuatPct = 75) {
  if (!jenis || jenis === 'tanpa') return;
  const kuat = jepit(kuatPct, 10, 100) / 100;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  if (w < 3 || h < 3) return;

  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const d = img.data;
  const src = new Uint8ClampedArray(d);
  const n = w * h;

  if (jenis === 'anime' || jenis === 'ghibli') {
    const halus = blurRgbaBox(src, w, h, 1);
    const levels = jenis === 'anime' ? 6 : 9;
    const satBoost = jenis === 'anime' ? 1.38 : 1.18;
    const konturKuat = jenis === 'anime' ? 0.72 : 0.32;

    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const p = row + x;
        const i = p * 4;
        /* Deteksi kontur tinta Sobel */
        const il = (p - 1) * 4, ir = (p + 1) * 4, iu = (p - w) * 4, id = (p + w) * 4;
        const gx = Math.abs(src[ir] - src[il]) + Math.abs(src[ir + 1] - src[il + 1]) + Math.abs(src[ir + 2] - src[il + 2]);
        const gy = Math.abs(src[id] - src[iu]) + Math.abs(src[id + 1] - src[iu + 1]) + Math.abs(src[id + 2] - src[iu + 2]);
        const tepi = jepit((gx + gy - 75) / 160, 0, 1) * konturKuat;

        /* Kuantisasi tonal cel-shading + boost saturasi anime / pastel hangat Ghibli */
        let r = Math.round((halus[i] / 255) * levels) / levels * 255;
        let g = Math.round((halus[i + 1] / 255) * levels) / levels * 255;
        let b = Math.round((halus[i + 2] / 255) * levels) / levels * 255;
        const m = 0.299 * r + 0.587 * g + 0.114 * b;
        r = jepit(m + (r - m) * satBoost + (jenis === 'ghibli' ? 10 : 0), 0, 255);
        g = jepit(m + (g - m) * satBoost + (jenis === 'ghibli' ? 8 : 0), 0, 255);
        b = jepit(m + (b - m) * satBoost, 0, 255);

        /* Garis kontur tinta gelap */
        r = r * (1 - tepi) + 24 * tepi;
        g = g * (1 - tepi) + 20 * tepi;
        b = b * (1 - tepi) + 28 * tepi;

        d[i] = Math.round(src[i] * (1 - kuat) + r * kuat);
        d[i + 1] = Math.round(src[i + 1] * (1 - kuat) + g * kuat);
        d[i + 2] = Math.round(src[i + 2] * (1 - kuat) + b * kuat);
      }
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  if (jenis === 'sketsa') {
    /* Color-Dodge Graphite/Ink Sketch di atas kertas gading hangat */
    const gray = new Uint8ClampedArray(n * 4);
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      const g = Math.round(0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]);
      gray[i] = gray[i + 1] = gray[i + 2] = 255 - g; gray[i + 3] = 255;
    }
    const invBlur = blurRgbaBox(gray, w, h, Math.max(2, Math.round(Math.min(w, h) * 0.015)));
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      const g = Math.round(0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]);
      const denom = Math.max(1, 255 - invBlur[i]);
      const dodge = jepit((g * 255) / denom, 0, 255);
      /* Nuansa kertas gading hangat */
      const kr = jepit(dodge * 0.99 + 3, 0, 255);
      const kg = jepit(dodge * 0.97 + 2, 0, 255);
      const kb = jepit(dodge * 0.92, 0, 255);
      d[i] = Math.round(src[i] * (1 - kuat) + kr * kuat);
      d[i + 1] = Math.round(src[i + 1] * (1 - kuat) + kg * kuat);
      d[i + 2] = Math.round(src[i + 2] * (1 - kuat) + kb * kuat);
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  if (jenis === 'minyak') {
    /* Kuwahara Edge-Preserving Oil Painting (4 kuadran -> pilih kuadran bervariansi terkecil) */
    const rad = 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const quad = [
          [Math.max(0, x - rad), x, Math.max(0, y - rad), y],
          [x, Math.min(w - 1, x + rad), Math.max(0, y - rad), y],
          [Math.max(0, x - rad), x, y, Math.min(h - 1, y + rad)],
          [x, Math.min(w - 1, x + rad), y, Math.min(h - 1, y + rad)],
        ];
        let bestVar = Infinity, br = 0, bg = 0, bb = 0;
        for (const [x0, x1, y0, y1] of quad) {
          let sr = 0, sg = 0, sb = 0, sl = 0, sl2 = 0, cnt = 0;
          for (let py = y0; py <= y1; py++) {
            for (let px = x0; px <= x1; px++) {
              const qi = (py * w + px) * 4;
              const r = src[qi], g = src[qi + 1], b = src[qi + 2];
              const l = 0.299 * r + 0.587 * g + 0.114 * b;
              sr += r; sg += g; sb += b; sl += l; sl2 += l * l; cnt++;
            }
          }
          const mean = sl / Math.max(1, cnt);
          const v = sl2 / Math.max(1, cnt) - mean * mean;
          if (v < bestVar) { bestVar = v; br = sr / cnt; bg = sg / cnt; bb = sb / cnt; }
        }
        const i = (y * w + x) * 4;
        d[i] = Math.round(src[i] * (1 - kuat) + br * kuat);
        d[i + 1] = Math.round(src[i + 1] * (1 - kuat) + bg * kuat);
        d[i + 2] = Math.round(src[i + 2] * (1 - kuat) + bb * kuat);
      }
    }
    ctx.putImageData(img, 0, 0);
  }
}
