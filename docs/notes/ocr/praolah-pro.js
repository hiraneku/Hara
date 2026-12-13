/* B3 · Upgrade OCR Dokumen Pro (Pra-olah Dokumen Anti-Bayangan, Auto-Deskew, Pasca-Rapikan, & ONNX `ocr-pro`):
   Meningkatkan akurasi pembacaan teks untuk foto struk miring, papan tulis redup, bayangan HP,
   dan dokumen campuran ID / EN / JA — 100% lokal di perangkat! */

import { ambilAtauBuatSesiOnnx } from '../../foto/ai-manajer.js?v=20261213100232';

function jepit(v, a, b) { return Math.min(b, Math.max(a, Number(v) || 0)); }

/* ── 1. Deteksi Kemiringan Baris Teks (-12°..+12°) via Horizontal Projection Variance ── */
export function deteksiKemiringanTeks(gray, w, h) {
  if (!gray || w < 24 || h < 24) return 0;

  /* Downsample ke maks 160 px supaya deteksi super cepat (< 10 ms di ponsel) */
  const sk = Math.min(1, 160 / Math.max(w, h));
  const sw = Math.max(16, Math.round(w * sk));
  const sh = Math.max(16, Math.round(h * sk));
  const gelap = new Uint8Array(sw * sh);

  let sum = 0;
  const gKecil = new Uint8Array(sw * sh);
  for (let y = 0; y < sh; y++) {
    const sy = Math.min(h - 1, Math.floor(y / sk));
    for (let x = 0; x < sw; x++) {
      const sx = Math.min(w - 1, Math.floor(x / sk));
      const v = gray[sy * w + sx];
      gKecil[y * sw + x] = v;
      sum += v;
    }
  }
  const rata = sum / (sw * sh);
  const ambang = Math.max(30, rata - 24);
  let jmlTinta = 0;
  for (let i = 0; i < sw * sh; i++) {
    if (gKecil[i] < ambang) { gelap[i] = 1; jmlTinta++; }
  }
  /* Terlalu kosong atau terlalu penuh -> tidak perlu deskew */
  const rasioTinta = jmlTinta / (sw * sh);
  if (rasioTinta < 0.015 || rasioTinta > 0.72) return 0;

  const cx = sw * 0.5, cy = sh * 0.5;
  const skorSudut = deg => {
    const rad = (deg * Math.PI) / 180;
    const ca = Math.cos(rad), sa = Math.sin(rad);
    const proj = new Int32Array(sh);
    for (let y = 0; y < sh; y++) {
      const dy = y - cy;
      for (let x = 0; x < sw; x++) {
        if (!gelap[y * sw + x]) continue;
        const ny = Math.round((x - cx) * sa + dy * ca + cy);
        if (ny >= 0 && ny < sh) proj[ny]++;
      }
    }
    let m = 0;
    for (let y = 0; y < sh; y++) m += proj[y];
    m /= sh;
    let varSum = 0;
    for (let y = 0; y < sh; y++) { const d = proj[y] - m; varSum += d * d; }
    return varSum;
  };

  /* Pencarian kasar tiap 1° pada [-12, 12] */
  let bestDeg = 0, bestSkor = skorSudut(0);
  const skorNol = bestSkor;
  for (let d = -12; d <= 12; d++) {
    if (d === 0) continue;
    const s = skorSudut(d);
    if (s > bestSkor) { bestSkor = s; bestDeg = d; }
  }
  /* Perhalus tiap 0.25° di sekitar puncak */
  const pusat = bestDeg;
  for (let step = -3; step <= 3; step++) {
    const d = pusat + step * 0.25;
    if (d < -12 || d > 12) continue;
    const s = skorSudut(d);
    if (s > bestSkor) { bestSkor = s; bestDeg = d; }
  }

  /* Hanya koreksi bila peningkatan ketajaman proyeksi baris signifikan (> 6%) */
  if (Math.abs(bestDeg) < 0.75 || bestSkor < skorNol * 1.06) return 0;
  return Math.round(bestDeg * 100) / 100;
}

/* ── 2. Anti-Bayangan & Peningkatan Kontras Huruf via Integral Image O(W*H) ── */
export function normalisasiDokumenPro(rgba, w, h) {
  if (!rgba || !w || !h) return new Uint8ClampedArray(0);
  const n = w * h;
  const gray = new Uint8Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    gray[p] = Math.round(0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]);
  }

  /* Integral image ukuran (w+1) x (h+1) */
  const iw = w + 1;
  const integ = new Float64Array(iw * (h + 1));
  for (let y = 1; y <= h; y++) {
    let rowSum = 0;
    const rOff = y * iw, pOff = (y - 1) * iw, gOff = (y - 1) * w;
    for (let x = 1; x <= w; x++) {
      rowSum += gray[gOff + x - 1];
      integ[rOff + x] = integ[pOff + x] + rowSum;
    }
  }

  const rad = Math.max(8, Math.min(28, Math.round(Math.min(w, h) * 0.035)));
  const out = new Uint8ClampedArray(n * 4);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - rad), y1 = Math.min(h - 1, y + rad);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - rad), x1 = Math.min(w - 1, x + rad);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum = integ[(y1 + 1) * iw + (x1 + 1)]
        - integ[y0 * iw + (x1 + 1)]
        - integ[(y1 + 1) * iw + x0]
        + integ[y0 * iw + x0];
      const latarLokal = Math.max(24, sum / area);
      const g = gray[y * w + x];

      /* Rasio piksel terhadap latar lokal -> hilangkan bayangan sambil menjaga anti-alias huruf */
      const rasio = g / latarLokal;
      let val;
      if (rasio >= 0.94) val = 255;
      else if (rasio <= 0.62) val = Math.round(jepit((rasio / 0.62) * 38, 0, 38));
      else {
        const t = (rasio - 0.62) / (0.94 - 0.62);
        val = Math.round(38 + t * t * (255 - 38));
      }
      const o = (y * w + x) * 4;
      out[o] = out[o + 1] = out[o + 2] = val;
      out[o + 3] = 255;
    }
  }
  return { rgba: out, gray };
}

/* ── 3. Pipeline Kanvas OCR Pro (Anti-Bayangan + Auto-Deskew) ── */
export function praolahKanvasOcrPro(kanvas) {
  if (!kanvas || !kanvas.width || !kanvas.height) return { kanvas, sudutKoreksi: 0 };
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { kanvas, sudutKoreksi: 0 };

  const w = kanvas.width, h = kanvas.height;
  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return { kanvas, sudutKoreksi: 0 }; }

  const { rgba, gray } = normalisasiDokumenPro(img.data, w, h);
  img.data.set(rgba);
  ctx.putImageData(img, 0, 0);

  const sudut = deteksiKemiringanTeks(gray, w, h);
  if (Math.abs(sudut) >= 0.75) {
    const lurus = document.createElement('canvas');
    lurus.width = w;
    lurus.height = h;
    const lctx = lurus.getContext('2d');
    if (lctx) {
      lctx.fillStyle = '#ffffff';
      lctx.fillRect(0, 0, w, h);
      lctx.translate(w / 2, h / 2);
      lctx.rotate((sudut * Math.PI) / 180);
      lctx.drawImage(kanvas, -w / 2, -h / 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(lurus, 0, 0);
      lurus.width = 0; lurus.height = 0;
    }
  }
  return { kanvas, sudutKoreksi: sudut };
}

/* ── 4. Pembersihan Pasca-OCR Cerdas (Struk, Buku, & Teks Campuran ID/EN/JA) ── */
export function rapikanHasilOcrPro(teks) {
  if (!teks) return '';
  let s = String(teks).replace(/\r\n?/g, '\n');
  /* Gabung kata terpotong tanda hubung di akhir baris (mis. "per-\nhitungan" -> "perhitungan") */
  s = s.replace(/([\p{L}])-\s*\n\s*([\p{L}])/gu, '$1$2');
  /* Rapikan format mata uang/angka struk terpecah spasi (mis. "Rp 12. 500" -> "Rp 12.500") */
  s = s.replace(/\b(\d{1,3})\.\s+(\d{3})\b/g, '$1.$2');
  s = s.replace(/\b(\d{1,3}),\s+(\d{2,3})\b/g, '$1,$2');
  /* Bersihkan artefak garis pinggir & spasi ganda per baris */
  const baris = s.split('\n').map(b =>
    b.replace(/^[|~_`•·]+\s*/, '')
      .replace(/\s*[|~_`]+$/, '')
      .replace(/[ \t]{2,}/g, ' ')
      .trim()
  );
  /* Maksimal 1 baris kosong beruntun */
  const rapi = [];
  let kosongBeruntun = 0;
  for (const b of baris) {
    if (!b) {
      if (kosongBeruntun === 0 && rapi.length > 0) rapi.push('');
      kosongBeruntun++;
    } else {
      rapi.push(b);
      kosongBeruntun = 0;
    }
  }
  while (rapi.length && !rapi[rapi.length - 1]) rapi.pop();
  return rapi.join('\n');
}

/* ── 5. Jalur ONNX On-Demand (`ocr-pro` — TrOCR / PP-OCR Encoder) ── */
export async function cobaPraFiturOcrProOnnx(kanvas, onProgress = null) {
  const { ort, sesi } = await ambilAtauBuatSesiOnnx('ocr-pro', onProgress);
  const S = 384;
  const tmp = document.createElement('canvas');
  tmp.width = S; tmp.height = S;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  tctx.drawImage(kanvas, 0, 0, S, S);
  const d = tctx.getImageData(0, 0, S, S).data;
  const n = S * S;
  const inp = new Float32Array(3 * n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    inp[p] = (d[i] / 255 - 0.5) / 0.5;
    inp[n + p] = (d[i + 1] / 255 - 0.5) / 0.5;
    inp[2 * n + p] = (d[i + 2] / 255 - 0.5) / 0.5;
  }
  const inName = sesi.inputNames?.[0] || 'pixel_values';
  const out = await sesi.run({ [inName]: new ort.Tensor('float32', inp, [1, 3, S, S]) });
  return { ok: !!out, mesin: 'onnx-ocr-pro' };
}
