import { bidangTautan, bacaBlok } from './pembaca-blok.js?v=20261216024527';
import { alamat, polaUrl } from './identitas-url.js?v=20261216024527';

// Klausa yang tidak dipahami tidak boleh dibuang dari permintaan menulis.
export function bacaTambahan(s,riwayat=[]) {
  /* 22.4: judul & isi boleh tanpa kutip, tetapi frame "ke/di catatan|koleksi"
     tetap wajib dan sisa tak dikenal tetap galat — tidak ada tebakan. */
  const awal=s.match(/^(?:maou[, ]+)?(?:tolong )?(?:masukin|masukkan|tambahin|tambahkan|tambah|sisipkan|catat|simpan)\s+(?:link |tautan )?(?:(?:tugas|poin|checklist)\s+(?="))?(?:"([^"\n]+)"|((?:https?:\/\/[^\s"<>]+\s+)*https?:\/\/[^\s"<>]+|ini|itu|yang tadi)|([^".,:\n]+?))\s+(?:ke|di)\s+(?:catatan|koleksi)\s+(?:"([^"\n]+)"|(pixiv)(?:-?ku)?\b|([^".,:\n]+?)(?=\s+(?:di\s+)?(?:paling\s+(?:atas|bawah)|awal|akhir|bagian\b)|[.,:]|$))(?:\s+(?:di )?bagian (?:"([^"\n]+)"|([^".,:\n]+?)(?=\s+(?:di\s+)?(?:paling\s+(?:atas|bawah)|awal|akhir)|[.,:]|$)))?(.*)$/is);
  if (!awal) return null;
  let isi=awal[1]||awal[2]||awal[3]?.trim();
  if (!awal[1] && !awal[3] && /^(ini|itu|yang tadi)$/i.test(isi)) {
    const lalu=[...riwayat].reverse().find(p=>p.peran==='user'||p.role==='user');
    const links=String(lalu?.teks||lalu?.content||'').match(polaUrl);
    if (!links || links.length!==1) return {galat:true};
    isi=links[0];
  }
  let posisi='', format=false, unik=false;
  let sisa=awal[9].toLowerCase();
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
  /* 22.4: kata jenis di depan isi menentukan tipe — poin→bullet,
     tugas/checklist→todo ("poin gula", tugas "x"); tanpa kata jenis: isi. */
  let jenisAksi='';
  if (awal[3] && !link) {
    const kj=isi.match(/^(poin|checklist|tugas|isi)\s+/i);
    if (kj) {
      if (!/^isi$/i.test(kj[1])) jenisAksi=kj[1].toLowerCase()==='tugas'?'checklist':kj[1].toLowerCase();
      isi=isi.slice(kj[0].length).trim();
    }
  }
  if (!jenisAksi && awal[1]) {
    const kq=s.match(/^(?:maou[, ]+)?(?:tolong )?(?:masukin|masukkan|tambahin|tambahkan|tambah|sisipkan|catat|simpan)\s+(?:link\s+|tautan\s+)?(tugas|poin|checklist)\s+"/i);
    if (kq) jenisAksi=kq[1].toLowerCase()==='tugas'?'checklist':kq[1].toLowerCase();
  }
  const daftar=link ? isi.split(/\s+/) : [isi];
  if (!isi.trim() || isi.length>4000 || daftar.length>50 ||
      (link && daftar.some(x=>!/^https?:\/\//i.test(x) || !alamat(x) || /["<>]/.test(x)))) return {galat:true};
  return {judul:awal[4]||awal[6]?.trim(),pixiv:!!awal[5],bagian:awal[7]||awal[8]?.trim(),isi,daftar,link,format,unik:unik||link,
    aksi:`tambahkan di ${posisi||'akhir'}: ${jenisAksi||'isi'} "${daftar[0]}"`};
}

// Satu lintasan catatan, simpan hanya identitas yang sedang dicari.
export function saringBaru(n,permintaan) {
  const {daftar,link}=permintaan;
  const normal=s=>s.normalize('NFC').trim().toLowerCase().replace(/\s+/g,' ');
  const unik=new Map();
  for (const x of daftar) {
    const id=link?alamat(x):normal(x);
    if (!unik.has(id)) unik.set(id,x);
  }
  for (const b of n.blocks) {
    for (const {teks} of (link?bidangTautan(b):bacaBlok(b))) {
      if (link) {
        for (const x of teks.match(polaUrl)||[]) unik.delete(alamat(x));
      } else unik.delete(normal(teks));
      if (!unik.size) return [];
    }
  }
  return [...unik.values()];
}
