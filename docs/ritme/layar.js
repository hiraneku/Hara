/* Ritme Harian — Layar Lengkap Batch 1 (100% offline).
   - #1 Rutinitas Pagi/Siang/Malam, kebiasaan cek/ukur/hindari, jadwal hari aktif, arsip
   - #2 Multi check-in Pagi/Siang/Malam & kurva ganda Mood/Energi (7/30/90 hr)
   - #3 Tag kustom & Pattern Finder (korelasi tag -> mood/energi)
   - #4 Filter Heatmap per kebiasaan (26/52 mgg) & Year in Pixels (12×31)
   - #5 Brankas AES-GCM 256-bit (kunci, auto-lock, ganti frasa, cadangan terenkripsi), Pulihkan JSON & Undo/Redo */

import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261216024527';
import {
  MOOD_RITME, TAG_AKTIVITAS, WARNA_HABIT, SLOT_WAKTU, TIPE_HABIT, HARI_MINGGU_LIST,
  infoMood, tanggalHariIniISO, geserTanggalISO, awalMingguSeninISO,
  deteksiSlotSekarang, habitDijadwalkanPada,
  hitungStreakManusiawi, bangunHeatmapRitme, hitungWawasanRitme, eksporRitmeCsv,
  MODE_NAPAS, pilihPromptRefleksi, normalisasiSyukur, saringRiwayatRitme,
  hitungKorelasiLintasModul, eksporRingkasanMingguanMd, imporRitmeDariCsv,
} from './logika.js?v=20261216024527';
import {
  muatRitme, simpanRitme, apakahRitmeTerenkripsi, apakahRitmeTerkunci,
  aktifkanKunciRitme, bukaKunciRitme, kunciUlangRitme, nonaktifkanKunciRitme,
  gantiFrasaKunciRitme, eksporCadanganRitmeTerenkripsi, pulihkanCadanganRitme,
  cekCadanganRitmeTerenkripsi, segarkanTimerAutoLockRitme,
  simpanCheckInMood, toggleHabitTanggal, ubahProgresHabit, toggleHariIstirahat,
  tambahHabit, ubahHabit, arsipHabit, hapusHabit,
  tambahTagKustom, hapusTagKustom, bacaFokusHariIni,
  adaUndoRitme, adaRedoRitme, urungkanAksiRitme, ulangiAksiRitme,
  imporEntriMoodBatch,
} from './simpan.js?v=20261216024527';
import {
  renderKurvaMoodEnergi, renderPatternFinder, renderYearInPixels, renderKartuKeamananRitme,
} from './b1-ui.js?v=20261216024527';
import {
  renderNudgeB2, renderWeeklyReviewDanMilestones, renderOnThisDay, renderModalNapas,
} from './b2-ui.js?v=20261216024527';
import { renderKartuLintasModul, renderAksiBatch3 } from './b3-ui.js?v=20261216024527';
import { state, save } from '../core/store.js?v=20261216024527';
import { makeNote, makeBlock } from '../notes/note-model.js?v=20261216024527';

let dompetKorCtx = { siap: false, terkunci: false, data: null };
async function muatKonteksDompet() {
  try {
    const dp = await import('../dompet/simpan.js?v=20261216024527');
    if (dp.apakahDompetTerkunci()) {
      dompetKorCtx = { siap: true, terkunci: true, data: null };
    } else {
      let ada = false;
      try { ada = !!(localStorage.getItem('hara.v1.dompet') || dp.apakahDompetTerenkripsi()); } catch { ada = false; }
      dompetKorCtx = { siap: true, terkunci: false, data: ada ? dp.muatDompet() : null };
    }
  } catch {
    dompetKorCtx = { siap: true, terkunci: false, data: null };
  }
}

let tabAktif = 'hari';
let tanggalAktif = tanggalHariIniISO();
let slotCheckIn = deteksiSlotSekarang();
let drafMood = '';
let drafEnergi = 3;
let drafCatatan = '';
let drafTags = [];
let drafSyukur = ['', '', ''];
let bukaSyukur = false;
let tagBaruTeks = '';
let tampilkanArsip = false;
let heatHabitId = 'semua';
let heatMinggu = 26;
let rentangKurva = 30;
let yipTahun = Number(tanggalHariIniISO().slice(0, 4));
let filterCariRt = '';
let filterMoodRt = 'semua';
let filterTagRt = 'semua';
let napasState = null; // null | { mode, faseIdx, sisa, berjalan }
let timerNapas = 0;
let modalHabit = null;
let modalKunci = null;
let pesanErrorKunci = '';
let pendingImporTeks = '';
let dipasang = false;

function hentikanTimerNapas() {
  if (timerNapas) { clearInterval(timerNapas); timerNapas = 0; }
}
function mulaiTimerNapas() {
  hentikanTimerNapas();
  if (!napasState || !napasState.berjalan) return;
  timerNapas = setInterval(() => {
    if (!napasState || !napasState.berjalan || !document.getElementById('rt-root')) { hentikanTimerNapas(); return; }
    const mode = MODE_NAPAS[napasState.mode] || MODE_NAPAS.box;
    napasState.sisa--;
    if (napasState.sisa <= 0) {
      napasState.faseIdx = (napasState.faseIdx + 1) % mode.fase.length;
      napasState.sisa = mode.fase[napasState.faseIdx].detik;
    }
    segarkan();
  }, 1000);
  if (typeof timerNapas.unref === 'function') timerNapas.unref();
}

const ico = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

function toastDenganUndo(pesan) {
  toast(pesan, {
    label: tr('Urungkan'),
    cb: () => {
      if (urungkanAksiRitme()) { segarkan(); toast(tr('Aksi diurungkan.')); }
    },
  }, 4500);
}

function pemicuAutoLock() {
  segarkanTimerAutoLockRitme(() => {
    modalHabit = null; modalKunci = null; pesanErrorKunci = ''; segarkan();
    toast(tr('Ritme dikunci otomatis karena tidak aktif.'));
  });
}

const tandaDraf = () => JSON.stringify([drafMood,drafEnergi,drafCatatan,drafTags,drafSyukur]);
let dasarDraf = tandaDraf();
let waktuDraf;
function siapkanDrafDariSlot(data) {
  const e = data?.jurnalMood?.[tanggalAktif];
  const ci = e?.checkins?.find(c => c.slot === slotCheckIn);
  if (ci) {
    drafMood = ci.mood; drafEnergi = ci.energi; drafCatatan = ci.catatan || ''; drafTags = [...(ci.tags || [])];
  } else {
    drafMood = ''; drafEnergi = 3; drafCatatan = ''; drafTags = [];
  }
  const sy = e?.syukur || [];
  drafSyukur = [sy[0] || '', sy[1] || '', sy[2] || ''];
  dasarDraf = tandaDraf();
  waktuDraf = e?.waktu;
}

function warnaLevelHeatmap(level) {
  if (level === -1) return '#6A8EC2';
  if (level === 1) return 'color-mix(in srgb, var(--accent) 28%, var(--sunken))';
  if (level === 2) return 'color-mix(in srgb, var(--accent) 52%, var(--sunken))';
  if (level === 3) return 'color-mix(in srgb, var(--accent) 76%, var(--sunken))';
  if (level >= 4) return 'var(--accent)';
  return 'var(--sunken)';
}

function renderLayarTerkunci() {
  return `<div class="rt-lock-wrap">
    <div class="rt-lock-badge">${ico('i-lock')}</div>
    <h2 class="rt-title">${esc(tr('Ritme Terkunci'))}</h2>
    <p class="rt-sub">${esc(tr('Jurnal mood dan kebiasaanmu dienkripsi lokal dengan AES-GCM 256-bit.'))}</p>
    <form style="width:100%;display:flex;flex-direction:column;gap:9px" data-rt-form="buka-kunci">
      <input type="password" class="rt-input" name="frasa" placeholder="${esc(tr('Frasa sandi'))}" autocomplete="current-password" required>
      <div class="rt-lock-err" role="alert">${esc(pesanErrorKunci)}</div>
      <button type="submit" class="rt-btn primary">${ico('i-unlock')} ${esc(tr('Buka Ritme'))}</button>
    </form>
  </div>`;
}

function renderHeatmap(data) {
  const sel = bangunHeatmapRitme(data, tanggalHariIniISO(), heatMinggu, heatHabitId);
  const size = 12, gap = 3, cols = heatMinggu;
  const W = cols * (size + gap) + 22;
  const H = 7 * (size + gap) + 18;
  const labelHari = ['S', '', 'R', '', 'J', '', 'M'];
  const sumbuY = labelHari.map((lbl, r) => lbl ? `<text x="2" y="${17 + r * (size + gap) + 9}" font-size="8.5" fill="var(--muted)">${lbl}</text>` : '').join('');
  let prevBln = '';
  const sumbuX = sel.filter(c => c.baris === 0).map(c => {
    const bln = c.tanggal.slice(5, 7);
    if (bln === prevBln) return '';
    prevBln = bln;
    return `<text x="${18 + c.kolom * (size + gap)}" y="10" font-size="8.5" fill="var(--muted)">${bln}</text>`;
  }).join('');

  const rects = sel.map(c => {
    const x = 18 + c.kolom * (size + gap);
    const y = 14 + c.baris * (size + gap);
    const ket = c.istirahat
      ? `${c.tanggal} · ${tr('Hari istirahat')}`
      : `${c.tanggal} · ${tr('{n} kebiasaan', { n: c.selesai })}${c.mood ? ` · ${tr(infoMood(c.mood).nama)}` : ''}`;
    return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="3" fill="${warnaLevelHeatmap(c.level)}"
      data-rt-pilih-tgl="${c.tanggal}" style="cursor:pointer;${c.tanggal === tanggalAktif ? 'stroke:var(--text);stroke-width:1.6' : ''}">
      <title>${esc(ket)}</title>
    </rect>`;
  }).join('');

  return `<div class="rt-heat-wrap">
    <svg class="rt-heat-svg" viewBox="0 0 ${W} ${H}" style="min-width:${heatMinggu === 52 ? 680 : 390}px" role="img" aria-label="${esc(tr('Peta aktivitas {n} minggu terakhir', { n: heatMinggu }))}">${sumbuX}${sumbuY}${rects}</svg>
  </div>
  <div class="rt-heat-legend">
    <span>${esc(tr('Istirahat'))}</span><span class="rt-swatch" style="background:#6A8EC2"></span>
    <span style="margin-left:8px">${esc(tr('Sedikit'))}</span>
    ${[0, 1, 2, 3, 4].map(lv => `<span class="rt-swatch" style="background:${warnaLevelHeatmap(lv)}"></span>`).join('')}
    <span>${esc(tr('Penuh'))}</span>
  </div>`;
}

function renderBarisHabit(h, data, restSet, senin) {
  const s = hitungStreakManusiawi(h, data.hariIstirahat, tanggalAktif);
  const done = h.riwayat.includes(tanggalAktif);
  const dijadwalkan = habitDijadwalkanPada(h, tanggalAktif);
  const nilaiUkur = h.progres?.[tanggalAktif] || 0;
  const dots = Array.from({ length: 7 }, (_, i) => {
    const tgl = geserTanggalISO(senin, i);
    const cls = h.riwayat.includes(tgl) ? 'on' : (restSet.has(tgl) ? 'rest' : '');
    return `<span class="rt-dot ${cls}" style="--h-c:${h.warna}" title="${esc(tgl)}"></span>`;
  }).join('');

  return `<div class="rt-habit" style="${!dijadwalkan || h.arsip ? 'opacity:.65' : ''}">
    <button type="button" class="rt-check ${done ? 'on' : ''}" style="--h-c:${h.warna}" data-rt-toggle-h="${esc(h.id)}"
      aria-label="${esc(h.nama)}" aria-pressed="${done}">${ico('i-check2')}</button>
    <div class="rt-habit-body">
      <div class="rt-habit-name" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
        <span>${esc(h.nama)}</span>
        ${h.tipe === 'hindari' ? `<span class="rt-badge-avoid">${esc(tr('Hindari'))}</span>` : ''}
        ${!dijadwalkan ? `<span class="rt-tag" style="height:20px;font-size:10.5px;padding:0 7px">${esc(tr('Libur jadwal'))}</span>` : ''}
      </div>
      <div class="rt-habit-meta">
        <span>${esc(tr('{a}/{b} minggu ini', { a: s.selesaiMingguIni, b: s.targetMingguan }))}</span>
        ${s.tercapaiMingguIni ? `<span>· ${esc(tr('Target tercapai'))}</span>` : ''}
      </div>
      <div class="rt-week-dots">${dots}</div>
    </div>
    ${h.tipe === 'ukur' && !h.arsip ? `<div class="rt-stepper">
      <button type="button" data-rt-prog="${esc(h.id)}" data-rt-delta="-1" aria-label="${esc(tr('Kurangi'))}">−</button>
      <span>${nilaiUkur}/${h.targetUkur}</span>
      <button type="button" data-rt-prog="${esc(h.id)}" data-rt-delta="1" aria-label="${esc(tr('Tambah'))}">+</button>
    </div>` : ''}
    <span class="rt-streak ${s.nilai >= 3 ? 'hot' : ''}">${ico('i-flame', 'ico-sm')} ${s.nilai} ${esc(tr(s.satuan === 'minggu' ? 'mgg' : 'hr'))}</span>
    <button type="button" class="rt-icon-btn" data-rt-arsip-h="${esc(h.id)}" title="${esc(h.arsip ? tr('Pulihkan') : tr('Arsipkan'))}" aria-label="${esc(h.arsip ? tr('Pulihkan') : tr('Arsipkan'))}">${ico('i-arch')}</button>
    <button type="button" class="rt-icon-btn" data-rt-edit-h="${esc(h.id)}" aria-label="${esc(tr('Ubah kebiasaan'))}">${ico('i-edit')}</button>
    <button type="button" class="rt-icon-btn del" data-rt-del-h="${esc(h.id)}" aria-label="${esc(tr('Hapus kebiasaan'))}">${ico('i-trash')}</button>
  </div>`;
}

function renderTabHari(data) {
  const restSet = new Set(data.hariIstirahat);
  const senin = awalMingguSeninISO(tanggalAktif);
  const aktif = data.habits.filter(h => !h.arsip);
  const arsip = data.habits.filter(h => h.arsip);

  const grupHtml = SLOT_WAKTU.map(sl => {
    const items = aktif.filter(h => (h.slot || 'kapan') === sl.id);
    if (!items.length) return '';
    return `<div class="rt-group-hdr">${esc(tr(sl.label))}</div><div class="rt-habit-list">${items.map(h => renderBarisHabit(h, data, restSet, senin)).join('')}</div>`;
  }).join('');

  return `${renderNudgeB2(data)}<section class="rt-card">
    <div class="rt-card-head">
      <div>
        <h3 class="rt-card-title">${esc(tr('Kebiasaan Fleksibel'))}</h3>
        <span class="rt-sub">${esc(tr('Terjadwal per waktu, tipe centang/terukur/hindari, dengan mode istirahat & arsip.'))}</span>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" class="rt-btn soft sm" data-rt-undo ${adaUndoRitme() ? '' : 'disabled style="opacity:.45"'}>${ico('i-undo')}</button>
        <button type="button" class="rt-btn soft sm" data-rt-redo ${adaRedoRitme() ? '' : 'disabled style="opacity:.45"'}>${ico('i-redo')}</button>
        ${arsip.length ? `<button type="button" class="rt-btn soft sm" data-rt-toggle-arsip>${esc(tampilkanArsip ? tr('Tutup Arsip') : tr('Arsip ({n})', { n: arsip.length }))}</button>` : ''}
        <button type="button" class="rt-btn primary sm" data-rt-buka-habit>${ico('i-plus')} ${esc(tr('Tambah'))}</button>
      </div>
    </div>
    ${aktif.length ? grupHtml : `<div class="rt-empty">${esc(tr('Belum ada kebiasaan. Tambahkan 1 langkah kecil untuk dimulai.'))}</div>`}
    ${tampilkanArsip && arsip.length ? `<div class="rt-group-hdr">${esc(tr('Arsip'))}</div><div class="rt-habit-list">${arsip.map(h => renderBarisHabit(h, data, restSet, senin)).join('')}</div>` : ''}
  </section>
  <section class="rt-card">
    <div class="rt-card-head">
      <h3 class="rt-card-title">${esc(tr('Heatmap Aktivitas'))}</h3>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
        <select class="rt-select" data-rt-heat-habit style="height:32px;font-size:12px" aria-label="${esc(tr('Filter kebiasaan'))}">
          <option value="semua" ${heatHabitId === 'semua' ? 'selected' : ''}>${esc(tr('Semua kebiasaan'))}</option>
          ${aktif.map(h => `<option value="${esc(h.id)}" ${heatHabitId === h.id ? 'selected' : ''}>${esc(h.nama)}</option>`).join('')}
        </select>
        <div class="rt-seg-mini">
          <button type="button" class="${heatMinggu === 26 ? 'on' : ''}" data-rt-heat-mgg="26">26</button>
          <button type="button" class="${heatMinggu === 52 ? 'on' : ''}" data-rt-heat-mgg="52">52</button>
        </div>
      </div>
    </div>
    ${renderHeatmap(data)}
  </section>`;
}

function renderTabWawasan(data) {
  const w = hitungWawasanRitme(data, tanggalHariIniISO(), 30);
  const fokusHari = bacaFokusHariIni();
  const korelasiTeks = w.selisihFokus !== null
    ? (w.selisihFokus >= 0.2
      ? tr('Dalam 30 hari terakhir, skor mood rata-ratamu +{n} lebih tinggi pada hari dengan sesi Fokus ≥ 25 menit.', { n: w.selisihFokus })
      : tr('Mood cenderung stabil antara hari dengan dan tanpa sesi Fokus panjang (selisih {n}).', { n: w.selisihFokus }))
    : tr('Lakukan beberapa check-in lagi bersama sesi Fokus di Beranda untuk melihat korelasi lokalmu.');

  const maks = Math.max(1, ...w.distribusi.map(d => d.jumlah));
  const distHtml = w.distribusi.map(d => `<div class="rt-dist-row">
    <span style="width:74px;display:inline-flex;align-items:center;gap:5px">${ico(d.ikon, 'ico-sm')} ${esc(tr(d.nama))}</span>
    <div class="rt-dist-bar"><div class="rt-dist-fill" style="width:${Math.round((d.jumlah / maks) * 100)}%;background:${d.warna}"></div></div>
    <span style="width:28px;text-align:right;font-variant-numeric:tabular-nums">${d.jumlah}</span>
  </div>`).join('');

  const korLintas = hitungKorelasiLintasModul(data, {
    dompetTerkunci: dompetKorCtx.terkunci,
    dompetData: dompetKorCtx.data,
    notes: state.notes || [],
    hariIniISO: tanggalHariIniISO(),
    fnGeser: geserTanggalISO,
    fnInfoMood: infoMood,
  });
  return `<div class="rt-kpis">
    <div class="rt-kpi"><span>${esc(tr('Check-in 30 hr'))}</span><b>${w.totalCheckIn}</b></div>
    <div class="rt-kpi"><span>${esc(tr('Rata-rata Mood'))}</span><b>${w.rataMood || '—'}/5</b></div>
    <div class="rt-kpi"><span>${esc(tr('Rata-rata Energi'))}</span><b>${w.rataEnergi || '—'}/5</b></div>
    <div class="rt-kpi"><span>${esc(tr('Fokus Hari Ini'))}</span><b>${fokusHari}m</b></div>
  </div>
  ${renderKurvaMoodEnergi(data, rentangKurva)}
  ${renderWeeklyReviewDanMilestones(data)}
  <div class="rt-insight">${ico('i-sparkle')}<span>${esc(korelasiTeks)}</span></div>
  ${renderKartuLintasModul(korLintas)}
  <div class="rt-grid-2">
    <section class="rt-card">
      <h3 class="rt-card-title">${esc(tr('Distribusi Mood (30 Hari)'))}</h3>
      ${distHtml}
    </section>
    ${renderPatternFinder(data)}
  </div>
  ${renderYearInPixels(data, yipTahun, tanggalAktif)}
  ${renderAksiBatch3()}
  ${renderKartuKeamananRitme(data, apakahRitmeTerenkripsi())}`;
}

function renderTabRiwayat(data) {
  const keys = saringRiwayatRitme(data, { cari: filterCariRt, mood: filterMoodRt, tag: filterTagRt }).slice(0, 60);
  const semuaTag = [...TAG_AKTIVITAS, ...(data.tagKustom || [])];
  const restSet = new Set(data.hariIstirahat);
  return `${renderOnThisDay(data)}<section class="rt-card">
    <div class="rt-card-head">
      <h3 class="rt-card-title">${esc(tr('Riwayat Refleksi'))}</h3>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <input type="search" class="rt-input" style="flex:1;min-width:140px;height:36px" data-rt-cari value="${esc(filterCariRt)}" placeholder="${esc(tr('Cari refleksi atau syukur…'))}">
      <select class="rt-select" style="height:36px;font-size:12.5px" data-rt-filter-mood aria-label="${esc(tr('Filter mood'))}">
        <option value="semua">${esc(tr('Semua mood'))}</option>
        ${MOOD_RITME.map(m => `<option value="${m.id}" ${filterMoodRt === m.id ? 'selected' : ''}>${esc(tr(m.nama))}</option>`).join('')}
      </select>
      <select class="rt-select" style="height:36px;font-size:12.5px" data-rt-filter-tag aria-label="${esc(tr('Filter tag'))}">
        <option value="semua">${esc(tr('Semua tag'))}</option>
        ${semuaTag.map(tg => `<option value="${esc(tg)}" ${filterTagRt === tg ? 'selected' : ''}>${esc(TAG_AKTIVITAS.includes(tg) ? tr(tg) : tg)}</option>`).join('')}
      </select>
    </div>
    ${keys.length ? keys.map(k => {
      const e = data.jurnalMood[k];
      const m = infoMood(e.mood);
      const cis = Array.isArray(e.checkins) && e.checkins.length > 1 ? e.checkins : null;
      return `<div class="rt-log-item">
        <div class="rt-log-ico" style="background:color-mix(in srgb, ${m.warna} 20%, var(--sunken));color:${m.warna}">${ico(m.ikon)}</div>
        <div class="rt-log-body">
          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <b>${esc(k)} · ${esc(tr(m.nama))} (${esc(tr('Energi {n}/5', { n: e.energi }))})</b>
            ${restSet.has(k) ? `<span class="rt-tag on">${esc(tr('Istirahat'))}</span>` : ''}
          </div>
          ${cis ? `<div class="rt-tags">${cis.map(c => `<span class="rt-tag">${esc(tr(c.slot === 'pagi' ? 'Pagi' : (c.slot === 'siang' ? 'Siang' : 'Malam')))}: ${esc(tr(infoMood(c.mood).nama))} (${c.energi}/5)</span>`).join('')}</div>` : ''}
          ${e.catatan ? `<span style="font-size:13.5px">${esc(e.catatan)}</span>` : ''}
          ${Array.isArray(e.syukur) && e.syukur.length ? `<div class="rt-sub">${esc(tr('Syukur'))}: ${esc(e.syukur.join(' · '))}</div>` : ''}
          ${e.tags.length ? `<div class="rt-tags">${e.tags.map(tg => `<span class="rt-tag">${esc(TAG_AKTIVITAS.includes(tg) ? tr(tg) : tg)}</span>`).join('')}</div>` : ''}
        </div>
      </div>`;
    }).join('') : `<div class="rt-empty">${esc(tr('Tidak ada jurnal yang cocok.'))}</div>`}
  </section>`;
}

function renderModalHabit() {
  if (!modalHabit) return '';
  const h = modalHabit;
  const hariAktif = Array.isArray(h.hariAktif) ? h.hariAktif : [];
  return `<div class="rt-modal-bg" data-rt-tutup-modal>
    <form class="rt-modal" data-rt-form="habit" role="dialog" aria-modal="true">
      <h3 class="rt-card-title">${esc(h.id ? tr('Ubah Kebiasaan') : tr('Kebiasaan Baru'))}</h3>
      <label class="rt-field">${esc(tr('Nama kebiasaan'))}
        <input type="text" class="rt-input" name="nama" value="${esc(h.nama || '')}" maxlength="48" placeholder="${esc(tr('Misal: Olahraga 20 menit'))}" required>
      </label>
      <div class="rt-field-grid">
        <label class="rt-field">${esc(tr('Waktu rutin'))}
          <select class="rt-select" name="slot">${SLOT_WAKTU.map(s => `<option value="${s.id}" ${(h.slot || 'kapan') === s.id ? 'selected' : ''}>${esc(tr(s.label))}</option>`).join('')}</select>
        </label>
        <label class="rt-field">${esc(tr('Tipe kebiasaan'))}
          <select class="rt-select" name="tipe" data-rt-modal-tipe>${TIPE_HABIT.map(tp => `<option value="${tp.id}" ${(h.tipe || 'cek') === tp.id ? 'selected' : ''}>${esc(tr(tp.label))}</option>`).join('')}</select>
        </label>
      </div>
      ${h.tipe === 'ukur' ? `<div class="rt-field-grid">
        <label class="rt-field">${esc(tr('Target harian'))}<input type="number" min="1" max="999" class="rt-input" name="targetUkur" value="${esc(h.targetUkur || 8)}" required></label>
        <label class="rt-field">${esc(tr('Satuan'))}<input type="text" class="rt-input" name="satuan" value="${esc(h.satuan || '')}" maxlength="16" placeholder="${esc(tr('gelas, menit…'))}"></label>
      </div>` : ''}
      <label class="rt-field">${esc(tr('Target per minggu (lebih manusiawi!)'))}
        <select class="rt-select" name="targetMingguan">
          ${[1, 2, 3, 4, 5, 6, 7].map(n => `<option value="${n}" ${(Number(h.targetMingguan) || 5) === n ? 'selected' : ''}>${n}× / ${esc(tr('minggu'))}${n === 7 ? ` (${esc(tr('setiap hari'))})` : ''}</option>`).join('')}
        </select>
      </label>
      <div class="rt-field">${esc(tr('Jadwal hari aktif (kosong = semua hari)'))}
        <div class="rt-days-pick">
          ${HARI_MINGGU_LIST.map(d => `<button type="button" class="rt-day-chip ${hariAktif.includes(d.n) ? 'on' : ''}" data-rt-hari-pick="${d.n}">${esc(tr(d.label))}</button>`).join('')}
        </div>
      </div>
      <div class="rt-field">${esc(tr('Warna penanda'))}
        <div class="rt-swatches">
          ${WARNA_HABIT.map(w => `<button type="button" class="rt-color-btn ${h.warna === w ? 'on' : ''}" style="background:${w}" data-rt-warna="${w}" aria-label="${w}"></button>`).join('')}
        </div>
      </div>
      <div class="rt-modal-foot">
        <button type="button" class="rt-btn soft" data-rt-tutup-btn>${esc(tr('Batal'))}</button>
        <button type="submit" class="rt-btn primary">${ico('i-check2')} ${esc(tr('Simpan'))}</button>
      </div>
    </form>
  </div>`;
}

function renderModalKunci() {
  if (!modalKunci) return '';
  const judul = {
    'kunci-baru': tr('Aktifkan Kunci Sandi'),
    'ganti-kunci': tr('Ganti Frasa Sandi'),
    nonaktif: tr('Hapus Kunci Sandi'),
    'ekspor-enc': tr('Ekspor Cadangan Terenkripsi'),
    'impor-enc': tr('Buka Cadangan Terenkripsi'),
  }[modalKunci];
  const konf = ['kunci-baru', 'ganti-kunci', 'ekspor-enc'].includes(modalKunci);
  return `<div class="rt-modal-bg" data-rt-tutup-modal>
    <form class="rt-modal" data-rt-form="${modalKunci}" role="dialog" aria-modal="true">
      <h3 class="rt-card-title">${esc(judul)}</h3>
      ${modalKunci === 'ganti-kunci' ? `<label class="rt-field">${esc(tr('Frasa sandi lama'))}<input type="password" class="rt-input" name="frasaLama" minlength="8" required></label>` : ''}
      <label class="rt-field">${esc(modalKunci === 'ganti-kunci' ? tr('Frasa sandi baru') : tr('Frasa sandi'))}<input type="password" class="rt-input" name="frasa" minlength="8" required></label>
      ${konf ? `<label class="rt-field">${esc(tr('Ulangi frasa sandi'))}<input type="password" class="rt-input" name="konfirmasi" minlength="8" required></label>` : ''}
      <div class="rt-lock-err" role="alert">${esc(pesanErrorKunci)}</div>
      <div class="rt-modal-foot">
        <button type="button" class="rt-btn soft" data-rt-tutup-btn>${esc(tr('Batal'))}</button>
        <button type="submit" class="rt-btn primary">${esc(tr('Lanjutkan'))}</button>
      </div>
    </form>
  </div>`;
}

let dariBento = '';
export function siapkanDariBento(napas) {
  dariBento = napas ? 'napas' : 'jurnal';
  if (!napas) siapkanPintasan(deteksiSlotSekarang());
}

let slotPintasan = '';
let drafDimuat = false;
export function batalkanPintasan() { slotPintasan = ''; dariBento = ''; }
export function siapkanPintasan(id) {
  if (!['pagi','siang','malam'].includes(id)) return false;
  slotPintasan = id;
  return true;
}

// Jalankan sekali, hanya sesudah pemeriksaan kunci dan tanpa menulis jurnal.
function bukaRutinitas(data) {
  const tujuan = slotPintasan;
  batalkanPintasan();
  const hari = tanggalHariIniISO();
  if (hari !== tanggalAktif || tujuan !== slotCheckIn) {
    const entri = data.jurnalMood[tanggalAktif];
    const ci = entri?.checkins?.find(c => c.slot === slotCheckIn);
    const berubah = drafMood !== (ci?.mood || '') || drafEnergi !== (ci?.energi ?? 3) ||
      drafCatatan !== (ci?.catatan || '') || JSON.stringify(drafTags) !== JSON.stringify(ci?.tags || []) ||
      JSON.stringify(normalisasiSyukur(drafSyukur)) !== JSON.stringify(normalisasiSyukur(entri?.syukur));
    if (drafDimuat && berubah && !window.confirm(tr('Buang draf check-in dan buka rutinitas pilihan?'))) return;
    tanggalAktif = hari;
    slotCheckIn = tujuan;
    siapkanDrafDariSlot(data);
  }
  tabAktif = 'hari';
}

export function renderRitme() {
  if (apakahRitmeTerkunci()) {
    return `<div class="rt-root" id="rt-root">${renderLayarTerkunci()}</div>`;
  }
  const data = muatRitme();
  const tujuan = dariBento;
  dariBento = '';
  if (slotPintasan) bukaRutinitas(data);
  if (tujuan === 'napas') {
    hentikanTimerNapas();
    napasState = { mode:'box', faseIdx:0, sisa:MODE_NAPAS.box.fase[0].detik, berjalan:false };
  } else if (tujuan === 'jurnal') {
    requestAnimationFrame(() => document.querySelector('#rt-root [data-rt-catatan]')?.focus());
  }
  drafDimuat = true;
  pemicuAutoLock();
  if (dasarDraf === tandaDraf() && waktuDraf !== data.jurnalMood[tanggalAktif]?.waktu) {
    siapkanDrafDariSlot(data);
  }
  const sedangIstirahat = data.hariIstirahat.includes(tanggalAktif);
  const cisHari = data.jurnalMood[tanggalAktif]?.checkins || [];
  const semuaTag = [...TAG_AKTIVITAS, ...(data.tagKustom || [])];
  const isiTab = tabAktif === 'wawasan' ? renderTabWawasan(data)
    : (tabAktif === 'riwayat' ? renderTabRiwayat(data) : renderTabHari(data));

  return `<div class="rt-root" id="rt-root">
    <section class="rt-hero">
      <div class="rt-hero-head">
        <div>
          <h2 class="rt-title">${esc(tr('Check-in 5 Detik'))}</h2>
          <p class="rt-sub">${esc(tanggalAktif === tanggalHariIniISO() ? tr('Bagaimana rasamu hari ini?') : tr('Mencatat untuk tanggal {tgl}', { tgl: tanggalAktif }))}</p>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <button type="button" class="rt-icon-btn" data-rt-geser-tgl="-1" aria-label="${esc(tr('Hari sebelumnya'))}">‹</button>
          <button type="button" class="rt-icon-btn" data-rt-geser-tgl="1" aria-label="${esc(tr('Hari berikutnya'))}">›</button>
          <button type="button" class="rt-btn ${sedangIstirahat ? 'rest-on' : 'soft'} sm" data-rt-rest-toggle>
            ${ico('i-zen')} ${esc(sedangIstirahat ? tr('Hari Istirahat Aktif') : tr('Mode Istirahat'))}
          </button>
          ${apakahRitmeTerenkripsi() ? `<button type="button" class="rt-icon-btn" data-rt-kunci-sekarang aria-label="${esc(tr('Kunci Ritme'))}">${ico('i-lock')}</button>` : ''}
        </div>
      </div>

      <div class="rt-slot-tabs" role="tablist" aria-label="${esc(tr('Waktu check-in'))}">
        ${['pagi', 'siang', 'malam'].map(sl => {
          const terisi = cisHari.some(c => c.slot === sl);
          return `<button type="button" role="tab" aria-selected="${slotCheckIn === sl}" class="rt-slot-pill ${slotCheckIn === sl ? 'on' : ''}" data-rt-slot="${sl}">
            ${terisi ? '<span class="rt-slot-dot"></span>' : ''}${esc(tr(sl === 'pagi' ? 'Pagi' : (sl === 'siang' ? 'Siang' : 'Malam')))}
          </button>`;
        }).join('')}
      </div>

      <div class="rt-mood-grid" role="group" aria-label="${esc(tr('Pilih mood'))}">
        ${MOOD_RITME.map(m => `<button type="button" class="rt-mood-btn ${drafMood === m.id ? 'on' : ''}" style="--mood-c:${m.warna}"
          data-rt-mood="${m.id}" aria-pressed="${drafMood === m.id}">
          ${ico(m.ikon)}<span>${esc(tr(m.nama))}</span>
        </button>`).join('')}
      </div>

      <div class="rt-energy-row">
        <span class="rt-energy-label">${esc(tr('Energi'))}</span>
        <div class="rt-energy-pills" role="group" aria-label="${esc(tr('Tingkat energi 1 sampai 5'))}">
          ${[1, 2, 3, 4, 5].map(n => `<button type="button" class="rt-energy-pill ${(drafEnergi || 3) === n ? 'on' : ''}" data-rt-energi="${n}">${n}</button>`).join('')}
        </div>
      </div>

      <div class="rt-tags">
        ${semuaTag.map(tg => {
          const isKustom = !TAG_AKTIVITAS.includes(tg);
          if (!isKustom) {
            return `<button type="button" class="rt-tag ${drafTags.includes(tg) ? 'on' : ''}" data-rt-tag="${esc(tg)}">${esc(tr(tg))}</button>`;
          }
          return `<span class="rt-tag-wrap ${drafTags.includes(tg) ? 'on' : ''}">
            <button type="button" class="rt-tag-main" data-rt-tag="${esc(tg)}">${esc(tg)}</button>
            <button type="button" class="rt-tag-del" data-rt-del-tag="${esc(tg)}" aria-label="${esc(tr('Hapus'))}">×</button>
          </span>`;
        }).join('')}
        <span class="rt-add-tag-row">
          <input type="text" class="rt-input" style="height:30px;width:110px;font-size:12px;border-radius:999px;padding:0 10px" data-rt-tag-baru value="${esc(tagBaruTeks)}" placeholder="+ ${esc(tr('Tag baru'))}" maxlength="24">
          <button type="button" class="rt-tag" data-rt-tambah-tag aria-label="${esc(tr('Tambah tag'))}">+</button>
        </span>
      </div>

      <form style="display:flex;flex-direction:column;gap:8px" data-rt-form="checkin">
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <input type="text" class="rt-input" style="flex:1;min-width:180px" name="catatan" data-rt-catatan
            value="${esc(drafCatatan)}" maxlength="280" placeholder="${esc(tr(pilihPromptRefleksi(drafMood, slotCheckIn)))}">
          <button type="submit" class="rt-btn primary">${ico('i-check2')} ${esc(tr('Simpan Check-in'))}</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <button type="button" class="rt-btn soft sm" data-rt-toggle-syukur>${ico('i-heart')} ${esc(bukaSyukur ? tr('Tutup Syukur') : tr('Jurnal Syukur (3 baris)'))}</button>
          <button type="button" class="rt-btn soft sm" data-rt-buka-napas>${ico('i-zen')} ${esc(tr('Napas'))}</button>
          <button type="button" class="rt-btn soft sm" data-rt-ke-catatan>${ico('i-book')} ${esc(tr('Lanjutkan ke Catatan'))}</button>
        </div>
        ${bukaSyukur ? `<div class="rt-syukur-box">
          ${[0, 1, 2].map(i => `<input type="text" class="rt-input" style="height:34px;font-size:12.5px" data-rt-syukur="${i}" value="${esc(drafSyukur[i] || '')}" maxlength="140" placeholder="${esc(tr('Hal yang disyukuri #{n}…', { n: i + 1 }))}">`).join('')}
        </div>` : ''}
      </form>
      <input type="file" accept=".json,application/json" id="rt-file-json" style="display:none">
    </section>

    <nav class="rt-tabs" role="tablist" aria-label="${esc(tr('Navigasi Ritme'))}">
      <button type="button" role="tab" aria-selected="${tabAktif === 'hari'}" class="rt-tab ${tabAktif === 'hari' ? 'on' : ''}" data-rt-tab="hari">${esc(tr('Kebiasaan'))}</button>
      <button type="button" role="tab" aria-selected="${tabAktif === 'wawasan'}" class="rt-tab ${tabAktif === 'wawasan' ? 'on' : ''}" data-rt-tab="wawasan">${esc(tr('Wawasan'))}</button>
      <button type="button" role="tab" aria-selected="${tabAktif === 'riwayat'}" class="rt-tab ${tabAktif === 'riwayat' ? 'on' : ''}" data-rt-tab="riwayat">${esc(tr('Riwayat'))}</button>
    </nav>

    ${isiTab}
    ${renderModalHabit()}
    ${renderModalKunci()}
    ${renderModalNapas(napasState)}
  </div>`;
}

function segarkan() {
  const root = document.getElementById('rt-root');
  if (!root) return;
  const wrap = root.parentElement;
  if (wrap) wrap.innerHTML = renderRitme();
}

export function tanganiKembaliRitme() {
  if (modalHabit || modalKunci || napasState) {
    hentikanTimerNapas(); napasState = null; modalHabit = null; modalKunci = null; pesanErrorKunci = ''; segarkan(); return true;
  }
  return false;
}

export function ambilKonteksRitme() {
  if (apakahRitmeTerkunci()) {
    return { modul: 'ritme', namaModul: 'Ritme Harian', terkunci: true };
  }
  const d = muatRitme();
  const aktif = (d?.habits || []).filter(h => !h.arsip);
  const selesai = aktif.filter(h => (h.riwayat || []).includes(tanggalAktif)).length;
  return {
    modul: 'ritme',
    namaModul: 'Ritme Harian',
    terkunci: false,
    tab: tabAktif,
    modal: napasState ? 'napas' : (modalHabit ? 'kebiasaan' : (modalKunci ? 'kunci' : '')),
    state: {
      tanggal: tanggalAktif,
      slot: slotCheckIn,
      kebiasaan: `${selesai}/${aktif.length}`,
      ...(drafMood ? { drafMood, energi: drafEnergi || 3 } : {}),
    },
    chips: [
      { id: 'rt-ringkas', label: 'Ringkas Ritme', prompt: 'Bagaimana ritme mood dan kebiasaanku 7 hari terakhir?' },
      { id: 'rt-catat', label: 'Check-in cepat', prompt: 'Catat ritme: tenang 4 ', kirimLangsung: false },
      {
        id: 'rt-napas',
        label: 'Panduan Napas',
        jalankan: () => {
          napasState = { mode: 'box', faseIdx: 0, sisa: MODE_NAPAS.box.fase[0].detik, berjalan: false };
          segarkan();
          return 'Membuka latihan Napas Box di Ritme Harian.';
        },
      },
    ],
  };
}

export function pasangEventRitme() {
  if (dipasang) return;
  dipasang = true;

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && apakahRitmeTerenkripsi() && !apakahRitmeTerkunci()) {
      const d = muatRitme();
      if (d?.autoLockMenit > 0 && kunciUlangRitme()) segarkan();
    }
  });

  document.addEventListener('input', e => {
    if (e.target?.matches?.('[data-rt-catatan]')) drafCatatan = e.target.value;
    if (e.target?.matches?.('[data-rt-tag-baru]')) tagBaruTeks = e.target.value;
    if (e.target?.matches?.('[data-rt-syukur]')) {
      const idx = Number(e.target.dataset.rtSyukur);
      if (idx >= 0 && idx < 3) drafSyukur[idx] = e.target.value;
    }
    if (e.target?.matches?.('[data-rt-cari]')) {
      filterCariRt = e.target.value;
      const pos = e.target.selectionStart;
      segarkan();
      const inp = document.querySelector('[data-rt-cari]');
      if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch {} }
    }
  });

  document.addEventListener('change', async e => {
    const root = e.target?.closest?.('#rt-root');
    if (!root) return;
    pemicuAutoLock();
    if (e.target.matches('[data-rt-heat-habit]')) { heatHabitId = e.target.value; segarkan(); return; }
    if (e.target.matches('[data-rt-filter-mood]')) { filterMoodRt = e.target.value; segarkan(); return; }
    if (e.target.matches('[data-rt-filter-tag]')) { filterTagRt = e.target.value; segarkan(); return; }
    if (e.target.id === 'rt-file-csv') {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      const teks = await f.text();
      const daftar = imporRitmeDariCsv(teks);
      if (!daftar.length) { toast(tr('Tidak ada baris CSV Ritme yang valid.')); return; }
      const n = imporEntriMoodBatch(daftar);
      segarkan(); toastDenganUndo(tr('{n} check-in diimpor dari CSV.', { n }));
      return;
    }
    if (e.target.matches('[data-rt-modal-tipe]') && modalHabit) {
      const form = e.target.closest('form');
      if (form) {
        modalHabit.nama = form.nama?.value ?? modalHabit.nama;
        modalHabit.slot = form.slot?.value || modalHabit.slot;
        modalHabit.targetMingguan = Number(form.targetMingguan?.value) || modalHabit.targetMingguan;
        if (form.targetUkur) modalHabit.targetUkur = Number(form.targetUkur.value) || modalHabit.targetUkur;
        if (form.satuan) modalHabit.satuan = form.satuan.value;
      }
      modalHabit.tipe = e.target.value;
      segarkan(); return;
    }
    if (e.target.matches('[data-rt-autolock]')) {
      const d = muatRitme();
      if (d) { d.autoLockMenit = Number(e.target.value) || 0; simpanRitme(d); pemicuAutoLock(); toast(tr('Pengaturan kunci otomatis disimpan.')); }
      return;
    }
    if (e.target.id === 'rt-file-json') {
      const f = e.target.files?.[0]; e.target.value = '';
      if (!f) return;
      const teks = await f.text();
      if (await cekCadanganRitmeTerenkripsi(teks)) {
        pendingImporTeks = teks; pesanErrorKunci = ''; modalKunci = 'impor-enc'; segarkan(); return;
      }
      try { await pulihkanCadanganRitme(teks); segarkan(); toast(tr('Cadangan Ritme berhasil dipulihkan.')); }
      catch { toast(tr('Berkas JSON tidak valid.')); }
    }
  });

  document.addEventListener('click', async e => {
    const root = e.target?.closest?.('#rt-root');
    if (!root) return;
    pemicuAutoLock();
    const t = e.target;

    if (t.matches('[data-rt-tutup-modal]') || t.closest('[data-rt-tutup-btn]')) {
      hentikanTimerNapas(); napasState = null; modalHabit = null; modalKunci = null; pesanErrorKunci = ''; pendingImporTeks = ''; segarkan(); return;
    }
    if (t.closest('[data-rt-toggle-syukur]')) { bukaSyukur = !bukaSyukur; segarkan(); return; }
    if (t.closest('[data-rt-buka-napas]')) {
      napasState = { mode: 'box', faseIdx: 0, sisa: MODE_NAPAS.box.fase[0].detik, berjalan: false };
      segarkan(); return;
    }
    const modeNapasBtn = t.closest('[data-rt-napas-mode]');
    if (modeNapasBtn && napasState) {
      const m = MODE_NAPAS[modeNapasBtn.dataset.rtNapasMode] || MODE_NAPAS.box;
      napasState = { mode: m.id, faseIdx: 0, sisa: m.fase[0].detik, berjalan: false };
      hentikanTimerNapas(); segarkan(); return;
    }
    if (t.closest('[data-rt-napas-toggle]') && napasState) {
      napasState.berjalan = !napasState.berjalan;
      if (napasState.berjalan) mulaiTimerNapas(); else hentikanTimerNapas();
      segarkan(); return;
    }
    if (t.closest('[data-rt-napas-ambience]')) {
      const { toggleAmbienceJenis } = await import('../notes/ambience-jembatan.js?v=20261216024527');
      toggleAmbienceJenis('cokelat');
      toast(tr('Suara hujan diaktifkan / dijeda.')); return;
    }
    if (t.closest('[data-rt-ke-catatan]')) {
      const judul = `Refleksi ${tanggalAktif}${drafMood ? ` · ${tr(infoMood(drafMood).nama)}` : ''}`;
      const blok = [makeBlock({ type: 'paragraph', content: drafCatatan || pilihPromptRefleksi(drafMood, slotCheckIn) })];
      const sy = normalisasiSyukur(drafSyukur);
      if (sy.length) {
        blok.push(makeBlock({ type: 'heading', content: tr('Jurnal Syukur'), meta: { level: 2 } }));
        for (const s of sy) blok.push(makeBlock({ type: 'paragraph', content: `• ${s}` }));
      }
      const note = makeNote({ title: judul, blocks: blok, tagsManual: ['ritme'] });
      state.notes.unshift(note);
      save();
      toast(tr('Refleksi dikirim ke Catatan Hara.')); return;
    }
    if (t.closest('[data-rt-salin-md]')) {
      const md = eksporRingkasanMingguanMd(muatRitme(), tanggalHariIniISO(), geserTanggalISO, infoMood);
      try { await navigator.clipboard.writeText(md); toast(tr('Ringkasan mingguan (Markdown) disalin.')); }
      catch { toast(tr('Gagal menyalin ke papan klip.')); }
      return;
    }
    if (t.closest('[data-rt-md-catatan]')) {
      const md = eksporRingkasanMingguanMd(muatRitme(), tanggalHariIniISO(), geserTanggalISO, infoMood);
      const lines = md.split('\n').filter(Boolean);
      const blok = lines.slice(1).map(l => makeBlock({ type: 'paragraph', content: l.replace(/^\-\s*/, '• ').replace(/\*\*/g, '') }));
      state.notes.unshift(makeNote({ title: `Ringkasan Ritme · ${tanggalHariIniISO()}`, blocks: blok, tagsManual: ['ritme'] }));
      save();
      toast(tr('Ringkasan mingguan dikirim ke Catatan Hara.')); return;
    }
    if (t.closest('[data-rt-impor-csv-btn]')) {
      document.getElementById('rt-file-csv')?.click(); return;
    }
    const saranBtn = t.closest('[data-rt-terap-saran]');
    if (saranBtn) {
      ubahHabit(saranBtn.dataset.rtTerapSaran, { targetMingguan: Number(saranBtn.dataset.rtSaranTarget) || 3 });
      segarkan(); toastDenganUndo(tr('Target kebiasaan disesuaikan.')); return;
    }
    const delTag = t.closest('[data-rt-del-tag]');
    if (delTag) {
      e.stopPropagation();
      const tg = delTag.dataset.rtDelTag;
      hapusTagKustom(tg);
      drafTags = drafTags.filter(x => x !== tg);
      segarkan(); return;
    }
    if (t.closest('[data-rt-tambah-tag]')) {
      if (tambahTagKustom(tagBaruTeks)) { drafTags.push(tagBaruTeks.trim()); tagBaruTeks = ''; segarkan(); toast(tr('Tag ditambahkan.')); }
      return;
    }
    const tabBtn = t.closest('[data-rt-tab]');
    if (tabBtn) {
      tabAktif = tabBtn.dataset.rtTab;
      if (tabAktif === 'wawasan' && !dompetKorCtx.siap) {
        muatKonteksDompet().then(() => { if (tabAktif === 'wawasan') segarkan(); });
      }
      segarkan(); return;
    }
    const slotBtn = t.closest('[data-rt-slot]');
    if (slotBtn) { slotCheckIn = slotBtn.dataset.rtSlot; siapkanDrafDariSlot(muatRitme()); segarkan(); return; }
    const moodBtn = t.closest('[data-rt-mood]');
    if (moodBtn) { drafMood = moodBtn.dataset.rtMood; segarkan(); return; }
    const enBtn = t.closest('[data-rt-energi]');
    if (enBtn) { drafEnergi = Number(enBtn.dataset.rtEnergi); segarkan(); return; }
    const tagBtn = t.closest('[data-rt-tag]');
    if (tagBtn) {
      const tg = tagBtn.dataset.rtTag;
      const i = drafTags.indexOf(tg);
      if (i >= 0) drafTags.splice(i, 1); else drafTags.push(tg);
      segarkan(); return;
    }
    const geserBtn = t.closest('[data-rt-geser-tgl]');
    if (geserBtn) {
      const baru = geserTanggalISO(tanggalAktif, Number(geserBtn.dataset.rtGeserTgl));
      if (baru <= tanggalHariIniISO()) { tanggalAktif = baru; siapkanDrafDariSlot(muatRitme()); segarkan(); }
      return;
    }
    const pilihTgl = t.closest('[data-rt-pilih-tgl]');
    if (pilihTgl) { tanggalAktif = pilihTgl.dataset.rtPilihTgl; siapkanDrafDariSlot(muatRitme()); segarkan(); return; }
    if (t.closest('[data-rt-rest-toggle]')) {
      const aktif = toggleHariIstirahat(tanggalAktif); segarkan();
      toastDenganUndo(aktif ? tr('Hari istirahat aktif — streak tetap aman.') : tr('Hari istirahat dinonaktifkan.'));
      return;
    }
    if (t.closest('[data-rt-toggle-arsip]')) { tampilkanArsip = !tampilkanArsip; segarkan(); return; }
    const progBtn = t.closest('[data-rt-prog]');
    if (progBtn) { ubahProgresHabit(progBtn.dataset.rtProg, Number(progBtn.dataset.rtDelta), tanggalAktif); segarkan(); return; }
    const toggleH = t.closest('[data-rt-toggle-h]');
    if (toggleH) { toggleHabitTanggal(toggleH.dataset.rtToggleH, tanggalAktif); segarkan(); return; }
    const arsipBtn = t.closest('[data-rt-arsip-h]');
    if (arsipBtn) {
      const h = muatRitme().habits.find(x => x.id === arsipBtn.dataset.rtArsipH);
      if (h) { arsipHabit(h.id, !h.arsip); segarkan(); toastDenganUndo(h.arsip ? tr('Kebiasaan dipulihkan.') : tr('Kebiasaan diarsipkan.')); }
      return;
    }
    if (t.closest('[data-rt-buka-habit]')) {
      modalHabit = { nama: '', slot: 'pagi', tipe: 'cek', targetUkur: 8, satuan: 'gelas', targetMingguan: 5, hariAktif: [], warna: WARNA_HABIT[0] };
      segarkan(); return;
    }
    const editH = t.closest('[data-rt-edit-h]');
    if (editH) {
      const h = muatRitme().habits.find(x => x.id === editH.dataset.rtEditH);
      if (h) { modalHabit = { ...h, hariAktif: [...(h.hariAktif || [])] }; segarkan(); }
      return;
    }
    const delH = t.closest('[data-rt-del-h]');
    if (delH) { hapusHabit(delH.dataset.rtDelH); segarkan(); toastDenganUndo(tr('Kebiasaan dihapus.')); return; }
    const hariPick = t.closest('[data-rt-hari-pick]');
    if (hariPick && modalHabit) {
      const form = hariPick.closest('form');
      if (form) {
        modalHabit.nama = form.nama.value;
        modalHabit.slot = form.slot.value;
        modalHabit.targetMingguan = Number(form.targetMingguan.value);
        if (form.targetUkur) modalHabit.targetUkur = Number(form.targetUkur.value) || modalHabit.targetUkur;
        if (form.satuan) modalHabit.satuan = form.satuan.value;
      }
      const n = Number(hariPick.dataset.rtHariPick);
      const arr = modalHabit.hariAktif || [];
      const i = arr.indexOf(n);
      if (i >= 0) arr.splice(i, 1); else arr.push(n);
      modalHabit.hariAktif = arr.sort((a, b) => a - b);
      segarkan(); return;
    }
    const warnaBtn = t.closest('[data-rt-warna]');
    if (warnaBtn && modalHabit) {
      const form = warnaBtn.closest('form');
      if (form) {
        modalHabit.nama = form.nama.value;
        modalHabit.slot = form.slot.value;
        modalHabit.targetMingguan = Number(form.targetMingguan.value);
        if (form.targetUkur) modalHabit.targetUkur = Number(form.targetUkur.value) || modalHabit.targetUkur;
        if (form.satuan) modalHabit.satuan = form.satuan.value;
      }
      modalHabit.warna = warnaBtn.dataset.rtWarna; segarkan(); return;
    }
    const hmBtn = t.closest('[data-rt-heat-mgg]');
    if (hmBtn) { heatMinggu = Number(hmBtn.dataset.rtHeatMgg) === 52 ? 52 : 26; segarkan(); return; }
    const rentBtn = t.closest('[data-rt-rentang]');
    if (rentBtn) { rentangKurva = Number(rentBtn.dataset.rtRentang); segarkan(); return; }
    const yipBtn = t.closest('[data-rt-yip-geser]');
    if (yipBtn) { yipTahun += Number(yipBtn.dataset.rtYipGeser); segarkan(); return; }

    if (t.closest('[data-rt-undo]')) { if (urungkanAksiRitme()) { segarkan(); toast(tr('Aksi diurungkan.')); } return; }
    if (t.closest('[data-rt-redo]')) { if (ulangiAksiRitme()) { segarkan(); toast(tr('Aksi diulangi.')); } return; }
    if (t.closest('[data-rt-kunci-sekarang]')) { kunciUlangRitme(); pesanErrorKunci = ''; segarkan(); toast(tr('Ritme dikunci.')); return; }
    if (t.closest('[data-rt-buka-kunci-baru]')) { pesanErrorKunci = ''; modalKunci = 'kunci-baru'; segarkan(); return; }
    if (t.closest('[data-rt-buka-ganti-kunci]')) { pesanErrorKunci = ''; modalKunci = 'ganti-kunci'; segarkan(); return; }
    if (t.closest('[data-rt-buka-nonaktif]')) { pesanErrorKunci = ''; modalKunci = 'nonaktif'; segarkan(); return; }
    if (t.closest('[data-rt-buka-ekspor-enc]')) { pesanErrorKunci = ''; modalKunci = 'ekspor-enc'; segarkan(); return; }
    if (t.closest('[data-rt-impor-json-btn]')) { document.getElementById('rt-file-json')?.click(); return; }
    if (t.closest('[data-rt-ekspor-csv]')) {
      await simpanBerkasPerangkat(`hara-ritme-${tanggalHariIniISO()}.csv`, eksporRitmeCsv(muatRitme()), 'text/csv;charset=utf-8');
      toast(tr('CSV Ritme diekspor.')); return;
    }
    if (t.closest('[data-rt-ekspor-json]')) {
      await simpanBerkasPerangkat(`hara-ritme-${tanggalHariIniISO()}.json`, JSON.stringify(muatRitme(), null, 2), 'application/json');
      toast(tr('Cadangan JSON Ritme diekspor.'));
    }
  });

  document.addEventListener('submit', async e => {
    const form = e.target;
    if (!form?.matches?.('[data-rt-form]')) return;
    e.preventDefault();
    const j = form.dataset.rtForm;

    if (j === 'buka-kunci') {
      try { pesanErrorKunci = ''; await bukaKunciRitme(form.frasa.value); segarkan(); }
      catch { pesanErrorKunci = tr('Frasa sandi salah atau data rusak.'); segarkan(); }
      return;
    }
    if (['kunci-baru', 'ganti-kunci', 'ekspor-enc'].includes(j)) {
      if (form.frasa.value !== form.konfirmasi.value) { pesanErrorKunci = tr('Konfirmasi frasa sandi tidak cocok.'); segarkan(); return; }
      try {
        pesanErrorKunci = '';
        if (j === 'kunci-baru') { await aktifkanKunciRitme(form.frasa.value); modalKunci = null; segarkan(); toast(tr('Ritme sekarang terenkripsi AES-GCM 256-bit.')); }
        else if (j === 'ganti-kunci') { await gantiFrasaKunciRitme(form.frasaLama.value, form.frasa.value); modalKunci = null; segarkan(); toast(tr('Frasa sandi Ritme diperbarui.')); }
        else {
          const pkg = await eksporCadanganRitmeTerenkripsi(form.frasa.value);
          await simpanBerkasPerangkat(`hara-ritme-${tanggalHariIniISO()}.hara.json`, pkg, 'application/json');
          modalKunci = null; segarkan(); toast(tr('Cadangan JSON terenkripsi diekspor.'));
        }
      } catch (err) { pesanErrorKunci = err?.message || tr('Operasi keamanan gagal.'); segarkan(); }
      return;
    }
    if (j === 'nonaktif') {
      try { pesanErrorKunci = ''; await nonaktifkanKunciRitme(form.frasa.value); modalKunci = null; segarkan(); toast(tr('Kunci sandi Ritme dinonaktifkan.')); }
      catch { pesanErrorKunci = tr('Frasa sandi salah.'); segarkan(); }
      return;
    }
    if (j === 'impor-enc') {
      try { pesanErrorKunci = ''; await pulihkanCadanganRitme(pendingImporTeks, form.frasa.value); pendingImporTeks = ''; modalKunci = null; segarkan(); toast(tr('Cadangan terenkripsi berhasil dipulihkan.')); }
      catch { pesanErrorKunci = tr('Frasa sandi salah atau data rusak.'); segarkan(); }
      return;
    }
    if (j === 'checkin') {
      if (!drafMood) { toast(tr('Pilih salah satu mood terlebih dulu.')); return; }
      simpanCheckInMood({
        tanggal: tanggalAktif, slot: slotCheckIn, mood: drafMood,
        energi: drafEnergi || 3, catatan: form.catatan?.value || drafCatatan,
        tags: [...drafTags], syukur: normalisasiSyukur(drafSyukur),
      });
      siapkanDrafDariSlot(muatRitme());
      segarkan(); toastDenganUndo(tr('Check-in tersimpan — terima kasih sudah menyapa diri sendiri.'));
      return;
    }
    if (j === 'habit') {
      const payload = {
        nama: form.nama.value,
        slot: form.slot.value,
        tipe: form.tipe.value,
        targetUkur: Number(form.targetUkur?.value) || 1,
        satuan: form.satuan?.value || '',
        targetMingguan: Number(form.targetMingguan.value) || 5,
        hariAktif: modalHabit?.hariAktif || [],
        warna: modalHabit?.warna || WARNA_HABIT[0],
      };
      if (modalHabit?.id) ubahHabit(modalHabit.id, payload);
      else tambahHabit(payload);
      modalHabit = null; segarkan(); toastDenganUndo(tr('Kebiasaan disimpan.'));
    }
  });

  /* Batch 3 #14: Pintasan keyboard (1–5 pilih mood, Alt+S simpan check-in) */
  document.addEventListener('keydown', e => {
    const view = document.querySelector('.rt-wrap');
    if (!view || apakahRitmeTerkunci() || modalHabit || modalKunci || napasState) return;
    const tag = (e.target?.tagName || '').toUpperCase();
    const diInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable;
    if (e.altKey && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      if (!drafMood) { toast(tr('Pilih salah satu mood terlebih dulu.')); return; }
      simpanCheckInMood({
        tanggal: tanggalAktif, slot: slotCheckIn, mood: drafMood,
        energi: drafEnergi || 3, catatan: drafCatatan, tags: [...drafTags], syukur: normalisasiSyukur(drafSyukur),
      });
      segarkan(); toastDenganUndo(tr('Check-in tersimpan — terima kasih sudah menyapa diri sendiri.'));
      return;
    }
    if (!diInput && !e.ctrlKey && !e.metaKey && !e.altKey && /^[1-5]$/.test(e.key)) {
      const m = MOOD_RITME[Number(e.key) - 1];
      if (m) { drafMood = m.id; segarkan(); }
    }
  });
}
