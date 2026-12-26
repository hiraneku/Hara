import { keluargaKata, normalisasiKata } from './kamus-topik.js?v=20261216024527';

// Hanya token topik. Jangan perluas ID, nama orang, tujuan edit, atau tag filter.
export function cocokTopik(istilah,lokasi,perluas) {
  const refs=[], via=[];
  let skor=0;
  for (const mentah of istilah) {
    const k=normalisasiKata(mentah);
    const target=perluas?pilihToken(k,lokasi):k;
    const ref=lokasi.get(target);
    if (target!==k) via.push(`${k} → ${target}`);
    if (!ref) return null;
    refs.push(ref);
    skor+=ref.nilai||0;
  }
  return {refs,via,skor};
}

export function pilihToken(k,lokasi) {
  const token=normalisasiKata(k);
  // Kata persis selalu menang, meski padanan lain mempunyai bobot lebih besar.
  if (lokasi.has(token)) return token;
  let terbaik=token;
  for (const calon of keluargaKata(token)) {
    // `>` dan urutan grup membuat hasil deterministik saat bobotnya sama.
    if ((lokasi.get(calon)?.nilai||0)>(lokasi.get(terbaik)?.nilai||0)) terbaik=calon;
  }
  return terbaik;
}
