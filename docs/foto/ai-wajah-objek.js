/* Studio Foto AI Lokal On-Demand — Batch 2 (AI-2 & AI-3):
   - AI-2: Deteksi Multi-Wajah & Segmentasi Potret Multi-Bagian (ONNX face-parsing + Mesin Instan YCbCr/Lab)
     Membuka: Auto Sensor Wajah (Mozaik/Blur), Auto Soft Skin khusus kulit, Auto Terangkan Wajah,
     Ganti Warna Rambut (luminance-preserving), & Auto Red-Eye 1-Ketuk.
   - AI-3: Deteksi Objek & Auto Smart Crop (ONNX YOLOv8n + Mesin Instan Attention/Saliency)
     Menghitung area crop ideal untuk 1:1, 4:5, 3:4, 9:16, 16:9 tanpa memotong wajah/subjek utama. */

import { ambilAtauBuatSesiOnnx } from './ai-manajer.js?v=20261215152734';
import {
  enkodeMaskerKompak, dekodeMaskerKompak, skalaMaskerBilinear,
} from './ai-subjek.js?v=20261215152734';

const jepit = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));

/* ── AI-2: Deteksi Wajah & Segmentasi Kulit + Rambut ── */

function parseHexRgb(hex) {
  const s = String(hex || '#7c3aed').replace('#', '');
  const full = s.length === 3 ? s.split('').map(c => c + c).join('') : s.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function skorKulitYCbCr(r, g, b) {
  /* Model warna kulit adaptif universal (mencakup semua spektrum kulit, bebas rambut coklat tua/abu hangat) */
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  if (y < 52 || y > 248) return 0;
  if (cb < 76 || cb > 127 || cr < 134 || cr > 178) return 0;
  if (r <= g + 8 || r <= b + 16) return 0;
  const dCb = (cb - 104) / 24;
  const dCr = (cr - 152) / 22;
  const dist = Math.sqrt(dCb * dCb + dCr * dCr);
  return jepit(1.15 - dist * 0.72, 0, 1);
}

/**
 * Inferensi ONNX face-parsing (kelas standar CelebAMask-HQ / SegFormer face-parsing):
 * 1=skin, 2..6=alis/mata/kacamata, 10=hidung, 11..13=mulut/bibir, 17=rambut.
 */
async function deteksiPotretOnnx(sumber, onProgress = null) {
  const t0 = Date.now();
  const { ort, sesi } = await ambilAtauBuatSesiOnnx('face-portrait', onProgress);
  const sw = sumber.naturalWidth || sumber.width || 0;
  const sh = sumber.naturalHeight || sumber.height || 0;
  if (!sw || !sh) throw new Error('Gambar kosong');

  const S = 512;
  onProgress?.({ fase: 'proses', persen: 55, label: 'Menganalisis wajah & potret AI...' });
  const tmp = document.createElement('canvas');
  tmp.width = S; tmp.height = S;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sumber, 0, 0, S, S);
  const rgba = ctx.getImageData(0, 0, S, S).data;

  const mean = [0.485, 0.456, 0.406];
  const std = [0.229, 0.224, 0.225];
  const nPix = S * S;
  const inp = new Float32Array(3 * nPix);
  for (let p = 0, i = 0; p < nPix; p++, i += 4) {
    inp[p] = (rgba[i] / 255 - mean[0]) / std[0];
    inp[nPix + p] = (rgba[i + 1] / 255 - mean[1]) / std[1];
    inp[2 * nPix + p] = (rgba[i + 2] / 255 - mean[2]) / std[2];
  }

  const inName = sesi.inputNames?.[0] || 'pixel_values';
  const out = await sesi.run({ [inName]: new ort.Tensor('float32', inp, [1, 3, S, S]) });
  const outTensor = out[sesi.outputNames?.[0] || Object.keys(out)[0]];
  const dims = outTensor?.dims || [];
  const data = outTensor?.data;
  if (!data || dims.length < 4) throw new Error('Output face-parsing tidak valid');

  const C = dims[1], oh = dims[2], ow = dims[3];
  const skinSq = new Uint8ClampedArray(ow * oh);
  const hairSq = new Uint8ClampedArray(ow * oh);
  const faceSq = new Uint8ClampedArray(ow * oh);

  let minX = ow, minY = oh, maxX = -1, maxY = -1;
  for (let y = 0; y < oh; y++) {
    for (let x = 0; x < ow; x++) {
      const p = y * ow + x;
      let bestC = 0, bestV = -Infinity;
      for (let c = 0; c < C; c++) {
        const v = data[c * ow * oh + p];
        if (v > bestV) { bestV = v; bestC = c; }
      }
      if (bestC === 1 || bestC === 10) skinSq[p] = 255;
      if (bestC === 17) hairSq[p] = 255;
      if (bestC >= 1 && bestC <= 13) {
        faceSq[p] = 255;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const sk = Math.min(1, 160 / Math.max(sw, sh));
  const fw = Math.max(16, Math.round(sw * sk));
  const fh = Math.max(16, Math.round(sh * sk));

  const daftarWajah = [];
  if (maxX > minX + 4 && maxY > minY + 4) {
    daftarWajah.push({
      x: jepit(minX / ow, 0, 0.95),
      y: jepit(minY / oh, 0, 0.95),
      w: jepit((maxX - minX) / ow, 0.04, 1),
      h: jepit((maxY - minY) / oh, 0.04, 1),
      skor: 0.95,
    });
  }

  onProgress?.({ fase: 'proses', persen: 100, label: 'Selesai' });
  return {
    daftarWajah,
    maskKulit: enkodeMaskerKompak({ w: fw, h: fh, data: skalaMaskerBilinear(skinSq, ow, oh, fw, fh) }, 160),
    maskRambut: enkodeMaskerKompak({ w: fw, h: fh, data: skalaMaskerBilinear(hairSq, ow, oh, fw, fh) }, 160),
    maskWajah: enkodeMaskerKompak({ w: fw, h: fh, data: skalaMaskerBilinear(faceSq, ow, oh, fw, fh) }, 160),
    mesin: 'onnx-face',
    waktuMs: Date.now() - t0,
  };
}

/**
 * Mesin Cadangan Instan 0 MB: Deteksi multi-wajah, masker kulit (menjaga area mata/bibir kontras tinggi
 * tetap tajam), dan masker rambut tepat di mahkota atas/samping tiap wajah!
 */
export function deteksiPotretLokal(sumber) {
  const t0 = Date.now();
  const sw = sumber.naturalWidth || sumber.width || 0;
  const sh = sumber.naturalHeight || sumber.height || 0;
  if (!sw || !sh) {
    return { daftarWajah: [], maskKulit: '', maskRambut: '', maskWajah: '', mesin: 'lokal-potret', waktuMs: 0 };
  }

  const sk = Math.min(1, 128 / Math.max(sw, sh));
  const w = Math.max(16, Math.round(sw * sk));
  const h = Math.max(16, Math.round(sh * sk));

  const tmp = document.createElement('canvas');
  tmp.width = w; tmp.height = h;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sumber, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;

  const n = w * h;
  const skinProb = new Float32Array(n);
  const skinBin = new Uint8Array(n);
  const lum = new Float32Array(n);

  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    lum[p] = 0.299 * r + 0.587 * g + 0.114 * b;
    const sc = skorKulitYCbCr(r, g, b);
    skinProb[p] = sc;
    if (sc >= 0.35) skinBin[p] = 1;
  }

  /* Connected-Components untuk menemukan satu atau banyak wajah */
  const label = new Int32Array(n);
  const antrean = new Int32Array(n);
  let nextLabel = 0;
  const daftarWajah = [];
  const minArea = Math.max(18, Math.round(n * 0.006));

  for (let p = 0; p < n; p++) {
    if (!skinBin[p] || label[p]) continue;
    nextLabel++;
    let head = 0, tail = 0;
    antrean[tail++] = p;
    label[p] = nextLabel;
    let x0 = w, y0 = h, x1 = 0, y1 = 0, count = 0;
    while (head < tail) {
      const cur = antrean[head++];
      const cx = cur % w, cy = (cur - cx) / w;
      count++;
      if (cx < x0) x0 = cx;
      if (cx > x1) x1 = cx;
      if (cy < y0) y0 = cy;
      if (cy > y1) y1 = cy;
      if (cx > 0 && skinBin[cur - 1] && !label[cur - 1]) { label[cur - 1] = nextLabel; antrean[tail++] = cur - 1; }
      if (cx + 1 < w && skinBin[cur + 1] && !label[cur + 1]) { label[cur + 1] = nextLabel; antrean[tail++] = cur + 1; }
      if (cy > 0 && skinBin[cur - w] && !label[cur - w]) { label[cur - w] = nextLabel; antrean[tail++] = cur - w; }
      if (cy + 1 < h && skinBin[cur + w] && !label[cur + w]) { label[cur + w] = nextLabel; antrean[tail++] = cur + w; }
    }
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;
    const rasio = bw / Math.max(1, bh);
    const kepadatan = count / Math.max(1, bw * bh);
    if (count >= minArea && rasio >= 0.4 && rasio <= 2.0 && kepadatan >= 0.35) {
      daftarWajah.push({
        x: jepit(x0 / w, 0, 0.96),
        y: jepit(y0 / h, 0, 0.96),
        w: jepit(bw / w, 0.04, 1),
        h: jepit(bh / h, 0.04, 1),
        skor: Math.min(0.95, 0.55 + kepadatan * 0.4),
      });
    }
  }

  /* Urutkan dari wajah terbesar, maksimal 8 wajah */
  daftarWajah.sort((a, b) => (b.w * b.h) - (a.w * a.h));
  const wajahTerpilih = daftarWajah.slice(0, 8);

  /* Bangun masker kulit (tidak termasuk piksel tepi kontras tinggi = mata/alis/bibir), masker wajah, & masker rambut */
  const maskKulit = new Uint8ClampedArray(n);
  const maskWajah = new Uint8ClampedArray(n);
  const maskRambut = new Uint8ClampedArray(n);

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const grad = Math.abs(lum[p + 1] - lum[p - 1]) + Math.abs(lum[p + w] - lum[p - w]);
      if (skinProb[p] > 0.25) {
        /* Lindungi tepi tajam mata/bibir pada Soft Skin */
        const lindungFitur = grad > 38 ? 0.12 : 1;
        maskKulit[p] = Math.round(jepit(skinProb[p] * lindungFitur, 0, 1) * 255);
      }
    }
  }

  for (const fj of wajahTerpilih) {
    const fx0 = fj.x * w, fy0 = fj.y * h, fw = fj.w * w, fh = fj.h * h;
    const fcx = fx0 + fw * 0.5, fcy = fy0 + fh * 0.5;
    const frx = Math.max(2, fw * 0.56), fry = Math.max(2, fh * 0.58);

    /* Elips wajah halus untuk Auto Terangkan Wajah */
    for (let y = Math.max(0, Math.floor(fcy - fry)); y < Math.min(h, Math.ceil(fcy + fry)); y++) {
      for (let x = Math.max(0, Math.floor(fcx - frx)); x < Math.min(w, Math.ceil(fcx + frx)); x++) {
        const dist = Math.hypot((x - fcx) / frx, (y - fcy) / fry);
        if (dist <= 1) {
          const val = Math.round(jepit((1 - dist) * 2.2, 0, 1) * 255);
          const p = y * w + x;
          if (val > maskWajah[p]) maskWajah[p] = val;
        }
      }
    }

    /* Zona mahkota rambut: tepat di atas & sisi atas wajah, bukan kulit & bukan latar tepi */
    const rx0 = Math.max(0, Math.floor(fx0 - fw * 0.35));
    const rx1 = Math.min(w - 1, Math.ceil(fx0 + fw * 1.35));
    const ry0 = Math.max(0, Math.floor(fy0 - fh * 0.72));
    const ry1 = Math.min(h - 1, Math.ceil(fy0 + fh * 0.55));
    /* Estimasi warna rambut dari pita beberapa baris tepat di atas dahi (mengabaikan kulit & latar pojok) */
    const ySamp0 = Math.max(0, Math.floor(fy0 - fh * 0.36));
    const ySamp1 = Math.max(ySamp0, Math.floor(fy0 + fh * 0.08));
    let sumR = 0, sumG = 0, sumB = 0, cDahi = 0;
    for (let y = ySamp0; y <= ySamp1; y++) {
      for (let x = Math.max(0, Math.floor(fx0 + fw * 0.18)); x <= Math.min(w - 1, Math.ceil(fx0 + fw * 0.82)); x++) {
        const p = y * w + x;
        if (skinProb[p] >= 0.25) continue;
        const i = p * 4;
        const distBg = Math.hypot(d[i] - d[0], d[i + 1] - d[1], d[i + 2] - d[2]);
        if (distBg < 26) continue;
        sumR += d[i]; sumG += d[i + 1]; sumB += d[i + 2]; cDahi++;
      }
    }
    if (cDahi > 0) {
      const hr = sumR / cDahi, hg = sumG / cDahi, hb = sumB / cDahi;
      for (let y = ry0; y <= ry1; y++) {
        for (let x = rx0; x <= rx1; x++) {
          const p = y * w + x;
          if (skinProb[p] > 0.35) continue;
          const i = p * 4;
          const distH = Math.hypot(d[i] - hr, d[i + 1] - hg, d[i + 2] - hb);
          if (distH < 58) {
            const v = Math.round(jepit(1 - distH / 58, 0.25, 1) * 255);
            if (v > maskRambut[p]) maskRambut[p] = v;
          }
        }
      }
    }
  }

  return {
    daftarWajah: wajahTerpilih,
    maskKulit: enkodeMaskerKompak({ w, h, data: maskKulit }, 128),
    maskRambut: enkodeMaskerKompak({ w, h, data: maskRambut }, 128),
    maskWajah: enkodeMaskerKompak({ w, h, data: maskWajah }, 128),
    mesin: 'lokal-potret',
    waktuMs: Date.now() - t0,
  };
}

export async function deteksiWajahDanPotret(sumber, opsi = {}) {
  const { onProgress = null, paksaLokal = false } = opsi;
  if (!paksaLokal) {
    try {
      return await deteksiPotretOnnx(sumber, onProgress);
    } catch {
      /* Fallback mulus ke mesin instan lokal */
    }
  }
  onProgress?.({ fase: 'proses', persen: 80, label: 'Mendeteksi wajah (Mode Instan)...' });
  const lokal = deteksiPotretLokal(sumber);
  onProgress?.({ fase: 'proses', persen: 100, label: 'Selesai' });
  return lokal;
}

/* ── Pembuat Goresan Auto Sensor Wajah & Titik Auto Red-Eye ── */

export function buatGoresanSensorWajah(daftarWajah, mode = 'sensor-mosaic', kuat = 70) {
  if (!Array.isArray(daftarWajah) || !daftarWajah.length) return [];
  const jenis = mode === 'sensor-blur' ? 'sensor-blur' : 'sensor-mosaic';
  return daftarWajah.map((fj, idx) => ({
    id: `wajah_${Date.now().toString(36)}_${idx}`,
    jenis,
    mode: 'kotak',
    kuat: Math.round(jepit(kuat, 20, 100)),
    x1: jepit(fj.x - fj.w * 0.08, 0, 1),
    y1: jepit(fj.y - fj.h * 0.08, 0, 1),
    x2: jepit(fj.x + fj.w * 1.08, 0, 1),
    y2: jepit(fj.y + fj.h * 1.08, 0, 1),
  }));
}

export function deteksiTitikRedEyePadaWajah(sumber, daftarWajah) {
  if (!sumber || !Array.isArray(daftarWajah) || !daftarWajah.length) return [];
  const w = sumber.width || 0, h = sumber.height || 0;
  if (!w || !h) return [];
  const ctx = sumber.getContext?.('2d', { willReadFrequently: true });
  if (!ctx) return [];
  let d;
  try { d = ctx.getImageData(0, 0, w, h).data; } catch { return []; }

  const retouchBaru = [];
  for (const fj of daftarWajah) {
    /* Zona mata berada di 20%..55% tinggi wajah */
    const y0 = Math.max(0, Math.floor((fj.y + fj.h * 0.18) * h));
    const y1 = Math.min(h - 1, Math.ceil((fj.y + fj.h * 0.56) * h));
    const xKiri0 = Math.max(0, Math.floor((fj.x + fj.w * 0.12) * w));
    const xTengah = Math.floor((fj.x + fj.w * 0.5) * w);
    const xKanan1 = Math.min(w - 1, Math.ceil((fj.x + fj.w * 0.88) * w));

    for (const [xa, xb] of [[xKiri0, xTengah], [xTengah, xKanan1]]) {
      let bestScore = 0, bx = -1, by = -1;
      for (let y = y0; y <= y1; y++) {
        for (let x = xa; x <= xb; x++) {
          const i = (y * w + x) * 4;
          const r = d[i], g = d[i + 1], b = d[i + 2];
          /* Pupil merah tajam: R jauh lebih tinggi dari G & B */
          const score = r - Math.max(g, b) * 1.55;
          if (r > 120 && score > 35 && score > bestScore) {
            bestScore = score; bx = x; by = y;
          }
        }
      }
      if (bx >= 0) {
        retouchBaru.push({
          id: `re_${Date.now().toString(36)}_${retouchBaru.length}`,
          jenis: 'redeye',
          titik: [[jepit(bx / w, 0.01, 0.99), jepit(by / h, 0.01, 0.99)]],
          ukuran: Math.max(3, Math.round(fj.w * 18)),
          kuat: 85,
        });
      }
    }
  }
  return retouchBaru;
}

/* ── Render Non-Destruktif Potret AI (Soft Skin, Terangkan Wajah, Warna Rambut) ── */

export function terapkanPotretAi(kanvas, efek) {
  if (!efek) return;
  const adaSkin = !!efek.aiKulitMask && (efek.aiSoftSkin || 0) > 0;
  const adaTerang = !!efek.aiWajahMask && (efek.aiTerangWajah || 0) !== 0;
  const adaRambut = !!efek.aiRambutMask && (efek.aiRambutKuat || 0) > 0;
  if (!adaSkin && !adaTerang && !adaRambut) return;

  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  if (!w || !h) return;

  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const d = img.data;

  /* 1. Auto Soft Skin (edge-preserving bilateral khusus kulit — mata/bibir tetap tajam) */
  if (adaSkin) {
    const m = dekodeMaskerKompak(efek.aiKulitMask);
    if (m) {
      const alpha = skalaMaskerBilinear(m.data, m.w, m.h, w, h);
      const kuat = jepit(efek.aiSoftSkin, 0, 100) / 100;
      const src = new Uint8ClampedArray(d);
      const rad = Math.max(1, Math.min(4, Math.round(Math.min(w, h) * 0.012)));
      const sigC = 28 + kuat * 24;
      const inv2SigC = 1 / (2 * sigC * sigC);

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const p = y * w + x;
          const a = (alpha[p] / 255) * kuat * 0.88;
          if (a < 0.02) continue;
          const i = p * 4;
          const r0 = src[i], g0 = src[i + 1], b0 = src[i + 2];
          let sr = 0, sg = 0, sb = 0, sw = 0;
          for (let dy = -rad; dy <= rad; dy++) {
            const ny = jepit(y + dy, 0, h - 1);
            for (let dx = -rad; dx <= rad; dx++) {
              const nx = jepit(x + dx, 0, w - 1);
              const ni = (ny * w + nx) * 4;
              const dr = src[ni] - r0, dg = src[ni + 1] - g0, db = src[ni + 2] - b0;
              const wt = Math.exp(-(dr * dr + dg * dg + db * db) * inv2SigC);
              sr += src[ni] * wt; sg += src[ni + 1] * wt; sb += src[ni + 2] * wt; sw += wt;
            }
          }
          if (sw > 0) {
            d[i] = Math.round(r0 * (1 - a) + (sr / sw) * a);
            d[i + 1] = Math.round(g0 * (1 - a) + (sg / sw) * a);
            d[i + 2] = Math.round(b0 * (1 - a) + (sb / sw) * a);
          }
        }
      }
    }
  }

  /* 2. Auto Terangkan Wajah (gamma/lift lembut khusus area wajah) */
  if (adaTerang) {
    const m = dekodeMaskerKompak(efek.aiWajahMask);
    if (m) {
      const alpha = skalaMaskerBilinear(m.data, m.w, m.h, w, h);
      const ev = jepit(efek.aiTerangWajah, -50, 100) / 100;
      const gain = Math.pow(2, ev * 0.75);
      for (let p = 0, i = 0; p < w * h; p++, i += 4) {
        const a = alpha[p] / 255;
        if (a < 0.01) continue;
        for (let c = 0; c < 3; c++) {
          const orig = d[i + c] / 255;
          const lifted = jepit(orig * gain + Math.max(0, ev) * 0.06 * (1 - orig), 0, 1);
          d[i + c] = Math.round((orig * (1 - a) + lifted * a) * 255);
        }
      }
    }
  }

  /* 3. Ganti Warna Rambut AI (luminance-preserving tint mempertahankan kilau helai) */
  if (adaRambut) {
    const m = dekodeMaskerKompak(efek.aiRambutMask);
    if (m) {
      const alpha = skalaMaskerBilinear(m.data, m.w, m.h, w, h);
      const kuat = jepit(efek.aiRambutKuat, 0, 100) / 100;
      const [trR, trG, trB] = parseHexRgb(efek.aiRambutWarna || '#7c3aed');
      const lumTarget = Math.max(25, 0.299 * trR + 0.587 * trG + 0.114 * trB);
      for (let p = 0, i = 0; p < w * h; p++, i += 4) {
        const a = (alpha[p] / 255) * kuat * 0.82;
        if (a < 0.01) continue;
        const lumAsli = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const rasio = jepit((lumAsli + 22) / (lumTarget + 22), 0.25, 1.85);
        const nr = jepit(trR * rasio, 0, 255);
        const ng = jepit(trG * rasio, 0, 255);
        const nb = jepit(trB * rasio, 0, 255);
        d[i] = Math.round(d[i] * (1 - a) + nr * a);
        d[i + 1] = Math.round(d[i + 1] * (1 - a) + ng * a);
        d[i + 2] = Math.round(d[i + 2] * (1 - a) + nb * a);
      }
    }
  }

  ctx.putImageData(img, 0, 0);
}

/* ── AI-3: Deteksi Objek (YOLOv8n ONNX + Attention Saliency) & Auto Smart Crop ── */

async function deteksiObjekOnnx(sumber, onProgress = null) {
  const { ort, sesi } = await ambilAtauBuatSesiOnnx('smart-crop-obj', onProgress);
  const S = 320;
  onProgress?.({ fase: 'proses', persen: 60, label: 'Mendeteksi objek utama AI...' });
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
  const inName = sesi.inputNames?.[0] || 'images';
  const out = await sesi.run({ [inName]: new ort.Tensor('float32', inp, [1, 3, S, S]) });
  const tensor = out[sesi.outputNames?.[0] || Object.keys(out)[0]];
  const data = tensor?.data;
  const dims = tensor?.dims || [];
  if (!data || dims.length < 3) throw new Error('Output YOLOv8 tidak valid');

  /* YOLOv8 output standar: [1, 84, N] -> cx, cy, bw, bh, 80 skor kelas */
  const fitur = dims[1], jumlah = dims[2];
  let best = null;
  for (let j = 0; j < jumlah; j++) {
    let maxSkor = 0, kelas = 0;
    for (let c = 4; c < fitur; c++) {
      const sc = data[c * jumlah + j];
      if (sc > maxSkor) { maxSkor = sc; kelas = c - 4; }
    }
    if (maxSkor < 0.3) continue;
    const cx = data[0 * jumlah + j] / S;
    const cy = data[1 * jumlah + j] / S;
    const bw = data[2 * jumlah + j] / S;
    const bh = data[3 * jumlah + j] / S;
    /* Prioritaskan kelas 'person' (kelas 0) & objek berarea besar */
    const prioritas = maxSkor * (kelas === 0 ? 1.45 : 1.0) * (0.6 + Math.min(1, bw * bh * 4));
    if (!best || prioritas > best.prioritas) {
      best = {
        x: jepit(cx - bw / 2, 0, 0.95),
        y: jepit(cy - bh / 2, 0, 0.95),
        w: jepit(bw, 0.05, 1),
        h: jepit(bh, 0.05, 1),
        skor: maxSkor,
        prioritas,
      };
    }
  }
  if (!best) throw new Error('Tidak ada objek kuat terdeteksi');
  return { kotak: best, mesin: 'onnx-yolo' };
}

export function deteksiFokusLokal(sumber) {
  /* Prioritas 1: jika ada wajah terdeteksi, fokuskan langsung ke gabungan seluruh wajah */
  const potret = deteksiPotretLokal(sumber);
  if (potret.daftarWajah.length > 0) {
    let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    for (const f of potret.daftarWajah) {
      x0 = Math.min(x0, f.x);
      y0 = Math.min(y0, f.y);
      x1 = Math.max(x1, f.x + f.w);
      y1 = Math.max(y1, f.y + f.h);
    }
    return {
      kotak: { x: x0, y: y0, w: Math.max(0.08, x1 - x0), h: Math.max(0.08, y1 - y0), skor: 0.9 },
      mesin: 'lokal-wajah',
    };
  }

  /* Prioritas 2: Peta Saliency Warna + Energi Tepi Sobel */
  const sw = sumber.naturalWidth || sumber.width || 0;
  const sh = sumber.naturalHeight || sumber.height || 0;
  if (!sw || !sh) return { kotak: { x: 0.25, y: 0.25, w: 0.5, h: 0.5, skor: 0.5 }, mesin: 'lokal-saliency' };

  const sk = Math.min(1, 96 / Math.max(sw, sh));
  const w = Math.max(12, Math.round(sw * sk));
  const h = Math.max(12, Math.round(sh * sk));
  const tmp = document.createElement('canvas');
  tmp.width = w; tmp.height = h;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sumber, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;

  /* Rata-rata warna tepi sebagai referensi latar */
  let br = 0, bg = 0, bb = 0, bc = 0;
  for (let x = 0; x < w; x++) {
    for (const y of [0, h - 1]) {
      const i = (y * w + x) * 4;
      br += d[i]; bg += d[i + 1]; bb += d[i + 2]; bc++;
    }
  }
  br /= Math.max(1, bc); bg /= Math.max(1, bc); bb /= Math.max(1, bc);

  const sal = new Float32Array(w * h);
  let maxS = 1e-5;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const i = p * 4;
      const distWarna = Math.hypot(d[i] - br, d[i + 1] - bg, d[i + 2] - bb);
      const gx = Math.abs(d[(p + 1) * 4] - d[(p - 1) * 4]) + Math.abs(d[(p + 1) * 4 + 1] - d[(p - 1) * 4 + 1]);
      const gy = Math.abs(d[(p + w) * 4] - d[(p - w) * 4]) + Math.abs(d[(p + w) * 4 + 1] - d[(p - w) * 4 + 1]);
      const s = distWarna + (gx + gy) * 0.35;
      sal[p] = s;
      if (s > maxS) maxS = s;
    }
  }

  /* Ambil bounding box area dengan saliency > 45% maksimum */
  const ambang = maxS * 0.45;
  let x0 = w, y0 = h, x1 = 0, y1 = 0, hit = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (sal[y * w + x] >= ambang) {
        hit++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }

  if (hit < 4) return { kotak: { x: 0.2, y: 0.2, w: 0.6, h: 0.6, skor: 0.5 }, mesin: 'lokal-saliency' };
  return {
    kotak: {
      x: jepit(x0 / w, 0, 0.92),
      y: jepit(y0 / h, 0, 0.92),
      w: jepit((x1 - x0 + 1) / w, 0.08, 1),
      h: jepit((y1 - y0 + 1) / h, 0.08, 1),
      skor: 0.8,
    },
    mesin: 'lokal-saliency',
  };
}

/**
 * Menghitung area crop ternormalisasi `{ x, y, w, h, rasio }` untuk rasio target
 * agar seluruh kotak subjek/wajah berada nyaman di dalam bingkai dengan headroom estetis.
 */
export function hitungSmartCrop(kotakFokus, lebarFoto, tinggiFoto, rasioId = '4:5', rasioNilai = 4 / 5) {
  const sw = Math.max(1, Number(lebarFoto) || 100);
  const sh = Math.max(1, Number(tinggiFoto) || 100);
  const rasioAsli = sw / sh;
  const rTarget = (Number(rasioNilai) > 0) ? Number(rasioNilai) : (4 / 5);

  /* Ukuran jendela crop terbesar dalam kanvas [0..1] yang tepat memiliki rasio rTarget */
  let cw = 1, ch = 1;
  if (rTarget > rasioAsli) {
    /* Lebih lebar dari foto -> potong tinggi */
    cw = 1;
    ch = rasioAsli / rTarget;
  } else {
    /* Lebih sempit dari foto -> potong lebar */
    ch = 1;
    cw = rTarget / rasioAsli;
  }

  const f = kotakFokus || { x: 0.25, y: 0.25, w: 0.5, h: 0.5 };
  const fcx = f.x + f.w * 0.5;
  /* Sedikit angkat titik fokus (Rule of Thirds / headroom potret agar kepala tidak terpotong) */
  const fcy = f.y + f.h * 0.44;

  /* Jika subjek lebih kecil dari jendela, pusatkan jendela ke subjek sambil menjepit ke [0..1] */
  let cx = jepit(fcx - cw * 0.5, 0, 1 - cw);
  let cy = jepit(fcy - ch * 0.5, 0, 1 - ch);

  /* Pastikan batas kiri/atas subjek tidak terpotong bila jendela cukup lebar */
  if (f.w <= cw) {
    if (f.x < cx) cx = jepit(f.x - 0.02, 0, 1 - cw);
    if (f.x + f.w > cx + cw) cx = jepit(f.x + f.w + 0.02 - cw, 0, 1 - cw);
  }
  if (f.h <= ch) {
    if (f.y < cy) cy = jepit(f.y - 0.02, 0, 1 - ch);
    if (f.y + f.h > cy + ch) cy = jepit(f.y + f.h + 0.02 - ch, 0, 1 - ch);
  }

  return {
    x: Math.round(cx * 10000) / 10000,
    y: Math.round(cy * 10000) / 10000,
    w: Math.round(cw * 10000) / 10000,
    h: Math.round(ch * 10000) / 10000,
    rasio: rasioId || '4:5',
  };
}

export async function deteksiObjekDanSmartCrop(sumber, rasioId = '4:5', rasioNilai = 4 / 5, opsi = {}) {
  const { onProgress = null, paksaLokal = false } = opsi;
  const sw = sumber.naturalWidth || sumber.width || 100;
  const sh = sumber.naturalHeight || sumber.height || 100;
  let det = null;
  if (!paksaLokal) {
    try {
      det = await deteksiObjekOnnx(sumber, onProgress);
    } catch {
      /* Fallback mulus ke deteksi fokus lokal */
    }
  }
  if (!det) {
    onProgress?.({ fase: 'proses', persen: 80, label: 'Menghitung Smart Crop AI...' });
    det = deteksiFokusLokal(sumber);
  }
  onProgress?.({ fase: 'proses', persen: 100, label: 'Selesai' });
  return {
    crop: hitungSmartCrop(det.kotak, sw, sh, rasioId, rasioNilai),
    kotak: det.kotak,
    mesin: det.mesin,
  };
}
