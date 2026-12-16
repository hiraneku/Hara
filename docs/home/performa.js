/* 'halus' tetap menjadi ID profil seimbang agar preset lama kompatibel. */
export function profilEfektif(pilihan, perangkat = globalThis.navigator, redup = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
  if (redup || pilihan === 'hemat') return 'hemat';
  if (pilihan === 'maksimal') return 'maksimal';
  if (pilihan === 'auto') {
    const ram = perangkat?.deviceMemory;
    const inti = perangkat?.hardwareConcurrency;
    if ((ram > 0 && ram <= 2) || (inti > 0 && inti <= 2) || perangkat?.connection?.saveData) return 'hemat';
  }
  return 'halus';
}
