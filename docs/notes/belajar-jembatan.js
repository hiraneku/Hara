/* Jembatan ringan Mode Belajar Materi (Gelombang 2):
   Mencegah belajar-materi.js (~600 LOC + PDF/suara) dimuat saat startup aplikasi.
   Sebelum pengguna mengaktifkan Mode Belajar, semua pengecekan status gratis (0 biaya). */

let _mod = null;
let _loading = null;

async function muatBelajar() {
  if (_mod) return _mod;
  if (!_loading) {
    _loading = import('./belajar-materi.js?v=20261212064643').then(m => {
      _mod = m;
      return m;
    }).catch(err => {
      _loading = null;
      throw err;
    });
  }
  return _loading;
}

export const belajarAktif = () => (_mod ? _mod.belajarAktif() : false);
export const belajarBuka = () => { if (_mod) _mod.belajarBuka(); };
export const belajarTutup = () => { if (_mod) _mod.belajarTutup(); };

export async function toggleBelajar() {
  const m = await muatBelajar();
  return m.toggleBelajar();
}

export async function jalankanBelajarPalet(aksi) {
  const m = await muatBelajar();
  return m.jalankanBelajarPalet(aksi);
}
