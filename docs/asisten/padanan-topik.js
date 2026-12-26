import { keluargaKata, normalisasiKata } from './kamus-topik.js?v=20261216024527';
import { keluargaFuzzyKamus, pilihTokenFuzzy } from './fuzzy-topik.js?v=20261216024527';

function pilihDariKeluarga(k, keluarga, lokasi) {
  let terbaik = k;
  for (const calon of keluarga) {
    // `>` dan urutan grup membuat hasil deterministik saat bobotnya sama.
    if ((lokasi.get(calon)?.nilai || 0) > (lokasi.get(terbaik)?.nilai || 0)) terbaik = calon;
  }
  return terbaik === k ? null : terbaik;
}

export function pilihTokenDenganMode(k, lokasi) {
  const token = normalisasiKata(k);
  // Kata persis selalu menang, meski padanan lain mempunyai bobot lebih besar.
  if (lokasi.has(token)) return { target: token, mode: 'exact' };

  let kanonikIzin = null;
  const langsung = keluargaKata(token);
  if (langsung.length) {
    const target = pilihDariKeluarga(token, langsung, lokasi);
    if (target) return { target, mode: 'padanan' };
    kanonikIzin = langsung[0];
  } else {
    // Typo pada kueri diresolusi ke keluarga kamus dahulu, sehingga seluruh
    // alias ID/EN/JA dalam kelompok yang sama tetap dapat dicari.
    const fuzzyKamus = keluargaFuzzyKamus(token);
    if (fuzzyKamus.length) {
      const target = pilihDariKeluarga(token, fuzzyKamus, lokasi);
      if (target) return { target, mode: 'fuzzy' };
      kanonikIzin = fuzzyKamus[0];
    }
  }

  // Fallback hanya untuk topik yang sudah teridentifikasi dalam kamus. Token
  // yang sama sekali tidak dikenal tidak memicu pemindaian fuzzy acak.
  if (!kanonikIzin) return { target: token, mode: 'none' };
  const target = pilihTokenFuzzy(token, lokasi, kanonikIzin);
  return target ? { target, mode: 'fuzzy' } : { target: token, mode: 'none' };
}

export function pilihToken(k, lokasi) {
  return pilihTokenDenganMode(k, lokasi).target;
}

// Hanya token topik. Jangan perluas ID, nama orang, tujuan edit, atau tag filter.
export function cocokTopik(istilah, lokasi, perluas) {
  const refs = [], via = [], fuzzy = [];
  let skor = 0;
  for (const mentah of istilah) {
    const k = normalisasiKata(mentah);
    const hasil = perluas ? pilihTokenDenganMode(k, lokasi) : { target: k, mode: 'exact' };
    const target = hasil.target;
    const ref = lokasi.get(target);
    if (target !== k) {
      via.push(`${k} → ${target}`);
      if (hasil.mode === 'fuzzy') fuzzy.push(`${k} → ${target}`);
    }
    if (!ref) return null;
    refs.push(ref);
    skor += ref.nilai || 0;
  }
  return { refs, via, skor, fuzzy };
}
