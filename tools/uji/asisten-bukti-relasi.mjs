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
w.URL.createObjectURL = () => 'blob:bukti/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;
const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);
const { state } = await import(`../../docs/core/store.js?v=${V}`);
const { prosesPesanHybrid: tanya } = await import(`../../docs/asisten/router-otak.js?v=${V}`);
const R = await import(`../../docs/asisten/relasi-lokal.js?v=${V}`);
const { kosongkanIndeks } = await import(`../../docs/asisten/indeks-pengetahuan.js?v=${V}`);
const reset = notes => { state.notes = notes; kosongkanIndeks(); };
const para = teks => ({ id: 'b', type: 'paragraph', content: teks });

/* Unit: pernyataan dikelompokkan per pasangan; varian identik dari banyak
   sumber tetap satu varian, bentuk berbeda menjadi varian lain. */
const node = (kunci, nama) => ({ kunci, nama, profil: false });
const A = node('nama:aki', 'Aki'), B = node('nama:budi', 'Budi'), C = node('nama:cici', 'Cici');
const edge = (dari, ke, arah) => ({
  dari, ke, arah, operator: arah === 'dua-arah' ? '↔' : '->',
  sumber: { note: { title: 'X' }, ref: {} },
});
const kelompokUji = R.kelompokPernyataanRelasi({ edges: [
  edge(A, B, 'dua-arah'), edge(B, A, 'dua-arah'), edge(A, B, 'satu-arah'), edge(A, C, 'dua-arah'),
] });
assert.equal(kelompokUji.length, 2);
const pasanganAB = kelompokUji.find(g => g.bertentangan);
assert.ok(pasanganAB);
assert.equal(pasanganAB.varian.length, 2);
assert.deepEqual(pasanganAB.varian.map(v => v.edges.length).sort(), [1, 2]);
assert.equal(kelompokUji.find(g => !g.bertentangan).varian[0].edges.length, 1);

/* Unit: bentuk kueri konflik. */
assert.equal(R.bacaKueriRelasi('Cari konflik relasi').konflik, true);
assert.equal(R.bacaKueriRelasi('Relasi yang bertentangan').konflik, true);
const qk = R.bacaKueriRelasi('Cari konflik relasi di catatan "Sumber Dua" halaman 2');
assert.equal(qk.konflik, true);
assert.equal(qk.catatan, 'Sumber Dua');
assert.equal(qk.halaman, 2);
assert.equal(R.bacaKueriRelasi('Cari konflik relasi tentang yuki'), null);

/* Fixture: Aki↔Budi dinyatakan identik di dua catatan (bukti berulang);
   Aki–Cici berbeda varian (↔ di Satu, -> di Dua); catatan terkunci membawa
   varian ketiga untuk Budi yang WAJIB diabaikan. */
const sumberSatu = { id: 'satu', title: 'Sumber Satu', blocks: [
  para('Relasi: Nama Aki ↔ Nama Budi'),
  { id: 'b2', type: 'paragraph', content: 'Relasi: Nama Aki ↔ Nama Cici' },
] };
const sumberDua = { id: 'dua', title: 'Sumber Dua', blocks: [
  para('Relasi: Nama Aki ↔ Nama Budi'),
  { id: 'b2', type: 'paragraph', content: 'Relasi: Nama Aki -> Nama Cici' },
] };
const sumberTiga = { id: 'tiga', title: 'Sumber Tiga', blocks: [para('Relasi: Nama Dodi ↔ Nama Eki')] };
const sumberKunci = { id: 'kunci', title: 'Sumber Kunci', locked: true, blocks: [
  para('Relasi: Nama Aki -> Nama Budi'),
] };
reset([sumberSatu, sumberDua, sumberTiga, sumberKunci]);

/* Jawaban relasi biasa: duplikat digabung dengan semua sumbernya, varian
   berbeda ditandai, dan metadata bukti membawa jumlah konflik terlihat. */
const biasa = await tanya('Cari relasi Nama Aki di catatan "Sumber Satu"');
assert.match(biasa.teks, /dinyatakan di 2 catatan/);
const barisBudi = biasa.teks.split('\n').find(x => x.includes('Budi'));
assert.match(barisBudi, /Sumber Satu/);
assert.match(barisBudi, /Sumber Dua/);
assert.doesNotMatch(barisBudi, /pernyataan berbeda/);
const barisCici = biasa.teks.split('\n').find(x => x.includes('Cici'));
assert.match(barisCici, /pernyataan berbeda untuk pasangan ini/);
assert.equal(biasa.bukti.konflik, 1);
assert.ok(biasa.aksi.some(a => a.target === 'dua'));

/* Kueri konflik khusus: hanya pasangan beragam, semua varian apa adanya. */
const konflik = await tanya('Cari konflik relasi');
assert.match(konflik.teks, /Pasangan dengan pernyataan berbeda: 1\./);
assert.match(konflik.teks, /Tidak ada varian yang dipilih otomatis/);
assert.match(konflik.teks, /Aki ↔ Nama Cici|Aki ↔ Cici/);
assert.match(konflik.teks, /Aki -> Nama Cici|Aki -> Cici/);
assert.doesNotMatch(konflik.teks, /Budi|Dodi|Sumber Kunci/);
assert.equal(konflik.bukti.konflik, 1);
assert.equal(konflik.bukti.cocok, 2);
const alternatif = await tanya('Relasi yang bertentangan');
assert.match(alternatif.teks, /pernyataan berbeda: 1\./);
const terbatas = await tanya('Cari konflik relasi di catatan "Sumber Dua"');
assert.match(terbatas.teks, /pernyataan berbeda: 1\./);
const tanpaKonflik = await tanya('Cari konflik relasi di catatan "Sumber Tiga"');
assert.match(tanpaKonflik.teks, /pernyataan berbeda: 0\./);
assert.match(tanpaKonflik.teks, /Tidak ada pasangan relasi dengan pernyataan berbeda/);

/* Graf bersih tanpa varian berbeda: nol konflik dinyatakan terus terang. */
reset([sumberTiga]);
const bersih = await tanya('Cari konflik relasi');
assert.match(bersih.teks, /pernyataan berbeda: 0\./);
assert.match(bersih.teks, /Tidak ada pasangan/);

console.log('asisten-bukti-relasi: semua pengujian lulus');
