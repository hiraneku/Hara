/* Ritme Harian — Komponen UI Batch 2 (modular renderer, 0 mutasi state).
   - #7 Kartu Mode Lembut & Saran Target Adaptif
   - #8 On This Day
   - #9 Modal Ritual Pernapasan SVG (4-4-4-4 / 4-7-8) + Ambience Hara
   - #10 Weekly Review & Milestones Lembut */

import { esc } from '../core/dom.js?v=20261215164910';
import { t as tr } from '../core/i18n.js?v=20261215164910';
import {
  infoMood, tanggalHariIniISO, geserTanggalISO,
  MODE_NAPAS, deteksiModeLembut, saranAdaptifHabit,
  ambilOnThisDay, hitungMilestonesRitme, hitungWeeklyReview,
} from './logika.js?v=20261215164910';

const ico = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

export function renderNudgeB2(data) {
  const hariIni = tanggalHariIniISO();
  const lembut = deteksiModeLembut(data, hariIni, geserTanggalISO);
  const saran = saranAdaptifHabit(data, hariIni, geserTanggalISO);
  const parts = [];
  if (lembut.aktif) {
    parts.push(`<div class="rt-insight rt-gentle">${ico('i-zen')}<div>
      <b>${esc(tr('Mode lembut disarankan'))}</b> — ${esc(tr('Energi terlihat berat dalam {n} hari terakhir. Ambil jeda atau gunakan Hari Istirahat tanpa rasa bersalah.', { n: lembut.jumlahHariBerat }))}
      <div style="margin-top:6px"><button type="button" class="rt-btn soft sm" data-rt-buka-napas>${ico('i-zen')} ${esc(tr('Panduan Napas 1m'))}</button></div>
    </div></div>`);
  }
  if (saran.length) {
    const s = saran[0];
    parts.push(`<div class="rt-insight">${ico('i-sparkle')}<div style="flex:1">
      ${s.arah === 'turun'
        ? esc(tr('Saran lembut: turunkan target "{nama}" dari {a}× ke {b}×/minggu dulu agar lebih ringan?', { nama: s.nama, a: s.targetLama, b: s.targetBaru }))
        : esc(tr('Hebat! "{nama}" sangat konsisten — mau naikkan target dari {a}× ke {b}×/minggu?', { nama: s.nama, a: s.targetLama, b: s.targetBaru }))}
    </div>
    <button type="button" class="rt-btn primary sm" data-rt-terap-saran="${esc(s.id)}" data-rt-saran-target="${s.targetBaru}">${esc(tr('Terapkan'))}</button>
    </div>`);
  }
  return parts.join('');
}

export function renderWeeklyReviewDanMilestones(data) {
  const wr = hitungWeeklyReview(data, tanggalHariIniISO(), geserTanggalISO, infoMood);
  const ms = hitungMilestonesRitme(data);
  const dTxt = v => v === null ? '' : ` (${v >= 0 ? '+' : ''}${v})`;
  return `<div class="rt-grid-2">
    <section class="rt-card">
      <h3 class="rt-card-title">${esc(tr('Ringkasan 7 Hari (Weekly Review)'))}</h3>
      <div class="rt-kpis" style="grid-template-columns:repeat(2,1fr)">
        <div class="rt-kpi"><span>${esc(tr('Mood'))}</span><b>${wr.ini.rataMood || '—'}${esc(dTxt(wr.deltaMood))}</b></div>
        <div class="rt-kpi"><span>${esc(tr('Energi'))}</span><b>${wr.ini.rataEnergi || '—'}${esc(dTxt(wr.deltaEnergi))}</b></div>
        <div class="rt-kpi"><span>${esc(tr('Centang kebiasaan'))}</span><b>${wr.ini.habitHit} (${wr.deltaHabit >= 0 ? '+' : ''}${wr.deltaHabit})</b></div>
        <div class="rt-kpi"><span>${esc(tr('Hari istirahat'))}</span><b>${wr.ini.rest}</b></div>
      </div>
    </section>
    <section class="rt-card">
      <h3 class="rt-card-title">${esc(tr('Tonggak Lembut'))}</h3>
      <div class="rt-milestones">
        ${ms.map(m => `<span class="rt-ms-chip ${m.capai ? 'on' : ''}">${m.capai ? ico('i-check2', 'ico-sm') : ico('i-circle', 'ico-sm')} ${esc(tr(m.label))}</span>`).join('')}
      </div>
    </section>
  </div>`;
}

export function renderOnThisDay(data) {
  const items = ambilOnThisDay(data, tanggalHariIniISO(), geserTanggalISO);
  if (!items.length) return '';
  return `<section class="rt-card">
    <h3 class="rt-card-title">${esc(tr('Di Tanggal Ini'))}</h3>
    ${items.map(it => {
      const m = infoMood(it.entri.mood);
      return `<div class="rt-log-item">
        <div class="rt-log-ico" style="background:color-mix(in srgb, ${m.warna} 20%, var(--sunken));color:${m.warna}">${ico(m.ikon)}</div>
        <div class="rt-log-body">
          <b>${esc(tr(it.label))} · ${esc(it.tanggal)} · ${esc(tr(m.nama))}</b>
          ${it.entri.catatan ? `<span class="rt-sub">${esc(it.entri.catatan)}</span>` : ''}
        </div>
      </div>`;
    }).join('')}
  </section>`;
}

export function renderModalNapas(napasState) {
  if (!napasState) return '';
  const mode = MODE_NAPAS[napasState.mode] || MODE_NAPAS.box;
  const f = mode.fase[napasState.faseIdx % mode.fase.length];
  return `<div class="rt-modal-bg" data-rt-tutup-modal>
    <div class="rt-modal rt-breathe-modal" role="dialog" aria-modal="true" aria-label="${esc(tr('Ritual Pernapasan'))}">
      <div class="rt-card-head">
        <h3 class="rt-card-title">${esc(tr('Ritual Pernapasan'))}</h3>
        <button type="button" class="rt-icon-btn" data-rt-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
      </div>
      <div class="rt-seg-mini" style="align-self:center">
        <button type="button" class="${napasState.mode === 'box' ? 'on' : ''}" data-rt-napas-mode="box">4-4-4-4</button>
        <button type="button" class="${napasState.mode === 'relax' ? 'on' : ''}" data-rt-napas-mode="relax">4-7-8</button>
      </div>
      <div class="rt-breathe-stage">
        <div class="rt-breathe-ring" style="transform:scale(${napasState.berjalan ? f.skala : 1})">
          <b>${esc(napasState.berjalan ? tr(f.label) : tr('Siap'))}</b>
          <small>${napasState.berjalan ? `${napasState.sisa}s` : esc(tr('Tenang'))}</small>
        </div>
      </div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        <button type="button" class="rt-btn primary" data-rt-napas-toggle>${esc(napasState.berjalan ? tr('Jeda') : tr('Mulai'))}</button>
        <button type="button" class="rt-btn soft" data-rt-napas-ambience>${ico('i-sparkle')} ${esc(tr('Suara Hujan'))}</button>
      </div>
    </div>
  </div>`;
}
