// 19K.7 — Relasi entitas/akun yang dinyatakan eksplisit.
// 19K.15 — Rantai deklarasi dan penelusuran BFS terbatas HANYA di atas
// deklarasi eksplisit itu sendiri: tidak ada inferensi identitas dari nama
// yang sama, prose, tag, folder, proyek, atau semantik, dan tidak ada jaringan.
import { identitasDariKunci, identitasProfil, kunciProfilDariKueri } from './identitas-url.js?v=20261216024527';

const PLATFORM=new Set(['pixiv','x','twitter','youtube','instagram','github','spotify','danbooru','artstation','pinterest']);
const normal=s=>String(s??'').normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();

function polos(s) {
  return String(s??'')
    // Hanya anchor dengan href eksplisit yang menjadi sumber identitas. Anchor
    // tanpa href (atau href tak terkuotasi) ditandai agar tidak menjadi nama.
    .replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi,anchor=>{
      const m=anchor.match(/^<a\b[^>]*\bhref\s*=\s*(["'])(.*?)\1[^>]*>/i);
      return m?` ${m[2]} `:' \u0000 ';
    })
    .replace(/<\/?a\b[^>]*>/gi,' \u0000 ')
    .replace(/<br\s*\/?>/gi,'\n')
    .replace(/<[^>]*>/g,' ')
    .replace(/&amp;/gi,'&').replace(/&nbsp;|&#0?160;/gi,' ')
    .replace(/&lt;/gi,'<').replace(/&gt;/gi,'>')
    .replace(/&quot;/gi,'"').replace(/&#0?39;/gi,"'")
    .replace(/&harr;/gi,'↔').replace(/&rarr;/gi,'->')
    .replace(/&#0*8594;|&#x0*2192;/gi,'->')
    .replace(/&#0*8596;|&#x0*2194;/gi,'↔');
}

function labelDariIdentitas(p) {
  if (!p) return '';
  const jenis=p.kunci.slice(0,p.kunci.indexOf(':'));
  if (jenis==='x-profil') return `X ${p.nilai}`;
  if (jenis==='yt-handle') return `YouTube @${p.nilai}`;
  if (jenis==='yt-channel') return `YouTube channel ${p.nilai}`;
  if (jenis==='spotify-artist') return `Spotify artist ${p.nilai}`;
  return `${p.platform} ${p.nilai}`;
}

function referensiProfil(p,teks) {
  return {kunci:p.kunci,nama:labelDariIdentitas(p),profil:true,platform:p.platform,
    tipe:p.tipe,nilai:p.nilai,teks};
}

function referensiNama(nilai,teks) {
  return {kunci:'nama:'+normal(nilai),nama:nilai,profil:false,platform:null,
    tipe:'Nama',nilai,teks};
}

function buangKutip(s) {
  let v=String(s??'').trim().replace(/\s+/g,' '),dikutip=false;
  if (v.length>=2) {
    const a=v[0],b=v[v.length-1];
    if ((a==='"'&&b==='"')||(a==='“'&&b==='”')||(a==='「'&&b==='」')||(a==="'"&&b==="'")) {
      v=v.slice(1,-1).trim(); dikutip=true;
    }
  }
  return {nilai:v,dikutip};
}

// Referensi hanya berupa URL profil yang sudah divalidasi, prefiks platform
// eksplisit, atau nama. Nama ber spasi lebih dari satu kata boleh, tetapi tidak
// boleh berisi operator/URL/HTML agar prosa tidak ditebak sebagai relasi.
export function bacaReferensiEntitas(s,{profilOnly=false,namaOnly=false}={}) {
  const asli=String(s??'').trim().replace(/\s+/g,' ');
  if (!asli||asli.length>160) return {galat:true};
  let {nilai:utuh,dikutip}=buangKutip(asli);
  if (!utuh||utuh.length>160) return {galat:true};
  if (/^https?:\/\//i.test(utuh)) {
    if (namaOnly||/\s/.test(utuh)) return {galat:'tautan'};
    const p=identitasProfil(utuh);
    return p?referensiProfil(p,asli):{galat:'tautan'};
  }
  let body=utuh,paksaProfil=profilOnly,paksaNama=namaOnly;
  const prefiks=namaOnly?null:body.match(/^(profil|nama|artist|alias)(?:\s*[:：]\s*|\s+)(.+)$/iu);
  if (prefiks&&(!profilOnly||prefiks[1].toLowerCase()==='profil')) {
    const jenis=prefiks[1].toLowerCase(),bagian=buangKutip(prefiks[2]);
    body=bagian.nilai; dikutip=dikutip||bagian.dikutip;
    paksaProfil=profilOnly||jenis==='profil'; paksaNama=!profilOnly&&['nama','artist','alias'].includes(jenis);
  }
  if (!body||body.length>160) return {galat:true};
  if (paksaProfil) {
    const kunci=kunciProfilDariKueri(body);
    if (!kunci||kunci.galat) return {galat:'platform'};
    const p=identitasDariKunci(kunci);
    return p?referensiProfil(p,asli):{galat:'platform'};
  }
  if (!paksaNama) {
    const pertama=body.match(/^([^\s:：]+)/)?.[1]?.toLowerCase();
    if (pertama&&PLATFORM.has(pertama)) {
      const kunci=kunciProfilDariKueri(body);
      if (!kunci||kunci.galat) return {galat:'platform'};
      const p=identitasDariKunci(kunci);
      return p?referensiProfil(p,asli):{galat:'platform'};
    }
  }
  if (/https?:\/\//i.test(body)||body.includes('↔')||body.includes('->')||/[\r\n\[\]{}<>\\]/.test(body)) return {galat:true};
  if (!dikutip&&/[?:!@#$%^&*+=|/]/.test(body)) return {galat:true};
  if (!dikutip&&body.endsWith('.')) return {galat:true};
  if (!/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} ._'-]*$/u.test(body)) return {galat:true};
  return referensiNama(body,asli);
}

function deklarasiReferensi(ref) {
  if (ref.profil) return labelDariIdentitas(identitasDariKunci(ref.kunci));
  // Simpan prefiks/kutip asli: `Nama X yuki` adalah nama, bukan profil X.
  return String(ref.teks||ref.nama||ref.kunci||'').trim();
}

export function labelReferensi(ref) {
  if (!ref) return '';
  return ref.profil?labelDariIdentitas(identitasDariKunci(ref.kunci)):ref.nama||ref.kunci;
}
export function labelEntitas(entitas) {
  if (!entitas) return '';
  return entitas.profil?labelDariIdentitas(identitasDariKunci(entitas.kunci)):entitas.nama||entitas.nilai||entitas.kunci||'';
}

// Satu operator saja. Rantai A ↔ B -> C ditolak di API ini (dipakai jalur
// tulis yang sempit); pembaca indeks memakai bacaRantaiRelasi sejak 19K.15.
export function bacaDeklarasiRelasi(s) {
  const teks=polos(s).trim().replace(/[ \t]+/g,' ');
  if (!teks||teks.length>400) return {galat:true};
  const berlabel=teks.match(/^\s*(?:(?:[-*+•]|\[[ xX]\])\s+)?relasi\s*[:：]\s*([\s\S]+)$/iu);
  const body=(berlabel?berlabel[1]:teks).trim();
  if (!body||body.length>320||/[\r\n]/.test(body)) return {galat:true};
  const operator=[...body.matchAll(/↔|->|→/g)];
  if (operator.length!==1) return {galat:operator.length?'banyak':'format'};
  const op=operator[0],operatorKanonik=op[0]==='→'?'->':op[0];
  const dari=bacaReferensiEntitas(body.slice(0,op.index)),ke=bacaReferensiEntitas(body.slice(op.index+op[0].length));
  if (dari.galat||ke.galat) return {galat:dari.galat||ke.galat};
  if (dari.kunci===ke.kunci) return {galat:'sendiri'};
  const arah=op[0]==='↔'?'dua-arah':'satu-arah';
  return {dari,ke,arah,operator:operatorKanonik,teksAsli:body,
    deklarasi:`Relasi: ${deklarasiReferensi(dari)} ${operatorKanonik} ${deklarasiReferensi(ke)}`};
}

/* 19K.15 — Rantai deklarasi untuk pembacaan indeks: `Relasi: A ↔ B -> C`
   menjadi dua deklarasi berurutan dengan operatornya masing-masing.
   Seluruh rantai ditolak bila satu ruas saja tidak valid, sama seperti
   deklarasi tunggal; batas 8 entitas menjaga satu baris/sel tetap kecil.
   Jalur tulis tetap memakai bacaDeklarasiRelasi (satu deklarasi per perintah). */
export const MAKS_ENTITAS_RANTAI = 8;

export function bacaRantaiRelasi(s) {
  const teks=polos(s).trim().replace(/[ \t]+/g,' ');
  if (!teks||teks.length>400) return {galat:true};
  const berlabel=teks.match(/^\s*(?:(?:[-*+•]|\[[ xX]\])\s+)?relasi\s*[:：]\s*([\s\S]+)$/iu);
  const body=(berlabel?berlabel[1]:teks).trim();
  if (!body||body.length>320||/[\r\n]/.test(body)) return {galat:true};
  const operator=[...body.matchAll(/↔|->|→/g)];
  if (!operator.length) return {galat:'format'};
  if (operator.length>=MAKS_ENTITAS_RANTAI) return {galat:'banyak'};
  const ruas=[],refs=[];
  let terakhir=0;
  for (const op of operator) { ruas.push(body.slice(terakhir,op.index)); terakhir=op.index+op[0].length; }
  ruas.push(body.slice(terakhir));
  for (const x of ruas) {
    const ref=bacaReferensiEntitas(x);
    if (ref.galat) return {galat:ref.galat};
    refs.push(ref);
  }
  const hasil=[];
  for (let i=0;i<operator.length;i++) {
    const dari=refs[i],ke=refs[i+1];
    if (dari.kunci===ke.kunci) return {galat:'sendiri'};
    const op=operator[i][0],operatorKanonik=op==='→'?'->':op;
    hasil.push({dari,ke,arah:op==='↔'?'dua-arah':'satu-arah',operator:operatorKanonik,teksAsli:body,
      deklarasi:`Relasi: ${deklarasiReferensi(dari)} ${operatorKanonik} ${deklarasiReferensi(ke)}`});
  }
  return hasil;
}

export function* bacaRelasiTeks(teks) {
  if (typeof teks!=='string') return;
  for (const [baris,isi] of polos(teks).split(/\r?\n/).entries()) {
    const m=isi.match(/^\s*(?:(?:[-*+•]|\[[ xX]\])\s+)?relasi\s*[:：]\s*(.+?)\s*$/iu);
    if (!m) continue;
    const d=bacaRantaiRelasi(m[1]);
    if (Array.isArray(d)) for (const x of d) yield {...x,baris,deklarasiAsli:isi.trim()};
  }
}

// Tabel mendukung dua bentuk eksplisit: sel label `Relasi` + sel nilai, atau
// satu sel yang memuat deklarasi utuh. Sumber selalu menunjuk sel isinya.
export function* bacaRelasiTabel(rows) {
  if (!Array.isArray(rows)) return;
  const nilaiBerlabel=new Set();
  for (const [r,row] of rows.entries()) {
    if (!Array.isArray(row)) continue;
    for (let c=0;c<row.length-1;c++) {
      const label=polos(row[c]).trim().replace(/\s+/g,' ');
      if (!/^relasi\s*[:：]?$/iu.test(label)) continue;
      const pos=`R${r+1}C${c+2}`,nilai=polos(row[c+1]).trim();
      if (!nilai) continue;
      const d=bacaRantaiRelasi(nilai);
      if (!Array.isArray(d)) continue;
      nilaiBerlabel.add(pos);
      for (const x of d) yield {...x,pos,tabel:true,bentuk:'label-nilai',label};
    }
  }
  for (const [r,row] of rows.entries()) {
    if (!Array.isArray(row)) continue;
    for (const [c,value] of row.entries()) {
      const pos=`R${r+1}C${c+1}`,teks=polos(value).trim();
      if (nilaiBerlabel.has(pos)||!/^relasi\s*[:：]/iu.test(teks)) continue;
      const d=bacaRantaiRelasi(teks);
      if (Array.isArray(d)) for (const x of d) yield {...x,pos,tabel:true,bentuk:'sel-utuh'};
    }
  }
}

export function kunciRelasi(d) {
  const a=d?.dari?.kunci,b=d?.ke?.kunci;
  if (!a||!b) return '';
  return JSON.stringify(d.arah==='dua-arah'?[a,b].sort():[a,b,'satu-arah']);
}
export function kunciPasangan(d) {
  const a=d?.dari?.kunci,b=d?.ke?.kunci;
  return a&&b?JSON.stringify([a,b].sort()):'';
}

// Kueri baca langsung. Judul catatan opsional harus dikutip; URL kueri ditolak
// agar tidak terjadi kanonikalisasi yang berisiko. `Relasi catatan ...` tetap
// diserahkan ke pencarian wikilink lama.
export function bacaKueriRelasi(pesan) {
  let s=String(pesan??'').trim().replace(/^(?:maou[, ]+)?(?:tolong |bantu |coba )?(?:dong )?/i,'');
  // Bentuk wikilink lama tetap milik pencarian pengetahuan, bukan nama entitas.
  if (/^(?:relasi|hubungan)\s+(?:catatan\s+)?(?:ini|["“])/iu.test(s)) return null;
  /* 19K.15 — Jalur entitas ke entitas di atas deklarasi eksplisit. Rujukan
     dikutip paling aman; tanpa kutip, pemisah `ke` (atau `dan` untuk bentuk
     `antara`) hanya dibaca sekali. Jalur antar catatan tetap milik bentuk
     lama di pencarian pengetahuan. */
  const jalurM=s.match(/^(?:jalur|telusuri)\s+relasi\s+(antara\s+)?([\s\S]+)$/iu);
  if (jalurM) {
    let jb=jalurM[2].trim().replace(/\s+halaman\s+[1-9]\d{0,4}\s*[?!.]*$/iu,'').trim();
    let jcatatan=null;
    const jt=jb.match(/\s+(?:di|pada)\s+(?:catatan\s+)?[“"]([^”"\n]+)[”"]\s*[?!.]*$/iu);
    if (jt) {
      jcatatan=jt[1].trim(); jb=jb.slice(0,jt.index).trim();
      if (!jcatatan) return {galat:'jalur',halaman:1,catatan:null};
    }
    let dariT=null,keT=null;
    const qp=jb.match(/^[“"]([^”"\n]+)[”"]\s+(?:ke|dan)\s+[“"]([^”"\n]+)[”"]\s*[?!.]*$/iu);
    if (qp) { dariT=qp[1]; keT=qp[2]; }
    else {
      const sep=jb.match(jalurM[1]?/\s+dan\s+/iu:/\s+ke\s+/iu);
      if (sep) { dariT=jb.slice(0,sep.index); keT=jb.slice(sep.index+sep[0].length); }
    }
    if (dariT===null||keT===null) return {galat:'jalur',halaman:1,catatan:jcatatan};
    const rDari=bacaReferensiEntitas(dariT.replace(/[?!.]+$/u,'').trim());
    const rKe=bacaReferensiEntitas(keT.replace(/[?!.]+$/u,'').trim());
    if (rDari.galat||rKe.galat) {
      const g=rDari.galat==='platform'||rKe.galat==='platform'?'platform'
        :(rDari.galat==='tautan'||rKe.galat==='tautan')?'tautan':'jalur';
      return {galat:g,halaman:1,catatan:jcatatan};
    }
    if (rDari.profil&&rDari.kunci===rKe.kunci) return {galat:'jalur',halaman:1,catatan:jcatatan};
    return {jalur:{dari:rDari,ke:rKe},halaman:1,catatan:jcatatan,jenis:'jalur-entitas'};
  }
  /* 19K.16 — Kueri konflik pernyataan: pasangan yang deklarasinya berbeda
     bentuk antar sumber. Sisa kalimat selain halaman/cakupan catatan membuat
     bentuk ini tidak jadi dipilih. */
  const konflikM=s.match(/^(?:(?:cari|temukan|tampilkan|baca)\s+konflik\s+relasi|relasi\s+yang\s+bertentangan|pernyataan\s+relasi(?:\s+yang\s+berbeda)?)(?:\s+([\s\S]+))?$/iu);
  if (konflikM) {
    let kb=String(konflikM[1]||'').trim();
    let khalaman=1;
    const khp=kb.match(/\s+halaman\s+([1-9]\d{0,4})\s*[?!.]*$/iu);
    if (khp) { khalaman=Number(khp[1]); kb=kb.slice(0,khp.index).trim(); }
    let kcatatan=null;
    const kt=kb.match(/^(?:di|pada)\s+catatan\s+[“"]([^”"\n]+)[”"]\s*[?!.]*$/iu);
    if (kt) { kcatatan=kt[1].trim(); kb=''; }
    kb=kb.replace(/[?!.\\s]+$/u,'').trim();
    if (!kb) {
      if (kcatatan==='') return {galat:'kosong',halaman:khalaman,catatan:null};
      return {konflik:true,halaman:khalaman,catatan:kcatatan};
    }
  }
  let body=null,jenis=null,m;
  m=s.match(/^(?:cari|temukan|tampilkan|baca)\s+relasi\s+(profil|entitas|identitas|nama|artist|alias)\s+([\s\S]+)$/iu);
  if (m) {
    jenis=m[1].toLowerCase(); body=m[2];
  } else {
    m=s.match(/^(?:cari|temukan|tampilkan|baca)\s+relasi(?:\s+([\s\S]+))?$/iu);
    if (m) {
      body=m[1]||'';
    } else {
      m=s.match(/^relasi(?:\s+([\s\S]+))?$/iu);
      if (m&&!/^catatan\b/i.test(m[1]||'')) {
        body=m[1]||'';
      } else {
        m=s.match(/^(?:hubungan|relasi)\s+(profil|entitas|identitas|nama|artist|alias)\s+([\s\S]+)$/iu);
        if (!m) return null;
        jenis=m[1].toLowerCase(); body=m[2];
      }
    }
  }
  let halaman=1;
  body=String(body??'').trim();
  const hp=body.match(/\s+halaman\s+([1-9]\d{0,4})\s*[?!.]*$/iu);
  if (hp) { halaman=Number(hp[1]); body=body.slice(0,hp.index).trim(); }
  /* 19K.15 — Kedalaman penelusuran tetangga: bawaan 1 langkah (perilaku lama),
     maksimal MAKS_LANGKAH_RELASI. Sufiks dibaca sebelum rujukan agar nama
     yang diawali kata kerja tidak termakan. */
  let langkah=1;
  const ls=body.match(/(?:\s+sampai\s+|\s+)([1-9]\d*)\s+langkah\s*[?!.]*$/iu);
  if (ls) {
    langkah=Number(ls[1]);
    body=body.slice(0,ls.index).trim();
    if (langkah>MAKS_LANGKAH_RELASI) return {galat:'langkah',halaman,catatan:null,langkah};
  }
  const noteOnly=body.match(/^(?:di|pada)\s+catatan\s+[“"]([^”"\n]+)[”"][.!?]*$/iu);
  if (noteOnly) {
    const catatan=noteOnly[1].trim();
    if (!catatan) return {galat:'kosong',halaman,catatan:null,jenis:'catatan'};
    return {kunci:null,ref:null,halaman,catatan,jenis:'catatan'};
  }
  let catatan=null;
  const tujuan=body.match(/\s+(?:di|pada)\s+(?:catatan\s+)?[“"]([^”"\n]+)[”"]\s*[?!.]*$/iu);
  if (tujuan) {
    catatan=tujuan[1].trim();
    if (!catatan) return {galat:'kosong',halaman,catatan:null};
    body=body.slice(0,tujuan.index).trim();
  }
  body=body.replace(/[?!.\s]+$/u,'').trim();
  if (!body) return {galat:'kosong',halaman,catatan,langkah};
  if (body.length>160||/https?:\/\//i.test(body)) return {galat:'tautan',halaman,catatan};
  const ref=bacaReferensiEntitas(body,{profilOnly:jenis==='profil',namaOnly:['nama','artist','alias'].includes(jenis)});
  if (ref.galat) return {galat:ref.galat==='platform'?'platform':ref.galat==='tautan'?'tautan':'referensi',halaman,catatan};
  return {kunci:ref.kunci,ref,halaman,catatan,langkah,jenis:jenis||'entitas'};
}

// Perintah tulis sengaja sempit: judul tujuan harus unik dan dikutip. Bentuk
// prefix `Di catatan "...", ...` dan suffix `... di catatan "..."` didukung.
export function bacaPermintaanTulisRelasi(pesan) {
  let s=String(pesan??'').trim().replace(/^(?:maou[, ]+)?(?:tolong |bantu |coba )?(?:dong )?/i,'');
  let aksi=s,catatan=null,m;
  m=s.match(/^(.*?)\s+(?:di|pada)\s+catatan\s+[“"]([^”"\n]+)[”"][.!?]*$/iu);
  if (m) { aksi=m[1].trim(); catatan=m[2].trim(); }
  else {
    m=s.match(/^(?:di|pada)\s+catatan\s+[“"]([^”"\n]+)[”"]\s*[:,]?\s*([\s\S]+)$/iu);
    if (m) { catatan=m[1].trim(); aksi=m[2].trim(); }
  }
  const hubunganCatatan=/^(?:hubungkan|tautkan)\s+catatan\b/iu.test(aksi);
  if (hubunganCatatan) return null;
  const miripTulis=/^(?:(?:tambahkan|catat|sisipkan|ubah|ganti|hapus)\s+relasi\b|(?:hubungkan|tautkan)\b)/iu.test(aksi);
  if (!catatan) return miripTulis?{galat:'tulis'}:null;
  let req=null;
  m=aksi.match(/^(?:tambahkan|catat|sisipkan)\s+relasi\s*:?\s*(.+)$/iu);
  if (m) {
    const d=bacaDeklarasiRelasi(m[1]);
    req=d.galat?{galat:'tulis'}:{aksi:'tambah',deklarasi:d,catatan};
  } else if ((m=aksi.match(/^(?:ubah|ganti)\s+relasi\s*:?\s*(.+?)\s+menjadi\s+(.+)$/iu))) {
    const lama=bacaDeklarasiRelasi(m[1]),baru=bacaDeklarasiRelasi(m[2]);
    req=lama.galat||baru.galat?{galat:'tulis'}:{aksi:'ubah',lama,baru,catatan};
  } else if ((m=aksi.match(/^(?:hubungkan|tautkan)\s+(.+?)\s+dengan\s+(.+)$/iu))) {
    const d=bacaDeklarasiRelasi(`${m[1]} ↔ ${m[2]}`);
    req=d.galat?{galat:'tulis'}:{aksi:'tambah',deklarasi:d,catatan};
  } else if ((m=aksi.match(/^hapus\s+relasi\s*:?\s*(.+)$/iu))) {
    const d=bacaDeklarasiRelasi(m[1]);
    req=d.galat?{galat:'tulis'}:{aksi:'hapus',lama:d,catatan};
  }
  if (!req) return miripTulis?{galat:'tulis'}:null;
  return req;
}

// Graf derivatif per permintaan. Nama adalah occurrence per catatan sehingga
// homonim tidak pernah disatukan; profil memakai kunci platform/ID yang sama.
export function bangunGrafRelasi(daftar,indeksData) {
  const graph={nodes:new Map(),edges:[],olehKunci:new Map()},lihatEdge=new Set();
  const idNote=n=>n.id??`index:${daftar.indexOf(n)}`;
  function tambahNode(ref,n,sumber) {
    const kunci=ref?.kunci||ref?.identitas;
    if (!kunci) return null;
    const profil=!!ref.profil||!!identitasDariKunci(kunci)?.profil;
    const nodeKey=JSON.stringify(profil?['profil',kunci]:['nama',kunci,idNote(n)]);
    let node=graph.nodes.get(nodeKey);
    if (!node) {
      const p=identitasDariKunci(kunci);
      node={nodeKey,kunci,profil,platform:ref.platform||p?.platform||null,tipe:ref.tipe||p?.tipe||null,
        nilai:ref.nilai??p?.nilai??null,nama:ref.nama||labelDariIdentitas(p)||ref.nilai||kunci,
        note:profil?null:n,catatanIds:new Set(),sumber:[],homonim:false};
      graph.nodes.set(nodeKey,node);
      if (!graph.olehKunci.has(kunci)) graph.olehKunci.set(kunci,[]);
      graph.olehKunci.get(kunci).push(node);
    }
    node.catatanIds.add(idNote(n));
    const jejak=JSON.stringify([idNote(n),sumber?.i??null,sumber?.pos??null,sumber?.sub??null,sumber?.baris??null,kunci]);
    if (!node.sumber.some(x=>x.jejak===jejak)) node.sumber.push({note:n,ref:sumber||{},jejak});
    return node;
  }
  for (const n of daftar) {
    const x=indeksData.get(n);
    if (!x) continue;
    for (const [kunci,refs] of x.entitasLokasi||[]) for (const ref of refs||[]) {
      const p=identitasDariKunci(kunci);
      tambahNode({kunci,profil:!!ref.profil||!!p?.profil,nama:ref.nama||labelDariIdentitas(p)||ref.nilai,
        platform:ref.platform||p?.platform,tipe:ref.tipe||p?.tipe,nilai:ref.nilai??p?.nilai},n,ref);
    }
    for (const d of x.relasi||[]) {
      const sumber=d.sumber||{},dari=tambahNode(d.dari,n,sumber),ke=tambahNode(d.ke,n,sumber);
      if (!dari||!ke||dari===ke) continue;
      const jejak=JSON.stringify([idNote(n),sumber.i??null,sumber.pos??null,sumber.sub??null,sumber.baris??null,kunciRelasi(d)]);
      if (lihatEdge.has(jejak)) continue;
      lihatEdge.add(jejak);
      graph.edges.push({dari,ke,arah:d.arah,operator:d.operator,deklarasi:d.deklarasi,
        teksAsli:d.teksAsli,relasi:d,sumber:{note:n,ref:sumber}});
    }
  }
  for (const node of graph.nodes.values()) if (!node.profil) node.homonim=(graph.olehKunci.get(node.kunci)||[]).length>1;
  return graph;
}

export function resolusiRelasi(graph,kunci,scope=null) {
  const nodes=graph.olehKunci.get(kunci)||[];
  if (!nodes.length) return {status:'tidak-ditemukan',nodes};
  if (scope) {
    const idScope=scope.id??null;
    const profil=nodes.find(n=>n.profil&&n.catatanIds.has(idScope));
    if (profil) return {status:'ok',node:profil,nodes};
    const lokal=nodes.find(n=>!n.profil&&n.note===scope);
    return lokal?{status:'ok',node:lokal,nodes}:{status:'tidak-ditemukan',nodes};
  }
  return nodes.length===1?{status:'ok',node:nodes[0],nodes}:{status:'ambig',nodes};
}

// Hanya tetangga satu hop. Nama homonim tetangga juga meminta klarifikasi,
// bukan diam-diam dihilangkan atau disatukan.
export function relasiTetangga(graph,node,scope=null) {
  const hasil=[],ambigu=[];
  for (const edge of graph.edges) {
    if (scope&&edge.sumber.note!==scope) continue;
    let lain=null,direction=null;
    if (edge.dari===node&&edge.ke!==node) { lain=edge.ke; direction=edge.arah==='dua-arah'?'dua-arah':'keluar'; }
    else if (edge.ke===node&&edge.dari!==node) { lain=edge.dari; direction=edge.arah==='dua-arah'?'dua-arah':'masuk'; }
    if (!lain) continue;
    const kandidat=graph.olehKunci.get(lain.kunci)||[];
    if (!lain.profil&&kandidat.length>1&&lain.note!==scope) ambigu.push({entitas:lain,nodes:kandidat,edge});
    // Edge eksplisit tetap terlihat; homonim hanya menambahkan peringatan,
    // bukan menghapus bukti atau menggabungkan occurrence.
    hasil.push({entitas:lain,edge,direction});
  }
  const kolasi=new Intl.Collator('id',{numeric:true});
  hasil.sort((a,b)=>kolasi.compare(labelEntitas(a.entitas),labelEntitas(b.entitas))
    ||kolasi.compare(a.edge.sumber.note.title||'',b.edge.sumber.note.title||''));
  return ambigu.length?{status:'ambig',ambigu,hasil}:{status:'ok',hasil};
}

/* 19K.15 — Penelusuran terbatas di atas graf deklarasi eksplisit. Tepi
   ditelusuri dua arah untuk keterjangkauan, tetapi setiap langkah tetap
   membawa deklarasi dan arah aslinya. Node nama adalah occurrence per
   catatan sehingga BFS tidak pernah melintasi catatan lewat nama yang sama;
   hanya profil (kunci platform/ID eksplisit) yang menyatu lintas catatan. */
export const MAKS_LANGKAH_RELASI = 3;
export const MAKS_KUNJUNGAN_RELASI = 40000;

function petaTetangga(graph,scope) {
  const peta=new Map();
  const tambah=(node,step)=> {
    if (!peta.has(node)) peta.set(node,[]);
    peta.get(node).push(step);
  };
  for (const edge of graph.edges) {
    if (scope&&edge.sumber.note!==scope) continue;
    if (edge.dari===edge.ke) continue;
    tambah(edge.dari,{lain:edge.ke,edge,maju:true,direction:edge.arah==='dua-arah'?'dua-arah':'keluar'});
    tambah(edge.ke,{lain:edge.dari,edge,maju:false,direction:edge.arah==='dua-arah'?'dua-arah':'masuk'});
  }
  return peta;
}

export function relasiPenelusuran(graph,node,scope=null,maksLangkah=1) {
  const hasil=[],ambigu=[];
  if (!node) return {status:'tidak-ditemukan',hasil,ambigu};
  const maks=Math.max(1,Math.min(MAKS_LANGKAH_RELASI,Math.floor(Number(maksLangkah)||1)));
  const peta=petaTetangga(graph,scope);
  const jarak=new Map([[node,0]]);
  const edgeTerlihat=new Set(),ambiguTerlihat=new Set();
  const antre=[node];
  for (const kini of antre) {
    const d=jarak.get(kini);
    if (d>=maks) continue;
    for (const {lain,edge,direction} of peta.get(kini)||[]) {
      if (!jarak.has(lain)) {
        jarak.set(lain,d+1);
        if (jarak.size>MAKS_KUNJUNGAN_RELASI) return {status:'terlalu-besar',hasil,ambigu};
        antre.push(lain);
      }
      if (!edgeTerlihat.has(edge)) {
        edgeTerlihat.add(edge);
        hasil.push({entitas:lain,edge,direction,jarak:jarak.get(lain)});
        const kandidat=graph.olehKunci.get(lain.kunci)||[];
        if (!lain.profil&&kandidat.length>1&&lain.note!==scope&&!ambiguTerlihat.has(lain.nodeKey)) {
          ambiguTerlihat.add(lain.nodeKey);
          ambigu.push({entitas:lain,nodes:kandidat,edge});
        }
      }
    }
  }
  const kolasi=new Intl.Collator('id',{numeric:true});
  hasil.sort((a,b)=>(a.jarak-b.jarak)
    ||kolasi.compare(labelEntitas(a.entitas),labelEntitas(b.entitas))
    ||kolasi.compare(a.edge.sumber.note.title||'',b.edge.sumber.note.title||''));
  return {status:'ok',hasil,ambigu};
}

/* 19K.16 — Pernyataan relasi dikelompokkan per pasangan entitas. Varian
   adalah bentuk deklarasi yang dinormalisasi (kunciRelasi): arah dan urutan
   ujung untuk sisi satu-arah dibedakan, sisi dua-arah tidak. Pasangan dengan
   lebih dari satu varian adalah pernyataan berbeda yang TIDAK dipilihkan
   pemenangnya; varian yang sama dari banyak sumber adalah bukti berulang
   yang tetap menampilkan semua sumbernya. */
/* 19K.19 — Memo per objek graf: pengelompokan adalah fungsi murni dari graf
   yang immutable setelah dibangun, dan semua pemanggil hanya membaca
   (filter/iterasi) tanpa memutasinya, jadi hasil yang sama dipakai ulang
   antar-kueri tanpa menghitung ulang kelompok dan urutannya. */
const memoKelompok=new WeakMap();
export function kelompokPernyataanRelasi(graph) {
  if (graph&&typeof graph==='object') {
    const ada=memoKelompok.get(graph);
    if (ada) return ada;
  }
  const perPasangan=new Map();
  for (const edge of graph.edges||[]) {
    const pasangan=kunciPasangan(edge);
    if (!pasangan) continue;
    let g=perPasangan.get(pasangan);
    if (!g) {
      g={pasangan,dari:edge.dari,ke:edge.ke,varian:new Map()};
      perPasangan.set(pasangan,g);
    }
    const vk=kunciRelasi(edge);
    let v=g.varian.get(vk);
    if (!v) {
      v={kunci:vk,arah:edge.arah,operator:edge.operator,dari:edge.dari,ke:edge.ke,edges:[]};
      g.varian.set(vk,v);
    }
    v.edges.push(edge);
  }
  const kolasi=new Intl.Collator('id',{numeric:true});
  const hasil=[...perPasangan.values()].map(g=>({
    pasangan:g.pasangan,dari:g.dari,ke:g.ke,
    varian:[...g.varian.values()],
    bertentangan:g.varian.size>1,
  }));
  hasil.sort((a,b)=>kolasi.compare(labelEntitas(a.dari),labelEntitas(b.dari))
    ||kolasi.compare(labelEntitas(a.ke),labelEntitas(b.ke))
    ||kolasi.compare(a.pasangan,b.pasangan));
  if (graph&&typeof graph==='object') memoKelompok.set(graph,hasil);
  return hasil;
}

export function telusuriRelasiEntitas(graph,awal,akhir,scope=null) {
  if (!awal||!akhir) return {status:'tidak-ditemukan',langkah:[]};
  if (awal===akhir) return {status:'sama',langkah:[]};
  const peta=petaTetangga(graph,scope);
  const asal=new Map([[awal,null]]);
  const antre=[awal];
  for (const kini of antre) {
    if (asal.has(akhir)) break;
    for (const {lain,edge,maju} of peta.get(kini)||[]) {
      if (asal.has(lain)) continue;
      asal.set(lain,{sebelum:kini,edge,maju});
      if (asal.size>MAKS_KUNJUNGAN_RELASI) return {status:'terlalu-besar',langkah:[]};
      antre.push(lain);
    }
  }
  if (!asal.has(akhir)) return {status:'tidak-ditemukan',langkah:[]};
  const langkah=[];
  for (let n=akhir;n!==awal;) {
    const via=asal.get(n);
    langkah.push({edge:via.edge,dariNode:via.sebelum,keNode:n,maju:via.maju});
    n=via.sebelum;
  }
  langkah.reverse();
  return {status:'ok',langkah};
}
