import { izinSahabat } from './izin-sahabat.js?v=20261216024527';

// Satu pengamat untuk semua posisi kartu, termasuk di luar tumpukan widget.
let kartu, pengamat, terlihat = false;
function sinkron() {
  if (!kartu) return;
  const aktif = kartu.dataset.gerak!=='mati' && terlihat && !document.hidden && !kartu.classList.contains('bt-kecil');
  kartu.classList.toggle('bt-hidup',aktif);
  if (!aktif) kartu.classList.remove('bt-rayakan');
}
export function lepasGerakSahabat() {
  pengamat?.disconnect();
  document.removeEventListener('visibilitychange',sinkron);
  kartu?.classList.remove('bt-hidup','bt-rayakan');
  pengamat = kartu = null;
  terlihat = false;
}
export function pantauSahabat(el) {
  if (el===kartu) return sinkron();
  lepasGerakSahabat();
  if (!el || !window.IntersectionObserver) return;
  kartu = el;
  pengamat = new window.IntersectionObserver(entries=>{
    const akhir = entries[entries.length-1];
    if (akhir?.target!==kartu) return;
    terlihat = akhir.isIntersecting;
    sinkron();
  });
  pengamat.observe(el);
  document.addEventListener('visibilitychange',sinkron);
}
export function rayakanSahabat() {
  if (!kartu?.isConnected || !kartu.classList.contains('bt-hidup') || !izinSahabat().tugas) return;
  if (kartu.closest('.bh-gerak-hemat,.bh-menyusun') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  kartu.classList.add('bt-rayakan');
}
