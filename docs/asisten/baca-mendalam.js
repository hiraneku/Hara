import { jadwalBaca } from './jeda-baca.js?v=20261216024527';
import { bukti } from './bukti.js?v=20261216024527';
import { state } from '../core/store.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';
import {
  resolusiBacaKonteks, denganJejakSumberLokal, adalahRujukanBaca, sidikCatatan,
} from './konteks-pencarian.js?v=20261216024527';
import { bacaBlok, tingkat } from './pembaca-blok.js?v=20261216024527';
import { alamat, polaUrl } from './identitas-url.js?v=20261216024527';
import { rujukanTerakhir } from './konteks-kerja.js?v=20261216024527';

const normal=s=>String(s||'').normalize('NFC').trim().toLowerCase();
const hasil=teks=>({teks,sumber:'rag',aksi:[]});
const berubah=()=>hasil(t('Catatan atau aksesnya berubah saat diperiksa. Coba lagi, ya.'));
const awal=/^(?:maou[, ]+)?(?:tolong |coba )?(?:baca(?:kan)?(?: seluruh| semua)?|ringkas(?:kan)?|statistik|hitung (?:link|tautan|tugas) di) catatan(?:ku)?\s+(?:[“"]([^”"]+)[”"]|(?:koleksi )?(pixiv)(?:-?ku)?|(?:ini|itu))\s*[.!?]?$/i;

const followPola=/^(?:berapa (?:jumlah )?(?:link|tautan|profil|tugas)(?:nya)?|(?:tampilkan |apa saja )?tugas yang belum selesai|bagian mana yang kosong)[?!. ]*$/i;
const klarifikasiBaca=(status='klarifikasi')=>({ok:false,...hasil(t(status==='tidak-tersedia'
  ? 'Catatan atau aksesnya berubah saat diperiksa. Coba lagi, ya.'
  : 'Aku perlu konteks baca lokal yang masih valid. Sebutkan judul catatannya lagi.'))});

export async function bacaMendalam(pesan,riwayat=[],konteks=null) {
  const teks=String(pesan).trim();
  const mAwal=awal.exec(teks);
  const lanjut=followPola.test(teks);
  const rujuk=!lanjut && (adalahRujukanBaca(teks)
    || !!mAwal && !mAwal[1] && !mAwal[2] && /\b(?:ini|itu|tadi|sebelumnya)\b/i.test(teks));
  // Ringkas dari editor tetap diserahkan ke LLM; resolver hanya untuk riwayat
  // baca lokal yang nyata, bukan cuplikan editor yang sedang dibuka.
  if (!lanjut && mAwal && !mAwal[1] && !mAwal[2] && konteks?.isi && /^ringkas/i.test(teks)) return null;
  const editorTarget = !lanjut && mAwal && !mAwal[1] && !mAwal[2] && konteks?.id;
  let resolusi=null;
  if (lanjut || rujuk) {
    resolusi=resolusiBacaKonteks(teks,riwayat,{
      notes:state.notes,
      terlihat:catatanTerlihat,
      kompatibilitas:true,
    });
    // Pilihan editor adalah konteks eksplisit pengguna, bukan warisan riwayat.
    if (editorTarget) {
      resolusi={status:'resolved',id:konteks.id,legacy:true,teks,follow:false};
    } else if (resolusi.status!=='bukan-rujukan' && resolusi.status!=='resolved') {
      /* 21.3 — Konteks kerja sesi (konteks-kerja.js): entitas catatan
         terakhir yang tercatat dari aksi nyata sesi ini menjadi kandidat
         resolusi berikutnya sebelum meminta klarifikasi. Hanya untuk
         rujukan-baca murni (bukan follow-up pola), dan tetap wajib lolos
         catatanTerlihat pada pemindaian di bawah. */
      const rujukanKerja = rujuk && !lanjut ? rujukanTerakhir() : null;
      const idKerja = rujukanKerja?.jenis === 'catatan'
        ? (rujukanKerja.id || state.notes.find(n => catatanTerlihat(n) && normal(n.title) === normal(rujukanKerja.label))?.id || null)
        : null;
      if (idKerja) resolusi = { status:'resolved', id:idKerja, teks, follow:lanjut };
      else return klarifikasiBaca(resolusi.status);
    }
  }
  let m=mAwal, targetId=null;
  if (resolusi?.status==='resolved') {
    targetId=resolusi.id || null;
    if (lanjut) {
      m=awal.exec(resolusi.teks);
      if (!m) return klarifikasiBaca();
    } else if (!m && rujuk) {
      // Pemindaian memakai ID yang sudah diverifikasi; judul tidak diperlukan.
      m=[teks,null,null];
    }
  }
  if (!m) return null;
  const daftar=state.notes.filter(n=>catatanTerlihat(n) && (targetId
    ? n.id===targetId
    : m[1]?normal(n.title)===normal(m[1]):m[2]?/\bpixiv\b/i.test(n.title):n.id===konteks?.id));
  if (daftar.length!==1) return klarifikasiBaca();
  const n=daftar[0], {blocks,updatedAt,title}=n;
  if (!Array.isArray(blocks)) return berubah();
  const sidikAwal=sidikCatatan(n);
  const total=blocks.length;
  const valid=()=>state.notes.includes(n) && catatanTerlihat(n) && n.blocks===blocks && blocks.length===total && n.updatedAt===updatedAt && n.title===title && sidikAwal && sidikCatatan(n)===sidikAwal;
  const jalur=[], tautan=new Set(), tugas=[], kosong=[], kutipan=[];
  let selesai=0,sisa=0,jumlah=0,media=0,bagian=0,tanpaIsi=0,profil=0,karya=0;
  const jeda=jadwalBaca();
  let aktif={nama:t('Tanpa judul'),link:0}, terbanyak=aktif;
  function tutup(level) {
    while (jalur.length && jalur.at(-1).level>=level) {
      const x=jalur.pop();
      if (!x.isi) { tanpaIsi++; if (kosong.length<4) kosong.push(x); }
    }
  }
  for (let i=0;i<total;i++) {
    const tunggu=jeda();
    if (tunggu) {
      await tunggu;
      if (!valid()) return berubah();
    }
    const b=blocks[i];
    if (!b?.type) { media++; continue; }
    const level=tingkat(b);
    let cuplikan='';
    let sumberTeks=b;
    if (level) {
      cuplikan=bacaBlok(b).next().value.teks.trim().slice(0,125);

      tutup(level); bagian++;
      const nama=cuplikan||t('Tanpa judul');
      aktif={level,nama:[...jalur.map(x=>x.label),nama].join(' → '),label:nama,link:0,i,id:b.id};
      jalur.push(aktif);

    }
    // Pisahkan href dari URL mandiri tanpa menghitung ulang label tautan.
    if (/<a\s/i.test(b.content) && !['code','table'].includes(b.type)) {
      const tpl=document.createElement('template');
      tpl.innerHTML=b.content;
      for (const a of tpl.content.querySelectorAll('a[href]')) {
        const href=a.getAttribute('href');
        if (/^https?:\/\//i.test(href)) {
          hitung(href);
          if (!cuplikan) cuplikan=bacaBlok(b).next().value.teks.trim().slice(0,125);
          a.replaceWith(' ');
        }
      }
      sumberTeks={...b,content:tpl.innerHTML};
    }
    function hitung(x) {
      const id=alamat(x);
      if (!id) return;
      jumlah++;
      const sebelumnya=tautan.size;
      tautan.add(id);
      if (tautan.size!==sebelumnya) {
        if (id.startsWith('pixiv:')) profil++;
        if (id.startsWith('pixiv-karya:')) karya++;
      }
      if (++aktif.link>terbanyak.link) terbanyak=aktif;
    }
    for (const {teks:isi,pos} of bacaBlok(sumberTeks)) {
      const sela=jeda();
      if (sela) {
        await sela;
        if (!valid()) return berubah();
      }
      if (!cuplikan) cuplikan=isi.trim().replace(/\s+/g,' ').slice(0,125);
      if (pos!=='href') for (const x of isi.match(polaUrl)||[]) hitung(x);
    }
    if (level) continue;
    const aset=['image','file','audio','pdf','video'].includes(b.type);
    if (aset) media++;
    if (cuplikan || aset) for (const x of jalur) x.isi=true;
    const sumber={i,id:b.id,nama:cuplikan||t('Tanpa judul')};
    if (b.type==='todo') {
      if (b.meta?.checked) selesai++;
      else { sisa++; if (tugas.length<5) tugas.push(sumber); }
    }
    if (cuplikan && !aktif.dikutip && kutipan.length<5) {
      aktif.dikutip=true;
      kutipan.push({...sumber,nama:`${aktif.nama} · ${cuplikan}`});
    }
  }
  tutup(0);
  if (!valid()) return berubah();
  const baris=[`“${title||t('Tanpa judul')}”`,t('{total} blok diperiksa · {bagian} bagian · {tanpaIsi} kosong',{total,bagian,tanpaIsi}),
    t('{jumlah} tautan · {unik} unik · {artist} profil Pixiv unik',{jumlah,unik:tautan.size,artist:profil}),
    t('Tugas: {selesai} selesai · {sisa} tersisa',{selesai,sisa})];
  if (karya) baris.splice(3,0,t('{n} karya Pixiv unik',{n:karya}));
  if (jumlah) baris.push(t('Tautan terbanyak: {nama} ({n})',{nama:terbanyak.nama,n:terbanyak.link}));
  if (media) baris.push(t('Media atau blok tak terbaca: {n}. Hanya teks yang tersedia diperiksa.',{n:media}));
  const aksi=[];
  function tampil(judul,list) {
    if (!list.length) return;
    baris.push('',judul);
    for (const x of list) {
      baris.push(`• #${x.i} ${x.nama}`);
      if (x.id && x.id.length<=100 && aksi.length<8 && !aksi.some(a=>a.sub===x.id)) aksi.push({jenis:'lokasi-catatan',target:n.id,sub:x.id,label:`#${x.i} · ${x.nama.slice(0,60)}`});
    }
  }
  tampil(t('Tugas tersisa (cuplikan)'),tugas);
  tampil(t('Bagian kosong (cuplikan)'),kosong);
  if (!lanjut) tampil(t('Cuplikan awal per bagian'),kutipan);
  const res={bukti:bukti('baca',{catatan:1,blok:total,media,jumlah,unik:tautan.size}),teks:baris.join('\n'),aksi,sumber:'rag'};
  return denganJejakSumberLokal(res,state.notes,n.id,catatanTerlihat);
}

// Hanya untuk konteks yang sudah dipilih pengguna di mesin lokal.
export function pilihCuplikan(isi,pesan) {
  if (isi.length<=1400) return isi;
  const kata=[...new Set(normal(pesan).match(/[\p{L}\p{N}]{3,}/gu)||[])].filter(x=>!['apa','catatan','yang','dan','ini','dari'].includes(x)).slice(0,12);
  const unggul=[];
  for (let i=320;i<isi.length;i+=300) {
    const potong=isi.slice(i,i+348);
    const teks=normal(potong);
    const skor=kata.filter(x=>teks.includes(x)).length;
    if (!skor) continue;
    unggul.push({i,skor,potong});
    unggul.sort((a,b)=>b.skor-a.skor);
    if (unggul.length>3) unggul.pop();
  }
  if (!unggul.length) return isi.slice(0,1400);
  return [isi.slice(0,320),...unggul.sort((a,b)=>a.i-b.i).map(x=>x.potong)].join('\n…\n');
}
