/* Perpindahan layar. Modul mendaftarkan view-nya lewat registerViews(). */
import { t as tr } from './i18n.js?v=20261212050212';
import { aturGulir } from './scroll.js?v=20261212050212';

const views  = {};
const titles = {};
export let cur = 'home';

/* Layar sebelum layar sekarang — untuk tombol \"Kembali\" di halaman yang
   tidak ada di bar navigasi (mis. Pengaturan). */
export let sebelumnya = 'home';

/* Dipanggil sebelum layar diganti — modul bisa menyimpan pekerjaannya. */
const beforeLeave = [];
export const onBeforeLeave = fn => beforeLeave.push(fn);

/* Layar anak → induk (mis. 'musik-eq' → 'musik'). Tombol kembali di layar anak
   pulang ke induknya; perpindahan induk↔anak tidak mengubah 'sebelumnya', jadi
   dari induk tombol kembali tetap menuju layar asal (mis. Beranda). */
const induk = {};

export function registerViews(map, titleMap, indukMap) {
  Object.assign(views, map);
  Object.assign(titles, titleMap || {});
  Object.assign(induk, indukMap || {});
}

const MUSIK_LAYAR = ['musik', 'musik-set', 'musik-daftar', 'musik-pustaka', 'musik-efek', 'musik-effect', 'musik-eq', 'musik-visual', 'musik-antrean', 'musik-pintar', 'musik-riwayat'];
const FOTO_LAYAR = ['foto'];
/* Persiapan ujian (C8): tiga layar dengan tombol kembali, tanpa navigasi bawah. */
const UJIAN_LAYAR = ['ujian', 'ujian-ruang', 'ujian-latihan'];

const akar = v => { while (induk[v]) v = induk[v]; return v; };
const saudara = (a, b) => akar(a) === akar(b);

/* Apakah layar sekarang punya induk (dipakai tombol panah kembali). */
export const adaInduk = () => !!(induk[cur] && views[induk[cur]]);

const LAYAR_DETAIL = new Set(['editor', 'kunci']);
const LAYAR_ALAT = new Set(['set', 'musik', 'foto', 'renamer', 'ujian', 'dashboard']);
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
    if (v !== cur && !saudara(v, cur)) sebelumnya = cur;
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
  const pakaiEd = isEd || v === 'kunci' || MUSIK_LAYAR.includes(v) || FOTO_LAYAR.includes(v) || UJIAN_LAYAR.includes(v);
  /* panah kembali ikut tampil di halaman yang tidak ada di nav bawah
     (Pengaturan) supaya selalu ada jalan keluar */
  const pakaiBack = pakaiEd || v === 'set';
  document.getElementById('back').style.display = pakaiBack ? 'grid' : 'none';
  /* hapus langsung dipindah ke menu \"···\" — mencegah salah ketuk */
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

/* Pulang ke layar sebelum layar sekarang (dipakai tombol Kembali). */
export function kembali() {
  if (adaInduk()) return go(induk[cur], { arah: 'balik' });
  go(sebelumnya && views[sebelumnya] ? sebelumnya : 'home', { arah: 'balik' });
}

/* Dipanggil setelah layar digambar — modul menyiapkan kursor, bar, dsb. */
const afterRender = [];
export const onAfterRender = fn => afterRender.push(fn);
