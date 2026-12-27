/* Uji Tahap 21.1 — Manajemen memori dari chat:
   1. "lihat memori" bernomor global (urutan daftarProfilUser) + filter kategori.
   2. Lupakan/ubah fakta selalu lewat konfirmasi tertunda (ya/tidak, token+5
      menit); eksekusi memvalidasi versi (cap diubah) — fakta yang berubah di
      antaranya dibatalkan jujur. Rujukan nomor dan isi ("tentang X": unik ->
      konfirmasi, banyak -> kandidat bernomor, kosong -> jujur).
   3. Kunci/buka kunci per nomor; aktif/nonaktifkan memori jangka panjang dari
      chat (data lama tetap bisa dilihat/dihapus saat nonaktif).
   4. Topik/perintah baru membuang pending konfirmasi. */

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

const { ambilPrefAsisten, resetCacheAsisten } = await import(`../../docs/asisten/simpan.js${q}`);
const {
  tambahFaktaUser, daftarProfilUser, ubahFaktaUser, resetCacheMemori,
} = await import(`../../docs/asisten/memori.js${q}`);
const {
  ambilKonfirmasiMemoriAktif, bersihkanKonfirmasiMemori, bersihkanKlarifikasiAgen, uraiJawabanKonfirmasi,
} = await import(`../../docs/asisten/klarifikasi.js${q}`);
const { prosesPesanHybrid } = await import(`../../docs/asisten/router-otak.js${q}`);

console.log('=== UJI 21.1: MANAJEMEN MEMORI DARI CHAT ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

function siapkan(faktaAwal = null) {
  localStorage.clear();
  resetCacheMemori();
  resetCacheAsisten();
  bersihkanKonfirmasiMemori();
  bersihkanKlarifikasiAgen();
  const daftar = faktaAwal || [
    { kategori: 'minat', isi: 'suka kopi tubruk' },
    { kategori: 'preferensi', isi: 'lebih suka jawaban ringkas' },
    { kategori: 'identitas', isi: 'nama saya Rani' },
  ];
  for (const f of daftar) tambahFaktaUser(f);
}
const nomorDari = (isi) => daftarProfilUser().findIndex(f => f.isi === isi) + 1;
const adaIsi = (isi) => daftarProfilUser().some(f => f.isi === isi);

/* M0 — Unit parser jawaban konfirmasi. */
await uji('0. uraiJawabanKonfirmasi hanya menerima kata tunggal utuh', async () => {
  assert.equal(uraiJawabanKonfirmasi('ya'), 'ya');
  assert.equal(uraiJawabanKonfirmasi('YA.'), 'ya');
  assert.equal(uraiJawabanKonfirmasi('ok'), 'ya');
  assert.equal(uraiJawabanKonfirmasi('tidak'), 'tidak');
  assert.equal(uraiJawabanKonfirmasi('Batalkan!'), 'tidak');
  assert.equal(uraiJawabanKonfirmasi('no'), 'tidak');
  assert.equal(uraiJawabanKonfirmasi('Peluncuran'), null);
  assert.equal(uraiJawabanKonfirmasi('cari catatan kopi'), null);
  assert.equal(uraiJawabanKonfirmasi('hapus catatan Rencana'), null);
  assert.equal(uraiJawabanKonfirmasi(''), null);
});

/* M1 — Daftar bernomor global + filter kategori. */
await uji('1. lihat memori bernomor global; filter kategori mempertahankan nomor global', async () => {
  siapkan();
  const semua = await prosesPesanHybrid('lihat memori');
  for (const isi of ['suka kopi tubruk', 'lebih suka jawaban ringkas', 'nama saya Rani']) {
    assert.ok(semua.teks.includes(isi), `daftar wajib memuat ${isi}`);
  }
  assert.ok(semua.teks.includes('#1') && semua.teks.includes('#2') && semua.teks.includes('#3'), 'nomor global 1-3 tampil');

  const nKopi = nomorDari('suka kopi tubruk');
  const minat = await prosesPesanHybrid('lihat memori kategori minat');
  assert.ok(minat.teks.includes('suka kopi tubruk'));
  assert.ok(minat.teks.includes(`#${nKopi}`), 'nomor pada tampilan terfilter tetap nomor global');
  assert.ok(!minat.teks.includes('nama saya Rani'), 'kategori lain tidak tampil');
  assert.ok(!minat.teks.includes('lebih suka jawaban ringkas'));
});

/* M2 — Lupakan per nomor dengan konfirmasi ya. */
await uji('2. Lupakan memori nomor N -> konfirmasi -> ya menghapus', async () => {
  siapkan();
  const n = nomorDari('suka kopi tubruk');
  const res1 = await prosesPesanHybrid(`Lupakan memori nomor ${n}`);
  assert.ok(res1.teks.includes('Yakin ingin melupakan fakta ini?'));
  assert.ok(res1.teks.includes('suka kopi tubruk'));
  assert.equal(ambilKonfirmasiMemoriAktif()?.jenis, 'lupakan');
  assert.ok(adaIsi('suka kopi tubruk'), 'belum terhapus sebelum konfirmasi');

  const res2 = await prosesPesanHybrid('ya');
  assert.ok(res2.teks.includes('Sudah kulupakan'));
  assert.ok(!adaIsi('suka kopi tubruk'), 'fakta terhapus setelah ya');
  assert.equal(ambilKonfirmasiMemoriAktif(), null, 'pending bersih setelah eksekusi');
});

/* M3 — Konfirmasi tidak membatalkan. */
await uji('3. Jawaban tidak membatalkan penghapusan', async () => {
  siapkan();
  const n = nomorDari('lebih suka jawaban ringkas');
  await prosesPesanHybrid(`Lupakan memori nomor ${n}`);
  assert.ok(ambilKonfirmasiMemoriAktif());
  const res = await prosesPesanHybrid('tidak');
  assert.ok(res.teks.includes('tidak ada perubahan pada memori'));
  assert.ok(adaIsi('lebih suka jawaban ringkas'), 'fakta tetap ada');
  assert.equal(ambilKonfirmasiMemoriAktif(), null);
});

/* M4 — Fakta berubah di antara pertanyaan dan jawaban: batal versi. */
await uji('4. Fakta berubah setelah pertanyaan -> eksekusi ditolak (validasi versi)', async () => {
  siapkan();
  const target = daftarProfilUser().find(f => f.isi === 'nama saya Rani');
  const n = nomorDari('nama saya Rani');
  await prosesPesanHybrid(`Lupakan memori nomor ${n}`);
  assert.ok(ambilKonfirmasiMemoriAktif());
  ubahFaktaUser(target.id, { isi: 'nama saya Rani P.' });
  const res = await prosesPesanHybrid('ya');
  assert.ok(res.teks.includes('sudah berubah sejak ditampilkan'), `wajib batal versi: ${res.teks}`);
  assert.ok(adaIsi('nama saya Rani P.'), 'isi baru tetap, tidak terhapus');
  assert.ok(!adaIsi('nama saya Rani'));
});

/* M5 — Lupakan berdasarkan isi: ambigu -> kandidat; unik -> konfirmasi. */
await uji('5. Lupakan tentang X: banyak cocok ditampilkan, unik langsung konsep konfirmasi', async () => {
  siapkan([
    { kategori: 'minat', isi: 'suka kopi tubruk' },
    { kategori: 'minat', isi: 'kopi favorit pagi hari' },
    { kategori: 'identitas', isi: 'nama saya Rani' },
  ]);
  const ambigu = await prosesPesanHybrid('Lupakan fakta tentang kopi');
  assert.ok(ambigu.teks.includes('memori yang cocok'), 'kandidat ambigu ditampilkan');
  assert.ok(ambigu.teks.includes('suka kopi tubruk') && ambigu.teks.includes('kopi favorit pagi hari'));
  assert.equal(ambilKonfirmasiMemoriAktif(), null, 'ambigu tidak membuat pending');
  assert.ok(adaIsi('suka kopi tubruk') && adaIsi('kopi favorit pagi hari'));

  const unik = await prosesPesanHybrid('Lupakan fakta tentang tubruk');
  assert.ok(unik.teks.includes('Yakin ingin melupakan'));
  assert.ok(unik.teks.includes('suka kopi tubruk'));
  await prosesPesanHybrid('ya');
  assert.ok(!adaIsi('suka kopi tubruk'));
  assert.ok(adaIsi('kopi favorit pagi hari'), 'yang lain tetap');

  const tidakAda = await prosesPesanHybrid('Lupakan fakta tentang matcha');
  assert.ok(tidakAda.teks.includes('Tidak ada memori yang cocok'));
});

/* M6 — Ubah memori dengan konfirmasi lama->baru. */
await uji('6. Ubah memori nomor N menjadi X -> konfirmasi -> isi berubah', async () => {
  siapkan();
  const n = nomorDari('lebih suka jawaban ringkas');
  const res1 = await prosesPesanHybrid(`Ubah memori nomor ${n} menjadi lebih suka jawaban sedang`);
  assert.ok(res1.teks.includes('Lama:'));
  assert.ok(res1.teks.includes('lebih suka jawaban ringkas'));
  assert.ok(res1.teks.includes('lebih suka jawaban sedang'));
  assert.equal(ambilKonfirmasiMemoriAktif()?.jenis, 'ubah');
  const res2 = await prosesPesanHybrid('ya');
  assert.ok(res2.teks.includes('Sudah kuubah'));
  assert.ok(adaIsi('lebih suka jawaban sedang'));
  assert.ok(!adaIsi('lebih suka jawaban ringkas'));
});

/* M7 — Kunci/buka kunci per nomor. */
await uji('7. Kunci memori memprioritaskan urutan; buka kunci mengembalikannya', async () => {
  siapkan();
  const n = nomorDari('suka kopi tubruk');
  const res1 = await prosesPesanHybrid(`Kunci memori nomor ${n}`);
  assert.ok(res1.teks.includes('sudah kukunci'));
  assert.equal(daftarProfilUser()[0].isi, 'suka kopi tubruk', 'terkunci naik ke urutan pertama');
  assert.equal(daftarProfilUser()[0].terkunci, true);

  const res2 = await prosesPesanHybrid('Kunci memori nomor 1');
  assert.ok(res2.teks.includes('memang sudah terkunci'));

  const res3 = await prosesPesanHybrid('Buka kunci memori nomor 1');
  assert.ok(res3.teks.includes('sudah kubuka'));
  assert.equal(daftarProfilUser().find(f => f.isi === 'suka kopi tubruk').terkunci, false);
});

/* M8 — Nomor tidak ada dan topik baru membuang pending. */
await uji('8. Nomor di luar daftar ditolak jujur; topik baru membuang pending', async () => {
  siapkan();
  const res1 = await prosesPesanHybrid('Lupakan memori nomor 99');
  assert.ok(res1.teks.includes('tidak ditemukan'));
  assert.equal(ambilKonfirmasiMemoriAktif(), null);

  const n = nomorDari('suka kopi tubruk');
  await prosesPesanHybrid(`Lupakan memori nomor ${n}`);
  assert.ok(ambilKonfirmasiMemoriAktif());
  await prosesPesanHybrid('Ceritakan lelucon pendek untukku');
  assert.equal(ambilKonfirmasiMemoriAktif(), null, 'pending dibuang oleh topik baru');
  assert.ok(adaIsi('suka kopi tubruk'), 'fakta tidak terhapus');
});

/* M9 terjadi lagi? tidak — M9: Nonaktifkan/aktifkan memori dari chat. */
await uji('9. Nonaktifkan memori menghentikan penyimpanan baru; data lama tetap terlihat', async () => {
  siapkan();
  const resOff = await prosesPesanHybrid('Nonaktifkan memori');
  assert.ok(resOff.teks.includes('sudah kunonaktifkan'));
  assert.equal(ambilPrefAsisten().memoriAktif, false);

  const resIngat = await prosesPesanHybrid('Ingat bahwa saya suka hujan sore');
  assert.ok(resIngat.teks.includes('sedang dimatikan'), 'ingat baru ditolak saat nonaktif');
  assert.ok(!adaIsi('saya suka hujan sore'));

  const resLihat = await prosesPesanHybrid('lihat memori');
  assert.ok(resLihat.teks.includes('suka kopi tubruk'), 'data lama tetap bisa dilihat saat nonaktif');

  const resOn = await prosesPesanHybrid('Aktifkan memori');
  assert.ok(resOn.teks.includes('sudah kuaktifkan lagi'));
  assert.equal(ambilPrefAsisten().memoriAktif, true);
  const resIngat2 = await prosesPesanHybrid('Ingat bahwa saya suka hujan sore');
  assert.ok(resIngat2.teks.includes('sudah kusimpan'));
  assert.ok(adaIsi('saya suka hujan sore'));
});

console.log(`\nSemua ${lulus} uji 21.1 (manajemen memori chat) LULUS 100%.`);
process.exit(0);
