import { editStruktur } from './edit-struktur.js?v=20261216024527';
import { hapusBlok } from './hapus-blok.js?v=20261216024527';
import { gantiTeks } from './ganti-teks.js?v=20261216024527';
import { saringBaru } from './tambah-natural.js?v=20261216024527';
import { alamat } from './identitas-url.js?v=20261216024527';
import { tingkat } from './pembaca-blok.js?v=20261216024527';
import { makeBlock, plainText } from '../notes/note-model.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';

/* 22.6: satu langkah polos (tambah/ganti/pindah/salin/hapus) di dalam
   gabungan multi-langkah — gerbang yang sama dengan op-loop edit-presisi:
   paragraf persis unik dalam ruang lingkup, posisi tambah meniru
   polaTambah. Isi berkutip tetap milik polaTambah; sisa "kecuali bagian"
   (lindungi) ditolak bersih oleh pasca-cek 22.12 — langkah polos di
   bawah lindungi dicoba gabungkan tanpa suffix dengan penjaga potongan. */
const GALAT_POLOS='Aku belum bisa memastikan semua langkah. Gunakan teks paragraf lengkap dalam tanda kutip dan pastikan lokasinya unik. Belum ada perubahan.';
function langkahPolos(blokAll,awal,akhir,bagian,perintah) {
  const bersih=x=>String(x||'').trim().replace(/^["“]|["”]$/g,'');
  const cari=teks=>{
    const cocok=[];
    for (let i=awal;i<akhir;i++) if (blokAll[i]?.type==='paragraph' && blokAll[i].content===esc(teks)) cocok.push(i);
    return cocok.length===1?cocok[0]:-1;
  };
  let m;
  if ((m=perintah.match(/^(tambahkan|catat|sisipkan)\s+(.+?)(?:\s+di\s+(awal|akhir))?\s*[.,]?$/i)) && !m[2].includes('"')) {
    const teks=bersih(m[2]);
    if (!teks) return null;
    let i=akhir;
    if (m[3]?.toLowerCase()==='awal') i=awal;
    else if (bagian) { i=awal; while (i<akhir && !tingkat(blokAll[i])) i++; }
    return {hasil:[...blokAll.slice(0,i),makeBlock({type:'paragraph',content:esc(teks)}),...blokAll.slice(i)],
      rincian:[`+ #${i} · ${teks.slice(0,80)}`],jumlah:1};
  }
  if ((m=perintah.match(/^(ubah|ganti)\s+(?:(?:baris|paragraf)\s+)?(.+?)\s+(?:menjadi|jadi|dengan)\s+(.+?)\s*[.,]?$/i))) {
    const dari=bersih(m[2]), ke=bersih(m[3]);
    if (!dari || !ke) return null;
    /* 22.12: suffix lindungi yang disematkan gabungkan ("… kecuali
       bagian \"X\"") tidak pernah boleh tertelan sebagai isi langkah —
       anggap tak cocok; jalur polos tanpa suffix (dengan penjaga
       bagian) menanganinya. */
    if (/kecuali bagian\s+"/i.test(ke) || /kecuali bagian\s+"/i.test(dari)) return null;
    const i=cari(dari);
    if (i<0) return {galat:GALAT_POLOS};
    const hasil=blokAll.slice(); hasil[i]={...blokAll[i],content:esc(ke)};
    return {hasil,rincian:[`#${i} × 1 · “${dari.slice(0,40)}” → “${ke.slice(0,40)}”`],jumlah:1};
  }
  if ((m=perintah.match(/^pindahkan\s+(.+?)\s+ke\s+(atas|bawah)\s*[.,]?$/i))) {
    const teks=bersih(m[1]);
    if (/kecuali bagian\s+"/i.test(teks)) return null;
    const i=cari(teks);
    if (i<0) return {galat:GALAT_POLOS};
    const hasil=blokAll.slice(), [dipindah]=hasil.splice(i,1);
    const tujuan=m[2].toLowerCase()==='atas'?awal:akhir-1;
    hasil.splice(tujuan,0,dipindah);
    return {hasil,rincian:[`#${i} → ${tujuan} · ${teks.slice(0,80)}`],jumlah:1};
  }
  if ((m=perintah.match(/^(salin|duplikatkan|duplikat)\s+(?:baris\s+|paragraf\s+)?(.+?)\s*[.,]?$/i))) {
    const teks=bersih(m[2]);
    if (/kecuali bagian\s+"/i.test(teks)) return null;
    const i=cari(teks);
    if (i<0) return {galat:GALAT_POLOS};
    const src=blokAll[i];
    return {hasil:[...blokAll.slice(0,i+1),makeBlock({type:src.type,content:src.content,meta:src.meta?JSON.parse(JSON.stringify(src.meta)):undefined}),...blokAll.slice(i+1)],
      rincian:[`+ #${i+1} · ${teks.slice(0,80)}`],jumlah:1};
  }
  if ((m=perintah.match(/^hapus\s+(?:baris\s+|paragraf\s+)?(.+?)\s*[.,]?$/i))) {
    const teks=bersih(m[1]);
    if (/kecuali bagian\s+"/i.test(teks)) return null;
    const i=cari(teks);
    if (i<0) return {galat:GALAT_POLOS};
    const hasil=blokAll.filter((_,j)=>j!==i);
    if (!hasil.length) return {galat:'Tidak bisa menghapus seluruh isi catatan sekaligus.'};
    return {hasil,rincian:[`− #${i} · ${teks.slice(0,80)}`],jumlah:1};
  }
  return null;
}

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
    /* 22.12: nama bagian boleh berkutip atau polos — nama polos adalah
       sisa segmen langkah yang sudah terpisah per langkah, tak ambigu. */
    const m=x.match(/^lindungi bagian "([^"\n]+)"[.!]?$/i) || x.match(/^lindungi bagian ([^"\n]+?)[.!]?$/i);
    if (!m) { langkah.push(x); continue; }
    const nama=m[1].trim();
    const cocok=n.blocks.slice(awal,akhir).filter(b=>tingkat(b) && plainText({blocks:[b]}).trim()===nama);
    if (cocok.length!==1) return {galat:'Bagian pengecualian tidak ditemukan atau tidak unik.'};
    lindungi.push(nama);
  }
  if (!langkah.length) return salah;
  /* 22.12: potongan persis tiap bagian yang dilindungi pada sebuah draf.
     Penjaga langkah polos membandingkan potongan sebelum/sesudah operasi:
     berubah sedikit pun (termasuk sisipan di dalamnya) menolak seluruh
     rencana — atomik sama seperti jalur berkutip. */
  const potonganLindungi=bAll=>{
    const pot=[];
    for (const nama of lindungi) {
      const idx=bAll.findIndex(b=>tingkat(b) && plainText({blocks:[b]}).trim()===nama);
      if (idx<0) { pot.push('∅'); continue; }
      const lvl=tingkat(bAll[idx]);
      let akhirS=idx+1;
      while (akhirS<bAll.length) { const lv=tingkat(bAll[akhirS]); if (lv && lv<=lvl) break; akhirS++; }
      pot.push(JSON.stringify(bAll.slice(idx,akhirS)));
    }
    return pot.join('\n');
  };
  let berubah;
  for (let instruksi of langkah) {
    const sebelumnya=berubah;
    berubah=false;
    akhir=hasil.length-ekor;
    /* 22.9: langkah bersyarat menerima langkah yang dapat dieksekusi
       parser mana pun (berkutip atau polos); semua parser murni terhadap
       draf sehingga validasi ini tidak mengubah hasil apa pun. */
    const bisaJalan=x=>polaTambah.test(x)||!!editStruktur(hasil,awal,akhir,x)||!!hapusBlok(hasil,awal,akhir,x)||!!gantiTeks(hasil,awal,akhir,x)||!!langkahPolos(hasil,awal,akhir,bagian,x);
    const lanjut=instruksi.match(/^jika langkah tadi (berhasil|dilewati),? (.+)$/i);
    if (lanjut) {
      if (sebelumnya===undefined || !bisaJalan(lanjut[2].trim())) return salah;
      if (sebelumnya!==(lanjut[1].toLowerCase()==='berhasil')) {
        rincian.push(t('Syarat tidak terpenuhi, dilewati.'));
        continue;
      }
      instruksi=lanjut[2];
    }
    akhir=hasil.length-ekor;
    /* 22.9: target syarat boleh polos — dibatasi koma/maka + verba langkah
       berikutnya agar target multi-kata tidak terpotong di kata pertama. */
    const kondisiKuot=instruksi.match(/^(?:jika|kalau) (ada|belum ada|tidak ada) "([^"\n]+)"(?:,| maka)?\s+(.+)$/i);
    const kondisiPolos=!kondisiKuot && instruksi.match(/^(?:jika|kalau) (ada|belum ada|tidak ada) ([^"\n]+?)(?:,\s*|\s+maka\s+|\s+)(?=(?:tambahkan|catat|sisipkan|hapus|ubah|ganti|centang|buka|tebalkan|miringkan|garisbawahi|coret|sorot|warnai|pindahkan|salin|duplikatkan|duplikat)\b)(.+)$/i);
    const kondisi=kondisiKuot||kondisiPolos;
    if (kondisi) {
      /* 22.9: pemisah cabang pada frasa "jika tidak" tanpa syarat verba
         sesudahnya — cabang tak dikenal harus gagal validasi, bukan tertelan
         sebagai isi langkah pertama. Paritas kutip tetap melindungi teks
         berkutip yang mengandung frasa itu. */
      const opsi=kondisi[3].split(/,?\s+jika tidak,?\s+(?=(?:[^"]*"[^"]*")*[^"]*$)/i);
      if (opsi.length>2 || !opsi.every(x=>bisaJalan(x.trim()))) return salah;
      const isi=kondisi[2].trim(), link=/^https?:\/\//i.test(isi);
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
      const instruksiDasar=instruksi;
      if (lindungi.length) {
        instruksi=instruksi.replace(/[.!]$/,'')+lindungi.map(x=>` kecuali bagian "${x}"`).join('');
      }
      let op=struktur || hapusBlok(hasil,awal,akhir,instruksi) || gantiTeks(hasil,awal,akhir,instruksi) || langkahPolos(hasil,awal,akhir,bagian,instruksi);
      /* 22.12: langkah POLOS di bawah lindungi — parser polos tidak
         memahami suffix kecuali (langkahPolos kini menolak bentuk
         bersuffix secara bersih), jadi coba bentuk tanpa suffix dan
         jaga potongan bagian yang dilindungi tetap utuh. Langkah
         berkutip tidak pernah masuk sini: semantik kecuali-nya milik
         parsernya sendiri (hapusBlok/gantiTeks memisahkan suffix). */
      if (lindungi.length && (!op || op.galat) && !instruksiDasar.includes('"')) {
        if (editStruktur(hasil,awal,akhir,instruksiDasar)) return salah;
        const opPolos=hapusBlok(hasil,awal,akhir,instruksiDasar) || gantiTeks(hasil,awal,akhir,instruksiDasar) || langkahPolos(hasil,awal,akhir,bagian,instruksiDasar);
        if (opPolos && !opPolos.galat) {
          if (potonganLindungi(opPolos.hasil)!==potonganLindungi(hasil)) return {galat:'Perubahan menyentuh bagian yang dilindungi.'};
          op=opPolos;
        } else if (opPolos?.galat) op=opPolos;
      }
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
