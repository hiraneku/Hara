// Tidak menerima teks bebas, nama berkas, URL, pesan galat atau isi toast.
const jenisValid = ['impor','ekspor','cadangan','renamer','unduhan','pembaruan'];
const kunci = 'hara.kabar.v1';
const umur = 7*86400000;
const pendengar = new Set();
let sementara;
function bersih(data) {
  const kini = Date.now();
  return (Array.isArray(data)?data:[]).filter(x=>jenisValid.includes(x?.jenis) &&
    Number.isSafeInteger(x.waktu) && x.waktu<=kini && kini-x.waktu<umur)
    .slice(0,30).map(x=>({jenis:x.jenis,waktu:x.waktu,gagal:x.gagal===true}));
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
  const data = bersih([{jenis,waktu:Date.now(),gagal},...bacaKabar()]);
  simpan(data);
  for (const fn of pendengar) {
    try { fn(data); } catch { /* UI tidak boleh membatalkan pekerjaan */ }
  }
}
export function ikutiKabar(fn) {
  pendengar.add(fn);
  return ()=>pendengar.delete(fn);
}
