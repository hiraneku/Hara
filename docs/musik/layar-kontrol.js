/* Sub-modul Transport, Mode Pemutar, Tempo/Nada, Speed Trainer, & Pustaka Ringkas (C13). */

import { esc } from '../core/dom.js?v=20261214162011';
import { t as tr } from '../core/i18n.js?v=20261214162011';
import * as M from './mesin.js?v=20261214162011';
import * as L from './logika.js?v=20261214162011';
import * as A from './aksi.js?v=20261214162011';
import * as T from './tidur.js?v=20261214162011';
import { ikon } from './ikon.js?v=20261214162011';
import { ambilSet } from './set.js?v=20261214162011';
import { gelHtml } from './layar-gelombang.js?v=20261214162011';
import { alatSekunderHtml } from './layar-lirik.js?v=20261214162011';

export const LABEL_ACAK = {
  mati: 'Shuffle: mati', acak: 'Shuffle', random: 'Random play',
  daftarAcak: 'Randomized playlist', pintar: 'Smart shuffle', acakUlang: 'Shuffle repeat',
};
const IKON_ACAK = { mati: 'acakOff', acak: 'acak', random: 'random', daftarAcak: 'daftarAcak', pintar: 'pintar', acakUlang: 'acakUlang' };
const IKON_ULANG = { urut: 'urut', satu: 'satu', semua: 'semua', antrean: 'antrean' };
export const LABEL_ULANG = { urut: 'Play in order', satu: 'Repeat one', semua: 'Repeat all', antrean: 'Queue' };

export const pRange = (min, max, nilai) => `${Math.max(0, Math.min(100, ((nilai - min) / (max - min)) * 100)).toFixed(2)}%`;
export const persenTeks = t => `${Math.round(L.klampTempo(t) * 100)}%`;
const eqHtml = '<span class="mus-eq" aria-hidden="true"><i></i><i></i><i></i></span>';
export const subLagu = v => (v.status === 'memuat'
  ? tr('Memuat…')
  : `${tr('Tempo')} ${persenTeks(v.tempo)} · ${tr('Nada')} ${L.labelPitch(v.pitch)}`);

/* C3: Label & panel akses cepat Sleep Timer di layar pemutar utama. */
export function labelTidurCepat() {
  const info = T.tidurInfo();
  if (!info.aktif) return '';
  if (info.mode === 'waktu') return L.formatWaktu(T.sisaTidurDetik());
  if (info.mode === 'lagu') return tr('Akhir lagu');
  return tr('Akhir daftar');
}

function panelTidurCepatHtml(panelTidurTerbuka) {
  if (!panelTidurTerbuka) return '';
  const info = T.tidurInfo();
  const menit = [15, 30, 45, 60];
  return `<div class="mus-tidur-cepat" data-mus-tidur-panel role="region" aria-label="${tr('Sleep timer cepat')}">
    ${menit.map(m => `<button type="button" class="mus-chip mus-chip-kecil" data-mus="tidur-set" data-mode="waktu" data-menit="${m}">${m} ${tr('mnt')}</button>`).join('')}
    <button type="button" class="mus-chip mus-chip-kecil${info.aktif && info.mode === 'lagu' ? ' on' : ''}" data-mus="tidur-set" data-mode="lagu">${tr('Akhir lagu')}</button>
    ${info.aktif ? `<button type="button" class="mus-chip mus-chip-kecil mus-chip-hantu" data-mus="tidur-batal">${tr('Batalkan')}</button>` : ''}
  </div>`;
}

function modeHtml(lagu, panelTidurTerbuka) {
  const set = ambilSet();
  const antre = A.antreanLagu().length;
  const lencana = set.ulang === 'antrean' && antre > 0 ? `<b>${antre}</b>` : '';
  const fav = !!(lagu && lagu.favorit);
  const infoTidur = T.tidurInfo();
  const lblTidur = labelTidurCepat();
  return `<div class="mus-mode" role="group" aria-label="${tr('Mode pemutaran')}">
      <button type="button" class="mus-modebtn${set.acak !== 'mati' ? ' on' : ''}" data-mus="acak" aria-label="${tr(LABEL_ACAK[set.acak])}">${ikon(IKON_ACAK[set.acak])}</button>
      <button type="button" class="mus-modebtn mus-fav-btn${fav ? ' on' : ''}" data-mus="favorit" aria-pressed="${fav}" aria-label="${tr(fav ? 'Hapus favorit' : 'Tambah favorit')}">${ikon('bintang')}</button>
      <button type="button" class="mus-modebtn mus-tidur-btn${infoTidur.aktif || panelTidurTerbuka ? ' on' : ''}" data-mus="tidur-panel" aria-expanded="${panelTidurTerbuka}" aria-label="${tr('Sleep timer cepat')}">${ikon('jam')}<span class="mus-tidur-lencana" data-mus-out="tidurLabel"${lblTidur ? '' : ' hidden'}>${esc(lblTidur)}</span></button>
      <button type="button" class="mus-modebtn${set.ulang !== 'urut' ? ' on' : ''}" data-mus="ulang" aria-label="${tr(LABEL_ULANG[set.ulang])}">${ikon(IKON_ULANG[set.ulang])}${lencana}</button>
    </div>${panelTidurCepatHtml(panelTidurTerbuka)}`;
}

export function pemutarHtml(v, { tabAktif, editLirikAktif, panelTidurTerbuka }) {
  if (!v.sel) {
    return `<article class="mus-pemutar mus-pemutar-kosong">
      <div class="mus-sampul-besar mus-sampul-kosong" aria-hidden="true">${ikon('nota')}</div>
      <div class="mus-judul-blok">
        <h2 class="mus-judul">${tr('Belum ada lagu')}</h2>
        <p class="mus-sub">${tr(A.bisaPindaiPustakaPerangkat() ? 'Lagu dari penyimpanan akan muncul otomatis.' : 'Impor lagu dari perangkat untuk mulai. Lagu tetap tersimpan di aplikasi.')}</p>
      </div>
      <button type="button" class="mus-tombol-utama" data-mus="impor">${ikon(A.bisaPindaiPustakaPerangkat() ? 'repeat' : 'impor')}<span>${tr(A.bisaPindaiPustakaPerangkat() ? 'Pindai ulang penyimpanan' : 'Impor lagu')}</span></button>
    </article>`;
  }
  const putar = v.status === 'putar';
  const pa = v.loop.a !== null && v.loop.a !== undefined;
  const pb = v.loop.b !== null && v.loop.b !== undefined;
  const ubahTempoNada = Math.abs(v.tempo - 1) >= 0.005 || Math.abs(v.pitch) >= 0.005;
  return `<article class="mus-pemutar${putar ? ' mus-main' : ''} mus-ambient-aktif" data-ambient-id="${esc(v.sel.id)}" style="--mus-ambient-hue:${L.hueDariId(v.sel.id)}">
    <div class="mus-sampul-besar" data-sampul-id="${esc(v.sel.id)}" aria-hidden="true"></div>
    <div class="mus-judul-blok">
      <h2 class="mus-judul" data-mus-out="judul">${esc(v.sel.nama)}</h2>
      ${v.sel.artis || v.sel.album ? `<p class="mus-artis-baris" data-mus-out="artis">${esc([v.sel.artis, v.sel.album].filter(Boolean).join(' · '))}</p>` : ''}
      <p class="mus-sub" data-mus-out="sub">${subLagu(v)}</p>
      <button type="button" class="mus-chip mus-chip-kecil mus-reset-cepat" data-mus="reset-tempo-nada" data-mus-out="resetTempoNada"${ubahTempoNada ? '' : ' hidden'}>${ikon('reset')}<span>${tr('Kembalikan Tempo & Nada normal')}</span></button>
      <div class="mus-status-audio">
        <span class="mus-limiter" role="status" aria-live="polite" data-mus-out="limiter">${v.limiterDb < -1 ? `${tr('Pembatas puncak bekerja')} · ${Math.abs(v.limiterDb).toFixed(1)} dB` : tr('Pembatas puncak siaga')}</span>
        <span class="mus-status-sep" aria-hidden="true">·</span>
        <span class="mus-limiter" data-mus-out="normalisasi">${ambilSet().normalisasiKenyaringan ? `${tr('Normalisasi')} ${v.levelNormalisasiDb > 0 ? '+' : ''}${v.levelNormalisasiDb.toFixed(1)} dB` : tr('Normalisasi mati')}</span>
        ${(v.sel.bpm || v.sel.nadaDasar) ? `<span class="mus-status-sep" aria-hidden="true">·</span><span class="mus-limiter" data-mus-out="ai-info">${esc([v.sel.bpm ? `${v.sel.bpm} BPM` : '', v.sel.nadaDasar || ''].filter(Boolean).join(' · '))}</span>` : ''}
        ${v.modeStreaming ? `<span class="mus-status-sep" aria-hidden="true">·</span><span class="mus-limiter mus-stream-pill" data-mus-out="stream">${tr('Hemat RAM')}</span>` : ''}
      </div>
    </div>
    <div class="mus-gel-blok">
      ${gelHtml(v)}
      <div class="mus-waktu"><span data-mus-out="posisi">${L.formatWaktu(v.posisi)}</span><span data-mus-out="sisa">−${L.formatWaktu(Math.max(0, v.durasi - v.posisi))}</span></div>
    </div>
    <div class="mus-transport" role="group" aria-label="${tr('Kontrol pemutaran')}" aria-describedby="mus-pintasan">
      <button type="button" class="mus-btn" data-mus="sebelumnya" aria-keyshortcuts="P" aria-label="${tr('Sebelumnya')}">${ikon('prev')}</button>
      <button type="button" class="mus-btn" data-mus="mundur" aria-label="${tr('Mundur 10 detik')}">${ikon('mundur')}</button>
      <button type="button" class="mus-play" data-mus="putar" data-mus-out="putar" aria-keyshortcuts="Space" aria-label="${putar ? tr('Jeda') : tr('Putar')}">${ikon(putar ? 'pause' : 'play')}</button>
      <button type="button" class="mus-btn" data-mus="maju" aria-label="${tr('Maju 10 detik')}">${ikon('maju')}</button>
      <button type="button" class="mus-btn" data-mus="berikutnya" aria-keyshortcuts="N" aria-label="${tr('Berikutnya')}">${ikon('next')}</button>
    </div>
    <p id="mus-pintasan" class="mus-sr-only">${tr('Pintasan keyboard: Spasi putar atau jeda, panah kiri dan kanan mundur atau maju 5 detik, N lagu berikutnya, P lagu sebelumnya.')}</p>
    ${modeHtml(v.sel, panelTidurTerbuka)}
    <div class="mus-loop" role="group" aria-label="${tr('Loop A-B')}">
      <button type="button" class="mus-chip" data-mus="loop-a">A <span data-mus-out="a">${pa ? L.formatWaktu(v.loop.a) : '–'}</span></button>
      <button type="button" class="mus-chip" data-mus="loop-b">B <span data-mus-out="b">${pb ? L.formatWaktu(v.loop.b) : '–'}</span></button>
      <button type="button" class="mus-chip${pa && pb && v.loop.aktif ? ' on' : ''}" data-mus="loop-on" data-mus-out="loopOn"
        aria-pressed="${!!(pa && pb && v.loop.aktif)}"${pa && pb ? '' : ' disabled'}>${ikon('loop')}<span>${tr('Ulangi A–B')}</span></button>
      <button type="button" class="mus-chip mus-chip-hantu" data-mus="loop-reset" data-mus-out="loopReset"${pa || pb ? '' : ' disabled'}>${tr('Hapus A–B')}</button>
    </div>
    <div class="mus-loop-halus" data-mus-out="loopHalus" role="group" aria-label="${tr('Geser halus A–B')}"${pa || pb ? '' : ' hidden'}>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="loop-geser" data-titik="a" data-delta="-0.5" data-mus-out="loopAMin"${pa ? '' : ' disabled'}>A −0.5s</button>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="loop-geser" data-titik="a" data-delta="0.5" data-mus-out="loopAPlus"${pa ? '' : ' disabled'}>A +0.5s</button>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="loop-geser" data-titik="b" data-delta="-0.5" data-mus-out="loopBMin"${pb ? '' : ' disabled'}>B −0.5s</button>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="loop-geser" data-titik="b" data-delta="0.5" data-mus-out="loopBPlus"${pb ? '' : ' disabled'}>B +0.5s</button>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="loop-simpan" data-mus-out="loopSimpan"${pa && pb ? '' : ' disabled'}>${ikon('plus')}<span>${tr('Simpan segmen')}</span></button>
    </div>
    ${alatSekunderHtml(v, tabAktif, editLirikAktif)}
  </article>`;
}

function speedTrainerHtml(dis) {
  const st = M.infoSpeedTrainer();
  const mulaiOpsi = [0.6, 0.7, 0.75, 0.8];
  const targetOpsi = [1.0, 1.1, 1.2];
  const langkahOpsi = [0.05, 0.1];
  const tiapOpsi = [1, 2, 4];
  return `<div class="mus-trainer" data-mus-trainer>
    <div class="mus-baris-saklar">
      <div>
        <strong class="mus-trainer-judul">${tr('Speed Trainer (Loop A–B)')}</strong>
        <p class="mus-catatan">${st.aktif ? `${tr('Putaran')} ${st.putaran} · ${Math.round(st.mulai * 100)}% → ${Math.round(st.target * 100)}% (+${Math.round(st.langkah * 100)}% / ${st.setiapPutaran}×)` : tr('Naikkan tempo otomatis tiap beberapa putaran loop A–B.')}</p>
      </div>
      <button type="button" class="mus-saklar${st.aktif ? ' on' : ''}" role="switch" aria-checked="${st.aktif}" aria-label="${tr('Speed Trainer (Loop A–B)')}" data-mus="trainer-toggle"${dis}><span></span></button>
    </div>
    <div class="mus-trainer-opsi"${st.aktif ? '' : ' hidden'}>
      <div class="mus-trainer-baris"><span>${tr('Mulai')}</span><div class="mus-pg-inline">${mulaiOpsi.map(x => `<button type="button" class="mus-chip mus-chip-kecil${Math.abs(st.mulai - x) < 0.005 ? ' on' : ''}" data-mus="trainer-opsi" data-kunci="mulai" data-nilai="${x}">${Math.round(x * 100)}%</button>`).join('')}</div></div>
      <div class="mus-trainer-baris"><span>${tr('Target')}</span><div class="mus-pg-inline">${targetOpsi.map(x => `<button type="button" class="mus-chip mus-chip-kecil${Math.abs(st.target - x) < 0.005 ? ' on' : ''}" data-mus="trainer-opsi" data-kunci="target" data-nilai="${x}">${Math.round(x * 100)}%</button>`).join('')}</div></div>
      <div class="mus-trainer-baris"><span>${tr('Naik')}</span><div class="mus-pg-inline">${langkahOpsi.map(x => `<button type="button" class="mus-chip mus-chip-kecil${Math.abs(st.langkah - x) < 0.005 ? ' on' : ''}" data-mus="trainer-opsi" data-kunci="langkah" data-nilai="${x}">+${Math.round(x * 100)}%</button>`).join('')}</div></div>
      <div class="mus-trainer-baris"><span>${tr('Tiap')}</span><div class="mus-pg-inline">${tiapOpsi.map(x => `<button type="button" class="mus-chip mus-chip-kecil${st.setiapPutaran === x ? ' on' : ''}" data-mus="trainer-opsi" data-kunci="setiapPutaran" data-nilai="${x}">${x}×</button>`).join('')}</div></div>
    </div>
  </div>`;
}

export function kontrolHtml(v) {
  const dis = v.sel ? '' : ' disabled';
  const disPitch = (!v.sel || v.modeStreaming) ? ' disabled' : '';
  const tp = Math.round(L.klampTempo(v.tempo) * 100);
  const pTempo = pRange(50, 200, tp);
  const pPitch = pRange(L.PITCH_MIN, L.PITCH_MAX, v.pitch);
  const preset = L.PRESET_TEMPO.map(x => {
    const on = Math.abs(v.tempo - x) < 0.001;
    return `<button type="button" class="mus-chip${on ? ' on' : ''}" data-mus="tempo-preset" data-nilai="${x}" aria-pressed="${on}"${dis}>${Math.round(x * 100)}%</button>`;
  }).join('');
  return `<section class="mus-kartu" aria-labelledby="mus-h-tempo">
    <header class="mus-kartu-kepala">
      <div><h3 id="mus-h-tempo">${tr('Tempo')}</h3><p class="mus-catatan">${tr('Lebih cepat atau lambat, nada tidak berubah')}</p></div>
      <output class="mus-nilai" data-mus-out="tempoNilai">${tp}%</output>
    </header>
    <input type="range" class="mus-range" style="--p:${pTempo}" min="50" max="200" step="1" value="${tp}" data-mus-range="tempo" aria-label="${tr('Tempo')}"${dis}>
    <div class="mus-skala" aria-hidden="true"><span>50%</span><span>100%</span><span>200%</span></div>
    <div class="mus-preset">${preset}</div>
    <button type="button" class="mus-chip mus-chip-hantu mus-chip-lebar" data-mus="tempo-reset"${dis}>${ikon('reset')}<span>${tr('Atur ulang')}</span></button>
    ${speedTrainerHtml(dis)}
  </section>
  <section class="mus-kartu" aria-labelledby="mus-h-nada">
    <header class="mus-kartu-kepala">
      <div><h3 id="mus-h-nada">${tr('Nada')}</h3><p class="mus-catatan">${tr(v.modeStreaming ? 'Mode hemat RAM menjaga nada asli untuk berkas panjang.' : 'Naik atau turun semitone, kecepatan tidak berubah')}</p></div>
      <output class="mus-nilai" data-mus-out="pitchNilai">${L.labelPitch(v.pitch)}</output>
    </header>
    <input type="range" class="mus-range" style="--p:${pPitch}" min="${L.PITCH_MIN}" max="${L.PITCH_MAX}" step="${L.PITCH_LANGKAH}" value="${L.angkaPitch(v.pitch)}" data-mus-range="pitch" aria-label="${tr('Nada')}"${disPitch}>
    <div class="mus-skala" aria-hidden="true"><span>−12</span><span>0</span><span>+12</span></div>
    <div class="mus-nada-baris">
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="pitch-step" data-nilai="-1"${disPitch} aria-label="${tr('Turun 1 semitone')}">−1</button>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="pitch-step" data-nilai="-0.01"${disPitch} aria-label="${tr('Turun 0,01 semitone')}">−0.01</button>
      <input type="text" class="mus-angka" inputmode="decimal" autocomplete="off"
        value="${L.angkaPitch(v.pitch)}" data-mus-num="pitch" aria-label="${tr('Nada (semitone)')}"${disPitch}>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="pitch-step" data-nilai="0.01"${disPitch} aria-label="${tr('Naik 0,01 semitone')}">+0.01</button>
      <button type="button" class="mus-chip mus-chip-kecil" data-mus="pitch-step" data-nilai="1"${disPitch} aria-label="${tr('Naik 1 semitone')}">+1</button>
    </div>
    <button type="button" class="mus-chip mus-chip-hantu mus-chip-lebar" data-mus="pitch-reset"${disPitch}>${ikon('reset')}<span>${tr('Atur ulang')}</span></button>
  </section>`;
}

/* Pelindung sentuhan scroll vertikal pada slider Tempo & Nada:
   jika pengguna sedang menggulir halaman Musik naik/turun dengan jari dan
   tidak sengaja menyentuh slider range, pulihkan nilai semula agar lagu tidak
   tiba-tiba berubah menjadi high-pitch/low-pitch dan tersimpan permanen. */
let jagaRange = null;

export function rangeSedangDibatalkan(el) {
  if (!jagaRange || jagaRange.el !== el || !jagaRange.batal) return false;
  if (el.dataset.musRange === 'tempo') el.value = String(Math.round(L.klampTempo(jagaRange.tempoAwal) * 100));
  else el.value = L.angkaPitch(jagaRange.pitchAwal);
  return true;
}

export function pasangPelindungSlider({ ambilTampilan, aktif, setTeks }) {
  document.addEventListener('pointerdown', e => {
    if (!aktif() || e.pointerType !== 'touch') return;
    const r = e.target?.closest?.('[data-mus-range]');
    if (!r || r.disabled) return;
    const v = ambilTampilan();
    jagaRange = {
      id: e.pointerId, el: r, jenis: r.dataset.musRange,
      x0: Number(e.clientX) || 0, y0: Number(e.clientY) || 0,
      tempoAwal: v.tempo, pitchAwal: v.pitch, batal: false,
    };
  }, { passive: true });
  document.addEventListener('pointermove', e => {
    if (!jagaRange || jagaRange.batal) return;
    if (jagaRange.id !== undefined && e.pointerId !== undefined && e.pointerId !== jagaRange.id) return;
    const dx = Math.abs((Number(e.clientX) || 0) - jagaRange.x0);
    const dy = Math.abs((Number(e.clientY) || 0) - jagaRange.y0);
    if (dy <= 10 || dy <= dx * 1.2) return;
    jagaRange.batal = true;
    const { el, jenis, tempoAwal, pitchAwal } = jagaRange;
    if (jenis === 'tempo') {
      const tp = Math.round(L.klampTempo(tempoAwal) * 100);
      el.value = String(tp);
      el.style.setProperty('--p', pRange(50, 200, tp));
      setTeks('[data-mus-out="tempoNilai"]', `${tp}%`);
      if (M.keadaan().durasi) M.setTempo(tempoAwal);
    } else {
      el.value = L.angkaPitch(pitchAwal);
      el.style.setProperty('--p', pRange(L.PITCH_MIN, L.PITCH_MAX, pitchAwal));
      setTeks('[data-mus-out="pitchNilai"]', L.labelPitch(pitchAwal));
      const angka = document.querySelector('[data-mus-num="pitch"]');
      if (angka) angka.value = L.angkaPitch(pitchAwal);
      if (M.keadaan().durasi) M.setPitch(pitchAwal);
    }
  }, { passive: true });
  const selesai = e => {
    if (!jagaRange) return;
    if (jagaRange.id !== undefined && e.pointerId !== undefined && e.pointerId !== jagaRange.id) return;
    jagaRange = null;
  };
  document.addEventListener('pointerup', selesai, { passive: true });
  document.addEventListener('pointercancel', selesai, { passive: true });
}

/* C2: Gestur swipe kiri/kanan pada sampul album untuk ganti lagu cepat. */
let swipeSampul = null;
function resetSwipeSampul() {
  if (!swipeSampul) return;
  swipeSampul.el.classList.remove('mus-sampul-seret');
  swipeSampul.el.style.transform = '';
  swipeSampul = null;
}

export function pasangSwipeSampul(aktif) {
  document.addEventListener('pointerdown', e => {
    if (!aktif()) return;
    if (typeof e.button === 'number' && e.button !== 0) return;
    const art = e.target.closest?.('.mus-sampul-besar:not(.mus-sampul-kosong)');
    if (!art) return;
    swipeSampul = { id: e.pointerId, el: art, x0: Number(e.clientX) || 0, y0: Number(e.clientY) || 0, dx: 0, dy: 0, gerak: false };
  });
  document.addEventListener('pointermove', e => {
    if (!swipeSampul) return;
    if (swipeSampul.id !== undefined && e.pointerId !== undefined && e.pointerId !== swipeSampul.id) return;
    const dx = (Number(e.clientX) || 0) - swipeSampul.x0;
    const dy = (Number(e.clientY) || 0) - swipeSampul.y0;
    swipeSampul.dx = dx; swipeSampul.dy = dy;
    if (!swipeSampul.gerak) {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { resetSwipeSampul(); return; }
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        swipeSampul.gerak = true;
        swipeSampul.el.classList.add('mus-sampul-seret');
      }
    }
    if (!swipeSampul.gerak) return;
    swipeSampul.el.style.transform = `translateX(${Math.max(-76, Math.min(76, Math.round(dx * 0.65)))}px)`;
  });
  document.addEventListener('pointerup', e => {
    if (!swipeSampul) return;
    if (swipeSampul.id !== undefined && e.pointerId !== undefined && e.pointerId !== swipeSampul.id) return;
    const { dx, dy, gerak } = swipeSampul;
    resetSwipeSampul();
    if (gerak && Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy)) A.gantiLagu(dx < 0 ? 1 : -1);
  });
  document.addEventListener('pointercancel', resetSwipeSampul);
}

export function pustakaHtml(v) {
  const antre = A.antreanLagu();
  const langsung = A.bisaPindaiPustakaPerangkat();
  const itemRingkas = v.daftar.slice(0, 5);
  const items = itemRingkas.map(x => {
    const aktif = v.sel && x.id === v.sel.id;
    const sedang = aktif && v.status === 'putar';
    const dalamAntre = antre.includes(x.id);
    const asal = x.sumber === 'perangkat' && x.lokasi ? ` · ${x.lokasi}` : '';
    return `<li class="mus-item${aktif ? ' aktif' : ''}">
      <button type="button" class="mus-item-buka" data-mus="pilih" data-id="${esc(x.id)}" aria-current="${aktif ? 'true' : 'false'}">
        <span class="mus-thumb-wrap"><span class="mus-thumb" data-sampul-id="${esc(x.id)}"></span>${sedang ? eqHtml : ''}</span>
        <span class="mus-item-teks">
          <span class="mus-item-judul">${esc(x.nama)}</span>
          <span class="mus-item-sub">${L.formatWaktu(x.durasi)}${x.ukuran ? ` · ${L.formatUkuran(x.ukuran)}` : ''}${esc(asal)}</span>
        </span>
      </button>
      <button type="button" class="mus-item-antre${dalamAntre ? ' on' : ''}" data-mus="antre" data-id="${esc(x.id)}" aria-pressed="${dalamAntre}" aria-label="${tr(dalamAntre ? 'Keluarkan dari antrean' : 'Tambahkan ke antrean')}">
        ${ikon(dalamAntre ? 'check' : 'plus')}
      </button>
      ${x.sumber === 'perangkat' ? '' : `<button type="button" class="mus-item-hapus" data-mus="hapus" data-id="${esc(x.id)}" aria-label="${tr('Hapus lagu')}">
        ${ikon('trash')}<span class="mus-hapus-teks">${tr('Ketuk lagi')}</span>
      </button>`}
    </li>`;
  }).join('');
  const statusPindai = A.statusPindaiPustakaPerangkat();
  const kosong = langsung
    ? statusPindai === 'izin'
      ? tr('Izinkan akses audio agar semua lagu di penyimpanan muncul di sini.')
      : statusPindai === 'siap'
        ? tr('Tidak ditemukan audio di penyimpanan perangkat.')
        : statusPindai === 'gagal'
          ? tr('Gagal membaca lagu di penyimpanan. Ketuk Pindai ulang.')
          : tr('Pustaka perangkat sedang dipindai; lagu akan muncul otomatis di sini.')
    : tr('Belum ada lagu. Lagu yang sudah diunduh di perangkat juga bisa diimpor.');
  return `<section class="mus-kartu mus-pustaka" aria-labelledby="mus-h-pustaka">
    <header class="mus-kartu-kepala">
      <div><h3 id="mus-h-pustaka">${tr('Pustaka')}</h3><p class="mus-catatan">${v.daftar.length} ${tr('lagu')}</p></div>
      <button type="button" class="mus-tombol" data-mus="impor">${ikon(langsung ? 'repeat' : 'plus')}<span>${tr(langsung ? 'Pindai ulang' : 'Impor')}</span></button>
    </header>
    ${!langsung ? `<button type="button" class="mus-chip mus-chip-hantu" data-mus="folder-impor">${ikon('list')}<span>${tr('Impor folder musik')}</span></button>` : `<button type="button" class="mus-chip mus-chip-hantu" data-mus="berkas-impor">${ikon('plus')}<span>${tr('Impor lagu')}</span></button>`}
    ${langsung ? `<p class="mus-pustaka-batas">${tr('Audio yang diindeks Android muncul otomatis. Berkas privat atau belum diindeks tidak dapat dipindai Hara; WebM di koleksi video memerlukan izin video.')}</p>` : ''}
    ${items
      ? `<ul class="mus-daftar">${items}</ul>`
      : `<p class="mus-kosong-kecil">${kosong}</p>`}
    ${v.daftar.length > 5 ? `<button type="button" class="mus-tombol mus-pustaka-lebih" data-mus="pustaka">${ikon('list')}<span>${tr('Lihat semua lagu')} (${v.daftar.length})</span>${ikon('chev')}</button>` : ''}
  </section>`;
}
