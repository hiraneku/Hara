const kunci = id=>'hara.rekaman.posisi.'+id;
export function posisiAudio(id) {
  try { const n = Number(localStorage.getItem(kunci(id))); return Number.isFinite(n) && n>0?n:0; } catch { return 0; }
}
export function simpanPosisi(id,detik) {
  try {
    if (detik>0 && Number.isFinite(detik)) localStorage.setItem(kunci(id),String(Math.floor(detik)));
    else localStorage.removeItem(kunci(id));
  } catch { /* Preferensi opsional. */ }
}
