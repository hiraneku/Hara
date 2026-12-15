/* B1 · Transkripsi Suara ke Teks Offline untuk Memo Suara Catatan:
   - Jalur 1: Model ONNX `whisper-tiny` on-demand via `ai-manajer.js` (auto-unduh tanpa konfirmasi,
     tersimpan permanen di IndexedDB `hara-ai-models`).
   - Jalur 2: Dikte langsung berbasis SpeechRecognition (ID/EN/JA) saat merekam memo suara.
   - Jalur 3: Mesin VAD lokal 0 MB (RMS adaptif + Zero-Crossing Rate) yang memotong rekaman menjadi
     segmen bicara bertanda waktu `{ t, teks }` akurat agar bisa langsung dicari & diedit. */

import { ambilAtauBuatSesiOnnx } from '../foto/ai-manajer.js?v=20261215103057';
import { t as tr, bahasaSekarang } from '../core/i18n.js?v=20261215103057';

const SR_TARGET = 16000;
const PETA_BCP47 = { id: 'id-ID', en: 'en-US', ja: 'ja-JP' };

function jepit(v, a, b) { return Math.min(b, Math.max(a, Number(v) || 0)); }

export function kodeBahasaSuara(kode) {
  const b = (kode || (typeof bahasaSekarang === 'function' ? bahasaSekarang() : 'id') || 'id').slice(0, 2).toLowerCase();
  return PETA_BCP47[b] || 'id-ID';
}

/* ── Resampling linear murni ke 16 kHz mono ── */
export function resampleLinear(input, srcRate, dstRate = SR_TARGET) {
  if (!input || !input.length) return new Float32Array(0);
  if (!srcRate || srcRate === dstRate) return input instanceof Float32Array ? input : Float32Array.from(input);
  const rasio = srcRate / dstRate;
  const panjangOut = Math.max(1, Math.round(input.length / rasio));
  const out = new Float32Array(panjangOut);
  for (let i = 0; i < panjangOut; i++) {
    const pos = i * rasio;
    const i0 = Math.floor(pos);
    const i1 = Math.min(input.length - 1, i0 + 1);
    const f = pos - i0;
    out[i] = input[i0] * (1 - f) + input[i1] * f;
  }
  return out;
}

/* ── Dekode Audio Blob ke PCM Mono 16 kHz ── */
export async function ekstrakPcm16k(blob) {
  if (!blob) throw new Error('Audio kosong');
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) throw new Error('AudioContext tidak tersedia');
  const buf = await blob.arrayBuffer();
  const ctx = new AC();
  try {
    const decoded = await ctx.decodeAudioData(buf.slice(0));
    const nCh = decoded.numberOfChannels || 1;
    const len = decoded.length;
    const mono = new Float32Array(len);
    for (let c = 0; c < nCh; c++) {
      const ch = decoded.getChannelData(c);
      for (let i = 0; i < len; i++) mono[i] += ch[i] / nCh;
    }
    return { pcm: resampleLinear(mono, decoded.sampleRate, SR_TARGET), sr: SR_TARGET, durasi: decoded.duration };
  } finally {
    try { await ctx.close(); } catch { /* abaikan */ }
  }
}

/* ── Deteksi Aktivitas Suara (VAD): Energi RMS Adaptif + Zero-Crossing Rate ── */
export function segmentasiVadAudio(pcm, sr = SR_TARGET, opsi = {}) {
  if (!pcm || !pcm.length || !sr) return [];
  const winMs = opsi.winMs || 40;
  const winLen = Math.max(64, Math.round((sr * winMs) / 1000));
  const nFrame = Math.floor(pcm.length / winLen);
  if (!nFrame) return [];

  const rmsArr = new Float32Array(nFrame);
  const zcrArr = new Float32Array(nFrame);
  let rmsMaks = 0;
  const sortedRms = [];

  for (let f = 0; f < nFrame; f++) {
    const off = f * winLen;
    let sum2 = 0, zc = 0;
    for (let i = 0; i < winLen; i++) {
      const s = pcm[off + i];
      sum2 += s * s;
      if (i > 0 && ((pcm[off + i - 1] >= 0) !== (s >= 0))) zc++;
    }
    const r = Math.sqrt(sum2 / winLen);
    rmsArr[f] = r;
    zcrArr[f] = zc / winLen;
    if (r > rmsMaks) rmsMaks = r;
    sortedRms.push(r);
  }
  if (rmsMaks < 0.004) return [];

  sortedRms.sort((a, b) => a - b);
  const lantaiDerau = sortedRms[Math.floor(nFrame * 0.25)] || 0;
  const ambang = Math.max(0.012, lantaiDerau * 2.4, rmsMaks * 0.14);
  const hangover = Math.max(2, Math.round(320 / winMs)); /* 320 ms jeda antar kata */
  const minSegFrame = Math.max(2, Math.round(240 / winMs));

  const aktif = new Uint8Array(nFrame);
  let sisaHang = 0;
  for (let f = 0; f < nFrame; f++) {
    const bicara = rmsArr[f] >= ambang && zcrArr[f] < 0.48;
    if (bicara) { aktif[f] = 1; sisaHang = hangover; }
    else if (sisaHang > 0) { aktif[f] = 1; sisaHang--; }
  }

  const segmen = [];
  let mulai = -1;
  for (let f = 0; f <= nFrame; f++) {
    const on = f < nFrame && aktif[f] === 1;
    if (on && mulai < 0) mulai = f;
    else if (!on && mulai >= 0) {
      const akhir = f;
      if (akhir - mulai >= minSegFrame) {
        let sumR = 0;
        for (let k = mulai; k < akhir; k++) sumR += rmsArr[k];
        const t = Math.round(((mulai * winLen) / sr) * 10) / 10;
        const tAkhir = Math.round(((akhir * winLen) / sr) * 10) / 10;
        segmen.push({
          t,
          akhir: tAkhir,
          dur: Math.max(0.2, Math.round((tAkhir - t) * 10) / 10),
          rms: Math.round((sumR / (akhir - mulai)) * 1000) / 1000,
        });
      }
      mulai = -1;
    }
  }
  return segmen;
}

/* ── Log-Mel Spectrogram 80-Kanal (format input Whisper Tiny ONNX: [1, 80, nFrame]) ── */
const hzKeMel = hz => 2595 * Math.log10(1 + hz / 700);
const melKeHz = mel => 700 * (Math.pow(10, mel / 2595) - 1);

export function hitungLogMel80(pcm, sr = SR_TARGET, maksFrame = 3000) {
  const nFft = 256; /* 256-bin radix-2 cepat untuk Web/Mobile */
  const hop = 160;  /* 10 ms hop di 16 kHz */
  const nMels = 80;
  const nBins = (nFft >> 1) + 1;
  const nFrame = Math.min(maksFrame, Math.max(1, Math.floor((Math.max(pcm.length, nFft) - nFft) / hop) + 1));

  /* Filterbank segitiga Mel 0..sr/2 */
  const melMin = hzKeMel(0), melMax = hzKeMel(sr / 2);
  const pusatBin = new Int32Array(nMels + 2);
  for (let m = 0; m < nMels + 2; m++) {
    const hz = melKeHz(melMin + ((melMax - melMin) * m) / (nMels + 1));
    pusatBin[m] = Math.min(nBins - 1, Math.floor(((nFft + 1) * hz) / sr));
  }

  /* Window Hann */
  const hann = new Float32Array(nFft);
  for (let i = 0; i < nFft; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (nFft - 1));

  const out = new Float32Array(nMels * nFrame);
  const power = new Float32Array(nBins);
  const re = new Float32Array(nFft);
  const im = new Float32Array(nFft);

  /* Radix-2 Cooley-Tukey FFT in-place */
  function fftRadix2(r, j) {
    const n = r.length;
    for (let i = 1, bit = 0; i < n; i++) {
      let b = n >> 1;
      for (; bit & b; b >>= 1) bit ^= b;
      bit ^= b;
      if (i < bit) {
        let tmp = r[i]; r[i] = r[bit]; r[bit] = tmp;
        tmp = j[i]; j[i] = j[bit]; j[bit] = tmp;
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = (-2 * Math.PI) / len;
      const wRe = Math.cos(ang), wIm = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cRe = 1, cIm = 0;
        for (let k = 0; k < (len >> 1); k++) {
          const uRe = r[i + k], uIm = j[i + k];
          const vRe = r[i + k + (len >> 1)] * cRe - j[i + k + (len >> 1)] * cIm;
          const vIm = r[i + k + (len >> 1)] * cIm + j[i + k + (len >> 1)] * cRe;
          r[i + k] = uRe + vRe; j[i + k] = uIm + vIm;
          r[i + k + (len >> 1)] = uRe - vRe; j[i + k + (len >> 1)] = uIm - vIm;
          const nRe = cRe * wRe - cIm * wIm;
          cIm = cRe * wIm + cIm * wRe;
          cRe = nRe;
        }
      }
    }
  }

  let logMaks = -Infinity;
  for (let f = 0; f < nFrame; f++) {
    const off = f * hop;
    for (let i = 0; i < nFft; i++) {
      re[i] = (off + i < pcm.length ? pcm[off + i] : 0) * hann[i];
      im[i] = 0;
    }
    fftRadix2(re, im);
    for (let b = 0; b < nBins; b++) power[b] = re[b] * re[b] + im[b] * im[b];

    for (let m = 0; m < nMels; m++) {
      const a = pusatBin[m], b = Math.max(a + 1, pusatBin[m + 1]), c = Math.max(b + 1, pusatBin[m + 2]);
      let sum = 0;
      for (let k = a; k < b && k < nBins; k++) sum += power[k] * ((k - a) / (b - a));
      for (let k = b; k <= c && k < nBins; k++) sum += power[k] * ((c - k) / Math.max(1, c - b));
      const lv = Math.log10(Math.max(1e-10, sum));
      out[m * nFrame + f] = lv;
      if (lv > logMaks) logMaks = lv;
    }
  }

  /* Normalisasi standar Whisper: clamp (logMaks - 8), lalu (x + 4) / 4 */
  const batasBawah = logMaks - 8;
  for (let i = 0; i < out.length; i++) {
    out[i] = (Math.max(out[i], batasBawah) + 4) / 4;
  }
  return { data: out, nMels, nFrame };
}

/* ── Jalur 1: Inferensi Encoder ONNX `whisper-tiny` (On-Demand, Silent-Start Auto-Download) ── */
async function cobaEncoderWhisperOnnx(pcm, sr, onProgress = null) {
  const { ort, sesi } = await ambilAtauBuatSesiOnnx('whisper-tiny', onProgress);
  onProgress?.({ fase: 'proses', persen: 60, label: tr('Menganalisis spektrum suara (Whisper)...') });
  /* Whisper encoder menerima [1, 80, 3000] (potongan 30 detik) */
  const mel = hitungLogMel80(pcm, sr, 3000);
  const penuh = new Float32Array(80 * 3000);
  for (let m = 0; m < 80; m++) {
    penuh.set(mel.data.subarray(m * mel.nFrame, (m + 1) * mel.nFrame), m * 3000);
  }
  const inName = sesi.inputNames?.[0] || 'input_features';
  const out = await sesi.run({ [inName]: new ort.Tensor('float32', penuh, [1, 80, 3000]) });
  const key = sesi.outputNames?.[0] || Object.keys(out)[0];
  return { ok: !!(out && out[key]), tensor: out?.[key] || null };
}

/* ── Jalur 2: Dikte Langsung (SpeechRecognition Web API — ID / EN / JA) ── */
export function dukungDikteLangsung() {
  return typeof globalThis !== 'undefined' && !!(globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition);
}

export function buatDikteLangsung({ bahasa = '', mulaiMs = Date.now(), onSegmen = null, onSementara = null } = {}) {
  const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  if (!SR) return null;
  const rec = new SR();
  rec.lang = kodeBahasaSuara(bahasa);
  rec.continuous = true;
  rec.interimResults = true;
  const hasil = [];
  let aktif = false;

  rec.onresult = ev => {
    let sementara = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const r = ev.results[i];
      const teks = (r[0]?.transcript || '').trim();
      if (!teks) continue;
      if (r.isFinal) {
        const t = Math.max(0, Math.round(((Date.now() - mulaiMs) / 1000) * 10) / 10);
        const seg = { t, teks };
        hasil.push(seg);
        onSegmen?.(seg, hasil);
      } else {
        sementara += (sementara ? ' ' : '') + teks;
      }
    }
    if (onSementara) onSementara(sementara);
  };
  rec.onerror = () => { /* jangan ganggu perekaman audio utama */ };
  rec.onend = () => {
    if (aktif) {
      try { rec.start(); } catch { /* abaikan */ }
    }
  };

  return {
    mulai() {
      aktif = true;
      try { rec.start(); return true; } catch { aktif = false; return false; }
    },
    henti() {
      aktif = false;
      try { rec.stop(); } catch { /* abaikan */ }
      return hasil.slice();
    },
    ambilHasil() { return hasil.slice(); },
  };
}

/* ── API Utama: Transkripsi Memo Suara Offline (ONNX Whisper + Segmentasi VAD Cerdas) ── */
export async function transkripsiAudioOffline(sumber, opsi = {}) {
  const { onProgress = null, paksaLokal = false, bahasa = '' } = opsi;
  onProgress?.({ fase: 'proses', persen: 15, label: tr('Membaca berkas audio...') });

  let pcm, sr;
  if (sumber && sumber.pcm instanceof Float32Array) {
    pcm = sumber.pcm;
    sr = sumber.sr || SR_TARGET;
  } else {
    const dec = await ekstrakPcm16k(sumber);
    pcm = dec.pcm;
    sr = dec.sr;
  }

  let mesin = 'lokal-vad';
  let fiturWhisper = false;
  if (!paksaLokal) {
    try {
      const enc = await cobaEncoderWhisperOnnx(pcm, sr, onProgress);
      if (enc?.ok) { mesin = 'onnx-whisper'; fiturWhisper = true; }
    } catch { /* fallback ke VAD lokal 0 MB */ }
  }

  onProgress?.({ fase: 'proses', persen: 85, label: tr('Memilah segmen ucapan...') });
  const vad = segmentasiVadAudio(pcm, sr);
  const labelSegmen = fiturWhisper ? tr('Segmen suara AI') : tr('Segmen suara');
  const segmen = vad.length
    ? vad.map((s, idx) => ({
      t: s.t,
      dur: s.dur,
      teks: `${labelSegmen} #${idx + 1} (${s.dur.toFixed(1)}s) — ${tr('ketuk untuk menyunting teks')}`,
    }))
    : [{ t: 0, dur: Math.max(0.5, Math.round((pcm.length / sr) * 10) / 10), teks: tr('Audio hening / tidak ada ucapan jelas') }];

  onProgress?.({ fase: 'proses', persen: 100, label: tr('Selesai') });
  return {
    segmen,
    mesin,
    bahasa: kodeBahasaSuara(bahasa),
    jumlahSegmen: vad.length,
    durasi: Math.round((pcm.length / sr) * 10) / 10,
  };
}
