/* Uji Tahap 22.6 — Langkah polos di dalam gabungan multi-langkah:
   1. Campuran langkah pemicu-gabungkan (tebalkan/centang/ganti kata/
      hapus semua) dengan langkah polos (tambah/ganti/hapus/pindah/salin)
      kini teraplikasi sebagai SATU pratinjau atomik — satu langkah gagal,
      semua gagal, catatan tidak tersentuh sebagian.
   2. Urutan langkah bebas; posisi tambah polos ("di awal") berlaku;
      ruang lingkup bagian menghormati ekor di luar bagian seperti semula.
   3. Kejujuran tetap: target polos ambigu menolak seluruh rencana.
      Catatan 22.12: langkah polos di bawah lindungi kini DIJAGA penjaga
      potongan bagian (jalur sukses diuji asisten-editor-lindungi-polos);
      kasus 10 di bawah menolak karena sisipan jatuh di dalam bagian
      yang dilindungi. */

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

console.log('=== UJI 22.6: LANGKAH POLOS DALAM GABUNGAN ===');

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
  buatSesiBaru('Sesi uji 22.6');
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

/* L0 — Kontrol: campuran berkutip lama tetap teraplikasi. */
await uji('0. Campuran berkutip (kontrol) tetap teraplikasi', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('Di catatan Belanja, tambahkan "Gula" lalu ubah "Susu" menjadi "Kopi"');
  assert.ok(isi(n).includes('Gula') && isi(n).includes('Kopi') && !isi(n).includes('Susu'), isi(n).join('|'));
});

/* L1 — Format + tambah polos, dua arah urutan. */
await uji('1. Tebalkan + tambahkan gula (dua arah) teraplikasi', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('Di catatan Belanja, tebalkan kata Susu lalu tambahkan gula');
  assert.ok(n.blocks.some(b => b.content.includes('<b>Susu</b>')), isi(n).join('|'));
  assert.ok(isi(n).includes('gula'), isi(n).join('|'));

  await siapkan();
  const m = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('Di catatan Belanja, tambahkan gula lalu tebalkan kata Susu');
  assert.ok(m.blocks.some(b => b.content.includes('<b>Susu</b>')), isi(m).join('|'));
  assert.ok(isi(m).includes('gula'), isi(m).join('|'));
});

/* L2 — Struktur (centang) + hapus polos. */
await uji('2. Centang tugas + hapus Roti polos teraplikasi', async () => {
  await siapkan();
  const n = await tanam('Belanja', [bag('Dapur'), para('Susu'), para('Roti'), todo('Beli telur')]);
  await terapkanEditUji('Di catatan Belanja, centang tugas "Beli telur" lalu hapus Roti');
  const t = n.blocks.find(b => b.type === 'todo');
  assert.ok(t?.meta?.checked === true, JSON.stringify(n.blocks.map(b => b.type + ':' + b.content)));
  assert.ok(!isi(n).includes('Roti') && isi(n).includes('Susu'), isi(n).join('|'));
});

/* L3 — Ganti kata (substring) + pindahkan polos ke awal ruang lingkup. */
await uji('3. Ganti kata Susu + pindahkan Roti ke atas teraplikasi', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('Di catatan Belanja, ganti kata Susu menjadi Kopi lalu pindahkan Roti ke atas');
  assert.ok(isi(n).includes('Kopi') && !isi(n).includes('Susu'), isi(n).join('|'));
  assert.equal(n.blocks[0].content, 'Roti', isi(n).join('|'));
});

/* L4 — Hapus semua checklist + tambah polos; salin + tebalkan. */
await uji('4. Hapus semua checklist lalu tambahkan gula', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), todo('A'), todo('B', true)]);
  await terapkanEditUji('Di catatan Belanja, hapus semua checklist lalu tambahkan gula');
  assert.ok(!n.blocks.some(b => b.type === 'todo'), isi(n).join('|'));
  assert.ok(isi(n).includes('gula') && isi(n).includes('Susu'), isi(n).join('|'));
});
await uji('5. Salin baris Susu lalu tebalkan kata Roti', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('Di catatan Belanja, salin baris Susu lalu tebalkan kata Roti');
  assert.equal(isi(n).filter(x => x === 'Susu').length, 2, isi(n).join('|'));
  assert.ok(n.blocks.some(b => b.content.includes('<b>Roti</b>')), isi(n).join('|'));
});

/* L5 — Tiga langkah & posisi awal. */
await uji('6. Tiga langkah campuran teraplikasi sekaligus', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('Di catatan Belanja, tebalkan kata Susu lalu hapus Roti lalu tambahkan gula');
  assert.ok(n.blocks.some(b => b.content.includes('<b>Susu</b>')), isi(n).join('|'));
  assert.ok(!isi(n).includes('Roti') && isi(n).includes('gula'), isi(n).join('|'));
});
await uji('7. Tambah polos "di awal" dalam gabungan menaruh di indeks 0', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('Di catatan Belanja, tebalkan kata Susu lalu tambahkan gula di awal');
  assert.equal(n.blocks[0].content, 'gula', isi(n).join('|'));
});

/* L6 — Ruang lingkup bagian: sisip polos tetap di dalam bagian, ekor utuh. */
await uji('8. Gabungan di bagian Dapur tidak menyentuh bagian Lain', async () => {
  await siapkan();
  const n = await tanam('Belanja', [bag('Dapur'), para('Susu'), para('Roti'), bag('Lain'), para('Kopi pas')]);
  await terapkanEditUji('Di catatan Belanja bagian Dapur, tebalkan kata Susu lalu tambahkan gula');
  const iGula = isi(n).indexOf('gula');
  const iLain = n.blocks.findIndex(b => b.type === 'heading' && b.content === 'Lain');
  assert.ok(iGula > -1 && iLain > -1 && iGula < iLain, isi(n).join('|'));
  assert.ok(isi(n).includes('Kopi pas'), isi(n).join('|'));
});

/* L7 — Atomik: satu langkah ambigu menolak seluruh rencana, nol perubahan. */
await uji('9. Target ambigu di langkah kedua → seluruh rencana ditolak utuh', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Susu'), para('Roti')]);
  batalkanDrafAktif();
  const r = rencanaEdit('Di catatan Belanja, tebalkan kata Roti lalu ubah Susu menjadi Kopi', [], null);
  assert.ok(!r?.konfirmasi, JSON.stringify(r)?.slice(0, 200));
  assert.ok(!n.blocks.some(b => b.content.includes('<b>')), `langkah pertama tidak boleh teraplikasi sebagian: ${isi(n).join('|')}`);
  assert.equal(isi(n).filter(x => x === 'Susu').length, 2, isi(n).join('|'));
});

/* L8 — Lindungi + langkah polos: sisipan di ujung akan jatuh DI DALAM
   bagian yang dilindungi (bagian terakhir) → penjaga 22.12 menolak
   seluruh rencana dengan pesan perlindungan yang eksplisit. */
await uji('10. Lindungi bagian: sisip polos ke dalam bagian dilindungi ditolak penjaga', async () => {
  await siapkan();
  const n = await tanam('Belanja', [bag('Dapur'), para('Susu')]);
  batalkanDrafAktif();
  const r = rencanaEdit('Di catatan Belanja, tambahkan gula lalu lindungi bagian "Dapur"', [], null);
  assert.ok(!r?.konfirmasi, JSON.stringify(r)?.slice(0, 200));
  assert.ok(String(r?.galat || r?.teks || '').includes('bagian yang dilindungi'), JSON.stringify(r)?.slice(0, 200));
  assert.ok(!isi(n).includes('gula'), isi(n).join('|'));
});

console.log(`\n=== SELESAI: ${lulus}/11 UJI 22.6 LULUS ===`);
