// Preferensi perangkat, terpisah dari tema, profil dan ekspor Studio.
const kunci = 'hara.beranda.privat.v1';
let sementara;
export function privatAktif() {
  if (sementara!==undefined) return sementara;
  try { return localStorage.getItem(kunci)==='1'; } catch { return false; }
}
export function aturPrivat(aktif) {
  sementara = !!aktif;
  try {
    localStorage.setItem(kunci,aktif?'1':'0');
    sementara = undefined;
    return true;
  } catch { return false; }
}
export function sinkronPrivat(root, fokus=false) {
  if (!root) return;
  const aktif = privatAktif();
  root.toggleAttribute('data-privat',aktif);
  if (fokus) root.querySelector(aktif?'[data-bh=tampilkan]':'[data-bh=privat]')?.focus();
}
export function pasangPrivat() {
  window.addEventListener('storage',e=>{
    if (e.key===kunci || e.key===null) {
      sementara = undefined;
      sinkronPrivat(document.getElementById('bh-root'));
    }
  });
}
