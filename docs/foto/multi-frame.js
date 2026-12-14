/* F7.4 · Multi-Frame Computational Photography (100% Lokal, 0 MB, Tanpa AI):
   1. HDR Exposure Fusion (Algoritma Mertens 2007: Kontras Laplacian × Saturasi × Well-Exposedness Gaussian)
   2. Focus Stacking (Makro tajam dari depan sampai belakang via Modified Laplacian Sharpness Map)
   3. Crowd / Tourist Remover (Median Stack lintas 3–8 frame — menghapus orang/kendaraan yang melintas)
   + Dialog modal siap pakai `bukaDialogMultiFrame({ onHasil })`. */

import { esc } from '../core/dom.js?v=20261214161624';
import { t as tr } from '../core/i18n.js?v=20261214161624';
import { toast } from '../core/toast.js?v=20261214161624';
import { ikon } from './ikon.js?v=20261214161624';
import { tutupDialogFoto } from './panel-ekspor.js?v=20261214161624';

const jepit = (v, a, b) => Math.min(b, Math.max(a, Number(v) || 0));

function blurPeta(src, w, h, r = 2) {
  const diam = r * 2 + 1;
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let s = 0;
    for (let k = -r; k <= r; k++) s += src[row + jepit(k, 0, w - 1)];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = s / diam;
      s += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let k = -r; k <= r; k++) s += tmp[jepit(k, 0, h - 1) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = s / diam;
      s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/* ── 1. HDR Exposure Fusion (Mertens) ── */
export function gabungHdrMertens(daftarRgba, w, h) {
  const K = daftarRgba.length;
  const n = w * h;
  const out = new Uint8ClampedArray(n * 4);
  if (!K) return out;
  if (K === 1) { out.set(daftarRgba[0]); return out; }

  const bobot = [];
  const totalW = new Float32Array(n);
  const sigma2 = 2 * 0.22 * 0.22;

  for (let k = 0; k < K; k++) {
    const d = daftarRgba[k];
    const lum = new Float32Array(n);
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      lum[p] = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    }

    const wk = new Float32Array(n);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      const yu = Math.max(0, y - 1) * w;
      const yd = Math.min(h - 1, y + 1) * w;
      for (let x = 0; x < w; x++) {
        const p = row + x;
        const i = p * 4;
        const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;

        /* Kontras Laplacian */
        const xl = Math.max(0, x - 1), xr = Math.min(w - 1, x + 1);
        const lap = Math.abs(4 * lum[p] - lum[row + xl] - lum[row + xr] - lum[yu + x] - lum[yd + x]);

        /* Saturasi (standar deviasi RGB) */
        const mu = (r + g + b) / 3;
        const sat = Math.sqrt(((r - mu) ** 2 + (g - mu) ** 2 + (b - mu) ** 2) / 3);

        /* Well-Exposedness (Gaussian terpusat di 0.5 -> hindari gosong 1.0 & gelap pekat 0.0) */
        const er = Math.exp(-((r - 0.5) ** 2) / sigma2);
        const eg = Math.exp(-((g - 0.5) ** 2) / sigma2);
        const eb = Math.exp(-((b - 0.5) ** 2) / sigma2);
        const expW = er * eg * eb;

        wk[p] = (lap + 0.04) * (sat + 0.08) * (expW + 0.005);
      }
    }

    /* Haluskan peta bobot untuk transisi halus bebas halo */
    const wkHalus = blurPeta(wk, w, h, 2);
    for (let p = 0; p < n; p++) totalW[p] += wkHalus[p];
    bobot.push(wkHalus);
  }

  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const den = Math.max(1e-8, totalW[p]);
    let sr = 0, sg = 0, sb = 0;
    for (let k = 0; k < K; k++) {
      const wNorm = bobot[k][p] / den;
      const d = daftarRgba[k];
      sr += d[i] * wNorm;
      sg += d[i + 1] * wNorm;
      sb += d[i + 2] * wNorm;
    }
    out[i] = jepit(Math.round(sr), 0, 255);
    out[i + 1] = jepit(Math.round(sg), 0, 255);
    out[i + 2] = jepit(Math.round(sb), 0, 255);
    out[i + 3] = 255;
  }
  return out;
}

/* ── 2. Focus Stacking (Modified Laplacian Sharpness Fusion) ── */
export function gabungFocusStack(daftarRgba, w, h) {
  const K = daftarRgba.length;
  const n = w * h;
  const out = new Uint8ClampedArray(n * 4);
  if (!K) return out;
  if (K === 1) { out.set(daftarRgba[0]); return out; }

  const tajam = [];
  for (let k = 0; k < K; k++) {
    const d = daftarRgba[k];
    const lum = new Float32Array(n);
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      lum[p] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    }
    const ml = new Float32Array(n);
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const p = row + x;
        const dx = Math.abs(2 * lum[p] - lum[p - 1] - lum[p + 1]);
        const dy = Math.abs(2 * lum[p] - lum[p - w] - lum[p + w]);
        ml[p] = dx + dy;
      }
    }
    /* Akumulasi ketajaman 5x5 supaya area bertekstur mulus memilih frame paling tajam */
    tajam.push(blurPeta(ml, w, h, 2));
  }

  for (let p = 0, i = 0; p < n; p++, i += 4) {
    let maksS = -1, bestK = 0;
    for (let k = 0; k < K; k++) {
      if (tajam[k][p] > maksS) { maksS = tajam[k][p]; bestK = k; }
    }
    /* Soft-power blend (pangkat 4) agar transisi antar bidang fokus mulus tanpa tepi patah */
    let sw = 0, sr = 0, sg = 0, sb = 0;
    const normMaks = Math.max(1e-4, maksS);
    for (let k = 0; k < K; k++) {
      const rasio = tajam[k][p] / normMaks;
      const wk = Math.pow(rasio, 5) + (k === bestK ? 0.05 : 0);
      const d = daftarRgba[k];
      sr += d[i] * wk; sg += d[i + 1] * wk; sb += d[i + 2] * wk;
      sw += wk;
    }
    out[i] = jepit(Math.round(sr / sw), 0, 255);
    out[i + 1] = jepit(Math.round(sg / sw), 0, 255);
    out[i + 2] = jepit(Math.round(sb / sw), 0, 255);
    out[i + 3] = 255;
  }
  return out;
}

/* ── 3. Crowd / Tourist Remover (Median Stack) ── */
export function gabungCrowdRemover(daftarRgba, w, h) {
  const K = daftarRgba.length;
  const n = w * h;
  const out = new Uint8ClampedArray(n * 4);
  if (!K) return out;
  if (K === 1) { out.set(daftarRgba[0]); return out; }

  const bufR = new Uint8Array(K);
  const bufG = new Uint8Array(K);
  const bufB = new Uint8Array(K);
  const mid = K >> 1;
  const genap = (K & 1) === 0;

  for (let p = 0, i = 0; p < n; p++, i += 4) {
    for (let k = 0; k < K; k++) {
      const d = daftarRgba[k];
      bufR[k] = d[i]; bufG[k] = d[i + 1]; bufB[k] = d[i + 2];
    }
    bufR.sort(); bufG.sort(); bufB.sort();
    out[i]     = genap ? ((bufR[mid - 1] + bufR[mid]) >> 1) : bufR[mid];
    out[i + 1] = genap ? ((bufG[mid - 1] + bufG[mid]) >> 1) : bufG[mid];
    out[i + 2] = genap ? ((bufB[mid - 1] + bufB[mid]) >> 1) : bufB[mid];
    out[i + 3] = 255;
  }
  return out;
}

/* ── Pipeline Kanvas Multi-Frame ── */
export function gabungMultiFrameKeKanvas(daftarGambar, mode = 'hdr', maksSisi = 1600) {
  if (!Array.isArray(daftarGambar) || !daftarGambar.length) throw new Error('Minimal 2 foto');
  const g0 = daftarGambar[0];
  const sw = g0.naturalWidth || g0.width || 1;
  const sh = g0.naturalHeight || g0.height || 1;
  const sk = Math.min(1, maksSisi / Math.max(sw, sh));
  const w = Math.max(16, Math.round(sw * sk));
  const h = Math.max(16, Math.round(sh * sk));

  const tmp = document.createElement('canvas');
  tmp.width = w; tmp.height = h;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  const frames = [];
  for (const img of daftarGambar) {
    tctx.clearRect(0, 0, w, h);
    tctx.drawImage(img, 0, 0, w, h);
    frames.push(new Uint8ClampedArray(tctx.getImageData(0, 0, w, h).data));
  }

  let hasilRgba;
  if (mode === 'focus') hasilRgba = gabungFocusStack(frames, w, h);
  else if (mode === 'crowd') hasilRgba = gabungCrowdRemover(frames, w, h);
  else hasilRgba = gabungHdrMertens(frames, w, h);

  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const octx = out.getContext('2d');
  const id = octx.createImageData(w, h);
  id.data.set(hasilRgba);
  octx.putImageData(id, 0, 0);
  return out;
}

/* ── Dialog Modal Multi-Frame Computational Photography ── */
export function bukaDialogMultiFrame({ onHasil } = {}) {
  tutupDialogFoto();
  const modal = document.createElement('div');
  modal.id = 'ft-modal';
  modal.className = 'ft-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');

  let mode = 'hdr';
  let berkas = [];

  const render = () => {
    modal.innerHTML = `<div class="ft-modal-kartu">
      <div class="ft-modal-kepala">
        <h3>${ikon('lapisan')} ${tr('Tumpuk Multi-Foto Pro')}</h3>
        <button type="button" class="ft-btn-ikon" data-mf-tutup aria-label="${tr('Tutup')}">${ikon('tutup')}</button>
      </div>
      <div class="ft-modal-badan">
        <div class="ft-strip-chip" style="margin-bottom:10px">
          <button type="button" class="ft-chip${mode === 'hdr' ? ' on' : ''}" data-mf-mode="hdr">${tr('HDR Exposure Fusion')}</button>
          <button type="button" class="ft-chip${mode === 'focus' ? ' on' : ''}" data-mf-mode="focus">${tr('Focus Stacking')}</button>
          <button type="button" class="ft-chip${mode === 'crowd' ? ' on' : ''}" data-mf-mode="crowd">${tr('Hapus Keramaian')}</button>
        </div>
        <p class="ft-catatan-kecil" style="margin:0 0 12px">${esc(tr(
          mode === 'hdr'
            ? 'Gabungkan 2–5 foto berbeda eksposur (gelap, normal, terang) menjadi 1 foto HDR natural tanpa halo.'
            : (mode === 'focus'
              ? 'Gabungkan beberapa foto makro berbeda titik fokus menjadi tajam penuh dari depan sampai belakang.'
              : 'Gabungkan 3–8 foto dari posisi sama — semua orang atau kendaraan yang melintas otomatis hilang bersih!')
        ))}</p>
        <input type="file" id="ft-mf-input" accept="image/*" multiple hidden>
        <button type="button" class="ft-btn-sekunder" data-mf-pilih style="width:100%">
          ${ikon('tambah')} ${tr('Pilih 2–8 Foto')} (${berkas.length} ${tr('dipilih')})
        </button>
        ${berkas.length ? `<div style="margin-top:8px;font-size:12px;opacity:.8">${berkas.map(f => esc(f.name)).join(' · ')}</div>` : ''}
      </div>
      <div class="ft-modal-kaki">
        <button type="button" class="ft-btn-sekunder" data-mf-tutup>${tr('Batal')}</button>
        <button type="button" class="ft-btn-utama" data-mf-proses${berkas.length < 2 ? ' disabled' : ''}>${tr('Gabungkan & Edit')}</button>
      </div>
    </div>`;
  };

  render();
  document.body.appendChild(modal);

  const muatImg = f => new Promise((res, rej) => {
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Gagal muat')); };
    img.src = url;
  });

  modal.addEventListener('change', e => {
    if (e.target.id === 'ft-mf-input') {
      berkas = Array.from(e.target.files || []).slice(0, 8);
      render();
    }
  });

  modal.addEventListener('click', async e => {
    if (e.target === modal || e.target.closest('[data-mf-tutup]')) { tutupDialogFoto(); return; }
    const mBtn = e.target.closest('[data-mf-mode]');
    if (mBtn) { mode = mBtn.dataset.mfMode; render(); return; }
    if (e.target.closest('[data-mf-pilih]')) { modal.querySelector('#ft-mf-input')?.click(); return; }
    if (e.target.closest('[data-mf-proses]')) {
      if (berkas.length < 2) { toast(tr('Pilih minimal 2 foto')); return; }
      toast(tr('Menggabungkan multi-foto...'));
      try {
        const imgs = await Promise.all(berkas.map(muatImg));
        const out = gabungMultiFrameKeKanvas(imgs, mode, 1600);
        out.toBlob(blob => {
          tutupDialogFoto();
          if (blob && typeof onHasil === 'function') {
            onHasil(blob, { nama: `hara_${mode}_${Date.now().toString(36)}.png`, mode });
          }
        }, 'image/png');
      } catch {
        toast(tr('Gagal menggabungkan foto'));
      }
    }
  });
}
