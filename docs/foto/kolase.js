/* F2.6: Pembuat Kolase Multi-Foto (2–6 foto) 100% offline.
   Mendukung pemilihan 2–6 foto, tata letak otomatis sesuai jumlah foto,
   rasio output (1:1, 4:5, 3:4, 16:9, 9:16), jarak celah, sudut melengkung,
   warna latar, tukar posisi, lalu unduh langsung atau lanjut edit di Studio Foto! */

import { esc } from '../core/dom.js?v=20261212080826';
import { t as tr } from '../core/i18n.js?v=20261212080826';
import { toast } from '../core/toast.js?v=20261212080826';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261212080826';
import { daftarTataLetakKolase } from './logika.js?v=20261212080826';
import { muatGambarDariBlob, renderKolaseKeKanvas, renderPhotoboothKeKanvas, renderScrapbookKeKanvas } from './mesin.js?v=20261212080826';
import { ikon } from './ikon.js?v=20261212080826';

const MODE_KOLASE = [
  { id: 'grid',       label: 'Grid' },
  { id: 'photobooth', label: 'Photobooth 4-Pose' },
  { id: 'scrapbook',  label: 'Scrapbook' },
];

const RASIO_KOLASE = [
  { id: '1:1',  label: '1:1',  w: 1440, h: 1440 },
  { id: '4:5',  label: '4:5',  w: 1200, h: 1500 },
  { id: '3:4',  label: '3:4',  w: 1200, h: 1600 },
  { id: '16:9', label: '16:9', w: 1600, h: 900  },
  { id: '9:16', label: '9:16', w: 900,  h: 1600 },
];

const WARNA_LATAR = ['#ffffff', '#0f1115', '#f5efe6', '#fce7f3', '#e0f2fe', '#dcfce7', '#fef3c7'];

export function bukaDialogKolase({ onLanjutEdit, modeAwal = 'grid' }) {
  document.getElementById('ft-modal')?.remove();

  const item = []; /* [{ id, nama, img, url }] */
  let mode = MODE_KOLASE.some(m => m.id === modeAwal) ? modeAwal : 'grid';
  let layoutIdx = 0;
  let rasioId = '1:1';
  let celah = 14;
  let sudut = 14;
  let latar = mode === 'scrapbook' ? '#f5efe6' : '#ffffff';
  let judulStrip = 'HARA 4CUTS';
  let subStrip = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
  let seedScrap = 1;

  const modal = document.createElement('div');
  modal.id = 'ft-modal';
  modal.className = 'ft-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', tr('Buat Kolase'));

  const bersihkan = () => {
    for (const x of item) { try { URL.revokeObjectURL(x.url); } catch {} }
    modal.remove();
  };

  const ambilLayoutAktif = () => {
    const daftar = daftarTataLetakKolase(Math.max(2, item.length));
    if (layoutIdx >= daftar.length) layoutIdx = 0;
    return { daftar, aktif: daftar[layoutIdx] };
  };

  const gambarPratinjau = () => {
    const c = modal.querySelector('#ft-kolase-prev');
    if (!c) return;
    const imgs = item.map(x => x.img);
    if (mode === 'photobooth') {
      renderPhotoboothKeKanvas(imgs, c, {
        lebar: 180, tinggi: 540, celah: Math.round(celah * 0.4), sudut: Math.round(sudut * 0.4),
        latar, judul: judulStrip, sub: subStrip,
      });
      return;
    }
    const ras = RASIO_KOLASE.find(x => x.id === rasioId) || RASIO_KOLASE[0];
    const skala = 420 / Math.max(ras.w, ras.h);
    if (mode === 'scrapbook') {
      renderScrapbookKeKanvas(imgs, c, {
        lebar: Math.round(ras.w * skala), tinggi: Math.round(ras.h * skala), latar, seed: seedScrap,
      });
      return;
    }
    const { aktif } = ambilLayoutAktif();
    renderKolaseKeKanvas(
      imgs,
      aktif.sel,
      c,
      {
        lebar: Math.round(ras.w * skala),
        tinggi: Math.round(ras.h * skala),
        celah: Math.round(celah * skala),
        sudut: Math.round(sudut * skala),
        latar,
      }
    );
  };

  const renderIsi = () => {
    const { daftar } = ambilLayoutAktif();
    const siap = item.length >= 2;
    modal.innerHTML = `<div class="ft-modal-kartu ft-modal-kolase">
      <div class="ft-modal-kepala">
        <h3>${ikon('kolase')} ${tr('Buat Kolase')} <small>(${item.length}/6)</small></h3>
        <button type="button" class="ft-btn-ikon" data-ft-kol="tutup" aria-label="${tr('Tutup')}">${ikon('tutup')}</button>
      </div>
      <div class="ft-modal-badan">
        <input type="file" id="ft-kolase-file" accept="image/*" multiple hidden>

        <div class="ft-param-strip">
          ${MODE_KOLASE.map(m => `<button type="button" class="ft-pill${mode === m.id ? ' on' : ''}" data-ft-kol-mode="${m.id}">${tr(m.label)}</button>`).join('')}
        </div>

        <div class="ft-kolase-prev-wrap">
          <canvas id="ft-kolase-prev" class="ft-kolase-prev"></canvas>
        </div>

        <div class="ft-kolase-slot-bar">
          ${item.map((x, i) => `<span class="ft-kolase-slot">
            <img src="${x.url}" alt="">
            ${i > 0 ? `<button type="button" class="ft-slot-geser" data-ft-kol-geser="${i}" title="${tr('Geser ke kiri')}">←</button>` : ''}
            <button type="button" class="ft-slot-x" data-ft-kol-hapus="${i}" aria-label="${tr('Hapus')}">${ikon('tutup')}</button>
          </span>`).join('')}
          ${item.length < 6 ? `<button type="button" class="ft-kolase-tambah" data-ft-kol="tambah">${ikon('tambah')}<span>${tr('Pilih Foto')}</span></button>` : ''}
        </div>

        ${mode === 'grid' ? `<div class="ft-strip-chip">
          ${daftar.map((l, i) => `<button type="button" class="ft-pill${i === layoutIdx ? ' on' : ''}" data-ft-kol-layout="${i}">${tr(l.label)}</button>`).join('')}
          <span class="ft-pemisah"></span>
          ${RASIO_KOLASE.map(r => `<button type="button" class="ft-chip${r.id === rasioId ? ' on' : ''}" data-ft-kol-rasio="${r.id}">${r.label}</button>`).join('')}
        </div>` : (mode === 'scrapbook' ? `<div class="ft-strip-chip">
          <button type="button" class="ft-chip ft-chip-aksen" data-ft-kol="acak-scrap">${ikon('reset')} ${tr('Acak Posisi')}</button>
          <span class="ft-pemisah"></span>
          ${RASIO_KOLASE.map(r => `<button type="button" class="ft-chip${r.id === rasioId ? ' on' : ''}" data-ft-kol-rasio="${r.id}">${r.label}</button>`).join('')}
        </div>` : `<div class="ft-grid-input-2">
          <input type="text" class="ft-input-mini" data-ft-kol-judul value="${esc(judulStrip)}" maxlength="32" placeholder="${esc(tr('Judul strip…'))}">
          <input type="text" class="ft-input-mini" data-ft-kol-sub value="${esc(subStrip)}" maxlength="32" placeholder="${esc(tr('Tanggal / catatan…'))}">
        </div>`)}

        <div class="ft-strip-chip">
          ${WARNA_LATAR.map(w => `<button type="button" class="ft-warna-dot${latar === w ? ' on' : ''}" data-ft-kol-warna="${w}" style="background:${w}" aria-label="${w}"></button>`).join('')}
          <input type="color" class="ft-color-pick" data-ft-kol-warna-pick value="${esc(latar)}" aria-label="${tr('Warna latar kolase')}">
        </div>

        ${mode !== 'scrapbook' ? `<div class="ft-grid-slider-2">
          <label class="ft-mini-sl">
            <span>${tr('Jarak celah')} <b data-ft-kol-vc>${celah}</b></span>
            <input class="ft-slider" type="range" data-ft-kol-sl="celah" min="0" max="48" step="2" value="${celah}">
          </label>
          <label class="ft-mini-sl">
            <span>${tr('Sudut')} <b data-ft-kol-vs>${sudut}</b></span>
            <input class="ft-slider" type="range" data-ft-kol-sl="sudut" min="0" max="40" step="2" value="${sudut}">
          </label>
        </div>` : ''}
      </div>
      <div class="ft-modal-kaki">
        <button type="button" class="ft-btn-sekunder" data-ft-kol="unduh"${siap ? '' : ' disabled'}>${ikon('ekspor')} ${tr('Unduh')}</button>
        <button type="button" class="ft-btn-utama" data-ft-kol="edit"${siap ? '' : ' disabled'}>${ikon('centang')} ${tr('Edit di Studio')}</button>
      </div>
    </div>`;
    gambarPratinjau();
  };

  const bangunBlobPenuh = () => new Promise((res, rej) => {
    const full = document.createElement('canvas');
    const imgs = item.map(x => x.img);
    if (mode === 'photobooth') {
      renderPhotoboothKeKanvas(imgs, full, {
        lebar: 600, tinggi: 1800, celah, sudut, latar, judul: judulStrip, sub: subStrip,
      });
    } else if (mode === 'scrapbook') {
      const ras = RASIO_KOLASE.find(x => x.id === rasioId) || RASIO_KOLASE[0];
      renderScrapbookKeKanvas(imgs, full, { lebar: ras.w, tinggi: ras.h, latar, seed: seedScrap });
    } else {
      const ras = RASIO_KOLASE.find(x => x.id === rasioId) || RASIO_KOLASE[0];
      const { aktif } = ambilLayoutAktif();
      renderKolaseKeKanvas(imgs, aktif.sel, full, {
        lebar: ras.w, tinggi: ras.h, celah, sudut, latar,
      });
    }
    if (typeof full.toBlob === 'function') {
      full.toBlob(b => (b ? res(b) : rej(new Error('Gagal membuat kolase'))), 'image/jpeg', 0.94);
    } else {
      try {
        const d = full.toDataURL('image/jpeg', 0.94);
        const bin = atob(d.split(',')[1] || '');
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        res(new Blob([arr], { type: 'image/jpeg' }));
      } catch (e) { rej(e); }
    }
  });

  renderIsi();
  document.body.appendChild(modal);

  modal.addEventListener('click', async e => {
    if (e.target === modal || e.target.closest('[data-ft-kol="tutup"]')) { bersihkan(); return; }
    if (e.target.closest('[data-ft-kol="tambah"]')) { modal.querySelector('#ft-kolase-file')?.click(); return; }
    if (e.target.closest('[data-ft-kol="acak-scrap"]')) { seedScrap++; gambarPratinjau(); return; }

    const bMode = e.target.closest('[data-ft-kol-mode]');
    if (bMode) { mode = bMode.dataset.ftKolMode; renderIsi(); return; }

    const lay = e.target.closest('[data-ft-kol-layout]');
    if (lay) { layoutIdx = Number(lay.dataset.ftKolLayout) || 0; renderIsi(); return; }

    const ras = e.target.closest('[data-ft-kol-rasio]');
    if (ras) { rasioId = ras.dataset.ftKolRasio; renderIsi(); return; }

    const w = e.target.closest('[data-ft-kol-warna]');
    if (w) { latar = w.dataset.ftKolWarna; renderIsi(); return; }

    const hp = e.target.closest('[data-ft-kol-hapus]');
    if (hp) {
      const idx = Number(hp.dataset.ftKolHapus);
      const [buang] = item.splice(idx, 1);
      if (buang) { try { URL.revokeObjectURL(buang.url); } catch {} }
      renderIsi();
      return;
    }

    const gs = e.target.closest('[data-ft-kol-geser]');
    if (gs) {
      const idx = Number(gs.dataset.ftKolGeser);
      if (idx > 0 && idx < item.length) {
        [item[idx - 1], item[idx]] = [item[idx], item[idx - 1]];
        renderIsi();
      }
      return;
    }

    if (e.target.closest('[data-ft-kol="unduh"]') && item.length >= 2) {
      try {
        const blob = await bangunBlobPenuh();
        await simpanBerkasPerangkat(`hara-kolase-${Date.now().toString(36)}.jpg`, blob, 'image/jpeg');
        toast(tr('Kolase tersimpan'));
        bersihkan();
      } catch {
        toast(tr('Gagal membuat kolase'));
      }
      return;
    }

    if (e.target.closest('[data-ft-kol="edit"]') && item.length >= 2) {
      try {
        const blob = await bangunBlobPenuh();
        bersihkan();
        if (typeof onLanjutEdit === 'function') await onLanjutEdit(blob, 'kolase-hara.jpg');
      } catch {
        toast(tr('Gagal membuat kolase'));
      }
    }
  });

  modal.addEventListener('input', e => {
    const sl = e.target?.closest?.('[data-ft-kol-sl]');
    if (sl) {
      const v = Number(sl.value) || 0;
      if (sl.dataset.ftKolSl === 'celah') {
        celah = v;
        const el = modal.querySelector('[data-ft-kol-vc]');
        if (el) el.textContent = String(v);
      } else {
        sudut = v;
        const el = modal.querySelector('[data-ft-kol-vs]');
        if (el) el.textContent = String(v);
      }
      gambarPratinjau();
      return;
    }
    if (e.target?.matches?.('[data-ft-kol-warna-pick]')) {
      latar = e.target.value;
      gambarPratinjau();
      return;
    }
    if (e.target?.matches?.('[data-ft-kol-judul]')) {
      judulStrip = e.target.value.slice(0, 32);
      gambarPratinjau();
      return;
    }
    if (e.target?.matches?.('[data-ft-kol-sub]')) {
      subStrip = e.target.value.slice(0, 32);
      gambarPratinjau();
    }
  });

  modal.addEventListener('change', async e => {
    if (e.target && e.target.id === 'ft-kolase-file') {
      const files = [...(e.target.files || [])].filter(f => f.type.startsWith('image/'));
      e.target.value = '';
      for (const f of files) {
        if (item.length >= 6) break;
        try {
          const loaded = await muatGambarDariBlob(f);
          item.push({ id: 'k_' + item.length + '_' + Date.now(), nama: f.name, img: loaded.preview, url: loaded.url });
        } catch { /* lewati berkas rusak */ }
      }
      renderIsi();
    }
  });
}
