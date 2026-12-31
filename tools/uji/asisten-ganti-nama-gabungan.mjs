/* Uji Tahap 22.10 — Gabungan judul + blok dalam satu pratinjau presisi:
   1. Ganti nama (segmen rename) di awal/akhir daftar operasi frame, atau
      bentuk "ganti nama … lalu <langkah>" di awal pesan, teraplikasi
      BERSAMAAN dengan operasi bloknya dalam satu konfirmasi atomik.
   2. Undo/redo/pratinjau/riwayat memperlakukan judul+blok sebagai satu
      snapshot versi yang sama (22.5): undo memulihkan keduanya, digest
      memuat baris ~ Judul DAN baris blok.
   3. Kejujuran: judul baru tak sah atau langkah blok tak sah menolak
      SELURUH pesan — judul tidak berubah setengah jalan; ekor "lalu …"
      tidak pernah lagi tertelan sebagai judul polos yang absurd. */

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
const { prosesPesanHybrid } = await import(`../../docs/asisten/router-otak.js${q}`);

console.log('=== UJI 22.10: GANTI NAMA + BLOK SATU PRATINJAU ===');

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
  buatSesiBaru('Sesi uji 22.10');
}

const para = t => makeBlock({ type: 'paragraph', content: esc(t) });
const bag = t => makeBlock({ type: 'heading', content: esc(t) });
const dasar = () => [bag('Dapur'), para('Susu'), para('Roti')];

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
const isi = n => n.blocks.map(b => b.content);

/* G0 — Rename di depan pesan + langkah blok: satu pratinjau, dua efek. */
await uji('0. Rename-depan polos + ubah blok teraplikasi bersamaan', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  batalkanDrafAktif();
  const rencana = rencanaEdit('Ganti nama catatan Belanja jadi Belanjaan lalu ubah Susu menjadi Kopi', [], null);
  assert.ok(rencana?.konfirmasi?.args?.token, JSON.stringify(rencana)?.slice(0, 200));
  assert.ok(rencana.teks.includes('Belanja → Belanjaan'), `kepala: ${rencana.teks.split('\n')[0]}`);
  assert.equal(n.title, 'Belanja', 'judul belum berubah sebelum konfirmasi');
  const res = await terapkanEdit(rencana.konfirmasi.args.token, catatUndoAgen);
  assert.equal(res.ok, true, res.teks);
  assert.equal(n.title, 'Belanjaan');
  assert.ok(isi(n).includes('Kopi') && !isi(n).includes('Susu'), isi(n).join('|'));
});

/* G1 — Rename berkutip di depan + hapus. */
await uji('1. Rename berkutip + hapus Roti teraplikasi bersamaan', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Ubah judul catatan "Belanja" menjadi "Belanjaan" lalu hapus Roti');
  assert.equal(n.title, 'Belanjaan');
  assert.ok(!isi(n).includes('Roti') && isi(n).includes('Susu'), isi(n).join('|'));
});

/* G2 — Segmen rename di dalam frame: awal, akhir, dan berkutip. */
await uji('2. Segmen rename dalam frame (awal/akhir/berkutip) teraplikasi', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ganti nama jadi Belanjaan lalu ubah Susu menjadi Kopi');
  assert.equal(n.title, 'Belanjaan');
  assert.ok(isi(n).includes('Kopi'), isi(n).join('|'));

  await siapkan();
  const m = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah Susu menjadi Kopi lalu ganti nama jadi Belanjaan');
  assert.equal(m.title, 'Belanjaan');
  assert.ok(isi(m).includes('Kopi'), isi(m).join('|'));

  await siapkan();
  const k = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ganti nama jadi "Belanjaan Baru" lalu tambahkan gula');
  assert.equal(k.title, 'Belanjaan Baru');
  assert.ok(isi(k).includes('gula'), isi(k).join('|'));
});

/* G3 — Frame hanya segmen rename: rename murni lewat frame. */
await uji('3. Frame hanya ganti nama → rename murni, blok utuh', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ganti nama jadi Belanjaan');
  assert.equal(n.title, 'Belanjaan');
  assert.deepEqual(isi(n), ['Dapur', 'Susu', 'Roti']);
});

/* G4 — Undo/redo gabungan dari chat memulihkan keduanya. */
await uji('4. Urungkan & ulangi gabungan memulihkan judul dan blok', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Ganti nama catatan Belanja jadi Belanjaan lalu ubah Susu menjadi Kopi');
  assert.equal(n.title, 'Belanjaan');
  await prosesPesanHybrid('urungkan');
  assert.equal(n.title, 'Belanja');
  assert.ok(isi(n).includes('Susu') && !isi(n).includes('Kopi'), isi(n).join('|'));
  await prosesPesanHybrid('ulangi perubahan');
  assert.equal(n.title, 'Belanjaan');
  assert.ok(isi(n).includes('Kopi') && !isi(n).includes('Susu'), isi(n).join('|'));
});

/* G5 — Riwayat gabungan memuat baris judul dan baris blok. */
await uji('5. Riwayat sesi memuat ~ Judul dan −/+ blok sekaligus', async () => {
  await siapkan();
  await tanam('Belanja', dasar());
  await terapkanEditUji('Ganti nama catatan Belanja jadi Belanjaan lalu ubah Susu menjadi Kopi');
  const r = await prosesPesanHybrid('apa yang berubah di catatan Belanjaan?');
  assert.ok(r.teks.includes('~ Judul: Belanja → Belanjaan'), `baris judul: ${r.teks}`);
  assert.ok(r.teks.includes('Kopi') && r.teks.includes('Susu'), `baris blok: ${r.teks}`);
});

/* G6 — Atomik: judul tak sah atau langkah tak sah menolak semuanya. */
await uji('6. Judul duplikat / langkah ngaco menolak gabungan utuh', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await tanam('Belanjaan', [para('Lain')]);
  const r1 = rencanaSaja('Ganti nama catatan Belanja jadi Belanjaan lalu ubah Susu menjadi Kopi');
  assert.ok(!r1?.konfirmasi, JSON.stringify(r1)?.slice(0, 160));
  assert.equal(n.title, 'Belanja');
  assert.ok(isi(n).includes('Susu'), isi(n).join('|'));

  await siapkan();
  const m = await tanam('Belanja', dasar());
  const r2 = rencanaSaja('Ganti nama catatan Belanja jadi Belanjaan lalu ubah Hantu menjadi Kopi');
  assert.ok(!r2?.konfirmasi, JSON.stringify(r2)?.slice(0, 160));
  assert.equal(m.title, 'Belanja', 'judul tidak berubah setengah jalan');
  const r3 = rencanaSaja('Di catatan Belanja, ganti nama jadi Belanjaan lalu ubah Hantu menjadi Kopi');
  assert.ok(!r3?.konfirmasi, JSON.stringify(r3)?.slice(0, 160));
  assert.equal(m.title, 'Belanja');
});

/* G7 — Gabungan dalam ruang lingkup bagian. */
await uji('7. Frame bagian + rename + hapus dalam satu rencana', async () => {
  await siapkan();
  const n = await tanam('Belanja', [bag('Dapur'), para('Susu'), bag('Lain'), para('Susu')]);
  await terapkanEditUji('Di catatan Belanja bagian Dapur, ganti nama jadi Belanjaan lalu hapus Susu');
  assert.equal(n.title, 'Belanjaan');
  assert.equal(isi(n).filter(x => x === 'Susu').length, 1, 'hanya Susu dalam bagian Dapur yang terhapus');
});

console.log(`\n=== SELESAI: ${lulus}/8 UJI 22.10 LULUS ===`);
