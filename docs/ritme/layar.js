/* Ritme Harian — Layar Kebiasaan Fleksibel & Jurnal Mood (100% offline).
   - Check-in 5 detik: Mood + Energi 1-5 + Tag aktivitas + 1 baris refleksi
   - Streak manusiawi: target fleksibel 1..7x/minggu + Mode Hari Istirahat/Sakit
   - Heatmap SVG 26 minggu + Wawasan korelasi lokal (termasuk sesi Fokus Beranda!)
   - Sinkron dua arah dengan Beranda Bento (mood & habit dots). */

import { esc } from '../core/dom.js?v=20261215135429';
import { t as tr } from '../core/i18n.js?v=20261215135429';
import { toast } from '../core/toast.js?v=20261215135429';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261215135429';
import {
  MOOD_RITME, TAG_AKTIVITAS, WARNA_HABIT,
  infoMood, tanggalHariIniISO, geserTanggalISO, awalMingguSeninISO,
  hitungStreakManusiawi, bangunHeatmapRitme, hitungWawasanRitme, eksporRitmeCsv,
} from './logika.js?v=20261215135429';
import {
  muatRitme, simpanCheckInMood, toggleHabitTanggal, toggleHariIstirahat,
  tambahHabit, ubahHabit, hapusHabit, bacaFokusHariIni,
} from './simpan.js?v=20261215135429';

let tabAktif = 'hari';
let tanggalAktif = tanggalHariIniISO();
let drafMood = '';
let drafEnergi = 0;
let drafCatatan = '';
let drafTags = [];
let modalHabit = null; // null | { id?, nama, targetMingguan, warna }
let dipasang = false;

const ico = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

function siapkanDrafDariTanggal(data) {
  const e = data.jurnalMood[tanggalAktif];
  if (e) {
    drafMood = e.mood;
    drafEnergi = e.energi;
    drafCatatan = e.catatan;
    drafTags = [...e.tags];
  } else {
    drafMood = '';
    drafEnergi = 3;
    drafCatatan = '';
    drafTags = [];
  }
}

function warnaLevelHeatmap(level) {
  if (level === -1) return '#6A8EC2';
  if (level === 1) return 'color-mix(in srgb, var(--accent) 28%, var(--sunken))';
  if (level === 2) return 'color-mix(in srgb, var(--accent) 52%, var(--sunken))';
  if (level === 3) return 'color-mix(in srgb, var(--accent) 76%, var(--sunken))';
  if (level >= 4) return 'var(--accent)';
  return 'var(--sunken)';
}

function renderHeatmap(data) {
  const sel = bangunHeatmapRitme(data, tanggalHariIniISO(), 26);
  const size = 12, gap = 3, cols = 26;
  const W = cols * (size + gap) + 4;
  const H = 7 * (size + gap) + 4;
  const rects = sel.map(c => {
    const x = 2 + c.kolom * (size + gap);
    const y = 2 + c.baris * (size + gap);
    const ket = c.istirahat
      ? `${c.tanggal} · ${tr('Hari istirahat')}`
      : `${c.tanggal} · ${tr('{n} kebiasaan', { n: c.selesai })}${c.mood ? ` · ${tr(infoMood(c.mood).nama)}` : ''}`;
    return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="3" fill="${warnaLevelHeatmap(c.level)}"
      data-rt-pilih-tgl="${c.tanggal}" style="cursor:pointer;${c.tanggal === tanggalAktif ? 'stroke:var(--text);stroke-width:1.6' : ''}">
      <title>${esc(ket)}</title>
    </rect>`;
  }).join('');

  return `<div class="rt-heat-wrap">
    <svg class="rt-heat-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(tr('Peta aktivitas 6 bulan terakhir'))}">${rects}</svg>
  </div>
  <div class="rt-heat-legend">
    <span>${esc(tr('Istirahat'))}</span><span class="rt-swatch" style="background:#6A8EC2"></span>
    <span style="margin-left:8px">${esc(tr('Sedikit'))}</span>
    ${[0, 1, 2, 3, 4].map(lv => `<span class="rt-swatch" style="background:${warnaLevelHeatmap(lv)}"></span>`).join('')}
    <span>${esc(tr('Penuh'))}</span>
  </div>`;
}

function renderTabHari(data) {
  const restSet = new Set(data.hariIstirahat);
  const senin = awalMingguSeninISO(tanggalAktif);
  const barisHabit = data.habits.map(h => {
    const s = hitungStreakManusiawi(h, data.hariIstirahat, tanggalAktif);
    const done = h.riwayat.includes(tanggalAktif);
    const dots = Array.from({ length: 7 }, (_, i) => {
      const tgl = geserTanggalISO(senin, i);
      const cls = h.riwayat.includes(tgl) ? 'on' : (restSet.has(tgl) ? 'rest' : '');
      return `<span class="rt-dot ${cls}" style="--h-c:${h.warna}" title="${esc(tgl)}"></span>`;
    }).join('');
    return `<div class="rt-habit">
      <button type="button" class="rt-check ${done ? 'on' : ''}" style="--h-c:${h.warna}" data-rt-toggle-h="${esc(h.id)}"
        aria-label="${esc(h.nama)}" aria-pressed="${done}">${ico('i-check2')}</button>
      <div class="rt-habit-body">
        <div class="rt-habit-name">${esc(h.nama)}</div>
        <div class="rt-habit-meta">
          <span>${esc(tr('{a}/{b} minggu ini', { a: s.selesaiMingguIni, b: s.targetMingguan }))}</span>
          ${s.tercapaiMingguIni ? `<span>· ${esc(tr('Target tercapai'))}</span>` : ''}
        </div>
        <div class="rt-week-dots">${dots}</div>
      </div>
      <span class="rt-streak ${s.nilai >= 3 ? 'hot' : ''}">${ico('i-flame', 'ico-sm')} ${s.nilai} ${esc(tr(s.satuan === 'minggu' ? 'mgg' : 'hr'))}</span>
      <button type="button" class="rt-icon-btn" data-rt-edit-h="${esc(h.id)}" aria-label="${esc(tr('Ubah kebiasaan'))}">${ico('i-edit')}</button>
      <button type="button" class="rt-icon-btn del" data-rt-del-h="${esc(h.id)}" aria-label="${esc(tr('Hapus kebiasaan'))}">${ico('i-trash')}</button>
    </div>`;
  }).join('');

  return `<section class="rt-card">
    <div class="rt-card-head">
      <div>
        <h3 class="rt-card-title">${esc(tr('Kebiasaan Fleksibel'))}</h3>
        <span class="rt-sub">${esc(tr('Ketuk kotak untuk menandai. Hari istirahat menjaga streak tetap utuh.'))}</span>
      </div>
      <button type="button" class="rt-btn primary sm" data-rt-buka-habit>${ico('i-plus')} ${esc(tr('Tambah'))}</button>
    </div>
    ${data.habits.length ? `<div class="rt-habit-list">${barisHabit}</div>`
      : `<div class="rt-empty">${esc(tr('Belum ada kebiasaan. Tambahkan 1 langkah kecil untuk dimulai.'))}</div>`}
  </section>
  <section class="rt-card">
    <div class="rt-card-head">
      <h3 class="rt-card-title">${esc(tr('Heatmap 6 Bulan'))}</h3>
      <span class="rt-sub">${esc(tr('Ketuk kotak untuk melihat tanggal'))}</span>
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

  return `<div class="rt-kpis">
    <div class="rt-kpi"><span>${esc(tr('Check-in 30 hr'))}</span><b>${w.totalCheckIn}</b></div>
    <div class="rt-kpi"><span>${esc(tr('Rata-rata Mood'))}</span><b>${w.rataMood || '—'}/5</b></div>
    <div class="rt-kpi"><span>${esc(tr('Rata-rata Energi'))}</span><b>${w.rataEnergi || '—'}/5</b></div>
    <div class="rt-kpi"><span>${esc(tr('Fokus Hari Ini'))}</span><b>${fokusHari}m</b></div>
  </div>
  <div class="rt-insight">${ico('i-sparkle')}<span>${esc(korelasiTeks)}</span></div>
  <div class="rt-grid-2">
    <section class="rt-card">
      <h3 class="rt-card-title">${esc(tr('Distribusi Mood (30 Hari)'))}</h3>
      ${distHtml}
    </section>
    <section class="rt-card">
      <h3 class="rt-card-title">${esc(tr('Sorotan Pribadi'))}</h3>
      <p class="rt-sub">${w.habitTerbaik
        ? esc(tr('Kebiasaan paling terjaga: {nama} ({persen}% dalam 14 hari terakhir).', { nama: w.habitTerbaik.nama, persen: w.habitTerbaik.persen }))
        : esc(tr('Mulai centang kebiasaan untuk melihat sorotan konsistensi.'))}</p>
      <p class="rt-sub">${esc(tr('Hari istirahat dipakai: {n} hari dalam 30 hari terakhir.', { n: w.hariIstirahatRentang }))}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="rt-btn soft sm" data-rt-ekspor-csv>${ico('i-dl')} ${esc(tr('Ekspor CSV'))}</button>
        <button type="button" class="rt-btn soft sm" data-rt-ekspor-json>${ico('i-save')} ${esc(tr('Cadangkan JSON'))}</button>
      </div>
    </section>
  </div>`;
}

function renderTabRiwayat(data) {
  const keys = Object.keys(data.jurnalMood).sort().reverse().slice(0, 40);
  if (!keys.length) {
    return `<section class="rt-card"><div class="rt-empty">${esc(tr('Belum ada jurnal mood tersimpan.'))}</div></section>`;
  }
  const restSet = new Set(data.hariIstirahat);
  return `<section class="rt-card">
    <h3 class="rt-card-title">${esc(tr('Riwayat Refleksi'))}</h3>
    ${keys.map(k => {
      const e = data.jurnalMood[k];
      const m = infoMood(e.mood);
      return `<div class="rt-log-item">
        <div class="rt-log-ico" style="background:color-mix(in srgb, ${m.warna} 20%, var(--sunken));color:${m.warna}">${ico(m.ikon)}</div>
        <div class="rt-log-body">
          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <b>${esc(k)} · ${esc(tr(m.nama))} (${esc(tr('Energi {n}/5', { n: e.energi }))})</b>
            ${restSet.has(k) ? `<span class="rt-tag on">${esc(tr('Istirahat'))}</span>` : ''}
          </div>
          ${e.catatan ? `<span style="font-size:13.5px">${esc(e.catatan)}</span>` : ''}
          ${e.tags.length ? `<div class="rt-tags">${e.tags.map(tg => `<span class="rt-tag">${esc(tr(tg))}</span>`).join('')}</div>` : ''}
        </div>
      </div>`;
    }).join('')}
  </section>`;
}

function renderModalHabit() {
  if (!modalHabit) return '';
  const h = modalHabit;
  return `<div class="rt-modal-bg" data-rt-tutup-modal>
    <form class="rt-modal" data-rt-form="habit" role="dialog" aria-modal="true">
      <h3 class="rt-card-title">${esc(h.id ? tr('Ubah Kebiasaan') : tr('Kebiasaan Baru'))}</h3>
      <label class="rt-field">${esc(tr('Nama kebiasaan'))}
        <input type="text" class="rt-input" name="nama" value="${esc(h.nama || '')}" maxlength="48" placeholder="${esc(tr('Misal: Olahraga 20 menit'))}" required>
      </label>
      <label class="rt-field">${esc(tr('Target per minggu (lebih manusiawi!)'))}
        <select class="rt-select" name="targetMingguan">
          ${[1, 2, 3, 4, 5, 6, 7].map(n => `<option value="${n}" ${(Number(h.targetMingguan) || 5) === n ? 'selected' : ''}>${n}× / ${esc(tr('minggu'))}${n === 7 ? ` (${esc(tr('setiap hari'))})` : ''}</option>`).join('')}
        </select>
      </label>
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

export function renderRitme() {
  const data = muatRitme();
  if (!drafMood && data.jurnalMood[tanggalAktif]) siapkanDrafDariTanggal(data);
  const sedangIstirahat = data.hariIstirahat.includes(tanggalAktif);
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
        </div>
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
        ${TAG_AKTIVITAS.map(tg => `<button type="button" class="rt-tag ${drafTags.includes(tg) ? 'on' : ''}" data-rt-tag="${esc(tg)}">${esc(tr(tg))}</button>`).join('')}
      </div>

      <form style="display:flex;gap:8px;flex-wrap:wrap" data-rt-form="checkin">
        <input type="text" class="rt-input" style="flex:1;min-width:180px" name="catatan" data-rt-catatan
          value="${esc(drafCatatan)}" maxlength="280" placeholder="${esc(tr('1 baris catatan singkat hari ini…'))}">
        <button type="submit" class="rt-btn primary">${ico('i-check2')} ${esc(tr('Simpan Check-in'))}</button>
      </form>
    </section>

    <nav class="rt-tabs" role="tablist" aria-label="${esc(tr('Navigasi Ritme'))}">
      <button type="button" role="tab" aria-selected="${tabAktif === 'hari'}" class="rt-tab ${tabAktif === 'hari' ? 'on' : ''}" data-rt-tab="hari">${esc(tr('Kebiasaan'))}</button>
      <button type="button" role="tab" aria-selected="${tabAktif === 'wawasan'}" class="rt-tab ${tabAktif === 'wawasan' ? 'on' : ''}" data-rt-tab="wawasan">${esc(tr('Wawasan'))}</button>
      <button type="button" role="tab" aria-selected="${tabAktif === 'riwayat'}" class="rt-tab ${tabAktif === 'riwayat' ? 'on' : ''}" data-rt-tab="riwayat">${esc(tr('Riwayat'))}</button>
    </nav>

    ${isiTab}
    ${renderModalHabit()}
  </div>`;
}

function segarkan() {
  const root = document.getElementById('rt-root');
  if (!root) return;
  const wrap = root.parentElement;
  if (wrap) wrap.innerHTML = renderRitme();
}

export function tanganiKembaliRitme() {
  if (modalHabit) { modalHabit = null; segarkan(); return true; }
  return false;
}

export function pasangEventRitme() {
  if (dipasang) return;
  dipasang = true;

  document.addEventListener('input', e => {
    if (e.target?.matches?.('[data-rt-catatan]')) drafCatatan = e.target.value;
  });

  document.addEventListener('click', async e => {
    const root = e.target?.closest?.('#rt-root');
    if (!root) return;
    const t = e.target;

    if (t.matches('[data-rt-tutup-modal]') || t.closest('[data-rt-tutup-btn]')) {
      modalHabit = null; segarkan(); return;
    }
    const tabBtn = t.closest('[data-rt-tab]');
    if (tabBtn) { tabAktif = tabBtn.dataset.rtTab; segarkan(); return; }

    const moodBtn = t.closest('[data-rt-mood]');
    if (moodBtn) { drafMood = moodBtn.dataset.rtMood; segarkan(); return; }

    const enBtn = t.closest('[data-rt-energi]');
    if (enBtn) { drafEnergi = Number(enBtn.dataset.rtEnergi); segarkan(); return; }

    const tagBtn = t.closest('[data-rt-tag]');
    if (tagBtn) {
      const tg = tagBtn.dataset.rtTag;
      const i = drafTags.indexOf(tg);
      if (i >= 0) drafTags.splice(i, 1); else drafTags.push(tg);
      segarkan();
      return;
    }
    const geserBtn = t.closest('[data-rt-geser-tgl]');
    if (geserBtn) {
      const baru = geserTanggalISO(tanggalAktif, Number(geserBtn.dataset.rtGeserTgl));
      if (baru <= tanggalHariIniISO()) {
        tanggalAktif = baru;
        siapkanDrafDariTanggal(muatRitme());
        segarkan();
      }
      return;
    }
    const pilihTgl = t.closest('[data-rt-pilih-tgl]');
    if (pilihTgl) {
      tanggalAktif = pilihTgl.dataset.rtPilihTgl;
      siapkanDrafDariTanggal(muatRitme());
      segarkan();
      return;
    }
    if (t.closest('[data-rt-rest-toggle]')) {
      const aktif = toggleHariIstirahat(tanggalAktif);
      segarkan();
      toast(aktif ? tr('Hari istirahat aktif — streak tetap aman.') : tr('Hari istirahat dinonaktifkan.'));
      return;
    }
    const toggleH = t.closest('[data-rt-toggle-h]');
    if (toggleH) { toggleHabitTanggal(toggleH.dataset.rtToggleH, tanggalAktif); segarkan(); return; }

    if (t.closest('[data-rt-buka-habit]')) {
      modalHabit = { nama: '', targetMingguan: 5, warna: WARNA_HABIT[0] };
      segarkan();
      return;
    }
    const editH = t.closest('[data-rt-edit-h]');
    if (editH) {
      const h = muatRitme().habits.find(x => x.id === editH.dataset.rtEditH);
      if (h) { modalHabit = { ...h }; segarkan(); }
      return;
    }
    const delH = t.closest('[data-rt-del-h]');
    if (delH) { hapusHabit(delH.dataset.rtDelH); segarkan(); toast(tr('Kebiasaan dihapus.')); return; }

    const warnaBtn = t.closest('[data-rt-warna]');
    if (warnaBtn && modalHabit) {
      const form = warnaBtn.closest('form');
      if (form) { modalHabit.nama = form.nama.value; modalHabit.targetMingguan = Number(form.targetMingguan.value); }
      modalHabit.warna = warnaBtn.dataset.rtWarna;
      segarkan();
      return;
    }
    if (t.closest('[data-rt-ekspor-csv]')) {
      await simpanBerkasPerangkat(`hara-ritme-${tanggalHariIniISO()}.csv`, eksporRitmeCsv(muatRitme()), 'text/csv;charset=utf-8');
      toast(tr('CSV Ritme diekspor.'));
      return;
    }
    if (t.closest('[data-rt-ekspor-json]')) {
      await simpanBerkasPerangkat(`hara-ritme-${tanggalHariIniISO()}.json`, JSON.stringify(muatRitme(), null, 2), 'application/json');
      toast(tr('Cadangan JSON Ritme diekspor.'));
    }
  });

  document.addEventListener('submit', e => {
    const form = e.target;
    if (!form?.matches?.('[data-rt-form]')) return;
    e.preventDefault();
    if (form.dataset.rtForm === 'checkin') {
      if (!drafMood) { toast(tr('Pilih salah satu mood terlebih dulu.')); return; }
      simpanCheckInMood({
        tanggal: tanggalAktif,
        mood: drafMood,
        energi: drafEnergi || 3,
        catatan: form.catatan?.value || drafCatatan,
        tags: [...drafTags],
      });
      segarkan();
      toast(tr('Check-in tersimpan — terima kasih sudah menyapa diri sendiri.'));
      return;
    }
    if (form.dataset.rtForm === 'habit') {
      const payload = {
        nama: form.nama.value,
        targetMingguan: Number(form.targetMingguan.value) || 5,
        warna: modalHabit?.warna || WARNA_HABIT[0],
      };
      if (modalHabit?.id) ubahHabit(modalHabit.id, payload);
      else tambahHabit(payload);
      modalHabit = null; segarkan();
      toast(tr('Kebiasaan disimpan.'));
    }
  });
}
