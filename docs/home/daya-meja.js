// Satu pengelola per sesi. Hasil permintaan lama tak boleh menghidupkan sesi baru.
export function kelolaDaya(doc,nav,status) {
  let mode = 'mati', baterai, lock, versi = 0, selesai = false;
  async function lepas(ref) {
    try { await ref?.release(); } catch { /* Sistem mungkin sudah melepasnya. */ }
  }
  function bersih() {
    versi++;
    baterai?.removeEventListener('chargingchange',sinkron);
    baterai = null;
    const lama = lock;
    lock = null;
    if (lama) lepas(lama);
  }
  async function sinkron() {
    bersih();
    const sesi = versi;
    if (selesai || mode==='mati' || doc.hidden) return status('');
    if (!nav.wakeLock?.request) return status('Layar tetap menyala tidak didukung.');
    status('Memeriksa…');
    if (mode==='isi') {
      let b;
      try { b = await nav.getBattery?.(); } catch { /* Tidak tersedia. */ }
      if (sesi!==versi) return;
      if (typeof b?.charging!=='boolean' || !b.addEventListener) return status('Status pengisian tidak tersedia.');
      baterai = b;
      b.addEventListener('chargingchange',sinkron);
      if (!b.charging) return status('Menunggu pengisian daya.');
    }
    try {
      const ref = await nav.wakeLock.request('screen');
      if (sesi!==versi || doc.hidden || baterai?.charging===false) return lepas(ref);
      if (ref.released) return status('Sistem melepas izin layar menyala.');
      lock = ref;
      ref.addEventListener('release',()=>{
        if (lock!==ref) return;
        lock = null;
        status('Sistem melepas izin layar menyala.');
      },{once:true});
      status('Layar dijaga tetap menyala.');
    } catch { if (sesi===versi) status('Tidak dapat menjaga layar tetap menyala.'); }
  }
  doc.addEventListener('visibilitychange',sinkron);
  return {
    atur(nilai) { mode = ['aktif','isi'].includes(nilai)?nilai:'mati'; return sinkron(); },
    lepas() { selesai = true; doc.removeEventListener('visibilitychange',sinkron); bersih(); },
  };
}
