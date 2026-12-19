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
const {prosesPesanHybrid: tanya} = await import(`../../docs/asisten/router-otak.js?v=${V}`);
const paragraf=(content,i)=>({type:'paragraph',id:`b${i}`,content});
const profil=id=>`https://pixiv.net/users/${id}`;
const a={id:'a',title:'A',blocks:[...Array.from({length:10},(_,i)=>profil(10-i)),
 'https://www.pixiv.net/en/users/3','https://pixiv.net/artworks/3','https://example.com/?token=rahasia'].map(paragraf)};
state.notes=[a];
const lama=JSON.stringify(a);
const q='Urutkan profil Pixiv di catatan "A" berdasarkan ID naik';
const r=await tanya(q);
assert.equal(r.bukti.unik,10);
assert.equal(r.bukti.jumlah,11);
assert.equal(r.aksi.length,8);
assert.equal(r.aksi[0].sub,'b9');
assert.doesNotMatch(r.teks,/Karya/);
assert.equal((await tanya(q+' halaman 2')).aksi.length,2);
assert.equal((await tanya(q+' halaman 3')).ok,false);
assert.equal((await tanya('Tampilkan hanya karya Pixiv di catatan "A"')).bukti.unik,1);
const grup=await tanya('Kelompokkan koleksi di catatan "A" berdasarkan platform halaman 2');
assert.equal(grup.bukti.unik,12);
assert.doesNotMatch(JSON.stringify(grup),/rahasia/);
assert.equal(JSON.stringify(a),lama);
const {jalankanTool,pulihPresisi}=await import(`../../docs/asisten/tools.js?v=${V}`);
const b={id:'b',title:'B',blocks:[paragraf(profil(3),0),paragraf(profil(20),1)]};
state.notes.push(b);
const banding=await tanya('Bandingkan koleksi "A" dan "B"');
assert.match(banding.teks,/Sama 1 · Hanya A 11 · Hanya B 1 · Gabungan unik 13/);
const gabung=()=>tanya('Gabungkan koleksi "B" ke "A" tanpa duplikat');
const simpan=r=>jalankanTool(r.konfirmasi.tool,r.konfirmasi.args,{sudahKonfirmasi:true});
assert.equal((await tanya('Gabungkan koleksi "A" dan "B"')).ok,false);
const d=await gabung();
b.blocks[1].content=profil(40);
assert.equal((await simpan(d)).ok,false);
b.blocks[1].type='bullet';
const k=await gabung();
b.locked=true;
assert.equal((await simpan(k)).ok,false);
delete b.locked;
const snapB=JSON.stringify(b);
const ok=await gabung();
assert.equal(JSON.stringify(a),lama);
const hasil=await simpan(ok);
assert.equal(hasil.ok,true);
assert.equal(a.blocks.length,14);
assert.equal(a.blocks.at(-1).type,'bullet');
assert.equal(a.blocks.at(-1).content,profil(40));
assert.notEqual(a.blocks.at(-1).id,b.blocks[1].id);
assert.equal(JSON.stringify(b),snapB);
assert.equal((await gabung()).konfirmasi,undefined);
assert.ok(await pulihPresisi(hasil.aksi[1].target));
assert.equal(JSON.stringify(a),lama);
b.blocks[1].content=`<a href="${profil(77)}">Karya</a>`;
assert.equal((await gabung()).ok,false);
assert.equal(JSON.stringify(a),lama);
w.close();
console.log('OK');
