// 19K.7 — Tulis deklarasi relasi eksplisit dengan pratinjau dan Undo.
// Modul ini tidak menebak relasi dari prose atau properti catatan lama.
import { state } from '../core/store.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';
import { normalisasiEntitas } from './entitas-lokal.js?v=20261216024527';
import {
  bacaPermintaanTulisRelasi, bacaDeklarasiRelasi, bacaRelasiTabel, kunciRelasi,
} from './relasi-lokal.js?v=20261216024527';
import { pratinjauRelasi, batalkanDrafAktif } from './edit-presisi.js?v=20261216024527';
import { makeBlock } from '../notes/note-model.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';

const gagal=teks=>({ok:false,sumber:'aksi',teks:t(teks),aksi:[]});
const buka=n=>({jenis:'buka-catatan',target:n.id,label:n.title});
const TEXT_TYPES=new Set(['paragraph','p','heading','bullet','ordered-list','todo','callout','quote','toggle']);

// Simpan pemisah agar penghapusan satu baris tidak merusak baris lain.
function pecahBaris(raw) {
  const sumber=String(raw??''),segmen=[],pola=/<a\b[^>]*>[\s\S]*?<\/a>|<br\s*\/?>|\r?\n/gi;
  let awal=0,m;
  while ((m=pola.exec(sumber))) {
    if (/^<a\b/i.test(m[0])) continue;
    segmen.push({teks:sumber.slice(awal,m.index),sep:m[0]});
    awal=m.index+m[0].length;
  }
  segmen.push({teks:sumber.slice(awal),sep:''});
  return segmen;
}
function gabungBaris(segmen) {
  return segmen.map(x=>x.teks+x.sep).join('');
}
function tanpaSegmen(segmen,i) {
  const hasil=segmen.map(x=>({...x}));
  if (hasil[i].sep) {
    hasil[i].teks=''; hasil[i].sep='';
  } else if (i>0) {
    hasil[i-1].sep=''; hasil[i].teks='';
  } else hasil[i].teks='';
  return hasil.filter(x=>x.teks||x.sep);
}
function posisiSel(pos) {
  const m=String(pos||'').match(/^R(\d+)C(\d+)$/);
  return m?{r:Number(m[1])-1,c:Number(m[2])-1}:null;
}
function badanDeklarasi(d) {
  return String(d.deklarasi||'').replace(/^Relasi\s*[:：]\s*/iu,'');
}
function gantiOperatorRaw(raw,lama,baru,{html=true}={}) {
  if (lama.dari.kunci!==baru.dari.kunci||lama.ke.kunci!==baru.ke.kunci) return null;
  const bagian=String(raw??'').split(/(<a\b[^>]*>[\s\S]*?<\/a>|<[^>]*>)/gi);
  const pola=lama.operator==='↔'?
    /↔|&(?:amp;)?harr;|&(?:amp;)?#0*8596;|&(?:amp;)?#x0*2194;/gi:
    /->|→|&(?:amp;)?rarr;|&(?:amp;)?#0*8594;|&(?:amp;)?#x0*2192;|-&(?:amp;)?gt;/gi;
  let jumlah=0;
  const hasil=bagian.map((x,i)=>i%2?x:x.replace(pola,()=>{jumlah++;return html?esc(baru.operator):baru.operator;})).join('');
  return jumlah===1?hasil:null;
}

// Occurrence memakai parser yang sama dengan indeks, tetapi menyimpan posisi
// mentah agar aksi tidak menimpa isi blok/tabel lain.
function* occurrences(n) {
  for (const [i,b] of n.blocks.entries()) {
    if (b?.type==='table' && Array.isArray(b.meta?.rows)) {
      for (const d of bacaRelasiTabel(b.meta.rows)) yield {d,i,b,kind:'table',pos:d.pos,bentuk:d.bentuk};
      continue;
    }
    if (!TEXT_TYPES.has(b?.type)) continue;
    if (typeof b.content==='string') {
      const segmen=pecahBaris(b.content);
      for (const [j,s] of segmen.entries()) {
        const d=bacaDeklarasiRelasi(s.teks);
        if (!d.galat) yield {d,i,b,kind:'text',pos:'',segmen:j,segmenDaftar:segmen};
      }
    }
    if (b.type==='toggle'&&typeof b.meta?.summary==='string') {
      const segmen=pecahBaris(b.meta.summary);
      for (const [j,s] of segmen.entries()) {
        const d=bacaDeklarasiRelasi(s.teks);
        if (!d.galat) yield {d,i,b,kind:'summary',pos:'summary',segmen:j,segmenDaftar:segmen};
      }
    }
  }
}
function sama(a,b) {
  return !!a&&!!b&&kunciRelasi(a)===kunciRelasi(b);
}
function sumberAsli(n) {
  return JSON.stringify([n.title,n.blocks]);
}
function sudahAda(n,d,kecuali=null) {
  return [...occurrences(n)].some(x=>{
    const samaOcc=kecuali&&x.i===kecuali.i&&x.kind===kecuali.kind&&
      x.pos===kecuali.pos&&x.segmen===kecuali.segmen;
    return !samaOcc&&sama(x.d,d);
  });
}
function tidakBerubah(n,teks) {
  return {ok:true,sumber:'rag',teks:t(teks),aksi:[buka(n)]};
}

export function rencanaRelasi(pesan) {
  const req=bacaPermintaanTulisRelasi(pesan);
  if (!req) return null;
  batalkanDrafAktif();
  if (req.galat) return gagal('Perintah relasi belum lengkap. Belum ada perubahan.');
  const judul=normalisasiEntitas(req.catatan);
  const daftar=state.notes.filter(n=>catatanTerlihat(n)&&normalisasiEntitas(n.title||'')===judul);
  if (daftar.length!==1) return gagal(daftar.length?'Judul catatan ambigu. Pilih satu catatan dengan judul unik.':'Catatan yang ingin diedit tidak ditemukan atau sedang terkunci.');
  const n=daftar[0];
  if (!Array.isArray(n.blocks)) return gagal('Catatan yang ingin diedit tidak ditemukan atau sedang terkunci.');
  const asal=sumberAsli(n);
  const cekSumber=()=>state.notes.filter(x=>x.id===n.id).length===1&&sumberAsli(n)===asal;

  if (req.aksi==='tambah') {
    const d=req.deklarasi;
    if (sudahAda(n,d)) return tidakBerubah(n,'Relasi sudah ada di catatan ini. Tidak ada perubahan.');
    const semua=[...n.blocks,makeBlock({type:'paragraph',content:esc(d.deklarasi)})];
    return pratinjauRelasi(n,semua,d.deklarasi,cekSumber);
  }

  const target=req.lama;
  const cocok=[...occurrences(n)].filter(x=>sama(x.d,target));
  if (cocok.length!==1) return gagal('Relasi yang diminta tidak ditemukan atau ambigu. Belum ada perubahan.');
  const occ=cocok[0];
  if (req.aksi==='ubah'&&sama(req.lama,req.baru)) return tidakBerubah(n,'Relasi sudah sesuai. Tidak ada perubahan.');
  if (req.aksi==='ubah'&&sudahAda(n,req.baru,occ)) return gagal('Relasi baru sudah ada di catatan ini. Belum ada perubahan.');

  let semua;
  let ringkas;
  if (req.aksi==='hapus') {
    if (occ.kind==='table') {
      const pos=posisiSel(occ.pos),rows=occ.b.meta.rows.map(r=>[...r]);
      if (!pos||!Array.isArray(rows[pos.r])||rows[pos.r][pos.c]===undefined) return gagal('Struktur tabel berubah. Buat ulang permintaannya.');
      rows[pos.r][pos.c]='';
      semua=n.blocks.map((b,i)=>i===occ.i?{...b,meta:{...b.meta,rows}}:b);
    } else if (occ.kind==='summary') {
      const segmen=tanpaSegmen(occ.segmenDaftar,occ.segmen),isi=gabungBaris(segmen);
      semua=n.blocks.map((b,i)=>i===occ.i?{...b,meta:{...b.meta,summary:isi}}:b);
    } else {
      const segmen=tanpaSegmen(occ.segmenDaftar,occ.segmen),isi=gabungBaris(segmen);
      const hapusBlok=!isi.trim()&&['paragraph','p'].includes(occ.b.type)&&!Object.keys(occ.b.meta||{}).length;
      if (hapusBlok) semua=n.blocks.filter((_,i)=>i!==occ.i);
      else semua=n.blocks.map((b,i)=>i===occ.i?{...b,content:isi}:b);
    }
    ringkas=`− ${target.deklarasi}`;
  } else {
    if (occ.kind==='table') {
      const pos=posisiSel(occ.pos),rows=occ.b.meta.rows.map(r=>[...r]);
      if (!pos||!Array.isArray(rows[pos.r])||rows[pos.r][pos.c]===undefined) return gagal('Struktur tabel berubah. Buat ulang permintaannya.');
      const dipertahankan=gantiOperatorRaw(rows[pos.r][pos.c],target,req.baru,{html:false});
      rows[pos.r][pos.c]=dipertahankan??(occ.bentuk==='label-nilai'?badanDeklarasi(req.baru):req.baru.deklarasi);
      semua=n.blocks.map((b,i)=>i===occ.i?{...b,meta:{...b.meta,rows}}:b);
    } else if (occ.kind==='summary') {
      const segmen=occ.segmenDaftar.map(x=>({...x}));
      const dipertahankan=gantiOperatorRaw(segmen[occ.segmen].teks,target,req.baru,{html:false});
      segmen[occ.segmen].teks=dipertahankan??req.baru.deklarasi;
      semua=n.blocks.map((b,i)=>i===occ.i?{...b,meta:{...b.meta,summary:gabungBaris(segmen)}}:b);
    } else {
      const segmen=occ.segmenDaftar.map(x=>({...x}));
      const dipertahankan=gantiOperatorRaw(segmen[occ.segmen].teks,target,req.baru);
      segmen[occ.segmen].teks=dipertahankan??esc(req.baru.deklarasi);
      semua=n.blocks.map((b,i)=>i===occ.i?{...b,content:gabungBaris(segmen)}:b);
    }
    ringkas=`${target.deklarasi} → ${req.baru.deklarasi}`;
  }
  return pratinjauRelasi(n,semua,ringkas,cekSumber);
}
