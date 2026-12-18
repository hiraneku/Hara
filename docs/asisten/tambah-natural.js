import { bacaBlok } from './pembaca-blok.js?v=20261216024527';
import { alamat, cocok } from './verifikasi-catatan.js?v=20261216024527';

// Klausa yang tidak dipahami tidak boleh dibuang dari permintaan menulis.
export function bacaTambahan(s) {
  const awal=s.match(/^(?:maou[, ]+)?(?:tolong )?(?:masukin|masukkan|tambahin|tambahkan|catat|simpan)\s+(?:link |tautan )?(?:"([^"\n]+)"|(https?:\/\/[^\s"<>]+))\s+(?:ke|di)\s+(?:catatan|koleksi)\s+(?:"([^"\n]+)"|(pixiv)(?:-?ku)?\b)(?:\s+(?:di )?bagian "([^"\n]+)")?(.*)$/is);
  if (!awal) return null;
  const isi=awal[1]||awal[2];
  let posisi='', format=false, unik=false;
  let sisa=awal[6].toLowerCase();
  while (sisa) {
    const m=sisa.match(/^(?:[\s,.!]+|ya\b|(?:samain|samakan|ikuti) format(?:nya)?(?: seperti yang lain)?|(?:taruh |taro )?(?:di )?(paling bawah|paling atas|awal|akhir)|(?:kalau|kalo|jika) (?:belum|blm) ada|(?:kalau|kalo|jika) (?:sudah|udah|udh) ada[, ]+jangan (?:ditambahkan|ditambah|dimasukkan)(?: lagi)?|jangan (?:sampai )?(?:dobel|double|duplikat))/);
    if (!m) return {galat:true};
    sisa=sisa.slice(m[0].length);
    if (m[1]) {
      const p=/atas|awal/.test(m[1])?'awal':'akhir';
      if (posisi && posisi!==p) return {galat:true};
      posisi=p;
    } else if (/format/.test(m[0])) format=true;
    else if (/ada|jangan/.test(m[0])) unik=true;
  }
  const link=/^https?:\/\//i.test(isi);
  if (!isi.trim() || (link && (!alamat(isi) || /\s/.test(isi)))) return {galat:true};
  return {judul:awal[3],pixiv:!!awal[4],bagian:awal[5],isi,unik:unik||link,
    aksi:`tambahkan di ${posisi||'akhir'}: ${format?'ikuti format':'isi'} "${isi}"`};
}

export function sudahAda(n,isi) {
  const url=/^https?:\/\//i.test(isi)?alamat(isi):null;
  const normal=s=>s.normalize('NFC').trim().toLowerCase().replace(/\s+/g,' ');
  for (const b of n.blocks) {
    for (const {teks} of bacaBlok(b)) {
      if (url ? cocok(teks,url,'') : normal(teks)===normal(isi)) return true;
    }
  }
  return false;
}
