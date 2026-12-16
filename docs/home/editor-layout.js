import { denganNavigasi, isiDock } from './dock.js?v=20261216024527';
import { bukaProfil } from './profil-layout.js?v=20261216024527';
import { tampilTumpukan, lepasTumpukan } from './tumpukan.js?v=20261216024527';
import { bukaGaleri } from './galeri-widget.js?v=20261216024527';
import { pasangSeret } from './seret-layout.js?v=20261216024527';
import { buatDrafUrutan, pasanganGrid, BISA_RINGKAS } from './tata-letak.js?v=20261216024527';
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
  lepasTumpukan(wadah);
  const temaAwal = ambilTemaBeranda();
  const awal = temaAwal.widget;
  const draf = buatDrafUrutan(awal);
  let galeri, intip = false, banding = false;
  const slot = new Map([...wadah.children].map(el => [el.dataset.bhWidget, el]));
  const pemicu = document.activeElement;
  const panel = document.createElement('div');
  panel.className = 'bh-susun-panel';
  panel.setAttribute('role','group');
  panel.setAttribute('aria-label', t('Susun widget'));
  const urung = tombol('urung','↶',t('Urungkan'));
  const ulang = tombol('ulang','↷',t('Ulangi'));
  const selesai = tombol('selesai',t('Selesai'));
  const tambah = tombol('galeri','+',t('Galeri widget'));
  panel.append(tombol('batal',t('Batal')), urung, ulang, tambah, selesai);
  const alat = document.createElement('div');
  alat.className = 'bh-susun-alat';
  const pulih = tombol('pulih',t('Pulihkan awal'));
  const lihat = tombol('lihat',t('Pratinjau'));
  const asli = tombol('asli',t('Tata letak awal'));
  const kembaliEdit = tombol('edit',t('Kembali ke editor'));
  alat.append(pulih, tombol('profil',t('Profil')), lihat, asli, kembaliEdit);
  panel.append(alat);
  const baris = new Map();
  const nonaktif = [];
  for (const {id,nama} of DAFTAR_WIDGET_BERANDA) {

    const item = slot.get(id);
    for (const anak of item.children) {
      if (!anak.hasAttribute('inert')) { anak.setAttribute('inert',''); nonaktif.push(anak); }
    }
    const bar = document.createElement('div');
    bar.className = 'bh-susun-baris';
    const posisi = document.createElement('b');
    posisi.className = 'bh-susun-grip';
    posisi.title = t('Seret untuk ubah urutan');
    const judul = tombol('kunci', t(nama), `${t('Kunci posisi')}: ${t(nama)}`);
    const naik = tombol('naik','↑',`${t('Pindah ke atas')}: ${t(nama)}`);
    const turun = tombol('turun','↓',`${t('Pindah ke bawah')}: ${t(nama)}`);
    bar.append(posisi, judul, naik, turun);
    if (BISA_RINGKAS.includes(id)) {
      const ukuran = tombol('ukuran','',`${t('Setengah lebar')}: ${t(nama)}`);
      bar.append(ukuran);
    }
    const petunjuk = document.createElement('small');
    petunjuk.hidden = true;
    petunjuk.className = 'bh-susun-petunjuk';
    petunjuk.setAttribute('role','status');
    const gabung = tombol('tumpuk',t('Tumpuk dengan atas'),`${t('Tumpuk dengan atas')}: ${t(nama)}`);
    const cerdas = tombol('cerdas', t('Tumpukan cerdas'), `${t('Tumpukan cerdas')}: ${t(nama)}`);
    const info = document.createElement('small');
    info.textContent = t('Pilih halaman awal sesuai waktu lokal, tanpa rotasi otomatis.');
    cerdas.append(info);
    cerdas.setAttribute('aria-description', info.textContent);
    item.prepend(bar, gabung, cerdas, petunjuk);
    baris.set(id,{cerdas,gabung,bar,judul,posisi,naik,turun,petunjuk});
  }
  document.body.classList.add('bh-menyusun');
  document.body.append(panel);
  function susun(ids, lebar, tampil, navigasi) {
    const dock = wadah.querySelector('.bh-alat');
    const tema = denganNavigasi(temaAwal, navigasi);
    const tanda = JSON.stringify([tema.dock,tema.gayaDock]);
    if (dock && dock.dataset.dockIds !== tanda) {
      dock.innerHTML = isiDock(tema.dock, tema.gayaDock);
      dock.dataset.dockIds = tanda;
      delete dock.dataset.hari;
    }
    const kecil = pasanganGrid(ids.filter(k => tampil[k]), lebar);
    ids.forEach((id,i) => {
      const item = slot.get(id);
      if (item.hidden && tampil[id]) item.dispatchEvent(new CustomEvent('bh-pratinjau', { bubbles:true }));
      item.hidden = !tampil[id];
      if (wadah.children[i] !== item) wadah.insertBefore(item, wadah.children[i]);
      item.dataset.span = kecil.has(id) ? 2 : 4;
      item.style.setProperty('--bh-i', i);
    });
  }
  function mode(pratinjau, awalAktif = false) {
    // Pertahankan kartu yang sedang dibaca ketika tinggi kontrol berubah.
    const jangkar = [...wadah.children].find(el => !el.hidden && el.getBoundingClientRect().bottom > 84);
    const atas = jangkar?.getBoundingClientRect().top;
    intip = pratinjau;
    banding = awalAktif;
    document.body.classList.toggle('bh-intip-layout', intip);
    asli.setAttribute('aria-pressed', String(banding));
    asli.disabled = !draf.berubah;
    lepasTumpukan(wadah);
    if (banding) susun(awal.urutan, awal.lebar, awal.tampil);
    else perbarui();
    if (intip) tampilTumpukan(wadah, banding ? awal : draf, true);
    if (jangkar && !jangkar.hidden) {
      const target = slot.get(jangkar.dataset.halamanAktif) || jangkar;
      window.scrollBy(0, target.getBoundingClientRect().top - atas);
    } else wadah.scrollIntoView({block:'start'});
    (intip ? (banding || document.activeElement === asli ? asli : kembaliEdit) : lihat).focus({preventScroll:true});
  }
  function perbarui(id, aksi) {
    pulih.disabled = !draf.berubah;
    const lebar = draf.lebar;
    susun(draf.hasil(), lebar, draf.tampil, draf.navigasi);
    const aktif = draf.aktif;
    const sambung = draf.sambung;
    const cerdas = draf.cerdas;
    const kunci = draf.kunci;
    aktif.forEach((k,i) => {
      const r = baris.get(k);
      r.cerdas.hidden = !!sambung[k] || sambung[aktif[i+1]] !== k;
      r.cerdas.setAttribute('aria-pressed', String(!!cerdas[k]));
      r.gabung.hidden = i === 0;
      r.gabung.setAttribute('aria-pressed', String(!!sambung[k]));
      r.gabung.textContent = t(sambung[k] ? 'Pisahkan' : 'Tumpuk dengan atas');
      r.gabung.setAttribute('aria-label', `${r.gabung.textContent}: ${r.judul.textContent}`);
      r.posisi.textContent = String(i+1).padStart(2,'0');
      const ukuran = r.bar.querySelector('[data-susun="ukuran"]');
      if (ukuran) {
        const kecil = lebar[k] === 2;
        ukuran.setAttribute('aria-pressed', String(kecil));
        ukuran.textContent = kecil ? '½' : '1';
        r.petunjuk.hidden = !kecil || slot.get(k).dataset.span === '2';
        r.petunjuk.textContent = r.petunjuk.hidden ? '' : t('Pilih setengah lebar pada dua widget berurutan');
      }
      const tetap = !!kunci[k];
      r.judul.setAttribute('aria-pressed', String(tetap));
      r.posisi.classList.toggle('bh-susun-grip', !tetap);
      r.posisi.title = t(tetap ? 'Kunci posisi' : 'Seret untuk ubah urutan');
      r.naik.disabled = tetap || i === 0 || !!kunci[aktif[i-1]];
      r.turun.disabled = tetap || i === aktif.length-1 || !!kunci[aktif[i+1]];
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
    if (galeri?.open) galeri.close();
    else if (intip) mode(false);
    else if (!seret.batal()) tutupEditorLayout();
    return true;
  });
  function tutup(simpan) {
    if (simpan && !simpanUrutan(draf.hasil(), draf.lebar, draf.tampil, draf.kunci, draf.sambung, draf.cerdas, draf.navigasi)) { toast(t('Urutan gagal disimpan')); return; }
    if (galeri?.open) galeri.close();
    lepasTumpukan(wadah);
    if (!simpan) susun(awal.urutan, awal.lebar, awal.tampil);
    seret.lepas();
    kembali();
    batal = null;
    document.removeEventListener('keydown', keyboard, true);
    wadah.removeEventListener('click', klik);
    baris.forEach(r => { r.cerdas.remove(); r.gabung.remove(); r.bar.remove(); r.petunjuk.remove(); });
    nonaktif.forEach(el => el.removeAttribute('inert'));
    document.body.classList.remove('bh-menyusun','bh-intip-layout');
    panel.remove();
    wadah.dispatchEvent(new CustomEvent('bh-editor-selesai', {bubbles:true}));
    tampilTumpukan(wadah, simpan ? draf : awal);
    if (pemicu?.isConnected) pemicu.focus({preventScroll:true});
  }
  function keyboard(e) {
    if (galeri?.open) return;
    if (e.key === 'Escape' && intip) {
      e.preventDefault(); e.stopPropagation(); mode(false); return;
    }
    if (!intip && (e.ctrlKey || e.metaKey) && !e.altKey && !e.target.isContentEditable &&
        !e.target.closest?.('input,textarea,select') && ['z','y'].includes(e.key.toLowerCase())) {
      e.preventDefault(); e.stopPropagation();
      seret.batal();
      if (e.shiftKey || e.key.toLowerCase() === 'y') draf.ulang();
      else draf.urung();
      perbarui();
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!seret.batal()) tutup(false); }
  }
  function klik(e) {
    const btn = e.target.closest('[data-susun]');
    if (!btn) return;
    seret.batal();
    const aksi = btn.dataset.susun;
    if (aksi === 'lihat') return mode(true);
    if (aksi === 'edit') return mode(false);
    if (aksi === 'asli') return mode(true, !banding);
    if (aksi === 'pulih') {
      draf.pulihkan(); perbarui(); urung.focus(); return;
    }
    if (aksi === 'profil') { galeri = bukaProfil(draf, perbarui); return; }
    if (aksi === 'galeri') { galeri = bukaGaleri(draf, perbarui); return; }
    if (aksi === 'selesai' || aksi === 'batal') return tutup(aksi === 'selesai');
    const id = btn.closest('[data-bh-widget]')?.dataset.bhWidget;
    if (aksi === 'cerdas') { draf.ubahCerdas(id); perbarui(); return; }
    if (aksi === 'tumpuk') { draf.tumpuk(id); perbarui(); return; }
    if (aksi === 'ukuran' || aksi === 'kunci') {
      if (aksi === 'kunci') draf.ubahKunci(id);
      else draf.ubahLebar(id);
      perbarui();
      btn.focus({ preventScroll: true });
      return;
    }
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
  if (!draf.aktif.length) tambah.click();
  else baris.get(draf.aktif[0]).bar.scrollIntoView?.({block:'start'});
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
