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
const {jalankanTool}=await import(`../../docs/asisten/tools.js?v=${V}`);
const n={title:'Tes',id:'contoh',blocks:['A','B','C'].map(content=>({type:'paragraph',content}))};
state.notes=[n];
const q='Di catatan "Tes", ubah "A" menjadi "D" lalu hapus "B" dan tambahkan "E" sebelum "C"';
const jalankan=r=>jalankanTool(r.konfirmasi.tool,r.konfirmasi.args,{sudahKonfirmasi:true});
const pertama=await tanya(q);
assert.equal(n.blocks.length,3);
n.blocks[0].content='X';
assert.equal((await jalankan(pertama)).ok,false);
n.blocks[0].content='A';
assert.equal((await tanya(q+' lalu hapus "Z"')).ok,false);
assert.equal(n.blocks[0].content,'A');
const r=await tanya(q);
assert.equal((await jalankan(r)).ok,true);
assert.deepEqual(n.blocks.map(b=>b.content),['D','E','C']);
assert.equal((await jalankan(r)).ok,false);
const {batalkanAksiAgenTerakhir:undo}=await import(`../../docs/asisten/tools.js?v=${V}`);
assert.ok((await undo()).ok);
assert.deepEqual(n.blocks.map(b=>b.content),['A','B','C']);
const heading=content=>({type:'heading',content,meta:{level:2}});
n.blocks=[heading('Satu'),...n.blocks,heading('Dua'),{type:'paragraph',content:'A'}];
const detail='Maou, di catatan "Tes" bagian "Satu", ganti "A" jadi "X" terus hapusin "B" dan masukin "catat lalu hapusin"';
assert.ok((await jalankan(await tanya(detail))).ok);
assert.deepEqual(n.blocks.map(b=>b.content),['Satu','X','C','catat lalu hapusin','Dua','A']);
n.blocks.push(heading('Satu'));
assert.equal((await undo()).ok,false);
assert.equal((await tanya(detail)).ok,false);
const buat=`Maou, buatkan catatan berjudul "Anime 2027":
bagian "Watching"
subbagian "Musim semi"
checklist "A & B"
poin "C"
isi "<D>"`;
const draf=await tanya(buat);
assert.equal(state.notes.length,1);
assert.ok((await jalankan(draf)).ok);
assert.deepEqual(state.notes[0].blocks.map(b=>b.type),['heading','heading','todo','bullet','paragraph']);
assert.equal(state.notes[0].blocks[4].content,'&lt;D&gt;');
assert.equal((await tanya(buat)).ok,false);
assert.ok((await undo()).ok);
assert.equal(state.notes.length,1);
assert.equal((await tanya(buat+'\nhapus semua')).ok,false);
assert.ok((await jalankan(await tanya(buat))).ok);
state.notes[0].tags.push('penting');
assert.equal((await undo()).ok,false);
const {tambahRuang}=await import(`../../docs/notes/ruang.js?v=${V}`);
const h=tambahRuang('Hobi');
const a=tambahRuang('Anime',h.id);
const detailBaru=`Buat catatan "Koleksi"
folder "Anime"
tag "#Serial, serial, favorit"
properti "Tahun" = "2027"
checklist "Tonton"`;
const pending=await tanya(detailBaru);
tambahRuang('Anime',tambahRuang('Arsip').id);
assert.equal((await jalankan(pending)).ok,false);
assert.equal((await tanya(detailBaru)).ok,false);
const pathBaru=detailBaru.replace('"Anime"','"Hobi/Anime"');
assert.equal((await tanya(pathBaru+'\nproperti "tahun" = "2028"')).ok,false);
assert.ok((await jalankan(await tanya(pathBaru))).ok);
assert.equal(state.notes[0].folderId,a.id);
assert.deepEqual(state.notes[0].tagsManual,['serial','favorit']);
assert.deepEqual(state.notes[0].props,[{k:'Tahun',v:'2027'}]);
assert.ok((await undo()).ok);
const kaya=`Bikin catatan "Karya"
nomor "Langkah pertama"
callout "Ingat"
lipat "Detail": "A & B"
tabel "Nama | Nilai; Anime A | 9; Anime B | 8"`;
assert.equal((await tanya(kaya.replace(' | 8',''))).ok,false);
assert.ok((await jalankan(await tanya(kaya))).ok);
assert.deepEqual(state.notes[0].blocks.map(b=>b.type),['ordered-list','callout','toggle','table']);
assert.equal(state.notes[0].blocks[2].content,'A &amp; B');
assert.match((await tanya('Di catatan Karya ada "Anime B"?')).teks,/R3C1/);
const karya=state.notes[0];
karya.blocks.unshift(heading('Referensi'),{type:'image',meta:{blobId:'tetap'}},{type:'heading',content:'Anak',meta:{level:3}});
const awal=JSON.stringify(karya.blocks);
const sisip='Di catatan "Karya" bagian "Referensi", tambahkan di akhir:\nchecklist "Baca"\npoin "A & B"';
const usul=await tanya(sisip);
assert.equal(JSON.stringify(karya.blocks),awal);
assert.ok((await jalankan(usul)).ok);
assert.deepEqual(karya.blocks.slice(0,5).map(b=>b.type),['heading','image','todo','bullet','heading']);
assert.ok((await undo()).ok);
assert.equal(JSON.stringify(karya.blocks),awal);
assert.equal((await tanya(sisip+'\ntag "test"')).ok,false);
assert.ok((await jalankan(await tanya(sisip.replace('akhir','awal')))).ok);
assert.equal(karya.blocks[1].type,'todo');
assert.ok((await undo()).ok);
const tiru='Di catatan "Karya" bagian "Referensi", tambahkan: ikuti format "Lanjut"';
assert.equal((await tanya(tiru)).ok,false);
karya.blocks.splice(2,0,{type:'todo',content:'Lama',meta:{checked:true,due:'2027-01-01'}});
assert.ok((await jalankan(await tanya(tiru))).ok);
assert.equal(karya.blocks[3].type,'todo');
assert.equal(karya.blocks[3].meta.checked,false);
assert.equal(karya.blocks[3].meta.due,undefined);
assert.ok((await undo()).ok);
karya.blocks[2].content='<strong><i>Asli</i></strong>';
assert.ok((await jalankan(await tanya(tiru))).ok);
assert.equal(karya.blocks[3].content,'<strong><i>Lanjut</i></strong>');
assert.ok((await undo()).ok);
karya.blocks[2].content='<a href="https://example.org">Asli</a>';
assert.ok((await jalankan(await tanya(tiru))).ok);
assert.equal(karya.blocks[3].content,'Lanjut');
assert.ok((await undo()).ok);
const pix={id:'pix',title:'List of Pixiv Collections',blocks:[{type:'bullet',content:'<a href="https://pixiv.net/users/123">A</a>'}]};
state.notes.push(pix);
const natural='Maou, masukin link https://www.pixiv.net/en/users/123 ke koleksi Pixiv-ku ya, samain formatnya seperti yang lain, taruh paling bawah. Kalau sudah ada, jangan ditambahkan lagi.';
assert.match((await tanya(natural)).teks,/Sudah ada/);
const baru=natural.replace('123','1234');
assert.ok((await jalankan(await tanya(baru))).ok);
assert.equal(pix.blocks[1].type,'bullet');
assert.equal(pix.blocks[1].content,'https://www.pixiv.net/en/users/1234');
assert.match((await tanya(baru)).teks,/Sudah ada/);
assert.equal((await tanya(baru+' kecuali hari ini')).ok,false);
assert.ok((await undo()).ok);
const batch=`Masukin link https://pixiv.net/users/123
https://pixiv.net/users/42
https://www.pixiv.net/en/users/42
https://pixiv.net/users/43 ke koleksi Pixiv, samain formatnya`;
const plan=await tanya(batch);
assert.match(plan.teks,/Baru: 2 · Dilewati: 2/);
assert.ok((await jalankan(plan)).ok);
assert.deepEqual(pix.blocks.slice(1).map(b=>b.content),['https://pixiv.net/users/42','https://pixiv.net/users/43']);
assert.match((await tanya(batch)).teks,/Sudah ada/);
assert.ok((await undo()).ok);
const lanjut=teks=>tanya('Simpan yang tadi ke koleksi Pixiv',{riwayatPesan:[{peran:'user',teks},{peran:'assistant',teks:'https://example.org'}]});
assert.equal((await lanjut(batch)).ok,false);
assert.equal((await lanjut('Halo')).ok,false);
assert.match((await lanjut('https://pixiv.net/users/44')).teks,/users\/44/);
const tambahLama=targetJudul=>jalankanTool('catatan_tambah_isi',{targetJudul,isi:'Uji'});
assert.equal((await tambahLama('Pixiv')).ok,false);
const kembar={...pix,id:'kembar'};
state.notes.push(kembar);
assert.equal((await tambahLama(pix.title)).ok,false);
state.notes.pop();
assert.ok((await tambahLama(pix.title)).ok);
assert.ok(pix.updatedAt);
assert.ok((await undo()).ok);
assert.equal(pix.blocks.length,1);
const besar={id:'besar',title:'Besar',blocks:Array.from({length:10000},(_,i)=>({type:'paragraph',content:`https://example.org/${i}`}))};
state.notes.push(besar);
assert.match((await tanya('Simpan https://example.org/9999 ke catatan "Besar"')).teks,/Sudah ada/);
state.notes.pop();
assert.ok((await jalankanTool('catatan_buat',{judul:'Jaga'})).ok);
state.notes[0].title='Jangan hapus';
assert.equal((await undo()).ok,false);
assert.equal(state.notes[0].title,'Jangan hapus');
// Gagal membuat snapshot penyimpanan: jangan sisakan perubahan dalam memori.
const seq=state.seq;
const sebelum=JSON.stringify(state.notes);
try {
  state.seq=1n;
  assert.equal((await tambahLama(pix.title)).ok,false);
  assert.equal((await jalankanTool('catatan_buat',{judul:'Tidak tersimpan'})).ok,false);
  assert.equal((await jalankan(await tanya(baru))).ok,false);
  assert.equal(JSON.stringify(state.notes),sebelum);
} finally { state.seq=seq; }
const desain={id:'desain',title:'Desain',blocks:[heading('Rambut'),
  {type:'paragraph',id:'p1',content:'<b>putih</b> keputihan <a href="https://x/putih">putih</a> <code>putih</code> https://x/putih'},
  {type:'todo',content:'putih dan putih',meta:{checked:true}},heading('Baju'),{type:'paragraph',content:'putih'}]};
state.notes.push(desain);
const asal=JSON.stringify(desain);
const edit='Maou, di catatan "Desain" bagian "Rambut", ganti semua kata "putih" jadi "merah"';
assert.equal((await tanya(edit.replace('semua ',''))).ok,false);
const d=await tanya(edit);
assert.equal(JSON.stringify(desain),asal);
assert.match(d.teks,/#2 × 2/);
assert.ok((await jalankan(d)).ok);
assert.equal(desain.blocks[1].content,JSON.parse(asal).blocks[1].content.replace('<b>putih','<b>merah'));
assert.equal(desain.blocks[2].content,'merah dan merah');
assert.equal(desain.blocks[2].meta.checked,true);
assert.equal(desain.blocks[4].content,'putih');
assert.ok((await undo()).ok);
assert.equal(JSON.stringify(desain),asal);
assert.ok((await jalankan(await tanya(edit.replace('semua','terakhir')))).ok);
assert.equal(desain.blocks[2].content,'putih dan merah');
assert.ok((await undo()).ok);
assert.ok((await jalankan(await tanya(edit.replace('semua','pertama').replace('merah','<em>')))).ok);
assert.match(desain.blocks[1].content,/&lt;em&gt;/);
assert.ok((await undo()).ok);
const kecuali=edit.replace(' bagian "Rambut"','')+', kecuali bagian "Rambut"';
assert.equal((await tanya(kecuali.replace('Rambut','Tidak ada'))).ok,false);
assert.ok((await jalankan(await tanya(kecuali))).ok);
assert.equal(desain.blocks[2].content,'putih dan putih');
assert.equal(desain.blocks[4].content,'merah');
assert.ok((await undo()).ok);
assert.ok((await jalankan(await tanya(edit.replace('semua kata "putih"','frasa "putih dan"')))).ok);
assert.equal(desain.blocks[2].content,'merah putih');
assert.ok((await undo()).ok);
assert.equal((await tanya(edit+'\nganti kata "hilang" jadi "baru"')).ok,false);
assert.equal(JSON.stringify(desain),asal);
assert.ok((await jalankan(await tanya(edit+'\nganti frasa "merah dan" jadi "biru atau"'))).ok);
assert.equal(desain.blocks[2].content,'biru atau merah');
assert.ok((await undo()).ok);
assert.equal(JSON.stringify(desain),asal);
const bersih={id:'bersih',title:'Bersih',blocks:[heading('A'),
 ...['contoh lama','contoh lama','<br>','<a href="a">lama</a>'].map(content=>({type:'paragraph',content})),
 ...[{checked:true,done:42},{checked:false},{checked:true,due:1}].map(meta=>({type:'todo',content:'Tugas',meta})),
 {type:'image',meta:{blobId:'jaga'}},heading('B'),{type:'paragraph',content:'contoh lama'}]};
state.notes.push(bersih);
const semula=JSON.stringify(bersih);
const bersihkan=aksi=>tanya(`Di catatan "Bersih", hapus ${aksi}`);
for(const [aksi,idx] of [['paragraf duplikat',2],['paragraf kosong',3],['checklist yang sudah selesai',5]]) {
  const r=await bersihkan(aksi);
  assert.equal(JSON.stringify(bersih),semula);
  assert.ok((await jalankan(r)).ok);
  assert.deepEqual(bersih.blocks,JSON.parse(semula).blocks.filter((_,i)=>i!==idx));
  assert.ok((await undo()).ok);
}
assert.ok((await jalankan(await bersihkan('paragraf mengandung "lama" kecuali bagian "B"'))).ok);
assert.equal(bersih.blocks.length,9);
assert.ok((await undo()).ok);
assert.ok((await jalankan(await bersihkan('terakhir kata "lama"'))).ok);
assert.equal(bersih.blocks.at(-1).content,'contoh ');
assert.ok((await undo()).ok);
assert.equal(JSON.stringify(bersih),semula);
const campur=`Di catatan "Bersih" bagian "A",
hapus paragraf duplikat
hapus paragraf kosong
ganti kata "lama" jadi "baru"
tambahkan poin "contoh baru" kalau belum ada
tambahkan checklist "Periksa" jika belum ada`;
const padu=await tanya(campur);
assert.match(padu.teks,/dilewati/);
assert.equal(JSON.stringify(bersih),semula);
assert.ok((await jalankan(padu)).ok);
assert.equal(bersih.blocks[1].content,'contoh baru');
assert.equal(bersih.blocks.at(-3).type,'todo');
assert.equal(bersih.blocks.at(-3).content,'Periksa');
assert.equal(bersih.blocks.at(-1).content,'contoh lama');
assert.ok((await undo()).ok);
assert.equal(JSON.stringify(bersih),semula);
assert.equal((await tanya(campur+'\nhapus kata "hilang"')).ok,false);
assert.equal(JSON.stringify(bersih),semula);
const satuBaris=campur.replaceAll('\n',' lalu ').replace(', lalu ', ', ');
const sambung=await tanya(satuBaris);
assert.equal(sambung.teks,padu.teks);
bersih.locked=true;
assert.equal((await jalankan(sambung)).ok,false);
delete bersih.locked;
assert.equal(JSON.stringify(bersih),semula);
const ulang=await tanya('Di catatan "Bersih", tambahkan "contoh lama" jika belum ada');
assert.equal(ulang.konfirmasi,undefined);
assert.match(ulang.teks,/dilewati/);
const kondisi=`Di catatan "Bersih",
ganti semua kata "lama" jadi "baru"
jika ada "contoh baru", tambahkan checklist "Cek" di awal, jika tidak tambahkan "Kosong"
lindungi bagian "B"`;
const syarat=await tanya(kondisi);
assert.ok((await jalankan(syarat)).ok);
assert.equal(bersih.blocks[0].content,'Cek');
assert.equal(bersih.blocks.at(-1).content,'contoh lama');
assert.ok((await undo()).ok);
assert.equal((await tanya(kondisi.replace(' di awal',''))).ok,false);
assert.equal((await tanya(kondisi.replace('"B"','"Hilang"'))).ok,false);
const cabang=await tanya('Di catatan "Bersih", jika ada "zzz" maka catat "Satu", jika tidak catat "Dua"');
assert.ok((await jalankan(cabang)).ok);
assert.equal(bersih.blocks.at(-1).content,'Dua');
assert.ok((await undo()).ok);
assert.equal(JSON.stringify(bersih),semula);
const tautan='Di catatan "List of Pixiv Collections", tambahkan link "https://pixiv.net/users/123 https://pixiv.net/users/78 https://www.pixiv.net/en/users/78"';
const gabung=await tanya(tautan+'\njika langkah tadi berhasil, catat "Diperbarui"');
assert.match(gabung.teks,/Baru: 1 · Dilewati: 2/);
const disimpan=await jalankan(gabung);
assert.ok(disimpan.ok);
assert.match(disimpan.teks,/Operasi: 2/);
assert.equal(pix.blocks.at(-1).content,'Diperbarui');
assert.equal(pix.blocks.at(-2).type,'bullet');
const lewat=await tanya(tautan+'\njika langkah tadi dilewati, catat "Sudah lengkap"');
assert.match(lewat.teks,/Sudah lengkap/);
assert.ok((await undo()).ok);
assert.equal((await jalankan(lewat)).ok,false);
assert.equal((await tanya(tautan.replace('https://pixiv.net/users/78','rusak'))).ok,false);
const {pilihTujuanEdit:pilih}=await import(`../../docs/asisten/edit-presisi.js?v=${V}`);
const favorit={id:'fav',title:'Pixiv Favorit',blocks:[{type:'bullet',content:'Lama'}]};
state.notes.push(favorit);
const pilihan=await tanya(baru);
assert.equal(pilihan.aksi.length,3);
const idPilihan=pilihan.aksi.find(x=>x.label===favorit.title).target;
const opsi=pilih(idPilihan);
assert.equal(favorit.blocks.length,1);
assert.equal(pilih(idPilihan).ok,false);
assert.ok((await jalankan(opsi)).ok);
assert.equal(favorit.blocks.length,2);
assert.equal(pix.blocks.length,1);
assert.ok((await undo()).ok);
const terkunci=await tanya(baru);
favorit.locked=true;
assert.equal(pilih(terkunci.aksi[1].target).ok,false);
delete favorit.locked;
const batalPilihan=await tanya(baru);
assert.equal(pilih(batalPilihan.aksi.at(-1).target).konfirmasi,undefined);
assert.equal(pilih(batalPilihan.aksi[0].target).ok,false);
assert.equal((await tanya('Di catatan "Desain", ganti semua kata "putih" jadi "hijau" lalu ganti semua kata "hijau" jadi "putih"')).ok,false);
const gaya='Di catatan "Desain" bagian "Rambut", miringkan semua kata "putih" lalu sorot semua kata "putih" lalu warnai semua kata "putih" #ABCDEF';
const format=await tanya(gaya);
assert.ok((await jalankan(format)).ok);
assert.match(desain.blocks[1].content,/<b><i><span class="hl"><span class="wrn" data-warna="#abcdef"/);
assert.match(desain.blocks[1].content,/<code>putih<\/code>/);
assert.equal(desain.blocks[4].content,'putih');
assert.equal(desain.blocks[2].content.match(/class="wrn"/g).length,2);
assert.ok((await undo()).ok);
assert.equal(JSON.stringify(desain),asal);
assert.equal((await tanya(gaya.replace('#ABCDEF','red'))).ok,false);
const struktur='Di catatan "Desain", ubah judul bagian "Baju" menjadi "Pakaian" lalu buka centang "putih dan putih" lalu ubah paragraf "putih" menjadi poin';
assert.ok((await jalankan(await tanya(struktur))).ok);
assert.equal(desain.blocks[3].content,'Pakaian');
assert.equal(desain.blocks[4].type,'bullet');
assert.equal(desain.blocks[2].meta.checked,false);
assert.ok((await undo()).ok);
assert.equal(JSON.stringify(desain),asal);
assert.equal((await tanya(struktur+'\nlindungi bagian "Baju"')).ok,false);
const anime={id:'anime',title:'Anime',blocks:[{type:'table',id:'tb',meta:{rows:[['Nama','Rating','Status'],['Frieren','9','Watching'],['Lain','=1+8','Watching']]}}]};
state.notes.push(anime);
const sebelumTabel=JSON.stringify(anime);
const tabelAnime='Di catatan "Anime", ubah kolom "Rating" baris "Frieren" menjadi "9.5" lalu ubah kolom "Status" baris "Frieren" menjadi "Completed" lalu tambahkan baris "Bocchi | 9 | Watching" lalu tambahkan kolom "Genre"';
const tabelPlan=await tanya(tabelAnime);
assert.match(tabelPlan.teks,/R2C2/);
assert.equal(JSON.stringify(anime),sebelumTabel);
assert.ok((await jalankan(tabelPlan)).ok);
assert.deepEqual(anime.blocks[0].meta.rows.slice(1),[['Frieren','9.5','Completed',''],['Lain','=1+8','Watching',''],['Bocchi','9','Watching','']]);
assert.ok((await undo()).ok);
for (const salah of [tabelAnime.replace('Frieren','Lain'),tabelAnime.replace('Bocchi','Frieren'),tabelAnime.replace('Genre','Rating'),tabelAnime.replace('9.5','=2+2')]) assert.equal((await tanya(salah)).ok,false);
assert.equal(JSON.stringify(anime),sebelumTabel);
anime.blocks.push({type:'callout',content:'<a href="https://example.org/a" rel="noopener">lama</a>'},{type:'toggle',content:'awal',meta:{summary:'Info',open:false}});
const asliKaya=JSON.stringify(anime);
const rich=`Di catatan "Anime",
ubah tautan "https://example.org/a" menjadi "https://example.org/b"
ubah label tautan "https://example.org/b" menjadi "A & B"
ubah judul lipat "Info" menjadi "Detail"
ubah isi lipat "Detail" menjadi "<baru>"
ubah status lipat "Detail" menjadi "buka"`;
assert.ok((await jalankan(await tanya(rich))).ok);
assert.equal(anime.blocks[1].content,'<a href="https://example.org/b" rel="noopener">A &amp; B</a>');
assert.equal(anime.blocks[2].content,'&lt;baru&gt;');
assert.equal(anime.blocks[2].meta.open,true);
assert.ok((await undo()).ok);
assert.equal((await tanya(rich.replace('https://example.org/b','javascript:alert(1)'))).ok,false);
assert.equal(JSON.stringify(anime),asliKaya);
const {lihatDraf,pilihBlok,batalDraf}=await import(`../../docs/asisten/edit-presisi.js?v=${V}`);
const {kartuBeda}=await import(`../../docs/asisten/diff-catatan.js?v=${V}`);
const contoh={id:'contoh-diff',title:'Diff',blocks:['satu','dua'].map(id=>({id,type:'paragraph',content:'lama '+id}))};
state.notes.push(contoh);
const usulkan=()=>tanya('Di catatan "Diff", ganti semua kata "lama" jadi "<baru>"');
const usulan=await usulkan();
const tokenDiff=usulan.konfirmasi.args.token;
const htmlDiff=kartuBeda(lihatDraf(tokenDiff));
assert.match(htmlDiff,/data-ma-blok="1"/);
assert.doesNotMatch(htmlDiff,/<baru>/);
assert.ok(pilihBlok(tokenDiff,1,false));
assert.ok((await jalankan(usulan)).ok);
assert.equal(contoh.blocks[1].content,'lama dua');
assert.equal(contoh.blocks[0].content,'&lt;baru&gt; satu');
assert.ok((await undo()).ok);
const batalDiff=await usulkan();
batalDraf(batalDiff.konfirmasi.args.token);
assert.equal((await jalankan(batalDiff)).ok,false);
const {pulihPresisi,dapatPulihPresisi}=await import(`../../docs/asisten/tools.js?v=${V}`);
const histori=await jalankan(await usulkan());
const idUndo=histori.aksi.find(x=>x.jenis==='undo-presisi').target;
assert.ok(dapatPulihPresisi(idUndo));
assert.equal(await pulihPresisi('token-lain'),false);
assert.ok(await pulihPresisi(idUndo));
assert.equal(contoh.blocks[0].content,'lama satu');
assert.equal(await pulihPresisi(idUndo),false);
const konflik=await jalankan(await usulkan());
contoh.blocks[0].content='edit manual';
assert.equal(await pulihPresisi(konflik.aksi[1].target),false);
assert.equal(contoh.blocks[0].content,'edit manual');
const naturalN={id:'naturalN',title:'Jadi',blocks:['A','B','C'].map(content=>({type:'paragraph',content}))};
state.notes=[naturalN];
const balikN=await tanya('Maou, bantu gantiin “A” jadi “terus hapus” setelah itu hapusin “B” di catatan “Jadi” ya!');
assert.ok(balikN.konfirmasi,balikN.teks);
assert.equal(naturalN.blocks.length,3);
assert.ok((await jalankan(balikN)).ok);
assert.deepEqual(naturalN.blocks.map(b=>b.content),['terus hapus','C']);
const literalN=await tanya('Di catatan "Jadi", tambahkan di akhir: isi "abis jadi terus hapusin"');
assert.ok(literalN.konfirmasi,literalN.teks);
assert.ok((await jalankan(literalN)).ok);
assert.equal(naturalN.blocks.at(-1).content,'abis jadi terus hapusin');
assert.equal((await tanya('Di catatan "Jadi", hapus "C" lalu jangan sentuh bagian "Rahasia"')).konfirmasi,undefined);
// Snapshot tidak bisa diserialkan: jangan laporkan sukses atau hilangkan hak Undo.
const seqAsli=state.seq;
const sebelumGagal=JSON.stringify(naturalN);
state.seq=1n;
assert.equal((await undo()).ok,false);
assert.equal(JSON.stringify(naturalN),sebelumGagal);
state.seq=seqAsli;
const sekali=undo();
assert.equal((await undo()).ok,false);
assert.ok((await sekali).ok);
assert.equal(naturalN.blocks.length,2);
assert.ok((await jalankan(await tanya(buat))).ok);
const baruUndo=state.notes[0];
state.seq=1n;
assert.equal((await undo()).ok,false);
assert.equal(state.notes[0],baruUndo);
state.seq=seqAsli;
assert.ok((await undo()).ok);
assert.ok(!state.notes.includes(baruUndo));
w.close();
console.log('OK');
