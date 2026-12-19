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
const note=(id,artist)=>({id,title:id,props:[{k:'Status',v:id}],blocks:[
 {type:'heading',content:'Referensi',meta:{level:1}},
 {id:'profil',type:'paragraph',content:`<a href="https://pixiv.net/users/${artist}">link</a>`},
 {type:'paragraph',content:`https://www.pixiv.net/${id==='A'?'en/':''}users/123`},
 {id:'tugas',type:'todo',content:'Belajar',meta:{checked:id==='A'}},
 {id:'tabel',type:'table',meta:{rows:[['Nama','Nilai'],['Mata',id==='A'?'9':'8']]}}
]});
const a=note('A',1),b=note('B',2);
state.notes=[a,b];
const sebelum=JSON.stringify(state.notes);
const q='Maou, bandingkan catatan "A" dengan "B"';
const lap=await tanya(q);
assert.match(lap.teks,/Profil Pixiv\nSama 1 · Berbeda 0 · Hanya A 1 · Hanya B 1/);
assert.match(lap.teks,/A 9 ≠ B 8/);
assert.match(lap.teks,/A ☑ ≠ B ☐/);
assert.match(lap.teks,/Status: A A ≠ B B/);
assert.ok(lap.aksi.some(x=>x.target==='B'&&x.sub==='profil'));
assert.equal(JSON.stringify(state.notes),sebelum);
b.blocks[4].meta.rows.push(['Mata','10']);
assert.doesNotMatch((await tanya(q)).teks,/A 9 ≠/);
b.locked=true;
assert.equal((await tanya(q)).aksi.length,0);
delete b.locked;
a.blocks.push(...Array.from({length:10000},(_,i)=>({type:'paragraph',content:'https://pixiv.net/users/'+(i+1000)})));
const berjalan=tanya(q);
setTimeout(()=>b.deletedAt=1,0);
assert.match((await berjalan).teks,/aksesnya berubah/);
delete b.deletedAt;
assert.match((await tanya('Bandingkan profil "A" dan "B"')).teks,/Hanya A 10001/);
b.blocks[1].content=`<a href="https://pixiv.net/users/2">https://pixiv.net/users/1</a>`;
assert.match((await tanya(q)).teks,/Profil Pixiv\nSama 1 · Berbeda 0 · Hanya A 10001 · Hanya B 1/);
assert.match((await tanya(`Di catatan "B" ada https://pixiv.net/users/1?`)).teks,/tidak kutemukan/);
assert.match((await tanya(`Cari "https://pixiv.net/users/1" di semua catatan`)).teks,/di 1 blok/);
const {kartuBukti,normalisasiBukti}=await import(`../../docs/asisten/bukti.js?v=${V}`);
const {sesiAktif,tambahPesan,tambahVarianPesan,pilihVarianPesan,lanjutkanIsiPesan}=await import(`../../docs/asisten/simpan.js?v=${V}`);
assert.equal(lap.bukti.beda,3);
assert.equal(lap.bukti.catatan,2);
assert.equal(kartuBukti({...lap,sumber:'llm'}),'');
assert.equal(normalisasiBukti({...lap.bukti,blok:-1}),null);
assert.equal(normalisasiBukti({...lap.bukti,rahasia:'teks'}).rahasia,undefined);
const sid=sesiAktif().id;
const msg=tambahPesan(sid,{...lap,peran:'assistant'});
assert.match(kartuBukti(msg),/Nilai berbeda/);
tambahVarianPesan(sid,msg.id,{teks:'dugaan',sumber:'llm'});
assert.equal(kartuBukti(msg),'');
pilihVarianPesan(sid,msg.id,0);
assert.match(kartuBukti(msg),/Nilai berbeda/);
lanjutkanIsiPesan(sid,msg.id,'tambahan');
assert.equal(kartuBukti(msg),'');
b.blocks.push({type:'image',meta:{}});
const kosong=await tanya('Di catatan "B" ada "zzz"?');
assert.equal(kosong.bukti.cocok,0);
assert.match(kartuBukti(kosong),/Cakupan terbatas/);
b.locked=true;
assert.equal((await tanya(q)).bukti,undefined);
w.close();
console.log('OK');
