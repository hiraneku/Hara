import { pembanding, jejakOrganisasi } from './kemiripan.js?v=20261216024527';
import { cocokTopik, pilihTokenDenganMode } from './padanan-topik.js?v=20261216024527';
import {
  cocokKonsepSemantik, semantikAktif, skorSemantik, tokenRelevanSemantik,
} from './semantik-lokal.js?v=20261216024527';
import { ambilPrefAsisten } from './simpan.js?v=20261216024527';
import {
  MAKS_PILIHAN_KLARIFIKASI, MAKS_TAMPIL_KLARIFIKASI, simpanKlarifikasi,
} from './klarifikasi.js?v=20261216024527';
import { organisasiCatatan } from './filter-catatan.js?v=20261216024527';
import { normalisasiEntitas, bacaEntitasTeks, bacaEntitasTabel, bacaKueriEntitas } from './entitas-lokal.js?v=20261216024527';
import {
  bacaRelasiTeks, bacaRelasiTabel, bacaKueriRelasi, bangunGrafRelasi,
  resolusiRelasi, relasiPenelusuran, telusuriRelasiEntitas, labelEntitas,
  kelompokPernyataanRelasi, kunciRelasi, kunciPasangan,
} from './relasi-lokal.js?v=20261216024527';
import { state, onAfterSave } from '../core/store.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';
import { bacaBlok } from './pembaca-blok.js?v=20261216024527';
import { jadwalBaca } from './jeda-baca.js?v=20261216024527';
import { bukti } from './bukti.js?v=20261216024527';
import { tokenKataTopik } from './jepang-topik.js?v=20261216024527';

// Token utuh dan alias Jepang eksplisit; bukan segmentasi morfologis bebas.
// Ruang kunci entitas terpisah dari token topik. Sumber yang sama nama
// tetap dicatat terpisah; indeks tidak menyimpulkan kesamaan identitas.
const metadata=n=>JSON.stringify([n.id,n.title,n.tags,n.tagsManual,n.updatedAt]);
const terlihat=()=>state.notes.filter(catatanTerlihat);
const gagal=teks=>({ok:false,sumber:'rag',teks:t(teks),aksi:[]});
const berubah=()=>gagal('Catatan atau aksesnya berubah saat diperiksa. Coba lagi, ya.');

// Cache lokal terbatas, tidak masuk riwayat chat atau penyimpanan permanen.
// Hanya blok dengan sumber teks skalar. Metadata kaya selalu dibaca ulang.
const cache=new Map();
const sederhana=new Set(['paragraph','p','heading','bullet','ordered-list','todo','callout']);
let generasi=0, biaya=0, terpakai=0, dibangun=0, grafDibangun=0;
let grafMemo=null;
function buang(n) {
  const entri=cache.get(n);
  if (entri) { biaya-=entri.biaya; cache.delete(n); }
}
export function kosongkanIndeks() {
  generasi++;
  cache.clear();
  biaya=0;
  grafMemo=null;
}
export function statusIndeks() { return {catatan:cache.size,biaya,terpakai,dibangun,grafDibangun}; }
function pangkas(aktif) {
  for (const [n,x] of cache) if (!aktif.has(n) || !x.valid()) buang(n);
}
onAfterSave(()=>{
  if (cache.size) pangkas(new Set(state.notes));
});
/* 19K.19 — Graf relasi adalah turunan murni dari daftar catatan terbaca dan
   entri indeksnya. Memo satu slot memakai identitas objek: urutan daftar dan
   entri indeks yang sama persis berarti graf yang sama; edit, kunci, atau
   susun ulang apa pun mengubah identitas sehingga graf dibangun ulang.
   Pemanggil tetap memvalidasi entri lewat valid() sebelum sampai sini. */
function grafRelasiTerpakai(daftar,indeksData) {
  if (grafMemo&&grafMemo.daftar.length===daftar.length) {
    let sama=true;
    for (let i=0;i<daftar.length;i++) {
      if (grafMemo.daftar[i]!==daftar[i]||grafMemo.peta.get(daftar[i])!==indeksData.get(daftar[i])) { sama=false; break; }
    }
    if (sama) return grafMemo.graf;
  }
  const graf=bangunGrafRelasi(daftar,indeksData);
  grafDibangun++;
  grafMemo={daftar:[...daftar],peta:new Map(indeksData),graf};
  return graf;
}
if (typeof document!=='undefined') {
  document.addEventListener('hara-kunci-catatan',kosongkanIndeks);
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) kosongkanIndeks(); });
  window.addEventListener('pagehide',kosongkanIndeks);
}
function simpan(n,x) {
  if (x.biaya>40000) return;
  buang(n);
  // Setiap pencarian menyapu seluruh vault. Jangan gusur entri yang akan dibaca berikutnya.
  if (cache.size>=128 || biaya+x.biaya>40000) return;
  biaya+=x.biaya;
  cache.set(n,x);
}

// Jangan serialisasi lampiran atau metadata media yang tidak dibaca indeks.
function jejakKaya(b) {
  if (b?.type==='table') return JSON.stringify(b.meta?.rows);
  const relasi=JSON.stringify([...relasiDariBlok(b)].map(d=>[d.dari?.kunci,d.ke?.kunci,d.arah,d.baris,d.pos??d.sumber?.pos,d.teksAsli]));
  return JSON.stringify([...bacaBlok(b)])+relasi;
}

const RELASI_TEKSTUAL=new Set(['paragraph','p','heading','bullet','ordered-list','todo','callout','quote','toggle']);
function* relasiDariBlok(b) {
  if (b?.type==='table' && Array.isArray(b.meta?.rows)) {
    for (const d of bacaRelasiTabel(b.meta.rows)) yield {...d,sumber:{pos:d.pos,baris:d.baris??null}};
    return;
  }
  if (!RELASI_TEKSTUAL.has(b?.type)) return;
  if (typeof b.content==='string') {
    for (const d of bacaRelasiTeks(b.content)) yield {...d,sumber:{pos:'',baris:d.baris}};
  }
  if (b.type==='toggle' && typeof b.meta?.summary==='string') {
    for (const d of bacaRelasiTeks(b.meta.summary)) yield {...d,sumber:{pos:'summary',baris:d.baris}};
  }
}

async function indeks(n,jeda) {
  const lama=cache.get(n);
  if (lama?.valid()) {
    terpakai++;
    return lama;
  }
  buang(n);
  dibangun++;
  const saat=generasi;
  const {blocks}=n, meta=metadata(n), panjang=blocks.length;
  const valid=()=>saat===generasi && catatanTerlihat(n) && n.blocks===blocks && panjang===blocks.length && meta===metadata(n);
  // Jejak per pemindaian juga melindungi catatan yang tidak masuk cache.
  const jejak=[];
  let cacheable=panjang<=10000 && meta.length<=4096;
  const lokasi=new Map(), entitasLokasi=new Map(), relasiLokal=[];
  let jumlahEntitas=0;
  function tambah(teks,ref) {
    for (const token of tokenKataTopik(teks)) {
      const ada=lokasi.get(token);
      /* Frekuensi per token untuk peringkat semantik 19K.14. Objek lokasi
         disalin per token agar hitungan satu kata tidak bocor ke kata lain
         dalam segmen yang sama. Referensi pertama tetap yang ditampilkan. */
      if (ada) ada.frekuensi=(ada.frekuensi||1)+1;
      else lokasi.set(token,{...ref,frekuensi:1});
    }
  }
  function tambahEntitas(entitas,ref) {
    const sumber={...ref,tipe:entitas.tipe,nama:entitas.nilai,baris:entitas.baris,
      profil:!!entitas.profil,platform:entitas.platform,identitas:entitas.kunci};
    if (!lokasi.has(entitas.kunci)) lokasi.set(entitas.kunci,sumber);
    const daftar=entitasLokasi.get(entitas.kunci)||[];
    const sama=daftar.findIndex(x=>x.i===sumber.i && x.sub===sumber.sub &&
      x.identitas===sumber.identitas && x.tipe===sumber.tipe && x.nama===sumber.nama &&
      ((x.pos===sumber.pos && x.baris===sumber.baris) ||
       (entitas.sumber==='url' && sumber.profil && x.profil &&
        ((x.pos==='href' && sumber.pos==='') || (x.pos==='' && sumber.pos==='href')))));
    if (sama>=0) {
      // Teks dan href yang sama tidak perlu dua bukti; utamakan alamat sumber.
      if (sumber.pos==='href' && daftar[sama].pos!=='href') daftar[sama]=sumber;
      return;
    }
    daftar.push(sumber);
    entitasLokasi.set(entitas.kunci,daftar);
    jumlahEntitas++;
  }
  tambah(n.title,{jenis:'Judul',nilai:4});
  for (const tag of [...n.tags||[],...n.tagsManual||[]]) tambah(tag,{jenis:'Tag',nilai:2});
  let media=0;
  for (const [i,b] of blocks.entries()) {
    const tunggu=jeda();
    if (tunggu) { await tunggu; if (!valid()) return null; }
    const sederhanaTeks=sederhana.has(b?.type) && typeof b.content==='string';
    if (!sederhanaTeks || b.content.length>8192) cacheable=false;
    jejak.push([b?.type,b?.id,b?.content,sederhanaTeks?null:jejakKaya(b)]);
    if (!b?.type) {media++;continue;}
    if (['file','image','pdf','audio','video'].includes(b.type) || (b.type==='table' &&
        (!Array.isArray(b.meta?.rows)||b.meta.rows.some(r=>!Array.isArray(r))))) media++;
    for (const d of relasiDariBlok(b)) {
      relasiLokal.push({...d,sumber:{i,pos:d.sumber.pos,sub:b.id,baris:d.sumber.baris}});
    }
    const tabelEntitas=new Map();
    if (b.type==='table' && Array.isArray(b.meta?.rows)) {
      for (const entitas of bacaEntitasTabel(b.meta.rows)) {
        if (!tabelEntitas.has(entitas.pos)) tabelEntitas.set(entitas.pos,[]);
        tabelEntitas.get(entitas.pos).push(entitas);
      }
    }
    for (const {teks,pos} of bacaBlok(b)) {
      const sela=jeda();
      if (sela) { await sela; if (!valid()) return null; }
      // Jangan jadikan parameter alamat tersembunyi sebagai kata kunci topik.
      for (const entitas of bacaEntitasTeks(teks,pos==='href')) {
        tambahEntitas(entitas,{i,pos,sub:b.id,nilai:1});
      }
      for (const entitas of tabelEntitas.get(pos)||[]) {
        tambahEntitas(entitas,{i,pos,sub:b.id,nilai:1});
      }
      if (pos==='href') continue;
      for (const [,isi] of teks.matchAll(/\[\[([^\[\]\n]+)\]\]/g)) {
        const tujuan=isi.split('|',1)[0].trim().toLowerCase();
        const k='wiki:'+tujuan;
        if (tujuan && !lokasi.has(k)) lokasi.set(k,{i,sub:b.id});
      }
      tambah(teks.replace(/https?:\/\/\S+/gi,' '),{i,pos,sub:b.id,nilai:1});
    }
  }
  jumlahEntitas+=relasiLokal.length;
  if (!valid()) return null;
  // Tangkap suntingan langsung, pengurutan, dan pergantian ID walau timestamp sama.
  const cocok=()=>valid() && jejak.every(([tipe,id,isi,detail],i)=>blocks[i]?.type===tipe && blocks[i]?.id===id && blocks[i]?.content===isi && (detail===null || jejakKaya(blocks[i])===detail));
  if (!cocok()) return null;
  if (!cacheable || cache.size>=128 || jumlahEntitas>10000) {
    return {lokasi,entitasLokasi,relasi:relasiLokal,media,panjang,valid:cocok};
  }
  let bobot=panjang+1+jumlahEntitas;
  for (const k of lokasi.keys()) bobot+=1+Math.ceil(k.length/16);
  const x={lokasi,entitasLokasi,relasi:relasiLokal,media,panjang,valid:cocok,biaya:bobot};
  if (state.notes.includes(n)) simpan(n,x);
  return x;
}

// Hanya judul dalam cakupan akses. Jangan memakai pencarian global editor.
function petaRelasi(daftar,permintaan,konteks,graf,jalur,paksaPusatId=null) {
  // Graf sementara per permintaan. Batasi pasangan tanpa mengembalikan peringkat parsial.
  const tetangga=graf?new Map(daftar.map(n=>[n,jalur?new Map():new Set()])):null;
  let pasangan=0;
  const judul=new Map(), hasil=new Map();
  for (const n of daftar) {
    const k=String(n.title||'').trim().toLowerCase();
    if (k) judul.set(k,judul.has(k)?null:n);
  }
  const pusatDariPermintaan=()=>permintaan?.[2]?judul.get(permintaan[2].trim().toLowerCase()):daftar.find(n=>n.id===konteks?.id);
  const pusat=graf?null:(paksaPusatId?daftar.find(n=>n.id===paksaPusatId)||pusatDariPermintaan():pusatDariPermintaan());
  if (!graf && !pusat) return null;
  const balik=!graf && (/backlink|merujuk/i.test(permintaan[1]) || /terdampak/i.test(permintaan[3]));
  function baca(n,lokasi) {
    if (balik && pusat===n) return;
    for (const [k,r] of lokasi) {
      if (!k.startsWith('wiki:')) continue;
      let nama=k.slice(5);
      if (!judul.has(nama)) {
        if (/\.pdf#hal=\d+$/.test(nama)) continue;
        nama=nama.split('#',1)[0].trim();
      }
      const tujuan=judul.get(nama);
      if (!tujuan || tujuan===n) continue;
      if (tetangga) {
        if (!tetangga.get(n).has(tujuan)) {
          if (++pasangan>40000) return false;
          if (jalur) {
            const sisi={dari:n,ref:r};
            tetangga.get(n).set(tujuan,sisi);
            tetangga.get(tujuan).set(n,sisi);
          } else {
            tetangga.get(n).add(tujuan);
            tetangga.get(tujuan).add(n);
          }
        }
        continue;
      }
      const lain=pusat===n?tujuan:pusat===tujuan?n:null;
      if (!lain) continue;
      if (!hasil.has(lain)) hasil.set(lain,{});
      const arah=hasil.get(lain);
      if (pusat===n) arah.keluar??=r;
      else arah.masuk??=r;
    }
  }
  return {pusat,hasil,baca,tetangga,judul};
}

/* BFS dua arah rujukan, bukan dugaan semantik. Rute wikilink dikembalikan
   murni agar pemanggil dapat mencoba fallback lintas relasi 19K.15 bila kosong. */
function ruteWiki(graf,awal,akhir) {
  const antre=[awal], asal=new Map([[awal,null]]);
  for (const n of antre) {
    if (asal.has(akhir)) break;
    for (const lain of graf.get(n).keys()) {
      if (asal.has(lain)) continue;
      asal.set(lain,n);
      antre.push(lain);
    }
  }
  const jejak=[];
  if (asal.has(akhir)) for (let n=akhir;n!==awal;n=asal.get(n)) jejak.push(n);
  jejak.reverse();
  return {jejak,asal};
}

function telusuri(graf,awal,akhir,stat) {
  const {jejak,asal}=ruteWiki(graf,awal,akhir);
  const aksi=[];
  const baris=[jejak.length?t('Jalur terpendek: {n} langkah. Panah mengikuti wikilink asli. Maksimal 8 langkah ditampilkan.',{n:jejak.length}):t('Tidak ditemukan jalur wikilink dalam catatan yang dapat dibaca.')];
  const nama=n=>String(n.title||t('Tanpa judul')).slice(0,100);
  for (const n of jejak.slice(0,8)) {
    const sebelum=asal.get(n), {dari,ref}=graf.get(n).get(sebelum);
    const sumber=`${nama(dari)} #${ref.i+1}`;
    baris.push(dari===n?`${nama(sebelum)} ← ${sumber}`:`${sumber} → ${nama(n)}`);
    const sub=ref.sub?.length<=100?ref.sub:undefined;
    if (!aksi.some(a=>a.target===dari.id && a.sub===sub)) aksi.push({jenis:sub?'lokasi-catatan':'buka-catatan',target:dari.id,sub,label:sumber.slice(0,100)});
  }
  return {sumber:'rag',aksi,teks:baris.join('\n'),bukti:bukti('topik',{...stat,terkait:jejak.length?jejak.length+1:0})};
}

/* 19K.15 — Label stasiun penelusuran: catatan dikutip agar tidak tertukar
   dengan nama entitas; occurrence nama membawa judul catatannya. */
function labelStasiun(st) {
  if (st&&typeof st==='object'&&'nodeKey' in st) {
    const label=labelEntitas(st)||st.kunci||'?';
    return st.profil||!st.note?label:`${label} · "${String(st.note.title||t('Tanpa judul')).slice(0,100)}"`;
  }
  return `"${String(st?.title||t('Tanpa judul')).slice(0,100)}"`;
}

/* 19K.15 — BFS gabungan untuk fallback jalur antar catatan. Stasiun berupa
   catatan atau simpul entitas. Langkah `sumber` menandakan catatan itu
   menyatakan deklarasi; langkah `deklarasi` menelusuri sisi deklarasi itu
   sendiri. Occurrence nama tidak pernah berpindah catatan. */
function telusuriLintasRelasi({tetangga,grafE,awal,akhir}) {
  const perNode=new Map(), perCatatan=new Map();
  for (const e of grafE.edges) {
    for (const node of [e.dari,e.ke]) {
      if (!perNode.has(node)) perNode.set(node,[]);
      perNode.get(node).push(e);
    }
    const n=e.sumber.note;
    if (!perCatatan.has(n)) perCatatan.set(n,[]);
    perCatatan.get(n).push(e);
  }
  const asal=new Map([[awal,null]]);
  const antre=[awal];
  let kunjungan=0;
  for (const st of antre) {
    if (asal.has(akhir)) break;
    if (++kunjungan>40000) return {status:'terlalu-besar',langkah:[]};
    const calon=[];
    if (tetangga?.has(st)) for (const [lain,sisi] of tetangga.get(st)) {
      calon.push({tujuan:lain,hop:{jenis:'wiki',dari:sisi.dari,ref:sisi.ref}});
    }
    if (perCatatan.has(st)) for (const e of perCatatan.get(st)) {
      calon.push({tujuan:e.dari,hop:{jenis:'sumber',edge:e}});
      calon.push({tujuan:e.ke,hop:{jenis:'sumber',edge:e}});
    }
    if (perNode.has(st)) for (const e of perNode.get(st)) {
      calon.push({tujuan:e.dari===st?e.ke:e.dari,hop:{jenis:'deklarasi',edge:e,maju:e.dari===st}});
      calon.push({tujuan:e.sumber.note,hop:{jenis:'sumber',edge:e}});
    }
    for (const {tujuan,hop} of calon) {
      if (asal.has(tujuan)||tujuan===st) continue;
      asal.set(tujuan,{sebelum:st,hop});
      antre.push(tujuan);
    }
  }
  if (!asal.has(akhir)) return {status:'tidak-ditemukan',langkah:[]};
  const langkah=[];
  for (let n=akhir;n!==awal;) {
    const via=asal.get(n);
    langkah.push({dariStasiun:via.sebelum,keStasiun:n,hop:via.hop});
    n=via.sebelum;
  }
  langkah.reverse();
  return {status:'ok',langkah};
}

function renderJalurLintas(lintas,stat) {
  const entri=[];
  const namaCatatan=n=>String(n.title||t('Tanpa judul')).slice(0,100);
  let tertunda=null;
  const flushTertunda=()=>{
    if (!tertunda) return;
    const {dariStasiun,keStasiun,hop}=tertunda,e=hop.edge;
    const kata='nodeKey' in (dariStasiun||{})?'dinyatakan di':'menyatakan';
    entri.push({
      teks:`• ${labelStasiun(dariStasiun)} · ${kata} ${e.deklarasi} · ${sumberRelasi(e)} → ${labelStasiun(keStasiun)}`,
      aksi:aksiSumberRelasi(e),
    });
    tertunda=null;
  };
  for (const {dariStasiun,keStasiun,hop} of lintas.langkah) {
    if (hop.jenis==='sumber') {
      flushTertunda();
      tertunda={dariStasiun,keStasiun,hop};
      continue;
    }
    if (hop.jenis==='deklarasi'&&tertunda&&tertunda.hop.edge===hop.edge) tertunda=null;
    else flushTertunda();
    if (hop.jenis==='wiki') {
      const sumber=`${namaCatatan(hop.dari)} #${hop.ref.i+1}`;
      const sub=hop.ref.sub?.length<=100?hop.ref.sub:undefined;
      entri.push({
        teks:hop.dari===keStasiun?`• ${labelStasiun(dariStasiun)} ← ${sumber}`:`• ${sumber} → ${labelStasiun(keStasiun)}`,
        aksi:{jenis:sub?'lokasi-catatan':'buka-catatan',target:hop.dari.id,sub,label:sumber.slice(0,100)},
      });
    } else {
      const e=hop.edge;
      const arrow=e.arah==='dua-arah'?'↔':(hop.maju?'→':'←');
      entri.push({
        teks:`• ${labelStasiun(dariStasiun)} ${arrow} ${labelStasiun(keStasiun)} · ${e.deklarasi} · ${sumberRelasi(e)}`,
        aksi:aksiSumberRelasi(e),
      });
    }
  }
  flushTertunda();
  const baris=[t('Jalur lintas relasi: {n} langkah. Bukan jalur wikilink semata; setiap langkah menampilkan sumbernya.',{n:lintas.langkah.length})];
  const aksi=[];
  for (const x of entri.slice(0,8)) {
    baris.push(x.teks);
    if (x.aksi&&!aksi.some(a=>a.target===x.aksi.target&&a.sub===x.aksi.sub)) aksi.push(x.aksi);
  }
  if (entri.length>8) baris.push(t('Menampilkan 8 dari {n} langkah.',{n:entri.length}));
  return {sumber:'rag',aksi,teks:baris.join('\n'),bukti:bukti('topik',{...stat,terkait:lintas.langkah.length})};
}

/* 19K.12 — Satu tampilan untuk bukti wikilink dan relasi eksplisit.
   Keduanya tetap berjenis berbeda: tidak ada pemetaan nama ke judul; BFS
   lintas relasi kini hanya pada jalur khusus 19K.15 dengan bukti per langkah. */
function jawabanGrafTerpadu({daftar,hasil,grafRelasi,blok,media,halaman=1}) {
  const teksBanding=(a,b)=>a<b?-1:a>b?1:0;
  const catatan=hasil.filter(x=>x?.n).sort((a,b)=>(b.skor||0)-(a.skor||0)
    ||teksBanding(String(a.n.title||''),String(b.n.title||'')));
  const relasi=grafRelasi?.edges||[];
  const entri=[
    ...catatan.map(x=>({jenis:'catatan',x})),
    ...relasi.map(x=>({jenis:'relasi',x})),
  ];
  const maks=Math.max(1,Math.ceil(entri.length/8));
  if (halaman>maks) return {ok:false,sumber:'rag',aksi:[],teks:t('Halaman terakhir: {n}',{n:maks})};
  const baris=[t('Graf terpadu: {n} catatan terhubung · {m} relasi eksplisit satu hop.',{n:catatan.length,m:relasi.length})];
  const aksi=[];
  for (const item of entri.slice((halaman-1)*8,halaman*8)) {
    if (item.jenis==='catatan') {
      const n=item.x.n,judul=String(n.title||t('Tanpa judul')).slice(0,100);
      baris.push(`• ${judul} — ${item.x.skor||0} · ${t('Wikilink')}`);
      aksi.push({jenis:'buka-catatan',target:n.id,label:judul});
      continue;
    }
    const edge=item.x;
    const dari=labelEntitas(edge.dari)||edge.dari?.kunci||'?';
    const ke=labelEntitas(edge.ke)||edge.ke?.kunci||'?';
    const operator=edge.arah==='dua-arah'?'↔':edge.operator||'->';
    baris.push(`• ${sumberRelasi(edge)} — ${dari} ${operator} ${ke} · ${t('Relasi eksplisit')}`);
    const aksiSumber=aksiSumberRelasi(edge);
    if (aksiSumber) aksi.push(aksiSumber);
  }
  if (!entri.length) baris.push(t('Tidak ada wikilink atau relasi eksplisit dalam cakupan terbaca.'));
  const homonim=Array.from(grafRelasi?.nodes?.values()||[]).filter(n=>n.homonim).length;
  if (homonim) baris.push(t('Nama yang sama tetap occurrence per catatan dan tidak digabung otomatis.'));
  if (maks>1) baris.push(t('Halaman {a}/{b} · Sumber dan tipe bukti dipertahankan.',{a:halaman,b:maks}));
  return {sumber:'rag',aksi,teks:baris.join('\n'),bukti:bukti('topik',{
    catatan:daftar.length,blok,media,terkait:catatan.length,ambigu:homonim,
  })};
}

export async function cariPengetahuan(pesan,konteks,terusan=null) {
  const jalur=String(pesan).trim().match(/^(?:maou[, ]+)?(?:(?:apa |ada |tunjukkan |telusuri |cari )?(?:hubungan|jalur|kaitan)(?: terpendek)?(?: antara| dari)?|lewat catatan mana) (?:catatan )?(?:ini|[“"]([^”"\n]+)[”"]) (?:dan|ke|dengan|terhubung ke) (?:catatan )?[“"]([^”"\n]+)[”"][?!. ]*$/iu);
  const mirip=String(pesan).trim().match(/^(?:maou[, ]+)?(?:tolong )?(?:cari |ada |tampilkan |temukan )?(?:(?:catatan (?:lain )?)?(?:yang )?(?:mirip|serupa|paling relevan) dengan (?:catatan )?(?:ini|apa yang sedang aku buka|[“"]([^”"\n]+)[”"])|catatan lain yang membahas hal serupa)(?: halaman ([1-9]\d{0,4}))?[?!. ]*$/iu);
  const wiki=String(pesan).trim().match(/^(?:maou[, ]+)?(hubungan|relasi|backlink|(?:ada )?catatan (?:lain |mana saja )?yang merujuk ke|(?:kalau aku mengubah )?catatan) (?:catatan )?(?:ini|[“"]([^”"\n]+)[”"])( terhubung ke catatan apa saja|, catatan mana saja yang mungkin terdampak)?(?: halaman ([1-9]\d{0,4}))?[?!. ]*$/iu);
  if (wiki && /^(?:kalau aku mengubah )?catatan$/i.test(wiki[1]) && !wiki[3]) return null;
  const m=String(pesan).trim().match(/^(?:maou[, ]+)?(?:tolong )?(?:(?:cari|tampilkan|temukan) (?:semua )?catatan(?:ku)?|(?:dari semua catatanku,? )?(?:catatan )?mana saja) (?:yang )?(?:tentang|terkait|berhubungan dengan|membahas) (?:[“"]([^”"\n]+)[”"]|([\p{L}\p{M}\p{N} #_-]+?))(?: halaman ([1-9]\d{0,4}))?[?!. ]*$/iu);
  const e=bacaKueriEntitas(pesan);
  const graf=String(pesan).trim().match(/^(?:maou[, ]+)?(?:tampilkan |cari |ada )?(graf (?:pengetahuan|catatan|terpadu|relasi terpadu)|catatan (?:mana )?(?:yang )?paling banyak terhubung(?: dengan catatan lain)?|catatan (?:yang )?(?:berdiri sendiri(?: dan belum terhubung(?: ke mana pun)?)?|belum terhubung(?: ke mana pun)?|tanpa wikilink|terisolasi))(?: halaman ([1-9]\d{0,4}))?[?!. ]*$/iu);
  const terpisah=graf && /berdiri|belum|tanpa|terisolasi/i.test(graf[1]);
  const grafTerpadu=!!graf && /terpadu/i.test(graf[1]);
  const grafPengetahuan=!!graf && /graf (?:pengetahuan|catatan)/i.test(graf[1]);
  let daftar;
  const filter=e?null:organisasiCatatan(pesan,()=>daftar??=terlihat(),konteks);
  if (!m && !e && !wiki && !filter && !graf && !mirip && !jalur) return null;
  if (e?.galat) return gagal(e.galat==='tautan'?'Gunakan 1–12 kata topik, bukan alamat tautan.':e.galat==='platform'?'Sebutkan ID atau handle profil yang valid untuk platform tersebut.':'Sebutkan satu nama entitas yang lengkap.');
  daftar??=terlihat();
  if (filter?.galat) return gagal('Sebutkan nama proyek atau jalur folder yang lengkap dan unik.');
  let cakupan=null;
  const topik=filter?(filter.topik||'filter'):(wiki||graf||mirip||jalur)?'wiki':e?e.nama:m[1]||m[2];
  const perluas=!e && !wiki && !m?.[1] && !/[#“”"]/.test(topik);
  const istilah=e?[e.kunci]:[...new Set(tokenKataTopik(topik))];
  if (!istilah.length || istilah.length>12 || topik.length>160 || /https?:\/\//i.test(topik)) return gagal('Gunakan 1–12 kata topik, bukan alamat tautan.');
  /* 19K.14 — lapisan semantik lokal opsional: hanya penajaman peringkat
     di dalam kelas bukti yang sama, plus fallback konsep sinonim bila
     hasil persis/padanan kosong. Identitas, wikilink, graf, dan jalur
     tidak pernah diperluas; kueri dikutip tidak diperluas. */
  const semOn=semantikAktif(ambilPrefAsisten());
  const tokenSem=semOn && !e && !wiki && !graf && !jalur ? tokenRelevanSemantik(istilah,{perluas}) : new Set();
  const dfSem=new Map(); let jumlahSem=0,totalPanjangSem=0;
  const hasilSemCadangan=[];
  const jeda=jadwalBaca(), hasil=[], cek=[], ids=new Set();
  const saat=generasi;
  pangkas(new Set(daftar));
  if (!daftar.length) return gagal('Aku belum menemukan catatan yang bisa dibaca. Bisa sebutkan judul lengkapnya?');
  if (e?.catatan) {
    const judul=normalisasiEntitas(e.catatan);
    const pilihan=daftar.filter(n=>normalisasiEntitas(n.title||'')===judul);
    const paksa=terusan?.perUntuk?.cakupan?pilihan.find(n=>n.id===terusan.perUntuk.cakupan):null;
    if (paksa) cakupan=paksa;
    else if (pilihan.length===1) cakupan=pilihan[0];
    else if (pilihan.length>1) {
      return jawabanKlarifikasi({jenis:'judul',untuk:'cakupan',sumber:'pengetahuan',pesan,
        konteksId:konteks?.id,judul:String(pilihan[0].title||e.catatan),kandidat:pilihan,terusanLalu:terusan});
    } else return gagal('Catatan yang disebutkan tidak ditemukan atau tidak dapat dibaca.');
  }
  const rel=(wiki||graf||mirip||jalur) && petaRelasi(daftar,mirip?{2:mirip[1]}:wiki,konteks,graf||jalur,jalur,terusan?.perUntuk?.pusat||null);
  let awal,akhir;
  if (jalur) {
    const paksa=(untuk)=>terusan?.perUntuk?.[untuk]?daftar.find(n=>n.id===terusan.perUntuk[untuk]):undefined;
    awal=jalur[1]?(paksa('awal')||rel.judul.get(jalur[1].trim().toLowerCase())):daftar.find(n=>n.id===konteks?.id);
    akhir=paksa('akhir')||rel.judul.get(jalur[2].trim().toLowerCase());
    const kandidatJudul=teks=>daftar.filter(n=>String(n.title||'').trim().toLowerCase()===teks.trim().toLowerCase());
    if (jalur[1]&&!awal) {
      const kandidat=kandidatJudul(jalur[1]);
      if (kandidat.length>1) return jawabanKlarifikasi({jenis:'judul',untuk:'awal',sumber:'pengetahuan',pesan,konteksId:konteks?.id,judul:String(kandidat[0].title||jalur[1]),kandidat,terusanLalu:terusan});
    }
    if (!akhir) {
      const kandidat=kandidatJudul(jalur[2]);
      if (kandidat.length>1) return jawabanKlarifikasi({jenis:'judul',untuk:'akhir',sumber:'pengetahuan',pesan,konteksId:konteks?.id,judul:String(kandidat[0].title||jalur[2]),kandidat,terusanLalu:terusan});
    }
    if (!awal || !akhir || awal===akhir) return gagal('Sebutkan dua judul berbeda dan unik dalam tanda kutip.');
  }
  if ((wiki||mirip) && !rel) {
    const judulPusat=String((mirip?mirip[1]:wiki?.[2])||'').trim();
    if (judulPusat) {
      const kandidat=daftar.filter(n=>String(n.title||'').trim().toLowerCase()===judulPusat.toLowerCase());
      if (kandidat.length>1) {
        return jawabanKlarifikasi({jenis:'judul',untuk:'pusat',sumber:'pengetahuan',pesan,konteksId:konteks?.id,judul:String(kandidat[0].title||judulPusat),kandidat,terusanLalu:terusan});
      }
    }
    return gagal('Buka catatan atau sebutkan satu judul unik dalam tanda kutip.');
  }
  let acuan,banding;
  if (mirip) {
    if (!Array.isArray(rel.pusat.blocks)) return berubah();
    acuan=await indeks(rel.pusat,jeda);
    if (!acuan || saat!==generasi) return berubah();
    rel.baca(rel.pusat,acuan.lokasi);
    const awal=jejakOrganisasi(rel.pusat);
    cek.push(()=>awal===jejakOrganisasi(rel.pusat));
    banding=pembanding(rel.pusat,acuan.lokasi);
  }
  let blok=0,media=0;
  /* 19K.15: jalur catatan juga mengumpulkan indeks agar fallback lintas
     relasi dapat dibangun tanpa pemindaian kedua. */
  const indeksData=(graf||jalur)?new Map():null;
  for (const n of daftar) {
    if (!n.id || ids.has(n.id) || !Array.isArray(n.blocks)) return berubah();
    ids.add(n.id);
    if (cakupan && n!==cakupan) continue;
    if (filter && !filter.topik) {
      if (filter.tes(n)) hasil.push({n,refs:[],skor:0});
      continue;
    }
    const tunggu=jeda();
    if (tunggu) { await tunggu; if (saat!==generasi || !catatanTerlihat(n)) return berubah(); }
    const x=mirip && n===rel.pusat?acuan:await indeks(n,jeda);
    if (!x || saat!==generasi) return berubah();
    if (indeksData) indeksData.set(n,x);
    if (tokenSem.size) {
      jumlahSem++; totalPanjangSem+=x.lokasi.size;
      for (const tk of tokenSem) if (x.lokasi.has(tk)) dfSem.set(tk,(dfSem.get(tk)||0)+1);
    }
    const masuk=(!cakupan || n===cakupan) && (!filter || filter.tes(n));
    cek.push(filter?()=>x.valid() && filter.tes(n)===masuk:x.valid);
    blok+=x.panjang;
    media+=x.media;
    if (mirip) {
      const jejak=jejakOrganisasi(n);
      cek.push(()=>jejak===jejakOrganisasi(n));
      if (n!==rel.pusat) {
        rel.baca(n,x.lokasi);
        const hasilMirip=banding(n,x.lokasi,rel.hasil.get(n));
        if (hasilMirip) hasil.push({...hasilMirip,semLokasi:x.lokasi});
      }
      continue;
    }
    if (rel) {
      if (rel.baca(n,x.lokasi)===false) return gagal('Graf melebihi batas 40.000 pasangan. Periksa hubungan satu catatan.');
      continue;
    }
    let cocok=null;
    if (masuk) {
      if (e) {
        const refs=x.entitasLokasi?.get(e.kunci)||[];
        if (refs.length) cocok={refs,via:[],skor:1};
      } else {
        cocok=cocokTopik(istilah,x.lokasi,perluas);
      }
    }
    if (cocok) hasil.push({n,...cocok,semLokasi:x.lokasi});
    else if (semOn && masuk && m && perluas) {
      const konsep=cocokKonsepSemantik(istilah,x.lokasi);
      if (konsep) hasilSemCadangan.push({n,...konsep,semLokasi:x.lokasi});
    }
  }
  const kini=terlihat();
  if (filter) {
    const ulang=organisasiCatatan(pesan,()=>kini,konteks);
    if (ulang.galat || ulang.kunci!==filter.kunci || ulang.jejak!==filter.jejak) return berubah();
  }
  if (kini.length!==daftar.length || kini.some((n,i)=>n!==daftar[i]) || cek.some(valid=>!valid())) return berubah();
  if (jalur) {
    const stat={catatan:daftar.length,blok,media};
    if (ruteWiki(rel.tetangga,awal,akhir).jejak.length) return telusuri(rel.tetangga,awal,akhir,stat);
    /* 19K.15: hanya bila jalur wikilink nihil, telusuri gabungan wikilink +
       deklarasi relasi eksplisit. Jalur wikilink yang ada tidak pernah diganti. */
    if (indeksData?.size===daftar.length) {
      const lintas=telusuriLintasRelasi({tetangga:rel.tetangga,grafE:grafRelasiTerpakai(daftar,indeksData),awal,akhir});
      if (lintas.status==='ok'&&lintas.langkah.length) return renderJalurLintas(lintas,stat);
    }
    return telusuri(rel.tetangga,awal,akhir,stat);
  }
  if (graf) for (const [n,set] of rel.tetangga) {
    if (terpisah ? !set.size : set.size) hasil.push({n,skor:set.size});
  }
  const grafRelasi=(grafTerpadu||grafPengetahuan)&&indeksData?.size===daftar.length
    ? grafRelasiTerpakai(daftar,indeksData):null;
  if (grafTerpadu || grafRelasi?.edges.length) {
    return jawabanGrafTerpadu({daftar,hasil,grafRelasi,blok,media,halaman:Number(graf[2]||1)});
  }
  if (rel && !mirip) for (const [n,arah] of rel.hasil) hasil.push({n,arah,skor:0});
  /* 19K.14: fallback konsep hanya dipakai bila jalur persis/padanan
     kosong; skornya dihitung dari lokasi yang sudah tervalidasi di atas. */
  if (semOn && !hasil.length && hasilSemCadangan.length) hasil.push(...hasilSemCadangan);
  if (semOn && hasil.length>1) {
    const rerataPanjang=jumlahSem?totalPanjangSem/jumlahSem:0;
    if (mirip && banding?.fitur) {
      const semua=[acuan?.lokasi,...hasil.map(h=>h.semLokasi)].filter(Boolean);
      const sasaranMirip=hasil.map(h=>{
        const sasaran=[],terpakai=new Set();
        for (const [k] of banding.fitur) {
          const target=pilihTokenDenganMode(k,h.semLokasi).target;
          if (terpakai.has(target)) continue;
          terpakai.add(target);
          const ref=h.semLokasi.get(target);
          if (ref) sasaran.push({token:target,ref});
        }
        return sasaran;
      });
      const dfMirip=new Map();
      for (const sasaran of sasaranMirip) for (const s of sasaran) {
        if (!dfMirip.has(s.token)) dfMirip.set(s.token,semua.filter(l=>l.has(s.token)).length);
      }
      const rerataMirip=semua.length?semua.reduce((a,l)=>a+l.size,0)/semua.length:0;
      hasil.forEach((h,i)=>{
        h.semSkor=skorSemantik({sasaran:sasaranMirip[i],lokasi:h.semLokasi,df:dfMirip,totalDok:Math.max(1,semua.length),rerataPanjang:rerataMirip});
      });
    } else if (tokenSem.size) {
      for (const h of hasil) {
        if (!h.semLokasi) continue;
        const sasaran=[],terpakai=new Set();
        for (const mentah of istilah) {
          const target=perluas?pilihTokenDenganMode(mentah,h.semLokasi).target:mentah;
          if (terpakai.has(target)) continue;
          terpakai.add(target);
          const ref=h.semLokasi.get(target);
          if (ref) sasaran.push({token:target,ref});
        }
        h.semSkor=skorSemantik({sasaran,lokasi:h.semLokasi,df:dfSem,totalDok:jumlahSem||daftar.length,rerataPanjang});
      }
    }
  }
  hasil.sort((a,b)=>{
    const va=a.via?.length||0,vb=b.via?.length||0;
    if (va!==vb) return va-vb;
    if (mirip) {
      if (b.skor!==a.skor) return b.skor-a.skor;
      return semOn?((b.semSkor||0)-(a.semSkor||0)):0;
    }
    /* Semantik menajamkan urutan di dalam kelas bukti yang sama;
       kelas persis selalu di atas padanan, dan bobot bidang lama
       menjadi penentu sesudahnya. */
    if (semOn && tokenSem.size) {
      const beda=(b.semSkor||0)-(a.semSkor||0);
      if (beda) return beda;
    }
    return b.skor-a.skor;
  });
  const halaman=Number((mirip?mirip[2]:graf?graf[2]:filter?filter.halaman:wiki?wiki[4]:e?e.halaman:m[3])||1), maks=Math.max(1,Math.ceil(hasil.length/8));
  if (halaman>maks) return {ok:false,sumber:'rag',aksi:[],teks:t('Halaman terakhir: {n}',{n:maks})};
  const total=cakupan?1:daftar.length;
  const baris=[t(e?'{n} dari {total} catatan cocok. Identitas tidak digabung.':'{n} dari {total} catatan memuat semua kata topik.',{n:hasil.length,total})],aksi=[];
  if (e && hasil.length>1) baris.push(t('Nama atau identitas yang sama tidak digabung otomatis. Gunakan judul catatan untuk mempersempit sumber.'));
  if (filter) baris[0]=t('Filter organisasi: {n} dari {total} catatan cocok.',{n:hasil.length,total:daftar.length});
  const luas=hasil.filter(x=>x.via?.length).length;
  if (luas) baris[0]=t('Kata persis: {a} · Dengan padanan lokal: {b}',{a:hasil.length-luas,b:luas});
  if (rel) baris[0]=t('Wikilink langsung: {n} · Hanya judul unik yang dapat dibaca. Panah menunjukkan arah rujukan.',{n:hasil.length});
  if (graf) baris[0]=t(terpisah?'Tanpa tetangga wikilink terbaca: {n}/{total}.':'Graf wikilink: {n}/{total} catatan terhubung. Angka = tetangga unik masuk atau keluar.',{n:hasil.length,total:daftar.length});
  if (mirip) baris[0]=t('Kemiripan lokal dengan “{judul}”: {n} kandidat. Bukan kepastian makna.',{judul:String(rel.pusat.title||t('Tanpa judul')).slice(0,100),n:hasil.length});
  for (const {n,refs,arah,via,skor,alasan,sub:lokasi} of hasil.slice((halaman-1)*8,halaman*8)) {
    const judul=String(n.title||t('Tanpa judul')).slice(0,100);
    if (mirip) {
      baris.push(`• ${judul} — ${alasan.join(' · ')}`);
      const sub=lokasi?.length<=100?lokasi:undefined;
      aksi.push({jenis:sub?'lokasi-catatan':'buka-catatan',target:n.id,sub,label:judul});
      continue;
    }
    if (graf) {
      baris.push(`• ${judul} — ${skor}`);
      aksi.push({jenis:'buka-catatan',target:n.id,label:judul});
      continue;
    }
    if (arah) {
      const pusat=String(rel.pusat.title||t('Tanpa judul')).slice(0,100);
      if (arah.keluar) baris.push(`• ${pusat} #${arah.keluar.i+1} → ${judul}`);
      if (arah.masuk) baris.push(`• ${judul} #${arah.masuk.i+1} → ${pusat}`);
      const sub=arah.masuk?.sub;
      aksi.push({jenis:sub?'lokasi-catatan':'buka-catatan',target:n.id,sub,label:judul});
      continue;
    }
    const label=r=>r.jenis?t(r.jenis):`${r.platform&&r.platform!==r.tipe?r.platform+' · ':''}${r.tipe?t(r.tipe)+' · ':''}#${r.i}${r.pos?' · '+r.pos:''}`;
    baris.push(!refs.length?`• ${judul}`:`• ${judul} — ${[...new Set(refs.map(label))].join(', ')}`);
    if (via?.length) baris.push(`  ↳ ${via.join(', ')}`);
    const sub=refs.find(r=>r.sub && r.sub.length<=100)?.sub;
    aksi.push({jenis:sub?'lokasi-catatan':'buka-catatan',target:n.id,sub,label:judul});
  }
  if (maks>1) baris.push(t('Halaman {a}/{b} · Urutan catatan tidak berubah.',{a:halaman,b:maks}));
  return {sumber:'rag',aksi,teks:baris.join('\n'),bukti:bukti('topik',{catatan:cakupan?1:daftar.length,blok,media,terkait:hasil.length})};
}

/* 19K.7 — Graf relasi eksplisit hanya dibaca dari deklarasi, bukan dari prose
   atau properti catatan lama. Semua sumber diverifikasi ulang setelah pemindaian. */
function sumberRelasi(edge) {
  const n=edge.sumber.note,r=edge.sumber.ref||{};
  const judul=String(n.title||t('Tanpa judul')).slice(0,100);
  const blok=Number.isInteger(r.i)?` #${r.i+1}`:'';
  const sel=r.pos?` · ${r.pos}`:'';
  return `${judul}${blok}${sel}`;
}
function aksiSumberRelasi(edge) {
  const n=edge.sumber.note,r=edge.sumber.ref||{};
  const sub=typeof r.sub==='string'&&r.sub.length<=100?r.sub:undefined;
  return {jenis:sub?'lokasi-catatan':'buka-catatan',target:n.id,sub,
    label:String(n.title||t('Tanpa judul')).slice(0,100)};
}
function jejakBlokRelasi(edge) {
  const r=edge.sumber.ref||{};
  return JSON.stringify([edge.sumber.note.id,r.i??null,r.sub??null]);
}
function jawabanRelasi(edges,ambigu,{daftar,blok,media,halaman=1,cakupan=null,langkah=1,grafRelasi=null}={}) {
  const daftarEdge=edges.map(x=>x.edge||x);
  /* 19K.16: deklarasi identik digabung dengan semua sumbernya dari seluruh
     graf, dan pasangan yang punya varian berbeda ditandai terus terang.
     Tidak ada varian yang dipilih sebagai kebenaran. */
  const perVarianGlobal=new Map(), pasanganBeda=new Map();
  if (grafRelasi) {
    for (const g of kelompokPernyataanRelasi(grafRelasi)) {
      pasanganBeda.set(g.pasangan,g.bertentangan);
      for (const v of g.varian) perVarianGlobal.set(v.kunci,v);
    }
  }
  const perVarian=new Map();
  for (const x of edges) {
    const edge=x.edge||x;
    const vk=kunciRelasi(edge);
    let g=perVarian.get(vk);
    if (!g) {
      g={edge,jarak:x.jarak,sumberSet:[],pasangan:kunciPasangan(edge)};
      perVarian.set(vk,g);
    }
    g.sumberSet.push(edge);
    if ((x.jarak||1)<(g.jarak||1)) g.jarak=x.jarak;
  }
  const entri=[];
  const pasanganTerlihatBeda=new Set();
  for (const g of perVarian.values()) {
    const edge=g.edge;
    const global=perVarianGlobal.get(kunciRelasi(edge));
    const sumberEdge=global?global.edges:g.sumberSet;
    let teks=`• ${labelEntitas(edge.dari)} ${edge.operator} ${labelEntitas(edge.ke)} — ${[...new Set(sumberEdge.map(sumberRelasi))].join(', ')}`;
    if (sumberEdge.length>1) teks+=` · ${t('dinyatakan di {n} catatan',{n:sumberEdge.length})}`;
    if (pasanganBeda.get(g.pasangan)) {
      pasanganTerlihatBeda.add(g.pasangan);
      teks+=` · ${t('pernyataan berbeda untuk pasangan ini')}`;
    }
    if (g.jarak>1) teks+=` · ${t('Jarak {j} langkah',{j:g.jarak})}`;
    const aksis=[];
    for (const e of sumberEdge) {
      const a=aksiSumberRelasi(e);
      if (a&&!aksis.some(x=>x.target===a.target&&x.sub===a.sub)) aksis.push(a);
    }
    entri.push({teks,aksis});
  }
  for (const a of ambigu) {
    const tempat=a.nodes.map(n=>n.note?.title).filter(Boolean).join(', ');
    entri.push({teks:`• ${labelEntitas(a.entitas)} — ${t('Homonim: {nama}. Sebutkan judul catatan untuk mempersempit sumber.',{nama:tempat||labelEntitas(a.entitas)})}`,aksis:[]});
  }
  const maks=Math.max(1,Math.ceil(entri.length/8));
  if (halaman>maks) return {ok:false,sumber:'rag',aksi:[],teks:t('Halaman terakhir: {n}',{n:maks})};
  const baris=[langkah>1?t('Relasi eksplisit sampai {d} langkah: {n}.',{d:langkah,n:edges.length}):t('Relasi eksplisit satu hop: {n}.',{n:edges.length})];
  if (!entri.length) baris.push(t('Tidak ada relasi eksplisit yang cocok.'));
  for (const x of entri.slice((halaman-1)*8,halaman*8)) {
    baris.push(x.teks);
  }
  const aksi=entri.slice((halaman-1)*8,halaman*8).flatMap(x=>x.aksis||[]);
  if (maks>1) baris.push(langkah>1?t('Halaman {a}/{b} · Relasi sampai {d} langkah.',{a:halaman,b:maks,d:langkah}):t('Halaman {a}/{b} · Relasi satu hop.',{a:halaman,b:maks}));
  const cocok=new Set(daftarEdge.map(jejakBlokRelasi)).size;
  return {sumber:'rag',aksi,teks:baris.join('\n'),
    bukti:bukti('cari',{catatan:cakupan?1:daftar.length,blok,media,cocok,ambigu:ambigu.length,
      ...(pasanganTerlihatBeda.size?{konflik:pasanganTerlihatBeda.size}:{})})};
}
function galatRelasi(teks,p) {
  return {ok:false,sumber:'rag',teks:t(teks,p),aksi:[]};
}

/* 19K.17 — Satu pertanyaan klarifikasi untuk kueri ambigu. Pilihan selalu
   catatan terbaca kini (daftar sudah difilter visibilitas), maksimal empat
   ditampilkan; selebihnya tetap dapat dipilih dengan judulnya. Jawaban
   pengguna menjalankan ulang kueri asli lewat terusan di router. */
const normKunciJawaban=s=>String(s??'').normalize('NFC').trim().toLowerCase();
function cuplikanCatatan(n) {
  for (const b of n.blocks||[]) {
    if (typeof b?.content==='string') {
      const teks=b.content.replace(/<[^>]*>/g,' ').replace(/[ \t]+/g,' ').trim();
      if (teks) return teks.slice(0,48);
    }
  }
  return '';
}
function labelPilihanJudul(n) {
  const judul=String(n.title||t('Tanpa judul')).slice(0,100);
  const potongan=[];
  if (Number.isFinite(n.updatedAt)&&n.updatedAt>0) {
    potongan.push(t('diubah {tanggal}',{tanggal:new Date(n.updatedAt).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'})}));
  }
  const cuplikan=cuplikanCatatan(n);
  if (cuplikan) potongan.push(`"${cuplikan}"`);
  return potongan.length?`${judul} — ${potongan.join(' · ')}`:judul;
}
function jawabanKlarifikasi({jenis,untuk,sumber,pesan,konteksId=null,judul=null,nama=null,kunci=null,kandidat,terusanLalu=null}) {
  const unik=[...new Map((kandidat||[]).filter(n=>n?.id).map(n=>[n.id,n])).values()];
  const pilihan=unik.slice(0,MAKS_PILIHAN_KLARIFIKASI).map(n=>{
    const judulNote=String(n.title||t('Tanpa judul')).slice(0,100);
    const label=jenis==='judul'?labelPilihanJudul(n):`${nama} — di "${judulNote}"`;
    const kunciJawaban=[...new Set([judulNote,label,cuplikanCatatan(n)].filter(Boolean).map(normKunciJawaban))];
    return {id:n.id,label,kunciJawaban};
  });
  simpanKlarifikasi({jenis,untuk,sumber,pesanAsal:pesan,konteksId:konteksId||null,judul,nama,kunci,pilihan,terusanLalu});
  const baris=[jenis==='judul'
    ? t('Judul "{judul}" dipakai {n} catatan berbeda. Yang mana yang dimaksud?',{judul:String(judul).slice(0,100),n:unik.length})
    : t('Nama "{nama}" muncul di {n} catatan. Yang mana yang dimaksud?',{nama:String(nama).slice(0,100),n:unik.length})];
  pilihan.slice(0,MAKS_TAMPIL_KLARIFIKASI).forEach((p,i)=>baris.push(`${i+1}. ${p.label}`));
  if (unik.length>MAKS_TAMPIL_KLARIFIKASI) {
    baris.push(t('…dan {n} catatan lain. Balas dengan nomor atau judul catatannya.',{n:unik.length-MAKS_TAMPIL_KLARIFIKASI}));
  }
  baris.push(t('Balas dengan nomornya, judul catatannya, atau ketik ulang pertanyaannya secara lengkap.'));
  return {sumber:'rag',
    aksi:unik.slice(0,MAKS_TAMPIL_KLARIFIKASI).map(n=>({jenis:'buka-catatan',target:n.id,label:String(n.title||t('Tanpa judul')).slice(0,100)})),
    teks:baris.join('\n')};
}

/* 19K.15 — Jawaban jalur entitas ke entitas. Panah mengikuti deklarasi asli;
   traversal mundur pada sisi satu-arah memakai panah terbalik. */
function jawabanJalurRelasi(tel,refs,{daftar,blok,media,cakupan=null}={}) {
  const labelDari=refs.dari.nama||refs.dari.kunci||'';
  const labelKe=refs.ke.nama||refs.ke.kunci||'';
  const jejakBukti=cocok=>bukti('cari',{catatan:cakupan?1:daftar.length,blok,media,cocok,ambigu:0});
  if (tel.status==='sama') {
    return {sumber:'rag',aksi:[],teks:t('Kedua rujukan menunjuk entitas dan occurrence yang sama.'),bukti:jejakBukti(0)};
  }
  if (tel.status==='terlalu-besar') {
    return galatRelasi('Penelusuran relasi berhenti pada batas aman (40.000 simpul). Persempit dengan judul catatan untuk membatasi sumber.');
  }
  if (tel.status!=='ok') {
    const baris=[t('Tidak ditemukan jalur relasi eksplisit antara "{a}" dan "{b}" dalam catatan yang dapat dibaca.',{a:labelDari,b:labelKe})];
    if (refs.dari.kunci&&refs.dari.kunci===refs.ke.kunci) {
      baris.push(t('Nama yang sama adalah occurrence per catatan dan tidak digabung otomatis.'));
    }
    return {sumber:'rag',aksi:[],teks:baris.join('\n'),bukti:jejakBukti(0)};
  }
  const entri=tel.langkah.map(({edge,dariNode,keNode,maju})=>{
    const arrow=edge.arah==='dua-arah'?'↔':(maju?'→':'←');
    return {
      teks:`• ${labelStasiun(dariNode)} ${arrow} ${labelStasiun(keNode)} · ${edge.deklarasi} · ${sumberRelasi(edge)}`,
      aksi:aksiSumberRelasi(edge),
    };
  });
  const baris=[t('Jalur relasi: {n} langkah.',{n:tel.langkah.length})];
  const aksi=[];
  for (const x of entri.slice(0,8)) {
    baris.push(x.teks);
    if (x.aksi&&!aksi.some(a=>a.target===x.aksi.target&&a.sub===x.aksi.sub)) aksi.push(x.aksi);
  }
  if (entri.length>8) baris.push(t('Menampilkan 8 dari {n} langkah.',{n:tel.langkah.length}));
  return {sumber:'rag',aksi,teks:baris.join('\n'),bukti:jejakBukti(tel.langkah.length)};
}

/* 19K.16 — Daftar pasangan yang pernyataannya berbeda antar sumber. Setiap
   varian ditampilkan dengan semua sumbernya; tidak ada yang dipilih
   otomatis sebagai kebenaran. */
function jawabanKonflikRelasi(kelompok,{daftar,blok,media,halaman=1,cakupan=null}={}) {
  const entri=[],blokCocok=new Set();
  for (const g of kelompok) for (const v of g.varian) {
    for (const e of v.edges) blokCocok.add(jejakBlokRelasi(e));
    const aksis=[];
    for (const e of v.edges) {
      const a=aksiSumberRelasi(e);
      if (a&&!aksis.some(x=>x.target===a.target&&x.sub===a.sub)) aksis.push(a);
    }
    entri.push({
      teks:`• ${labelEntitas(v.dari)} ${v.operator} ${labelEntitas(v.ke)} — ${[...new Set(v.edges.map(sumberRelasi))].join(', ')}`,
      aksis,
    });
  }
  const maks=Math.max(1,Math.ceil(entri.length/8));
  if (halaman>maks) return {ok:false,sumber:'rag',aksi:[],teks:t('Halaman terakhir: {n}',{n:maks})};
  const baris=[t('Pasangan dengan pernyataan berbeda: {n}. Tidak ada varian yang dipilih otomatis.',{n:kelompok.length})];
  if (!entri.length) baris.push(t('Tidak ada pasangan relasi dengan pernyataan berbeda dalam cakupan yang dapat dibaca.'));
  for (const x of entri.slice((halaman-1)*8,halaman*8)) baris.push(x.teks);
  const aksi=entri.slice((halaman-1)*8,halaman*8).flatMap(x=>x.aksis||[]);
  if (maks>1) baris.push(t('Halaman {a}/{b} · Semua varian ditampilkan apa adanya.',{a:halaman,b:maks}));
  return {sumber:'rag',aksi,teks:baris.join('\n'),
    bukti:bukti('cari',{catatan:cakupan?1:daftar.length,blok,media,cocok:blokCocok.size,ambigu:0,konflik:kelompok.length})};
}

export async function cariRelasiLokal(pesan,terusan=null) {
  const q=bacaKueriRelasi(pesan);
  if (!q) return null;
  if (q.galat) {
    if (q.galat==='platform') return gagal('Sebutkan ID atau handle profil yang valid untuk platform tersebut.');
    if (q.galat==='tautan') return galatRelasi('Relasi hanya menerima nama entitas atau profil, bukan alamat tautan.');
    if (q.galat==='langkah') return galatRelasi('Langkah penelusuran maksimal 3. Sebutkan 1 sampai 3 langkah.');
    if (q.galat==='jalur') return galatRelasi('Sebutkan dua rujukan entitas yang berbeda untuk jalur relasi.');
    return galatRelasi('Sebutkan satu nama entitas atau profil yang lengkap.');
  }
  return jalankanKueriRelasi(q,terusan,pesan);
}

/* 19K.18 — Inti kueri relasi terstruktur: dipakai bersama jalur chat
   (q dari bacaKueriRelasi) dan tool LLM (q dari parameter tervalidasi)
   agar bukti, klarifikasi, dan pengelompokan pernyataan selalu identik. */
export async function jalankanKueriRelasi(q,terusan=null,pesan='') {
  const daftar=terlihat();
  pangkas(new Set(daftar));
  if (!daftar.length) return gagal('Aku belum menemukan catatan yang bisa dibaca. Bisa sebutkan judul lengkapnya?');
  let cakupan=null;
  if (q.catatan) {
    const judul=normalisasiEntitas(q.catatan);
    const pilihan=daftar.filter(n=>normalisasiEntitas(n.title||'')===judul);
    const paksa=terusan?.perUntuk?.cakupan?pilihan.find(n=>n.id===terusan.perUntuk.cakupan):null;
    if (paksa) cakupan=paksa;
    else if (pilihan.length===1) cakupan=pilihan[0];
    else if (pilihan.length>1) {
      return jawabanKlarifikasi({jenis:'judul',untuk:'cakupan',sumber:'relasi',pesan,
        judul:String(pilihan[0].title||q.catatan),kandidat:pilihan,terusanLalu:terusan});
    } else return gagal('Catatan yang disebutkan tidak ditemukan atau tidak dapat dibaca.');
  }
  const saat=generasi,jeda=jadwalBaca(),indeksData=new Map(),ids=new Set(),cek=[];
  let blok=0,media=0;
  for (const n of daftar) {
    if (!n.id||ids.has(n.id)||!Array.isArray(n.blocks)) return berubah();
    ids.add(n.id);
    const tunggu=jeda();
    if (tunggu) { await tunggu; if (saat!==generasi||!catatanTerlihat(n)) return berubah(); }
    const x=await indeks(n,jeda);
    if (!x||saat!==generasi||!catatanTerlihat(n)) return berubah();
    indeksData.set(n,x);
    blok+=x.panjang; media+=x.media;
    cek.push(()=>x.valid());
  }
  const kini=terlihat();
  if (kini.length!==daftar.length||kini.some((n,i)=>n!==daftar[i])||cek.some(valid=>!valid())) return berubah();
  const graf=grafRelasiTerpakai(daftar,indeksData);
  const opsi={daftar,blok,media,halaman:q.halaman||1,cakupan,grafRelasi:graf};
  if (q.konflik) {
    let kelompok=kelompokPernyataanRelasi(graf).filter(g=>g.bertentangan);
    if (cakupan) kelompok=kelompok.filter(g=>g.varian.some(v=>v.edges.some(e=>e.sumber.note===cakupan)));
    return jawabanKonflikRelasi(kelompok,opsi);
  }
  if (q.jalur) {
    const scopeDari=terusan?.perUntuk?.['jalur-dari']?(daftar.find(n=>n.id===terusan.perUntuk['jalur-dari'])||cakupan):cakupan;
    const scopeKe=terusan?.perUntuk?.['jalur-ke']?(daftar.find(n=>n.id===terusan.perUntuk['jalur-ke'])||cakupan):cakupan;
    const raD=resolusiRelasi(graf,q.jalur.dari.kunci,scopeDari);
    const rbK=resolusiRelasi(graf,q.jalur.ke.kunci,scopeKe);
    if (raD.status==='ambig') {
      return jawabanKlarifikasi({jenis:'entitas',untuk:'jalur-dari',sumber:'relasi',pesan,
        nama:q.jalur.dari.nama||labelEntitas(raD.nodes[0]),kunci:q.jalur.dari.kunci,
        kandidat:raD.nodes.map(n=>n.note).filter(Boolean),terusanLalu:terusan});
    }
    if (rbK.status==='ambig') {
      return jawabanKlarifikasi({jenis:'entitas',untuk:'jalur-ke',sumber:'relasi',pesan,
        nama:q.jalur.ke.nama||labelEntitas(rbK.nodes[0]),kunci:q.jalur.ke.kunci,
        kandidat:rbK.nodes.map(n=>n.note).filter(Boolean),terusanLalu:terusan});
    }
    const tel=(raD.status==='ok'&&rbK.status==='ok')
      ?telusuriRelasiEntitas(graf,raD.node,rbK.node,cakupan):{status:'tidak-ditemukan',langkah:[]};
    return jawabanJalurRelasi(tel,q.jalur,opsi);
  }
  if (q.kunci===null) {
    const edges=graf.edges.filter(e=>e.sumber.note===cakupan);
    return jawabanRelasi(edges,[],opsi);
  }
  const cakupanEfektif=terusan?.perUntuk?.relasi?(daftar.find(n=>n.id===terusan.perUntuk.relasi)||cakupan):cakupan;
  const resolved=resolusiRelasi(graf,q.kunci,cakupanEfektif);
  if (resolved.status==='ambig') {
    return jawabanKlarifikasi({jenis:'entitas',untuk:'relasi',sumber:'relasi',pesan,
      nama:q.ref?.nama||labelEntitas(resolved.nodes[0]),kunci:q.kunci,
      kandidat:resolved.nodes.map(n=>n.note).filter(Boolean),terusanLalu:terusan});
  }
  if (resolved.status!=='ok') return jawabanRelasi([],[],opsi);
  /* 19K.15: penelusuran multi-hop terbatas menggantikan tetangga satu hop;
     pada kedalaman 1 hasilnya identik dengan perilaku lama. */
  const tetangga=relasiPenelusuran(graf,resolved.node,cakupanEfektif,q.langkah||1);
  if (tetangga.status==='terlalu-besar') {
    return galatRelasi('Penelusuran relasi berhenti pada batas aman (40.000 simpul). Persempit dengan judul catatan untuk membatasi sumber.');
  }
  if (tetangga.status!=='ok') return jawabanRelasi([],[],opsi);
  return jawabanRelasi(tetangga.hasil,tetangga.ambigu||[],{...opsi,cakupan:cakupanEfektif,langkah:q.langkah||1});
}
