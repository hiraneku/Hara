import { jadwalBaca } from './jeda-baca.js?v=20261216024527';
import { bukti } from './bukti.js?v=20261216024527';
import { filterCatatan } from './filter-catatan.js?v=20261216024527';
import { bidangTautan, bacaBlok, tingkat } from './pembaca-blok.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { state } from '../core/store.js?v=20261216024527';
import { plainText } from '../notes/note-model.js?v=20261216024527';
import { catatanTerlihat } from './rag-lokal.js?v=20261216024527';
import {
  resolusiPencarianKonteks, denganJejakSumberLokal, sidikCatatan,
} from './konteks-pencarian.js?v=20261216024527';

import { alamat, polaUrl } from './identitas-url.js?v=20261216024527';
export { alamat };
const normal = s => s.normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();
export function cocok(teks, target, frasa) {
  if (target) return (teks.match(polaUrl) || []).some(x=>alamat(x)===target);
  const isi = normal(teks);
  return /^\d+$/.test(frasa) ? isi.split(/\D+/).includes(frasa) : isi.includes(frasa);
}

// Verifikasi lokal sebelum pemotongan konteks model. Jangan menyimpan salinan isi.
export async function verifikasiCatatan(pesan, riwayat=[], konteks=null) {
  let tanya = String(pesan).trim();
  const rujukan=resolusiPencarianKonteks(tanya,riwayat,{
    notes:state.notes,
    terlihat:catatanTerlihat,
    jenis:'cari',
    kompatibilitas:ulang.test(tanya),
  });
  let sebelumnya=null;
  if (rujukan.status==='resolved') {
    tanya=rujukan.teks;
    sebelumnya={id:rujukan.id,terikat:rujukan.terikat,legacy:rujukan.legacy};
  } else if (rujukan.status!=='bukan-rujukan') {
    return {ok:false,sumber:'rag',aksi:[],teks:t('Aku perlu konteks pencarian lokal yang masih valid. Sebutkan kueri atau judul catatannya lagi.')};
  }
  const filter=filterCatatan(tanya.replace(/[“”]/g,'"'));
  if (filter?.galat) return {sumber:'rag',aksi:[],teks:t('Periksa nama ruang, filter dan format tanggal YYYY-MM-DD.')};
  const istilah=filter?.istilah.map(x=>({teks:normal(x),url:/^https?:\/\//i.test(x)?alamat(x):null}));
  if (istilah?.some(x=>/^https?:\/\//i.test(x.teks) && !x.url))
    return {sumber:'rag',aksi:[],teks:t('Periksa nama ruang, filter dan format tanggal YYYY-MM-DD.')};
  const cariUrl=istilah?.some(x=>x.url);
  // Jangan memakai judul sebagai kata kunci bila tujuan ditulis di belakang.
  const tanpaJudul=tanya.replace(/\bcatatan(?:ku)?\s+[“"][^“”"]+[”"]/i,'catatan');
  const khusus=tanpaJudul.match(/\b(?:email|berkas|file|warna|hex)\s*:?\s*([\w.+-]+@[\w.-]+\.[a-z]+|#[a-f0-9]{6}|[\w.-]+\.[\w]+)\b/i);
  const urls = tanpaJudul.match(polaUrl) || [];
  const kutip = khusus || tanpaJudul.match(/\b(?:id|nomor|kode)\s*:?\s*(\d+)\b/i) || [...tanpaJudul.matchAll(/[“"]([^“”"]+)[”"]/g)].at(-1);
  const literal = urls[0] || kutip?.[0];
  if (!filter && (!literal || urls.length>1)) return null;
  const soal = filter?'cari di semua catatan':normal(tanpaJudul.replace(literal,' '));
  if (!/\b(?:ada|tercantum|mengandung|cek|cari|temukan|tersimpan)\b/.test(soal) || /\b(?:hapus|ubah|tambah|simpan|buat|edit|ganti|salin)\w*/.test(soal)) return null;
  const judul = soal.match(/\bcatatan(?:ku)?\b(.*)/)?.[1];
  if (judul===undefined && !konteks?.id) return null;
  const target = !filter && urls.length ? alamat(urls[0]) : null;
  const frasa = normal(kutip?.[1] || '');
  if (!filter && !target && (urls.length || !frasa)) return null;
  const eksplisit = !filter && normal(tanya).match(/catatan(?:ku)?\s+[“"]([^”"]+)[”"]/)?.[1];
  const nama = eksplisit || (judul || '').split(/\b(?:ada|apakah|mengandung|tercantum|cek|cari|tersimpan)\b/)[0]
    .replace(/\b(?:ini|itu|yang|berjudul|link|tautan|kata|frasa|teks|tidak|ga|gak|nggak|semua)\b/g,' ').replace(/[?:,.!“”"]/g,' ').trim();
  let daftar = state.notes.filter(n=>catatanTerlihat(n) && (filter ? filter.terima(n) : eksplisit ? normal(n.title||'')===eksplisit : nama ? normal(n.title||'').includes(nama) : !konteks?.id || n.id===konteks.id));
  if (sebelumnya?.id) daftar=daftar.filter(n=>n.id===sebelumnya.id);
  const persis = daftar.filter(n=>nama && normal(n.title||'')===nama);
  if (persis.length) daftar=persis;
  const hasil = teks=>({teks,sumber:'rag',aksi:[]});
  if (!daftar.length) return hasil(t('Aku belum menemukan catatan yang bisa dibaca. Bisa sebutkan judul lengkapnya?'));
  const versi = daftar.map(n=>[n,n.updatedAt,n.blocks,n.blocks?.length,n.title,sidikCatatan(n)]);
  const jeda=jadwalBaca();
  const temuan=[];
  let jumlah=0, media=0, blok=0;
  for (const n of daftar) {
    const posisi=[], sumber=[];
    const bagian=[];
    for (const [i,b] of (n.blocks || []).entries()) {
      const tunggu=jeda();
      if (tunggu) await tunggu;
      if (!b?.type) { if (!filter?.tipe) { blok++; media++; } continue; }
      const level=tingkat(b);
      if (level && posisi.length<5 && temuan.length<5) {
        while (bagian.length && bagian.at(-1).level>=level) bagian.pop();
        bagian.push({level,nama:plainText({blocks:[b]}).slice(0,80)});
      }
      if (filter?.tipe && filter.tipe!==b.type) continue;
      blok++;
      if (['image','audio','video','file','pdf'].includes(b.type) ||
          (b.type==='table' && (!Array.isArray(b.meta?.rows) || b.meta.rows.some(r=>!Array.isArray(r))))) media++;
      for (const {teks,pos} of (target || cariUrl ? bidangTautan(b) : bacaBlok(b))) {
        const sela=jeda();
        if (sela) await sela;
        if (filter) {
          if (!istilah.every(x=>cocok(teks,x.url,x.teks))) continue;
        } else if (khusus) {
          if (!normal(teks).split(/[^\p{L}\p{N}_.+@#-]+/u).includes(frasa)) continue;
        } else if (!cocok(teks,target,frasa)) continue;
        jumlah++;
        if (posisi.length>=5 || temuan.length>=5) break;
        const path=bagian.map(x=>x.nama).join(' → ');
        const lokasi=pos && pos!=='href' ? `#${i} · ${pos}` : `#${i}`;
        if (b.id && b.id.length<=100) sumber.push({id:b.id,lokasi});
        posisi.push(path ? `${path} (${lokasi})` : lokasi);
        break;
      }
    }
    if (posisi.length && temuan.length<5) temuan.push({n,posisi,sumber});
  }
  const sekarang = new Set(state.notes);
  if (versi.some(([n,w,b,l,judulAwal,sidikAwal])=>n.title!==judulAwal || (filter && !filter.terima(n)) || !sekarang.has(n) || !catatanTerlihat(n) || n.updatedAt!==w || n.blocks!==b || b?.length!==l || !sidikAwal || sidikCatatan(n)!==sidikAwal)) {
    return hasil(t('Catatan atau aksesnya berubah saat diperiksa. Coba lagi, ya.'));
  }
  const lokasi = daftar.length===1 ? `“${daftar[0].title || t('Tanpa judul')}”` : t('{n} catatan yang bisa kubaca',{n:daftar.length});
  const jejak=bukti('cari',{catatan:daftar.length,blok,cocok:jumlah,media});
  if (!jumlah) {
    const res={bukti:jejak,...hasil(t('Aku sudah memeriksa {lokasi}. Yang kamu cari tidak kutemukan di teks dan tautan yang bisa kubaca.',{lokasi})),aksi:daftar.length===1?[{jenis:'buka-catatan',target:daftar[0].id,label:t('Buka catatan')}]:[]};
    return denganJejakSumberLokal(res,state.notes,null,catatanTerlihat);
  }
  const res = hasil(t('Ada! Aku menemukannya di {n} blok.',{n:jumlah})+'\n\n' + temuan.map(({n,posisi})=>`• ${n.title || t('Tanpa judul')} — ${posisi.join(', ')}`).join('\n'));
  res.bukti=jejak;
  res.aksi=[];
  for (let urut=0;urut<5;urut++) {
    for (const {n,sumber} of temuan) {
      const x=sumber[urut];
      const judul=n.title || t('Tanpa judul');
      if (x) res.aksi.push({jenis:'lokasi-catatan',target:n.id,sub:x.id,label:`${x.lokasi} · ${judul}`});
      else if (!urut) res.aksi.push({jenis:'buka-catatan',target:n.id,label:t('Buka "{judul}"',{judul})});
      if (res.aksi.length===8) return denganJejakSumberLokal(res,state.notes,null,catatanTerlihat);
    }
  }
  return denganJejakSumberLokal(res,state.notes,null,catatanTerlihat);
}

// Hanya lewati pertanyaan ulang, bukan pergantian topik atau jawaban model.
// Alur tulis memakai kompatibilitas lama hanya untuk riwayat tanpa metadata;
// hasil RAG baru tetap divalidasi terhadap catatan saat ini.
const ulang=/^(?:jadi\s+)?(?:ada(?:\s*(?:ga|gak|nggak|ngga|tidak|kah))?|ketemu(?: ga| gak)?|di mana|dimana|blok berapa|cek lagi)[?!. ]*$/i;
export function konteksCari(riwayat) {
  const r=resolusiPencarianKonteks('Ada ga?',riwayat,{
    notes:state.notes,
    terlihat:catatanTerlihat,
    jenis:'cari',
    kompatibilitas:true,
  });
  if (r.status!=='resolved') return null;
  return {teks:r.teks,id:r.id,terikat:r.terikat};
}
