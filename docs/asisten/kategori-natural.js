import { alamat, polaUrl, tanpaPembungkus } from './identitas-url.js?v=20261216024527';
import { bidangTautan } from './pembaca-blok.js?v=20261216024527';
import { plainText } from '../notes/note-model.js?v=20261216024527';

const normal=s=>s.normalize('NFC').toLowerCase().trim().replace(/\s+/g,' ');
const label=s=>normal(s).replace(/^[\s\p{Extended_Pictographic}\uFE0F━─═_*#|•:【\[«—–-]+|[\s\p{Extended_Pictographic}\uFE0F━─═_*#|•:】\]»—–-]+$/gu,'').trim();
const kataAksi=/^(?:catat(?:kan|in)?|simpan(?:kan|in)?|tambah(?:kan|in)?|masuk(?:kan|in)|sisip(?:kan|in)|taruh|taro|letakkan|tempel(?:kan|in)?)\s+/i;
const gagal={galat:'Aku perlu satu tautan dari pesanmu dan satu catatan tujuan. Sebutkan tautan serta judul catatannya.'};
const posisiGagal={galat:'Sebutkan satu kategori dan posisi yang jelas, misalnya: catat itu di paling bawah kategori Adult.'};

// Hanya pengguna dapat menentukan isi. Balasan model tidak pernah menjadi sumber URL.
// Baca ulang satu instruksi lengkap, bukan sekadar kemunculan kata “kategori”.
// Jangan mewarisi target dari percakapan yang dibatalkan atau beralih topik.
function kategoriTerakhir(riwayat) {
  const pesan=riwayat.slice(-10);
  for (let i=pesan.length-1;i>=0;i--) {
    const p=pesan[i], peran=p.peran||p.role;
    if (peran==='assistant') {
      if (p.ok===false || (p.konfirmasi && p.konfirmasi.status!=='disetujui')) return null;
      continue;
    }
    if (peran!=='user') return null;
    const teks=String(p.teks||p.content||'').trim().replace(/^maou[, ]+/i,'');
    if (/^(?:(?:link|tautan) )?(?:ini )?https?:\/\/\S+$/i.test(teks)) continue;
    const aksi=kategoriNatural(teks,pesan.slice(0,i),null,false);
    return aksi?.natural?aksi:null;
  }
  return null;
}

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
      const index=urutan==='terakhir'?links.length-1:urutan?nomor(urutan)-1:0;
      if ((!urutan && links.length!==1) || !links[index] || /\b(?:jangan|batal|bukan)\b/i.test(teks)) return null;
      const judul=teks.match(/\b(?:catatan|koleksi)\s+[“"]([^”"\n]+)[”"]/i)?.[1];
      return {link:tanpaPembungkus(links[index]),id,judul};
    }
    if (!/^(?:jadi )?(?:ada(?: (?:ga|gak|nggak|tidak))?|di mana|dimana|ketemu(?: gak| ga)?|cek lagi|blok berapa|yang tadi|iya|oke|ok|belum ada)[?!., ]*$/i.test(teks)) return null;
  }
  return null;
}

function nomor(s) {
  return ({pertama:1,kedua:2,ketiga:3,keempat:4,kelima:5})[s] ?? Number(s.replace(/^(?:ke[- ]?|nomor )/,''));
}
function posisiRelatif(pos) {
  const m=pos.match(/^(setelah|sesudah|habis|abis|sebelum|di bawah|di atas|bawah|atas) (?:link|tautan|entri|baris) (pertama|kedua|ketiga|keempat|kelima|terakhir|(?:ke[- ]?|nomor )?\d{1,5})$/);
  if (m) return {nomor:m[2]==='terakhir'?-1:nomor(m[2]),sebelum:/atas|sebelum/.test(m[1])};
  const sela=pos.match(/^antara (?:link|tautan|entri|baris) (\d+) (?:dan|sama) (?:(?:link|tautan|entri|baris) )?(\d+)$/);
  if (sela && Number(sela[2])===Number(sela[1])+1) return {nomor:Number(sela[2]),sebelum:true};
  return null;
}

export function kategoriNatural(pesan,riwayat=[],konteks,warisi=true) {
  let s=pesan.trim().replace(/[“”]/g,'"').replace(/^(?:(?:tolong|coba|bantu|dong|boleh|bisa nggak|bisa gak|bisa|mohon|bantuin) )+/i,'')
    .replace(/^(?:(?:kak|mbak|mas|bro|bos|sis|maou)[,.:;\s]+)+/i,'');
  // Susun ulang "link ini mau aku taruh ..." menjadi perintah standar tanpa menebak posisi.
  const depan=s.match(/^(?:link|tautan|url)\s+(ini|tadi|tersebut)\b(.*)$/i);
  if (depan) {
    const aksi=depan[2].match(/\b(?:taruh|taro|simpan(?:kan|in)?|catat(?:kan|in)?|masuk(?:kan|in)|tambah(?:kan|in)?|sisip(?:kan|in)?|letakkan|tempel(?:kan|in)?)\b/i);
    if (aksi && /\b(?:kategori|bagian|section)\b/i.test(depan[2])) {
      const sisa=(depan[2].slice(0,aksi.index)+depan[2].slice(aksi.index+aksi[0].length))
        .replace(/^(?:\s*(?:mau|ingin|akan|dulu|lagi)?\s*(?:aku|saya|ku)\s*)+/i,' ').trim();
      s=`${aksi[0]} ${depan[1]} ${sisa}`.trim();
    }
  }
  // Tautan polos setelah instruksi kategori yang belum punya tautan: gabungkan.
  const polos=s.match(/^(?:(?:link|tautan|url)\s+)?(https?:\/\/\S+)$/i);
  if (polos && (polos[1].match(polaUrl)||[]).length===1 && alamat(polos[1])) {
    for (const p of riwayat.slice(-8).reverse()) {
      const peran=p.peran||p.role;
      if (peran==='assistant') {
        if (p.konfirmasi && p.konfirmasi.status!=='disetujui') return null;
        continue;
      }
      if (peran!=='user') return null;
      const teks=String(p.teks||p.content||'').trim().replace(/^maou[, ]+/i,'')
        .replace(/^(?:(?:tolong|coba|bantu|dong|boleh|mohon) )+/i,'');
      if (polaUrl.test(teks)) return null;
      if (!kataAksi.test(teks) || !/\b(?:kategori|bagian|section)\b/i.test(teks.replace(/"[^"]*"/g,''))) return null;
      const hasil=kategoriNatural(teks.replace(kataAksi,m=>m+polos[1]+' '),riwayat,konteks,false);
      return hasil?.natural?hasil:null;
    }
    return null;
  }
  const ulang=s.match(/^(?:lakukan|kerjakan|ulangi)(?: hal yang sama)? (?:seperti|kayak) (?:tadi|sebelumnya)(?: (?:untuk|buat) (?:(?:link|tautan) )?(ini|https?:\/\/\S+))?[.!?]*$/i);
  if (ulang) {
    if (!warisi) return posisiGagal;
    const dulu=kategoriTerakhir(riwayat);
    const baru=ulang[1] && /^https?:/i.test(ulang[1]);
    const terakhir=riwayat.slice(-10).reverse().find(p=>(p.peran||p.role)==='user');
    const isi=String(terakhir?.teks||terakhir?.content||'').trim();
    if (!baru && !/^(?:(?:link|tautan) )?(?:ini )?https?:\/\/\S+$/i.test(isi)) return gagal;
    const sumber=baru?tanpaPembungkus(ulang[1]):rujukan(riwayat)?.link;
    if (!dulu || !sumber || (sumber.match(polaUrl)||[]).length!==1 || !alamat(sumber) || sumber.length>4000 || alamat(sumber)===alamat(dulu.daftar[0])) return gagal;
    if (konteks?.id && konteks.id!==dulu.id) return gagal;
    if (dulu.pixiv && !/^pixiv(?:-karya)?:/.test(alamat(sumber))) return gagal;
    return {...dulu,daftar:[sumber],aksi:`tambahkan di ${dulu.tempat==='awal'?'awal':'akhir'}: isi "${sumber}"`};
  }
  s=s.replace(/^(?:kalau|kalo|jika) (?:belum|blm) ada[, ]+/i,'');
  s=s.replace(/\b(?:di situ|disitu|ke situ|kesitu|di sana|di tempat yang sama)\b$/i,'di kategori yang sama');
  if (!kataAksi.test(s) || !/\b(?:kategori|bagian|section)\b/i.test(s.replace(/"[^"]*"/g,''))) return null;
  s=s.replace(kataAksi,'').replace(/^(?:link|tautan|url)(?: pixiv)?\s+/i,'');
  s=s.replace(/^(?:itu|ini) yang (?:tadi|barusan) /i,'yang tadi ').replace(/^yang baru aku kirim /i,'yang barusan aku kirim ');
  if (/^(?:ke|di|pada)\s/i.test(s)) s='itu '+s;
  s=s.replace(/^yang (?:aku|saya) (?:kirim|kasih) (?:tadi|barusan) /i,'yang tadi ')
    .replace(/^(?:tersebut|tadi itu) /i,'itu ');
  s=s.replace(/^(?:yang )?(?:baru saja|barusan|tadi) (?:aku|saya|ku) ?(?:bagikan|kirimkan|share|kasih) /i,'yang tadi ')
    .replace(/^yang (?:baru saja|barusan) (?:kukirim|aku kirim|saya kirim) /i,'yang tadi ');
  const ekor=s.match(/^(.+?)\s*[:\-–]\s*(https?:\/\/\S+)\s*$/i);
  if (ekor && !/^https?:/i.test(s) && /\b(?:kategori|bagian|section)\b/i.test(ekor[1])) s=`${ekor[2]} ${ekor[1]}`;
  const acuan=s.match(/^(https?:\/\/[^\s"<>]+|(?:yang )?(?:ini|itu|tadi|sebelumnya|barusan|baru saja|pertama|kedua|ketiga|keempat|kelima|terakhir|(?:ke[- ]?|nomor )?\d{1,5})(?: (?:aku |ku|saya )?(?:kirim|kasih|sebut)(?:kan)?)?)\s+/i);
  if (!acuan) return /^"/.test(s)?null:gagal;
  const r=/^https?:/i.test(acuan[1])?{link:acuan[1]}:rujukan(riwayat,normal(acuan[1]).match(/pertama|kedua|ketiga|keempat|kelima|terakhir|(?:ke[- ]?|nomor )?\d{1,5}/)?.[0]);
  if (!r || !alamat(r.link) || r.link.length>4000) return gagal;
  s=s.slice(acuan[0].length).trim().replace(/(?:,? (?:ya|dong|aja|deh|tolong))?[.!?]?$/i,'');
  const sama=/\b(?:kategori|bagian) (?:yang sama|sebelumnya|tadi|itu)\b/i;
  const lalu=warisi && sama.test(s)?kategoriTerakhir(riwayat):null;
  if (sama.test(s)) {
    if (!lalu) return posisiGagal;
    s=s.replace(sama,()=>`kategori "${lalu.bagian}"`);
  }
  s=s.replace(/\s*,\s*(?=(?:di|ke|pada) )/gi,' ');
  const tujuan=s.match(/(?:^|\s)(?:ke |di |pada )?(?:catatan|koleksi) (?:"([^"\n]+)"|(pixiv)\b|(?:yang )?(?:tadi|itu|ini)\b)/i);
  if (tujuan) s=s.replace(tujuan[0],' ').trim();
  const eksplisit=tujuan?.[1]||tujuan?.[2];
  if (!eksplisit && konteks?.id && r.id && konteks.id!==r.id) return gagal;
  if (!eksplisit && lalu && ((lalu.id && (r.id||konteks?.id) && lalu.id!==(r.id||konteks?.id)) ||
      (lalu.judul && (r.id||konteks?.id || (r.judul && normal(r.judul)!==normal(lalu.judul)))))) return gagal;
  const id=eksplisit?null:r.id||konteks?.id||lalu?.id;
  const judul=tujuan?.[1]||(!eksplisit && !id && (r.judul||lalu?.judul));
  const pixiv=!judul && !id && (!!tujuan?.[2] || /^pixiv(?:-karya)?:/.test(alamat(r.link)));
  if (!id && !judul && !pixiv) return gagal;
  s=s.replace(/^(?:ke|di) bagian (?:paling )?(bawah|atas) (?:dari |di )?kategori /i,'$1 kategori ');
  const format=/,? (?:ikuti|samakan|samain) format(?:nya)?(?: seperti (?:sebelumnya|yang lain))?$/i.test(s);
  s=s.replace(/,? (?:ikuti|samakan|samain) format(?:nya)?(?: seperti (?:sebelumnya|yang lain))?$/i,'')
    .replace(/,? (?:jangan (?:dobel|duplikat)|(?:kalau|jika|kalo) (?:belum|blm) ada)$/i,'');
  s=s.replace(/^(?:ke|di) (?:ujung|urutan) (paling )?(akhir|awal) /i,'$2 ');
  s=s.replace(/\b(?:di\s+)?bagian\s+(?=kategori\b)/gi,'di ');
  const nama=s.match(/\b(?:kategori|bagian|section)\s+(?!paling |atas |bawah |awal |akhir )(?:(?:yang )?bernama )?(?:"([^"\n]+)"|([\p{L}\p{N}_-]+))/iu);
  if (!nama) return posisiGagal;
  const bagian=nama[1]||nama[2];
  const pos=normal(s.replace(nama[0],' ')).replace(/^,\s*|,\s*$/g,'').replace(/^itu\s+(?=(?:ke|di|pada)\b)/,'').replace(/^(?:ke|di)\s+dalam\s*/,'').replace(/^(?:(?:ke|di|pada)\b\s*)+/,'').replace(/\s+(?:di|dari|pada)$/,'').replace(/^bagian /,'').replace(/^(?:tepat |persis )/,'').replace(/^(?:paling |urutan )?(awal|akhir) sekali$/,'$1').replace(/^(atas|bawah) banget$/,'$1').replace(/^(?:paling )?ujung (atas|bawah)$/,'$1').replace(/^(?:di|ke) /,'').replace(/^paling akhir$/, 'akhir').replace(/^setelah entri paling akhir$/, 'akhir');
  let tempat;
  if (/^(?:(?:paling )?(?:bawah|akhir|belakang)|(?:setelah|sesudah|habis|abis) (?:link|entri|tautan) terakhir|sebelum kategori berikutnya)?$/.test(pos)) tempat='akhir';
  else if (/^(?:(?:paling )?(?:atas|awal|depan)|sebelum (?:link|entri|tautan) pertama)$/.test(pos)) tempat='awal';
  else tempat=posisiRelatif(pos);
  if (!tempat) return posisiGagal;
  return {id,judul,pixiv,bagian,daftar:[r.link],link:true,unik:true,format,natural:true,tempat,
    aksi:`tambahkan di ${tempat==='awal'?'awal':'akhir'}: isi "${r.link}"`};
}

// Label polos hanya diterima bila diikuti deretan tautan; jangan melompati teks asing.
function cariPosisi(blocks,nama,tempat) {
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
    const tautan=[...bidangTautan(b)].flatMap(x=>x.teks.match(polaUrl)||[]).filter(x=>alamat(x));
    if (!tautan.length && !/^(?:link|tautan)\s*\d+$/i.test(plainText({blocks:[b]}).trim())) break;
    if (tautan.length>1 && typeof tempat==='object') return null;
    entri.push(i);
  }
  if (typeof tempat==='object') {
    const no=tempat.nomor===-1?entri.length:tempat.nomor;
    const i=entri[no-1];
    if (i===undefined) return null;
    return {indeks:i+Number(!tempat.sebelum),contoh:blocks[i],acuan:i};
  }
  if (!entri.length) {
    const kosong=awal+1===blocks.length || blocks[awal+1]?.type==='heading';
    return blocks[awal].type==='heading' && (kosong || tempat==='awal')?{indeks:awal+1}:null;
  }
  const atas=tempat==='awal';
  const acuan=atas?entri[0]:entri.at(-1);
  return {indeks:acuan+(atas?0:1),contoh:blocks[acuan]};
}


// Jika label dan daftar ditempel dalam satu paragraf, pertahankan pemisah asli.
// Jangan menyisipkan ke dalam markup bersarang, tabel atau lampiran.
export function posisiKategori(blocks,nama,tempat) {
  const kandidat=[];
  const pisah=/(<br\s*\/?>|\r?\n)/i;
  const cari=label(nama);
  if (!cari || !Array.isArray(blocks)) return null;
  for (const [i,b] of blocks.entries()) {
    if (!b?.type) return null;
    const toggle=b.type==='toggle' && label(String(b.meta?.summary||''))===cari;
    if (!toggle && (!['p','paragraph'].includes(b.type) || !pisah.test(b.content))) continue;
    const potongan=String(b.content||'').split(pisah);
    const baris=potongan.filter((_,j)=>j%2===0).map(content=>({type:'paragraph',content}));
    if (toggle) baris.unshift({type:'heading',content:b.meta.summary});
    const jumlah=baris.filter(x=>label(plainText({blocks:[x]}))===cari).length;
    if (!jumlah) continue;
    if (jumlah>1 || potongan.some((x,j)=>j%2===0 && /[<>]/.test(x))) return null;
    const posisi=cariPosisi(baris,nama,tempat);
    if (!posisi) return null;
    const urut=posisi.indeks-Number(toggle);
    const batas=urut*2;
    const pemisah=potongan[1]||'<br>';
    const sisip=isi=>batas>=potongan.length?b.content+pemisah+isi:
      potongan.slice(0,batas).join('')+isi+pemisah+potongan.slice(batas).join('');
    kandidat.push({indeks:i,sisip,urut});
  }
  if (!kandidat.length) return cariPosisi(blocks,nama,tempat);
  if (kandidat.length!==1 || blocks.some(b=>['p','paragraph','heading'].includes(b.type) &&
      !pisah.test(b.content) && label(plainText({blocks:[b]}))===cari)) return null;
  return kandidat[0];
}
