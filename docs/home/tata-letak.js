/* v1 mempertahankan format urutan/tampil lama. ID baru masuk di akhir. */
export function urutanValid(urutan, daftar) {
  const dikenal = new Set(daftar);
  const lama = Array.isArray(urutan) ? urutan.filter(id => dikenal.has(id)) : [];
  return [...new Set([...lama, ...daftar])];
}

export function pindahkan(urutan, asal, tujuan) {
  const i = urutan.indexOf(asal), j = urutan.indexOf(tujuan);
  if (i < 0 || j < 0 || i === j) return urutan;
  const hasil = [...urutan];
  hasil.splice(i, 1);
  hasil.splice(j, 0, asal);
  return hasil;
}

/* Hanya posisi yang terlihat boleh berubah. Snapshot tidak menyimpan isi widget. */
export function buatDrafUrutan({ urutan, tampil, lebar }) {
  const posisi = urutan.map((_, i) => i).filter(i => tampil[urutan[i]] !== false);
  const riwayat = [{ ids: posisi.map(i => urutan[i]), lebar: lebarValid(lebar) }];
  let indeks = 0;
  function catat(next) {
    riwayat.splice(++indeks, Infinity, next);
    if (indeks > 60) { riwayat.shift(); indeks--; }
  }
  return {
    get aktif() { return [...riwayat[indeks].ids]; },
    get lebar() { return { ...riwayat[indeks].lebar }; },
    ubahLebar(id) {
      const kini = riwayat[indeks];
      if (!BISA_RINGKAS.includes(id) || !kini.ids.includes(id)) return;
      const ukuran = { ...kini.lebar };
      if (ukuran[id]) delete ukuran[id];
      else ukuran[id] = 2;
      catat({ ...kini, lebar: ukuran });
    },
    get bisaUrung() { return indeks > 0; },
    get bisaUlang() { return indeks + 1 < riwayat.length; },
    urung() { if (indeks > 0) indeks--; },
    ulang() { if (indeks + 1 < riwayat.length) indeks++; },
    pindah(asal, tujuan) {
      const kini = riwayat[indeks];
      const ids = pindahkan(kini.ids, asal, tujuan);
      if (ids !== kini.ids) catat({ ...kini, ids });
    },
    hasil() {
      const daftar = [...urutan];
      posisi.forEach((slot, i) => { daftar[slot] = riwayat[indeks].ids[i]; });
      return daftar;
    },
  };
}

// Lebar dalam grid empat kolom. Tinggi mengikuti isi dan ukuran font.
export const BISA_RINGKAS = Object.freeze(['musik','agenda','coretan','habit','kilas']);
export function lebarValid(raw) {
  return Object.fromEntries(BISA_RINGKAS.filter(id => raw?.[id] === 2).map(id => [id, 2]));
}

// Jangan mengisi celah dengan melompati urutan baca. Tanpa pasangan, gunakan
// lebar penuh sementara tanpa menghapus preferensi dua kolom.
export function pasanganGrid(aktif, lebar) {
  const kecil = new Set();
  for (let i = 0; i + 1 < aktif.length; i++) {
    if (lebar[aktif[i]] === 2 && lebar[aktif[i+1]] === 2) {
      kecil.add(aktif[i]);
      kecil.add(aktif[++i]);
    }
  }
  return kecil;
}
