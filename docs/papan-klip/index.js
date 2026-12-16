/* Modul Papan Klip Hara — registrasi router, konteks asisten, shortcut global. */

import { registerViews, cur, onBeforeLeave, daftarkanPenanganKembali } from '../core/router.js?v=20261216024527';
import { daftarkanKonteksLayar } from '../core/konteks-layar.js?v=20261216024527';
import {
  __uiPapanKlip,
  pasangPapanKlipGlobal,
  renderPapanKlip,
  samarkanSemua,
  tanganiShareKePapan,
  tutupDialogPapan,
} from './layar.js?v=20261216024527';
import { muatPapanKlip, ringkasanPapan, bersihkanKedaluwarsa, kunciSemuaKoleksi, daftarItemTerbuka } from './penyimpanan.js?v=20261216024527';

function konteksPapanKlip() {
  const r = ringkasanPapan();
  const ui = __uiPapanKlip;
  /* Konteks AI hanya memakai klip terbaru yang benar-benar aman: tidak
     terkunci, bukan sensitif, dan tidak sedang disamarkan. Jangan pernah
     membocorkan isi koleksi terproteksi/terenkripsi ke prompt. */
  let selection = null;
  if (!ui.terkunciGlobal) {
    try {
      const kandidat = daftarItemTerbuka().find(i => !i.terkunci && !(i.sensitif || []).length && i.konten);
      if (kandidat) {
        selection = {
          jenis: 'klip-terbaru',
          id: kandidat.id,
          judul: kandidat.judul,
          teks: kandidat.konten,
          ekstra: { tipe: kandidat.tipe, disalin: kandidat.jumlahSalin },
        };
      }
    } catch { /* papan belum siap */ }
  }
  return {
    modul: 'papan-klip',
    namaModul: 'Papan Klip',
    terkunci: !!ui.terkunciGlobal,
    tab: ui.tab,
    state: { jumlah: r.jumlah, templat: r.templat, sensitif: r.sensitif },
    selection,
    chips: [
      { id: 'pk-ringkas', label: 'Ringkas klip terbaru', prompt: 'Ringkas klip terbaru di Papan Klip dan sebutkan yang perlu kutindaklanjuti.' },
      { id: 'pk-rapi', label: 'Rapikan teks', prompt: 'Bantu rapikan teks dari Papan Klip: hapus spasi berlebih dan perbaiki huruf.' },
    ],
  };
}

export const papanKlipModule = {
  id: 'papan-klip',
  name: 'Papan Klip',
  init() {
    registerViews({ klip: renderPapanKlip }, { klip: 'Papan Klip' });
    daftarkanKonteksLayar('klip', konteksPapanKlip);
    pasangPapanKlipGlobal();
    pasangNavigasiPapan();
    /* Muat ringkasan di latar belakang tanpa memaksa frasa sandi muncul. */
    muatPapanKlip().catch(() => { /* terkunci / penyimpanan diblokir — layar menangani */ });
    pasangKunciOtomatisDanKedaluwarsa();
  },
};

export { renderPapanKlip, tanganiShareKePapan };

/* Dialog hidup di luar #wrap. Tanpa penangan ini, dialog akan tertinggal
   saat pengguna pindah modul atau menekan tombol kembali perangkat. */
let penjagaNavigasi = false;
function pasangNavigasiPapan() {
  if (penjagaNavigasi) return;
  penjagaNavigasi = true;
  onBeforeLeave((dari, ke) => {
    if (dari === 'klip' && ke !== 'klip') tutupDialogPapan();
  });
  daftarkanPenanganKembali(() => {
    if (cur !== 'klip') return false;
    return tutupDialogPapan();
  });
}

let penjagaTerpasang = false;
function pasangKunciOtomatisDanKedaluwarsa() {
  if (penjagaTerpasang || typeof window === 'undefined') return;
  penjagaTerpasang = true;
  let aktivitas = Date.now();
  const sentuh = () => { aktivitas = Date.now(); };
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, sentuh, { passive: true });
  const kunciJikaPerlu = async () => {
    try {
      const st = await muatPapanKlip();
      const menit = Number(st.pref.kunciOtomatisMenit) || 15;
      if (Date.now() - aktivitas >= menit * 60000 && st.koleksi.some(k => k.terkunci)) {
        kunciSemuaKoleksi();
        samarkanSemua();
        if (cur === 'klip') {
          const m = await import('./layar.js?v=20261216024527');
          m.renderUlang();
        }
      }
      const terhapus = await bersihkanKedaluwarsa();
      if (terhapus && cur === 'klip') {
        const m = await import('./layar.js?v=20261216024527');
        m.renderUlang();
      }
    } catch { /* papan terkunci / belum siap */ }
  };
  const timer = setInterval(kunciJikaPerlu, 30000);
  if (typeof timer.unref === 'function') timer.unref();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden') { sentuh(); return; }
    /* Saat aplikasi ke latar, kunci segera isi koleksi terproteksi. */
    try {
      kunciSemuaKoleksi();
      samarkanSemua();
      if (cur === 'klip') import('./layar.js?v=20261216024527').then(m => m.renderUlang()).catch(() => {});
    } catch { /* abaikan */ }
  });
}