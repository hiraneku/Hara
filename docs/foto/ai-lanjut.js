/* Fase 7 Bagian 3 (F7.11 – F7.13) — AI Lokal Generasi Berikutnya untuk Studio Foto (100% Lokal, 0 MB):
   - F7.11: AI 3D Relight (Surface Normal Map dari Depth Map / Shape-from-Shading + Lampu Virtual 3D)
   - F7.12: AI Motion Deblur / Anti-Goyang (Auto deteksi sudut goyang + Dekonvolusi Richardson-Lucy Terarah)
   - F7.13: AI Reflection, Glare, & Moiré Remover (Dichromatic Specular Recovery + Chroma-Only Anti-Moiré) */

import { parseHexRgb } from './darkroom-pro.js?v=20261214141823';
import { dekodeMaskerKompak, skalaMaskerBilinear } from './ai-subjek.js?v=20261214141823';

const jepit = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));

function blurFloat(src, w, h, rad) {
  const r = Math.max(0, Math.min(32, Math.round(rad)));
  if (r <= 0) return new Float32Array(src);
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const diam = r * 2 + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let dx = -r; dx <= r; dx++) acc += src[row + jepit(dx, 0, w - 1)];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc / diam;
      acc += src[row + jepit(x + r + 1, 0, w - 1)] - src[row + jepit(x - r, 0, w - 1)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let dy = -r; dy <= r; dy++) acc += tmp[jepit(dy, 0, h - 1) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / diam;
      acc += tmp[jepit(y + r + 1, 0, h - 1) * w + x] - tmp[jepit(y - r, 0, h - 1) * w + x];
    }
  }
  return out;
}

/* ═══════════════════════════════════════════════════════════════════════════
   F7.11 · AI 3D RELIGHT (Surface Normal Map + Lampu Virtual 3D Interaktif)
   ═══════════════════════════════════════════════════════════════════════════ */

export const RELIGHT_PRESET = [
  { id: 'studio-key',  label: 'Studio Key',    x: 0.25, y: 0.22, z: 0.65, warna: '#fff4e6', ambient: 35 },
  { id: 'golden-side', label: 'Golden Side',   x: 0.88, y: 0.35, z: 0.42, warna: '#ffb86c', ambient: 45 },
  { id: 'rim-biru',    label: 'Rim Biru',      x: 0.10, y: 0.30, z: 0.32, warna: '#60a5fa', ambient: 55 },
  { id: 'dramatis',    label: 'Dramatis Atas', x: 0.50, y: 0.08, z: 0.50, warna: '#fef3c7', ambient: 60 },
  { id: 'neon-pink',   label: 'Neon Pink',     x: 0.85, y: 0.25, z: 0.38, warna: '#f472b6', ambient: 52 },
];

export function hitungSurfaceNormalDariDepth(depth01, w, h, kekuatanRelief = 2.6) {
  const n = w * h;
  const nx = new Float32Array(n);
  const ny = new Float32Array(n);
  const nz = new Float32Array(n);
  const halus = blurFloat(depth01, w, h, Math.max(1, Math.round(Math.min(w, h) * 0.012)));

  for (let y = 0; y < h; y++) {
    const ym = Math.max(0, y - 1), yp = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const xm = Math.max(0, x - 1), xp = Math.min(w - 1, x + 1);
      /* Sobel gradien permukaan (dz/dx, dz/dy) */
      const gx = (
        -halus[ym * w + xm] + halus[ym * w + xp]
        - 2 * halus[y * w + xm] + 2 * halus[y * w + xp]
        - halus[yp * w + xm] + halus[yp * w + xp]
      ) * 0.25 * kekuatanRelief;
      const gy = (
        -halus[ym * w + xm] - 2 * halus[ym * w + x] - halus[ym * w + xp]
        + halus[yp * w + xm] + 2 * halus[yp * w + x] + halus[yp * w + xp]
      ) * 0.25 * kekuatanRelief;
      const p = y * w + x;
      const vx = -gx, vy = -gy, vz = 1.0;
      const invLen = 1 / Math.hypot(vx, vy, vz);
      nx[p] = vx * invLen;
      ny[p] = vy * invLen;
      nz[p] = vz * invLen;
    }
  }
  return { nx, ny, nz };
}

function estimasiDepthCepatDariRgba(data, w, h) {
  const n = w * h;
  const luma = new Float32Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    luma[p] = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
  }
  const halus = blurFloat(luma, w, h, Math.max(1, Math.round(Math.min(w, h) * 0.02)));
  /* Gabungkan relief luminansi halus + bias kedalaman sentral (objek di tengah lebih maju) */
  const out = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    const dy = (y / Math.max(1, h - 1) - 0.5) * 2;
    for (let x = 0; x < w; x++) {
      const dx = (x / Math.max(1, w - 1) - 0.5) * 2;
      const kubah = Math.max(0, 1 - (dx * dx + dy * dy) * 0.45);
      const p = y * w + x;
      out[p] = jepit(halus[p] * 0.65 + kubah * 0.35, 0, 1);
    }
  }
  return out;
}

export function terapkanRelight3dData(data, w, h, opsi = {}) {
  const kuat = jepit(opsi.kuat ?? 0, 0, 100) / 100;
  if (kuat <= 0.001 || !data || !w || !h) return;

  const lxPos = jepit(opsi.x ?? 0.25, 0, 1);
  const lyPos = jepit(opsi.y ?? 0.22, 0, 1);
  const lzPos = jepit(opsi.z ?? 0.55, 0.15, 1.5);
  const ambientRedup = jepit(opsi.ambient ?? 40, 0, 100) / 100;
  const [cr, cg, cb] = parseHexRgb(opsi.warna || '#fff4e6');
  const lr = cr / 255, lg = cg / 255, lb = cb / 255;

  let depth01 = null;
  if (opsi.depthFloat && opsi.depthFloat.length === w * h) {
    depth01 = opsi.depthFloat;
  } else if (opsi.aiDepthMask) {
    const m = dekodeMaskerKompak(opsi.aiDepthMask);
    if (m) {
      const scaled = skalaMaskerBilinear(m.data, m.w, m.h, w, h);
      depth01 = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) depth01[i] = scaled[i] / 255;
    }
  }
  if (!depth01) depth01 = estimasiDepthCepatDariRgba(data, w, h);

  const { nx, ny, nz } = hitungSurfaceNormalDariDepth(depth01, w, h, 3.2);
  const invW = 1 / Math.max(1, w - 1);
  const invH = 1 / Math.max(1, h - 1);

  for (let y = 0; y < h; y++) {
    const py = y * invH;
    for (let x = 0; x < w; x++) {
      const px = x * invW;
      const p = y * w + x;
      const pz = depth01[p] * 0.35;

      /* Vektor dari titik permukaan ke sumber lampu 3D */
      const dx = lxPos - px;
      const dy = lyPos - py;
      const dz = lzPos - pz;
      const distSq = dx * dx + dy * dy + dz * dz;
      const dist = Math.sqrt(distSq) + 1e-5;
      const vx = dx / dist, vy = dy / dist, vz = dz / dist;

      /* Lambertian Diffuse + Blinn-Phong Specular lembut */
      const ndotl = Math.max(0, nx[p] * vx + ny[p] * vy + nz[p] * vz);
      const atten = 1 / (1 + distSq * 1.45);
      const difus = ndotl * atten;

      /* Halfway vector untuk specular (kamera di [0, 0, 1]) */
      const hx = vx, hy = vy, hz = vz + 1;
      const hLen = Math.hypot(hx, hy, hz) + 1e-5;
      const ndoth = Math.max(0, (nx[p] * hx + ny[p] * hy + nz[p] * hz) / hLen);
      const spec = Math.pow(ndoth, 18) * atten * 0.28;

      /* Redupkan ambient area membelakangi lampu agar dimensi 3D dramatis */
      const amb = 1 - ambientRedup * kuat * 0.58;
      const tambah = difus * kuat * 1.35;
      const gainR = amb + tambah * lr;
      const gainG = amb + tambah * lg;
      const gainB = amb + tambah * lb;

      const i = p * 4;
      const addSpec = spec * kuat * 255;
      data[i]     = Math.round(jepit(data[i] * gainR + addSpec * lr, 0, 255));
      data[i + 1] = Math.round(jepit(data[i + 1] * gainG + addSpec * lg, 0, 255));
      data[i + 2] = Math.round(jepit(data[i + 2] * gainB + addSpec * lb, 0, 255));
    }
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   F7.12 · AI MOTION DEBLUR / ANTI-GOYANG (Richardson-Lucy Deconvolution)
   ═══════════════════════════════════════════════════════════════════════════ */

/* Deteksi otomatis sudut goyangan kamera (0..179°) via anisotropi gradien tepi */
export function deteksiArahGoyangOtomatis(data, w, h) {
  if (!data || w < 8 || h < 8) return 0;
  const langkah = Math.max(1, Math.floor(Math.min(w, h) / 64));
  let sxx = 0, syy = 0, sxy = 0;
  for (let y = 1; y < h - 1; y += langkah) {
    for (let x = 1; x < w - 1; x += langkah) {
      const lum = (xx, yy) => {
        const i = (yy * w + xx) * 4;
        return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      };
      const gx = lum(x + 1, y) - lum(x - 1, y);
      const gy = lum(x, y + 1) - lum(x, y - 1);
      sxx += gx * gx;
      syy += gy * gy;
      sxy += gx * gy;
    }
  }
  /* Arah motion blur adalah tegak lurus arah gradien terkuat (energi gradien minimum sepanjang arah blur) */
  const sudutGradien = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  let deg = Math.round(((sudutGradien + Math.PI / 2) * 180) / Math.PI) % 180;
  if (deg < 0) deg += 180;
  return deg;
}

function bangunKernelGerak(panjang, sudutDeg) {
  const L = Math.max(3, Math.min(19, Math.round(panjang) | 1));
  const rad = (jepit(sudutDeg, 0, 180) * Math.PI) / 180;
  const dx = Math.cos(rad), dy = Math.sin(rad);
  const half = (L - 1) / 2;
  const taps = [];
  let sumW = 0;
  for (let k = 0; k < L; k++) {
    const t = k - half;
    const ox = Math.round(t * dx);
    const oy = Math.round(t * dy);
    /* Bobot kosinus lembut agar kernel halus tanpa artefak tangga */
    const w = 0.7 + 0.3 * Math.cos((t / Math.max(1, half)) * Math.PI * 0.5);
    taps.push([ox, oy, w]);
    sumW += w;
  }
  /* Gabungkan offset duplikat */
  const map = new Map();
  for (const [ox, oy, w] of taps) {
    const k = `${ox},${oy}`;
    map.set(k, (map.get(k) || 0) + w / sumW);
  }
  return Array.from(map.entries()).map(([k, w]) => {
    const [ox, oy] = k.split(',').map(Number);
    return [ox, oy, w];
  });
}

function konvolusi1D(src, w, h, kernel, balik = false) {
  const out = new Float32Array(w * h);
  const sgn = balik ? -1 : 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = 0; k < kernel.length; k++) {
        const nx = jepit(x + kernel[k][0] * sgn, 0, w - 1);
        const ny = jepit(y + kernel[k][1] * sgn, 0, h - 1);
        acc += src[ny * w + nx] * kernel[k][2];
      }
      out[y * w + x] = acc;
    }
  }
  return out;
}

export function terapkanMotionDeblurData(data, w, h, opsi = {}) {
  const kuat = jepit(opsi.kuat ?? 0, 0, 100) / 100;
  if (kuat <= 0.001 || !data || w < 4 || h < 4) return;

  const panjang = Math.round(jepit(opsi.panjang ?? 7, 3, 19));
  const sudut = opsi.sudut == null || opsi.sudut < 0
    ? deteksiArahGoyangOtomatis(data, w, h)
    : jepit(opsi.sudut, 0, 180);
  const iterasi = Math.max(2, Math.min(8, Math.round(2 + kuat * 5)));

  const n = w * h;
  const obsY = new Float32Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    obsY[p] = Math.max(0.01, (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255);
  }

  const kernel = bangunKernelGerak(panjang, sudut);
  let est = new Float32Array(obsY);
  const rasio = new Float32Array(n);

  /* Richardson-Lucy terregularisasi (menghindari amplifikasi noise & ringing) */
  for (let it = 0; it < iterasi; it++) {
    const blurEst = konvolusi1D(est, w, h, kernel, false);
    for (let p = 0; p < n; p++) {
      rasio[p] = jepit(obsY[p] / Math.max(0.02, blurEst[p]), 0.35, 2.4);
    }
    const koreksi = konvolusi1D(rasio, w, h, kernel, true);
    for (let p = 0; p < n; p++) {
      const baru = est[p] * (0.22 + 0.78 * koreksi[p]);
      /* Batasi deviasi anti-ringing */
      est[p] = jepit(baru, Math.max(0, obsY[p] - 0.32), Math.min(1, obsY[p] + 0.32));
    }
  }

  /* Terapkan delta luminansi ke RGB secara proporsional (bebas artefak warna!) */
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const dY = (est[p] - obsY[p]) * 255 * kuat;
    data[i]     = Math.round(jepit(data[i] + dY, 0, 255));
    data[i + 1] = Math.round(jepit(data[i + 1] + dY, 0, 255));
    data[i + 2] = Math.round(jepit(data[i + 2] + dY, 0, 255));
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   F7.13 · AI REFLECTION, GLARE, & MOIRÉ REMOVER
   ═══════════════════════════════════════════════════════════════════════════ */

export function terapkanAntiGlareDanMoireData(data, w, h, opsi = {}) {
  const glare = jepit(opsi.glare ?? 0, 0, 100) / 100;
  const moire = jepit(opsi.moire ?? 0, 0, 100) / 100;
  if ((glare <= 0.001 && moire <= 0.001) || !data || w < 3 || h < 3) return;
  const n = w * h;

  /* 1. Peredam Silau Spekular & Pantulan Kaca (Model Refleksi Dikromatik) */
  if (glare > 0.001) {
    const petaMin = new Float32Array(n);
    const petaR = new Float32Array(n);
    const petaG = new Float32Array(n);
    const petaB = new Float32Array(n);
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      petaMin[p] = Math.min(r, g, b);
      petaR[p] = r; petaG[p] = g; petaB[p] = b;
    }
    const rad = Math.max(2, Math.round(Math.min(w, h) * 0.025));
    const dasarLokal = blurFloat(petaMin, w, h, rad);
    const avgR = blurFloat(petaR, w, h, rad);
    const avgG = blurFloat(petaG, w, h, rad);
    const avgB = blurFloat(petaB, w, h, rad);

    for (let p = 0, i = 0; p < n; p++, i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 1 ? (maxC - minC) / maxC : 0;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      /* Deteksi komponen silau spekular: terang (lum > 0.58) & pudar (sat rendah) di atas dasar sekitar */
      const bobotSilau = jepit((lum - 0.52) / 0.42, 0, 1) * jepit(1 - sat * 1.45, 0, 1);
      const kelebihan = Math.max(0, minC - dasarLokal[p] * 0.72);
      const kurangi = kelebihan * bobotSilau * glare * 0.78;

      /* Pemulihan warna difus sekitar + pengurangan kabut pantulan kaca lembut */
      const pulih = bobotSilau * glare * 0.35;
      const nr = (r - kurangi) * (1 - pulih) + avgR[p] * pulih;
      const ng = (g - kurangi) * (1 - pulih) + avgG[p] * pulih;
      const nb = (b - kurangi) * (1 - pulih) + avgB[p] * pulih;

      /* Penekanan kabut pantulan kaca kontras rendah (dark-channel lokal halus) */
      const kabut = Math.max(0, dasarLokal[p] - 28) * 0.22 * glare;
      data[i]     = Math.round(jepit(nr - kabut * 0.35, 0, 255));
      data[i + 1] = Math.round(jepit(ng - kabut * 0.35, 0, 255));
      data[i + 2] = Math.round(jepit(nb - kabut * 0.35, 0, 255));
    }
  }

  /* 2. Anti-Moiré Layar (Redam warna pelangi palsu hanya di kanal Cb/Cr — ketajaman Y tetap 100%!) */
  if (moire > 0.001) {
    const Y = new Float32Array(n);
    const Cb = new Float32Array(n);
    const Cr = new Float32Array(n);
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      Y[p]  =  0.299 * r + 0.587 * g + 0.114 * b;
      Cb[p] = -0.168736 * r - 0.331264 * g + 0.5 * b;
      Cr[p] =  0.5 * r - 0.418688 * g - 0.081312 * b;
    }
    const radM = Math.max(1, Math.round(1 + moire * 3));
    const cbHalus = blurFloat(blurFloat(Cb, w, h, radM), w, h, Math.max(1, Math.round(radM * 0.7)));
    const crHalus = blurFloat(blurFloat(Cr, w, h, radM), w, h, Math.max(1, Math.round(radM * 0.7)));

    for (let p = 0, i = 0; p < n; p++, i += 4) {
      const dCb = Math.abs(Cb[p] - cbHalus[p]);
      const dCr = Math.abs(Cr[p] - crHalus[p]);
      /* Hanya redam jika ada osilasi kroma lokal (ciri khas moiré layar), jaga warna objek polos */
      const bobotM = jepit(((dCb + dCr) - 4) / 22, 0.25, 1) * moire;
      const fCb = Cb[p] + (cbHalus[p] - Cb[p]) * bobotM;
      const fCr = Cr[p] + (crHalus[p] - Cr[p]) * bobotM;
      const yv = Y[p];
      data[i]     = Math.round(jepit(yv + 1.402 * fCr, 0, 255));
      data[i + 1] = Math.round(jepit(yv - 0.344136 * fCb - 0.714136 * fCr, 0, 255));
      data[i + 2] = Math.round(jepit(yv + 1.772 * fCb, 0, 255));
    }
  }
}
