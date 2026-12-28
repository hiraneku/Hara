/* Uji Tahap 22.1 — Undo & riwayat aksi agen dari chat:
   1. Stack undo agen (tools.js) kini bisa diakses dari chat: "riwayat aksi"
      menampilkan label terbaru-dulu; "urungkan" membatalkan yang terbaru
      dengan laporan jujur; stack kosong dijawab jujur.
   2. Penomoran LIFO: "urungkan nomor N" selain #1 ditolak sampai yang lebih
      baru diurungkan; nomor di luar riwayat ditolak dengan hitungan persis.
   3. Guard versi pemulih: catatan yang berubah sejak aksi gagal diurungkan
      dengan jujur dan isinya tidak disentuh. "batalkan" telanjang TIDAK
      memicu undo (tidak menabrak jawaban konfirmasi/guard negasi). */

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
const { resetCacheMemori } = await import(`../../docs/asisten/memori.js${q}`);
const { daftarUndoAgen, batalkanAksiAgenTerakhir } = await import(`../../docs/asisten/tools.js${q}`);
const { state } = await import(`../../docs/core/store.js${q}`);
const { bersihkanKonfirmasiMemori, bersihkanKlarifikasiAgen } = await import(`../../docs/asisten/klarifikasi.js${q}`);
const { kosongkanKonteksKerja } = await import(`../../docs/asisten/konteks-kerja.js${q}`);
const { prosesPesanHybrid } = await import(`../../docs/asisten/router-otak.js${q}`);

console.log('=== UJI 22.1: UNDO & RIWAYAT AKSI AGEN DARI CHAT ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

async function kosongkanStackUndo() {
  for (let i = 0; i < 16 && daftarUndoAgen().length; i++) {
    const sebelum = daftarUndoAgen().length;
    const r = await batalkanAksiAgenTerakhir();
    if (!r.ok && daftarUndoAgen().length >= sebelum) break;
  }
}

async function siapkan() {
  localStorage.clear();
  resetCacheMemori();
  resetCacheAsisten();
  bersihkanKonfirmasiMemori();
  bersihkanKlarifikasiAgen();
  kosongkanKonteksKerja();
  state.notes.length = 0;
  const sesi = buatSesiBaru('Sesi uji 22.1');
  pilihSesi(sesi.id);
  await kosongkanStackUndo();
  return sesi;
}
const adaJudul = (judul) => state.notes.some(n => n.title === judul && !n.archived);

/* U0 — Stack kosong: riwayat & urungkan dijawab jujur. */
await uji('0. Stack kosong: "riwayat aksi" dan "urungkan" jujur kosong', async () => {
  await siapkan();
  assert.equal(daftarUndoAgen().length, 0);
  const riwayat = await prosesPesanHybrid('riwayat aksi');
  assert.ok(riwayat.teks.includes('masih kosong'), `jujur: ${riwayat.teks}`);
  const undo = await prosesPesanHybrid('urungkan');
  assert.ok(undo.teks.includes('bisa diurungkan'), `jujur: ${undo.teks}`);
});

/* U1 — Buat catatan tercatat; riwayat menampilkan label; urungkan menghapusnya. */
await uji('1. Buat catatan → riwayat berlabel → "urungkan" mengembalikan keadaan', async () => {
  await siapkan();
  const buat = await prosesPesanHybrid('Buat catatan Belanja: Susu; Kopi');
  assert.ok(buat.teks.includes('Belanja'), `pembuatan berhasil: ${buat.teks}`);
  assert.equal(adaJudul('Belanja'), true);
  assert.equal(daftarUndoAgen().length, 1);
  assert.ok(daftarUndoAgen()[0].label.includes('Belanja'), 'label undo memuat judul');

  const riwayat = await prosesPesanHybrid('riwayat aksi');
  assert.ok(riwayat.teks.includes('Belanja'), `riwayat menampilkan label: ${riwayat.teks}`);
  assert.ok(riwayat.teks.includes('#1'));

  const undo = await prosesPesanHybrid('urungkan');
  assert.ok(undo.teks.includes('Sudah kuurungkan'), `laporan undo: ${undo.teks}`);
  assert.ok(undo.teks.includes('Belanja'), 'label aksi disebut dalam laporan');
  assert.equal(adaJudul('Belanja'), false, 'catatan terhapus oleh pemulih versi awal');

  const kosong = await prosesPesanHybrid('urungkan');
  assert.ok(kosong.teks.includes('bisa diurungkan'), 'stack kosong lagi → jujur');
});

/* U2 — LIFO: nomor selain #1 dan di luar riwayat ditolak jujur. */
await uji('2. "urungkan nomor 2" ditolak LIFO; nomor 9 di luar riwayat; nomor 1 jalan', async () => {
  await siapkan();
  await prosesPesanHybrid('Buat catatan CatatanA: isi a');
  await prosesPesanHybrid('Buat catatan CatatanB: isi b');
  assert.equal(daftarUndoAgen().length, 2);

  const lifo = await prosesPesanHybrid('urungkan nomor 2');
  assert.ok(lifo.teks.includes('harus dari yang terbaru'), `penolakan LIFO: ${lifo.teks}`);
  assert.equal(adaJudul('CatatanA') && adaJudul('CatatanB'), true, 'tidak ada yang terurungkan');

  const luar = await prosesPesanHybrid('urungkan nomor 9');
  assert.ok(luar.teks.includes('di luar riwayat'), `di luar riwayat: ${luar.teks}`);

  const satu = await prosesPesanHybrid('urungkan nomor 1');
  assert.ok(satu.teks.includes('Sudah kuurungkan'));
  assert.equal(adaJudul('CatatanB'), false, 'yang terbaru (B) terurungkan');
  assert.equal(adaJudul('CatatanA'), true, 'yang lama (A) masih ada');
});

/* U3 — Guard versi: catatan berubah sejak aksi → gagal jujur, isi utuh. */
await uji('3. Catatan yang berubah sejak aksi gagal diurungkan dengan jujur', async () => {
  await siapkan();
  await prosesPesanHybrid('Buat catatan CatatanBerubah: isi awal');
  const n = state.notes.find(x => x.title === 'CatatanBerubah');
  assert.ok(n, 'catatan ada');
  n.blocks.push({ id: 'blokluar1', type: 'paragraph', content: 'sisipan luar', meta: {} });
  const undo = await prosesPesanHybrid('urungkan');
  assert.ok(undo.teks.includes('Gagal membatalkan'), `gagal jujur: ${undo.teks}`);
  assert.equal(adaJudul('CatatanBerubah'), true, 'catatan tidak terhapus');
  assert.ok(n.blocks.some(b => String(b.content).includes('sisipan luar')), 'isi mutasi tidak disentuh pemulih');
});

/* U4 — "batalkan" telanjang tidak memicu undo. */
await uji('4. "batalkan" telanjang tidak mengurungkan apa pun', async () => {
  await siapkan();
  await prosesPesanHybrid('Buat catatan CatatanAman: isi aman');
  assert.equal(daftarUndoAgen().length, 1);
  const res = await prosesPesanHybrid('batalkan');
  assert.ok(!res.teks.includes('Sudah kuurungkan'), `tidak boleh undo: ${res.teks}`);
  assert.equal(adaJudul('CatatanAman'), true, 'catatan aman tetap ada');
  assert.equal(daftarUndoAgen().length, 1, 'stack tidak berubah');
});

console.log(`\nSemua ${lulus} uji 22.1 (undo & riwayat aksi agen dari chat) LULUS 100%.`);
