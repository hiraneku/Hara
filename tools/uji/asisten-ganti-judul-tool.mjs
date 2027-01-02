/* Uji Tahap 22.11 — Perekaman judul untuk tool LLM catatan_edit:
   1. Ganti judul lewat jalankanTool('catatan_edit', {judulBaru}) kini
      tercatat sebagai baris "~ Judul: lama → baru" di riwayat sesi (22.3),
      sama seperti jalur presisi 22.5/22.10 — termasuk judul+isi sekaligus.
   2. Tanpa perubahan judul (atau judul baru sama) tidak ada baris judul;
      undo atas edit tool mencatat arah sebaliknya (transit pulih-catatan).
   3. Catatan terkunci tetap ditolak tool tanpa perubahan/bocoran. */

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
const { jalankanTool, batalkanAksiAgenTerakhir, resetStackUndoRedoUntukUji } = await import(`../../docs/asisten/tools.js${q}`);
const { riwayatCatatan, resetRiwayatCatatanUntukUji } = await import(`../../docs/asisten/riwayat-catatan.js${q}`);
const { bersihkanKonfirmasiMemori, bersihkanKlarifikasiAgen } = await import(`../../docs/asisten/klarifikasi.js${q}`);
const { kosongkanKonteksKerja } = await import(`../../docs/asisten/konteks-kerja.js${q}`);
const { prosesPesanHybrid } = await import(`../../docs/asisten/router-otak.js${q}`);

console.log('=== UJI 22.11: JUDUL VIA TOOL LLM TERCATAT ===');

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
  state.notes.length = 0;
  buatSesiBaru('Sesi uji 22.11');
}

const para = t => makeBlock({ type: 'paragraph', content: esc(t) });

async function tanam(judul, blocks) {
  const n = makeNote({ title: judul, blocks });
  state.notes.unshift(n);
  await simpanTahan();
  return n;
}

/* J0 — Judul saja lewat tool: satu entri, satu baris judul, blok utuh. */
await uji('0. catatan_edit judulBaru tercatat ~ Judul, blok tak berubah', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu')]);
  const res = await jalankanTool('catatan_edit', { noteId: n.id, judulBaru: 'Belanjaan' });
  assert.equal(res.ok, true, res.teks);
  assert.equal(n.title, 'Belanjaan');
  const entri = riwayatCatatan(n.id);
  assert.equal(entri.length, 1, JSON.stringify(entri));
  assert.deepEqual(entri[0].baris, ['~ Judul: Belanja → Belanjaan'], JSON.stringify(entri[0].baris));
  assert.deepEqual(n.blocks.map(b => b.content), ['Susu']);
});

/* J1 — Judul + isi sekaligus: digest memuat keduanya. */
await uji('1. catatan_edit judulBaru + isiMarkdown memuat dua baris beda', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu')]);
  const res = await jalankanTool('catatan_edit', { noteId: n.id, judulBaru: 'Belanjaan', isiMarkdown: 'Kopi' });
  assert.equal(res.ok, true, res.teks);
  const entri = riwayatCatatan(n.id);
  assert.equal(entri.length, 1, JSON.stringify(entri));
  assert.ok(entri[0].baris.includes('~ Judul: Belanja → Belanjaan'), entri[0].baris.join('|'));
  assert.ok(entri[0].baris.some(b => b.includes('Kopi')), entri[0].baris.join('|'));
});

/* J2 — Tanpa perubahan judul: tidak ada baris judul; no-op tak terekam. */
await uji('2. Isi saja & judul sama tidak menghasilkan baris ~ Judul', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu')]);
  const res = await jalankanTool('catatan_edit', { noteId: n.id, isiMarkdown: 'Roti' });
  assert.equal(res.ok, true, res.teks);
  const entri = riwayatCatatan(n.id);
  assert.equal(entri.length, 1, JSON.stringify(entri));
  assert.ok(!entri[0].baris.some(b => b.startsWith('~ Judul')), entri[0].baris.join('|'));

  await siapkan();
  const m = await tanam('Belanja', [para('Susu')]);
  const res2 = await jalankanTool('catatan_edit', { noteId: m.id, judulBaru: 'Belanja' });
  assert.equal(res2.ok, true, res2.teks);
  assert.equal(riwayatCatatan(m.id).length, 0, 'judul sama + tanpa isi = no-op, tak terekam');
});

/* J3 — Undo atas edit tool mencatat arah judul sebaliknya. */
await uji('3. Undo edit tool mencatat ~ Judul terbalik', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu')]);
  const res = await jalankanTool('catatan_edit', { noteId: n.id, judulBaru: 'Belanjaan' });
  assert.equal(res.ok, true, res.teks);
  const undo = await batalkanAksiAgenTerakhir();
  assert.equal(undo.ok, true, JSON.stringify(undo));
  assert.equal(n.title, 'Belanja');
  const entri = riwayatCatatan(n.id);
  assert.ok(entri[0].baris.includes('~ Judul: Belanjaan → Belanja'), entri[0].baris.join('|'));
});

/* J4 — Terkunci: tool menolak, judul & riwayat tak berubah. */
await uji('4. Catatan terkunci: edit judul via tool ditolak tanpa jejak', async () => {
  await siapkan();
  const n = await tanam('RahasiaKu', [para('RAHASIAXXX')]);
  n.locked = true;
  const res = await jalankanTool('catatan_edit', { noteId: n.id, judulBaru: 'Baru' });
  assert.equal(res.ok, false, res.teks);
  assert.equal(n.title, 'RahasiaKu');
  assert.equal(riwayatCatatan(n.id).length, 0);
  assert.ok(!JSON.stringify(res).includes('RAHASIAXXX'));
});

/* J5 — Ujung-ke-ujung lewat chat: "apa yang berubah" menampilkan baris judul tool. */
await uji('5. Chat riwayat menampilkan judul dari tool LLM', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu')]);
  const res = await jalankanTool('catatan_edit', { noteId: n.id, judulBaru: 'Belanjaan' });
  assert.equal(res.ok, true, res.teks);
  const r = await prosesPesanHybrid('apa yang berubah di catatan Belanjaan?');
  assert.ok(r.teks.includes('~ Judul: Belanja → Belanjaan'), `digest chat: ${r.teks}`);
});

console.log(`\n=== SELESAI: ${lulus}/6 UJI 22.11 LULUS ===`);
