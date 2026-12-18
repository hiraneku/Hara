import { hapusBlok } from './hapus-blok.js?v=20261216024527';
import { gantiTeks } from './ganti-teks.js?v=20261216024527';
import { saringBaru } from './tambah-natural.js?v=20261216024527';
import { alamat } from './verifikasi-catatan.js?v=20261216024527';
import { tingkat } from './pembaca-blok.js?v=20261216024527';
import { makeBlock } from '../notes/note-model.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';

// Indeks mengacu pada draf langkah ini. Ekor di luar bagian selalu tetap.
export function gabungkan(n,awal,akhir,bagian,baris) {
  const ekor=n.blocks.length-akhir;
  const rincian=[];
  let hasil=n.blocks, jumlah=0;
  const batas={galat:'Terlalu banyak perubahan. Pilih bagian yang lebih kecil.'};
  if (baris.length>10) return batas;
  for (const instruksi of baris) {
    akhir=hasil.length-ekor;
    const sisip=instruksi.match(/^(?:tambahkan|catat|sisipkan)\s+(?:(poin|checklist|isi)\s+)?"([^"\n]+)"(?: di (awal|akhir))?( kalau belum ada| jika belum ada| jangan dobel)?[.!]?$/i);
    if (sisip) {
      const [,jenis,isi,posisi,syarat]=sisip;
      const link=/^https?:\/\//i.test(isi);
      if (!isi.trim() || (link && (!alamat(isi)||/\s/.test(isi)))) return {galat:'Aku belum memahami semua ketentuannya. Belum ada perubahan.'};
      if ((syarat||link) && !saringBaru({blocks:hasil},{daftar:[isi],link}).length) {
        rincian.push(t('Sudah ada, dilewati: {isi}',{isi}));
        continue;
      }
      let i=akhir;
      if (posisi?.toLowerCase()==='awal') i=awal;
      else if (bagian) {
        i=awal;
        while (i<akhir && !tingkat(hasil[i])) i++;
      }
      const type=({poin:'bullet',checklist:'todo'})[jenis?.toLowerCase()] || 'paragraph';
      const blok=makeBlock({type,content:esc(isi)});
      hasil=[...hasil.slice(0,i),blok,...hasil.slice(i)];
      rincian.push(`+ #${i} · ${type==='todo'?'☐ ':type==='bullet'?'• ':''}${isi}`);
      jumlah++;
    } else {
      const op=hapusBlok(hasil,awal,akhir,instruksi) || gantiTeks(hasil,awal,akhir,instruksi);
      if (!op) return {galat:'Aku belum memahami semua ketentuannya. Belum ada perubahan.'};
      if (op.galat) return op;
      jumlah+=op.jumlah ?? op.rincian.length;
      hasil=op.hasil;
      rincian.push(op.rincian.join('\n'));
    }
    if (jumlah>100) return batas;
  }
  return {hasil,rincian,jumlah};
}
