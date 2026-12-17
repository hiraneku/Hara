/* Modul Musik: mendaftarkan layar 'musik' dan 'musik-set' (Pengaturan Musik),
   menghubungkan event mesin ke penyimpanan dan layar, serta memasang kontrol
   layar kunci. Dipasang dari app.js seperti modul lain. */

import { registerViews, cur, go, onAfterRender } from '../core/router.js?v=20261216024527';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import * as M from './mesin.js?v=20261216024527';
import * as A from './aksi.js?v=20261216024527';
import { musikView, pasangLayar, segarkanLayar } from './layar.js?v=20261216024527';
import { pengaturanView, pasangPengaturan } from './pengaturan.js?v=20261216024527';
import { daftarView, pasangDaftar } from './daftar-layar.js?v=20261216024527';
import { eqView, pasangEq, terapkanEqTersimpan } from './eq-layar.js?v=20261216024527';
import { efekView, effectView, pasangEfek } from './efek-layar.js?v=20261216024527';
import { terapkanEfekTersimpan } from './efek.js?v=20261216024527';
import { pustakaView, pasangPustakaLagu } from './pustaka-layar.js?v=20261216024527';
import { pasangKontrolNotifikasi, sinkronkanKontrolNotifikasi } from './kontrol-notif.js?v=20261216024527';
import * as S from './simpan.js?v=20261216024527';
import { ambilSet } from './set.js?v=20261216024527';
import { pasangPanelKartu, segarkanKartuMusik } from './kartu.js?v=20261216024527';
import { pasangMiniPlayer, segarkanMiniPlayer } from './mini-player.js?v=20261216024527';
import { pasangLirikPenuh, segarkanLirikPenuh } from './lirik-penuh.js?v=20261216024527';
import { pasangTautanMomenMusik } from './momen-catatan.js?v=20261216024527';
import { segarSampul } from './sampul-dom.js?v=20261216024527';
import * as R from './riwayat.js?v=20261216024527';

/* B15: Lazy-load sub-layar sekunder Musik agar cold start aplikasi tetap ringan.
   Modul baru dimuat on-demand saat layar pertama kali dibuka lalu di-cache di memori. */
const LAZY_SUBLAYAR = {
  'musik-visual': {
    muat: () => import('./visual-layar.js?v=20261216024527'),
    view: 'visualView',
    pasang: 'pasangVisual',
  },
  'musik-antrean': {
    muat: () => import('./antrean-layar.js?v=20261216024527'),
    view: 'antreanView',
    pasang: 'pasangAntrean',
  },
  'musik-pintar': {
    muat: () => import('./pintar-layar.js?v=20261216024527'),
    view: 'pintarView',
    pasang: 'pasangPintar',
  },
  'musik-riwayat': {
    muat: () => import('./riwayat-layar.js?v=20261216024527'),
    view: 'riwayatView',
    pasang: 'pasangRiwayat',
  },
  'musik-ai': {
    muat: () => import('./ai-layar.js?v=20261216024527'),
    view: 'aiMusikView',
    pasang: 'pasangAiMusik',
  },
};

const cacheSubLayar = new Map();
const janjiSubLayar = new Map();

export function pramuatSubLayarMusik(rute) {
  const cfg = LAZY_SUBLAYAR[rute];
  if (!cfg) return Promise.resolve(null);
  if (cacheSubLayar.has(rute)) return Promise.resolve(cacheSubLayar.get(rute));
  if (!janjiSubLayar.has(rute)) {
    const p = cfg.muat().then(mod => {
      cacheSubLayar.set(rute, mod);
      if (typeof mod[cfg.pasang] === 'function') mod[cfg.pasang]();
      return mod;
    }).finally(() => janjiSubLayar.delete(rute));
    janjiSubLayar.set(rute, p);
  }
  return janjiSubLayar.get(rute);
}

export function statusSubLayarMusik() {
  return Object.keys(LAZY_SUBLAYAR).reduce((acc, k) => {
    acc[k] = cacheSubLayar.has(k);
    return acc;
  }, {});
}

function buatViewLazy(rute) {
  const cfg = LAZY_SUBLAYAR[rute];
  return () => {
    const mod = cacheSubLayar.get(rute);
    if (mod && typeof mod[cfg.view] === 'function') return mod[cfg.view]();
    pramuatSubLayarMusik(rute).then(() => {
      if (cur === rute) go(rute, { segar: true });
    }).catch(() => {});
    return `<div class="mus mus-set" data-mus-lazy="${rute}"><p class="mus-kosong-kecil">${tr('Memuat…')}</p></div>`;
  };
}

let simpanTimer = null;
let posisiTerakhirSimpan = 0;
let pindaiTerakhir = 0;
let pindaiJalan = false;
let updateKontrolTerakhir = 0;
let riwayatIdTerakhir = null;
let sampulNotifId = '';
let sampulNotifData = '';

function sinkronInfoDanArtwork(lagu, keadaan) {
  if (!lagu) {
    sampulNotifId = '';
    sampulNotifData = '';
    M.aturInfoSistem({ artis: '', album: '', artwork: '' });
    return { paksaArtwork: false };
  }
  M.aturInfoSistem({ artis: lagu.artis || '', album: lagu.album || '', artwork: sampulNotifId === lagu.id ? sampulNotifData : '' });
  if (!lagu.sampulAda) {
    const berubah = sampulNotifId !== lagu.id || sampulNotifData !== '';
    sampulNotifId = lagu.id;
    sampulNotifData = '';
    return { artwork: '', paksaArtwork: berubah };
  }
  const targetId = lagu.id;
  S.dataUrlSampul(targetId).then(dataUrl => {
    const k = M.keadaan();
    if (k.id !== targetId) return;
    sampulNotifId = targetId;
    sampulNotifData = dataUrl || '';
    M.aturInfoSistem({ artis: lagu.artis || '', album: lagu.album || '', artwork: sampulNotifData });
    sinkronkanKontrolNotifikasi(S.laguById(targetId), k, { artwork: sampulNotifData, paksaArtwork: true });
  }).catch(() => {});
  return {};
}

function sinkronKontrolSistem(jenis, keadaan) {
  const sekarang = Date.now();
  if (jenis === 'waktu' && sekarang - updateKontrolTerakhir < 1200) return;
  if (!['lagu', 'status', 'atur', 'waktu', 'metadata', 'sampul'].includes(jenis)) return;
  updateKontrolTerakhir = sekarang;
  const lagu = S.laguById(keadaan.id);
  let infoArt = {};
  if (jenis === 'lagu' || jenis === 'sampul' || jenis === 'metadata') {
    infoArt = sinkronInfoDanArtwork(lagu, keadaan) || {};
  }
  const artwork = infoArt.artwork !== undefined
    ? infoArt.artwork
    : (lagu && sampulNotifId === lagu.id ? sampulNotifData : undefined);
  const opsi = artwork !== undefined ? { artwork, ...(infoArt.paksaArtwork ? { paksaArtwork: true } : {}) } : {};
  sinkronkanKontrolNotifikasi(lagu, keadaan, opsi);
}

function segarkanPustakaPerangkat() {
  if (!A.bisaPindaiPustakaPerangkat() || pindaiJalan || Date.now() - pindaiTerakhir < 5000) return;
  pindaiJalan = true;
  pindaiTerakhir = Date.now();
  A.pindaiPustakaPerangkat().finally(() => {
    pindaiJalan = false;
    if (cur === 'musik') go('musik', { segar: true });
  });
}

/* Simpan pengaturan (tempo, nada, loop, posisi) setelah jeda singkat,
   supaya geseran slider tidak menulis berkali-kali. */
function jadwalSimpan() {
  clearTimeout(simpanTimer);
  simpanTimer = setTimeout(() => A.simpanPosisiSekarang(), 300);
}

function onMesin(jenis, k) {
  if ((jenis === 'status' || jenis === 'lagu') && k.status === 'putar' && k.id && k.id !== riwayatIdTerakhir) {
    R.catatPutar(k.id, Date.now(), k.durasi || S.laguById(k.id)?.durasi || 0);
    riwayatIdTerakhir = k.id;
  }
  sinkronKontrolSistem(jenis, k);
  if (jenis === 'lagu') {
    if (k.id) {
      const p = M.puncakAktif(160);
      if (p && p.length) S.simpanGelombang(k.id, p);
    }
    A.jalankanTundaan(k.id);
  }
  if (jenis === 'status' && k.status === 'kosong') A.batalkanTundaan();
  if (jenis === 'atur') jadwalSimpan();
  if (jenis === 'status' && (k.status === 'jeda' || k.status === 'selesai')) A.simpanPosisiSekarang();
  if (jenis === 'status' && k.status === 'selesai') setTimeout(() => A.selesaiLagu(), 0);
  if (jenis === 'waktu') A.periksaTransisi(k);
  if (jenis === 'waktu' && k.status === 'putar' && Date.now() - posisiTerakhirSimpan > 4000) {
    posisiTerakhirSimpan = Date.now();
    A.simpanPosisiSekarang();
  }
  if (jenis === 'lagu') posisiTerakhirSimpan = Date.now();
  if (jenis === 'sampul') segarSampul(document);

  if (cur === 'musik') segarkanLayar(jenis);
  segarkanMiniPlayer(jenis);
  segarkanLirikPenuh(jenis);
  if (cur === 'home') {
    /* Perbarui kartu musik secara in-place (termasuk saat ganti lagu) agar Beranda bebas kedip & lag. */
    if (jenis === 'lagu') {
      const adaKartu = document.querySelector('.mk[data-mk-id]');
      if (adaKartu) segarkanKartuMusik({ gantiLagu: true });
      else go('home', { segar: true });
    } else {
      segarkanKartuMusik();
    }
  }
}

export const musikModule = {
  id: 'musik',
  name: 'Musik',
  color: '#A9CFA6',

  init() {
    daftarkanKonteksLayar('musik', layar => {
      const k = M.keadaan();
      const adaLagu = Boolean(k.id || k.judul);
      return {
        modul: 'musik',
        namaModul: 'Musik',
        terkunci: false,
        tab: layar.startsWith('musik-') ? layar.slice(6) : 'putar',
        state: {
          status: k.status || 'diam',
          ...(adaLagu ? { judul: k.judul || '' } : {}),
          tempo: `${Math.round((k.tempo || 1) * 100)}%`,
          pitch: k.pitch || 0,
        },
        selection: adaLagu ? {
          jenis: 'lagu',
          id: String(k.id || ''),
          judul: k.judul || '',
          ekstra: { status: k.status || 'diam', tempo: k.tempo || 1, pitch: k.pitch || 0 },
        } : null,
        chips: adaLagu ? [
          { id: 'ms-lofi', label: 'Suasana Lo-Fi', prompt: 'Atur musik jadi suasana lo-fi santai' },
          { id: 'ms-slow', label: 'Slowed + Reverb', prompt: 'Aktifkan resep slowed reverb' },
          { id: 'ms-eq', label: 'Status Audio', prompt: 'Bagaimana status tempo, pitch, dan efek lagu sekarang?' },
        ] : [
          { id: 'ms-dj', label: 'Saran lagu mood', prompt: 'Rekomendasikan suasana lagu untuk sekarang' },
          { id: 'ms-wrap', label: 'Statistik musik', prompt: 'Ringkas statistik pemutar musikku' },
        ],
      };
    });
    registerViews(
      { musik: musikView, 'musik-set': pengaturanView, 'musik-daftar': daftarView, 'musik-pustaka': pustakaView, 'musik-efek': efekView, 'musik-effect': effectView, 'musik-eq': eqView, 'musik-visual': buatViewLazy('musik-visual'), 'musik-ai': buatViewLazy('musik-ai'), 'musik-antrean': buatViewLazy('musik-antrean'), 'musik-pintar': buatViewLazy('musik-pintar'), 'musik-riwayat': buatViewLazy('musik-riwayat') },
      { musik: 'Musik', 'musik-set': 'Pengaturan Musik', 'musik-daftar': 'Daftar Putar', 'musik-pustaka': 'Pustaka lagu', 'musik-efek': 'Efek & Visual', 'musik-effect': 'Effect', 'musik-eq': 'Ekualiser', 'musik-visual': 'Visualizer', 'musik-ai': 'AI Studio Musik', 'musik-antrean': 'Antrean', 'musik-pintar': 'Daftar putar pintar', 'musik-riwayat': 'Riwayat & statistik' },
      { 'musik-set': 'musik', 'musik-daftar': 'musik', 'musik-pustaka': 'musik', 'musik-efek': 'musik', 'musik-effect': 'musik-efek', 'musik-eq': 'musik-efek', 'musik-visual': 'musik-efek', 'musik-ai': 'musik-efek', 'musik-antrean': 'musik', 'musik-pintar': 'musik-daftar', 'musik-riwayat': 'musik' },
    );
    pasangLayar();
    pasangDaftar();
    pasangEq();
    pasangEfek();
    pasangPengaturan();
    pasangPustakaLagu();
    pasangMiniPlayer();
    pasangLirikPenuh();
    pasangTautanMomenMusik();
    pasangKontrolNotifikasi({
      play: () => A.lanjutkanAtauMulai(),
      pause: () => M.jeda(),
      sedangPutar: () => M.keadaan().status === 'putar',
      duck: on => M.aturDucking(on),
      previous: () => A.gantiLagu(-1),
      next: () => A.gantiLagu(1),
      seekTo: positionMs => M.seek(positionMs / 1000),
      rewind: () => M.lompat(-10),
      forward: () => M.lompat(10),
    });
    terapkanEqTersimpan();
    terapkanEfekTersimpan();
    const setAwal = ambilSet();
    M.aturNormalisasiKenyaringan(setAwal.normalisasiKenyaringan);
    M.aturKeluaranAudio({ volumeApp: setAwal.volumeApp, balance: setAwal.balance, audioMono: setAwal.audioMono });
    pasangPanelKartu();
    M.dengar(onMesin);
    onAfterRender(layar => {
      segarSampul(document);
      segarkanMiniPlayer('render');
      if (layar === 'musik') segarkanPustakaPerangkat();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') { M.pulihkanAudioLatar(); if (cur === 'musik') segarkanPustakaPerangkat(); }
    });
    M.pasangAksiSistem({
      sebelumnya: () => A.gantiLagu(-1),
      berikutnya: () => A.gantiLagu(1),
    });
    /* Saat aplikasi disembunyikan (layar kunci, pindah aplikasi), simpan posisi. */
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') A.simpanPosisiSekarang();
    });
  },
};

/* Dipakai kartu beranda: putar/jeda, lagu sebelumnya, & lagu berikutnya. */
export const togglePutarMusik = id => A.togglePutarUtama(id);
export const prevLaguMusik = () => A.gantiLagu(-1);
export const nextLaguMusik = () => A.gantiLagu(1);
