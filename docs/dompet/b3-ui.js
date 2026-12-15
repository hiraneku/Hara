/* Dompet Pribadi — Komponen UI Batch 3 (modular renderer, 0 mutasi state).
   - #5 Modal Pratinjau Foto Struk (terkompresi / terenkripsi)
   - #13 Modal Wizard Impor CSV Fleksibel (bank / e-wallet / Hara) + Kurs Manual Offline
   - #14 Kartu Aksi Ringkasan & Toggle Widget Dompet Beranda */

import { esc } from '../core/dom.js?v=20261215152734';
import { t as tr } from '../core/i18n.js?v=20261215152734';
import { MATA_UANG_LIST, formatNominal } from './logika.js?v=20261215152734';

const ico = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

export function renderKartuPengaturanB3(data, widgetAktif) {
  const kurs = data.kursManual || {};
  return `<section class="dp-card" style="grid-column:1 / -1">
    <div class="dp-card-head">
      <div>
        <h3 class="dp-card-title">${esc(tr('Kurs Offline & Ekosistem Hara'))}</h3>
        <p class="dp-card-sub">${esc(tr('Kurs manual berbasis IDR dipakai saat mencatat transaksi dalam mata uang berbeda.'))}</p>
      </div>
      <div class="dp-row-actions">
        <button type="button" class="dp-btn soft sm" data-dp-salin-ringkasan>${ico('i-copy')} ${esc(tr('Salin Ringkasan'))}</button>
        <button type="button" class="dp-btn soft sm" data-dp-simpan-catatan>${ico('i-book')} ${esc(tr('Ke Catatan'))}</button>
      </div>
    </div>
    <label class="dp-field-row" style="padding:8px 10px;background:var(--sunken);border-radius:10px;font-size:13px;cursor:pointer">
      <span>${esc(tr('Tampilkan kartu ringkas Dompet di Beranda'))}</span>
      <input type="checkbox" data-dp-toggle-widget ${widgetAktif ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--accent)">
    </label>
    <form class="dp-kurs-grid" data-dp-form="kurs">
      ${MATA_UANG_LIST.filter(m => m.kode !== 'IDR').map(m => `<label class="dp-field" style="font-size:11.5px">1 ${m.kode} = IDR
        <input type="number" step="any" min="0.01" class="dp-input" style="height:34px" name="kurs_${m.kode}" value="${esc(kurs[m.kode] || '')}" required>
      </label>`).join('')}
      <button type="submit" class="dp-btn primary sm" style="align-self:end;height:34px">${ico('i-check2')} ${esc(tr('Simpan Kurs'))}</button>
    </form>
  </section>`;
}

export function renderModalB3(modal, data) {
  if (modal.jenis === 'struk-view') {
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <div class="dp-modal" role="dialog" aria-modal="true">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(tr('Foto Struk'))}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        ${modal.dataUrl
          ? `<img src="${esc(modal.dataUrl)}" alt="${esc(tr('Foto struk transaksi'))}" style="width:100%;max-height:60vh;object-fit:contain;border-radius:10px;background:var(--sunken)">`
          : `<div class="dp-empty">${ico('i-lock')}<span>${esc(tr('Foto struk tidak dapat dibuka.'))}</span></div>`}
        <div class="dp-modal-foot">
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Tutup'))}</button>
        </div>
      </div>
    </div>`;
  }

  if (modal.jenis === 'csv-wizard') {
    const k = modal.kandidat || [];
    const dipilih = k.filter(x => x.pilih).length;
    const dupCount = k.filter(x => x.duplikat).length;
    return `<div class="dp-modal-bg" data-dp-tutup-modal>
      <form class="dp-modal" data-dp-form="csv-wizard" role="dialog" aria-modal="true" style="max-width:560px">
        <div class="dp-modal-head">
          <h3 class="dp-modal-title">${esc(tr('Wizard Impor CSV'))}</h3>
          <button type="button" class="dp-icon-btn" data-dp-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
        </div>
        <p class="dp-card-sub">${esc(tr('{n} baris terdeteksi ({p} dipilih · {d} mirip duplikat dilewati otomatis).', { n: k.length, p: dipilih, d: dupCount }))}</p>
        <div class="dp-csv-list">
          ${k.slice(0, 60).map((row, idx) => `<label class="dp-csv-row ${row.duplikat ? 'dup' : ''}">
            <input type="checkbox" data-dp-csv-pick="${idx}" ${row.pilih ? 'checked' : ''}>
            <span class="dp-csv-info">
              <b>${esc(row.tx.judul)}</b>
              <small>${esc(row.tx.tanggal)} · ${esc(row.tx.tipe)}${row.duplikat ? ` · ${esc(tr('Duplikat'))}` : ''}</small>
            </span>
            <span class="dp-row-amt ${row.tx.tipe === 'masuk' ? 'in' : 'out'}">${row.tx.tipe === 'masuk' ? '+' : '−'}${esc(formatNominal(row.tx.nominal, data.mataUang, false, { ringkas: true }))}</span>
          </label>`).join('')}
        </div>
        <div class="dp-modal-foot">
          <button type="button" class="dp-btn soft" data-dp-tutup-btn>${esc(tr('Batal'))}</button>
          <button type="submit" class="dp-btn primary">${ico('i-check2')} ${esc(tr('Impor {n} Baris', { n: dipilih }))}</button>
        </div>
      </form>
    </div>`;
  }
  return '';
}
