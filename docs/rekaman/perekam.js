/* Mesin perekam Voice Recorder Hara.
   Sesi mikrofon dipegang modul ini (bukan DOM), sehingga navigasi layar tidak
   memutus rekaman. Timer menghitung hanya waktu aktif, tidak termasuk jeda. */

import { dukungPerekaman, pilihMimeRekaman, bitrateKualitas, formatWaktu, normalisasiPeaks } from './audio.js?v=20261216024527';
import { simpanMediaRekaman, tambahRekaman } from './simpan.js?v=20261216024527';

let sesi = null;
let penjagaTerpasang = false;

export const STATUS_REKAM = Object.freeze({ IDLE: 'idle', REKAM: 'rekam', JEDA: 'jeda', MENYIMPAN: 'menyimpan' });

function emit(jenis, extra = {}) {
  const detail = { jenis, ...statusPerekam(), ...extra };
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try { window.dispatchEvent(new CustomEvent('hara:perekam-update', { detail })); } catch { /* abaikan */ }
  }
  return detail;
}

export function statusPerekam() {
  if (!sesi) return { status: STATUS_REKAM.IDLE, elapsed: 0, bookmarks: [], judul: '', mime: '' };
  return {
    status: sesi.status,
    elapsed: elapsedAktif(sesi),
    bookmarks: sesi.bookmarks.slice(),
    judul: sesi.judul,
    mime: sesi.mime,
    peaks: sesi.peaks.slice(-320),
  };
}

function elapsedAktif(s) {
  if (!s) return 0;
  const jalan = s.status === STATUS_REKAM.REKAM && s.segmenMulai ? (performance.now() - s.segmenMulai) / 1000 : 0;
  return Math.max(0, s.akumulasi + jalan);
}

function sekarang() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
}

async function tutupAudio(s) {
  if (!s) return;
  try { s.source?.disconnect(); } catch { /* abaikan */ }
  try { s.analyser?.disconnect(); } catch { /* abaikan */ }
  try { if (s.audioCtx && s.audioCtx.state !== 'closed') await s.audioCtx.close(); } catch { /* abaikan */ }
  s.source = null;
  s.analyser = null;
  s.audioCtx = null;
}

function hentikanTrack(s) {
  try { s?.stream?.getTracks?.().forEach(t => t.stop()); } catch { /* abaikan */ }
}

function detak() {
  if (!sesi || sesi.status !== STATUS_REKAM.REKAM) return;
  const s = sesi;
  const elapsed = elapsedAktif(s);
  let rms = 0;
  if (s.analyser && s.buffer) {
    try {
      s.analyser.getByteTimeDomainData(s.buffer);
      let sum = 0;
      for (let i = 0; i < s.buffer.length; i++) {
        const v = (s.buffer[i] - 128) / 128;
        sum += v * v;
      }
      rms = Math.min(1, Math.sqrt(sum / s.buffer.length) * 2.4);
    } catch { /* abaikan */ }
  }
  const sekarangMs = Date.now();
  if (sekarangMs - s.peakTerakhir >= 55) {
    s.peaks.push(rms);
    if (s.peaks.length > 7200) s.peaks.splice(0, s.peaks.length - 7200);
    s.peakTerakhir = sekarangMs;
  }
  emit('detak');
  s.raf = typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame(detak)
    : setTimeout(detak, 60);
}

function batalBingkai(s) {
  if (!s?.raf) return;
  try { cancelAnimationFrame(s.raf); } catch { /* abaikan */ }
  try { clearTimeout(s.raf); } catch { /* abaikan */ }
  s.raf = null;
}

export async function mulaiRekam({
  judul = '',
  folderId = 'umum',
  format = 'webm-opus',
  kualitas = 'standar',
  echoCancellation = true,
  noiseSuppression = true,
  autoGainControl = true,
} = {}) {
  if (sesi) throw new Error('Masih ada rekaman yang berjalan.');
  if (!dukungPerekaman()) throw new Error('Perekam suara tidak tersedia di browser/WebView ini.');
  const pilihan = pilihMimeRekaman(format);
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: !!echoCancellation,
      noiseSuppression: !!noiseSuppression,
      autoGainControl: !!autoGainControl,
      channelCount: { ideal: 1 },
    },
    video: false,
  });
  const opsi = {};
  if (pilihan.mime) opsi.mimeType = pilihan.mime;
  opsi.audioBitsPerSecond = bitrateKualitas(kualitas);
  let rec;
  try {
    rec = new MediaRecorder(stream, opsi);
  } catch {
    try { rec = new MediaRecorder(stream); } catch (e) {
      hentikanTrack({ stream });
      throw e;
    }
  }
  const s = {
    rec,
    stream,
    judul: String(judul || '').trim() || `Rekaman ${new Date().toLocaleString('id-ID')}`,
    folderId: folderId || 'umum',
    format: pilihan.format.id,
    kualitas,
    mime: rec.mimeType || pilihan.mime || 'audio/webm',
    bitrate: bitrateKualitas(kualitas),
    bookmarks: [],
    peaks: [],
    chunks: [],
    status: STATUS_REKAM.REKAM,
    akumulasi: 0,
    segmenMulai: sekarang(),
    mulaiWall: Date.now(),
    peakTerakhir: 0,
    raf: null,
    audioCtx: null,
    analyser: null,
    source: null,
    buffer: null,
    janjiSelesai: null,
    selesaiResolve: null,
  };
  sesi = s;
  rec.ondataavailable = e => { if (e.data && e.data.size > 0) s.chunks.push(e.data); };
  rec.onerror = () => {
    const err = rec.error || new Error('Perekam bermasalah');
    s.error = String(err.message || err);
    hentikanRekam(false).catch(() => {});
  };
  try {
    rec.start(1000);
  } catch (e) {
    sesi = null;
    hentikanTrack(s);
    throw e;
  }
  /* Analyser untuk waveform live; tidak dihubungkan ke speaker. */
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      s.audioCtx = new AC();
      s.sampleRate = s.audioCtx.sampleRate || 0;
      s.source = s.audioCtx.createMediaStreamSource(stream);
      s.analyser = s.audioCtx.createAnalyser();
      s.analyser.fftSize = 1024;
      s.analyser.smoothingTimeConstant = 0.55;
      s.buffer = new Uint8Array(s.analyser.fftSize);
      s.source.connect(s.analyser);
      if (s.audioCtx.state === 'suspended') await s.audioCtx.resume();
    }
  } catch {
    s.audioCtx = null;
    s.analyser = null;
  }
  try {
    stream.getAudioTracks().forEach(t => t.addEventListener('ended', () => {
      if (sesi === s && s.status !== STATUS_REKAM.IDLE) hentikanRekam(true).catch(() => {});
    }, { once: true }));
  } catch { /* browser lama */ }
  s.raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(detak) : setTimeout(detak, 60);
  emit('mulai', { fallback: !!pilihan.fallback });
  return statusPerekam();
}

export function jedaRekam() {
  const s = sesi;
  if (!s || s.status !== STATUS_REKAM.REKAM) return false;
  s.akumulasi = elapsedAktif(s);
  s.segmenMulai = 0;
  s.status = STATUS_REKAM.JEDA;
  batalBingkai(s);
  try { if (s.rec.state === 'recording') s.rec.pause(); } catch { /* abaikan */ }
  try { s.audioCtx?.suspend?.(); } catch { /* abaikan */ }
  emit('jeda');
  return true;
}

export async function lanjutRekam() {
  const s = sesi;
  if (!s || s.status !== STATUS_REKAM.JEDA) return false;
  s.segmenMulai = sekarang();
  s.status = STATUS_REKAM.REKAM;
  try { if (s.rec.state === 'paused') s.rec.resume(); } catch { /* abaikan */ }
  try { if (s.audioCtx?.state === 'suspended') await s.audioCtx.resume(); } catch { /* abaikan */ }
  s.raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(detak) : setTimeout(detak, 60);
  emit('lanjut');
  return true;
}

export function tambahBookmarkRekam(label = '') {
  const s = sesi;
  if (!s || ![STATUS_REKAM.REKAM, STATUS_REKAM.JEDA].includes(s.status)) return null;
  const bm = {
    id: `bm_${Date.now().toString(36)}_${s.bookmarks.length}`,
    t: Math.round(elapsedAktif(s) * 10) / 10,
    label: String(label || '').trim().slice(0, 160),
  };
  s.bookmarks.push(bm);
  emit('bookmark');
  return bm;
}

export function hentikanRekam(simpan = true) {
  const s = sesi;
  if (!s) return Promise.resolve(null);
  if (s.janjiSelesai) return s.janjiSelesai;
  s.akumulasi = elapsedAktif(s);
  s.segmenMulai = 0;
  s.status = STATUS_REKAM.MENYIMPAN;
  batalBingkai(s);
  emit('menyimpan');
  s.janjiSelesai = new Promise(resolve => { s.selesaiResolve = resolve; });
  const selesai = async () => {
    const durasi = Math.max(0.1, Math.round(s.akumulasi * 10) / 10);
    const sampleRate = s.sampleRate || s.audioCtx?.sampleRate || 0;
    hentikanTrack(s);
    await tutupAudio(s);
    let hasil = null;
    if (simpan) {
      const tipe = s.rec.mimeType || s.mime || 'audio/webm';
      const blob = new Blob(s.chunks, { type: tipe });
      if (blob.size > 0) {
        const peaks = normalisasiPeaks(s.peaks, 360);
        const rec = await tambahRekaman({
          judul: s.judul,
          folderId: s.folderId,
          durasi,
          ukuran: blob.size,
          mime: tipe,
          format: s.format,
          kualitas: s.kualitas,
          bitrate: s.bitrate,
          sampleRate,
          channels: 1,
          bookmarks: s.bookmarks,
          metadata: { judul: s.judul },
          trim: { mulai: 0, akhir: durasi },
          waveform: peaks.length > 0,
        });
        await simpanMediaRekaman(rec.id, blob, peaks);
        hasil = { ...rec, waveform: peaks.length > 0 };
      }
    }
    s.chunks = [];
    s.bookmarks = [];
    if (sesi === s) sesi = null;
    emit('selesai', { rekaman: hasil, disimpan: !!hasil });
    s.selesaiResolve?.(hasil);
  };
  if (s.rec.state !== 'inactive') {
    s.rec.addEventListener('stop', () => { selesai().catch(e => { if (sesi === s) sesi = null; s.selesaiResolve?.(null); emit('galat', { pesan: String(e?.message || e) }); }); }, { once: true });
    try { s.rec.stop(); } catch { selesai().catch(() => {}); }
  } else {
    selesai().catch(() => {});
  }
  return s.janjiSelesai;
}

export function pasangPenjagaPerekam() {
  if (penjagaTerpasang || typeof document === 'undefined') return;
  penjagaTerpasang = true;
  const simpanDarurat = () => {
    if (sesi && [STATUS_REKAM.REKAM, STATUS_REKAM.JEDA].includes(sesi.status)) {
      hentikanRekam(true).catch(() => {});
    }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) simpanDarurat(); });
  window.addEventListener('pagehide', simpanDarurat);
}

pasangPenjagaPerekam();

export { formatWaktu };