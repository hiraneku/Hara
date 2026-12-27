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
w.URL.createObjectURL = () => 'blob:relasi/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;
const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);
const { state } = await import(`../../docs/core/store.js?v=${V}`);
const { prosesPesanHybrid: tanya } = await import(`../../docs/asisten/router-otak.js?v=${V}`);
const { jalankanTool, batalkanAksiAgenTerakhir: undo, batalKonfirmasiCatatan } = await import(`../../docs/asisten/tools.js?v=${V}`);
const R = await import(`../../docs/asisten/relasi-lokal.js?v=${V}`);
const { kosongkanIndeks } = await import(`../../docs/asisten/indeks-pengetahuan.js?v=${V}`);
const jalankan = r => jalankanTool(r.konfirmasi.tool, r.konfirmasi.args, { sudahKonfirmasi: true });
const reset = notes => { state.notes = notes; kosongkanIndeks(); };

// Parser hanya menerima deklarasi eksplisit dan satu operator.
const d = R.bacaDeklarasiRelasi('Relasi: X yuki ↔ GitHub yuki');
assert.equal(d.dari.kunci, 'x-profil:yuki');
assert.equal(d.ke.kunci, 'gh-profil:yuki');
assert.equal(d.arah, 'dua-arah');
assert.equal(R.bacaDeklarasiRelasi('Relasi: A ↔ B -> C').galat, 'banyak');
assert.equal(R.bacaDeklarasiRelasi('Relasi: A → B').operator, '->');
assert.equal(R.bacaDeklarasiRelasi('Relasi: A &rarr; B').operator, '->');
assert.equal(R.bacaDeklarasiRelasi('Relasi: A &#8594; B').operator, '->');
assert.equal(R.bacaDeklarasiRelasi('Relasi: A ↔ A').galat, 'sendiri');
const bernama = R.bacaDeklarasiRelasi('Relasi: Nama X yuki ↔ Nama GitHub yuki');
assert.equal(bernama.dari.kunci, 'nama:x yuki');
assert.equal(bernama.ke.kunci, 'nama:github yuki');
assert.equal(R.bacaDeklarasiRelasi(bernama.deklarasi).dari.kunci, bernama.dari.kunci);
assert.equal(R.bacaDeklarasiRelasi('Relasi: Nama "Aki" ↔ Nama "Budi"').dari.kunci, 'nama:aki');
const kaya = [...R.bacaRelasiTeks('Relasi: <a href="https://x.com/Yuki">label X</a> ↔ <a href="https://github.com/yuki">label GH</a><br>Relasi: Nama Aki -> Nama Budi')];
assert.equal(kaya.length, 2);
assert.equal(kaya[0].dari.kunci, 'x-profil:yuki');
assert.equal(kaya[1].ke.kunci, 'nama:budi');
assert.equal([...R.bacaRelasiTeks('Relasi: <a>Yuki</a> ↔ GitHub yuki')].length, 0);
assert.equal([...R.bacaRelasiTeks('Relasi: <a href=https://x.com/Yuki>Yuki</a> ↔ GitHub yuki')].length, 0);
const tabel = [...R.bacaRelasiTabel([['Relasi', 'Nama Aki ↔ Nama Budi'], ['Relasi: Nama C -> Nama D']])];
assert.equal(tabel.length, 2);
assert.equal(tabel[0].pos, 'R1C2');
assert.equal(tabel[1].pos, 'R2C1');
assert.equal(R.bacaKueriRelasi('Cari relasi entitas X yuki').kunci, 'x-profil:yuki');
assert.equal(R.bacaKueriRelasi('Cari relasi Nama X yuki').kunci, 'nama:x yuki');
assert.equal(R.bacaKueriRelasi('Cari relasi Nama profil X yuki').kunci, 'nama:profil x yuki');
assert.equal(R.bacaKueriRelasi('Cari relasi Profil Nama X yuki').galat, 'platform');
assert.equal(R.bacaReferensiEntitas('https://x.com/Yuki', { namaOnly: true }).galat, 'tautan');
assert.equal(R.bacaKueriRelasi('Cari relasi di catatan "Profil"').catatan, 'Profil');
assert.equal(R.bacaKueriRelasi('Cari relasi di catatan "   "').galat, 'kosong');
assert.equal(R.bacaKueriRelasi('Cari relasi Nama Aki di catatan "   "').galat, 'kosong');
assert.equal(R.bacaKueriRelasi('Hubungan catatan "Pusat"'), null);
assert.equal(R.bacaKueriRelasi('Relasi catatan "Pusat"'), null);
assert.equal(R.bacaKueriRelasi('Relasi "Pusat"'), null);
assert.equal(R.bacaKueriRelasi('Relasi ini'), null);
assert.equal([...R.bacaRelasiTeks('Yuki ↔ GitHub yuki')].length, 0);
assert.equal(R.bacaPermintaanTulisRelasi('Hubungkan catatan "A" dengan catatan "B"'), null);
assert.equal(R.bacaPermintaanTulisRelasi('Tambahkan catatan biasa di catatan "Profil"'), null);

// Indeks membaca rich text/tabel, menjaga homonim dan menolak catatan terkunci.
const a = { id: 'a', title: 'Profil A', blocks: [
  { id: 'a1', type: 'paragraph', content: 'Relasi: <a href="https://x.com/Yuki">label X</a> ↔ <a href="https://github.com/yuki">label GH</a><br>Relasi: Nama Aki -> Nama Budi' },
  { id: 'a2', type: 'paragraph', content: 'Nama: Aki' },
] };
const b = {
  id: 'b', title: 'Profil B', blocks: [{
    id: 'b1', type: 'table', meta: { rows: [
      ['Relasi', 'Nama Aki ↔ Nama Cici'], ['Relasi: Nama Dodi -> Nama Eki'],
    ] },
  }],
};
const c = { id: 'c', title: 'Profil C', blocks: [{ id: 'c1', type: 'paragraph', content: 'Nama: Aki' }] };
const locked = { id: 'locked', title: 'Rahasia', locked: true, blocks: [{ id: 'l1', type: 'paragraph', content: 'Relasi: X yuki ↔ Nama Rahasia' }] };
reset([a, b, c, locked]);
let r = await tanya('Cari relasi X yuki');
assert.match(r.teks, /X yuki ↔ GitHub yuki/);
assert.doesNotMatch(r.teks, /label X|Rahasia/);
assert.deepEqual(r.aksi.map(x => [x.target, x.sub]), [['a', 'a1']]);
r = await tanya('Cari relasi GitHub yuki');
assert.match(r.teks, /X yuki ↔ GitHub yuki/);
assert.match((await tanya('Cari relasi Nama Aki')).teks, /Yang mana yang dimaksud/);
r = await tanya('Cari relasi Nama Aki di catatan "Profil A"');
assert.match(r.teks, /Aki -> Budi/);
assert.doesNotMatch(r.teks, /Cici/);
r = await tanya('Cari relasi Nama Aki di catatan "Profil B"');
assert.match(r.teks, /Aki ↔ Cici/);
assert.match(r.teks, /R1C2/);
r = await tanya('Cari relasi di catatan "Profil A"');
assert.match(r.teks, /satu hop: 2/);
assert.equal(r.aksi.length, 2);
r = await tanya('Cari relasi Nama Rahasia');
assert.doesNotMatch(r.teks, /Rahasia/);
reset([{ id: 'prop', title: 'Properti', props: [{ k: 'relasi', v: 'X yuki ↔ GitHub yuki' }], blocks: [] }]);
r = await tanya('Cari relasi di catatan "Properti"');
assert.match(r.teks, /satu hop: 0/);

// Hanya satu hop, bukan BFS; kueri wikilink lama tetap jatuh ke alur lama.
reset([
  { id: 'h1', title: 'H1', blocks: [{ id: 'h11', type: 'paragraph', content: 'Relasi: X alpha ↔ X beta' }] },
  { id: 'h2', title: 'H2', blocks: [{ id: 'h21', type: 'paragraph', content: 'Relasi: X beta ↔ X gamma' }] },
]);
r = await tanya('Cari relasi X alpha');
assert.match(r.teks, /X beta/);
assert.doesNotMatch(r.teks, /X gamma/);
reset([
  { id: 'ha', title: 'HA', blocks: [{ id: 'ha1', type: 'paragraph', content: 'Relasi: X alpha ↔ Nama Aki' }] },
  { id: 'hb', title: 'HB', blocks: [{ id: 'hb1', type: 'paragraph', content: 'Nama: Aki' }] },
]);
r = await tanya('Cari relasi X alpha');
assert.match(r.teks, /X alpha ↔ Aki/);
assert.match(r.teks, /Homonim/);
assert.match(r.teks, /HB/);
assert.equal(r.bukti.ambigu, 1);
reset([
  { id: 'w1', title: 'Pusat', blocks: [{ id: 'w11', type: 'paragraph', content: '[[Tujuan]]' }] },
  { id: 'w2', title: 'Tujuan', blocks: [] },
]);
r = await tanya('Hubungan catatan "Pusat"');
assert.deepEqual(r.aksi.map(x => x.target), ['w2']);
r = await tanya('Relasi "Pusat"');
assert.deepEqual(r.aksi.map(x => x.target), ['w2']);

// Tambah, duplikat, ubah, hapus, dan Undo melalui konfirmasi yang sama.
const n = { id: 'n', title: 'Tulis', blocks: [{ id: 'p', type: 'paragraph', content: 'Awal' }] };
reset([n]);
const tambah = 'Tambahkan relasi: X yuki ↔ GitHub yuki di catatan "Tulis"';
let p = await tanya(tambah);
assert.ok(p.konfirmasi);
assert.equal(n.blocks.length, 1);
batalKonfirmasiCatatan(p.konfirmasi);
assert.equal((await jalankan(p)).ok, false);
p = await tanya(tambah);
assert.ok(await jalankan(p));
assert.equal(n.blocks.length, 2);
assert.equal([...R.bacaRelasiTeks(n.blocks.at(-1).content)].length, 1);
p = await tanya(tambah);
assert.equal(p.konfirmasi, undefined);
assert.equal(n.blocks.length, 2);
assert.ok(await undo());
assert.equal(n.blocks.length, 1);
await jalankan(await tanya(tambah));
const ubah = 'Ubah relasi: X yuki ↔ GitHub yuki menjadi X yuki -> GitHub yuki di catatan "Tulis"';
p = await tanya(ubah);
assert.ok(p.konfirmasi);
n.blocks[1].content = 'edit manual';
assert.equal((await jalankan(p)).ok, false);
assert.equal(n.blocks[1].content, 'edit manual');
n.blocks[1].content = 'Relasi: X yuki ↔ GitHub yuki';
p = await tanya(ubah);
assert.ok(await jalankan(p));
assert.equal([...R.bacaRelasiTeks(n.blocks.at(-1).content)][0].operator, '->');
const hapus = 'Hapus relasi: X yuki -> GitHub yuki di catatan "Tulis"';
p = await tanya(hapus);
assert.ok(p.konfirmasi);
assert.ok(await jalankan(p));
assert.equal(n.blocks.length, 1);
assert.ok(await undo());
assert.equal(n.blocks.length, 2);

// Snapshot gagal mengembalikan seluruh catatan; catatan terkunci tidak dapat ditulis.
const sebelumGagal = JSON.stringify(n), seqAsli = state.seq;
state.seq = 1n;
p = await tanya('Tambahkan relasi: Nama Baru ↔ Nama Lain di catatan "Tulis"');
assert.ok(p.konfirmasi);
assert.equal((await jalankan(p)).ok, false);
assert.equal(JSON.stringify(n), sebelumGagal);
state.seq = seqAsli;
n.locked = true;
const sebelumTerkunci = JSON.stringify(n);
p = await tanya(tambah);
assert.equal(p.ok, false);
assert.equal(p.konfirmasi, undefined);
assert.equal(JSON.stringify(n), sebelumTerkunci);
n.locked = false;
reset([n, { ...n, id: 'duplikat' }]);
assert.equal((await tanya(tambah)).ok, false);

// Aksi tabel dan rich text mengubah hanya occurrence yang diminta.
const tab = {
  id: 'tab', title: 'Tabel', blocks: [{
    id: 'tb', type: 'table', meta: { rows: [
      ['Relasi', 'Nama A ↔ Nama B'], ['Relasi: Nama C -> Nama D'],
    ] },
  }],
};
reset([tab]);
p = await tanya('Ubah relasi: Nama A ↔ Nama B menjadi Nama A -> Nama B di catatan "Tabel"');
assert.ok(p.konfirmasi);
assert.ok(await jalankan(p));
assert.equal([...R.bacaRelasiTabel(tab.blocks[0].meta.rows)][0].operator, '->');
assert.equal(tab.blocks[0].meta.rows[0][1], 'Nama A -> Nama B');
p = await tanya('Hapus relasi: Nama C -> Nama D di catatan "Tabel"');
assert.ok(p.konfirmasi);
assert.ok(await jalankan(p));
assert.equal(tab.blocks[0].meta.rows[1][0], '');
const rich = { id: 'rich', title: 'Rich', blocks: [{ id: 'rp', type: 'paragraph', content: 'Intro<br>Relasi: Nama A ↔ Nama B<br>Akhir' }] };
reset([rich]);
p = await tanya('Ubah relasi: Nama A ↔ Nama B menjadi Nama A -> Nama B di catatan "Rich"');
assert.ok(p.konfirmasi);
assert.ok(await jalankan(p));
assert.match(rich.blocks[0].content, /^Intro<br>/);
assert.match(rich.blocks[0].content, /<br>Akhir$/);
assert.equal([...R.bacaRelasiTeks(rich.blocks[0].content)][0].operator, '->');
const richLink = { id: 'rich-link', title: 'Rich link', blocks: [{ id: 'rl', type: 'paragraph', content: 'Relasi: <a href="https://x.com/Yuki">Yuki<br>↔ label</a> ↔ <a href="https://github.com/yuki">GitHub -> label</a>' }] };
reset([richLink]);
p = await tanya('Ubah relasi: X yuki ↔ GitHub yuki menjadi X yuki -> GitHub yuki di catatan "Rich link"');
assert.ok(p.konfirmasi);
assert.ok(await jalankan(p));
assert.match(richLink.blocks[0].content, /href="https:\/\/x\.com\/Yuki"/);
assert.match(richLink.blocks[0].content, /href="https:\/\/github\.com\/yuki"/);
assert.match(richLink.blocks[0].content, /Yuki<br>↔ label/);
assert.match(richLink.blocks[0].content, /GitHub -> label/);
assert.match(richLink.blocks[0].content, /-&gt;/);
assert.equal([...R.bacaRelasiTeks(richLink.blocks[0].content)][0].operator, '->');

const numericLink = { id: 'numeric-link', title: 'Numeric', blocks: [{ id: 'nl', type: 'paragraph', content: 'Relasi: <a href="https://x.com/Yuki">Yuki</a> &#8594; <a href="https://github.com/yuki">GitHub</a>' }] };
reset([numericLink]);
p = await tanya('Ubah relasi: X yuki -> GitHub yuki menjadi X yuki ↔ GitHub yuki di catatan "Numeric"');
assert.ok(p.konfirmasi);
assert.ok(await jalankan(p));
assert.match(numericLink.blocks[0].content, /↔/);
assert.match(numericLink.blocks[0].content, /href="https:\/\/x\.com\/Yuki"/);
assert.match(numericLink.blocks[0].content, /href="https:\/\/github\.com\/yuki"/);
assert.equal([...R.bacaRelasiTeks(numericLink.blocks[0].content)][0].operator, '↔');

// Summary toggle adalah sumber yang dapat dibaca dan diedit tanpa kehilangan meta.
const toggle = { id: 'toggle', title: 'Togel', props: [{ k: 'relasi', v: '[[Lama]]' }], blocks: [{
  id: 'tg', type: 'toggle', content: 'Isi', meta: { summary: 'Relasi: Nama A ↔ Nama B', open: false },
}] };
reset([toggle]);
r = await tanya('Cari relasi Nama A');
assert.match(r.teks, /A ↔ B/);
assert.match(r.teks, /summary/);
p = await tanya('Ubah relasi: Nama A ↔ Nama B menjadi Nama A -> Nama B di catatan "Togel"');
assert.ok(p.konfirmasi);
assert.ok(await jalankan(p));
assert.equal([...R.bacaRelasiTeks(toggle.blocks[0].meta.summary)][0].operator, '->');
assert.equal(toggle.blocks[0].meta.summary, 'Relasi: Nama A -> Nama B');
assert.equal(toggle.blocks[0].content, 'Isi');
assert.equal(toggle.blocks[0].meta.open, false);
assert.deepEqual(toggle.props, [{ k: 'relasi', v: '[[Lama]]' }]);
r = await tanya('Cari relasi Nama A');
assert.match(r.teks, /A -> B/);
p = await tanya('Hapus relasi: Nama A -> Nama B di catatan "Togel"');
assert.ok(p.konfirmasi);
assert.ok(await jalankan(p));
assert.equal(toggle.blocks[0].meta.summary, '');
assert.equal(toggle.blocks[0].content, 'Isi');
assert.equal(toggle.blocks[0].meta.open, false);
r = await tanya('Cari relasi di catatan "Togel"');
assert.match(r.teks, /satu hop: 0/);
assert.ok(await undo());
assert.equal([...R.bacaRelasiTeks(toggle.blocks[0].meta.summary)][0].operator, '->');
r = await tanya('Cari relasi di catatan "Togel"');
assert.match(r.teks, /satu hop: 1/);

const toggleIsi = { id: 'toggle-isi', title: 'Togel isi', blocks: [{
  id: 'tgi', type: 'toggle', content: 'Relasi: Nama C -> Nama D', meta: { summary: 'Info', open: true },
}] };
reset([toggleIsi]);
p = await tanya('Hapus relasi: Nama C -> Nama D di catatan "Togel isi"');
assert.ok(p.konfirmasi);
assert.ok(await jalankan(p));
assert.equal(toggleIsi.blocks.length, 1);
assert.equal(toggleIsi.blocks[0].content, '');
assert.equal(toggleIsi.blocks[0].meta.summary, 'Info');
assert.equal(toggleIsi.blocks[0].meta.open, true);

w.close();
console.log('OK');
