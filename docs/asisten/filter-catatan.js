import { cocokTagHierarki } from '../notes/tags.js?v=20261216024527';
import { daftarRuang, jalurRuang, ruangAktif, turunanRuang } from '../notes/ruang.js?v=20261216024527';

const norm=x=>String(x??'').normalize('NFC').trim().toLowerCase();
const normJalur=x=>norm(x).replace(/\s*\/\s*/g,'/');
const jenis={tabel:'table',judul:'heading',paragraf:'paragraph',gambar:'image',berkas:'file',checklist:'todo',poin:'bullet',kode:'code',lipat:'toggle'};

// 19E memakai properti proyek yang sudah eksplisit. .8 hanya memperluas
// pencocokan pada batas segmen jalur; tidak membuat relasi dari properti lama.
export const tagCatatan=n=>[...n.tags||[],...n.tagsManual||[]].map(x=>norm(x).replace(/^#/,'')).filter(Boolean);
export const proyekCatatan=n=>[...new Set((n.props||[]).filter(p=>/^(proyek|project|プロジェクト)$/.test(norm(p?.k))).map(p=>norm(p.v)).filter(Boolean))];
const deklarasiLama=/↔|->|→|-&(?:amp;)?gt;|&(?:amp;)?(?:harr|rarr);|&(?:amp;)?#0*(?:8596|8594);|&(?:amp;)?#x0*(?:2194|2192);|\[\[|\]\]|[\r\n<>]|^\s*relasi\s*[:：]/iu;
const cocokJalur=(nilai,target,tag=false)=>{
  const a=normJalur(nilai),b=normJalur(target);
  const x=tag?a.replace(/^#/, ''):a,y=tag?b.replace(/^#/, ''):b;
  // Pencocokan eksak lama tetap ada; operator/wikilink tidak diperluas sebagai
  // deklarasi hierarki baru.
  return x===y || (!deklarasiLama.test(x) && cocokTagHierarki(x,y));
};
const cocokTag=(tag,filter)=>cocokJalur(tag,filter,true);
const cocokProyek=(proyek,filter)=>cocokJalur(proyek,filter);
const jejakRuang=ruang=>JSON.stringify(ruang.map(r=>[r.id,r.nama,r.parentId||null]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));

// Sintaks eksplisit: cari "mata" dan "biru" di semua catatan tag "seni" blok "tabel".
export function filterCatatan(teks) {
  const m=teks.match(/^(?:maou[, ]+)?cari\s+((?:"[^"]+"\s+dan\s+)*"[^"]+")\s+di semua catatan(.*)$/i);
  if (!m) return null;
  const istilah=[...m[1].matchAll(/"([^"]+)"/g)].map(x=>x[1].trim().replace(/\s+/g,' '));
  if (istilah.some(x=>!x) || istilah.length>8) return {galat:true};
  let s=m[2].trim(), tipe, jejak=null;
  const tes=[];
  while (s) {
    const op=s.match(/^(tag|folder|ruang|proyek|blok|properti|sejak|sampai)\s+"([^"]+)"(?:\s+|$)/i);
    if (!op) return {galat:true};
    s=s.slice(op[0].length);
    const k=op[1].toLowerCase(), v=norm(op[2]);
    if (!v) return {galat:true};
    if (k==='blok') {
      if (tipe) return {galat:true};
      tipe=Object.hasOwn(jenis,v)?jenis[v]:v;
    } else if (k==='tag') tes.push(n=>tagCatatan(n).some(x=>cocokTag(x,v)));
    else if (k==='proyek') tes.push(n=>proyekCatatan(n).some(x=>cocokProyek(x,v)));
    else if (k==='properti') {
      const i=v.indexOf('=');
      if (i<1) return {galat:true};
      tes.push(n=>n.props?.some(p=>norm(p.k)===v.slice(0,i).trim() && norm(p.v)===v.slice(i+1).trim()));
    } else if (k==='sejak'||k==='sampai') {
      const d=new Date(v+'T00:00:00Z');
      if (!Number.isFinite(+d)||d.toISOString().slice(0,10)!==v) return {galat:true};
      const batas=new Date(v+'T00:00:00');
      if (k==='sampai') batas.setDate(batas.getDate()+1);
      tes.push(n=>k==='sejak'?n.updatedAt>=+batas:n.updatedAt<+batas);
    } else {
      const ruang=daftarRuang();
      const cocok=ruang.filter(r=>norm(jalurRuang(r.id,ruang))===v.replace(/\s*\/\s*/g,' / '));
      if (cocok.length!==1) return {galat:true};
      const keturunan=turunanRuang(cocok[0].id,ruang);
      jejak=jejakRuang(ruang);
      tes.push(n=>keturunan.has(n.folderId));
    }
  }
  return {istilah,tipe,jejak,terima:n=>tes.every(fn=>fn(n))};
}

// 19E: keanggotaan eksplisit, bukan kemiripan kata di isi catatan.
export function organisasiCatatan(pesan,daftar,konteks) {
  const teks=String(pesan).trim().replace(/^maou[, ]+/i,'').replace(/[?!. ]+$/,'').replace(/[“”]/g,'"');
  const halaman=teks.match(/ halaman ([1-9]\d{0,4})$/i);
  const inti=halaman?teks.slice(0,-halaman[0].length):teks;
  const awal=inti.replace(/^(?:(?:cari|tampilkan|temukan|ada) )?(?:semua )?catatan(?: apa saja| mana saja)? (?:yang )?/i,'');
  const kosong=awal.match(/^(?:belum punya|tanpa|belum masuk) (tag|folder|ruang)$/i);
  if (kosong) return {halaman:halaman?.[1],tes:/^tag$/i.test(kosong[1])?n=>!tagCatatan(n).length:n=>!n.folderId};
  const m=awal.match(/^(?:punya |dengan |berhubungan dengan |di |dalam )?(tag|folder|ruang|proyek) (?:"([^"]+)"|([\p{L}\p{M}\p{N} #_/-]+?))(?:(?: ada catatan)? tentang (.+?)(?: nggak| gak)?)?$/iu);
  if (!m || (awal===inti && !/^di (folder|ruang) /i.test(inti))) return null;
  const jenis=norm(m[1]), nilai=norm(m[2]||m[3]), ini=!m[2] && nilai==='ini';
  const aktif=ini && konteks?.id && daftar().find(n=>n.id===konteks?.id);
  const hasil={halaman:halaman?.[1],topik:m[4],jejak:null};
  if (!nilai) return {galat:true};
  if (jenis==='tag') {
    hasil.tes=n=>tagCatatan(n).some(x=>cocokTag(x,nilai));
  } else if (jenis==='proyek') {
    const pilihan=ini?(aktif?proyekCatatan(aktif):[]):[nilai];
    if (pilihan.length!==1) return {galat:true};
    hasil.kunci=pilihan[0];
    hasil.tes=n=>proyekCatatan(n).some(x=>cocokProyek(x,pilihan[0]));
  } else {
    const ruang=daftarRuang();
    const cocok=ini?ruang.filter(r=>r.id===(konteks?.id?aktif?.folderId:ruangAktif())):
      ruang.filter(r=>norm(jalurRuang(r.id,ruang))===nilai.replace(/\s*\/\s*/g,' / '));
    if (cocok.length!==1) return {galat:true};
    const keturunan=turunanRuang(cocok[0].id,ruang);
    hasil.kunci=cocok[0].id;
    hasil.jejak=jejakRuang(ruang);
    hasil.tes=n=>keturunan.has(n.folderId);
  }
  return hasil;
}
