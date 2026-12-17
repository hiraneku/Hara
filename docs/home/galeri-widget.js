import { t } from '../core/i18n.js?v=20261216024527';
import { esc } from '../core/dom.js?v=20261216024527';
import { DAFTAR_WIDGET_BERANDA } from './beranda-tema.js?v=20261216024527';
import { BISA_RINGKAS } from './tata-letak.js?v=20261216024527';

const kategori = {
  hari: ['ringkas','agenda','fokus','bento','habit'],
  media: ['musik','lanjut','kenangan'],
  pribadi: ['sahabat','coretan','kilas','spotlight','alat'],
};
// Ilustrasi statis, tidak pernah menjalankan render widget atau membaca data pengguna.
const gambar = {
  spotlight: '<rect x="17" y="17" width="86" height="26" rx="13"/><circle cx="33" cy="29" r="5"/><path d="m37 33 4 4m7-7h24m12 0h9m-4-5v10"/>',
  sahabat: '<path d="M35 40H26V13h54v27H49L35 49Z M88 26v18h-9v6l-8-6H56"/><path d="m53 18 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/>',
  ringkas: '<path d="M19 36h82M29 43h62M47 50h26M43 36a17 17 0 0 1 34 0M60 7v6M35 14l5 5m40 0 5-5M28 26l6 2m52 0 6-2"/>',
  fokus: '<path d="m31 15 4 4 7-8m-11 20 4 4 7-8m8-12h36M50 31h29M50 47h34"/><circle cx="36" cy="47" r="4"/>',
  musik: '<path d="M17 28v4m8-12v20m8-15v10m54-10v10m8-15v20m8-12v4"/><circle cx="60" cy="30" r="19"/><path d="M56 23v14l11-7Z"/>',
  agenda: '<rect x="35" y="11" width="50" height="40" rx="7"/><path d="M35 23h50M47 7v9M73 7v9M46 31h4m8 0h4m8 0h4M46 41h4m8 0h4m8 0h4"/>',
  bento: '<circle cx="42" cy="30" r="19"/><path d="M42 17v13l9 5M72 20h20M72 30h14M72 40h24"/>',
  lanjut: '<rect x="13" y="16" width="28" height="32" rx="5"/><rect x="46" y="10" width="28" height="38" rx="5"/><rect x="79" y="16" width="28" height="32" rx="5"/><path d="M54 37l12-12m-7 0h7v7"/>',
  kenangan: '<rect x="30" y="10" width="60" height="40" rx="6"/><circle cx="46" cy="22" r="4"/><path d="m31 42 17-10 9 6 15-15 18 16"/>',
  coretan: '<path d="M57 13H34v36h43V34M45 24h9M45 33h6m9 5 2-9L83 8l7 7-21 21Z M79 12l7 7"/>',
  habit: '<path d="M26 15h68M26 45h68"/>'+[30,50,70,90].map(x=>`<circle cx="${x}" cy="30" r="7"/>`).join('')+'<path d="m27 30 2 2 4-5m14 3 2 2 4-5"/>',
  kilas: '<path d="M36 23a22 22 0 1 1 3 20M33 12l2 12 12-3M57 16v15l9 6"/>',
  alat: [20,42,64,86].map(x=>`<rect x="${x}" y="21" width="16" height="18" rx="5"/>`).join(''),
};

export function bukaGaleri(draf, perbarui) {
  const dialog = document.createElement('dialog');
  dialog.className = 'bh-galeri';
  dialog.setAttribute('aria-labelledby','bh-galeri-judul');
  const grup = { semua:t('Semua'), hari:t('Hari ini'), media:t('Media'), pribadi:t('Personal') };
  dialog.innerHTML = `<header><h2 id="bh-galeri-judul">${t('Galeri widget')}</h2><button type="button" data-tutup-galeri aria-label="${t('Tutup')}">×</button></header>
    <input type="search" autofocus aria-label="${t('Cari widget')}" placeholder="${t('Cari widget')}…">
    <div class="bh-galeri-filter">${Object.entries(grup).map(([id,nama])=>`<button type="button" data-grup="${id}" aria-pressed="${id==='semua'}">${nama}</button>`).join('')}</div>
    <div class="bh-galeri-daftar"></div>
    <footer><span role="status"></span><button type="button" data-tutup-galeri>${t('Kembali ke editor')}</button></footer>`;
  const daftar = dialog.querySelector('.bh-galeri-daftar');
  const cari = dialog.querySelector('input');
  let pilihan = 'semua';
  const kartu = DAFTAR_WIDGET_BERANDA.map(({id,nama,ket}) => {
    const grupId = Object.keys(kategori).find(k=>kategori[k].includes(id)) || 'pribadi';
    const el = document.createElement('article');
    el.dataset.jenis = grupId;
    el.innerHTML = `<div class="bh-galeri-seni" aria-hidden="true"><svg viewBox="0 0 120 60">${gambar[id] || (id.startsWith('semat') ? gambar.fokus : id.startsWith('coretan') ? gambar.coretan : '')}</svg></div>
      <strong>${esc(t(nama))}</strong><small>${esc(t(ket))}</small>
      <div class="bh-galeri-ukuran">${t('Lebar widget')}: ${BISA_RINGKAS.includes(id) ? '½ · 1' : '1'}</div><button type="button" data-widget-id="${id}"></button>`;
    daftar.append(el);
    return {id, nama:t(nama), el, grupId, teks:`${t(nama)} ${t(ket)} ${id}`.toLowerCase()};
  });
  const kosong = document.createElement('p');
  kosong.textContent = t('Widget tidak ditemukan');
  daftar.append(kosong);
  function segarkan() {
    const q = cari.value.trim().toLowerCase();
    const aktif = draf.aktif;
    let jumlah = 0;
    for (const {id,nama,el,teks,grupId} of kartu) {
      el.hidden = (pilihan !== 'semua' && pilihan !== grupId) || !teks.includes(q);
      if (!el.hidden) jumlah++;
      const btn = el.querySelector('button');
      const on = aktif.includes(id);
      btn.textContent = on ? `✓ ${t('Sembunyikan')}` : `＋ ${t('Tambah')}`;
      btn.setAttribute('aria-label',`${on ? t('Sembunyikan') : t('Tambah')}: ${nama}`);
      btn.setAttribute('aria-pressed',String(on));
      btn.disabled = on && aktif.length === 1;
    }
    kosong.hidden = jumlah > 0;
    dialog.querySelector('[role=status]').textContent = `${aktif.length} / ${kartu.length} ${t('Tampil')}`;
  }
  dialog.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.hasAttribute('data-tutup-galeri')) return dialog.close();
    if (btn.dataset.grup) {
      pilihan = btn.dataset.grup;
      dialog.querySelectorAll('[data-grup]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
      daftar.scrollTop = 0;
    } else if (btn.dataset.widgetId) {
      draf.toggle(btn.dataset.widgetId);
      perbarui();
    }
    segarkan();
  });
  cari.addEventListener('input',()=>{ segarkan(); daftar.scrollTop=0; });
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  segarkan();
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
