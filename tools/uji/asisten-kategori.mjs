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
const {jalankanTool,pulihPresisi}=await import(`../../docs/asisten/tools.js?v=${V}`);
const {lihatDraf}=await import(`../../docs/asisten/edit-presisi.js?v=${V}`);
const link='https://www.pixiv.net/en/users/55813556';
const url=i=>`https://pixiv.net/users/${i}`;
const blok=(content,i)=>({id:'b'+i,type:'paragraph',content});
const n={title:'List of Pixiv Collections',id:'pix',blocks:['Adult','',url(1),'',url(2),'',url(3),'','SFW',url(4)].map(blok)};
state.notes=[n];
const user=teks=>({peran:'user',teks});
const riwayat=[user(`Maou di catatan Pixiv ada link ini tidak: ${link}`),{peran:'assistant',teks:'Belum ditemukan.',sumber:'llm'}];
const q='Coba catat itu di bagian paling bawah kategori adult';
const ask=(s=q,r=riwayat)=>tanya(s,{riwayatPesan:r});
const simpan=r=>jalankanTool(r.konfirmasi.tool,r.konfirmasi.args,{sudahKonfirmasi:true});
const draf=r=>lihatDraf(r.konfirmasi?.args.token);
const awal=JSON.stringify(n);
const pertama=await ask();
assert.equal(draf(pertama)?.blok[7].content,link,pertama.teks);
assert.equal(JSON.stringify(n),awal);
const ok=await simpan(pertama);
assert.equal(ok.ok,true);
assert.equal(n.blocks[7].content,link);
assert.equal(n.blocks[9].content,'SFW');
assert.match((await ask()).teks,/Sudah ada/);
assert.ok(await pulihPresisi(ok.aksi[1].target));
assert.equal(JSON.stringify(n),awal);
for (const teks of ['<b>Adult</b>','🔞 Adult','━━━━ ADULT ━━━━','【 Adult 】']) {
  n.blocks[0].content=teks;
  assert.equal(draf(await ask())?.blok[7].content,link);
}
for (const [s,i] of [
  ['Masukin link ini ke dalam kategori Adult',7],
  ['Kak, simpan link ini di kategori Adult',7],
  ['Link ini mau aku taruh di kategori Adult paling bawah',7],
  ['simpan di bagian adult: '+link,7],
  ['Masukkan ini di bagian kategori Adult di paling bawah',7],
]) {
  const hasil=await ask(s);
  assert.equal(draf(hasil)?.blok[i].content,link,s+' '+hasil.teks);
}
const banyak=[user(url(8)+' '+link)];
assert.equal((await ask(q,banyak)).ok,false);
assert.equal((await ask(q,[...riwayat,user('Cuaca sekarang?')])).ok,false);
assert.equal((await ask(q,[{peran:'assistant',teks:link}])).ok,false);
assert.equal((await ask(q,[...riwayat,user('Ada ga?'),{peran:'assistant',teks:'Belum'}])).konfirmasi.tool,'catatan_presisi');
for (const [s,i] of [['Masukin link yang tadi ke paling atas kategori Adult',2],['Simpan tautan yang barusan aku kirim setelah link terakhir di kategori Adult',7],['Taruh itu di kategori adult paling bawah',7],['Catat yang sebelumnya sebelum link pertama di kategori Adult',2],['Tambahkan '+link+' ke catatan "List of Pixiv Collections" bagian "Adult" di paling bawah',7]]) {
  const hasil=await ask(s);
  assert.equal(draf(hasil)?.blok[i].content,link,s+' '+hasil.teks);
}
assert.equal(draf(await ask('Catat link kedua di kategori Adult',banyak)).blok[7].content,link);
n.blocks.push(blok('Adult',99));
assert.equal((await ask()).ok,false);
n.blocks.pop();
for (const [s,i] of [['Masukin itu setelah link kedua di kategori Adult',5],['Sisipkan itu di antara link 1 dan 2 di kategori adult',4],['Simpan itu di kategori Adult sebelum entri ke-3',6],['Tempel itu di bawah link nomor 1 kategori Adult',3]]) {
  const hasil=await ask(s);
  assert.equal(draf(hasil)?.blok[i].content,link,s+' '+hasil.teks);
}
assert.equal((await ask('Sisipkan itu di antara link 1 dan 3 di kategori Adult')).ok,false);
assert.equal((await ask('Simpan itu setelah link ke-9 di kategori Adult')).ok,false);
const sama=await ask('Masukin '+link+' di kategori yang sama',[user('Catat '+url(3)+' di kategori Adult')]);
assert.equal(draf(sama).blok[7].content,link);
const sebelumnya=user('Catat '+url(3)+' setelah link kedua di kategori Adult');
for (const [pesan,r,i] of [
  ['Lakukan seperti sebelumnya',[sebelumnya,user(link)],5],
  ['Kerjakan kayak tadi untuk link '+link,[sebelumnya],5],
  ['Bisa nggak tolong masukin yang baru saja kukirim ke kategori Adult paling ujung atas?',riwayat,2],
  ['Bantuin simpan yang tadi aku share persis setelah link kedua di kategori Adult dong',riwayat,5],
]) {
  const hasil=await ask(pesan,r);
  assert.equal(draf(hasil)?.blok[i].content,link,pesan+': '+hasil.teks);
}
for (const r of [[sebelumnya],[sebelumnya,{peran:'assistant',konfirmasi:{status:'menunggu'}},user(link)],[sebelumnya,user('Ganti topik'),user(link)],
  [sebelumnya,{peran:'assistant',konfirmasi:{status:'dibatalkan'}},user(link)],
  [user('Jangan catat '+url(1)+' di kategori Adult'),user(link)]]) {
  assert.equal((await ask('Lakukan seperti sebelumnya',r)).ok,false);
}
assert.equal((await ask('Masukin '+link+' di kategori yang sama',[user('Kategori Adult atau SFW?')])).ok,false);
const c=await ask('Masukin link ke-2 ke kategori Adult',banyak);
assert.equal(draf(c).blok[7].content,link);
// 19K.3: tautan polos menyusul instruksi tanpa tautan, lalu koreksi posisi sebelum konfirmasi.
const instruksi=[...riwayat,user('Simpan di kategori Adult paling bawah')];
const polos=await ask(link,instruksi);
assert.equal(draf(polos)?.blok[7].content,link,polos.teks);
const koreksi=await ask('Bukan, taruh di paling atas',
  [...instruksi,user(link),{peran:'assistant',teks:polos.teks,sumber:'aksi',konfirmasi:polos.konfirmasi}]);
assert.equal(draf(koreksi)?.blok[2].content,link,koreksi.teks);
const batalKoreksi=await ask('Salah, seharusnya di paling bawah',
  [...instruksi,user(link),{peran:'assistant',teks:koreksi.teks,sumber:'aksi',konfirmasi:koreksi.konfirmasi}]);
assert.equal(draf(batalKoreksi)?.blok[7].content,link,batalKoreksi.teks);
const sudah=await simpan(batalKoreksi);
assert.equal(sudah.ok,true);
assert.notEqual((await ask('Bukan, taruh di paling atas',[user('Cuaca sekarang?')])).konfirmasi?.tool,'catatan_presisi');
n.blocks=['Adult','','Link1','','Link2','','Link3'].map(blok);
assert.equal(draf(await ask()).blok[7].content,link);
for(const pemisah of ['<br>','\n']) {
  n.blocks=[blok(['Adult','',url(1),url(2),'SFW',url(4)].join(pemisah),1)];
  const inline=await ask();
  assert.equal(draf(inline).blok[0].content,['Adult','',url(1),url(2),link,'SFW',url(4)].join(pemisah));
}
n.blocks=[{...blok(url(1),0),type:'toggle',meta:{summary:'Adult',open:false}}];
assert.equal(draf(await ask()).blok[0].content,url(1)+'<br>'+link);
const ambigu=await ask();
state.notes.push({...n,id:'lain',title:'Pixiv lainnya'});
assert.equal((await simpan(ambigu)).ok,false);
assert.equal((await ask()).aksi.length,3);
state.notes.pop();
n.blocks=[blok('Adult',0),{...blok('<b>'+url(1)+'</b>',1),type:'bullet'}];
const gaya=draf(await ask()).blok[2];
assert.equal(gaya.type,'bullet');
assert.equal(gaya.content,'<b>'+link+'</b>');
for (const kalimat of ['Kalau belum ada, masukin ke kategori Adult','Catat link tersebut di ujung akhir kategori Adult','Tambahin yang aku kirim tadi di bagian paling bawah dari kategori Adult']) {
  const hasil=await ask(kalimat);
  assert.ok(hasil.konfirmasi,kalimat+': '+hasil.teks);
}
// 19K.4: struktur kompleks — heading+daftar-blok, tabel dengan label di sel,
// label di heading setelah tabel, todo, dan posisi relatif pada tabel.
n.blocks=[{id:'h',type:'heading',content:'Adult',meta:{level:2}},
  {id:'t',type:'table',meta:{rows:[[url(1)],[url(2)]]}}];
const tabelAkhir=draf(await ask('Catat link itu di kategori Adult paling bawah',
  [user(`Simpan link ini: ${link}`)]));
assert.equal(tabelAkhir.blok[1].meta.rows.length,3,tabelAkhir.blok[1].meta.rows);
assert.deepEqual(tabelAkhir.blok[1].meta.rows[2],[link]);
const tabelAwal=draf(await ask('Kalau belum ada, masukin link itu ke kategori Adult paling atas',
  [user(`Simpan link ini: ${link}`)]));
assert.deepEqual(tabelAwal.blok[1].meta.rows[0],[link]);
const tabelRel=await ask('Tambahin yang aku kirim tadi di kategori Adult setelah link ke-2',
  [user(`Simpan link ini: ${link}`)]);
assert.deepEqual(draf(tabelRel).blok[1].meta.rows[2],[link]);
assert.equal((await simpan(tabelRel)).ok,true);
assert.match((await ask('Simpan link itu ke kategori Adult',
  [user(`Simpan link ini: ${link}`)])).teks,/Sudah ada/);
n.blocks=[{id:'t',type:'table',meta:{rows:[['Adult',url(1)],['',url(2)],['SFW',url(4)]]}}];
const selLabel=draf(await ask('Catat link itu di kategori Adult paling bawah',
  [user(`Simpan link ini: ${link}`)]));
assert.deepEqual(selLabel.blok[0].meta.rows[2],['',link]);
const selAmbig=await ask('Kalau belum ada, masukin link itu ke kategori Adult paling atas',
  [user(`Simpan link ini: ${link}`)]);
assert.equal(selAmbig.konfirmasi?.tool,undefined,selAmbig.teks);
n.blocks=[{id:'h',type:'heading',content:'Adult',meta:{level:2}},
  {id:'t',type:'table',meta:{rows:[[url(1)]]}}];
const setelahJudul=draf(await ask('Tambahin link itu di kategori Adult setelah link pertama',
  [user(`Simpan link ini: ${link}`)]));
assert.deepEqual(setelahJudul.blok[1].meta.rows[1],[link]);
n.blocks=[{id:'h',type:'heading',content:'Adult',meta:{level:2}},{id:'d',type:'todo',content:url(1)}];
const todoKategori=draf(await ask('Tambahin link itu di kategori Adult setelah link pertama',
  [user(`Simpan link ini: ${link}`)]));
assert.equal(todoKategori.blok[1].content,url(1));
assert.equal(todoKategori.blok[2].type,'todo');
assert.equal(todoKategori.blok[2].content,link);
w.close();
console.log('OK');
