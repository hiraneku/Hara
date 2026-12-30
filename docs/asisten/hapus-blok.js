import { tingkat } from './pembaca-blok.js?v=20261216024527';
import { pengecualian } from './ganti-teks.js?v=20261216024527';
import { plainText } from '../notes/note-model.js?v=20261216024527';

// Bersihkan hanya entri mandiri, bukan media, referensi, tugas terjadwal atau blok kaya.
function sederhana(b) {
  const aman=b.type==='todo'?['checked','done']:[];
  return Object.keys(b.meta||{}).every(k=>aman.includes(k)) &&
    !/<(?!br\s*\/?>)|\[\[|(?:^|\s)#\S/i.test(b.content||'');
}

export function hapusBlok(blok,awal,akhir,perintah) {
  const [utama,...kecuali]=perintah.split(/,?\s+kecuali bagian\s+(?="[^"\n]+"(?:,?\s+kecuali bagian |[.!]?$))/i);
  const op=utama.match(/^hapus (?:semua )?(checklist (?:yang )?(?:sudah )?selesai|paragraf kosong|(?:paragraf|poin) duplikat|paragraf (?:yang )?mengandung "([^"\n]+)"|(checklist|tugas|poin|baris))[.!]?$/i);
  if (!op) return null;
  const skip=pengecualian(blok,awal,akhir,kecuali);
  if (skip.galat) return skip;
  const mode=op[1].toLowerCase();
  const tipe=/^(checklist|tugas)/.test(mode)?'todo':/^poin/.test(mode)?'bullet':'paragraph';
  const hapus=new Set(), terlihat=new Set(), rincian=[];
  for (let i=awal;i<akhir;i++) {
    const b=blok[i];
    if (tingkat(b)) terlihat.clear();
    if (skip.has(i) || b.type!==tipe || !sederhana(b)) continue;
    const teks=plainText({blocks:[b]}).trim();
    if (!mode.endsWith('duplikat') && /(?:https?:\/\/|www\.)/i.test(teks)) continue;
    if (op[3]) {
      /* 22.4: hapus semua <tipe> polos — semua blok sederhana bertipe itu
         dalam ruang lingkup; daftar persisnya tetap tampil di pratinjau. */
    } else if (tipe==='todo') {
      if (b.meta?.checked!==true) continue;
    } else if (mode.endsWith('duplikat')) {
      if (!teks || !terlihat.has(b.content)) { terlihat.add(b.content); continue; }
    } else if (op[2]) {
      if (!op[2].trim() || !teks.includes(op[2])) continue;
    } else if (!/^(?:\s|&nbsp;|<br\s*\/?>)*$/i.test(b.content)) continue;
    hapus.add(i);
    if (hapus.size>100) return {galat:'Terlalu banyak perubahan. Pilih bagian yang lebih kecil.'};
    rincian.push(`− #${i} · ${teks.slice(0,80)}${teks.length>80?'…':''}`);
  }
  if (!hapus.size) return {galat:'Tidak ada blok sederhana yang cocok dan aman dihapus.'};
  const hasil=blok.filter((_,i)=>!hapus.has(i));
  if (!hasil.length) return {galat:'Tidak bisa menghapus seluruh isi catatan sekaligus.'};
  return {hasil,rincian};
}
