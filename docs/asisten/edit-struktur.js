import { editTautan } from './edit-tautan.js?v=20261216024527';
import { editTabel } from './edit-tabel.js?v=20261216024527';
import { plainText } from '../notes/note-model.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';

const tipe={paragraf:'paragraph',poin:'bullet',nomor:'ordered-list',checklist:'todo',callout:'callout'};
export function editStruktur(blok,awal,akhir,instruksi) {
  const tabel=editTabel(blok,awal,akhir,instruksi) || editTautan(blok,awal,akhir,instruksi);
  if (tabel) return tabel;
  /* 22.7: ringkasan & teks baru lipat boleh berkutip atau polos. */
  const lipat=instruksi.match(/^ubah (judul|isi|status) lipat (?:"([^"\n]+)"|([^"\n]+?))\s+menjadi\s+(?:"([^"\n]+)"|(.+?))[.]?$/i);
  if (lipat) {
    const dariLipat=lipat[2]??lipat[3].trim();
    const keMentah=(lipat[4]??lipat[5]).trim();
    const keLipat=lipat[4]?keMentah:keMentah.replace(/[.]$/,'');
    const indeks=[];
    for (let j=awal;j<akhir;j++) if (blok[j].type==='toggle' && blok[j].meta?.summary===dariLipat) indeks.push(j);
    const gagal={galat:'Pilih bagian lipat unik dengan isi polos atau status buka/tutup.'};
    if (indeks.length!==1 || !keLipat.trim()) return gagal;
    const i=indeks[0], b=blok[i], hasil=blok.slice();
    const meta={...b.meta};
    const jenis=lipat[1].toLowerCase();
    if (jenis==='judul') {
      if (blok.some(x=>x.type==='toggle' && x.meta?.summary===keLipat)) return gagal;
      meta.summary=keLipat;
    } else if (jenis==='status') {
      if (!/^(buka|tutup)$/i.test(keLipat)) return gagal;
      meta.open=keLipat.toLowerCase()==='buka';
    } else if (/[<>]/.test(b.content)) return gagal;
    hasil[i]={...b,meta,content:jenis==='isi'?esc(keLipat):b.content};
    return {hasil,rincian:[`#${i} · ${instruksi}`]};
  }
  /* 22.7: target judul/tugas/daftar boleh berkutip atau polos; koalesens
     satu titik — pemeriksaan keunikan & status di bawah tidak berubah. */
  const judul=instruksi.match(/^(?:ubah|ganti) (?:judul bagian|heading) (?:"([^"\n]+)"|([^"\n]+?))\s+menjadi\s+(?:"([^"\n]+)"|(.+?))[.]?$/i);
  const tugas=instruksi.match(/^(centang|buka centang)(?:\s+(?:tugas|checklist|poin))?\s+(?:"([^"\n]+)"|(.+?))[.]?$/i);
  const daftar=instruksi.match(/^(?:ubah|ganti) (paragraf|poin|nomor|callout) (?:"([^"\n]+)"|([^"\n]+?))\s+menjadi\s+(paragraf|poin|nomor|checklist|callout)[.]?$/i);
  if (!judul && !tugas && !daftar) return null;
  const judulDari=judul?(judul[1]??judul[2].trim()):null;
  const judulBaru=judul?(judul[3]??judul[4].trim().replace(/[.]$/,'')):null;
  const tugasDari=tugas?(tugas[2]??tugas[3].trim().replace(/[.]$/,'')):null;
  const daftarDari=daftar?(daftar[2]??daftar[3].trim()):null;
  const lama=judul?'heading':tugas?'todo':tipe[daftar[1].toLowerCase()];
  const cari=judulDari??tugasDari??daftarDari;
  const cocok=[];
  for (let i=awal;i<akhir;i++) {
    if (blok[i].type===lama && plainText({blocks:[blok[i]]}).trim()===cari) cocok.push(i);
  }
  if (cocok.length!==1) return {galat:'Pilih satu blok dengan teks lengkap yang unik.'};
  const i=cocok[0], b=blok[i];
  const hasil=blok.slice();
  const meta={...b.meta};
  if (judul) {
    if (!judulBaru.trim() || /[<>]/.test(b.content) || blok.some(x=>x.type==='heading' && plainText({blocks:[x]}).trim().toLowerCase()===judulBaru.trim().toLowerCase())) {
      return {galat:'Gunakan judul baru yang unik dan heading teks biasa.'};
    }
    hasil[i]={...b,content:esc(judulBaru)};
  } else if (tugas) {
    const checked=tugas[1].toLowerCase()==='centang';
    if (checked===!!meta.checked) return {galat:'Status tugas sudah sesuai.'};
    meta.checked=checked;
    if (checked) meta.done=Date.now();
    else delete meta.done;
    hasil[i]={...b,meta};
  } else {
    const type=tipe[daftar[4].toLowerCase()];
    if (type==='todo') meta.checked=false;
    hasil[i]={...b,type,meta};
  }
  return {hasil,rincian:[`#${i} · ${instruksi}`]};
}
