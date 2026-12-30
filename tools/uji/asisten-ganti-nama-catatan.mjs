/* Uji Tahap 22.5 — Ganti nama/judul catatan dari chat:
   1. (ubah|ganti) [nama|judul] catatan <lama> (menjadi|jadi|ke|dengan) <baru>
      membentuk pratinjau presisi yang sama; judul TIDAK berubah sebelum
      konfirmasi, blok tidak pernah tersentuh.
   2. Siklus penuh: terapkan → urungkan → ulangi perubahan, dengan guard
      versi JSON utuh (termasuk title+updatedAt) di setiap arah.
   3. Riwayat 22.3 mencatat baris "~ Judul: lama → baru" pada terapkan,
      urungkan, dan ulangi — transit tidak pernah berdusta diam.
   4. Kejujuran: nama sama, nama baru sudah dipakai, judul lama tak dikenal/
      ganda/terkunci semuanya ditolak tanpa pratinjau dan tanpa bocoran. */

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
const { barisPerubahanJudul, resetRiwayatCatatanUntukUji } = await import(`../../docs/asisten/riwayat-catatan.js${q}`);
const { bersihkanKonfirmasiMemori, bersihkanKlarifikasiAgen } = await import(`../../docs/asisten/klarifikasi.js${q}`);
const { kosongkanKonteksKerja } = await import(`../../docs/asisten/konteks-kerja.js${q}`);
const { prosesPesanHybrid } = await import(`../../docs/asisten/router-otak.js${q}`);

console.log('=== UJI 22.5: GANTI NAMA CATATAN ===');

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
  buatSesiBaru('Sesi uji 22.5');
}

const para = t => makeBlock({ type: 'paragraph', content: esc(t) });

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

/* G0 — Varian berkutip: pratinjau tidak mengubah apa pun; terapkan mengubah judul saja. */
await uji('0. Varian berkutip: pratinjau jujur, terapkan hanya judul', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  batalkanDrafAktif();
  const rencana = rencanaEdit('Ubah judul catatan "Belanja" menjadi "Belanjaan"', [], null);
  assert.ok(rencana?.konfirmasi?.args?.token, JSON.stringify(rencana)?.slice(0, 200));
  assert.ok(rencana.teks.includes('Belanja → Belanjaan'), `kepala pratinjau: ${rencana.teks}`);
  assert.equal(n.title, 'Belanja', 'judul tidak berubah sebelum konfirmasi');
  const res = await terapkanEdit(rencana.konfirmasi.args.token, catatUndoAgen);
  assert.equal(res.ok, true, res.teks);
  assert.equal(n.title, 'Belanjaan');
  assert.deepEqual(n.blocks.map(b => b.content), ['Susu', 'Roti'], 'blok tidak tersentuh');
});

/* G1 — Varian polos. */
await uji('1. Varian polos (ganti nama … jadi …) teraplikasi', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu')]);
  await terapkanEditUji('Ganti nama catatan Belanja jadi Belanjaan');
  assert.equal(n.title, 'Belanjaan');
  assert.deepEqual(n.blocks.map(b => b.content), ['Susu']);
});

/* G2 — Siklus undo/redo dari chat. */
await uji('2. Urungkan mengembalikan judul lama; ulangi memasang yang baru lagi', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu')]);
  await terapkanEditUji('Ganti nama catatan Belanja jadi Belanjaan');
  assert.equal(n.title, 'Belanjaan');
  const undo = await prosesPesanHybrid('urungkan');
  assert.match(undo.teks, /Belanja/);
  assert.equal(n.title, 'Belanja');
  const redo = await prosesPesanHybrid('ulangi perubahan');
  assert.match(redo.teks, /Belanjaan|diterapkan ulang/);
  assert.equal(n.title, 'Belanjaan');
});

/* G3 — Riwayat mencatat garis judul di semua transit. */
await uji('3. Riwayat sesi memuat baris ~ Judul pada terapkan & urungkan', async () => {
  await siapkan();
  await tanam('Belanja', [para('Susu')]);
  await terapkanEditUji('Ganti nama catatan Belanja jadi Belanjaan');
  const r1 = await prosesPesanHybrid('apa yang berubah di catatan Belanjaan?');
  assert.ok(r1.teks.includes('~ Judul: Belanja → Belanjaan'), `digest terapkan: ${r1.teks}`);
  await prosesPesanHybrid('urungkan');
  const r2 = await prosesPesanHybrid('apa yang berubah di catatan Belanja?');
  assert.ok(r2.teks.includes('~ Judul: Belanjaan → Belanja'), `digest urungkan: ${r2.teks}`);
});

/* G4 — Penolakan jujur tanpa pratinjau. */
await uji('4. Nama sama / sudah dipakai / tak dikenal / ganda — semua ditolak', async () => {
  await siapkan();
  const a = await tanam('Belanja', [para('Susu')]);
  await tanam('Belanjaan', [para('Lain')]);
  const kasus = [
    'Ganti nama catatan Belanja jadi Belanja',
    'Ganti nama catatan Belanja jadi belanja',
    'Ganti nama catatan Belanja jadi Belanjaan',
    'Ganti nama catatan TidakAdaZZ jadi Apa',
  ];
  for (const p of kasus) {
    batalkanDrafAktif();
    const r = rencanaEdit(p, [], null);
    assert.ok(!r?.konfirmasi, `${p} tidak boleh berpratinjau: ${JSON.stringify(r)?.slice(0, 160)}`);
  }
  assert.equal(a.title, 'Belanja', 'tidak ada yang berubah');

  await siapkan();
  const g1 = await tanam('Ganda', [para('satu')]);
  const g2 = await tanam('Ganda', [para('dua')]);
  batalkanDrafAktif();
  const rg = rencanaEdit('Ganti nama catatan Ganda jadi Baru', [], null);
  assert.ok(!rg?.konfirmasi, 'judul ganda tidak boleh ditebak');
  assert.equal(g1.title, 'Ganda');
  assert.equal(g2.title, 'Ganda');
});

/* G5 — Terkunci tidak bocor dan tidak terganti. */
await uji('5. Catatan terkunci: ditolak, judul & isi tak bocor', async () => {
  await siapkan();
  const terkunci = await tanam('RahasiaKu', [para('RAHASIAXXX')]);
  terkunci.locked = true;
  batalkanDrafAktif();
  const r = rencanaEdit('Ganti nama catatan RahasiaKu jadi Baru', [], null);
  assert.ok(!r?.konfirmasi, JSON.stringify(r)?.slice(0, 160));
  assert.ok(!JSON.stringify(r).includes('RAHASIAXXX'), 'isi terkunci tidak bocor');
  assert.equal(terkunci.title, 'RahasiaKu');
});

/* G6 — Guard versi: mutasi setelah pratinjau membatalkan penerapan. */
await uji('6. Catatan berubah setelah pratinjau → penerapan ditolak, judul utuh', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu')]);
  batalkanDrafAktif();
  const rencana = rencanaEdit('Ganti nama catatan Belanja jadi Belanjaan', [], null);
  assert.ok(rencana?.konfirmasi?.args?.token, JSON.stringify(rencana)?.slice(0, 200));
  n.updatedAt = n.updatedAt + 1000;
  await simpanTahan();
  const res = await terapkanEdit(rencana.konfirmasi.args.token, catatUndoAgen);
  assert.equal(res.ok, false, res.teks);
  assert.equal(n.title, 'Belanja');
});

/* G7 — Unit helper digest judul. */
await uji('7. barisPerubahanJudul: sama → kosong, beda → satu baris searah', async () => {
  assert.deepEqual(barisPerubahanJudul('A', 'A'), []);
  assert.deepEqual(barisPerubahanJudul('', 'B'), []);
  const b = barisPerubahanJudul('Belanja', 'Belanjaan');
  assert.equal(b.length, 1);
  assert.ok(b[0].includes('Belanja') && b[0].includes('Belanjaan'), b[0]);
});

console.log(`\n=== SELESAI: ${lulus}/8 UJI 22.5 LULUS ===`);
