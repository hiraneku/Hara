/* Studio Zine & Komik — Layar Editor Multi-Halaman Interaktif (Batch 1 Upgraded).
   - IndexedDB proyek besar + Rak Proyek (baru, duplikat, ganti, hapus, cari) + auto-kompres unggahan
   - 9 tata letak (incl. 4-Koma, Splash+Inset, Diagonal), Flip H/V, Rotasi, Swap, Cover/Contain, Gaya Bingkai
   - Inspektor balon lengkap (font asli Canvas, warna bg/teks, lebar, bayangan, duplikat, layer, tarik ekor)
   - Manajemen halaman (urut ←/→, Sampul/Isi/Penutup, nomor halaman otomatis)
   - Mode Baca Penuh (LTR/Manga RTL, Spread 2-Hal, Webtoon) + pintasan keyboard + Undo/Redo hemat RAM */

import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261216024527';
import {
  RASIO_ZINE, KERTAS_ZINE, FILTER_PANEL, JENIS_BALON, TATA_LETAK_ZINE,
  GAYA_BINGKAI, FONT_BALON, JENIS_HALAMAN_ZINE, ARAH_BACA_ZINE,
  PRESET_SPEEDLINE, PRESET_RISO, STIKER_KOMIK, buatStikerKomik, buatProyekDariTemplate,
  proyekZineBaru, normalisasiProyekZine, buatHalamanZine, buatBalon, gantiLayoutHalaman, hitungRectPanel,
  idAcakZine, tukarPanelHalaman, geserUrutanHalaman, duplikatBalonHalaman,
  geserLayerBalon, hitungBoxBalonNorm, buatPoolUndoZine,
  bangunStoryboardDariTeks, jawabTanyaZine,
} from './logika.js?v=20261216024527';
import {
  muatProyekZineAktif, simpanProyekZine, daftarProyekZineAsync, duplikatProyekZine, hapusProyekZine,
  daftarAsetStudioFoto, ambilDataUrlFoto, daftarAsetStudioPiksel,
} from './simpan.js?v=20261216024527';
import { kompresGambarDataUrl } from './aset-db.js?v=20261216024527';
import {
  renderHalamanZineKeKanvas, eksporHalamanPng, eksporWebtoonPng, eksporZinePdf,
  renderMiniZineA4KeKanvas, eksporMiniZineA4Png, eksporZineCbz,
} from './render.js?v=20261216024527';
import { renderModalRakProyek, renderModalBaca } from './b1-ui.js?v=20261216024527';
import { renderModalTemplateZine, renderModalMiniZine } from './b2-ui.js?v=20261216024527';
import { renderModalEksporPro } from './b3-ui.js?v=20261216024527';
import { state, save } from '../core/store.js?v=20261216024527';
import { makeNote, makeBlock, plainText } from '../notes/note-model.js?v=20261216024527';

let proyek = null;
let halIdx = 0;
let panelAktif = 0;
let swapSumber = -1;
let balonAktifId = '';
let modeSketsa = false;
let warnaSketsa = '#181816';
let tebalSketsa = 4;
let goresAktif = null;
let tabInspektor = 'halaman';
let modalAset = null;
let modalRak = null;
let modalBaca = null;
let modalTemplate = false;
let modalMiniZine = false;
let modalEksporPro = null; // null | { tab, kualitasPdf, cropMarks }
const undoPool = buatPoolUndoZine(25);
let lastRects = [];
let lastBalonBoxes = [];
let dragState = null; // { mode: 'balon'|'tail', id, dx, dy }
let sudahHidratasiIdb = false;
let dipasang = false;
let rafId = 0;

const ico = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

function pastikanProyek() {
  if (!proyek) proyek = muatProyekZineAktif();
  halIdx = Math.min(Math.max(0, halIdx), proyek.halaman.length - 1);
  return proyek;
}

const halAktif = () => pastikanProyek().halaman[halIdx];

function catatUndo() {
  undoPool.catat(pastikanProyek());
}

function simpanOtomatis() {
  simpanProyekZine(pastikanProyek());
}

function renderKanvasBaca() {
  if (!modalBaca || !proyek) return;
  document.querySelectorAll('[data-zn-rc]').forEach(cv => {
    const idx = Number(cv.dataset.znRc);
    if (idx >= 0 && idx < proyek.halaman.length) {
      renderHalamanZineKeKanvas(cv, proyek, idx, { untukEkspor: true, lebar: modalBaca.mode === 'spread' ? 560 : 720 });
    }
  });
}

function jadwalkanRenderKanvas() {
  if (rafId) return;
  const jalankan = () => {
    rafId = 0;
    const cv = document.getElementById('zn-canvas');
    if (cv && proyek) {
      renderHalamanZineKeKanvas(cv, proyek, halIdx, { panelAktif, balonAktifId })
        .then(info => { lastRects = info.rects || []; lastBalonBoxes = info.balonBoxes || []; });
    }
    if (modalBaca) renderKanvasBaca();
    if (modalMiniZine) {
      const mcv = document.getElementById('zn-minizine-cv');
      if (mcv) renderMiniZineA4KeKanvas(mcv, proyek);
    }
  };
  if (typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(jalankan);
  else setTimeout(jalankan, 0);
}

function renderInspektorHalaman(p, hal) {
  return `
    <div class="zn-section-title">${esc(tr('Tata Letak Panel'))}</div>
    <div class="zn-grid-3">
      ${TATA_LETAK_ZINE.map(l => `<button type="button" class="zn-chip ${hal.layoutId === l.id ? 'on' : ''}" data-zn-layout="${l.id}">${esc(tr(l.label))}</button>`).join('')}
    </div>
    <div class="zn-section-title">${esc(tr('Jenis & Sampul'))}</div>
    <div class="zn-grid-3">
      ${JENIS_HALAMAN_ZINE.map(j => `<button type="button" class="zn-chip ${(hal.jenis || 'isi') === j.id ? 'on' : ''}" data-zn-jenis-hal="${j.id}">${esc(tr(j.label))}</button>`).join('')}
    </div>
    ${hal.jenis === 'sampul' ? `<div class="zn-grid-2">
      <input type="text" class="zn-input" data-zn-hprop="judulCover" value="${esc(hal.judulCover || '')}" placeholder="${esc(tr('Judul sampul…'))}" maxlength="80">
      <input type="text" class="zn-input" data-zn-hprop="subjudulCover" value="${esc(hal.subjudulCover || '')}" placeholder="${esc(tr('Subjudul…'))}" maxlength="100">
      <input type="text" class="zn-input" data-zn-pmeta="penulis" value="${esc(p.penulis || '')}" placeholder="${esc(tr('Penulis…'))}" maxlength="60">
      <input type="text" class="zn-input" data-zn-pmeta="edisi" value="${esc(p.edisi || '')}" placeholder="${esc(tr('Edisi (Vol. 1)'))}" maxlength="24">
    </div>` : ''}
    <div class="zn-section-title">${esc(tr('Rasio & Arah Baca'))}</div>
    <div class="zn-grid-2">
      ${RASIO_ZINE.map(r => `<button type="button" class="zn-chip ${p.rasio === r.id ? 'on' : ''}" data-zn-rasio="${r.id}">${esc(tr(r.label))}</button>`).join('')}
    </div>
    <div class="zn-grid-3">
      ${ARAH_BACA_ZINE.map(a => `<button type="button" class="zn-chip ${(p.arahBaca || 'ltr') === a.id ? 'on' : ''}" data-zn-arah="${a.id}">${esc(tr(a.label))}</button>`).join('')}
    </div>
    <div class="zn-section-title">${esc(tr('Nada Kertas & Gaya Bingkai'))}</div>
    <div class="zn-grid-2">
      ${KERTAS_ZINE.map(k => `<button type="button" class="zn-chip ${p.kertas === k.id ? 'on' : ''}" data-zn-kertas="${k.id}">
        <span class="zn-paper-dot" style="background:${k.bg}"></span>${esc(tr(k.label))}
      </button>`).join('')}
    </div>
    <div class="zn-grid-2">
      ${GAYA_BINGKAI.map(g => `<button type="button" class="zn-chip ${(p.gayaBingkai || 'solid') === g.id ? 'on' : ''}" data-zn-bingkai="${g.id}">${esc(tr(g.label))}</button>`).join('')}
    </div>
    <div class="zn-section-title">${esc(tr('Risograph Dual-Tone & Tekstur'))}</div>
    <div class="zn-grid-3">
      ${PRESET_RISO.map(r => `<button type="button" class="zn-chip ${(p.presetRiso || 'tidak') === r.id ? 'on' : ''}" data-zn-riso="${r.id}">${esc(tr(r.label))}</button>`).join('')}
    </div>
    <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Grain Kertas'))}</span><b>${p.grainKertas || 0}%</b></span>
      <input type="range" class="zn-range" min="0" max="100" value="${p.grainKertas || 0}" data-zn-prop="grainKertas">
    </label>
    <label class="zn-row-inline" style="font-size:12.5px;font-weight:600;color:var(--muted);cursor:pointer">
      <input type="checkbox" data-zn-no-hal ${p.tampilNoHal !== false ? 'checked' : ''}> ${esc(tr('Nomor halaman otomatis'))}
    </label>
    <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Jarak Panel (Gutter)'))}</span><b>${p.gutter}px</b></span>
      <input type="range" class="zn-range" min="0" max="44" value="${p.gutter}" data-zn-prop="gutter">
    </label>
    <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Tebal Garis Tinta'))}</span><b>${p.border}px</b></span>
      <input type="range" class="zn-range" min="0" max="12" value="${p.border}" data-zn-prop="border">
    </label>
    <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Sudut Panel'))}</span><b>${p.radius}px</b></span>
      <input type="range" class="zn-range" min="0" max="24" value="${p.radius}" data-zn-prop="radius">
    </label>
    <div class="zn-grid-2">
      <button type="button" class="zn-btn soft" data-zn-geser-hal="-1" ${halIdx <= 0 ? 'disabled style="opacity:.45"' : ''}>‹ ${esc(tr('Geser Kiri'))}</button>
      <button type="button" class="zn-btn soft" data-zn-geser-hal="1" ${halIdx >= p.halaman.length - 1 ? 'disabled style="opacity:.45"' : ''}>${esc(tr('Geser Kanan'))} ›</button>
      <button type="button" class="zn-btn soft" data-zn-dup-hal>${ico('i-copy')} ${esc(tr('Duplikat Hal.'))}</button>
      <button type="button" class="zn-btn danger" data-zn-del-hal ${p.halaman.length <= 1 ? 'disabled style="opacity:.45"' : ''}>${ico('i-trash')} ${esc(tr('Hapus Hal.'))}</button>
    </div>
  `;
}

function renderInspektorPanel(hal) {
  const idx = Math.min(Math.max(0, panelAktif), hal.panel.length - 1);
  const pn = hal.panel[idx];
  return `
    <div class="zn-section-title">${esc(tr('Panel #{n}', { n: idx + 1 }))}</div>
    <div class="zn-grid-2">
      <button type="button" class="zn-btn primary" data-zn-buka-aset>${ico('i-gallery')} ${esc(tr('Dari Studio'))}</button>
      <button type="button" class="zn-btn soft" data-zn-upload-btn>${ico('i-img')} ${esc(tr('Unggah'))}</button>
    </div>
    <div class="zn-grid-3">
      <button type="button" class="zn-chip ${pn.flipX ? 'on' : ''}" data-zn-flip="x">${esc(tr('Balik H'))}</button>
      <button type="button" class="zn-chip ${pn.flipY ? 'on' : ''}" data-zn-flip="y">${esc(tr('Balik V'))}</button>
      <button type="button" class="zn-chip ${pn.fitMode === 'contain' ? 'on' : ''}" data-zn-fit>${esc(pn.fitMode === 'contain' ? tr('Muat Penuh') : tr('Isi Penuh'))}</button>
    </div>
    <div class="zn-grid-2">
      <button type="button" class="zn-btn ${swapSumber >= 0 ? 'primary' : 'soft'}" data-zn-swap>${esc(swapSumber >= 0 ? tr('Ketuk Panel Tujuan…') : tr('Tukar Panel'))}</button>
      ${pn.src ? `<button type="button" class="zn-btn danger" data-zn-kosong-panel>${ico('i-eraser')} ${esc(tr('Kosongkan'))}</button>` : '<span></span>'}
    </div>
    <div class="zn-section-title">${esc(tr('Filter Komik'))}</div>
    <div class="zn-grid-3">
      ${FILTER_PANEL.map(f => `<button type="button" class="zn-chip ${pn.filter === f.id ? 'on' : ''}" data-zn-filter="${f.id}">${esc(tr(f.label))}</button>`).join('')}
    </div>
    <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Intensitas Filter'))}</span><b>${Math.round((pn.intensitasFilter ?? 1) * 100)}%</b></span>
      <input type="range" class="zn-range" min="0.2" max="1.8" step="0.05" value="${pn.intensitasFilter ?? 1}" data-zn-pprop="intensitasFilter">
    </label>
    <div class="zn-section-title">${esc(tr('Speedlines & Sketsa Panel'))}</div>
    <div class="zn-grid-3">
      ${PRESET_SPEEDLINE.map(s => `<button type="button" class="zn-chip ${(pn.speedline || 'tidak') === s.id ? 'on' : ''}" data-zn-speedline="${s.id}">${esc(tr(s.label))}</button>`).join('')}
    </div>
    <div class="zn-row-inline">
      <button type="button" class="zn-btn ${modeSketsa ? 'primary' : 'soft'}" data-zn-toggle-sketsa>${ico('i-edit')} ${esc(modeSketsa ? tr('Selesai Gambar') : tr('Gambar Tinta'))}</button>
      <input type="color" class="zn-input" style="width:42px;height:36px;padding:3px" value="${esc(warnaSketsa)}" data-zn-warna-sketsa aria-label="${esc(tr('Warna tinta'))}">
      ${pn.sketsa?.length ? `<button type="button" class="zn-btn danger" data-zn-hapus-sketsa>${esc(tr('Hapus Coretan'))}</button>` : ''}
    </div>
    <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Zoom'))}</span><b>${(pn.zoom || 1).toFixed(2)}×</b></span>
      <input type="range" class="zn-range" min="1" max="3.5" step="0.05" value="${pn.zoom || 1}" data-zn-pprop="zoom">
    </label>
    <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Rotasi'))}</span><b>${pn.rotasi || 0}°</b></span>
      <input type="range" class="zn-range" min="-180" max="180" step="1" value="${pn.rotasi || 0}" data-zn-pprop="rotasi">
    </label>
    <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Geser Kiri/Kanan'))}</span><b>${Math.round((pn.panX || 0) * 100)}%</b></span>
      <input type="range" class="zn-range" min="-1" max="1" step="0.05" value="${pn.panX || 0}" data-zn-pprop="panX">
    </label>
    <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Geser Atas/Bawah'))}</span><b>${Math.round((pn.panY || 0) * 100)}%</b></span>
      <input type="range" class="zn-range" min="-1" max="1" step="0.05" value="${pn.panY || 0}" data-zn-pprop="panY">
    </label>
  `;
}

function renderInspektorBalon(hal) {
  const b = hal.balon.find(x => x.id === balonAktifId);
  return `
    <div class="zn-section-title">${esc(tr('Tambah Elemen'))}</div>
    <div class="zn-grid-3">
      ${JENIS_BALON.map(j => `<button type="button" class="zn-chip" data-zn-add-balon="${j.id}">+ ${esc(tr(j.label))}</button>`).join('')}
    </div>
    <div class="zn-section-title">${esc(tr('Stiker Vektor Komik'))}</div>
    <div class="zn-grid-3">
      ${STIKER_KOMIK.map(s => `<button type="button" class="zn-chip" data-zn-add-stiker="${s.id}">+ ${esc(tr(s.label))}</button>`).join('')}
    </div>
    ${hal.stiker?.length ? `<button type="button" class="zn-btn danger" data-zn-hapus-stiker>${ico('i-trash')} ${esc(tr('Hapus Stiker ({n})', { n: hal.stiker.length }))}</button>` : ''}
    ${b ? `
      <div class="zn-section-title">${esc(tr('Atur Balon Terpilih'))}</div>
      <label class="zn-field">${esc(tr('Teks'))}
        <textarea class="zn-textarea" data-zn-bprop="teks" maxlength="160">${esc(b.teks)}</textarea>
      </label>
      <div class="zn-grid-2">
        <label class="zn-field">${esc(tr('Font'))}
          <select class="zn-select" data-zn-bprop="font">
            ${FONT_BALON.map(f => `<option value="${f.id}" ${(b.font || 'komik') === f.id ? 'selected' : ''}>${esc(tr(f.label))}</option>`).join('')}
          </select>
        </label>
        <label class="zn-field">${esc(tr('Arah Ekor'))}
          <select class="zn-select" data-zn-bprop="ekor">
            <option value="kiri" ${b.ekor === 'kiri' ? 'selected' : ''}>${esc(tr('Kiri'))}</option>
            <option value="tengah" ${b.ekor === 'tengah' ? 'selected' : ''}>${esc(tr('Tengah'))}</option>
            <option value="kanan" ${b.ekor === 'kanan' ? 'selected' : ''}>${esc(tr('Kanan'))}</option>
            <option value="tanpa" ${b.ekor === 'tanpa' ? 'selected' : ''}>${esc(tr('Tanpa'))}</option>
          </select>
        </label>
        <label class="zn-field">${esc(tr('Latar'))}
          <input type="color" class="zn-input" style="padding:3px" value="${esc(b.warnaBg || '#FFFFFF')}" data-zn-bprop="warnaBg">
        </label>
        <label class="zn-field">${esc(tr('Teks'))}
          <input type="color" class="zn-input" style="padding:3px" value="${esc(b.warnaTeks || '#181816')}" data-zn-bprop="warnaTeks">
        </label>
      </div>
      <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Lebar Balon'))}</span><b>${Math.round((b.lebar || 0.38) * 100)}%</b></span>
        <input type="range" class="zn-range" min="0.18" max="0.86" step="0.02" value="${b.lebar || 0.38}" data-zn-bprop="lebar">
      </label>
      <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Ukuran Font'))}</span><b>${b.ukuranFont}px</b></span>
        <input type="range" class="zn-range" min="14" max="60" value="${b.ukuranFont}" data-zn-bprop="ukuranFont">
      </label>
      <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Tebal Garis'))}</span><b>${(b.tebalGaris ?? 3.2).toFixed(1)}px</b></span>
        <input type="range" class="zn-range" min="0" max="8" step="0.4" value="${b.tebalGaris ?? 3.2}" data-zn-bprop="tebalGaris">
      </label>
      <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Rotasi'))}</span><b>${b.rotasi}°</b></span>
        <input type="range" class="zn-range" min="-35" max="35" value="${b.rotasi}" data-zn-bprop="rotasi">
      </label>
      <label class="zn-row-inline" style="font-size:12.5px;font-weight:600;color:var(--muted);cursor:pointer">
        <input type="checkbox" data-zn-bshadow ${b.bayangan ? 'checked' : ''}> ${esc(tr('Bayangan komik'))}
      </label>
      <div class="zn-grid-2">
        <button type="button" class="zn-btn soft" data-zn-layer="naik">↑ ${esc(tr('Ke Depan'))}</button>
        <button type="button" class="zn-btn soft" data-zn-layer="turun">↓ ${esc(tr('Ke Belakang'))}</button>
        <button type="button" class="zn-btn soft" data-zn-dup-balon>${ico('i-copy')} ${esc(tr('Duplikat'))}</button>
        <button type="button" class="zn-btn danger" data-zn-del-balon>${ico('i-trash')} ${esc(tr('Hapus'))}</button>
      </div>
    ` : `<div class="zn-empty">${esc(tr('Ketuk tombol di atas untuk menambah dialog, narasi, atau efek suara komik. Seret balon (atau titik hijau ujung ekornya) langsung di kanvas.'))}</div>`}
  `;
}

function renderModalAset() {
  if (!modalAset) return '';
  const tab = modalAset.tab;
  const list = tab === 'pixel' ? modalAset.pixel : modalAset.foto;
  const isi = list.length
    ? `<div class="zn-asset-grid">${list.map(item => `
        <button type="button" class="zn-asset ${tab === 'pixel' ? 'pixel' : ''}" data-zn-pilih-aset="${esc(item.id)}" data-zn-sumber="${tab}">
          ${item.thumb ? `<img src="${esc(item.thumb)}" alt="${esc(item.nama || '')}">` : `<div style="aspect-ratio:1;display:grid;place-items:center">${ico(tab === 'pixel' ? 'i-pixel' : 'i-foto')}</div>`}
          <span>${esc(item.nama || tr('Karya'))}</span>
        </button>`).join('')}</div>`
    : `<div class="zn-empty">${esc(tab === 'pixel' ? tr('Belum ada karya di Studio Piksel.') : tr('Belum ada proyek di Studio Foto.'))}</div>`;

  return `<div class="zn-modal-bg" data-zn-tutup-modal>
    <div class="zn-modal" role="dialog" aria-modal="true">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <b>${esc(tr('Pilih Aset dari Studio Hara'))}</b>
        <button type="button" class="zn-icon-btn" data-zn-tutup-btn aria-label="${esc(tr('Tutup'))}">${ico('i-x')}</button>
      </div>
      <div class="zn-tabs" style="grid-template-columns:repeat(2,1fr)">
        <button type="button" class="zn-tab ${tab === 'foto' ? 'on' : ''}" data-zn-aset-tab="foto">${esc(tr('Studio Foto'))}</button>
        <button type="button" class="zn-tab ${tab === 'pixel' ? 'on' : ''}" data-zn-aset-tab="pixel">${esc(tr('Studio Piksel'))}</button>
      </div>
      ${isi}
    </div>
  </div>`;
}

let revisiPilihan = 0;
export function pilihProyekZine(target) {
  revisiPilihan++;
  sudahHidratasiIdb = true;
  modalRak = modalAset = modalEksporPro = modalBaca = null;
  modalTemplate = modalMiniZine = false;
  if (proyek?.id === target.id) return;
  proyek = target;
  halIdx = panelAktif = 0;
  balonAktifId = '';
  undoPool.reset();
}

export function renderZine() {
  if (!sudahHidratasiIdb) {
    sudahHidratasiIdb = true;
    const revisi = revisiPilihan;
    daftarProyekZineAsync().then(list => {
      if (revisi !== revisiPilihan) return;
      if (!list?.length) return;
      const lokal = proyek;
      const terbaru = list[0];
      if (!lokal || (terbaru.diubah || 0) > (lokal.diubah || 0)) {
        proyek = terbaru; halIdx = 0; panelAktif = 0; balonAktifId = '';
        if (document.getElementById('zn-root')) segarkan();
      }
    }).catch(() => {});
  }
  const p = pastikanProyek();
  const hal = halAktif();
  const insp = tabInspektor === 'panel' ? renderInspektorPanel(hal)
    : (tabInspektor === 'balon' ? renderInspektorBalon(hal) : renderInspektorHalaman(p, hal));
  setTimeout(jadwalkanRenderKanvas, 0);

  return `<div class="zn-root" id="zn-root">
    <div class="zn-topbar">
      <button type="button" class="zn-icon-btn" data-zn-buka-rak aria-label="${esc(tr('Rak Proyek Zine'))}" title="${esc(tr('Rak Proyek Zine'))}">${ico('i-folder')}</button>
      <input type="text" class="zn-title-input" value="${esc(p.judul)}" data-zn-judul maxlength="80" aria-label="${esc(tr('Judul zine'))}">
      <div class="zn-bar-actions">
        <button type="button" class="zn-icon-btn" data-zn-undo aria-label="${esc(tr('Urungkan'))}" ${undoPool.bisaUndo() ? '' : 'disabled style="opacity:.45"'}>${ico('i-undo')}</button>
        <button type="button" class="zn-icon-btn" data-zn-redo aria-label="${esc(tr('Ulangi'))}" ${undoPool.bisaRedo() ? '' : 'disabled style="opacity:.45"'}>${ico('i-redo')}</button>
        <button type="button" class="zn-btn soft" data-zn-buka-tpl>${ico('i-sparkle')} ${esc(tr('Template'))}</button>
        <button type="button" class="zn-btn soft" data-zn-buka-minizine>${ico('i-book')} ${esc(tr('Lipat A4'))}</button>
        <button type="button" class="zn-btn soft" data-zn-buka-baca>${ico('i-eye')} ${esc(tr('Baca'))}</button>
        <button type="button" class="zn-btn soft" data-zn-ekspor-png>${ico('i-dl')} PNG</button>
        <button type="button" class="zn-btn soft" data-zn-ekspor-wt>${ico('i-img')} ${esc(tr('Webtoon'))}</button>
        <button type="button" class="zn-btn primary" data-zn-buka-ekspor>${ico('i-print')} ${esc(tr('Ekspor / Story'))}</button>
      </div>
    </div>

    <div class="zn-workspace">
      <div class="zn-stage">
        <div class="zn-canvas-wrap">
          <canvas id="zn-canvas" class="zn-canvas" width="800" height="1000"></canvas>
        </div>
        <p class="zn-stage-hint">${esc(tr('Ketuk panel untuk memilih • Seret balon & ujung ekornya • Panah keyboard menggeser balon'))}</p>
        <div class="zn-pages">
          ${p.halaman.map((h, i) => `<button type="button" class="zn-page-pill ${i === halIdx ? 'on' : ''}" data-zn-hal="${i}">${esc(h.jenis === 'sampul' ? tr('Sampul') : tr('Hal. {n}', { n: i + 1 }))}</button>`).join('')}
          <button type="button" class="zn-page-pill" data-zn-add-hal>+ ${esc(tr('Halaman'))}</button>
        </div>
      </div>

      <aside class="zn-panel">
        <nav class="zn-tabs" role="tablist">
          <button type="button" role="tab" class="zn-tab ${tabInspektor === 'halaman' ? 'on' : ''}" data-zn-tab="halaman">${esc(tr('Halaman'))}</button>
          <button type="button" role="tab" class="zn-tab ${tabInspektor === 'panel' ? 'on' : ''}" data-zn-tab="panel">${esc(tr('Panel'))}</button>
          <button type="button" role="tab" class="zn-tab ${tabInspektor === 'balon' ? 'on' : ''}" data-zn-tab="balon">${esc(tr('Balon'))}</button>
        </nav>
        ${insp}
      </aside>
    </div>
    <input type="file" accept="image/*" class="zn-hidden-file" id="zn-file-upload">
    ${renderModalAset()}
    ${renderModalRakProyek(modalRak, p.id)}
    ${renderModalBaca(modalBaca, p)}
    ${renderModalTemplateZine(modalTemplate)}
    ${renderModalMiniZine(modalMiniZine)}
    ${renderModalEksporPro(modalEksporPro, (state.notes || []).filter(n => n && !n.deletedAt && !n.archived))}
  </div>`;
}

function segarkan() {
  const root = document.getElementById('zn-root');
  if (!root) return;
  const wrap = root.parentElement;
  if (wrap) wrap.innerHTML = renderZine();
}

export function tanganiKembaliZine() {
  modeSketsa = false;
  if (modalEksporPro || modalMiniZine || modalTemplate || modalBaca || modalRak || modalAset) {
    modalEksporPro = null; modalMiniZine = false; modalTemplate = false; modalBaca = null; modalRak = null; modalAset = null; segarkan(); return true;
  }
  return false;
}

export function ambilKonteksZine() {
  const p = pastikanProyek();
  const hal = halAktif();
  const bal = balonAktifId ? (hal?.balon || []).find(x => x.id === balonAktifId) : null;
  const pn = hal?.panel?.[panelAktif] || null;
  const modalAktif = modalEksporPro ? 'ekspor'
    : (modalMiniZine ? 'mini-zine'
      : (modalTemplate ? 'template'
        : (modalBaca ? 'baca'
          : (modalRak ? 'rak' : (modalAset ? 'aset' : '')))));
  const selection = bal ? {
    jenis: `balon-${bal.jenis}`,
    id: bal.id,
    judul: `Hal ${halIdx + 1} · Balon ${bal.jenis}`,
    teks: bal.teks || '',
    ekstra: { halaman: halIdx + 1, panel: panelAktif + 1, jenisBalon: bal.jenis },
    terapkan(teksBaru) {
      const target = halAktif()?.balon?.find(x => x.id === bal.id);
      if (!target) return false;
      catatUndo();
      target.teks = String(teksBaru || '').trim().slice(0, 220);
      simpanOtomatis();
      segarkan();
      return true;
    },
  } : {
    jenis: 'panel',
    id: `hal-${halIdx + 1}-p-${panelAktif + 1}`,
    judul: `Hal ${halIdx + 1}, Panel ${panelAktif + 1}`,
    teks: pn?.label || '',
    ekstra: { halaman: halIdx + 1, panel: panelAktif + 1, adaGambar: Boolean(pn?.src), filter: pn?.filter || 'asli' },
  };
  return {
    modul: 'zine',
    namaModul: 'Studio Zine',
    terkunci: false,
    tab: tabInspektor,
    modal: modalAktif,
    label: `Zine · Hal ${halIdx + 1}, ${bal ? `Balon ${bal.jenis}` : `Panel ${panelAktif + 1}`}`,
    state: {
      judul: p.judul,
      halaman: `${halIdx + 1}/${p.halaman.length}`,
      layout: hal?.layoutId || '2v',
      rasio: p.rasio,
      arahBaca: p.arahBaca,
      jumlahBalon: (hal?.balon || []).length,
    },
    selection,
    chips: bal ? [
      { id: 'zn-pendek', label: 'Persingkat dialog', prompt: 'Persingkat dialog balon ini agar pas di komik dan lebih tajam.' },
      { id: 'zn-alt', label: '3 alternatif gaya', prompt: 'Beri 3 alternatif dialog singkat gaya komik untuk balon ini.' },
      { id: 'zn-sfx', label: 'Saran SFX komik', prompt: 'Sarankan 3 kata SFX komik yang cocok untuk adegan panel ini.' },
    ] : [
      { id: 'zn-ringkas', label: 'Ringkas proyek', prompt: 'Ringkas proyek Studio Zine yang sedang kubuka.' },
      { id: 'zn-dialog', label: 'Ide dialog panel', prompt: 'Bantu buat dialog singkat untuk panel aktif di zine ini.' },
      { id: 'zn-sfx', label: 'Saran SFX komik', prompt: 'Sarankan efek suara (SFX) komik untuk halaman zine ini.' },
    ],
  };
}

function titikKanvas(cv, clientX, clientY) {
  const rect = cv.getBoundingClientRect();
  return {
    nx: (clientX - rect.left) / Math.max(1, rect.width),
    ny: (clientY - rect.top) / Math.max(1, rect.height),
    px: ((clientX - rect.left) / Math.max(1, rect.width)) * cv.width,
    py: ((clientY - rect.top) / Math.max(1, rect.height)) * cv.height,
  };
}

export function pasangEventZine() {
  if (dipasang) return;
  dipasang = true;

  document.addEventListener('pointerdown', e => {
    const cv = e.target?.closest?.('#zn-canvas');
    if (!cv) return;
    const { nx, ny, px, py } = titikKanvas(cv, e.clientX, e.clientY);
    const hal = halAktif();

    // 0. Mode Sketsa / Tinta Bebas langsung di dalam panel aktif
    if (modeSketsa) {
      const rects = lastRects.length ? lastRects : hitungRectPanel(hal.layoutId, cv.width, cv.height, pastikanProyek().gutter, 28);
      const r = rects[panelAktif];
      const pn = hal.panel[panelAktif];
      if (r && pn && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
        catatUndo();
        if (!Array.isArray(pn.sketsa)) pn.sketsa = [];
        const goresan = { warna: warnaSketsa, tebal: tebalSketsa, pts: [[(px - r.x) / r.w, (py - r.y) / r.h]] };
        pn.sketsa.push(goresan);
        goresAktif = { obj: goresan, rect: r };
        try { cv.setPointerCapture(e.pointerId); } catch {}
        jadwalkanRenderKanvas();
        return;
      }
    }

    // 1. Hit-test ujung ekor balon terpilih
    if (balonAktifId) {
      const box = lastBalonBoxes.find(x => x.id === balonAktifId);
      if (box?.tailTip && Math.hypot(px - box.tailTip.x, py - box.tailTip.y) <= 22) {
        dragState = { mode: 'tail', id: balonAktifId, cx: box.cx, cy: box.cy, skala: box.skala || 1 };
        try { cv.setPointerCapture(e.pointerId); } catch {}
        catatUndo();
        return;
      }
    }

    // 2. Hit-test balon dengan kotak akurat
    for (let i = hal.balon.length - 1; i >= 0; i--) {
      const b = hal.balon[i];
      const box = lastBalonBoxes.find(x => x.id === b.id);
      const hit = box
        ? (Math.abs(px - box.cx) <= box.halfW && Math.abs(py - box.cy) <= box.halfH)
        : (() => { const nb = hitungBoxBalonNorm(b); return Math.abs(nx - nb.cx) <= nb.halfW && Math.abs(ny - nb.cy) <= nb.halfH; })();
      if (hit) {
        balonAktifId = b.id;
        tabInspektor = 'balon';
        dragState = { mode: 'balon', id: b.id, dx: b.x - nx, dy: b.y - ny };
        try { cv.setPointerCapture(e.pointerId); } catch {}
        catatUndo();
        segarkan();
        return;
      }
    }

    // 3. Hit-test panel (atau tukar panel jika mode swap aktif)
    const rects = lastRects.length ? lastRects : hitungRectPanel(hal.layoutId, cv.width, cv.height, pastikanProyek().gutter, 28);
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
        if (swapSumber >= 0 && swapSumber !== i) {
          catatUndo();
          tukarPanelHalaman(hal, swapSumber, i);
          swapSumber = -1;
          simpanOtomatis();
          toast(tr('Isi panel ditukar.'));
        }
        panelAktif = i;
        balonAktifId = '';
        tabInspektor = 'panel';
        segarkan();
        return;
      }
    }
  });

  document.addEventListener('pointermove', e => {
    if (goresAktif) {
      const cv = document.getElementById('zn-canvas');
      if (!cv) return;
      const { px, py } = titikKanvas(cv, e.clientX, e.clientY);
      const r = goresAktif.rect;
      const rx = Math.min(1, Math.max(0, (px - r.x) / Math.max(1, r.w)));
      const ry = Math.min(1, Math.max(0, (py - r.y) / Math.max(1, r.h)));
      if (goresAktif.obj.pts.length < 120) goresAktif.obj.pts.push([rx, ry]);
      jadwalkanRenderKanvas();
      return;
    }
    if (!dragState) return;
    const cv = document.getElementById('zn-canvas');
    if (!cv) return;
    const { nx, ny, px, py } = titikKanvas(cv, e.clientX, e.clientY);
    const b = halAktif().balon.find(x => x.id === dragState.id);
    if (!b) return;
    if (dragState.mode === 'tail') {
      const dx = px - dragState.cx;
      const dy = py - dragState.cy;
      const rad = -((b.rotasi || 0) * Math.PI) / 180;
      const s = dragState.skala || 1;
      const lx = (dx * Math.cos(rad) - dy * Math.sin(rad)) / s;
      const ly = (dx * Math.sin(rad) + dy * Math.cos(rad)) / s;
      b.ekorX = Math.max(-240, Math.min(240, lx));
      b.ekorY = Math.max(-240, Math.min(240, ly));
    } else {
      b.x = Math.min(0.95, Math.max(0.05, nx + dragState.dx));
      b.y = Math.min(0.95, Math.max(0.05, ny + dragState.dy));
    }
    jadwalkanRenderKanvas();
  });

  document.addEventListener('pointerup', () => {
    if (goresAktif) { goresAktif = null; simpanOtomatis(); return; }
    if (!dragState) return;
    dragState = null;
    simpanOtomatis();
  });

  document.addEventListener('input', e => {
    const root = e.target?.closest?.('#zn-root');
    if (!root) return;
    const t = e.target;
    if (t.matches('[data-zn-judul]')) { pastikanProyek().judul = t.value.slice(0, 80); simpanOtomatis(); return; }
    if (t.matches('[data-zn-rak-cari]') && modalRak) {
      modalRak.cari = t.value;
      const pos = t.selectionStart;
      segarkan();
      const inp = document.querySelector('[data-zn-rak-cari]');
      if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch {} }
      return;
    }
    if (t.matches('[data-zn-hprop]')) { halAktif()[t.dataset.znHprop] = t.value; simpanOtomatis(); jadwalkanRenderKanvas(); return; }
    if (t.matches('[data-zn-pmeta]')) { pastikanProyek()[t.dataset.znPmeta] = t.value; simpanOtomatis(); jadwalkanRenderKanvas(); return; }
    if (t.matches('[data-zn-prop]')) {
      const k = t.dataset.znProp;
      pastikanProyek()[k] = Number(t.value) || 0;
      const lbl = t.closest('label')?.querySelector('b');
      if (lbl) lbl.textContent = k === 'grainKertas' ? `${t.value}%` : `${t.value}px`;
      jadwalkanRenderKanvas(); return;
    }
    if (t.matches('[data-zn-pprop]')) {
      const k = t.dataset.znPprop;
      const pn = halAktif().panel[panelAktif];
      if (!pn) return;
      pn[k] = Number(t.value);
      const lbl = t.closest('label')?.querySelector('b');
      if (lbl) lbl.textContent = k === 'zoom' ? `${pn[k].toFixed(2)}×` : (k === 'rotasi' ? `${pn[k]}°` : `${Math.round(pn[k] * 100)}%`);
      jadwalkanRenderKanvas(); return;
    }
    if (t.matches('[data-zn-warna-sketsa]')) { warnaSketsa = t.value; return; }
    if (t.matches('[data-zn-pdf-q]') && modalEksporPro) {
      modalEksporPro.kualitasPdf = Number(t.value) || 0.9;
      const lbl = t.closest('label')?.querySelector('b');
      if (lbl) lbl.textContent = `${Math.round(modalEksporPro.kualitasPdf * 100)}%`;
      return;
    }
    if (t.matches('[data-zn-bprop]')) {
      const k = t.dataset.znBprop;
      const b = halAktif().balon.find(x => x.id === balonAktifId);
      if (!b) return;
      b[k] = (k === 'ukuranFont' || k === 'rotasi' || k === 'lebar' || k === 'tebalGaris') ? Number(t.value) : t.value;
      const lbl = t.closest('label')?.querySelector('b');
      if (lbl) lbl.textContent = k === 'rotasi' ? `${b[k]}°` : (k === 'lebar' ? `${Math.round(b[k] * 100)}%` : `${b[k]}px`);
      jadwalkanRenderKanvas();
    }
  });

  document.addEventListener('change', async e => {
    const root = e.target?.closest?.('#zn-root');
    if (!root) return;
    const t = e.target;
    if (t.id === 'zn-file-upload') {
      const f = t.files?.[0];
      t.value = '';
      if (!f) return;
      const src = await kompresGambarDataUrl(f, 1280, 0.84);
      if (!src) return;
      catatUndo();
      const pn = halAktif().panel[panelAktif];
      if (pn) { pn.src = src; pn.sumber = 'upload'; pn.zoom = 1; pn.panX = 0; pn.panY = 0; pn.rotasi = 0; }
      simpanOtomatis();
      segarkan();
      return;
    }
    if (t.matches('[data-zn-pdf-crop]') && modalEksporPro) {
      modalEksporPro.cropMarks = t.checked; return;
    }
    if (t.id === 'zn-file-json') {
      const f = t.files?.[0];
      t.value = '';
      if (!f) return;
      try {
        const obj = JSON.parse(await f.text());
        const pulih = normalisasiProyekZine(obj);
        simpanProyekZine(pulih);
        proyek = pulih; halIdx = 0; panelAktif = 0; balonAktifId = ''; undoPool.reset(); modalEksporPro = null;
        segarkan(); toast(tr('Proyek Zine berhasil dipulihkan dari JSON.'));
      } catch { toast(tr('Berkas JSON proyek Zine tidak valid.')); }
      return;
    }
    if (t.matches('[data-zn-no-hal]')) {
      catatUndo(); pastikanProyek().tampilNoHal = t.checked; simpanOtomatis(); jadwalkanRenderKanvas(); return;
    }
    if (t.matches('[data-zn-bshadow]')) {
      const b = halAktif().balon.find(x => x.id === balonAktifId);
      if (b) { catatUndo(); b.bayangan = t.checked; simpanOtomatis(); jadwalkanRenderKanvas(); }
      return;
    }
    if (t.matches('[data-zn-bprop="ekor"], [data-zn-bprop="font"], [data-zn-bprop="warnaTeks"], [data-zn-bprop="warnaBg"]')) {
      const b = halAktif().balon.find(x => x.id === balonAktifId);
      if (b) {
        b[t.dataset.znBprop] = t.value;
        if (t.dataset.znBprop === 'ekor') { b.ekorX = null; b.ekorY = null; }
        simpanOtomatis(); jadwalkanRenderKanvas();
      }
      return;
    }
    if (t.matches('[data-zn-prop], [data-zn-pprop], [data-zn-bprop]')) simpanOtomatis();
  });

  document.addEventListener('click', async e => {
    const root = e.target?.closest?.('#zn-root');
    if (!root) return;
    const t = e.target;

    if (t.matches('[data-zn-tutup-modal]') || t.closest('[data-zn-tutup-btn]')) {
      modalAset = null; modalRak = null; modalBaca = null; modalTemplate = false; modalMiniZine = false; modalEksporPro = null; segarkan(); return;
    }
    if (t.closest('[data-zn-buka-ekspor]')) {
      modalEksporPro = { tab: 'ekspor', kualitasPdf: 0.9, cropMarks: false }; segarkan(); return;
    }
    const epTab = t.closest('[data-zn-ep-tab]');
    if (epTab && modalEksporPro) { modalEksporPro.tab = epTab.dataset.znEpTab; segarkan(); return; }
    if (t.closest('[data-zn-dl-pdf-pro]') && modalEksporPro) {
      try {
        const bytes = await eksporZinePdf(pastikanProyek(), modalEksporPro.kualitasPdf, { cropMarks: modalEksporPro.cropMarks });
        await simpanBerkasPerangkat(`${pastikanProyek().judul.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'zine'}.pdf`, bytes, 'application/pdf');
        toast(tr('PDF cetak berhasil diekspor.'));
      } catch { toast(tr('Gagal membuat PDF di perangkat ini.')); }
      return;
    }
    if (t.closest('[data-zn-dl-cbz]')) {
      try {
        const bytes = await eksporZineCbz(pastikanProyek(), modalEksporPro?.kualitasPdf || 0.9);
        await simpanBerkasPerangkat(`${pastikanProyek().judul.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'zine'}.cbz`, bytes, 'application/x-cbz');
        toast(tr('Arsip komik .CBZ berhasil diekspor.'));
      } catch { toast(tr('Gagal membuat berkas .CBZ di perangkat ini.')); }
      return;
    }
    if (t.closest('[data-zn-dl-json]')) {
      const json = JSON.stringify(pastikanProyek(), null, 2);
      await simpanBerkasPerangkat(`${pastikanProyek().judul.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'zine'}.json`, new Blob([json], { type: 'application/json' }), 'application/json');
      toast(tr('Cadangan proyek .JSON diunduh.')); return;
    }
    if (t.closest('[data-zn-impor-json-btn]')) { document.getElementById('zn-file-json')?.click(); return; }
    if (t.closest('[data-zn-ke-catatan]')) {
      const ringkas = jawabTanyaZine(pastikanProyek());
      state.notes.unshift(makeNote({
        title: `Zine · ${pastikanProyek().judul}`,
        blocks: [makeBlock({ type: 'paragraph', content: ringkas })],
        tagsManual: ['zine'],
      }));
      save();
      toast(tr('Ringkasan Zine dikirim ke Catatan Hara.')); return;
    }
    if (t.closest('[data-zn-sb-ritme]')) {
      const [{ apakahRitmeTerkunci, muatRitme }, { eksporRingkasanMingguanMd, tanggalHariIniISO, geserTanggalISO, infoMood }] = await Promise.all([
        import('../ritme/simpan.js?v=20261216024527'),
        import('../ritme/logika.js?v=20261216024527'),
      ]);
      if (apakahRitmeTerkunci()) { toast(tr('Buka kunci Ritme Harian terlebih dulu.')); return; }
      const md = eksporRingkasanMingguanMd(muatRitme(), tanggalHariIniISO(), geserTanggalISO, infoMood);
      const baru = proyekZineBaru(`Zine Ritme · ${tanggalHariIniISO()}`);
      baru.halaman = bangunStoryboardDariTeks(baru.judul, md.replace(/[#*]/g, ''), buatHalamanZine, buatBalon);
      simpanProyekZine(baru);
      proyek = baru; halIdx = 0; panelAktif = 0; balonAktifId = ''; undoPool.reset(); modalEksporPro = null;
      segarkan(); toast(tr('Storyboard dibuat dari refleksi Ritme!')); return;
    }
    const sbNote = t.closest('[data-zn-sb-note]');
    if (sbNote) {
      const n = (state.notes || []).find(x => x.id === sbNote.dataset.znSbNote);
      if (!n) return;
      const baru = proyekZineBaru(n.title || 'Zine Catatan');
      baru.halaman = bangunStoryboardDariTeks(baru.judul, plainText(n), buatHalamanZine, buatBalon);
      simpanProyekZine(baru);
      proyek = baru; halIdx = 0; panelAktif = 0; balonAktifId = ''; undoPool.reset(); modalEksporPro = null;
      segarkan(); toast(tr('Storyboard dibuat dari Catatan Hara!')); return;
    }
    if (t.closest('[data-zn-buka-tpl]')) { modalTemplate = true; segarkan(); return; }
    const pakaiTpl = t.closest('[data-zn-pakai-tpl]');
    if (pakaiTpl) {
      const baru = buatProyekDariTemplate(pakaiTpl.dataset.znPakaiTpl);
      simpanProyekZine(baru);
      proyek = baru; halIdx = 0; panelAktif = 0; balonAktifId = ''; undoPool.reset(); modalTemplate = false;
      segarkan(); toast(tr('Template zine berhasil diterapkan.')); return;
    }
    if (t.closest('[data-zn-buka-minizine]')) { modalMiniZine = true; segarkan(); return; }
    if (t.closest('[data-zn-dl-minizine]')) {
      const blob = await eksporMiniZineA4Png(pastikanProyek());
      if (blob) { await simpanBerkasPerangkat('mini-zine-8hal-a4.png', blob, 'image/png'); toast(tr('Lembar Mini-Zine A4 berhasil diekspor.')); }
      return;
    }
    const risoBtn = t.closest('[data-zn-riso]');
    if (risoBtn) { catatUndo(); pastikanProyek().presetRiso = risoBtn.dataset.znRiso; simpanOtomatis(); segarkan(); return; }
    const spBtn = t.closest('[data-zn-speedline]');
    if (spBtn) {
      const pn = halAktif().panel[panelAktif];
      if (pn) { catatUndo(); pn.speedline = spBtn.dataset.znSpeedline; simpanOtomatis(); segarkan(); }
      return;
    }
    if (t.closest('[data-zn-toggle-sketsa]')) { modeSketsa = !modeSketsa; segarkan(); return; }
    if (t.closest('[data-zn-hapus-sketsa]')) {
      const pn = halAktif().panel[panelAktif];
      if (pn) { catatUndo(); pn.sketsa = []; simpanOtomatis(); segarkan(); }
      return;
    }
    const addSt = t.closest('[data-zn-add-stiker]');
    if (addSt) {
      catatUndo();
      if (!Array.isArray(halAktif().stiker)) halAktif().stiker = [];
      halAktif().stiker.push(buatStikerKomik(addSt.dataset.znAddStiker, idAcakZine));
      simpanOtomatis(); segarkan(); return;
    }
    if (t.closest('[data-zn-hapus-stiker]')) {
      catatUndo(); halAktif().stiker = []; simpanOtomatis(); segarkan(); return;
    }
    if (t.closest('[data-zn-buka-rak]')) {
      modalRak = { list: await daftarProyekZineAsync(), cari: '' };
      segarkan(); return;
    }
    if (t.closest('[data-zn-proyek-baru]')) {
      const baru = proyekZineBaru(tr('Zine Baru'));
      simpanProyekZine(baru);
      proyek = baru; halIdx = 0; panelAktif = 0; balonAktifId = ''; undoPool.reset(); modalRak = null;
      segarkan(); toast(tr('Proyek zine baru dibuat.')); return;
    }
    const bukaP = t.closest('[data-zn-buka-proyek]');
    if (bukaP && modalRak) {
      const found = modalRak.list.find(x => x.id === bukaP.dataset.znBukaProyek);
      if (found) { pilihProyekZine(found); simpanOtomatis(); }
      modalRak = null; segarkan(); return;
    }
    const dupP = t.closest('[data-zn-dup-proyek]');
    if (dupP && modalRak) {
      const found = modalRak.list.find(x => x.id === dupP.dataset.znDupProyek);
      if (found) { duplikatProyekZine(found); modalRak.list = await daftarProyekZineAsync(); segarkan(); toast(tr('Proyek diduplikat.')); }
      return;
    }
    const delP = t.closest('[data-zn-del-proyek]');
    if (delP && modalRak) {
      hapusProyekZine(delP.dataset.znDelProyek);
      modalRak.list = await daftarProyekZineAsync();
      if (proyek?.id === delP.dataset.znDelProyek) { proyek = modalRak.list[0] || proyekZineBaru(); halIdx = 0; undoPool.reset(); }
      segarkan(); toast(tr('Proyek dihapus.')); return;
    }
    if (t.closest('[data-zn-buka-baca]')) {
      modalBaca = { mode: pastikanProyek().arahBaca === 'webtoon' ? 'webtoon' : 'tunggal', idx: halIdx };
      segarkan(); return;
    }
    const bacaMode = t.closest('[data-zn-baca-mode]');
    if (bacaMode && modalBaca) { modalBaca.mode = bacaMode.dataset.znBacaMode; segarkan(); return; }
    const bacaNav = t.closest('[data-zn-baca-nav]');
    if (bacaNav && modalBaca) {
      const step = Number(bacaNav.dataset.znBacaNav) * (modalBaca.mode === 'spread' ? 2 : 1);
      modalBaca.idx = Math.max(0, Math.min(pastikanProyek().halaman.length - 1, modalBaca.idx + step));
      segarkan(); return;
    }

    const tabBtn = t.closest('[data-zn-tab]');
    if (tabBtn) { tabInspektor = tabBtn.dataset.znTab; swapSumber = -1; modeSketsa = false; segarkan(); return; }
    const halBtn = t.closest('[data-zn-hal]');
    if (halBtn) { halIdx = Number(halBtn.dataset.znHal); panelAktif = 0; balonAktifId = ''; swapSumber = -1; modeSketsa = false; segarkan(); return; }

    if (t.closest('[data-zn-add-hal]')) {
      catatUndo();
      pastikanProyek().halaman.push(buatHalamanZine(halAktif().layoutId));
      halIdx = pastikanProyek().halaman.length - 1; panelAktif = 0; balonAktifId = '';
      simpanOtomatis(); segarkan(); return;
    }
    const geserH = t.closest('[data-zn-geser-hal]');
    if (geserH) {
      catatUndo();
      halIdx = geserUrutanHalaman(pastikanProyek(), halIdx, halIdx + Number(geserH.dataset.znGeserHal));
      simpanOtomatis(); segarkan(); return;
    }
    if (t.closest('[data-zn-dup-hal]')) {
      catatUndo();
      const salin = JSON.parse(JSON.stringify(halAktif()));
      salin.id = idAcakZine('p');
      pastikanProyek().halaman.splice(halIdx + 1, 0, salin);
      halIdx++; simpanOtomatis(); segarkan(); return;
    }
    if (t.closest('[data-zn-del-hal]')) {
      const p = pastikanProyek();
      if (p.halaman.length <= 1) return;
      catatUndo(); p.halaman.splice(halIdx, 1); halIdx = Math.max(0, halIdx - 1);
      simpanOtomatis(); segarkan(); return;
    }
    const layBtn = t.closest('[data-zn-layout]');
    if (layBtn) {
      catatUndo();
      pastikanProyek().halaman[halIdx] = gantiLayoutHalaman(halAktif(), layBtn.dataset.znLayout);
      panelAktif = 0; simpanOtomatis(); segarkan(); return;
    }
    const jnsBtn = t.closest('[data-zn-jenis-hal]');
    if (jnsBtn) { catatUndo(); halAktif().jenis = jnsBtn.dataset.znJenisHal; simpanOtomatis(); segarkan(); return; }
    const rasBtn = t.closest('[data-zn-rasio]');
    if (rasBtn) { catatUndo(); pastikanProyek().rasio = rasBtn.dataset.znRasio; simpanOtomatis(); segarkan(); return; }
    const arhBtn = t.closest('[data-zn-arah]');
    if (arhBtn) { catatUndo(); pastikanProyek().arahBaca = arhBtn.dataset.znArah; simpanOtomatis(); segarkan(); return; }
    const kerBtn = t.closest('[data-zn-kertas]');
    if (kerBtn) { catatUndo(); pastikanProyek().kertas = kerBtn.dataset.znKertas; simpanOtomatis(); segarkan(); return; }
    const bgkBtn = t.closest('[data-zn-bingkai]');
    if (bgkBtn) { catatUndo(); pastikanProyek().gayaBingkai = bgkBtn.dataset.znBingkai; simpanOtomatis(); segarkan(); return; }

    const flipBtn = t.closest('[data-zn-flip]');
    if (flipBtn) {
      const pn = halAktif().panel[panelAktif];
      if (pn) { catatUndo(); if (flipBtn.dataset.znFlip === 'x') pn.flipX = !pn.flipX; else pn.flipY = !pn.flipY; simpanOtomatis(); segarkan(); }
      return;
    }
    if (t.closest('[data-zn-fit]')) {
      const pn = halAktif().panel[panelAktif];
      if (pn) { catatUndo(); pn.fitMode = pn.fitMode === 'contain' ? 'cover' : 'contain'; simpanOtomatis(); segarkan(); }
      return;
    }
    if (t.closest('[data-zn-swap]')) {
      swapSumber = swapSumber >= 0 ? -1 : panelAktif; segarkan(); return;
    }
    const filBtn = t.closest('[data-zn-filter]');
    if (filBtn) {
      const pn = halAktif().panel[panelAktif];
      if (pn) { catatUndo(); pn.filter = filBtn.dataset.znFilter; simpanOtomatis(); segarkan(); }
      return;
    }
    if (t.closest('[data-zn-kosong-panel]')) {
      const pn = halAktif().panel[panelAktif];
      if (pn) { catatUndo(); pn.src = ''; pn.label = ''; simpanOtomatis(); segarkan(); }
      return;
    }
    if (t.closest('[data-zn-upload-btn]')) { document.getElementById('zn-file-upload')?.click(); return; }

    if (t.closest('[data-zn-buka-aset]')) {
      modalAset = { tab: 'foto', foto: daftarAsetStudioFoto(), pixel: await daftarAsetStudioPiksel() };
      segarkan(); return;
    }
    const asetTab = t.closest('[data-zn-aset-tab]');
    if (asetTab && modalAset) { modalAset.tab = asetTab.dataset.znAsetTab; segarkan(); return; }
    const pilihAset = t.closest('[data-zn-pilih-aset]');
    if (pilihAset && modalAset) {
      const id = pilihAset.dataset.znPilihAset;
      const sumber = pilihAset.dataset.znSumber;
      let src = sumber === 'foto'
        ? (await ambilDataUrlFoto(id)) || modalAset.foto.find(x => x.id === id)?.thumb || ''
        : modalAset.pixel.find(x => x.id === id)?.thumb || '';
      if (src) {
        if (sumber === 'foto') src = await kompresGambarDataUrl(src, 1280, 0.85);
        catatUndo();
        const pn = halAktif().panel[panelAktif];
        if (pn) { pn.src = src; pn.sumber = sumber; pn.zoom = 1; pn.panX = 0; pn.panY = 0; pn.rotasi = 0; }
        simpanOtomatis(); toast(tr('Gambar dipasang ke Panel #{n}.', { n: panelAktif + 1 }));
      }
      modalAset = null; segarkan(); return;
    }

    const addBal = t.closest('[data-zn-add-balon]');
    if (addBal) {
      catatUndo();
      const b = buatBalon(addBal.dataset.znAddBalon);
      halAktif().balon.push(b); balonAktifId = b.id; simpanOtomatis(); segarkan(); return;
    }
    const layerBtn = t.closest('[data-zn-layer]');
    if (layerBtn && balonAktifId) {
      catatUndo(); geserLayerBalon(halAktif(), balonAktifId, layerBtn.dataset.znLayer); simpanOtomatis(); segarkan(); return;
    }
    if (t.closest('[data-zn-dup-balon]') && balonAktifId) {
      catatUndo();
      const copy = duplikatBalonHalaman(halAktif(), balonAktifId, idAcakZine);
      if (copy) balonAktifId = copy.id;
      simpanOtomatis(); segarkan(); return;
    }
    if (t.closest('[data-zn-del-balon]') && balonAktifId) {
      catatUndo(); halAktif().balon = halAktif().balon.filter(x => x.id !== balonAktifId); balonAktifId = '';
      simpanOtomatis(); segarkan(); return;
    }
    if (t.closest('[data-zn-undo]') && undoPool.bisaUndo()) {
      const prev = undoPool.undo(pastikanProyek());
      if (prev) { proyek = prev; simpanOtomatis(); segarkan(); }
      return;
    }
    if (t.closest('[data-zn-redo]') && undoPool.bisaRedo()) {
      const next = undoPool.redo(pastikanProyek());
      if (next) { proyek = next; simpanOtomatis(); segarkan(); }
      return;
    }

    const slug = () => (pastikanProyek().judul || 'zine').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'zine';
    if (t.closest('[data-zn-ekspor-png]')) {
      const blob = await eksporHalamanPng(pastikanProyek(), halIdx);
      if (blob) { await simpanBerkasPerangkat(`${slug()}-hal-${halIdx + 1}.png`, blob, 'image/png'); toast(tr('Halaman PNG berhasil diekspor.')); }
      return;
    }
    if (t.closest('[data-zn-ekspor-wt]')) {
      const blob = await eksporWebtoonPng(pastikanProyek());
      if (blob) { await simpanBerkasPerangkat(`${slug()}-webtoon.png`, blob, 'image/png'); toast(tr('Strip Webtoon PNG berhasil diekspor.')); }
      return;
    }
  });

  document.addEventListener('submit', e => {
    const form = e.target?.closest?.('[data-zn-form-sb]');
    if (!form) return;
    e.preventDefault();
    const judul = form.judul?.value || 'Storyboard Baru';
    const teks = form.teks?.value || '';
    const baru = proyekZineBaru(judul);
    baru.halaman = bangunStoryboardDariTeks(baru.judul, teks, buatHalamanZine, buatBalon);
    simpanProyekZine(baru);
    proyek = baru; halIdx = 0; panelAktif = 0; balonAktifId = ''; undoPool.reset(); modalEksporPro = null;
    segarkan(); toast(tr('Storyboard berhasil dibuat!'));
  });

  /* Batch 1 #5: Pintasan Keyboard (←/→ halaman, Ctrl+Z/Y, Delete balon, panah geser balon) */
  document.addEventListener('keydown', e => {
    if (!document.getElementById('zn-root')) return;
    if (e.key === 'Escape' && (modalEksporPro || modalMiniZine || modalTemplate || modalBaca || modalRak || modalAset)) {
      modalEksporPro = null; modalMiniZine = false; modalTemplate = false; modalBaca = null; modalRak = null; modalAset = null; modeSketsa = false; segarkan(); return;
    }
    const tag = (e.target?.tagName || '').toUpperCase();
    const diInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (diInput) return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      const target = e.shiftKey ? undoPool.redo(pastikanProyek()) : undoPool.undo(pastikanProyek());
      if (target) { proyek = target; simpanOtomatis(); segarkan(); }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      const next = undoPool.redo(pastikanProyek());
      if (next) { proyek = next; simpanOtomatis(); segarkan(); }
      return;
    }
    if (modalBaca && modalBaca.mode !== 'webtoon' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const rtl = pastikanProyek().arahBaca === 'rtl';
      const dir = e.key === 'ArrowRight' ? (rtl ? -1 : 1) : (rtl ? 1 : -1);
      modalBaca.idx = Math.max(0, Math.min(pastikanProyek().halaman.length - 1, modalBaca.idx + dir));
      segarkan(); return;
    }
    if (balonAktifId && (e.key === 'Delete' || e.key === 'Backspace')) {
      e.preventDefault();
      catatUndo();
      halAktif().balon = halAktif().balon.filter(x => x.id !== balonAktifId);
      balonAktifId = ''; simpanOtomatis(); segarkan(); return;
    }
    if (balonAktifId && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      const b = halAktif().balon.find(x => x.id === balonAktifId);
      if (!b) return;
      const d = e.shiftKey ? 0.03 : 0.01;
      if (e.key === 'ArrowLeft') b.x = Math.max(0.05, b.x - d);
      if (e.key === 'ArrowRight') b.x = Math.min(0.95, b.x + d);
      if (e.key === 'ArrowUp') b.y = Math.max(0.05, b.y - d);
      if (e.key === 'ArrowDown') b.y = Math.min(0.95, b.y + d);
      simpanOtomatis(); jadwalkanRenderKanvas();
    }
  });
}
