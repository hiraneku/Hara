/* Perpindahan layar + tumpukan riwayat navigasi + tombol Back perangkat (Android & PWA).
   Modul mendaftarkan view-nya lewat registerViews(). */
import { t as tr } from './i18n.js?v=20261216024527';
import { aturGulir } from './scroll.js?v=20261216024527';
import { toast } from './toast.js?v=20261216024527';

const views  = {};
const titles = {};
export let cur = 'home';

/* Layar sebelum layar sekarang — untuk tombol "Kembali" di halaman yang
   tidak ada di bar navigasi (mis. Pengaturan). */
export let sebelumnya = 'home';

/* Tumpukan riwayat layar sejati agar tombol Back fisik / gestur HP kembali
   urut ke layar/tab sebelumnya alih-alih menutup aplikasi. */
const MAKS_RIWAYAT = 40;
let riwayatLayar = [];

/* Penangan tombol Back prioritas tinggi (modal, sheet, palette, editor foto, dll.).
   Dijalankan urutan LIFO (terakhir didaftarkan diperiksa paling dulu). */
const penanganKembali = [];
let waktuKonfirmasiKeluar = 0;
const JEDA_KONFIRMASI_KELUAR_MS = 2000;

/* Dipanggil sebelum layar diganti — modul bisa menyimpan pekerjaannya. */
const beforeLeave = [];
export const onBeforeLeave = fn => beforeLeave.push(fn);

/* Daftarkan penangan tombol Back perangkat. Fungsi mengembalikan true jika
   sudah menangani (mis. menutup modal), false untuk lanjut ke navigasi layar.
   Mengembalikan fungsi pembatalan pendaftaran. */
export function daftarkanPenanganKembali(fn) {
  if (typeof fn !== 'function') return () => {};
  penanganKembali.push(fn);
  return () => {
    const i = penanganKembali.indexOf(fn);
    if (i >= 0) penanganKembali.splice(i, 1);
  };
}

export const daftarRiwayatLayar = () => [...riwayatLayar];
export function resetRiwayatLayar() {
  riwayatLayar = [];
  waktuKonfirmasiKeluar = 0;
}

/* Layar anak → induk (mis. 'musik-eq' → 'musik'). Tombol kembali di layar anak
   pulang ke induknya; perpindahan induk↔anak tidak mengubah 'sebelumnya', jadi
   dari induk tombol kembali tetap menuju layar asal (mis. Beranda). */
const induk = {};

export function registerViews(map, titleMap, indukMap) {
  Object.assign(views, map);
  Object.assign(titles, titleMap || {});
  Object.assign(induk, indukMap || {});
}

const MUSIK_LAYAR = ['musik', 'musik-set', 'musik-daftar', 'musik-pustaka', 'musik-efek', 'musik-effect', 'musik-eq', 'musik-visual', 'musik-ai', 'musik-antrean', 'musik-pintar', 'musik-riwayat'];
const FOTO_LAYAR = ['foto'];
/* Persiapan ujian (C8): tiga layar dengan tombol kembali, tanpa navigasi bawah. */
const UJIAN_LAYAR = ['ujian', 'ujian-ruang', 'ujian-latihan'];
const ASISTEN_LAYAR = ['asisten', 'asisten-studio', 'asisten-lab', 'asisten-mesin'];
const KREATIF_UTIL_LAYAR = ['dompet', 'ritme', 'zine', 'qr', 'dokumen', 'kalkulator', 'rekaman', 'audio-editor', 'klip'];

const akar = v => { while (induk[v]) v = induk[v]; return v; };
const saudara = (a, b) => akar(a) === akar(b);

/* Apakah layar sekarang punya induk (dipakai tombol panah kembali). */
export const adaInduk = () => !!(induk[cur] && views[induk[cur]]);

const LAYAR_DETAIL = new Set(['editor', 'kunci']);
const LAYAR_ALAT = new Set(['set', 'musik', 'foto', 'renamer', 'ujian', 'dashboard', 'asisten', 'dompet', 'ritme', 'zine', 'qr', 'dokumen', 'kalkulator', 'rekaman', 'audio-editor', 'klip']);
const TR_KELAS = ['tr-maju', 'tr-balik', 'tr-tab'];

let sudahRenderPertama = false;
let timerTransisi = null;
let timerJudul = null;

function adalahLeluhur(calon, anak) {
  let k = induk[anak];
  let batas = 0;
  while (k && batas++ < 10) {
    if (k === calon) return true;
    k = induk[k];
  }
  return false;
}

/* Tentukan arah transisi antar layar agar perpindahan terasa alami:
   - maju  : masuk ke layar anak/cucu, editor, kunci, atau alat dari Beranda
   - balik : kembali ke induk/leluhur, pulang ke Beranda, atau keluar dari editor/alat
   - tab   : pindah antar layar sejajar (Catatan ↔ Tugas ↔ Reminder ↔ Cari) */
export function arahTransisi(dari, ke, opsi = {}) {
  if (opsi.arah === 'maju' || opsi.arah === 'balik' || opsi.arah === 'tab') return opsi.arah;
  if (!dari || dari === ke) return null;
  if (adalahLeluhur(dari, ke)) return 'maju';
  if (adalahLeluhur(ke, dari)) return 'balik';
  if (LAYAR_DETAIL.has(ke)) return 'maju';
  if (LAYAR_DETAIL.has(dari)) return 'balik';
  if (dari === 'home') return 'maju';
  if (ke === 'home') return 'balik';
  if (LAYAR_ALAT.has(ke) && !LAYAR_ALAT.has(dari)) return 'maju';
  if (LAYAR_ALAT.has(dari) && !LAYAR_ALAT.has(ke)) return 'balik';
  return 'tab';
}

function terapkanAnimasiLayar(w, arah) {
  if (!w || !w.classList) return;
  clearTimeout(timerTransisi);
  w.classList.remove(...TR_KELAS);
  if (!arah) return;
  const kelas = 'tr-' + arah;
  /* Paksa restart animasi bila transisi dipicu beruntun cepat. */
  void w.offsetWidth;
  w.classList.add(kelas);
  const bersihkan = () => {
    clearTimeout(timerTransisi);
    w.classList.remove(kelas);
  };
  w.addEventListener('animationend', e => {
    if (e.target && e.target.parentElement === w) bersihkan();
  }, { once: true });
  timerTransisi = setTimeout(bersihkan, 280);
  if (typeof timerTransisi.unref === 'function') timerTransisi.unref();
}

function terapkanAnimasiJudul(elJudul, teksBaru, berubah) {
  if (!elJudul) return;
  const teksLama = elJudul.textContent;
  elJudul.textContent = teksBaru;
  if (!berubah || !teksBaru || teksBaru === teksLama || !elJudul.classList) return;
  clearTimeout(timerJudul);
  elJudul.classList.remove('tr-judul');
  void elJudul.offsetWidth;
  elJudul.classList.add('tr-judul');
  const bersihkan = () => {
    clearTimeout(timerJudul);
    elJudul.classList.remove('tr-judul');
  };
  elJudul.addEventListener('animationend', bersihkan, { once: true });
  timerJudul = setTimeout(bersihkan, 220);
  if (typeof timerJudul.unref === 'function') timerJudul.unref();
}

/* opsi.segar: gambar ulang layar yang SAMA tanpa mengusik keadaannya —
   onBeforeLeave tidak dijalankan (mode pilih & sejenisnya tetap hidup) dan
   posisi gulir dipulihkan ke opsi.gulir. Dipakai untuk memuat baris daftar
   berikutnya (P3). */
export function go(v, opsi = {}) {
  if (!views[v]) return;
  const dari = cur;
  const layarBerubah = sudahRenderPertama && !opsi.segar && !opsi.tanpaAnimasi && v !== dari;
  const arah = layarBerubah ? arahTransisi(dari, v, opsi) : null;

  if (!opsi.segar) {
    beforeLeave.forEach(fn => { try { fn(cur, v); } catch (e) {} });
    if (v !== cur && !opsi.dariRiwayat) {
      if (!saudara(v, cur)) sebelumnya = cur;
      if (v === 'home') {
        riwayatLayar = [];
        sebelumnya = 'home';
      } else if (sudahRenderPertama) {
        if (riwayatLayar[riwayatLayar.length - 1] !== dari) {
          riwayatLayar.push(dari);
          if (riwayatLayar.length > MAKS_RIWAYAT) riwayatLayar.shift();
        }
      }
      waktuKonfirmasiKeluar = 0;
    } else if (v !== cur && opsi.dariRiwayat) {
      if (v === 'home') {
        riwayatLayar = [];
        sebelumnya = 'home';
      } else {
        /* Saat mundur dari riwayat/tombol Kembali, jangan timpa 'sebelumnya' dengan layar
           yang baru saja ditinggalkan — cegah loop ping-pong (mis. asisten <-> musik). */
        let calon = 'home';
        for (let i = riwayatLayar.length - 1; i >= 0; i--) {
          const r = riwayatLayar[i];
          if (r && r !== v && !saudara(r, v) && views[r]) { calon = r; break; }
        }
        sebelumnya = calon;
      }
      waktuKonfirmasiKeluar = 0;
    }
  }
  cur = v;

  const w = document.getElementById('wrap');
  w.innerHTML = views[v]();
  aturGulir(opsi.segar ? (opsi.gulir || 0) : 0);
  terapkanAnimasiLayar(w, arah);

  /* Judul layar disimpan sebagai kunci bahasa Indonesia (id) dan
     diterjemahkan saat digambar — mengganti bahasa lalu render ulang
     (go ke layar yang sama) langsung menyegarkan judulnya. */
  terapkanAnimasiJudul(document.getElementById('title'), titles[v] ? tr(titles[v]) : '', layarBerubah);

  const isEd = v === 'editor';
  /* layar kunci (D19) tampil seperti editor: tanpa nav bawah & fab,
     dengan panah kembali — jalannya cuma dua: buka PIN atau kembali */
  const pakaiEd = isEd || v === 'kunci' || MUSIK_LAYAR.includes(v) || FOTO_LAYAR.includes(v) || UJIAN_LAYAR.includes(v) || ASISTEN_LAYAR.includes(v) || KREATIF_UTIL_LAYAR.includes(v);
  /* panah kembali ikut tampil di halaman yang tidak ada di nav bawah
     (Pengaturan) supaya selalu ada jalan keluar */
  const pakaiBack = pakaiEd || v === 'set';
  document.getElementById('back').style.display = pakaiBack ? 'grid' : 'none';
  /* hapus langsung dipindah ke menu "···" — mencegah salah ketuk */
  document.getElementById('del').style.display  = 'none';
  document.getElementById('dots').style.display = isEd ? 'grid' : 'none';
  const hamojiBtn = document.getElementById('hamoji-btn');
  if (hamojiBtn) hamojiBtn.style.display = isEd ? 'grid' : 'none';
  document.getElementById('mech').classList.toggle('on', isEd);
  document.getElementById('bnav').classList.toggle('hide', pakaiEd);
  for (const id of ['fab', 'fab-bnav']) document.getElementById(id)?.classList.toggle('hide', pakaiEd);
  document.querySelectorAll('.nav-i,.bnav button')
    .forEach(b => b.classList.toggle('on', b.dataset.go === v));

  sudahRenderPertama = true;
  afterRender.forEach(fn => { try { fn(v); } catch (e) {} });
}

/* Pulang ke layar sebelum layar sekarang (dipakai tombol Kembali di header).
   Selalu mengurai tumpukan riwayat agar perpindahan antar alat (mis. asisten -> musik)
   selalu dapat pulang tuntas ke Beranda tanpa berputar loop. */
export function kembali() {
  if (adaInduk()) {
    const tujuan = induk[cur];
    if (riwayatLayar[riwayatLayar.length - 1] === tujuan) riwayatLayar.pop();
    return go(tujuan, { arah: 'balik', dariRiwayat: true });
  }
  while (riwayatLayar.length > 0) {
    const tujuan = riwayatLayar.pop();
    if (tujuan && tujuan !== cur && views[tujuan]) {
      return go(tujuan, { arah: 'balik', dariRiwayat: true });
    }
  }
  const tujuan = sebelumnya && sebelumnya !== cur && views[sebelumnya] ? sebelumnya : 'home';
  go(tujuan, { arah: 'balik', dariRiwayat: true });
}

/* Pulang mengikuti tumpukan riwayat layar sejati (dipakai tombol Back fisik / gestur HP).
   Mengembalikan true jika berhasil kembali ke layar sebelumnya, false jika sudah di Beranda. */
export function kembaliRiwayat() {
  if (adaInduk()) {
    const tujuan = induk[cur];
    if (riwayatLayar[riwayatLayar.length - 1] === tujuan) riwayatLayar.pop();
    go(tujuan, { arah: 'balik', dariRiwayat: true });
    return true;
  }
  while (riwayatLayar.length > 0) {
    const tujuan = riwayatLayar.pop();
    if (tujuan && tujuan !== cur && views[tujuan]) {
      go(tujuan, { arah: 'balik', dariRiwayat: true });
      return true;
    }
  }
  if (cur !== 'home' && views.home) {
    go('home', { arah: 'balik', dariRiwayat: true });
    return true;
  }
  return false;
}

/* Penangan tunggal tombol Back fisik / gestur tepi Android & browser:
   1. Tutup overlay/modal/popup/sheet/palette/editor foto yang terbuka (LIFO).
   2. Kembali ke layar/tab sebelumnya di riwayat navigasi.
   3. Di Beranda: ketuk 2× dalam 2 detik untuk keluar ke latar belakang (tanpa menutup paksa). */
export function tanganiTombolKembaliPerangkat(opsi = {}) {
  const sekarang = typeof opsi.sekarang === 'number' ? opsi.sekarang : Date.now();

  for (let i = penanganKembali.length - 1; i >= 0; i--) {
    try {
      if (penanganKembali[i]() === true) {
        waktuKonfirmasiKeluar = 0;
        return { ditangani: true, aksi: 'overlay' };
      }
    } catch { /* lanjut ke penangan berikutnya */ }
  }

  if (kembaliRiwayat()) {
    waktuKonfirmasiKeluar = 0;
    return { ditangani: true, aksi: 'navigasi', layar: cur };
  }

  /* Sudah di Beranda tanpa tumpukan tersisa: minta ketukan kedua untuk keluar. */
  if (waktuKonfirmasiKeluar > 0 && (sekarang - waktuKonfirmasiKeluar) <= JEDA_KONFIRMASI_KELUAR_MS) {
    waktuKonfirmasiKeluar = 0;
    return { ditangani: false, aksi: 'keluar' };
  }

  waktuKonfirmasiKeluar = sekarang;
  if (!opsi.tanpaToast) toast(tr('Tekan kembali sekali lagi untuk keluar'));
  return { ditangani: true, aksi: 'konfirmasi-keluar' };
}

/* Dipanggil setelah layar digambar — modul menyiapkan kursor, bar, dsb. */
const afterRender = [];
export const onAfterRender = fn => afterRender.push(fn);
