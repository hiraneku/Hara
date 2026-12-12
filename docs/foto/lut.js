/* F5.3: Parser & Mesin 3D LUT (.CUBE) Standar Industri 100% Offline.
   Mendukung berkas .cube dari Adobe Lightroom, Premiere Pro, DaVinci Resolve,
   dan kamera sinema (LUT_3D_SIZE 2..65, DOMAIN_MIN/MAX, interpolasi trilinear 3D).
   Data LUT disimpan terkuantisasi (Uint8 -> base64) di localStorage agar ringan
   dan instan dimuat ulang tanpa memakan banyak kuota. */

import { jepit } from './logika.js?v=20261212080826';

const KUNCI_LUT = 'hara.v1.foto.lut';
export const MAKS_LUT = 12;

const cacheLutMemori = new Map(); /* id -> { id, nama, ukuran, min, max, data: Float32Array } */

/** Parse teks berkas .CUBE standar Adobe/DaVinci menjadi struktur 3D LUT. */
export function parseCubeLut(teks, namaFallback = 'LUT Kustom') {
  if (typeof teks !== 'string' || !teks.trim()) {
    return { ok: false, alasan: 'Berkas .CUBE kosong' };
  }
  const baris = teks.split(/\r?\n/);
  let judul = '';
  let ukuran = 0;
  let min = [0, 0, 0];
  let max = [1, 1, 1];
  const angka = [];

  for (let i = 0; i < baris.length; i++) {
    const raw = baris[i].trim();
    if (!raw || raw.startsWith('#')) continue;
    const atas = raw.toUpperCase();

    if (atas.startsWith('TITLE')) {
      const m = raw.match(/TITLE\s+"([^"]+)"/i) || raw.match(/TITLE\s+(.+)$/i);
      if (m && m[1]) judul = m[1].trim().slice(0, 40);
      continue;
    }
    if (atas.startsWith('LUT_3D_SIZE')) {
      const n = parseInt(raw.split(/\s+/)[1], 10);
      if (Number.isInteger(n) && n >= 2 && n <= 65) ukuran = n;
      continue;
    }
    if (atas.startsWith('LUT_1D_SIZE')) {
      return { ok: false, alasan: 'Hanya mendukung 3D LUT (.CUBE)' };
    }
    if (atas.startsWith('DOMAIN_MIN')) {
      const p = raw.split(/\s+/).slice(1, 4).map(Number);
      if (p.length === 3 && p.every(Number.isFinite)) min = p;
      continue;
    }
    if (atas.startsWith('DOMAIN_MAX')) {
      const p = raw.split(/\s+/).slice(1, 4).map(Number);
      if (p.length === 3 && p.every(Number.isFinite)) max = p;
      continue;
    }
    if (/^[A-Z_]+\b/.test(atas)) continue;

    const bagian = raw.split(/\s+/);
    if (bagian.length >= 3) {
      const r = Number(bagian[0]);
      const g = Number(bagian[1]);
      const b = Number(bagian[2]);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        angka.push(jepit(r, 0, 1), jepit(g, 0, 1), jepit(b, 0, 1));
      }
    }
  }

  if (!ukuran) {
    /* Coba tebak ukuran kubus sempurna bila header LUT_3D_SIZE absen */
    const titik = angka.length / 3;
    const akar = Math.round(Math.cbrt(titik));
    if (akar >= 2 && akar <= 65 && akar * akar * akar === titik) {
      ukuran = akar;
    } else {
      return { ok: false, alasan: 'Header LUT_3D_SIZE tidak ditemukan' };
    }
  }

  const diharapkan = ukuran * ukuran * ukuran * 3;
  if (angka.length < diharapkan) {
    return { ok: false, alasan: `Data LUT tidak lengkap (${Math.floor(angka.length / 3)}/${ukuran * ukuran * ukuran} titik)` };
  }

  /* Jika ukuran LUT sangat besar (> 33), downsample ke 17 agar hemat memori & cepat di HP */
  let ukuranFinal = ukuran;
  let dataFinal;
  if (ukuran > 33) {
    ukuranFinal = 17;
    dataFinal = new Float32Array(ukuranFinal * ukuranFinal * ukuranFinal * 3);
    const srcLut = { ukuran, min: [0, 0, 0], max: [1, 1, 1], data: new Float32Array(angka.slice(0, diharapkan)) };
    let idx = 0;
    for (let bi = 0; bi < ukuranFinal; bi++) {
      const fb = bi / (ukuranFinal - 1);
      for (let gi = 0; gi < ukuranFinal; gi++) {
        const fg = gi / (ukuranFinal - 1);
        for (let ri = 0; ri < ukuranFinal; ri++) {
          const fr = ri / (ukuranFinal - 1);
          const [rr, gg, bb] = terapkanLutKePiksel(fr, fg, fb, srcLut, 1);
          dataFinal[idx++] = rr;
          dataFinal[idx++] = gg;
          dataFinal[idx++] = bb;
        }
      }
    }
  } else {
    dataFinal = new Float32Array(angka.slice(0, diharapkan));
  }

  const namaBersih = (judul || String(namaFallback || 'LUT Kustom').replace(/\.cube$/i, '').trim() || 'LUT Kustom').slice(0, 36);
  return {
    ok: true,
    lut: {
      nama: namaBersih,
      ukuran: ukuranFinal,
      min,
      max,
      data: dataFinal,
    },
  };
}

/** Interpolasi Trilinear 3D pada LUT .CUBE (urutan standar Adobe: R tercepat, G tengah, B terlambat). */
export function terapkanLutKePiksel(r0, g0, b0, lut, intensitas = 1) {
  if (!lut || !lut.data || lut.ukuran < 2 || intensitas <= 0) return [r0, g0, b0];
  const n = lut.ukuran;
  const maxIdx = n - 1;
  const min = lut.min || [0, 0, 0];
  const max = lut.max || [1, 1, 1];

  const rn = jepit((r0 - min[0]) / Math.max(1e-6, max[0] - min[0]), 0, 1) * maxIdx;
  const gn = jepit((g0 - min[1]) / Math.max(1e-6, max[1] - min[1]), 0, 1) * maxIdx;
  const bn = jepit((b0 - min[2]) / Math.max(1e-6, max[2] - min[2]), 0, 1) * maxIdx;

  const rL = Math.floor(rn), rH = Math.min(maxIdx, rL + 1), fr = rn - rL;
  const gL = Math.floor(gn), gH = Math.min(maxIdx, gL + 1), fg = gn - gL;
  const bL = Math.floor(bn), bH = Math.min(maxIdx, bL + 1), fb = bn - bL;

  const d = lut.data;
  const strideG = n;
  const strideB = n * n;

  const i000 = (rL + gL * strideG + bL * strideB) * 3;
  const i100 = (rH + gL * strideG + bL * strideB) * 3;
  const i010 = (rL + gH * strideG + bL * strideB) * 3;
  const i110 = (rH + gH * strideG + bL * strideB) * 3;
  const i001 = (rL + gL * strideG + bH * strideB) * 3;
  const i101 = (rH + gL * strideG + bH * strideB) * 3;
  const i011 = (rL + gH * strideG + bH * strideB) * 3;
  const i111 = (rH + gH * strideG + bH * strideB) * 3;

  const interp = ch => {
    const c00 = d[i000 + ch] + (d[i100 + ch] - d[i000 + ch]) * fr;
    const c10 = d[i010 + ch] + (d[i110 + ch] - d[i010 + ch]) * fr;
    const c01 = d[i001 + ch] + (d[i101 + ch] - d[i001 + ch]) * fr;
    const c11 = d[i011 + ch] + (d[i111 + ch] - d[i011 + ch]) * fr;
    const c0 = c00 + (c10 - c00) * fg;
    const c1 = c01 + (c11 - c01) * fg;
    return c0 + (c1 - c0) * fb;
  };

  const outR = interp(0);
  const outG = interp(1);
  const outB = interp(2);
  const k = jepit(intensitas, 0, 1);
  return [
    jepit(r0 + (outR - r0) * k, 0, 1),
    jepit(g0 + (outG - g0) * k, 0, 1),
    jepit(b0 + (outB - b0) * k, 0, 1),
  ];
}

/** Terapkan 3D LUT langsung ke kanvas 2D secara in-place. */
export function terapkanLutKeKanvas(kanvas, lut, intensitas = 1) {
  if (!kanvas || !lut || !lut.data || intensitas <= 0) return;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const w = kanvas.width, h = kanvas.height;
  if (w < 1 || h < 1) return;
  let img;
  try { img = ctx.getImageData(0, 0, w, h); } catch { return; }
  const px = img.data;
  const k = jepit(intensitas, 0, 1);
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    const [rr, gg, bb] = terapkanLutKePiksel(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255, lut, k);
    px[i] = Math.round(rr * 255);
    px[i + 1] = Math.round(gg * 255);
    px[i + 2] = Math.round(bb * 255);
  }
  ctx.putImageData(img, 0, 0);
}

/* ── Penyimpanan Lokal Ringan (kuantisasi Uint8 -> base64) ── */
function floatKeB64(arr) {
  const u8 = new Uint8Array(arr.length);
  for (let i = 0; i < arr.length; i++) u8[i] = Math.round(jepit(arr[i], 0, 1) * 255);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) {
    bin += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function b64KeFloat(b64) {
  const bin = atob(b64);
  const out = new Float32Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) / 255;
  return out;
}

function bacaSemuaMentah() {
  try {
    const raw = localStorage.getItem(KUNCI_LUT);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter(x => x && typeof x.id === 'string' && typeof x.b64 === 'string') : [];
  } catch {
    return [];
  }
}

function tulisSemuaMentah(arr) {
  try { localStorage.setItem(KUNCI_LUT, JSON.stringify(arr.slice(0, MAKS_LUT))); return true; } catch { return false; }
}

export function daftarLut() {
  return bacaSemuaMentah().map(x => ({
    id: x.id,
    nama: x.nama,
    ukuran: x.ukuran,
    dibuat: x.dibuat || 0,
  }));
}

export function ambilLut(id) {
  if (!id) return null;
  if (cacheLutMemori.has(id)) return cacheLutMemori.get(id);
  const entri = bacaSemuaMentah().find(x => x.id === id);
  if (!entri) return null;
  try {
    const data = b64KeFloat(entri.b64);
    const lut = {
      id: entri.id,
      nama: entri.nama,
      ukuran: entri.ukuran,
      min: Array.isArray(entri.min) ? entri.min : [0, 0, 0],
      max: Array.isArray(entri.max) ? entri.max : [1, 1, 1],
      data,
    };
    cacheLutMemori.set(id, lut);
    return lut;
  } catch {
    return null;
  }
}

export function simpanLutDariTeks(teks, namaFile = 'LUT') {
  const parsed = parseCubeLut(teks, namaFile);
  if (!parsed.ok) return parsed;
  const daftar = bacaSemuaMentah();
  if (daftar.length >= MAKS_LUT) {
    return { ok: false, alasan: `Maksimal ${MAKS_LUT} LUT tersimpan` };
  }
  const id = 'lut-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5);
  const b64 = floatKeB64(parsed.lut.data);
  const entri = {
    id,
    nama: parsed.lut.nama,
    ukuran: parsed.lut.ukuran,
    min: parsed.lut.min,
    max: parsed.lut.max,
    b64,
    dibuat: Date.now(),
  };
  daftar.unshift(entri);
  if (!tulisSemuaMentah(daftar)) {
    return { ok: false, alasan: 'Ruang penyimpanan penuh, hapus LUT lama terlebih dahulu' };
  }
  const lutMem = { id, ...parsed.lut };
  cacheLutMemori.set(id, lutMem);
  return { ok: true, lut: lutMem };
}

export function hapusLut(id) {
  const daftar = bacaSemuaMentah();
  const sisa = daftar.filter(x => x.id !== id);
  if (sisa.length === daftar.length) return false;
  cacheLutMemori.delete(id);
  tulisSemuaMentah(sisa);
  return true;
}
