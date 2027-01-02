/* Mesin audio pemutar musik.

   - Tempo & pitch: SoundTouch (vendor/soundtouch, LGPL-2.1). Tempo mengubah
     kecepatan tanpa mengubah nada; pitch (semitone) berdiri sendiri.
     Diverifikasi di Node: tempo 0,5 menghasilkan 2× jumlah frame dengan
     frekuensi sama; pitch +12 menggandakan frekuensi.
   - Loop A-B dijalankan di sini: saat posisi mencapai B, lompat ke A.
   - Media Session: judul & kontrol di layar kunci, sejauh didukung platform.

   Modul ini tidak menyentuh penyimpanan. Perubahan diumumkan lewat dengar(). */

import { PitchShifter } from '../vendor/soundtouch/soundtouch.js?v=20261216024527';
import { buatRantaiEfek } from './efek-dsp.js?v=20261216024527';
import { terapkanCrossfadeMasuk } from './wrapped.js?v=20261216024527';
import {
  klampTempo, klampPitch, klampPosisi, loopBerikutnya, tandaiLoop, geserLoop,
  sahkanLoop, puncakGelombang, LOOP_KOSONG, LOMPAT_DETIK,
  EQ_FREKUENSI, EQ_AWAL, normalisasiEq, gainNormalisasi, kurvaCrossfade,
  SPEED_TRAINER_AWAL, normalisasiSpeedTrainer, langkahSpeedTrainer,
  harusPakaiStreaming,
} from './logika.js?v=20261216024527';

const pendengar = new Set();
/* Umumkan perubahan dari luar mesin (mis. sampul baru tersedia). */
export function beritahu(jenis) { kirim(jenis); }

export function dengar(fn) {
  pendengar.add(fn);
  return () => pendengar.delete(fn);
}
function kirim(jenis) {
  const k = keadaan();
  pendengar.forEach(fn => { try { fn(jenis, k); } catch (e) { /* pendengar rusak tidak boleh menghentikan audio */ } });
}

let ctx = null;
let gain = null;
let shifter = null;
let buffer = null;
let modePutar = 'buffer';        /* buffer (SoundTouch) | stream (C12 hemat RAM) */
let elemenStream = null;
let urlStream = null;
let sumberStream = null;
let idAktif = null;
let judulAktif = '';
let status = 'kosong';           /* kosong | memuat | jeda | putar | selesai */
let sedangAkanPutar = false;     /* true saat muatLagu akan langsung diikuti putar() */
let durasi = 0;
let tempo = 1;
let pitch = 0;
let loop = { ...LOOP_KOSONG };
let token = 0;                   /* membatalkan muat yang sudah usang */
let timer = null;
/* Deck: satu lagu yang sedang/akan diputar, dengan node pemudarnya sendiri.
   Deck aktif memegang status (judul, durasi, loop, dst.); deck keluar memudar
   sebentar saat transisi crossfade. */
let pudarAktif = null;           /* GainNode pemudar untuk deck aktif */
let deckAktif = null;
let berikut = null;              /* deck berikutnya yang sudah dimuat (crossfade) */
let tokenBerikut = 0;
let memudar = [];                /* deck keluar yang masih memudar */
let tokenPudar = 0;              /* membatalkan pemudaran sleep timer */
let tidurPudar = null;           /* { g, selesaiMs } pengawal wall-clock sleep fade */
const cacheGelombang = new Map(); /* id → puncak, hanya di memori */

export const didukung = () => !!(globalThis.AudioContext || globalThis.webkitAudioContext);

export function keadaan() {
  const posisi = modePutar === 'stream'
    ? (elemenStream ? klampPosisi(elemenStream.currentTime, durasi) : 0)
    : (shifter ? klampPosisi(shifter.timePlayed, durasi) : 0);
  return {
    status,
    bermain: status === 'putar',
    id: idAktif,
    judul: judulAktif,
    durasi,
    posisi: status === 'selesai' ? durasi : posisi,
    levelNormalisasiDb: deckAktif ? 20 * Math.log10(Math.max(0.001, deckAktif.levelNormal || 1)) : 0,
    limiterDb: kompres ? Math.min(0, Number(kompres.reduction) || 0) : 0,
    modeStreaming: modePutar === 'stream',
    akanPutar: sedangAkanPutar,
    tempo,
    pitch,
    loop: { ...loop },
  };
}

/* Volume dinaikkan sedikit dibanding keluaran mentah SoundTouch, lalu dijepit
   kompresor supaya tidak pecah. */
export const VOLUME = 1.6;
let elemenSistem = null;     /* <audio> tersembunyi: agar Android/Chrome menampilkan kontrol media */
let kompres = null;
let volumeGain = null;       /* B7: Volume aplikasi independen & downmix mono */
let balancePanner = null;    /* B7: Stereo Balance L/R */
let duckGain = null;         /* GainNode khusus ducking (A2.3) agar notifikasi singkat tidak mem-pause lagu */
let analyser = null;         /* B6: AnalyserNode on-demand untuk Visualizer (0 CPU saat tidak dibuka) */
let duckAktif = false;
let keluaranAudio = { volumeApp: 100, balance: 0, audioMono: false };
let infoSistem = { artis: '', album: '', artwork: '' };
/* Ekualiser: 10 filter peaking berantai (dibangun saat konteks audio dibuat).
   Preamp = offset gain sebelum pita; Q = lebar pita untuk semua pita. */
let eqNodes = null;
let eqKeadaan = normalisasiEq(EQ_AWAL);
let efekMasuk = null;
let efekKeluar = null;
let efekRantai = null;
let efekKeadaan = null;
let normalisasiKenyaringan = false;
let deckLevel = 1;

/* Atur efek pemutar. set: { id: { aktif, p } } dari efek.js. Berlaku langsung saat bermain. */
export function aturNormalisasiKenyaringan(aktif) {
  normalisasiKenyaringan = !!aktif;
  for (const d of [deckAktif, berikut]) {
    if (!d) continue;
    d.level = normalisasiKenyaringan ? d.levelNormal : 1;
    d.pudar.gain.cancelScheduledValues(ctx?.currentTime || 0);
    d.pudar.gain.setValueAtTime(d.level, ctx?.currentTime || 0);
  }
  deckLevel = deckAktif?.level || 1;
  kirim('atur');
}

export function aturEfek(set) {
  efekKeadaan = set;
  if (efekRantai) efekRantai.atur(set);
}

function terapkanEq() {
  const aktif = eqKeadaan.aktif;
  if (eqNodes) {
    eqNodes.forEach((n, i) => {
      n.gain.value = aktif ? eqKeadaan.gain[i] : 0;
      n.Q.value = eqKeadaan.q;
    });
  }
  if (gain) gain.gain.value = VOLUME * Math.pow(10, (aktif ? eqKeadaan.preamp : 0) / 20);
}

/* Atur ekualiser. gain: 10 nilai dB (-20..20, dua desimal); q: 0.3..4; preamp: dB.
   aktif=false = datar dan preamp nol (bypass). */
export function setEq(patch = {}) {
  eqKeadaan = normalisasiEq({ ...eqKeadaan, ...patch });
  terapkanEq();
  kirim('eq');
}

function bangunKeluaran(c) {
  gain = c.createGain();
  eqNodes = EQ_FREKUENSI.map(f => {
    const n = c.createBiquadFilter();
    n.type = 'peaking';
    n.frequency.value = f;
    n.Q.value = eqKeadaan.q;
    n.gain.value = 0;
    return n;
  });
  kompres = c.createDynamicsCompressor();
  kompres.threshold.value = -2;
  kompres.knee.value = 0;
  kompres.ratio.value = 20;
  kompres.attack.value = 0.003;
  kompres.release.value = 0.15;
  gain.connect(eqNodes[0]);
  for (let i = 0; i < eqNodes.length - 1; i++) eqNodes[i].connect(eqNodes[i + 1]);
  /* Rantai efek: ekualiser -> efek aktif -> kompresor. Efek mati tidak memproses audio. */
  efekMasuk = c.createGain();
  efekKeluar = c.createGain();
  eqNodes[eqNodes.length - 1].connect(efekMasuk);
  efekKeluar.connect(kompres);
  efekRantai = buatRantaiEfek(c, efekMasuk, efekKeluar);
  efekRantai.atur(efekKeadaan || {});
  terapkanEq();
  volumeGain = c.createGain();
  balancePanner = typeof c.createStereoPanner === 'function' ? c.createStereoPanner() : null;
  duckGain = c.createGain();
  duckGain.gain.value = duckAktif ? 0.25 : 1;
  kompres.connect(volumeGain);
  if (balancePanner) {
    volumeGain.connect(balancePanner);
    balancePanner.connect(duckGain);
  } else {
    volumeGain.connect(duckGain);
  }
  terapkanKeluaranAudio();
  /* Di Android native (Capacitor), MusicControlsPlugin + MusicPlaybackService sudah
     mengelola MediaSession, ForegroundService, & AudioFocus secara native.
     Mengalirkan Web Audio lewat MediaStreamDestination -> <audio> di Android WebView
     justru membuat Chromium WebView meminta AudioFocus kedua yang mencabut AudioFocus
     MusicControlsPlugin (menyebabkan lagu langsung ter-pause sendiri setelah Play!)
     sekaligus memicu resampling WebRTC / drift sample rate (pitch berubah).
     Jadi di Android native keluarkan audio langsung ke speaker (c.destination). */
  langsungDipasang = false;
  elemenSistem = null;
  if (!androidPunyaMediaSessionNative() && c.createMediaStreamDestination && typeof Audio !== 'undefined') {
    const tujuan = c.createMediaStreamDestination();
    duckGain.connect(tujuan);
    elemenSistem = new Audio();
    elemenSistem.srcObject = tujuan.stream;
    elemenSistem.setAttribute('playsinline', '');
    if (!('srcObject' in elemenSistem)) { elemenSistem = null; duckGain.connect(c.destination); }
  } else {
    duckGain.connect(c.destination);
  }
}

function terapkanKeluaranAudio() {
  const vol = Math.max(0, Math.min(1, keluaranAudio.volumeApp / 100));
  const pan = Math.max(-1, Math.min(1, keluaranAudio.balance / 100));
  if (volumeGain) {
    try {
      volumeGain.gain.value = vol;
      volumeGain.channelCount = keluaranAudio.audioMono ? 1 : 2;
      volumeGain.channelCountMode = keluaranAudio.audioMono ? 'explicit' : 'max';
    } catch { volumeGain.gain.value = vol; }
  }
  if (balancePanner && balancePanner.pan) {
    try { balancePanner.pan.value = keluaranAudio.audioMono ? 0 : pan; } catch {}
  }
  if (elemenStream && !sumberStream) {
    try { elemenStream.volume = duckAktif ? vol * 0.25 : vol; } catch {}
  }
}

/* B7: Volume aplikasi (0–100%), Stereo Balance (-100..+100), dan Mode Audio Mono. */
export function aturKeluaranAudio(patch = {}) {
  if (patch.volumeApp !== undefined) {
    const v = Number(patch.volumeApp);
    if (Number.isFinite(v)) keluaranAudio.volumeApp = Math.round(Math.max(0, Math.min(100, v)));
  }
  if (patch.balance !== undefined) {
    const b = Number(patch.balance);
    if (Number.isFinite(b)) keluaranAudio.balance = Math.round(Math.max(-100, Math.min(100, b)));
  }
  if (typeof patch.audioMono === 'boolean') {
    keluaranAudio.audioMono = patch.audioMono;
  }
  terapkanKeluaranAudio();
  return { ...keluaranAudio };
}

export function infoKeluaranAudio() {
  return { ...keluaranAudio };
}

/* B6: AnalyserNode on-demand untuk Visualizer (0 CPU saat tidak diminta). */
export function ambilAnalyser() {
  if (!ctx || !duckGain || typeof ctx.createAnalyser !== 'function') return null;
  if (!analyser) {
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.82;
    duckGain.connect(analyser);
  }
  return analyser;
}

/* True audio ducking (A2.3): kecilkan volume sementara (~25%) saat ada notifikasi
   atau arahan navigasi singkat, lalu pulihkan halus saat audio focus kembali. */
export function aturDucking(aktif, faktor = 0.25) {
  duckAktif = !!aktif;
  const target = duckAktif ? Math.max(0.05, Math.min(0.8, Number(faktor) || 0.25)) : 1;
  if (duckGain && ctx) {
    const t = ctx.currentTime || 0;
    try {
      duckGain.gain.cancelScheduledValues(t);
      duckGain.gain.setValueAtTime(duckGain.gain.value, t);
      duckGain.gain.linearRampToValueAtTime(target, t + (duckAktif ? 0.12 : 0.25));
    } catch {
      duckGain.gain.value = target;
    }
  }
  return duckAktif;
}

export function sedangDucking() {
  return duckAktif;
}

/* Jika elemen gagal diputar, keluarkan audio langsung agar tetap terdengar. */
let langsungDipasang = false;
function mulaiElemenSistem() {
  if (!elemenSistem) return;
  const p = elemenSistem.play();
  if (p && typeof p.catch === 'function') {
    p.catch(() => {
      if (!langsungDipasang && ctx && duckGain) { langsungDipasang = true; duckGain.connect(ctx.destination); }
    });
  }
}
function hentikanElemenSistem() {
  if (elemenSistem) { try { elemenSistem.pause(); } catch (e) { /* abaikan */ } }
}

function buatKonteksBaru() {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  if (efekRantai) { try { efekRantai.lepas(); } catch {} efekRantai = null; }
  analyser = null;
  elemenSistem = null;
  langsungDipasang = false;
  let c;
  try {
    /* Mode 'playback' memberi buffer hardware audio lebih lega di Android/HP
       sehingga lagu tetap mulus dan tidak glitch/berulang saat UI sibuk. */
    c = new AC({ latencyHint: 'playback' });
  } catch {
    c = new AC();
  }
  ctx = c;
  bangunKeluaran(c);
  return c;
}

/* Bangunkan / buat AudioContext secara SINKRON di dalam event klik/sentuhan user,
   sebelum operasi async (ambil berkas/fetch content://) membuat user gesture hangus. */
export function hangatkanAudio() {
  if (!didukung()) return false;
  try {
    if (!ctx || ctx.state === 'closed') buatKonteksBaru();
    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

function pastikanCtx() {
  if (!ctx || ctx.state === 'closed') {
    buatKonteksBaru();
  }
  if (ctx && ctx.state === 'suspended') return ctx.resume().then(() => ctx);
  return Promise.resolve(ctx);
}

function lepasStream() {
  if (sumberStream) {
    try { sumberStream.disconnect(); } catch {}
    sumberStream = null;
  }
  if (elemenStream) {
    try {
      elemenStream.onended = null;
      elemenStream.ontimeupdate = null;
      elemenStream.pause();
      elemenStream.removeAttribute?.('src');
      elemenStream.load?.();
    } catch {}
    elemenStream = null;
  }
  if (urlStream) {
    try { URL.revokeObjectURL(urlStream); } catch {}
    urlStream = null;
  }
  modePutar = 'buffer';
}

function lepasShifter() {
  hentikanElemenSistem();
  lepasStream();
  batalkanBerikut();
  lepasMemudar();
  tokenPudar++;
  tidurPudar = null;
  if (deckAktif) deckAktif.aktif = false;
  deckAktif = null;
  if (shifter) {
    try { shifter.disconnect(); } catch (e) { /* sudah terlepas */ }
    shifter = null;
  }
  if (pudarAktif) {
    try { pudarAktif.disconnect(); } catch (e) { /* abaikan */ }
    pudarAktif = null;
  }
  buffer = null;
  hentikanTimer();
}

/* Bangun deck dari buffer. Deck belum tersambung ke keluaran. Event dari deck yang
   tidak aktif diabaikan, sehingga deck keluar tidak mengubah status lagu baru. */
function levelNormalisasi(buf) {
  let kuadrat = 0, puncak = 0, n = 0;
  const tiap = Math.max(1, Math.floor(buf.length / 400000));
  for (let kanal = 0; kanal < buf.numberOfChannels; kanal++) {
    const data = buf.getChannelData(kanal);
    for (let i = 0; i < data.length; i += tiap) { const v = Math.abs(data[i]); kuadrat += v * v; if (v > puncak) puncak = v; n++; }
  }
  if (!n || kuadrat <= 0) return 1;
  return gainNormalisasi(Math.sqrt(kuadrat / n), puncak);
}

/* Ukuran buffer SoundTouch ditingkatkan dari 2048 (~46ms) → 8192 (~186ms)
   agar tahan terhadap jeda CPU / GC di HP Android saat tempo atau pitch diubah. */
const SOUNDTOUCH_BUFFER = 8192;

/**
 * Wrapper Pemutar Hibrida Anti-Glitch:
 * - Saat tempo === 1 dan pitch === 0 (pemutaran normal), memakai AudioBufferSourceNode
 *   native C++ (berjalan di audio thread terpisah, 100% imun terhadap lag/jank UI HP!).
 * - Saat tempo !== 1 atau pitch !== 0, otomatis beralih mulus ke SoundTouch PitchShifter
 *   dengan buffer 8192 sampel.
 */
function buatPemutarHibrida(c, buf, onEnd) {
  let targetNode = null;
  let bermain = false;
  let curTempo = 1;
  let curPitch = 0;
  let posDetik = 0;
  let nativeSrc = null;
  let nativeMulaiCtx = 0;
  let nativeOffset = 0;
  let st = null;
  let playHandler = null;

  const pakaiNative = () =>
    typeof c.createBufferSource === 'function' &&
    Math.abs(curTempo - 1) < 0.001 &&
    Math.abs(curPitch) < 0.001;

  const posisiSekarang = () => {
    if (nativeSrc && bermain) {
      return Math.min(buf.duration, Math.max(0, nativeOffset + Math.max(0, c.currentTime - nativeMulaiCtx)));
    }
    if (bermain && !nativeSrc && st) {
      return Math.min(buf.duration, Math.max(0, Number(st.timePlayed) || 0));
    }
    return Math.min(buf.duration, Math.max(0, posDetik));
  };

  const hentikanNative = (simpanPosisi = true) => {
    if (!nativeSrc) return;
    if (simpanPosisi) posDetik = posisiSekarang();
    const s = nativeSrc;
    nativeSrc = null;
    try { s.onended = null; } catch {}
    try { s.stop(); } catch {}
    try { s.disconnect(); } catch {}
  };

  const hentikanSt = (simpanPosisi = true) => {
    if (!st) return;
    if (simpanPosisi && bermain && !nativeSrc) {
      posDetik = Math.min(buf.duration, Math.max(0, Number(st.timePlayed) || posDetik));
    }
    try { st.disconnect(); } catch {}
    try { st._soundtouch?.clear?.(); } catch {}
  };

  /* Kompensasi sample rate: SoundTouch WebAudioBufferSource membaca sampel mentah
     buffer (buf.sampleRate) ke ScriptProcessorNode milik context (c.sampleRate).
     Bila keduanya berbeda (mis. 44.1 kHz vs 48 kHz Android / Bluetooth), tanpa
     kompensasi `st.rate = bufSr / ctxSr` dan penyelarasan `stretch.setParameters`,
     audio akan terdengar high-pitch atau low-pitch dan durasi meleset! */
  const bufSr = Number(buf.sampleRate) > 0 ? Number(buf.sampleRate) : (Number(c.sampleRate) || 44100);
  const ctxSr = Number(c.sampleRate) > 0 ? Number(c.sampleRate) : bufSr;
  const srRatio = bufSr / ctxSr;

  const pastikanSt = () => {
    if (!st) {
      st = new PitchShifter(c, buf, SOUNDTOUCH_BUFFER, () => { if (bermain && !nativeSrc) onEnd(); });
      st.sampleRate = bufSr;
      try { st._soundtouch?.stretch?.setParameters?.(bufSr, 0, 0, 0); } catch {}
      if (playHandler) st.on('play', playHandler);
    }
    st.rate = srRatio;
    st.tempo = curTempo;
    st.pitchSemitones = curPitch;
    return st;
  };

  const mulaiNative = (dest, { dariSeek = false } = {}) => {
    hentikanSt(!dariSeek);
    hentikanNative(!dariSeek);
    const s = c.createBufferSource();
    s.buffer = buf;
    if (s.playbackRate) s.playbackRate.value = 1;
    if (s.detune) s.detune.value = 0;
    s.connect(dest);
    nativeOffset = Math.min(Math.max(0, posDetik), Math.max(0, buf.duration - 0.01));
    nativeMulaiCtx = c.currentTime;
    nativeSrc = s;
    s.onended = () => {
      if (nativeSrc !== s) return;
      nativeSrc = null;
      posDetik = buf.duration;
      bermain = false;
      onEnd();
    };
    try { s.start(0, nativeOffset); } catch { s.start(); }
  };

  const mulaiSt = dest => {
    hentikanNative();
    const s = pastikanSt();
    if (buf.duration > 0) s.percentagePlayed = Math.min(Math.max(0, posDetik), Math.max(0, buf.duration - 0.01)) / buf.duration;
    s.connect(dest);
  };

  const sinkronMode = () => {
    if (!bermain || !targetNode) return;
    if (pakaiNative()) {
      if (!nativeSrc) mulaiNative(targetNode);
    } else if (nativeSrc) {
      mulaiSt(targetNode);
    }
  };

  return {
    on(ev, fn) {
      if (ev === 'play') {
        playHandler = fn;
        if (st) st.on('play', fn);
      }
    },
    connect(dest) {
      targetNode = dest;
      bermain = true;
      if (pakaiNative()) mulaiNative(dest);
      else mulaiSt(dest);
    },
    disconnect() {
      posDetik = posisiSekarang();
      bermain = false;
      hentikanNative();
      hentikanSt();
      targetNode = null;
    },
    get timePlayed() { return posisiSekarang(); },
    get percentagePlayed() { return buf.duration > 0 ? posisiSekarang() / buf.duration : 0; },
    set percentagePlayed(pct) {
      const p = Math.max(0, Math.min(1, Number(pct) || 0));
      posDetik = p * buf.duration;
      if (st) st.percentagePlayed = p;
      if (bermain && targetNode && nativeSrc) mulaiNative(targetNode, { dariSeek: true });
    },
    get tempo() { return curTempo; },
    set tempo(v) {
      curTempo = v;
      if (st) st.tempo = v;
      sinkronMode();
    },
    get pitchSemitones() { return curPitch; },
    set pitchSemitones(v) {
      curPitch = v;
      if (st) st.pitchSemitones = v;
      sinkronMode();
    },
    periksaLoopNative() {
      if (nativeSrc && bermain && playHandler) {
        playHandler({ timePlayed: posisiSekarang() });
      }
    },
  };
}

function buatDeck(c, buf, id, judul, atur) {
  const d = {
    aktif: false, id, judul, buf, durasi: buf.duration,
    tempo: klampTempo(atur.tempo), pitch: klampPitch(atur.pitch),
    loop: sahkanLoop(atur.loop, buf.duration), shifter: null, pudar: null, level: 1, levelNormal: levelNormalisasi(buf),
  };
  d.shifter = buatPemutarHibrida(c, buf, () => { if (d.aktif) selesaiAlami(); });
  d.shifter.on('play', e => { if (d.aktif) onPlay(e); });
  d.shifter.tempo = d.tempo;
  d.shifter.pitchSemitones = d.pitch;
  d.level = normalisasiKenyaringan ? d.levelNormal : 1;
  d.pudar = c.createGain();
  d.pudar.gain.value = d.level;
  d.pudar.connect(gain);
  return d;
}

function lepasSatuMemudar(k) {
  try { k.shifter.disconnect(); } catch (e) { /* abaikan */ }
  try { k.pudar.disconnect(); } catch (e) { /* abaikan */ }
  memudar = memudar.filter(x => x !== k);
}
function lepasMemudar() {
  memudar.slice().forEach(lepasSatuMemudar);
}

function terapkanKurvaGain(param, arah, skala, t, durasiDetik) {
  param.cancelScheduledValues(t);
  const d = Math.max(0.05, Number(durasiDetik) || 0.5);
  if (typeof param.setValueCurveAtTime === 'function') {
    try {
      param.setValueCurveAtTime(kurvaCrossfade(arah, skala, 32), t, d);
      return;
    } catch {}
  }
  param.setValueAtTime(arah === 'keluar' ? skala : 0, t);
  param.linearRampToValueAtTime(arah === 'keluar' ? 0 : skala, t + d);
}

function selesaikanTidurPudar() {
  if (!tidurPudar) return;
  const { g } = tidurPudar;
  tidurPudar = null;
  if (g !== tokenPudar) return;
  jeda();
  if (pudarAktif && ctx) {
    pudarAktif.gain.cancelScheduledValues(ctx.currentTime);
    pudarAktif.gain.setValueAtTime(deckAktif?.level || 1, ctx.currentTime);
  }
}

function periksaPudarSelesai() {
  const kini = Date.now();
  if (memudar.length) {
    memudar.slice().forEach(k => {
      if (k.selesaiMs && kini >= k.selesaiMs) lepasSatuMemudar(k);
    });
  }
  if (tidurPudar && kini >= tidurPudar.selesaiMs) {
    selesaikanTidurPudar();
  }
}

function periksaLoopStream() {
  if (modePutar !== 'stream' || !elemenStream || !(durasi > 0)) return;
  const lompat = loopBerikutnya(elemenStream.currentTime, loop);
  if (lompat !== null) {
    elemenStream.currentTime = lompat;
    terapkanLangkahSpeedTrainer();
  }
}

let tickTimer = 0;
function mulaiTimer() {
  if (timer) return;
  tickTimer = 0;
  timer = setInterval(() => {
    tickTimer++;
    periksaPudarSelesai();
    periksaLoopStream();
    if (shifter && typeof shifter.periksaLoopNative === 'function') shifter.periksaLoopNative();
    kirim('waktu');
    /* Throttle pembaruan MediaSession ke 1×/detik agar tidak membebani IPC Android WebView */
    if (tickTimer % 4 === 0) aturPosisiSistem();
  }, 250);
  if (timer && typeof timer.unref === 'function') timer.unref();
}
function hentikanTimer() {
  if (timer) { clearInterval(timer); timer = null; }
}

let speedTrainer = { ...SPEED_TRAINER_AWAL };

export function infoSpeedTrainer() {
  return { ...speedTrainer };
}

export function aturSpeedTrainer(patch = {}) {
  const sebelumnyaAktif = speedTrainer.aktif;
  speedTrainer = normalisasiSpeedTrainer({ ...speedTrainer, ...patch });
  if (speedTrainer.aktif && !sebelumnyaAktif) {
    speedTrainer.putaran = 0;
    if (Math.abs(tempo - speedTrainer.mulai) > 0.001) setTempo(speedTrainer.mulai);
  }
  kirim('atur');
  return infoSpeedTrainer();
}

export function terapkanSegmenLoop(seg) {
  if (!seg || seg.a == null || seg.b == null) return false;
  const maxD = durasi > 0 ? durasi : Math.max(Number(seg.b) || 0, 1);
  loop = sahkanLoop({ a: seg.a, b: seg.b, aktif: true }, maxD);
  if (seg.tempo !== undefined) setTempo(seg.tempo);
  if (seg.pitch !== undefined) setPitch(seg.pitch);
  if (durasi > 0 && loop.a !== null) seek(loop.a);
  kirim('atur');
  return true;
}

export function terapkanLangkahSpeedTrainer() {
  if (!speedTrainer.aktif) return null;
  const hasil = langkahSpeedTrainer(speedTrainer, tempo);
  speedTrainer = hasil.trainer;
  if (hasil.naik) setTempo(hasil.tempoBaru);
  else kirim('atur');
  return hasil;
}

function onPlay(d) {
  if (!shifter) return;
  /* Loop: lompat ke A begitu posisi mencapai B (+ Speed Trainer C7). */
  const lompat = loopBerikutnya(d.timePlayed, loop);
  if (lompat !== null && durasi > 0) {
    shifter.percentagePlayed = lompat / durasi;
    terapkanLangkahSpeedTrainer();
  }
}

function selesaiAlami() {
  if (status !== 'putar') return;
  hentikanElemenSistem();
  if (modePutar === 'stream') {
    if (elemenStream) { try { elemenStream.pause(); } catch {} }
  } else if (shifter) {
    try { shifter.disconnect(); } catch (e) { /* abaikan */ }
  }
  status = 'selesai';
  hentikanTimer();
  kirim('status');
  aturPosisiSistem();
}

function terapkanRateStream(el, t) {
  if (!el) return;
  try {
    if ('defaultPlaybackRate' in el) el.defaultPlaybackRate = 1;
    if ('preservesPitch' in el) el.preservesPitch = true;
    if ('webkitPreservesPitch' in el) el.webkitPreservesPitch = true;
    if ('mozPreservesPitch' in el) el.mozPreservesPitch = true;
    el.playbackRate = t;
    if ('preservesPitch' in el) el.preservesPitch = true;
    if ('webkitPreservesPitch' in el) el.webkitPreservesPitch = true;
    if ('mozPreservesPitch' in el) el.mozPreservesPitch = true;
  } catch {}
}

function muatElemenStream(berkas, durasiHint = 0) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(berkas);
    const a = new Audio();
    a.preload = 'metadata';
    a.setAttribute?.('playsinline', '');
    let selesai = false;
    const timeoutId = setTimeout(() => tutup(false, new Error('waktu muat stream habis')), 15000);
    const tutup = (ok, err) => {
      if (selesai) return;
      selesai = true;
      clearTimeout(timeoutId);
      a.onloadedmetadata = null;
      a.onerror = null;
      if (!ok) {
        try { a.removeAttribute?.('src'); a.load?.(); URL.revokeObjectURL(url); } catch {}
        rej(err || new Error('gagal memuat stream'));
        return;
      }
      const d = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : Number(durasiHint) || 0;
      res({ audio: a, url, durasi: d });
    };
    a.onloadedmetadata = () => tutup(true);
    a.onerror = () => tutup(false, new Error('stream tidak didukung'));
    a.src = url;
    if (a.readyState >= 1) tutup(true);
  });
}

/* Muat lagu dari berkas. `atur` sudah dibersihkan (normalisasiAtur).
   C12: Berkas panjang (>15 menit) / besar (>=24 MB) otomatis memakai jalur
   streaming hemat RAM (<audio>) agar tidak memakan ratusan MB PCM di memori. */
export async function muatLagu(id, berkas, atur, judul, opsi = {}) {
  const giliran = ++token;
  lepasShifter();
  idAktif = id;
  judulAktif = judul || '';
  sedangAkanPutar = !!opsi.akanPutar;
  speedTrainer = { ...speedTrainer, putaran: 0 };
  status = 'memuat';
  kirim('status');

  const cobaStream = harusPakaiStreaming({
    durasi: opsi.durasi || 0,
    ukuran: berkas?.size || 0,
    paksa: !!opsi.streaming,
    matikan: opsi.hematRam === false,
  });

  if (cobaStream && typeof Audio !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    try {
      const hasil = await muatElemenStream(berkas, opsi.durasi || 0);
      if (giliran !== token) {
        try { hasil.audio.pause(); URL.revokeObjectURL(hasil.url); } catch {}
        return false;
      }
      elemenStream = hasil.audio;
      urlStream = hasil.url;
      modePutar = 'stream';
      durasi = hasil.durasi > 0 ? hasil.durasi : Math.max(Number(opsi.durasi) || 0, 0);
      tempo = klampTempo(atur?.tempo);
      pitch = 0; /* jalur hemat RAM menjaga nada asli tanpa SoundTouch PCM */
      loop = sahkanLoop(atur?.loop, durasi);
      terapkanRateStream(elemenStream, tempo);
      if (didukung()) {
        try {
          const c = await pastikanCtx();
          if (giliran !== token) { lepasStream(); return false; }
          if (typeof c.createMediaElementSource === 'function') {
            sumberStream = c.createMediaElementSource(elemenStream);
            pudarAktif = c.createGain();
            pudarAktif.gain.value = 1;
            sumberStream.connect(pudarAktif);
            pudarAktif.connect(gain);
          }
        } catch {
          sumberStream = null;
          pudarAktif = null;
        }
      }
      terapkanKeluaranAudio();
      const p = klampPosisi(atur?.posisi, durasi);
      if (p > 0 && durasi > 0) {
        try { elemenStream.currentTime = Math.min(p, Math.max(0, durasi - 0.05)); } catch {}
      }
      elemenStream.onended = () => { if (modePutar === 'stream') selesaiAlami(); };
      elemenStream.ontimeupdate = () => { if (modePutar === 'stream' && status === 'putar') periksaLoopStream(); };
      status = 'jeda';
      kirim('lagu');
      aturMediaSession();
      aturPosisiSistem();
      return true;
    } catch (errStream) {
      if (giliran !== token) return false;
      lepasStream();
      /* Fallback bersih ke full-decode bila berkas masih sanggup didecode oleh Web Audio. */
      if (opsi.streaming === true || !didukung()) {
        idAktif = null; judulAktif = ''; sedangAkanPutar = false; status = 'kosong';
        kirim('status');
        throw errStream;
      }
    }
  }

  let buf;
  try {
    const c = await pastikanCtx();
    const data = await berkas.arrayBuffer();
    buf = await c.decodeAudioData(data);
  } catch (e) {
    if (giliran === token) {                /* gagal decode: jangan tinggal di 'memuat' */
      idAktif = null; judulAktif = ''; sedangAkanPutar = false; status = 'kosong';
      kirim('status');
    }
    throw e;
  }
  if (giliran !== token) return false;     /* pengguna sudah pindah lagu */
  const c = ctx;

  buffer = buf;
  const d = buatDeck(c, buf, id, judul, atur);
  d.aktif = true;
  deckAktif = d;
  pudarAktif = d.pudar;
  deckLevel = d.level;
  shifter = d.shifter;
  modePutar = 'buffer';
  durasi = d.durasi;
  tempo = d.tempo;
  pitch = d.pitch;
  loop = d.loop;
  const p = klampPosisi(atur.posisi, durasi);
  if (p > 0 && durasi > 0) shifter.percentagePlayed = Math.min(p, durasi - 0.05) / durasi;
  status = 'jeda';
  cacheGelombang.delete(id);
  kirim('lagu');
  aturMediaSession();
  aturPosisiSistem();
  return true;
}

export async function putar() {
  const giliran = token;
  if (modePutar === 'stream') {
    const el = elemenStream;
    if (!el) { sedangAkanPutar = false; return false; }
    if (status === 'putar') { sedangAkanPutar = false; return true; }
    if (status === 'selesai') el.currentTime = 0;
    terapkanRateStream(el, tempo);
    if (ctx && ctx.state === 'suspended') { try { await ctx.resume(); } catch {} }
    if (giliran !== token || elemenStream !== el) return false;
    tokenPudar++;
    tidurPudar = null;
    if (pudarAktif && ctx) {
      terapkanCrossfadeMasuk(pudarAktif, ctx);
    }
    try { await el.play(); } catch {
      if (giliran === token) { sedangAkanPutar = false; kirim('status'); }
      return false;
    }
    if (giliran !== token || elemenStream !== el) {
      try { el.pause(); } catch {}
      return false;
    }
    sedangAkanPutar = false;
    status = 'putar';
    mulaiTimer();
    kirim('status');
    aturMediaSession();
    return true;
  }
  const sh = shifter;
  if (!sh) { sedangAkanPutar = false; return false; }
  const c = await pastikanCtx();
  /* Selama menunggu konteks, lagu bisa sudah diganti atau dilepas. */
  if (giliran !== token || shifter !== sh || !shifter) return false;
  if (status === 'putar') { sedangAkanPutar = false; return true; }
  if (status === 'selesai') shifter.percentagePlayed = 0;
  /* Konteks bisa tertidur saat aplikasi di latar; bangunkan lagi. */
  if (c.state === 'suspended') {
    try { await c.resume(); } catch {
      if (giliran === token) { sedangAkanPutar = false; kirim('status'); }
      return false;
    }
  }
  if (giliran !== token || shifter !== sh || !shifter) return false;  /* bisa lepas saat menunggu resume */
  tokenPudar++;                            /* batalkan pemudaran sleep timer yang tertunda */
  tidurPudar = null;
  if (pudarAktif) {
    pudarAktif.gain.cancelScheduledValues(c.currentTime);
    pudarAktif.gain.setValueAtTime(deckAktif?.level || 1, c.currentTime);
  }
  shifter.connect(pudarAktif);
  mulaiElemenSistem();
  sedangAkanPutar = false;
  status = 'putar';
  mulaiTimer();
  kirim('status');
  aturMediaSession();
  return true;
}

export function jeda() {
  sedangAkanPutar = false;
  if (status !== 'putar') return;
  if (modePutar === 'stream') {
    if (!elemenStream) return;
    tokenPudar++;
    tidurPudar = null;
    try { elemenStream.pause(); } catch {}
    status = 'jeda';
    hentikanTimer();
    kirim('status');
    aturMediaSession();
    aturPosisiSistem();
    return;
  }
  if (!shifter) return;
  hentikanElemenSistem();
  tokenPudar++;
  tidurPudar = null;
  lepasMemudar();
  try { shifter.disconnect(); } catch (e) { /* abaikan */ }
  status = 'jeda';
  hentikanTimer();
  kirim('status');
  aturMediaSession();
  aturPosisiSistem();
}

export function togglePutar() {
  return status === 'putar' ? jeda() : putar();
}

export function seek(detik) {
  if (durasi <= 0) return;
  const p = Math.min(klampPosisi(detik, durasi), Math.max(0, durasi - 0.05));
  if (modePutar === 'stream') {
    if (!elemenStream) return;
    elemenStream.currentTime = Math.max(0, p);
    if (status === 'selesai') status = 'jeda';
    kirim('waktu');
    aturPosisiSistem();
    return;
  }
  if (!shifter) return;
  shifter.percentagePlayed = Math.max(0, p) / durasi;
  if (status === 'selesai') status = 'jeda';
  kirim('waktu');
  aturPosisiSistem();
}

export function lompat(selisih) {
  seek(keadaan().posisi + selisih);
}

export function setTempo(t) {
  tempo = klampTempo(t);
  if (modePutar === 'stream' && elemenStream) {
    terapkanRateStream(elemenStream, tempo);
  } else if (shifter) {
    shifter.tempo = tempo;
  }
  kirim('atur');
  aturPosisiSistem();
}

export function setPitch(s) {
  pitch = klampPitch(s);
  if (shifter && modePutar !== 'stream') shifter.pitchSemitones = pitch;
  kirim('atur');
}

/* Tandai A atau B di posisi sekarang. */
export function tandai(titik) {
  const pos = modePutar === 'stream'
    ? (elemenStream ? elemenStream.currentTime : null)
    : (shifter ? shifter.timePlayed : null);
  if (pos === null) return;
  loop = tandaiLoop(loop, titik, pos, durasi);
  kirim('atur');
}

/* B11: Fine-tuning titik loop A atau B sebesar ±delta detik (mis. ±0,5 s). */
export function geserTitikLoop(titik, delta) {
  if ((!shifter && !elemenStream) || !(durasi > 0)) return;
  loop = geserLoop(loop, titik, delta, durasi);
  kirim('atur');
}

export function setLoopAktif(on) {
  if (loop.a === null || loop.b === null) return;
  loop = { ...loop, aktif: !!on };
  kirim('atur');
}

export function resetLoop() {
  loop = { ...LOOP_KOSONG };
  kirim('atur');
}

/* Pudarkan volume lagu aktif selama `detik`, lalu jeda. Dipakai sleep timer.
   Dibatalkan bila pengguna main, jeda, atau ganti lagu sebelum selesai. */
export function pudarSementara(detik = 10) {
  if ((!shifter && !elemenStream) || status !== 'putar') return false;
  const g = ++tokenPudar;
  const d = Math.max(0.1, Number(detik) || 10);
  if (pudarAktif && ctx) {
    terapkanKurvaGain(pudarAktif.gain, 'keluar', pudarAktif.gain.value, ctx.currentTime, d);
  }
  tidurPudar = { g, selesaiMs: Date.now() + d * 1000 };
  setTimeout(() => {
    if (tidurPudar && tidurPudar.g === g) selesaikanTidurPudar();
  }, d * 1000 + 20);
  return true;
}

/* ── Crossfade: siapkan lagu berikutnya lebih dulu, lalu mulai transisi ── */

/* Muat lagu berikutnya ke deck tersendiri (belum diputar). */
export async function siapkanBerikut(id, berkas, atur, judul) {
  const giliran = ++tokenBerikut;
  const c = await pastikanCtx();
  const data = await berkas.arrayBuffer();
  const buf = await c.decodeAudioData(data);
  if (giliran !== tokenBerikut || !ctx) return false;   /* sudah dibatalkan */
  batalkanBerikut(true);
  const d = buatDeck(c, buf, id, judul, atur);
  const p = klampPosisi(atur.posisi, d.durasi);
  if (p > 0 && d.durasi > 0) d.shifter.percentagePlayed = Math.min(p, d.durasi - 0.05) / d.durasi;
  berikut = d;
  return true;
}

export function idBerikut() {
  return berikut ? berikut.id : null;
}

export function batalkanBerikut(tanpaNaikToken) {
  if (!tanpaNaikToken) tokenBerikut++;
  if (!berikut) return;
  try { berikut.shifter.disconnect(); } catch (e) { /* belum tersambung */ }
  try { berikut.pudar.disconnect(); } catch (e) { /* abaikan */ }
  berikut = null;
}

/* Mulai transisi: lagu aktif memudar keluar, lagu berikutnya naik dalam `detik`.
   Setelah itu lagu berikutnya menjadi lagu aktif. Mengembalikan false bila tidak ada
   lagu berikutnya yang siap atau pemutar sedang tidak main. */
export function mulaiPudarKeBerikut(detik) {
  if (!berikut || !shifter || !deckAktif || !ctx || status !== 'putar') return false;
  const c = ctx;
  const t = c.currentTime;
  const d = Math.max(0.03, Number(detik) || 0);
  const b = berikut;
  berikut = null;
  tokenPudar++;

  /* Keluar: pemudar lagu lama turun dengan kurva equal-power ke 0, lalu lepas. */
  const keluar = { shifter, pudar: pudarAktif, deck: deckAktif, selesaiMs: Date.now() + d * 1000 + 250 };
  deckAktif.aktif = false;
  if (pudarAktif) {
    terapkanKurvaGain(pudarAktif.gain, 'keluar', pudarAktif.gain.value, t, d);
  }
  memudar.push(keluar);
  setTimeout(() => lepasSatuMemudar(keluar), d * 1000 + 300);

  /* Masuk: pemudar lagu baru naik dengan kurva equal-power dari 0 ke level target. */
  terapkanKurvaGain(b.pudar.gain, 'masuk', b.level, t, d);
  b.shifter.connect(b.pudar);
  b.aktif = true;

  deckAktif = b;
  pudarAktif = b.pudar;
  deckLevel = b.level;
  shifter = b.shifter;
  buffer = b.buf;
  durasi = b.durasi;
  idAktif = b.id;
  judulAktif = b.judul;
  tempo = b.tempo;
  pitch = b.pitch;
  loop = b.loop;
  cacheGelombang.delete(b.id);
  kirim('lagu');
  aturMediaSession();
  aturPosisiSistem();
  return true;
}

/* Durasi tanpa mendekode seluruh berkas (hemat memori untuk impor). */
/* Durasi berkas audio. Metadata elemen audio dicoba dulu. Bila gagal atau tidak
   terhingga (umum pada WebM dari perekam, yang tidak menyimpan durasi), durasi
   dihitung dari hasil decode. */
export function bacaDurasi(berkas) {
  return bacaDurasiMedia(berkas).catch(async () => {
    const c = await pastikanCtx();
    const buf = await c.decodeAudioData(await berkas.arrayBuffer());
    if (!(buf.duration > 0)) throw new Error('durasi tidak terbaca');
    return buf.duration;
  });
}

function bacaDurasiMedia(berkas) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(berkas);
    const a = new Audio();
    a.preload = 'metadata';
    let selesai = false;
    const timeoutId = setTimeout(() => {
      if (selesai) return;
      selesai = true;
      bersih();
      rej(new Error('waktu baca durasi habis'));
    }, 15000);
    const bersih = () => { clearTimeout(timeoutId); a.onloadedmetadata = null; a.onerror = null; a.removeAttribute('src'); a.load(); URL.revokeObjectURL(url); };
    a.onloadedmetadata = () => {
      if (selesai) return;
      selesai = true;
      const d = a.duration;
      bersih();
      if (Number.isFinite(d) && d > 0) res(d);
      else rej(new Error('durasi tidak terbaca'));
    };
    a.onerror = () => { if (selesai) return; selesai = true; bersih(); rej(new Error('format tidak didukung')); };
    a.src = url;
  });
}

/* Puncak untuk waveform lagu aktif (di-cache di memori per id). */
export function puncakAktif(jumlah = 240) {
  if (!buffer || !idAktif) return null;
  const kunci = `${idAktif}:${jumlah}`;
  if (!cacheGelombang.has(kunci)) {
    cacheGelombang.set(kunci, puncakGelombang(buffer.getChannelData(0), jumlah));
  }
  return cacheGelombang.get(kunci);
}

/* Lepas lagu aktif (mis. setelah dihapus dari pustaka). */
export function lepas() {
  token++;
  sedangAkanPutar = false;
  lepasShifter();
  idAktif = null;
  judulAktif = '';
  durasi = 0;
  tempo = 1;
  pitch = 0;
  loop = { ...LOOP_KOSONG };
  status = 'kosong';
  kirim('status');
}

/* ── Media Session (layar kunci & kontrol headset) ── */

let sistemDipasang = false;
let aksiBerikutnya = null;

function androidPunyaMediaSessionNative() {
  try { return typeof window !== 'undefined' && window.Capacitor?.getPlatform?.() === 'android'; }
  catch (e) { return false; }
}

export function pasangAksiSistem({ sebelumnya, berikutnya }) {
  aksiBerikutnya = { sebelumnya, berikutnya };
  if (androidPunyaMediaSessionNative()) return;
  if (sistemDipasang || !('mediaSession' in navigator)) return;
  sistemDipasang = true;
  const ms = navigator.mediaSession;
  const daftar = {
    play: () => putar(),
    pause: () => jeda(),
    seekbackward: () => lompat(-LOMPAT_DETIK),
    seekforward: () => lompat(LOMPAT_DETIK),
    seekto: d => { if (d && typeof d.seekTime === 'number') seek(d.seekTime); },
    previoustrack: () => aksiBerikutnya?.sebelumnya?.(),
    nexttrack: () => aksiBerikutnya?.berikutnya?.(),
  };
  for (const [aksi, fn] of Object.entries(daftar)) {
    try { ms.setActionHandler(aksi, fn); } catch (e) { /* platform tidak mendukung aksi ini (mis. iOS) */ }
  }
}

export function aturInfoSistem(patch = {}) {
  infoSistem = {
    artis: typeof patch.artis === 'string' ? patch.artis : infoSistem.artis,
    album: typeof patch.album === 'string' ? patch.album : infoSistem.album,
    artwork: typeof patch.artwork === 'string' ? patch.artwork : infoSistem.artwork,
  };
  aturMediaSession();
}

function aturMediaSession() {
  if (androidPunyaMediaSessionNative() || !('mediaSession' in navigator)) return;
  const ms = navigator.mediaSession;
  try {
    const meta = {
      title: judulAktif || 'Musik',
      artist: infoSistem.artis || 'Hara',
      album: infoSistem.album || 'Musik',
    };
    if (infoSistem.artwork) meta.artwork = [{ src: infoSistem.artwork }];
    ms.metadata = new MediaMetadata(meta);
    ms.playbackState = status === 'putar' ? 'playing' : 'paused';
  } catch (e) { /* abaikan */ }
}

function aturPosisiSistem() {
  if (androidPunyaMediaSessionNative() || !('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
  if ((!shifter && !elemenStream) || durasi <= 0) return;
  try {
    navigator.mediaSession.setPositionState({
      duration: durasi,
      playbackRate: tempo,
      position: Math.min(keadaan().posisi, durasi),
    });
  } catch (e) { /* posisi tak valid: lewati */ }
}

/* Pemulihan setelah WebView kembali fokus; gagal diam-diam bila OS belum memberi izin audio. */
export async function pulihkanAudioLatar() {
  periksaPudarSelesai();
  if (status !== 'putar' || !ctx || ctx.state === 'running') return true;
  try { await ctx.resume(); return ctx.state === 'running'; } catch { return false; }
}
