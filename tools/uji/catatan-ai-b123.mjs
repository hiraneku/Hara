/* Uji regresi otomatis AI Lokal On-Demand Bagian B — Catatan (B1, B2, B3):
   1. Katalog Pusat Model AI Lintas Modul (15 model: 11 Foto + 3 Catatan + 1 Musik)
   2. B1 Transkripsi Suara Offline: resampleLinear, VAD 2-segmen, Log-Mel 80-kanal, & UI tombol Transkrip AI
   3. B2 Pencarian Makna & Catatan Terkait: Semantic Search lintas kata & lintas bahasa (ID/EN/JA) + zero false positive
   4. B3 OCR Dokumen Pro: Auto-Deskew (+6° vs 0°), Anti-Bayangan Integral Image, & Pasca-Rapikan teks struk */

import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;

const { KATALOG_AI_MODEL } = await import('../../docs/foto/ai-manajer.js');
const {
  resampleLinear, segmentasiVadAudio, hitungLogMel80, transkripsiAudioOffline,
} = await import('../../docs/notes/ai-suara.js');
const {
  vektorSemantikLokal, similaritasKosinus, cariSemantikCatatan, rekomendasiCatatanTerkait,
} = await import('../../docs/notes/ai-semantik.js');
const { peringkat } = await import('../../docs/notes/cari-inti.js');
const { blockToHtml } = await import('../../docs/notes/note-model.js');
const {
  deteksiKemiringanTeks, normalisasiDokumenPro, rapikanHasilOcrPro,
} = await import('../../docs/notes/ocr/praolah-pro.js');
const { EN } = await import('../../docs/core/bahasa-en.js');
const { JA } = await import('../../docs/core/bahasa-ja.js');

let lulus = 0;
async function uji(nama, fn) { await fn(); lulus++; console.log(`  ✓ ${nama}`); }

console.log('Uji AI Lokal On-Demand Bagian B — Catatan (B1 Suara, B2 Semantik, B3 OCR Pro):');

await uji('1. Katalog Pusat Model AI memuat 15 model (11 Foto + 3 Catatan + 1 Musik), semua siap: true', () => {
  assert.equal(KATALOG_AI_MODEL.length, 15);
  assert.equal(KATALOG_AI_MODEL.filter(m => !m.modul || m.modul === 'foto').length, 11);
  assert.equal(KATALOG_AI_MODEL.filter(m => m.modul === 'catatan').length, 3);
  assert.equal(KATALOG_AI_MODEL.filter(m => m.modul === 'musik').length, 1);
  assert.equal(KATALOG_AI_MODEL.filter(m => !m.siap).length, 0);
});

await uji('2. B1 Transkripsi Suara Offline: resample, VAD 2 segmen, Log-Mel 80, & tombol Transkrip AI', async () => {
  /* Resample 48 kHz -> 16 kHz */
  const s48 = new Float32Array(4800).fill(0.5);
  const s16 = resampleLinear(s48, 48000, 16000);
  assert.equal(s16.length, 1600);

  /* Sinyal sintetis 4.5 detik @ 16 kHz: 2 ucapan (0.5–1.5s & 2.6–3.8s) dipisah jeda hening */
  const sr = 16000;
  const pcm = new Float32Array(Math.round(sr * 4.5));
  for (let i = Math.round(sr * 0.5); i < Math.round(sr * 1.5); i++) {
    pcm[i] = 0.45 * Math.sin(2 * Math.PI * 220 * (i / sr)) + 0.15 * Math.sin(2 * Math.PI * 440 * (i / sr));
  }
  for (let i = Math.round(sr * 2.6); i < Math.round(sr * 3.8); i++) {
    pcm[i] = 0.40 * Math.sin(2 * Math.PI * 300 * (i / sr));
  }
  const segVad = segmentasiVadAudio(pcm, sr);
  assert.equal(segVad.length, 2, `VAD harus menemukan 2 segmen ucapan, dapat ${segVad.length}`);
  assert.ok(Math.abs(segVad[0].t - 0.5) < 0.25, `Segmen 1 mulai ~0.5s (dapat ${segVad[0].t})`);
  assert.ok(Math.abs(segVad[1].t - 2.6) < 0.25, `Segmen 2 mulai ~2.6s (dapat ${segVad[1].t})`);

  /* Log-Mel 80-kanal valid tanpa NaN */
  const mel = hitungLogMel80(pcm.subarray(0, 16000), sr, 200);
  assert.equal(mel.nMels, 80);
  assert.ok(mel.nFrame >= 90);
  assert.ok(Number.isFinite(mel.data[0]) && Number.isFinite(mel.data[mel.data.length - 1]));

  /* Pipeline transkripsiAudioOffline lokal */
  const res = await transkripsiAudioOffline({ pcm, sr }, { paksaLokal: true });
  assert.equal(res.segmen.length, 2);
  assert.equal(res.mesin, 'lokal-vad');

  /* UI blok audio memuat tombol Transkrip AI */
  const html = blockToHtml({
    id: 'b1', type: 'audio', content: '',
    meta: { blobId: 'aud_1', duration: 12, title: 'Rapat', marks: [], transcript: [] },
  });
  assert.ok(html.includes('data-aud-trans-ai'), 'Blok memo suara wajib menampilkan tombol Transkrip AI');
});

await uji('3. B2 Pencarian Makna (ID/EN/JA), Tahap-3 cari-inti.js, & Rekomendasi Catatan Terkait', () => {
  const indeks = [
    { id: 'n-uang', judul: 'Anggaran Belanja & Tips Menabung', tag: ['pribadi'], teks: 'Atur gaji bulanan, catat tagihan listrik, kurangi biaya jajan agar dompet aman.', updatedAt: 100 },
    { id: 'n-bali', judul: 'Rencana Jalan-Jalan ke Bali', tag: ['wisata'], teks: 'Pesan tiket pesawat, pilih hotel dekat pantai, siapkan koper dan itinerary.', updatedAt: 90 },
    { id: 'n-kode', judul: 'Catatan Deploy Server Linux', tag: ['dev'], teks: 'Perbaiki bug API database dan jalankan git test sebelum rilis aplikasi.', updatedAt: 80 },
  ];

  /* Kueri makna: tidak ada kata persis "hemat" atau "pengeluaran" di n-uang! */
  const rMakna = peringkat(indeks, { kata: ['cara', 'hemat', 'pengeluaran'], tag: [], judul: [], kecuali: { kata: [], tag: [], judul: [] } });
  assert.equal(rMakna.semantik, true, 'Harus mengaktifkan Tahap 3 Semantik');
  assert.equal(rMakna.ids[0], 'n-uang', `Catatan teratas harus n-uang, dapat ${rMakna.ids[0]}`);

  /* Kueri lintas bahasa (Jepang -> menemukan catatan keuangan Indonesia!) */
  const rJa = cariSemantikCatatan('節約 貯金 予算', indeks);
  assert.ok(rJa.length > 0 && rJa[0].id === 'n-uang', 'Pencarian makna Jepang harus menemukan catatan keuangan');

  /* Kueri nonsense tidak boleh false positive */
  const rKosong = peringkat(indeks, { kata: ['xyzzyqwerty999'], tag: [], judul: [], kecuali: { kata: [], tag: [], judul: [] } });
  assert.equal(rKosong.ids.length, 0, 'Kata acak tidak boleh memicu false positive');

  /* Rekomendasi Catatan Terkait */
  const aktif = { id: 'n-baru', judul: 'Ide Liburan Pantai Akhir Tahun', tag: [], teks: 'Ingin wisata santai di pulau tropis bersama teman.' };
  const rek = rekomendasiCatatanTerkait(aktif, indeks);
  assert.ok(rek.length >= 1 && rek[0].id === 'n-bali', `Catatan terkait teratas harus n-bali, dapat ${rek[0]?.id}`);
  assert.ok(!rek.some(x => x.id === 'n-kode'), 'Catatan kode server tidak relevan untuk liburan');

  /* Similaritas kosinus refleksif = 1 */
  const v = vektorSemantikLokal('Rencana menabung gaji bulanan');
  assert.ok(similaritasKosinus(v.vec, v.vec) > 0.99);
});

await uji('4. B3 OCR Dokumen Pro: Auto-Deskew, Anti-Bayangan Integral Image, & Rapikan Teks', () => {
  /* 4a. Uji Anti-Bayangan: kiri terang (230), kanan gelap bayangan (95), teks gelap (-65) di kedua sisi */
  const w = 80, h = 40;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const latar = x < 40 ? 230 : 95;
      const adalahTeks = (y >= 16 && y <= 20) && ((x >= 10 && x <= 14) || (x >= 56 && x <= 60));
      const g = adalahTeks ? Math.max(10, latar - 68) : latar;
      const i = (y * w + x) * 4;
      rgba[i] = rgba[i + 1] = rgba[i + 2] = g; rgba[i + 3] = 255;
    }
  }
  const { rgba: bersih } = normalisasiDokumenPro(rgba, w, h);
  const latarKanan = bersih[(5 * w + 65) * 4];
  const teksKanan = bersih[(18 * w + 58) * 4];
  assert.ok(latarKanan >= 245, `Bayangan sisi kanan harus diputihkan (>=245), dapat ${latarKanan}`);
  assert.ok(teksKanan <= 55, `Huruf di area berbayangan harus tetap hitam pekat (<=55), dapat ${teksKanan}`);

  /* 4b. Uji Auto-Deskew pada 6 baris teks miring +6° vs datar 0° */
  const dw = 140, dh = 140;
  const buatHalaman = sudutDeg => {
    const g = new Uint8Array(dw * dh).fill(245);
    const rad = (sudutDeg * Math.PI) / 180;
    const ca = Math.cos(rad), sa = Math.sin(rad);
    const cx = dw / 2, cy = dh / 2;
    for (const barisY of [28, 46, 64, 82, 100, 118]) {
      for (let x = 18; x < 122; x++) {
        for (let dy = -1; dy <= 1; dy++) {
          const rx = Math.round((x - cx) * ca - (barisY + dy - cy) * sa + cx);
          const ry = Math.round((x - cx) * sa + (barisY + dy - cy) * ca + cy);
          if (rx >= 0 && rx < dw && ry >= 0 && ry < dh) g[ry * dw + rx] = 20;
        }
      }
    }
    return g;
  };
  assert.equal(deteksiKemiringanTeks(buatHalaman(0), dw, dh), 0, 'Dokumen lurus harus menghasilkan koreksi 0°');
  const koreksi = deteksiKemiringanTeks(buatHalaman(6), dw, dh);
  assert.ok(koreksi <= -4.5 && koreksi >= -7.5, `Dokumen miring +6° harus dideteksi koreksi ~-6°, dapat ${koreksi}°`);

  /* 4c. Pasca-rapikan OCR struk & kata terpotong */
  const rapi = rapikanHasilOcrPro('| Total per-\nhitungan   belanja: Rp 12. 500 |\n\n\n\nTerima  kasih ~');
  assert.equal(rapi, 'Total perhitungan belanja: Rp 12.500\n\nTerima kasih');

  /* 4d. Keseimbangan Kamus EN & JA */
  assert.equal(Object.keys(EN).length, Object.keys(JA).length, 'Kamus EN & JA harus seimbang persis');
});

console.log(`Semua ${lulus} pengujian AI Lokal Bagian B — Catatan lulus!`);
