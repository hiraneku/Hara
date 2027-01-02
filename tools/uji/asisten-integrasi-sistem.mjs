/* Uji 23.7 — Kontrak Integrasi Tahap 23 untuk sisa domain (Dokumen, Rekaman,
   QR, Kalkulator, Beranda/Pengaturan via navigasi+tema+bahasa):
   1. Navigasi: layar tak dikenal & layar yang gagal dibuka dilaporkan
      jujur (sebelumnya sukses selalu diklaim meski router diam); layar
      yang sungguhan terbuka diverifikasi lewat layar aktif router.
   2. Tema & bahasa: nilai tak dikenal ditolak tanpa mengubah apa pun;
      perubahan sah diverifikasi keadaannya setelah diterapkan.
   3. Kalkulator: mode tak dikenal ditolak; matematika/statistik/json sah.
   4. QR: isi kosong ditolak; kartu diminta saat toolkit terkunci
      dinyatakan tidak tersimpan (bukan diam-diam hilang); riwayat
      kosong dijawab jujur.
   5. Dokumen & Rekaman: keadaan kosong & penguncian dilaporkan apa adanya.
   6. Konteks kategori benar; nol fetch di semua jalur. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM(
  '<!doctype html><html><body><div id="wrap"></div><h1 id="title"></h1><button id="back"></button><button id="del"></button><button id="dots"></button><div id="mech"></div><nav id="bnav"></nav><button id="fab"></button><button id="fab-bnav"></button></body></html>',
  { url: 'http://localhost/' },
);
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
for (const k of ['Event', 'CustomEvent', 'Node', 'Element', 'HTMLElement', 'MouseEvent', 'KeyboardEvent', 'InputEvent', 'FormData']) {
  if (dom.window[k]) globalThis[k] = dom.window[k];
}

let panggilanFetch = 0;
globalThis.fetch = async () => { panggilanFetch += 1; throw new Error('jaringan dimatikan untuk uji 23.7'); };

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
const q = V ? `?v=${V}` : '';

const { jalankanTool, pilihKategoriToolRelevan } = await import(`../../docs/asisten/tools.js${q}`);
const routerMod = await import(`../../docs/core/router.js${q}`);
const { registerViews } = routerMod;
const { modeSekarang } = await import(`../../docs/core/theme.js${q}`);
const { bahasaSekarang } = await import(`../../docs/core/i18n.js${q}`);
const { daftarKartuQr, kunciBrankasQr, kunciLagiBrankasQr, hapusKunciBrankasQr, qrTerkunci } = await import(`../../docs/qr/simpan.js${q}`);

console.log('=== UJI 23.7: KONTRAK INTEGRASI SISTEM & SISA DOMAIN ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

/* U1 — Navigasi jujur + sukses terverifikasi. */
await uji('1. Navigasi: tak dikenal/gagal dibuka ditolak; yang terbuka terverifikasi', async () => {
  const asing = await jalankanTool('navigasi_buka', { layar: 'tidak-ada-xyz' });
  assert.equal(asing.ok, false);
  assert.ok(asing.teks.includes('tidak dikenal'), asing.teks);

  const macet = await jalankanTool('navigasi_buka', { layar: 'musik' });
  assert.equal(macet.ok, false, 'tanpa view terdaftar, klaim membuka layar adalah palsu');
  assert.ok(macet.teks.includes('tidak dapat dibuka'), macet.teks);

  registerViews({ musik: () => '<p>layar musik uji</p>', home: () => '<p>beranda uji</p>' }, { musik: 'Musik', home: 'Beranda' }, {});
  const buka = await jalankanTool('navigasi_buka', { layar: 'musik' });
  assert.equal(buka.ok, true, buka.teks);
  assert.equal(routerMod.cur, 'musik', 'router benar-benar berpindah');
});

/* U2 — Tema & bahasa. */
await uji('2. Tema/bahasa tak dikenal ditolak tanpa mengubah; yang sah diterapkan', async () => {
  const temaAwal = modeSekarang();
  const temaAneh = await jalankanTool('sistem_tema', { mode: 'biru' });
  assert.equal(temaAneh.ok, false);
  assert.ok(temaAneh.teks.includes('tidak dikenal'), temaAneh.teks);
  assert.equal(modeSekarang(), temaAwal, 'tema tidak berubah oleh mode tak dikenal');

  const gelap = await jalankanTool('sistem_tema', { mode: 'dark' });
  assert.equal(gelap.ok, true, gelap.teks);
  assert.equal(modeSekarang(), 'dark');
  const terang = await jalankanTool('sistem_tema', { mode: 'light' });
  assert.equal(terang.ok, true);
  assert.equal(modeSekarang(), 'light');

  const bahasaAneh = await jalankanTool('sistem_bahasa', { bahasa: 'xx' });
  assert.equal(bahasaAneh.ok, false);
  assert.ok(bahasaAneh.teks.includes('tidak dikenal'), bahasaAneh.teks);

  const inggris = await jalankanTool('sistem_bahasa', { bahasa: 'en' });
  assert.equal(inggris.ok, true, inggris.teks);
  assert.equal(bahasaSekarang(), 'en');
  const balik = await jalankanTool('sistem_bahasa', { bahasa: 'id' });
  assert.equal(balik.ok, true, balik.teks);
  assert.equal(bahasaSekarang(), 'id');
});

/* U3 — Kalkulator. */
await uji('3. Kalkulator: mode tak dikenal ditolak; matematika/statistik/json sah', async () => {
  const aneh = await jalankanTool('hitung_presisi', { mode: 'ngawur', ekspresi: '2+2' });
  assert.equal(aneh.ok, false);
  assert.ok(aneh.teks.includes('tidak dikenal'), aneh.teks);

  const polos = await jalankanTool('kalkulator', { ekspresi: '2+3*4' });
  assert.equal(polos.ok, true, polos.teks);
  assert.equal(Number(polos.hasil), 14);

  const rusak = await jalankanTool('kalkulator', { ekspresi: 'abc++' });
  assert.equal(rusak.ok, false);

  const stat = await jalankanTool('hitung_presisi', { mode: 'statistik', ekspresi: '1 2 3' });
  assert.equal(stat.ok, true, stat.teks);
  assert.ok(stat.teks.includes('n=3'), stat.teks);

  const json = await jalankanTool('hitung_presisi', { mode: 'json', teks: '{"a":1}' });
  assert.equal(json.ok, true, json.teks);
  assert.ok(json.teks.includes('JSON valid'), json.teks);
});

/* U4 — QR. */
await uji('4. QR: kosong ditolak; kartu saat terkunci dinyatakan gagal; riwayat jujur', async () => {
  const kosong = await jalankanTool('qr_buat', { isi: '   ' });
  assert.equal(kosong.ok, false);

  const buat = await jalankanTool('qr_buat', { isi: 'https://example.com/uji-237', judul: 'Uji 23.7', simpanKartu: true });
  assert.equal(buat.ok, true, buat.teks);
  assert.ok(buat.teks.includes('disimpan ke Kartu'), buat.teks);
  assert.ok(daftarKartuQr().some(k => k.judul === 'Uji 23.7'), 'kartu harus benar-benar terdaftar');

  const SANDI = 'sandi-uji-237-qr';
  await kunciBrankasQr(SANDI);
  kunciLagiBrankasQr();
  assert.equal(qrTerkunci(), true);
  const saatKunci = await jalankanTool('qr_buat', { isi: 'https://example.com/terkunci', simpanKartu: true });
  assert.equal(saatKunci.ok, true, 'QR tetap bisa dibuat');
  assert.ok(saatKunci.teks.includes('tidak disimpan'), `kartu gagal simpan harus dinyatakan: ${saatKunci.teks}`);
  const riwayatKunci = await jalankanTool('qr_riwayat_cari', { kueri: 'uji' });
  assert.equal(riwayatKunci.ok, false);
  assert.ok(riwayatKunci.teks.includes('terkunci'), riwayatKunci.teks);
  await hapusKunciBrankasQr(SANDI);

  const riwayatKosong = await jalankanTool('qr_riwayat_cari', { kueri: 'tidak-ada-cocok-xyz' });
  assert.equal(riwayatKosong.ok, true);
  assert.ok(riwayatKosong.teks.includes('Belum ada riwayat'), riwayatKosong.teks);
});

/* U5 — Dokumen & Rekaman jujur. */
await uji('5. Dokumen & Rekaman: ringkasan kosong dinyatakan apa adanya', async () => {
  const dok = await jalankanTool('dokumen_ringkas', {});
  assert.equal(dok.ok, true, dok.teks);
  assert.ok(dok.teks.includes('Document Scanner'), dok.teks);

  const cariDok = await jalankanTool('dokumen_cari', { kueri: 'tidak-ada-dokumen-xyz' });
  assert.equal(cariDok.ok, true);
  assert.ok(cariDok.teks.includes('Belum ada dokumen'), cariDok.teks);

  const rek = await jalankanTool('rekaman_ringkas', {});
  assert.equal(rek.ok, true, rek.teks);
  assert.ok(rek.teks.includes('Voice Recorder'), rek.teks);
  assert.ok(Number.isFinite(rek.data.jumlah));
});

/* U6 — Konteks + offline. */
await uji('6. Konteks sistem/kreatif terpilih; nol fetch di semua jalur 23.7', async () => {
  assert.ok(pilihKategoriToolRelevan('buka pengaturan dong', '').has('sistem'));
  assert.ok(pilihKategoriToolRelevan('hitung 2+2', '').has('sistem'));
  assert.ok(pilihKategoriToolRelevan('', 'dokumen').has('kreatif'));
  assert.equal(panggilanFetch, 0, 'jalur sisa domain tidak boleh menyentuh jaringan');
});

console.log(`\n=== SELESAI: ${lulus}/6 UJI 23.7 LULUS ===`);
