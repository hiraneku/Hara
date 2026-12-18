/* Mesin perekam Voice Recorder Hara.
   Sesi mikrofon dipegang modul ini (bukan DOM), sehingga navigasi layar tidak
   memutus rekaman. Timer menghitung hanya waktu aktif, tidak termasuk jeda. */

import {
  dukungPerekaman,
  pilihMimeRekaman,
  bitrateKualitas,
  formatWaktu,
  normalisasiPeaks,
  ukurLevelTimeDomain,
} from './audio.js?v=20261216024527';
import { hapusRekaman, simpanMediaRekaman, tambahRekaman } from './simpan.js?v=20261216024527';
import { t as tr, LOKALE } from '../core/i18n.js?v=20261216024527';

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
  if (!sesi) {
    return {
      status: STATUS_REKAM.IDLE,
      elapsed: 0,
      bookmarks: [],
      judul: '',
      mime: '',
      bitrate: 0,
      peaks: [],
      level: 0,
      puncak: 0,
      ukuran: 0,
      wakeLock: false,
      terinterupsi: false,
      durasiMaksMenit: 0,
    };
  }
  return {
    status: sesi.status,
    elapsed: elapsedAktif(sesi),
    bookmarks: sesi.bookmarks.slice(),
    judul: sesi.judul,
    mime: sesi.mime,
    bitrate: sesi.bitrate || 0,
    peaks: sesi.peaks.slice(-320),
    level: sesi.level || 0,
    puncak: sesi.puncak || 0,
    ukuran: sesi.ukuran || 0,
    wakeLock: !!sesi.wakeLock,
    terinterupsi: !!sesi.terinterupsi,
    durasiMaksMenit: sesi.durasiMaksMenit || 0,
  };
}

function sekarang() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
}

function elapsedAktif(s) {
  if (!s) return 0;
  const jalan = s.status === STATUS_REKAM.REKAM && s.segmenMulai ? (sekarang() - s.segmenMulai) / 1000 : 0;
  return Math.max(0, s.akumulasi + jalan);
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

/* Wake Lock hanya diminta selama perekaman aktif. Pada WebView/browser tanpa
   dukungan, perekaman tetap berjalan seperti biasa. */
async function mintaWakeLock(s) {
  if (!s || s.wakeLock || typeof navigator === 'undefined' || !navigator.wakeLock?.request) return false;
  try {
    const kunci = await navigator.wakeLock.request('screen');
    if (!sesi || sesi !== s || s.status !== STATUS_REKAM.REKAM) {
      try { await kunci.release?.(); } catch { /* abaikan */ }
      return false;
    }
    s.wakeLock = kunci;
    kunci.addEventListener?.('release', () => { if (s.wakeLock === kunci) s.wakeLock = null; });
    return true;
  } catch { return false; }
}

function lepasWakeLock(s) {
  const kunci = s?.wakeLock;
  if (s) s.wakeLock = null;
  try { kunci?.release?.(); } catch { /* abaikan */ }
}

function jadwalkanDetak(s) {
  s.raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(detak) : setTimeout(detak, 60);
}

function detak() {
  if (!sesi || sesi.status !== STATUS_REKAM.REKAM) return;
  const s = sesi;
  const elapsed = elapsedAktif(s);
  if (s.analyser && s.buffer) {
    try {
      s.analyser.getByteTimeDomainData(s.buffer);
      const hasil = ukurLevelTimeDomain(s.buffer);
      s.level = hasil.level;
      s.puncak = Math.max(hasil.puncak, (s.puncak || 0) * 0.92);
    } catch { /* abaikan */ }
  }
  const sekarangMs = Date.now();
  if (sekarangMs - s.peakTerakhir >= 55) {
    s.peaks.push(s.level || 0);
    /* Jaga memori untuk rekaman panjang tanpa membuang bagian awal waveform.
       Pemadatan seragam mempertahankan cakupan waktu; peaks final dinormalisasi
       ulang menjadi 360 bucket saat disimpan. */
    if (s.peaks.length > 60000) {
      const padat = [];
      for (let i = 0; i < s.peaks.length; i += 2) padat.push(s.peaks[i]);
      s.peaks = padat;
    }
    s.peakTerakhir = sekarangMs;
  }

  if (s.durasiMaksDetik > 0 && elapsed >= s.durasiMaksDetik) {
    hentikanRekam(true, 'batas').catch(() => {});
    return;
  }
  if (s.durasiMaksDetik > 60 && !s.peringatanBatas && s.durasiMaksDetik - elapsed <= 60) {
    s.peringatanBatas = true;
    emit('peringatan-batas', { sisa: Math.max(0, s.durasiMaksDetik - elapsed) });
  }

  /* UI cukup 12–13 fps; sampling audio tetap pada requestAnimationFrame agar
     waveform/level responsif tanpa menggambar seluruh pustaka berulang kali. */
  if (sekarangMs - s.emitTerakhir >= 80) {
    s.emitTerakhir = sekarangMs;
    emit('detak');
  }
  jadwalkanDetak(s);
}

function batalBingkai(s) {
  if (!s?.raf) return;
  try { cancelAnimationFrame(s.raf); } catch { /* abaikan */ }
  try { clearTimeout(s.raf); } catch { /* abaikan */ }
  s.raf = null;
}

let memintaMikrofon = false;
export async function mulaiRekam(opsi) {
  if (memintaMikrofon) throw new Error("Masih ada rekaman yang berjalan.");
  memintaMikrofon = true;
  try { return await mulaiSesi(opsi); } finally { memintaMikrofon = false; }
}

async function mulaiSesi({
  judul = '',
  folderId = 'umum',
  format = 'webm-opus',
  kualitas = 'standar',
  durasiMaksMenit = 0,
  echoCancellation = true,
  noiseSuppression = true,
  autoGainControl = true,
} = {}) {
  if (sesi) throw new Error('Masih ada rekaman yang berjalan.');
  if (!dukungPerekaman()) throw new Error('Perekam suara tidak tersedia di browser/WebView ini.');
  const pilihan = pilihMimeRekaman(format);
  const kendalaAudio = {
    echoCancellation: !!echoCancellation,
    noiseSuppression: !!noiseSuppression,
    autoGainControl: !!autoGainControl,
    channelCount: { ideal: 1 },
  };
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: kendalaAudio, video: false });
  } catch (e) {
    /* WebView lama bisa menolak constraint; coba mode audio paling dasar
       sebelum melaporkan kegagalan kepada pengguna. */
    if (e?.name !== 'OverconstrainedError') throw e;
    stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
  }
  const bitrate = bitrateKualitas(kualitas);
  const opsi = { audioBitsPerSecond: bitrate };
  if (pilihan.mime) opsi.mimeType = pilihan.mime;
  let rec;
  try {
    rec = new MediaRecorder(stream, opsi);
  } catch {
    try { rec = new MediaRecorder(stream); } catch (e) {
      hentikanTrack({ stream });
      throw e;
    }
  }
  const maksMenit = Math.max(0, Math.min(24 * 60, Number(durasiMaksMenit) || 0));
  let setelanTrack = {};
  try { setelanTrack = stream.getAudioTracks?.()[0]?.getSettings?.() || {}; } catch { /* browser lama */ }
  const s = {
    rec,
    stream,
    judul: String(judul || '').trim() || `${tr('Rekaman')} ${new Date().toLocaleString(LOKALE)}`,
    folderId: folderId || 'umum',
    format: pilihan.format.id,
    kualitas,
    mime: rec.mimeType || pilihan.mime || 'audio/webm',
    bitrate,
    channels: Math.max(1, Number(setelanTrack.channelCount) || 1),
    durasiMaksMenit: maksMenit,
    durasiMaksDetik: maksMenit * 60,
    peringatanBatas: false,
    bookmarks: [],
    peaks: [],
    chunks: [],
    ukuran: 0,
    level: 0,
    puncak: 0,
    terinterupsi: false,
    status: STATUS_REKAM.REKAM,
    akumulasi: 0,
    segmenMulai: sekarang(),
    mulaiWall: Date.now(),
    peakTerakhir: 0,
    emitTerakhir: 0,
    raf: null,
    audioCtx: null,
    analyser: null,
    source: null,
    buffer: null,
    sampleRate: 0,
    wakeLock: null,
    janjiSelesai: null,
    selesaiResolve: null,
    error: '',
    alasan: '',
  };
  sesi = s;
  rec.ondataavailable = e => {
    if (e.data && e.data.size > 0) {
      s.chunks.push(e.data);
      s.ukuran += e.data.size;
    }
  };
  rec.onerror = () => {
    const err = rec.error || new Error('Perekam bermasalah');
    s.error = String(err.message || err);
    /* Selamatkan chunk yang sudah terbentuk, jangan buang rekaman pengguna. */
    hentikanRekam(true, 'galat').catch(() => {});
  };
  try {
    rec.start(1000);
  } catch {
    try {
      rec.start();
    } catch (e) {
      sesi = null;
      hentikanTrack(s);
      throw e;
    }
  }
  /* Analyser untuk waveform live; tidak dihubungkan ke speaker. */
  try {
    const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
    if (AC) {
      s.audioCtx = new AC();
      s.sampleRate = s.audioCtx.sampleRate || Number(setelanTrack.sampleRate) || 0;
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
    stream.getAudioTracks().forEach(t => {
      t.addEventListener('ended', () => {
        if (sesi === s && s.status !== STATUS_REKAM.IDLE) hentikanRekam(true, 'track-berakhir').catch(() => {});
      }, { once: true });
      t.addEventListener('mute', () => { s.terinterupsi = true; emit('interupsi'); });
      t.addEventListener('unmute', () => { s.terinterupsi = false; emit('interupsi-selesai'); });
    });
  } catch { /* browser lama */ }
  mintaWakeLock(s).catch(() => {});
  jadwalkanDetak(s);
  emit('mulai', { fallback: !!pilihan.fallback });
  return { ...statusPerekam(), fallback: !!pilihan.fallback };
}

export function jedaRekam() {
  const s = sesi;
  if (!s || s.status !== STATUS_REKAM.REKAM) return false;
  const beku = elapsedAktif(s);
  try {
    if (s.rec.state === 'recording') {
      if (typeof s.rec.pause !== 'function') throw new Error('Jeda tidak didukung');
      s.rec.pause();
    } else if (s.rec.state !== 'paused') return false;
  } catch (e) {
    emit('galat', { pesan: String(e?.message || e) });
    return false;
  }
  s.akumulasi = beku;
  s.segmenMulai = 0;
  s.status = STATUS_REKAM.JEDA;
  s.level = 0;
  s.puncak = 0;
  batalBingkai(s);
  lepasWakeLock(s);
  try { s.audioCtx?.suspend?.(); } catch { /* abaikan */ }
  emit('jeda');
  return true;
}

export async function lanjutRekam() {
  const s = sesi;
  if (!s || s.status !== STATUS_REKAM.JEDA) return false;
  try {
    if (s.rec.state === 'paused') {
      if (typeof s.rec.resume !== 'function') throw new Error('Lanjutkan tidak didukung');
      s.rec.resume();
    } else if (s.rec.state !== 'recording') return false;
  } catch (e) {
    emit('galat', { pesan: String(e?.message || e) });
    return false;
  }
  s.segmenMulai = sekarang();
  s.status = STATUS_REKAM.REKAM;
  try { if (s.audioCtx?.state === 'suspended') await s.audioCtx.resume(); } catch { /* abaikan */ }
  mintaWakeLock(s).catch(() => {});
  jadwalkanDetak(s);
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

export function hentikanRekam(simpan = true, alasan = '') {
  const s = sesi;
  if (!s) return Promise.resolve(null);
  if (s.janjiSelesai) return s.janjiSelesai;
  s.alasan = String(alasan || (simpan ? 'manual' : 'buang'));
  s.akumulasi = elapsedAktif(s);
  s.segmenMulai = 0;
  s.status = STATUS_REKAM.MENYIMPAN;
  s.level = 0;
  s.puncak = 0;
  batalBingkai(s);
  lepasWakeLock(s);
  emit('menyimpan', { alasan: s.alasan });
  s.janjiSelesai = new Promise(resolve => { s.selesaiResolve = resolve; });

  const selesai = async () => {
    const durasi = Math.max(0.1, Math.round(s.akumulasi * 10) / 10);
    const sampleRate = s.sampleRate || s.audioCtx?.sampleRate || 0;
    hentikanTrack(s);
    await tutupAudio(s);
    let hasil = null;
    if (simpan) {
      let recBaru = null;
      try {
        const tipe = s.rec.mimeType || s.mime || 'audio/webm';
        const blob = new Blob(s.chunks, { type: tipe });
        if (blob.size > 0) {
          const peaks = normalisasiPeaks(s.peaks, 360);
          recBaru = await tambahRekaman({
            judul: s.judul,
            folderId: s.folderId,
            durasi,
            ukuran: blob.size,
            mime: tipe,
            format: s.format,
            kualitas: s.kualitas,
            bitrate: s.bitrate,
            sampleRate: sampleRate || Number(setelanTrack.sampleRate) || 0,
            channels: s.channels || 1,
            bookmarks: s.bookmarks,
            metadata: { judul: s.judul },
            trim: { mulai: 0, akhir: durasi },
            waveform: peaks.length > 0,
          });
          try {
            await simpanMediaRekaman(recBaru.id, blob, peaks);
          } catch (e) {
            /* Jangan tinggalkan metadata yatim bila kuota blob gagal. */
            await hapusRekaman(recBaru.id).catch(() => {});
            throw e;
          }
          hasil = { ...recBaru, waveform: peaks.length > 0 };
        } else {
          s.error = s.error || 'Tidak ada data audio yang terekam.';
        }
      } catch (e) {
        s.error = String(e?.message || e);
        hasil = null;
      }
    }
    s.chunks = [];
    s.bookmarks = [];
    if (sesi === s) sesi = null;
    emit('selesai', { rekaman: hasil, disimpan: !!hasil, alasan: s.alasan, galat: s.error || '' });
    s.selesaiResolve?.(hasil);
  };

  let dijalankan = false;
  const jalankan = () => {
    if (dijalankan) return;
    dijalankan = true;
    selesai().catch(e => {
      s.error = String(e?.message || e);
      if (sesi === s) sesi = null;
      s.selesaiResolve?.(null);
      emit('galat', { pesan: s.error });
    });
  };

  try { s.rec.addEventListener('stop', jalankan, { once: true }); } catch { /* mock/browser lama */ }
  if (s.rec.state !== 'inactive') {
    try { s.rec.stop(); } catch { /* fallback timer di bawah */ }
  }
  /* Saat track mikrofon berakhir sendiri, MediaRecorder bisa sudah 'inactive'
     tetapi event dataavailable/stop terakhir masih mengantre. Beri satu jeda
     singkat agar potongan audio terakhir tidak ikut terbuang. */
  const tunda = typeof setTimeout === 'function' ? setTimeout : null;
  if (tunda) tunda(jalankan, s.rec.state === 'inactive' ? 60 : 2000);
  else jalankan();
  return s.janjiSelesai;
}

export function pasangPenjagaPerekam() {
  if (penjagaTerpasang || typeof document === 'undefined') return;
  penjagaTerpasang = true;
  const simpanDarurat = () => {
    if (sesi && [STATUS_REKAM.REKAM, STATUS_REKAM.JEDA].includes(sesi.status)) {
      hentikanRekam(true, 'latar').catch(() => {});
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) simpanDarurat();
    else if (sesi?.status === STATUS_REKAM.REKAM) mintaWakeLock(sesi).catch(() => {});
  });
  window.addEventListener('pagehide', simpanDarurat);
}

pasangPenjagaPerekam();

export { formatWaktu };
