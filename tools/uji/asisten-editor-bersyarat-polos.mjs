/* Uji Tahap 22.9 — Bentuk bersyarat tanpa kutip di gabungan:
   1. "jika langkah tadi berhasil/dilewati, <langkah>" menerima langkah
      polos maupun berkutip (validasi = dapat dieksekusi parser mana pun);
      frasa lanjut kini dirutekan ke gabungkan (sebelumnya bahkan bentuk
      berkutipnya gagal di op-loop).
   2. "kalau belum ada|jika ada <target>, <langkah>[, jika tidak, <langkah>]"
      menerima target & opsi polos; target multi-kata tidak terpotong.
   3. Kejujuran atomik: lanjut tanpa langkah sebelumnya, langkah/opsi
      yang tak dikenal, dan syarat yang memilih cabang kosong semuanya
      menolak seluruh rencana tanpa perubahan sebagian. */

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

console.log('=== UJI 22.9: BERSYARAT TANPA KUTIP ===');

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
  buatSesiBaru('Sesi uji 22.9');
}

const para = t => makeBlock({ type: 'paragraph', content: esc(t) });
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
function rencanaSaja(pesan) {
  batalkanDrafAktif();
  return rencanaEdit(pesan, [], null);
}
const dasar = () => [bag('Dapur'), para('Susu'), para('Roti')];
const isi = n => n.blocks.map(b => b.content);

/* C0 — Kontrol lanjut berkutip (sebelumnya gagal total di op-loop). */
await uji('0. Lanjut berkutip berhasil dua langkah', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, tambahkan "Gula" lalu jika langkah tadi berhasil, tambahkan "Garam"');
  assert.ok(isi(n).includes('Gula') && isi(n).includes('Garam'), isi(n).join('|'));
});

/* C1 — Lanjut polos: berhasil mengeksekusi, dilewati melewati. */
await uji('1. Lanjut polos berhasil mengeksekusi langkah kedua', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, tambahkan gula lalu jika langkah tadi berhasil, tambahkan garam');
  assert.ok(isi(n).includes('gula') && isi(n).includes('garam'), isi(n).join('|'));
});
await uji('2. Lanjut polos "dilewati" melewati langkah kedua', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, tambahkan gula lalu jika langkah tadi dilewati, tambahkan garam');
  assert.ok(isi(n).includes('gula') && !isi(n).includes('garam'), isi(n).join('|'));
});

/* C2 — Lanjut tanpa pendahulu / langkah tak dikenal: ditolak atomik. */
await uji('3. Lanjut tanpa langkah tadi & langkah ngaco ditolak utuh', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  const r1 = rencanaSaja('Di catatan Belanja, jika langkah tadi berhasil, tambahkan gula');
  assert.ok(!r1?.konfirmasi, JSON.stringify(r1)?.slice(0, 160));
  const r2 = rencanaSaja('Di catatan Belanja, tambahkan gula lalu jika langkah tadi berhasil, ngaco banget');
  assert.ok(!r2?.konfirmasi, JSON.stringify(r2)?.slice(0, 160));
  assert.ok(!isi(n).includes('gula'), 'langkah pertama tidak teraplikasi sebagian');
});

/* C3 — Kondisi polos: belum ada mengeksekusi, ada memilih hapus. */
await uji('4. Kalau belum ada (polos) mengeksekusi; jika ada memilih hapus', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, kalau belum ada Gula, tambahkan gula');
  assert.ok(isi(n).includes('gula'), isi(n).join('|'));

  await siapkan();
  const m = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, jika ada Susu, hapus Roti');
  assert.ok(!isi(m).includes('Roti') && isi(m).includes('Susu'), isi(m).join('|'));
});

/* C4 — Kondisi palsu tanpa cabang lain: info dilewati, nol perubahan. */
await uji('5. Syarat palsu tanpa cabang → info dilewati, isi utuh', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  const r = rencanaSaja('Di catatan Belanja, kalau belum ada Susu, tambahkan gula');
  assert.ok(!r?.konfirmasi, JSON.stringify(r)?.slice(0, 160));
  assert.ok(r.teks.includes('dilewati'), r.teks);
  assert.ok(!isi(n).includes('gula'), isi(n).join('|'));
});

/* C5 — Dua cabang: yang dipilih yang jalan; cabang ngaco menolak keduanya. */
await uji('6. Dua opsi: cabang benar yang berjalan; opsi ngaco menolak total', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, kalau belum ada Gula, tambahkan gula, jika tidak, tambahkan garam');
  assert.ok(isi(n).includes('gula') && !isi(n).includes('garam'), isi(n).join('|'));

  await siapkan();
  const m = await tanam('Belanja', dasar());
  const r = rencanaSaja('Di catatan Belanja, kalau belum ada Gula, tambahkan gula, jika tidak, ngaco banget');
  assert.ok(!r?.konfirmasi, JSON.stringify(r)?.slice(0, 160));
  assert.ok(!isi(m).includes('gula'), isi(m).join('|'));
});

/* C6 — Target multi-kata polos tidak terpotong. */
await uji('7. Target syarat multi-kata polos utuh', async () => {
  await siapkan();
  const n = await tanam('Belanja', [para('Susu bubuk')]);
  const r = rencanaSaja('Di catatan Belanja, kalau belum ada Susu bubuk, tambahkan gula');
  assert.ok(!r?.konfirmasi && r.teks.includes('dilewati'), `Susu bubuk terdeteksi ada: ${JSON.stringify(r)?.slice(0, 160)}`);
  assert.ok(!isi(n).includes('gula'), isi(n).join('|'));

  await siapkan();
  const m = await tanam('Belanja', [para('Susu bubuk')]);
  await terapkanEditUji('Di catatan Belanja, kalau belum ada Susu cair, tambahkan gula');
  assert.ok(isi(m).includes('gula'), isi(m).join('|'));
});

/* C7 — Campuran pemicu gabungkan + kondisi polos. */
await uji('8. Tebalkan lalu kondisi polos dalam satu rencana', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, tebalkan kata Susu lalu kalau belum ada Gula, tambahkan gula');
  assert.ok(n.blocks.some(b => b.content.includes('<b>Susu</b>')), isi(n).join('|'));
  assert.ok(isi(n).includes('gula'), isi(n).join('|'));
});

console.log(`\n=== SELESAI: ${lulus}/9 UJI 22.9 LULUS ===`);
