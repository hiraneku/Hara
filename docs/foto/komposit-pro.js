/* Fase 7 Bagian 2 (F7.6 – F7.10) — Mesin Komposit & Desain Kelas Photoshop / Canva Pro (100% Lokal, 0 MB):
   - F7.6: Smart Selection (Magic Wand CIE Lab ΔE, Freeform Lasso Poligon, Expand/Feather/Invert, Cutout ke Layer Baru)
   - F7.7: Layer Styles & Auto Sticker Cutout (Kontur Alpha Outline via Distance Transform, Drop Shadow, Outer Glow)
   - F7.8: AI Realistic Contact & Cast Shadow saat Ganti Latar Subjek AI
   - F7.9: Perspective 4-Sudut (Homografi 3×3) & Mesh Warp Lengkung (Silinder / Busur) untuk Layer
   - F7.10: Adjustment Layers (Lapisan Penyesuaian Non-Destruktif di Tumpukan Layer) */

import { parseHexRgb } from './darkroom-pro.js?v=20261214232309';
import { rgbKeLab } from './film-darkroom.js?v=20261214232309';

const jepit = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));

/* ── Helper Blur 1-Kanal Cepat O(W*H) ── */
function blurKanal(src, w, h, rad) {
  const r = Math.max(0, Math.min(48, Math.round(rad)));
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
   F7.6 · SMART SELECTION (Magic Wand CIE Lab ΔE, Lasso Poligon, & Cutout)
   ═══════════════════════════════════════════════════════════════════════════ */

export function hitungMaskerMagicWandLab(data, w, h, seedXNorm, seedYNorm, toleransi = 28, contiguous = true) {
  const mask = new Uint8Array(w * h);
  if (!data || !w || !h) return mask;
  const sx = Math.round(jepit(seedXNorm, 0, 1) * (w - 1));
  const sy = Math.round(jepit(seedYNorm, 0, 1) * (h - 1));
  const si = (sy * w + sx) * 4;
  const [L0, a0, b0] = rgbKeLab(data[si], data[si + 1], data[si + 2]);
  const tolSq = Math.pow(jepit(toleransi, 2, 120), 2);

  const cocok = idxPix => {
    const i = idxPix * 4;
    const [L, a, b] = rgbKeLab(data[i], data[i + 1], data[i + 2]);
    const dL = (L - L0) * 0.72;
    const da = a - a0;
    const db = b - b0;
    return (dL * dL + da * da + db * db) <= tolSq;
  };

  if (!contiguous) {
    for (let p = 0; p < w * h; p++) {
      if (cocok(p)) mask[p] = 255;
    }
    return mask;
  }

  /* BFS 4-arah non-rekursif (bebas stack overflow untuk foto resolusi besar) */
  const dikunjungi = new Uint8Array(w * h);
  const antrean = new Int32Array(w * h);
  let head = 0, tail = 0;
  const awal = sy * w + sx;
  dikunjungi[awal] = 1;
  mask[awal] = 255;
  antrean[tail++] = awal;

  while (head < tail) {
    const p = antrean[head++];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) {
      const np = p - 1;
      if (!dikunjungi[np]) { dikunjungi[np] = 1; if (cocok(np)) { mask[np] = 255; antrean[tail++] = np; } }
    }
    if (x + 1 < w) {
      const np = p + 1;
      if (!dikunjungi[np]) { dikunjungi[np] = 1; if (cocok(np)) { mask[np] = 255; antrean[tail++] = np; } }
    }
    if (y > 0) {
      const np = p - w;
      if (!dikunjungi[np]) { dikunjungi[np] = 1; if (cocok(np)) { mask[np] = 255; antrean[tail++] = np; } }
    }
    if (y + 1 < h) {
      const np = p + w;
      if (!dikunjungi[np]) { dikunjungi[np] = 1; if (cocok(np)) { mask[np] = 255; antrean[tail++] = np; } }
    }
  }
  return mask;
}

export function hitungMaskerLassoPoligon(titikNorm, w, h) {
  const mask = new Uint8Array(w * h);
  if (!Array.isArray(titikNorm) || titikNorm.length < 3 || !w || !h) return mask;
  const pts = titikNorm.map(p => [
    jepit(Array.isArray(p) ? p[0] : p.x, 0, 1) * (w - 1),
    jepit(Array.isArray(p) ? p[1] : p.y, 0, 1) * (h - 1),
  ]);
  const n = pts.length;
  let minY = h - 1, maxY = 0;
  for (let i = 0; i < n; i++) {
    if (pts[i][1] < minY) minY = pts[i][1];
    if (pts[i][1] > maxY) maxY = pts[i][1];
  }
  const y0 = Math.max(0, Math.floor(minY));
  const y1 = Math.min(h - 1, Math.ceil(maxY));

  for (let y = y0; y <= y1; y++) {
    const sy = y + 0.5;
    const nodes = [];
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const yi = pts[i][1], yj = pts[j][1];
      if ((yi < sy && yj >= sy) || (yj < sy && yi >= sy)) {
        const xi = pts[i][0], xj = pts[j][0];
        nodes.push(xi + ((sy - yi) / (yj - yi)) * (xj - xi));
      }
    }
    nodes.sort((a, b) => a - b);
    const row = y * w;
    for (let k = 0; k + 1 < nodes.length; k += 2) {
      const xStart = Math.max(0, Math.ceil(nodes[k]));
      const xEnd = Math.min(w - 1, Math.floor(nodes[k + 1]));
      for (let x = xStart; x <= xEnd; x++) mask[row + x] = 255;
    }
  }
  return mask;
}

export function perbaikiMaskerSeleksi(mask, w, h, opsi = {}) {
  const out = new Uint8Array(mask);
  const expand = Math.round(jepit(opsi.expand ?? 0, -24, 24));
  const feather = Math.round(jepit(opsi.feather ?? 0, 0, 30));
  const balik = !!opsi.balik;

  if (expand !== 0) {
    const r = Math.abs(expand);
    const dilasi = expand > 0;
    const tmp = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        let best = dilasi ? 0 : 255;
        const x0 = Math.max(0, x - r), x1 = Math.min(w - 1, x + r);
        for (let nx = x0; nx <= x1; nx++) {
          const v = out[row + nx];
          if (dilasi ? v > best : v < best) best = v;
        }
        tmp[row + x] = best;
      }
    }
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) {
        let best = dilasi ? 0 : 255;
        const y0 = Math.max(0, y - r), y1 = Math.min(h - 1, y + r);
        for (let ny = y0; ny <= y1; ny++) {
          const v = tmp[ny * w + x];
          if (dilasi ? v > best : v < best) best = v;
        }
        out[y * w + x] = best;
      }
    }
  }

  if (feather > 0) {
    const f0 = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) f0[i] = out[i];
    const b1 = blurKanal(f0, w, h, feather);
    const b2 = blurKanal(b1, w, h, Math.max(1, Math.round(feather * 0.6)));
    for (let i = 0; i < w * h; i++) out[i] = Math.round(jepit(b2[i], 0, 255));
  }

  if (balik) {
    for (let i = 0; i < w * h; i++) out[i] = 255 - out[i];
  }
  return out;
}

export function potongKeLayerBaru(kanvasSumber, mask, opsi = {}) {
  if (!kanvasSumber || !mask) return null;
  const w = kanvasSumber.width, h = kanvasSumber.height;
  if (!w || !h || mask.length < w * h) return null;

  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (mask[row + x] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;

  const pad = 2;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad);
  maxY = Math.min(h - 1, maxY + pad);
  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;

  const sCtx = kanvasSumber.getContext('2d', { willReadFrequently: true });
  const srcData = sCtx.getImageData(minX, minY, cw, ch).data;

  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext('2d');
  const outImg = ctx.createImageData(cw, ch);
  const od = outImg.data;

  for (let y = 0; y < ch; y++) {
    const sy = minY + y;
    for (let x = 0; x < cw; x++) {
      const sx = minX + x;
      const si = (y * cw + x) * 4;
      const m = mask[sy * w + sx];
      od[si]     = srcData[si];
      od[si + 1] = srcData[si + 1];
      od[si + 2] = srcData[si + 2];
      od[si + 3] = Math.round((srcData[si + 3] * m) / 255);
    }
  }
  ctx.putImageData(outImg, 0, 0);

  const basis = Math.min(w, h);
  return {
    nama: opsi.nama || 'Potongan Seleksi',
    dataUrl: c.toDataURL('image/png'),
    x: (minX + cw / 2) / w,
    y: (minY + ch / 2) / h,
    skala: jepit(cw / Math.max(1, basis), 0.08, 3.0),
    rasio: cw / Math.max(1, ch),
    lebar: cw,
    tinggi: ch,
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
   F7.7 · LAYER STYLES & AUTO STICKER CUTOUT (Outline, Drop Shadow, Outer Glow)
   ═══════════════════════════════════════════════════════════════════════════ */

export const GAYA_STIKER_PRESET = {
  strokeLebar: 12,
  strokeWarna: '#ffffff',
  shadowKuat: 48,
  shadowBlur: 14,
  shadowX: 0,
  shadowY: 8,
  shadowWarna: '#000000',
  glowKuat: 0,
  glowRadius: 16,
  glowWarna: '#38bdf8',
};

export function gayaLayerAwal() {
  return {
    strokeLebar: 0,
    strokeWarna: '#ffffff',
    shadowKuat: 0,
    shadowBlur: 14,
    shadowX: 6,
    shadowY: 10,
    shadowWarna: '#000000',
    glowKuat: 0,
    glowRadius: 16,
    glowWarna: '#38bdf8',
  };
}

export function normalisasiGayaLayer(g) {
  const d = gayaLayerAwal();
  if (!g || typeof g !== 'object') return d;
  const hex = (v, fb) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v) : fb);
  return {
    strokeLebar: Math.round(jepit(g.strokeLebar ?? 0, 0, 40)),
    strokeWarna: hex(g.strokeWarna, d.strokeWarna),
    shadowKuat: Math.round(jepit(g.shadowKuat ?? 0, 0, 100)),
    shadowBlur: Math.round(jepit(g.shadowBlur ?? 14, 0, 60)),
    shadowX: Math.round(jepit(g.shadowX ?? 6, -60, 60)),
    shadowY: Math.round(jepit(g.shadowY ?? 10, -60, 60)),
    shadowWarna: hex(g.shadowWarna, d.shadowWarna),
    glowKuat: Math.round(jepit(g.glowKuat ?? 0, 0, 100)),
    glowRadius: Math.round(jepit(g.glowRadius ?? 16, 2, 50)),
    glowWarna: hex(g.glowWarna, d.glowWarna),
  };
}

export function adaGayaLayerAktif(g) {
  if (!g || typeof g !== 'object') return false;
  return (g.strokeLebar || 0) > 0 || (g.shadowKuat || 0) > 0 || (g.glowKuat || 0) > 0;
}

/* Distance transform Chamfer (3-4) 2-pass O(W*H) untuk outline kontur bulat sempurna */
function petaJarakKeAlpha(alpha, w, h) {
  const INF = 1e6;
  const dist = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) dist[i] = alpha[i] > 120 ? 0 : INF;

  const D1 = 1.0, D2 = 1.4142;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let d = dist[row + x];
      if (d === 0) continue;
      if (x > 0) d = Math.min(d, dist[row + x - 1] + D1);
      if (y > 0) {
        const up = row - w;
        d = Math.min(d, dist[up + x] + D1);
        if (x > 0) d = Math.min(d, dist[up + x - 1] + D2);
        if (x + 1 < w) d = Math.min(d, dist[up + x + 1] + D2);
      }
      dist[row + x] = d;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    const row = y * w;
    for (let x = w - 1; x >= 0; x--) {
      let d = dist[row + x];
      if (d === 0) continue;
      if (x + 1 < w) d = Math.min(d, dist[row + x + 1] + D1);
      if (y + 1 < h) {
        const dn = row + w;
        d = Math.min(d, dist[dn + x] + D1);
        if (x > 0) d = Math.min(d, dist[dn + x - 1] + D2);
        if (x + 1 < w) d = Math.min(d, dist[dn + x + 1] + D2);
      }
      dist[row + x] = d;
    }
  }
  return dist;
}

export function terapkanGayaLayerKeKanvas(sumber, drawW, drawH, gaya) {
  const g = normalisasiGayaLayer(gaya);
  if (!adaGayaLayerAktif(g)) return null;
  const w0 = Math.max(2, Math.round(drawW));
  const h0 = Math.max(2, Math.round(drawH));

  const skalaPx = Math.max(0.35, Math.min(w0, h0) / 360);
  const strokePx = Math.round(g.strokeLebar * skalaPx);
  const glowPx = g.glowKuat > 0 ? Math.round(g.glowRadius * skalaPx) : 0;
  const shBlur = g.shadowKuat > 0 ? Math.round(g.shadowBlur * skalaPx) : 0;
  const shX = g.shadowKuat > 0 ? Math.round(g.shadowX * skalaPx) : 0;
  const shY = g.shadowKuat > 0 ? Math.round(g.shadowY * skalaPx) : 0;

  const pad = Math.min(
    180,
    Math.max(strokePx + 4, glowPx * 2 + 4, shBlur * 2 + Math.max(Math.abs(shX), Math.abs(shY)) + 4)
  );
  const W = w0 + pad * 2;
  const H = h0 + pad * 2;

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  /* Gambar sumber di tengah padding */
  ctx.drawImage(sumber, pad, pad, w0, h0);
  const srcImg = ctx.getImageData(0, 0, W, H);
  const sd = srcImg.data;
  const n = W * H;

  const alphaAsli = new Uint8Array(n);
  for (let p = 0; p < n; p++) alphaAsli[p] = sd[p * 4 + 3];

  /* Siapkan buffer komposit akhir (premultiplied-style alpha over) */
  const out = new Float32Array(n * 4);
  const kompositAtas = (r, gr, b, a) => {
    /* Helper inline dipakai di loop */
    return [r, gr, b, a];
  };
  void kompositAtas;

  const blendPixel = (p, sr, sg, sb, sa) => {
    if (sa <= 0.001) return;
    const i = p * 4;
    const da = out[i + 3];
    const oa = sa + da * (1 - sa);
    if (oa <= 0.0001) return;
    out[i]     = (sr * sa + out[i] * da * (1 - sa)) / oa;
    out[i + 1] = (sg * sa + out[i + 1] * da * (1 - sa)) / oa;
    out[i + 2] = (sb * sa + out[i + 2] * da * (1 - sa)) / oa;
    out[i + 3] = oa;
  };

  /* 1. Drop Shadow (paling bawah) */
  if (g.shadowKuat > 0) {
    const [sr, sg, sb] = parseHexRgb(g.shadowWarna);
    const shMask = new Float32Array(n);
    /* Jika ada stroke, bayangan ikut mencakup bentuk stroke agar stiker tampak nyata */
    let dasarA = alphaAsli;
    if (strokePx > 0) {
      const distTmp = petaJarakKeAlpha(alphaAsli, W, H);
      dasarA = new Uint8Array(n);
      for (let p = 0; p < n; p++) {
        dasarA[p] = distTmp[p] <= strokePx ? 255 : alphaAsli[p];
      }
    }
    for (let y = 0; y < H; y++) {
      const sy = y - shY;
      if (sy < 0 || sy >= H) continue;
      for (let x = 0; x < W; x++) {
        const sx = x - shX;
        if (sx < 0 || sx >= W) continue;
        shMask[y * W + x] = dasarA[sy * W + sx] / 255;
      }
    }
    const shBlurred = shBlur > 0 ? blurKanal(blurKanal(shMask, W, H, shBlur), W, H, Math.max(1, Math.round(shBlur * 0.6))) : shMask;
    const kSh = (g.shadowKuat / 100) * 0.85;
    for (let p = 0; p < n; p++) {
      const a = jepit(shBlurred[p] * kSh, 0, 1);
      if (a > 0.002) blendPixel(p, sr, sg, sb, a);
    }
  }

  /* 2. Outer Glow (di atas bayangan, di bawah stroke) */
  if (g.glowKuat > 0) {
    const [gr, gg, gb] = parseHexRgb(g.glowWarna);
    const fA = new Float32Array(n);
    for (let p = 0; p < n; p++) fA[p] = alphaAsli[p] / 255;
    const gl = blurKanal(blurKanal(fA, W, H, Math.max(1, glowPx)), W, H, Math.max(1, Math.round(glowPx * 0.7)));
    const kGl = (g.glowKuat / 100) * 1.35;
    for (let p = 0; p < n; p++) {
      const a = jepit(gl[p] * kGl, 0, 1);
      if (a > 0.002) blendPixel(p, gr, gg, gb, a);
    }
  }

  /* 3. Contour Outline / Sticker Border (Distance Transform anti-aliased!) */
  if (strokePx > 0) {
    const [or, og, ob] = parseHexRgb(g.strokeWarna);
    const dist = petaJarakKeAlpha(alphaAsli, W, H);
    for (let p = 0; p < n; p++) {
      const d = dist[p];
      if (d <= strokePx + 1.2) {
        const a = d <= strokePx ? 1 : jepit(1 - (d - strokePx) / 1.2, 0, 1);
        blendPixel(p, or, og, ob, a);
      }
    }
  }

  /* 4. Layer asli di paling atas */
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    const a = sd[i + 3] / 255;
    if (a > 0.002) blendPixel(p, sd[i], sd[i + 1], sd[i + 2], a);
  }

  const res = ctx.createImageData(W, H);
  const rd = res.data;
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    rd[i]     = Math.round(jepit(out[i], 0, 255));
    rd[i + 1] = Math.round(jepit(out[i + 1], 0, 255));
    rd[i + 2] = Math.round(jepit(out[i + 2], 0, 255));
    rd[i + 3] = Math.round(jepit(out[i + 3] * 255, 0, 255));
  }
  ctx.putImageData(res, 0, 0);
  return { kanvas: c, lebar: W, tinggi: H, pad };
}

/* ═══════════════════════════════════════════════════════════════════════════
   F7.8 · AI REALISTIC CONTACT & CAST SHADOW (Saat Ganti Latar Subjek AI)
   ═══════════════════════════════════════════════════════════════════════════ */

export function terapkanBayanganKontakDanJatuhData(bgRgba, alphaSubjek, w, h, opsi = {}) {
  const kuat = jepit(opsi.kuat ?? 0, 0, 100) / 100;
  if (kuat <= 0.001 || !bgRgba || !alphaSubjek || !w || !h) return;

  const sudutRad = (jepit(opsi.sudut ?? 25, -80, 80) * Math.PI) / 180;
  const panjang = jepit(opsi.panjang ?? 45, 10, 100) / 100;
  const lembut = Math.max(1, Math.round((jepit(opsi.lembut ?? 14, 2, 40) / 100) * Math.min(w, h) * 0.08));

  /* Temukan profil pijakan kaki terendah subjek (yBase[x]) & bounding box subjek */
  const yBase = new Int32Array(w).fill(-1);
  let subMinY = h, subMaxY = -1;
  for (let x = 0; x < w; x++) {
    for (let y = h - 1; y >= 0; y--) {
      if (alphaSubjek[y * w + x] > 110) {
        yBase[x] = y;
        if (y > subMaxY) subMaxY = y;
        break;
      }
    }
    for (let y = 0; y < h; y++) {
      if (alphaSubjek[y * w + x] > 110) {
        if (y < subMinY) subMinY = y;
        break;
      }
    }
  }
  if (subMaxY <= subMinY) return;
  const subH = Math.max(8, subMaxY - subMinY);
  const tinggiLantai = Math.max(4, Math.round(subH * 0.06));
  const skewX = Math.tan(sudutRad) * 0.85;
  const skalaYCast = 0.18 + panjang * 0.48;

  const petaBay = new Float32Array(w * h);

  /* 1. Cast Shadow: proyeksikan tiap piksel subjek memipih dari garis pijakan subMaxY */
  for (let sy = subMinY; sy <= subMaxY; sy++) {
    const jarakDariKaki = subMaxY - sy; /* 0 di kaki, subH di kepala */
    const t = jarakDariKaki / subH;
    const redamJauh = Math.pow(1 - t * 0.72, 1.2);
    const dy = Math.round(jarakDariKaki * skalaYCast);
    const ty = subMaxY + Math.round(dy * 0.38) - Math.round(subH * 0.02);
    if (ty < 0 || ty >= h) continue;
    const shiftX = Math.round(jarakDariKaki * skewX * (0.35 + panjang * 0.55));
    for (let sx = 0; sx < w; sx++) {
      const a = alphaSubjek[sy * w + sx] / 255;
      if (a < 0.15) continue;
      const tx = sx + shiftX;
      if (tx < 0 || tx >= w) continue;
      const val = a * redamJauh * 0.58;
      const p = ty * w + tx;
      if (val > petaBay[p]) petaBay[p] = val;
    }
  }

  /* 2. Contact Shadow (Ambient Occlusion pekat di titik pijakan kaki subjek) */
  for (let x = 0; x < w; x++) {
    const yb = yBase[x];
    if (yb < 0 || yb < subMaxY - subH * 0.18) continue;
    for (let dy = -Math.round(tinggiLantai * 0.3); dy <= tinggiLantai; dy++) {
      const ty = yb + dy;
      if (ty < 0 || ty >= h) continue;
      const g = Math.exp(-Math.pow(dy / Math.max(1.5, tinggiLantai * 0.55), 2));
      const p = ty * w + x;
      const val = g * 0.82;
      if (val > petaBay[p]) petaBay[p] = val;
    }
  }

  /* 3. Blur penumbra lembut */
  const halus = blurKanal(blurKanal(petaBay, w, h, lembut), w, h, Math.max(1, Math.round(lembut * 0.55)));

  /* 4. Terapkan penggelapan realistis ke buffer latar (hanya memengaruhi latar di luar/bawah subjek) */
  for (let p = 0, i = 0; p < w * h; p++, i += 4) {
    const gelap = jepit(halus[p] * kuat * 0.88, 0, 0.86);
    if (gelap <= 0.002) continue;
    const f = 1 - gelap;
    bgRgba[i]     = Math.round(bgRgba[i] * f);
    bgRgba[i + 1] = Math.round(bgRgba[i + 1] * f);
    bgRgba[i + 2] = Math.round(bgRgba[i + 2] * f);
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   F7.9 · PERSPECTIVE 4-SUDUT (HOMOGRAFI) & MESH WARP LENGKUNG UNTUK LAYER
   ═══════════════════════════════════════════════════════════════════════════ */

export const WARP_SUDUT_AWAL = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

export const WARP_PRESET = [
  { id: 'tanpa',        label: 'Normal',          mode: 'tanpa',      sudut: WARP_SUDUT_AWAL, lengkung: 0,   arah: 'horizontal' },
  { id: 'miring-kiri',  label: 'Miring Kiri',     mode: 'perspektif', sudut: [{ x: 0.04, y: 0.12 }, { x: 0.96, y: 0.02 }, { x: 0.96, y: 0.98 }, { x: 0.04, y: 0.88 }], lengkung: 0, arah: 'horizontal' },
  { id: 'miring-kanan', label: 'Miring Kanan',    mode: 'perspektif', sudut: [{ x: 0.04, y: 0.02 }, { x: 0.96, y: 0.12 }, { x: 0.96, y: 0.88 }, { x: 0.04, y: 0.98 }], lengkung: 0, arah: 'horizontal' },
  { id: 'lantai',       label: 'Tidur / Meja',    mode: 'perspektif', sudut: [{ x: 0.18, y: 0.22 }, { x: 0.82, y: 0.22 }, { x: 0.98, y: 0.96 }, { x: 0.02, y: 0.96 }], lengkung: 0, arah: 'horizontal' },
  { id: 'botol',        label: 'Lengkung Botol',  mode: 'lengkung',   sudut: WARP_SUDUT_AWAL, lengkung: 45,  arah: 'horizontal' },
  { id: 'busur',        label: 'Lengkung Busur',  mode: 'lengkung',   sudut: WARP_SUDUT_AWAL, lengkung: -45, arah: 'horizontal' },
];

export function normalisasiWarpSudut(arr) {
  if (!Array.isArray(arr) || arr.length !== 4) return WARP_SUDUT_AWAL.map(p => ({ ...p }));
  return arr.map((p, i) => ({
    x: jepit(p?.x ?? WARP_SUDUT_AWAL[i].x, -0.35, 1.35),
    y: jepit(p?.y ?? WARP_SUDUT_AWAL[i].y, -0.35, 1.35),
  }));
}

export function adaWarpLayerAktif(l) {
  if (!l || !l.warpMode || l.warpMode === 'tanpa') return false;
  if (l.warpMode === 'lengkung') return Math.abs(l.warpLengkung || 0) >= 2;
  if (l.warpMode === 'perspektif') {
    const s = normalisasiWarpSudut(l.warpSudut);
    return s.some((p, i) => Math.abs(p.x - WARP_SUDUT_AWAL[i].x) > 0.005 || Math.abs(p.y - WARP_SUDUT_AWAL[i].y) > 0.005);
  }
  return false;
}

/* Selesaikan Homografi 3×3 dari 4 pasang titik (dst -> src) via Eliminasi Gauss */
export function hitungHomografiInvers(dstPts) {
  const srcPts = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const A = [];
  const B = [];
  for (let i = 0; i < 4; i++) {
    const [dx, dy] = dstPts[i];
    const [sx, sy] = srcPts[i];
    A.push([dx, dy, 1, 0, 0, 0, -dx * sx, -dy * sx]);
    B.push(sx);
    A.push([0, 0, 0, dx, dy, 1, -dx * sy, -dy * sy]);
    B.push(sy);
  }
  const n = 8;
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    }
    if (Math.abs(A[piv][col]) < 1e-10) return null;
    [A[col], A[piv]] = [A[piv], A[col]];
    [B[col], B[piv]] = [B[piv], B[col]];
    const div = A[col][col];
    for (let c = col; c < n; c++) A[col][c] /= div;
    B[col] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = A[r][col];
      for (let c = col; c < n; c++) A[r][c] -= f * A[col][c];
      B[r] -= f * B[col];
    }
  }
  return [B[0], B[1], B[2], B[3], B[4], B[5], B[6], B[7], 1];
}

function sampleBilinear(sd, w, h, fx, fy, out, oi) {
  if (fx < 0 || fy < 0 || fx > w - 1 || fy > h - 1) return false;
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
  const tx = fx - x0, ty = fy - y0;
  const i00 = (y0 * w + x0) * 4;
  const i10 = (y0 * w + x1) * 4;
  const i01 = (y1 * w + x0) * 4;
  const i11 = (y1 * w + x1) * 4;
  const w00 = (1 - tx) * (1 - ty);
  const w10 = tx * (1 - ty);
  const w01 = (1 - tx) * ty;
  const w11 = tx * ty;
  out[oi]     = Math.round(sd[i00] * w00 + sd[i10] * w10 + sd[i01] * w01 + sd[i11] * w11);
  out[oi + 1] = Math.round(sd[i00 + 1] * w00 + sd[i10 + 1] * w10 + sd[i01 + 1] * w01 + sd[i11 + 1] * w11);
  out[oi + 2] = Math.round(sd[i00 + 2] * w00 + sd[i10 + 2] * w10 + sd[i01 + 2] * w01 + sd[i11 + 2] * w11);
  out[oi + 3] = Math.round(sd[i00 + 3] * w00 + sd[i10 + 3] * w10 + sd[i01 + 3] * w01 + sd[i11 + 3] * w11);
  return true;
}

export function renderLayerTerwarp(sumber, drawW, drawH, lapisan) {
  if (!adaWarpLayerAktif(lapisan)) return null;
  const w = Math.max(4, Math.round(drawW));
  const h = Math.max(4, Math.round(drawH));

  const srcC = document.createElement('canvas');
  srcC.width = w; srcC.height = h;
  const sCtx = srcC.getContext('2d', { willReadFrequently: true });
  if (!sCtx) return null;
  sCtx.drawImage(sumber, 0, 0, w, h);
  const sd = sCtx.getImageData(0, 0, w, h).data;

  const outC = document.createElement('canvas');
  outC.width = w; outC.height = h;
  const oCtx = outC.getContext('2d');
  const outImg = oCtx.createImageData(w, h);
  const od = outImg.data;

  if (lapisan.warpMode === 'perspektif') {
    const sudut = normalisasiWarpSudut(lapisan.warpSudut).map(p => [p.x, p.y]);
    const H = hitungHomografiInvers(sudut);
    if (!H) return null;
    for (let y = 0; y < h; y++) {
      const ny = y / Math.max(1, h - 1);
      for (let x = 0; x < w; x++) {
        const nx = x / Math.max(1, w - 1);
        const den = H[6] * nx + H[7] * ny + H[8];
        if (Math.abs(den) < 1e-6) continue;
        const u = (H[0] * nx + H[1] * ny + H[2]) / den;
        const v = (H[3] * nx + H[4] * ny + H[5]) / den;
        if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
          sampleBilinear(sd, w, h, u * (w - 1), v * (h - 1), od, (y * w + x) * 4);
        }
      }
    }
    oCtx.putImageData(outImg, 0, 0);
    return outC;
  }

  /* Mode Lengkung (Silinder / Busur) */
  const k = jepit(lapisan.warpLengkung || 0, -100, 100) / 100;
  const vert = lapisan.warpArah === 'vertikal';
  const amp = k * 0.28;
  for (let y = 0; y < h; y++) {
    const ny = y / Math.max(1, h - 1);
    for (let x = 0; x < w; x++) {
      const nx = x / Math.max(1, w - 1);
      let u = nx, v = ny;
      let teduh = 1;
      if (!vert) {
        const arc = Math.sin(nx * Math.PI);
        v = (ny - amp * (arc - 0.5)) / Math.max(0.4, 1 - Math.abs(amp) * 0.55);
        /* Pencahayaan silinder halus di tepi kiri/kanan botol */
        teduh = 1 - Math.abs(k) * 0.16 * Math.pow(nx * 2 - 1, 2);
      } else {
        const arc = Math.sin(ny * Math.PI);
        u = (nx - amp * (arc - 0.5)) / Math.max(0.4, 1 - Math.abs(amp) * 0.55);
        teduh = 1 - Math.abs(k) * 0.16 * Math.pow(ny * 2 - 1, 2);
      }
      if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
        const oi = (y * w + x) * 4;
        if (sampleBilinear(sd, w, h, u * (w - 1), v * (h - 1), od, oi) && teduh < 0.999) {
          od[oi]     = Math.round(od[oi] * teduh);
          od[oi + 1] = Math.round(od[oi + 1] * teduh);
          od[oi + 2] = Math.round(od[oi + 2] * teduh);
        }
      }
    }
  }
  oCtx.putImageData(outImg, 0, 0);
  return outC;
}

/* ═══════════════════════════════════════════════════════════════════════════
   F7.10 · ADJUSTMENT LAYERS (Lapisan Penyesuaian Non-Destruktif di Tumpukan)
   ═══════════════════════════════════════════════════════════════════════════ */

export const ADJUSTMENT_JENIS = [
  { id: 'warna',       label: 'Cahaya & Warna' },
  { id: 'bw',          label: 'Hitam-Putih' },
  { id: 'duotone',     label: 'Duotone' },
  { id: 'kurva-s',     label: 'Kontras S-Curve' },
  { id: 'hangat-film', label: 'Hangat Film' },
  { id: 'teal-orange', label: 'Teal & Orange' },
  { id: 'invert',      label: 'Negatif Film' },
];

export function adjLayerAwal(jenis = 'warna') {
  return {
    jenis: ADJUSTMENT_JENIS.some(j => j.id === jenis) ? jenis : 'warna',
    exposure: 0,      /* -100..100 */
    contrast: 0,      /* -100..100 */
    saturation: 0,    /* -100..100 */
    temperature: 0,   /* -100..100 */
    warnaA: '#1e1b4b', /* Duotone bayangan */
    warnaB: '#fb7185', /* Duotone sorotan */
  };
}

export function normalisasiAdjLayer(a) {
  const d = adjLayerAwal();
  if (!a || typeof a !== 'object') return d;
  const hex = (v, fb) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v) : fb);
  return {
    jenis: ADJUSTMENT_JENIS.some(j => j.id === a.jenis) ? a.jenis : 'warna',
    exposure: Math.round(jepit(a.exposure ?? 0, -100, 100)),
    contrast: Math.round(jepit(a.contrast ?? 0, -100, 100)),
    saturation: Math.round(jepit(a.saturation ?? 0, -100, 100)),
    temperature: Math.round(jepit(a.temperature ?? 0, -100, 100)),
    warnaA: hex(a.warnaA, d.warnaA),
    warnaB: hex(a.warnaB, d.warnaB),
  };
}

function bobotMaskerLapisanKanvas(l, nx, ny) {
  const mJenis = l.maskerJenis || 'tanpa';
  if (mJenis === 'tanpa') return 1;
  const halus = jepit((l.maskerHalus ?? 55) / 100, 0.04, 1);
  let m = 1;
  if (mJenis === 'linear' || mJenis === 'gradien-atas') {
    const t = jepit((ny - (0.5 - halus * 0.5)) / Math.max(0.05, halus), 0, 1);
    m = 1 - t;
  } else if (mJenis === 'gradien-bawah') {
    const t = jepit((ny - (0.5 - halus * 0.5)) / Math.max(0.05, halus), 0, 1);
    m = t;
  } else if (mJenis === 'gradien-kiri') {
    const t = jepit((nx - (0.5 - halus * 0.5)) / Math.max(0.05, halus), 0, 1);
    m = 1 - t;
  } else if (mJenis === 'gradien-kanan') {
    const t = jepit((nx - (0.5 - halus * 0.5)) / Math.max(0.05, halus), 0, 1);
    m = t;
  } else if (mJenis === 'radial') {
    const dist = Math.hypot(nx - 0.5, ny - 0.5) * 2;
    const tepi = 1 - halus * 0.7;
    m = 1 - jepit((dist - tepi) / Math.max(0.08, 1 - tepi), 0, 1);
  }
  return l.maskerBalik ? (1 - m) : m;
}

export function terapkanAdjustmentLayerData(data, w, h, layer) {
  if (!data || !layer || layer.tipe !== 'penyesuaian' || !layer.tampil) return;
  const op = jepit((layer.opasitas ?? 100) / 100, 0, 1);
  if (op <= 0.001) return;

  const adj = normalisasiAdjLayer(layer.adj);
  const expGain = Math.pow(2, (adj.exposure / 100) * 1.4);
  const cMul = 1 + (adj.contrast / 100) * 0.85;
  const sMul = 1 + (adj.saturation / 100);
  const temp = (adj.temperature / 100) * 32;
  const [rA, gA, bA] = parseHexRgb(adj.warnaA);
  const [rB, gB, bB] = parseHexRgb(adj.warnaB);
  const adaMask = layer.maskerJenis && layer.maskerJenis !== 'tanpa';

  for (let y = 0; y < h; y++) {
    const ny = y / Math.max(1, h - 1);
    for (let x = 0; x < w; x++) {
      const wMask = adaMask ? bobotMaskerLapisanKanvas(layer, x / Math.max(1, w - 1), ny) : 1;
      const a = op * wMask;
      if (a <= 0.001) continue;
      const i = (y * w + x) * 4;
      const r0 = data[i], g0 = data[i + 1], b0 = data[i + 2];
      let r = r0, g = g0, b = b0;

      if (adj.jenis === 'warna') {
        r = ((r * expGain - 128) * cMul + 128) + temp;
        g = ((g * expGain - 128) * cMul + 128);
        b = ((b * expGain - 128) * cMul + 128) - temp;
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = luma + (r - luma) * sMul;
        g = luma + (g - luma) * sMul;
        b = luma + (b - luma) * sMul;
      } else if (adj.jenis === 'bw') {
        let luma = 0.299 * r + 0.587 * g + 0.114 * b;
        luma = (luma * expGain - 128) * (1.12 + (adj.contrast / 100) * 0.7) + 128;
        r = luma + temp * 0.5; g = luma; b = luma - temp * 0.5;
      } else if (adj.jenis === 'duotone') {
        const t = jepit((0.299 * r + 0.587 * g + 0.114 * b) / 255, 0, 1);
        r = rA + (rB - rA) * t;
        g = gA + (gB - gA) * t;
        b = bA + (bB - bA) * t;
      } else if (adj.jenis === 'kurva-s') {
        const sCurve = v => {
          const u = jepit(v / 255, 0, 1);
          const sc = u * u * (3 - 2 * u);
          return (u * 0.35 + sc * 0.65) * 255;
        };
        r = sCurve(r * expGain);
        g = sCurve(g * expGain);
        b = sCurve(b * expGain);
      } else if (adj.jenis === 'hangat-film') {
        r = r * 1.07 + 12;
        g = g * 1.02 + 5;
        b = b * 0.90 - 4;
      } else if (adj.jenis === 'teal-orange') {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const sh = Math.max(0, 1 - lum * 1.6);
        const hi = Math.max(0, lum * 1.6 - 0.6);
        r = r - sh * 24 + hi * 28;
        g = g + sh * 8 + hi * 6;
        b = b + sh * 26 - hi * 22;
      } else if (adj.jenis === 'invert') {
        r = 255 - r;
        g = 255 - g;
        b = 255 - b;
      }

      data[i]     = Math.round(jepit(r0 + (jepit(r, 0, 255) - r0) * a, 0, 255));
      data[i + 1] = Math.round(jepit(g0 + (jepit(g, 0, 255) - g0) * a, 0, 255));
      data[i + 2] = Math.round(jepit(b0 + (jepit(b, 0, 255) - b0) * a, 0, 255));
    }
  }
}
