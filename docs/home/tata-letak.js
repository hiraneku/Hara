import { RUANG_CATATAN } from './ruang-catatan.js?v=20261216024527';
import { RUANG_CORETAN } from './ruang-coretan.js?v=20261216024527';
/* v1 mempertahankan format urutan/tampil lama. ID baru masuk di akhir. */
export function urutanValid(urutan, daftar) {
  const dikenal = new Set(daftar);
  const lama = Array.isArray(urutan) ? urutan.filter(id => dikenal.has(id)) : [];
  return [...new Set([...lama, ...daftar])];
}

export function kunciValid(raw, ids) {
  return Object.fromEntries(ids.filter(id => raw?.[id] === true).map(id => [id,true]));
}

export function pindahkan(urutan, asal, tujuan, kunci = {}) {
  const i = urutan.indexOf(asal), j = urutan.indexOf(tujuan);
  if (i < 0 || j < 0 || i === j) return urutan;
  if (urutan.slice(Math.min(i,j), Math.max(i,j)+1).some(id => kunci[id])) return urutan;
  const hasil = [...urutan];
  hasil.splice(i, 1);
  hasil.splice(j, 0, asal);
  return hasil;
}

// Sambungan menunjuk ID sebelumnya, bukan indeks. Jangan pernah menumpuk
// dengan tetangga baru secara implisit setelah seret atau perubahan visibilitas.
export function sambunganValid(raw, ids, tampil) {
  const aktif = ids.filter(id => tampil[id] !== false);
  return Object.fromEntries(aktif.flatMap((id,i) =>
    i && raw?.[id] === aktif[i-1] ? [[id, aktif[i-1]]] : []));
}

// Hanya kepala tumpukan yang dapat mengaktifkan pilihan kontekstual.
export function cerdasValid(raw, sambung) {
  return kunciValid(raw, Object.values(sambung).filter(id => !sambung[id]));
}

export function halamanAwal(ids, jam) {
  const prioritas = jam >= 5 && jam < 10 ? ['ringkas','agenda','habit','fokus','sahabat']
    : jam >= 10 && jam < 17 ? ['fokus','bento','agenda','lanjut','coretan','alat','spotlight']
    : jam >= 17 && jam < 21 ? ['habit','musik','kenangan','sahabat','ringkas']
    : ['ringkas','kilas','musik','sahabat','coretan'];
  return prioritas.find(id => ids.includes(id)) ?? ids[0];
}

/* Hanya posisi yang terlihat boleh berubah. Snapshot tidak menyimpan isi widget. */
export function buatDrafUrutan({ urutan, tampil, lebar, kunci, sambung, cerdas }) {
  const tautan = sambunganValid(sambung, urutan, tampil);
  const riwayat = [{ ids:[...urutan], sambung:tautan, cerdas:cerdasValid(cerdas, tautan), kunci:kunciValid(kunci, urutan), tampil:{...tampil}, lebar:lebarValid(lebar) }];
  const aktif = state => state.ids.filter(id => state.tampil[id] !== false);
  // Tetap tersedia meski snapshot pertama keluar dari batas riwayat.
  const awal = riwayat[0];
  let indeks = 0;
  function catat(next) {
    next = {...next, sambung:sambunganValid(next.sambung, next.ids, next.tampil)};
    next.cerdas = cerdasValid(next.cerdas, next.sambung);
    riwayat.splice(++indeks, Infinity, next);
    if (indeks > 60) { riwayat.shift(); indeks--; }
  }
  return {
    get berubah() {
      const kini = riwayat[indeks];
      return JSON.stringify(kini.navigasi) !== JSON.stringify(awal.navigasi) || awal.ids.some((id,i) => kini.ids[i] !== id || kini.cerdas[id] !== awal.cerdas[id] || kini.sambung[id] !== awal.sambung[id] ||
        (kini.tampil[id] !== false) !== (awal.tampil[id] !== false) ||
        kini.lebar[id] !== awal.lebar[id] || kini.kunci[id] !== awal.kunci[id]);
    },
    get navigasi() { return riwayat[indeks].navigasi; },
    profil({urutan,tampil,lebar,kunci,sambung,cerdas}, navigasi) {
      const ids = urutanValid(urutan, awal.ids);
      if (!ids.some(id => tampil?.[id] === true)) return;
      catat({ids, navigasi:navigasi ?? this.navigasi, tampil:{...tampil}, lebar:lebarValid(lebar), kunci:kunciValid(kunci,ids), sambung, cerdas});
    },
    pulihkan() { if (this.berubah) catat(awal); },
    get aktif() { return aktif(riwayat[indeks]); },
    get tampil() { return {...riwayat[indeks].tampil}; },
    toggle(id) {
      const kini = riwayat[indeks];
      if (!kini.ids.includes(id)) return;
      const on = kini.tampil[id] !== false;
      if (on && aktif(kini).length === 1) return;
      catat({...kini, tampil:{...kini.tampil, [id]:!on}});
    },
    get cerdas() { return {...riwayat[indeks].cerdas}; },
    ubahCerdas(id) {
      const kini = riwayat[indeks];
      if (kini.sambung[id] || !Object.values(kini.sambung).includes(id)) return;
      catat({...kini, cerdas:{...kini.cerdas, [id]:!kini.cerdas[id]}});
    },
    get sambung() { return {...riwayat[indeks].sambung}; },
    tumpuk(id) {
      const kini = riwayat[indeks];
      const ids = aktif(kini);
      const i = ids.indexOf(id);
      if (i < 1) return;
      const baru = {...kini.sambung};
      if (baru[id]) delete baru[id];
      else baru[id] = ids[i-1];
      catat({...kini, sambung:baru});
    },
    get kunci() { return {...riwayat[indeks].kunci}; },
    ubahKunci(id) {
      const kini = riwayat[indeks];
      if (!aktif(kini).includes(id)) return;
      const baru = {...kini.kunci, [id]:!kini.kunci[id]};
      catat({...kini, kunci:kunciValid(baru, kini.ids)});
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
      const baru = pindahkan(lama, asal, tujuan, kini.kunci);
      if (baru === lama) return;
      let i = 0;
      const ids = kini.ids.map(id => kini.tampil[id] === false ? id : baru[i++]);
      catat({...kini, ids});
    },
    hasil() { return [...riwayat[indeks].ids]; },
  };
}

// Lebar dalam grid empat kolom. Tinggi mengikuti isi dan ukuran font.
export const BISA_RINGKAS = Object.freeze(['musik','agenda',...RUANG_CORETAN,...RUANG_CATATAN,'habit','kilas']);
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
