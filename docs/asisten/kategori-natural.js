import { alamat, polaUrl, tanpaPembungkus } from './identitas-url.js?v=20261216024527';
import { bidangTautan } from './pembaca-blok.js?v=20261216024527';
import { plainText } from '../notes/note-model.js?v=20261216024527';

const normal=s=>s.normalize('NFC').toLowerCase().trim().replace(/\s+/g,' ');
const label=s=>normal(s).replace(/^[\s\p{Extended_Pictographic}\uFE0F━─═_*#|•:【\[«—–-]+|[\s\p{Extended_Pictographic}\uFE0F━─═_*#|•:】\]»—–-]+$/gu,'').trim();
const kataAksi=/^(?:catat(?:kan|in)?|simpan(?:kan|in)?|tambah(?:kan|in)?|masuk(?:kan|in)|sisip(?:kan|in)|taruh|taro|letakkan|tempel(?:kan|in)?)\s+/i;
const gagal={galat:'Aku perlu satu tautan dari pesanmu dan satu catatan tujuan. Sebutkan tautan serta judul catatannya.'};
const posisiGagal={galat:'Sebutkan satu kategori dan posisi yang jelas, misalnya: catat itu di paling bawah kategori Adult.'};

// Hanya pengguna dapat menentukan isi. Balasan model tidak pernah menjadi sumber URL.
function rujukan(riwayat,urutan) {
  let id;
  for (const p of riwayat.slice(-10).reverse()) {
    const peran=p.peran||p.role;
    if (peran==='assistant') {
      if (p.konfirmasi || p.sumber==='aksi') return null;
      if (p.sumber==='rag' && p.bukti?.jenis==='cari') {
        const target=p.aksi?.[0]?.target;
        if (!target || p.bukti.catatan!==1 || (id && id!==target)) return null;
        id=target;
      }
      continue;
    }
    if (peran!=='user') return null;
    const teks=String(p.teks||p.content||'').trim();
    const links=teks.match(polaUrl)||[];
    if (links.length) {
      const index=urutan==='terakhir'?links.length-1:urutan==='kedua'?1:0;
      if ((!urutan && links.length!==1) || !links[index] || /\b(?:jangan|batal|bukan)\b/i.test(teks)) return null;
      const judul=teks.match(/\b(?:catatan|koleksi)\s+[“"]([^”"\n]+)[”"]/i)?.[1];
      return {link:tanpaPembungkus(links[index]),id,judul};
    }
    if (!/^(?:jadi )?(?:ada(?: (?:ga|gak|nggak|tidak))?|di mana|dimana|ketemu(?: gak| ga)?|cek lagi|blok berapa|yang tadi|iya|oke|ok|belum ada)[?!., ]*$/i.test(teks)) return null;
  }
  return null;
}

export function kategoriNatural(pesan,riwayat=[],konteks) {
  let s=pesan.replace(/[“”]/g,'"').replace(/^(?:(?:tolong|coba|bantu|dong) )+/i,'');
  if (!kataAksi.test(s) || !/\b(?:kategori|bagian|section)\b/i.test(s.replace(/"[^"]*"/g,''))) return null;
  s=s.replace(kataAksi,'').replace(/^(?:link|tautan|url)(?: pixiv)?\s+/i,'');
  const acuan=s.match(/^(https?:\/\/[^\s"<>]+|(?:yang )?(?:ini|itu|tadi|sebelumnya|barusan|baru saja|pertama|kedua|terakhir)(?: (?:aku |ku|saya )?(?:kirim|kasih|sebut)(?:kan)?)?)\s+/i);
  if (!acuan) return /^"/.test(s)?null:gagal;
  const r=/^https?:/i.test(acuan[1])?{link:acuan[1]}:rujukan(riwayat,normal(acuan[1]).match(/pertama|kedua|terakhir/)?.[0]);
  if (!r || !alamat(r.link) || r.link.length>4000) return gagal;
  s=s.slice(acuan[0].length).trim().replace(/(?:,? (?:ya|dong|aja))?[.!]?$/i,'');
  const tujuan=s.match(/(?:^|\s)(?:ke |di |pada )?(?:catatan|koleksi) (?:"([^"\n]+)"|(pixiv)\b|(?:yang )?(?:tadi|itu|ini)\b)/i);
  if (tujuan) s=s.replace(tujuan[0],' ').trim();
  const eksplisit=tujuan?.[1]||tujuan?.[2];
  if (!eksplisit && konteks?.id && r.id && konteks.id!==r.id) return gagal;
  const id=eksplisit?null:r.id||konteks?.id;
  const judul=tujuan?.[1]||(!eksplisit && !id && r.judul);
  const pixiv=!judul && !id && (!!tujuan?.[2] || /^pixiv(?:-karya)?:/.test(alamat(r.link)));
  if (!id && !judul && !pixiv) return gagal;
  const format=/,? (?:ikuti|samakan|samain) format(?:nya)?(?: seperti (?:sebelumnya|yang lain))?$/i.test(s);
  s=s.replace(/,? (?:ikuti|samakan|samain) format(?:nya)?(?: seperti (?:sebelumnya|yang lain))?$/i,'')
    .replace(/,? (?:jangan (?:dobel|duplikat)|(?:kalau|jika|kalo) (?:belum|blm) ada)$/i,'');
  const nama=s.match(/\b(?:kategori|bagian|section)\s+(?!paling |atas |bawah |awal |akhir )(?:(?:yang )?bernama )?(?:"([^"\n]+)"|([\p{L}\p{N}_-]+))/iu);
  if (!nama) return posisiGagal;
  const bagian=nama[1]||nama[2];
  const pos=normal(s.replace(nama[0],' ')).replace(/^(?:ke|di|pada)\b\s*/,'').replace(/\s+(?:di|dari|pada)$/,'').replace(/^bagian /,'').replace(/^(?:di|ke) /,'');
  let tempat;
  if (/^(?:(?:paling )?(?:bawah|akhir|belakang)|(?:setelah|sesudah|habis|abis) (?:link|entri|tautan) terakhir|sebelum kategori berikutnya)?$/.test(pos)) tempat='akhir';
  else if (/^(?:(?:paling )?(?:atas|awal|depan)|sebelum (?:link|entri|tautan) pertama)$/.test(pos)) tempat='awal';
  else return posisiGagal;
  return {id,judul,pixiv,bagian,daftar:[r.link],link:true,unik:true,format,natural:true,tempat,
    aksi:`tambahkan di ${tempat}: isi "${r.link}"`};
}

// Label polos hanya diterima bila diikuti deretan tautan; jangan melompati teks asing.
export function posisiKategori(blocks,nama,tempat) {
  const cari=label(nama), cocok=[];
  if (!cari) return null;
  for (const [i,b] of blocks.entries()) {
    if (!['heading','paragraph','p'].includes(b?.type) || /<a\s/i.test(b.content)) continue;
    if (label(plainText({blocks:[b]}))===cari) cocok.push(i);
  }
  if (cocok.length!==1) return null;
  const awal=cocok[0], entri=[];
  for (let i=awal+1;i<blocks.length;i++) {
    const b=blocks[i];
    if (!['paragraph','p','bullet','ordered-list','todo'].includes(b?.type)) break;
    if (!plainText({blocks:[b]}).trim() && !/<a\s/i.test(b.content)) continue;
    if (![...bidangTautan(b)].some(x=>x.teks.match(polaUrl)?.some(alamat))) break;
    entri.push(i);
  }
  if (!entri.length) return blocks[awal].type==='heading'?{indeks:awal+1}:null;
  const atas=tempat==='awal';
  const acuan=atas?entri[0]:entri.at(-1);
  return {indeks:acuan+(atas?0:1),contoh:blocks[acuan]};
}
