/* Uji Tahap 22.2 — Redo aksi agen dari chat:
   1. Edit presisi yang sudah diterapkan bisa diurungkan lalu diterapkan
      ulang ("ulangi perubahan"/"redo") — siklus undo↔redo berjalan dua
      arah dengan guard versi yang sama di kedua ujungnya.
   2. Aksi agen baru yang tercatat mengosongkan stack redo.
   3. Redo yang guard-versinya gagal (catatan berubah sejak undo) ditolak
      jujur tanpa menyentuh isi. Aksi tanpa fnTerapkan (mis. buat catatan)
      tidak punya titik redo — dijawab jujur, bukan dikarang. */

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
const { resetCacheMemori } = await import(`../../docs/asisten/memori.js${q}`);
const { state, simpanTahan } = await import(`../../docs/core/store.js${q}`);
const { makeNote, makeBlock } = await import(`../../docs/notes/note-model.js${q}`);
const { esc } = await import(`../../docs/core/dom.js${q}`);
const { rencanaEdit, terapkanEdit } = await import(`../../docs/asisten/edit-presisi.js${q}`);
const {
  catatUndoAgen, daftarUndoAgen, daftarRedoAgen, resetStackUndoRedoUntukUji,
} = await import(`../../docs/asisten/tools.js${q}`);
const { bersihkanKonfirmasiMemori, bersihkanKlarifikasiAgen } = await import(`../../docs/asisten/klarifikasi.js${q}`);
const { kosongkanKonteksKerja } = await import(`../../docs/asisten/konteks-kerja.js${q}`);
const { prosesPesanHybrid } = await import(`../../docs/asisten/router-otak.js${q}`);

console.log('=== UJI 22.2: REDO AKSI AGEN DARI CHAT ===');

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
  bersihkanKonfirmasiMemori();
  bersihkanKlarifikasiAgen();
  kosongkanKonteksKerja();
  state.notes.length = 0;
  const sesi = buatSesiBaru('Sesi uji 22.2');
  pilihSesi(sesi.id);
  return sesi;
}

async function tanamCatatan(judul = 'Belanja') {
  const n = makeNote({
    title: judul,
    blocks: [
      makeBlock({ type: 'paragraph', content: esc('Susu') }),
      makeBlock({ type: 'paragraph', content: esc('Roti') }),
    ],
  });
  state.notes.unshift(n);
  await simpanTahan();
  return n;
}
const teksCatatan = (n) => n.blocks.map(b => String(b.content || '')).join(' ');

async function terapkanEditUji(pesan) {
  const rencana = rencanaEdit(pesan, [], null);
  assert.ok(rencana?.konfirmasi?.args?.token, `pratinjau harus terbentuk: ${JSON.stringify(rencana)?.slice(0, 240)}`);
  const res = await terapkanEdit(rencana.konfirmasi.args.token, catatUndoAgen);
  assert.equal(res.ok, true, `edit harus teraplikasi: ${res.teks}`);
  return res;
}

/* R0 — Redo kosong dijawab jujur (dua alias). */
await uji('0. Stack redo kosong: "ulangi perubahan" dan "redo" jujur kosong', async () => {
  await siapkan();
  const a = await prosesPesanHybrid('ulangi perubahan');
  assert.ok(a.teks.includes('Tidak ada perubahan yang bisa diterapkan ulang'), `jujur: ${a.teks}`);
  const b = await prosesPesanHybrid('redo');
  assert.ok(b.teks.includes('Tidak ada perubahan yang bisa diterapkan ulang'), `alias redo jujur: ${b.teks}`);
});

/* R1 — Siklus penuh edit presisi: terapkan → urungkan → ulangi → urungkan lagi. */
await uji('1. Edit presisi: urungkan lalu ulangi perubahan mengembalikan hasil edit', async () => {
  await siapkan();
  const n = await tanamCatatan();
  await terapkanEditUji('di catatan "Belanja", ubah "Susu" menjadi "Kopi"');
  assert.ok(teksCatatan(n).includes('Kopi') && !teksCatatan(n).includes('Susu'), 'edit teraplikasi');
  assert.equal(daftarUndoAgen().length, 1);
  assert.equal(daftarRedoAgen().length, 0);

  const undo = await prosesPesanHybrid('urungkan');
  assert.ok(undo.teks.includes('Sudah kuurungkan'));
  assert.ok(teksCatatan(n).includes('Susu') && !teksCatatan(n).includes('Kopi'), 'undo mengembalikan isi lama');
  assert.equal(daftarRedoAgen().length, 1, 'titik redo terbentuk');

  const riwayat = await prosesPesanHybrid('riwayat aksi');
  assert.ok(riwayat.teks.includes('masih kosong'), 'undo memang kosong setelah diurungkan');
  assert.ok(riwayat.teks.includes('bisa diterapkan ulang'), 'titik redo yang ada tetap ditawarkan jujur');

  const redo = await prosesPesanHybrid('ulangi perubahan');
  assert.ok(redo.teks.includes('diterapkan ulang'), `laporan redo: ${redo.teks}`);
  assert.ok(teksCatatan(n).includes('Kopi'), 'redo memasang kembali hasil edit');
  assert.equal(daftarUndoAgen().length, 1, 'entri kembali ke stack undo');
  assert.equal(daftarRedoAgen().length, 0);

  const undo2 = await prosesPesanHybrid('urungkan');
  assert.ok(undo2.teks.includes('Sudah kuurungkan'));
  assert.ok(teksCatatan(n).includes('Susu'), 'siklus kedua: undo jalan lagi');
});

/* R2 — Aksi agen baru mengosongkan stack redo. */
await uji('2. Aksi baru dari chat mengosongkan titik redo', async () => {
  await siapkan();
  const n = await tanamCatatan();
  await terapkanEditUji('di catatan "Belanja", ubah "Susu" menjadi "Kopi"');
  await prosesPesanHybrid('urungkan');
  assert.equal(daftarRedoAgen().length, 1);
  await prosesPesanHybrid('Buat catatan Lainnya: isi lain');
  assert.equal(daftarRedoAgen().length, 0, 'redo terhapus oleh aksi baru');
  const redo = await prosesPesanHybrid('ulangi perubahan');
  assert.ok(redo.teks.includes('Tidak ada perubahan yang bisa diterapkan ulang'));
  assert.ok(teksCatatan(n).includes('Susu'), 'isi tetap keadaan terurungkan');
});

/* R3 — Guard versi redo: catatan berubah sejak undo → gagal jujur, isi utuh. */
await uji('3. Redo gagal jujur bila catatan berubah sejak undo', async () => {
  await siapkan();
  const n = await tanamCatatan();
  await terapkanEditUji('di catatan "Belanja", ubah "Susu" menjadi "Kopi"');
  await prosesPesanHybrid('urungkan');
  assert.equal(daftarRedoAgen().length, 1);
  n.blocks.push(makeBlock({ type: 'paragraph', content: esc('blok luar') }));
  const redo = await prosesPesanHybrid('ulangi perubahan');
  assert.ok(redo.teks.includes('Gagal menerapkan ulang'), `gagal jujur: ${redo.teks}`);
  const teks = teksCatatan(n);
  assert.ok(teks.includes('Susu') && teks.includes('blok luar') && !teks.includes('Kopi'), 'isi mutasi dipertahankan, redo tidak separuh jalan');
});

/* R4 — Aksi tanpa penerap-ulang (buat catatan) tidak punya titik redo. */
await uji('4. Undo buat-catatan tidak menciptakan redo semu', async () => {
  await siapkan();
  await prosesPesanHybrid('Buat catatan Sementara: isi sementara');
  assert.equal(state.notes.some(x => x.title === 'Sementara'), true);
  const undo = await prosesPesanHybrid('urungkan');
  assert.ok(undo.teks.includes('Sudah kuurungkan'));
  assert.equal(daftarRedoAgen().length, 0, 'tidak ada fnTerapkan → tidak ada redo');
  const redo = await prosesPesanHybrid('ulangi perubahan');
  assert.ok(redo.teks.includes('Tidak ada perubahan yang bisa diterapkan ulang'));
});

console.log(`\nSemua ${lulus} uji 22.2 (redo aksi agen dari chat) LULUS 100%.`);
