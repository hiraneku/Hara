/* Uji Tahap 21.3 — Rujukan percakapan & konteks kerja sesi:
   1. Deteksi anaphora konservatif: pesan elips ("yang tadi itu apa?",
      "buka yang itu", "ringkas yang tadi") dirujukkan ke entitas terakhir
      sesi aktif; pesan bertopik eksplisit tidak pernah diubah.
   2. Entitas tercatat dari hasil aksi nyata (buat/ringkas catatan, ingat
      fakta, hit RAG) — hanya di RAM, terikat sesi+kompartemen.
   3. Substitusi argumen tool: "ringkas yang tadi" menjalankan tool dengan
      judul terakhir. Tanpa konteks kerja: jawaban jujur, bukan pencarian
      harfiah di vault.
   4. cariProfilRelevan menaikkan fakta memori kerja sesi; konteks.js
      memperkaya kueri elips dengan label terakhir (dipicu.rujukanTerakhir). */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { indexedDB as fakeIDB } from 'fake-indexeddb';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.indexedDB = fakeIDB;
dom.window.indexedDB = fakeIDB;
for (const k of ['Event', 'CustomEvent', 'Node', 'Element', 'HTMLElement', 'MouseEvent', 'KeyboardEvent', 'InputEvent', 'FormData', 'Image', 'NodeFilter']) {
  if (dom.window[k]) globalThis[k] = dom.window[k];
}

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
const q = V ? `?v=${V}` : '';

const { buatSesiBaru, pilihSesi, resetCacheAsisten } = await import(`../../docs/asisten/simpan.js${q}`);
const { tambahFaktaUser, resetCacheMemori } = await import(`../../docs/asisten/memori.js${q}`);
const { cariProfilRelevan } = await import(`../../docs/asisten/memori.js${q}`);
const {
  catatRujukan, daftarRujukan, rujukanTerakhir, deteksiRujukanPercakapan,
  argumenBerupaRujukan, maksudRujukan, kosongkanKonteksKerja,
} = await import(`../../docs/asisten/konteks-kerja.js${q}`);
const { bersihkanKonfirmasiMemori, bersihkanKlarifikasiAgen } = await import(`../../docs/asisten/klarifikasi.js${q}`);
const { prosesPesanHybrid } = await import(`../../docs/asisten/router-otak.js${q}`);

console.log('=== UJI 21.3: RUJUKAN PERCAKAPAN & KONTEKS KERJA SESI ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

function siapkan() {
  localStorage.clear();
  resetCacheMemori();
  resetCacheAsisten();
  bersihkanKonfirmasiMemori();
  bersihkanKlarifikasiAgen();
  kosongkanKonteksKerja();
  const sesi = buatSesiBaru('Sesi uji 21.3');
  pilihSesi(sesi.id);
  return sesi;
}
const HONEST = 'belum punya topik terakhir';

/* R0 — Unit deteksi anaphora & maksud. */
await uji('0. Deteksi rujukan: elips=true, topik eksplisit=false, argumen placeholder dikenali', async () => {
  assert.equal(deteksiRujukanPercakapan('yang tadi itu apa?'), true);
  assert.equal(deteksiRujukanPercakapan('buka yang itu'), true);
  assert.equal(deteksiRujukanPercakapan('ringkas yang tadi'), true);
  assert.equal(deteksiRujukanPercakapan('sebutkan lagi dong'), true);
  assert.equal(deteksiRujukanPercakapan('cari catatan Belanja'), false);
  assert.equal(deteksiRujukanPercakapan('jelaskan tentang kopi tubruk'), false);
  assert.equal(deteksiRujukanPercakapan('apa kabar?'), false);
  assert.equal(deteksiRujukanPercakapan('ringkas catatan Proyek'), false);
  assert.equal(argumenBerupaRujukan('yang tadi'), true);
  assert.equal(argumenBerupaRujukan('yang tadi dong'), true);
  assert.equal(argumenBerupaRujukan('catatan itu'), true);
  assert.equal(argumenBerupaRujukan('Belanja'), false);
  assert.equal(argumenBerupaRujukan('catatan Proyek'), false);
  assert.equal(maksudRujukan('Buka yang itu'), 'buka');
  assert.equal(maksudRujukan('Yang tadi itu apa?'), 'tanya');
});

/* R1 — Alur penuh: buat catatan → tercatat → "ringkas yang tadi" tersubstitusi. */
await uji('1. Buat catatan tercatat; "Ringkas yang tadi" menjalankan ringkasan catatan itu', async () => {
  siapkan();
  const buat = await prosesPesanHybrid('Buat catatan Belanja: Susu; Kopi; Roti');
  assert.ok(buat.teks.includes('Belanja'), `pembuatan harus berhasil: ${buat.teks}`);
  assert.ok(rujukanTerakhir()?.label.includes('Belanja'), 'catatan baru menjadi rujukan terakhir');
  const ringkas = await prosesPesanHybrid('Ringkas yang tadi');
  assert.ok(ringkas.teks.includes('Belanja'), `ringkasan harus menyebut Belanja: ${ringkas.teks}`);
  assert.ok(ringkas.teks.includes('Susu') || ringkas.teks.includes('Kopi'), `isi ikut tampil: ${ringkas.teks}`);
});

/* R2 — Pertanyaan elips & perintah buka menunjuk entitas yang sama. */
await uji('2. "Yang tadi itu apa?" dan "buka yang itu" merujuk catatan terakhir', async () => {
  siapkan();
  await prosesPesanHybrid('Buat catatan Belanja: Susu; Kopi; Roti');
  const tanya = await prosesPesanHybrid('Yang tadi itu apa?');
  assert.ok(tanya.teks.includes('Belanja'), `harus menyebut Belanja: ${tanya.teks}`);
  const buka = await prosesPesanHybrid('buka yang itu');
  assert.ok(buka.teks.includes('Belanja'), `buka harus menyebut Belanja: ${buka.teks}`);
  assert.ok((buka.aksi || []).some(a => a.jenis === 'buka-catatan'), 'aksi buka-catatan hadir');
});

/* R3 — Topik eksplisit selalu menang atas konteks kerja. */
await uji('3. "Ringkas catatan Proyek" tetap Proyek walau Belanja terakhir dibahas', async () => {
  siapkan();
  await prosesPesanHybrid('Buat catatan Belanja: Susu; Kopi');
  await prosesPesanHybrid('Buat catatan Proyek: Laporan mingguan tim');
  const res = await prosesPesanHybrid('Ringkas catatan Proyek');
  assert.ok(res.teks.includes('Proyek'), `harus Proyek: ${res.teks}`);
  assert.ok(!res.teks.includes('Ringkasan "Belanja"'), 'tidak boleh tertukar ke Belanja');
});

/* R4 — Tanpa konteks kerja: jujur, bukan dump pencarian harfiah. */
await uji('4. Sesi kosong + anaphora → jawaban jujur "belum punya topik terakhir"', async () => {
  siapkan();
  const res = await prosesPesanHybrid('Buka yang tadi');
  assert.ok(res.teks.includes(HONEST), `harus jujur: ${res.teks}`);
  const tanya = await prosesPesanHybrid('Yang tadi itu apa?');
  assert.ok(tanya.teks.includes(HONEST), `harus jujur: ${tanya.teks}`);
});

/* R5 — Isolasi sesi: rujukan sesi A tak terlihat di B, muncul lagi di A. */
await uji('5. Rujukan terikat sesi aktif: sembunyi di sesi lain, kembali di sesi asal', async () => {
  const sesiA = siapkan();
  await prosesPesanHybrid('Buat catatan Belanja: Susu; Kopi');
  assert.ok(rujukanTerakhir()?.label.includes('Belanja'));

  const sesiB = buatSesiBaru('Sesi lain');
  pilihSesi(sesiB.id);
  assert.equal(rujukanTerakhir(), null, 'sesi B tidak melihat rujukan sesi A');
  assert.equal(daftarRujukan().length, 0);
  const resB = await prosesPesanHybrid('Yang tadi itu apa?');
  assert.ok(resB.teks.includes(HONEST), `sesi B jujur kosong: ${resB.teks}`);

  pilihSesi(sesiA.id);
  assert.ok(rujukanTerakhir()?.label.includes('Belanja'), 'kembali ke A memunculkan lagi');
  const resA = await prosesPesanHybrid('Yang tadi itu apa?');
  assert.ok(resA.teks.includes('Belanja'));
});

/* R6 — Fakta ikut tercatat; boost memori kerja di cariProfilRelevan. */
await uji('6. Fakta yang baru diingat menjadi rujukan dan naik di cariProfilRelevan', async () => {
  siapkan();
  const target = tambahFaktaUser({ kategori: 'minat', isi: 'saya suka kopi tubruk hangat' });
  for (let i = 1; i <= 9; i++) tambahFaktaUser({ kategori: 'lainnya', isi: `fakta pengisi nomor ${i} tentang cuaca ${i}` });
  catatRujukan({ jenis: 'fakta', id: target.id, label: target.isi }, { kompartemen: 'ordinary' });

  const relevan = cariProfilRelevan('cuaca hari ini bagaimana', 8, { kompartemen: 'ordinary' });
  assert.equal(relevan[0]?.id, target.id, 'fakta konteks kerja teratas walau kueri tak cocok');
  assert.equal(relevan[0]?.dariKonteksKerja, true, 'ditandai dariKonteksKerja');

  const owner = cariProfilRelevan('cuaca hari ini bagaimana', 8, { kompartemen: 'owner' });
  assert.ok(!owner.some(f => f.dariKonteksKerja), 'kompartemen owner tidak menerima boost ordinary');

  const ingat = await prosesPesanHybrid('Ingat bahwa saya alergi kacang');
  assert.ok(ingat.teks.includes('alergi kacang'));
  const tanya = await prosesPesanHybrid('Yang tadi itu apa?');
  assert.ok(tanya.teks.includes('alergi kacang'), `fakta terakhir tampil: ${tanya.teks}`);
});

/* R7 — Integrasi konteks.js + RAM-only murni. */
await uji('7. rakitKonteksOptimal memperkaya kueri elips; konteks kerja tidak menyentuh storage', async () => {
  siapkan();
  await prosesPesanHybrid('Buat catatan Belanja: Susu; Kopi; Roti');
  catatRujukan({ jenis: 'topik', label: 'TopikUnikZqx9' }, { kompartemen: 'ordinary' });
  catatRujukan({ jenis: 'catatan', label: 'Belanja' }, { kompartemen: 'ordinary' });

  const { rakitKonteksOptimal } = await import(`../../docs/asisten/konteks.js${q}`);
  const hasil = rakitKonteksOptimal({
    riwayatPesan: [],
    pesanTerbaru: 'yang tadi itu apa?',
    pembicara: 'ordinary',
  });
  assert.equal(hasil.dipicu.rujukanTerakhir, 'Belanja', 'metadata rujukan tercatat di dipicu');
  assert.ok(Number(hasil.dipicu.ukuranKonteksKerja) >= 1);
  const teksSistem = hasil.pesan.map(p => p.content).join('\n');
  assert.ok(teksSistem.includes('Belanja'), 'label terakhir masuk penilaian konteks (RAG/memori)');

  const semuaStorage = Object.values(localStorage).join('\n');
  assert.ok(!semuaStorage.includes('TopikUnikZqx9'), 'konteks kerja tidak pernah ditulis ke localStorage');
});

console.log(`\nSemua ${lulus} uji 21.3 (rujukan percakapan & konteks kerja sesi) LULUS 100%.`);
