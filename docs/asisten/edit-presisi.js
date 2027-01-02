import { kategoriNatural, posisiKategori } from './kategori-natural.js?v=20261216024527';
import { pemulihCatatan, GAGAL_TULIS } from './pulih-catatan.js?v=20261216024527';
import { alamat, polaUrl } from './identitas-url.js?v=20261216024527';
import { konteksCari } from './verifikasi-catatan.js?v=20261216024527';
import { bukti } from './bukti.js?v=20261216024527';
import { bedaBlok } from './diff-catatan.js?v=20261216024527';
import { hapusBlok } from './hapus-blok.js?v=20261216024527';
import { gabungkan } from './rencana-gabungan.js?v=20261216024527';
import { barisPerubahanJudul, catatRiwayatCatatan } from './riwayat-catatan.js?v=20261216024527';
import { t } from "../core/i18n.js?v=20261216024527";
import { bacaTambahan, saringBaru } from './tambah-natural.js?v=20261216024527';
import { uraiKonten } from './buat-terstruktur.js?v=20261216024527';
import { state, simpanTahan } from '../core/store.js?v=20261216024527';
import { tingkat } from './pembaca-blok.js?v=20261216024527';
import { makeBlock, plainText } from '../notes/note-model.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';

// Hanya satu pratinjau aktif. Riwayat chat tidak menyimpan salinan seluruh catatan.
let pending;
// Konteks perintah kategori terakhir agar posisi dapat dikoreksi sebelum konfirmasi.
let naturalTerakhir;
const gagal = teks=>({ok:false,teks:t(teks),aksi:[],sumber:'aksi'});
const versi = n=>JSON.stringify([n.title,n.blocks,n.updatedAt]);
// Hanya gaya yang membungkus seluruh teks. Jangan salin tautan, atribut atau ID.
function salinGaya(contoh,isi) {
  const gaya=[];
  let teks=contoh || '';
  while (gaya.length<6) {
    const m=teks.match(/^<(b|i|u|s|strong|em|code)>(.*)<\/\1>$/i);
    if (!m) break;
    gaya.push(m[1]);
    teks=m[2];
  }
  if (/[<>]/.test(teks)) return isi;
  return gaya.reduceRight((hasil,tag)=>`<${tag}>${hasil}</${tag}>`,isi);
}

let pilihan;
export function pilihTujuanEdit(token) {
  const sesi=pilihan;
  const n=sesi?.opsi.get(token);
  if (!sesi || Date.now()>sesi.akhir || !sesi.opsi.has(token)) return gagal('Pratinjau tidak aktif. Buat ulang permintaannya.');
  pilihan=null;
  if (!n) { naturalTerakhir=null; return {sumber:'aksi',aksi:[],teks:t('Baik, aksi dibatalkan. Tidak ada data yang diubah.')}; }
  if (!state.notes.includes(n) || !catatanTerlihat(n) || n.title!==sesi.judul.get(n)) {
    return gagal('Catatan atau aksesnya berubah saat diperiksa. Coba lagi, ya.');
  }
  if (sesi.judulBaru) {
    const galatNama=galatJudulBaru(n,sesi.judulBaru);
    if (galatNama) return gagal(galatNama);
    if (!String(sesi.m?.[3]||'').trim()) return pratinjau(n,null,n.blocks,[`Ganti nama catatan "${n.title}" menjadi "${sesi.judulBaru}"`],1,null,null,null,sesi.judulBaru);
  }
  return susunEdit(n,sesi.m,{...sesi.tambah,dipilih:true},sesi.judulBaru||null);
}

// Normalisasi hanya tata bahasa perintah, bukan isi kutipan atau daftar bebas.
function bahasaEdit(s) {
  const bagian=s.split(/([“”"])/);
  let kutip=false, bebas=false;
  const kata=new Map(Object.entries({masukin:'tambahkan',tambahin:'tambahkan',hapusin:'hapus',
    buang:'hapus',gantiin:'ganti',ubahin:'ubah',jadi:'menjadi',abis:'setelah',terus:'lalu',
    kalo:'kalau',blm:'belum',udah:'sudah',trus:'lalu',abisnya:'setelah'}));
  const normal=bagian.map((x,i)=>{
    if (bebas) return x;
    if (i%2) { kutip=!kutip; return '"'; }
    if (kutip) return x;
    const batas=x.match(/\b(?:tambahkan|tambahin|masukin|sisipkan|catat)(?: di (?:awal|akhir))?\s*:/i);
    const akhir=batas ? batas.index+batas[0].length : x.length;
    bebas=!!batas;
    return x.slice(0,akhir).replace(/https?:\/\/\S+|\b\w+\b/gi,w=>kata.get(w.toLowerCase())??w)
      .replace(/\b(?:dan kemudian|dan lalu|setelah itu)\b/gi,'lalu')
      .replace(/\b(?:tapi |namun )?jangan (?:ubah|sentuh|otak-atik) bagian /gi,'lindungi bagian ')
      +x.slice(akhir);
  }).join('');
  const bersih=normal.replace(/(?:,? (?:ya|dong))?[.!]?$/i,'');
  /* 22.4: frasa titik-dua bebas tetap boleh dibalik ke frame kanonis bila
     berawal verba tambah/edit; sisanya persis seperti semula. */
  if ((bebas || /https?:\/\//i.test(normal)) && !/^(?:tambahkan|sisipkan|catat|buat|edit)\b/i.test(bersih)) return bersih;
  /* 22.4: normalisasi frasa alami ke "di catatan <judul> [bagian <bagian>],
     <operasi>" — judul/bagian boleh berkutip atau polos; semua hasil flip
     tetap melewati pemeriksaan susunEdit yang sama. */
  const frasa=bersih
    .replace(/^(tambahkan|sisipkan|catat) di (awal|akhir|paling atas|paling bawah|atas|bawah) catatan (?:"([^"\n]+)"|([^".,:\n]+?))(?:\s+bagian (?:"([^"\n]+)"|([^".,:\n]+?)))?\s*:\s*(.+)$/is,
      (m,verb,pos,jq,jp,bq,bp,isi)=>`di catatan ${jq||jp.trim()}${(bq||bp)?.trim()?` bagian ${(bq||bp).trim()}`:''}, ${verb} di ${/atas|awal/i.test(pos)?'awal':'akhir'}: ${isi}`)
    .replace(/^(tambahkan|sisipkan|catat) (.+?) di (awal|akhir|paling atas|paling bawah|atas|bawah) catatan (?:"([^"\n]+)"|([^".,:\n]+?))(?:\s+bagian (?:"([^"\n]+)"|([^".,:\n]+?)))?$/is,
      (m,verb,isi,pos,jq,jp,bq,bp)=>`di catatan ${jq||jp.trim()}${(bq||bp)?.trim()?` bagian ${(bq||bp).trim()}`:''}, ${verb} di ${/atas|awal/i.test(pos)?'awal':'akhir'}: ${isi}`)
    .replace(/^(catat|tambahkan|sisipkan|buat) (?:di|pada|ke) catatan (?:"([^"\n]+)"|([^".,:\n]+?))(?:\s+bagian (?:"([^"\n]+)"|([^".,:\n]+?)))?\s*:\s*(.+)$/is,
      (m,verb,jq,jp,bq,bp,isi)=>`di catatan ${jq||jp.trim()}${(bq||bp)?.trim()?` bagian ${(bq||bp).trim()}`:''}, ${verb.toLowerCase()==='buat'?'tambahkan':verb}: ${isi}`)
    .replace(/^edit catatan (?:"([^"\n]+)"|([^".,:\n]+?))(?:\s+bagian (?:"([^"\n]+)"|([^".,:\n]+?)))?\s*:\s*(.+)$/is,
      (m,jq,jp,bq,bp,ops)=>`di catatan ${jq||jp.trim()}${(bq||bp)?.trim()?` bagian ${(bq||bp).trim()}`:''}, ${ops}`)
    .replace(/^(?:di|pada|ke) "([^"\n]+)"\s+(tambahkan|catat|sisipkan)\s+(.+)$/is,
      (m,judul,verb,isi)=>`di catatan "${judul}", ${verb} ${isi}`);
  const balik=frasa.match(/^((?:ubah|ganti|hapus|centang|buka centang|tebalkan|miringkan|tambahkan|catat|sisipkan|pindahkan|salin|duplikatkan|duplikat)\b(?:[^"\n]|"[^"\n]*")*)\s+(?:di|pada|ke|dari) catatan ((?:"[^"\n]+")+|[^".,:\n]+?)(?:\s+bagian ((?:"[^"\n]+")+|[^".,:\n]+?))?$/i);
  return balik ? `di catatan ${balik[2]}${balik[3] ? ` bagian ${balik[3]}` : ''}, ${balik[1]}` : frasa;
}

/* 22.5: ganti nama/judul catatan lewat pratinjau presisi yang sama.
   Bentuk: (ubah|ganti) [nama|judul] catatan <lama> (menjadi|jadi|ke|dengan) <baru>.
   Judul lama/baru boleh berkutip atau polos; resolusi hanya catatan terlihat
   dengan judul unik — terkunci/ganda/tak dikenal dijawab tanpa tebakan. */
/* 22.10: validasi nama baru dipakai bentuk murni maupun gabungan. */
function galatJudulBaru(n,judulBaru) {
  if (!judulBaru || judulBaru.length>120) return 'Nama baru tidak valid. Belum ada perubahan.';
  if (judulBaru.toLowerCase()===n.title.trim().toLowerCase()) return 'Nama baru sama dengan nama sekarang. Belum ada perubahan.';
  if (state.notes.some(x=>x!==n && catatanTerlihat(x) && x.title?.trim().toLowerCase()===judulBaru.toLowerCase())) return 'Judul itu sudah ada. Pilih judul lain atau edit catatan yang ada.';
  return null;
}

/* 22.10: angkat satu segmen ganti-nama dari daftar operasi frame menjadi
   judulBaru; sisa segmen tetap operasi blok. Pemisahan meniru rangkaian
   susunEdit (di luar kutipan, pada lalu/kemudian + verba langkah). */
function pisahRenameSegmen(ops) {
  const pola=/^(?:ganti nama|ubah nama|ganti judul|ubah judul)(?: catatan)?\s+(?:menjadi|jadi|ke)\s+(?:"([^"\n]+)"|(.+?))[.]?$/i;
  const segmen=String(ops).split('"').map((x,i)=>i%2?x:x.replace(/,?\s+(?:lalu|kemudian|dan kemudian)\s+(?=(?:tambahkan|catat|sisipkan|hapus|ubah|ganti|centang|buka centang|tebalkan|miringkan|garisbawahi|coret|sorot|warnai|pindahkan|salin|duplikatkan|duplikat|jika|kalau)\b)/gi,'\n')).join('"').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const idx=segmen.findIndex(x=>pola.test(x));
  if (idx<0) return null;
  const m=segmen[idx].match(pola);
  const baruMentah=(m[1]??m[2]).trim();
  const baru=m[1]?baruMentah:baruMentah.replace(/[.]$/,'');
  return {baru,sisa:segmen.filter((_,j)=>j!==idx).join('\n')};
}

function rencanaGantiNama(s) {
  /* 22.10: bentuk gabungan — ganti nama lalu langkah blok dalam satu
     pratinjau. Dicoba sebelum bentuk murni agar ekor "lalu ..." tidak
     tertelan sebagai judul baru polos. */
  const gabung=s.match(/^(?:ubah|ganti)\s+(?:(?:nama|judul)\s+)?catatan\s+(?:"([^"\n]+)"|([^".,:\n]+?))\s+(?:menjadi|jadi|ke|dengan)\s+(?:"([^"\n]+)"|(.+?))\s+(?:lalu|kemudian|dan kemudian)\s+(?=(?:tambahkan|catat|sisipkan|hapus|ubah|ganti|centang|buka|tebalkan|miringkan|garisbawahi|coret|sorot|warnai|pindahkan|salin|duplikatkan|duplikat|jika|kalau)\b)(.+)$/is);
  if (gabung) {
    const judulLama=(gabung[1]||gabung[2]).trim();
    const judulBaru=(gabung[3]||gabung[4]).trim().replace(/[.!]$/,'').trim();
    const daftar=state.notes.filter(n=>catatanTerlihat(n) && n.title?.trim().toLowerCase()===judulLama.toLowerCase());
    if (daftar.length!==1) return gagal('Aku perlu satu catatan yang bisa dibaca dengan judul unik. Belum ada perubahan.');
    const galatNama=galatJudulBaru(daftar[0],judulBaru);
    if (galatNama) return gagal(galatNama);
    pending=null; pilihan=null; naturalTerakhir=null;
    return susunEdit(daftar[0],[null,daftar[0].title,null,gabung[5].trim()],null,judulBaru);
  }
  const m=s.match(/^(?:ubah|ganti)\s+(?:(?:nama|judul)\s+)?catatan\s+(?:"([^"\n]+)"|([^".,:\n]+?))\s+(?:menjadi|jadi|ke|dengan)\s+(?:"([^"\n]+)"|(.+?))[.!]?$/i);
  if (!m) return null;
  const judulLama=(m[1]||m[2]).trim();
  const judulBaru=(m[3]||m[4]).trim().replace(/[.!]$/,'').trim();
  /* Ekor "lalu <langkah>" pada judul polos bukan judul — bila bentuk
     gabungan di atas tidak cocok, pesan ini bukan perintah ganti nama. */
  if (!m[3] && /\s+(?:lalu|kemudian)\s+(?:tambahkan|catat|sisipkan|hapus|ubah|ganti|centang|buka|tebalkan|miringkan|pindahkan|salin)\b/i.test(judulBaru)) return null;
  if (!judulBaru || judulBaru.length>120) return gagal('Nama baru tidak valid. Belum ada perubahan.');
  const daftar=state.notes.filter(n=>catatanTerlihat(n) && n.title?.trim().toLowerCase()===judulLama.toLowerCase());
  if (daftar.length!==1) return gagal('Aku perlu satu catatan yang bisa dibaca dengan judul unik. Belum ada perubahan.');
  const n=daftar[0];
  const galatNama=galatJudulBaru(n,judulBaru);
  if (galatNama) return gagal(galatNama);
  pending=null; pilihan=null; naturalTerakhir=null;
  return pratinjau(n,null,n.blocks,[`Ganti nama catatan "${n.title}" menjadi "${judulBaru}"`],1,null,null,null,judulBaru);
}

export function rencanaEdit(pesan,riwayat,konteks) {
  const asli=String(pesan).trim().replace(/^(?:maou[, ]+)?(?:tolong |bantu |coba )?(?:dong )?/i,'');
  // Koreksi posisi ketika pratinjau kategori masih menunggu konfirmasi.
  const koreksi=asli.match(/^(?:bukan|salah|keliru|maaf|eh|oh|lho)[,!. ]+(?:seharusnya |harusnya |yang benar )?(?:taruh|simpan|catat|pindah|geser|letakkan|masukkan|masukin|taruhkan)?\s*(?:itu |tautan |link |nya |yang )?(?:di|ke)\s+(?:paling\s+)?(atas|bawah|awal|akhir|depan|belakang)(?:\s+(?:sekali|banget))?[.!]*$/i);
  if (koreksi && pending && naturalTerakhir?.token===pending.token && Date.now()<naturalTerakhir.akhir) {
    const {n,m,tambah}=naturalTerakhir;
    if (!state.notes.includes(n) || !catatanTerlihat(n)) return gagal('Pratinjau tidak aktif. Buat ulang permintaannya.');
    const tempat=/^(atas|awal|depan)$/.test(koreksi[1])?'awal':'akhir';
    const hasil=susunEdit(n,m,{...tambah,tempat});
    if (hasil?.konfirmasi) naturalTerakhir={tambah:{...tambah,tempat},m,n,token:hasil.konfirmasi.args.token,akhir:Date.now()+300000};
    return hasil;
  }
  const lanjut=lanjutTautan(asli,riwayat);
  if (lanjut) return lanjut;
  const gantiNama=rencanaGantiNama(asli);
  if (gantiNama) return gantiNama;
  const kategori=kategoriNatural(asli,riwayat,konteks);
  if (kategori?.galat) return gagal(kategori.galat);
  const tambah=kategori || bacaTambahan(asli.replace(/[“”]/g,'"'),riwayat);
  if (tambah?.galat) return gagal('Aku belum memahami semua ketentuannya. Belum ada perubahan.');
  const perintah=bahasaEdit(asli);
  /* 22.4: judul & bagian boleh tanpa kutip — hasil tangkap dinormalkan ke
     bentuk kanonis [judul, bagian, operasi] yang sama seperti jalur kutip,
     sehingga seluruh gerbang susunEdit/pratinjau/versi tidak berubah. */
  const mMentah = tambah ? null : perintah.match(/^(?:maou[, ]+)?(?:tolong )?(?:di |pada )catatan (?:"([^"]+)"|([^".,:\n]+?))(?:\s*,?\s*(?:di |pada )?bagian (?:"([^"]+)"|([^".,:\n]+?)))?\s*[:,]?\s*((?:ubah|ganti|hapus|catat|tambahkan|sisipkan|pindahkan|salin|duplikatkan|duplikat|jika|kalau|lindungi|centang|buka centang|tebalkan|miringkan|garisbawahi|coret|sorot|warnai)\b.+)$/is);
  const m = tambah ? [null,tambah.judul,tambah.bagian,tambah.aksi]
    : mMentah ? [mMentah[0], mMentah[1] || mMentah[2].trim(), mMentah[3] || mMentah[4]?.trim() || null, mMentah[5]] : null;
  /* 22.10: segmen ganti-nama dalam operasi frame diangkat ke judulBaru
     pratinjau; sisa segmen adalah operasi bloknya. */
  let judulBaruGabung=null;
  if (m && !tambah) {
    const pisah=pisahRenameSegmen(m[3]);
    if (pisah) { judulBaruGabung=pisah.baru; m[3]=pisah.sisa; }
  }
  if (!m) return null;
  const daftar = state.notes.filter(n=>catatanTerlihat(n) && (tambah?.id ? n.id===tambah.id : tambah?.pixiv ? /\bpixiv\b/i.test(n.title) : n.title?.trim().toLowerCase()===m[1].trim().toLowerCase()));
  pilihan=null;
  pending=null;
  // Hanya tawarkan tujuan bila semua label dapat dibedakan di kartu chat.
  if (daftar.length>1 && daftar.length<=7 && new Set(daftar.map(n=>n.title.slice(0,80).trim().toLowerCase())).size===daftar.length) {
    const opsi=new Map([...daftar,null].map(n=>[crypto.randomUUID(),n]));
    pilihan={opsi,judul:new Map(daftar.map(n=>[n,n.title])),m,tambah,judulBaru:judulBaruGabung,akhir:Date.now()+300000};
    return {ok:true,sumber:'aksi',teks:t('Pilih catatan tujuan untuk melihat pratinjau. Belum ada perubahan.'),
      aksi:[...opsi].map(([target,n])=>({jenis:'pilih-catatan-edit',target,label:n?.title||t('Batal')}))};
  }
  if (daftar.length!==1) return gagal('Aku perlu satu catatan yang bisa dibaca dengan judul unik. Belum ada perubahan.');
  if (judulBaruGabung) {
    const galatNama=galatJudulBaru(daftar[0],judulBaruGabung);
    if (galatNama) return gagal(galatNama);
    /* Frame hanya berisi segmen ganti-nama: pratinjau rename murni. */
    if (!String(m[3]||'').trim()) return pratinjau(daftar[0],null,daftar[0].blocks,[`Ganti nama catatan "${daftar[0].title}" menjadi "${judulBaruGabung}"`],1,null,null,null,judulBaruGabung);
  }
  const hasil=susunEdit(daftar[0],m,tambah,judulBaruGabung);
  naturalTerakhir=tambah?.natural && hasil?.konfirmasi
    ? {tambah,m,n:daftar[0],token:hasil.konfirmasi.args.token,akhir:Date.now()+300000} : null;
  return hasil;
}

function tujuanMasihValid(n,tambah) {
  if (state.notes.filter(x=>x.id===n.id).length!==1) return false;
  if (tambah.id) return n.id===tambah.id;
  if (tambah.pixiv) return tambah.dipilih || state.notes.filter(x=>catatanTerlihat(x) && /\bpixiv\b/i.test(x.title)).length===1;
  return state.notes.filter(x=>catatanTerlihat(x) && x.title?.trim().toLowerCase()===tambah.judul.trim().toLowerCase()).length===1;
}

function susunEdit(n,m,tambah,judulBaru=null) {
  let awal=0, akhir=n.blocks.length;
  const lokasi=tambah?.natural && posisiKategori(n.blocks,m[2],tambah.tempat);
  if (tambah?.natural && !lokasi) return gagal('Kategori tidak unik atau batas daftar tautannya belum jelas. Sebutkan nama kategori dan judul catatan yang tepat.');
  if (m[2] && !lokasi) {
    const cocok=n.blocks.filter(b=>tingkat(b) && plainText({blocks:[b]}).trim().toLowerCase()===m[2].trim().toLowerCase());
    if (cocok.length!==1) return gagal('Aku perlu satu judul bagian yang unik. Belum ada perubahan.');
    awal=n.blocks.indexOf(cocok[0])+1;
    akhir=awal;
    while (akhir<n.blocks.length && (!tingkat(n.blocks[akhir]) || tingkat(n.blocks[akhir])>tingkat(cocok[0]))) akhir++;
  }
  pending=null;
  const daftarBlok=/^(?:tambahkan|sisipkan|catat)(?: di (?:awal|akhir))?\s*:/i.test(m[3]);
  const teksPresisi=/^(?:ganti|ubah|hapus)\s+(?:(?:semua|pertama|terakhir)\s+)?(?:kata|frasa|kalimat|teks|tulisan)\b/i;
  const bersyarat=/^(?:tambahkan|catat|sisipkan) (?:poin |checklist |isi )?"[^"]+" (?:kalau belum ada|jika belum ada|jangan dobel)$/i;
  // Pemisah di dalam kutipan adalah bagian dari isi, bukan perintah baru.
  const rangkaian=m[3].split('"').map((x,i)=>i%2?x:x.replace(/,?\s+(?:lalu|kemudian|dan)\s+(?=(?:ubah|ganti|hapus|catat|tambahkan|sisipkan|pindahkan|salin|duplikatkan|duplikat|jika|kalau|lindungi|centang|buka centang|tebalkan|miringkan|garisbawahi|coret|sorot|warnai)\b)/gi,'\n')).join('"');
  const baris=rangkaian.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const struktur=/^(?:ubah (?:tautan|label tautan|(?:judul|isi|status) lipat|kolom)|tambahkan (?:baris|kolom)|centang|buka centang|(?:ubah|ganti) (?:judul bagian|heading|paragraf(?= (?![\"“])|\"[^\"]*\" menjadi [a-z])|poin|nomor|callout))\b/i;
  const campur=baris.length>1 && (baris.some(x=>struktur.test(x)) || baris.some(x=>/^(?:tebalkan|miringkan|garisbawahi|coret|sorot|warnai)\b/i.test(x)) || /\n/.test(m[3]) || baris.some(x=>teksPresisi.test(x) || bersyarat.test(x) || /^hapus (?:semua )?(?:checklist|poin|paragraf (?!"))/i.test(x) || /^jika langkah tadi\b/i.test(x) || /^lindungi bagian\b/i.test(x)));
  if (!daftarBlok && (struktur.test(m[3]) || /^(?:jika|kalau|lindungi|centang|buka centang|tebalkan|miringkan|garisbawahi|coret|sorot|warnai|tambahkan (?:link|tautan))\b/i.test(m[3]) || campur || teksPresisi.test(m[3]) || bersyarat.test(m[3]))) {
    const r=gabungkan(n,awal,akhir,m[2],baris);
    if (r.galat) return gagal(r.galat);
    if (!r.jumlah) return {ok:true,sumber:'rag',aksi:[],teks:r.rincian.join('\n')};
    return pratinjau(n,m[2],r.hasil,r.rincian,r.jumlah,null,null,null,judulBaru);
  }
  const bersih=hapusBlok(n.blocks,awal,akhir,m[3]);
  if (bersih?.galat) return gagal(bersih.galat);
  if (bersih) return pratinjau(n,m[2],bersih.hasil,bersih.rincian,null,null,null,null,judulBaru);
  const baru=tambah?.unik?saringBaru(n,tambah):tambah?.daftar;
  if (baru && !baru.length) {
    return {ok:true,sumber:'rag',teks:t('Sudah ada di “{judul}”. Aku tidak menambahkannya lagi.',{judul:n.title}),aksi:[{jenis:'buka-catatan',target:n.id,label:n.title}]};
  }
  const sisip=m[3].match(/^(?:tambahkan|sisipkan|catat)(?: di (awal|akhir))?\s*:\s*([\s\S]+)$/i);
  if (sisip) {
    const sama=sisip[2].match(/^ikuti format "([^"\n]+)"$/i);
    /* 22.4: kata jenis eksplisit pada aksi ("poin …"/"checklist …") menang
       atas pembuatan paragraf pintas maupun tiruan jenis lokasi. */
    const jenisSisip=sisip[2].match(/^(poin|checklist|nomor|callout)\s+"/i)?.[1].toLowerCase();
    const tipeSisip=({poin:'bullet',checklist:'todo',nomor:'ordered-list',callout:'callout'})[jenisSisip];
    let data=baru ? {ok:true,blocks:baru.map(x=>({type:tipeSisip||'paragraph',content:esc(x)})),preview:tipeSisip?baru.map(x=>`${({todo:'☐',bullet:'•','ordered-list':'1.',callout:'💡'})[tipeSisip]} ${x}`):baru,tags:[],props:[]} : uraiKonten(sama?`isi "${sama[1]}"`:sisip[2]);
    /* 22.4: satu baris teks polos tanpa kata struktur adalah isi paragraf —
       bentuk terstruktur yang rusak tetap gagal apa adanya dari uraiKonten. */
    if (!data.ok && !baru && !sama) {
      const teks=sisip[2].trim().replace(/^["“]|["”]$/g,'');
      const barisPolos=teks.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
      const kataStruktur=x=>/^(bagian|subbagian|checklist|poin|isi|nomor|callout|tabel|toggle|lipat|tag|properti|folder|ruang)\b/i.test(x);
      const mulaiMarkup=x=>/^([-*+>]|#{1,6}\s|\d+[.)]\s|\[|\||`)/.test(x);
      /* 22.12: banyak baris polos — tiap baris menjadi satu paragraf.
         Satu saja baris berkunci struktur atau bermarkup membatalkan
         jalur ini; penolakan terstruktur uraiKonten yang berlaku. */
      if (teks && barisPolos.length>1 && barisPolos.length<=20 && barisPolos.every(x=>!kataStruktur(x)&&!mulaiMarkup(x)))
        data={ok:true,blocks:barisPolos.map(x=>({type:'paragraph',content:esc(x)})),preview:barisPolos,tags:[],props:[]};
      else if (teks && barisPolos.length===1 && !kataStruktur(barisPolos[0]))
        data={ok:true,blocks:[{type:'paragraph',content:esc(teks)}],preview:[teks],tags:[],props:[]};
    }
    if (!data.ok) return data;
    if (!data.blocks.length || data.ruang || data.tags.length || data.props.length || data.blocks.some(tingkat)) {
      return gagal('Penyisipan hanya menerima blok isi tanpa judul bagian atau metadata.');
    }
    // Jangan sisipkan isi induk ke dalam subbagian terakhir.
    let indeks=akhir;
    if (sisip[1]?.toLowerCase()==='awal') indeks=awal;
    else if (m[2]) {
      indeks=awal;
      while (indeks<akhir && !tingkat(n.blocks[indeks])) indeks++;
    }
    if (lokasi?.sisip) {
      const i=lokasi.indeks;
      const semua=n.blocks.slice();
      semua[i]={...semua[i],content:lokasi.sisip(esc(baru[0]))};
      const posisi=t('Blok #{i} · Baris {n}',{i,n:lokasi.urut+1});
      return pratinjau(n,m[2],semua,[`${posisi}\n${baru[0]}`],1,null,()=>tujuanMasihValid(n,tambah),null,judulBaru);
    }
    // Kategori berupa tabel: tambahkan sebagai baris, jangan ubah sel lain.
    if (lokasi?.tabel) {
      const i=lokasi.indeks;
      const sumber=n.blocks[i];
      const lama=sumber?.meta?.rows;
      if (!Array.isArray(lama)) return gagal('Struktur tabel berubah. Buat ulang permintaannya.');
      const rows=lama.map(r=>Array.isArray(r)?r.slice():[String(r??'')]);
      const lebar=Math.max(1,...rows.map(r=>r.length),lokasi.tabel.kolom+1);
      const baris=baru.map(x=>{const r=Array(lebar).fill(''); r[lokasi.tabel.kolom]=x; return r;});
      rows.splice(Math.min(lokasi.tabel.baris,rows.length),0,...baris);
      const semua=n.blocks.slice();
      semua[i]={...sumber,meta:{...sumber.meta,rows}};
      const posisi=t('Blok #{i} · Baris {n}',{i,n:Math.min(lokasi.tabel.baris,rows.length-baris.length)+1});
      return pratinjau(n,m[2],semua,[`${posisi}\n${baru.join('\n')}`],baris.length,null,
        ()=>tujuanMasihValid(n,tambah) && posisiKategori(n.blocks,m[2],tambah.tempat)?.tabel!==undefined,null,judulBaru);
    }
    if (lokasi) indeks=lokasi.indeks;
    if (!tipeSisip && (sama || tambah?.format || (lokasi && ['bullet','ordered-list','paragraph','todo'].includes(lokasi.contoh?.type)))) {
      const contoh=lokasi?lokasi.contoh:n.blocks[sisip[1]?.toLowerCase()==='awal'?indeks:indeks-1];
      if (!['todo','bullet','ordered-list','paragraph','callout'].includes(contoh?.type)) {
        return gagal('Tidak ada blok teks yang bisa dijadikan contoh di posisi itu.');
      }
      // Hanya tiru jenis, tidak menyalin ID, isi, status atau tenggat.
      data.preview=data.blocks.map((b,i)=>{
        b.type=contoh.type;
        b.content=salinGaya(contoh.content,b.content);
        if (b.type==='todo') b.meta={checked:false};
        return `${({todo:'☐',bullet:'•','ordered-list':'1.',callout:'💡',paragraph:''})[b.type]} ${baru?.[i]??sama?.[1]??data.preview[i]??''}`;
      });
    }
    if (tambah?.daftar.length>1) data.preview.unshift(t('Baru: {n} · Dilewati: {d}',{n:baru.length,d:tambah.daftar.length-baru.length}));
    const semua=n.blocks.slice();
    semua.splice(indeks,0,...data.blocks.map(b=>makeBlock(b)));
    if (lokasi) {
      const cek=()=>tujuanMasihValid(n,tambah) && posisiKategori(n.blocks,m[2],tambah.tempat)?.indeks===indeks;
      const tempat=lokasi.acuan!==undefined?t(tambah.tempat.sebelum?'Sebelum blok #{n}':'Setelah blok #{n}',{n:lokasi.acuan}):t(tambah.tempat==='awal'?'Awal daftar':'Akhir daftar');
      return pratinjau(n,m[2],semua,[`${tempat} · #${indeks}\n${data.preview.join('\n')}`],1,null,cek,null,judulBaru);
    }
    return pratinjau(n,m[2],semua,[`Sisipkan pada #${indeks}:\n${data.preview.join('\n')}`],null,null,null,null,judulBaru);
  }
  const blok=n.blocks.slice(awal,akhir);
  const langkah=rangkaian.split(/\n/);
  const batal=()=>gagal('Aku belum bisa memastikan semua langkah. Gunakan teks paragraf lengkap dalam tanda kutip dan pastikan lokasinya unik. Belum ada perubahan.');
  if (langkah.length>10) return batal();
  for (const baris of langkah) {
    /* 22.4: bentuk berkutip tetap pertama; bentuk tanpa kutip diterima
       terbatas (ganti/hapus/pindahkan/salin/tambah polos) — gerbang
       keunikan paragraf persis di bawah tetap menolak yang ambigu,
       sama seperti bentuk berkutip. */
    let aksi, isi, relasi, tujuan, pindahKe=null;
    const opKuot=baris.match(/^(ubah|ganti|hapus|catat|tambahkan|sisipkan|pindahkan)\s+(?:paragraf )?"([^"\n]+)"(?:\s+(menjadi|dengan|setelah|sebelum)\s+"([^"\n]+)")?[.,]?$/i);
    if (opKuot) {
      [,aksi,isi,relasi,tujuan]=opKuot;
    } else {
      const bersihkanKutip=(x)=>String(x||'').trim().replace(/^"|"$/g,'');
      const mGanti=baris.match(/^(ubah|ganti)\s+(?:(?:baris|paragraf)\s+)?(.+?)\s+(?:menjadi|jadi|dengan)\s+(.+?)\s*[.,]?$/i);
      const mHapus=!mGanti && baris.match(/^hapus\s+(?:baris\s+|paragraf\s+)?(.+?)\s*[.,]?$/i);
      const mPindah=!mGanti && !mHapus && baris.match(/^pindahkan\s+(.+?)\s+ke\s+(atas|bawah)\s*[.,]?$/i);
      const mSalin=!mGanti && !mHapus && !mPindah && baris.match(/^(salin|duplikatkan|duplikat)\s+(?:baris\s+|paragraf\s+)?(.+?)\s*[.,]?$/i);
      const mTambah=!mGanti && !mHapus && !mPindah && !mSalin && baris.match(/^(tambahkan|catat|sisipkan)\s+(.+?)\s*[.,]?$/i);
      if (mGanti) { aksi=mGanti[1]; isi=bersihkanKutip(mGanti[2]); relasi='menjadi'; tujuan=bersihkanKutip(mGanti[3]); }
      else if (mHapus) { aksi='hapus'; isi=bersihkanKutip(mHapus[1]); }
      else if (mPindah) { aksi='pindahkan'; isi=bersihkanKutip(mPindah[1]); pindahKe=mPindah[2].toLowerCase(); }
      else if (mSalin) { aksi='salin'; isi=bersihkanKutip(mSalin[2]); }
      /* 22.4: tambah polos hanya teks polos — isi berkutip yang tak cocok
         pola berkutip tetap ditolak; ekor posisi ("di awal") milik bentuk ":" */
      else if (mTambah && !/"/.test(mTambah[2]) && !/\bdi\s+(?:awal|akhir)\s*[.,]?$/i.test(mTambah[2])) { aksi=mTambah[1]; isi=bersihkanKutip(mTambah[2]); }
      else return batal();
    }
    const tambah=/^(catat|tambahkan|sisipkan)$/i.test(aksi);
    const hapus=/^hapus$/i.test(aksi);
    const isPindah=/^pindahkan$/i.test(aksi);
    const isSalin=/^salin$|^duplikat/i.test(aksi);
    if (isPindah) {
      if (!pindahKe || relasi) return batal();
    } else if (isSalin) {
      if (relasi) return batal();
    } else if (tambah ? relasi && !/^(setelah|sebelum)$/i.test(relasi) : hapus ? relasi : !/^(menjadi|dengan)$/i.test(relasi)) return batal();
    const acuan=tambah?tujuan:isi;
    const cocok=blok.filter(b=>b.type==='paragraph' && b.content===esc(acuan||''));
    if (acuan && cocok.length!==1) return batal();
    const i=blok.indexOf(cocok[0]);
    if (tambah) blok.splice(acuan?i+Number(/^setelah$/i.test(relasi)):blok.length,0,makeBlock({type:'paragraph',content:esc(isi)}));
    else if (isSalin) { const src=cocok[0]; blok.splice(i+1,0,makeBlock({type:src.type,content:src.content,meta:src.meta?JSON.parse(JSON.stringify(src.meta)):undefined})); }
    else if (hapus) blok.splice(i,1);
    else if (isPindah) { const [dipindah]=blok.splice(i,1); if (pindahKe==='atas') blok.unshift(dipindah); else blok.push(dipindah); }
    else blok[i]={...blok[i],content:esc(tujuan)};
  }
  const semua=[...n.blocks.slice(0,awal),...blok,...n.blocks.slice(akhir)];
  if (!semua.length) return batal();
  return pratinjau(n,m[2],semua,langkah,null,null,null,null,judulBaru);
}

export function pratinjauGabungan(n,tambahan,ringkas,cekSumber) {
  return pratinjau(n,null,[...n.blocks,...tambahan],[ringkas],tambahan.length,null,cekSumber);
}

export function pratinjauPembersihan(n,hapus,ringkas,cekSumber) {
  const hasil=n.blocks.filter((_,i)=>!hapus.has(i));
  return pratinjau(n,null,hasil,[ringkas],hapus.size,null,cekSumber,hapus);
}

// Lapisan relasi memakai gerbang pratinjau/konfirmasi/simpan/Undo yang sama.
export function pratinjauRelasi(n,semua,ringkas,cekSumber=null) {
  return pratinjau(n,null,semua,[ringkas],1,null,cekSumber);
}

function pratinjau(n,bagian,semua,langkah,jumlah,pindah=null,cekSumber=null,hapus=null,judulBaru=null) {
  const awal=versi(n);
  /* 22.5: kandidat versi menyertakan judul baru — ganti nama murni (blok
     sama) bukan no-op, dan guard versi tetap mengunci JSON utuh. */
  const kandidat=judulBaru?{...n,blocks:semua,title:judulBaru}:{...n,blocks:semua};
  if (awal===versi(kandidat)) return gagal('Langkah saling membatalkan. Tidak ada perubahan untuk disimpan.');
  const token=crypto.randomUUID();
  const judul=judulBaru?`${n.title} → ${judulBaru}`:(bagian?`${n.title} → ${bagian}`:n.title);
  const ringkas=t('Blok: {awal} → {akhir}',{awal:n.blocks.length,akhir:semua.length})+
    (jumlah?t(' · Operasi: {n}',{n:jumlah}):'')+
    (judulBaru?t(' · Judul: {lama} → {baru}',{lama:n.title,baru:judulBaru}):'');
  const beda=bedaBlok(n.blocks,semua);
  const pilih=hapus ? hapus.size>1 : langkah.length===1 && beda.length>1 && beda.every(({i,a,b})=>a && b && a===n.blocks[i] && a.id && a.id===b.id);
  pending={n,awal,pindah,cekSumber,hapus,judulBaru,blok:semua,token,akhir:Date.now()+300000,ringkas,beda,pilih,lewati:new Set()};
  const teks=[t('Pratinjau “{judul}”',{judul}),ringkas,'',
    ...langkah.map((x,i)=>`${i+1}. ${x}`),'',t('Belum diterapkan.')].join('\n');
  return {ok:true,sumber:'aksi',teks,aksi:[],konfirmasi:{tool:'catatan_presisi',args:{token},
    status:'menunggu',ringkasan:t('Terapkan perubahan pada “{judul}”?',{judul})}};

}

export function lihatDraf(token) {
  const p=pending;
  if (!p || p.token!==token || Date.now()>p.akhir || !state.notes.includes(p.n) || !catatanTerlihat(p.n) || versi(p.n)!==p.awal || (p.cekSumber && !p.cekSumber())) return null;
  return p;
}
export function pilihBlok(token,i,aktif) {
  const p=lihatDraf(token);
  if (!p?.pilih || !p.beda.some(x=>x.i===i)) return false;
  if (aktif) p.lewati.delete(i);
  else p.lewati.add(i);
  return true;
}
export function batalDraf(token) {
  if (pending?.token===token) { pending=null; naturalTerakhir=null; }
}
export function batalkanDrafAktif() {
  pending=null; naturalTerakhir=null; pilihan=null;
}

export async function terapkanEdit(token,undo) {
  const p=pending;
  if (!p || token!==p.token) return gagal('Pratinjau tidak aktif. Buat ulang permintaannya.');
  pending=null;
  const {n}=p;
  let blok=p.blok;
  const valid=()=>state.notes.includes(n) && catatanTerlihat(n);
  if (!valid() || Date.now()>p.akhir || versi(n)!==p.awal || (p.cekSumber && !p.cekSumber())) return gagal('Pratinjau kedaluwarsa atau catatan berubah. Belum diterapkan.');
  if (p.lewati.size) {
    if (p.lewati.size===p.beda.length) return gagal('Pilih minimal satu perubahan.');
    // Penghapusan menggeser indeks. Bangun ulang dari posisi asli, bukan dari draf pendek.
    if (p.hapus) blok=n.blocks.filter((_,i)=>!p.hapus.has(i) || p.lewati.has(i));
    else for (const i of p.lewati) blok[i]=n.blocks[i];
    p.ringkas=t('Blok diterapkan: {n}',{n:p.beda.length-p.lewati.size});
  }
  const lama={title:n.title,blocks:n.blocks,updatedAt:n.updatedAt};
  const snapshotLama=versi(n);
  n.blocks=blok;
  if (p.judulBaru) n.title=p.judulBaru;
  n.updatedAt=Date.now();
  const target=versi(n);
  if (!await simpanTahan()) {
    if (versi(n)===target) Object.assign(n,lama);
    return gagal('Penyimpanan gagal. Periksa kembali catatanmu.');
  }
  if (!valid() || versi(n)!==target) return gagal('Catatan berubah saat disimpan. Periksa hasilnya.');
  /* 22.2 — Penerap ulang (redo) edit ini: hanya sah bila keadaan kini
     persis snapshot lama (hasil undo), lalu blok hasil dipasang lagi.
     updatedAt dipasang persis seperti hasil pertama agar snapshot versi
     pemulihCatatan (yang mengunci JSON utuh) tetap sah untuk undo berikutnya. */
  const blokHasil=blok;
  const waktuHasil=n.updatedAt;
  const judulHasil=n.title;
  const fnTerapkan=async()=>{
    if (!valid() || versi(n)!==snapshotLama) return false;
    const kini={title:n.title,blocks:n.blocks,updatedAt:n.updatedAt};
    n.blocks=blokHasil;
    n.title=judulHasil;
    n.updatedAt=waktuHasil;
    const targetUlang=versi(n);
    if (!await simpanTahan()) {
      if (versi(n)===targetUlang) Object.assign(n,kini);
      throw GAGAL_TULIS;
    }
    const berhasil=valid() && versi(n)===targetUlang;
    if (berhasil) catatRiwayatCatatan({ noteId:n.id, judul:n.title, label:t('Terapkan ulang perubahan') }, lama.blocks, blokHasil, barisPerubahanJudul(lama.title, judulHasil));
    return berhasil;
  };
  undo(t('Edit catatan "{judul}"',{judul:n.title}),pemulihCatatan(n,lama),{token},fnTerapkan);
  catatRiwayatCatatan({ noteId: n.id, judul: n.title, label: t('Edit catatan "{judul}"',{judul:n.title}) }, lama.blocks, blokHasil, barisPerubahanJudul(lama.title, judulHasil));
  return {ok:true,bukti:bukti('simpan',{catatan:1,blok:n.blocks.length}),teks:t('Perubahan sudah tersimpan.')+'\n'+p.ringkas,aksi:[{jenis:'buka-catatan',target:n.id,label:t('Buka catatan')},{jenis:'undo-presisi',target:token,label:t('Urungkan perubahan ini')}]};
}

// Tindak lanjut hanya dari pemeriksaan lokal dengan satu sumber yang masih terlihat.
function lanjutTautan(s,riwayat) {
  const tambah=/^(?:kalau|kalo|jika) (?:belum|blm|nggak|tidak) ada[, ]+(?:masukin|masukkan|tambahin|tambahkan|simpan|catat)(?: aja)?(?: ya)?[.!]*$/i.test(s);
  const pindah=s.match(/^(?:yang tadi |link tadi |tautan tadi )pindah(?:in|kan)? ke (?:paling )?(atas|bawah)[.!]*$/i);
  const klarifikasi=()=>gagal('Sebutkan satu tautan dan judul catatannya agar aku tidak salah pilih.');
  if (!tambah && !pindah) {
    if (!/^jangan yang itu[, ]+yang satunya[.!]*$/i.test(s)) return null;
    const terakhir=riwayat?.at(-1);
    const opsi=terakhir?.aksi?.filter(a=>a.jenis==='pilih-catatan-edit' && pilihan?.opsi.has(a.target));
    if (!opsi?.length || Date.now()>pilihan.akhir) return klarifikasi();
    return {sumber:'aksi',teks:t('Pilih catatan tujuan untuk melihat pratinjau. Belum ada perubahan.'),
      aksi:opsi.filter(a=>{const n=pilihan.opsi.get(a.target);return !n || (state.notes.includes(n) && catatanTerlihat(n) && pilihan.judul.get(n)===n.title);})};
  }
  const asal=konteksCari(riwayat||[]);
  if (!asal?.terikat || !asal.id) return klarifikasi();
  const links=asal.teks.match(polaUrl);
  if (links?.length!==1 || !asal.teks.endsWith(links[0]) || /[.,!?;)]$/.test(links[0])) return klarifikasi();
  const link=links[0];
  const n=state.notes.find(x=>x.id===asal.id && catatanTerlihat(x));
  if (link.length>4000 || !n || !alamat(link) || !Array.isArray(n.blocks)) return klarifikasi();
  pending=null;
  if (tambah) return susunEdit(n,[null,n.title,null,`tambahkan di akhir: isi "${link}"`],
    {daftar:[link],link:true,unik:true});
  const cocok=[];
  for (const b of n.blocks) {
    if (!b || tingkat(b)) return klarifikasi();
    if (!saringBaru({blocks:[b]},{daftar:[link],link:true}).length) cocok.push(b);
    if (cocok.length>1) return klarifikasi();
  }
  const blok=cocok[0];
  if (cocok.length!==1 || !['paragraph','p'].includes(blok.type) || !/^https?:\/\/\S+$/i.test(blok.content) ||
      alamat(blok.content)!==alamat(link)) return klarifikasi();
  const hasil=n.blocks.filter(b=>b!==blok);
  const posisi=pindah[1].toLowerCase()==='atas'?0:hasil.length;
  hasil.splice(posisi,0,blok);
  return pratinjau(n,null,hasil,[`${link} · #${n.blocks.indexOf(blok)} → #${posisi}`],1,{a:n.blocks.indexOf(blok),b:posisi});
}
