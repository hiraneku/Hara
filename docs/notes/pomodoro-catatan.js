/* C3.28 · Pomodoro & Deep Work Timer Terikat Catatan:
   - Timer fokus (25/5, 50/10, 90/15) terikat pada catatan/proyek aktif.
   - Mencatat jam kerja aktual ke `note.sesiFokus = [{ at, menit, label }]`.
   - Terintegrasi dengan suara latar `ambience.js` & pil mini melayang saat berjalan. */

import { state, save } from '../core/store.js?v=20261215051645';
import { esc, stamp } from '../core/dom.js?v=20261215051645';
import { toast } from '../core/toast.js?v=20261215051645';
import { t as tr } from '../core/i18n.js?v=20261215051645';
import { terlihat } from './kunci.js?v=20261215051645';
import { touch } from './note-model.js?v=20261215051645';
import { muatAmbience } from './lazy-loader.js?v=20261215051645';
import { openPop } from './menus/pop.js?v=20261215051645';

export const PRESET_POMO = Object.freeze([
  { id: '25-5', label: '25 / 5', fokus: 25, rehat: 5 },
  { id: '50-10', label: '50 / 10', fokus: 50, rehat: 10 },
  { id: '90-15', label: '90 / 15', fokus: 90, rehat: 15 },
]);

const sesi = {
  jalan: false,
  fase: 'fokus', /* 'fokus' | 'rehat' */
  presetIdx: 0,
  sisaDetik: 25 * 60,
  noteId: null,
  timer: null,
  pilEl: null,
};

export function catatSesiFokus(note, menit, label = 'Deep Work') {
  if (!note) return null;
  const m = Math.max(1, Math.round(Number(menit) || 0));
  if (!Array.isArray(note.sesiFokus)) note.sesiFokus = [];
  const entri = { at: Date.now(), menit: m, label: String(label || 'Deep Work').trim() };
  note.sesiFokus.unshift(entri);
  if (note.sesiFokus.length > 200) note.sesiFokus.length = 200;
  touch(note);
  save();
  return entri;
}

export function ringkasJamKerja(note) {
  const list = Array.isArray(note?.sesiFokus) ? note.sesiFokus : [];
  const totalMenit = list.reduce((a, x) => a + (Number(x?.menit) || 0), 0);
  return {
    sesi: list.length,
    totalMenit,
    jam: Math.floor(totalMenit / 60),
    menit: totalMenit % 60,
  };
}

export function ringkasJamKerjaVault(notes = state.notes) {
  const perCatatan = [];
  let totalMenit = 0;
  for (const n of (Array.isArray(notes) ? notes : [])) {
    if (!n || n.deletedAt || !terlihat(n)) continue;
    const r = ringkasJamKerja(n);
    if (r.totalMenit > 0) {
      totalMenit += r.totalMenit;
      perCatatan.push({ id: n.id, judul: n.title || tr('Tanpa judul'), ...r });
    }
  }
  perCatatan.sort((a, b) => b.totalMenit - a.totalMenit);
  return { totalMenit, perCatatan };
}

const fmtWaktu = d => `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`;

function perbaruiPil() {
  if (!sesi.jalan) {
    if (sesi.pilEl) { sesi.pilEl.remove(); sesi.pilEl = null; }
    return;
  }
  if (!sesi.pilEl && typeof document !== 'undefined') {
    sesi.pilEl = document.createElement('button');
    sesi.pilEl.type = 'button';
    sesi.pilEl.className = 'pm-pil';
    sesi.pilEl.onclick = () => bukaPomodoroCatatan();
    document.body.appendChild(sesi.pilEl);
  }
  if (sesi.pilEl) {
    sesi.pilEl.innerHTML = `<svg class="ico-sm" aria-hidden="true"><use href="#${sesi.fase === 'fokus' ? 'i-clock' : 'i-coffee'}"/></svg> ${fmtWaktu(sesi.sisaDetik)}`;
  }
  const disp = document.getElementById('pm-disp');
  if (disp) disp.textContent = fmtWaktu(sesi.sisaDetik);
}

function hentikanInterval() {
  if (sesi.timer) { clearInterval(sesi.timer); sesi.timer = null; }
  sesi.jalan = false;
  perbaruiPil();
}

function selesaiFase() {
  const preset = PRESET_POMO[sesi.presetIdx];
  if (sesi.fase === 'fokus') {
    const n = (state.notes || []).find(x => x.id === (sesi.noteId || state.openId));
    if (n) catatSesiFokus(n, preset.fokus, `Pomodoro ${preset.label}`);
    toast(tr('Sesi fokus selesai! +{m} menit tercatat pada catatan.', { m: preset.fokus }));
    sesi.fase = 'rehat';
    sesi.sisaDetik = preset.rehat * 60;
  } else {
    toast(tr('Waktu istirahat selesai — siap sesi berikutnya!'));
    sesi.fase = 'fokus';
    sesi.sisaDetik = preset.fokus * 60;
  }
  hentikanInterval();
}

export function mulaiPomodoro() {
  if (sesi.jalan) return;
  sesi.noteId = state.openId || sesi.noteId;
  sesi.jalan = true;
  perbaruiPil();
  sesi.timer = setInterval(() => {
    sesi.sisaDetik--;
    if (sesi.sisaDetik <= 0) { selesaiFase(); return; }
    perbaruiPil();
  }, 1000);
}

export function jedaPomodoro() {
  hentikanInterval();
}

export function bukaPomodoroCatatan() {
  const n = (state.notes || []).find(x => x.id === state.openId) || null;
  if (n && !sesi.jalan) sesi.noteId = n.id;

  const render = () => {
    const targetNote = (state.notes || []).find(x => x.id === (sesi.noteId || state.openId)) || null;
    const ring = ringkasJamKerja(targetNote);
    const vault = ringkasJamKerjaVault();
    const riwayat = (targetNote?.sesiFokus || []).slice(0, 6);

    openPop(`<div class="rn-modal-box" style="max-width:480px;max-height:82vh;overflow:auto">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <h3 class="rn-modal-title" style="margin:0"><svg class="ico-sm" aria-hidden="true"><use href="#i-clock"/></svg> ${esc(tr('Pomodoro & Deep Work'))}</h3>
        <button type="button" class="iconbtn" data-pop-close style="width:28px;height:28px"><svg class="ico"><use href="#i-x"/></svg></button>
      </div>
      <div class="pm-note-lbl">${esc(tr('Terikat pada'))}: <b>${esc(targetNote?.title || tr('Belum ada catatan aktif'))}</b></div>

      <div class="pm-presets">
        ${PRESET_POMO.map((p, i) => `<button type="button" class="chart-tab${sesi.presetIdx === i ? ' on' : ''}" data-pm-pre="${i}">${esc(p.label)}</button>`).join('')}
        <button type="button" class="chart-tab" id="pm-amb"><svg class="ico-sm" aria-hidden="true"><use href="#i-headphones"/></svg> ${esc(tr('Suara latar'))}</button>
      </div>

      <div class="pm-clock">
        <div class="pm-phase">${esc(sesi.fase === 'fokus' ? tr('Fokus Deep Work') : tr('Istirahat'))}</div>
        <div class="pm-time" id="pm-disp">${fmtWaktu(sesi.sisaDetik)}</div>
        <div class="pm-btns">
          <button type="button" class="btn btn-pri" id="pm-toggle">${esc(sesi.jalan ? tr('Jeda') : tr('Mulai'))}</button>
          <button type="button" class="btn btn-sec" id="pm-reset">${esc(tr('Reset'))}</button>
          ${targetNote ? `<button type="button" class="btn btn-sec" id="pm-log">+ ${PRESET_POMO[sesi.presetIdx].fokus}m</button>` : ''}
        </div>
      </div>

      <div class="wc-grid" style="grid-template-columns:repeat(2,1fr)">
        <div class="wc-stat"><b>${ring.jam}j ${ring.menit}m</b><span>${esc(tr('Catatan ini'))} (${ring.sesi})</span></div>
        <div class="wc-stat"><b>${Math.floor(vault.totalMenit / 60)}j ${vault.totalMenit % 60}m</b><span>${esc(tr('Total semua proyek'))}</span></div>
      </div>

      ${riwayat.length ? `<div class="sn-list" style="margin-top:8px">
        <div class="tt-sub">${esc(tr('Sesi terbaru'))}</div>
        ${riwayat.map(r => `<div class="sn-row"><span class="sn-val">${esc(r.label)} · <b>${r.menit}m</b></span><small style="color:var(--muted)">${esc(stamp(r.at))}</small></div>`).join('')}
      </div>` : ''}
    </div>`);

    const pop = document.getElementById('pop');
    if (!pop) return;
    pop.onclick = e => {
      const pre = e.target.closest('[data-pm-pre]');
      if (pre) {
        hentikanInterval();
        sesi.presetIdx = Number(pre.dataset.pmPre) || 0;
        sesi.fase = 'fokus';
        sesi.sisaDetik = PRESET_POMO[sesi.presetIdx].fokus * 60;
        render();
        return;
      }
      if (e.target.closest('#pm-toggle')) {
        if (sesi.jalan) jedaPomodoro(); else mulaiPomodoro();
        render();
        return;
      }
      if (e.target.closest('#pm-reset')) {
        hentikanInterval();
        sesi.fase = 'fokus';
        sesi.sisaDetik = PRESET_POMO[sesi.presetIdx].fokus * 60;
        render();
        return;
      }
      if (e.target.closest('#pm-log') && targetNote) {
        catatSesiFokus(targetNote, PRESET_POMO[sesi.presetIdx].fokus, tr('Sesi manual'));
        toast(tr('Durasi kerja dicatat pada catatan'));
        render();
        return;
      }
      if (e.target.closest('#pm-amb')) {
        muatAmbience().then(m => m.bukaAmbience());
      }
    };
  };

  render();
}
