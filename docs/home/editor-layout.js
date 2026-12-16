import { pasangSeret } from './seret-layout.js?v=20261216024527';
import { buatDrafUrutan } from './tata-letak.js?v=20261216024527';
import { ambilTemaBeranda, DAFTAR_WIDGET_BERANDA, simpanUrutan } from './beranda-tema.js?v=20261216024527';
import { t } from '../core/i18n.js?v=20261216024527';
import { daftarkanPenanganKembali } from '../core/router.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';

let batal;
export function tutupEditorLayout() { batal?.(); }

function tombol(aksi, teks, label = teks) {
  const el = document.createElement('button');
  el.type = 'button';
  el.dataset.susun = aksi;
  el.textContent = teks;
  el.setAttribute('aria-label', label);
  el.title = label;
  return el;
}

export function bukaEditorLayout() {
  const wadah = document.getElementById('bh-tumpuk');
  if (!wadah || batal) return;
  const awal = ambilTemaBeranda().widget;
  const draf = buatDrafUrutan(awal);
  if (draf.aktif.length < 2) { toast(t('Tampilkan minimal dua widget')); return; }
  const slot = new Map([...wadah.children].map(el => [el.dataset.bhWidget, el]));
  const pemicu = document.activeElement;
  const panel = document.createElement('div');
  panel.className = 'bh-susun-panel';
  panel.setAttribute('role','group');
  panel.setAttribute('aria-label', t('Susun widget'));
  const urung = tombol('urung','↶',t('Urungkan'));
  const ulang = tombol('ulang','↷',t('Ulangi'));
  const selesai = tombol('selesai',t('Selesai'));
  panel.append(tombol('batal',t('Batal')), urung, ulang, selesai);
  const baris = new Map();
  const nonaktif = [];
  for (const {id,nama} of DAFTAR_WIDGET_BERANDA) {
    if (!draf.aktif.includes(id)) continue;
    const item = slot.get(id);
    for (const anak of item.children) {
      if (!anak.hasAttribute('inert')) { anak.setAttribute('inert',''); nonaktif.push(anak); }
    }
    const bar = document.createElement('div');
    bar.className = 'bh-susun-baris';
    const posisi = document.createElement('b');
    posisi.className = 'bh-susun-grip';
    posisi.title = t('Seret untuk ubah urutan');
    const judul = document.createElement('span');
    judul.textContent = t(nama);
    const naik = tombol('naik','↑',`${t('Pindah ke atas')}: ${t(nama)}`);
    const turun = tombol('turun','↓',`${t('Pindah ke bawah')}: ${t(nama)}`);
    bar.append(posisi, judul, naik, turun);
    item.prepend(bar);
    baris.set(id,{bar,posisi,naik,turun});
  }
  document.body.classList.add('bh-menyusun');
  document.body.append(panel);
  function susun(ids) {
    ids.forEach((id,i) => {
      const item = slot.get(id);
      if (wadah.children[i] !== item) wadah.insertBefore(item, wadah.children[i]);
      item.style.setProperty('--bh-i', i);
    });
  }
  function perbarui(id, aksi) {
    susun(draf.hasil());
    const aktif = draf.aktif;
    aktif.forEach((k,i) => {
      const r = baris.get(k);
      r.posisi.textContent = String(i+1).padStart(2,'0');
      r.naik.disabled = i === 0;
      r.turun.disabled = i === aktif.length-1;
    });
    urung.disabled = !draf.bisaUrung;
    ulang.disabled = !draf.bisaUlang;
    if (id) {
      const r = baris.get(id);
      const target = r[aksi]?.disabled ? (aksi === 'naik' ? r.turun : r.naik) : r[aksi];
      target?.focus({preventScroll:true});
      r.bar.scrollIntoView?.({block:'nearest'});
    }
  }
  const seret = pasangSeret(wadah, panel, (id, tujuan) => {
    draf.pindah(id, tujuan);
    perbarui();
    const bar = baris.get(id).bar;
    bar.scrollIntoView?.({block:'nearest'});
    if (!wadah.closest('.bh-gerak-hemat') && !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      bar.animate?.([{opacity:.5}, {opacity:1}], {duration:180});
    }
  });
  const kembali = daftarkanPenanganKembali(() => {
    if (!seret.batal()) tutupEditorLayout();
    return true;
  });
  function tutup(simpan) {
    if (simpan && !simpanUrutan(draf.hasil())) { toast(t('Urutan gagal disimpan')); return; }
    if (!simpan) susun(awal.urutan);
    seret.lepas();
    kembali();
    batal = null;
    document.removeEventListener('keydown', keyboard, true);
    wadah.removeEventListener('click', klik);
    baris.forEach(r => r.bar.remove());
    nonaktif.forEach(el => el.removeAttribute('inert'));
    document.body.classList.remove('bh-menyusun');
    panel.remove();
    if (pemicu?.isConnected) pemicu.focus({preventScroll:true});
  }
  function keyboard(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!seret.batal()) tutup(false); }
  }
  function klik(e) {
    const btn = e.target.closest('[data-susun]');
    if (!btn) return;
    seret.batal();
    const aksi = btn.dataset.susun;
    if (aksi === 'selesai' || aksi === 'batal') return tutup(aksi === 'selesai');
    const id = btn.closest('[data-bh-widget]')?.dataset.bhWidget;
    if (aksi === 'urung') draf.urung();
    else if (aksi === 'ulang') draf.ulang();
    else {
      const ids = draf.aktif;
      draf.pindah(id, ids[ids.indexOf(id)+(aksi === 'naik' ? -1 : 1)]);
    }
    perbarui(id,aksi);
    if (btn.disabled && !id) (aksi === 'urung' ? ulang : urung).focus();
  }
  batal = () => tutup(false);
  panel.addEventListener('click', klik);
  wadah.addEventListener('click', klik);
  document.addEventListener('keydown',keyboard,true);
  perbarui();
  selesai.focus({preventScroll:true});
  baris.get(draf.aktif[0]).bar.scrollIntoView?.({block:'start'});
}

/* Hanya ruang kosong: jangan rebut gesture kartu, bidang teks atau carousel. */
export function pasangTahanLayout() {
  let tahan;
  function hentikan() {
    clearTimeout(tahan?.timer);
    tahan = null;
  }
  document.addEventListener('pointerdown', e => {
    hentikan();
    if (batal || e.button !== 0 || !e.isPrimary || !e.target.matches('#bh-root,.bh-hero,#bh-tumpuk,.bh-atas')) return;
    tahan = { x:e.clientX, y:e.clientY, timer:setTimeout(() => {
      hentikan();
      if (e.target.isConnected) bukaEditorLayout();
    }, 600) };
  });
  document.addEventListener('pointermove', e => {
    if (tahan && Math.hypot(e.clientX-tahan.x, e.clientY-tahan.y) > 9) hentikan();
  }, { passive:true });
  for (const nama of ['pointerup','pointercancel','scroll']) document.addEventListener(nama,hentikan,true);
}
