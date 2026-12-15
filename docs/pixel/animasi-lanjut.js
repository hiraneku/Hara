/* Studio Piksel Hara — Animasi Lanjutan: Tween / In-Between, Motion Trail,
   & Ekspor Video WebM / Stiker WebP (Fase 6 · P6.4) */

import { kunciCel, resolveKunciCel, komposisiFrame } from './mesin.js?v=20261215135627';
import { tambahFrame, MAKS_FRAME } from './animasi.js?v=20261215135627';
import { geserBuffer, rotSprite } from './seleksi-transform.js?v=20261215135627';
import { hexKeU32 } from './warna.js?v=20261215135627';

export const KECEPATAN_PUTAR = Object.freeze([0.25, 0.5, 1, 1.5, 2]);

export const KURVA_EASING = Object.freeze([
  { id: 'linear', nama: 'Linear' },
  { id: 'ease-in', nama: 'Ease-In' },
  { id: 'ease-out', nama: 'Ease-Out' },
  { id: 'ease-in-out', nama: 'Ease-In-Out' },
  { id: 'bounce', nama: 'Memantul (Bounce)' },
]);

/** Evaluasi kurva easing pada `t ∈ [0, 1]`. */
export function hitungEasing(t, kurva = 'ease-in-out') {
  const x = Math.max(0, Math.min(1, t));
  if (kurva === 'linear') return x;
  if (kurva === 'ease-in') return x * x;
  if (kurva === 'ease-out') return 1 - (1 - x) * (1 - x);
  if (kurva === 'bounce') {
    if (x < 1 / 2.75) return 7.5625 * x * x;
    if (x < 2 / 2.75) { const u = x - 1.5 / 2.75; return 7.5625 * u * u + 0.75; }
    if (x < 2.5 / 2.75) { const u = x - 2.25 / 2.75; return 7.5625 * u * u + 0.9375; }
    const u = x - 2.625 / 2.75;
    return 7.5625 * u * u + 0.984375;
  }
  /* ease-in-out */
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

/** Skala opasitas buffer piksel (0..1) tanpa mengubah warna RGB. */
function skalaOpasitasBuffer(src, faktor, tintU32 = 0) {
  const f = Math.max(0, Math.min(1, faktor));
  const out = new Uint32Array(src.length);
  const pakaiTint = (tintU32 >>> 24) > 0;
  const tr = tintU32 & 255, tg = (tintU32 >>> 8) & 255, tb = (tintU32 >>> 16) & 255;

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const a = (c >>> 24) & 255;
    if (a === 0) continue;
    const na = Math.max(0, Math.min(255, Math.round(a * f)));
    if (na === 0) continue;
    if (pakaiTint) {
      const sr = c & 255, sg = (c >>> 8) & 255, sb = (c >>> 16) & 255;
      const r = Math.round(sr * 0.35 + tr * 0.65);
      const g = Math.round(sg * 0.35 + tg * 0.65);
      const b = Math.round(sb * 0.35 + tb * 0.65);
      out[i] = ((na << 24) | (b << 16) | (g << 8) | r) >>> 0;
    } else {
      out[i] = ((na << 24) | (c & 0x00ffffff)) >>> 0;
    }
  }
  return out;
}

/** Komposit sumber `src` di atas `dst` menggunakan Porter-Duff source-over (in-place ke `dst`). */
function kompositDiAtas(dst, src) {
  for (let i = 0; i < dst.length; i++) {
    const s = src[i];
    const sa = (s >>> 24) & 255;
    if (sa === 0) continue;
    const d = dst[i];
    const da = (d >>> 24) & 255;
    if (sa === 255 || da === 0) { dst[i] = s; continue; }
    const aS = sa / 255;
    const aD = da / 255;
    const outA = aS + aD * (1 - aS);
    if (outA <= 0) continue;
    const sr = s & 255, sg = (s >>> 8) & 255, sb = (s >>> 16) & 255;
    const dr = d & 255, dg = (d >>> 8) & 255, db = (d >>> 16) & 255;
    const r = Math.round((sr * aS + dr * aD * (1 - aS)) / outA);
    const g = Math.round((sg * aS + dg * aD * (1 - aS)) / outA);
    const b = Math.round((sb * aS + db * aD * (1 - aS)) / outA);
    dst[i] = ((Math.round(outA * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }
}

/** Transformasikan 1 cel untuk langkah tween: rotasi RotSprite → geser → opasitas. */
function transformCelTween(src, w, h, { dx = 0, dy = 0, sudut = 0, alpha = 1 }) {
  let cur = src;
  if (Math.abs(sudut) >= 0.5) cur = rotSprite(cur, w, h, sudut);
  const ix = Math.round(dx);
  const iy = Math.round(dy);
  if (ix !== 0 || iy !== 0) cur = geserBuffer(cur, w, h, ix, iy, false);
  if (alpha < 0.999) cur = skalaOpasitasBuffer(cur, alpha, 0);
  else if (cur === src) cur = src.slice();
  return cur;
}

/**
 * Buat `jumlah` frame Tween / In-Between secara otomatis setelah frame aktif
 * untuk layer aktif (layer lain ikut disalin/dipertahankan agar animasi utuh!).
 * Mendukung Geser `(dx, dy)`, Rotasi tajam (`sudut` via RotSprite), Fade Opacity,
 * 5 kurva easing, & Motion Trail / Afterimage otomatis (`jejak`: 0..4)!
 */
export function buatFrameTween(proyek, {
  jumlah = 4,
  dx = 0,
  dy = 0,
  sudut = 0,
  alphaAwal = 100,
  alphaAkhir = 100,
  easing = 'ease-in-out',
  jejak = 0,
  warnaJejakHex = '',
  opasitasJejak = 45,
} = {}) {
  if (!proyek) return 0;
  const sisaSlot = Math.max(0, MAKS_FRAME - proyek.frame.length);
  const n = Math.max(1, Math.min(16, Math.min(sisaSlot, Math.round(jumlah) || 1)));
  if (n <= 0) return 0;

  const lAktif = proyek.layer[proyek.layerAktif];
  const fAwal = proyek.frame[proyek.frameAktif];
  if (!lAktif || !fAwal) return 0;

  const srcAsal = proyek.cels[resolveKunciCel(proyek, lAktif.id, fAwal.id)];
  if (!(srcAsal instanceof Uint32Array)) return 0;
  const basis = srcAsal.slice();
  const w = proyek.lebar, h = proyek.tinggi;
  const a0 = Math.max(0, Math.min(100, alphaAwal)) / 100;
  const a1 = Math.max(0, Math.min(100, alphaAkhir)) / 100;
  const jmlJejak = Math.max(0, Math.min(4, Math.round(jejak) || 0));
  const tintU32 = warnaJejakHex ? hexKeU32(warnaJejakHex) : 0;
  const opJejak = Math.max(10, Math.min(85, opasitasJejak)) / 100;

  const riwayatBuf = [basis];

  for (let s = 1; s <= n; s++) {
    const tLin = s / n;
    const e = hitungEasing(tLin, easing);
    const curBuf = transformCelTween(basis, w, h, {
      dx: dx * e,
      dy: dy * e,
      sudut: sudut * e,
      alpha: a0 + (a1 - a0) * e,
    });

    const fBaru = tambahFrame(proyek, { salin: true });
    if (!fBaru) break;
    const kBaru = kunciCel(lAktif.id, fBaru.id);

    const hasil = new Uint32Array(w * h);
    if (jmlJejak > 0) {
      const start = Math.max(0, riwayatBuf.length - jmlJejak);
      const count = riwayatBuf.length - start;
      for (let j = start; j < riwayatBuf.length; j++) {
        const urutan = j - start + 1; // 1 = paling lama, count = paling baru
        const fOp = opJejak * (urutan / (count + 0.6));
        kompositDiAtas(hasil, skalaOpasitasBuffer(riwayatBuf[j], fOp, tintU32));
      }
    }
    kompositDiAtas(hasil, curBuf);
    proyek.cels[kBaru] = hasil;
    riwayatBuf.push(curBuf);
  }

  proyek.diubah = Date.now();
  return n;
}

/**
 * Terapkan Motion Trail (jejak bayangan afterimage) pada frame-frame yang sudah ada
 * di layer aktif (dari frame 1 s.d. akhir).
 */
export function terapkanMotionTrail(proyek, {
  panjang = 2,
  opasitas = 42,
  warnaHex = '',
} = {}) {
  if (!proyek || proyek.frame.length < 2) return 0;
  const l = proyek.layer[proyek.layerAktif];
  if (!l) return 0;
  const len = proyek.lebar * proyek.tinggi;
  const p = Math.max(1, Math.min(4, Math.round(panjang) || 2));
  const op = Math.max(10, Math.min(85, opasitas)) / 100;
  const tintU32 = warnaHex ? hexKeU32(warnaHex) : 0;

  /* Ambil salinan asli tiap frame agar trail tidak berakumulasi eksponensial */
  const asli = proyek.frame.map(f => {
    const b = proyek.cels[resolveKunciCel(proyek, l.id, f.id)];
    return b instanceof Uint32Array ? b.slice() : new Uint32Array(len);
  });

  let diubah = 0;
  for (let fi = 1; fi < proyek.frame.length; fi++) {
    const f = proyek.frame[fi];
    const k = kunciCel(l.id, f.id);
    if (proyek.celLinks && proyek.celLinks[k]) delete proyek.celLinks[k];
    const out = new Uint32Array(len);
    const start = Math.max(0, fi - p);
    const count = fi - start;
    for (let j = start; j < fi; j++) {
      const urutan = j - start + 1;
      const fOp = op * (urutan / (count + 0.6));
      kompositDiAtas(out, skalaOpasitasBuffer(asli[j], fOp, tintU32));
    }
    kompositDiAtas(out, asli[fi]);
    proyek.cels[k] = out;
    diubah++;
  }
  proyek.diubah = Date.now();
  return diubah;
}

/**
 * Ekspor frame aktif sebagai Stiker WebP tajam (`image/webp`, skala 1×–16×, transparan/solid).
 * Otomatis jatuh ke PNG bila WebView tidak mendukung encoding WebP.
 */
export async function eksporWebpStiker(proyek, { skala = 8, latarHex = null, kualitas = 0.96 } = {}) {
  const sc = Math.max(1, Math.min(16, Math.round(skala) || 8));
  const w = proyek.lebar * sc;
  const h = proyek.tinggi * sc;
  const buf = komposisiFrame(proyek, proyek.frameAktif);

  const src = document.createElement('canvas');
  src.width = proyek.lebar;
  src.height = proyek.tinggi;
  const sctx = src.getContext('2d');
  const img = sctx.createImageData(proyek.lebar, proyek.tinggi);
  new Uint32Array(img.data.buffer).set(buf);
  sctx.putImageData(img, 0, 0);

  const dst = document.createElement('canvas');
  dst.width = w;
  dst.height = h;
  const dctx = dst.getContext('2d');
  if (latarHex) { dctx.fillStyle = latarHex; dctx.fillRect(0, 0, w, h); }
  dctx.imageSmoothingEnabled = false;
  dctx.drawImage(src, 0, 0, w, h);

  const blob = await new Promise(res => dst.toBlob(b => res(b), 'image/webp', kualitas));
  if (blob && blob.type === 'image/webp') return { blob, ext: 'webp', mime: 'image/webp' };
  const png = await new Promise(res => dst.toBlob(b => res(b), 'image/png'));
  return { blob: png, ext: 'png', mime: 'image/png' };
}

/**
 * Ekspor animasi sebagai Video WebM (100% offline lewat Canvas `captureStream` + `MediaRecorder`).
 * Memutar seluruh frame (atau sesuai tag) secara real-time dengan nearest-neighbor tajam!
 */
export async function eksporWebmAnimasi(proyek, {
  skala = 8,
  latarHex = '#11131a',
  ulang = 2,
  kecepatan = 1,
} = {}) {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement === 'undefined') {
    throw new Error('UNSUPPORTED_WEBM');
  }
  const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    .find(m => MediaRecorder.isTypeSupported?.(m));
  if (!mime) throw new Error('UNSUPPORTED_WEBM');

  const sc = Math.max(1, Math.min(16, Math.round(skala) || 8));
  const w = proyek.lebar * sc;
  const h = proyek.tinggi * sc;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const src = document.createElement('canvas');
  src.width = proyek.lebar;
  src.height = proyek.tinggi;
  const sctx = src.getContext('2d');

  const stream = cv.captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
  const chunks = [];
  rec.ondataavailable = ev => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };

  const selesai = new Promise((resolve, reject) => {
    rec.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
    rec.onerror = err => reject(err);
  });

  const gambarFrame = fi => {
    const buf = komposisiFrame(proyek, fi);
    const img = sctx.createImageData(proyek.lebar, proyek.tinggi);
    new Uint32Array(img.data.buffer).set(buf);
    sctx.putImageData(img, 0, 0);
    ctx.fillStyle = latarHex || '#11131a';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, 0, 0, w, h);
  };

  rec.start();
  const loopN = Math.max(1, Math.min(5, Math.round(ulang) || 1));
  const spd = Math.max(0.25, Math.min(4, Number(kecepatan) || 1));
  for (let lp = 0; lp < loopN; lp++) {
    for (let fi = 0; fi < proyek.frame.length; fi++) {
      gambarFrame(fi);
      const dur = Math.max(30, Math.round((proyek.frame[fi].durasi || 120) / spd));
      await new Promise(r => setTimeout(r, dur));
    }
  }
  rec.stop();
  stream.getTracks().forEach(t => t.stop());
  return selesai;
}
