import { jadwalBaca } from './jeda-baca.js?v=20261216024527';
import { bukti } from './bukti.js?v=20261216024527';
import { state } from '../core/store.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';
import { bacaBlok, bidangTautan, tingkat } from './pembaca-blok.js?v=20261216024527';
import { alamat } from './verifikasi-catatan.js?v=20261216024527';

const rapi=x=>String(x??'').normalize('NFC').trim().replace(/\s+/g,' ');
const nama=x=>rapi(x).toLowerCase();
const balas=teks=>({sumber:'rag',teks,aksi:[]});
const kategori={profil:'Profil Pixiv',tautan:'Tautan',bagian:'Jalur bagian',tugas:'Tugas',properti:'Properti',tabel:'Sel tabel',teks:'Teks blok'};

// Satu entri per identitas; jangan memilih nilai pertama bila kunci data bertabrakan.
async function indeks(n,valid) {
  const data=Object.fromEntries(Object.keys(kategori).map(k=>[k,new Map()]));
  const jalur=[];
  const jeda=jadwalBaca();
  let selesai=0,tugas=0,kosong=0,ambigu=0,media=0;
  function isi(k,key,label,ref,nilai=null) {
    const lama=data[k].get(key);
    if (!lama) data[k].set(key,{label,ref,nilai});
    else if (nilai!==null && !lama.ambigu) { lama.ambigu=true; ambigu++; }
  }
  for (const p of n.props||[]) isi('properti',nama(p.k),p.k,null,String(p.v??''));
  for (const [i,b] of n.blocks.entries()) {
    const tunggu=jeda();
    if (tunggu) {
      await tunggu;
      if (!valid()) return null;
    }
    if (!b?.type) { media++; continue; }
    const ref={i,id:b.id};
    if (['file','audio','image','video','pdf'].includes(b.type)) media++;
    const rows=b.type==='table'?b.meta?.rows:null;
    const level=tingkat(b);
    const anchor=/<a\s/i.test(b.content);
    if (anchor) for (const {teks} of bidangTautan(b)) {
      for (const url of teks.match(/https?:\/\/[^\s<>"'`]+/gi)||[]) {
        const id=alamat(url);
        if (id) isi(id.startsWith('pixiv:')?'profil':'tautan',id,url,ref);
      }
    }
    for (const {teks,pos} of bacaBlok(b)) {
      const sela=jeda();
      if (sela) {
        await sela;
        if (!valid()) return null;
      }
      const texte=rapi(teks);
      const source=pos && pos!=='href'?{...ref,pos}:ref;
      if (!anchor) for (const url of texte.match(/https?:\/\/[^\s<>"'`]+/gi)||[]) {
        const id=alamat(url);
        if (id) isi(id.startsWith('pixiv:')?'profil':'tautan',id,url,source);
      }
      if (pos==='href') continue;
      if (level) {
        while (jalur.length && jalur.at(-1).level>=level) jalur.pop();
        jalur.push({level,texte});
        isi('bagian',JSON.stringify(jalur),jalur.map(x=>x.texte).join(' → '),ref);
      } else if (rows && pos) {
        const [r,c]=pos.match(/\d+/g).map(x=>Number(x)-1);
        if (!r || !c) continue;
        const key=rows[r][0], col=rows[0]?.[c];
        if (!nama(key)||!nama(col)) { ambigu++; continue; }
        if (!texte) kosong++;
        isi('tabel',JSON.stringify([jalur,nama(key),nama(col)]),`${key} / ${col}`,source,teks);
      } else if (b.type==='todo') {
        tugas++;
        if (b.meta?.checked) selesai++;
        isi('tugas',JSON.stringify([jalur,texte]),texte,ref,b.meta?.checked?'☑':'☐');
      } else if (texte && !/^https?:\/\/\S+$/i.test(texte)) {
        isi('teks',b.type==='code'?teks:texte,texte,ref);
      }
    }
  }
  return {data,selesai,tugas,kosong,ambigu,media};
}

export async function bandingCatatan(pesan) {
  const s=String(pesan).trim().replace(/[“”]/g,'"');
  const m=s.match(/^(?:maou[, ]+)?(?:tolong |coba )?bandingkan(?: (profil|tautan|bagian|tugas|properti|tabel|teks))?(?: catatan)? "([^"\n]+)" (?:dan|dengan|vs) (?:catatan )?"([^"\n]+)"[.!?]?$/i);
  if (!m) return null;
  const pilih=judul=>state.notes.filter(n=>catatanTerlihat(n)&&nama(n.title)===nama(judul));
  const kiri=pilih(m[2]), kanan=pilih(m[3]);
  if (kiri.length!==1 || kanan.length!==1 || kiri[0]===kanan[0]) return balas(t('Gunakan dua judul berbeda, unik, dan bisa dibaca.'));
  const notes=[kiri[0],kanan[0]];
  const cek=notes.map(n=>{
    const {title,blocks,updatedAt}=n, panjang=blocks.length, props=JSON.stringify(n.props);
    return ()=>state.notes.includes(n)&&catatanTerlihat(n)&&n.title===title&&n.updatedAt===updatedAt&&n.blocks===blocks&&blocks.length===panjang&&JSON.stringify(n.props)===props;
  });
  const valid=()=>cek.every(fn=>fn());
  const a=await indeks(notes[0],valid), b=a&&await indeks(notes[1],valid);
  if (!b || !valid()) return balas(t('Catatan atau aksesnya berubah saat diperiksa. Coba lagi, ya.'));
  const baris=[],aksi=[];
  for (const [i,x] of [a,b].entries()) {
    const sisi=i?'B':'A';
    baris.push(`${sisi} · ${notes[i].title}`,t('Tugas selesai {s}/{n} · Sel kosong {k}',{s:x.selesai,n:x.tugas,k:x.kosong}));
    if (x.ambigu || x.media) baris.push(t('Kunci ambigu: {a} · Media: {m} (hanya teks tersedia)',{a:x.ambigu,m:x.media}));
  }
  const jeda=jadwalBaca();
  let bedaTotal=0;
  const fokus=m[1]?.toLowerCase();
  for (const k of Object.keys(kategori)) {
    if (fokus && fokus!==k && !(fokus==='tautan' && k==='profil')) continue;
    const x=a.data[k],y=b.data[k];
    if (!fokus && !x.size && !y.size) continue;
    const contoh=[];
    let sama=0,beda=0;
    function sumber(v,i) {
      const r=v.ref;
      if (!r) return '';
      const lokasi=`${i?'B':'A'} #${r.i}${r.pos?' '+r.pos:''}`;
      if (r.id && r.id.length<=100 && aksi.length<8 && !aksi.some(z=>z.target===notes[i].id&&z.sub===r.id)) {
        aksi.push({jenis:'lokasi-catatan',target:notes[i].id,sub:r.id,label:`${lokasi} · ${notes[i].title}`});
      }
      return lokasi;
    }
    const nilai=v=>v.nilai===''?'∅':String(v.nilai).slice(0,90);
    for (const [id,v] of x) {
      const sela=jeda();
      if (sela) await sela;
      const w=y.get(id);
      if (!w || v.ambigu || w.ambigu) continue;
      if (v.nilai===w.nilai) sama++;
      else if (++beda<=3) contoh.push(`• ${String(v.label).slice(0,90)}: A ${nilai(v)} ≠ B ${nilai(w)} · ${sumber(v,0)} / ${sumber(w,1)}`);
    }
    async function hanya(p,q,i) {
      let n=0;
      for (const [id,v] of p) {
        const sela=jeda();
        if (sela) await sela;
        if (!q.has(id)&&!v.ambigu && ++n<=3) contoh.push(`• ${i?'B':'A'}: ${String(v.label).slice(0,125)}${v.nilai===null?'':' = '+nilai(v)} ${sumber(v,i)}`);
      }
      return n;
    }
    bedaTotal+=beda;
    const l=await hanya(x,y,0),r=await hanya(y,x,1);
    if (!valid()) return balas(t('Catatan atau aksesnya berubah saat diperiksa. Coba lagi, ya.'));
    baris.push('',t(kategori[k]),t('Sama {s} · Berbeda {d} · Hanya A {a} · Hanya B {b}',{s:sama,d:beda,a:l,b:r}),...contoh);
  }
  baris.push('',t('Perbandingan literal, maksimal tiga contoh per kelompok. Tidak ada perubahan.'));
  return {bukti:bukti('banding',{catatan:2,blok:notes[0].blocks.length+notes[1].blocks.length,ambigu:a.ambigu+b.ambigu,media:a.media+b.media,beda:bedaTotal}),teks:baris.join('\n'),aksi,sumber:'rag'};
}
