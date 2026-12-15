/* C3.18 · Blok Tab Bersarang (/tabs) & Timeline Kronologis (/timeline):
   Modul murni bebas siklus impor (hanya core/dom.js & core/i18n.js). */

import { esc } from '../../core/dom.js?v=20261215135429';
import { t as tr } from '../../core/i18n.js?v=20261215135429';

/* ───────── 1. Blok Tab Bersarang (/tabs) ───────── */

export const TABS_BAWAAN = Object.freeze({
  aktif: 0,
  tabs: [
    { judul: 'Ringkasan', isi: '' },
    { judul: 'Detail', isi: '' },
  ],
});

export function normalMetaTabs(m = {}) {
  const raw = Array.isArray(m.tabs) && m.tabs.length ? m.tabs : TABS_BAWAAN.tabs;
  const tabs = raw.slice(0, 12).map((t, i) => ({
    judul: String(t?.judul || '').trim() || `Tab ${i + 1}`,
    isi: String(t?.isi ?? ''),
  }));
  const aktif = Math.max(0, Math.min(tabs.length - 1, Number(m.aktif) || 0));
  return { aktif, tabs };
}

export function renderHtmlBlokTabs(metaMentah = {}) {
  const t = normalMetaTabs(metaMentah);
  const nav = t.tabs.map((tb, i) => `<div class="tb-tab${i === t.aktif ? ' on' : ''}" data-tb-sel="${i}">
    <input type="text" class="tb-tab-in" data-tb-judul="${i}" value="${esc(tb.judul)}" aria-label="${esc(tr('Judul tab'))}">
    ${t.tabs.length > 1 ? `<button type="button" class="tb-x" data-tb-del="${i}" title="${esc(tr('Hapus tab'))}">×</button>` : ''}
  </div>`).join('');

  const panels = t.tabs.map((tb, i) =>
    `<div class="tb-pane" data-tb-pane="${i}" contenteditable="true" data-ph="${esc(tr('Tulis isi tab ini…'))}"${i === t.aktif ? '' : ' hidden'}>${tb.isi}</div>`
  ).join('');

  return `<div class="tb-bar" contenteditable="false">
    ${nav}
    <button type="button" class="chart-tab" data-tb-add>+ ${esc(tr('Tab'))}</button>
  </div>
  <div class="tb-panels">${panels}</div>`;
}

/* ───────── 2. Blok Timeline Kronologis (/timeline) ───────── */

export const TIMELINE_BAWAAN = Object.freeze({
  judul: 'Linimasa Proyek',
  items: [
    { tanggal: 'Minggu 1', judul: 'Riset & Perencanaan', catatan: 'Kumpulkan kebutuhan utama', status: 'selesai' },
    { tanggal: 'Minggu 2', judul: 'Eksekusi Inti', catatan: 'Bangun fitur prioritas', status: 'proses' },
    { tanggal: 'Minggu 3', judul: 'Uji & Peluncuran', catatan: 'Verifikasi akhir dan rilis', status: 'rencana' },
  ],
});

const STATUS_TL = ['selesai', 'proses', 'rencana'];

export function normalMetaTimeline(m = {}) {
  const raw = Array.isArray(m.items) && m.items.length ? m.items : TIMELINE_BAWAAN.items;
  const items = raw.slice(0, 40).map(it => ({
    tanggal: String(it?.tanggal || '').trim(),
    judul: String(it?.judul || '').trim(),
    catatan: String(it?.catatan || '').trim(),
    status: STATUS_TL.includes(it?.status) ? it.status : 'rencana',
  }));
  return {
    judul: String(m.judul ?? TIMELINE_BAWAAN.judul).trim() || tr('Linimasa'),
    items,
  };
}

export function renderHtmlBlokTimeline(metaMentah = {}) {
  const tl = normalMetaTimeline(metaMentah);
  const labelStatus = s => s === 'selesai' ? tr('Selesai') : s === 'proses' ? tr('Berjalan') : tr('Rencana');

  const rows = tl.items.map((it, i) => `<div class="tl-item tl-${esc(it.status)}" data-tl-idx="${i}">
    <button type="button" class="tl-dot" data-tl-status="${i}" title="${esc(tr('Ubah status'))}: ${esc(labelStatus(it.status))}" aria-label="${esc(labelStatus(it.status))}"></button>
    <div class="tl-card">
      <div class="tl-top">
        <input type="text" class="tl-date" data-tl-f="${i}|tanggal" value="${esc(it.tanggal)}" placeholder="${esc(tr('Tanggal / tahap'))}">
        <input type="text" class="tl-t" data-tl-f="${i}|judul" value="${esc(it.judul)}" placeholder="${esc(tr('Judul tonggak'))}">
        ${tl.items.length > 1 ? `<button type="button" class="hb-del" data-tl-del="${i}" title="${esc(tr('Hapus'))}">×</button>` : ''}
      </div>
      <input type="text" class="tl-desc" data-tl-f="${i}|catatan" value="${esc(it.catatan)}" placeholder="${esc(tr('Catatan singkat…'))}">
    </div>
  </div>`).join('');

  return `<div class="tl-hd" contenteditable="false">
    <input type="text" class="hb-title" data-tl-judul value="${esc(tl.judul)}" aria-label="${esc(tr('Judul linimasa'))}">
    <button type="button" class="chart-tab" data-tl-add>+ ${esc(tr('Tonggak'))}</button>
  </div>
  <div class="tl-body" contenteditable="false">${rows}</div>`;
}
