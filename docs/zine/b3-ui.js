/* Studio Zine & Komik — Komponen Modal Batch 3:
   - Ekspor Pro (.cbz komik, PDF cetak + crop marks/kualitas, Cadangan .json & Pulihkan, Kirim ke Catatan)
   - Pembuat Storyboard dari Catatan Hara / Refleksi Ritme / Teks Bebas */

import { esc } from '../core/dom.js?v=20261216011832';
import { t as tr } from '../core/i18n.js?v=20261216011832';

const ico = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

export function renderModalEksporPro(state, notes = []) {
  if (!state) return '';
  const tab = state.tab || 'ekspor'; // 'ekspor' | 'storyboard'
  const isi = tab === 'storyboard'
    ? `<form style="display:flex;flex-direction:column;gap:8px" data-zn-form-sb>
        <input type="text" class="zn-input" name="judul" placeholder="${esc(tr('Judul zine storyboard…'))}" maxlength="80">
        <textarea class="zn-textarea" name="teks" rows="5" placeholder="${esc(tr('Tempel kalimat cerita, jurnal, atau dialog (1 kalimat = 1 panel otomatis)…'))}"></textarea>
        <div class="zn-grid-2">
          <button type="submit" class="zn-btn primary">${ico('i-sparkle')} ${esc(tr('Buat Storyboard'))}</button>
          <button type="button" class="zn-btn soft" data-zn-sb-ritme>${ico('i-zen')} ${esc(tr('Dari Ritme 7 Hari'))}</button>
        </div>
        ${notes.length ? `<div class="zn-section-title" style="margin-top:4px">${esc(tr('Atau Ambil dari Catatan Hara'))}</div>
          <div class="zn-proj-list">
            ${notes.slice(0, 6).map(n => `<button type="button" class="zn-proj-row" data-zn-sb-note="${esc(n.id)}">
              <span class="zn-proj-meta"><b>${esc(n.title || tr('Tanpa judul'))}</b></span>
              <span class="zn-btn soft" style="height:28px;font-size:11px">${esc(tr('Pakai'))}</span>
            </button>`).join('')}
          </div>` : ''}
      </form>`
    : `<div style="display:flex;flex-direction:column;gap:10px">
        <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Kualitas Cetak PDF'))}</span><b>${Math.round((state.kualitasPdf || 0.9) * 100)}%</b></span>
          <input type="range" class="zn-range" min="0.6" max="0.96" step="0.04" value="${state.kualitasPdf || 0.9}" data-zn-pdf-q>
        </label>
        <label class="zn-row-inline" style="font-size:12.5px;font-weight:600;color:var(--muted);cursor:pointer">
          <input type="checkbox" data-zn-pdf-crop ${state.cropMarks ? 'checked' : ''}> ${esc(tr('Sertakan tanda potong (Crop Marks)'))}
        </label>
        <div class="zn-grid-2">
          <button type="button" class="zn-btn primary" data-zn-dl-pdf-pro>${ico('i-print')} ${esc(tr('PDF Cetak'))}</button>
          <button type="button" class="zn-btn primary" data-zn-dl-cbz>${ico('i-dl')} ${esc(tr('Unduh .CBZ'))}</button>
          <button type="button" class="zn-btn soft" data-zn-dl-json>${ico('i-save')} ${esc(tr('Cadangan .JSON'))}</button>
          <button type="button" class="zn-btn soft" data-zn-impor-json-btn>${ico('i-folder')} ${esc(tr('Pulihkan .JSON'))}</button>
        </div>
        <button type="button" class="zn-btn soft" data-zn-ke-catatan>${ico('i-book')} ${esc(tr('Kirim Ringkasan ke Catatan Hara'))}</button>
        <input type="file" accept=".json,application/json" id="zn-file-json" style="display:none">
      </div>`;

  return `<div class="zn-modal-bg" data-zn-tutup-modal>
    <div class="zn-modal" role="dialog" aria-modal="true" aria-label="${esc(tr('Ekspor Pro & Storyboard'))}">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <b>${esc(tr('Ekspor Pro & Storyboard'))}</b>
        <button type="button" class="zn-icon-btn" data-zn-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
      </div>
      <div class="zn-tabs" style="grid-template-columns:repeat(2,1fr)">
        <button type="button" class="zn-tab ${tab === 'ekspor' ? 'on' : ''}" data-zn-ep-tab="ekspor">${esc(tr('Ekspor & Cadangan'))}</button>
        <button type="button" class="zn-tab ${tab === 'storyboard' ? 'on' : ''}" data-zn-ep-tab="storyboard">${esc(tr('Storyboard'))}</button>
      </div>
      ${isi}
    </div>
  </div>`;
}
