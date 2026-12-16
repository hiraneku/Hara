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
export function buatDrafUrutan({ urutan, tampil }) {
  const posisi = urutan.map((_, i) => i).filter(i => tampil[urutan[i]] !== false);
  const riwayat = [posisi.map(i => urutan[i])];
  let indeks = 0;
  return {
    get aktif() { return [...riwayat[indeks]]; },
    get bisaUrung() { return indeks > 0; },
    get bisaUlang() { return indeks + 1 < riwayat.length; },
    urung() { if (indeks > 0) indeks--; },
    ulang() { if (indeks + 1 < riwayat.length) indeks++; },
    pindah(asal, tujuan) {
      const hasil = pindahkan(riwayat[indeks], asal, tujuan);
      if (hasil === riwayat[indeks]) return;
      riwayat.splice(++indeks, Infinity, hasil);
      if (indeks > 60) { riwayat.shift(); indeks--; }
    },
    hasil() {
      const daftar = [...urutan];
      posisi.forEach((slot, i) => { daftar[slot] = riwayat[indeks][i]; });
      return daftar;
    },
  };
}
