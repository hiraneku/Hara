/* Satu instance per render Beranda. Slot tidak diganti saat urutannya berubah. */
export function pantauMedia(slot, muat, Observer = globalThis.IntersectionObserver) {
  let selesai = false;
  let pengamat;
  function mulai() {
    if (selesai || slot.hidden || !slot.isConnected) return;
    selesai = true;
    pengamat?.disconnect();
    muat();
  }
  function sinkron() {
    if (selesai) return;
    if (slot.hidden) { pengamat?.disconnect(); return; }
    if (!Observer) { mulai(); return; }
    pengamat ??= new Observer(entri => {
      if (entri.some(e => e.isIntersecting)) mulai();
    }, { rootMargin: '320px 0px' });
    pengamat.observe(slot);
  }
  sinkron();
  return { sinkron, lepas() { selesai = true; pengamat?.disconnect(); } };
}

export function selamaTerlihat(doc, mulai) {
  let hentikan;
  function sinkron() {
    if (doc.hidden) { hentikan?.(); hentikan = null; }
    else if (!hentikan) hentikan = mulai();
  }
  doc.addEventListener('visibilitychange', sinkron);
  sinkron();
  return () => {
    doc.removeEventListener('visibilitychange', sinkron);
    hentikan?.();
    hentikan = null;
  };
}
