/* Uji 23.6 — Kontrak Integrasi Tahap 23 untuk domain kreatif (Foto, Piksel, Zine, Renamer):
   1. Palet & resep foto: nilai tak dikenal dilaporkan jujur (memakai
      retro/sinematik), bukan diklaim sebagai yang diminta.
   2. Sprite: bentuk tak dikenal ditolak; sprite sah tersimpan nyata
      (terverifikasi terdaftar sebelum diklaim berhasil).
   3. Proyek piksel: buat multi-layer terverifikasi tersimpan; remap
      dengan proyekId tak ditemukan DITOLAK (tidak diam-diam memakai
      proyek lain); hex tak valid ditolak.
   4. Renamer: pipeline tanpa daftar berkas ditolak; pratinjau diff sah jalan.
   5. Zine: ringkas pada keadaan kosong bilang jujur belum ada proyek
      (bukan mengarang proyek aktif); buat draf lewat konfirmasi dan
      terverifikasi terdaftar sebelum diklaim.
   6. Konteks kreatif terpilih; nol fetch di semua jalur. */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="wrap"></div></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
for (const k of ['Event', 'CustomEvent', 'Node', 'Element', 'HTMLElement', 'MouseEvent', 'KeyboardEvent', 'InputEvent', 'FormData']) {
  if (dom.window[k]) globalThis[k] = dom.window[k];
}

let panggilanFetch = 0;
globalThis.fetch = async () => { panggilanFetch += 1; throw new Error('jaringan dimatikan untuk uji 23.6'); };

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)?.[1] || '';
const q = V ? `?v=${V}` : '';

const { jalankanTool, pilihKategoriToolRelevan } = await import(`../../docs/asisten/tools.js${q}`);

console.log('=== UJI 23.6: KONTRAK INTEGRASI DOMAIN KREATIF ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

/* U1 — Palet & foto jujur soal fallback. */
await uji('1. Tema/gaya tak dikenal dilaporkan jujur; yang dikenal diklaim benar', async () => {
  const palNyasar = await jalankanTool('piksel_palet_buat', { tema: 'ngawurxyz' });
  assert.equal(palNyasar.ok, true);
  assert.ok(palNyasar.teks.includes('retro') && palNyasar.teks.includes('tidak dikenal'), palNyasar.teks);

  const palSah = await jalankanTool('piksel_palet_buat', { tema: 'cyberpunk', warnaTambahan: '#ABCDEF' });
  assert.equal(palSah.ok, true);
  assert.ok(palSah.teks.includes('cyberpunk') && palSah.teks.includes('#FF2E93'), palSah.teks);
  assert.ok(!palSah.teks.includes('tidak dikenal'), palSah.teks);

  const fotoNyasar = await jalankanTool('foto_preset_rekomendasi', { gaya: 'ngawur' });
  assert.equal(fotoNyasar.ok, true);
  assert.ok(fotoNyasar.teks.includes('sinematik') && fotoNyasar.teks.includes('tidak dikenal'), fotoNyasar.teks);

  const fotoSah = await jalankanTool('foto_preset_rekomendasi', { gaya: 'kodak' });
  assert.equal(fotoSah.ok, true);
  assert.ok(fotoSah.teks.includes('kodak') && !fotoSah.teks.includes('tidak dikenal'), fotoSah.teks);
});

/* U2 — Sprite. */
await uji('2. Sprite: bentuk tak dikenal ditolak; yang sah dibuat & tersimpan', async () => {
  const roket = await jalankanTool('piksel_sprite_buat', { bentuk: 'roket', nama: 'Roket Uji' });
  assert.equal(roket.ok, false, 'bentuk tak dikenal tidak boleh diam-diam menjadi hati');
  assert.ok(roket.teks.includes('tidak dikenal'), roket.teks);

  const spr = await jalankanTool('piksel_sprite_buat', { bentuk: 'bintang', nama: 'Bintang Uji 23.6', warnaUtama: '#FFD700' });
  assert.equal(spr.ok, true, spr.teks);
  assert.ok(spr.teks.includes('Bintang Uji 23.6') && spr.teks.includes('bintang'), spr.teks);
});

/* U3 — Proyek piksel & remap. */
await uji('3. Proyek multi-layer tersimpan; remap proyek tak ada & hex rusak ditolak', async () => {
  const buat = await jalankanTool('piksel_proyek_lanjut', { aksi: 'buat_multilayer', nama: 'Kanvas Uji 23.6', ukuran: 24, layers: 'Latar,Garis' });
  assert.equal(buat.ok, true, buat.teks);
  assert.equal(buat.data.layers.length, 2, JSON.stringify(buat.data));

  const nyasar = await jalankanTool('piksel_proyek_lanjut', { aksi: 'remap_palet', proyekId: 'tidak-ada-xyz', warnaDari: '#FF0000', warnaKe: '#00FF00' });
  assert.equal(nyasar.ok, false, 'proyekId eksplisit yang tak ditemukan tidak boleh jatuh ke proyek lain');
  assert.ok(nyasar.teks.includes('tidak ditemukan'), nyasar.teks);

  const hexRusak = await jalankanTool('piksel_proyek_lanjut', { aksi: 'remap_palet', warnaDari: 'merah', warnaKe: '#00FF00' });
  assert.equal(hexRusak.ok, false);
  assert.ok(hexRusak.teks.includes('#RRGGBB'), hexRusak.teks);

  const remap = await jalankanTool('piksel_proyek_lanjut', { aksi: 'remap_palet', proyekId: buat.data.id, warnaDari: '#FF0000', warnaKe: '#00FF00' });
  assert.equal(remap.ok, true, remap.teks);
  assert.ok(remap.teks.includes('0 piksel diperbarui'), `jumlah berubah harus dinyatakan apa adanya: ${remap.teks}`);

  const aksiAneh = await jalankanTool('piksel_proyek_lanjut', { aksi: 'ledakkan' });
  assert.equal(aksiAneh.ok, false);
});

/* U4 — Renamer. */
await uji('4. Renamer: daftar kosong ditolak; pratinjau pola & pipeline jalan jujur', async () => {
  const kosong = await jalankanTool('renamer_pipeline_pro', { daftarNama: '' });
  assert.equal(kosong.ok, false);
  assert.ok(kosong.teks.includes('daftarNama'), kosong.teks);

  const pipa = await jalankanTool('renamer_pipeline_pro', { daftarNama: 'IMG A.jpg, B.jpg', awalan: 'Liburan_' });
  assert.equal(pipa.ok, true, pipa.teks);
  assert.ok(pipa.teks.includes('Liburan_'), pipa.teks);

  const pola = await jalankanTool('renamer_pola_buat', { prefix: 'Liburan_' });
  assert.equal(pola.ok, true);
  assert.ok(pola.teks.includes('Liburan_IMG_202601_001.jpg'), pola.teks);
});

/* U5 — Zine. */
await uji('5. Zine: kosong jujur; buat draf lewat konfirmasi & terverifikasi', async () => {
  localStorage.removeItem('hara.v1.zine');
  const kosong = await jalankanTool('zine_ringkas', {});
  assert.equal(kosong.ok, true);
  assert.ok(kosong.teks.includes('Belum ada proyek'), kosong.teks);

  const gerbang = await jalankanTool('zine_buat_skrip', { judul: 'Zine Uji 23.6', naskah: 'Panel pembuka di stasiun pagi.' });
  assert.equal(gerbang.butuhKonfirmasi, true, 'buat draf zine wajib konfirmasi');

  const buat = await jalankanTool('zine_buat_skrip', { judul: 'Zine Uji 23.6', naskah: 'Panel pembuka di stasiun pagi.' }, { sudahKonfirmasi: true });
  assert.equal(buat.ok, true, buat.teks);
  assert.ok(buat.teks.includes('Zine Uji 23.6'), buat.teks);

  const ringkas = await jalankanTool('zine_ringkas', {});
  assert.equal(ringkas.ok, true);
  assert.ok(ringkas.teks.includes('Zine Uji 23.6'), ringkas.teks);
});

/* U6 — Konteks + offline. */
await uji('6. Konteks kreatif terpilih dari pesan & layar; nol fetch', async () => {
  assert.ok(pilihKategoriToolRelevan('buatkan palet piksel biru', '').has('kreatif'));
  assert.ok(pilihKategoriToolRelevan('', 'pixel').has('kreatif'));
  assert.ok(pilihKategoriToolRelevan('ganti nama massal berkas', '').has('kreatif'));
  assert.equal(panggilanFetch, 0, 'jalur domain kreatif tidak boleh menyentuh jaringan');
});

console.log(`\n=== SELESAI: ${lulus}/6 UJI 23.6 LULUS ===`);
