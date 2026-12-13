/* Studio Piksel Hara — Panel Warna & Palet Pro:
   - Pemilih warna HSV 2D (Saturasi × Kecerahan) + Slider Hue + Slider Alpha + HEX
   - Auto Hue-Shift Ramp 7 langkah (bayangan dingin → inti → sorotan hangat)
   - 6 Palet Kurasi Industri + Palet Kustom Proyek + Warna Terakhir (Recent)
   - Impor & Ekspor palet standar .hex / .gpl */

import { esc } from '../core/dom.js?v=20261213231807';
import { t as tr } from '../core/i18n.js?v=20261213231807';
import {
  PALET_KURASI, cariPalet, u32KeRgba, rgbaKeU32, u32KeHex, hexKeU32,
  rgbKeHsv, hsvKeRgb, buatRampHueShift,
} from './warna.js?v=20261213231807';

export function renderIsiPalet({ proyek, warnaPrimer, warnaSekunder, riwayatWarna }) {
  const { r, g, b, a } = u32KeRgba(warnaPrimer);
  const { h, s, v } = rgbKeHsv(r, g, b);
  const hex = u32KeHex(warnaPrimer, false);
  const hueRgb = hsvKeRgb(h, 1, 1);
  const hueCss = `rgb(${hueRgb.r},${hueRgb.g},${hueRgb.b})`;
  const ramp = buatRampHueShift(warnaPrimer, 7);
  const palet = cariPalet(proyek?.paletId);
  const kustom = Array.isArray(proyek?.paletKustom) ? proyek.paletKustom : [];

  return `
    <!-- Pemilih HSV 2D -->
    <div class="px-hsv-wrap">
      <div class="px-sv-box" data-px-sv style="background:${hueCss}">
        <div class="px-sv-w"></div>
        <div class="px-sv-b"></div>
        <span class="px-sv-dot" style="left:${Math.round(s * 100)}%;top:${Math.round((1 - v) * 100)}%"></span>
      </div>
      <div class="px-sliders">
        <label class="px-sl-row">
          <span>H</span>
          <input type="range" class="px-hue" data-px-hue min="0" max="359" value="${h}">
        </label>
        <label class="px-sl-row">
          <span>A</span>
          <input type="range" class="px-alpha" data-px-alpha min="0" max="255" value="${a}">
          <b>${Math.round((a / 255) * 100)}%</b>
        </label>
      </div>
      <div class="px-hex-row">
        <div class="px-swatch-pair">
          <button type="button" class="px-sw-main" style="background:${u32KeHex(warnaPrimer, true)}" title="${esc(tr('Warna primer'))}"></button>
          <button type="button" class="px-sw-sub" data-px-tukar style="background:${u32KeHex(warnaSekunder, true)}" title="${esc(tr('Tukar warna (X)'))}"></button>
        </div>
        <input type="text" class="px-hex-in" data-px-hex value="${esc(hex)}" maxlength="9" spellcheck="false" aria-label="HEX">
        <button type="button" class="px-chip-btn" data-px-tambah-kustom title="${esc(tr('Simpan ke palet kustom'))}">+ ${esc(tr('Simpan'))}</button>
      </div>
    </div>

    <!-- Auto Hue-Shift Ramp 7 Langkah -->
    <div class="px-sec">
      <div class="px-sec-h">
        <span class="px-ic-lbl"><svg class="px-ico-sm" aria-hidden="true"><use href="#i-sparkle"/></svg> ${esc(tr('Ramp Hue-Shift Otomatis'))}</span>
      </div>
      <div class="px-ramp">
        ${ramp.map((u, idx) => {
          const hx = u32KeHex(u, false);
          return `<button type="button" class="px-ramp-c${idx === 3 ? ' mid' : ''}" data-px-pilih-hex="${hx}" style="background:${hx}" title="${hx}"></button>`;
        }).join('')}
      </div>
    </div>

    <!-- Warna Terakhir Dipakai -->
    ${riwayatWarna.length ? `<div class="px-sec">
      <div class="px-sec-h"><span>${esc(tr('Terakhir dipakai'))}</span></div>
      <div class="px-sw-grid px-sw-recent">
        ${riwayatWarna.slice(0, 12).map(u => {
          const hx = u32KeHex(u, false);
          return `<button type="button" class="px-sw${u === warnaPrimer ? ' on' : ''}" data-px-pilih-hex="${hx}" style="background:${hx}" title="${hx}"></button>`;
        }).join('')}
      </div>
    </div>` : ''}

    <!-- Palet Kurasi Industri -->
    <div class="px-sec">
      <div class="px-sec-h">
        <span>${esc(tr('Palet'))}</span>
        <select class="px-sel" data-px-ganti-palet aria-label="${esc(tr('Pilih palet'))}">
          ${PALET_KURASI.map(p => `<option value="${esc(p.id)}"${p.id === palet.id ? ' selected' : ''}>${esc(p.nama)} (${p.warna.length})</option>`).join('')}
        </select>
      </div>
      <div class="px-sw-grid">
        ${palet.warna.map(hx => {
          const on = hexKeU32(hx) === warnaPrimer;
          return `<button type="button" class="px-sw${on ? ' on' : ''}" data-px-pilih-hex="${hx}" style="background:${hx}" title="${hx}"></button>`;
        }).join('')}
      </div>
    </div>

    <!-- Palet Kustom Proyek + Impor/Ekspor .hex/.gpl -->
    <div class="px-sec">
      <div class="px-sec-h">
        <span>${esc(tr('Palet Kustom'))} (${kustom.length})</span>
        <span class="px-sec-acts">
          <label class="px-mini-link" title="${esc(tr('Impor .hex / .gpl'))}">
            ${esc(tr('Impor'))}
            <input type="file" data-px-impor-pal accept=".hex,.gpl,.txt" hidden>
          </label>
          <button type="button" class="px-mini-link" data-px-ekspor-pal title="${esc(tr('Ekspor .gpl'))}">${esc(tr('Ekspor'))}</button>
        </span>
      </div>
      ${kustom.length
        ? `<div class="px-sw-grid">
            ${kustom.map((hx, i) => `<button type="button" class="px-sw${hexKeU32(hx) === warnaPrimer ? ' on' : ''}" data-px-pilih-hex="${esc(hx)}" data-px-kustom-idx="${i}" style="background:${esc(hx)}" title="${esc(hx)}"></button>`).join('')}
          </div>`
        : `<p class="px-empty-sm">${esc(tr('Ketuk "+ Simpan" untuk menambah warna favoritmu atau impor berkas .hex / .gpl.'))}</p>`}
    </div>
  `;
}

/** Pasang interaksi seret 2D untuk kotak Saturasi-Value HSV di dalam panel palet. */
export function pasangSeretSv(panelEl, getWarna, setWarna) {
  let aktif = false;
  let box = null;
  let hueDrag = 0;

  const update = e => {
    if (!box) return;
    const rect = box.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const s = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    const cur = u32KeRgba(getWarna());
    const rgb = hsvKeRgb(hueDrag, s, v);
    setWarna(rgbaKeU32(rgb.r, rgb.g, rgb.b, cur.a || 255), false);
    const dot = box.querySelector('.px-sv-dot');
    if (dot) {
      dot.style.left = `${Math.round(s * 100)}%`;
      dot.style.top = `${Math.round((1 - v) * 100)}%`;
    }
  };

  panelEl.addEventListener('pointerdown', e => {
    const sv = e.target.closest('[data-px-sv]');
    if (!sv) return;
    e.preventDefault();
    aktif = true;
    box = sv;
    /* Kunci hue dari slider agar menyeret ke tepi abu-abu/hitam tidak melompatkan hue ke 0 (merah)! */
    const hueIn = panelEl.querySelector('[data-px-hue]');
    if (hueIn) {
      hueDrag = Number(hueIn.value) || 0;
    } else {
      const cur = u32KeRgba(getWarna());
      hueDrag = rgbKeHsv(cur.r, cur.g, cur.b).h;
    }
    sv.setPointerCapture?.(e.pointerId);
    update(e);
  });

  panelEl.addEventListener('pointermove', e => {
    if (!aktif) return;
    update(e);
  });

  const selesai = () => {
    if (!aktif) return;
    aktif = false;
    box = null;
    setWarna(getWarna(), true);
  };
  panelEl.addEventListener('pointerup', selesai);
  panelEl.addEventListener('pointercancel', selesai);
}
