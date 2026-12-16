/* Dekode & proses audio non-destruktif (dipakai Voice Recorder dan Audio Editor). */

import {
  buatPeaks,
  fadeChannels,
  normalisasiChannels,
  potongChannels,
  reduksiBisingChannels,
  terapkanGain,
  wavBlob,
} from './audio.js?v=20261216024527';

export function audioContextTersedia() {
  return typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);
}

export async function dekodeBlobAudio(blob) {
  if (!audioContextTersedia()) throw new Error('Web Audio API tidak tersedia di perangkat ini.');
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  try {
    const data = await blob.arrayBuffer();
    const buffer = await ctx.decodeAudioData(data.slice(0));
    const channels = [];
    for (let c = 0; c < buffer.numberOfChannels; c++) channels.push(new Float32Array(buffer.getChannelData(c)));
    return {
      channels,
      sampleRate: buffer.sampleRate,
      durasi: buffer.duration,
      numberOfChannels: buffer.numberOfChannels,
    };
  } finally {
    try { await ctx.close(); } catch { /* abaikan */ }
  }
}

/* Decode -> trim -> filter/gain/fade -> WAV PCM 16-bit. Seluruh proses lokal. */
export async function prosesAudioKeWav(blob, opsi = {}) {
  const decoded = await dekodeBlobAudio(blob);
  return prosesDecodedKeWav(decoded, opsi);
}

export function prosesDecodedKeWav(decoded, opsi = {}) {
  const sr = Math.max(8000, Number(decoded.sampleRate) || 48000);
  const durasi = Math.max(0.05, Number(decoded.durasi) || (decoded.channels?.[0]?.length || 0) / sr);
  let mulai = Math.max(0, Number(opsi.mulai) || 0);
  let akhir = Number(opsi.akhir);
  if (!Number.isFinite(akhir) || akhir <= 0) akhir = durasi;
  akhir = Math.min(durasi, Math.max(mulai + 0.02, akhir));

  let ch = potongChannels(decoded.channels || [], sr, mulai, akhir);
  if (opsi.noiseReduction) ch = reduksiBisingChannels(ch, sr, opsi.noiseOptions || {});
  if (Number(opsi.gain) > 0 && Number(opsi.gain) !== 1) ch = terapkanGain(ch, Number(opsi.gain));
  if (opsi.normalize) ch = normalisasiChannels(ch, Number(opsi.target) || 0.96);
  if (Number(opsi.fadeIn) > 0 || Number(opsi.fadeOut) > 0) {
    ch = fadeChannels(ch, sr, Number(opsi.fadeIn) || 0, Number(opsi.fadeOut) || 0);
  }
  const hasil = wavBlob(ch, sr);
  return {
    blob: hasil,
    channels: ch,
    sampleRate: sr,
    durasi: ch[0] ? ch[0].length / sr : 0,
    peaks: buatPeaks(ch, 360),
    mulai,
    akhir,
  };
}