/* Uji Tahap 21.2 — Memori sesi sementara (RAM saja, per sesi):
   1. "Ingat bahwa X, hanya untuk sesi ini" / "Ingat sementara: X" disimpan
      hanya di RAM sesi aktif — tidak pernah ke localStorage/IndexedDB —
      tetapi tampil di "lihat memori" dengan penanda dan ikut dipakai
      pencarian relevan konteks (cariProfilRelevan).
   2. Berganti sesi menyembunyikan fakta sesi lain (dan memangkasnya dari
      RAM); kembali ke sesi asal menampilkannya lagi.
   3. Nomor gabungan 21.1 menjangkau fakta sementara untuk lupakan/ubah
      terkonfirmasi; "Lupakan semua memori sesi ini" membersihkannya saja.
   4. Saklar memori nonaktif tetap dihormati; kompartemen owner tidak
      pernah melihat fakta sementara ordinary. */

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

const { buatSesiBaru, pilihSesi, ambilPrefAsisten, resetCacheAsisten } = await import(`../../docs/asisten/simpan.js${q}`);
const {
  tambahFaktaUser, daftarProfilUser, daftarSesiSementara, daftarMemoriGabungan,
  cariProfilRelevan, deteksiPerintahIngat, resetCacheMemori, kosongkanMemoriSesiSementara,
} = await import(`../../docs/asisten/memori.js${q}`);
const {
  bersihkanKonfirmasiMemori, bersihkanKlarifikasiAgen, ambilKonfirmasiMemoriAktif,
} = await import(`../../docs/asisten/klarifikasi.js${q}`);
const { prosesPesanHybrid } = await import(`../../docs/asisten/router-otak.js${q}`);

console.log('=== UJI 21.2: MEMORI SESI SEMENTARA ===');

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
  kosongkanMemoriSesiSementara();
  const sesi = buatSesiBaru('Sesi uji 21.2');
  pilihSesi(sesi.id);
  tambahFaktaUser({ kategori: 'identitas', isi: 'nama saya Rani' });
  tambahFaktaUser({ kategori: 'preferensi', isi: 'lebih suka jawaban ringkas' });
  return sesi;
}
const profilMentah = () => localStorage.getItem('hara.v3.asisten.memori.profil') || '';

/* S0 — Unit deteksi penanda sementara. */
await uji('0. deteksiPerintahIngat menandai penanda sesi di akhir dan awal', async () => {
  const akhir = deteksiPerintahIngat('Ingat bahwa saya suka kopi, hanya untuk sesi ini');
  assert.equal(akhir?.sementara, true);
  assert.equal(akhir.isi, 'saya suka kopi');
  const awal = deteksiPerintahIngat('Ingat sementara: saya suka hujan');
  assert.equal(awal?.sementara, true);
  assert.equal(awal.isi, 'saya suka hujan');
  const biasa = deteksiPerintahIngat('Ingat bahwa saya suka kopi');
  assert.equal(biasa?.sementara, false);
  assert.equal(biasa.isi, 'saya suka kopi');
});

/* S1 — Simpan sementara via chat: RAM saja, tampil terpenanda, nomor gabungan. */
await uji('1. Ingat sementara hanya di RAM: tampil di lihat memori, absen di storage', async () => {
  siapkan();
  const res = await prosesPesanHybrid('Ingat bahwa saya suka kopi, hanya untuk sesi ini');
  assert.ok(res.teks.includes('sesi ini saja (tidak ditulis permanen)'), `balasan penanda wajib: ${res.teks}`);
  assert.equal(daftarSesiSementara().some(f => f.isi === 'saya suka kopi'), true);
  assert.equal(daftarProfilUser().some(f => f.isi === 'saya suka kopi'), false, 'tidak masuk profil persisten');
  assert.ok(!profilMentah().includes('suka kopi'), 'storage lokal tidak pernah disentuh fakta sementara');

  const lihat = await prosesPesanHybrid('lihat memori');
  assert.ok(lihat.teks.includes('saya suka kopi'));
  assert.ok(lihat.teks.includes('(sesi ini saja)'), 'penanda sesi tampil di daftar');
  const gabungan = daftarMemoriGabungan();
  const itemSesi = gabungan.find(x => x.sementara);
  assert.ok(itemSesi && lihat.teks.includes(`#${itemSesi.nomor}`), 'nomor gabungan tampil di daftar');
  assert.equal(itemSesi.nomor, 3, 'dua persisten dulu, lalu sementara');
});

/* S2 — Fakta sementara ikut relevan di konteks, terisolasi per kompartemen. */
await uji('2. cariProfilRelevan memuat fakta sementara ordinary, bukan owner', async () => {
  siapkan();
  await prosesPesanHybrid('Ingat bahwa saya suka kopi tubruk, hanya untuk sesi ini');
  const relevan = cariProfilRelevan('kopi tubruk', 8, { kompartemen: 'ordinary' });
  assert.ok(relevan.some(f => f.isi === 'saya suka kopi tubruk' && f.sementara === true), 'fakta sementara dinilai relevan');
  const owner = cariProfilRelevan('kopi tubruk', 8, { kompartemen: 'owner' });
  assert.ok(!owner.some(f => f.sementara), 'kompartemen owner tidak melihat fakta sementara ordinary');
});

/* S3 — Ganti sesi menyembunyikan; kembali ke sesi asal memunculkan lagi. */
await uji('3. Fakta sesi terikat id sesi aktif: ganti sesi menyembunyikan, kembali memunculkan', async () => {
  const sesiA = siapkan();
  await prosesPesanHybrid('Ingat bahwa saya suka kopi, hanya untuk sesi ini');
  assert.equal(daftarSesiSementara().length, 1);

  const sesiB = buatSesiBaru('Sesi lain');
  pilihSesi(sesiB.id);
  assert.equal(daftarSesiSementara().length, 0, 'sesi lain tidak melihat fakta sesi A');
  const lihatB = await prosesPesanHybrid('lihat memori');
  assert.ok(!lihatB.teks.includes('saya suka kopi'), 'daftar sesi B bersih dari fakta A');

  pilihSesi(sesiA.id);
  assert.equal(daftarSesiSementara().length, 1, 'kembali ke sesi A memunculkan lagi');
});

/* S4 — Lupakan nomor gabungan atas fakta sementara (konfirmasi 21.1). */
await uji('4. Lupakan memori nomor (gabungan) atas fakta sementara', async () => {
  siapkan();
  await prosesPesanHybrid('Ingat bahwa saya suka kopi, hanya untuk sesi ini');
  const nomor = daftarMemoriGabungan().find(x => x.sementara).nomor;
  const res1 = await prosesPesanHybrid(`Lupakan memori nomor ${nomor}`);
  assert.ok(res1.teks.includes('Yakin ingin melupakan'));
  assert.equal(ambilKonfirmasiMemoriAktif()?.sementara, true);
  const res2 = await prosesPesanHybrid('ya');
  assert.ok(res2.teks.includes('Sudah kulupakan'));
  assert.equal(daftarSesiSementara().length, 0);
  assert.equal(daftarProfilUser().length, 2, 'persisten utuh');
});

/* S5 — Ubah fakta sementara lewat konfirmasi. */
await uji('5. Ubah memori nomor atas fakta sementara tetap hanya di RAM', async () => {
  siapkan();
  await prosesPesanHybrid('Ingat bahwa saya suka kopi, hanya untuk sesi ini');
  const nomor = daftarMemoriGabungan().find(x => x.sementara).nomor;
  const res1 = await prosesPesanHybrid(`Ubah memori nomor ${nomor} menjadi saya suka teh melati`);
  assert.ok(res1.teks.includes('saya suka teh melati'));
  await prosesPesanHybrid('ya');
  assert.equal(daftarSesiSementara()[0]?.isi, 'saya suka teh melati');
  assert.ok(!profilMentah().includes('teh melati'), 'hasil ubah sementara tidak ditulis ke storage');
});

/* S6 — Bersihkan semua memori sesi ini. */
await uji('6. Lupakan semua memori sesi ini membersihkan RAM sesi saja', async () => {
  siapkan();
  await prosesPesanHybrid('Ingat bahwa saya suka kopi, hanya untuk sesi ini');
  await prosesPesanHybrid('Ingat bahwa besok saya ujian, hanya untuk sesi ini');
  assert.equal(daftarSesiSementara().length, 2);
  const res = await prosesPesanHybrid('Lupakan semua memori sesi ini');
  assert.ok(res.teks.includes('Sudah kubersihkan 2 memori sesi ini'), `laporan bersih wajib: ${res.teks}`);
  assert.equal(daftarSesiSementara().length, 0);
  assert.equal(daftarProfilUser().length, 2, 'fakta permanen tidak berubah');
  const res2 = await prosesPesanHybrid('Lupakan semua memori sesi ini');
  assert.ok(res2.teks.includes('Tidak ada memori sesi sementara'));
});

/* S7 — Saklar nonaktif menghormati sementara juga. */
await uji('7. Memori nonaktif menolak ingat sementara (saklar global dihormati)', async () => {
  siapkan();
  await prosesPesanHybrid('Nonaktifkan memori');
  assert.equal(ambilPrefAsisten().memoriAktif, false);
  const res = await prosesPesanHybrid('Ingat bahwa saya suka kopi, hanya untuk sesi ini');
  assert.ok(res.teks.includes('sedang dimatikan'));
  assert.equal(daftarSesiSementara().length, 0);
  await prosesPesanHybrid('Aktifkan memori');
  assert.equal(ambilPrefAsisten().memoriAktif, true);
});

console.log(`\nSemua ${lulus} uji 21.2 (memori sesi sementara) LULUS 100%.`);
process.exit(0);
