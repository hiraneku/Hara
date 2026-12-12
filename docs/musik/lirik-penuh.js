/* C8: Mode Layar Penuh Lirik / Fokus + Screen Wake Lock.
   Menampilkan lirik besar & bersih di layar penuh dengan kontrol cepat
   dan menjaga layar HP tetap menyala saat bernyanyi atau berlatih. */

import { esc } from '../core/dom.js?v=20261212095459';
import { onBeforeLeave } from '../core/router.js?v=20261212095459';
import { t as tr } from '../core/i18n.js?v=20261212095459';
import * as M from './mesin.js?v=20261212095459';
import * as S from './simpan.js?v=20261212095459';
import * as A from './aksi.js?v=20261212095459';
import * as L from './logika.js?v=20261212095459';
import { parseLrc, barisLirikPolos, lirikAktif } from './lirik.js?v=20261212095459';
import { ikon } from './ikon.js?v=20261212095459';

let el = null;
let terbuka = false;
let wakeLock = null;
let terpasang = false;
let indeksAktifTerakhir = -2;
let kunciRender = '';

export function lirikPenuhTerbuka() { return terbuka; }
export function wakeLockAktif() { return !!wakeLock; }

async function mintaWakeLock() {
  if (!terbuka || wakeLock) return false;
  try {
    if (navigator?.wakeLock?.request) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock?.addEventListener?.('release', () => { wakeLock = null; segarStatusWake(); });
      segarStatusWake();
      return true;
    }
  } catch {}
  return false;
}

async function lepasWakeLock() {
  const w = wakeLock;
  wakeLock = null;
  if (w) {
    try { await w.release(); } catch {}
  }
  segarStatusWake();
}

function segarStatusWake() {
  const b = el?.querySelector('[data-lp-wake]');
  if (b) b.hidden = !wakeLock;
}

function laguAktif() {
  const k = M.keadaan();
  const sel = (k.id && S.laguById(k.id)) || (S.terakhirId() && S.laguById(S.terakhirId())) || S.daftarLagu()[0] || null;
  return { k, sel };
}

function pastikanEl() {
  if (el && el.isConnected) return el;
  if (typeof document === 'undefined' || !document.body) return null;
  el = document.getElementById('mus-lirik-penuh');
  if (!el) {
    el = document.createElement('div');
    el.id = 'mus-lirik-penuh';
    el.className = 'mus-lp';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', tr('Mode layar penuh lirik'));
    el.hidden = true;
    document.body.appendChild(el);
  }
  return el;
}

function fmtOffset(n) {
  const v = L.klampOffsetLirik(n);
  return v === 0 ? '0.0s' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}s`;
}

export function segarkanLirikPenuh(jenis = 'render') {
  if (!terbuka) return;
  const box = pastikanEl();
  if (!box) return;
  const { k, sel } = laguAktif();
  if (!sel) { tutupLirikPenuh(); return; }

  const raw = String(sel.lirikLrc || '');
  const baris = raw ? parseLrc(raw) : [];
  const offset = L.klampOffsetLirik(sel.lirikOffset);
  const dur = k.id === sel.id && k.durasi > 0 ? k.durasi : (sel.durasi || 0);
  const pos = k.id === sel.id ? (k.posisi || 0) : (S.aturLagu(sel.id).posisi || 0);
  const putar = k.id === sel.id && k.status === 'putar';
  const aktif = lirikAktif(baris, pos + offset);
  const indeks = aktif ? aktif.indeks : -1;

  if (jenis === 'waktu' && kunciRender === `${sel.id}|${putar ? 1 : 0}|${offset}|${raw.length}`) {
    const wEl = box.querySelector('[data-lp-waktu]');
    if (wEl) wEl.textContent = `${L.formatWaktu(pos)} / ${L.formatWaktu(dur)}`;
    if (baris.length && indeks !== indeksAktifTerakhir) {
      indeksAktifTerakhir = indeks;
      box.querySelectorAll('.mus-lp-baris.aktif').forEach(x => { x.classList.remove('aktif'); x.setAttribute('aria-current', 'false'); });
      if (indeks >= 0) {
        const target = box.querySelector(`[data-lp-i="${indeks}"]`);
        if (target) {
          target.classList.add('aktif');
          target.setAttribute('aria-current', 'true');
          try { target.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch {}
        }
      }
    }
    return;
  }

  kunciRender = `${sel.id}|${putar ? 1 : 0}|${offset}|${raw.length}`;
  indeksAktifTerakhir = indeks;
  box.style.setProperty('--mus-ambient-hue', String(L.hueDariId(sel.id)));

  const polos = !baris.length && raw.trim() ? barisLirikPolos(raw) : [];
  let isiHtml = '';
  if (baris.length) {
    isiHtml = `<ol class="mus-lp-daftar">${baris.map((b, i) => `<li><button type="button" class="mus-lp-baris${i === indeks ? ' aktif' : ''}" data-lp="seek" data-waktu="${b.waktu}" data-lp-i="${i}" aria-current="${i === indeks ? 'true' : 'false'}">${esc(b.teks)}</button></li>`).join('')}</ol>`;
  } else if (polos.length) {
    isiHtml = `<div class="mus-lp-polos">${polos.map(p => `<p>${esc(p)}</p>`).join('')}</div>`;
  } else {
    isiHtml = `<p class="mus-lp-kosong">${tr('Lirik lokal belum ditambahkan.')}</p>`;
  }

  box.innerHTML = `<div class="mus-lp-dalam">
    <header class="mus-lp-atas">
      <div class="mus-lp-judul-wrap">
        <h2 class="mus-lp-judul">${esc(sel.nama)}</h2>
        ${sel.artis ? `<p class="mus-lp-artis">${esc(sel.artis)}</p>` : ''}
      </div>
      <div class="mus-pg-inline">
        <span class="mus-lp-wake" data-lp-wake${wakeLock ? '' : ' hidden'}>${tr('Layar tetap menyala')}</span>
        <button type="button" class="mus-ikon-btn" data-lp="tutup" aria-label="${tr('Tutup layar penuh lirik')}">${ikon('x')}</button>
      </div>
    </header>
    <div class="mus-lp-badan">${isiHtml}</div>
    <footer class="mus-lp-bawah">
      ${baris.length ? `<div class="mus-lirik-offset">
        <span class="mus-lirik-offset-label">${tr('Sinkron LRC')}</span>
        <button type="button" class="mus-chip mus-chip-kecil" data-lp="offset" data-delta="-0.2">−0.2s</button>
        <button type="button" class="mus-chip mus-chip-kecil${offset !== 0 ? ' on' : ''}" data-lp="offset" data-delta="0">${fmtOffset(offset)}</button>
        <button type="button" class="mus-chip mus-chip-kecil" data-lp="offset" data-delta="0.2">+0.2s</button>
      </div>` : ''}
      <div class="mus-lp-kontrol">
        <span class="mus-lp-waktu" data-lp-waktu>${L.formatWaktu(pos)} / ${L.formatWaktu(dur)}</span>
        <div class="mus-pg-inline">
          <button type="button" class="mus-btn" data-lp="prev" aria-label="${tr('Sebelumnya')}">${ikon('prev')}</button>
          <button type="button" class="mus-play" data-lp="toggle" aria-label="${putar ? tr('Jeda') : tr('Putar')}">${ikon(putar ? 'pause' : 'play')}</button>
          <button type="button" class="mus-btn" data-lp="next" aria-label="${tr('Berikutnya')}">${ikon('next')}</button>
        </div>
      </div>
    </footer>
  </div>`;
  box.hidden = false;
}

export async function bukaLirikPenuh() {
  const { sel } = laguAktif();
  if (!sel) return false;
  terbuka = true;
  kunciRender = '';
  indeksAktifTerakhir = -2;
  segarkanLirikPenuh('buka');
  await mintaWakeLock();
  return true;
}

export function tutupLirikPenuh() {
  if (!terbuka && (!el || el.hidden)) return;
  terbuka = false;
  kunciRender = '';
  if (el) el.hidden = true;
  lepasWakeLock();
}

function onClick(e) {
  if (!terbuka) return;
  const b = e.target.closest?.('[data-lp]');
  if (!b) return;
  const { sel } = laguAktif();
  switch (b.dataset.lp) {
    case 'tutup':
      tutupLirikPenuh();
      return;
    case 'prev':
      A.gantiLagu(-1);
      return;
    case 'next':
      A.gantiLagu(1);
      return;
    case 'toggle':
      A.togglePutarUtama();
      return;
    case 'seek': {
      const w = Number(b.dataset.waktu);
      const offset = L.klampOffsetLirik(sel?.lirikOffset);
      if (Number.isFinite(w) && sel) {
        const target = Math.max(0, w - offset);
        if (M.keadaan().id === sel.id && M.keadaan().durasi > 0) M.seek(target);
        else { A.antrikan(sel.id, () => M.seek(target)); A.mainkanLagu(sel.id, { putar: true }); }
      }
      return;
    }
    case 'offset': {
      if (!sel) return;
      const delta = Number(b.dataset.delta);
      const baru = delta === 0 ? 0 : L.klampOffsetLirik((Number(sel.lirikOffset) || 0) + delta);
      S.perbaruiLagu(sel.id, { lirikOffset: baru });
      kunciRender = '';
      segarkanLirikPenuh('offset');
      return;
    }
  }
}

function onKey(e) {
  if (terbuka && e.key === 'Escape') {
    e.preventDefault();
    tutupLirikPenuh();
  }
}

export function pasangLirikPenuh() {
  if (terpasang) return;
  terpasang = true;
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', () => {
    if (terbuka && document.visibilityState === 'visible') mintaWakeLock();
  });
  onBeforeLeave(() => {
    if (terbuka) tutupLirikPenuh();
  });
}
