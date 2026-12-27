import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { indexedDB as fakeIDB } from 'fake-indexeddb';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));

const dom = new JSDOM(fs.readFileSync('docs/index.html', 'utf8'), {
  url: 'https://hara.test/',
  pretendToBeVisual: true,
});
const { window: w } = dom;
w.indexedDB = fakeIDB;
for (const k of [
  'document', 'getSelection', 'HTMLElement', 'Node', 'Range', 'MouseEvent',
  'KeyboardEvent', 'Event', 'InputEvent', 'localStorage', 'Image', 'NodeFilter', 'FormData',
]) {
  if (w[k] !== undefined) globalThis[k] = w[k];
}
globalThis.window = w;
globalThis.requestAnimationFrame = w.requestAnimationFrame.bind(w);
globalThis.self = w;
globalThis.indexedDB = w.indexedDB;
globalThis.addEventListener = w.addEventListener.bind(w);
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
w.URL.createObjectURL = () => 'blob:f5/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);

const { state } = await import(`../../docs/core/store.js?v=${V}`);
const { prosesPesanHybrid: tanya } = await import(`../../docs/asisten/router-otak.js?v=${V}`);
const { ubahPrefAsisten } = await import(`../../docs/asisten/simpan.js?v=${V}`);
const sem = await import(`../../docs/asisten/semantik-lokal.js?v=${V}`);

/* Unit: IDF/BM25 ringan harus menimbang istilah langka dan frekuensi. */
assert.ok(sem.idfHalus(1, 100) > sem.idfHalus(10, 100));
assert.ok(sem.idfHalus(10, 100) > sem.idfHalus(100, 100));
assert.ok(sem.idfHalus(100, 100) >= 0);
const lokasiLangka = new Map([
  ['langka', { nilai: 1, frekuensi: 5 }],
  ['isi', { nilai: 1, frekuensi: 1 }],
]);
const lokasiUmum = new Map([
  ['umum', { nilai: 1, frekuensi: 1 }],
  ['isi', { nilai: 1, frekuensi: 1 }],
]);
const dfUji = new Map([['langka', 1], ['umum', 50], ['isi', 50]]);
const skorLangka = sem.skorSemantik({
  sasaran: [{ token: 'langka', ref: lokasiLangka.get('langka') }],
  lokasi: lokasiLangka, df: dfUji, totalDok: 100, rerataPanjang: 10,
});
const skorUmum = sem.skorSemantik({
  sasaran: [{ token: 'umum', ref: lokasiUmum.get('umum') }],
  lokasi: lokasiUmum, df: dfUji, totalDok: 100, rerataPanjang: 10,
});
assert.ok(skorLangka > skorUmum, `${skorLangka} harus > ${skorUmum}`);
assert.equal(sem.skorSemantik({ sasaran: [], lokasi: lokasiUmum }), 0);
assert.equal(sem.semantikAktif(null), true);
assert.equal(sem.semantikAktif({ semantikLokalAktif: false }), false);

/* Unit: fallback konsep mematuhi aturan semua istilah wajib cocok. */
const lokasiKonsep = new Map([['pengeluaran', { nilai: 1, frekuensi: 2 }]]);
const cocokKonsep = sem.cocokKonsepSemantik(['anggaran'], lokasiKonsep);
assert.ok(cocokKonsep);
assert.deepEqual(cocokKonsep.via, ['anggaran → pengeluaran']);
assert.equal(sem.cocokKonsepSemantik(['anggaran', 'zzz'], lokasiKonsep), null);
assert.equal(sem.cocokKonsepSemantik(['anggaran'], new Map()), null);
assert.ok(sem.tokenRelevanSemantik(['ilustrasi'], { perluas: true }).has('illustration'));
assert.ok(!sem.tokenRelevanSemantik(['ilustrasi'], { perluas: false }).has('illustration'));

/* Integrasi: tanpa hasil persis, konsep sinonim RAG menjadi fallback
   berlabel padanan; yang dikutip dan yang terkunci tidak pernah ikut. */
const para = (id, blok) => ({
  id, title: blok.title, blocks: [{ id: id + 'b', type: 'paragraph', content: blok.isi }],
});
state.notes = [
  para('a', { title: 'Pengeluaran Bulanan', isi: 'catatan keuangan keluarga' }),
  para('b', { title: 'Belanja', isi: 'hemat tiap bulan' }),
  { ...para('c', { title: 'Pengeluaran Rahasia', isi: 'pengeluaran pribadi' }), locked: true },
  para('d', { title: 'Resep Masak', isi: 'bumbu dapur' }),
];
const konsep = await tanya('Cari catatan tentang anggaran');
assert.equal(konsep.bukti.terkait, 2, konsep.teks);
assert.deepEqual(konsep.aksi.map(x => x.target), ['a', 'b']);
assert.match(konsep.teks, /anggaran →/);
assert.doesNotMatch(konsep.teks, /Rahasia/);
assert.equal((await tanya('Cari catatan tentang "anggaran"')).bukti.terkait, 0);

/* Saklar pref harus mengembalikan perilaku lama persis. */
ubahPrefAsisten({ semantikLokalAktif: false });
assert.equal((await tanya('Cari catatan tentang anggaran')).bukti.terkait, 0);
ubahPrefAsisten({ semantikLokalAktif: true });
assert.equal((await tanya('Cari catatan tentang anggaran')).bukti.terkait, 2);

/* Integrasi: pada kemiripan, skor bukti yang sama dipecahkan oleh
   frekuensi semantik — kandidat yang mengulang istilah pusat menang. */
const blok = (id, content) => ({ id, type: 'paragraph', content });
state.notes = [
  { id: 'p', title: 'Pusat', blocks: [blok('pb', 'ilustrasi langit')] },
  { id: 's', title: 'Tunggal', blocks: [blok('s1', 'ilustrasi'), blok('s2', 'langit')] },
  {
    id: 'r', title: 'Berulang',
    blocks: [
      blok('r1', 'ilustrasi'), blok('r2', 'ilustrasi'), blok('r3', 'ilustrasi'),
      blok('r4', 'ilustrasi'), blok('r5', 'ilustrasi'), blok('r6', 'langit'),
    ],
  },
];
const mirip = await tanya('Cari catatan yang mirip dengan catatan ini', {
  catatanKonteks: { id: 'p' },
});
assert.deepEqual(mirip.aksi.map(x => x.target), ['r', 's'], mirip.teks);

console.log('asisten-semantik-lokal: semua pengujian lulus');
