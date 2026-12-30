/* Uji Tahap 22.7 — Operasi struktur tanpa kutip:
   1. Ubah judul bagian/heading, centang/buka centang, konversi tipe blok
      (paragraf/poin/nomor/callout → …/checklist), dan ubah lipat
      (judul/isi/status) menerima target & teks baru polos maupun berkutip —
      pemeriksaan keunikan & status yang ada tidak berubah.
   2. "Ubah paragraf X menjadi poin" adalah KONVERSI TIPE (isi tetap X),
      bukan penggantian teks menjadi kata "poin" — dan bentuk berkutip
      "ubah paragraf "X" menjadi "Y"" tetap penggantian teks via op-loop.
   3. Kejujuran: judul baru duplikat, target ganda, centang yang statusnya
      sudah sesuai, dan ringkasan lipat duplikat semuanya ditolak. */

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

console.log('=== UJI 22.7: STRUKTUR TANPA KUTIP ===');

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
  buatSesiBaru('Sesi uji 22.7');
}

const para = t => makeBlock({ type: 'paragraph', content: esc(t) });
const poin = t => makeBlock({ type: 'bullet', content: esc(t) });
const todo = (t, c = false) => makeBlock({ type: 'todo', content: esc(t), meta: c ? { checked: true, done: 123 } : { checked: false } });
const bag = t => makeBlock({ type: 'heading', content: esc(t) });
const lipat = (ringkasan, isi) => makeBlock({ type: 'toggle', meta: { summary: ringkasan, open: false }, content: isi });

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
const dasar = () => [bag('Dapur'), para('Susu'), poin('Roti'), todo('Beli telur'), lipat('Ringkasan', 'isi lipat')];

/* S0 — Kontrol berkutip tetap teraplikasi. */
await uji('0. Judul bagian berkutip (kontrol) teraplikasi', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah judul bagian "Dapur" menjadi "Masak"');
  assert.equal(n.blocks[0].content, 'Masak');
});

/* S1 — Judul bagian polos + varian heading/ganti. */
await uji('1. Ubah judul bagian polos & ganti heading teraplikasi', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah judul bagian Dapur menjadi Masak');
  assert.equal(n.blocks[0].content, 'Masak');

  await siapkan();
  const m = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ganti heading Dapur menjadi Ruang Masak');
  assert.equal(m.blocks[0].content, 'Ruang Masak');
});

/* S2 — Centang/buka centang polos + meta; status sudah sesuai ditolak. */
await uji('2. Centang & buka centang polos mengubah meta dengan benar', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, centang tugas Beli telur');
  const t = n.blocks.find(b => b.type === 'todo');
  assert.equal(t.meta.checked, true);
  assert.equal(typeof t.meta.done, 'number');

  await siapkan();
  const m = await tanam('Belanja', [todo('Sudah beres', true)]);
  await terapkanEditUji('Di catatan Belanja, buka centang Sudah beres');
  const t2 = m.blocks.find(b => b.type === 'todo');
  assert.equal(t2.meta.checked, false);
  assert.ok(!('done' in t2.meta), JSON.stringify(t2.meta));

  await siapkan();
  const k = await tanam('Belanja', [todo('Sudah beres', true)]);
  const r = rencanaSaja('Di catatan Belanja, centang Sudah beres');
  assert.ok(!r?.konfirmasi, JSON.stringify(r)?.slice(0, 160));
  assert.equal(k.blocks[0].meta.checked, true);
});

/* S3 — Konversi tipe: isi dipertahankan, hanya tipe berubah. */
await uji('3. Konversi tipe polos: poin→checklist, paragraf→poin, poin→paragraf', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah poin Roti menjadi checklist');
  const t = n.blocks.find(b => b.content === 'Roti');
  assert.equal(t.type, 'todo');
  assert.equal(t.meta.checked, false);

  await siapkan();
  const m = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah paragraf Susu menjadi poin');
  const b2 = m.blocks.find(b => b.content === 'Susu');
  assert.equal(b2.type, 'bullet', 'isi Susu dipertahankan sebagai bullet, bukan diganti kata "poin"');

  await siapkan();
  const k = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah poin Roti menjadi paragraf');
  const b3 = k.blocks.find(b => b.content === 'Roti');
  assert.equal(b3.type, 'paragraph');
});

/* S4 — Lipat polos: judul, status, isi. */
await uji('4. Ubah lipat polos: judul, status buka, dan isi', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah judul lipat Ringkasan menjadi Rangkuman');
  const t = n.blocks.find(b => b.type === 'toggle');
  assert.equal(t.meta.summary, 'Rangkuman');
  assert.equal(t.content, 'isi lipat', 'isi lipat tidak tersentuh oleh ganti judul');

  await siapkan();
  const m = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah status lipat Ringkasan menjadi buka');
  assert.equal(m.blocks.find(b => b.type === 'toggle').meta.open, true);

  await siapkan();
  const k = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah isi lipat Ringkasan menjadi isi baru');
  assert.equal(k.blocks.find(b => b.type === 'toggle').content, 'isi baru');
});

/* S5 — Penolakan jujur: duplikat & ambigu. */
await uji('5. Judul baru duplikat, target ganda, ringkasan duplikat — ditolak', async () => {
  await siapkan();
  const n = await tanam('Belanja', [bag('Dapur'), bag('Lain'), para('Susu')]);
  const r1 = rencanaSaja('Di catatan Belanja, ubah judul bagian Dapur menjadi Lain');
  assert.ok(!r1?.konfirmasi, JSON.stringify(r1)?.slice(0, 160));
  assert.equal(n.blocks[0].content, 'Dapur');

  await siapkan();
  const m = await tanam('Belanja', [bag('Dapur'), bag('Dapur'), para('Susu')]);
  const r2 = rencanaSaja('Di catatan Belanja, ubah judul bagian Dapur menjadi Masak');
  assert.ok(!r2?.konfirmasi, 'dua heading sama tidak boleh ditebak');

  await siapkan();
  const k = await tanam('Belanja', [lipat('Satu', 'a'), lipat('Dua', 'b')]);
  const r3 = rencanaSaja('Di catatan Belanja, ubah judul lipat Satu menjadi Dua');
  assert.ok(!r3?.konfirmasi, 'ringkasan baru yang sudah ada ditolak');
  assert.equal(k.blocks[0].meta.summary, 'Satu');
});

/* S6 — Campuran multi-langkah dengan langkah struktur polos. */
await uji('6. Centang polos + tambah gula; judul polos + hapus Susu', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, centang tugas Beli telur lalu tambahkan gula');
  assert.equal(n.blocks.find(b => b.type === 'todo').meta.checked, true);
  assert.ok(n.blocks.some(b => b.content === 'gula'), n.blocks.map(b => b.content).join('|'));

  await siapkan();
  const m = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, ubah judul bagian Dapur menjadi Masak lalu hapus Susu');
  assert.equal(m.blocks[0].content, 'Masak');
  assert.ok(!m.blocks.some(b => b.content === 'Susu'), m.blocks.map(b => b.content).join('|'));
});

/* S7 — Bentuk berkutip "ubah paragraf X menjadi Y" tetap penggantian teks. */
await uji('7. Ubah paragraf berkutip tetap mengganti teks (bukan konversi)', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu'), para('Roti')]);
  await terapkanEditUji('Di catatan Belanja, ubah paragraf "Susu" menjadi "Kopi"');
  assert.deepEqual(n.blocks.map(b => b.content), ['Kopi', 'Roti']);
  assert.equal(n.blocks[0].type, 'paragraph');
});

console.log(`\n=== SELESAI: ${lulus}/8 UJI 22.7 LULUS ===`);
