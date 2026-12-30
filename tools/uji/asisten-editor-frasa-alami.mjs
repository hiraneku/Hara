/* Uji Tahap 22.4 — Frasa alami editor:
   1. Frame berkutip kanonis lama tetap bekerja persis seperti sebelumnya.
   2. Judul/isi/bagian tanpa kutip diterima di frame yang sama
      (ubah/ganti/hapus/pindah/salin/tambah/tebalkan/ganti tulisan) —
      hasil tetap lewat pratinjau, gerbang keunikan, versi & undo yang sama.
   3. Kata jenis (poin/tugas/checklist) menentukan tipe blok baru;
      bentuk posisi titik-dua polos ("di akhir catatan X: isi") menjadi paragraf.
   4. Ambiguitas tetap ditolak; ekor tak dikenal tetap galat;
      ganti nama catatan dari 22.5 hanya dibuktikan membentuk pratinjau di sini. */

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

console.log('=== UJI 22.4: FRASA ALAMI EDITOR ===');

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
  buatSesiBaru('Sesi uji 22.4');
}

const para = t => makeBlock({ type: 'paragraph', content: esc(t) });
const todo = (t, c = false) => makeBlock({ type: 'todo', content: esc(t), meta: { checked: c } });
const bag = t => makeBlock({ type: 'heading', content: esc(t) });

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
const isi = n => n.blocks.map(b => b.content);

/* F0 — Frame berkutip kanonis tidak berubah perilakunya. */
await uji('0. Bentuk berkutip lama tetap teraplikasi', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('di catatan "Belanja", ubah "Susu" menjadi "Kopi"');
  assert.ok(isi(n).includes('Kopi') && !isi(n).includes('Susu'), isi(n).join('|'));
});

/* F1 — Ganti & hapus tanpa kutip, preposisi & verba beragam. */
await uji('1. Ubah Susu jadi Kopi (polos) teraplikasi', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('Ubah Susu jadi Kopi di catatan Belanja');
  assert.ok(isi(n).includes('Kopi') && !isi(n).includes('Susu'), isi(n).join('|'));
});
await uji('2. Hapus baris Susu (polos) teraplikasi, baris lain utuh', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('Hapus baris Susu dari catatan Belanja');
  assert.ok(!isi(n).includes('Susu') && isi(n).includes('Roti'), isi(n).join('|'));
});

/* F2 — Tambah: berkutip, polos, kata jenis, posisi titik dua. */
await uji('3. Tambahkan "Gula" & gula polos sama-sama masuk', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu')]);
  await terapkanEditUji('Tambahkan "Gula" ke catatan Belanja');
  assert.ok(isi(n).includes('Gula'), isi(n).join('|'));
  await terapkanEditUji('Tambahkan garam ke catatan Belanja');
  assert.ok(isi(n).includes('garam'), isi(n).join('|'));
});
await uji('4. Kata jenis menentukan tipe: tugas→todo, poin→bullet di bagian', async () => {
  await siapkan();
  const n = await tanam('Belanja', [bag('Dapur'), para('Susu'), todo('Beli telur')]);
  await terapkanEditUji('Tambah tugas "Cuci piring" ke catatan Belanja');
  const t = n.blocks.find(b => b.type === 'todo' && b.content === 'Cuci piring');
  assert.ok(t && t.meta?.checked === false, JSON.stringify(n.blocks.map(b => b.type + ':' + b.content)));
  await terapkanEditUji('Tambah poin gula di catatan Belanja bagian Dapur');
  assert.ok(n.blocks.some(b => b.type === 'bullet' && b.content === 'gula'), JSON.stringify(n.blocks.map(b => b.type + ':' + b.content)));
});
await uji('5. Posisi titik dua polos: di akhir & di awal catatan', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('Tambahkan di akhir catatan Belanja: Telur');
  assert.equal(n.blocks.at(-1).content, 'Telur', isi(n).join('|'));
  await terapkanEditUji('Sisipkan kopi di awal catatan Belanja');
  assert.equal(n.blocks[0].content, 'kopi', isi(n).join('|'));
});
await uji('6. Frame-depan polos & prefiks edit catatan', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('Di catatan Belanja, tambahkan roti');
  assert.ok(isi(n).includes('roti'), isi(n).join('|'));
  await terapkanEditUji('Edit catatan Belanja: ganti Susu menjadi Kopi');
  assert.ok(isi(n).includes('Kopi') && !isi(n).includes('Susu'), isi(n).join('|'));
});

/* F3 — Format & teks substring tanpa kutip. */
await uji('7. Tebalkan kata Susu polos membungkus <b>', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('Tebalkan kata Susu di catatan Belanja');
  assert.ok(n.blocks.some(b => b.content.includes('<b>Susu</b>')), isi(n).join('|'));
});
await uji('8. Ganti tulisan Susu dengan Kopi mengganti substring', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('Ganti tulisan Susu dengan Kopi di catatan Belanja');
  assert.ok(isi(n).includes('Kopi') && !isi(n).includes('Susu'), isi(n).join('|'));
});

/* F4 — Operasi masal terbatas & salin baris. */
await uji('9. Hapus semua checklist menghapus todo, paragraf utuh', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), todo('A'), todo('B', true), para('Roti')]);
  await terapkanEditUji('Hapus semua checklist di catatan Belanja');
  assert.ok(!n.blocks.some(b => b.type === 'todo'), JSON.stringify(n.blocks.map(b => b.type)));
  assert.ok(isi(n).includes('Susu') && isi(n).includes('Roti'), isi(n).join('|'));
});
await uji('10. Salin baris menduplikasi paragraf persis satu', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('Salin baris "Susu" di catatan Belanja');
  assert.equal(isi(n).filter(x => x === 'Susu').length, 2, isi(n).join('|'));
});

/* F5 — Kejujuran: ambigu ditolak, tak dikenal galat, rename belum didukung. */
await uji('11. Target polos ambigu (dua paragraf sama) ditolak tanpa perubahan', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Susu'), para('Roti')]);
  batalkanDrafAktif();
  const r = rencanaEdit('Ubah Susu jadi Kopi di catatan Belanja', [], null);
  assert.ok(!r?.konfirmasi, JSON.stringify(r)?.slice(0, 200));
  assert.equal(isi(n).filter(x => x === 'Susu').length, 2, isi(n).join('|'));
});
await uji('12. Ekor tak dikenal & judul tak ada tidak menghasilkan pratinjau', async () => {
  await siapkan();
  await tanam('Belanja', [para('Susu')]);
  batalkanDrafAktif();
  const r1 = rencanaEdit('Tambahkan "Gula" ke catatan Belanja terbang ke bulan', [], null);
  assert.ok(!r1?.konfirmasi, JSON.stringify(r1)?.slice(0, 200));
  const r2 = rencanaEdit('Tambahkan gula ke catatan TidakAdaZZ', [], null);
  assert.ok(!r2?.konfirmasi, JSON.stringify(r2)?.slice(0, 200));
});
await uji('13. Ganti nama catatan kini membentuk pratinjau (detail di 22.5)', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu')]);
  batalkanDrafAktif();
  const r = rencanaEdit('Ubah judul catatan "Belanja" menjadi "Belanjaan"', [], null);
  assert.ok(r?.konfirmasi?.args?.token, JSON.stringify(r)?.slice(0, 200));
  assert.equal(n.title, 'Belanja', 'pratinjau tidak mengubah judul sebelum diterapkan');
});

console.log(`\n=== SELESAI: ${lulus}/14 UJI 22.4 LULUS ===`);
