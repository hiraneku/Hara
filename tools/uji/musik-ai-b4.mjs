/* Uji regresi otomatis AI Lokal On-Demand Bagian B — Musik (B4):
   1. Deteksi BPM presisi pada sinyal kick sintetis 120 BPM & 96 BPM
   2. Deteksi Nada Dasar (Key) + Camelot: Akor C Major (8B) & A Minor (8A)
   3. Pemisah Vokal Karaoke (redam vokal 800Hz, jaga Sub-Bass 70Hz & Stereo 1500Hz) & Acapella (isolasi vokal)
   4. Encoder WAV Stereo 16-bit valid + UI menu Efek & Visual -> AI Studio Musik + Kamus EN/JA */

import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;

const {
  deteksiBpmDariPcm, deteksiNadaDasarDariPcm, pisahkanVokalPcm,
  analisisMusikBlob, pisahkanVokalAi, encodeWavStereo16,
} = await import('../../docs/musik/ai-musik.js');
const { efekView } = await import('../../docs/musik/efek-layar.js');
const { aiMusikView } = await import('../../docs/musik/ai-layar.js');
const { EN } = await import('../../docs/core/bahasa-en.js');
const { JA } = await import('../../docs/core/bahasa-ja.js');

let lulus = 0;
async function uji(nama, fn) { await fn(); lulus++; console.log(`  ✓ ${nama}`); }

console.log('Uji AI Lokal On-Demand Bagian B — Musik (B4 BPM, Nada Dasar, & Pemisah Vokal):');

/* Pembangkit sinyal kick drum periodik akurat pada BPM tertentu */
function buatKickBpm(bpm, durDetik = 8, sr = 22050) {
  const n = Math.round(sr * durDetik);
  const pcm = new Float32Array(n);
  const interval = (60 / bpm) * sr;
  const durKick = Math.round(0.08 * sr);
  for (let beat = 0; beat * interval < n; beat++) {
    const start = Math.round(beat * interval);
    for (let k = 0; k < durKick && start + k < n; k++) {
      const t = k / sr;
      const env = Math.exp(-t * 32);
      const freq = 140 * Math.exp(-t * 18) + 45;
      pcm[start + k] += 0.85 * env * Math.sin(2 * Math.PI * freq * t);
    }
  }
  return { pcm, sr };
}

/* Pembangkit akor harmonik kaya (fundamental + harmonik ke-2) */
function buatAkor(daftarHz, durDetik = 2, sr = 22050) {
  const n = Math.round(sr * durDetik);
  const pcm = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let s = 0;
    for (const f of daftarHz) {
      s += 0.55 * Math.sin(2 * Math.PI * f * t) + 0.2 * Math.sin(2 * Math.PI * (f * 2) * t);
    }
    pcm[i] = s / daftarHz.length;
  }
  return { pcm, sr };
}

/* Pengukur energi frekuensi Goertzel tunggal untuk verifikasi pemisahan vokal */
function energiFrekuensi(sig, freq, sr) {
  const n = sig.length;
  const c = 2 * Math.cos((2 * Math.PI * freq) / sr);
  let s0 = 0, s1 = 0, s2 = 0;
  for (let i = 0; i < n; i++) { s0 = sig[i] + c * s1 - s2; s2 = s1; s1 = s0; }
  return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2)) / n;
}

await uji('1. B4 Deteksi BPM: akurat pada 120 BPM & 96 BPM', () => {
  const k120 = buatKickBpm(120, 8, 22050);
  const r120 = deteksiBpmDariPcm(k120.pcm, k120.sr);
  assert.ok(Math.abs(r120.bpm - 120) <= 2, `120 BPM harus terdeteksi ~120, dapat ${r120.bpm}`);

  const k96 = buatKickBpm(96, 8, 22050);
  const r96 = deteksiBpmDariPcm(k96.pcm, k96.sr);
  assert.ok(Math.abs(r96.bpm - 96) <= 2, `96 BPM harus terdeteksi ~96, dapat ${r96.bpm}`);
});

await uji('2. B4 Deteksi Nada Dasar (Key) + Camelot: C Major (8B) & A Minor (8A)', () => {
  /* C Major triad + tangga nada penegas (C, E, G, F, D) */
  const cMaj = buatAkor([130.81, 261.63, 329.63, 392.00, 523.25], 2, 22050);
  const rC = deteksiNadaDasarDariPcm(cMaj.pcm, cMaj.sr);
  assert.equal(rC.nada, 'C Major', `Akor C Major harus terdeteksi 'C Major', dapat '${rC.nada}'`);
  assert.equal(rC.camelot, '8B');

  /* A Minor triad + D & G (A, C, E, A4) */
  const aMin = buatAkor([110.00, 220.00, 261.63, 329.63, 440.00, 587.33], 2, 22050);
  const rAm = deteksiNadaDasarDariPcm(aMin.pcm, aMin.sr);
  assert.equal(rAm.nada, 'A Minor', `Akor A Minor harus terdeteksi 'A Minor', dapat '${rAm.nada}'`);
  assert.equal(rAm.camelot, '8A');
});

await uji('3. B4 Pemisah Vokal Karaoke & Acapella (dengan preservasi Sub-Bass < 140 Hz)', () => {
  const sr = 22050;
  const n = sr * 1;
  const kiri = new Float32Array(n);
  const kanan = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const subBass = 0.30 * Math.sin(2 * Math.PI * 65 * t);   /* Center Sub-Bass */
    const vokal   = 0.35 * Math.sin(2 * Math.PI * 800 * t);  /* Center Vokal */
    const gitar   = 0.25 * Math.sin(2 * Math.PI * 1600 * t); /* Side Stereo Gitar */
    kiri[i]  = subBass + vokal + gitar;
    kanan[i] = subBass + vokal - gitar;
  }

  const eSubAsli = energiFrekuensi(kiri, 65, sr);
  const eVokAsli = energiFrekuensi(kiri, 800, sr);
  const eGitAsli = energiFrekuensi(kiri, 1600, sr);

  /* Mode Karaoke: vokal 800Hz turun drastis, Sub-Bass 65Hz & Gitar Stereo 1600Hz terjaga! */
  const kar = pisahkanVokalPcm(kiri, kanan, sr, 'karaoke', 95);
  const eSubKar = energiFrekuensi(kar.kiri, 65, sr);
  const eVokKar = energiFrekuensi(kar.kiri, 800, sr);
  const eGitKar = energiFrekuensi(kar.kiri, 1600, sr);
  assert.ok(eVokKar < eVokAsli * 0.25, `Karaoke wajib meredam vokal >75% (${eVokAsli.toFixed(3)} -> ${eVokKar.toFixed(3)})`);
  assert.ok(eSubKar > eSubAsli * 0.70, `Karaoke wajib mempertahankan Sub-Bass (${eSubAsli.toFixed(3)} -> ${eSubKar.toFixed(3)})`);
  assert.ok(eGitKar > eGitAsli * 0.90, `Karaoke wajib mempertahankan Gitar Stereo (${eGitAsli.toFixed(3)} -> ${eGitKar.toFixed(3)})`);

  /* Mode Vokal (Acapella): vokal dominan & gitar samping + sub-bass diredam */
  const acap = pisahkanVokalPcm(kiri, kanan, sr, 'vokal', 95);
  const eVokAcap = energiFrekuensi(acap.kiri, 800, sr);
  const eGitAcap = energiFrekuensi(acap.kiri, 1600, sr);
  assert.ok(eVokAcap > eGitAcap * 2.5, `Acapella wajib menjaga vokal jauh di atas gitar samping (vok=${eVokAcap.toFixed(3)}, git=${eGitAcap.toFixed(3)})`);
});

await uji('4. B4 WAV 16-bit Encoder, Pipeline Lengkap, UI AI Studio Musik, & Kamus EN/JA', async () => {
  const sr = 22050;
  const k = buatKickBpm(120, 4, sr);
  const an = await analisisMusikBlob({ kiri: k.pcm, kanan: k.pcm, mono: k.pcm, sr, durasi: 4 });
  assert.ok(an.bpm >= 115 && an.bpm <= 125);

  const res = await pisahkanVokalAi({ kiri: k.pcm.subarray(0, 1000), kanan: k.pcm.subarray(0, 1000), sr }, { mode: 'karaoke', paksaLokal: true });
  assert.equal(res.wav.type, 'audio/wav');
  assert.equal(res.wav.size, 44 + 1000 * 4);

  const ab = await res.wav.arrayBuffer();
  const hdr = new TextDecoder().decode(new Uint8Array(ab, 0, 12));
  assert.equal(hdr, 'RIFF' + new TextDecoder().decode(new Uint8Array(ab, 4, 4)) + 'WAVE');

  /* UI menu Efek & Visual memuat AI Studio Musik */
  const htmlEfek = efekView();
  assert.ok(htmlEfek.includes('data-efek="ai"'), 'Menu Efek & Visual wajib memuat kartu AI Studio Musik');
  const htmlAi = aiMusikView();
  assert.ok(htmlAi.includes('data-mus-ai-root'), 'Layar AI Studio Musik harus merender dengan bersih');

  /* Kamus EN/JA seimbang */
  assert.equal(Object.keys(EN).length, Object.keys(JA).length);
  assert.ok(EN['AI Studio Musik'] && JA['AI Studio Musik']);
  assert.ok(EN['Pemisah Vokal & Instrumen (AI)'] && JA['Pemisah Vokal & Instrumen (AI)']);
});

console.log(`Semua ${lulus} pengujian AI Lokal Bagian B — Musik lulus!`);
