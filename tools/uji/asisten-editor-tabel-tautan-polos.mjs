/* Uji Tahap 22.8 — Tabel & tautan tanpa kutip:
   1. Ubah sel (kolom + kunci baris), tambah baris/kolom, ubah tautan &
      label tautan menerima bentuk polos maupun berkutip — seluruh validasi
      lama utuh: tepat satu tabel dalam ruang lingkup, header/kunci unik,
      sel rumus tidak pernah ditimpa, URL harus HTTP/HTTPS aman.
   2. Kunci semantik: "tambahkan kolom/baris …" polos mengubah TABEL,
      bukan menyisipkan paragraf teks (jalur langkahPolos tidak boleh
      menelan perintah tabel).
   3. Penolakan jujur: kolom/baris tak dikenal, kunci duplikat, dua tabel,
      URL tidak aman, dan nilai rumus semuanya tanpa pratinjau. */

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

const { buatSesiBaru, resetCacheAsisten } = await import(`../../docs/asisten/simpan.js${q}`);
const { resetCacheMemori } = await import(`../../docs/asisten/memori.js${q}`);
const { state, simpanTahan } = await import(`../../docs/core/store.js${q}`);
const { makeNote, makeBlock } = await import(`../../docs/notes/note-model.js${q}`);
const { esc } = await import(`../../docs/core/dom.js${q}`);
const { rencanaEdit, terapkanEdit, batalkanDrafAktif } = await import(`../../docs/asisten/edit-presisi.js${q}`);
const { catatUndoAgen, resetStackUndoRedoUntukUji } = await import(`../../docs/asisten/tools.js${q}`);
const { resetRiwayatCatatanUntukUji } = await import(`../../docs/asisten/riwayat-catatan.js${q}`);
const { bersihkanKonfirmasiMemori, bersihkanKlarifikasiAgen } = await import(`../../docs/asisten/klarifikasi.js${q}`);
const { kosongkanKonteksKerja } = await import(`../../docs/asisten/konteks-kerja.js${q}`);

console.log('=== UJI 22.8: TABEL & TAUTAN TANPA KUTIP ===');

let lulus = 0;
async function uji(nama, fn) {
  await fn();
  lulus += 1;
  console.log(`  OK  ${nama}`);
}

async function siapkan() {
  localStorage.clear();
  resetCacheMemori();
  resetCacheAsisten();
  resetStackUndoRedoUntukUji();
  resetRiwayatCatatanUntukUji();
  bersihkanKonfirmasiMemori();
  bersihkanKlarifikasiAgen();
  kosongkanKonteksKerja();
  batalkanDrafAktif();
  state.notes.length = 0;
  buatSesiBaru('Sesi uji 22.8');
}

const para = t => makeBlock({ type: 'paragraph', content: esc(t) });
const bag = t => makeBlock({ type: 'heading', content: esc(t) });
const tabel = rows => makeBlock({ type: 'table', meta: { rows } });
const paraTautan = () => makeBlock({ type: 'paragraph', content: 'Lihat <a href="https://contoh.id/a">situs</a> ya' });
const dasar = () => [bag('Dapur'), tabel([['Nama', 'Harga'], ['Susu', '4000'], ['Roti', '3000']]), paraTautan()];

async function tanam(judul, blocks) {
  const n = makeNote({ title: judul, blocks });
  state.notes.unshift(n);
  await simpanTahan();
  return n;
}
async function terapkanEditUji(pesan) {
  batalkanDrafAktif();
  const rencana = rencanaEdit(pesan, [], null);
  assert.ok(rencana?.konfirmasi?.args?.token, `pratinjau harus terbentuk: ${JSON.stringify(rencana)?.slice(0, 240)}`);
  const res = await terapkanEdit(rencana.konfirmasi.args.token, catatUndoAgen);
  assert.equal(res.ok, true, `edit harus teraplikasi: ${res.teks}`);
  return res;
}
function rencanaSaja(pesan) {
  batalkanDrafAktif();
  return rencanaEdit(pesan, [], null);
}
const barisTabel = n => n.blocks.find(b => b.type === 'table').meta.rows;

/* T0 — Kontrol berkutip. */
await uji('0. Ubah sel berkutip (kontrol) teraplikasi', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah kolom "Harga" baris "Susu" menjadi "4500"');
  assert.equal(barisTabel(n)[1][1], '4500', JSON.stringify(barisTabel(n)));
});

/* T1 — Sel polos, termasuk nama kolom multi-kata. */
await uji('1. Ubah sel polos teraplikasi, kolom multi-kata aman', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah kolom Harga baris Susu menjadi 4500');
  assert.equal(barisTabel(n)[1][1], '4500');

  await siapkan();
  const m = await tanam('Belanja', [tabel([['Nama', 'Harga Satuan'], ['Susu', '4000']])]);
  await terapkanEditUji('Di catatan Belanja, ubah kolom Harga Satuan baris Susu menjadi 4500');
  assert.equal(barisTabel(m)[1][1], '4500');
});

/* T2 — Tambah kolom/baris polos mengubah tabel, BUKAN paragraf. */
await uji('2. Tambahkan kolom/baris polos mengubah tabel (bukan paragraf)', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, tambahkan kolom Stok');
  const rows = barisTabel(n);
  assert.deepEqual(rows[0], ['Nama', 'Harga', 'Stok'], JSON.stringify(rows));
  assert.ok(rows.every(r => r.length === 3), 'semua baris ikut lebar baru');
  assert.ok(!n.blocks.some(b => b.content === 'kolom Stok'), 'tidak ada paragraf teks lahir dari perintah kolom');

  await siapkan();
  const m = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, tambahkan baris Telur|9000');
  assert.deepEqual(barisTabel(m).at(-1), ['Telur', '9000']);
  assert.ok(!m.blocks.some(b => b.content === 'baris Telur|9000'), 'tidak ada paragraf teks lahir dari perintah baris');
});

/* T3 — Penolakan tabel: tak dikenal, duplikat, rumus, dua tabel. */
await uji('3. Sel/kolom/baris tak dikenal & duplikat ditolak', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  const kasus = [
    'Di catatan Belanja, ubah kolom Warna baris Susu menjadi 4500',
    'Di catatan Belanja, ubah kolom Harga baris Keju menjadi 4500',
    'Di catatan Belanja, tambahkan kolom Harga',
    'Di catatan Belanja, tambahkan baris Susu|1000',
    'Di catatan Belanja, ubah kolom Harga baris Susu menjadi =B2+B3',
  ];
  for (const p of kasus) {
    const r = rencanaSaja(p);
    assert.ok(!r?.konfirmasi, `${p} tidak boleh berpratinjau: ${JSON.stringify(r)?.slice(0, 160)}`);
  }
  assert.deepEqual(barisTabel(n), [['Nama', 'Harga'], ['Susu', '4000'], ['Roti', '3000']], 'tabel utuh tak berubah');

  await siapkan();
  const m = await tanam('Belanja', [tabel([['Nama', 'Harga'], ['Susu', '=4000']])]);
  const r2 = rencanaSaja('Di catatan Belanja, ubah kolom Harga baris Susu menjadi 4500');
  assert.ok(!r2?.konfirmasi, 'sel rumus tidak boleh ditimpa');

  await siapkan();
  const k = await tanam('Belanja', [tabel([['Nama', 'Harga'], ['Susu', '4000']]), tabel([['Nama', 'Harga'], ['Roti', '3000']])]);
  const r3 = rencanaSaja('Di catatan Belanja, ubah kolom Harga baris Susu menjadi 4500');
  assert.ok(!r3?.konfirmasi, 'dua tabel dalam ruang lingkup tidak boleh ditebak');
});

/* T4 — Tautan berkutip & polos; label polos. */
await uji('4. Ubah tautan berkutip lalu polos; ubah label polos', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah tautan "https://contoh.id/a" menjadi "https://contoh.id/b"');
  assert.ok(n.blocks[2].content.includes('href="https://contoh.id/b"'), n.blocks[2].content);

  await siapkan();
  const m = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah tautan https://contoh.id/a menjadi https://contoh.id/b');
  assert.ok(m.blocks[2].content.includes('href="https://contoh.id/b"'), m.blocks[2].content);

  await siapkan();
  const k = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah label tautan https://contoh.id/a menjadi Situs Baru');
  assert.ok(k.blocks[2].content.includes('>Situs Baru<'), k.blocks[2].content);
  assert.ok(k.blocks[2].content.includes('href="https://contoh.id/a"'), 'href tidak berubah saat label diganti');
});

/* T5 — URL tidak aman & sumber bukan URL ditolak. */
await uji('5. URL tidak aman dan sumber bukan URL ditolak', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  const kasus = [
    'Di catatan Belanja, ubah tautan https://contoh.id/a menjadi javascript:alert(1)',
    'Di catatan Belanja, ubah tautan contoh menjadi https://contoh.id/b',
    'Di catatan Belanja, ubah tautan https://tidakada.example/x menjadi https://contoh.id/b',
  ];
  for (const p of kasus) {
    const r = rencanaSaja(p);
    assert.ok(!r?.konfirmasi, `${p} tidak boleh berpratinjau: ${JSON.stringify(r)?.slice(0, 160)}`);
  }
  assert.ok(n.blocks[2].content.includes('href="https://contoh.id/a"'), 'tautan asal utuh');
});

/* T6 — Campuran: sel polos + tambah polos dalam satu pratinjau. */
await uji('6. Ubah sel polos lalu tambahkan gula dalam satu rencana', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah kolom Harga baris Susu menjadi 4500 lalu tambahkan gula');
  assert.equal(barisTabel(n)[1][1], '4500');
  assert.ok(n.blocks.some(b => b.content === 'gula'), n.blocks.map(b => b.content).join('|'));
});

console.log(`\n=== SELESAI: ${lulus}/7 UJI 22.8 LULUS ===`);
