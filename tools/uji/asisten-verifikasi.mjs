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
const pesan='Maou di catatan pixiv ada link ini tidak: https://www.pixiv.net/en/users/12345';
const n={id:'uji',title:'List of Pixiv Collections',blocks:Array.from({length:500},()=>({type:'p',content:'https://www.pixiv.net/users/123456'}))};
state.notes=[n];
assert.match((await tanya(pesan)).teks,/tidak kutemukan/);
n.blocks.push({type:'p',content:'<a href="https://www.pixiv.net/users/12345">Seniman</a>'});
assert.match((await tanya(pesan)).teks,/#500/);
assert.equal((await tanya('Ada ga?',{riwayatPesan:[{peran:'user',teks:pesan}]})).aksi[0].target,n.id);
n.blocks.push({type:'table',meta:{rows:[['Bunga Biru']]}});
assert.match((await tanya('Di catatan pixiv ada "bunga biru"?')).teks,/#501/);
for(const key of ['locked','deletedAt']){
 n[key]=true;
 assert.doesNotMatch((await tanya(pesan)).teks,/Collections/);
 delete n[key];
}
n.blocks.push({type:'heading',content:'Favorit'}, {type:'p',content:'ID: 76543'});
assert.match((await tanya('Di catatan “List of Pixiv Collections” ada ID 76543?')).teks,/Favorit \(#503\)/);
assert.match((await tanya('Di catatan pixiv ada nomor 7654?')).teks,/tidak kutemukan/);
const berjalan=tanya(pesan);
setTimeout(()=>{n.locked=true;},0);
assert.match((await berjalan).teks,/aksesnya berubah/);
delete n.locked;
const {statusMesinLlm}=await import(`../../docs/asisten/mesin-llm.js?v=${V}`);
assert.equal(statusMesinLlm().jenis,"instan");
n.blocks.push({type:"heading",meta:{level:3},content:"Bunga"},{type:"table",meta:{rows:[["biru","anggrek"]]}});
assert.match((await tanya(`Di catatan pixiv ada "anggrek"?`)).teks,/Favorit → Bunga .*R1C2/);
assert.match((await tanya(`Di catatan pixiv ada "biru anggrek"?`)).teks,/tidak kutemukan/);
n.tags=['seni']; n.props=[{k:'Status',v:'Aktif'}]; n.updatedAt=Date.now();
n.blocks.push({id:'lokasi',type:'paragraph',content:'mata biru #abcdef test@example.org'});
const cari='Cari "mata" dan "biru" di semua catatan tag "seni" properti "Status=Aktif" blok "paragraf" sejak "2020-01-01"';
assert.match((await tanya(cari)).teks,/#506/);
assert.match((await tanya(cari.replace('seni','musik'))).teks,/belum menemukan/);
assert.match((await tanya('Di catatan pixiv ada email test@example.org?')).teks,/#506/);
assert.match((await tanya('Di catatan pixiv ada warna #ABCDEF?')).teks,/#506/);
const hasilCari=await tanya(cari);
assert.equal(hasilCari.aksi[0].sub,"lokasi");
assert.equal(hasilCari.aksi[0].jenis,"lokasi-catatan");
assert.equal((await tanya(cari.replace("2020-01-01","2020-02-31"))).aksi.length,0);

state.notes=[{id:"test-nav",title:"Nav",blocks:[{id:"bid-a",type:"paragraph",content:"Cari",meta:{}}]}];
const {bukaSumberCatatan}=await import(`../../docs/asisten/sumber-catatan.js?v=${V}`);
const nav=state.notes[0];
const asalId=state.openId;
let ditutup=0;
const buka=(jenis='buka-catatan',sub='bid-a')=>bukaSumberCatatan(jenis,nav.id,sub,()=>ditutup++);
for (const k of ['locked','deletedAt']) {
  nav[k]=true;
  assert.equal(buka(),false);
  assert.equal(buka('lokasi-catatan'),false);
  delete nav[k];
}
state.notes.push({...nav});
assert.equal(buka(),false);
state.notes.pop();
nav.blocks.push({...nav.blocks[0]});
assert.equal(buka('lokasi-catatan'),false);
nav.blocks.pop();
assert.equal(buka('lokasi-catatan','absen'),false);
assert.equal(ditutup,0);
assert.equal(state.openId,asalId);
assert.equal(buka('lokasi-catatan'),true);
assert.equal(ditutup,1);
await new Promise(r=>setTimeout(r,160));
assert.ok(document.querySelector(".ed-doc [data-bid=bid-a].blk-lompat"));
const panjang={title:'Pixiv Besar',id:'koleksi',blocks:[
 {type:'heading',content:'Koleksi',meta:{level:1}},
 ...Array.from({length:10000},(_,i)=>({type:'paragraph',content:`https://pixiv.net/users/${i}`})),
 {type:'paragraph',content:'<a href="https://pixiv.net/en/users/1">https://pixiv.net/en/users/1</a>'},
 {type:'heading',content:'Anak',meta:{level:2}},
 {type:'todo',id:'akhir',content:'Baca lagi'},
 {type:'heading',content:'Kosong',meta:{level:2}},
]};
state.notes=[panjang];
const semuaProfil=await tanya(`Di catatan "Pixiv Besar" ada "pixiv.net"?`);
assert.equal(semuaProfil.bukti.cocok,10001);
assert.ok(semuaProfil.teks.length<500);
const baca='Maou, baca seluruh catatan "Pixiv Besar"';
const lap=await tanya(baca);
assert.match(lap.teks,/10001 tautan · 10000 unik · 10000 profil/);
assert.match(lap.teks,/3 bagian · 1 kosong/);
assert.equal(lap.aksi[0].sub,'akhir');
panjang.blocks.at(-2).meta={checked:true};
assert.match((await tanya('Berapa tugasnya?',{riwayatPesan:[{peran:'user',teks:baca}]})).teks,/1 selesai · 0 tersisa/);
const saat= tanya(baca);
setTimeout(()=>{panjang.locked=true;},0);
assert.match((await saat).teks,/aksesnya berubah/);
assert.doesNotMatch((await tanya(baca)).teks,/Pixiv Besar/);
const {pilihCuplikan}=await import(`../../docs/asisten/baca-mendalam.js?v=${V}`);
const potong=pilihCuplikan("a".repeat(9000)+" proyek ilustrasi", "proyek ilustrasi");
assert.ok(potong.length<=1400 && potong.includes("proyek ilustrasi"));
const {jalankanTool}=await import(`../../docs/asisten/tools.js?v=${V}`);
const sumber={id:'asli',title:'Pixiv',blocks:[{id:'awal',type:'paragraph',content:'Karya'}]};
state.notes=[sumber];
const sesi=[];
async function giliran(teks) {
  const r=await tanya(teks,{riwayatPesan:sesi});
  sesi.push({peran:'user',teks},{peran:'assistant',...r});
  return r;
}
await giliran(pesan);
await giliran('Ada ga?');
assert.equal((await giliran('Jadi ketemu gak?')).bukti.cocok,0);
const lanjut='Kalau belum ada, masukin';
const simpanLanjutan=r=>jalankanTool(r.konfirmasi.tool,r.konfirmasi.args,{sudahKonfirmasi:true});
const draftLanjut=await tanya(lanjut,{riwayatPesan:sesi});
assert.equal(sumber.blocks.length,1);
assert.ok((await simpanLanjutan(draftLanjut)).ok);
assert.match((await tanya(lanjut,{riwayatPesan:sesi})).teks,/Sudah ada/);
assert.equal((await giliran('Blok berapa?')).bukti.cocok,1);
const gerak=await tanya('Yang tadi pindahin ke atas',{riwayatPesan:sesi});
const {lihatDraf}=await import(`../../docs/asisten/edit-presisi.js?v=${V}`);
const {kartuBeda}=await import(`../../docs/asisten/diff-catatan.js?v=${V}`);
assert.match(kartuBeda(lihatDraf(gerak.konfirmasi.args.token)),/Pindah blok #1 → #0/);
assert.ok((await simpanLanjutan(gerak)).ok);
assert.match(sumber.blocks[0].content,/users\/12345/);
assert.equal((await tanya(lanjut,{riwayatPesan:[...sesi,{peran:'user',teks:'cuaca'}]})).ok,false);
sumber.locked=true;
state.notes.push({id:'lain',title:'Pixiv',blocks:[]});
assert.equal((await tanya(lanjut,{riwayatPesan:sesi})).ok,false);
assert.equal((await tanya('Ada ga?',{riwayatPesan:sesi})).bukti,undefined);
state.notes=[{id:'tepat',title:'Arsip Lama',blocks:[
  {type:'paragraph',content:'<a href=https://pixiv.net/users/&#49;23>https://pixiv.net/users/456</a>'},
  {type:'table',meta:{rows:[null,Array(1200).fill('a').concat('akhir tabel')]}},
  {type:'paragraph',content:'Karya biru'}
]}];
assert.equal((await tanya('Cari "Karya biru" di catatan "Arsip Lama"')).bukti.cocok,1);
assert.equal((await tanya('Di catatan "Arsip" ada "Karya biru"?')).bukti,undefined);
assert.equal((await tanya('Di catatan "Arsip Lama" ada ID 123?')).bukti.cocok,1);
assert.equal((await tanya('Cari "https://pixiv.net/users/456" di semua catatan')).bukti.cocok,0);
assert.equal((await tanya('Cari “https://pixiv.net/users/123” di semua catatan')).bukti.cocok,1);
const akhirTabel=await tanya('Di catatan "Arsip Lama" ada "akhir tabel"?');
assert.match(akhirTabel.teks,/R2C1201/);
assert.equal(akhirTabel.bukti.media,1);
const koleksi18={id:'koleksi18',title:'Pixiv',blocks:[
  {type:'paragraph',content:'https://www.pixiv.net/member.php?id=123'},
  {type:'paragraph',content:'<a href="https://pixiv.net/member_illust.php?mode=medium&amp;illust_id=123">Karya</a>'},
  {type:'paragraph',content:'https://www.pixiv.net/en/artworks/123?utm_source=test'}
]};
state.notes=[koleksi18];
const statistik18=await tanya('Baca catatan "Pixiv"');
assert.equal(statistik18.bukti.unik,2);
assert.match(statistik18.teks,/1 profil Pixiv unik/);
assert.match(statistik18.teks,/1 karya Pixiv unik/);
assert.equal((await tanya('Di catatan Pixiv ada https://pixiv.net/users/123')).bukti.cocok,1);
assert.equal((await tanya('Di catatan Pixiv ada https://pixiv.net/artworks/123')).bukti.cocok,2);
assert.match((await tanya('Masukin https://pixiv.net/artworks/123 ke catatan Pixiv')).teks,/Sudah ada/);
koleksi18.blocks.length=1;
assert.ok((await tanya('Masukin https://pixiv.net/artworks/123 ke catatan Pixiv')).konfirmasi);
assert.equal(koleksi18.blocks.length,1);
const video18='AbCdef_12-3';
const yt18=`https://www.youtube.com/watch?v=${video18}`;
const koleksiVideo={id:'video18',title:'Video',blocks:[
  {type:'paragraph',content:`<a href="https://youtu.be/${video18}?si=test">Video satu</a>`},
  {type:'table',meta:{rows:[[`${yt18}&t=60`,`https://youtube.com/shorts/${video18}`]]}}
]};
state.notes=[koleksiVideo];
const hasil18=await tanya(`Di catatan "Video" ada ${yt18}`);
assert.equal(hasil18.bukti.cocok,2);
assert.match(hasil18.teks,/R1C2/);
assert.equal((await tanya('Baca catatan "Video"')).bukti.unik,2);
assert.match((await tanya(`Masukin ${yt18} ke catatan "Video"`)).teks,/Sudah ada/);
const variasi18=await tanya(`Masukin ${yt18}&t=90 ke catatan "Video"`);
assert.ok(variasi18.konfirmasi);
assert.equal(koleksiVideo.blocks.length,2);
koleksiVideo.blocks.push({type:'paragraph',id:'duplikat',content:`${yt18} ${yt18} ${yt18}`});
assert.match((await tanya('Statistik catatan "Video"')).teks,/blok diperiksa/);
const distribusi=await tanya('Maou, tampilkan statistik koleksi di catatan "Video"');
assert.match(distribusi.teks,/YouTube: 6 \/ 2/);
assert.match(distribusi.teks,/66\.7%/);
assert.equal(distribusi.bukti.unik,2);
assert.doesNotMatch(distribusi.teks,/si=test/);
const snapshot18=JSON.stringify(koleksiVideo);
const cek18='Cek duplikat link di catatan "Video"';
const duplikat18=await tanya(cek18);
assert.equal(duplikat18.bukti.jumlah,6);
assert.equal(duplikat18.bukti.identik,2);
assert.equal(duplikat18.bukti.variasi,2);
assert.equal(duplikat18.bukti.unik,2);
assert.equal(duplikat18.aksi[0].sub,'duplikat');
assert.doesNotMatch(duplikat18.teks,/si=test/);
assert.equal(JSON.stringify(koleksiVideo),snapshot18);
state.notes.push({...koleksiVideo,id:'lain18'});
assert.equal((await tanya(cek18)).ok,false);
state.notes.pop();
koleksiVideo.blocks.push(...panjang.blocks);
const proses18=tanya(cek18);
setTimeout(()=>{koleksiVideo.locked=true;},0);
assert.equal((await proses18).bukti,undefined);
const tesFormat={id:'format18',title:'Tautan',blocks:[
 {id:'href18',type:'paragraph',content:'<a href="https:/salah">https://contoh.id</a>'},
 {type:'table',meta:{rows:[['https://example.org/a','https://www.pixiv.net/users/abc']]}},
 {type:'paragraph',content:'https://rahasia:sandi@example.org https://youtu.be/AbCdef_12-3 https://youtube.com/watch?v=abc&v=xyz www.example.org'},
 {type:'image',meta:{}}
]};
state.notes=[tesFormat];
const audit18=await tanya('Cek format link di catatan "Tautan"');
assert.equal(audit18.bukti.kandidat,7);
assert.equal(audit18.bukti.masalah,5);
assert.equal(audit18.bukti.media,1);
assert.equal(audit18.aksi[0].sub,'href18');
assert.match(audit18.teks,/R1C2/);
assert.match(audit18.teks,/Status online tidak diperiksa/);
assert.doesNotMatch(JSON.stringify(audit18),/rahasia|sandi|example.org/);
tesFormat.locked=true;
assert.equal((await tanya('Cari link rusak di catatan "Tautan"')).ok,false);
w.close();
console.log('OK');
