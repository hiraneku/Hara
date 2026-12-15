/* Studio Zine & Komik — Layar Editor Multi-Halaman Interaktif.
   - Drag balon dialog/SFX langsung di atas kanvas
   - Ambil gambar langsung dari Studio Foto, Studio Piksel (pixel-crisp!), atau unggah lokal
   - Undo/Redo, multi-halaman, 6 tata letak, 5 filter komik (termasuk Halftone!),
     ekspor PNG halaman, Webtoon vertikal panjang, & PDF multi-halaman murni. */

import { esc } from '../core/dom.js?v=20261215140721';
import { t as tr } from '../core/i18n.js?v=20261215140721';
import { toast } from '../core/toast.js?v=20261215140721';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261215140721';
import {
  RASIO_ZINE, KERTAS_ZINE, FILTER_PANEL, JENIS_BALON, TATA_LETAK_ZINE,
  buatHalamanZine, buatBalon, gantiLayoutHalaman, hitungRectPanel,
  infoRasio,
} from './logika.js?v=20261215140721';
import {
  muatProyekZineAktif, simpanProyekZine,
  daftarAsetStudioFoto, ambilDataUrlFoto, daftarAsetStudioPiksel,
} from './simpan.js?v=20261215140721';
import {
  renderHalamanZineKeKanvas, eksporHalamanPng, eksporWebtoonPng, eksporZinePdf,
} from './render.js?v=20261215140721';

let proyek = null;
let halIdx = 0;
let panelAktif = 0;
let balonAktifId = '';
let tabInspektor = 'halaman'; // 'halaman' | 'panel' | 'balon'
let modalAset = null; // null | { tab: 'foto'|'pixel', foto: [], pixel: [] }
let undoStack = [];
let redoStack = [];
let lastRects = [];
let dragBalon = null; // { id, dx, dy }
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
  undoStack.push(JSON.stringify(pastikanProyek()));
  if (undoStack.length > 25) undoStack.shift();
  redoStack = [];
}

function simpanOtomatis() {
  const res = simpanProyekZine(pastikanProyek());
  if (!res.ok) toast(tr('Penyimpanan penuh — pertimbangkan ekspor atau kurangi gambar besar.'));
}

function jadwalkanRenderKanvas() {
  if (rafId) return;
  const jalankan = () => {
    rafId = 0;
    const cv = document.getElementById('zn-canvas');
    if (!cv || !proyek) return;
    renderHalamanZineKeKanvas(cv, proyek, halIdx, {
      panelAktif,
      balonAktifId,
    }).then(info => { lastRects = info.rects || []; });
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
    <div class="zn-section-title">${esc(tr('Rasio Halaman'))}</div>
    <div class="zn-grid-2">
      ${RASIO_ZINE.map(r => `<button type="button" class="zn-chip ${p.rasio === r.id ? 'on' : ''}" data-zn-rasio="${r.id}">${esc(tr(r.label))}</button>`).join('')}
    </div>
    <div class="zn-section-title">${esc(tr('Nada Kertas'))}</div>
    <div class="zn-grid-2">
      ${KERTAS_ZINE.map(k => `<button type="button" class="zn-chip ${p.kertas === k.id ? 'on' : ''}" data-zn-kertas="${k.id}">
        <span class="zn-paper-dot" style="background:${k.bg}"></span>${esc(tr(k.label))}
      </button>`).join('')}
    </div>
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
    ${pn.src ? `<button type="button" class="zn-btn danger" data-zn-kosong-panel>${ico('i-eraser')} ${esc(tr('Kosongkan Panel'))}</button>` : ''}
    <div class="zn-section-title">${esc(tr('Filter Komik'))}</div>
    <div class="zn-grid-3">
      ${FILTER_PANEL.map(f => `<button type="button" class="zn-chip ${pn.filter === f.id ? 'on' : ''}" data-zn-filter="${f.id}">${esc(tr(f.label))}</button>`).join('')}
    </div>
    <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Zoom'))}</span><b>${(pn.zoom || 1).toFixed(2)}×</b></span>
      <input type="range" class="zn-range" min="1" max="3.5" step="0.05" value="${pn.zoom || 1}" data-zn-pprop="zoom">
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
    ${b ? `
      <div class="zn-section-title">${esc(tr('Atur Balon Terpilih'))}</div>
      <label class="zn-field">${esc(tr('Teks'))}
        <textarea class="zn-textarea" data-zn-bprop="teks" maxlength="160">${esc(b.teks)}</textarea>
      </label>
      <div class="zn-grid-2">
        <label class="zn-field">${esc(tr('Arah Ekor'))}
          <select class="zn-select" data-zn-bprop="ekor">
            <option value="kiri" ${b.ekor === 'kiri' ? 'selected' : ''}>${esc(tr('Kiri'))}</option>
            <option value="tengah" ${b.ekor === 'tengah' ? 'selected' : ''}>${esc(tr('Tengah'))}</option>
            <option value="kanan" ${b.ekor === 'kanan' ? 'selected' : ''}>${esc(tr('Kanan'))}</option>
            <option value="tanpa" ${b.ekor === 'tanpa' ? 'selected' : ''}>${esc(tr('Tanpa'))}</option>
          </select>
        </label>
        <label class="zn-field">${esc(tr('Warna Teks'))}
          <input type="color" class="zn-input" style="padding:3px" value="${esc(b.warnaTeks)}" data-zn-bprop="warnaTeks">
        </label>
      </div>
      <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Ukuran Font'))}</span><b>${b.ukuranFont}px</b></span>
        <input type="range" class="zn-range" min="14" max="60" value="${b.ukuranFont}" data-zn-bprop="ukuranFont">
      </label>
      <label class="zn-field"><span class="zn-field-row"><span>${esc(tr('Rotasi'))}</span><b>${b.rotasi}°</b></span>
        <input type="range" class="zn-range" min="-35" max="35" value="${b.rotasi}" data-zn-bprop="rotasi">
      </label>
      <button type="button" class="zn-btn danger" data-zn-del-balon>${ico('i-trash')} ${esc(tr('Hapus Balon'))}</button>
    ` : `<div class="zn-empty">${esc(tr('Ketuk tombol di atas untuk menambah dialog, narasi, atau efek suara komik. Seret balon langsung di kanvas untuk memindahkannya.'))}</div>`}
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

export function renderZine() {
  const p = pastikanProyek();
  const hal = halAktif();
  const insp = tabInspektor === 'panel' ? renderInspektorPanel(hal)
    : (tabInspektor === 'balon' ? renderInspektorBalon(hal) : renderInspektorHalaman(p, hal));
  setTimeout(jadwalkanRenderKanvas, 0);

  return `<div class="zn-root" id="zn-root">
    <div class="zn-topbar">
      <input type="text" class="zn-title-input" value="${esc(p.judul)}" data-zn-judul maxlength="80" aria-label="${esc(tr('Judul zine'))}">
      <div class="zn-bar-actions">
        <button type="button" class="zn-icon-btn" data-zn-undo aria-label="${esc(tr('Urungkan'))}" ${undoStack.length ? '' : 'disabled style="opacity:.45"'}>${ico('i-undo')}</button>
        <button type="button" class="zn-icon-btn" data-zn-redo aria-label="${esc(tr('Ulangi'))}" ${redoStack.length ? '' : 'disabled style="opacity:.45"'}>${ico('i-redo')}</button>
        <button type="button" class="zn-btn soft" data-zn-ekspor-png>${ico('i-dl')} PNG</button>
        <button type="button" class="zn-btn soft" data-zn-ekspor-wt>${ico('i-img')} ${esc(tr('Webtoon'))}</button>
        <button type="button" class="zn-btn primary" data-zn-ekspor-pdf>${ico('i-print')} PDF</button>
      </div>
    </div>

    <div class="zn-workspace">
      <div class="zn-stage">
        <div class="zn-canvas-wrap">
          <canvas id="zn-canvas" class="zn-canvas" width="800" height="1000"></canvas>
        </div>
        <p class="zn-stage-hint">${esc(tr('Ketuk panel untuk memilih • Seret balon dialog langsung di kanvas'))}</p>
        <div class="zn-pages">
          ${p.halaman.map((h, i) => `<button type="button" class="zn-page-pill ${i === halIdx ? 'on' : ''}" data-zn-hal="${i}">${esc(tr('Hal. {n}', { n: i + 1 }))}</button>`).join('')}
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
  </div>`;
}

function segarkan() {
  const root = document.getElementById('zn-root');
  if (!root) return;
  const wrap = root.parentElement;
  if (wrap) wrap.innerHTML = renderZine();
}

export function tanganiKembaliZine() {
  if (modalAset) { modalAset = null; segarkan(); return true; }
  return false;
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

    // Prioritas: hit-test balon dari yang teratas
    for (let i = hal.balon.length - 1; i >= 0; i--) {
      const b = hal.balon[i];
      if (Math.abs(nx - b.x) < b.lebar * 0.46 && Math.abs(ny - b.y) < 0.085) {
        balonAktifId = b.id;
        tabInspektor = 'balon';
        dragBalon = { id: b.id, dx: b.x - nx, dy: b.y - ny };
        try { cv.setPointerCapture(e.pointerId); } catch {}
        catatUndo();
        segarkan();
        return;
      }
    }

    // Hit-test panel
    const rects = lastRects.length ? lastRects : hitungRectPanel(hal.layoutId, cv.width, cv.height, pastikanProyek().gutter, 28);
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
        panelAktif = i;
        balonAktifId = '';
        tabInspektor = 'panel';
        segarkan();
        return;
      }
    }
  });

  document.addEventListener('pointermove', e => {
    if (!dragBalon) return;
    const cv = document.getElementById('zn-canvas');
    if (!cv) return;
    const { nx, ny } = titikKanvas(cv, e.clientX, e.clientY);
    const b = halAktif().balon.find(x => x.id === dragBalon.id);
    if (!b) return;
    b.x = Math.min(0.95, Math.max(0.05, nx + dragBalon.dx));
    b.y = Math.min(0.95, Math.max(0.05, ny + dragBalon.dy));
    jadwalkanRenderKanvas();
  });

  document.addEventListener('pointerup', () => {
    if (!dragBalon) return;
    dragBalon = null;
    simpanOtomatis();
  });

  document.addEventListener('input', e => {
    const root = e.target?.closest?.('#zn-root');
    if (!root) return;
    const t = e.target;
    if (t.matches('[data-zn-judul]')) {
      pastikanProyek().judul = t.value.slice(0, 80);
      simpanOtomatis();
      return;
    }
    if (t.matches('[data-zn-prop]')) {
      const k = t.dataset.znProp;
      pastikanProyek()[k] = Number(t.value) || 0;
      const lbl = t.closest('label')?.querySelector('b');
      if (lbl) lbl.textContent = `${t.value}px`;
      jadwalkanRenderKanvas();
      return;
    }
    if (t.matches('[data-zn-pprop]')) {
      const k = t.dataset.znPprop;
      const pn = halAktif().panel[panelAktif];
      if (!pn) return;
      pn[k] = Number(t.value);
      const lbl = t.closest('label')?.querySelector('b');
      if (lbl) lbl.textContent = k === 'zoom' ? `${pn[k].toFixed(2)}×` : `${Math.round(pn[k] * 100)}%`;
      jadwalkanRenderKanvas();
      return;
    }
    if (t.matches('[data-zn-bprop]')) {
      const k = t.dataset.znBprop;
      const b = halAktif().balon.find(x => x.id === balonAktifId);
      if (!b) return;
      b[k] = (k === 'ukuranFont' || k === 'rotasi') ? Number(t.value) : t.value;
      const lbl = t.closest('label')?.querySelector('b');
      if (lbl) lbl.textContent = k === 'rotasi' ? `${b[k]}°` : `${b[k]}px`;
      jadwalkanRenderKanvas();
    }
  });

  document.addEventListener('change', e => {
    const root = e.target?.closest?.('#zn-root');
    if (!root) return;
    const t = e.target;
    if (t.id === 'zn-file-upload') {
      const f = t.files?.[0];
      t.value = '';
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        if (typeof r.result !== 'string') return;
        catatUndo();
        const pn = halAktif().panel[panelAktif];
        if (pn) { pn.src = r.result; pn.sumber = 'upload'; pn.zoom = 1; pn.panX = 0; pn.panY = 0; }
        simpanOtomatis();
        segarkan();
      };
      r.readAsDataURL(f);
      return;
    }
    if (t.matches('[data-zn-bprop="ekor"], [data-zn-bprop="warnaTeks"]')) {
      const b = halAktif().balon.find(x => x.id === balonAktifId);
      if (b) { b[t.dataset.znBprop] = t.value; simpanOtomatis(); jadwalkanRenderKanvas(); }
      return;
    }
    if (t.matches('[data-zn-prop], [data-zn-pprop], [data-zn-bprop]')) {
      simpanOtomatis();
    }
  });

  document.addEventListener('click', async e => {
    const root = e.target?.closest?.('#zn-root');
    if (!root) return;
    const t = e.target;

    if (t.matches('[data-zn-tutup-modal]') || t.closest('[data-zn-tutup-btn]')) {
      modalAset = null; segarkan(); return;
    }
    const tabBtn = t.closest('[data-zn-tab]');
    if (tabBtn) { tabInspektor = tabBtn.dataset.znTab; segarkan(); return; }

    const halBtn = t.closest('[data-zn-hal]');
    if (halBtn) { halIdx = Number(halBtn.dataset.znHal); panelAktif = 0; balonAktifId = ''; segarkan(); return; }

    if (t.closest('[data-zn-add-hal]')) {
      catatUndo();
      const p = pastikanProyek();
      p.halaman.push(buatHalamanZine(halAktif().layoutId));
      halIdx = p.halaman.length - 1;
      panelAktif = 0; balonAktifId = '';
      simpanOtomatis(); segarkan();
      return;
    }
    if (t.closest('[data-zn-dup-hal]')) {
      catatUndo();
      const salin = JSON.parse(JSON.stringify(halAktif()));
      salin.id = `p-${Date.now().toString(36)}`;
      pastikanProyek().halaman.splice(halIdx + 1, 0, salin);
      halIdx++;
      simpanOtomatis(); segarkan();
      return;
    }
    if (t.closest('[data-zn-del-hal]')) {
      const p = pastikanProyek();
      if (p.halaman.length <= 1) return;
      catatUndo();
      p.halaman.splice(halIdx, 1);
      halIdx = Math.max(0, halIdx - 1);
      simpanOtomatis(); segarkan();
      return;
    }

    const layBtn = t.closest('[data-zn-layout]');
    if (layBtn) {
      catatUndo();
      pastikanProyek().halaman[halIdx] = gantiLayoutHalaman(halAktif(), layBtn.dataset.znLayout);
      panelAktif = 0;
      simpanOtomatis(); segarkan();
      return;
    }
    const rasBtn = t.closest('[data-zn-rasio]');
    if (rasBtn) { catatUndo(); pastikanProyek().rasio = rasBtn.dataset.znRasio; simpanOtomatis(); segarkan(); return; }

    const kerBtn = t.closest('[data-zn-kertas]');
    if (kerBtn) { catatUndo(); pastikanProyek().kertas = kerBtn.dataset.znKertas; simpanOtomatis(); segarkan(); return; }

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
      segarkan();
      return;
    }
    const asetTab = t.closest('[data-zn-aset-tab]');
    if (asetTab && modalAset) { modalAset.tab = asetTab.dataset.znAsetTab; segarkan(); return; }

    const pilihAset = t.closest('[data-zn-pilih-aset]');
    if (pilihAset && modalAset) {
      const id = pilihAset.dataset.znPilihAset;
      const sumber = pilihAset.dataset.znSumber;
      let src = '';
      if (sumber === 'foto') {
        src = await ambilDataUrlFoto(id);
        if (!src) src = modalAset.foto.find(x => x.id === id)?.thumb || '';
      } else {
        src = modalAset.pixel.find(x => x.id === id)?.thumb || '';
      }
      if (src) {
        catatUndo();
        const pn = halAktif().panel[panelAktif];
        if (pn) { pn.src = src; pn.sumber = sumber; pn.zoom = 1; pn.panX = 0; pn.panY = 0; }
        simpanOtomatis();
        toast(tr('Gambar dipasang ke Panel #{n}.', { n: panelAktif + 1 }));
      }
      modalAset = null;
      segarkan();
      return;
    }

    const addBal = t.closest('[data-zn-add-balon]');
    if (addBal) {
      catatUndo();
      const b = buatBalon(addBal.dataset.znAddBalon);
      halAktif().balon.push(b);
      balonAktifId = b.id;
      simpanOtomatis(); segarkan();
      return;
    }
    if (t.closest('[data-zn-del-balon]')) {
      if (!balonAktifId) return;
      catatUndo();
      halAktif().balon = halAktif().balon.filter(x => x.id !== balonAktifId);
      balonAktifId = '';
      simpanOtomatis(); segarkan();
      return;
    }
    if (t.closest('[data-zn-undo]') && undoStack.length) {
      redoStack.push(JSON.stringify(pastikanProyek()));
      proyek = JSON.parse(undoStack.pop());
      simpanOtomatis(); segarkan();
      return;
    }
    if (t.closest('[data-zn-redo]') && redoStack.length) {
      undoStack.push(JSON.stringify(pastikanProyek()));
      proyek = JSON.parse(redoStack.pop());
      simpanOtomatis(); segarkan();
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
    if (t.closest('[data-zn-ekspor-pdf]')) {
      try {
        const bytes = await eksporZinePdf(pastikanProyek());
        await simpanBerkasPerangkat(`${slug()}.pdf`, bytes, 'application/pdf');
        toast(tr('PDF multi-halaman berhasil diekspor.'));
      } catch {
        toast(tr('Gagal membuat PDF di perangkat ini.'));
      }
    }
  });
}
