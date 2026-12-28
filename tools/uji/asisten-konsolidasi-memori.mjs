/* Uji Tahap 21.4 — Konsolidasi episodik berjalan:
   1. Unit: entri berjudul sama persis dalam satu kompartemen+karakter
      digabung (teks dipertahankan); terkunci, kompartemen lain, dan
      karakter lain tidak disentuh. Mode kering hanya menghitung rencana.
   2. Pemicu otomatis jalur tulis: mencapai ambang 48 entri, duplikat
      langsung digabung tanpa panggilan manual.
   3. Chat "Rapikan memori": pratinjau dry-run → konfirmasi tertunda →
      eksekusi melaporkan hitungan persis; "tidak" tidak mengubah apa pun;
      tanpa duplikat dijawab jujur sudah rapi. */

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
const {
  tambahEpisodikManual, daftarEpisodik, konsolidasiMemoriEpisodik,
  konsolidasiOtomatisBilaPerlu, AMBANG_KONSOLIDASI_EPISODIK, resetCacheMemori,
} = await import(`../../docs/asisten/memori.js${q}`);
const { bersihkanKonfirmasiMemori, bersihkanKlarifikasiAgen, ambilKonfirmasiMemoriAktif } = await import(`../../docs/asisten/klarifikasi.js${q}`);
const { prosesPesanHybrid } = await import(`../../docs/asisten/router-otak.js${q}`);

console.log('=== UJI 21.4: KONSOLIDASI EPISODIK BERJALAN ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

const MAOU = 'maou-sylvaine';
function siapkan() {
  localStorage.clear();
  resetCacheMemori();
  resetCacheAsisten();
  bersihkanKonfirmasiMemori();
  bersihkanKlarifikasiAgen();
  const sesi = buatSesiBaru('Sesi uji 21.4');
  pilihSesi(sesi.id);
  return sesi;
}
function tambah(judul, ringkasan, opsi = {}) {
  return tambahEpisodikManual({ judul, ringkasan, karakterId: MAOU, kompartemen: 'ordinary', ...opsi });
}

/* K0 — Unit konsolidasi: gabung judul sama; kunci/kompartemen/karakter aman. */
await uji('0. Konsolidasi menggabung judul sama, mempertahankan teks, melewati yang terkunci', async () => {
  siapkan();
  tambah('Rapat Senin', 'Isi rapat A tentang anggaran.');
  tambah('Rapat Senin', 'Isi rapat B tentang jadwal.');
  tambah('Rapat Senin', 'Isi rapat C tentang tindak lanjut.');
  tambah('Belanja', 'Daftar belanja mingguan.');
  tambah('Rapat Senin', 'Entri terkunci Rapat Senin.', { terkunci: true });
  tambah('Rapat Senin', 'Versi owner satu.', { kompartemen: 'owner' });
  tambah('Rapat Senin', 'Versi owner dua.', { kompartemen: 'owner' });
  tambah('Rapat Senin', 'Karakter lain satu.', { karakterId: 'karakter-lain' });
  tambah('Rapat Senin', 'Karakter lain dua.', { karakterId: 'karakter-lain' });

  const hasil = konsolidasiMemoriEpisodik(MAOU, { kompartemen: 'ordinary' });
  assert.equal(hasil.digabung, 2, 'dua duplikat tak terkunci digabung');
  assert.deepEqual(hasil.rencana, [{ judul: 'Rapat Senin', jumlah: 3 }]);

  const daftar = daftarEpisodik(MAOU, { kompartemen: 'ordinary' });
  assert.equal(daftar.length, 3, 'tersisa gabungan + Belanja + terkunci');
  const gabungan = daftar.find(x => x.judul === 'Rapat Senin' && !x.terkunci);
  assert.ok(gabungan.ringkasan.includes('anggaran') && gabungan.ringkasan.includes('jadwal') && gabungan.ringkasan.includes('tindak lanjut'),
    'teks ketiga ringkasan dipertahankan');
  assert.ok(daftar.some(x => x.terkunci && x.judul === 'Rapat Senin'), 'entri terkunci tetap terpisah');
  assert.equal(daftarEpisodik(MAOU, { kompartemen: 'owner' }).length, 2, 'kompartemen owner utuh');
  assert.equal(daftarEpisodik('karakter-lain', { kompartemen: 'ordinary' }).length, 2, 'karakter lain utuh');
});

/* K1 — Dry-run tidak menulis apa pun. */
await uji('1. Mode kering menghitung rencana tanpa mengubah daftar', async () => {
  siapkan();
  tambah('Obrolan Selasa', 'Bagian satu.');
  tambah('Obrolan Selasa', 'Bagian dua.');
  tambah('Obrolan Selasa', 'Bagian tiga.');
  const kering = konsolidasiMemoriEpisodik(MAOU, { kompartemen: 'ordinary', kering: true });
  assert.equal(kering.digabung, 2);
  assert.equal(kering.rencana.length, 1);
  assert.equal(daftarEpisodik(MAOU, { kompartemen: 'ordinary' }).length, 3, 'tidak ada penulisan pada dry-run');
  assert.equal(konsolidasiOtomatisBilaPerlu(MAOU, { kompartemen: 'ordinary' }), null, 'di bawah ambang pemicu diam');
});

/* K2 — Pemicu otomatis di jalur tulis saat ambang tercapai. */
await uji(`2. Jalur tulis memicu konsolidasi otomatis pada ${48} entri`, async () => {
  siapkan();
  assert.equal(AMBANG_KONSOLIDASI_EPISODIK, 48);
  for (let i = 0; i < 10; i++) tambah('TopikDuplikat', `Potongan duplikat nomor ${i}.`);
  for (let i = 1; i <= 40; i++) tambah(`Topik unik ke-${i}`, `Isi unik nomor ${i}.`);
  const daftar = daftarEpisodik(MAOU, { kompartemen: 'ordinary' });
  assert.equal(daftar.length, 41, `50 entri terpilih menjadi 41 setelah gabung otomatis, kini ${daftar.length}`);
  const dup = daftar.filter(x => x.judul === 'TopikDuplikat');
  assert.equal(dup.length, 1);
  assert.ok(dup[0].ringkasan.includes('nomor 0') && dup[0].ringkasan.includes('nomor 9'), 'semua potongan duplikat dipertahankan');
});

/* K3 — Chat: pratinjau → tidak (utuh) → ya (tergabung, dilaporkan persis). */
await uji('3. "Rapikan memori" lewat pratinjau + konfirmasi; jawaban tidak membatalkan', async () => {
  siapkan();
  tambah('Obrolan Senin', 'Catatan Senin pertama.');
  tambah('Obrolan Senin', 'Catatan Senin kedua.');
  tambah('Obrolan Senin', 'Catatan Senin ketiga.');

  const pratinjau = await prosesPesanHybrid('Rapikan memori');
  assert.ok(pratinjau.teks.includes('Obrolan Senin'), `pratinjau menyebut judul: ${pratinjau.teks}`);
  assert.ok(pratinjau.teks.includes('Balas **ya**'), 'pratinjau meminta konfirmasi');
  assert.equal(ambilKonfirmasiMemoriAktif()?.jenis, 'konsolidasi');
  assert.equal(daftarEpisodik(MAOU, { kompartemen: 'ordinary' }).length, 3, 'belum berubah sebelum konfirmasi');

  const batal = await prosesPesanHybrid('tidak');
  assert.ok(batal.teks.includes('tidak ada perubahan'));
  assert.equal(daftarEpisodik(MAOU, { kompartemen: 'ordinary' }).length, 3, '"tidak" menjaga daftar utuh');

  await prosesPesanHybrid('Rapikan memori');
  const ya = await prosesPesanHybrid('ya');
  assert.ok(ya.teks.includes('sudah kugabung'), `laporan gabung: ${ya.teks}`);
  assert.ok(ya.teks.includes('2 entri episodik duplikat'), 'hitungan digabung persis dilaporkan');
  assert.equal(daftarEpisodik(MAOU, { kompartemen: 'ordinary' }).length, 1);
});

/* K4 — Terkunci tidak pernah ikut tergabung lewat chat. */
await uji('4. Entri terkunci berjudul sama tetap terpisah setelah rapikan', async () => {
  siapkan();
  tambah('Kunci Jumat', 'Versi terkunci Jumat.', { terkunci: true });
  tambah('Kunci Jumat', 'Versi bebas Jumat satu.');
  tambah('Kunci Jumat', 'Versi bebas Jumat dua.');
  await prosesPesanHybrid('Rapikan memori');
  const ya = await prosesPesanHybrid('ya');
  assert.ok(ya.teks.includes('sudah kugabung'));
  const grup = daftarEpisodik(MAOU, { kompartemen: 'ordinary' }).filter(x => x.judul === 'Kunci Jumat');
  assert.equal(grup.length, 2, 'terkunci + gabungan bebas');
  assert.ok(grup.some(x => x.terkunci));
});

/* K5 — Jujur bila sudah rapi; isolasi kompartemen lewat chat. */
await uji('5. Tanpa duplikat dijawab sudah rapi; duplikat owner tidak tersentuh', async () => {
  siapkan();
  tambah('Unik Satu', 'Isi satu.');
  tambah('Unik Dua', 'Isi dua.');
  tambah('Ganda Owner', 'Owner satu.', { kompartemen: 'owner' });
  tambah('Ganda Owner', 'Owner dua.', { kompartemen: 'owner' });
  const res = await prosesPesanHybrid('Rapikan memori');
  assert.ok(res.teks.includes('sudah rapi'), `jujur rapi: ${res.teks}`);
  assert.equal(daftarEpisodik(MAOU, { kompartemen: 'owner' }).length, 2, 'owner tidak disentuh perintah ordinary');
});

console.log(`\nSemua ${lulus} uji 21.4 (konsolidasi episodik berjalan) LULUS 100%.`);
