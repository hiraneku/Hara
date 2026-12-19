import { state } from '../core/store.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';
import { bidangTautan } from './pembaca-blok.js?v=20261216024527';
import { alamat, polaUrl } from './identitas-url.js?v=20261216024527';
import { kategori } from './statistik-koleksi.js?v=20261216024527';
import { jadwalBaca } from './jeda-baca.js?v=20261216024527';
import { bukti } from './bukti.js?v=20261216024527';

const nama=s=>String(s||'').normalize('NFC').trim().toLowerCase();
export const gagalKoleksi=()=>({ok:false,sumber:'rag',aksi:[],teks:t('Periksa judul unik, akses dan versi catatan. Belum ada perubahan.')});
export function sumberKoleksi(judul) {
  const cocok=()=>state.notes.filter(x=>catatanTerlihat(x) && nama(x.title)===nama(judul));
  const daftar=cocok(), n=daftar[0];
  if (!nama(judul) || daftar.length!==1 || !n.id || !Array.isArray(n.blocks)) return null;
  const {blocks,updatedAt,title}=n, blok=blocks.length;
  const valid=()=>state.notes.includes(n) && catatanTerlihat(n) && n.title===title && n.updatedAt===updatedAt && n.blocks===blocks && blocks.length===blok;
  return {n,blok,valid,unik:()=>valid() && cocok().length===1 && state.notes.filter(x=>x?.id===n.id).length===1};
}

// Satu lokasi pertama per identitas; jumlah tetap menghitung semua kemunculan.
export async function indeksKoleksi(sumber,terima=()=>true) {
  const data=new Map(), jeda=jadwalBaca();
  let jumlah=0,media=0;
  for (const [i,b] of sumber.n.blocks.entries()) {
    const tunggu=jeda();
    if (tunggu) { await tunggu; if (!sumber.valid()) return null; }
    if (!b?.type) {media++;continue;}
    if (['file','image','pdf','audio','video'].includes(b.type) || (b.type==='table' &&
        (!Array.isArray(b.meta?.rows)||b.meta.rows.some(r=>!Array.isArray(r))))) media++;
    for (const {teks,pos} of bidangTautan(b)) {
      const sela=jeda();
      if (sela) { await sela; if (!sumber.valid()) return null; }
      for (const [raw] of teks.matchAll(polaUrl)) {
        const jedaUrl=jeda();
        if (jedaUrl) { await jedaUrl; if (!sumber.valid()) return null; }
        const key=alamat(raw);
        if (!key || !terima(key)) continue;
        jumlah++;
        if (!data.has(key)) data.set(key,{key,i,pos});
      }
    }
  }
  return sumber.unik()?{data,jumlah,media}:null;
}

export function barisKoleksi(n,{key,i,pos},aksi,awalan='') {
  const [platform,tipe]=kategori(key);
  const label=`${awalan}#${i}`+(pos && pos!=='href'?` · ${pos}`:'');
  const sub=n.blocks[i].id;
  if (sub && sub.length<=100 && aksi.length<8 && !aksi.some(a=>a.target===n.id && a.sub===sub))
    aksi.push({jenis:'lokasi-catatan',target:n.id,sub,label});
  // Lokasi untuk URL umum, jangan tampilkan parameter atau token privat.
  const id=tipe==='URL'?'':` · ${key.slice(key.indexOf(':')+1, key.indexOf(':')+81)}`;
  return `• ${platform} · ${t(tipe)}${id} — ${label}`;
}

export async function daftarKoleksi(pesan) {
  const m=String(pesan).trim().match(/^(?:maou[, ]+)?(?:tolong )?(tampilkan|urutkan|kelompokkan)(?: hanya)? (koleksi|link|tautan|profil pixiv|karya pixiv|pixiv|youtube|spotify|instagram|github|pinterest|danbooru|artstation|x|twitter) (?:di |dari )?catatan [“"]([^“”"\n]+)[”"](?: berdasarkan (platform|jenis|id))?(?: (naik|turun))?(?: halaman ([1-9]\d{0,5}))?[.!]?$/i);
  if (!m) return null;
  const sumber=sumberKoleksi(m[3]);
  if (!sumber) return gagalKoleksi();
  const filter=nama(m[2]), urut=nama(m[4]) || ({kelompokkan:'platform',urutkan:'id'}[nama(m[1])]||'');
  const hasil=await indeksKoleksi(sumber,key=>{
    if (['koleksi','link','tautan'].includes(filter)) return true;
    if (filter==='profil pixiv') return key.startsWith('pixiv:');
    if (filter==='karya pixiv') return key.startsWith('pixiv-karya:');
    return nama(kategori(key)[0])===(['x','twitter'].includes(filter)?'x / twitter':filter);
  });
  if (!hasil || !sumber.unik()) return gagalKoleksi();
  const {data,jumlah,media}=hasil, unik=data.size, halaman=Number(m[6]||1), maks=Math.max(1,Math.ceil(unik/8));
  if (halaman>maks) return {ok:false,sumber:'rag',aksi:[],teks:t('Halaman terakhir: {n}',{n:maks})};
  const daftar=[...data.values()];
  if (urut) {
    const kolasi=new Intl.Collator('id',{numeric:true});
    for (const x of daftar) x.urut=urut==='id'?x.key.slice(x.key.indexOf(':')+1):kategori(x.key)[urut==='jenis'?1:0];
    daftar.sort((a,b)=>kolasi.compare(a.urut,b.urut));
  }
  if (nama(m[5])==='turun') daftar.reverse();
  const aksi=[], baris=daftar.slice((halaman-1)*8,halaman*8).map(x=>barisKoleksi(sumber.n,x,aksi));
  if (!aksi.length) aksi.push({jenis:'buka-catatan',target:sumber.n.id,label:t('Buka catatan')});
  const teks=[`“${sumber.n.title}”`,t('{n} tautan · {u} identitas unik',{n:jumlah,u:unik}),...baris,
    t('Halaman {a}/{b} · Urutan catatan tidak berubah.',{a:halaman,b:maks})].join('\n');
  return {teks,aksi,sumber:'rag',bukti:bukti('baca',{catatan:1,blok:sumber.blok,media,jumlah,unik})};
}
