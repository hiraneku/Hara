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
w.URL.createObjectURL = () => 'blob:graf-terpadu/1';
w.URL.revokeObjectURL = () => {};
globalThis.URL = w.URL;

const V = fs.readFileSync('docs/app.js', 'utf8').match(/\?v=(\d+)/)[1];
await import(`../../docs/app.js?v=${V}`);
const { state } = await import(`../../docs/core/store.js?v=${V}`);
const { prosesPesanHybrid: tanya } = await import(`../../docs/asisten/router-otak.js?v=${V}`);
const { kosongkanIndeks } = await import(`../../docs/asisten/indeks-pengetahuan.js?v=${V}`);
const reset = notes => { state.notes = notes; kosongkanIndeks(); };

reset([
  { id: 'a', title: 'A', blocks: [{ id: 'a1', type: 'paragraph', content: '[[B]]' }] },
  { id: 'b', title: 'B', blocks: [{ id: 'b1', type: 'paragraph', content: 'Relasi: Nama Aki ↔ GitHub yuki' }] },
  { id: 'c', title: 'C', blocks: [{ id: 'c1', type: 'paragraph', content: 'Relasi: Nama Aki -> Nama Budi' }] },
  { id: 'note-aki', title: 'Aki', blocks: [] },
  { id: 'table', title: 'Tabel', blocks: [{ id: 'tb', type: 'table', meta: { rows: [['Relasi', 'Nama Tabel ↔ GitHub yuki']] } }] },
  { id: 'locked', title: 'Rahasia', locked: true, blocks: [{ id: 'l1', type: 'paragraph', content: '[[A]]<br>Relasi: Nama Rahasia ↔ GitHub yuki' }] },
  { id: 'deleted', title: 'Hapus', deletedAt: 1, blocks: [{ id: 'd1', type: 'paragraph', content: 'Relasi: Nama Hapus ↔ GitHub yuki' }] },
]);
const terpadu = await tanya('Graf terpadu');
assert.match(terpadu.teks, /Graf terpadu/);
assert.match(terpadu.teks, /Wikilink/);
assert.match(terpadu.teks, /Relasi eksplisit/);
assert.match(terpadu.teks, /Aki/);
assert.match(terpadu.teks, /GitHub yuki/);
assert.match(terpadu.teks, /Aki -> Budi/);
assert.match(terpadu.teks, /R1C2/);
assert.match(terpadu.teks, /tidak digabung otomatis/);
assert.doesNotMatch(terpadu.teks, /Rahasia|Hapus/);
assert.ok(terpadu.aksi.some(a => a.target === 'a'));
assert.ok(terpadu.aksi.some(a => a.target === 'b' && a.sub === 'b1'));
assert.ok(terpadu.aksi.some(a => a.target === 'c' && a.sub === 'c1'));
assert.ok(terpadu.aksi.some(a => a.target === 'table' && a.sub === 'tb'));
assert.ok(!terpadu.aksi.some(a => a.target === 'note-aki'), 'nama entitas tidak boleh menjadi judul catatan secara implisit');
assert.equal(terpadu.bukti.terkait, 2);

// Perintah lama tetap kompatibel, tetapi menampilkan relasi eksplisit bila ada.
const lamaDenganRelasi = await tanya('Graf pengetahuan');
assert.match(lamaDenganRelasi.teks, /Relasi eksplisit/);
reset([
  { id: 'old-a', title: 'Old A', blocks: [{ id: 'oa', type: 'paragraph', content: '[[Old B]]' }] },
  { id: 'old-b', title: 'Old B', blocks: [] },
]);
const lama = await tanya('Graf pengetahuan');
assert.match(lama.teks, /Graf wikilink/);
assert.doesNotMatch(lama.teks, /Relasi eksplisit/);

// Sepuluh entri (lima catatan + lima relasi) dibagi delapan per halaman.
reset(Array.from({ length: 5 }, (_, i) => ({
  id: `pg${i}`, title: `P${i}`,
  blocks: [{ id: `pgb${i}`, type: 'paragraph', content: `${i < 4 ? `[[P${i + 1}]]<br>` : ''}Relasi: Nama N${i} ↔ Nama M${i}` }],
})));
const halaman1 = await tanya('Graf terpadu');
const halaman2 = await tanya('Graf terpadu halaman 2');
assert.match(halaman1.teks, /Halaman 1\/2/);
assert.match(halaman2.teks, /Halaman 2\/2/);
assert.equal(halaman1.aksi.length, 8);
assert.equal(halaman2.aksi.length, 2);
assert.equal((await tanya('Graf terpadu halaman 3')).ok, false);

w.close();
console.log('OK');
