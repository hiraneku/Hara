/* Studio Zine & Komik — Komponen Modal Batch 1:
   - Rak / Switcher Proyek (buat baru, duplikat, ganti, hapus, cari)
   - Mode Baca Penuh (LTR / Manga RTL, Spread 2-Halaman, Webtoon Scroll) */

import { esc } from '../core/dom.js?v=20261215154837';
import { t as tr } from '../core/i18n.js?v=20261215154837';

const ico = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

export function renderModalRakProyek(rakState, proyekAktifId) {
  if (!rakState) return '';
  const q = String(rakState.cari || '').trim().toLowerCase();
  const list = (rakState.list || []).filter(x => !q || `${x.judul} ${x.penulis || ''} ${x.edisi || ''}`.toLowerCase().includes(q));
  return `<div class="zn-modal-bg" data-zn-tutup-modal>
    <div class="zn-modal" role="dialog" aria-modal="true" aria-label="${esc(tr('Rak Proyek Zine'))}">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <b>${esc(tr('Rak Proyek Zine'))} (${rakState.list.length})</b>
        <button type="button" class="zn-icon-btn" data-zn-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
      </div>
      <div class="zn-row-inline">
        <input type="search" class="zn-input" style="flex:1" data-zn-rak-cari value="${esc(rakState.cari || '')}" placeholder="${esc(tr('Cari judul zine…'))}">
        <button type="button" class="zn-btn primary" data-zn-proyek-baru>${ico('i-plus')} ${esc(tr('Baru'))}</button>
      </div>
      <div class="zn-proj-list">
        ${list.length ? list.map(p => `<div class="zn-proj-row ${p.id === proyekAktifId ? 'on' : ''}">
          <button type="button" class="zn-proj-meta" data-zn-buka-proyek="${esc(p.id)}">
            <b>${esc(p.judul)}${p.edisi ? ` · ${esc(p.edisi)}` : ''}</b>
            <small>${esc(tr('{n} halaman', { n: p.halaman?.length || 1 }))}${p.penulis ? ` · ${esc(p.penulis)}` : ''}</small>
          </button>
          <button type="button" class="zn-icon-btn" data-zn-dup-proyek="${esc(p.id)}" aria-label="${esc(tr('Duplikat'))}">${ico('i-copy')}</button>
          <button type="button" class="zn-icon-btn" data-zn-del-proyek="${esc(p.id)}" aria-label="${esc(tr('Hapus'))}">${ico('i-trash')}</button>
        </div>`).join('') : `<div class="zn-empty">${esc(tr('Tidak ada proyek zine yang cocok.'))}</div>`}
      </div>
    </div>
  </div>`;
}

export function renderModalBaca(bacaState, proyek) {
  if (!bacaState) return '';
  const total = proyek.halaman.length;
  const mode = bacaState.mode || 'tunggal'; // 'tunggal' | 'spread' | 'webtoon'
  const rtl = proyek.arahBaca === 'rtl';
  return `<div class="zn-reader-bg" role="dialog" aria-modal="true" aria-label="${esc(tr('Mode Baca'))}">
    <div class="zn-reader-bar">
      <div class="zn-row-inline">
        <b>${esc(proyek.judul)}</b>
        <span style="font-size:12px;opacity:.75">${esc(mode === 'webtoon' ? tr('{n} halaman', { n: total }) : `${bacaState.idx + 1}/${total}`)}${rtl ? ' · RTL' : ''}</span>
      </div>
      <div class="zn-row-inline">
        <button type="button" class="zn-btn ${mode === 'tunggal' ? 'primary' : 'soft'}" data-zn-baca-mode="tunggal">${esc(tr('1 Hal'))}</button>
        <button type="button" class="zn-btn ${mode === 'spread' ? 'primary' : 'soft'}" data-zn-baca-mode="spread">${esc(tr('Spread'))}</button>
        <button type="button" class="zn-btn ${mode === 'webtoon' ? 'primary' : 'soft'}" data-zn-baca-mode="webtoon">${esc(tr('Webtoon'))}</button>
        <button type="button" class="zn-icon-btn" data-zn-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
      </div>
    </div>
    <div class="zn-reader-stage ${mode}" id="zn-reader-stage">
      ${mode === 'webtoon'
        ? proyek.halaman.map((_, i) => `<canvas class="zn-reader-canvas" data-zn-rc="${i}"></canvas>`).join('')
        : (mode === 'spread'
          ? (rtl
            ? `${bacaState.idx + 1 < total ? `<canvas class="zn-reader-canvas" data-zn-rc="${bacaState.idx + 1}"></canvas>` : ''}<canvas class="zn-reader-canvas" data-zn-rc="${bacaState.idx}"></canvas>`
            : `<canvas class="zn-reader-canvas" data-zn-rc="${bacaState.idx}"></canvas>${bacaState.idx + 1 < total ? `<canvas class="zn-reader-canvas" data-zn-rc="${bacaState.idx + 1}"></canvas>` : ''}`)
          : `<canvas class="zn-reader-canvas" data-zn-rc="${bacaState.idx}"></canvas>`)}
    </div>
    ${mode !== 'webtoon' ? `<div class="zn-reader-bar" style="justify-content:center">
      <button type="button" class="zn-btn soft" data-zn-baca-nav="${rtl ? 1 : -1}">‹ ${esc(tr(rtl ? 'Lanjut' : 'Sebelumnya'))}</button>
      <button type="button" class="zn-btn soft" data-zn-baca-nav="${rtl ? -1 : 1}">${esc(tr(rtl ? 'Sebelumnya' : 'Lanjut'))} ›</button>
    </div>` : ''}
  </div>`;
}
