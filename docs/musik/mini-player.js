/* Mini-Player Mengambang Global (B1 — Sticky Now-Playing Bar).
   Tampil otomatis lintas layar (Beranda, Catatan, Kalender, Renamer, dll) saat
   ada lagu aktif di pemutar dan pengguna berada di luar layar modul Musik. */

import { cur, go } from '../core/router.js?v=20261211155200';
import { esc } from '../core/dom.js?v=20261211155200';
import { t as tr } from '../core/i18n.js?v=20261211155200';
import * as M from './mesin.js?v=20261211155200';
import * as S from './simpan.js?v=20261211155200';
import * as A from './aksi.js?v=20261211155200';
import { formatWaktu } from './logika.js?v=20261211155200';
import { ikon } from './ikon.js?v=20261211155200';
import { segarSampul } from './sampul-dom.js?v=20261211155200';

let el = null;
let ditutupId = '';
let terakhirRenderKunci = '';
let terpasang = false;

function diLayarMusik(layar = cur) {
  return String(layar || '').startsWith('musik');
}

function pastikanEl() {
  if (el && el.isConnected) return el;
  if (typeof document === 'undefined' || !document.body) return null;
  el = document.getElementById('mus-mini');
  if (!el) {
    el = document.createElement('aside');
    el.id = 'mus-mini';
    el.className = 'mus-mini';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', tr('Pemutar mini'));
    el.hidden = true;
    document.body.appendChild(el);
  }
  return el;
}

export function miniPlayerAktif() {
  return !!(el && !el.hidden);
}

export function tutupMiniPlayer() {
  const k = M.keadaan();
  ditutupId = k.id || '__closed__';
  if (el) el.hidden = true;
}

export function segarkanMiniPlayer(jenis = 'render') {
  const box = pastikanEl();
  if (!box) return;
  const k = M.keadaan();
  const lagu = k.id ? S.laguById(k.id) : null;
  const zen = document.body?.classList?.contains('zen');

  if (diLayarMusik() || zen || !lagu || k.status === 'kosong') {
    box.hidden = true;
    if (diLayarMusik() && k.status === 'putar') ditutupId = '';
    return;
  }

  /* Jika lagu baru diputar setelah ditutup, tampilkan lagi mini-player. */
  if (ditutupId && ditutupId === lagu.id) {
    if (jenis === 'lagu' || (jenis === 'status' && k.status === 'putar')) {
      /* tetap hormati tutup kecuali user mengganti lagu */
      if (jenis !== 'lagu') { box.hidden = true; return; }
      ditutupId = '';
    } else {
      box.hidden = true;
      return;
    }
  }

  const bnav = document.getElementById('bnav');
  const bnavTampil = !!(bnav && !bnav.classList.contains('hide'));
  box.classList.toggle('mus-mini-atas-bnav', bnavTampil);
  box.hidden = false;

  const dur = k.durasi || lagu.durasi || 0;
  const pos = Math.max(0, Math.min(dur || k.posisi || 0, k.posisi || 0));
  const pct = dur > 0 ? Math.min(100, (pos / dur) * 100) : 0;

  if (jenis === 'waktu' && terakhirRenderKunci.startsWith(`${lagu.id}|`)) {
    const isi = box.querySelector('[data-mini-isi]');
    if (isi) isi.style.width = `${pct.toFixed(2)}%`;
    const sub = box.querySelector('[data-mini-waktu]');
    if (sub) sub.textContent = `${formatWaktu(pos)} / ${formatWaktu(dur)}`;
    return;
  }

  const putar = k.status === 'putar';
  const kunci = `${lagu.id}|${putar ? 1 : 0}|${lagu.nama}|${lagu.artis || ''}`;
  if (kunci !== terakhirRenderKunci) {
    terakhirRenderKunci = kunci;
    box.innerHTML = `<span class="mus-mini-bar" aria-hidden="true"><span class="mus-mini-bar-isi" data-mini-isi style="width:${pct.toFixed(2)}%"></span></span>
      <div class="mus-mini-dalam">
        <button type="button" class="mus-mini-buka" data-mini="buka" aria-label="${tr('Buka layar Musik')}">
          <span class="mus-thumb-wrap mus-mini-art"><span class="mus-thumb" data-sampul-id="${esc(lagu.id)}">${ikon('nota')}</span></span>
          <span class="mus-mini-info">
            <span class="mus-mini-judul">${esc(lagu.nama)}</span>
            <span class="mus-mini-sub">${esc(lagu.artis || tr('Musik'))} · <span data-mini-waktu>${formatWaktu(pos)} / ${formatWaktu(dur)}</span></span>
          </span>
        </button>
        <div class="mus-mini-aksi">
          <button type="button" class="mus-mini-btn" data-mini="prev" aria-label="${tr('Sebelumnya')}">${ikon('prev')}</button>
          <button type="button" class="mus-mini-btn mus-mini-play" data-mini="toggle" aria-label="${putar ? tr('Jeda') : tr('Putar')}">${ikon(putar ? 'pause' : 'play')}</button>
          <button type="button" class="mus-mini-btn" data-mini="next" aria-label="${tr('Berikutnya')}">${ikon('next')}</button>
          <button type="button" class="mus-mini-btn mus-mini-x" data-mini="tutup" aria-label="${tr('Tutup pemutar mini')}">${ikon('x')}</button>
        </div>
      </div>`;
    segarSampul(box);
  } else {
    const isi = box.querySelector('[data-mini-isi]');
    if (isi) isi.style.width = `${pct.toFixed(2)}%`;
  }
}

function onClick(e) {
  const b = e.target.closest?.('[data-mini]');
  if (!b) return;
  switch (b.dataset.mini) {
    case 'buka':
      go('musik');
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
    case 'tutup':
      tutupMiniPlayer();
      return;
  }
}

export function pasangMiniPlayer() {
  if (terpasang) return;
  terpasang = true;
  document.addEventListener('click', onClick);
  segarkanMiniPlayer('init');
}
