/* Alat Cerdas Offline Studio Foto (Fase 5C — F5.8 & F5.10):
   - Pemindai Dokumen Anti-Bayangan (estimasi iluminasi lokal -> kertas putih bersih / H&P / papan tulis)
   - Match Color (Reinhard Color Transfer di ruang warna perseptual CIE Lab)
   - Chroma Key / Hapus & Ganti Latar Seragam (+ deteksi otomatis warna sudut foto)
   - Pembuat Pas Foto / ID Photo Maker (2x3, 3x4, 4x6, 5x5 + Lembar Cetak 4R 300 DPI)
   - Pemecah Carousel Instagram Seamless (2–4 slide rasio 1:1 / 4:5) */

import { esc } from '../core/dom.js?v=20261212095459';
import { t as tr } from '../core/i18n.js?v=20261212095459';
import { toast } from '../core/toast.js?v=20261212095459';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261212095459';
import { jepit } from './logika.js?v=20261212095459';
import { ikon } from './ikon.js?v=20261212095459';

/* ── 1. Konversi RGB <-> CIE Lab untuk Reinhard Color Transfer (Match Color) ── */
function srgbKeLin(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function linKeSrgb(c) {
  const v = jepit(c, 0, 1);
  return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}
function fLab(t) {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}
function invFLab(t) {
  const t3 = t * t * t;
  return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787;
}

export function rgbKeLab(r255, g255, b255) {
  const r = srgbKeLin(r255 / 255);
  const g = srgbKeLin(g255 / 255);
  const b = srgbKeLin(b255 / 255);
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const y = (0.2126729 * r + 0.7151522 * g + 0.0721750 * b);
  const z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883;
  const fx = fLab(x), fy = fLab(y), fz = fLab(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function labKeRgb(L, a, b) {
  const fy = (L + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const x = 0.95047 * invFLab(fx);
  const y = invFLab(fy);
  const z = 1.08883 * invFLab(fz);
  const r =  3.2404542 * x - 1.5371385 * y - 0.4985314 * z;
  const g = -0.9692660 * x + 1.8760108 * y + 0.0415560 * z;
  const bl = 0.0556434 * x - 0.2040259 * y + 1.0572252 * z;
  return [
    Math.round(jepit(linKeSrgb(r) * 255, 0, 255)),
    Math.round(jepit(linKeSrgb(g) * 255, 0, 255)),
    Math.round(jepit(linKeSrgb(bl) * 255, 0, 255)),
  ];
}

export function hitungStatistikLab(rgba) {
  if (!rgba || rgba.length < 4) return null;
  const totalPx = Math.floor(rgba.length / 4);
  const step = Math.max(1, Math.floor(totalPx / 4500));
  let sL = 0, sA = 0, sB = 0, n = 0;
  const bufL = [], bufA = [], bufB = [];

  for (let i = 0; i < totalPx; i += step) {
    const idx = i * 4;
    if (rgba[idx + 3] < 20) continue;
    const [L, a, b] = rgbKeLab(rgba[idx], rgba[idx + 1], rgba[idx + 2]);
    sL += L; sA += a; sB += b;
    bufL.push(L); bufA.push(a); bufB.push(b);
    n++;
  }
  if (!n) return null;
  const mL = sL / n, mA = sA / n, mB = sB / n;
  let vL = 0, vA = 0, vB = 0;
  for (let i = 0; i < n; i++) {
    vL += (bufL[i] - mL) ** 2;
    vA += (bufA[i] - mA) ** 2;
    vB += (bufB[i] - mB) ** 2;
  }
  return {
    mL: Math.round(mL * 100) / 100,
    mA: Math.round(mA * 100) / 100,
    mB: Math.round(mB * 100) / 100,
    sL: Math.round(Math.max(4, Math.sqrt(vL / n)) * 100) / 100,
    sA: Math.round(Math.max(2, Math.sqrt(vA / n)) * 100) / 100,
    sB: Math.round(Math.max(2, Math.sqrt(vB / n)) * 100) / 100,
  };
}

export function terapkanMatchColorData(rgba, statRef, kuat01 = 0.85) {
  if (!rgba || !statRef || kuat01 <= 0.005) return;
  const statSrc = hitungStatistikLab(rgba);
  if (!statSrc) return;
  const k = jepit(kuat01, 0, 1);
  const rL = jepit(statRef.sL / Math.max(4, statSrc.sL), 0.35, 2.4);
  const rA = jepit(statRef.sA / Math.max(2, statSrc.sA), 0.35, 2.6);
  const rB = jepit(statRef.sB / Math.max(2, statSrc.sB), 0.35, 2.6);

  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 10) continue;
    const [L, a, b] = rgbKeLab(rgba[i], rgba[i + 1], rgba[i + 2]);
    const nL = jepit((L - statSrc.mL) * rL + statRef.mL, 0, 100);
    const nA = jepit((a - statSrc.mA) * rA + statRef.mA, -120, 120);
    const nB = jepit((b - statSrc.mB) * rB + statRef.mB, -120, 120);
    const [rr, gg, bb] = labKeRgb(nL, nA, nB);
    rgba[i]     = Math.round(rgba[i] * (1 - k) + rr * k);
    rgba[i + 1] = Math.round(rgba[i + 1] * (1 - k) + gg * k);
    rgba[i + 2] = Math.round(rgba[i + 2] * (1 - k) + bb * k);
  }
}

/* ── 2. Chroma Key / Hapus & Ganti Latar Seragam (+ Deteksi Otomatis Warna Sudut) ── */
function hexKeRgbTriplet(hex) {
  const h = String(hex || '#ffffff').replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

export function deteksiWarnaTepiHex(rgba, w, h) {
  if (!rgba || w < 2 || h < 2) return '#ffffff';
  const titik = [
    [1, 1], [w - 2, 1], [Math.floor(w * 0.5), 1],
    [1, Math.floor(h * 0.25)], [w - 2, Math.floor(h * 0.25)],
  ];
  let sr = 0, sg = 0, sb = 0, n = 0;
  for (const [x, y] of titik) {
    const i = (jepit(y, 0, h - 1) * w + jepit(x, 0, w - 1)) * 4;
    sr += rgba[i]; sg += rgba[i + 1]; sb += rgba[i + 2]; n++;
  }
  const toHex = v => Math.round(jepit(v / Math.max(1, n), 0, 255)).toString(16).padStart(2, '0');
  return `#${toHex(sr)}${toHex(sg)}${toHex(sb)}`;
}

export function terapkanChromaKeyData(rgba, targetHex, toleransi = 36, gantiHex = 'transparan') {
  if (!rgba || rgba.length < 4) return;
  const [trR, trG, trB] = hexKeRgbTriplet(targetHex);
  const batas = jepit(toleransi, 5, 95) * 2.4;
  const lembut = Math.max(10, batas * 0.35);
  const adalahTransparan = !gantiHex || gantiHex === 'transparan';
  const [gR, gG, gB] = adalahTransparan ? [0, 0, 0] : hexKeRgbTriplet(gantiHex);

  for (let i = 0; i < rgba.length; i += 4) {
    const dr = rgba[i] - trR;
    const dg = rgba[i + 1] - trG;
    const db = rgba[i + 2] - trB;
    const dist = Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11) * 1.73;

    if (dist <= batas) {
      if (adalahTransparan) {
        rgba[i + 3] = 0;
      } else {
        rgba[i] = gR; rgba[i + 1] = gG; rgba[i + 2] = gB;
      }
    } else if (dist < batas + lembut) {
      const t = 1 - (dist - batas) / lembut;
      const w = t * t * (3 - 2 * t);
      if (adalahTransparan) {
        rgba[i + 3] = Math.round(rgba[i + 3] * (1 - w));
      } else {
        rgba[i]     = Math.round(rgba[i] * (1 - w) + gR * w);
        rgba[i + 1] = Math.round(rgba[i + 1] * (1 - w) + gG * w);
        rgba[i + 2] = Math.round(rgba[i + 2] * (1 - w) + gB * w);
      }
    }
  }
}

/* ── 3. Mode Pindai Dokumen Anti-Bayangan (Illumination Normalization) ── */
export function terapkanScanDokumenData(rgba, w, h, mode = 'bersih', blurFn) {
  if (!rgba || !mode || mode === 'tanpa' || w < 4 || h < 4) return;
  /* Estimasi bidang pencahayaan / bayangan kertas melalui blur radius lebar */
  const rad = Math.max(4, Math.min(22, Math.round(Math.min(w, h) * 0.045)));
  const latar = typeof blurFn === 'function' ? blurFn(rgba, w, h, rad) : rgba;

  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    const br = Math.max(24, latar[i]);
    const bg = Math.max(24, latar[i + 1]);
    const bb = Math.max(24, latar[i + 2]);

    /* Pembagian iluminasi memutihkan area kertas meski terkena bayangan miring */
    let nr = (r / br) * 246;
    let ng = (g / bg) * 246;
    let nb = (b / bb) * 246;

    if (mode === 'hitam-putih') {
      const luma = 0.299 * nr + 0.587 * ng + 0.114 * nb;
      /* S-curve tajam agar tinta hitam pekat & kertas putih murni */
      const v = luma > 218 ? 255 : (luma < 145 ? Math.round(luma * 0.45) : Math.round(((luma - 145) / 73) * 255));
      rgba[i] = rgba[i + 1] = rgba[i + 2] = jepit(v, 0, 255);
    } else if (mode === 'papan-tulis') {
      /* Pertahankan warna spidol (merah/biru/hijau) namun bersihkan papan menjadi putih terang */
      const luma = 0.299 * nr + 0.587 * ng + 0.114 * nb;
      const sat = Math.max(nr, ng, nb) - Math.min(nr, ng, nb);
      if (luma > 216 && sat < 26) {
        rgba[i] = rgba[i + 1] = rgba[i + 2] = 255;
      } else {
        rgba[i]     = Math.round(jepit((nr - 128) * 1.38 + 128, 0, 255));
        rgba[i + 1] = Math.round(jepit((ng - 128) * 1.38 + 128, 0, 255));
        rgba[i + 2] = Math.round(jepit((nb - 128) * 1.38 + 128, 0, 255));
      }
    } else {
      /* Kertas Bersih berwarna (kontras teks dipertegas, latar putih bersih) */
      const luma = 0.299 * nr + 0.587 * ng + 0.114 * nb;
      const angkat = luma > 224 ? 1 : 0;
      rgba[i]     = angkat ? 255 : Math.round(jepit((nr - 128) * 1.24 + 132, 0, 255));
      rgba[i + 1] = angkat ? 255 : Math.round(jepit((ng - 128) * 1.24 + 132, 0, 255));
      rgba[i + 2] = angkat ? 255 : Math.round(jepit((nb - 128) * 1.24 + 132, 0, 255));
    }
  }
}

/* ── 4. Pembuat Pas Foto / ID Photo Maker (3x4, 4x6, 2x3, 5x5 + Lembar Cetak 4R) ── */
export const UKURAN_PAS_FOTO = Object.freeze([
  { id: '3x4', label: '3×4 cm', w: 354, h: 472, kolom: 3, baris: 3 },
  { id: '4x6', label: '4×6 cm', w: 472, h: 709, kolom: 2, baris: 2 },
  { id: '2x3', label: '2×3 cm', w: 236, h: 354, kolom: 4, baris: 4 },
  { id: '5x5', label: '5×5 cm', w: 591, h: 591, kolom: 2, baris: 3 },
]);

export const LATAR_PAS_FOTO = Object.freeze([
  { id: 'asli',   label: 'Asli',  hex: '' },
  { id: 'merah',  label: 'Merah', hex: '#dc2626' },
  { id: 'biru',   label: 'Biru',  hex: '#1d4ed8' },
  { id: 'putih',  label: 'Putih', hex: '#ffffff' },
]);

export function renderPasFotoKeKanvas(sumber, kanvas, opsi = {}) {
  const uk = UKURAN_PAS_FOTO.find(u => u.id === opsi.ukuranId) || UKURAN_PAS_FOTO[0];
  const skalaOut = opsi.skalaOut || 1;
  const w = Math.max(16, Math.round(uk.w * skalaOut));
  const h = Math.max(16, Math.round(uk.h * skalaOut));
  kanvas.width = w;
  kanvas.height = h;
  const ctx = kanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { w, h };

  ctx.fillStyle = opsi.gantiLatar || '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const sw = sumber.naturalWidth || sumber.width || 1;
  const sh = sumber.naturalHeight || sumber.height || 1;
  const zoom = jepit(opsi.zoom ?? 1, 1, 2.5);
  const geserY = jepit(opsi.geserY ?? 0, -0.4, 0.4);
  const baseScale = Math.max(w / sw, h / sh) * zoom;
  const dw = sw * baseScale;
  const dh = sh * baseScale;
  const dx = (w - dw) / 2;
  const dy = (h - dh) / 2 + geserY * h;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sumber, dx, dy, dw, dh);

  /* Ganti warna latar belakang otomatis jika dipilih (Merah / Biru / Putih) */
  if (opsi.gantiLatar) {
    try {
      const img = ctx.getImageData(0, 0, w, h);
      const warnaTepi = opsi.warnaTepi || deteksiWarnaTepiHex(img.data, w, h);
      terapkanChromaKeyData(img.data, warnaTepi, opsi.toleransi ?? 34, opsi.gantiLatar);
      ctx.putImageData(img, 0, 0);
    } catch {}
  }
  return { w, h };
}

export function renderLembarCetak4R(kanvasFotoTunggal, ukuranId = '3x4', outCanvas) {
  const uk = UKURAN_PAS_FOTO.find(u => u.id === ukuranId) || UKURAN_PAS_FOTO[0];
  const W = 1200, H = 1800; /* 4R (10×15 cm) @ 300 DPI */
  const c = outCanvas || document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const gap = 24;
  const totalW = uk.kolom * uk.w + (uk.kolom - 1) * gap;
  const totalH = uk.baris * uk.h + (uk.baris - 1) * gap;
  const startX = Math.round((W - totalW) / 2);
  const startY = Math.round((H - totalH) / 2);

  for (let r = 0; r < uk.baris; r++) {
    for (let k = 0; k < uk.kolom; k++) {
      const x = startX + k * (uk.w + gap);
      const y = startY + r * (uk.h + gap);
      ctx.drawImage(kanvasFotoTunggal, x, y, uk.w, uk.h);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, uk.w, uk.h);
    }
  }
  return c;
}

export function bukaDialogPasFoto({ sumber, nama = 'pas-foto' }) {
  document.getElementById('ft-modal')?.remove();
  let ukuranId = '3x4';
  let latarId = 'asli';
  let toleransi = 34;
  let zoom = 1;
  let geserY = 0;

  const modal = document.createElement('div');
  modal.id = 'ft-modal';
  modal.className = 'ft-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', tr('Pembuat Pas Foto'));

  const gambarPrev = () => {
    const c = modal.querySelector('#ft-pas-prev');
    if (!c) return;
    const lat = LATAR_PAS_FOTO.find(x => x.id === latarId);
    renderPasFotoKeKanvas(sumber, c, {
      ukuranId,
      skalaOut: 0.45,
      gantiLatar: lat?.hex || '',
      toleransi,
      zoom,
      geserY,
    });
  };

  const renderIsi = () => {
    const uk = UKURAN_PAS_FOTO.find(u => u.id === ukuranId) || UKURAN_PAS_FOTO[0];
    modal.innerHTML = `<div class="ft-modal-kartu ft-modal-kolase">
      <div class="ft-modal-kepala">
        <h3>${ikon('kamera')} ${tr('Pembuat Pas Foto')}</h3>
        <button type="button" class="ft-btn-ikon" data-ft-pas="tutup" aria-label="${tr('Tutup')}">${ikon('tutup')}</button>
      </div>
      <div class="ft-modal-badan">
        <div class="ft-kolase-prev-wrap"><canvas id="ft-pas-prev" class="ft-kolase-prev"></canvas></div>
        <div class="ft-strip-chip">
          ${UKURAN_PAS_FOTO.map(u => `<button type="button" class="ft-pill${u.id === ukuranId ? ' on' : ''}" data-ft-pas-uk="${u.id}">${u.label}</button>`).join('')}
        </div>
        <div class="ft-strip-chip">
          <span class="ft-kurva-tip">${tr('Latar')}:</span>
          ${LATAR_PAS_FOTO.map(l => `<button type="button" class="ft-chip${l.id === latarId ? ' on' : ''}" data-ft-pas-latar="${l.id}">${tr(l.label)}</button>`).join('')}
        </div>
        <div class="ft-grid-slider-3">
          <label class="ft-mini-sl"><span>${tr('Perbesar')} <b data-ft-pas-vz>${Math.round(zoom * 100)}%</b></span>
            <input class="ft-slider" type="range" data-ft-pas-sl="zoom" min="1" max="2.2" step="0.05" value="${zoom}"></label>
          <label class="ft-mini-sl"><span>${tr('Posisi')} <b data-ft-pas-vy>${Math.round(geserY * 100)}%</b></span>
            <input class="ft-slider" type="range" data-ft-pas-sl="geserY" min="-0.3" max="0.3" step="0.02" value="${geserY}"></label>
          <label class="ft-mini-sl"><span>${tr('Toleransi')} <b data-ft-pas-vt>${toleransi}</b></span>
            <input class="ft-slider" type="range" data-ft-pas-sl="toleransi" min="10" max="75" step="1" value="${toleransi}"></label>
        </div>
        <small class="ft-kurva-tip">${tr('Lembar 4R berisi')} ${uk.kolom * uk.baris} ${tr('foto siap cetak 300 DPI.')}</small>
      </div>
      <div class="ft-modal-kaki">
        <button type="button" class="ft-btn-sekunder" data-ft-pas="unduh-satu">${ikon('ekspor')} ${tr('Unduh 1 Foto')}</button>
        <button type="button" class="ft-btn-utama" data-ft-pas="unduh-4r">${ikon('kolase')} ${tr('Unduh Lembar 4R')}</button>
      </div>
    </div>`;
    gambarPrev();
  };

  renderIsi();
  document.body.appendChild(modal);

  const eksporCanvas = (cv, namaBerkas) => new Promise(res => {
    const done = async blob => {
      if (blob) await simpanBerkasPerangkat(namaBerkas, blob, 'image/jpeg');
      res();
    };
    if (typeof cv.toBlob === 'function') cv.toBlob(done, 'image/jpeg', 0.95);
    else done(null);
  });

  modal.addEventListener('click', async e => {
    if (e.target === modal || e.target.closest('[data-ft-pas="tutup"]')) { modal.remove(); return; }
    const bUk = e.target.closest('[data-ft-pas-uk]');
    if (bUk) { ukuranId = bUk.dataset.ftPasUk; renderIsi(); return; }
    const bLat = e.target.closest('[data-ft-pas-latar]');
    if (bLat) { latarId = bLat.dataset.ftPasLatar; renderIsi(); return; }

    const aksi = e.target.closest('[data-ft-pas]')?.dataset.ftPas;
    if (aksi === 'unduh-satu' || aksi === 'unduh-4r') {
      const lat = LATAR_PAS_FOTO.find(x => x.id === latarId);
      const tunggal = document.createElement('canvas');
      renderPasFotoKeKanvas(sumber, tunggal, {
        ukuranId, skalaOut: 1, gantiLatar: lat?.hex || '', toleransi, zoom, geserY,
      });
      const dasar = (nama || 'pas-foto').replace(/\.[^.]+$/, '');
      if (aksi === 'unduh-satu') {
        await eksporCanvas(tunggal, `${dasar}-${ukuranId}.jpg`);
        toast(tr('Pas foto diunduh'));
      } else {
        const lembar = renderLembarCetak4R(tunggal, ukuranId);
        await eksporCanvas(lembar, `${dasar}-${ukuranId}-4R.jpg`);
        toast(tr('Lembar cetak 4R diunduh'));
      }
      modal.remove();
    }
  });

  modal.addEventListener('input', e => {
    const sl = e.target.closest('[data-ft-pas-sl]');
    if (!sl) return;
    const k = sl.dataset.ftPasSl;
    const v = Number(sl.value);
    if (k === 'zoom') { zoom = v; const b = modal.querySelector('[data-ft-pas-vz]'); if (b) b.textContent = `${Math.round(v * 100)}%`; }
    else if (k === 'geserY') { geserY = v; const b = modal.querySelector('[data-ft-pas-vy]'); if (b) b.textContent = `${Math.round(v * 100)}%`; }
    else if (k === 'toleransi') { toleransi = v; const b = modal.querySelector('[data-ft-pas-vt]'); if (b) b.textContent = String(v); }
    gambarPrev();
  });
}

/* ── 5. Pemecah Carousel Instagram Seamless (2–4 Slide) ── */
export function pecahKanvasCarousel(sumber, jumlahSlide = 3, rasioSlide = '1:1', sisi = 1080) {
  const n = jepit(Math.round(jumlahSlide), 2, 4);
  const slideW = Math.max(120, Math.round(sisi));
  const slideH = rasioSlide === '4:5' ? Math.round(slideW * 1.25) : slideW;
  const totalW = slideW * n;
  const sw = sumber.naturalWidth || sumber.width || 1;
  const sh = sumber.naturalHeight || sumber.height || 1;

  /* Cover-fit sumber ke kanvas gabungan totalW × slideH lalu potong tepat per slide */
  const gabung = document.createElement('canvas');
  gabung.width = totalW; gabung.height = slideH;
  const gctx = gabung.getContext('2d');
  if (gctx) {
    const sc = Math.max(totalW / sw, slideH / sh);
    const dw = sw * sc, dh = sh * sc;
    gctx.imageSmoothingEnabled = true;
    gctx.imageSmoothingQuality = 'high';
    gctx.drawImage(sumber, (totalW - dw) / 2, (slideH - dh) / 2, dw, dh);
  }

  const hasil = [];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('canvas');
    c.width = slideW; c.height = slideH;
    const ctx = c.getContext('2d');
    if (ctx) ctx.drawImage(gabung, i * slideW, 0, slideW, slideH, 0, 0, slideW, slideH);
    hasil.push(c);
  }
  return hasil;
}

export function bukaDialogCarousel({ sumber, nama = 'carousel' }) {
  document.getElementById('ft-modal')?.remove();
  let jumlah = 3;
  let rasio = '1:1';

  const modal = document.createElement('div');
  modal.id = 'ft-modal';
  modal.className = 'ft-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', tr('Pemecah Carousel'));

  const gambarPrev = () => {
    const wrap = modal.querySelector('#ft-car-prev');
    if (!wrap) return;
    wrap.innerHTML = '';
    const slides = pecahKanvasCarousel(sumber, jumlah, rasio, 160);
    slides.forEach((c, idx) => {
      const box = document.createElement('div');
      box.className = 'ft-car-slide';
      c.style.width = '100%';
      c.style.height = 'auto';
      c.style.display = 'block';
      box.appendChild(c);
      const lbl = document.createElement('span');
      lbl.textContent = `${idx + 1}/${jumlah}`;
      box.appendChild(lbl);
      wrap.appendChild(box);
    });
  };

  const renderIsi = () => {
    modal.innerHTML = `<div class="ft-modal-kartu ft-modal-kolase">
      <div class="ft-modal-kepala">
        <h3>${ikon('kolase')} ${tr('Pemecah Carousel')}</h3>
        <button type="button" class="ft-btn-ikon" data-ft-car="tutup" aria-label="${tr('Tutup')}">${ikon('tutup')}</button>
      </div>
      <div class="ft-modal-badan">
        <div id="ft-car-prev" class="ft-car-grid"></div>
        <div class="ft-strip-chip">
          ${[2, 3, 4].map(n => `<button type="button" class="ft-pill${jumlah === n ? ' on' : ''}" data-ft-car-n="${n}">${n} ${tr('Slide')}</button>`).join('')}
          <span class="ft-pemisah"></span>
          <button type="button" class="ft-chip${rasio === '1:1' ? ' on' : ''}" data-ft-car-r="1:1">1:1</button>
          <button type="button" class="ft-chip${rasio === '4:5' ? ' on' : ''}" data-ft-car-r="4:5">4:5</button>
        </div>
        <small class="ft-kurva-tip">${tr('Pecah foto lebar menjadi beberapa slide Instagram mulus tanpa terpotong.')}</small>
      </div>
      <div class="ft-modal-kaki">
        <button type="button" class="ft-btn-utama" data-ft-car="unduh">${ikon('ekspor')} ${tr('Unduh Semua Slide')}</button>
      </div>
    </div>`;
    gambarPrev();
  };

  renderIsi();
  document.body.appendChild(modal);

  modal.addEventListener('click', async e => {
    if (e.target === modal || e.target.closest('[data-ft-car="tutup"]')) { modal.remove(); return; }
    const bn = e.target.closest('[data-ft-car-n]');
    if (bn) { jumlah = Number(bn.dataset.ftCarN); renderIsi(); return; }
    const br = e.target.closest('[data-ft-car-r]');
    if (br) { rasio = br.dataset.ftCarR; renderIsi(); return; }
    if (e.target.closest('[data-ft-car="unduh"]')) {
      const slides = pecahKanvasCarousel(sumber, jumlah, rasio, 1080);
      const dasar = (nama || 'carousel').replace(/\.[^.]+$/, '');
      for (let i = 0; i < slides.length; i++) {
        await new Promise(res => {
          if (typeof slides[i].toBlob === 'function') {
            slides[i].toBlob(async b => {
              if (b) await simpanBerkasPerangkat(`${dasar}-slide-${i + 1}.jpg`, b, 'image/jpeg');
              res();
            }, 'image/jpeg', 0.94);
          } else res();
        });
      }
      toast(`${slides.length} ${tr('slide carousel diunduh')}`);
      modal.remove();
    }
  });
}

/* ══════════════════════════════════════════════════════════════
   6. PERSPEKTIF KEYSTONE 4-SUDUT (PROJECTIVE HOMOGRAPHY 3×3)
   ══════════════════════════════════════════════════════════════ */

/* Memecahkan matriks homografi 3×3 yang memetakan 4 titik `dari` → `ke`
   (urutan: [tl, tr, br, bl], masing-masing [x, y]) dengan eliminasi Gauss-Jordan + partial pivot. */
export function hitungHomografi(dari, ke) {
  const A = [];
  const B = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = dari[i];
    const [u, v] = ke[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    B.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    B.push(v);
  }
  const n = 8;
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    }
    if (Math.abs(A[piv][col]) < 1e-10) return null;
    if (piv !== col) {
      [A[col], A[piv]] = [A[piv], A[col]];
      [B[col], B[piv]] = [B[piv], B[col]];
    }
    const div = A[col][col];
    for (let c = col; c < n; c++) A[col][c] /= div;
    B[col] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = A[r][col];
      if (Math.abs(f) < 1e-12) continue;
      for (let c = col; c < n; c++) A[r][c] -= f * A[col][c];
      B[r] -= f * B[col];
    }
  }
  return [B[0], B[1], B[2], B[3], B[4], B[5], B[6], B[7], 1];
}

/* Meluruskan kuadrilateral 4-sudut (tl, tr, br, bl ternormalisasi 0..1) menjadi persegi panjang
   tegak lurus dengan inverse homography + interpolasi bilinear 100% offline. */
export function terapkanKeystoneKeKanvas(sumber, keystone, maksSisi = 0) {
  const sw = sumber.naturalWidth || sumber.width || 1;
  const sh = sumber.naturalHeight || sumber.height || 1;
  const tl = [(keystone.tl?.[0] ?? 0) * sw, (keystone.tl?.[1] ?? 0) * sh];
  const trP = [(keystone.tr?.[0] ?? 1) * sw, (keystone.tr?.[1] ?? 0) * sh];
  const br = [(keystone.br?.[0] ?? 1) * sw, (keystone.br?.[1] ?? 1) * sh];
  const bl = [(keystone.bl?.[0] ?? 0) * sw, (keystone.bl?.[1] ?? 1) * sh];

  const jarak = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  let outW = Math.max(16, Math.round(Math.max(jarak(tl, trP), jarak(bl, br))));
  let outH = Math.max(16, Math.round(Math.max(jarak(tl, bl), jarak(trP, br))));
  if (maksSisi > 0 && Math.max(outW, outH) > maksSisi) {
    const sc = maksSisi / Math.max(outW, outH);
    outW = Math.max(16, Math.round(outW * sc));
    outH = Math.max(16, Math.round(outH * sc));
  }

  /* Peta dari persegi panjang output -> 4 sudut sumber agar sampling inverse tanpa lubang */
  const H = hitungHomografi(
    [[0, 0], [outW - 1, 0], [outW - 1, outH - 1], [0, outH - 1]],
    [tl, trP, br, bl],
  );
  if (!H) return null;

  const srcC = document.createElement('canvas');
  srcC.width = sw; srcC.height = sh;
  const sctx = srcC.getContext('2d', { willReadFrequently: true });
  if (!sctx) return null;
  sctx.drawImage(sumber, 0, 0, sw, sh);
  const sData = sctx.getImageData(0, 0, sw, sh).data;

  const outC = document.createElement('canvas');
  outC.width = outW; outC.height = outH;
  const octx = outC.getContext('2d');
  if (!octx) return null;
  const outImg = octx.getImageData(0, 0, outW, outH);
  const d = outImg.data;
  const [h0, h1, h2, h3, h4, h5, h6, h7] = H;
  const sw1 = sw - 1, sh1 = sh - 1;

  for (let y = 0; y < outH; y++) {
    const rowOff = y * outW;
    const h1y2 = h1 * y + h2;
    const h4y5 = h4 * y + h5;
    const h7y1 = h7 * y + 1;
    for (let x = 0; x < outW; x++) {
      const denom = h6 * x + h7y1;
      const u = (h0 * x + h1y2) / denom;
      const v = (h3 * x + h4y5) / denom;
      const di = (rowOff + x) * 4;
      if (u < 0 || u > sw1 || v < 0 || v > sh1) {
        d[di] = 0; d[di + 1] = 0; d[di + 2] = 0; d[di + 3] = 255;
        continue;
      }
      const x0 = u | 0;
      const y0 = v | 0;
      const x1 = x0 < sw1 ? x0 + 1 : sw1;
      const y1 = y0 < sh1 ? y0 + 1 : sh1;
      const fx = u - x0;
      const fy = v - y0;
      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;
      const i00 = (y0 * sw + x0) * 4;
      const i10 = (y0 * sw + x1) * 4;
      const i01 = (y1 * sw + x0) * 4;
      const i11 = (y1 * sw + x1) * 4;
      d[di]     = (sData[i00]     * w00 + sData[i10]     * w10 + sData[i01]     * w01 + sData[i11]     * w11) + 0.5;
      d[di + 1] = (sData[i00 + 1] * w00 + sData[i10 + 1] * w10 + sData[i01 + 1] * w01 + sData[i11 + 1] * w11) + 0.5;
      d[di + 2] = (sData[i00 + 2] * w00 + sData[i10 + 2] * w10 + sData[i01 + 2] * w01 + sData[i11 + 2] * w11) + 0.5;
      d[di + 3] = (sData[i00 + 3] * w00 + sData[i10 + 3] * w10 + sData[i01 + 3] * w01 + sData[i11 + 3] * w11) + 0.5;
    }
  }
  octx.putImageData(outImg, 0, 0);
  return outC;
}

