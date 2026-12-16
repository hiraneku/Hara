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
  const riwayat = [{ ids:[...urutan], tampil:{...tampil}, lebar:lebarValid(lebar) }];
  const aktif = state => state.ids.filter(id => state.tampil[id] !== false);
  let indeks = 0;
  function catat(next) {
    riwayat.splice(++indeks, Infinity, next);
    if (indeks > 60) { riwayat.shift(); indeks--; }
  }
  return {
    get aktif() { return aktif(riwayat[indeks]); },
    get tampil() { return {...riwayat[indeks].tampil}; },
    toggle(id) {
      const kini = riwayat[indeks];
      if (!kini.ids.includes(id)) return;
      const on = kini.tampil[id] !== false;
      if (on && aktif(kini).length === 1) return;
      catat({...kini, tampil:{...kini.tampil, [id]:!on}});
    },
    get lebar() { return { ...riwayat[indeks].lebar }; },
    ubahLebar(id) {
      const kini = riwayat[indeks];
      if (!BISA_RINGKAS.includes(id) || !aktif(kini).includes(id)) return;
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
      const lama = aktif(kini);
      const baru = pindahkan(lama, asal, tujuan);
      if (baru === lama) return;
      let i = 0;
      const ids = kini.ids.map(id => kini.tampil[id] === false ? id : baru[i++]);
      catat({...kini, ids});
    },
    hasil() { return [...riwayat[indeks].ids]; },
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
