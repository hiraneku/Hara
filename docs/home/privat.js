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
    if (e.key===kunciWidget || e.key===null) {
      sesiWidget = undefined;
      sinkronWidgetPrivat(document);
    }
    if (e.key===kunci || e.key===null) {
      sementara = undefined;
      sinkronPrivat(document.getElementById('bh-root'));
    }
  });
}

const kunciWidget = 'hara.beranda.privat.widget.v1';
let sesiWidget;
const valid = id=>typeof id==='string' && /^[a-z][a-z0-9-]{0,31}$/.test(id);
export function privatWidget() {
  if (sesiWidget) return new Set(sesiWidget);
  try {
    const ids = JSON.parse(localStorage.getItem(kunciWidget));
    return new Set(Array.isArray(ids)?ids.filter(valid):[]);
  } catch { return new Set(); }
}
export function aturPrivatWidget(id,aktif) {
  if (!valid(id)) return false;
  const ids = privatWidget();
  if (aktif) ids.add(id); else ids.delete(id);
  try {
    localStorage.setItem(kunciWidget,JSON.stringify([...ids]));
    sesiWidget = undefined;
    return true;
  } catch { sesiWidget = ids; return false; }
}
export function sinkronWidgetPrivat(doc) {
  const ids = privatWidget();
  for (const slot of doc.querySelectorAll('#bh-root [data-bh-widget]')) {
    slot.toggleAttribute('data-tertutup',tutupSlot(slot.dataset.bhWidget,ids));
  }
  const root = doc.getElementById('bh-root');
  const jenis = daftarSamar(ids);
  if (root && root.dataset.samar!==jenis) {
    root.dataset.samar = jenis;
    doc.dispatchEvent(new doc.defaultView.Event('bh-samar'));
  }
  for (const cek of doc.querySelectorAll('[data-privat-widget]')) cek.checked = ids.has(cek.dataset.privatWidget);
}

// Satu penyimpanan, ruang nama terpisah dari ID widget.
export const kategoriPrivat = {
  nominal:'Nominal Dompet', agenda:'Agenda dan tugas', foto:'Foto dan latar',
  mood:'Mood dan ritme', catatan:'Catatan dan coretan', saran:'Saran pribadi', riwayat:'Riwayat Spotlight',
};
export function samar(...jenis) {
  const ids = privatWidget();
  return jenis.some(x=>ids.has('info-'+x));
}
export function tutupSlot(id,ids) {
  if (ids.has(id)) return true;
  if (id==='ringkas') return ['agenda','catatan','mood','saran','nominal'].some(x=>ids.has('info-'+x));
  if (id==='kenangan') return ids.has('info-foto');
  if (id==='fokus') return ids.has('info-agenda') || ids.has('info-catatan');
  if (id==='habit') return ids.has('info-mood');
  return ids.has('info-catatan') && /^(kilas|semat\d+|coretan\d*)$/.test(id);
}
export function daftarSamar(ids) {
  return Object.keys(kategoriPrivat).filter(x=>ids.has('info-'+x)).join(' ');
}
