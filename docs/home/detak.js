/* Satu detak visual per dokumen. Pelanggan menghitung dari timestamp, bukan jumlah tick. */
export function buatDetak(doc, waktu = globalThis) {
  const pelanggan = new Set();
  let timer = null;
  function kirim() {
    for (const fn of [...pelanggan]) {
      if (!pelanggan.has(fn)) continue;
      try { fn(); } catch (err) { console.error('Detak Beranda', err); }
    }
  }
  function sinkron() {
    if (doc.hidden || !pelanggan.size) {
      if (timer !== null) waktu.clearInterval(timer);
      timer = null;
    } else if (timer === null) {
      timer = waktu.setInterval(kirim, 1000);
      timer?.unref?.();
    }
  }
  function visibilitas() {
    sinkron();
    if (!doc.hidden) kirim();
  }
  return fn => {
    if (!pelanggan.size) doc.addEventListener('visibilitychange', visibilitas);
    const panggil = () => fn();
    pelanggan.add(panggil);
    sinkron();
    return () => {
      if (!pelanggan.delete(panggil)) return;
      if (!pelanggan.size) doc.removeEventListener('visibilitychange', visibilitas);
      sinkron();
    };
  };
}

let detak;
export function ikutiDetak(fn) {
  detak ??= buatDetak(document);
  return detak(fn);
}
