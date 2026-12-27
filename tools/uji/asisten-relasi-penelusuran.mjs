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
w.URL.createObjectURL = () => 'blob:penelusuran/1';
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

/* Unit: rantai deklarasi dibaca indeks sebagai banyak sisi berurutan,
   sedangkan API satu deklarasi (jalur tulis) tetap menolak rantai. */
const rantai = R.bacaRantaiRelasi('Relasi: Nama A ↔ Nama B -> Nama C');
assert.equal(Array.isArray(rantai), true);
assert.deepEqual(rantai.map(x => x.deklarasi),
  ['Relasi: Nama A ↔ Nama B', 'Relasi: Nama B -> Nama C']);
assert.equal(R.bacaDeklarasiRelasi('Relasi: A ↔ B -> C').galat, 'banyak');
assert.ok(R.bacaRantaiRelasi('Relasi: A -> A').galat);
assert.ok(R.bacaRantaiRelasi('Relasi: A ↔ -> B').galat);
assert.equal([...R.bacaRelasiTeks('Relasi: Nama A ↔ Nama B -> Nama C')].length, 2);
const tabelRantai = [...R.bacaRelasiTabel([['Relasi', 'Nama A ↔ Nama B -> Nama C']])];
assert.equal(tabelRantai.length, 2);
assert.equal(tabelRantai[1].pos, 'R1C2');
assert.equal(R.bacaPermintaanTulisRelasi('Tambahkan relasi: A ↔ B -> C di catatan "X"').galat, 'tulis');

/* Unit: kueri langkah dan jalur entitas. */
assert.equal(R.bacaKueriRelasi('Cari relasi Nama Aki').langkah, 1);
const q2 = R.bacaKueriRelasi('Cari relasi Nama Aki sampai 2 langkah');
assert.equal(q2.langkah, 2);
assert.equal(q2.ref.kunci, 'nama:aki');
assert.equal(R.bacaKueriRelasi('Cari relasi Nama Aki sampai 4 langkah').galat, 'langkah');
const qj = R.bacaKueriRelasi('Jalur relasi "Nama Aki" ke "Nama Budi"');
assert.equal(qj.jalur.dari.kunci, 'nama:aki');
assert.equal(qj.jalur.ke.kunci, 'nama:budi');
const qja = R.bacaKueriRelasi('telusuri relasi antara Aki dan Budi di catatan "Satu"');
assert.equal(qja.jalur.dari.nama, 'Aki');
assert.equal(qja.catatan, 'Satu');
assert.equal(R.bacaKueriRelasi('Jalur relasi "X yuki" ke "X yuki"').galat, 'jalur');
assert.equal(R.bacaKueriRelasi('Jalur relasi hanya satu').galat, 'jalur');

/* Fixture integrasi: profil X menyatu lintas catatan, nama Budi adalah
   occurrence terpisah di Satu dan Tiga, dan rantai di Rantai. */
reset([
  { id: 'satu', title: 'Satu', blocks: [
    para('Relasi: Nama Aki ↔ X yuki'),
    { id: 'b2', type: 'paragraph', content: 'Relasi: Nama Aki ↔ Nama Budi' },
  ] },
  { id: 'dua', title: 'Dua', blocks: [para('Relasi: X yuki ↔ Nama Cici')] },
  { id: 'tiga', title: 'Tiga', blocks: [
    para('Relasi: Nama Budi ↔ Nama Eki'),
    { id: 'b2', type: 'paragraph', content: 'Relasi: Nama Eki -> Nama Fajar' },
  ] },
  { id: 'rantai', title: 'Rantai', blocks: [para('Relasi: Nama Uno ↔ Nama Dos -> Nama Tres')] },
  { id: 'empat', title: 'Empat', blocks: [para('Lihat [[Satu]] untuk konteks')] },
  { id: 'kunci', title: 'Kunci', locked: true, blocks: [para('Relasi: X yuki ↔ Nama Hantu')] },
]);

/* Jalur entitas lintas catatan lewat profil bersama: 2 langkah berbukti. */
const lintasProfil = await tanya('Jalur relasi "Nama Aki" ke "Nama Cici"');
assert.match(lintasProfil.teks, /Jalur relasi: 2 langkah/);
assert.match(lintasProfil.teks, /X yuki/);
assert.match(lintasProfil.teks, /Dua/);
assert.equal(lintasProfil.aksi.length >= 1, true);

/* Homonim tidak digabung: occurrence Budi di Satu tidak terhubung ke Eki. */
const homonim = await tanya('Jalur relasi "Nama Aki" ke "Nama Eki"');
assert.match(homonim.teks, /Tidak ditemukan jalur relasi eksplisit/);
assert.doesNotMatch(homonim.teks, /Nama Budi ↔ Nama Eki/);

/* Ujung ambigu meminta satu klarifikasi, bukan tebakan; jawaban singkat
   melanjutkan kueri asli dengan ujung yang terpilih. */
const ambig = await tanya('Jalur relasi "Nama Budi" ke "Nama Eki"');
assert.match(ambig.teks, /muncul di 2 catatan\. Yang mana/);
assert.match(ambig.teks, /1\. Budi — di "Satu"/);
const ambigLanjut = await tanya('Satu');
assert.match(ambigLanjut.teks, /Tidak ditemukan jalur relasi eksplisit/);

/* Rujukan sama pada occurrence yang sama dikenali apa adanya. */
const sama = await tanya('Jalur relasi "Nama Aki" ke "Nama Aki" di catatan "Satu"');
assert.match(sama.teks, /occurrence yang sama/);
const profilSama = await tanya('Jalur relasi "X yuki" ke "X yuki"');
assert.equal(profilSama.ok, false);
assert.match(profilSama.teks, /dua rujukan/);

/* Traversal mundur pada sisi satu-arah memakai panah terbalik. */
const mundur = await tanya('Jalur relasi "Nama Fajar" ke "Nama Eki"');
assert.match(mundur.teks, /Jalur relasi: 1 langkah/);
assert.match(mundur.teks, /←/);

/* Catatan terkunci tidak pernah menjadi jembatan penelusuran. */
const hantu = await tanya('Jalur relasi "Nama Aki" ke "Nama Hantu"');
assert.match(hantu.teks, /Tidak ditemukan jalur/);
assert.doesNotMatch(hantu.teks, /Kunci/);

/* Rantai deklarasi terindeks dan dapat ditelusuri ujung ke ujung. */
const ujungRantai = await tanya('Jalur relasi "Nama Uno" ke "Nama Tres"');
assert.match(ujungRantai.teks, /Jalur relasi: 2 langkah/);
assert.match(ujungRantai.teks, /Dos/);

/* Tetangga multi-hop: bawaan tetap satu hop; 2 langkah menambah Cici dengan
   label jarak; cakupan catatan membatasi lintasan pada deklarasi catatan itu. */
const satuHop = await tanya('Cari relasi Nama Aki');
assert.match(satuHop.teks, /satu hop/);
assert.doesNotMatch(satuHop.teks, /Cici/);
const duaLangkah = await tanya('Cari relasi Nama Aki sampai 2 langkah');
assert.match(duaLangkah.teks, /sampai 2 langkah/);
assert.match(duaLangkah.teks, /Cici/);
assert.match(duaLangkah.teks, /Jarak 2 langkah/);
const terlarang = await tanya('Cari relasi Nama Aki sampai 4 langkah');
assert.equal(terlarang.ok, false);
assert.match(terlarang.teks, /maksimal 3/);
const terbatas = await tanya('Cari relasi Nama Aki di catatan "Satu" sampai 2 langkah');
assert.match(terbatas.teks, /sampai 2 langkah/);
assert.doesNotMatch(terbatas.teks, /Cici/);

/* Jalur wikilink yang ada tetap didahulukan persis seperti 19I. */
const wikiLangsung = await tanya('Apa hubungan antara "Empat" dan "Satu"?');
assert.match(wikiLangsung.teks, /Jalur terpendek/);

/* Tanpa jalur wikilink, fallback lintas relasi menelusuri wikilink lalu
   deklarasi eksplisit dengan sumbernya — dan tidak menyebut catatan terkunci. */
const lintasCatatan = await tanya('Apa hubungan antara "Empat" dan "Dua"?');
assert.match(lintasCatatan.teks, /Jalur lintas relasi/);
assert.match(lintasCatatan.teks, /Empat/);
assert.match(lintasCatatan.teks, /X yuki/);
assert.match(lintasCatatan.teks, /Dua/);
assert.doesNotMatch(lintasCatatan.teks, /Kunci|Hantu/);

console.log('asisten-relasi-penelusuran: semua pengujian lulus');
