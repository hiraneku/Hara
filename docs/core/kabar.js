// Tidak menerima teks bebas, nama berkas, URL, pesan galat atau isi toast.
const jenisValid = ['impor','ekspor','cadangan','renamer','unduhan','pembaruan'];
const kunci = 'hara.kabar.v1';
const umur = 7*86400000;
const pendengar = new Set();
let sementara;
function bersih(data) {
  const kini = Date.now();
  const ids = new Set();
  return (Array.isArray(data)?data:[]).filter(x=>jenisValid.includes(x?.jenis) &&
    Number.isSafeInteger(x.waktu) && x.waktu<=kini && kini-x.waktu<umur)
    .slice(0,30).map(x=>{
      let id = Number.isSafeInteger(x.id) && x.id>0 ? x.id : x.waktu;
      while (ids.has(id)) id--;
      ids.add(id);
      const tunda = Number.isSafeInteger(x.tunda) && x.tunda>kini && x.tunda<=kini+3600000 ? x.tunda : 0;
      return {id,jenis:x.jenis,waktu:x.waktu,gagal:x.gagal===true,baca:x.baca===true,tunda};
    });
}
function simpan(data) {
  try { localStorage.setItem(kunci,JSON.stringify(data)); sementara = undefined; }
  catch { sementara = data; }
}
export function bacaKabar() {
  let data = sementara;
  if (!data) {
    try { data = JSON.parse(localStorage.getItem(kunci)); } catch { return []; }
  }
  const hasil = bersih(data);
  if (data && JSON.stringify(data)!==JSON.stringify(hasil)) simpan(hasil);
  return hasil;
}
export function catatKabar(jenis,gagal=false) {
  if (!jenisValid.includes(jenis)) return;
  const lama = bacaKabar();
  const id = Math.max(Date.now(),...lama.map(x=>x.id+1));
  terbit(bersih([{id,jenis,waktu:Date.now(),gagal},...lama]));
}
export function ubahKabar(aksi,id) {
  const data = bacaKabar();
  if (aksi==='bersihkan') return terbit([]);
  if (aksi==='hapus') return terbit(data.filter(x=>x.id!==id));
  for (const x of data) {
    if (aksi==='semua' && !x.tunda) x.baca = true;
    if (x.id!==id) continue;
    if (aksi==='baca') x.baca = true;
    if (aksi==='tunda') { x.tunda = Date.now()+3600000; x.baca = false; }
  }
  terbit(data);
}
function terbit(data) {
  simpan(data);
  for (const fn of pendengar) {
    try { fn(data); } catch { /* UI tidak boleh membatalkan pekerjaan */ }
  }
}
export function ikutiKabar(fn) {
  pendengar.add(fn);
  return ()=>pendengar.delete(fn);
}
