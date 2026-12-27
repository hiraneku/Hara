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
const a={id:'a',title:'Riset',tagsManual:['Proyek'],blocks:[{id:'sel',type:'table',meta:{rows:[['Bunga','Ilustrasi']]}}]};
const b={id:'b',title:'Proyek Ilustrasi',blocks:[]};
const c={id:'c',title:'Proyek',blocks:[{id:'teks',type:'paragraph',content:'ilustrasinya <a href="https://example.org/ilustrasi">contoh</a>'}]};
state.notes=[a,b,c,{...b,id:'d',title:'Proyek Ilustrasi Rahasia',locked:true},{...b,id:'e',deletedAt:1}];
const q='Maou, cari catatan tentang "proyek ilustrasi"';
const r=await tanya(q);
assert.equal(r.bukti.catatan,3);
assert.equal(r.bukti.terkait,2);
assert.deepEqual(r.aksi.map(x=>x.target),['b','a']);
assert.equal(r.aksi[1].sub,'sel');
assert.match(r.teks,/R1C2/);
assert.doesNotMatch(r.teks,/Rahasia/);
assert.equal((await tanya('Dari semua catatanku, mana saja yang berhubungan dengan proyek ilustrasi?')).bukti.terkait,2);
assert.equal((await tanya('Cari catatan tentang "bunga"')).bukti.terkait,1);
assert.equal((await tanya('Cari catatan tentang senja')).bukti.terkait,0);
const {statusIndeks,kosongkanIndeks}=await import(`../../docs/asisten/indeks-pengetahuan.js?v=${V}`);
kosongkanIndeks();
await tanya(q);
const awal=statusIndeks();
assert.equal(awal.catatan,2);
await tanya(q);
assert.equal(statusIndeks().terpakai-awal.terpakai,2);
c.blocks[0].content='Ilustrasi';
assert.equal((await tanya(q)).bukti.terkait,3);
a.blocks[0].meta.rows[0][1]='Biru';
b.title='Proyek';
assert.equal((await tanya(q)).bukti.terkait,1);
b.tags=['ilustrasi'];
assert.equal((await tanya(q)).bukti.terkait,2);
c.deletedAt=1;
b.locked=true;
assert.equal((await tanya(q)).bukti.terkait,0);
assert.equal(statusIndeks().catatan,0);
state.notes=Array.from({length:150},(_,i)=>({id:'n'+i,title:'Topik',blocks:[]}));
assert.equal((await tanya('Cari catatan tentang topik halaman 19')).aksi.length,6);
assert.ok(statusIndeks().catatan<=128 && statusIndeks().biaya<=40000);
const penuh=statusIndeks();
await tanya('Cari catatan tentang topik');
assert.equal(statusIndeks().terpakai-penuh.terpakai,128);
document.dispatchEvent(new w.Event('hara-kunci-catatan'));
assert.equal(statusIndeks().catatan,0);
state.notes=[{id:'panjang',title:'Rencana',blocks:Array.from({length:1500},(_,i)=>({id:'i'+i,type:'paragraph',content:'Ilustrasi'}))}];
const proses=tanya('Cari catatan tentang ilustrasi');
setTimeout(()=>{state.notes[0].locked=true;},0);
assert.equal((await proses).bukti,undefined);
assert.equal(statusIndeks().catatan,0);
state.notes=['Artist: Yuki','Alias: Aki, Yuki','Yukiko','https://www.pixiv.net/en/users/123','https://pixiv.net/artworks/123'].map((content,i)=>({id:'e'+i,title:'Koleksi '+i,blocks:[{id:'b'+i,type:'paragraph',content}]}));
const nama=await tanya('Cari identitas Yuki');
assert.deepEqual(nama.aksi.map(x=>x.sub),['b0','b1']);
assert.deepEqual((await tanya('Cari profil Pixiv 123')).aksi.map(x=>x.sub),['b3']);
state.notes[0].locked=true;
state.notes[1].blocks[0].content='Alias: Yukiko';
assert.equal((await tanya('Cari artist Yuki')).bukti.terkait,0);
state.notes=['Pusat','C#','Balik','Ganda','Ganda','Rahasia'].map((title,i)=>({title,id:'w'+i,locked:i===5,blocks:[{type:'paragraph',id:'x'+i,content:['[[C#|kode]] [[C#]] [[Ganda]] [[Rahasia]] [[Pusat]]','','[[pusat#Bab|alias]]'][i]||''}]}));
const rel=await tanya('Hubungan catatan "Pusat"');
assert.deepEqual(rel.aksi.map(x=>x.target),['w1','w2']);
assert.ok(!rel.teks.includes('Rahasia'));
assert.equal((await tanya('Backlink "Pusat"')).aksi[0].sub,'x2');
assert.equal((await tanya('Catatan ini terhubung ke catatan apa saja?',{catatanKonteks:{id:'w0'}})).bukti.terkait,2);
state.notes[2].blocks[0].content='';
assert.equal((await tanya('Backlink "Pusat"')).bukti.terkait,0);
state.notes=[{id:'org',title:'Pixiv',tagsManual:['Seni'],folderId:'Karya',props:[{k:'Project',v:'Hara'}],blocks:[]},{id:'lain',title:'Seni',blocks:[]}];
const ctx={catatanKonteks:{id:'org'}};
for (const pesan of ['Catatan apa saja yang punya tag #seni?', 'Cari semua catatan yang berhubungan dengan proyek ini','Di folder ini ada catatan tentang Pixiv nggak?', 'Cari catatan di folder Karya']) {
  assert.deepEqual((await tanya(pesan,ctx)).aksi.map(x=>x.target),['org'],pesan);
}
assert.equal((await tanya('Ada catatan yang belum punya tag?')).aksi[0].target,'lain');
state.notes[0].props.push({k:'Proyek',v:'Lain'});
assert.equal((await tanya('Cari catatan proyek ini',ctx)).ok,false);
state.notes=['Favorite Artists','お気に入り アーティスト','Daftar','Artist','Artistic','Rahasia'].map((title,i)=>({title,id:'s'+i,locked:i===5,blocks:[{type:'paragraph',id:'p'+i,content:i===2||i===5?'seniman favorit':''}]}));
const lintas=await tanya('Cari catatan tentang seniman favorit');
assert.deepEqual(lintas.aksi.map(x=>x.target),['s2','s0','s1']);
assert.match(lintas.teks,/seniman → アーティスト/);
assert.match(lintas.teks,/Kata persis: 1 · Dengan padanan lokal: 2/);
assert.equal((await tanya('Cari catatan tentang "seniman favorit"')).bukti.terkait,1);
assert.equal((await tanya('Cari catatan tentang アーティスト')).bukti.terkait,4);
assert.equal((await tanya('Cari identitas seniman')).bukti.terkait,0);
state.notes[0].tags=['artist'];
assert.equal((await tanya('Cari catatan dengan tag seniman')).bukti.terkait,0);
state.notes=['[[B]] [[B#Bab]]','[[A]] [[C]]','[[C]]','[[Rahasia]] [[Hilang]]','[[D]]'].map((content,i)=>({id:'g'+i,title:['A','B','C','D','Rahasia'][i],locked:i===4,blocks:[{type:'paragraph',content}]}));
const graf=await tanya('Catatan mana yang paling banyak terhubung dengan catatan lain?');
assert.deepEqual(graf.aksi.map(x=>x.target),['g1','g0','g2']);
assert.match(graf.teks,/B — 2/);
assert.match(graf.teks,/A — 1/);
assert.deepEqual((await tanya('Ada catatan yang berdiri sendiri dan belum terhubung ke mana pun?')).aksi.map(x=>x.target),['g3']);
state.notes[1].blocks[0].content='';
assert.equal((await tanya('Graf pengetahuan')).bukti.terkait,2);
state.notes=['Favorite Artists','Lain','Seniman Favorit','Riset','Musik','Rahasia'].map((title,i)=>({title,id:'h'+i,folderId:'Karya',locked:i===5,tags:i===1||i===3?['seni']:[],blocks:[{type:'paragraph',content:i===3?'[[Favorite Artists]]':''}]}));
const mirip=await tanya('Cari catatan yang mirip dengan catatan ini',{catatanKonteks:{id:'h0'}});
assert.deepEqual(mirip.aksi.map(x=>x.target),['h3','h2']);
assert.match(mirip.teks,/padanan: 2/);
assert.match(mirip.teks,/Wikilink/);
assert.equal((await tanya('Ada catatan lain yang membahas hal serupa?')).ok,false);
assert.equal((await tanya('Cari catatan mirip dengan "Riset"')).bukti.terkait,3);
state.notes=['[[B]]','', '[[B#X|alias]] [[D]]','', '[[A]] [[D]]'].map((content,i)=>({id:'j'+i,title:'ABCDE'[i],locked:i===4,blocks:[{type:'paragraph',id:'b'+i,content}]}));
const jalur=await tanya('Apa hubungan antara "A" dan "D"?');
assert.match(jalur.teks,/A #1 → B\nB ← C #1\nC #1 → D/);
assert.deepEqual(jalur.aksi.map(x=>x.sub),['b0','b2']);
assert.equal(jalur.bukti.terkait,4);
state.notes[0].blocks[0].content='[[D]]';
assert.equal((await tanya('Cari jalur dari catatan ini ke "D"',{catatanKonteks:{id:'j0'}})).aksi.length,1);
state.notes[0].blocks[0].content='';
assert.equal((await tanya('Hubungan "A" dengan "D"')).bukti.terkait,0);
state.notes.push({...state.notes[0],id:'duplikat'});
assert.match((await tanya('Hubungan "A" dengan "D"')).teks,/Yang mana yang dimaksud/);
const sel={type:'table',meta:{rows:[['[[N1]]']]}};
state.notes=Array.from({length:1000},(_,i)=>({id:'n'+i,title:'N'+i,blocks:[i?{id:'b'+i,type:'paragraph',content:'[[N'+(i+1)+']]'}:sel]}));
const scan=tanya('Graf pengetahuan');
setTimeout(()=>{sel.meta.rows[0][0]='';},0);
assert.equal((await scan).bukti,undefined);
const mulai=performance.now();
const panjang=await tanya('Hubungan "N1" dengan "N999"');
assert.equal(panjang.bukti.terkait,999);
assert.equal(panjang.aksi.length,8);
console.log('1000 notes ms',Math.round(performance.now()-mulai),statusIndeks());
const putus=tanya('Graf pengetahuan');
setTimeout(()=>w.dispatchEvent(new w.Event('pagehide')),0);
assert.equal((await putus).bukti,undefined);
assert.equal(statusIndeks().catatan,0);

// 19K.5: entitas eksplisit, sumber tabel, homonim, dan klarifikasi judul.
state.notes=[
  {id:'en1',title:'Profil A',blocks:[
    {id:'ep1',type:'paragraph',content:'Artist: Yuki\nAlias: Aki, Yukiko'},
    {id:'et1',type:'table',meta:{rows:[['Nama','Yuki'],['Alias','Aki、Hana']]}},
  ]},
  {id:'en2',title:'Profil B',blocks:[{id:'ep2',type:'paragraph',content:'Nama: Yuki'}]},
  {id:'prosa',title:'Prosa',blocks:[{id:'pp',type:'paragraph',content:'Yuki datang tanpa label'}]},
  {id:'karya',title:'Karya',blocks:[{id:'kp',type:'paragraph',content:'https://pixiv.net/artworks/123'}]},
  {id:'profil',title:'Profil Pixiv',blocks:[{id:'up',type:'paragraph',content:'<a href="https://pixiv.net/users/123">Yuki</a>'}]},
];
const en1=state.notes[0], en2=state.notes[1];
kosongkanIndeks();
const semuaEntitas=await tanya('Cari identitas Yuki');
assert.deepEqual(new Set(semuaEntitas.aksi.map(x=>x.target)),new Set(['en1','en2']));
assert.ok(!semuaEntitas.aksi.some(x=>['prosa','karya','profil'].includes(x.target)));
assert.match(semuaEntitas.teks,/tidak digabung otomatis/);
const tabelEntitas=await tanya('Cari identitas Hana');
assert.deepEqual(tabelEntitas.aksi.map(x=>x.target),['en1']);
assert.match(tabelEntitas.teks,/R2C2/);
assert.deepEqual((await tanya('Cari alias Aki')).aksi.map(x=>x.target),['en1']);
const tanpaInferensi=await tanya('Cari identitas Aki');
assert.deepEqual(tanpaInferensi.aksi.map(x=>x.target),['en1']);
const diSatu=await tanya('Cari identitas "Yuki" di catatan "Profil B"');
assert.deepEqual(diSatu.aksi.map(x=>x.target),['en2']);
assert.equal(diSatu.bukti.catatan,1);
const profil=await tanya('Cari profil Pixiv 123');
assert.deepEqual(profil.aksi.map(x=>x.target),['profil']);
assert.ok(!profil.aksi.some(x=>x.target==='karya'));
state.notes.push(
  {id:'dup1',title:'Profil B',blocks:[{id:'d1',type:'paragraph',content:'Nama: Yuki'}]},
  {id:'dup2',title:'Profil B',blocks:[{id:'d2',type:'paragraph',content:'Nama: Yuki'}]},
);
const ambigu=await tanya('Cari identitas Yuki di catatan "Profil B"');
assert.notEqual(ambigu.ok,false);
assert.match(ambigu.teks,/Yang mana yang dimaksud/);
assert.equal(ambigu.aksi.length,3);
state.notes=state.notes.filter(n=>!['dup1','dup2'].includes(n.id));
en2.locked=true;
assert.equal((await tanya('Cari identitas Yuki di catatan "Profil B"')).ok,false);
en2.locked=false;
en2.blocks[0].content='Nama: Yukiko';
assert.equal((await tanya('Cari identitas Yuki di catatan "Profil B"')).bukti.terkait,0);
en1.blocks[1].meta.rows[1][1]='Aki、Sora';
assert.equal((await tanya('Cari identitas Hana')).bukti.terkait,0);

// 19K.6: identitas profil lintas platform tetap terpisah dari konten.
state.notes=[
  {id:'xprofil',title:'Akun X',blocks:[{id:'xp',type:'paragraph',content:'https://x.com/Yuki?s=20'}]},
  {id:'xpost',title:'Post X',blocks:[{id:'xs',type:'paragraph',content:'https://x.com/yuki/status/123'}]},
  {id:'ghprofil',title:'Akun GitHub',blocks:[{id:'gp',type:'paragraph',content:'https://github.com/Yuki/'}]},
  {id:'ghrepo',title:'Repo GitHub',blocks:[{id:'gr',type:'paragraph',content:'https://github.com/yuki/Hara'}]},
  {id:'ytprofil',title:'Akun YouTube',blocks:[{id:'yp',type:'paragraph',content:'https://youtube.com/@Yuki'}]},
  {id:'ytvideo',title:'Video YouTube',blocks:[{id:'yv',type:'paragraph',content:'https://youtu.be/AbCdef_12-3'}]},
  {id:'igprofil',title:'Akun Instagram',blocks:[{id:'ip',type:'paragraph',content:'https://instagram.com/Yuki._Art'}]},
  {id:'spotifyprofil',title:'Artis Spotify',blocks:[{id:'sp',type:'paragraph',content:'https://open.spotify.com/artist/0123456789abcdefABCDEF'}]},
  {id:'danprofil',title:'Akun Danbooru',blocks:[{id:'dp',type:'paragraph',content:'https://danbooru.donmai.us/users/123'}]},
  {id:'artprofil',title:'Akun ArtStation',blocks:[{id:'ap',type:'paragraph',content:'https://artstation.com/Yuki_Art'}]},
  {id:'pinprofil',title:'Akun Pinterest',blocks:[{id:'pp2',type:'paragraph',content:'https://pinterest.com/Yuki_Art'}]},
];
kosongkanIndeks();
for (const [pesan,target] of [
  ['Cari profil X yuki','xprofil'],
  ['Cari profil GitHub yuki','ghprofil'],
  ['Cari profil YouTube @yuki','ytprofil'],
  ['Cari profil Instagram yuki._art','igprofil'],
  ['Cari profil Spotify artist 0123456789abcdefABCDEF','spotifyprofil'],
  ['Cari profil Danbooru 123','danprofil'],
  ['Cari profil ArtStation yuki_art','artprofil'],
  ['Cari profil Pinterest yuki_art','pinprofil'],
]) {
  const hasil=await tanya(pesan);
  assert.deepEqual(hasil.aksi.map(x=>x.target),[target],pesan+' '+hasil.teks);
  assert.equal(hasil.bukti.terkait,1,pesan);
  assert.doesNotMatch(hasil.teks,/https?:\/\//,pesan);
}
assert.match((await tanya('Cari profil X yuki')).teks,/X \/ Twitter/);
const profilSatuCatatan=await tanya('Cari profil X yuki di catatan "Akun X"');
assert.deepEqual(profilSatuCatatan.aksi.map(x=>x.target),['xprofil']);
assert.equal(profilSatuCatatan.bukti.catatan,1);
const platformAmbig=await tanya('Cari profil X not-valid!');
assert.equal(platformAmbig.ok,false);
assert.equal(platformAmbig.aksi.length,0);
for (const pesan of ['Cari profil Yuki','Cari profil Facebook Yuki','Cari profil X']) {
  const hasil=await tanya(pesan);
  assert.equal(hasil.ok,false,pesan);
  assert.equal(hasil.aksi.length,0,pesan);
  assert.match(hasil.teks,/platform/i,pesan);
}
state.notes.push({id:'tabelprofil',title:'Tabel profil',blocks:[{
  id:'tp',type:'table',meta:{rows:[['https://github.com/Tabel'],['https://github.com/tabel']]},
}]});
kosongkanIndeks();
const tabelProfil=await tanya('Cari profil GitHub tabel di catatan "Tabel profil"');
assert.notEqual(tabelProfil.ok,false,tabelProfil.teks);
assert.match(tabelProfil.teks,/R1C1/);
assert.match(tabelProfil.teks,/R2C1/);
// 19K.8: hierarki organisasi hanya dari deklarasi yang sudah ada.
localStorage.setItem('hara.v1.ruang',JSON.stringify([
  {id:'rk',nama:'Karya'},
  {id:'rr',nama:'Referensi',parentId:'rk'},
  {id:'rs',nama:'Riset',parentId:'rr'},
  {id:'rl',nama:'Lain'},
]));
const blok8=(id,teks)=>({id,type:'paragraph',content:teks});
state.notes=[
  {id:'h-induk',title:'Induk',tags:['seni'],folderId:'rk',props:[{k:'Proyek',v:'Hara'}],blocks:[blok8('hi','alpha')]},
  {id:'h-anak',title:'Anak',tags:['seni/ilustrasi'],folderId:'rr',props:[{k:'Project',v:'Hara/Ilustrasi'}],blocks:[blok8('ha','beta')]},
  {id:'h-cucu',title:'Cucu',tagsManual:['seni/ilustrasi/detail'],folderId:'rs',props:[{k:'プロジェクト',v:'Hara/Ilustrasi/Detail'}],blocks:[blok8('hc','gamma')]},
  {id:'h-bukan',title:'Bukan',tags:['seni-extra'],folderId:'rl',props:[{k:'Proyek',v:'Haralain'}],blocks:[blok8('hb','alpha')]},
  {id:'h-judul',title:'Hara',blocks:[blok8('hj','Hara tanpa properti')]},
  {id:'h-properti-lama',title:'Properti lama',props:[{k:'relasi',v:'Hara -> Lain'},{k:'induk',v:'Hara'},{k:'Proyek',v:'Hara/Ilustrasi -> Lain'},{k:'Project',v:'Hara/Ilustrasi &rarr; Lain'}],blocks:[blok8('hp','delta')]},
  {id:'h-kunci',title:'Rahasia',tags:['seni/rahasia'],folderId:'rr',props:[{k:'Proyek',v:'Hara/Rahasia'}],locked:true,blocks:[blok8('hk','epsilon')]},
  {id:'h-hapus',title:'Hapus',tags:['seni/hapus'],folderId:'rs',props:[{k:'Proyek',v:'Hara/Hapus'}],deletedAt:1,blocks:[blok8('hd','zeta')]},
];
kosongkanIndeks();
const targets8=async(pesan,konteks)=>(await tanya(pesan,konteks)).aksi.map(x=>x.target);
const set8=x=>new Set(x);
assert.deepEqual(set8(await targets8('Catatan apa saja yang punya tag #seni?')),set8(['h-induk','h-anak','h-cucu']));
assert.deepEqual(set8(await targets8('Cari catatan dengan tag #seni/ilustrasi')),set8(['h-anak','h-cucu']));
assert.deepEqual(set8(await targets8('Cari catatan di folder "Karya"')),set8(['h-induk','h-anak','h-cucu']));
assert.deepEqual(set8(await targets8('Cari catatan proyek "Hara"')),set8(['h-induk','h-anak','h-cucu']));
assert.deepEqual(set8(await targets8('Cari catatan proyek "Hara/Ilustrasi"')),set8(['h-anak','h-cucu']));
assert.deepEqual(set8(await targets8('Cari semua catatan yang berhubungan dengan proyek ini',{catatanKonteks:{id:'h-anak'}})),set8(['h-anak','h-cucu']));
const {filterCatatan}=await import(`../../docs/asisten/filter-catatan.js?v=${V}`);
const filter8=filterCatatan('Cari "beta" di semua catatan tag "seni" folder "Karya" proyek "Hara"');
assert.ok(filter8 && !filter8.galat);
for (const id of ['h-induk','h-anak','h-cucu']) assert.equal(filter8.terima(state.notes.find(n=>n.id===id)),true,id);
for (const id of ['h-bukan','h-properti-lama']) assert.equal(filter8.terima(state.notes.find(n=>n.id===id)),false,id);
const proyekLama8=filterCatatan('Cari "delta" di semua catatan proyek "Hara"');
assert.equal(proyekLama8.terima(state.notes.find(n=>n.id==='h-properti-lama')),false);
const persisLama8=filterCatatan('Cari "delta" di semua catatan proyek "Hara/Ilustrasi -> Lain"');
assert.equal(persisLama8.terima(state.notes.find(n=>n.id==='h-properti-lama')),true);
const fallback8=await tanya('Cari catatan tentang "Hara"');
assert.ok(fallback8.aksi.some(x=>x.target==='h-judul'));
assert.ok(!fallback8.aksi.some(x=>x.target==='h-properti-lama'));
assert.equal(state.notes.find(n=>n.id==='h-properti-lama').props.length,4);
localStorage.setItem('hara.v1.ruang',JSON.stringify([
  {id:'rd1',nama:'Duplikat'},{id:'rd2',nama:'Duplikat'},
]));
const ambigu8=await tanya('Cari catatan di folder "Duplikat"');
assert.equal(ambigu8.ok,false);
assert.equal(ambigu8.aksi.length,0);

// 19K.9: padanan multibahasa hanya untuk topik, bukan identitas/filter.
state.notes=[
  {id:'m-id',title:'Ilustrasi',blocks:[]},
  {id:'m-en',title:'Illustration',blocks:[]},
  {id:'m-ja',title:'イラスト',blocks:[]},
  {id:'m-bukan',title:'Artistic',blocks:[]},
  {id:'m-kunci',title:'Illustration',locked:true,blocks:[]},
  {id:'m-hapus',title:'Illustration',deletedAt:1,blocks:[]},
];
kosongkanIndeks();
const target9=async pesan=>(await tanya(pesan)).aksi.map(x=>x.target);
for (const pesan of ['Cari catatan tentang ilustrasi','Cari catatan tentang illustration','Cari catatan tentang イラスト']) {
  assert.deepEqual(new Set(await target9(pesan)),new Set(['m-id','m-en','m-ja']),pesan);
}
assert.deepEqual(await target9('Cari catatan tentang "ilustrasi"'),['m-id']);
assert.deepEqual(await target9('Cari catatan tentang artistic'),['m-bukan']);
state.notes=[{id:'m-lagu',title:'Lagu',blocks:[]}];
assert.deepEqual(await target9('Cari catatan tentang musik'),['m-lagu']);
state.notes=[{id:'t-en',title:'Tag',tags:['illustration'],blocks:[]}];
assert.equal((await tanya('Cari catatan dengan tag ilustrasi')).bukti.terkait,0);
state.notes=[{id:'p-en',title:'Proyek',props:[{k:'Proyek',v:'Illustration'}],blocks:[]}];
assert.equal((await tanya('Cari catatan proyek "ilustrasi"')).bukti.terkait,0);
state.notes=[{id:'e-artist',title:'Profil',blocks:[{id:'ea',type:'paragraph',content:'Artist: Yuki'}]}];
assert.equal((await tanya('Cari identitas seniman')).bukti.terkait,0);
const {ekspansiKueriSinonim}=await import(`../../docs/asisten/rag-lokal.js?v=${V}`);
assert.ok(ekspansiKueriSinonim('task').includes('タスク'));
assert.ok(ekspansiKueriSinonim('money').includes('支出'));
assert.ok(!ekspansiKueriSinonim('illustration').includes('イラスト'));

// 19K.10: typo/slang/fuzzy hanya untuk topik lokal.
state.notes=[
  {id:'f-id',title:'Ilustrasi',blocks:[]},
  {id:'f-en',title:'Illustration',blocks:[]},
  {id:'f-ja',title:'イラスト',blocks:[]},
  {id:'f-typo',title:'Ilutrsi',blocks:[]},
  {id:'f-other',title:'Artistic',blocks:[]},
  {id:'f-lock',title:'Ilustrasi',locked:true,blocks:[]},
  {id:'f-del',title:'Ilustrasi',deletedAt:1,blocks:[]},
];
kosongkanIndeks();
const target10=async pesan=>(await tanya(pesan)).aksi.map(x=>x.target);
const expected10=new Set(['f-id','f-en','f-ja','f-typo']);
for (const pesan of ['Cari catatan tentang ilustrasi','Cari catatan tentang ilutrsi']) {
  assert.deepEqual(new Set(await target10(pesan)),expected10,pesan);
}
assert.deepEqual(await target10('Cari catatan tentang "ilutrsi"'),['f-typo']);
assert.deepEqual(await target10('Cari catatan tentang artistic'),['f-other']);
state.notes=[
  {id:'f-music',title:'Musik',blocks:[]},
  {id:'f-song',title:'Lagu',blocks:[]},
  {id:'f-season',title:'Musim',blocks:[]},
];
assert.deepEqual(new Set(await target10('Cari catatan tentang muzik')),new Set(['f-music','f-song']));
assert.deepEqual(await target10('Cari catatan tentang musim'),['f-season']);
state.notes=[{id:'f-tag',title:'Tag',tags:['ilustrasi'],blocks:[]}];
assert.equal((await tanya('Cari catatan dengan tag ilutrsi')).bukti.terkait,0);
state.notes=[{id:'f-project',title:'Proyek',props:[{k:'Proyek',v:'Ilustrasi'}],blocks:[]}];
assert.equal((await tanya('Cari catatan proyek "ilutrsi"')).bukti.terkait,0);
state.notes=[{id:'f-entity',title:'Profil',blocks:[{id:'fe',type:'paragraph',content:'Artist: Yuki'}]}];
assert.equal((await tanya('Cari identitas senimann')).bukti.terkait,0);
assert.ok(ekspansiKueriSinonim('cpek').includes('気分'));
assert.ok(ekspansiKueriSinonim('tdr').includes('休憩'));

// 19K.11: alias Jepang eksplisit dalam run tanpa spasi, bukan substring bebas.
state.notes=[
  {id:'ja-run',title:'Memo',blocks:[{id:'jr',type:'paragraph',content:'イラストを描く'}]},
  {id:'ja-music',title:'音楽を聴く',blocks:[]},
  {id:'ja-book',title:'本を読む',blocks:[]},
  {id:'ja-long',title:'イラストレーション',blocks:[]},
  {id:'ja-artist',title:'音楽家',blocks:[]},
  {id:'ja-lock',title:'イラストを描く',locked:true,blocks:[]},
  {id:'ja-del',title:'音楽を聴く',deletedAt:1,blocks:[]},
];
kosongkanIndeks();
const target11=async pesan=>(await tanya(pesan)).aksi.map(x=>x.target);
for (const pesan of ['Cari catatan tentang ilustrasi','Cari catatan tentang イラスト','Cari catatan tentang "イラスト"']) {
  assert.deepEqual(await target11(pesan),['ja-run'],pesan);
}
assert.deepEqual(await target11('Cari catatan tentang 音楽'),['ja-music']);
assert.deepEqual(await target11('Cari catatan tentang 本'),['ja-book']);
assert.deepEqual(await target11('Cari catatan tentang 音楽家'),['ja-artist']);
assert.deepEqual(await target11('Cari catatan tentang イラストレーション'),['ja-long']);
assert.deepEqual(await target11('Cari catatan tentang "ilustrasi"'),[]);
state.notes=[{id:'ja-tag',title:'Tag',tags:['音楽'],blocks:[]}];
assert.equal((await tanya('Cari catatan dengan tag music')).bukti.terkait,0);
assert.equal((await tanya('Cari catatan dengan tag 音楽')).bukti.terkait,1);
state.notes=[{id:'ja-project',title:'Proyek',props:[{k:'Proyek',v:'音楽'}],blocks:[]}];
assert.equal((await tanya('Cari catatan proyek "music"')).bukti.terkait,0);
assert.equal((await tanya('Cari catatan proyek "音楽"')).bukti.terkait,1);
w.close();
console.log('OK');
