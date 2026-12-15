/* Studio Foto Hara — Fase 10: Cinema Scopes, Automation & Print Pro (100% Offline JS).
   - F10.1: Vectorscope (BT.709 Cb/Cr + Skin-Tone Line 123°) & False Color Exposure Meter (ARRI/RED style)
   - F10.2: Colorblindness Simulation (Protanopia/Deuteranopia/Tritanopia) & WCAG 2.1 Contrast Checker
   - F10.3: Macro / Action Recorder & Replay (tersimpan permanen di localStorage)
   - F10.4: Contact Sheet / Proof Sheet Generator (nomor frame, nama berkas, dimensi & ringkasan EXIF)
   - F10.5: Panorama Stitcher (2–5 foto berdampingan + penyamaan eksposur otomatis + feather seam blend)
   - F10.6: AI Caption, Alt-Text & Palet Cerita (analisisSemantik + router-otak.js + fallback offline) */

import { klonResep, normalisasiResep, ekstrakPaletWarna, jepit } from './logika.js?v=20261215141012';
import { analisisSemantikDariRgba } from './ai-cari-galeri.js?v=20261215141012';

const KUNCI_MAKRO = 'hara-foto-makro-v1';
export const MAKS_MAKRO = 20;

/* ════════════════════════════════════════════════════════════════
   F10.1: VECTORSCOPE (+ SKIN-TONE LINE) & FALSE COLOR METER
   ════════════════════════════════════════════════════════════════ */

/**
 * Hitung grid kepadatan Vectorscope BT.709 (Cb/Cr) ukuran `resolusi × resolusi`.
 * Juga menyertakan `skinAngleRad` standar colorist (~123° di bidang Cb/Cr).
 */
export function hitungVectorscope(rgba, resolusi = 64) {
  const S = Math.max(24, Math.min(128, Math.round(resolusi) || 64));
  const grid = new Uint32Array(S * S);
  if (!rgba || rgba.length < 4) return { S, grid, maks: 1, skinAngleRad: (123 * Math.PI) / 180 };

  const np = Math.floor(rgba.length / 4);
  const stride = Math.max(1, Math.floor(np / 12000));
  let maks = 1;

  for (let i = 0; i < np; i += stride) {
    const o = i * 4;
    const r = rgba[o] / 255;
    const g = rgba[o + 1] / 255;
    const b = rgba[o + 2] / 255;
    /* BT.709 Cb ∈ [-0.5, 0.5], Cr ∈ [-0.5, 0.5] */
    const cb = -0.114572 * r - 0.385428 * g + 0.5 * b;
    const cr = 0.5 * r - 0.454153 * g - 0.045847 * b;
    const gx = Math.round(jepit((cb + 0.5) * (S - 1), 0, S - 1));
    const gy = Math.round(jepit((0.5 - cr) * (S - 1), 0, S - 1));
    const idx = gy * S + gx;
    const v = ++grid[idx];
    if (v > maks) maks = v;
  }

  return { S, grid, maks, skinAngleRad: (123 * Math.PI) / 180 };
}

/**
 * Gambar Vectorscope profesional lengkap reticle R/Mg/B/Cy/G/Yl & Skin-Tone Line ke `<canvas>`.
 */
export function gambarVectorscopeKeKanvas(targetCanvas, sumberCanvas) {
  if (!targetCanvas || !sumberCanvas) return null;
  const ctxT = targetCanvas.getContext('2d');
  if (!ctxT) return null;
  const w = targetCanvas.width, h = targetCanvas.height;
  ctxT.clearRect(0, 0, w, h);
  ctxT.fillStyle = 'rgba(7, 10, 18, 0.92)';
  ctxT.fillRect(0, 0, w, h);

  const cx = w * 0.5, cy = h * 0.5;
  const rad = Math.min(w, h) * 0.44;

  /* Cincin graticule */
  ctxT.strokeStyle = 'rgba(148, 163, 184, 0.24)';
  ctxT.lineWidth = 1;
  ctxT.beginPath(); ctxT.arc(cx, cy, rad, 0, Math.PI * 2); ctxT.stroke();
  ctxT.beginPath(); ctxT.arc(cx, cy, rad * 0.5, 0, Math.PI * 2); ctxT.stroke();
  ctxT.beginPath(); ctxT.moveTo(cx - rad, cy); ctxT.lineTo(cx + rad, cy); ctxT.stroke();
  ctxT.beginPath(); ctxT.moveTo(cx, cy - rad); ctxT.lineTo(cx, cy + rad); ctxT.stroke();

  /* Garis Skin-Tone Line (123° arah I-line kuadran kiri-atas) */
  const sx = cx + Math.cos((-123 * Math.PI) / 180) * rad;
  const sy = cy + Math.sin((-123 * Math.PI) / 180) * rad;
  ctxT.strokeStyle = 'rgba(251, 191, 36, 0.65)';
  ctxT.beginPath(); ctxT.moveTo(cx, cy); ctxT.lineTo(sx, sy); ctxT.stroke();

  /* Baca sampel piksel sumber */
  const sCtx = sumberCanvas.getContext('2d', { willReadFrequently: true });
  if (!sCtx) return null;
  let rgba;
  try { rgba = sCtx.getImageData(0, 0, sumberCanvas.width, sumberCanvas.height).data; } catch { return null; }
  const vs = hitungVectorscope(rgba, 56);
  const logMax = Math.log1p(vs.maks);
  for (let y = 0; y < vs.S; y++) {
    for (let x = 0; x < vs.S; x++) {
      const c = vs.grid[y * vs.S + x];
      if (!c) continue;
      const a = Math.min(1, 0.24 + (Math.log1p(c) / Math.max(0.01, logMax)) * 0.85);
      const px = cx + ((x / (vs.S - 1)) - 0.5) * 2 * rad;
      const py = cy + ((y / (vs.S - 1)) - 0.5) * 2 * rad;
      ctxT.fillStyle = `rgba(125, 211, 252, ${a.toFixed(2)})`;
      ctxT.fillRect(px, py, 1.5, 1.5);
    }
  }
  return vs;
}

/**
 * Peta tingkat eksposur IRE/Luma (0..1) ke warna False Color kamera bioskop (ARRI/RED style).
 */
export function petakanFalseColorRgb(lum01) {
  const y = jepit(lum01, 0, 1);
  if (y < 0.04) return [124, 58, 237];   /* Crushed Black -> Ungu */
  if (y < 0.14) return [37, 99, 235];    /* Deep Shadow -> Biru */
  if (y < 0.34) return [80, 80, 88];     /* Shadow -> Abu gelap netral */
  if (y < 0.44) return [34, 197, 94];    /* Middle Grey 18% -> Hijau */
  if (y < 0.56) return [116, 118, 126];  /* Midtone netral */
  if (y < 0.72) return [244, 114, 182];  /* Skin Tone Highlight -> Pink */
  if (y < 0.86) return [172, 174, 182];  /* Upper Mid */
  if (y < 0.95) return [250, 204, 21];   /* Near Clip -> Kuning */
  return [239, 68, 68];                  /* Clipped Highlight -> Merah */
}

export function gambarFalseColorKeKanvas(targetCanvas, sumberCanvas) {
  if (!targetCanvas || !sumberCanvas) return;
  const ctxT = targetCanvas.getContext('2d');
  const ctxS = sumberCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctxT || !ctxS) return;
  const tw = targetCanvas.width, th = targetCanvas.height;
  const sw = sumberCanvas.width, sh = sumberCanvas.height;
  let src;
  try { src = ctxS.getImageData(0, 0, sw, sh).data; } catch { return; }

  const out = new Uint8ClampedArray(tw * th * 4);
  for (let y = 0; y < th; y++) {
    const sy = Math.min(sh - 1, Math.floor((y / th) * sh));
    for (let x = 0; x < tw; x++) {
      const sx = Math.min(sw - 1, Math.floor((x / tw) * sw));
      const si = (sy * sw + sx) * 4;
      const lum = (0.2126 * src[si] + 0.7152 * src[si + 1] + 0.0722 * src[si + 2]) / 255;
      const [r, g, b] = petakanFalseColorRgb(lum);
      const di = (y * tw + x) * 4;
      out[di] = r; out[di + 1] = g; out[di + 2] = b; out[di + 3] = 255;
    }
  }
  ctxT.putImageData(new ImageData(out, tw, th), 0, 0);
}

/* ════════════════════════════════════════════════════════════════
   F10.2: COLORBLINDNESS PREVIEW & WCAG 2.1 CONTRAST CHECKER
   ════════════════════════════════════════════════════════════════ */

const MATRIKS_CB = Object.freeze({
  normal:       [1, 0, 0, 0, 1, 0, 0, 0, 1],
  protanopia:   [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758],
  deuteranopia: [0.625, 0.375, 0, 0.700, 0.300, 0, 0, 0.300, 0.700],
  tritanopia:   [0.950, 0.050, 0, 0, 0.433, 0.567, 0, 0.475, 0.525],
});

export function simulasiButaWarnaData(rgba, mode = 'normal') {
  const m = MATRIKS_CB[mode] || MATRIKS_CB.normal;
  const out = new Uint8ClampedArray(rgba);
  if (mode === 'normal') return out;
  for (let i = 0; i < out.length; i += 4) {
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    out[i]     = Math.round(jepit(r * m[0] + g * m[1] + b * m[2], 0, 255));
    out[i + 1] = Math.round(jepit(r * m[3] + g * m[4] + b * m[5], 0, 255));
    out[i + 2] = Math.round(jepit(r * m[6] + g * m[7] + b * m[8], 0, 255));
  }
  return out;
}

function parseHexKeRgb(hex) {
  const s = String(hex || '#000000').replace('#', '').trim();
  const full = s.length === 3 ? s.split('').map(c => c + c).join('') : s.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [0, 0, 0];
}

function luminansiRelatif([r, g, b]) {
  const lin = c => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function rasioKontrasWcag(hexA, hexB) {
  const l1 = luminansiRelatif(parseHexKeRgb(hexA));
  const l2 = luminansiRelatif(parseHexKeRgb(hexB));
  const terang = Math.max(l1, l2);
  const gelap = Math.min(l1, l2);
  return Math.round(((terang + 0.05) / (gelap + 0.05)) * 100) / 100;
}

export function evaluasiWcag(hexTeks, hexLatar) {
  const rasio = rasioKontrasWcag(hexTeks, hexLatar);
  return {
    rasio,
    aaBesar: rasio >= 3.0,
    aaNormal: rasio >= 4.5,
    aaaNormal: rasio >= 7.0,
    label: rasio >= 7 ? 'AAA' : (rasio >= 4.5 ? 'AA' : (rasio >= 3 ? 'AA Large' : 'Gagal')),
  };
}

/* ════════════════════════════════════════════════════════════════
   F10.3: MACRO / ACTION RECORDER & REPLAY
   ════════════════════════════════════════════════════════════════ */

const BAGIAN_MAKRO = [
  'presetId', 'presetIntensitas', 'lutId', 'lutIntensitas',
  'exposure', 'brightness', 'contrast', 'highlights', 'shadows', 'whites', 'blacks',
  'temperature', 'tint', 'vibrance', 'saturation',
  'clarity', 'sharpen', 'sharpenRadius', 'sharpenMask', 'dehaze', 'denoise', 'vignette', 'grain', 'fade',
  'kurva', 'hsl', 'grading', 'kalibrasi', 'bw', 'efek',
];

export function daftarMakro() {
  try {
    const raw = localStorage.getItem(KUNCI_MAKRO);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

function tulisMakro(arr) {
  try { localStorage.setItem(KUNCI_MAKRO, JSON.stringify(arr.slice(0, MAKS_MAKRO))); return true; } catch { return false; }
}

export function simpanMakroDariResep(nama, resep) {
  const bersih = klonResep(resep);
  const langkah = [];
  const data = {};
  for (const k of BAGIAN_MAKRO) {
    if (bersih[k] !== undefined) data[k] = bersih[k];
  }
  if (bersih.presetId && bersih.presetId !== 'asli') langkah.push(`Preset: ${bersih.presetId}`);
  if (['exposure', 'brightness', 'contrast', 'highlights', 'shadows', 'whites', 'blacks'].some(k => (bersih[k] || 0) !== 0)) langkah.push('Cahaya');
  if (['temperature', 'tint', 'vibrance', 'saturation'].some(k => (bersih[k] || 0) !== 0)) langkah.push('Warna');
  if (['clarity', 'sharpen', 'dehaze', 'denoise', 'vignette', 'grain', 'fade'].some(k => (bersih[k] || 0) !== 0)) langkah.push('Detail');
  if (bersih.bw?.aktif) langkah.push('B&W Pro');
  if (bersih.lutId) langkah.push('3D LUT');
  if (bersih.efek && (bersih.efek.anamorfKuat > 0 || bersih.efek.ortonKuat > 0 || bersih.efek.vhsKuat > 0 || bersih.efek.mangaMode !== 'tanpa' || bersih.efek.visiMode !== 'tanpa' || bersih.efek.airKuat > 0 || bersih.efek.tinyPlanetKuat > 0 || bersih.efek.halasiKuat > 0 || bersih.efek.grainFilmKuat > 0)) {
    langkah.push('Efek Optik');
  }
  if (!langkah.length) langkah.push('Snapshot Edit');

  const item = {
    id: `mk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    nama: String(nama || 'Makro Tanpa Nama').trim().slice(0, 48) || 'Makro Tanpa Nama',
    langkah,
    data,
    dibuat: Date.now(),
  };
  const semua = daftarMakro();
  semua.unshift(item);
  tulisMakro(semua);
  return item;
}

export function terapkanMakroKeResep(resepTujuan, makro) {
  const hasil = klonResep(resepTujuan);
  if (!makro || !makro.data) return hasil;
  for (const k of BAGIAN_MAKRO) {
    if (makro.data[k] !== undefined) hasil[k] = JSON.parse(JSON.stringify(makro.data[k]));
  }
  return normalisasiResep(hasil);
}

export function hapusMakro(id) {
  const baru = daftarMakro().filter(m => m.id !== id);
  return tulisMakro(baru);
}

/* ════════════════════════════════════════════════════════════════
   F10.4: CONTACT SHEET / PROOF SHEET GENERATOR
   ════════════════════════════════════════════════════════════════ */

export function renderContactSheetKeKanvas(items, targetCanvas, opsi = {}) {
  const {
    kolom = 3,
    judul = 'HARA CONTACT SHEET',
    tema = 'gelap',
    selW = 240,
    selH = 180,
    pad = 22,
  } = opsi;
  if (!targetCanvas || !Array.isArray(items) || !items.length) return { w: 0, h: 0 };
  const cols = Math.max(1, Math.min(6, Math.round(kolom) || 3));
  const rows = Math.ceil(items.length / cols);
  const headerH = 56;
  const labelH = 38;
  const W = pad + cols * (selW + pad);
  const H = headerH + pad + rows * (selH + labelH + pad);
  targetCanvas.width = W;
  targetCanvas.height = H;
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return { w: W, h: H };

  const gelap = tema !== 'terang';
  ctx.fillStyle = gelap ? '#0d111a' : '#f8fafc';
  ctx.fillRect(0, 0, W, H);

  /* Header proof sheet */
  ctx.fillStyle = gelap ? '#e2e8f0' : '#0f172a';
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(judul || 'CONTACT SHEET').slice(0, 48), pad, headerH * 0.52);

  ctx.fillStyle = gelap ? '#94a3b8' : '#475569';
  ctx.font = '500 12px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${items.length} FRAMES`, W - pad, headerH * 0.52);

  items.forEach((it, idx) => {
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    const x = pad + c * (selW + pad);
    const y = headerH + pad + r * (selH + labelH + pad);

    /* Kotak frame */
    ctx.fillStyle = gelap ? '#161e2e' : '#e2e8f0';
    ctx.fillRect(x, y, selW, selH);

    const img = it.img;
    if (img) {
      const iw = img.naturalWidth || img.width || 1;
      const ih = img.naturalHeight || img.height || 1;
      const sk = Math.min((selW - 8) / iw, (selH - 8) / ih);
      const dw = iw * sk, dh = ih * sk;
      ctx.drawImage(img, x + (selW - dw) * 0.5, y + (selH - dh) * 0.5, dw, dh);
    }

    /* Nomor frame & metadata ringkas */
    const nomor = String(idx + 1).padStart(2, '0');
    ctx.fillStyle = gelap ? '#fbbf24' : '#b45309';
    ctx.font = '700 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`#${nomor}`, x, y + selH + 14);

    ctx.fillStyle = gelap ? '#f1f5f9' : '#0f172a';
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    ctx.fillText(String(it.nama || `Foto ${idx + 1}`).slice(0, 26), x + 28, y + selH + 14);

    const meta = it.meta || (img ? `${img.naturalWidth || img.width || 0}×${img.naturalHeight || img.height || 0}` : '');
    ctx.fillStyle = gelap ? '#94a3b8' : '#64748b';
    ctx.font = '400 10px monospace';
    ctx.fillText(String(meta).slice(0, 34), x, y + selH + 29);
  });

  return { w: W, h: H };
}

/* ════════════════════════════════════════════════════════════════
   F10.5: PANORAMA STITCHER (EXPOSURE MATCH + FEATHER SEAM)
   ════════════════════════════════════════════════════════════════ */

/**
 * Jahit 2–5 buffer RGBA sejajar horizontal dengan penyamaan kecerahan & feather seam.
 */
export function jahitPanoramaRgba(daftarFrame, opsi = {}) {
  if (!Array.isArray(daftarFrame) || !daftarFrame.length) return { w: 0, h: 0, data: new Uint8ClampedArray(0) };
  const overlapPct = jepit(opsi.overlapPct ?? 14, 0, 35) / 100;
  const samakanEksposur = opsi.samakanEksposur !== false;
  const targetH = daftarFrame[0].h;

  /* Hitung lebar total */
  let totalW = daftarFrame[0].w;
  const offsets = [0];
  const overlaps = [];
  for (let i = 1; i < daftarFrame.length; i++) {
    const ov = Math.round(Math.min(daftarFrame[i - 1].w, daftarFrame[i].w) * overlapPct);
    overlaps.push(ov);
    const xPos = totalW - ov;
    offsets.push(xPos);
    totalW = xPos + daftarFrame[i].w;
  }

  const out = new Uint8ClampedArray(totalW * targetH * 4);
  /* Salin frame pertama langsung */
  const f0 = daftarFrame[0];
  for (let y = 0; y < targetH; y++) {
    const sy = Math.min(f0.h - 1, y);
    for (let x = 0; x < f0.w; x++) {
      const si = (sy * f0.w + x) * 4;
      const di = (y * totalW + x) * 4;
      out[di] = f0.data[si]; out[di + 1] = f0.data[si + 1]; out[di + 2] = f0.data[si + 2]; out[di + 3] = 255;
    }
  }

  for (let i = 1; i < daftarFrame.length; i++) {
    const fr = daftarFrame[i];
    const ox = offsets[i];
    const ov = overlaps[i - 1];

    /* Penyamaan kecerahan otomatis di pita overlap */
    let gain = 1;
    if (samakanEksposur && ov >= 2) {
      let sLama = 0, sBaru = 0, n = 0;
      for (let y = 0; y < targetH; y += 2) {
        const sy = Math.min(fr.h - 1, y);
        for (let x = 0; x < ov; x += 2) {
          const di = (y * totalW + (ox + x)) * 4;
          const si = (sy * fr.w + x) * 4;
          sLama += 0.299 * out[di] + 0.587 * out[di + 1] + 0.114 * out[di + 2];
          sBaru += 0.299 * fr.data[si] + 0.587 * fr.data[si + 1] + 0.114 * fr.data[si + 2];
          n++;
        }
      }
      if (n > 0 && sBaru > 4) gain = jepit(sLama / sBaru, 0.72, 1.38);
    }

    for (let y = 0; y < targetH; y++) {
      const sy = Math.min(fr.h - 1, y);
      for (let x = 0; x < fr.w; x++) {
        const si = (sy * fr.w + x) * 4;
        const di = (y * totalW + (ox + x)) * 4;
        const rB = jepit(fr.data[si] * gain, 0, 255);
        const gB = jepit(fr.data[si + 1] * gain, 0, 255);
        const bB = jepit(fr.data[si + 2] * gain, 0, 255);
        if (x < ov && ov > 0) {
          /* Cosine feather blend yang sangat mulus */
          const t = x / ov;
          const wB = 0.5 - 0.5 * Math.cos(t * Math.PI);
          out[di]     = Math.round(out[di]     * (1 - wB) + rB * wB);
          out[di + 1] = Math.round(out[di + 1] * (1 - wB) + gB * wB);
          out[di + 2] = Math.round(out[di + 2] * (1 - wB) + bB * wB);
        } else {
          out[di] = Math.round(rB); out[di + 1] = Math.round(gB); out[di + 2] = Math.round(bB);
        }
        out[di + 3] = 255;
      }
    }
  }
  return { w: totalW, h: targetH, data: out };
}

/* ════════════════════════════════════════════════════════════════
   F10.6: AI CAPTION, ALT-TEXT & PALET CERITA
   ════════════════════════════════════════════════════════════════ */

export function bangunCaptionDanAltOffline(rgba, w, h, nama = '') {
  const sem = analisisSemantikDariRgba(rgba, w, h);
  const palet = ekstrakPaletWarna(rgba, 5);
  const tag = sem.tag || [];
  const warnaUtama = sem.warna || 'harmonis';

  const petaMood = {
    senja: 'nuansa senja keemasan yang hangat',
    pantai: 'suasana pantai & langit terbuka yang tenang',
    alam: 'hamparan alam segar bernuansa hijau',
    potret: 'momen potret ekspresif berfokus pada subjek',
    malam: 'atmosfer malam dramatis penuh cahaya kota',
    dokumen: 'catatan dokumen bersih berkontras tinggi',
    kuliner: 'sajian kuliner menggugah selera',
    langit: 'bentang langit luas penuh ketenangan',
    monokrom: 'komposisi monokrom klasik nan tegas',
  };
  const temaUtama = tag[0] ? petaMood[tag[0]] || `suasana ${tag[0]}` : `visual bernuansa ${warnaUtama}`;
  const tagStr = tag.length ? tag.map(t => `#${t}`).join(' ') : '#fotografi #hara';
  const dasar = nama ? String(nama).replace(/\.[^.]+$/, '') : '';

  const caption = `${dasar ? dasar + ' — ' : ''}Menangkap ${temaUtama} dengan sentuhan warna ${warnaUtama}. ${tagStr}`;
  const altText = `Foto ${w}×${h} menampilkan ${temaUtama}, dominan palet ${palet.slice(0, 3).join(', ')}.`;
  return { caption, altText, palet, tag, warna: warnaUtama, sumber: 'offline' };
}

export async function hasilkanCaptionAi(rgba, w, h, nama = '') {
  const lokal = bangunCaptionDanAltOffline(rgba, w, h, nama);
  try {
    const mod = await import('../asisten/router-otak.js?v=20261215141012');
    if (typeof mod.prosesPesanHybrid === 'function') {
      const prompt = `Buat 1 kalimat caption Instagram puitis & singkat (Bahasa Indonesia, tanpa penjelasan tambahan) untuk foto dengan tag: ${lokal.tag.join(', ') || 'umum'}, warna dominan: ${lokal.warna}, palet: ${lokal.palet.join(' ')}.`;
      const resp = await mod.prosesPesanHybrid(prompt, { riwayatPesan: [] });
      const teks = String(resp?.teks || resp?.balasan || '').trim();
      if (teks && teks.length >= 12 && teks.length <= 280) {
        return { ...lokal, caption: teks, sumber: 'ai-hara' };
      }
    }
  } catch { /* fallback offline bersih */ }
  return lokal;
}
