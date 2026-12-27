import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { indexedDB as fakeIDB } from 'fake-indexeddb';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));
const dom = new JSDOM(fs.readFileSync('docs/index.html', 'utf8'), {
  url: 'https://hara.test/', pretendToBeVisual: true,
});
const { window: w } = dom;
w.indexedDB = fakeIDB;
for (const k of ['document', 'getSelection', 'HTMLElement', 'Node', 'Range', 'MouseEvent',
  'KeyboardEvent', 'Event', 'InputEvent', 'localStorage', 'Image', 'NodeFilter', 'FormData']) {
  if (w[k] !== undefined) globalThis[k] = w[k];
}
globalThis.window = w;
globalThis.requestAnimationFrame = w.requestAnimationFrame.bind(w);
globalThis.self = w;
globalThis.indexedDB = w.indexedDB;
globalThis.addEventListener = w.addEventListener.bind(w);
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
w.URL.createObjectURL = () => 'blob:klarifikasi/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;
const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);
const { state } = await import(`../../docs/core/store.js?v=${V}`);
const { prosesPesanHybrid: tanya } = await import(`../../docs/asisten/router-otak.js?v=${V}`);
const K = await import(`../../docs/asisten/klarifikasi.js?v=${V}`);
const { kosongkanIndeks } = await import(`../../docs/asisten/indeks-pengetahuan.js?v=${V}`);
const reset = notes => { state.notes = notes; kosongkanIndeks(); K.bersihkanKlarifikasi(); };
const para = (id, content) => ({ id, type: 'paragraph', content });

/* Unit: penguraian jawaban tidak pernah menebak di antara pilihan. */
const fake = { pilihan: [
  { id: 'a', kunciJawaban: ['satu', 'satu — diubah 1 jan 2026 · "isi alpha"'] },
  { id: 'b', kunciJawaban: ['tiga', 'tiga — diubah 2 jan 2026 · "isi beta"'] },
] };
assert.equal(K.uraiJawabanKlarifikasi('1', fake).id, 'a');
assert.equal(K.uraiJawabanKlarifikasi('2', fake).id, 'b');
assert.equal(K.uraiJawabanKlarifikasi('9', fake), null);
assert.equal(K.uraiJawabanKlarifikasi('pertama', fake).id, 'a');
assert.equal(K.uraiJawabanKlarifikasi('yang terakhir', fake).id, 'b');
assert.equal(K.uraiJawabanKlarifikasi('Satu', fake).id, 'a');
assert.equal(K.uraiJawabanKlarifikasi('yang di Satu', fake).id, 'a');
assert.equal(K.uraiJawabanKlarifikasi('Cari relasi Budi', fake), null);
assert.equal(K.uraiJawabanKlarifikasi('jalur ke Satu', fake), null);
assert.equal(K.uraiJawabanKlarifikasi('', fake), null);
assert.equal(K.uraiJawabanKlarifikasi('x'.repeat(81), fake), null);
const ambiguSebagian = { pilihan: [
  { id: 'a', kunciJawaban: ['cat'] },
  { id: 'b', kunciJawaban: ['catatan'] },
] };
assert.equal(K.uraiJawabanKlarifikasi('yang catatan', ambiguSebagian), null);
assert.equal(K.bangunTerusan(fake, null), null);
assert.deepEqual(K.bangunTerusan({ untuk: 'relasi', sumber: 'relasi' }, { id: 'x' }),
  { perUntuk: { relasi: 'x' }, sumber: 'relasi' });
const terusanLanjut = K.bangunTerusan(
  { untuk: 'jalur-ke', sumber: 'relasi', terusanLalu: { perUntuk: { 'jalur-dari': 'satu' } } },
  { id: 'empat' },
);
assert.deepEqual(terusanLanjut.perUntuk, { 'jalur-dari': 'satu', 'jalur-ke': 'empat' });

/* Unit: pending hidup lima menit lalu kedaluwarsa; bersih-bersih eksplisit. */
const tersimpan = K.simpanKlarifikasi({ jenis: 'judul', untuk: 'awal', sumber: 'pengetahuan', pilihan: fake.pilihan });
assert.equal(K.ambilKlarifikasiAktif().token, tersimpan.token);
assert.equal(K.ambilKlarifikasiAktif(Date.now() + 300001), null);
K.simpanKlarifikasi({ jenis: 'judul', untuk: 'awal', sumber: 'pengetahuan', pilihan: fake.pilihan });
K.bersihkanKlarifikasi();
assert.equal(K.ambilKlarifikasiAktif(), null);

/* Integrasi: entitas homonim ditanya sekali, jawaban judul catatan
   melanjutkan kueri asli dalam cakupan terpilih. */
reset([
  { id: 'satu', title: 'Satu', blocks: [para('s1', 'Relasi: Nama Budi ↔ Nama Eki')] },
  { id: 'tiga', title: 'Tiga', blocks: [para('t1', 'Relasi: Nama Budi ↔ Nama Fajar')] },
]);
const tanyaBudi = await tanya('Cari relasi Nama Budi');
assert.match(tanyaBudi.teks, /Nama "Budi" muncul di 2 catatan\. Yang mana/);
assert.match(tanyaBudi.teks, /1\. Budi — di "Satu"/);
assert.match(tanyaBudi.teks, /2\. Budi — di "Tiga"/);
const jawabBudi = await tanya('Tiga');
assert.match(jawabBudi.teks, /Fajar/);
assert.doesNotMatch(jawabBudi.teks, /Eki/);
assert.equal(K.ambilKlarifikasiAktif(), null);

/* Integrasi: kedua ujung jalur ambigu ditanyakan berurutan, bukan sekaligus. */
reset([
  { id: 'satu', title: 'Satu', blocks: [para('s1', 'Relasi: Nama Budi ↔ Nama Eki')] },
  { id: 'tiga', title: 'Tiga', blocks: [para('t1', 'Relasi: Nama Budi ↔ Nama Gita')] },
  { id: 'empat', title: 'Empat', blocks: [para('e1', 'Relasi: Nama Eki ↔ Nama Hana')] },
]);
const ujung1 = await tanya('Jalur relasi "Nama Budi" ke "Nama Eki"');
assert.match(ujung1.teks, /Nama "Budi" muncul di 2 catatan/);
const ujung2 = await tanya('1');
assert.match(ujung2.teks, /Nama "Eki" muncul di 2 catatan/);
const ujung3 = await tanya('Empat');
assert.match(ujung3.teks, /Tidak ditemukan jalur relasi eksplisit/);
assert.doesNotMatch(ujung3.teks, /Yang mana/);

/* Integrasi: judul ambigu dibedakan lewat cuplikan isi; jawaban cuplikan
   memilih catatan yang benar untuk jalur wikilink. */
reset([
  { id: 'k1', title: 'Kembar', blocks: [para('k1', 'alpha')] },
  { id: 'k2', title: 'Kembar', blocks: [para('k2', 'beta'), para('k3', 'Lihat [[Tujuan]]')] },
  { id: 'tujuan', title: 'Tujuan', blocks: [para('t1', 'isi tujuan')] },
]);
const judulAmbig = await tanya('Apa hubungan antara "Kembar" dan "Tujuan"?');
assert.match(judulAmbig.teks, /Judul "Kembar" dipakai 2 catatan berbeda/);
assert.match(judulAmbig.teks, /alpha/);
assert.match(judulAmbig.teks, /beta/);
const judulJawab = await tanya('beta');
assert.match(judulJawab.teks, /Jalur terpendek/);
assert.match(judulJawab.teks, /Tujuan/);

/* Pusat wikilink yang ambigu juga ditanya, lalu dijawab dengan nomor. */
const pusat1 = await tanya('Hubungan catatan "Kembar"');
assert.match(pusat1.teks, /Yang mana yang dimaksud/);
const pusat2 = await tanya('2');
assert.match(pusat2.teks, /Wikilink langsung/);
assert.match(pusat2.teks, /Tujuan/);

/* Duplikat yang satu terkunci tidak memicu pertanyaan: yang terbaca unik. */
reset([
  { id: 'k1', title: 'Kembar', blocks: [para('k1', 'alpha')] },
  { id: 'k2', title: 'Kembar', locked: true, blocks: [para('k2', 'Lihat [[Tujuan]]')] },
  { id: 'tujuan', title: 'Tujuan', blocks: [para('t1', 'isi tujuan')] },
]);
const unik = await tanya('Apa hubungan antara "Kembar" dan "Tujuan"?');
assert.doesNotMatch(unik.teks, /Yang mana/);

/* Topik berganti membuang klarifikasi; angka sesudahnya bukan jawaban. */
reset([
  { id: 'satu', title: 'Satu', blocks: [para('s1', 'Relasi: Nama Budi ↔ Nama Eki')] },
  { id: 'tiga', title: 'Tiga', blocks: [para('t1', 'Relasi: Nama Budi ↔ Nama Fajar')] },
]);
await tanya('Cari relasi Nama Budi');
assert.ok(K.ambilKlarifikasiAktif());
await tanya('Cari catatan tentang resep');
assert.equal(K.ambilKlarifikasiAktif(), null);
const angkaBebas = await tanya('1');
assert.ok(angkaBebas.teks.length > 0);
assert.doesNotMatch(angkaBebas.teks, /Fajar/);

console.log('asisten-klarifikasi: semua pengujian lulus');
