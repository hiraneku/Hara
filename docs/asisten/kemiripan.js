import { tagCatatan, proyekCatatan } from './filter-catatan.js?v=20261216024527';
import { pilihToken } from './padanan-topik.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';

const umum=new Set('dan atau ini itu yang dari untuk dengan dalam ada saya aku pada tentang adalah catatan tanpa judul the and for with this that from note notes'.split(' '));
export const jejakOrganisasi=n=>JSON.stringify([n.folderId,proyekCatatan(n)]);

// Hanya simpan fitur acuan dan alasan ringkas, bukan indeks seluruh vault.
export function pembanding(pusat,lokasi) {
  const tag=new Set(tagCatatan(pusat)), proyek=new Set(proyekCatatan(pusat));
  const fitur=[];
  for (const [k,r] of lokasi) {
    if (k.includes(':') || k.length>48 || umum.has(k) || !/\p{L}/u.test(k)) continue;
    if (k.length<3 && !/[\p{Script=Han}\p{Script=Katakana}]/u.test(k)) continue;
    fitur.push([k,r.nilai]);
    if (fitur.length===64) break;
  }
  const banding=(n,indeks,arah)=>{
    const alasan=[], dipakai=new Set();
    let skor=0, asli=0, alternatif=0, sub;
    if (arah) {
      skor+=12;
      alasan.push('Wikilink');
      sub=arah.masuk?.sub;
    }
    if (tag.size && tagCatatan(n).some(k=>tag.has(k))) { skor+=8; alasan.push(t('Tag')); }
    if (proyek.size && proyekCatatan(n).some(k=>proyek.has(k))) { skor+=8; alasan.push(t('Proyek')); }
    for (const [k,bobot] of fitur) {
      const target=pilihToken(k,indeks);
      const ref=indeks.get(target);
      if (!ref || dipakai.has(target)) continue;
      dipakai.add(target);
      sub??=ref.sub;
      if (target!==k) { alternatif++; skor+=1; }
      else { asli++; skor+=Math.min(bobot,ref.nilai)+1; }
    }
    if (!alasan.length && asli+alternatif<2 && skor<5) return null;
    if (asli || alternatif) alasan.push(t('Kata sama: {a}, padanan: {b}',{a:asli,b:alternatif}));
    if (pusat.folderId && pusat.folderId===n.folderId) { skor++; alasan.push(t('Folder')); }
    return {n,skor,alasan,sub,lokasi:indeks};
  };
  /* Fitur acuan diekspos untuk penajaman peringkat semantik 19K.14;
     teks alasan hasil di atas tetap menjadi bukti yang ditampilkan. */
  banding.fitur=fitur;
  return banding;
}
