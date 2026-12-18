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
  root.ownerDocument?.dispatchEvent(new root.ownerDocument.defaultView.Event('bh-privasi-slot'));
  if (fokus) root.querySelector(aktif?'[data-bh=tampilkan]':'[data-bh=privat]')?.focus();
}
export function pasangPrivat(lindungiPanel) {
  window.addEventListener('storage',e=>{
    if (e.key===kunciWidget || e.key===null) {
      sesiWidget = undefined;
      window.dispatchEvent(new window.Event("bh-privat-widget-ubah"));
      sinkronWidgetPrivat(document);
    }
    if (e.key===kunci || e.key===null) {
      sementara = undefined;
      sinkronPrivat(document.getElementById('bh-root'));
      if (privatAktif()) lindungiPanel?.();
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
  doc.dispatchEvent(new doc.defaultView.Event("bh-privasi-slot"));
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
  if (id==='sambung') return ['info-catatan','info-agenda','info-riwayat','info-foto'].some(k=>ids.has(k));
  if (id==='belajar') return ['info-catatan','info-agenda','info-riwayat','info-foto'].some(k=>ids.has(k));
  if (id==='ruang') return ids.has('info-riwayat');
  if (id==='target') return ids.has('info-catatan') || ids.has('info-nominal');
  if (id==='rutin') return ids.has('info-mood') || ids.has('info-agenda') || ids.has('info-riwayat');
  if (id==='inbox') return ['info-catatan','info-agenda','info-riwayat'].some(k=>ids.has(k));
  if (id==='rekam') return ids.has('info-riwayat');
  if (id==='habit') return ids.has('info-mood');
  return ids.has('info-catatan') && /^(kilas|semat\d+|coretan\d*)$/.test(id);
}
export function daftarSamar(ids) {
  return Object.keys(kategoriPrivat).filter(x=>ids.has('info-'+x)).join(' ');
}

const kunciOtomatis = 'hara.privat.otomatis.v1';
const kunciPergi = 'hara.privat.pergi.v1';
export const pilihanPrivat = Object.freeze({mati:'Nonaktif',langsung:'Langsung',30:'30 detik',60:'1 menit',300:'5 menit'});
let sesiOtomatis;
export function jedaPrivat() {
  if (sesiOtomatis) return sesiOtomatis;
  try {
    const nilai = localStorage.getItem(kunciOtomatis);
    if (Object.hasOwn(pilihanPrivat,nilai)) return nilai;
  } catch {}
  return 'mati';
}
export function simpanJedaPrivat(nilai) {
  if (!Object.hasOwn(pilihanPrivat,nilai)) return false;
  try {
    localStorage.setItem(kunciOtomatis,nilai);
    sesiOtomatis = undefined;
    return true;
  } catch { sesiOtomatis = nilai; return false; }
}

// Timer browser dapat dibekukan. Periksa waktu nyata sebelum menampilkan kembali
// halaman, dengan penanda per tab untuk pemulihan WebView yang dimuat ulang.
export function pantauPrivat(doc,tutup, jam=Date.now) {
  const win = doc.defaultView;
  let sejak;
  try {
    const waktu = Number(win.sessionStorage.getItem(kunciPergi));
    if (Number.isSafeInteger(waktu) && waktu>0) sejak = waktu;
  } catch {}
  function lindungi() {
    aturPrivat(true);
    sinkronPrivat(doc.getElementById('bh-root'));
    tutup();
  }
  function pergi() {
    const mode = jedaPrivat();
    if (mode==='mati' || sejak!==undefined) return;
    sejak = jam();
    try { win.sessionStorage.setItem(kunciPergi,String(sejak)); } catch {}
    if (mode==='langsung') lindungi();
  }
  function kembali() {
    if (doc.hidden || sejak===undefined) return;
    const lama = jam()-sejak;
    sejak = undefined;
    try { win.sessionStorage.removeItem(kunciPergi); } catch {}
    const mode = jedaPrivat();
    if (mode!=='mati' && (mode==='langsung' || lama<0 || lama>=Number(mode)*1000)) lindungi();
  }
  function perubahan() { if (doc.hidden) pergi(); else kembali(); }
  doc.addEventListener('visibilitychange',perubahan);
  win.addEventListener('pagehide',pergi);
  win.addEventListener('pageshow',kembali);
  perubahan();
  return ()=>{
    doc.removeEventListener('visibilitychange',perubahan);
    win.removeEventListener('pagehide',pergi);
    win.removeEventListener('pageshow',kembali);
  };
}
