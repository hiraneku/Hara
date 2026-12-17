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
    slot.toggleAttribute('data-tertutup',ids.has(slot.dataset.bhWidget));
  }
  for (const cek of doc.querySelectorAll('[data-privat-widget]')) cek.checked = ids.has(cek.dataset.privatWidget);
}
