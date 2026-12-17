const KEY = 'hara.home.jam-tenang.v1';
export function faseHarian(waktu = new Date()) {
  const jam = waktu.getHours();
  if (jam < 4 || jam >= 19) return 'malam';
  if (jam < 11) return 'pagi';
  return jam < 15 ? 'siang' : 'sore';
}
export function pilihanTenang() {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}
export function aturTenang(aktif) {
  try { localStorage.setItem(KEY,aktif ? '1' : '0'); return true; }
  catch { return false; }
}
export function jamTenang(waktu = new Date()) {
  return pilihanTenang() && (waktu.getHours() >= 22 || waktu.getHours() < 6);
}
