/* C3.17 · Blok Habit Tracker (/habit) & Progress Bar (/progress):
   Modul murni bebas siklus impor (hanya core/dom.js & core/i18n.js).
   - Habit Tracker: daftar kebiasaan dengan heatmap 7/14/28 hari, streak counter otomatis, & % konsistensi.
   - Progress Bar: bilah progres interaktif (judul, nilai, target, satuan, tombol -/+1/+10, atau mode otomatis to-do). */

import { esc } from '../../core/dom.js?v=20261215070127';
import { t as tr } from '../../core/i18n.js?v=20261215070127';

export function tanggalIsoOffset(offsetHari = 0, acuan = new Date()) {
  const d = new Date(acuan.getFullYear(), acuan.getMonth(), acuan.getDate() + offsetHari);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daftarHariTerakhir(jumlah = 7, acuan = new Date()) {
  const n = Math.max(7, Math.min(28, Number(jumlah) || 7));
  const out = [];
  for (let i = -(n - 1); i <= 0; i++) out.push(tanggalIsoOffset(i, acuan));
  return out;
}

/** Hitung streak beruntun (mundur dari hari ini atau kemarin jika hari ini belum dicentang). */
export function hitungStreak(centangMap = {}, acuan = new Date()) {
  const map = centangMap && typeof centangMap === 'object' ? centangMap : {};
  let offset = map[tanggalIsoOffset(0, acuan)] ? 0 : -1;
  let streak = 0;
  while (streak < 3650 && map[tanggalIsoOffset(offset, acuan)]) {
    streak++;
    offset--;
  }
  return streak;
}

export const HABIT_BAWAAN = Object.freeze({
  judul: 'Pelacak Kebiasaan',
  hari: 7,
  items: [
    { id: 'h1', nama: 'Minum air 2L', cek: {} },
    { id: 'h2', nama: 'Membaca 15 menit', cek: {} },
  ],
});

export function normalMetaHabit(m = {}) {
  const hari = [7, 14, 28].includes(Number(m.hari)) ? Number(m.hari) : 7;
  const raw = Array.isArray(m.items) ? m.items : HABIT_BAWAAN.items;
  const items = raw.slice(0, 20).map((it, idx) => ({
    id: String(it?.id || `h${idx + 1}`),
    nama: String(it?.nama || '').trim() || `${tr('Kebiasaan')} ${idx + 1}`,
    cek: (it?.cek && typeof it.cek === 'object') ? { ...it.cek } : {},
  }));
  return {
    judul: String(m.judul ?? HABIT_BAWAAN.judul).trim() || tr('Pelacak Kebiasaan'),
    hari,
    items,
  };
}

export function ringkasHabit(meta, acuan = new Date()) {
  const h = normalMetaHabit(meta);
  const hariList = daftarHariTerakhir(h.hari, acuan);
  let totalSel = 0, terisi = 0, streakMaks = 0;
  const perItem = h.items.map(it => {
    const hitung = hariList.filter(t => !!it.cek[t]).length;
    const persen = hariList.length ? Math.round((hitung / hariList.length) * 100) : 0;
    const streak = hitungStreak(it.cek, acuan);
    totalSel += hariList.length;
    terisi += hitung;
    if (streak > streakMaks) streakMaks = streak;
    return { ...it, hitung, persen, streak };
  });
  return {
    hariList,
    perItem,
    persenTotal: totalSel ? Math.round((terisi / totalSel) * 100) : 0,
    streakMaks,
  };
}

export function renderHtmlBlokHabit(metaMentah = {}) {
  const h = normalMetaHabit(metaMentah);
  const { hariList, perItem, persenTotal, streakMaks } = ringkasHabit(h);
  const labelHari = t => t.slice(8, 10);

  const baris = perItem.map((it, idx) => `<div class="hb-row" data-hb-idx="${idx}">
    <div class="hb-name-col">
      <input type="text" class="hb-name" data-hb-nama="${idx}" value="${esc(it.nama)}" aria-label="${esc(tr('Nama kebiasaan'))}">
      <span class="hb-stat"><svg class="ico-sm" aria-hidden="true"><use href="#i-flame"/></svg> ${it.streak} · ${it.persen}%</span>
    </div>
    <div class="hb-days hb-days-${h.hari}">
      ${hariList.map(tgl => {
        const on = !!it.cek[tgl];
        return `<button type="button" class="hb-cell${on ? ' on' : ''}" data-hb-cek="${idx}|${tgl}" title="${esc(tgl)}" aria-pressed="${on ? 'true' : 'false'}">${labelHari(tgl)}</button>`;
      }).join('')}
    </div>
    <button type="button" class="hb-del" data-hb-del="${idx}" title="${esc(tr('Hapus'))}" aria-label="${esc(tr('Hapus'))}">×</button>
  </div>`).join('');

  return `<div class="hb-hd" contenteditable="false">
    <input type="text" class="hb-title" data-hb-judul value="${esc(h.judul)}" aria-label="${esc(tr('Judul pelacak'))}">
      <span class="hb-badge">${persenTotal}% · <svg class="ico-sm" aria-hidden="true"><use href="#i-flame"/></svg> ${streakMaks}</span>
    <div class="hb-acts">
      ${[7, 14, 28].map(n => `<button type="button" class="chart-tab${h.hari === n ? ' on' : ''}" data-hb-hari="${n}">${n}h</button>`).join('')}
      <button type="button" class="chart-tab" data-hb-add>+ ${esc(tr('Tambah'))}</button>
    </div>
  </div>
  <div class="hb-list" contenteditable="false">${baris}</div>`;
}

/* ───────── Progress Bar (/progress) ───────── */

export const PROGRESS_BAWAAN = Object.freeze({
  judul: 'Target Progres',
  nilai: 35,
  target: 100,
  satuan: '%',
  warna: 'accent',
});

export function normalMetaProgress(m = {}) {
  const target = Math.max(1, Number(m.target) || 100);
  const nilai = Math.max(0, Math.min(target * 10, Number(m.nilai) || 0));
  return {
    judul: String(m.judul ?? PROGRESS_BAWAAN.judul).trim() || tr('Target Progres'),
    nilai,
    target,
    satuan: String(m.satuan ?? '%').trim().slice(0, 12),
    warna: ['accent', 'ok', 'warn', 'hi'].includes(m.warna) ? m.warna : 'accent',
  };
}

export function hitungPersenProgress(meta) {
  const p = normalMetaProgress(meta);
  return Math.max(0, Math.min(100, Math.round((p.nilai / p.target) * 100)));
}

export function renderHtmlBlokProgress(metaMentah = {}) {
  const p = normalMetaProgress(metaMentah);
  const pct = hitungPersenProgress(p);
  const tampil = p.satuan === '%' && p.target === 100
    ? `${p.nilai}%`
    : `${p.nilai} / ${p.target}${p.satuan ? ' ' + p.satuan : ''} (${pct}%)`;
  return `<div class="pg-hd" contenteditable="false">
    <input type="text" class="pg-title" data-pg-f="judul" value="${esc(p.judul)}" aria-label="${esc(tr('Judul progres'))}">
    <b class="pg-val" data-pg-val>${esc(tampil)}</b>
  </div>
  <div class="pg-track" contenteditable="false"><i class="pg-fill pg-${esc(p.warna)}" data-pg-fill style="width:${pct}%"></i></div>
  <div class="pg-ctrl" contenteditable="false">
    <button type="button" class="chart-tab" data-pg-step="-10">−10</button>
    <button type="button" class="chart-tab" data-pg-step="-1">−1</button>
    <input type="range" class="pg-range" data-pg-range min="0" max="${p.target}" value="${Math.min(p.nilai, p.target)}" aria-label="${esc(tr('Nilai progres'))}">
    <button type="button" class="chart-tab" data-pg-step="1">+1</button>
    <button type="button" class="chart-tab" data-pg-step="10">+10</button>
    <label class="pg-mini"><span>${esc(tr('Target'))}</span><input type="number" class="in pg-in" data-pg-f="target" min="1" value="${p.target}"></label>
    <label class="pg-mini"><span>${esc(tr('Satuan'))}</span><input type="text" class="in pg-in" data-pg-f="satuan" value="${esc(p.satuan)}" placeholder="%"></label>
  </div>`;
}
