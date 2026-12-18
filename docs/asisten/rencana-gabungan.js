import { editStruktur } from './edit-struktur.js?v=20261216024527';
import { hapusBlok } from './hapus-blok.js?v=20261216024527';
import { gantiTeks } from './ganti-teks.js?v=20261216024527';
import { saringBaru } from './tambah-natural.js?v=20261216024527';
import { alamat } from './verifikasi-catatan.js?v=20261216024527';
import { tingkat } from './pembaca-blok.js?v=20261216024527';
import { makeBlock, plainText } from '../notes/note-model.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';

// Indeks mengacu pada draf langkah ini. Ekor di luar bagian selalu tetap.
export function gabungkan(n,awal,akhir,bagian,baris) {
  const ekor=n.blocks.length-akhir;
  const rincian=[];
  let hasil=n.blocks, jumlah=0;
  const batas={galat:'Terlalu banyak perubahan. Pilih bagian yang lebih kecil.'};
  if (baris.length>10) return batas;
  const polaTambah=/^(?:tambahkan|catat|sisipkan)\s+(?:(poin|checklist|isi)\s+)?"([^"\n]+)"(?: di (awal|akhir))?( kalau belum ada| jika belum ada| jangan dobel)?[.!]?$/i;
  const salah={galat:'Aku belum memahami semua ketentuannya. Belum ada perubahan.'};
  const lindungi=[];
  const langkah=[];
  // Kumpulkan larangan lebih dahulu, sekalipun ditulis di akhir.
  for (const x of baris) {
    const m=x.match(/^lindungi bagian "([^"\n]+)"[.!]?$/i);
    if (!m) { langkah.push(x); continue; }
    const nama=m[1];
    const cocok=n.blocks.slice(awal,akhir).filter(b=>tingkat(b) && plainText({blocks:[b]}).trim()===nama);
    if (cocok.length!==1) return {galat:'Bagian pengecualian tidak ditemukan atau tidak unik.'};
    lindungi.push(nama);
  }
  if (!langkah.length) return salah;
  let berubah;
  for (let instruksi of langkah) {
    const sebelumnya=berubah;
    berubah=false;
    const lanjut=instruksi.match(/^jika langkah tadi (berhasil|dilewati),? (.+)$/i);
    if (lanjut) {
      if (sebelumnya===undefined || !polaTambah.test(lanjut[2])) return salah;
      if (sebelumnya!==(lanjut[1].toLowerCase()==='berhasil')) {
        rincian.push(t('Syarat tidak terpenuhi, dilewati.'));
        continue;
      }
      instruksi=lanjut[2];
    }
    akhir=hasil.length-ekor;
    const kondisi=instruksi.match(/^(?:jika|kalau) (ada|belum ada|tidak ada) "([^"\n]+)"(?:,| maka)?\s+(.+)$/i);
    if (kondisi) {
      const opsi=kondisi[3].split(/,?\s+jika tidak,?\s+(?=(?:tambahkan|catat|sisipkan)\b)(?=(?:[^"]*"[^"]*")*[^"]*$)/i);
      if (opsi.length>2 || !opsi.every(x=>polaTambah.test(x))) return salah;
      const isi=kondisi[2], link=/^https?:\/\//i.test(isi);
      if (!isi.trim() || (link && (!alamat(isi)||/\s/.test(isi)))) return salah;
      const ada=!saringBaru({blocks:hasil.slice(awal,akhir)},{daftar:[isi],link}).length;
      instruksi=opsi[ada===(kondisi[1].toLowerCase()==='ada')?0:1];
      if (!instruksi) { rincian.push(t('Syarat tidak terpenuhi, dilewati.')); continue; }
    }
    const banyak=instruksi.match(/^tambahkan (link|tautan) "([^"\n]+)"(?: di (awal|akhir))?$/i);
    const sisip=banyak || instruksi.match(polaTambah);
    if (sisip) {
      const [,jenis,isi,posisi,syarat]=sisip;
      const link=!!banyak || /^https?:\/\//i.test(isi);
      const daftar=banyak?isi.trim().split(/\s+/):[isi];
      if (!isi.trim() || daftar.length>50 || isi.length>4000 ||
          (link && daftar.some(x=>!/^https?:\/\//i.test(x)||!alamat(x)||/[\s<>]/.test(x)))) return salah;
      const baru=(syarat||link)?saringBaru({blocks:hasil},{daftar,link}):daftar;
      if (!baru.length) {
        rincian.push(t('Sudah ada, dilewati: {isi}',{isi}));
        continue;
      }
      let i=akhir;
      if (posisi?.toLowerCase()==='awal') i=awal;
      else if (bagian) {
        i=awal;
        while (i<akhir && !tingkat(hasil[i])) i++;
      }
      // Penambahan di ujung dapat menjadi isi subbagian yang dilindungi.
      const jalur=[];
      for (let j=awal;j<i;j++) {
        const level=tingkat(hasil[j]);
        if (!level) continue;
        while (jalur.length && jalur.at(-1).level>=level) jalur.pop();
        jalur.push({level,nama:plainText({blocks:[hasil[j]]}).trim()});
      }
      if (jalur.some(x=>lindungi.includes(x.nama))) return {galat:'Posisi tujuan berada di bagian yang dilindungi.'};
      const type=banyak?'bullet':({poin:'bullet',checklist:'todo'})[jenis?.toLowerCase()] || 'paragraph';
      const blok=baru.map(x=>makeBlock({type,content:esc(x)}));
      hasil=[...hasil.slice(0,i),...blok,...hasil.slice(i)];
      const detail=baru.map((x,j)=>`+ #${i+j} · ${type==='todo'?'☐ ':type==='bullet'?'• ':''}${x}`);
      if (banyak) detail.unshift(t('Baru: {n} · Dilewati: {d}',{n:baru.length,d:daftar.length-baru.length}));
      rincian.push(detail.join('\n'));
      jumlah+=baru.length;
    } else {
      const struktur=editStruktur(hasil,awal,akhir,instruksi);
      // Jangan abaikan proteksi global pada operasi struktur.
      if (struktur && lindungi.length) return salah;
      if (lindungi.length) {
        instruksi=instruksi.replace(/[.!]$/,'')+lindungi.map(x=>` kecuali bagian "${x}"`).join('');
      }
      const op=struktur || hapusBlok(hasil,awal,akhir,instruksi) || gantiTeks(hasil,awal,akhir,instruksi);
      if (!op) return {galat:'Aku belum memahami semua ketentuannya. Belum ada perubahan.'};
      if (op.galat) return op;
      jumlah+=op.jumlah ?? op.rincian.length;
      hasil=op.hasil;
      rincian.push(op.rincian.join('\n'));
    }
    berubah=true;
    if (jumlah>100) return batas;
  }
  return {hasil,rincian,jumlah};
}
