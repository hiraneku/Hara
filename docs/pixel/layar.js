/* Studio Piksel Hara — Layar Galeri & Ruang Kerja Pro (Fase 1):
   - Galeri proyek IndexedDB dengan pratinjau tajam & quick-preset
   - Ruang kerja Zen Canvas First (mobile satu tangan + desktop dock & shortcut ala Aseprite)
   - Modal Proyek Baru (16×16 s.d. 512×512) & Modal Ekspor PNG Tajam (1×–16× + Simpan ke Catatan) */

import { esc } from '../core/dom.js?v=20261213083342';
import { toast } from '../core/toast.js?v=20261213083342';
import { t as tr } from '../core/i18n.js?v=20261213083342';
import { state as appState, save as saveApp } from '../core/store.js?v=20261213083342';
import { makeNote, makeBlock, touch } from '../notes/note-model.js?v=20261213083342';
import { openNote } from '../notes/model.js?v=20261213083342';
import {
  PRESET_KANVAS, buatProyekBaru, buatRiwayat, renderKeKanvas,
} from './mesin.js?v=20261213083342';
import {
  PALET_KURASI, hexKeU32, u32KeHex, u32KeRgba, rgbaKeU32, rgbKeHsv, hsvKeRgb,
  uraiBerkasPalet, buatTeksGpl,
} from './warna.js?v=20261213083342';
import {
  daftarProyek, muatProyek, simpanProyek, hapusProyek, duplikatProyek,
} from './simpan.js?v=20261213083342';
import { buatKontrolKanvas } from './kanvas-view.js?v=20261213083342';
import { renderIsiPalet, pasangSeretSv } from './panel-palet.js?v=20261213083342';

const DAFTAR_ALAT = [
  { id: 'pensil', nama: 'Pensil', key: 'B', svg: '<path d="M17 3a2.8 2.8 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>' },
  { id: 'hapus', nama: 'Penghapus', key: 'E', svg: '<path d="m7 21-4.3-4.3a2 2 0 0 1 0-2.8L12.6 4a2 2 0 0 1 2.8 0l5.9 5.9a2 2 0 0 1 0 2.8L13 21Z"/><path d="M22 21H7"/>' },
  { id: 'garis', nama: 'Garis', key: 'L', svg: '<path d="M5 19 19 5"/><circle cx="5" cy="19" r="1.5"/><circle cx="19" cy="5" r="1.5"/>' },
  { id: 'persegi', nama: 'Persegi', key: 'U', svg: '<rect x="4" y="5" width="16" height="14" rx="1.2"/>' },
  { id: 'elips', nama: 'Elips', key: 'O', svg: '<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>' },
  { id: 'poligon', nama: 'Poligon', key: 'P', svg: '<polygon points="12 3 21 9.5 17.5 20 6.5 20 3 9.5"/>' },
  { id: 'ember', nama: 'Ember Cat', key: 'G', svg: '<path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11Z"/><path d="M20 15c1.5 2 2 3.2 2 4a2 2 0 1 1-4 0c0-.8.5-2 2-4Z"/>' },
  { id: 'pipet', nama: 'Pipet', key: 'I', svg: '<path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3Z"/>' },
  { id: 'ganti-warna', nama: 'Ganti Warna', key: 'R', svg: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>' },
  { id: 'tangan', nama: 'Geser', key: 'H', svg: '<path d="M18 11V6a2 2 0 0 0-4 0v4"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10V5a2 2 0 0 0-4 0v9"/><path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2a8 8 0 0 1-7.4-5l-1.9-4.7a2 2 0 0 1 3.4-2L7 12"/>' },
];

const riwayat = buatRiwayat();
let proyekAktif = null;
let kontrolKanvas = null;
let timerSimpan = 0;
let daftarCache = [];
let modalAktif = null; // 'baru' | 'ekspor' | null
let panelPaletMobileBuka = false;
let terpasangGlobal = false;

const opsi = {
  alat: 'pensil',
  ukuranKuas: 1,
  bentukKuas: 'kotak',
  pixelPerfect: true,
  isiBentuk: false,
  emberGlobal: false,
  toleransi: 0,
  tampilGrid: true,
  subGrid: 8,
  modePresisi: false,
  tampilMini: true,
  warnaPrimer: hexKeU32('#41a6f6'),
  warnaSekunder: hexKeU32('#1a1c2c'),
  riwayatWarna: [hexKeU32('#41a6f6'), hexKeU32('#ffcd75'), hexKeU32('#ef7d57'), hexKeU32('#38b764'), hexKeU32('#f4f4f4'), hexKeU32('#1a1c2c')],
};

function catatWarnaBaru(u) {
  const bersih = u >>> 0;
  opsi.riwayatWarna = [bersih, ...opsi.riwayatWarna.filter(x => x !== bersih)].slice(0, 16);
}

function jadwalSimpan() {
  if (!proyekAktif) return;
  const st = document.getElementById('px-save-st');
  if (st) st.textContent = tr('Menyimpan…');
  clearTimeout(timerSimpan);
  timerSimpan = setTimeout(async () => {
    if (!proyekAktif) return;
    await simpanProyek(proyekAktif);
    const s2 = document.getElementById('px-save-st');
    if (s2) s2.textContent = tr('Tersimpan');
  }, 450);
}

export function pixelView() {
  return `<div class="px-root" id="px-root"></div>`;
}

const pxIco = id => `<svg class="px-ico-sm" aria-hidden="true"><use href="#${id}"/></svg>`;

function renderGaleriHtml() {
  const kartu = daftarCache.map(p => {
    const tgl = new Date(p.diubah || Date.now()).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    return `<article class="px-card" data-px-buka="${esc(p.id)}">
      <div class="px-card-thumb">
        ${p.thumb ? `<img src="${p.thumb}" alt="${esc(p.nama)}">` : `<span class="px-thumb-ph">${p.lebar}×${p.tinggi}</span>`}
      </div>
      <div class="px-card-meta">
        <div class="px-card-t">${esc(p.nama)}</div>
        <div class="px-card-s">${p.lebar}×${p.tinggi} · ${esc(tgl)}</div>
      </div>
      <div class="px-card-acts">
        <button type="button" class="px-ib-sm" data-px-dup="${esc(p.id)}" title="${esc(tr('Duplikat'))}">${pxIco('i-copy')}</button>
        <button type="button" class="px-ib-sm danger" data-px-hapus="${esc(p.id)}" title="${esc(tr('Hapus'))}">${pxIco('i-x')}</button>
      </div>
    </article>`;
  }).join('');

  return `<div class="px-galeri">
    <div class="px-hero">
      <div>
        <h2 class="px-h2">${pxIco('i-pixel')} ${esc(tr('Studio Piksel'))}</h2>
        <p class="px-sub">${esc(tr('Buat ilustrasi pixel art & sprite game 100% offline dengan kuas Pixel-Perfect, Hue-Shift Ramp, & Mode Presisi HP.'))}</p>
      </div>
      <button type="button" class="px-btn-pri" data-px-modal="baru">${pxIco('i-plus')} ${esc(tr('Kanvas Baru'))}</button>
    </div>

    <div class="px-quick-row">
      ${PRESET_KANVAS.map(pr => `<button type="button" class="px-preset-pill" data-px-cepat="${pr.lebar}x${pr.tinggi}">
        <b>${pr.lebar}×${pr.tinggi}</b><span>${esc(tr(pr.nama))}</span>
      </button>`).join('')}
    </div>

    <div class="px-gal-head">${esc(tr('Proyek Tersimpan'))} (${daftarCache.length})</div>
    <div class="px-grid">${kartu}</div>
  </div>`;
}

function renderOpsiAlatHtml() {
  const a = opsi.alat;
  const parts = [];
  if (a === 'pensil' || a === 'hapus' || a === 'garis' || a === 'persegi' || a === 'elips' || a === 'poligon') {
    parts.push(`<label class="px-opt-grp"><span>${esc(tr('Ukuran'))} <b>${opsi.ukuranKuas}px</b></span>
      <input type="range" data-px-uk min="1" max="16" value="${opsi.ukuranKuas}"></label>`);
    parts.push(`<button type="button" class="px-opt-pill${opsi.bentukKuas === 'kotak' ? ' on' : ''}" data-px-bentuk="kotak" title="${esc(tr('Kuas kotak'))}">${pxIco('i-square')}</button>
      <button type="button" class="px-opt-pill${opsi.bentukKuas === 'bulat' ? ' on' : ''}" data-px-bentuk="bulat" title="${esc(tr('Kuas bulat'))}">${pxIco('i-circle')}</button>`);
  }
  if (a === 'pensil') {
    parts.push(`<button type="button" class="px-opt-pill${opsi.pixelPerfect ? ' on' : ''}" data-px-toggle="pixelPerfect" title="${esc(tr('Hapus sudut L otomatis pada kuas 1px'))}">${pxIco('i-sparkle')} ${esc(tr('Pixel-Perfect'))}</button>`);
  }
  if (a === 'persegi' || a === 'elips' || a === 'poligon') {
    parts.push(`<button type="button" class="px-opt-pill${opsi.isiBentuk ? ' on' : ''}" data-px-toggle="isiBentuk">${opsi.isiBentuk ? pxIco('i-square') + ' ' + esc(tr('Penuh')) : pxIco('i-square') + ' ' + esc(tr('Garis'))}</button>`);
  }
  if (a === 'poligon') {
    parts.push(`<button type="button" class="px-opt-pill on" data-px-poly-ok>${pxIco('i-check2')} ${esc(tr('Selesai'))}</button>
      <button type="button" class="px-opt-pill" data-px-poly-no>${pxIco('i-x')} ${esc(tr('Batal'))}</button>`);
  }
  if (a === 'ember') {
    parts.push(`<button type="button" class="px-opt-pill${opsi.emberGlobal ? ' on' : ''}" data-px-toggle="emberGlobal">${opsi.emberGlobal ? esc(tr('Global')) : esc(tr('Menyambung'))}</button>`);
    parts.push(`<label class="px-opt-grp"><span>${esc(tr('Toleransi'))} <b>${opsi.toleransi}</b></span>
      <input type="range" data-px-tol min="0" max="64" value="${opsi.toleransi}"></label>`);
  }
  return parts.join('');
}

function renderWorkspaceHtml() {
  const p = proyekAktif;
  const subLabel = opsi.subGrid === 0 ? 'Off' : `${opsi.subGrid}×${opsi.subGrid}`;
  return `<div class="px-ws${panelPaletMobileBuka ? ' pal-open' : ''}">
    <!-- Top Bar Studio -->
    <div class="px-top">
      <button type="button" class="px-ib" data-px-ke-galeri title="${esc(tr('Daftar proyek'))}">${pxIco('i-back')}</button>
      <input type="text" class="px-nama-in" id="px-nama" value="${esc(p.nama)}" maxlength="48" aria-label="${esc(tr('Nama proyek'))}">
      <span class="px-dim-badge">${p.lebar}×${p.tinggi}</span>
      <div class="px-sp"></div>
      <button type="button" class="px-ib" data-px-undo id="px-undo" ${riwayat.bisaUndo() ? '' : 'disabled'} title="${esc(tr('Urungkan'))} (Ctrl+Z)">${pxIco('i-undo')}</button>
      <button type="button" class="px-ib" data-px-redo id="px-redo" ${riwayat.bisaRedo() ? '' : 'disabled'} title="${esc(tr('Ulangi'))} (Ctrl+Y)">${pxIco('i-redo')}</button>
      <button type="button" class="px-ib${opsi.tampilGrid ? ' on' : ''}" data-px-toggle="tampilGrid" title="${esc(tr('Grid piksel'))}">${pxIco('i-hash')}</button>
      <button type="button" class="px-ib${opsi.subGrid ? ' on' : ''}" data-px-subgrid title="${esc(tr('Sub-grid tile'))}">${subLabel}</button>
      <button type="button" class="px-ib${opsi.modePresisi ? ' on' : ''}" data-px-toggle="modePresisi" title="${esc(tr('Mode Kursor Presisi + Loupe (HP)'))}">${pxIco('i-target')}</button>
      <button type="button" class="px-ib" data-px-fit title="${esc(tr('Sesuaikan layar (0)'))}">${pxIco('i-zen')}</button>
      <button type="button" class="px-btn-exp" data-px-modal="ekspor">${pxIco('i-dl')} ${esc(tr('Ekspor'))}</button>
    </div>

    <!-- Bar Opsi Alat Kontekstual -->
    <div class="px-optbar" id="px-optbar">${renderOpsiAlatHtml()}</div>

    <!-- Area Tengah: Rail Alat + Kanvas 60 FPS + Dock Palet -->
    <div class="px-body">
      <aside class="px-rail" aria-label="${esc(tr('Alat gambar'))}">
        ${DAFTAR_ALAT.map(a => `<button type="button" class="px-tool${opsi.alat === a.id ? ' on' : ''}" data-px-alat="${a.id}" title="${esc(tr(a.nama))} (${a.key})">
          <svg class="px-ico" viewBox="0 0 24 24">${a.svg}</svg>
          <span class="px-tool-k">${a.key}</span>
        </button>`).join('')}
        <div class="px-rail-sep"></div>
        <button type="button" class="px-rail-col" data-px-buka-pal title="${esc(tr('Warna & Palet'))}">
          <span class="px-rc-pri" id="px-rc-pri" style="background:${u32KeHex(opsi.warnaPrimer, true)}"></span>
          <span class="px-rc-sec" id="px-rc-sec" style="background:${u32KeHex(opsi.warnaSekunder, true)}"></span>
        </button>
      </aside>

      <div class="px-stage" id="px-stage">
        <canvas class="px-canvas" id="px-canvas"></canvas>

        <!-- Loupe 7×7 untuk Mode Kursor Presisi HP -->
        <div class="px-loupe" id="px-loupe" hidden>
          <canvas></canvas>
          <span>${esc(tr('Presisi'))}</span>
        </div>

        <!-- Mini Live Preview Mengambang (ketuk untuk ganti skala 1×/2×/4×) -->
        <button type="button" class="px-mini" id="px-mini" ${opsi.tampilMini ? '' : 'hidden'} title="${esc(tr('Ketuk untuk ubah skala pratinjau'))}">
          <canvas></canvas>
          <span id="px-mini-sc">2×</span>
        </button>

        <!-- Tombol Jempol Mode Kursor Presisi (HP) -->
        <button type="button" class="px-thumb-draw" id="px-thumb-draw" ${opsi.modePresisi ? '' : 'hidden'}>
          ${pxIco('i-brush')} ${esc(tr('Gambar'))}
        </button>

        <!-- Status Bar Presisi -->
        <div class="px-status">
          <span id="px-st-xy">0, 0</span>
          <span id="px-st-dim"></span>
          <span class="px-sp"></span>
          <button type="button" class="px-st-btn" data-px-zout>−</button>
          <span id="px-st-zoom">100%</span>
          <button type="button" class="px-st-btn" data-px-zin>+</button>
          <span id="px-save-st">${esc(tr('Tersimpan'))}</span>
        </div>
      </div>

      <aside class="px-pal" id="px-pal">
        ${renderIsiPalet({
          proyek: p,
          warnaPrimer: opsi.warnaPrimer,
          warnaSekunder: opsi.warnaSekunder,
          riwayatWarna: opsi.riwayatWarna,
        })}
      </aside>
    </div>
  </div>`;
}

function renderModalHtml() {
  if (modalAktif === 'baru') {
    return `<div class="px-modal-bg" data-px-modal-tutup>
      <div class="px-modal" role="dialog" aria-modal="true">
        <div class="px-modal-h">
          <h3>${pxIco('i-pixel')} ${esc(tr('Buat Kanvas Piksel Baru'))}</h3>
          <button type="button" class="px-ib" data-px-modal-tutup>${pxIco('i-x')}</button>
        </div>
        <div class="px-f">
          <label>${esc(tr('Nama proyek'))}</label>
          <input type="text" class="px-in" id="px-m-nama" value="${esc(tr('Karya Piksel'))}" maxlength="48">
        </div>
        <div class="px-quick-row" style="margin:8px 0">
          ${PRESET_KANVAS.map(pr => `<button type="button" class="px-opt-pill" data-px-set-dim="${pr.lebar}x${pr.tinggi}">${pr.lebar}×${pr.tinggi}</button>`).join('')}
        </div>
        <div class="px-f-2">
          <div class="px-f"><label>${esc(tr('Lebar (px)'))}</label><input type="number" class="px-in" id="px-m-w" min="4" max="512" value="32"></div>
          <div class="px-f"><label>${esc(tr('Tinggi (px)'))}</label><input type="number" class="px-in" id="px-m-h" min="4" max="512" value="32"></div>
        </div>
        <div class="px-f">
          <label>${esc(tr('Palet warna awal'))}</label>
          <select class="px-in" id="px-m-pal">
            ${PALET_KURASI.map(pl => `<option value="${esc(pl.id)}">${esc(pl.nama)} (${pl.warna.length})</option>`).join('')}
          </select>
        </div>
        <div class="px-modal-foot">
          <button type="button" class="px-btn-sec" data-px-modal-tutup>${esc(tr('Batal'))}</button>
          <button type="button" class="px-btn-pri" data-px-buat-ok>${esc(tr('Buat Kanvas'))}</button>
        </div>
      </div>
    </div>`;
  }

  if (modalAktif === 'ekspor' && proyekAktif) {
    const p = proyekAktif;
    return `<div class="px-modal-bg" data-px-modal-tutup>
      <div class="px-modal" role="dialog" aria-modal="true">
        <div class="px-modal-h">
          <h3>${pxIco('i-dl')} ${esc(tr('Ekspor PNG Tajam'))}</h3>
          <button type="button" class="px-ib" data-px-modal-tutup>${pxIco('i-x')}</button>
        </div>
        <div class="px-f">
          <label>${esc(tr('Skala perbesaran (tanpa blur)'))}</label>
          <div class="px-quick-row">
            ${[1, 2, 4, 8, 16].map(s => `<button type="button" class="px-opt-pill${s === 8 ? ' on' : ''}" data-px-exp-sc="${s}">${s}× (${p.lebar * s}×${p.tinggi * s})</button>`).join('')}
          </div>
          <input type="hidden" id="px-exp-skala" value="8">
        </div>
        <div class="px-f">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
            <input type="checkbox" id="px-exp-latar">
            <span>${esc(tr('Pakai latar belakang warna solid'))}</span>
            <input type="color" id="px-exp-warna" value="#1a1c2c" style="margin-left:auto">
          </label>
        </div>
        <div class="px-modal-foot">
          <button type="button" class="px-btn-sec" data-px-simpan-catatan>${pxIco('i-note')} ${esc(tr('Sisip ke Catatan'))}</button>
          <button type="button" class="px-btn-pri" data-px-unduh-png>${pxIco('i-dl')} ${esc(tr('Unduh PNG'))}</button>
        </div>
      </div>
    </div>`;
  }
  return '';
}

function segarkanPaletDom() {
  const pal = document.getElementById('px-pal');
  if (!pal || !proyekAktif) return;
  pal.innerHTML = renderIsiPalet({
    proyek: proyekAktif,
    warnaPrimer: opsi.warnaPrimer,
    warnaSekunder: opsi.warnaSekunder,
    riwayatWarna: opsi.riwayatWarna,
  });
  const pri = document.getElementById('px-rc-pri');
  const sec = document.getElementById('px-rc-sec');
  if (pri) pri.style.background = u32KeHex(opsi.warnaPrimer, true);
  if (sec) sec.style.background = u32KeHex(opsi.warnaSekunder, true);
}

function segarkanTombolRiwayat() {
  const u = document.getElementById('px-undo');
  const r = document.getElementById('px-redo');
  if (u) u.disabled = !riwayat.bisaUndo();
  if (r) r.disabled = !riwayat.bisaRedo();
}

function renderRoot() {
  const root = document.getElementById('px-root');
  if (!root) return;
  if (kontrolKanvas) { kontrolKanvas.hancurkan(); kontrolKanvas = null; }

  root.innerHTML = (proyekAktif ? renderWorkspaceHtml() : renderGaleriHtml()) + renderModalHtml();

  if (proyekAktif) {
    const stageEl = document.getElementById('px-stage');
    const canvasEl = document.getElementById('px-canvas');
    const previewEl = document.getElementById('px-mini');
    const loupeEl = document.getElementById('px-loupe');
    const palEl = document.getElementById('px-pal');

    kontrolKanvas = buatKontrolKanvas({
      stageEl,
      canvasEl,
      previewEl,
      loupeEl,
      getProyek: () => proyekAktif,
      getOpsi: () => opsi,
      riwayat,
      onStatus: st => {
        const xy = document.getElementById('px-st-xy');
        const dm = document.getElementById('px-st-dim');
        const zm = document.getElementById('px-st-zoom');
        if (xy) xy.textContent = st.valid ? `${st.x}, ${st.y}` : '—';
        if (dm) dm.textContent = st.dimensi || '';
        if (zm) zm.textContent = `${st.zoom}%`;
      },
      onMutasi: () => {
        segarkanTombolRiwayat();
        jadwalSimpan();
      },
      onAmbilWarna: (w, sekunder) => {
        if (sekunder) opsi.warnaSekunder = w;
        else { opsi.warnaPrimer = w; catatWarnaBaru(w); }
        segarkanPaletDom();
        toast(`${tr('Warna diambil')}: ${u32KeHex(w)}`);
      },
    });
    kontrolKanvas.fitLayar();

    if (palEl) {
      pasangSeretSv(palEl, () => opsi.warnaPrimer, (u, final) => {
        opsi.warnaPrimer = u;
        if (final) { catatWarnaBaru(u); segarkanPaletDom(); }
        else {
          const pri = document.getElementById('px-rc-pri');
          const hx = palEl.querySelector('[data-px-hex]');
          const sw = palEl.querySelector('.px-sw-main');
          if (pri) pri.style.background = u32KeHex(u, true);
          if (sw) sw.style.background = u32KeHex(u, true);
          if (hx) hx.value = u32KeHex(u, false);
        }
      });
    }

    const thumbBtn = document.getElementById('px-thumb-draw');
    if (thumbBtn) {
      thumbBtn.addEventListener('pointerdown', e => {
        e.preventDefault();
        thumbBtn.setPointerCapture?.(e.pointerId);
        kontrolKanvas?.presisiTekanMulai();
      });
      const lepas = () => kontrolKanvas?.presisiTekanSelesai();
      thumbBtn.addEventListener('pointerup', lepas);
      thumbBtn.addEventListener('pointercancel', lepas);
    }
  }
}

async function bukaProyek(id) {
  const p = await muatProyek(id);
  if (!p) { toast(tr('Proyek tidak ditemukan')); return; }
  proyekAktif = p;
  riwayat.kosongkan();
  modalAktif = null;
  panelPaletMobileBuka = false;
  renderRoot();
}

async function buatDanBuka({ nama, lebar, tinggi, paletId = 'endesga32' }) {
  const p = buatProyekBaru({ nama, lebar, tinggi, paletId });
  await simpanProyek(p);
  proyekAktif = p;
  riwayat.kosongkan();
  modalAktif = null;
  renderRoot();
}

export async function segarkanSesudahRender() {
  daftarCache = await daftarProyek();
  renderRoot();
}

export function saatMeninggalkanPiksel() {
  if (proyekAktif) simpanProyek(proyekAktif);
  if (kontrolKanvas) { kontrolKanvas.hancurkan(); kontrolKanvas = null; }
}

/** Penangan tombol Kembali (Android / browser) untuk Studio Piksel. */
export function tanganiKembaliStudioPiksel() {
  const root = document.getElementById('px-root');
  if (!root || !document.body.contains(root)) return false;
  if (modalAktif) { modalAktif = null; renderRoot(); return true; }
  if (panelPaletMobileBuka) {
    panelPaletMobileBuka = false;
    root.querySelector('.px-ws')?.classList.remove('pal-open');
    return true;
  }
  if (kontrolKanvas?.adaPoligonAktif()) { kontrolKanvas.batalPoligon(); return true; }
  if (proyekAktif) {
    simpanProyek(proyekAktif).then(() => daftarProyek().then(d => { daftarCache = d; proyekAktif = null; renderRoot(); }));
    return true;
  }
  return false;
}

export function pasangEventPiksel() {
  if (terpasangGlobal) return;
  terpasangGlobal = true;

  document.addEventListener('click', async e => {
    const root = document.getElementById('px-root');
    if (!root || !root.contains(e.target)) return;

    /* Modal tutup */
    if (e.target.matches('[data-px-modal-tutup]') || e.target.closest('button[data-px-modal-tutup]')) {
      modalAktif = null;
      renderRoot();
      return;
    }

    /* Galeri: duplikat, hapus, buka, atau preset cepat */
    const dup = e.target.closest('[data-px-dup]');
    if (dup) {
      e.stopPropagation();
      await duplikatProyek(dup.dataset.pxDup);
      daftarCache = await daftarProyek();
      renderRoot();
      toast(tr('Proyek diduplikat'));
      return;
    }
    const del = e.target.closest('[data-px-hapus]');
    if (del) {
      e.stopPropagation();
      await hapusProyek(del.dataset.pxHapus);
      daftarCache = await daftarProyek();
      renderRoot();
      toast(tr('Proyek dihapus'));
      return;
    }
    const buka = e.target.closest('[data-px-buka]');
    if (buka) { await bukaProyek(buka.dataset.pxBuka); return; }

    const cepat = e.target.closest('[data-px-cepat]');
    if (cepat) {
      const [w, h] = cepat.dataset.pxCepat.split('x').map(Number);
      await buatDanBuka({ nama: `${tr('Karya Piksel')} ${w}×${h}`, lebar: w, tinggi: h });
      return;
    }

    /* Buka modal baru / ekspor */
    const modBtn = e.target.closest('[data-px-modal]');
    if (modBtn) {
      modalAktif = modBtn.dataset.pxModal;
      const lama = root.querySelector('.px-modal-bg');
      if (lama) lama.remove();
      root.insertAdjacentHTML('beforeend', renderModalHtml());
      return;
    }

    const setDim = e.target.closest('[data-px-set-dim]');
    if (setDim) {
      const [w, h] = setDim.dataset.pxSetDim.split('x');
      const iw = document.getElementById('px-m-w');
      const ih = document.getElementById('px-m-h');
      if (iw) iw.value = w;
      if (ih) ih.value = h;
      return;
    }

    if (e.target.closest('[data-px-buat-ok]')) {
      const nama = document.getElementById('px-m-nama')?.value || tr('Karya Piksel');
      const lebar = Number(document.getElementById('px-m-w')?.value) || 32;
      const tinggi = Number(document.getElementById('px-m-h')?.value) || 32;
      const paletId = document.getElementById('px-m-pal')?.value || 'endesga32';
      await buatDanBuka({ nama, lebar, tinggi, paletId });
      return;
    }

    /* Skala ekspor */
    const expSc = e.target.closest('[data-px-exp-sc]');
    if (expSc) {
      const inp = document.getElementById('px-exp-skala');
      if (inp) inp.value = expSc.dataset.pxExpSc;
      root.querySelectorAll('[data-px-exp-sc]').forEach(b => b.classList.toggle('on', b === expSc));
      return;
    }

    if (e.target.closest('[data-px-unduh-png]') && proyekAktif) {
      const skala = Number(document.getElementById('px-exp-skala')?.value) || 8;
      const pakaiLatar = !!document.getElementById('px-exp-latar')?.checked;
      const latarHex = pakaiLatar ? (document.getElementById('px-exp-warna')?.value || '#1a1c2c') : null;
      const cv = renderKeKanvas(proyekAktif, { skala, latarHex });
      const url = cv.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `${proyekAktif.nama.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'pixel'}-${skala}x.png`;
      a.click();
      modalAktif = null;
      root.querySelector('.px-modal-bg')?.remove();
      toast(tr('PNG tajam berhasil diunduh'));
      return;
    }

    if (e.target.closest('[data-px-simpan-catatan]') && proyekAktif) {
      const skala = Number(document.getElementById('px-exp-skala')?.value) || 8;
      const pakaiLatar = !!document.getElementById('px-exp-latar')?.checked;
      const latarHex = pakaiLatar ? (document.getElementById('px-exp-warna')?.value || '#1a1c2c') : null;
      const dataUrl = renderKeKanvas(proyekAktif, { skala, latarHex }).toDataURL('image/png');
      const n = makeNote({
        title: `${tr('Studio Piksel')}: ${proyekAktif.nama}`,
        tags: ['pixel-art'],
        blocks: [makeBlock({ type: 'image', content: '', meta: { src: dataUrl, alt: proyekAktif.nama } })],
      });
      appState.seq++;
      appState.notes.unshift(n);
      appState.openId = n.id;
      touch(n);
      saveApp();
      modalAktif = null;
      openNote(n.id);
      toast(tr('Karya piksel disimpan ke Catatan'));
      return;
    }

    /* Workspace controls */
    if (e.target.closest('[data-px-ke-galeri]')) {
      if (proyekAktif) await simpanProyek(proyekAktif);
      daftarCache = await daftarProyek();
      proyekAktif = null;
      renderRoot();
      return;
    }

    if (e.target.closest('[data-px-undo]') && proyekAktif && riwayat.undo(proyekAktif)) {
      kontrolKanvas?.segarkan(); segarkanTombolRiwayat(); jadwalSimpan(); return;
    }
    if (e.target.closest('[data-px-redo]') && proyekAktif && riwayat.redo(proyekAktif)) {
      kontrolKanvas?.segarkan(); segarkanTombolRiwayat(); jadwalSimpan(); return;
    }

    const alatBtn = e.target.closest('[data-px-alat]');
    if (alatBtn) {
      opsi.alat = alatBtn.dataset.pxAlat;
      kontrolKanvas?.batalPoligon();
      root.querySelectorAll('[data-px-alat]').forEach(b => b.classList.toggle('on', b.dataset.pxAlat === opsi.alat));
      const ob = document.getElementById('px-optbar');
      if (ob) ob.innerHTML = renderOpsiAlatHtml();
      return;
    }

    const bentuk = e.target.closest('[data-px-bentuk]');
    if (bentuk) {
      opsi.bentukKuas = bentuk.dataset.pxBentuk;
      const ob = document.getElementById('px-optbar');
      if (ob) ob.innerHTML = renderOpsiAlatHtml();
      return;
    }

    const tog = e.target.closest('[data-px-toggle]');
    if (tog) {
      const k = tog.dataset.pxToggle;
      opsi[k] = !opsi[k];
      tog.classList.toggle('on', !!opsi[k]);
      if (k === 'modePresisi') {
        const tb = document.getElementById('px-thumb-draw');
        if (tb) tb.hidden = !opsi.modePresisi;
        toast(opsi.modePresisi ? tr('Mode Kursor Presisi aktif — geser layar & ketuk tombol Gambar') : tr('Mode Sentuh Langsung aktif'));
      }
      const ob = document.getElementById('px-optbar');
      if (ob && (k === 'pixelPerfect' || k === 'isiBentuk' || k === 'emberGlobal')) ob.innerHTML = renderOpsiAlatHtml();
      kontrolKanvas?.segarkan();
      return;
    }

    if (e.target.closest('[data-px-subgrid]')) {
      opsi.subGrid = opsi.subGrid === 0 ? 8 : opsi.subGrid === 8 ? 16 : 0;
      const btn = e.target.closest('[data-px-subgrid]');
      btn.textContent = opsi.subGrid ? `${opsi.subGrid}×${opsi.subGrid}` : 'Off';
      btn.classList.toggle('on', opsi.subGrid > 0);
      kontrolKanvas?.segarkan();
      return;
    }

    if (e.target.closest('[data-px-poly-ok]')) { kontrolKanvas?.terapkanPoligon(); return; }
    if (e.target.closest('[data-px-poly-no]')) { kontrolKanvas?.batalPoligon(); return; }
    if (e.target.closest('[data-px-fit]')) { kontrolKanvas?.fitLayar(); return; }
    if (e.target.closest('[data-px-zin]')) { kontrolKanvas?.zoomIn(); return; }
    if (e.target.closest('[data-px-zout]')) { kontrolKanvas?.zoomOut(); return; }

    if (e.target.closest('#px-mini')) {
      const sc = kontrolKanvas?.gantiSkalaMini() || 2;
      const lbl = document.getElementById('px-mini-sc');
      if (lbl) lbl.textContent = `${sc}×`;
      return;
    }

    if (e.target.closest('[data-px-buka-pal]')) {
      panelPaletMobileBuka = !panelPaletMobileBuka;
      root.querySelector('.px-ws')?.classList.toggle('pal-open', panelPaletMobileBuka);
      return;
    }
    if (e.target.closest('[data-px-tutup-pal]')) {
      panelPaletMobileBuka = false;
      root.querySelector('.px-ws')?.classList.remove('pal-open');
      return;
    }

    if (e.target.closest('[data-px-tukar]')) {
      const tmp = opsi.warnaPrimer;
      opsi.warnaPrimer = opsi.warnaSekunder;
      opsi.warnaSekunder = tmp;
      segarkanPaletDom();
      return;
    }

    const pilihHex = e.target.closest('[data-px-pilih-hex]');
    if (pilihHex) {
      opsi.warnaPrimer = hexKeU32(pilihHex.dataset.pxPilihHex);
      catatWarnaBaru(opsi.warnaPrimer);
      segarkanPaletDom();
      return;
    }

    if (e.target.closest('[data-px-tambah-kustom]') && proyekAktif) {
      const hx = u32KeHex(opsi.warnaPrimer, false);
      if (!proyekAktif.paletKustom.includes(hx)) {
        proyekAktif.paletKustom.push(hx);
        segarkanPaletDom();
        jadwalSimpan();
        toast(tr('Warna disimpan ke palet kustom'));
      }
      return;
    }

    if (e.target.closest('[data-px-ekspor-pal]') && proyekAktif) {
      const list = proyekAktif.paletKustom.length
        ? proyekAktif.paletKustom
        : (PALET_KURASI.find(x => x.id === proyekAktif.paletId)?.warna || []);
      const teks = buatTeksGpl(proyekAktif.nama, list);
      const blob = new Blob([teks], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${proyekAktif.nama.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'palet'}.gpl`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(tr('Palet .gpl diekspor'));
    }
  });

  document.addEventListener('input', e => {
    const root = document.getElementById('px-root');
    if (!root || !root.contains(e.target)) return;

    if (e.target.id === 'px-nama' && proyekAktif) {
      proyekAktif.nama = e.target.value.trim() || tr('Karya Piksel');
      jadwalSimpan();
      return;
    }
    if (e.target.matches('[data-px-uk]')) {
      opsi.ukuranKuas = Number(e.target.value) || 1;
      const b = e.target.parentElement?.querySelector('b');
      if (b) b.textContent = `${opsi.ukuranKuas}px`;
      kontrolKanvas?.segarkan();
      return;
    }
    if (e.target.matches('[data-px-tol]')) {
      opsi.toleransi = Number(e.target.value) || 0;
      const b = e.target.parentElement?.querySelector('b');
      if (b) b.textContent = String(opsi.toleransi);
      return;
    }
    if (e.target.matches('[data-px-hue]')) {
      const h = Number(e.target.value) || 0;
      const cur = u32KeRgba(opsi.warnaPrimer);
      const { s, v } = rgbKeHsv(cur.r, cur.g, cur.b);
      const rgb = hsvKeRgb(h, s || 0.75, v || 0.85);
      opsi.warnaPrimer = rgbaKeU32(rgb.r, rgb.g, rgb.b, cur.a || 255);
      segarkanPaletDom();
      return;
    }
    if (e.target.matches('[data-px-alpha]')) {
      const a = Number(e.target.value);
      const cur = u32KeRgba(opsi.warnaPrimer);
      opsi.warnaPrimer = rgbaKeU32(cur.r, cur.g, cur.b, a);
      const b = e.target.parentElement?.querySelector('b');
      if (b) b.textContent = `${Math.round((a / 255) * 100)}%`;
      const pri = document.getElementById('px-rc-pri');
      if (pri) pri.style.background = u32KeHex(opsi.warnaPrimer, true);
      return;
    }
    if (e.target.matches('[data-px-hex]')) {
      const val = e.target.value.trim();
      if (/^#?[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(val)) {
        opsi.warnaPrimer = hexKeU32(val);
        catatWarnaBaru(opsi.warnaPrimer);
        segarkanPaletDom();
      }
    }
  });

  document.addEventListener('change', async e => {
    const root = document.getElementById('px-root');
    if (!root || !root.contains(e.target)) return;

    if (e.target.matches('[data-px-ganti-palet]') && proyekAktif) {
      proyekAktif.paletId = e.target.value;
      segarkanPaletDom();
      jadwalSimpan();
      return;
    }
    if (e.target.matches('[data-px-impor-pal]') && proyekAktif) {
      const f = e.target.files?.[0];
      if (!f) return;
      const daftar = uraiBerkasPalet(await f.text());
      if (!daftar.length) { toast(tr('Berkas palet tidak valid')); return; }
      proyekAktif.paletKustom = [...new Set([...proyekAktif.paletKustom, ...daftar])].slice(0, 64);
      segarkanPaletDom();
      jadwalSimpan();
      toast(tr('{n} warna diimpor ke palet kustom', { n: daftar.length }));
    }
  });

  /* Pintasan keyboard standar Aseprite (Desktop) */
  window.addEventListener('keydown', e => {
    const root = document.getElementById('px-root');
    if (!root || !proyekAktif || !document.body.contains(root)) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.key === ' ') { e.preventDefault(); kontrolKanvas?.setModifier({ space: true }); return; }
    if (e.key === 'Alt') { kontrolKanvas?.setModifier({ alt: true }); return; }
    if (e.key === 'Shift') { kontrolKanvas?.setModifier({ shift: true }); return; }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      const ok = e.shiftKey ? riwayat.redo(proyekAktif) : riwayat.undo(proyekAktif);
      if (ok) { kontrolKanvas?.segarkan(); segarkanTombolRiwayat(); jadwalSimpan(); }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      if (riwayat.redo(proyekAktif)) { kontrolKanvas?.segarkan(); segarkanTombolRiwayat(); jadwalSimpan(); }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const k = e.key.toLowerCase();
    const mapAlat = { b: 'pensil', e: 'hapus', l: 'garis', u: 'persegi', o: 'elips', p: 'poligon', g: 'ember', i: 'pipet', r: 'ganti-warna', h: 'tangan' };
    if (mapAlat[k]) {
      opsi.alat = mapAlat[k];
      root.querySelectorAll('[data-px-alat]').forEach(b => b.classList.toggle('on', b.dataset.pxAlat === opsi.alat));
      const ob = document.getElementById('px-optbar');
      if (ob) ob.innerHTML = renderOpsiAlatHtml();
      return;
    }
    if (k === 'x') {
      const tmp = opsi.warnaPrimer;
      opsi.warnaPrimer = opsi.warnaSekunder;
      opsi.warnaSekunder = tmp;
      segarkanPaletDom();
    } else if (k === '[') {
      opsi.ukuranKuas = Math.max(1, opsi.ukuranKuas - 1);
      const ob = document.getElementById('px-optbar');
      if (ob) ob.innerHTML = renderOpsiAlatHtml();
      kontrolKanvas?.segarkan();
    } else if (k === ']') {
      opsi.ukuranKuas = Math.min(16, opsi.ukuranKuas + 1);
      const ob = document.getElementById('px-optbar');
      if (ob) ob.innerHTML = renderOpsiAlatHtml();
      kontrolKanvas?.segarkan();
    } else if (k === '0') { kontrolKanvas?.fitLayar(); }
    else if (k === '=' || k === '+') { kontrolKanvas?.zoomIn(); }
    else if (k === '-') { kontrolKanvas?.zoomOut(); }
    else if (e.key === 'Enter' && kontrolKanvas?.adaPoligonAktif()) { kontrolKanvas.terapkanPoligon(); }
    else if (e.key === 'Escape' && kontrolKanvas?.adaPoligonAktif()) { kontrolKanvas.batalPoligon(); }
  });

  window.addEventListener('keyup', e => {
    if (e.key === ' ') kontrolKanvas?.setModifier({ space: false });
    if (e.key === 'Alt') kontrolKanvas?.setModifier({ alt: false });
    if (e.key === 'Shift') kontrolKanvas?.setModifier({ shift: false });
  });
}
