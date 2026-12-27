import { pembanding, jejakOrganisasi } from './kemiripan.js?v=20261216024527';
import { cocokTopik, pilihTokenDenganMode } from './padanan-topik.js?v=20261216024527';
import {
  cocokKonsepSemantik, semantikAktif, skorSemantik, tokenRelevanSemantik,
} from './semantik-lokal.js?v=20261216024527';
import { ambilPrefAsisten } from './simpan.js?v=20261216024527';
import { organisasiCatatan } from './filter-catatan.js?v=20261216024527';
import { normalisasiEntitas, bacaEntitasTeks, bacaEntitasTabel, bacaKueriEntitas } from './entitas-lokal.js?v=20261216024527';
import {
  bacaRelasiTeks, bacaRelasiTabel, bacaKueriRelasi, bangunGrafRelasi,
  resolusiRelasi, relasiTetangga, labelEntitas,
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
let generasi=0, biaya=0, terpakai=0, dibangun=0;
function buang(n) {
  const entri=cache.get(n);
  if (entri) { biaya-=entri.biaya; cache.delete(n); }
}
export function kosongkanIndeks() {
  generasi++;
  cache.clear();
  biaya=0;
}
export function statusIndeks() { return {catatan:cache.size,biaya,terpakai,dibangun}; }
function pangkas(aktif) {
  for (const [n,x] of cache) if (!aktif.has(n) || !x.valid()) buang(n);
}
onAfterSave(()=>{
  if (cache.size) pangkas(new Set(state.notes));
});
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
function petaRelasi(daftar,permintaan,konteks,graf,jalur) {
  // Graf sementara per permintaan. Batasi pasangan tanpa mengembalikan peringkat parsial.
  const tetangga=graf?new Map(daftar.map(n=>[n,jalur?new Map():new Set()])):null;
  let pasangan=0;
  const judul=new Map(), hasil=new Map();
  for (const n of daftar) {
    const k=String(n.title||'').trim().toLowerCase();
    if (k) judul.set(k,judul.has(k)?null:n);
  }
  const pusat=graf?null:permintaan[2]?judul.get(permintaan[2].trim().toLowerCase()):daftar.find(n=>n.id===konteks?.id);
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

// BFS dua arah rujukan, bukan dugaan semantik. Tampilkan sumber asli tiap sisi.
function telusuri(graf,awal,akhir,stat) {
  const antre=[awal], asal=new Map([[awal,null]]);
  for (const n of antre) {
    if (asal.has(akhir)) break;
    for (const lain of graf.get(n).keys()) {
      if (asal.has(lain)) continue;
      asal.set(lain,n);
      antre.push(lain);
    }
  }
  const jejak=[], aksi=[];
  if (asal.has(akhir)) for (let n=akhir;n!==awal;n=asal.get(n)) jejak.push(n);
  jejak.reverse();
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

/* 19K.12 — Satu tampilan untuk bukti wikilink dan relasi eksplisit.
   Keduanya tetap berjenis berbeda: tidak ada pemetaan nama ke judul atau BFS
   lintas relasi sebelum 19K.15. */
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

export async function cariPengetahuan(pesan,konteks) {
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
    if (pilihan.length!==1) return gagal(pilihan.length?'Judul catatan ambigu. Pilih satu catatan dengan judul unik.':'Catatan yang disebutkan tidak ditemukan atau tidak dapat dibaca.');
    cakupan=pilihan[0];
  }
  const rel=(wiki||graf||mirip||jalur) && petaRelasi(daftar,mirip?{2:mirip[1]}:wiki,konteks,graf||jalur,jalur);
  let awal,akhir;
  if (jalur) {
    awal=jalur[1]?rel.judul.get(jalur[1].trim().toLowerCase()):daftar.find(n=>n.id===konteks?.id);
    akhir=rel.judul.get(jalur[2].trim().toLowerCase());
    if (!awal || !akhir || awal===akhir) return gagal('Sebutkan dua judul berbeda dan unik dalam tanda kutip.');
  }
  if ((wiki||mirip) && !rel) return gagal('Buka catatan atau sebutkan satu judul unik dalam tanda kutip.');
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
  const indeksData=graf?new Map():null;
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
  if (jalur) return telusuri(rel.tetangga,awal,akhir,{catatan:daftar.length,blok,media});
  if (graf) for (const [n,set] of rel.tetangga) {
    if (terpisah ? !set.size : set.size) hasil.push({n,skor:set.size});
  }
  const grafRelasi=(grafTerpadu||grafPengetahuan)&&indeksData?.size===daftar.length
    ? bangunGrafRelasi(daftar,indeksData):null;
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
function jawabanRelasi(edges,ambigu,{daftar,blok,media,halaman=1,cakupan=null}={}) {
  const daftarEdge=edges.map(x=>x.edge||x);
  const entri=daftarEdge.map(edge=>({teks:`• ${labelEntitas(edge.dari)} ${edge.operator} ${labelEntitas(edge.ke)} — ${sumberRelasi(edge)}`,aksi:aksiSumberRelasi(edge)}));
  for (const a of ambigu) {
    const tempat=a.nodes.map(n=>n.note?.title).filter(Boolean).join(', ');
    entri.push({teks:`• ${labelEntitas(a.entitas)} — ${t('Homonim: {nama}. Sebutkan judul catatan untuk mempersempit sumber.',{nama:tempat||labelEntitas(a.entitas)})}`,aksi:null});
  }
  const maks=Math.max(1,Math.ceil(entri.length/8));
  if (halaman>maks) return {ok:false,sumber:'rag',aksi:[],teks:t('Halaman terakhir: {n}',{n:maks})};
  const baris=[t('Relasi eksplisit satu hop: {n}.',{n:edges.length})];
  if (!entri.length) baris.push(t('Tidak ada relasi eksplisit yang cocok.'));
  for (const x of entri.slice((halaman-1)*8,halaman*8)) {
    baris.push(x.teks);
  }
  const aksi=entri.slice((halaman-1)*8,halaman*8).map(x=>x.aksi).filter(Boolean);
  if (maks>1) baris.push(t('Halaman {a}/{b} · Relasi satu hop.',{a:halaman,b:maks}));
  const cocok=new Set(daftarEdge.map(jejakBlokRelasi)).size;
  return {sumber:'rag',aksi,teks:baris.join('\n'),
    bukti:bukti('cari',{catatan:cakupan?1:daftar.length,blok,media,cocok,ambigu:ambigu.length})};
}
function galatRelasi(teks,p) {
  return {ok:false,sumber:'rag',teks:t(teks,p),aksi:[]};
}

export async function cariRelasiLokal(pesan) {
  const q=bacaKueriRelasi(pesan);
  if (!q) return null;
  if (q.galat) {
    if (q.galat==='platform') return gagal('Sebutkan ID atau handle profil yang valid untuk platform tersebut.');
    if (q.galat==='tautan') return galatRelasi('Relasi hanya menerima nama entitas atau profil, bukan alamat tautan.');
    return galatRelasi('Sebutkan satu nama entitas atau profil yang lengkap.');
  }
  const daftar=terlihat();
  pangkas(new Set(daftar));
  if (!daftar.length) return gagal('Aku belum menemukan catatan yang bisa dibaca. Bisa sebutkan judul lengkapnya?');
  let cakupan=null;
  if (q.catatan) {
    const judul=normalisasiEntitas(q.catatan);
    const pilihan=daftar.filter(n=>normalisasiEntitas(n.title||'')===judul);
    if (pilihan.length!==1) return gagal(pilihan.length?'Judul catatan ambigu. Pilih satu catatan dengan judul unik.':'Catatan yang disebutkan tidak ditemukan atau tidak dapat dibaca.');
    cakupan=pilihan[0];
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
  const graf=bangunGrafRelasi(daftar,indeksData);
  const opsi={daftar,blok,media,halaman:q.halaman||1,cakupan};
  if (q.kunci===null) {
    const edges=graf.edges.filter(e=>e.sumber.note===cakupan);
    return jawabanRelasi(edges,[],opsi);
  }
  const resolved=resolusiRelasi(graf,q.kunci,cakupan);
  if (resolved.status==='ambig') {
    return galatRelasi('Nama "{nama}" ambigu. Gunakan judul catatan untuk mempersempit sumber.',{nama:q.ref?.nama||labelEntitas(resolved.nodes[0])});
  }
  if (resolved.status!=='ok') return jawabanRelasi([],[],opsi);
  const tetangga=relasiTetangga(graf,resolved.node,cakupan);
  return jawabanRelasi(tetangga.hasil,tetangga.ambigu||[],opsi);
}
