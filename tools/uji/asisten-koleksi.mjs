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
const {lihatDraf,pilihBlok,batalDraf}=await import(`../../docs/asisten/edit-presisi.js?v=${V}`);
const {kartuBeda}=await import(`../../docs/asisten/diff-catatan.js?v=${V}`);
const link=profil(7), lain='https://www.pixiv.net/en/users/7';
const koleksi={id:'uji',title:'Koleksi Pixiv',blocks:[link,lain,link,'Keterangan '+link,link,
  'Bagian baru',link,link,link,link+'#lain',link+'?page=2',`<b>${link}</b>`].map(paragraf)};
koleksi.blocks[5].type='heading';
koleksi.blocks[8].meta={ref:'penting'};
state.notes=[koleksi];
const sebelum=JSON.stringify(koleksi);
const usul=()=>tanya('Maou, hapus link yang dobel di catatan Pixiv, tapi pertahankan kemunculan pertama.');
const lihat=r=>lihatDraf(r.konfirmasi.args.token);
const pertama=await usul();
assert.deepEqual(lihat(pertama).beda.map(x=>x.i),[2,4,7]);
assert.equal(lihat(pertama).hapus.get(7),6);
assert.match(kartuBeda(lihat(pertama)),/Dipertahankan: #0/);
assert.equal(JSON.stringify(koleksi),sebelum);
assert.ok(pilihBlok(pertama.konfirmasi.args.token,4,false));
const terapkan=await simpan(pertama);
assert.equal(terapkan.bukti.blok,10);
assert.deepEqual(koleksi.blocks.map(b=>b.id),[0,1,3,4,5,6,8,9,10,11].map(i=>'b'+i));
assert.ok(await pulihPresisi(terapkan.aksi[1].target));
assert.equal(JSON.stringify(koleksi),sebelum);
const akhir=await tanya('Bersihkan duplikat termasuk variasi URL di catatan "Koleksi Pixiv", sisakan yang terakhir');
assert.deepEqual(lihat(akhir).beda.map(x=>x.i),[0,1,2,6]);
assert.equal(lihat(akhir).hapus.get(0),4);
batalDraf(akhir.konfirmasi.args.token);
assert.equal((await simpan(akhir)).ok,false);
assert.equal((await tanya('Hapus duplikat termasuk variasi di catatan Pixiv, jangan hapus variasi URL')).ok,false);
const manual=await usul();
koleksi.blocks[2].content='Edit manual';
assert.equal((await simpan(manual)).ok,false);
assert.equal(koleksi.blocks[2].content,'Edit manual');
koleksi.blocks[2].content=link;
const terkunci=await usul();
koleksi.locked=true;
assert.equal((await simpan(terkunci)).ok,false);
delete koleksi.locked;
const batalSemua=await usul();
for(const {i} of lihat(batalSemua).beda) pilihBlok(batalSemua.konfirmasi.args.token,i,false);
assert.equal((await simpan(batalSemua)).ok,false);
assert.equal(JSON.stringify(koleksi),sebelum);
state.notes.push({...koleksi,id:'lain',title:'Pixiv 2'});
assert.equal((await usul()).ok,false);
state.notes.pop();
koleksi.blocks=Array(102).fill(link).map(paragraf);
assert.equal((await usul()).ok,false);
assert.equal(koleksi.blocks.length,102);

// 19K.6: koleksi memakai kunci profil yang sama dengan pencarian entitas.
state.notes=[{id:'lintas',title:'Lintas',blocks:[
  paragraf('https://x.com/Yuki?s=20',0),
  paragraf('https://twitter.com/yuki',1),
  paragraf('https://x.com/yuki/status/123',2),
  paragraf('https://github.com/Yuki/',3),
  paragraf('https://github.com/yuki/Hara',4),
]}];
const lintas=await tanya('Tampilkan koleksi di catatan "Lintas"');
assert.equal(lintas.bukti.jumlah,5);
assert.equal(lintas.bukti.unik,4);
assert.match(lintas.teks,/X \/ Twitter/);
assert.match(lintas.teks,/GitHub/);
assert.doesNotMatch(lintas.teks,/https?:\/\//);
const distribusiLintas=await tanya('Maou, tampilkan statistik koleksi di catatan "Lintas"');
assert.equal(distribusiLintas.bukti.unik,4);
assert.match(distribusiLintas.teks,/Profil/);
const duplikatLintas=await tanya('Cek duplikat link di catatan "Lintas"');
assert.equal(duplikatLintas.bukti.jumlah,5);
assert.equal(duplikatLintas.bukti.unik,4);
assert.equal(duplikatLintas.bukti.identik,0);
assert.equal(duplikatLintas.bukti.variasi,1);
w.close();
console.log('OK');
