/* Utilitas audio murni Voice Recorder & Audio Editor Hara.
   Tidak memakai eval/jaringan. Fungsi PCM di sini sengaja murni agar bisa diuji
   tanpa AudioContext; perekaman/pemutaran memakai Web Audio API di modul lain. */

export const FORMAT_REKAMAN = Object.freeze([
  { id: 'webm-opus', label: 'WebM · Opus', mime: 'audio/webm;codecs=opus', ekstensi: 'webm', kandidat: ['audio/webm;codecs=opus', 'audio/webm'] },
  { id: 'ogg-opus', label: 'Ogg · Opus', mime: 'audio/ogg;codecs=opus', ekstensi: 'ogg', kandidat: ['audio/ogg;codecs=opus', 'audio/ogg'] },
  { id: 'mp4-aac', label: 'M4A · AAC', mime: 'audio/mp4', ekstensi: 'm4a', kandidat: ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4'] },
]);

export const KUALITAS_REKAMAN = Object.freeze({
  hemat: { label: 'Hemat', bitrate: 32000, deskripsi: '32 kbps · suara jernih, berkas kecil' },
  standar: { label: 'Standar', bitrate: 64000, deskripsi: '64 kbps · seimbang' },
  tinggi: { label: 'Tinggi', bitrate: 128000, deskripsi: '128 kbps · detail lebih baik' },
  studio: { label: 'Studio', bitrate: 192000, deskripsi: '192 kbps · bitrate tertinggi' },
});

export const KECEPATAN_PUTAR = Object.freeze([0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3]);

const MIME_CADANGAN = FORMAT_REKAMAN.flatMap(f => f.kandidat);

export function dukungPerekaman() {
  return typeof navigator !== 'undefined'
    && !!navigator.mediaDevices
    && typeof navigator.mediaDevices.getUserMedia === 'function'
    && typeof MediaRecorder !== 'undefined';
}

function bisaMime(mime, MR) {
  try {
    if (!MR || typeof MR.isTypeSupported !== 'function') return false;
    return !!MR.isTypeSupported(mime);
  } catch { return false; }
}

export function formatDidukung(MR = (typeof MediaRecorder !== 'undefined' ? MediaRecorder : null)) {
  const adaMr = !!MR;
  const bisaCek = adaMr && typeof MR.isTypeSupported === 'function';
  return FORMAT_REKAMAN.map((f, i) => ({
    ...f,
    /* Tanpa isTypeSupported, biarkan format bawaan tetap dapat dipilih;
       MediaRecorder akan memakai codec default perangkat. */
    didukung: adaMr ? (bisaCek ? f.kandidat.some(m => bisaMime(m, MR)) : i === 0) : false,
    mimeAktual: bisaCek ? (f.kandidat.find(m => bisaMime(m, MR)) || '') : '',
  }));
}

/* Pilih mime sesuai format yang diminta; bila browser tidak mendukung,
   pakai codec pertama yang tersedia dan kembalikan info fallback secara jujur. */
export function pilihMimeRekaman(formatId = 'webm-opus', MR = (typeof MediaRecorder !== 'undefined' ? MediaRecorder : null)) {
  const pilihan = FORMAT_REKAMAN.find(f => f.id === formatId) || FORMAT_REKAMAN[0];
  if (!MR || typeof MR.isTypeSupported !== 'function') {
    return { mime: '', format: pilihan, fallback: false };
  }
  const langsung = pilihan.kandidat.find(m => bisaMime(m, MR));
  if (langsung) return { mime: langsung, format: pilihan, fallback: false };
  const cadangan = MIME_CADANGAN.find(m => bisaMime(m, MR)) || '';
  const format = FORMAT_REKAMAN.find(f => f.kandidat.includes(cadangan)) || pilihan;
  return { mime: cadangan, format, fallback: !cadangan || format.id !== formatId };
}

export function bitrateKualitas(kualitas = 'standar') {
  return (KUALITAS_REKAMAN[kualitas] || KUALITAS_REKAMAN.standar).bitrate;
}

export function ekstensiDariMime(mime = '') {
  const m = String(mime).toLowerCase();
  if (m.includes('webm')) return 'webm';
  if (m.includes('ogg')) return 'ogg';
  if (m.includes('mp4') || m.includes('m4a') || m.includes('aac')) return 'm4a';
  if (m.includes('mpeg') || m.includes('mp3')) return 'mp3';
  if (m.includes('wav') || m.includes('wave')) return 'wav';
  if (m.includes('flac')) return 'flac';
  return 'audio';
}

export function formatWaktu(detik = 0, { milidetik = false } = {}) {
  const n = Math.max(0, Number(detik) || 0);
  const total = Math.floor(n);
  const jam = Math.floor(total / 3600);
  const menit = Math.floor((total % 3600) / 60);
  const dtk = total % 60;
  const utama = jam > 0
    ? `${jam}:${String(menit).padStart(2, '0')}:${String(dtk).padStart(2, '0')}`
    : `${String(menit).padStart(2, '0')}:${String(dtk).padStart(2, '0')}`;
  if (!milidetik) return utama;
  const persepuluh = Math.floor((n - total) * 10);
  return `${utama}.${persepuluh}`;
}

export function formatUkuran(byte = 0) {
  const b = Math.max(0, Number(byte) || 0);
  if (b < 1024) return `${Math.round(b)} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(b < 10 * 1024 ? 1 : 0)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(b < 10 * 1024 * 1024 ? 1 : 0)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export function namaFileAman(nama = 'rekaman-hara') {
  const bersih = String(nama || 'rekaman-hara')
    .normalize('NFKC')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\(?\.+\)?$/, '');
  return (bersih || 'rekaman-hara').slice(0, 120);
}

export function normalisasiBookmarks(daftar = [], durasi = 0) {
  const maks = Math.max(0, Number(durasi) || 0);
  return (Array.isArray(daftar) ? daftar : [])
    .filter(b => b && Number.isFinite(Number(b.t ?? b.detik ?? b.time)))
    .map((b, i) => {
      const t = Math.min(maks || Infinity, Math.max(0, Number(b.t ?? b.detik ?? b.time) || 0));
      return {
        id: String(b.id || `bm-${i}-${Math.round(t * 1000)}`),
        t: Math.round(t * 1000) / 1000,
        label: String(b.label ?? b.teks ?? b.nama ?? '').trim().slice(0, 160),
      };
    })
    .sort((a, b) => a.t - b.t)
    .slice(0, 500);
}

export function normalisasiTrim(trim = {}, durasi = 0) {
  const dur = Math.max(0, Number(durasi) || 0);
  let mulai = Math.max(0, Number(trim.mulai ?? trim.start) || 0);
  let akhir = Number(trim.akhir ?? trim.end);
  if (!Number.isFinite(akhir) || akhir <= 0) akhir = dur;
  akhir = Math.min(dur || akhir, Math.max(0, akhir));
  mulai = Math.min(mulai, Math.max(0, akhir - 0.05));
  if (akhir - mulai < 0.05 && dur > 0) {
    akhir = Math.min(dur, mulai + 0.05);
  }
  return {
    mulai: Math.round(mulai * 1000) / 1000,
    akhir: Math.round(akhir * 1000) / 1000,
  };
}

export function normalisasiMetadata(meta = {}) {
  return {
    judul: String(meta.judul ?? meta.title ?? '').trim().slice(0, 180),
    artis: String(meta.artis ?? meta.artist ?? '').trim().slice(0, 180),
    album: String(meta.album ?? '').trim().slice(0, 180),
    genre: String(meta.genre ?? '').trim().slice(0, 80),
    tahun: String(meta.tahun ?? meta.year ?? '').trim().slice(0, 12),
    komentar: String(meta.komentar ?? meta.comment ?? '').trim().slice(0, 1000),
  };
}

export function jumlahChannel(channels = []) {
  return Array.isArray(channels) ? channels.length : 0;
}

/* Analisis level dari data time-domain AnalyserNode (0–255). Dipisah dari
   perekam agar kalibrasi meter dapat diuji tanpa mikrofon/Web Audio. */
export function ukurLevelTimeDomain(data, penguatan = 2.4) {
  if (!data || !data.length) return { rms: 0, level: 0, puncak: 0 };
  let jumlah = 0;
  let puncak = 0;
  for (let i = 0; i < data.length; i++) {
    const v = (Number(data[i]) - 128) / 128;
    jumlah += v * v;
    puncak = Math.max(puncak, Math.abs(v));
  }
  const rms = Math.sqrt(jumlah / data.length);
  return {
    rms: Math.min(1, rms),
    level: Math.min(1, rms * Math.max(0.1, Number(penguatan) || 1)),
    puncak: Math.min(1, puncak),
  };
}

/* Perkiraan ukuran berkas terkompresi dari durasi dan bitrate (byte). */
export function estimasiUkuranAudio(durasiDetik = 0, bitrate = 0) {
  return Math.max(0, Math.round((Math.max(0, Number(durasiDetik) || 0) * Math.max(0, Number(bitrate) || 0)) / 8));
}

export function buatPeaks(channels = [], bucket = 240) {
  const ch = (Array.isArray(channels) ? channels : []).filter(x => x && typeof x.length === 'number');
  if (!ch.length || !ch[0].length) return [];
  const jumlah = Math.max(8, Math.min(2000, Math.floor(Number(bucket) || 240)));
  const panjang = ch[0].length;
  const out = [];
  for (let i = 0; i < jumlah; i++) {
    const awal = Math.floor((i * panjang) / jumlah);
    const akhir = Math.max(awal + 1, Math.floor(((i + 1) * panjang) / jumlah));
    let puncak = 0;
    for (let c = 0; c < ch.length; c++) {
      const data = ch[c];
      for (let j = awal; j < akhir && j < data.length; j++) {
        const v = Math.abs(data[j]);
        if (v > puncak) puncak = v;
      }
    }
    out.push(Math.min(1, Math.round(puncak * 1000) / 1000));
  }
  return out;
}

export function normalisasiPeaks(peaks = [], bucket = 240) {
  const src = (Array.isArray(peaks) ? peaks : []).map(Number).filter(Number.isFinite);
  if (!src.length) return [];
  const jumlah = Math.max(8, Math.min(2000, Math.floor(Number(bucket) || src.length)));
  const out = [];
  for (let i = 0; i < jumlah; i++) {
    const awal = Math.floor((i * src.length) / jumlah);
    const akhir = Math.max(awal + 1, Math.floor(((i + 1) * src.length) / jumlah));
    let p = 0;
    for (let j = awal; j < akhir && j < src.length; j++) p = Math.max(p, Math.abs(src[j]));
    out.push(Math.min(1, p));
  }
  const maks = Math.max(...out, 0.001);
  return out.map(v => Math.round((v / maks) * 1000) / 1000);
}

export function salinChannels(channels = []) {
  return (Array.isArray(channels) ? channels : []).map(ch => new Float32Array(ch));
}

export function potongChannels(channels = [], sampleRate = 48000, mulai = 0, akhir = 0) {
  const sr = Math.max(1, Number(sampleRate) || 48000);
  const awal = Math.max(0, Math.floor((Number(mulai) || 0) * sr));
  const batas = Math.max(awal + 1, Math.floor((Number(akhir) || 0) * sr));
  return (Array.isArray(channels) ? channels : []).map(ch => {
    const src = ch instanceof Float32Array ? ch : new Float32Array(ch);
    const stop = Math.min(src.length, batas);
    return new Float32Array(src.subarray(Math.min(awal, stop), stop));
  });
}

export function terapkanGain(channels = [], gain = 1) {
  const g = Math.max(0, Number(gain) || 0);
  return salinChannels(channels).map(ch => {
    for (let i = 0; i < ch.length; i++) ch[i] = Math.max(-1, Math.min(1, ch[i] * g));
    return ch;
  });
}

export function normalisasiChannels(channels = [], target = 0.96) {
  const chs = salinChannels(channels);
  let puncak = 0;
  for (const ch of chs) for (let i = 0; i < ch.length; i++) puncak = Math.max(puncak, Math.abs(ch[i]));
  if (puncak <= 0.00001) return chs;
  const gain = Math.min(32, Math.max(0.01, Number(target) || 0.96) / puncak);
  return terapkanGain(chs, gain);
}

export function fadeChannels(channels = [], sampleRate = 48000, fadeInDetik = 0, fadeOutDetik = 0) {
  const chs = salinChannels(channels);
  const sr = Math.max(1, Number(sampleRate) || 48000);
  const masuk = Math.max(0, Math.floor((Number(fadeInDetik) || 0) * sr));
  const keluar = Math.max(0, Math.floor((Number(fadeOutDetik) || 0) * sr));
  for (const ch of chs) {
    const n = ch.length;
    const fi = Math.min(masuk, n);
    const fo = Math.min(keluar, n);
    for (let i = 0; i < fi; i++) ch[i] *= i / Math.max(1, fi - 1);
    for (let i = 0; i < fo; i++) {
      const idx = n - 1 - i;
      ch[idx] *= i / Math.max(1, fo - 1);
    }
  }
  return chs;
}

/* Reduksi bising ringan: high-pass untuk dengung rendah + low-pass untuk desis
   frekuensi tinggi, lalu soft noise gate sederhana. Bukan AI/spectral denoiser. */
export function reduksiBisingChannels(channels = [], sampleRate = 48000, { highPassHz = 80, lowPassHz = 12000, gate = 0.006 } = {}) {
  const sr = Math.max(1, Number(sampleRate) || 48000);
  const dt = 1 / sr;
  const rcHp = 1 / (2 * Math.PI * Math.max(10, highPassHz));
  const rcLp = 1 / (2 * Math.PI * Math.max(highPassHz + 100, lowPassHz));
  const aHp = rcHp / (rcHp + dt);
  const aLp = dt / (rcLp + dt);
  return salinChannels(channels).map(src => {
    const out = new Float32Array(src.length);
    if (!src.length) return out;
    let hpPrev = 0;
    let xPrev = src[0];
    let lp = 0;
    let amplop = 0;
    const ambang = Math.max(0, Number(gate) || 0);
    for (let i = 0; i < src.length; i++) {
      const x = src[i];
      const hp = aHp * (hpPrev + x - xPrev);
      xPrev = x;
      hpPrev = hp;
      lp += aLp * (hp - lp);
      const target = Math.abs(lp);
      amplop = target > amplop ? target : amplop + 0.0008 * (target - amplop);
      const gain = amplop < ambang ? Math.max(0.15, amplop / Math.max(0.000001, ambang)) : 1;
      out[i] = Math.max(-1, Math.min(1, lp * gain));
    }
    return out;
  });
}

/* Encode WAV PCM 16-bit little-endian (RIFF) dari channels planar. */
export function encodeWav(channels = [], sampleRate = 48000) {
  const chs = (Array.isArray(channels) ? channels : []).filter(ch => ch && typeof ch.length === 'number');
  const jumlahCh = Math.max(1, chs.length);
  const sr = Math.max(8000, Math.floor(Number(sampleRate) || 48000));
  const panjang = chs.length ? chs[0].length : 0;
  const bytesPerSample = 2;
  const blockAlign = jumlahCh * bytesPerSample;
  const dataSize = panjang * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const v = new DataView(buffer);
  const tulisTeks = (offset, teks) => {
    for (let i = 0; i < teks.length; i++) v.setUint8(offset + i, teks.charCodeAt(i));
  };
  tulisTeks(0, 'RIFF');
  v.setUint32(4, 36 + dataSize, true);
  tulisTeks(8, 'WAVE');
  tulisTeks(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, jumlahCh, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * blockAlign, true);
  v.setUint16(32, blockAlign, true);
  v.setUint16(34, 16, true);
  tulisTeks(36, 'data');
  v.setUint32(40, dataSize, true);
  let off = 44;
  for (let i = 0; i < panjang; i++) {
    for (let c = 0; c < jumlahCh; c++) {
      const ch = chs[c];
      const x = i < ch.length ? Math.max(-1, Math.min(1, ch[i])) : 0;
      v.setInt16(off, x < 0 ? Math.round(x * 0x8000) : Math.round(x * 0x7fff), true);
      off += 2;
    }
  }
  return new Uint8Array(buffer);
}

export function wavBlob(channels, sampleRate) {
  return new Blob([encodeWav(channels, sampleRate)], { type: 'audio/wav' });
}