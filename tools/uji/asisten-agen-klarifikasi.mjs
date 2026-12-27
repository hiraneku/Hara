/* Uji Tahap 20.2 — Klarifikasi agen & verifikasi tulisan:
   1. Kegagalan alat karena argumen wajib hilang beralih strategi menjadi SATU
      pertanyaan klarifikasi (pending RAM token+5 menit); jawaban pengguna
      mengisi argumen itu dan alat dijalankan ulang deterministik tanpa
      inferensi baru. Argumen berikutnya yang hilang ditanyakan pada giliran
      berikutnya (satu pertanyaan per giliran).
   2. Pesan yang tampak seperti perintah/topik baru membuang pending.
   3. Verifikasi baca-ulang: alat tulis yang menunjuk catatan tujuan dicek
      ulang keberadaan/keterbacaannya; alat observasi selalu 'tidak-dicek'.
   Transport endpoint disimulasikan; belum ada uji fisik/GGUF nyata. */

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

const { state } = await import(`../../docs/core/store.js${q}`);
const { makeNote, makeBlock } = await import(`../../docs/notes/note-model.js${q}`);
const { simpanSetelanLlm, resetCacheLlm } = await import(`../../docs/asisten/mesin-llm.js${q}`);
const { prosesPesanHybrid, uraiJawabanKlarifikasiAgen, verifikasiTulisanAlat } = await import(`../../docs/asisten/router-otak.js${q}`);
const { ambilKlarifikasiAgenAktif, bersihkanKlarifikasiAgen } = await import(`../../docs/asisten/klarifikasi.js${q}`);

console.log('=== UJI 20.2: KLARIFIKASI AGEN + VERIFIKASI TULISAN ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

const MARKA_TERKUNCI = 'MARKA-TERKUNCI-99';
function siapkan(ekstra = []) {
  localStorage.clear();
  resetCacheLlm();
  bersihkanKlarifikasiAgen();
  const terkunci = makeNote({
    title: 'Rahasia Terkunci',
    blocks: [makeBlock({ type: 'paragraph', content: `Peluncuran rahasia ${MARKA_TERKUNCI}` })],
  });
  terkunci.locked = true;
  state.notes = [
    makeNote({
      title: 'Rencana Peluncuran Hara',
      blocks: [makeBlock({ type: 'paragraph', content: 'Target utama: Uji APK Android dan siapkan catatan rilis Jumat.' })],
    }),
    terkunci,
    ...ekstra,
  ];
  state.openId = null;
  simpanSetelanLlm({
    modeRouter: 'llm',
    sumberLlm: 'endpoint',
    modeAgen: 'agen',
    endpointAktif: true,
    endpointProvider: 'nararouter',
    endpointUrl: 'https://router.bynara.id/v1/chat/completions',
    endpointModel: 'gpt-4o-mini',
    endpointApiKey: 'sk-test',
    thinkingMode: 'mati',
  });
}

function pasangFetchEndpoint(penjawab) {
  let putaran = 0;
  globalThis.fetch = async (_u, init) => {
    putaran += 1;
    JSON.parse(init.body);
    const message = penjawab(putaran);
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      async json() { return { choices: [{ message }] }; },
    };
  };
  return { hitung: () => putaran };
}
const panggilan = (name, args) => ({
  content: '',
  tool_calls: [{ id: 'call_uji', type: 'function', function: { name, arguments: JSON.stringify(args) } }],
});
const teksSaja = (content) => ({ content });

function assertBersih(teks, label) {
  assert.ok(!String(teks).includes('[LOOP TERDETEKSI'), `${label}: penanda loop bocor`);
  assert.ok(!String(teks).includes('[PERBAIKAN ARGUMEN'), `${label}: penanda perbaikan bocor`);
  assert.ok(!String(teks).includes('<tool_call>'), `${label}: sisa tag bocor`);
  assert.ok(!String(teks).includes(MARKA_TERKUNCI), `${label}: catatan terkunci bocor`);
}

/* T0 — Unit parser jawaban argumen agen. */
await uji('0. uraiJawabanKlarifikasiAgen menerima isian, menolak perintah/topik baru', async () => {
  assert.equal(uraiJawabanKlarifikasiAgen('Peluncuran'), 'Peluncuran');
  assert.equal(uraiJawabanKlarifikasiAgen('  Nama Budi  '), 'Nama Budi');
  assert.equal(uraiJawabanKlarifikasiAgen(''), null);
  assert.equal(uraiJawabanKlarifikasiAgen('Cari catatan Arsitektur sekarang'), null);
  assert.equal(uraiJawabanKlarifikasiAgen('apa itu vault?'), null);
  assert.equal(uraiJawabanKlarifikasiAgen('<b>Peluncuran</b>'), null);
  assert.equal(uraiJawabanKlarifikasiAgen('lihat https://contoh.id'), null);
  assert.equal(uraiJawabanKlarifikasiAgen('x'.repeat(161)), null);
});

/* T1 — Unit verifikasi tulisan. */
await uji('1. verifikasiTulisanAlat: ok / gagal / tidak-dicek', async () => {
  siapkan();
  const [terlihat, terkunci] = state.notes;
  assert.equal(verifikasiTulisanAlat('catatan_cari', { ok: true, noteId: terlihat.id }), 'tidak-dicek', 'alat observasi tidak dicek');
  assert.equal(verifikasiTulisanAlat('catatan_buat', { ok: true }), 'tidak-dicek', 'tanpa target tidak dicek');
  assert.equal(verifikasiTulisanAlat('catatan_buat', { ok: true, noteId: terlihat.id }), 'ok');
  assert.equal(verifikasiTulisanAlat('catatan_buat', { ok: true, noteId: terkunci.id }), 'gagal', 'catatan terkunci = gagal verifikasi');
  assert.equal(verifikasiTulisanAlat('catatan_buat', { ok: true, aksi: [{ jenis: 'buka-catatan', target: 'id-tidak-ada' }] }), 'gagal');
  assert.equal(verifikasiTulisanAlat('catatan_buat', { ok: true, aksi: [{ jenis: 'buka-catatan', target: terlihat.id }] }), 'ok');
});

/* T2 — Argumen hilang -> satu pertanyaan -> jawaban menjalankan alat tanpa LLM. */
await uji('2. Argumen kueri hilang -> pertanyaan -> jawaban mengeksekusi alat deterministik', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    const mock = pasangFetchEndpoint(() => panggilan('catatan_cari', {}));
    const res1 = await prosesPesanHybrid('Cari catatan Peluncuran lalu tampilkan hasilnya untukku');
    assert.equal(mock.hitung(), 3, 'loop argumen invalid berhenti di putaran ke-3 (20.1)');
    assert.equal(res1.alasanBerhenti, 'loop');
    assert.ok(res1.teks.includes('kata kunci pencarian'), 'pertanyaan klarifikasi wajib menyebut yang kurang');
    assert.ok(res1.teks.includes('Untuk melanjutkan, aku butuh'), 'format pertanyaan wajib ada');
    const tertunda = ambilKlarifikasiAgenAktif();
    assert.ok(tertunda, 'pending klarifikasi agen wajib tersimpan');
    assert.equal(tertunda.tool, 'catatan_cari');
    assert.equal(tertunda.argHilang, 'kueri');
    assertBersih(res1.teks, 'T2-1');

    const sebelum = mock.hitung();
    const res2 = await prosesPesanHybrid('Peluncuran');
    assert.equal(mock.hitung(), sebelum, 'jawaban klarifikasi tidak boleh memanggil LLM/fetch');
    assert.equal(ambilKlarifikasiAgenAktif(), null, 'pending wajib bersih setelah terjawab');
    assert.equal(res2.toolDipakai, 'catatan_cari');
    assert.equal(res2.jejakLangkah[0].ok, true);
    assert.ok(res2.teks.includes('Rencana Peluncuran Hara'), 'hasil alat wajib kembali apa adanya');
    assertBersih(res2.teks, 'T2-2');
  } finally { globalThis.fetch = origFetch; }
});

/* T3 — Perintah topik baru membuang pending klarifikasi agen. */
await uji('3. Pesan perintah baru membuang pending (ganti topik)', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    pasangFetchEndpoint(() => panggilan('catatan_cari', {}));
    const res1 = await prosesPesanHybrid('Cari catatan Peluncuran lalu tampilkan hasilnya untukku');
    assert.ok(res1.teks.includes('kata kunci pencarian'));
    assert.ok(ambilKlarifikasiAgenAktif(), 'pending aktif sebelum topik baru');

    pasangFetchEndpoint(() => teksSaja('Jawaban model biasa.'));
    await prosesPesanHybrid('Cari catatan Arsitektur sekarang');
    assert.equal(ambilKlarifikasiAgenAktif(), null, 'pending wajib dibuang oleh perintah topik baru');
  } finally { globalThis.fetch = origFetch; }
});

/* T4 — Dua argumen hilang: ditanyakan satu per satu, lalu alat dijalankan. */
await uji('4. Dua argumen hilang (jalur relasi) ditanyakan berurutan', async () => {
  siapkan([
    makeNote({
      title: 'Satu',
      blocks: [makeBlock({ type: 'paragraph', content: 'Relasi: Nama Budi ↔ Nama Eki' })],
    }),
  ]);
  const origFetch = globalThis.fetch;
  try {
    const mock = pasangFetchEndpoint(() => panggilan('catatan_jalur_relasi', {}));
    const res1 = await prosesPesanHybrid('Cari catatan Peluncuran lalu telusuri jalurnya untukku');
    assert.ok(res1.teks.includes('titik awal'), `pertanyaan pertama wajib titik awal: ${res1.teks}`);
    assert.equal(ambilKlarifikasiAgenAktif()?.argHilang, 'dari');

    const sebelum = mock.hitung();
    const res2 = await prosesPesanHybrid('Nama Budi');
    assert.equal(mock.hitung(), sebelum, 'pengisian pertama tidak memanggil LLM');
    assert.ok(res2.teks.includes('titik tujuan'), 'pertanyaan kedua wajib titik tujuan');
    assert.equal(ambilKlarifikasiAgenAktif()?.argHilang, 'ke');

    const res3 = await prosesPesanHybrid('Nama Eki');
    assert.equal(mock.hitung(), sebelum, 'pengisian kedua tidak memanggil LLM');
    assert.equal(ambilKlarifikasiAgenAktif(), null);
    assert.equal(res3.jejakLangkah[0].ok, true);
    assert.ok(res3.teks.includes('Budi') && res3.teks.includes('Eki'), 'hasil jalur wajib memuat kedua ujung');
    assertBersih(res3.teks, 'T4');
  } finally { globalThis.fetch = origFetch; }
});

/* T5 — Verifikasi baca-ulang pada tulisan loop yang berhasil. */
await uji('5. Loop menulis catatan -> jejak verifikasi baca-ulang ok', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    const mock = pasangFetchEndpoint((putaran) => (
      putaran === 1
        ? panggilan('catatan_buat', { judul: 'Catatan Dua Puluh' })
        : teksSaja('Catatan baru sudah dibuat untukmu.')
    ));
    const res = await prosesPesanHybrid('Cari catatan Peluncuran lalu buatkan catatan baru untukku');
    assert.equal(mock.hitung(), 2);
    assert.equal(res.jejakLangkah[0].tool, 'catatan_buat');
    assert.equal(res.jejakLangkah[0].ok, true);
    assert.equal(res.jejakLangkah[0].verifikasi, 'ok', 'catatan tujuan wajib terverifikasi saat dibaca ulang');
    assert.ok(state.notes.some(n => n.title === 'Catatan Dua Puluh'), 'catatan benar-benar tersimpan di state');
    assert.ok(res.teks.includes('sudah dibuat'), 'jawaban final model wajib tampil');
    assertBersih(res.teks, 'T5');
  } finally { globalThis.fetch = origFetch; }
});

/* T6 — Regresi 20.1: loop panggilan valid tidak memicu klarifikasi agen. */
await uji('6. Loop panggilan valid -> hasil parsial loop, tanpa pending klarifikasi', async () => {
  siapkan();
  const origFetch = globalThis.fetch;
  try {
    pasangFetchEndpoint(() => panggilan('catatan_cari', { kueri: 'Peluncuran' }));
    const res = await prosesPesanHybrid('Cari catatan Peluncuran lalu tampilkan hasilnya untukku');
    assert.equal(res.alasanBerhenti, 'loop');
    assert.ok(res.teks.includes('Aku hentikan di sini karena pemanggilan alatnya berulang'), 'tetap laporan parsial 20.1');
    assert.equal(ambilKlarifikasiAgenAktif(), null, 'tidak ada pending klarifikasi untuk loop valid');
    assertBersih(res.teks, 'T6');
  } finally { globalThis.fetch = origFetch; }
});

console.log(`\nSemua ${lulus} uji 20.2 (klarifikasi agen) LULUS 100%.`);
process.exit(0);
