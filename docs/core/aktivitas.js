// Status sementara lintas layar. Tidak menyimpan judul, isi, blob atau callback aksi.
const urutan = ['rekaman','fokus','musik','ekspor','renamer','unduhan','impor','cadangan','pembaruan'];
const fase = ['aktif','menyimpan','memuat','jeda'];
const angka = x => Number.isFinite(x) ? Math.max(0,Math.floor(x)) : 0;

export function registriAktivitas() {
  const sumber = new Map();
  const pelanggan = new Set();
  let daftar = Object.freeze([]);
  function terbit() {
    daftar = Object.freeze([...sumber.values()].map(x=>x.data).filter(Boolean).sort((a,b)=>
      Number(a.status==='jeda')-Number(b.status==='jeda') || urutan.indexOf(a.jenis)-urutan.indexOf(b.jenis)));
    for (const fn of [...pelanggan]) {
      if (!pelanggan.has(fn)) continue;
      try { fn(daftar); } catch (err) { console.error('Aktivitas Hara',err); }
    }
  }
  function daftarSumber(jenis) {
    if (!urutan.includes(jenis)) throw new TypeError('Jenis aktivitas tidak dikenal');
    // Kepemilikan per sumber: hasil asinkron pekerjaan lama tidak menimpa pengganti.
    const slot = {data:null};
    const lama = sumber.get(jenis);
    sumber.set(jenis,slot);
    if (lama?.data) terbit();
    function ubah(nilai) {
      if (sumber.get(jenis)!==slot) return;
      if (!nilai) {
        if (!slot.data) return;
        slot.data = null;
      } else {
        if (!fase.includes(nilai.status)) throw new TypeError('Status aktivitas tidak dikenal');
        const total = angka(nilai.total);
        const posisi = angka(nilai.posisi);
        const data = {jenis,status:nilai.status,total,posisi:total?Math.min(total,posisi):posisi,
          istirahat:jenis==='fokus' && nilai.istirahat===true};
        if (slot.data && Object.keys(data).every(k=>data[k]===slot.data[k])) return;
        slot.data = Object.freeze(data);
      }
      terbit();
    }
    return {ubah,lepas(){
      if (sumber.get(jenis)!==slot) return;
      sumber.delete(jenis);
      if (slot.data) terbit();
    }};
  }
  return {daftarSumber, baca:()=>daftar, ikuti(fn){
    fn(daftar);
    pelanggan.add(fn);
    return ()=>pelanggan.delete(fn);
  }};
}

export const aktivitas = registriAktivitas();
