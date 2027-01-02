/* Uji Tahap 22.12 — Langkah polos di bawah lindungi + append multi-baris:
   1. Segmen "lindungi bagian <nama>" kini boleh polos (bukan hanya
      berkutip) dan langkah polos di bawahnya teraplikasi dengan penjaga
      potongan: operasi yang menyentuh isi bagian yang dilindungi —
      termasuk sisipan di ujung yang jatuh ke dalamnya — menolak seluruh
      rencana. Semantik kecuali berkutip (hapusBlok/gantiTeks) utuh.
   2. Regresi korup 22.11-: suffix kecuali tidak pernah lagi tertelan
      sebagai teks pengganti langkah polos ("Spidol kecuali bagian …").
   3. Append titik-dua multi-baris polos: tiap baris menjadi paragraf;
      satu baris berkunci struktur/markdown menolak apa adanya.
   4. Operasi struktur di bawah lindungi tetap ditolak (kebijakan lama). */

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

console.log('=== UJI 22.12: LINDUNGI POLOS + APPEND MULTI-BARIS ===');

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
  buatSesiBaru('Sesi uji 22.12');
}

const para = t => makeBlock({ type: 'paragraph', content: esc(t) });
const bag = t => makeBlock({ type: 'heading', content: esc(t) });
const poin = t => makeBlock({ type: 'bullet', content: esc(t) });
const todo = (t, c = false) => makeBlock({ type: 'todo', content: esc(t), meta: c ? { checked: true, done: 123 } : { checked: false } });
const dasar = () => [bag('Dapur'), para('Susu'), poin('Telur'), bag('Kantor'), para('Pulpen'), poin('Spidol')];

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

/* P0 — Kontrol: semantik kecuali berkutip tetap hidup (sebelum 22.12 pun jalan). */
await uji('0. Lindungi berkutip + hapus semua poin: poin dalam lindungan selamat', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, lindungi bagian "Dapur" lalu hapus semua poin');
  assert.ok(isi(n).includes('Telur'), `poin Dapur harus selamat: ${isi(n).join('|')}`);
  assert.ok(!isi(n).includes('Spidol'), `poin Kantor harus terhapus: ${isi(n).join('|')}`);
  assert.ok(isi(n).includes('Susu') && isi(n).includes('Pulpen'));
});

/* P1 — Lindungi polos + tambah polos di luar bagian teraplikasi. */
await uji('1. Lindungi polos + tambahkan gula teraplikasi di luar bagian', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, tambahkan gula lalu lindungi bagian Dapur');
  assert.ok(isi(n).includes('gula'), isi(n).join('|'));
  assert.deepEqual(isi(n).slice(0, 3), ['Dapur', 'Susu', 'Telur'], 'potongan Dapur utuh');
});

/* P2 — Regresi korup: suffix tidak tertelan teks pengganti polos. */
await uji('2. Lindungi berkutip + ubah polos: pengganti bersih tanpa suffix', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, lindungi bagian "Dapur" lalu ubah Pulpen menjadi SpidolBaru');
  assert.ok(isi(n).includes('SpidolBaru'), isi(n).join('|'));
  assert.ok(!isi(n).some(x => x.includes('kecuali')), `suffix bocor ke isi: ${isi(n).join('|')}`);
});

/* P3 — Hapus polos DI DALAM bagian yang dilindungi menolak seluruhnya. */
await uji('3. Hapus polos di dalam lindungan ditolak atomik', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  const sebelum = isi(n);
  const r = rencanaSaja('Di catatan Belanja, lindungi bagian Dapur lalu hapus Susu');
  assert.ok(!r?.konfirmasi, JSON.stringify(r)?.slice(0, 160));
  assert.ok(String(r?.galat || r?.teks || '').includes('bagian yang dilindungi'), JSON.stringify(r)?.slice(0, 160));
  assert.deepEqual(isi(n), sebelum);
});

/* P4 — Tambah polos yang jatuhnya di dalam bagian terakhir yang dilindungi menolak. */
await uji('4. Sisip polos di ujung ke bagian terakhir yang dilindungi ditolak', async () => {
  await siapkan();
  const n = await tanam('Belanja', [bag('Kantor'), para('Pulpen'), bag('Dapur'), para('Susu')]);
  const r = rencanaSaja('Di catatan Belanja, tambahkan gula lalu lindungi bagian Dapur');
  assert.ok(!r?.konfirmasi, JSON.stringify(r)?.slice(0, 160));
  assert.ok(String(r?.galat || r?.teks || '').includes('bagian yang dilindungi'), JSON.stringify(r)?.slice(0, 160));
  assert.ok(!isi(n).includes('gula'));
});

/* P5 — Salin polos di luar bagian teraplikasi dengan penjaga. */
await uji('5. Lindungi polos + salin Pulpen teraplikasi', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, lindungi bagian Dapur lalu salin Pulpen');
  assert.equal(isi(n).filter(x => x === 'Pulpen').length, 2, isi(n).join('|'));
  assert.deepEqual(isi(n).slice(0, 3), ['Dapur', 'Susu', 'Telur']);
});

/* P6 — Langkah bersyarat polos di bawah lindungi ikut dijaga & jalan. */
await uji('6. Lindungi + kalau belum ada gula, tambahkan gula teraplikasi', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, lindungi bagian Dapur lalu kalau belum ada gula, tambahkan gula');
  assert.ok(isi(n).includes('gula'), isi(n).join('|'));
  assert.deepEqual(isi(n).slice(0, 3), ['Dapur', 'Susu', 'Telur']);
});

/* P7 — Operasi struktur di bawah lindungi tetap ditolak (kebijakan lama). */
await uji('7. Lindungi + centang polos tetap ditolak', async () => {
  await siapkan();
  const n = await tanam('Belanja', [bag('Dapur'), para('Susu'), bag('Kantor'), todo('Beli tinta')]);
  const r = rencanaSaja('Di catatan Belanja, lindungi bagian Dapur lalu centang Beli tinta');
  assert.ok(!r?.konfirmasi, JSON.stringify(r)?.slice(0, 160));
  const t = n.blocks.find(b => b.content === 'Beli tinta');
  assert.equal(t.meta?.checked, false);
});

/* P8 — Append titik-dua banyak baris polos: satu paragraf per baris. */
await uji('8. Tambahkan ke catatan …: dua baris polos menjadi dua paragraf', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('tambahkan ke catatan Belanja:\ngula merah\ntelur ayam');
  assert.ok(isi(n).includes('gula merah') && isi(n).includes('telur ayam'), isi(n).join('|'));
  assert.equal(n.blocks.length, 8, isi(n).join('|'));
});

/* P9 — Bentuk frame berverba titik-dua multi-baris. */
await uji('9. Frame tambahkan: multi-baris teraplikasi', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  await terapkanEditUji('Di catatan Belanja, tambahkan:\ngula merah\ntelur ayam');
  assert.ok(isi(n).includes('gula merah') && isi(n).includes('telur ayam'), isi(n).join('|'));
});

/* P10 — Satu baris berkunci struktur membatalkan jalur polos multi-baris. */
await uji('10. Multi-baris dengan baris "poin …" ditolak apa adanya', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  const sebelum = n.blocks.length;
  const r = rencanaSaja('tambahkan ke catatan Belanja:\ngula merah\npoin telur');
  assert.ok(!r?.konfirmasi, JSON.stringify(r)?.slice(0, 160));
  assert.equal(n.blocks.length, sebelum);
});

/* P11 — Baris bermarkup markdown juga membatalkan (bukan diam-diam jadi paragraf). */
await uji('11. Multi-baris dengan baris "- …" ditolak apa adanya', async () => {
  await siapkan();
  const n = await tanam('Belanja', dasar());
  const sebelum = n.blocks.length;
  const r = rencanaSaja('tambahkan ke catatan Belanja:\ngula merah\n- telur ayam');
  assert.ok(!r?.konfirmasi, JSON.stringify(r)?.slice(0, 160));
  assert.equal(n.blocks.length, sebelum);
});

console.log(`\n=== SELESAI: ${lulus}/12 UJI 22.12 LULUS ===`);
