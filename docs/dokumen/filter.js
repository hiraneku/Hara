/* ══ Filter Dokumen, Hapus Latar Tanda Tangan, Watermark & Redaksi Burn-In ══
   Pure-JS untuk seluruh manipulasi piksel; helper kanvas opsional untuk UI/ekspor. */

export const DAFTAR_FILTER_DOKUMEN = [
  { id: 'asli', label: 'Asli' },
  { id: 'magic', label: 'Magic Color' },
  { id: 'cerah', label: 'Hapus Bayangan' },
  { id: 'gray', label: 'Grayscale' },
  { id: 'bw', label: 'B&W Adaptif' },
];

function jepitByte(v) { return v < 0 ? 0 : (v > 255 ? 255 : v | 0); }

/* Integral image grayscale (w+1)×(h+1) — O(W·H) untuk Bradley–Roth & hapus bayangan */
function buatIntegral(gray, w, h) {
  const iw = w + 1;
  const integ = new Float64Array(iw * (h + 1));
  for (let y = 1; y <= h; y++) {
    let rowSum = 0;
    const r = y * iw, pr = (y - 1) * iw, gr = (y - 1) * w;
    for (let x = 1; x <= w; x++) {
      rowSum += gray[gr + x - 1];
      integ[r + x] = integ[pr + x] + rowSum;
    }
  }
  return { integ, iw };
}

function rataLokal(integ, iw, w, h, x, y, r) {
  const x0 = Math.max(0, x - r), x1 = Math.min(w - 1, x + r);
  const y0 = Math.max(0, y - r), y1 = Math.min(h - 1, y + r);
  const sum = integ[(y1 + 1) * iw + (x1 + 1)]
    - integ[y0 * iw + (x1 + 1)]
    - integ[(y1 + 1) * iw + x0]
    + integ[y0 * iw + x0];
  return sum / Math.max(1, (x1 - x0 + 1) * (y1 - y0 + 1));
}

/* Terapkan filter dokumen pada RGBA (mengembalikan Uint8ClampedArray baru).
   - asli   : tanpa perubahan warna
   - magic  : normalisasi iluminasi (kertas jadi putih bersih, tinta & stempel tetap tajam/berwarna)
   - cerah  : hapus bayangan tangan/HP sambil mempertahankan nuansa alami
   - gray   : grayscale kontras auto-levels
   - bw     : hitam-putih adaptif Bradley–Roth (kebal bayangan!) */
export function terapkanFilterDokumen(rgba, w, h, mode = 'magic') {
  const out = new Uint8ClampedArray(rgba);
  if (mode === 'asli' || !w || !h) return out;

  const n = w * h;
  const gray = new Uint8Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    gray[i] = (rgba[p] * 77 + rgba[p + 1] * 150 + rgba[p + 2] * 29) >> 8;
  }

  if (mode === 'gray') {
    const hist = new Uint32Array(256);
    for (let i = 0; i < n; i++) hist[gray[i]]++;
    let lo = 0, hi = 255, acc = 0;
    const cutLo = n * 0.015, cutHi = n * 0.96;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= cutLo) { lo = v; break; } }
    acc = 0;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= cutHi) { hi = v; break; } }
    const span = Math.max(24, hi - lo);
    for (let i = 0, p = 0; i < n; i++, p += 4) {
      let val = ((gray[i] - lo) * 255) / span;
      if (val > 226) val = 255;
      const b = jepitByte(val);
      out[p] = b; out[p + 1] = b; out[p + 2] = b; out[p + 3] = 255;
    }
    return out;
  }

  const radius = Math.max(8, Math.round(Math.min(w, h) * 0.055));
  const { integ, iw } = buatIntegral(gray, w, h);

  if (mode === 'bw') {
    /* Bradley–Roth adaptive thresholding: kebal bayangan tidak merata */
    const t = 0.87;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const p = i * 4;
        const mean = rataLokal(integ, iw, w, h, x, y, radius);
        const tinta = gray[i] < mean * t && gray[i] < 215;
        const b = tinta ? 0 : 255;
        out[p] = b; out[p + 1] = b; out[p + 2] = b; out[p + 3] = 255;
      }
    }
    return out;
  }

  if (mode === 'cerah') {
    /* Bagi luminance dengan estimasi latar lokal agar bayangan HP hilang halus */
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const p = i * 4;
        const bg = Math.max(38, rataLokal(integ, iw, w, h, x, y, radius));
        const skala = Math.min(2.6, 245 / bg);
        out[p] = jepitByte(rgba[p] * skala);
        out[p + 1] = jepitByte(rgba[p + 1] * skala);
        out[p + 2] = jepitByte(rgba[p + 2] * skala);
        out[p + 3] = 255;
      }
    }
    return out;
  }

  /* mode === 'magic': kertas putih bersih + tinta hitam/biru/merah tetap tajam & berwarna */
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const p = i * 4;
      const bg = Math.max(36, rataLokal(integ, iw, w, h, x, y, radius));
      let r = (rgba[p] * 252) / bg;
      let g = (rgba[p + 1] * 252) / bg;
      let b = (rgba[p + 2] * 252) / bg;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      /* S-curve ringan untuk mempertegas tinta & memutihkan latar kertas */
      if (lum > 218) { r = 255; g = 255; b = 255; }
      else {
        const faktor = lum < 120 ? 0.78 : 1.05;
        r = 128 + (r - 128) * 1.24 * faktor;
        g = 128 + (g - 128) * 1.24 * faktor;
        b = 128 + (b - 128) * 1.24 * faktor;
      }
      out[p] = jepitByte(r);
      out[p + 1] = jepitByte(g);
      out[p + 2] = jepitByte(b);
      out[p + 3] = 255;
    }
  }
  return out;
}

/* Hapus latar kertas putih dari foto tanda tangan -> RGBA transparan ber-anti-alias */
export function hapusLatarTandaTangan(rgba, w, h, { ambangPutih = 212, ambangTinta = 135 } = {}) {
  const out = new Uint8ClampedArray(rgba);
  const n = w * h;
  const span = Math.max(10, ambangPutih - ambangTinta);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    /* Pertahankan tinta berwarna (mis. pulpen biru) meski sedikit terang */
    const efLum = lum - sat * 0.45;
    if (efLum >= ambangPutih) {
      out[p + 3] = 0;
    } else if (efLum <= ambangTinta) {
      out[p] = jepitByte(r * 0.72);
      out[p + 1] = jepitByte(g * 0.72);
      out[p + 2] = jepitByte(b * 0.78);
      out[p + 3] = 255;
    } else {
      const a = Math.round(((ambangPutih - efLum) / span) * 255);
      out[p + 3] = jepitByte(a);
    }
  }
  return out;
}

/* Burn-in kotak redaksi (sensor permanen langsung pada buffer piksel RGBA) */
export function terapkanRedaksiBuffer(rgba, w, h, daftarKotak = [], warna = [17, 17, 17]) {
  const out = new Uint8ClampedArray(rgba);
  for (const k of daftarKotak) {
    const x0 = Math.max(0, Math.floor(Math.min(k.x, k.x + (k.w || 0)) * w));
    const y0 = Math.max(0, Math.floor(Math.min(k.y, k.y + (k.h || 0)) * h));
    const x1 = Math.min(w, Math.ceil(Math.max(k.x, k.x + (k.w || 0)) * w));
    const y1 = Math.min(h, Math.ceil(Math.max(k.y, k.y + (k.h || 0)) * h));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const p = (y * w + x) * 4;
        out[p] = warna[0];
        out[p + 1] = warna[1];
        out[p + 2] = warna[2];
        out[p + 3] = 255;
      }
    }
  }
  return out;
}

/* Gambar watermark diagonal (tengah atau berulang) pada konteks kanvas */
export function gambarWatermarkKanvas(ctx, w, h, wm) {
  if (!wm || !wm.aktif || !String(wm.teks || '').trim()) return;
  const teks = String(wm.teks).trim();
  const opasitas = Math.min(0.65, Math.max(0.06, Number(wm.opasitas) || 0.2));
  const sudut = ((Number(wm.sudut) || -32) * Math.PI) / 180;
  const ukuran = Math.max(12, Math.round(Math.min(w, h) * (Number(wm.skala) || 0.048)));
  ctx.save();
  ctx.fillStyle = wm.warna || '#1f2937';
  ctx.globalAlpha = opasitas;
  ctx.font = `600 ${ukuran}px Inter, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (wm.ulang) {
    const stepX = Math.max(ukuran * 7, teks.length * ukuran * 0.72 + ukuran * 2);
    const stepY = Math.max(ukuran * 3.8, Math.min(w, h) * 0.22);
    ctx.translate(w / 2, h / 2);
    ctx.rotate(sudut);
    const span = Math.hypot(w, h);
    for (let y = -span; y <= span; y += stepY) {
      for (let x = -span; x <= span; x += stepX) {
        ctx.fillText(teks, x, y);
      }
    }
  } else {
    ctx.translate(w / 2, h / 2);
    ctx.rotate(sudut);
    ctx.fillText(teks, 0, 0);
  }
  ctx.restore();
}

/* Gambar daftar tanda tangan / stempel di atas kanvas halaman */
export function gambarTandaTanganKanvas(ctx, w, h, img, pos = {}) {
  if (!img) return;
  const lebar = Math.max(24, w * (Number(pos.skala) || 0.28));
  const rasio = (img.naturalHeight || img.height || 1) / Math.max(1, img.naturalWidth || img.width || 1);
  const tinggi = lebar * rasio;
  const cx = (pos.x ?? 0.72) * w;
  const cy = (pos.y ?? 0.82) * h;
  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0.15, Number(pos.opasitas) ?? 0.96));
  ctx.drawImage(img, cx - lebar / 2, cy - tinggi / 2, lebar, tinggi);
  ctx.restore();
}

/* Susun watermark verifikasi KTP dengan tanggal lokal hari ini */
export function buatTeksWatermarkKtp(tujuan = 'verifikasi', tanggalISO = '') {
  const tgl = tanggalISO || new Date().toISOString().slice(0, 10);
  const tuj = String(tujuan || 'verifikasi').trim() || 'verifikasi';
  return `Untuk ${tuj} — ${tgl}`;
}
