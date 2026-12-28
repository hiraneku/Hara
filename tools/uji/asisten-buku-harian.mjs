/* Uji Tahap 21.5 — Buku Catatan Maou (S11) dari chat:
   1. Store diary sudah ada (memori-idb) — kini punya permukaan chat:
      "Tulis buku harian: ..." menyimpan dengan mood sesi, "Lihat buku
      harian" menampilkan entri kompartemen aktif terbaru.
   2. Saklar memori global menghentikan penulisan (melihat tetap boleh);
      teks berisi rahasia ditolak store dan tidak pernah tersimpan.
   3. Isolasi kompartemen: entri ordinary tidak terlihat dari owner. */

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

const { buatSesiBaru, pilihSesi, ubahPrefAsisten, resetCacheAsisten } = await import(`../../docs/asisten/simpan.js${q}`);
const { resetCacheMemori } = await import(`../../docs/asisten/memori.js${q}`);
const {
  tulisBukuCatatanMaou, daftarBukuCatatanMaou, mengandungRahasiaMemori, resetCacheMemoriDalamUntukUji,
} = await import(`../../docs/asisten/memori-idb.js${q}`);
const { bersihkanKonfirmasiMemori, bersihkanKlarifikasiAgen } = await import(`../../docs/asisten/klarifikasi.js${q}`);
const { kosongkanKonteksKerja } = await import(`../../docs/asisten/konteks-kerja.js${q}`);
const { prosesPesanHybrid } = await import(`../../docs/asisten/router-otak.js${q}`);

console.log('=== UJI 21.5: BUKU CATATAN MAOU DARI CHAT ===');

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
  resetCacheMemoriDalamUntukUji();
  bersihkanKonfirmasiMemori();
  bersihkanKlarifikasiAgen();
  kosongkanKonteksKerja();
  const sesi = buatSesiBaru('Sesi uji 21.5');
  pilihSesi(sesi.id);
  return sesi;
}

/* D0 — Unit store: roundtrip, mood terbawa, rahasia ditolak. */
await uji('0. Store diary: tulis→daftar terbawa mood; teks rahasia ditolak', async () => {
  siapkan();
  assert.equal(mengandungRahasiaMemori('kata sandi: kucing123'), true);
  const masuk = await tulisBukuCatatanMaou({ isi: 'Hari pertama belajar hal baru.', mood: 'antusias', kompartemen: 'ordinary' });
  assert.ok(masuk?.id, 'entri tersimpan');
  const ditolak = await tulisBukuCatatanMaou({ isi: 'kata sandi: kucing123', kompartemen: 'ordinary' });
  assert.equal(ditolak, null, 'rahasia tidak pernah masuk store');
  const daftar = daftarBukuCatatanMaou({ kompartemen: 'ordinary' });
  assert.equal(daftar.length, 1);
  assert.equal(daftar[0].mood, 'antusias');
  assert.equal(daftarBukuCatatanMaou({ kompartemen: 'owner' }).length, 0, 'owner kosong');
});

/* D1 — Tulis dari chat: tersimpan dengan mood sesi dan tanggal hari ini. */
await uji('1. "Tulis buku harian: ..." dari chat tersimpan dengan tanggal & mood', async () => {
  siapkan();
  const res = await prosesPesanHybrid('Tulis buku harian: Hari ini aku senang, belajarnya selesai tepat waktu.');
  assert.ok(res.teks.includes('Buku Catatan Maou'), `balasan konfirmasi: ${res.teks}`);
  const daftar = daftarBukuCatatanMaou({ kompartemen: 'ordinary' });
  assert.equal(daftar.length, 1);
  assert.ok(daftar[0].isi.includes('belajarnya selesai'), 'isi tersimpan utuh');
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(daftar[0].tanggalIso), 'tanggal ISO tercatat');
  assert.ok(typeof daftar[0].mood === 'string' && daftar[0].mood.length > 0, 'mood sesi terbawa');
});

/* D2 — Lihat dari chat menampilkan entri terbaru kompartemen aktif. */
await uji('2. "Lihat buku harian" menampilkan entri terakhir', async () => {
  siapkan();
  await prosesPesanHybrid('Tulis buku harian: Catatan pagi tentang rencana minggu ini.');
  await prosesPesanHybrid('Tulis buku harian: Catatan sore tentang hal yang selesai.');
  const lihat = await prosesPesanHybrid('Lihat buku harian');
  assert.ok(lihat.teks.includes('Buku Catatan Maou'), `daftar tampil: ${lihat.teks}`);
  assert.ok(lihat.teks.includes('rencana minggu ini') && lihat.teks.includes('hal yang selesai'), 'kedua entri tampil');
});

/* D3 — Lihat saat kosong: jujur. */
await uji('3. "Lihat buku harian" saat kosong dijawab jujur', async () => {
  siapkan();
  const res = await prosesPesanHybrid('Lihat buku harian');
  assert.ok(res.teks.includes('masih kosong'), `harus jujur kosong: ${res.teks}`);
});

/* D4 — Saklar memori mati: tulis ditolak, lihat data lama tetap boleh. */
await uji('4. Memori nonaktif menolak tulis diary tetapi mengizinkan lihat', async () => {
  siapkan();
  await prosesPesanHybrid('Tulis buku harian: Entri sebelum dimatikan.');
  ubahPrefAsisten({ memoriAktif: false });
  const tolak = await prosesPesanHybrid('Tulis buku harian: Entri yang harus ditolak.');
  assert.ok(tolak.teks.includes('sedang dimatikan'), `penolakan jujur: ${tolak.teks}`);
  assert.equal(daftarBukuCatatanMaou({ kompartemen: 'ordinary' }).length, 1, 'tidak ada entri baru');
  const lihat = await prosesPesanHybrid('Lihat buku harian');
  assert.ok(lihat.teks.includes('sebelum dimatikan'), 'data lama tetap bisa dilihat');
  ubahPrefAsisten({ memoriAktif: true });
});

/* D5 — Rahasia via chat ditolak dan tidak tersimpan. */
await uji('5. Isi rahasia via chat ditolak store dan tidak tersimpan', async () => {
  siapkan();
  const res = await prosesPesanHybrid('Tulis buku harian: kata sandi: kucing123 untuk contoh uji.');
  assert.ok(res.teks.includes('tidak boleh berisi kata sandi'), `penolakan rahasia: ${res.teks}`);
  assert.equal(daftarBukuCatatanMaou({ kompartemen: 'ordinary' }).length, 0, 'rahasia tidak tersimpan di mana pun');
});

console.log(`\nSemua ${lulus} uji 21.5 (Buku Catatan Maou dari chat) LULUS 100%.`);
