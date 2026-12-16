/* Ritme Harian — Komponen UI Batch 3 (modular renderer, 0 mutasi state).
   - #11 Kartu Korelasi Lintas Modul Hara (Dompet opt-in/terkunci-aman, Tugas, Fokus)
   - #13 & #14 Aksi Salin Markdown Mingguan, Kirim ke Catatan & Impor CSV */

import { esc } from '../core/dom.js?v=20261216013918';
import { t as tr } from '../core/i18n.js?v=20261216013918';

const ico = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

export function renderKartuLintasModul(kor) {
  if (!kor) return '';
  const baris = [];
  if (kor.dompetTerkunci) {
    baris.push(tr('Dompet sedang terkunci AES-256 — korelasi belanja disembunyikan demi privasimu.'));
  } else if (kor.dompetBedaMood !== null) {
    baris.push(kor.dompetBedaMood >= 0
      ? tr('Saat belanja ≥ 50rb, rata-rata mood tercatat {d} poin lebih tinggi.', { d: `+${kor.dompetBedaMood}` })
      : tr('Saat belanja ≥ 50rb, rata-rata mood tercatat {d} poin lebih rendah.', { d: kor.dompetBedaMood }));
  }
  if (kor.tugasTinggiEnergi !== null && kor.tugasRendahEnergi !== null) {
    baris.push(tr('Rata-rata tugas Catatan selesai: {a}/hari saat energi ≥4 vs {b}/hari saat energi ≤2.', {
      a: kor.tugasTinggiEnergi, b: kor.tugasRendahEnergi,
    }));
  }
  if (!baris.length) return '';
  return `<section class="rt-card">
    <h3 class="rt-card-title">${esc(tr('Korelasi Lintas Modul Hara'))}</h3>
    <div style="display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--text)">
      ${baris.map(b => `<div class="rt-insight">${ico('i-sparkle')}<span>${esc(b)}</span></div>`).join('')}
    </div>
  </section>`;
}

export function renderAksiBatch3() {
  return `<section class="rt-card">
    <div class="rt-card-head">
      <h3 class="rt-card-title">${esc(tr('Ringkasan & Impor CSV'))}</h3>
      <div class="rt-actions">
        <button type="button" class="rt-btn soft sm" data-rt-salin-md>${ico('i-copy')} ${esc(tr('Salin Ringkasan (MD)'))}</button>
        <button type="button" class="rt-btn soft sm" data-rt-md-catatan>${ico('i-book')} ${esc(tr('Ke Catatan'))}</button>
        <button type="button" class="rt-btn soft sm" data-rt-impor-csv-btn>${ico('i-folder')} ${esc(tr('Impor CSV'))}</button>
      </div>
    </div>
    <p class="rt-sub">${esc(tr('Pintasan keyboard: tekan 1–5 untuk memilih mood, atau Alt+S untuk menyimpan check-in.'))}</p>
    <input type="file" accept=".csv,text/csv" id="rt-file-csv" style="display:none">
  </section>`;
}
