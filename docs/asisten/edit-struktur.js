import { editTabel } from './edit-tabel.js?v=20261216024527';
import { plainText } from '../notes/note-model.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';

const tipe={paragraf:'paragraph',poin:'bullet',nomor:'ordered-list',checklist:'todo',callout:'callout'};
export function editStruktur(blok,awal,akhir,instruksi) {
  const tabel=editTabel(blok,awal,akhir,instruksi);
  if (tabel) return tabel;
  const judul=instruksi.match(/^(?:ubah|ganti) (?:judul bagian|heading) "([^"\n]+)" menjadi "([^"\n]+)"[.]?$/i);
  const tugas=instruksi.match(/^(centang|buka centang) "([^"\n]+)"[.]?$/i);
  const daftar=instruksi.match(/^ubah (paragraf|poin|nomor|callout) "([^"\n]+)" menjadi (paragraf|poin|nomor|checklist|callout)[.]?$/i);
  if (!judul && !tugas && !daftar) return null;
  const lama=judul?'heading':tugas?'todo':tipe[daftar[1].toLowerCase()];
  const cari=judul?.[1]??tugas?.[2]??daftar[2];
  const cocok=[];
  for (let i=awal;i<akhir;i++) {
    if (blok[i].type===lama && plainText({blocks:[blok[i]]}).trim()===cari) cocok.push(i);
  }
  if (cocok.length!==1) return {galat:'Pilih satu blok dengan teks lengkap yang unik.'};
  const i=cocok[0], b=blok[i];
  const hasil=blok.slice();
  const meta={...b.meta};
  if (judul) {
    if (!judul[2].trim() || /[<>]/.test(b.content) || blok.some(x=>x.type==='heading' && plainText({blocks:[x]}).trim().toLowerCase()===judul[2].trim().toLowerCase())) {
      return {galat:'Gunakan judul baru yang unik dan heading teks biasa.'};
    }
    hasil[i]={...b,content:esc(judul[2])};
  } else if (tugas) {
    const checked=tugas[1].toLowerCase()==='centang';
    if (checked===!!meta.checked) return {galat:'Status tugas sudah sesuai.'};
    meta.checked=checked;
    if (checked) meta.done=Date.now();
    else delete meta.done;
    hasil[i]={...b,meta};
  } else {
    const type=tipe[daftar[3].toLowerCase()];
    if (type==='todo') meta.checked=false;
    hasil[i]={...b,type,meta};
  }
  return {hasil,rincian:[`#${i} · ${instruksi}`]};
}
