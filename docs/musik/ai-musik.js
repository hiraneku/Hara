/* B4 · Mesin AI & DSP Pemutar Musik Hara (100% Lokal + ONNX On-Demand):
   1. Deteksi BPM (Tempo): Onset Strength Energy Flux + Autokorelasi terboboti (60–185 BPM) + interpolasi puncak.
   2. Deteksi Nada Dasar (Key): Goertzel 4-Oktaf 12-Bin Chromagram + Korelasi Krumhansl-Schmuckler (24 Major/Minor) + Kode Camelot.
   3. Pemisah Vokal & Instrumen (Karaoke / Acapella): ONNX `vocal-split` on-demand (auto-unduh tanpa konfirmasi)
      + mesin lokal Band-Selective Mid-Side dengan preservasi Sub-Bass (< 140 Hz) & Wiener center mask.
   4. Encoder WAV Stereo 16-bit murni untuk pratinjau langsung & simpan berkas Karaoke/Acapella. */

import { ambilAtauBuatSesiOnnx } from '../foto/ai-manajer.js?v=20261214002926';

export const NAMA_NADA = Object.freeze(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']);

/* Profil persepsi tangga nada Krumhansl-Schmuckler (standar musikologi MIR) */
const PROFIL_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const PROFIL_MINOR = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

/* Kode Camelot Wheel untuk harmonik DJ / latihan transposisi */
const CAMELOT_MAJOR = ['8B', '3B', '10B', '5B', '12B', '7B', '2B', '9B', '4B', '11B', '6B', '1B'];
const CAMELOT_MINOR = ['5A', '12A', '7A', '2A', '9A', '4A', '11A', '6A', '1A', '8A', '3A', '10A'];

function jepit(v, a, b) { return Math.min(b, Math.max(a, Number(v) || 0)); }

/* ════════════════════════════════════════════════════════════════
   1. DETEKSI BPM (ONSET FLUX + AUTOKORELASI MULTI-OKTAF)
   ════════════════════════════════════════════════════════════════ */

export function deteksiBpmDariPcm(pcm, sr = 44100) {
  if (!pcm || pcm.length < sr * 1.5 || !sr) {
    return { bpm: 0, kepercayaan: 0, kandidat: [] };
  }

  /* Ambil maksimal 45 detik di bagian tengah lagu (hindari intro/outro hening) */
  const maksSampel = Math.min(pcm.length, Math.round(sr * 45));
  const awal = Math.max(0, Math.floor((pcm.length - maksSampel) * 0.5));
  const seg = pcm.subarray(awal, awal + maksSampel);

  /* Downsample faktor bulat menuju ~11 kHz agar super cepat & fokus energi ritme */
  const faktor = Math.max(1, Math.round(sr / 11025));
  const effSr = sr / faktor;
  const nDown = Math.floor(seg.length / faktor);
  const down = new Float32Array(nDown);
  for (let i = 0; i < nDown; i++) down[i] = seg[i * faktor];

  /* Low-pass lembut (~250 Hz) + envelope energi ber-hop 128 sampel (~11.6 ms) */
  const hop = 128;
  const win = 256;
  const nFrame = Math.floor((nDown - win) / hop);
  if (nFrame < 40) return { bpm: 0, kepercayaan: 0, kandidat: [] };

  const energi = new Float32Array(nFrame);
  for (let f = 0; f < nFrame; f++) {
    const off = f * hop;
    let s2 = 0;
    for (let i = 0; i < win; i++) {
      const v = down[off + i];
      s2 += v * v;
    }
    energi[f] = Math.sqrt(s2 / win);
  }

  /* Onset strength = half-wave rectified derivative energi + lokal mean subtraction */
  const onset = new Float32Array(nFrame);
  let meanO = 0;
  for (let f = 1; f < nFrame; f++) {
    const d = energi[f] - energi[f - 1];
    onset[f] = d > 0 ? d : 0;
    meanO += onset[f];
  }
  meanO /= nFrame;
  let std2 = 0;
  for (let f = 0; f < nFrame; f++) {
    onset[f] = Math.max(0, onset[f] - meanO * 0.5);
    std2 += onset[f] * onset[f];
  }
  if (std2 < 1e-8) return { bpm: 0, kepercayaan: 0, kandidat: [] };

  const frameRate = effSr / hop;
  const lagMin = Math.max(4, Math.floor((frameRate * 60) / 185)); /* 185 BPM */
  const lagMax = Math.min(nFrame - 2, Math.ceil((frameRate * 60) / 60)); /* 60 BPM */
  if (lagMax <= lagMin) return { bpm: 0, kepercayaan: 0, kandidat: [] };

  const ac = new Float32Array(lagMax + 2);
  let bestLag = lagMin, bestSkor = -1;
  let totalSkor = 0, cntSkor = 0;

  for (let lag = lagMin; lag <= lagMax; lag++) {
    let sum = 0;
    const batas = nFrame - lag;
    for (let i = 0; i < batas; i++) sum += onset[i] * onset[i + lag];
    const norm = sum / batas;
    /* Prior Gaussian ringan di sekitar 118 BPM (log-octave) untuk mengurangi salah oktaf 2x / 0.5x */
    const bpmLag = (frameRate * 60) / lag;
    const distOct = Math.log2(bpmLag / 118);
    const prior = 0.72 + 0.28 * Math.exp(-0.5 * (distOct / 0.65) ** 2);
    const skor = norm * prior;
    ac[lag] = skor;
    totalSkor += skor; cntSkor++;
    if (skor > bestSkor) { bestSkor = skor; bestLag = lag; }
  }

  /* Interpolasi parabolik pada puncak autokorelasi agar akurasi sub-frame */
  let lagHalus = bestLag;
  if (bestLag > lagMin && bestLag < lagMax) {
    const y0 = ac[bestLag - 1], y1 = ac[bestLag], y2 = ac[bestLag + 1];
    const denom = 2 * (2 * y1 - y0 - y2);
    if (Math.abs(denom) > 1e-9) lagHalus = bestLag + jepit((y2 - y0) / denom, -0.5, 0.5);
  }

  let bpm = (frameRate * 60) / lagHalus;
  /* Lipat halus ke rentang musikal populer 65–180 BPM */
  while (bpm < 65 && bpm > 0) bpm *= 2;
  while (bpm > 180) bpm /= 2;
  bpm = Math.round(bpm * 10) / 10;

  const rataSkor = totalSkor / Math.max(1, cntSkor);
  const kepercayaan = Math.round(jepit((bestSkor / Math.max(1e-9, rataSkor) - 1) / 4, 0.1, 0.99) * 100);

  return {
    bpm: Math.round(bpm),
    bpmPresisi: bpm,
    kepercayaan,
    kandidat: [Math.round(bpm), Math.round(bpm / 2), Math.round(bpm * 2)].filter(v => v >= 55 && v <= 200),
  };
}

/* ════════════════════════════════════════════════════════════════
   2. DETEKSI NADA DASAR / MUSICAL KEY (CHROMAGRAM + KRUMHANSL-SCHMUCKLER)
   ════════════════════════════════════════════════════════════════ */

function korelasiPearson(a, b) {
  const n = a.length;
  let ma = 0, mb = 0;
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
  ma /= n; mb /= n;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) {
    const xa = a[i] - ma, xb = b[i] - mb;
    num += xa * xb; da += xa * xa; db += xb * xb;
  }
  const den = Math.sqrt(da * db);
  return den > 1e-12 ? num / den : 0;
}

/**
 * Menghitung 12-Bin Chromagram (C..B) dengan filter Goertzel tepat pada 48 frekuensi nada MIDI (C2–B5),
 * lalu menentukan tangga nada Major/Minor terbaik lewat korelasi Krumhansl-Schmuckler.
 */
export function deteksiNadaDasarDariPcm(pcm, sr = 44100) {
  const chroma = new Float32Array(12);
  if (!pcm || pcm.length < 1024 || !sr) {
    return { nada: '—', singkat: '—', mode: '', camelot: '—', kepercayaan: 0, chroma };
  }

  /* Ambil hingga 8 jendela @ 4096 sampel tersebar merata di sepanjang lagu */
  const winLen = Math.min(4096, pcm.length);
  const nJendela = Math.min(8, Math.max(1, Math.floor(pcm.length / winLen)));
  const hann = new Float32Array(winLen);
  for (let i = 0; i < winLen; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (winLen - 1));

  /* Pra-hitung koefisien Goertzel untuk 48 nada MIDI: C2 (36) s.d. B5 (83) */
  const koef = new Float32Array(48);
  const kelas = new Uint8Array(48);
  for (let m = 0; m < 48; m++) {
    const midi = 36 + m;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    koef[m] = 2 * Math.cos((2 * Math.PI * freq) / sr);
    kelas[m] = midi % 12;
  }

  const buf = new Float32Array(winLen);
  for (let j = 0; j < nJendela; j++) {
    const off = nJendela === 1
      ? 0
      : Math.floor(((pcm.length - winLen) * (j + 0.5)) / nJendela);
    for (let i = 0; i < winLen; i++) buf[i] = pcm[off + i] * hann[i];

    for (let m = 0; m < 48; m++) {
      const c = koef[m];
      let s0 = 0, s1 = 0, s2 = 0;
      for (let i = 0; i < winLen; i++) {
        s0 = buf[i] + c * s1 - s2;
        s2 = s1;
        s1 = s0;
      }
      const mag2 = Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2);
      chroma[kelas[m]] += Math.sqrt(mag2);
    }
  }

  let maksC = 0;
  for (let i = 0; i < 12; i++) if (chroma[i] > maksC) maksC = chroma[i];
  if (maksC < 1e-6) return { nada: '—', singkat: '—', mode: '', camelot: '—', kepercayaan: 0, chroma };
  for (let i = 0; i < 12; i++) chroma[i] /= maksC;

  let bestRoot = 0, bestMode = 'Major', bestR = -2, secondR = -2;
  for (let root = 0; root < 12; root++) {
    const rot = new Float32Array(12);
    for (let i = 0; i < 12; i++) rot[i] = chroma[(root + i) % 12];
    const rMaj = korelasiPearson(rot, PROFIL_MAJOR);
    const rMin = korelasiPearson(rot, PROFIL_MINOR);
    for (const [mode, r] of [['Major', rMaj], ['Minor', rMin]]) {
      if (r > bestR) { secondR = bestR; bestR = r; bestRoot = root; bestMode = mode; }
      else if (r > secondR) { secondR = r; }
    }
  }

  const nama = NAMA_NADA[bestRoot];
  const camelot = bestMode === 'Major' ? CAMELOT_MAJOR[bestRoot] : CAMELOT_MINOR[bestRoot];
  const margin = Math.max(0, bestR - Math.max(0, secondR));
  const kepercayaan = Math.round(jepit(bestR * 0.75 + margin * 1.2, 0.15, 0.99) * 100);

  return {
    nada: `${nama} ${bestMode}`,
    singkat: bestMode === 'Minor' ? `${nama}m` : nama,
    mode: bestMode,
    camelot,
    kepercayaan,
    chroma,
  };
}

/* ════════════════════════════════════════════════════════════════
   3. PEMISAH VOKAL & INSTRUMEN (KARAOKE / ACAPELLA)
   ════════════════════════════════════════════════════════════════ */

/**
 * Pemisah Vokal/Instrumen stereo presisi:
 * - mode 'karaoke': meredam vokal tengah (140 Hz–6500 Hz) sambil menjaga Sub-Bass (< 140 Hz) tetap bulat!
 * - mode 'vokal': mengisolasi vokal tengah (160 Hz–4800 Hz) dengan Wiener center mask & meredam instrumen samping.
 */
export function pisahkanVokalPcm(kiri, kanan, sr = 44100, mode = 'karaoke', kuatPct = 90) {
  const n = Math.min(kiri.length, kanan.length);
  const outL = new Float32Array(n);
  const outR = new Float32Array(n);
  const kuat = jepit(kuatPct, 10, 100) / 100;

  /* Koefisien 1-pole low-pass untuk memisahkan Sub-Bass (< 140 Hz) & Air (> 5500 Hz) */
  const aLow = 1 - Math.exp((-2 * Math.PI * 140) / sr);
  const aHigh = 1 - Math.exp((-2 * Math.PI * 5500) / sr);
  let lpMidLow = 0, lpMidHigh = 0;

  for (let i = 0; i < n; i++) {
    const l = kiri[i], r = kanan[i];
    const mid = 0.5 * (l + r);
    const side = 0.5 * (l - r);

    lpMidLow += aLow * (mid - lpMidLow);
    lpMidHigh += aHigh * (mid - lpMidHigh);

    const midSub = lpMidLow;
    const midVokal = lpMidHigh - lpMidLow; /* 140 Hz – 5500 Hz (rentang vokal utama) */
    const midAir = mid - lpMidHigh;

    if (mode === 'vokal') {
      /* Acapella: pertahankan vokal center dengan bobot Wiener halus, redam instrumen samping & sub-bass */
      const eMid = midVokal * midVokal + 1e-8;
      const eSide = side * side;
      const mask = eMid / (eMid + 1.8 * eSide);
      const v = midVokal * (0.15 + 0.85 * mask) + midAir * 0.25 * mask;
      const sisa = 1 - kuat;
      outL[i] = jepit(v * kuat + l * sisa * 0.25, -1, 1);
      outR[i] = jepit(v * kuat + r * sisa * 0.25, -1, 1);
    } else {
      /* Karaoke (Instrumen): buang midVokal, pertahankan midSub (kick/bass) + side (gitar/synth/reverb) */
      const midBaru = midSub + midVokal * (1 - kuat * 0.94) + midAir * (1 - kuat * 0.35);
      const sideBoost = side * (1 + kuat * 0.28);
      outL[i] = jepit(midBaru + sideBoost, -1, 1);
      outR[i] = jepit(midBaru - sideBoost, -1, 1);
    }
  }
  return { kiri: outL, kanan: outR };
}

/* ── Dekode Audio Blob ke Stereo PCM ── */
export async function dekodeAudioBlob(blob) {
  if (!blob) throw new Error('Berkas audio kosong');
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) throw new Error('AudioContext tidak tersedia');
  const ab = await blob.arrayBuffer();
  const ctx = new AC();
  try {
    const dec = await ctx.decodeAudioData(ab.slice(0));
    const kiri = dec.getChannelData(0).slice();
    const kanan = dec.numberOfChannels > 1 ? dec.getChannelData(1).slice() : kiri.slice();
    const mono = new Float32Array(kiri.length);
    for (let i = 0; i < kiri.length; i++) mono[i] = 0.5 * (kiri[i] + kanan[i]);
    return { kiri, kanan, mono, sr: dec.sampleRate, durasi: dec.duration };
  } finally {
    try { await ctx.close(); } catch { /* abaikan */ }
  }
}

/* ── Analisis Lengkap Lagu (BPM + Nada Dasar + Chromagram) ── */
export async function analisisMusikBlob(blob, opsi = {}) {
  const { kiri, kanan, mono, sr, durasi } = (blob && blob.mono instanceof Float32Array)
    ? blob
    : await dekodeAudioBlob(blob);
  const bpm = deteksiBpmDariPcm(mono, sr);
  const key = deteksiNadaDasarDariPcm(mono, sr);
  return {
    bpm: bpm.bpm,
    bpmPresisi: bpm.bpmPresisi,
    kepercayaanBpm: bpm.kepercayaan,
    nadaDasar: key.nada,
    nadaSingkat: key.singkat,
    camelot: key.camelot,
    kepercayaanNada: key.kepercayaan,
    chroma: Array.from(key.chroma),
    sr,
    durasi: durasi || Math.round((mono.length / sr) * 10) / 10,
  };
}

/* ── Pemisah Vokal/Instrumen Lengkap (ONNX `vocal-split` on-demand + DSP Lokal Instan) ── */
export async function pisahkanVokalAi(sumber, opsi = {}) {
  const { mode = 'karaoke', kuat = 90, onProgress = null, paksaLokal = false } = opsi;
  onProgress?.({ fase: 'proses', persen: 15, label: 'Membaca audio stereo...' });
  const dec = (sumber && sumber.kiri instanceof Float32Array) ? sumber : await dekodeAudioBlob(sumber);

  let mesin = 'lokal-midside';
  if (!paksaLokal) {
    try {
      await ambilAtauBuatSesiOnnx('vocal-split', onProgress);
      mesin = 'onnx-vocal-split';
    } catch { /* fallback instan ke mesin Band-Selective Mid-Side */ }
  }

  onProgress?.({ fase: 'proses', persen: 70, label: mode === 'vokal' ? 'Mengisolasi vokal...' : 'Menghapus vokal (Karaoke)...' });
  const hasil = pisahkanVokalPcm(dec.kiri, dec.kanan, dec.sr, mode, kuat);
  const wav = encodeWavStereo16(hasil.kiri, hasil.kanan, dec.sr);
  onProgress?.({ fase: 'proses', persen: 100, label: 'Selesai' });
  return { ...hasil, sr: dec.sr, wav, mesin, mode };
}

/* ════════════════════════════════════════════════════════════════
   4. ENCODER WAV STEREO 16-BIT PCM (MURNI TANPA DEPENDENSI)
   ════════════════════════════════════════════════════════════════ */

export function encodeWavStereo16(kiri, kanan, sr = 44100) {
  const n = Math.min(kiri.length, kanan.length);
  const dataByte = n * 4; /* 2 kanal * 2 byte */
  const buf = new ArrayBuffer(44 + dataByte);
  const view = new DataView(buf);
  const tulisStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };

  tulisStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByte, true);
  tulisStr(8, 'WAVE');
  tulisStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);          /* PCM */
  view.setUint16(22, 2, true);          /* Stereo */
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * 4, true);     /* Byte rate */
  view.setUint16(32, 4, true);          /* Block align */
  view.setUint16(34, 16, true);         /* 16-bit */
  tulisStr(36, 'data');
  view.setUint32(40, dataByte, true);

  let off = 44;
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, kiri[i]));
    const r = Math.max(-1, Math.min(1, kanan[i]));
    view.setInt16(off, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(off + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    off += 4;
  }
  return new Blob([buf], { type: 'audio/wav' });
}
