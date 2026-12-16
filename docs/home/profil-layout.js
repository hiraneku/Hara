import { navigasiProfil, tujuanDock } from './dock.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { ambilTemaBeranda, DAFTAR_WIDGET_BERANDA, normalisasiTemaBeranda, ambilPresetPribadi, simpanPresetPribadi } from './beranda-tema.js?v=20261216024527';

const bawaan = [
  ['Produktif', ['fokus','agenda','musik','bento','lanjut','alat'], ['u-task', 'u-kal', 'u-rem', 'u-notes']],
  ['Belajar', ['agenda','coretan','bento','fokus','spotlight','alat'], ['u-notes', 'u-dokumen', 'u-asisten', 'u-rekaman']],
  ['Kreatif', ['lanjut','musik','coretan','kenangan','alat'], ['u-foto', 'u-pixel', 'u-zine', 'u-music']],
  ['Santai', ['sahabat','musik','kenangan','ringkas','alat'], ['u-music', 'u-ritme', 'u-asisten', 'u-notes']],
  ['Minimalis', ['spotlight','ringkas','alat'], ['u-notes', 'u-kal', 'u-task', 'u-rem']],
];

function susunan(urutan) {
  const tampil = Object.fromEntries(DAFTAR_WIDGET_BERANDA.map(({id}) => [id,urutan.includes(id)]));
  const lebar = Object.fromEntries(urutan.slice(1,3).filter(id => ['agenda','musik','coretan'].includes(id)).map(id => [id,2]));
  return {urutan,tampil,lebar:Object.keys(lebar).length === 2 ? lebar : {}};
}

export function bukaProfil(draf, perbarui) {
  const dialog = document.createElement('dialog');
  dialog.className = 'bh-galeri bh-profil';
  dialog.setAttribute('aria-labelledby','bh-profil-judul');
  dialog.innerHTML = `<header><h2 id="bh-profil-judul">${t('Profil tata letak')}</h2><button type="button" aria-label="${t('Tutup')}">×</button></header>
    <small>${t('Pilih untuk mengganti susunan draf, termasuk kunci dan tumpukan. Tema tidak berubah.')}</small>
    <label class="bh-profil-nav"><input type="checkbox" checked> ${t('Sertakan bilah favorit')}</label>
    <div class="bh-profil-daftar"></div>
    <form><input required maxlength="28" aria-label="${t('Nama profil')}" placeholder="${t('Nama profil')}"><button>${t('Simpan')}</button></form>
    <small role="status">${t('Simpan draf sebagai preset pribadi. Tetap tersedia meski editor dibatalkan.')}</small>`;
  dialog.querySelector('header button').onclick = () => dialog.close();
  const daftar = dialog.querySelector('.bh-profil-daftar');
  const sertakan = dialog.querySelector('[type=checkbox]');
  const fitur = tujuanDock();
  const gayaDock = draf.navigasi?.gayaDock ?? ambilTemaBeranda().gayaDock;
  function kartu(nama, raw, data) {
    const nav = sertakan.checked && navigasiProfil(data);
    const widget = normalisasiTemaBeranda({widget:raw}).widget;
    const ids = widget.urutan.filter(id => widget.tampil[id]);
    if (!ids.length) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    const ringkas = ids.slice(0,3).map(id => t(DAFTAR_WIDGET_BERANDA.find(w => w.id === id).nama));
    btn.innerHTML = `<strong>${esc(nama)}</strong><b>${ids.length}</b><small>${esc(ringkas.join(' · '))}${ids.length > 3 ? ' …' : ''}</small>`;
    const detail = document.createElement('small');
    detail.className = 'bh-profil-pintasan';
    detail.textContent = nav ? nav.dock.map(id => {
      const gaya = nav.gayaDock.fitur[id];
      return gaya?.folder || gaya?.nama || fitur.get(id)?.label || id;
    }).join(' · ') : t('Bilah tetap seperti sekarang');
    btn.append(detail);
    btn.onclick = () => { draf.profil(widget, nav || undefined); perbarui(); dialog.close(); };
    daftar.append(btn);
  }
  function isi() {
    daftar.replaceChildren();
    for (const [nama, ids, dock] of bawaan) kartu(t(nama), susunan(ids), {dock, gayaDock});
    const judul = document.createElement('strong');
    const pribadi = ambilPresetPribadi();
    judul.textContent = `${t('Preset pribadi saya')} · ${pribadi.length}/8`;
    daftar.append(judul);
    for (const item of pribadi) if (item.data.widget) kartu(item.nama,item.data.widget,item.data.navigasi);
  }
  sertakan.onchange = isi;
  dialog.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const input = dialog.querySelector('form input');
    const status = dialog.querySelector('[role=status]');
    if (!input.value.trim()) { status.textContent = t('Isi nama preset terlebih dahulu'); return; }
    const item = simpanPresetPribadi(input.value, draf, sertakan.checked);
    if (!item) { status.textContent = t('Gagal menyimpan. Periksa ruang penyimpanan dan batas 8 preset.'); return; }
    status.textContent = `${t('Preset disimpan')}: ${item.nama}`;
    input.value = '';
    isi();
    daftar.querySelector(':scope > strong')?.scrollIntoView({block:'start'});
  };
  isi();
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
