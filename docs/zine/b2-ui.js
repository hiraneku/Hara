/* Studio Zine & Komik — Komponen Modal Batch 2:
   - Template Narasi & Preset Edisi Siap Pakai
   - Cetak Imposition Lipat Mini-Zine 8-Halaman (1 Lembar A4) */

import { esc } from '../core/dom.js?v=20261215162703';
import { t as tr } from '../core/i18n.js?v=20261215162703';
import { TEMPLATE_ZINE } from './logika.js?v=20261215162703';

const ico = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

export function renderModalTemplateZine(terbuka) {
  if (!terbuka) return '';
  return `<div class="zn-modal-bg" data-zn-tutup-modal>
    <div class="zn-modal" role="dialog" aria-modal="true" aria-label="${esc(tr('Template Zine Siap Pakai'))}">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <b>${esc(tr('Template Zine Siap Pakai'))}</b>
        <button type="button" class="zn-icon-btn" data-zn-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
      </div>
      <div class="zn-proj-list">
        ${TEMPLATE_ZINE.map(tpl => `<button type="button" class="zn-proj-row" data-zn-pakai-tpl="${tpl.id}">
          <span class="zn-proj-meta">
            <b>${esc(tr(tpl.nama))}</b>
            <small>${esc(tr(tpl.deskripsi))} · ${esc(tr('{n} halaman', { n: tpl.halaman.length }))}</small>
          </span>
          <span class="zn-btn soft" style="height:30px;font-size:11.5px">${esc(tr('Pakai'))}</span>
        </button>`).join('')}
      </div>
    </div>
  </div>`;
}

export function renderModalMiniZine(terbuka) {
  if (!terbuka) return '';
  return `<div class="zn-modal-bg" data-zn-tutup-modal>
    <div class="zn-modal" style="max-width:680px" role="dialog" aria-modal="true" aria-label="${esc(tr('Mini-Zine Lipat 8-Halaman (A4)'))}">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <b>${esc(tr('Mini-Zine Lipat 8-Halaman (A4)'))}</b>
        <button type="button" class="zn-icon-btn" data-zn-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
      </div>
      <canvas id="zn-minizine-cv" style="width:100%;height:auto;border:1px solid var(--border);border-radius:8px;background:#fff"></canvas>
      <p class="zn-stage-hint">${esc(tr('Cetak di kertas A4 mendatar (100% skala). Lipat sesuai garis putus-putus, gunting belahan tengah bertanda gunting, lalu lipat menjadi buku saku 8 halaman!'))}</p>
      <div class="zn-grid-2">
        <button type="button" class="zn-btn primary" data-zn-dl-minizine>${ico('i-print')} ${esc(tr('Unduh PNG A4'))}</button>
        <button type="button" class="zn-btn soft" data-zn-tutup-btn>${esc(tr('Tutup'))}</button>
      </div>
    </div>
  </div>`;
}
