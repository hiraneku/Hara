import { cur } from '../core/router.js?v=20261216024527';
import { bukaPintasanDompet } from '../dompet/layar.js?v=20261216024527';
import { bukaTujuanMedia } from './tautan-media.js?v=20261216024527';
import { state } from '../core/store.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { punyaKunci } from '../notes/kunci.js?v=20261216024527';
import { openNote } from '../notes/model.js?v=20261216024527';
import { bukaJurnalHari } from '../notes/harian.js?v=20261216024527';

// Preferensi perangkat, bukan bagian dari tema atau preset yang dibagikan.
const KEY = 'hara.beranda.tautan-catatan.v1';
export function tujuanCatatan() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v?.jenis === 'jurnal') return {jenis:'jurnal'};
    if (v?.jenis === 'catatan' && typeof v.id === 'string' && v.id) return {jenis:'catatan',id:v.id};
  } catch {}
  return {jenis:'daftar'};
}

export function layakDisematkan(n) {
  return !!(n?.id && !n.deletedAt && !n.archived && !n.trashed && !n.trashedAt && !n.locked && !punyaKunci(n));
}

// Sebuah impor atau pembacaan IndexedDB bisa selesai setelah ketukan berikutnya.
let urutanDock = 0;
export function batalkanTujuanDock() { urutanDock++; }

export function bukaTujuanDock(fitur) {
  const tiket = ++urutanDock;
  const berlaku = () => tiket === urutanDock && cur === 'home';
  if (fitur.id === 'u-asisten') return import('../asisten/layar.js?v=20261216024527').then(m => {
    if (berlaku()) return m.bukaPintasanAsisten();
  }, () => { if (berlaku()) fitur.jalan(); });
  if (fitur.id === 'u-dompet') return bukaPintasanDompet();
  if (fitur.id === 'u-notes') {
    const tujuan = tujuanCatatan();
    if (tujuan.jenis === 'jurnal') return bukaJurnalHari();
    if (tujuan.jenis === 'catatan') {
      const n = state.notes.find(x => x?.id === tujuan.id);
      if (layakDisematkan(n)) return openNote(n.id);
      toast(t('Catatan tidak tersedia. Membuka daftar catatan.'));
    }
  }
  return bukaTujuanMedia(fitur, berlaku);
}

// Judul hanya dimuat saat pemilih dibuka. Batasi DOM untuk koleksi besar.
export function pasangPemilihCatatan(bg) {
  bg.addEventListener('toggle', e => {
    const panel = e.target;
    if (!panel.matches?.('[data-tautan-catatan]')) return;
    const isi = panel.querySelector('.bh-tautan-isi');
    isi.replaceChildren();
    if (!panel.open) return;
    isiPemilihCatatan(isi, tujuanCatatan());
  },true);
}

export function isiPemilihCatatan(isi, awal, pilih) {
  const nama = n => n.title?.trim() || t('Tanpa judul');
  let catatan = state.notes.filter(layakDisematkan);
  const cari = document.createElement('input');
  cari.type = 'search';
  cari.className = 'bh-sh-in';
  cari.placeholder = t('Cari catatan');
  cari.setAttribute('aria-label',cari.placeholder);
  const daftar = document.createElement('div');
  daftar.className = 'bh-tautan-daftar';
  const status = document.createElement('small');
  status.setAttribute('role','status');
  function tombol(teks, jenis, id) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.tujuan = jenis;
    btn.textContent = teks;
    btn.setAttribute('aria-pressed', String(awal.jenis === jenis && awal.id === id));
    btn.onclick = () => {
      if (id && !layakDisematkan(state.notes.find(n => n.id === id))) {
        status.textContent = t('Catatan tidak tersedia');
        btn.remove();
        return;
      }
      if (pilih) { pilih(id); return; }
      try {
        if (jenis === 'daftar') localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, JSON.stringify({jenis,id}));
      } catch { status.textContent = t('Pengaturan gagal disimpan'); return; }
      awal.jenis = jenis;
      awal.id = id;
      isi.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed',String(b === btn)));
      status.textContent = t('Pintasan diperbarui');
    };
    return btn;
  }
  let offset = 0;
  const halaman = document.createElement('div');
  halaman.className = 'bh-tautan-halaman';
  function arah(delta, label) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.onclick = () => { offset += delta; render(); };
    return btn;
  }
  const balik = arah(-40,t('Sebelumnya'));
  const lanjut = arah(40,t('Berikutnya'));
  halaman.append(balik, lanjut);
  function render() {
    const q = cari.value.trim().toLowerCase();
    const hasil = catatan.filter(n => layakDisematkan(n) && nama(n).toLowerCase().includes(q));
    const aktif = hasil.findIndex(n => n.id === awal.id);
    if (aktif > 0) hasil.unshift(...hasil.splice(aktif,1));
    if (offset >= hasil.length) offset = 0;
    halaman.hidden = hasil.length <= 40;
    balik.disabled = !offset;
    lanjut.disabled = offset + 40 >= hasil.length;
    daftar.replaceChildren(...hasil.slice(offset,offset+40).map(n => tombol(nama(n),'catatan',n.id)));
    daftar.scrollTop = 0;
    status.textContent = hasil.length ? `${offset+1}–${Math.min(offset+40,hasil.length)} / ${hasil.length}` : t('Catatan tidak tersedia');
  }
  cari.oninput = () => { offset = 0; render(); };
  if (!pilih) isi.append(tombol(t('Daftar catatan'),'daftar'),tombol(t('Jurnal hari ini'),'jurnal'));
  isi.append(cari,daftar,halaman,status);
  render();
  if (awal.id && !catatan.some(n => n.id === awal.id)) status.textContent = t('Catatan tidak tersedia');
  return () => {
    catatan = state.notes.filter(layakDisematkan);
    const atas = daftar.scrollTop;
    const indeks = [...daftar.children].indexOf(document.activeElement);
    render();
    daftar.scrollTop = atas;
    if (indeks >= 0) (daftar.children[indeks] || cari).focus({preventScroll:true});
  };
}
