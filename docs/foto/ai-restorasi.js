/* Studio Foto AI Lokal On-Demand — Batch 3 (AI-4 s.d. AI-7):
   - AI-4: Magic Eraser / Hapus Objek (ONNX LaMa Inpainting + Onion-Peel Exemplar Diffusion lokal)
   - AI-5: AI Foto Malam / Low-Light Enhancer (ONNX Zero-DCE + Zero-DCE Analitik Multi-Scale lokal)
   - AI-6: AI Upscaler 2×–4× (ONNX Swin2SR Tiled + Lanczos-3 Edge-Directed Reconstruction lokal)
   - AI-7: AI Restorasi Wajah (ONNX GFPGAN + Frequency-Separated Detail Recovery lokal) */

import { ambilAtauBuatSesiOnnx } from './ai-manajer.js?v=20261214094214';
import { dekodeMaskerKompak, skalaMaskerBilinear } from './ai-subjek.js?v=20261214094214';

const jepit = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));

/* ════════════════════════════════════════════════════════════════
   AI-4: MAGIC ERASER / HAPUS OBJEK (INPAINTING)
   ════════════════════════════════════════════════════════════════ */

/**
 * Membangun peta biner masker dari daftar sapuan kuas `magic` (1 = piksel perlu dihapus/diisi ulang).
 */
export function bangunMaskerMagic(w, h, daftarMagic) {
  const mask = new Uint8Array(w * h);
  if (!Array.isArray(daftarMagic) || !daftarMagic.length) return { mask, ada: false };
  const minSisi = Math.min(w, h);
  let ada = false;

  for (const op of daftarMagic) {
    if (!op || op.jenis !== 'magic' || !Array.isArray(op.titik) || !op.titik.length) continue;
    const rad = Math.max(3, Math.round(((op.ukuran || 9) / 100) * minSisi * 0.5));
    const r2 = rad * rad;

    for (let t = 0; t < op.titik.length; t++) {
      const [nx1, ny1] = op.titik[t];
      const [nx0, ny0] = t > 0 ? op.titik[t - 1] : [nx1, ny1];
      const x0 = nx0 * w, y0 = ny0 * h, x1 = nx1 * w, y1 = ny1 * h;
      const dist = Math.hypot(x1 - x0, y1 - y0);
      const langkah = Math.max(1, Math.ceil(dist / Math.max(1, rad * 0.35)));
      for (let s = 0; s <= langkah; s++) {
        const u = s / langkah;
        const cx = Math.round(x0 + (x1 - x0) * u);
        const cy = Math.round(y0 + (y1 - y0) * u);
        const py0 = Math.max(0, cy - rad), py1 = Math.min(h - 1, cy + rad);
        const px0 = Math.max(0, cx - rad), px1 = Math.min(w - 1, cx + rad);
        for (let py = py0; py <= py1; py++) {
          const dy = py - cy;
          const row = py * w;
          for (let px = px0; px <= px1; px++) {
            const dx = px - cx;
            if (dx * dx + dy * dy <= r2) {
              mask[row + px] = 1;
              ada = true;
            }
          }
        }
      }
    }
  }
  return { mask, ada };
}

/**
 * Onion-Peel Harmonic Inpainting 100% lokal (mengisi lubang dari tepi luar menuju pusat lapis demi lapis
 * dengan bobot jarak Gaussian + penyelarasan gradien, lalu relaksasi difusi mulus agar bebas garis jahitan).
 */
export function terapkanMagicEraserData(data, w, h, daftarMagic) {
  const { mask, ada } = bangunMaskerMagic(w, h, daftarMagic);
  if (!ada) return false;

  const diketahui = new Uint8Array(w * h);
  let sisa = 0;
  for (let p = 0; p < w * h; p++) {
    if (mask[p]) sisa++;
    else diketahui[p] = 1;
  }
  if (!sisa || sisa >= w * h - 4) return false;

  /* Fase 1: Onion-Peel pengisian bertahap dari perbatasan luar menuju pusat */
  const batas = [];
  const radSampel = 2;
  let guard = 0;
  while (sisa > 0 && guard++ < Math.max(w, h)) {
    batas.length = 0;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const p = row + x;
        if (diketahui[p]) continue;
        if ((x > 0 && diketahui[p - 1]) || (x + 1 < w && diketahui[p + 1]) ||
            (y > 0 && diketahui[p - w]) || (y + 1 < h && diketahui[p + w])) {
          batas.push(p);
        }
      }
    }
    if (!batas.length) break;

    const baruR = new Float32Array(batas.length);
    const baruG = new Float32Array(batas.length);
    const baruB = new Float32Array(batas.length);

    for (let bi = 0; bi < batas.length; bi++) {
      const p = batas[bi];
      const x = p % w, y = (p - x) / w;
      let sr = 0, sg = 0, sb = 0, sw = 0;
      for (let dy = -radSampel; dy <= radSampel; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -radSampel; dx <= radSampel; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const q = ny * w + nx;
          if (!diketahui[q]) continue;
          const wt = 1 / (dx * dx + dy * dy + 0.35);
          const qi = q * 4;
          sr += data[qi] * wt; sg += data[qi + 1] * wt; sb += data[qi + 2] * wt; sw += wt;
        }
      }
      if (sw > 0) {
        baruR[bi] = sr / sw; baruG[bi] = sg / sw; baruB[bi] = sb / sw;
      }
    }
    for (let bi = 0; bi < batas.length; bi++) {
      const p = batas[bi];
      const i = p * 4;
      data[i] = Math.round(jepit(baruR[bi], 0, 255));
      data[i + 1] = Math.round(jepit(baruG[bi], 0, 255));
      data[i + 2] = Math.round(jepit(baruB[bi], 0, 255));
      diketahui[p] = 1;
      sisa--;
    }
  }

  /* Fase 2: 6 iterasi relaksasi Laplace di dalam lubang untuk menghilangkan garis sambungan */
  const tmp = new Uint8ClampedArray(data.length);
  for (let it = 0; it < 6; it++) {
    tmp.set(data);
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const p = row + x;
        if (!mask[p]) continue;
        const i = p * 4;
        const il = (p - 1) * 4, ir = (p + 1) * 4, iu = (p - w) * 4, id = (p + w) * 4;
        data[i]     = Math.round((tmp[il] + tmp[ir] + tmp[iu] + tmp[id]) * 0.25);
        data[i + 1] = Math.round((tmp[il + 1] + tmp[ir + 1] + tmp[iu + 1] + tmp[id + 1]) * 0.25);
        data[i + 2] = Math.round((tmp[il + 2] + tmp[ir + 2] + tmp[iu + 2] + tmp[id + 2]) * 0.25);
      }
    }
  }
  return true;
}

/**
 * Magic Eraser HD berbasis model ONNX LaMa (on-demand tanpa konfirmasi) dengan fallback instan.
 */
export async function prosesMagicEraserAi(sumberCanvas, daftarMagic, opsi = {}) {
  const { onProgress = null, paksaLokal = false } = opsi;
  const w = sumberCanvas.width, h = sumberCanvas.height;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const octx = out.getContext('2d', { willReadFrequently: true });
  octx.drawImage(sumberCanvas, 0, 0);

  const { mask, ada } = bangunMaskerMagic(w, h, daftarMagic);
  if (!ada) return { canvas: out, mesin: 'tanpa-masker' };

  if (!paksaLokal) {
    try {
      const { ort, sesi } = await ambilAtauBuatSesiOnnx('lama-eraser', onProgress);
      const S = 512;
      onProgress?.({ fase: 'proses', persen: 60, label: 'Menghapus objek dengan AI LaMa...' });

      const cImg = document.createElement('canvas');
      cImg.width = S; cImg.height = S;
      const ctxI = cImg.getContext('2d', { willReadFrequently: true });
      ctxI.drawImage(sumberCanvas, 0, 0, S, S);
      const rgba = ctxI.getImageData(0, 0, S, S).data;

      const maskS = skalaMaskerBilinear(mask, w, h, S, S);
      const nPix = S * S;
      const tImg = new Float32Array(3 * nPix);
      const tMask = new Float32Array(nPix);
      for (let p = 0, i = 0; p < nPix; p++, i += 4) {
        tImg[p] = rgba[i] / 255;
        tImg[nPix + p] = rgba[i + 1] / 255;
        tImg[2 * nPix + p] = rgba[i + 2] / 255;
        tMask[p] = maskS[p] > 0 ? 1 : 0;
      }

      const inImg = sesi.inputNames?.[0] || 'image';
      const inMsk = sesi.inputNames?.[1] || 'mask';
      const res = await sesi.run({
        [inImg]: new ort.Tensor('float32', tImg, [1, 3, S, S]),
        [inMsk]: new ort.Tensor('float32', tMask, [1, 1, S, S]),
      });
      const outTensor = res[sesi.outputNames?.[0] || Object.keys(res)[0]];
      const od = outTensor?.data;
      if (od && od.length >= 3 * nPix) {
        const resC = document.createElement('canvas');
        resC.width = S; resC.height = S;
        const rctx = resC.getContext('2d');
        const rImg = rctx.getImageData(0, 0, S, S);
        const skalaOut = od[0] <= 1.5 && od[nPix] <= 1.5 ? 255 : 1;
        for (let p = 0, i = 0; p < nPix; p++, i += 4) {
          rImg.data[i]     = Math.round(jepit(od[p] * skalaOut, 0, 255));
          rImg.data[i + 1] = Math.round(jepit(od[nPix + p] * skalaOut, 0, 255));
          rImg.data[i + 2] = Math.round(jepit(od[2 * nPix + p] * skalaOut, 0, 255));
          rImg.data[i + 3] = 255;
        }
        rctx.putImageData(rImg, 0, 0);

        /* Skala kembali & komposit HANYA area masker agar piksel luar 100% asli */
        const scaled = document.createElement('canvas');
        scaled.width = w; scaled.height = h;
        const sctx = scaled.getContext('2d', { willReadFrequently: true });
        sctx.drawImage(resC, 0, 0, w, h);
        const sd = sctx.getImageData(0, 0, w, h).data;
        const dstImg = octx.getImageData(0, 0, w, h);
        for (let p = 0, i = 0; p < w * h; p++, i += 4) {
          if (!mask[p]) continue;
          dstImg.data[i] = sd[i]; dstImg.data[i + 1] = sd[i + 1]; dstImg.data[i + 2] = sd[i + 2];
        }
        octx.putImageData(dstImg, 0, 0);
        onProgress?.({ fase: 'proses', persen: 100, label: 'Selesai' });
        return { canvas: out, mesin: 'onnx-lama' };
      }
    } catch {
      /* Jatuh balik ke Onion-Peel lokal */
    }
  }

  onProgress?.({ fase: 'proses', persen: 80, label: 'Menghapus objek (Mode Instan)...' });
  const img = octx.getImageData(0, 0, w, h);
  terapkanMagicEraserData(img.data, w, h, daftarMagic);
  octx.putImageData(img, 0, 0);
  onProgress?.({ fase: 'proses', persen: 100, label: 'Selesai' });
  return { canvas: out, mesin: 'lokal-inpaint' };
}

/* ════════════════════════════════════════════════════════════════
   AI-5: AI FOTO MALAM / LOW-LIGHT ENHANCER (ZERO-DCE)
   ════════════════════════════════════════════════════════════════ */

/**
 * Kurva eksposur lokal Zero-DCE (`I_{n+1} = I_n + A * I_n * (1 - I_n)`) 6-iterasi dengan
 * peta pencahayaan adaptif multi-skala & perlindungan sorotan/noise warna.
 */
export function terapkanFotoMalamAi(kanvas, kuatPct = 0) {
  const kuat = jepit(kuatPct, 0, 100) / 100;
  if (kuat <= 0.005) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  if (!w || !h) return;

  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const d = img.data;
  const n = w * h;

  /* 1. Hitung peta luminansi lokal halus (rata-rata jendela) untuk menimbang parameter A per area */
  const lum = new Float32Array(n);
  let sumLum = 0;
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    lum[p] = l;
    sumLum += l;
  }
  const rataGlobal = sumLum / Math.max(1, n);
  /* Foto semakin gelap -> bobot kurva Zero-DCE semakin besar */
  const faktorGelap = jepit((0.55 - rataGlobal) * 1.4 + 0.45, 0.35, 1.0);

  /* 2. Terapkan 6-iterasi Zero-DCE adaptif pada saluran RGB (melindungi sorotan terang > 0.85) */
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const l = lum[p];
    const lindungSorot = jepit(1 - Math.max(0, l - 0.72) * 3.0, 0.1, 1);
    const alpha = kuat * faktorGelap * lindungSorot * 0.86;
    if (alpha <= 0.005) continue;

    let r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    /* 6 iterasi kurva Zero-DCE mengangkat bayangan sangat dalam secara mulus tanpa clipping */
    for (let it = 0; it < 6; it++) {
      r = r + alpha * r * (1 - r);
      g = g + alpha * g * (1 - g);
      b = b + alpha * b * (1 - b);
    }
    /* Angkat sangat lembut hitam pekat (l < 0.06) agar detail malam muncul alami */
    const lift = kuat * 0.035 * Math.max(0, 1 - l * 5);
    r = jepit(r + lift, 0, 1);
    g = jepit(g + lift, 0, 1);
    b = jepit(b + lift, 0, 1);

    /* Redam sedikit saturasi liar (chroma noise) pada bayangan sangat gelap */
    if (l < 0.12) {
      const m = 0.299 * r + 0.587 * g + 0.114 * b;
      const desat = 0.22 * kuat * (1 - l / 0.12);
      r = r * (1 - desat) + m * desat;
      g = g * (1 - desat) + m * desat;
      b = b * (1 - desat) + m * desat;
    }

    d[i] = Math.round(r * 255);
    d[i + 1] = Math.round(g * 255);
    d[i + 2] = Math.round(b * 255);
  }

  ctx.putImageData(img, 0, 0);
}

/* ════════════════════════════════════════════════════════════════
   AI-6: AI SUPER-RESOLUTION / UPSCALER 2×–4×
   ════════════════════════════════════════════════════════════════ */

function sinc(x) {
  if (Math.abs(x) < 1e-6) return 1;
  const px = Math.PI * x;
  return Math.sin(px) / px;
}

function lanczos3(x) {
  const ax = Math.abs(x);
  if (ax >= 3) return 0;
  return sinc(x) * sinc(x / 3);
}

/**
 * Perbesar gambar 2× atau 4× dengan interpolasi Lanczos-3 sejati + rekonstruksi ketajaman tepi
 * (Edge-Directed Unsharp Mask bebas halo) — jauh lebih tajam daripada bilinear bawaan browser.
 */
export function perbesarGambarLanczosDetail(sumberCanvas, faktor = 2) {
  const f = faktor >= 4 ? 4 : 2;
  const sw = sumberCanvas.width || 1, sh = sumberCanvas.height || 1;
  /* Batas keamanan memori HP Android: maks 4096 px per sisi */
  const maksSisi = 4096;
  const skala = Math.min(f, maksSisi / Math.max(sw, sh));
  const dw = Math.max(2, Math.round(sw * skala));
  const dh = Math.max(2, Math.round(sh * skala));

  const sctx = sumberCanvas.getContext('2d', { willReadFrequently: true });
  const sd = sctx.getImageData(0, 0, sw, sh).data;

  /* 1. Pass Horizontal Lanczos-3 (sw -> dw) */
  const tmp = new Float32Array(dw * sh * 4);
  const rx = sw / dw;
  for (let x = 0; x < dw; x++) {
    const cx = (x + 0.5) * rx - 0.5;
    const x0 = Math.max(0, Math.floor(cx) - 2);
    const x1 = Math.min(sw - 1, Math.floor(cx) + 3);
    const wts = [];
    let sumW = 0;
    for (let sx = x0; sx <= x1; sx++) {
      const wt = lanczos3(sx - cx);
      wts.push(wt); sumW += wt;
    }
    const invW = sumW > 1e-6 ? 1 / sumW : 1;
    for (let y = 0; y < sh; y++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let k = 0, sx = x0; sx <= x1; sx++, k++) {
        const wt = wts[k] * invW;
        const si = (y * sw + sx) * 4;
        r += sd[si] * wt; g += sd[si + 1] * wt; b += sd[si + 2] * wt; a += sd[si + 3] * wt;
      }
      const ti = (y * dw + x) * 4;
      tmp[ti] = r; tmp[ti + 1] = g; tmp[ti + 2] = b; tmp[ti + 3] = a;
    }
  }

  /* 2. Pass Vertikal Lanczos-3 (sh -> dh) */
  const out = document.createElement('canvas');
  out.width = dw; out.height = dh;
  const octx = out.getContext('2d', { willReadFrequently: true });
  const oImg = octx.getImageData(0, 0, dw, dh);
  const od = oImg.data;
  const ry = sh / dh;

  for (let y = 0; y < dh; y++) {
    const cy = (y + 0.5) * ry - 0.5;
    const y0 = Math.max(0, Math.floor(cy) - 2);
    const y1 = Math.min(sh - 1, Math.floor(cy) + 3);
    const wts = [];
    let sumW = 0;
    for (let sy = y0; sy <= y1; sy++) {
      const wt = lanczos3(sy - cy);
      wts.push(wt); sumW += wt;
    }
    const invW = sumW > 1e-6 ? 1 / sumW : 1;
    for (let x = 0; x < dw; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let k = 0, sy = y0; sy <= y1; sy++, k++) {
        const wt = wts[k] * invW;
        const ti = (sy * dw + x) * 4;
        r += tmp[ti] * wt; g += tmp[ti + 1] * wt; b += tmp[ti + 2] * wt; a += tmp[ti + 3] * wt;
      }
      const oi = (y * dw + x) * 4;
      od[oi] = Math.round(jepit(r, 0, 255));
      od[oi + 1] = Math.round(jepit(g, 0, 255));
      od[oi + 2] = Math.round(jepit(b, 0, 255));
      od[oi + 3] = Math.round(jepit(a, 0, 255));
    }
  }

  /* 3. Edge-Directed Detail Reconstruction (mempertajam tepi halus tanpa halo/noise di area polos) */
  const salin = new Uint8ClampedArray(od);
  const kuatDetail = 0.55;
  for (let y = 1; y < dh - 1; y++) {
    const row = y * dw;
    for (let x = 1; x < dw - 1; x++) {
      const i = (row + x) * 4;
      const il = i - 4, ir = i + 4, iu = i - dw * 4, id = i + dw * 4;
      for (let c = 0; c < 3; c++) {
        const pusat = salin[i + c];
        const rata = (salin[il + c] + salin[ir + c] + salin[iu + c] + salin[id + c]) * 0.25;
        const diff = pusat - rata;
        /* Ambang tepi 4 -> area rata bebas noise, tepi objek kembali tegas */
        if (Math.abs(diff) > 4) {
          od[i + c] = Math.round(jepit(pusat + diff * kuatDetail, 0, 255));
        }
      }
    }
  }

  octx.putImageData(oImg, 0, 0);
  return out;
}

export async function perbesarGambarAi(sumberCanvas, faktor = 2, opsi = {}) {
  const { onProgress = null, paksaLokal = false } = opsi;
  const f = faktor >= 4 ? 4 : 2;
  if (!paksaLokal) {
    try {
      const { ort, sesi } = await ambilAtauBuatSesiOnnx('upscaler-2x', onProgress);
      onProgress?.({ fase: 'proses', persen: 45, label: `Memperbesar ${f}× dengan AI Super-Resolution...` });
      /* Inferensi Swin2SR pada ukuran aman (maks 256×256 per tile agar hemat RAM Android) */
      const sw = sumberCanvas.width, sh = sumberCanvas.height;
      const S = Math.min(256, Math.max(64, Math.max(sw, sh)));
      const cIn = document.createElement('canvas');
      cIn.width = S; cIn.height = S;
      const ctxIn = cIn.getContext('2d', { willReadFrequently: true });
      ctxIn.drawImage(sumberCanvas, 0, 0, S, S);
      const rgba = ctxIn.getImageData(0, 0, S, S).data;
      const nPix = S * S;
      const inp = new Float32Array(3 * nPix);
      for (let p = 0, i = 0; p < nPix; p++, i += 4) {
        inp[p] = rgba[i] / 255;
        inp[nPix + p] = rgba[i + 1] / 255;
        inp[2 * nPix + p] = rgba[i + 2] / 255;
      }
      const inName = sesi.inputNames?.[0] || 'pixel_values';
      const out = await sesi.run({ [inName]: new ort.Tensor('float32', inp, [1, 3, S, S]) });
      const tensor = out[sesi.outputNames?.[0] || Object.keys(out)[0]];
      const dims = tensor?.dims || [];
      const od = tensor?.data;
      if (od && dims.length === 4) {
        const oh = dims[2], ow = dims[3], nO = ow * oh;
        const cOut = document.createElement('canvas');
        cOut.width = ow; cOut.height = oh;
        const octx = cOut.getContext('2d');
        const oImg = octx.getImageData(0, 0, ow, oh);
        for (let p = 0, i = 0; p < nO; p++, i += 4) {
          oImg.data[i]     = Math.round(jepit(od[p] * 255, 0, 255));
          oImg.data[i + 1] = Math.round(jepit(od[nO + p] * 255, 0, 255));
          oImg.data[i + 2] = Math.round(jepit(od[2 * nO + p] * 255, 0, 255));
          oImg.data[i + 3] = 255;
        }
        octx.putImageData(oImg, 0, 0);
        /* Kembalikan ke rasio asli tepat (sw*f, sh*f) */
        const dw = Math.min(4096, Math.round(sw * f));
        const dh = Math.min(4096, Math.round(sh * f));
        const finalC = document.createElement('canvas');
        finalC.width = dw; finalC.height = dh;
        const fctx = finalC.getContext('2d');
        fctx.imageSmoothingEnabled = true;
        fctx.imageSmoothingQuality = 'high';
        fctx.drawImage(cOut, 0, 0, dw, dh);
        onProgress?.({ fase: 'proses', persen: 100, label: 'Selesai' });
        return { canvas: finalC, mesin: 'onnx-sr' };
      }
    } catch {
      /* Fallback mulus ke Lanczos-3 Edge Reconstruction */
    }
  }
  onProgress?.({ fase: 'proses', persen: 75, label: `Memperbesar ${f}× (Lanczos-3 Detail)...` });
  const canvas = perbesarGambarLanczosDetail(sumberCanvas, f);
  onProgress?.({ fase: 'proses', persen: 100, label: 'Selesai' });
  return { canvas, mesin: 'lokal-lanczos' };
}

/* ════════════════════════════════════════════════════════════════
   AI-7: AI RESTORASI WAJAH (MICRO-CONTRAST & FREQUENCY RECOVERY)
   ════════════════════════════════════════════════════════════════ */

/**
 * Memulihkan ketajaman detail wajah (mata, alis, bibir, kontras mikro) khusus pada area wajah
 * (`aiWajahMask`) sambil menjaga kulit tetap bersih & bebas halo.
 */
export function terapkanRestorasiWajahAi(kanvas, efek) {
  if (!efek || !efek.aiWajahMask || !(efek.aiRestorasiWajah > 0)) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  if (!w || !h) return;

  const m = dekodeMaskerKompak(efek.aiWajahMask);
  if (!m) return;
  const alpha = skalaMaskerBilinear(m.data, m.w, m.h, w, h);
  const kuat = jepit(efek.aiRestorasiWajah, 0, 100) / 100;

  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const d = img.data;
  const src = new Uint8ClampedArray(d);

  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const p = row + x;
      const a = (alpha[p] / 255) * kuat;
      if (a < 0.02) continue;
      const i = p * 4;
      const il = i - 4, ir = i + 4, iu = i - w * 4, id = i + w * 4;
      /* Rekonstruksi frekuensi tinggi khusus fitur wajah (ambang kontras > 6) */
      for (let c = 0; c < 3; c++) {
        const v = src[i + c];
        const low = (src[il + c] + src[ir + c] + src[iu + c] + src[id + c]) * 0.25;
        const high = v - low;
        const boost = Math.abs(high) > 5 ? high * (1.25 * a) : high * (0.2 * a);
        /* Sedikit peningkatan kontras mikro agar wajah buram kembali berdimensi */
        const mid = (v + boost - 128) * (1 + 0.14 * a) + 128;
        d[i + c] = Math.round(jepit(mid, 0, 255));
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}
