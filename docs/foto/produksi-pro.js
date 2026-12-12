/* ════════════════════════════════════════════════════════════════
   Studio Foto Fase 6 — Gelombang 4: Anotasi Modern, Produksi, & Alur Kerja Pro
   - F6.15: Alat Anotasi Modern (Loupe 2×–4×, Spotlight, & Nomor Langkah ① ② ③)
   - F6.16: Smart Auto-Straighten (Deteksi Horizon / Garis Dominan via Sobel Histogram)
   - F6.17: Ekspor Pro (.CUBE 3D LUT, PDF Multi-Halaman Offline, & Before/After)
   - F6.18: Long Screenshot Stitcher (Vertikal/Horizontal + Overlap Crop)
   - F6.19: History Timeline Visual & Multi-Snapshot (A / B / C / D)
   100% Offline — Tanpa dependensi eksternal.
   ════════════════════════════════════════════════════════════════ */

import { esc } from '../core/dom.js?v=20261212193327';
import { t as tr } from '../core/i18n.js?v=20261212193327';
import { toast } from '../core/toast.js?v=20261212193327';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261212193327';
import {
  normalisasiResep, gabungParameterEfektif, bangunLutGabunganKurva,
  terapkanWarnaPiksel, jepit,
} from './logika.js?v=20261212193327';
import { semuaPreset } from './preset.js?v=20261212193327';
import { ikon } from './ikon.js?v=20261212193327';

export const SLOT_SNAPSHOT = Object.freeze(['A', 'B', 'C', 'D']);

/* ════════════════════════════════════════════════════════════════
   F6.15: ALAT ANOTASI MODERN (LOUPE 2×–4×, SPOTLIGHT, NOMOR LANGKAH)
   ════════════════════════════════════════════════════════════════ */

export function nomorLangkahBerikutnya(daftarGoresan) {
  let maks = 0;
  if (Array.isArray(daftarGoresan)) {
    for (const g of daftarGoresan) {
      if (g && g.jenis === 'langkah') {
        const n = Math.round(Number(g.nomor) || 0);
        if (n > maks) maks = n;
      }
    }
  }
  return maks + 1;
}

/**
 * Menggambar satu item anotasi modern ('loupe', 'spotlight', atau 'langkah') ke kanvas.
 */
export function gambarAnotasiModern(kanvas, g, ctx, skalaTebal) {
  const w = kanvas.width, h = kanvas.height;
  const sisi = Math.min(w, h);

  if (g.jenis === 'spotlight') {
    const cx = ((g.x1 + g.x2) * 0.5) * w;
    const cy = ((g.y1 + g.y2) * 0.5) * h;
    const rx = Math.max(sisi * 0.05, Math.abs(g.x2 - g.x1) * w * 0.5);
    const ry = Math.max(sisi * 0.05, Math.abs(g.y2 - g.y1) * h * 0.5);
    const kuatGelap = jepit((g.kuat ?? 65) / 100, 0.15, 0.92);

    /* Manipulasi piksel langsung agar Spotlight 100% konsisten & halus di semua browser/JSDOM */
    let img;
    try { img = ctx.getImageData(0, 0, w, h); } catch { img = null; }
    if (img) {
      const d = img.data;
      const faktorLuar = 1 - kuatGelap;
      const rxInv = 1 / Math.max(1, rx);
      const ryInv = 1 / Math.max(1, ry);
      for (let y = 0; y < h; y++) {
        const dy = (y - cy) * ryInv;
        const dy2 = dy * dy;
        for (let x = 0; x < w; x++) {
          const dx = (x - cx) * rxInv;
          const dist = Math.sqrt(dx * dx + dy2);
          if (dist <= 0.88) continue;
          const t = jepit((dist - 0.88) / 0.24, 0, 1);
          const s = t * t * (3 - 2 * t);
          const f = 1 - (1 - faktorLuar) * s;
          const i = (y * w + x) * 4;
          d[i]     = Math.round(d[i] * f);
          d[i + 1] = Math.round(d[i + 1] * f);
          d[i + 2] = Math.round(d[i + 2] * f);
        }
      }
      ctx.putImageData(img, 0, 0);
    }

    /* Cincin cahaya tipis sekeliling area Spotlight */
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = Math.max(1.5, 2.2 * skalaTebal);
    ctx.beginPath();
    if (typeof ctx.ellipse === 'function') ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    else if (typeof ctx.arc === 'function') ctx.arc(cx, cy, Math.max(rx, ry), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (g.jenis === 'loupe') {
    const cx = ((g.x1 + g.x2) * 0.5) * w;
    const cy = ((g.y1 + g.y2) * 0.5) * h;
    const rad = Math.max(sisi * 0.06, Math.hypot((g.x2 - g.x1) * w, (g.y2 - g.y1) * h) * 0.5);
    const zoom = 2 + (jepit(g.kuat ?? 50, 0, 100) / 100) * 2; /* 2.0× .. 4.0× */

    /* Salin gambar asli sebelum diperbesar agar pembesaran bersih & akurat */
    let img;
    try { img = ctx.getImageData(0, 0, w, h); } catch { img = null; }
    if (img) {
      const src = new Uint8ClampedArray(img.data);
      const dst = img.data;
      const x0 = Math.max(0, Math.floor(cx - rad));
      const x1 = Math.min(w - 1, Math.ceil(cx + rad));
      const y0 = Math.max(0, Math.floor(cy - rad));
      const y1 = Math.min(h - 1, Math.ceil(cy + rad));
      const r2 = rad * rad;
      for (let py = y0; py <= y1; py++) {
        const dy = py - cy;
        for (let px = x0; px <= x1; px++) {
          const dx = px - cx;
          if (dx * dx + dy * dy > r2) continue;
          const sx = jepit(Math.round(cx + dx / zoom), 0, w - 1);
          const sy = jepit(Math.round(cy + dy / zoom), 0, h - 1);
          const si = (sy * w + sx) * 4;
          const di = (py * w + px) * 4;
          dst[di] = src[si]; dst[di + 1] = src[si + 1]; dst[di + 2] = src[si + 2]; dst[di + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    }

    /* Bingkai kaca pembesar elegan */
    const lw = Math.max(2.5, 4 * skalaTebal);
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = lw + 2;
    ctx.beginPath();
    if (typeof ctx.arc === 'function') ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = g.warna || '#3b82f6';
    ctx.lineWidth = lw;
    ctx.beginPath();
    if (typeof ctx.arc === 'function') ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (g.jenis === 'langkah') {
    const cx = (g.x1 ?? 0.5) * w;
    const cy = (g.y1 ?? 0.5) * h;
    const rad = Math.max(12, Math.round(((g.tebal || 18) * 1.15) * skalaTebal));
    const nomor = Math.max(1, Math.round(Number(g.nomor) || 1));

    ctx.save();
    ctx.fillStyle = g.warna || '#ef4444';
    ctx.beginPath();
    if (typeof ctx.arc === 'function') ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, Math.round(rad * 0.16));
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.max(11, Math.round(rad * 1.1))}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (typeof ctx.fillText === 'function') ctx.fillText(String(nomor), cx, cy + 0.5);
    ctx.restore();
  }
}

/* ════════════════════════════════════════════════════════════════
   F6.16: SMART AUTO-STRAIGHTEN (DETEKSI HORIZON / GARIS DOMINAN)
   ════════════════════════════════════════════════════════════════ */

/**
 * Mendeteksi kemiringan cakrawala / garis vertikal dominan dari sumber gambar atau kanvas
 * menggunakan Sobel Gradient Orientation Histogram (resolusi 0.5° + interpolasi parabolik).
 * Mengembalikan sudut koreksi siap pakai untuk `resep.luruskan` dalam rentang [-15°, +15°].
 */
export function deteksiSudutHorizon(sumber) {
  if (!sumber) return { sudutKoreksi: 0, sudutTerdeteksi: 0, keyakinan: 0 };
  const sw0 = sumber.naturalWidth || sumber.width || 0;
  const sh0 = sumber.naturalHeight || sumber.height || 0;
  if (sw0 < 12 || sh0 < 12) return { sudutKoreksi: 0, sudutTerdeteksi: 0, keyakinan: 0 };

  const maks = 160;
  const skala = Math.min(1, maks / Math.max(sw0, sh0));
  const w = Math.max(12, Math.round(sw0 * skala));
  const h = Math.max(12, Math.round(sh0 * skala));

  const tmp = document.createElement('canvas');
  tmp.width = w; tmp.height = h;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { sudutKoreksi: 0, sudutTerdeteksi: 0, keyakinan: 0 };
  ctx.drawImage(sumber, 0, 0, w, h);

  let d;
  try { d = ctx.getImageData(0, 0, w, h).data; } catch { return { sudutKoreksi: 0, sudutTerdeteksi: 0, keyakinan: 0 }; }

  /* Konversi ke peta luminansi */
  const lum = new Float32Array(w * h);
  for (let i = 0, p = 0; p < lum.length; p++, i += 4) {
    lum[p] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  }

  /* 1. Ekstrak titik tepi Sobel (hanya gradien kuat) untuk Hough/Radon Line Projection */
  const edgeX = [];
  const edgeY = [];
  const edgeM = [];
  const edgeIsH = []; /* 1 = cenderung horizontal (|gy| >= |gx|), 0 = cenderung vertikal */
  const cx = w * 0.5;
  const cy = h * 0.5;

  for (let y = 1; y < h - 1; y++) {
    const r0 = (y - 1) * w, r1 = y * w, r2 = (y + 1) * w;
    for (let x = 1; x < w - 1; x++) {
      const gx = -lum[r0 + x - 1] + lum[r0 + x + 1]
        - 2 * lum[r1 + x - 1] + 2 * lum[r1 + x + 1]
        - lum[r2 + x - 1] + lum[r2 + x + 1];
      const gy = -lum[r0 + x - 1] - 2 * lum[r0 + x] - lum[r0 + x + 1]
        + lum[r2 + x - 1] + 2 * lum[r2 + x] + lum[r2 + x + 1];
      const mag = Math.hypot(gx, gy);
      if (mag < 32) continue;
      edgeX.push(x - cx);
      edgeY.push(y - cy);
      edgeM.push(mag);
      edgeIsH.push(Math.abs(gy) >= Math.abs(gx) ? 1 : 0);
    }
  }

  const nTotal = edgeX.length;
  if (nTotal < 8) return { sudutKoreksi: 0, sudutTerdeteksi: 0, keyakinan: 0 };

  /* Subsampling seragam jika terlalu banyak titik tepi agar tetap < 5ms di ponsel */
  const stride = Math.max(1, Math.floor(nTotal / 1800));
  const diag = Math.ceil(Math.hypot(w, h)) + 4;
  const offRho = Math.floor(diag * 0.5);
  const accH = new Float64Array(diag);
  const accV = new Float64Array(diag);

  /* 2. Hough / Radon Line Projection di rentang [-15°, +15°], langkah 0.5° (61 sudut) */
  const MIN_DEG = -15;
  const STEP = 0.5;
  const BINS = 61;
  const skor = new Float64Array(BINS);

  for (let b = 0; b < BINS; b++) {
    const deg = MIN_DEG + b * STEP;
    const rad = (deg * Math.PI) / 180;
    const cs = Math.cos(rad);
    const sn = Math.sin(rad);
    accH.fill(0);
    accV.fill(0);

    for (let i = 0; i < nTotal; i += stride) {
      const ex = edgeX[i];
      const ey = edgeY[i];
      const m = edgeM[i];
      if (edgeIsH[i]) {
        /* Garis horizontal miring +deg: y*cos - x*sin = konstan */
        const rho = Math.round(ey * cs - ex * sn) + offRho;
        if (rho >= 0 && rho < diag) accH[rho] += m;
      } else {
        /* Garis vertikal miring +deg: x*cos + y*sin = konstan */
        const rho = Math.round(ex * cs + ey * sn) + offRho;
        if (rho >= 0 && rho < diag) accV[rho] += m;
      }
    }

    let energi = 0;
    for (let k = 0; k < diag; k++) {
      if (accH[k] > 0) energi += accH[k] * accH[k];
      if (accV[k] > 0) energi += accV[k] * accV[k];
    }
    skor[b] = energi;
  }

  /* Cari puncak energi garis dominan */
  let bestIdx = 30, bestVal = -1, sumSkor = 0;
  for (let i = 0; i < BINS; i++) {
    sumSkor += skor[i];
    if (skor[i] > bestVal) { bestVal = skor[i]; bestIdx = i; }
  }
  if (bestVal <= 0) return { sudutKoreksi: 0, sudutTerdeteksi: 0, keyakinan: 0 };

  /* Interpolasi parabolik sub-derajat di sekitar puncak */
  let offset = 0;
  if (bestIdx > 0 && bestIdx < BINS - 1) {
    const yL = skor[bestIdx - 1], yC = skor[bestIdx], yR = skor[bestIdx + 1];
    const denom = 2 * (yL - 2 * yC + yR);
    if (Math.abs(denom) > 1e-6) offset = jepit((yL - yR) / denom, -0.5, 0.5);
  }

  const sudutTerdeteksi = Math.round((MIN_DEG + (bestIdx + offset) * STEP) * 10) / 10;
  const rata = sumSkor / BINS;
  const keyakinan = jepit((bestVal / Math.max(1, rata) - 1) / 3, 0, 1);
  const sudutKoreksi = Math.abs(sudutTerdeteksi) < 0.25
    ? 0
    : Math.round(jepit(-sudutTerdeteksi, -15, 15) * 10) / 10;

  return { sudutKoreksi, sudutTerdeteksi, keyakinan: Math.round(keyakinan * 100) / 100 };
}

/* ════════════════════════════════════════════════════════════════
   F6.17: EKSPOR PRO (.CUBE 3D LUT, BEFORE/AFTER, & PDF MULTI-HALAMAN)
   ════════════════════════════════════════════════════════════════ */

/**
 * Membangun teks berkas `.CUBE` 3D LUT standar industri dari resep warna Studio Foto aktif.
 * Kompatibel dengan DaVinci Resolve, Lightroom, Premiere, CapCut, dan importer `.CUBE` Hara sendiri!
 */
export function bangunTeksCubeLut(resep, opsi = {}) {
  const r = normalisasiResep(resep);
  const ukuran = Math.round(jepit(opsi.ukuran ?? 17, 5, 33));
  const judul = String(opsi.judul || 'Hara Studio LUT').replace(/["\r\n]+/g, ' ').trim() || 'Hara Studio LUT';
  const param = gabungParameterEfektif(r, semuaPreset());
  const kurvaLut = bangunLutGabunganKurva(r.kurva);
  const batas = ukuran - 1;

  const baris = [
    `# Generated offline by Hara Studio Foto`,
    `TITLE "${judul}"`,
    `LUT_3D_SIZE ${ukuran}`,
    `DOMAIN_MIN 0.0 0.0 0.0`,
    `DOMAIN_MAX 1.0 1.0 1.0`,
    '',
  ];

  for (let b = 0; b < ukuran; b++) {
    const bv = (b / batas) * 255;
    for (let g = 0; g < ukuran; g++) {
      const gv = (g / batas) * 255;
      for (let ri = 0; ri < ukuran; ri++) {
        const rv = (ri / batas) * 255;
        const [or, og, ob] = terapkanWarnaPiksel(rv, gv, bv, param, r.hsl, r.grading, kurvaLut, r.kalibrasi, r.bw);
        baris.push(`${(or / 255).toFixed(6)} ${(og / 255).toFixed(6)} ${(ob / 255).toFixed(6)}`);
      }
    }
  }
  return baris.join('\n') + '\n';
}

/**
 * Merender gambar perbandingan Before / After siap bagikan ke 1 kanvas utuh.
 * Mendukung mode: 'berdampingan' (kiri-kanan), 'atas-bawah', atau 'belah' (50/50 split).
 */
export function renderBeforeAfterKeKanvas(kanvasSebelum, kanvasSesudah, opsi = {}) {
  const mode = opsi.mode || 'berdampingan';
  const labelSebelum = opsi.labelSebelum || tr('Sebelum');
  const labelSesudah = opsi.labelSesudah || tr('Sesudah');
  const w = Math.max(1, kanvasSesudah.width);
  const h = Math.max(1, kanvasSesudah.height);
  const celah = Math.max(2, Math.round(Math.min(w, h) * 0.006));

  const out = document.createElement('canvas');
  if (mode === 'berdampingan') {
    out.width = w * 2 + celah;
    out.height = h;
  } else if (mode === 'atas-bawah') {
    out.width = w;
    out.height = h * 2 + celah;
  } else {
    out.width = w;
    out.height = h;
  }

  const ctx = out.getContext('2d');
  if (!ctx) return out;
  ctx.fillStyle = '#0f1115';
  ctx.fillRect(0, 0, out.width, out.height);

  const gambarPil = (teks, x, y) => {
    const px = Math.max(12, Math.round(Math.min(w, h) * 0.036));
    const padX = Math.round(px * 0.75);
    const padY = Math.round(px * 0.35);
    ctx.save();
    ctx.font = `600 ${px}px Inter, system-ui, sans-serif`;
    const tw = ctx.measureText ? ctx.measureText(teks).width : teks.length * px * 0.6;
    const bw = tw + padX * 2;
    const bh = px + padY * 2;
    ctx.fillStyle = 'rgba(10,12,18,0.72)';
    ctx.fillRect(x, y, bw, bh);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (typeof ctx.fillText === 'function') ctx.fillText(teks, x + padX, y + bh / 2);
    ctx.restore();
  };

  const margin = Math.max(10, Math.round(Math.min(w, h) * 0.03));

  if (mode === 'berdampingan') {
    ctx.drawImage(kanvasSebelum, 0, 0, w, h);
    ctx.drawImage(kanvasSesudah, w + celah, 0, w, h);
    gambarPil(labelSebelum, margin, margin);
    gambarPil(labelSesudah, w + celah + margin, margin);
  } else if (mode === 'atas-bawah') {
    ctx.drawImage(kanvasSebelum, 0, 0, w, h);
    ctx.drawImage(kanvasSesudah, 0, h + celah, w, h);
    gambarPil(labelSebelum, margin, margin);
    gambarPil(labelSesudah, margin, h + celah + margin);
  } else {
    /* Belah 50/50 di tengah */
    const mid = Math.round(w / 2);
    ctx.drawImage(kanvasSesudah, 0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, mid, h);
    ctx.clip();
    ctx.drawImage(kanvasSebelum, 0, 0, w, h);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mid - Math.max(1, Math.round(celah / 2)), 0, Math.max(2, celah), h);
    gambarPil(labelSebelum, margin, margin);
    gambarPil(labelSesudah, mid + margin, margin);
  }
  return out;
}

/**
 * Generator PDF 1.4 Multi-Halaman 100% offline murni JavaScript (JPEG /DCTDecode pass-through).
 * Menerima daftar halaman `{ bytes: Uint8Array, width: number, height: number }` dan mengembalikan `Uint8Array` PDF valid.
 */
export function bangunPdfMultiHalamanDariJpeg(daftarHalaman) {
  const valid = (Array.isArray(daftarHalaman) ? daftarHalaman : [])
    .filter(h => h && h.bytes instanceof Uint8Array && h.bytes.length > 4 && h.width > 0 && h.height > 0);
  if (!valid.length) throw new Error('Minimal 1 halaman gambar JPEG diperlukan');

  const enc = str => {
    const out = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
    return out;
  };

  /* Objek 1: Catalog, Objek 2: Pages, lalu setiap halaman menggunakan 3 objek: Page, Content, Image XObject */
  const chunks = [];
  let panjang = 0;
  const tulis = u8 => { chunks.push(u8); panjang += u8.length; };
  const tulisStr = s => tulis(enc(s));

  const offsets = [0]; /* indeks 1..N */
  const mulaiObj = id => {
    offsets[id] = panjang;
    tulisStr(`${id} 0 obj\n`);
  };
  const akhirObj = () => tulisStr('\nendobj\n');

  tulisStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  const totalHal = valid.length;
  const pageIds = [];
  for (let i = 0; i < totalHal; i++) pageIds.push(3 + i * 3);

  mulaiObj(1);
  tulisStr(`<< /Type /Catalog /Pages 2 0 R >>`);
  akhirObj();

  mulaiObj(2);
  tulisStr(`<< /Type /Pages /Count ${totalHal} /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] >>`);
  akhirObj();

  for (let i = 0; i < totalHal; i++) {
    const hal = valid[i];
    const pageId = 3 + i * 3;
    const contentId = pageId + 1;
    const imgId = pageId + 2;

    /* Ukuran halaman A4 adaptif (portrait 595×842 pt atau landscape 842×595 pt) */
    const lanskap = hal.width > hal.height;
    const pw = lanskap ? 842 : 595;
    const ph = lanskap ? 595 : 842;
    const margin = 18;
    const maksW = pw - margin * 2;
    const maksH = ph - margin * 2;
    const skala = Math.min(maksW / hal.width, maksH / hal.height);
    const dw = (hal.width * skala).toFixed(2);
    const dh = (hal.height * skala).toFixed(2);
    const dx = ((pw - hal.width * skala) / 2).toFixed(2);
    const dy = ((ph - hal.height * skala) / 2).toFixed(2);

    const streamStr = `q ${dw} 0 0 ${dh} ${dx} ${dy} cm /Im0 Do Q`;

    mulaiObj(pageId);
    tulisStr(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`);
    akhirObj();

    mulaiObj(contentId);
    tulisStr(`<< /Length ${streamStr.length} >>\nstream\n${streamStr}\nendstream`);
    akhirObj();

    mulaiObj(imgId);
    tulisStr(`<< /Type /XObject /Subtype /Image /Width ${Math.round(hal.width)} /Height ${Math.round(hal.height)} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${hal.bytes.length} >>\nstream\n`);
    tulis(hal.bytes);
    tulisStr('\nendstream');
    akhirObj();
  }

  const xrefPos = panjang;
  const jumlahObj = offsets.length;
  tulisStr(`xref\n0 ${jumlahObj}\n`);
  tulisStr('0000000000 65535 f \n');
  for (let id = 1; id < jumlahObj; id++) {
    tulisStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  tulisStr(`trailer\n<< /Size ${jumlahObj} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const hasil = new Uint8Array(panjang);
  let pos = 0;
  for (const ch of chunks) { hasil.set(ch, pos); pos += ch.length; }
  return hasil;
}

async function kanvasKeJpegBytes(kanvas, kualitas = 0.9) {
  const blob = await new Promise((res, rej) => {
    if (typeof kanvas.toBlob === 'function') {
      kanvas.toBlob(b => (b ? res(b) : rej(new Error('Gagal JPEG'))), 'image/jpeg', kualitas);
    } else {
      rej(new Error('toBlob tidak tersedia'));
    }
  });
  const ab = await blob.arrayBuffer();
  return { bytes: new Uint8Array(ab), width: kanvas.width, height: kanvas.height };
}

/* ════════════════════════════════════════════════════════════════
   F6.18: LONG SCREENSHOT STITCHER (VERTIKAL/HORIZONTAL + OVERLAP)
   ════════════════════════════════════════════════════════════════ */

/**
 * Menggabungkan 2–8 gambar/kanvas secara vertikal atau horizontal dengan potong tumpang-tindih (overlapPct).
 */
export function gabungScreenshotKeKanvas(daftarGambar, opsi = {}) {
  const valid = (Array.isArray(daftarGambar) ? daftarGambar : [])
    .filter(g => g && (g.naturalWidth || g.width) > 0 && (g.naturalHeight || g.height) > 0)
    .slice(0, 8);
  if (!valid.length) return null;

  const arah = opsi.arah === 'horizontal' ? 'horizontal' : 'vertikal';
  const overlap = jepit(opsi.overlapPct ?? 0, 0, 35) / 100;
  const maksLebar = Math.round(jepit(opsi.maksSisi ?? 2400, 200, 4096));

  const dim = valid.map(g => ({
    img: g,
    w: g.naturalWidth || g.width,
    h: g.naturalHeight || g.height,
  }));

  const out = document.createElement('canvas');
  if (arah === 'vertikal') {
    const targetW = Math.min(maksLebar, dim[0].w);
    const terukur = dim.map(d => ({
      ...d,
      dw: targetW,
      dh: Math.max(1, Math.round(d.h * (targetW / d.w))),
    }));
    let totalH = terukur[0].dh;
    for (let i = 1; i < terukur.length; i++) {
      const potong = Math.round(terukur[i].dh * overlap);
      totalH += Math.max(1, terukur[i].dh - potong);
    }
    out.width = targetW;
    out.height = Math.max(1, totalH);
    const ctx = out.getContext('2d');
    if (!ctx) return out;
    let y = 0;
    for (let i = 0; i < terukur.length; i++) {
      const t = terukur[i];
      if (i === 0) {
        ctx.drawImage(t.img, 0, 0, t.w, t.h, 0, 0, t.dw, t.dh);
        y += t.dh;
      } else {
        const sy = Math.round(t.h * overlap);
        const sh = Math.max(1, t.h - sy);
        const dh = Math.max(1, t.dh - Math.round(t.dh * overlap));
        ctx.drawImage(t.img, 0, sy, t.w, sh, 0, y, t.dw, dh);
        y += dh;
      }
    }
  } else {
    const targetH = Math.min(maksLebar, dim[0].h);
    const terukur = dim.map(d => ({
      ...d,
      dw: Math.max(1, Math.round(d.w * (targetH / d.h))),
      dh: targetH,
    }));
    let totalW = terukur[0].dw;
    for (let i = 1; i < terukur.length; i++) {
      const potong = Math.round(terukur[i].dw * overlap);
      totalW += Math.max(1, terukur[i].dw - potong);
    }
    out.width = Math.max(1, totalW);
    out.height = targetH;
    const ctx = out.getContext('2d');
    if (!ctx) return out;
    let x = 0;
    for (let i = 0; i < terukur.length; i++) {
      const t = terukur[i];
      if (i === 0) {
        ctx.drawImage(t.img, 0, 0, t.w, t.h, 0, 0, t.dw, t.dh);
        x += t.dw;
      } else {
        const sx = Math.round(t.w * overlap);
        const sw = Math.max(1, t.w - sx);
        const dw = Math.max(1, t.dw - Math.round(t.dw * overlap));
        ctx.drawImage(t.img, sx, 0, sw, t.h, x, 0, dw, t.dh);
        x += dw;
      }
    }
  }
  return out;
}

function muatGambarFile(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Gagal memuat gambar')); };
    img.src = url;
  });
}

export function bukaDialogStitcher({ gambarAwal = null, onEditHasil = null } = {}) {
  document.getElementById('ft-modal')?.remove();
  const daftar = [];
  if (gambarAwal) daftar.push({ nama: tr('Foto aktif'), img: gambarAwal });
  let arah = 'vertikal';
  let overlapPct = 0;

  const modal = document.createElement('div');
  modal.id = 'ft-modal';
  modal.className = 'ft-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', tr('Gabung Screenshot Panjang'));

  const render = () => {
    modal.innerHTML = `<div class="ft-modal-kartu ft-modal-lebar">
      <div class="ft-modal-kepala">
        <h3>${tr('Gabung Screenshot Panjang')}</h3>
        <button type="button" class="ft-btn-ikon" data-ft-modal="tutup" aria-label="${tr('Tutup')}">${ikon('tutup')}</button>
      </div>
      <div class="ft-modal-badan">
        <input type="file" id="ft-stitch-input" accept="image/*" multiple hidden>
        <div class="ft-strip-chip">
          <button type="button" class="ft-btn-utama" data-ft-st="tambah">${ikon('tambah')} ${tr('Tambah Gambar')} (${daftar.length}/8)</button>
          <button type="button" class="ft-pill${arah === 'vertikal' ? ' on' : ''}" data-ft-st-arah="vertikal">${tr('Vertikal')}</button>
          <button type="button" class="ft-pill${arah === 'horizontal' ? ' on' : ''}" data-ft-st-arah="horizontal">${tr('Horizontal')}</button>
        </div>

        <label class="ft-mini-sl">
          <span>${tr('Potong tumpang-tindih (Overlap)')} <b data-ft-st-ov-val>${overlapPct}%</b></span>
          <input class="ft-slider" type="range" data-ft-st-ov min="0" max="35" step="1" value="${overlapPct}">
        </label>

        ${daftar.length ? `<div class="ft-riwayat-daftar">
          ${daftar.map((d, i) => `<div class="ft-riwayat-baris">
            <span>${i + 1}. ${esc(d.nama.slice(0, 28))}</span>
            <span class="ft-strip-chip">
              <button type="button" class="ft-chip" data-ft-st-naik="${i}"${i === 0 ? ' disabled' : ''}>${ikon('atas')}</button>
              <button type="button" class="ft-chip" data-ft-st-turun="${i}"${i === daftar.length - 1 ? ' disabled' : ''}>${ikon('bawah')}</button>
              <button type="button" class="ft-chip ft-chip-bahaya" data-ft-st-hapus="${i}">${ikon('hapus')}</button>
            </span>
          </div>`).join('')}
        </div>` : `<p class="ft-catatan-kecil">${tr('Pilih 2–8 tangkapan layar atau foto untuk digabungkan mulus tanpa jeda.')}</p>`}

        <div class="ft-kolase-prev-wrap">
          <canvas id="ft-stitch-prev" class="ft-kolase-prev"></canvas>
        </div>
      </div>
      <div class="ft-modal-kaki">
        <button type="button" class="ft-btn-utama" data-ft-st="unduh"${daftar.length < 2 ? ' disabled' : ''}>${ikon('ekspor')} ${tr('Unduh PNG')}</button>
        ${typeof onEditHasil === 'function' ? `<button type="button" class="ft-btn-sekunder" data-ft-st="edit"${daftar.length < 2 ? ' disabled' : ''}>${tr('Edit di Studio')}</button>` : ''}
      </div>
    </div>`;

    const prev = modal.querySelector('#ft-stitch-prev');
    if (prev && daftar.length) {
      const hasil = gabungScreenshotKeKanvas(daftar.map(x => x.img), { arah, overlapPct, maksSisi: 900 });
      if (hasil) {
        prev.width = hasil.width; prev.height = hasil.height;
        prev.getContext('2d')?.drawImage(hasil, 0, 0);
      }
    }
  };

  render();
  document.body.appendChild(modal);

  modal.addEventListener('change', async e => {
    if (e.target?.id === 'ft-stitch-input') {
      const files = Array.from(e.target.files || []).slice(0, 8 - daftar.length);
      for (const f of files) {
        try {
          const img = await muatGambarFile(f);
          daftar.push({ nama: f.name, img });
        } catch {}
      }
      render();
    }
  });

  modal.addEventListener('input', e => {
    if (e.target?.matches?.('[data-ft-st-ov]')) {
      overlapPct = Number(e.target.value) || 0;
      const b = modal.querySelector('[data-ft-st-ov-val]');
      if (b) b.textContent = `${overlapPct}%`;
      const prev = modal.querySelector('#ft-stitch-prev');
      if (prev && daftar.length) {
        const hasil = gabungScreenshotKeKanvas(daftar.map(x => x.img), { arah, overlapPct, maksSisi: 900 });
        if (hasil) {
          prev.width = hasil.width; prev.height = hasil.height;
          prev.getContext('2d')?.drawImage(hasil, 0, 0);
        }
      }
    }
  });

  modal.addEventListener('click', async e => {
    if (e.target === modal || e.target.closest('[data-ft-modal="tutup"]')) { modal.remove(); return; }
    const arahBtn = e.target.closest('[data-ft-st-arah]');
    if (arahBtn) { arah = arahBtn.dataset.ftStArah; render(); return; }
    const naik = e.target.closest('[data-ft-st-naik]');
    if (naik) {
      const i = Number(naik.dataset.ftStNaik);
      if (i > 0) [daftar[i - 1], daftar[i]] = [daftar[i], daftar[i - 1]];
      render(); return;
    }
    const turun = e.target.closest('[data-ft-st-turun]');
    if (turun) {
      const i = Number(turun.dataset.ftStTurun);
      if (i < daftar.length - 1) [daftar[i + 1], daftar[i]] = [daftar[i], daftar[i + 1]];
      render(); return;
    }
    const hapus = e.target.closest('[data-ft-st-hapus]');
    if (hapus) { daftar.splice(Number(hapus.dataset.ftStHapus), 1); render(); return; }
    const aksi = e.target.closest('[data-ft-st]');
    if (!aksi) return;
    const a = aksi.dataset.ftSt;
    if (a === 'tambah') { modal.querySelector('#ft-stitch-input')?.click(); return; }
    if (daftar.length < 2) return;
    const full = gabungScreenshotKeKanvas(daftar.map(x => x.img), { arah, overlapPct, maksSisi: 2400 });
    if (!full) return;
    full.toBlob(async blob => {
      if (!blob) return;
      if (a === 'unduh') {
        await simpanBerkasPerangkat(`hara-stitch-${Date.now()}.png`, blob, 'image/png');
        toast(tr('Screenshot gabungan disimpan'));
        modal.remove();
      } else if (a === 'edit' && typeof onEditHasil === 'function') {
        modal.remove();
        onEditHasil(blob, `stitch-${Date.now()}.png`);
      }
    }, 'image/png');
  });
}

/* ── F6.17c: Dialog PDF Multi-Halaman Offline ── */
export function bukaDialogPdfMultiHalaman({ kanvasAwal = null, namaAwal = 'dokumen' } = {}) {
  document.getElementById('ft-modal')?.remove();
  const halaman = [];
  if (kanvasAwal) halaman.push({ nama: namaAwal || tr('Halaman 1'), kanvas: kanvasAwal });

  const modal = document.createElement('div');
  modal.id = 'ft-modal';
  modal.className = 'ft-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', tr('Ekspor PDF Multi-Halaman'));

  const render = () => {
    modal.innerHTML = `<div class="ft-modal-kartu">
      <div class="ft-modal-kepala">
        <h3>${tr('Ekspor PDF Multi-Halaman')}</h3>
        <button type="button" class="ft-btn-ikon" data-ft-modal="tutup" aria-label="${tr('Tutup')}">${ikon('tutup')}</button>
      </div>
      <div class="ft-modal-badan">
        <input type="file" id="ft-pdf-input" accept="image/*" multiple hidden>
        <div class="ft-strip-chip">
          <button type="button" class="ft-btn-utama" data-ft-pdf="tambah">${ikon('tambah')} ${tr('Tambah Halaman')} (${halaman.length}/20)</button>
        </div>
        <div class="ft-riwayat-daftar">
          ${halaman.map((h, i) => `<div class="ft-riwayat-baris">
            <span>${i + 1}. ${esc(h.nama.slice(0, 28))}</span>
            <span class="ft-strip-chip">
              <button type="button" class="ft-chip" data-ft-pdf-naik="${i}"${i === 0 ? ' disabled' : ''}>${ikon('atas')}</button>
              <button type="button" class="ft-chip" data-ft-pdf-turun="${i}"${i === halaman.length - 1 ? ' disabled' : ''}>${ikon('bawah')}</button>
              <button type="button" class="ft-chip ft-chip-bahaya" data-ft-pdf-hapus="${i}">${ikon('hapus')}</button>
            </span>
          </div>`).join('')}
        </div>
        <p class="ft-catatan-kecil">${tr('Gabung hasil pindai dokumen atau foto ke 1 berkas PDF A4 secara 100% offline.')}</p>
      </div>
      <div class="ft-modal-kaki">
        <button type="button" class="ft-btn-utama" data-ft-pdf="unduh"${halaman.length ? '' : ' disabled'}>${ikon('ekspor')} ${tr('Unduh PDF')}</button>
      </div>
    </div>`;
  };

  render();
  document.body.appendChild(modal);

  modal.addEventListener('change', async e => {
    if (e.target?.id === 'ft-pdf-input') {
      const files = Array.from(e.target.files || []).slice(0, 20 - halaman.length);
      for (const f of files) {
        try {
          const img = await muatGambarFile(f);
          const c = document.createElement('canvas');
          const skala = Math.min(1, 1800 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
          c.width = Math.max(1, Math.round((img.naturalWidth || 1) * skala));
          c.height = Math.max(1, Math.round((img.naturalHeight || 1) * skala));
          c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
          halaman.push({ nama: f.name, kanvas: c });
        } catch {}
      }
      render();
    }
  });

  modal.addEventListener('click', async e => {
    if (e.target === modal || e.target.closest('[data-ft-modal="tutup"]')) { modal.remove(); return; }
    const naik = e.target.closest('[data-ft-pdf-naik]');
    if (naik) {
      const i = Number(naik.dataset.ftPdfNaik);
      if (i > 0) [halaman[i - 1], halaman[i]] = [halaman[i], halaman[i - 1]];
      render(); return;
    }
    const turun = e.target.closest('[data-ft-pdf-turun]');
    if (turun) {
      const i = Number(turun.dataset.ftPdfTurun);
      if (i < halaman.length - 1) [halaman[i + 1], halaman[i]] = [halaman[i], halaman[i + 1]];
      render(); return;
    }
    const hapus = e.target.closest('[data-ft-pdf-hapus]');
    if (hapus) { halaman.splice(Number(hapus.dataset.ftPdfHapus), 1); render(); return; }
    const aksi = e.target.closest('[data-ft-pdf]');
    if (!aksi) return;
    if (aksi.dataset.ftPdf === 'tambah') { modal.querySelector('#ft-pdf-input')?.click(); return; }
    if (aksi.dataset.ftPdf === 'unduh' && halaman.length) {
      try {
        const jpegs = [];
        for (const h of halaman) jpegs.push(await kanvasKeJpegBytes(h.kanvas, 0.88));
        const pdfBytes = bangunPdfMultiHalamanDariJpeg(jpegs);
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const dasar = String(namaAwal || 'hara-dokumen').replace(/\.[^.]+$/, '');
        await simpanBerkasPerangkat(`${dasar}.pdf`, blob, 'application/pdf');
        toast(tr('PDF multi-halaman berhasil disimpan'));
        modal.remove();
      } catch {
        toast(tr('Gagal membuat berkas PDF'));
      }
    }
  });
}

/* ════════════════════════════════════════════════════════════════
   F6.19: DIALOG HISTORY TIMELINE VISUAL & MULTI-SNAPSHOT (A / B / C / D)
   ════════════════════════════════════════════════════════════════ */

export function bukaDialogRiwayatSnapshot({
  daftarRiwayat,
  indeksAktif,
  snapshots,
  slotLihat,
  onLompatRiwayat,
  onSimpanSlot,
  onLihatSlot,
  onTerapkanSlot,
  onHapusSlot,
}) {
  document.getElementById('ft-modal')?.remove();
  const modal = document.createElement('div');
  modal.id = 'ft-modal';
  modal.className = 'ft-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', tr('Riwayat & Snapshot'));

  const fmtJam = ts => {
    try {
      const d = new Date(ts || Date.now());
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    } catch { return ''; }
  };

  modal.innerHTML = `<div class="ft-modal-kartu">
    <div class="ft-modal-kepala">
      <h3>${tr('Riwayat & Snapshot A–D')}</h3>
      <button type="button" class="ft-btn-ikon" data-ft-modal="tutup" aria-label="${tr('Tutup')}">${ikon('tutup')}</button>
    </div>
    <div class="ft-modal-badan">
      <div class="ft-blok">
        <div class="ft-blok-judul">${tr('Multi-Snapshot (A / B / C / D)')}</div>
        <div class="ft-snap-grid">
          ${SLOT_SNAPSHOT.map(slot => {
            const isi = snapshots && snapshots[slot];
            const sedangLihat = slotLihat === slot;
            return `<div class="ft-snap-kartu${isi ? ' terisi' : ''}${sedangLihat ? ' aktif' : ''}">
              <div class="ft-snap-kepala">
                <strong>${tr('Snapshot')} ${slot}</strong>
                <small>${isi ? esc(isi.label || fmtJam(isi.waktu)) : tr('Kosong')}</small>
              </div>
              <div class="ft-strip-chip">
                <button type="button" class="ft-chip ft-chip-aksen" data-ft-sn-simpan="${slot}">${tr('Simpan')}</button>
                ${isi ? `<button type="button" class="ft-chip${sedangLihat ? ' on' : ''}" data-ft-sn-lihat="${slot}">${tr(sedangLihat ? 'Selesai' : 'Bandingkan')}</button>
                <button type="button" class="ft-chip" data-ft-sn-terap="${slot}">${tr('Pakai')}</button>
                <button type="button" class="ft-chip ft-chip-bahaya" data-ft-sn-hapus="${slot}">${ikon('hapus')}</button>` : ''}
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div class="ft-blok">
        <div class="ft-blok-judul">${tr('History Timeline Visual')} (${daftarRiwayat.length})</div>
        <div class="ft-riwayat-daftar">
          ${daftarRiwayat.map(item => `<button type="button" class="ft-riwayat-baris${item.indeks === indeksAktif ? ' on' : ''}${item.indeks > indeksAktif ? ' masa-depan' : ''}" data-ft-rw-lompat="${item.indeks}">
            <span><b>#${item.indeks + 1}</b> ${esc(tr(item.label || 'Edit'))}</span>
            <small>${fmtJam(item.waktu)}</small>
          </button>`).reverse().join('')}
        </div>
      </div>
    </div>
  </div>`;

  document.body.appendChild(modal);

  modal.addEventListener('click', e => {
    if (e.target === modal || e.target.closest('[data-ft-modal="tutup"]')) { modal.remove(); return; }
    const rw = e.target.closest('[data-ft-rw-lompat]');
    if (rw) {
      onLompatRiwayat?.(Number(rw.dataset.ftRwLompat));
      modal.remove();
      return;
    }
    const simpan = e.target.closest('[data-ft-sn-simpan]');
    if (simpan) { onSimpanSlot?.(simpan.dataset.ftSnSimpan); modal.remove(); return; }
    const lihat = e.target.closest('[data-ft-sn-lihat]');
    if (lihat) { onLihatSlot?.(lihat.dataset.ftSnLihat); modal.remove(); return; }
    const terap = e.target.closest('[data-ft-sn-terap]');
    if (terap) { onTerapkanSlot?.(terap.dataset.ftSnTerap); modal.remove(); return; }
    const hapus = e.target.closest('[data-ft-sn-hapus]');
    if (hapus) { onHapusSlot?.(hapus.dataset.ftSnHapus); modal.remove(); return; }
  });
}
