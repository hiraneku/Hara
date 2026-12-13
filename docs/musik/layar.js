/* Layar Musik (koordinator utama — C13):
   Memadukan sub-modul layar-gelombang.js (waveform & seek bar), layar-lirik.js
   (lirik interaktif, penanda, segmen A–B, & tab alat), serta layar-kontrol.js
   (transport, mode, sleep timer cepat, tempo/Speed Trainer, nada, & pustaka ringkas). */

import { cur, go, onAfterRender } from '../core/router.js?v=20261213161145';
import { esc } from '../core/dom.js?v=20261213161145';
import { t as tr } from '../core/i18n.js?v=20261213161145';
import { toast } from '../core/toast.js?v=20261213161145';
import * as M from './mesin.js?v=20261213161145';
import * as S from './simpan.js?v=20261213161145';
import * as L from './logika.js?v=20261213161145';
import * as A from './aksi.js?v=20261213161145';
import * as T from './tidur.js?v=20261213161145';
import { ikon } from './ikon.js?v=20261213161145';
import { bukaDaftarSemua } from './daftar-layar.js?v=20261213161145';
import { segarSampul, terapkanAtmosfer, lupakanWarnaAtmosfer } from './sampul-dom.js?v=20261213161145';
import { ambilSet } from './set.js?v=20261213161145';
import { parseLrc } from './lirik.js?v=20261213161145';
import { bukaLirikPenuh } from './lirik-penuh.js?v=20261213161145';
import {
  warnaGelombang, gambarGel, sedangSeretGel, posisiSeretGel,
  pasangObserverGel, pasangInteraksiGel,
} from './layar-gelombang.js?v=20261213161145';
import {
  ambilBarisLrc, resetSorotLirik, perbaruiSorotLirik,
} from './layar-lirik.js?v=20261213161145';
import {
  LABEL_ACAK, LABEL_ULANG, pRange, persenTeks, subLagu,
  labelTidurCepat, pemutarHtml, kontrolHtml, pustakaHtml,
} from './layar-kontrol.js?v=20261213161145';

export { warnaGelombang, ambilBarisLrc };

let hapusSiap = null;
let hapusTimer = null;
let kunciPustaka = '';
let tabAktif = 'lirik';        /* Tab alat sekunder (B2): 'lirik' | 'penanda' | 'detail' */
let editLirikAktif = false;    /* Editor lirik langsung (B3) */
let panelTidurTerbuka = false; /* C3: Panel akses cepat sleep timer di pemutar utama */
let tidurTickTimer = null;
let swipeSampul = null;        /* C2: Gestur swipe kiri/kanan pada sampul album */

/* Lagu yang ditampilkan + nilai kontrolnya. Kalau lagu belum dimuat di mesin,
   nilai diambil dari pengaturan tersimpan. */
function tampilan() {
  const k = M.keadaan();
  const daftar = S.daftarLagu();
  let sel = k.id ? S.laguById(k.id) : null;
  if (!sel) {
    const tid = S.terakhirId();
    sel = (tid && S.laguById(tid)) || daftar[0] || null;
  }
  if (!sel) {
    return {
      sel: null, daftar, terpasang: false, status: 'kosong', durasi: 0, modeStreaming: false,
      tempo: L.TEMPO_RESET, pitch: 0, loop: { ...L.LOOP_KOSONG }, posisi: 0, limiterDb: 0, levelNormalisasiDb: 0,
    };
  }
  const terpasang = k.id === sel.id && k.status !== 'kosong';
  if (terpasang) {
    return {
      sel, daftar, terpasang, status: k.status, durasi: k.durasi || sel.durasi || 0, modeStreaming: !!k.modeStreaming,
      tempo: k.tempo, pitch: k.pitch, loop: k.loop, posisi: k.posisi, limiterDb: k.limiterDb || 0, levelNormalisasiDb: k.levelNormalisasiDb || 0,
    };
  }
  const a = S.aturLagu(sel.id);
  return {
    sel, daftar, terpasang, status: 'jeda', durasi: sel.durasi || 0, modeStreaming: false,
    tempo: a.tempo, pitch: a.pitch, loop: a.loop, posisi: a.posisi, limiterDb: 0, levelNormalisasiDb: 0,
  };
}

export function musikView() {
  const v = tampilan();
  const bisa = M.didukung();
  const peringatan = bisa ? '' : `<p class="mus-peringatan">${tr('Peramban ini tidak mendukung pemutar audio.')}</p>`;
  const latar = v.sel ? `<div class="mus-latar" data-sampul-id="${esc(v.sel.id)}" aria-hidden="true"></div>` : '';
  return `<div class="mus mus-pemutar-halaman" data-mus-root>
    ${latar}
    <header class="mus-atas">
      <p class="mus-atas-teks">${v.daftar.length} ${tr('lagu di perangkat')}</p>
      <div class="mus-atas-aksi">
        <button type="button" class="mus-ikon-btn" data-mus="impor" aria-label="${tr(A.bisaPindaiPustakaPerangkat() ? 'Pindai ulang penyimpanan' : 'Impor lagu')}">${ikon(A.bisaPindaiPustakaPerangkat() ? 'repeat' : 'impor')}</button>
        <button type="button" class="mus-ikon-btn" data-mus="buka-pustaka" aria-label="${tr('Pustaka lagu')}">${ikon('cari')}</button>
        <button type="button" class="mus-ikon-btn" data-mus="antrean" aria-label="${tr('Antrean')} (${A.antreanLagu().length})">${ikon('antrean')}<b class="mus-lencana-antrean">${A.antreanLagu().length}</b></button>
        <button type="button" class="mus-ikon-btn" data-mus="daftar" aria-label="${tr('Daftar putar')}">${ikon('list')}</button>
        <button type="button" class="mus-ikon-btn" data-mus="eq" aria-label="${tr('Efek & Visual')}">${ikon('eq')}</button>
        <button type="button" class="mus-ikon-btn" data-mus="pengaturan" aria-label="${tr('Pengaturan Musik')}">${ikon('sliders')}</button>
      </div>
    </header>
    ${peringatan}
    <div class="mus-kolom mus-kiri">${pemutarHtml(v, { tabAktif, editLirikAktif, panelTidurTerbuka })}</div>
    <div class="mus-kolom mus-kanan">${kontrolHtml(v)}${pustakaHtml(v)}</div>
    <input type="file" accept=".lrc,text/plain" class="mus-berkas" data-mus-lrc hidden>
    <input type="file" accept="image/*" class="mus-berkas" data-mus-cover hidden>
    <input type="file" accept="audio/*,video/webm,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus,.flac,.webm,.weba,.mka,.aif,.aiff,.caf,.3gp" multiple class="mus-berkas" data-mus-berkas hidden>
    <input type="file" accept="audio/*,video/webm,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus,.flac,.webm,.weba,.mka,.aif,.aiff" multiple webkitdirectory directory class="mus-berkas" data-mus-folder hidden>
  </div>`;
}

function set(sel, teks) {
  const el = document.querySelector(sel);
  if (el && el.textContent !== teks) el.textContent = teks;
}

function render() {
  if (cur === 'musik') go('musik', { segar: true });
}

/* Dipanggil dari onMesin: lagu baru → render penuh; tick waktu → jalur cepat ringan. */
export function segarkanLayar(jenis) {
  if (cur !== 'musik') return;
  const adaDOM = !!document.querySelector('.mus-pemutar:not(.mus-pemutar-kosong)');
  const v = tampilan();
  if (jenis === 'lagu' || adaDOM !== !!v.sel) { editLirikAktif = false; resetSorotLirik(); render(); return; }
  if (!v.sel) return;

  const posisiTampil = sedangSeretGel() && posisiSeretGel() !== null ? posisiSeretGel() : v.posisi;
  set('[data-mus-out="posisi"]', L.formatWaktu(posisiTampil));
  set('[data-mus-out="sisa"]', `−${L.formatWaktu(Math.max(0, v.durasi - posisiTampil))}`);
  set('[data-mus-out="limiter"]', v.limiterDb < -1 ? `${tr('Pembatas puncak bekerja')} · ${Math.abs(v.limiterDb).toFixed(1)} dB` : tr('Pembatas puncak siaga'));

  const offsetLirik = L.klampOffsetLirik(v.sel.lirikOffset);
  perbaruiSorotLirik(ambilBarisLrc(v.sel.id, v.sel.lirikLrc), posisiTampil + offsetLirik, v.sel.lirikLrc, set);

  if (jenis === 'waktu') {
    gambarGel({ ...v, posisi: posisiTampil });
    return;
  }

  set('[data-mus-out="judul"]', v.sel.nama);
  set('[data-mus-out="sub"]', subLagu(v));
  set('[data-mus-out="normalisasi"]', ambilSet().normalisasiKenyaringan ? `${tr('Normalisasi')} ${v.levelNormalisasiDb > 0 ? '+' : ''}${v.levelNormalisasiDb.toFixed(1)} dB` : tr('Normalisasi mati'));
  set('[data-mus-out="tempoNilai"]', persenTeks(v.tempo));
  set('[data-mus-out="pitchNilai"]', L.labelPitch(v.pitch));

  const rentang = document.querySelector('[data-mus-range="tempo"]');
  if (rentang && document.activeElement !== rentang) rentang.value = String(Math.round(L.klampTempo(v.tempo) * 100));
  if (rentang) rentang.style.setProperty('--p', pRange(50, 200, Math.round(L.klampTempo(v.tempo) * 100)));
  const rPitch = document.querySelector('[data-mus-range="pitch"]');
  if (rPitch && document.activeElement !== rPitch) rPitch.value = L.angkaPitch(v.pitch);
  if (rPitch) rPitch.style.setProperty('--p', pRange(L.PITCH_MIN, L.PITCH_MAX, v.pitch));
  const angka = document.querySelector('[data-mus-num="pitch"]');
  if (angka && document.activeElement !== angka) angka.value = L.angkaPitch(v.pitch);

  document.querySelectorAll('[data-mus="tempo-preset"]').forEach(b => {
    const on = Math.abs(v.tempo - Number(b.dataset.nilai)) < 0.001;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });

  const putar = v.status === 'putar';
  const btn = document.querySelector('[data-mus-out="putar"]');
  if (btn) {
    const ikonBaru = putar ? 'pause' : 'play';
    if (btn.dataset.ikon !== ikonBaru) {
      btn.dataset.ikon = ikonBaru;
      btn.innerHTML = ikon(ikonBaru);
      btn.setAttribute('aria-label', putar ? tr('Jeda') : tr('Putar'));
    }
  }
  document.querySelector('.mus-pemutar')?.classList.toggle('mus-main', putar);

  const pa = v.loop.a !== null && v.loop.a !== undefined;
  const pb = v.loop.b !== null && v.loop.b !== undefined;
  set('[data-mus-out="a"]', pa ? L.formatWaktu(v.loop.a) : '–');
  set('[data-mus-out="b"]', pb ? L.formatWaktu(v.loop.b) : '–');
  const on = document.querySelector('[data-mus-out="loopOn"]');
  if (on) {
    on.disabled = !(pa && pb);
    on.setAttribute('aria-pressed', String(!!(pa && pb && v.loop.aktif)));
    on.classList.toggle('on', !!(pa && pb && v.loop.aktif));
  }
  const reset = document.querySelector('[data-mus-out="loopReset"]');
  if (reset) reset.disabled = !(pa || pb);
  const halus = document.querySelector('[data-mus-out="loopHalus"]');
  if (halus) {
    halus.hidden = !(pa || pb);
    const aMin = halus.querySelector('[data-mus-out="loopAMin"]');
    const aPlus = halus.querySelector('[data-mus-out="loopAPlus"]');
    const bMin = halus.querySelector('[data-mus-out="loopBMin"]');
    const bPlus = halus.querySelector('[data-mus-out="loopBPlus"]');
    const simpan = halus.querySelector('[data-mus-out="loopSimpan"]');
    if (aMin) aMin.disabled = !pa;
    if (aPlus) aPlus.disabled = !pa;
    if (bMin) bMin.disabled = !pb;
    if (bPlus) bPlus.disabled = !pb;
    if (simpan) simpan.disabled = !(pa && pb);
  }

  const kunci = `${v.sel.id}|${v.status}|${v.daftar.length}`;
  if (kunci !== kunciPustaka) {
    kunciPustaka = kunci;
    const kartu = document.querySelector('.mus-pustaka');
    if (kartu) {
      kartu.outerHTML = pustakaHtml(v);
      segarSampul(document.querySelector('.mus-pustaka'));
    }
  }

  gambarGel({ ...v, posisi: posisiTampil });
}

/* ── aksi dari pengguna ── */

async function siapkanLalu(fn) {
  const v = tampilan();
  if (!v.sel) return;
  const k = M.keadaan();
  if (k.id === v.sel.id && k.status === 'memuat') { A.antrikan(v.sel.id, fn); return; }
  if (!v.terpasang) {
    await A.mainkanLagu(v.sel.id, { putar: false });
    if (M.keadaan().id !== v.sel.id) return;
  }
  if (!M.keadaan().durasi) return;
  fn();
}

async function putarSel() {
  const v = tampilan();
  if (!v.sel) { toast(tr('Belum ada lagu')); return; }
  if (!v.terpasang) { await A.mainkanLagu(v.sel.id); return; }
  await A.togglePutarUtama();
}

function seekDenganMuat(detik) { siapkanLalu(() => M.seek(detik)); }
function aturNada(nilai) { siapkanLalu(() => M.setPitch(nilai)); }

function hapusDenganDuaKetuk(btn) {
  const id = btn.dataset.id;
  if (hapusSiap !== id) {
    clearTimeout(hapusTimer);
    document.querySelectorAll('.mus-item-hapus.siap').forEach(b => b.classList.remove('siap'));
    hapusSiap = id;
    btn.classList.add('siap');
    hapusTimer = setTimeout(() => { hapusSiap = null; btn.classList.remove('siap'); }, 3000);
    return;
  }
  clearTimeout(hapusTimer);
  hapusSiap = null;
  A.hapusLagu(id).then(render);
}

function segarLabelTidur() {
  const lbl = labelTidurCepat();
  const el = document.querySelector('[data-mus-out="tidurLabel"]');
  if (el) { el.textContent = lbl; el.hidden = !lbl; }
}

function aturTickTidur() {
  if (tidurTickTimer) { clearInterval(tidurTickTimer); tidurTickTimer = null; }
  const info = T.tidurInfo();
  if (cur !== 'musik' || !info.aktif || info.mode !== 'waktu') return;
  tidurTickTimer = setInterval(() => {
    if (cur !== 'musik' || !T.tidurInfo().aktif) { aturTickTidur(); return; }
    segarLabelTidur();
  }, 1000);
  if (typeof tidurTickTimer.unref === 'function') tidurTickTimer.unref();
}

/* C2: Gestur swipe kiri/kanan pada sampul album untuk ganti lagu cepat. */
function resetSwipeSampul() {
  if (!swipeSampul) return;
  swipeSampul.el.classList.remove('mus-sampul-seret');
  swipeSampul.el.style.transform = '';
  swipeSampul = null;
}

function onSampulDown(e) {
  if (cur !== 'musik') return;
  if (typeof e.button === 'number' && e.button !== 0) return;
  const art = e.target.closest?.('.mus-sampul-besar:not(.mus-sampul-kosong)');
  if (!art) return;
  swipeSampul = { id: e.pointerId, el: art, x0: Number(e.clientX) || 0, y0: Number(e.clientY) || 0, dx: 0, dy: 0, gerak: false };
}

function onSampulMove(e) {
  if (!swipeSampul) return;
  if (swipeSampul.id !== undefined && e.pointerId !== undefined && e.pointerId !== swipeSampul.id) return;
  const dx = (Number(e.clientX) || 0) - swipeSampul.x0;
  const dy = (Number(e.clientY) || 0) - swipeSampul.y0;
  swipeSampul.dx = dx;
  swipeSampul.dy = dy;
  if (!swipeSampul.gerak) {
    if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { resetSwipeSampul(); return; }
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      swipeSampul.gerak = true;
      swipeSampul.el.classList.add('mus-sampul-seret');
    }
  }
  if (!swipeSampul.gerak) return;
  const geser = Math.max(-76, Math.min(76, Math.round(dx * 0.65)));
  swipeSampul.el.style.transform = `translateX(${geser}px)`;
}

function onSampulUp(e) {
  if (!swipeSampul) return;
  if (swipeSampul.id !== undefined && e.pointerId !== undefined && e.pointerId !== swipeSampul.id) return;
  const { dx, dy, gerak } = swipeSampul;
  resetSwipeSampul();
  if (gerak && Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy)) {
    A.gantiLagu(dx < 0 ? 1 : -1);
  }
}

export function pasangLayar() {
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  pasangInteraksiGel({ ambilTampilan: tampilan, seekDenganMuat, setTeks: set });
  document.addEventListener('pointerdown', onSampulDown);
  document.addEventListener('pointermove', onSampulMove);
  document.addEventListener('pointerup', onSampulUp);
  document.addEventListener('pointercancel', resetSwipeSampul);
  document.addEventListener('keydown', onKey);
  T.dengarTidur(() => {
    if (cur === 'musik') { render(); aturTickTidur(); }
  });
  onAfterRender(v => {
    if (v === 'musik') sesudahRender();
    else aturTickTidur();
  });
}

function sesudahRender() {
  pasangObserverGel(tampilan);
  kunciPustaka = '';
  resetSorotLirik();
  const v = tampilan();
  const pemutar = document.querySelector('.mus-pemutar[data-ambient-id]');
  if (pemutar && v.sel) terapkanAtmosfer(pemutar, v.sel.id);
  gambarGel(v);
  aturTickTidur();
}

function onClick(e) {
  if (cur !== 'musik') return;
  const b = e.target.closest('[data-mus]');
  if (!b || b.disabled) return;
  switch (b.dataset.mus) {
    case 'tab': {
      const target = b.dataset.tab;
      if (!['lirik', 'penanda', 'detail'].includes(target)) return;
      tabAktif = target;
      document.querySelectorAll('[data-mus="tab"]').forEach(btn => {
        const on = btn.dataset.tab === tabAktif;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-selected', String(on));
      });
      document.querySelectorAll('[data-tab-panel]').forEach(panel => {
        panel.hidden = panel.dataset.tabPanel !== tabAktif;
      });
      return;
    }
    case 'favorit': {
      const v = tampilan(); if (!v.sel) return;
      const baru = !v.sel.favorit;
      S.perbaruiLagu(v.sel.id, { favorit: baru });
      b.classList.toggle('on', baru);
      b.setAttribute('aria-pressed', String(baru));
      b.setAttribute('aria-label', tr(baru ? 'Hapus favorit' : 'Tambah favorit'));
      toast(tr(baru ? 'Ditambahkan ke favorit' : 'Dihapus dari favorit'));
      return;
    }
    case 'lirik-edit': editLirikAktif = true; tabAktif = 'lirik'; render(); return;
    case 'lirik-batal': editLirikAktif = false; render(); return;
    case 'lirik-simpan': {
      const v = tampilan(); if (!v.sel) return;
      const teks = String(document.querySelector('[data-mus-lirik-teks]')?.value || '').slice(0, 512 * 1024);
      S.perbaruiLagu(v.sel.id, { lirikLrc: teks });
      editLirikAktif = false;
      resetSorotLirik();
      toast(tr('Lirik disimpan'));
      render();
      return;
    }
    case 'lirik-penuh': bukaLirikPenuh(); return;
    case 'lirik-seek': {
      const v = tampilan();
      const detik = Number(b.dataset.waktu);
      const offset = L.klampOffsetLirik(v.sel?.lirikOffset);
      if (Number.isFinite(detik)) seekDenganMuat(Math.max(0, detik - offset));
      return;
    }
    case 'lirik-offset': {
      const v = tampilan(); if (!v.sel) return;
      const delta = Number(b.dataset.delta);
      const baru = delta === 0 ? 0 : L.klampOffsetLirik((Number(v.sel.lirikOffset) || 0) + delta);
      S.perbaruiLagu(v.sel.id, { lirikOffset: baru });
      resetSorotLirik();
      render();
      return;
    }
    case 'tidur-panel': panelTidurTerbuka = !panelTidurTerbuka; render(); return;
    case 'tidur-set': {
      const mode = b.dataset.mode || 'waktu';
      const menit = Number(b.dataset.menit) || 30;
      const setCfg = ambilSet();
      const ok = T.mulaiTidur({ mode, menit, panjang: A.jumlahDaftarAktif(), fadeDetik: setCfg.tidurFadeDetik });
      if (ok) {
        panelTidurTerbuka = false;
        toast(mode === 'waktu' ? `${tr('Sleep timer')}: ${menit} ${tr('mnt')}` : `${tr('Sleep timer')}: ${tr('Akhir lagu')}`);
      }
      render();
      return;
    }
    case 'tidur-batal': T.batalTidur(); panelTidurTerbuka = false; toast(tr('Sleep timer dibatalkan')); render(); return;
    case 'lirik-impor': document.querySelector('[data-mus-lrc]')?.click(); return;
    case 'lirik-hapus': { const v = tampilan(); if (v.sel) { S.perbaruiLagu(v.sel.id, { lirikLrc: '' }); editLirikAktif = false; resetSorotLirik(); render(); } return; }
    case 'penanda-tambah': {
      const v = tampilan(); if (!v.sel) return;
      const detik = Math.max(0, Math.min(v.durasi || v.sel.durasi || 0, v.posisi || 0));
      const list = Array.isArray(v.sel.penandaPosisi) ? v.sel.penandaPosisi.slice() : [];
      if (list.some(p => Math.abs(p.detik - detik) < 2)) { toast(tr('Sudah ada penanda di dekat posisi ini')); return; }
      if (list.length >= 30) { toast(tr('Maksimal 30 penanda per lagu')); return; }
      list.push({ detik, nama: `${tr('Penanda')} ${L.formatWaktu(detik)}` });
      S.perbaruiLagu(v.sel.id, { penandaPosisi: list }); render(); return;
    }
    case 'penanda-main': {
      const v = tampilan(), detik = Number(b.dataset.waktu) || 0;
      if (!v.sel) return;
      if (M.keadaan().id === v.sel.id && M.keadaan().status !== 'kosong') M.seek(detik);
      else { S.simpanAtur(v.sel.id, { ...S.aturLagu(v.sel.id), posisi: detik }); A.mainkanLagu(v.sel.id); }
      return;
    }
    case 'penanda-hapus': {
      const v = tampilan(); if (!v.sel) return;
      const list = Array.isArray(v.sel.penandaPosisi) ? v.sel.penandaPosisi.slice() : [];
      list.splice(Number(b.dataset.indeks), 1); S.perbaruiLagu(v.sel.id, { penandaPosisi: list }); render(); return;
    }
    case 'catat-momen': {
      const v = tampilan(); if (!v.sel) return;
      import('./momen-catatan.js?v=20261213161145')
        .then(mod => mod.catatMomenLagu(v.sel, v.posisi))
        .catch(() => toast(tr('Gagal mencatat momen lagu')));
      return;
    }
    case 'metadata-simpan': {
      const v = tampilan(); if (!v.sel) return;
      const nilai = key => document.querySelector(`[data-mus-meta="${key}"]`)?.value.trim() || '';
      const nama = nilai('nama'); if (!nama) { toast(tr('Judul lagu tidak boleh kosong')); return; }
      S.perbaruiLagu(v.sel.id, { nama, artis: nilai('artis'), album: nilai('album'), metaKustom: true }); M.beritahu('metadata');
      toast(tr('Detail lagu disimpan')); render(); return;
    }
    case 'sampul-pilih': document.querySelector('[data-mus-cover]')?.click(); return;
    case 'folder-impor': document.querySelector('[data-mus-folder]')?.click(); return;
    case 'berkas-impor': document.querySelector('[data-mus-berkas]')?.click(); return;
    case 'impor':
      if (A.bisaPindaiPustakaPerangkat()) A.pindaiPustakaPerangkat({ pesan: true, paksaMinta: true }).then(render);
      else document.querySelector('[data-mus-berkas]')?.click();
      return;
    case 'antrean': go('musik-antrean'); return;
    case 'pengaturan': go('musik-set'); return;
    case 'daftar': bukaDaftarSemua(); go('musik-daftar'); return;
    case 'eq': go('musik-efek'); return;
    case 'buka-pustaka':
    case 'pustaka': go('musik-pustaka'); return;
    case 'putar': putarSel(); return;
    case 'sebelumnya': A.gantiLagu(-1); return;
    case 'berikutnya': A.gantiLagu(1); return;
    case 'mundur': seekDenganMuat(Math.max(0, tampilan().posisi - 10)); return;
    case 'maju': seekDenganMuat(tampilan().posisi + 10); return;
    case 'pilih': A.aturAntrean(null); A.mainkanLagu(b.dataset.id); return;
    case 'acak': {
      const nanti = L.berikutnyaDalam(L.MODE_ACAK, ambilSet().acak);
      A.aturMode({ acak: nanti }); toast(tr(LABEL_ACAK[nanti])); render(); return;
    }
    case 'ulang': {
      const nanti = L.berikutnyaDalam(L.MODE_ULANG, ambilSet().ulang);
      A.aturMode({ ulang: nanti }); toast(tr(LABEL_ULANG[nanti])); render(); return;
    }
    case 'antre': {
      const masuk = A.toggleAntrean(b.dataset.id);
      toast(tr(masuk ? 'Ditambahkan ke antrean' : 'Dikeluarkan dari antrean')); render(); return;
    }
    case 'hapus': hapusDenganDuaKetuk(b); return;
    case 'tempo-preset': siapkanLalu(() => M.setTempo(Number(b.dataset.nilai))); return;
    case 'tempo-reset': siapkanLalu(() => M.setTempo(L.TEMPO_RESET)); return;
    case 'pitch-reset': aturNada(0); return;
    case 'pitch-step': aturNada(L.klampPitch(tampilan().pitch + Number(b.dataset.nilai))); return;
    case 'loop-a': siapkanLalu(() => M.tandai('a')); return;
    case 'loop-b': siapkanLalu(() => M.tandai('b')); return;
    case 'loop-geser': siapkanLalu(() => M.geserTitikLoop(b.dataset.titik, Number(b.dataset.delta))); return;
    case 'loop-simpan': {
      const v = tampilan();
      if (!v.sel || v.loop.a === null || v.loop.b === null) return;
      const daftar = L.normalisasiSegmenLoop(v.sel.segmenLoop, v.durasi);
      if (daftar.length >= L.SEGMEN_LOOP_MAKS) { toast(tr('Maksimal 20 segmen per lagu')); return; }
      const seg = L.buatSegmenLoop({ nama: `${tr('Segmen')} ${daftar.length + 1}`, a: v.loop.a, b: v.loop.b, tempo: v.tempo, pitch: v.pitch, durasi: v.durasi });
      if (!seg) return;
      daftar.push(seg);
      S.perbaruiLagu(v.sel.id, { segmenLoop: daftar });
      tabAktif = 'penanda';
      toast(tr('Segmen latihan disimpan'));
      render();
      return;
    }
    case 'segmen-muat': {
      const v = tampilan(); if (!v.sel) return;
      const seg = L.normalisasiSegmenLoop(v.sel.segmenLoop, v.durasi).find(s => s.id === b.dataset.segmenId);
      if (!seg) return;
      S.simpanAtur(v.sel.id, { tempo: seg.tempo, pitch: seg.pitch, loop: { a: seg.a, b: seg.b, aktif: true }, posisi: seg.a });
      siapkanLalu(() => M.terapkanSegmenLoop(seg));
      toast(`${tr('Memuat segmen')}: ${seg.nama}`);
      render();
      return;
    }
    case 'segmen-hapus': {
      const v = tampilan(); if (!v.sel) return;
      const daftar = L.normalisasiSegmenLoop(v.sel.segmenLoop, v.durasi).filter(s => s.id !== b.dataset.segmenId);
      S.perbaruiLagu(v.sel.id, { segmenLoop: daftar }); render(); return;
    }
    case 'trainer-toggle': { const st = M.infoSpeedTrainer(); M.aturSpeedTrainer({ aktif: !st.aktif }); render(); return; }
    case 'trainer-opsi': {
      const kunci = b.dataset.kunci, nilai = Number(b.dataset.nilai);
      if (!['mulai', 'target', 'langkah', 'setiapPutaran'].includes(kunci) || !Number.isFinite(nilai)) return;
      M.aturSpeedTrainer({ [kunci]: nilai }); render(); return;
    }
    case 'loop-on': {
      const v = tampilan();
      if (v.loop && v.loop.a !== null && v.loop.b !== null) M.setLoopAktif(!v.loop.aktif);
      return;
    }
    case 'loop-reset': siapkanLalu(() => M.resetLoop()); return;
    default:
  }
}

function onChange(e) {
  const t = e.target;
  if (!t || !t.matches) return;
  if (t.matches('[data-mus-lrc]')) {
    const file = t.files?.[0]; t.value = '';
    if (!file) return;
    if (file.size > 512 * 1024) { toast(tr('Berkas LRC terlalu besar')); return; }
    const v = tampilan();
    file.text().then(teks => {
      if (!v.sel || !parseLrc(teks).length) { toast(tr('Format LRC tidak dikenali')); return; }
      S.perbaruiLagu(v.sel.id, { lirikLrc: teks.slice(0, 512 * 1024) }); render();
    }).catch(() => toast(tr('Berkas LRC tidak dapat dibaca')));
    return;
  }
  if (t.matches('[data-mus-cover]')) {
    const file = t.files?.[0]; t.value = '';
    const v = tampilan();
    if (!file || !v.sel) return;
    if (!/^image\/(jpeg|png|webp|gif)$/i.test(file.type) || file.size > 8 * 1024 * 1024) { toast(tr('Sampul harus JPEG, PNG, WebP, atau GIF di bawah 8 MB')); return; }
    S.simpanSampul(v.sel.id, file).then(() => { lupakanWarnaAtmosfer(v.sel.id); S.perbaruiLagu(v.sel.id, { sampulAda: true, sampulDiperiksa: true, sampulKustom: true }); M.beritahu('sampul'); render(); }).catch(() => toast(tr('Sampul tidak dapat disimpan')));
    return;
  }
  if (t.matches('[data-mus-berkas], [data-mus-folder]')) {
    const berkas = Array.from(t.files || []);
    t.value = '';
    A.imporBerkas(berkas).then(render);
    return;
  }
  if (t.matches('[data-mus-num="pitch"]')) {
    const n = parseFloat(String(t.value).replace(',', '.'));
    if (Number.isFinite(n)) aturNada(L.klampPitch(n));
    else t.value = L.angkaPitch(tampilan().pitch);
  }
}

function onInput(e) {
  const t = e.target;
  if (!t || !t.matches || !t.matches('[data-mus-range]')) return;
  const nilai = Number(t.value);
  if (t.dataset.musRange === 'tempo') {
    t.style.setProperty('--p', pRange(50, 200, nilai));
    siapkanLalu(() => M.setTempo(nilai / 100));
  } else {
    t.style.setProperty('--p', pRange(L.PITCH_MIN, L.PITCH_MAX, nilai));
    const k = L.klampPitch(nilai);
    set('[data-mus-out="pitchNilai"]', L.labelPitch(k));
    const angka = document.querySelector('[data-mus-num="pitch"]');
    if (angka && document.activeElement !== angka) angka.value = L.angkaPitch(k);
    aturNada(k);
  }
}

function onKey(e) {
  if (cur !== 'musik') return;
  const t = e.target;
  if (t && t.closest && t.closest('[data-mus-gel]') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault();
    seekDenganMuat(tampilan().posisi + (e.key === 'ArrowLeft' ? -5 : 5));
    return;
  }
  if (t && t.closest && t.closest('input, textarea, button, select, [contenteditable]')) return;
  if (e.key === ' ') { e.preventDefault(); putarSel(); return; }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); seekDenganMuat(tampilan().posisi + (e.key === 'ArrowLeft' ? -5 : 5)); return; }
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  if (e.key.toLowerCase() === 'n') { e.preventDefault(); A.gantiLagu(1); }
  if (e.key.toLowerCase() === 'p') { e.preventDefault(); A.gantiLagu(-1); }
}
