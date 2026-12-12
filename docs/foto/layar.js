/* Layar utama Studio Foto — Ruang Gelap Modern (Mobile-First + Desktop).
   Fitur Fase 1 + Fase 2 lengkap:
   - Beranda Studio Foto (Buka Foto, Buat Kolase 2–6 Foto, Drag & Drop, Paste Clipboard, Daftar Proyek)
   - Kanvas Interaktif (Pinch/Wheel Zoom, Pan, Double-Tap Fit, Before/After Hold,
     Split Compare Slider, Histogram RGB Real-Time, Overlay Crop Rule of Thirds,
     Seret Teks + Center Snap Guides, Gambar Kuas/Bentuk/Sensor Privasi langsung di kanvas)
   - 10 Tab Alat Bawah (scrollable):
     Potong, Filter, Cahaya, Warna, HSL (+ Color Grading), Kurva, Detail, Teks, Coret, Bingkai
   - Undo/Redo 60 langkah, Salin/Tempel Resep, Reset, Ekspor Resolusi Penuh,
     & Integrasi 2-Arah dengan Catatan. */

import { esc } from '../core/dom.js?v=20261212033629';
import { t as tr } from '../core/i18n.js?v=20261212033629';
import { toast } from '../core/toast.js?v=20261212033629';
import { cur, kembali } from '../core/router.js?v=20261212033629';
import { simpanBlob } from '../core/blobs.js?v=20261212033629';
import {
  resepAwal, normalisasiResep, klonResep, adaPerubahanResep,
  RASIO_CROP, BATAS_ATUR, KURVA_PRESET, MAKS_TEKS, MAKS_GORESAN,
  jepit, jepitCrop, dimensiSetelahRotasi,
  hitungKotakCropRasio, hitungAutoCahaya, buatRiwayat,
  buatLapisanTeks, normalisasiTitikKurva,
} from './logika.js?v=20261212033629';
import {
  GRUP_PRESET, semuaPreset, hapusPresetKustom,
  salinResep, ambilResepTersalin, adaResepTersalin,
} from './preset.js?v=20261212033629';
import {
  muatGambarDariBlob, buatSumberPreview, renderKeKanvas, buatThumbDataUrl,
  ambilHistogramDariKanvas,
} from './mesin.js?v=20261212033629';
import * as P from './simpan.js?v=20261212033629';
import { bukaDialogEkspor, bukaDialogSimpanPreset, tutupDialogFoto } from './panel-ekspor.js?v=20261212033629';
import {
  renderPanelHsl, renderPanelKurva, bangunPathKurvaSvg,
  renderPanelTeks, renderPanelCoret, renderPanelBingkai,
} from './panel-pro.js?v=20261212033629';
import { bukaDialogKolase } from './kolase.js?v=20261212033629';
import { ikon } from './ikon.js?v=20261212033629';

/* 10 Tab Alat (Fase 1 + Fase 2) */
const TAB_ALAT = [
  { id: 'crop',    label: 'Potong',  ikon: 'crop' },
  { id: 'preset',  label: 'Filter',  ikon: 'filter' },
  { id: 'cahaya',  label: 'Cahaya',  ikon: 'cahaya' },
  { id: 'warna',   label: 'Warna',   ikon: 'warna' },
  { id: 'hsl',     label: 'HSL',     ikon: 'hsl' },
  { id: 'kurva',   label: 'Kurva',   ikon: 'kurva' },
  { id: 'detail',  label: 'Detail',  ikon: 'detail' },
  { id: 'teks',    label: 'Teks',    ikon: 'teks' },
  { id: 'coret',   label: 'Coret',   ikon: 'coret' },
  { id: 'bingkai', label: 'Bingkai', ikon: 'bingkai' },
];

const PARAM_TAB = {
  cahaya: [
    { id: 'exposure',   label: 'Eksposur' },
    { id: 'brightness', label: 'Kecerahan' },
    { id: 'contrast',   label: 'Kontras' },
    { id: 'highlights', label: 'Sorotan' },
    { id: 'shadows',    label: 'Bayangan' },
    { id: 'whites',     label: 'Putih' },
    { id: 'blacks',     label: 'Hitam' },
  ],
  warna: [
    { id: 'temperature', label: 'Suhu',     kelas: 'ft-slider-suhu' },
    { id: 'tint',        label: 'Tint',     kelas: 'ft-slider-tint' },
    { id: 'vibrance',    label: 'Vibrance', kelas: 'ft-slider-sat' },
    { id: 'saturation',  label: 'Saturasi', kelas: 'ft-slider-sat' },
  ],
  detail: [
    { id: 'clarity',  label: 'Kejelasan' },
    { id: 'sharpen',  label: 'Tajamkan' },
    { id: 'vignette', label: 'Vignette' },
    { id: 'grain',    label: 'Grain' },
    { id: 'fade',     label: 'Fade' },
  ],
};

/* State sesi Studio Foto */
let sesi = null;
let tabAktif = 'cahaya';
let paramAktif = { cahaya: 'exposure', warna: 'temperature', detail: 'clarity', crop: 'lurus' };
let grupPresetAktif = 'semua';
let tampilHistogram = false;
let modeSplit = false;
let splitPosisi = 50;
let tahanAsli = false;
let menuAksiTerbuka = false;
let konfirmasiHapusId = '';
let zoom = 1;
let panX = 0;
let panY = 0;

/* State UI Fase 2 */
const uiPro = {
  hslMode: 'mixer',       /* 'mixer' | 'grading' */
  hslSaluran: 'merah',
  gradingZona: 'bayangan',
  kurvaSaluran: 'rgb',
  kurvaTitikIdx: -1,
  teksId: '',
  coretAlat: 'kuas',      /* 'kuas'|'panah'|'kotak'|'lingkaran'|'sensor-mosaic'|'sensor-blur' */
  sensorMode: 'kotak',    /* 'kotak' | 'kuas' */
  coretWarna: '#ef4444',
  coretTebal: 12,
  coretOpasitas: 100,
  sensorKuat: 60,
};

let cacheThumbPreset = new Map();
let rafRender = 0;
let rafThumb = 0;
let timerSimpan = null;
let terpasang = false;

/* Gestur pointer pada kanvas, crop, teks, coretan, & kurva */
const pointersAktif = new Map();
let gestur = null;
let ketukTerakhirMs = 0;
let timerTahanAsli = null;

function formatUkuran(bytes) {
  if (!bytes || bytes < 1024) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function akarEl() {
  return document.getElementById('ft-root');
}

function lepasSumberSesi() {
  clearTimeout(timerSimpan);
  cancelAnimationFrame(rafRender);
  cancelAnimationFrame(rafThumb);
  clearTimeout(timerTahanAsli);
  if (sesi?.url) {
    try { URL.revokeObjectURL(sesi.url); } catch {}
  }
  cacheThumbPreset.clear();
  sesi = null;
  zoom = 1; panX = 0; panY = 0;
  modeSplit = false; tahanAsli = false; menuAksiTerbuka = false;
  uiPro.teksId = '';
  uiPro.kurvaTitikIdx = -1;
}

function jadwalkanSimpanProyek() {
  if (!sesi || !sesi.proyekId || sesi.modeCatatan) return;
  clearTimeout(timerSimpan);
  const id = sesi.proyekId;
  timerSimpan = setTimeout(() => {
    if (!sesi || sesi.proyekId !== id) return;
    const thumb = buatThumbDataUrl(sesi.previewThumb, sesi.resep, 240, 0.72);
    P.perbaruiProyek(id, { resep: sesi.resep, thumb });
  }, 650);
  if (typeof timerSimpan.unref === 'function') timerSimpan.unref();
}

function terapkanTransformViewport() {
  const bingkai = document.getElementById('ft-bingkai');
  if (!bingkai) return;
  bingkai.style.transform = `translate3d(${Math.round(panX)}px, ${Math.round(panY)}px, 0) scale(${zoom.toFixed(3)})`;
  const lbl = document.querySelector('[data-ft-zoom-label]');
  if (lbl) lbl.textContent = zoom <= 1.01 ? tr('Pas') : `${Math.round(zoom * 100)}%`;
}

function resetZoomPan() {
  zoom = 1;
  panX = 0;
  panY = 0;
  terapkanTransformViewport();
}

function aturSnapGuides(snapX, snapY) {
  const gx = document.getElementById('ft-snap-x');
  const gy = document.getElementById('ft-snap-y');
  if (gx) { gx.hidden = !snapX; gx.style.display = snapX ? 'block' : 'none'; }
  if (gy) { gy.hidden = !snapY; gy.style.display = snapY ? 'block' : 'none'; }
}

function gambarHistogram(hist) {
  const c = document.getElementById('ft-hist');
  if (!c || !tampilHistogram || !hist) return;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const w = c.width;
  const h = c.height;
  ctx.clearRect(0, 0, w, h);

  const gambarKurva = (arr, warna) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i < arr.length; i++) {
      const x = (i / (arr.length - 1)) * w;
      const y = h - arr[i] * (h - 4);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = warna;
    ctx.fill();
  };

  ctx.globalCompositeOperation = 'screen';
  gambarKurva(hist.r, 'rgba(239, 68, 68, 0.55)');
  gambarKurva(hist.g, 'rgba(34, 197, 94, 0.55)');
  gambarKurva(hist.b, 'rgba(59, 130, 246, 0.55)');
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  for (let i = 0; i < hist.luma.length; i++) {
    const x = (i / (hist.luma.length - 1)) * w;
    const y = h - hist.luma[i] * (h - 4);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1.25;
  ctx.stroke();
}

/* Sinkronkan overlay Split Compare & tombol Before/After — jaminan ganda (hidden + display)
   agar #ft-kanvas-asli tidak pernah menutupi #ft-kanvas pada WebView Android. */
function segarkanSplitUI() {
  const asliCanvas = document.getElementById('ft-kanvas-asli');
  const garis = document.getElementById('ft-split-garis');
  const badge = document.getElementById('ft-badge-asli');
  if (!asliCanvas) return;

  if (tahanAsli) {
    asliCanvas.hidden = false;
    asliCanvas.style.display = 'block';
    asliCanvas.style.clipPath = 'inset(0 0 0 0)';
    if (garis) { garis.hidden = true; garis.style.display = 'none'; }
    if (badge) { badge.hidden = false; badge.style.display = 'inline-block'; }
  } else if (modeSplit && tabAktif !== 'crop') {
    asliCanvas.hidden = false;
    asliCanvas.style.display = 'block';
    const kanan = Math.max(0, Math.min(100, 100 - splitPosisi));
    asliCanvas.style.clipPath = `inset(0 ${kanan.toFixed(2)}% 0 0)`;
    if (garis) {
      garis.hidden = false;
      garis.style.display = 'block';
      garis.style.left = `${splitPosisi.toFixed(2)}%`;
    }
    if (badge) { badge.hidden = true; badge.style.display = 'none'; }
  } else {
    asliCanvas.hidden = true;
    asliCanvas.style.display = 'none';
    if (garis) { garis.hidden = true; garis.style.display = 'none'; }
    if (badge) { badge.hidden = true; badge.style.display = 'none'; }
  }
}

function segarkanKotakCrop() {
  const kotak = document.getElementById('ft-crop-kotak');
  if (!kotak || !sesi) return;
  const c = sesi.resep.crop;
  kotak.style.left = `${(c.x * 100).toFixed(3)}%`;
  kotak.style.top = `${(c.y * 100).toFixed(3)}%`;
  kotak.style.width = `${(c.w * 100).toFixed(3)}%`;
  kotak.style.height = `${(c.h * 100).toFixed(3)}%`;
}

export function jadwalkanRenderKanvas() {
  if (!sesi) return;
  cancelAnimationFrame(rafRender);
  rafRender = requestAnimationFrame(() => {
    rafRender = 0;
    renderKanvasSekarang();
  });
}

function renderKanvasSekarang() {
  if (!sesi) return;
  const kanvas = document.getElementById('ft-kanvas');
  const asliCanvas = document.getElementById('ft-kanvas-asli');
  if (!kanvas) return;

  const sedangCrop = tabAktif === 'crop';
  const presetList = semuaPreset();
  renderKeKanvas(sesi.preview, sesi.resep, kanvas, {
    abaikanCrop: sedangCrop,
    daftarPreset: presetList,
  });

  if (asliCanvas && (modeSplit || tahanAsli)) {
    renderKeKanvas(sesi.preview, sesi.resep, asliCanvas, {
      abaikanCrop: sedangCrop,
      tanpaWarna: true,
    });
  }

  segarkanSplitUI();
  if (sedangCrop) segarkanKotakCrop();
  if (tampilHistogram) {
    gambarHistogram(ambilHistogramDariKanvas(kanvas, 64));
  }
}

function isiThumbPresetBertahap() {
  if (!sesi || tabAktif !== 'preset') return;
  cancelAnimationFrame(rafThumb);
  const kartu = [...document.querySelectorAll('[data-ft-preset-thumb]')];
  const antre = kartu.filter(img => {
    const id = img.dataset.ftPresetThumb;
    if (cacheThumbPreset.has(id)) {
      if (img.src !== cacheThumbPreset.get(id)) img.src = cacheThumbPreset.get(id);
      return false;
    }
    return true;
  });
  if (!antre.length) return;

  let idx = 0;
  const langkah = () => {
    if (!sesi || tabAktif !== 'preset' || idx >= antre.length) return;
    const batas = Math.min(antre.length, idx + 3);
    for (; idx < batas; idx++) {
      const img = antre[idx];
      const id = img.dataset.ftPresetThumb;
      const rThumb = normalisasiResep({ presetId: id, presetIntensitas: 100 });
      const url = buatThumbDataUrl(sesi.previewThumb, rThumb, 112, 0.72);
      if (url) {
        cacheThumbPreset.set(id, url);
        img.src = url;
      }
    }
    if (idx < antre.length) rafThumb = requestAnimationFrame(langkah);
  };
  rafThumb = requestAnimationFrame(langkah);
}

function komitResep() {
  if (!sesi) return;
  sesi.resep = normalisasiResep(sesi.resep);
  sesi.riwayat.dorong(sesi.resep);
  perbaruiTombolRiwayat();
  jadwalkanSimpanProyek();
}

function perbaruiTombolRiwayat() {
  if (!sesi) return;
  const u = document.querySelector('[data-ft-aksi="undo"]');
  const r = document.querySelector('[data-ft-aksi="redo"]');
  if (u) u.disabled = !sesi.riwayat.bisaUndo();
  if (r) r.disabled = !sesi.riwayat.bisaRedo();
}

/* Segarkan hanya kurva SVG secara mulus selama pengguna menyeret titik */
function segarkanSvgKurvaSaja() {
  if (!sesi) return;
  const svg = document.getElementById('ft-kurva-svg');
  if (!svg) return;
  const ch = uiPro.kurvaSaluran || 'rgb';
  const titik = sesi.resep.kurva[ch] || [[0, 0], [1, 1]];
  const W = 220, H = 112;
  const pathEl = svg.querySelector('path');
  if (pathEl) pathEl.setAttribute('d', bangunPathKurvaSvg(titik, W, H));
  const circles = svg.querySelectorAll('circle[data-ft-kurva-pt]');
  if (circles.length === titik.length) {
    titik.forEach((p, i) => {
      circles[i].setAttribute('cx', (p[0] * W).toFixed(1));
      circles[i].setAttribute('cy', ((1 - p[1]) * H).toFixed(1));
      circles[i].classList.toggle('on', i === uiPro.kurvaTitikIdx);
    });
  } else {
    gambarUlangPanelSaja();
  }
}

/* ── HTML Builders ── */

function renderBerandaHtml() {
  const proyek = P.daftarProyek();
  return `<section class="ft-beranda" data-ft-drop>
    <div class="ft-hero">
      <div class="ft-hero-lencana">${ikon('filter')} ${tr('Studio Foto')}</div>
      <h2>${tr('Edit foto cepat, presisi, dan 100% offline')}</h2>
      <p>${tr('Cahaya, warna, HSL 8 saluran, kurva nada, tipografi, sensor privasi, bingkai estetik, dan kolase multi-foto tanpa meninggalkan perangkat.')}</p>
      <div class="ft-hero-aksi">
        <button type="button" class="ft-btn-utama ft-btn-besar" data-ft-aksi="pilih-file">
          ${ikon('buka')} ${tr('Buka Foto')}
        </button>
        <button type="button" class="ft-btn-sekunder ft-btn-besar" data-ft-aksi="kolase">
          ${ikon('kolase')} ${tr('Buat Kolase')}
        </button>
      </div>
      <span class="ft-hero-tip">${tr('Atau seret foto ke sini / tekan Ctrl+V untuk menempel gambar.')}</span>
    </div>

    <div class="ft-proyek-bagian">
      <div class="ft-bagian-kepala">
        <h3>${tr('Proyek terakhir')}</h3>
        <span class="ft-hitung">${proyek.length}</span>
      </div>
      ${proyek.length ? `<div class="ft-proyek-grid">
        ${proyek.map(p => {
          const konf = konfirmasiHapusId === p.id;
          return `<article class="ft-proyek-kartu" data-ft-proyek="${esc(p.id)}">
            <button type="button" class="ft-proyek-buka" data-ft-buka-proyek="${esc(p.id)}">
              <span class="ft-proyek-thumb">
                ${p.thumb ? `<img src="${p.thumb}" alt="" loading="lazy">` : ikon('buka')}
              </span>
              <span class="ft-proyek-info">
                <b>${esc(p.nama)}</b>
                <small>${p.lebar}×${p.tinggi}${p.ukuran ? ' · ' + formatUkuran(p.ukuran) : ''}</small>
              </span>
            </button>
            <button type="button" class="ft-proyek-hapus${konf ? ' konf' : ''}" data-ft-hapus-proyek="${esc(p.id)}"
              aria-label="${esc(konf ? tr('Konfirmasi hapus proyek') : tr('Hapus proyek'))}"
              title="${esc(konf ? tr('Ketuk lagi untuk menghapus') : tr('Hapus proyek'))}">
              ${konf ? tr('Hapus?') : ikon('hapus')}
            </button>
          </article>`;
        }).join('')}
      </div>` : `<div class="ft-kosong">
        ${ikon('proyek')}
        <p>${tr('Belum ada proyek tersimpan. Buka foto pertama untuk mulai mengedit.')}</p>
      </div>`}
    </div>
  </section>`;
}

function renderPanelPotong() {
  const r = sesi.resep;
  const sub = paramAktif.crop || 'lurus';
  const subDef = {
    lurus:       { label: tr('Luruskan'),     min: -45, max: 45, step: 0.5, val: r.lurus,       unit: '°' },
    perspektifH: { label: tr('Perspektif H'), min: -30, max: 30, step: 1,   val: r.perspektifH, unit: '' },
    perspektifV: { label: tr('Perspektif V'), min: -30, max: 30, step: 1,   val: r.perspektifV, unit: '' },
  }[sub];

  return `<div class="ft-panel-isi">
    <div class="ft-baris-cepat">
      <button type="button" class="ft-tombol-mini" data-ft-crop-aksi="rot-kiri" aria-label="${tr('Putar kiri 90°')}">${ikon('rotKiri')}<span>-90°</span></button>
      <button type="button" class="ft-tombol-mini" data-ft-crop-aksi="rot-kanan" aria-label="${tr('Putar kanan 90°')}">${ikon('rotKanan')}<span>+90°</span></button>
      <button type="button" class="ft-tombol-mini${r.balikH ? ' on' : ''}" data-ft-crop-aksi="balik-h" aria-pressed="${r.balikH}">${ikon('balikH')}<span>${tr('Balik H')}</span></button>
      <button type="button" class="ft-tombol-mini${r.balikV ? ' on' : ''}" data-ft-crop-aksi="balik-v" aria-pressed="${r.balikV}">${ikon('balikV')}<span>${tr('Balik V')}</span></button>
      <button type="button" class="ft-tombol-mini" data-ft-crop-aksi="reset-crop">${ikon('reset')}<span>${tr('Reset')}</span></button>
    </div>

    <div class="ft-strip-chip" role="group" aria-label="${tr('Rasio potong')}">
      ${RASIO_CROP.map(x => `<button type="button" class="ft-chip${r.crop.rasio === x.id ? ' on' : ''}" data-ft-rasio="${x.id}">${tr(x.label)}</button>`).join('')}
    </div>

    <div class="ft-slider-grup">
      <div class="ft-param-strip">
        ${[
          { id: 'lurus', label: 'Luruskan', aktif: r.lurus !== 0 },
          { id: 'perspektifH', label: 'Perspektif H', aktif: r.perspektifH !== 0 },
          { id: 'perspektifV', label: 'Perspektif V', aktif: r.perspektifV !== 0 },
        ].map(p => `<button type="button" class="ft-pill${sub === p.id ? ' on' : ''}${p.aktif ? ' berubah' : ''}" data-ft-crop-sub="${p.id}">${tr(p.label)}</button>`).join('')}
        <button type="button" class="ft-nilai-reset" data-ft-reset-param="${sub}" title="${tr('Ketuk untuk reset ke 0')}">
          <span data-ft-slider-val>${subDef.val > 0 ? '+' : ''}${subDef.val}${subDef.unit}</span>
        </button>
      </div>
      <input class="ft-slider" type="range" data-ft-slider="${sub}"
        min="${subDef.min}" max="${subDef.max}" step="${subDef.step}" value="${subDef.val}"
        aria-label="${esc(subDef.label)}">
    </div>
  </div>`;
}

function renderPanelPreset() {
  const r = sesi.resep;
  const semua = semuaPreset();
  const saring = grupPresetAktif === 'semua'
    ? semua
    : (grupPresetAktif === 'kustom'
      ? semua.filter(p => p.kustom)
      : [semua[0], ...semua.filter(p => p.grup === grupPresetAktif)]);
  const pakaiPreset = r.presetId && r.presetId !== 'asli';

  return `<div class="ft-panel-isi">
    <div class="ft-strip-chip ft-preset-grup-bar">
      ${GRUP_PRESET.map(g => `<button type="button" class="ft-chip${grupPresetAktif === g.id ? ' on' : ''}" data-ft-preset-grup="${g.id}">${tr(g.label)}</button>`).join('')}
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-aksi="simpan-preset">${ikon('tambah')} ${tr('Simpan')}</button>
    </div>

    ${pakaiPreset ? `<div class="ft-intensitas-bar">
      <span>${tr('Intensitas')}</span>
      <input class="ft-slider" type="range" data-ft-slider="presetIntensitas" min="0" max="100" step="1" value="${r.presetIntensitas}" aria-label="${tr('Intensitas filter')}">
      <strong data-ft-slider-val>${r.presetIntensitas}%</strong>
    </div>` : ''}

    <div class="ft-preset-strip">
      ${saring.length ? saring.map(p => {
        const aktif = r.presetId === p.id;
        const cached = cacheThumbPreset.get(p.id) || '';
        return `<div class="ft-preset-item${aktif ? ' on' : ''}">
          <button type="button" class="ft-preset-btn" data-ft-preset="${esc(p.id)}" aria-pressed="${aktif}">
            <span class="ft-preset-img-wrap">
              <img class="ft-preset-img" data-ft-preset-thumb="${esc(p.id)}"${cached ? ` src="${cached}"` : ''} alt="">
            </span>
            <span class="ft-preset-nama">${esc(p.kustom ? p.nama : tr(p.nama))}</span>
          </button>
          ${p.kustom ? `<button type="button" class="ft-preset-x" data-ft-hapus-preset="${esc(p.id)}" aria-label="${tr('Hapus preset')}">${ikon('tutup')}</button>` : ''}
        </div>`;
      }).join('') : `<p class="ft-kosong-mini">${tr('Belum ada preset kustom. Atur cahaya/warna lalu ketuk Simpan.')}</p>`}
    </div>
  </div>`;
}

function renderPanelSliderTab(namaTab) {
  const daftar = PARAM_TAB[namaTab] || [];
  const aktifId = paramAktif[namaTab] || daftar[0]?.id;
  const def = daftar.find(x => x.id === aktifId) || daftar[0];
  const [min, max] = BATAS_ATUR[def.id] || [-100, 100];
  const val = sesi.resep[def.id] ?? 0;

  return `<div class="ft-panel-isi">
    <div class="ft-param-strip">
      ${namaTab === 'cahaya' ? `<button type="button" class="ft-pill ft-pill-auto" data-ft-aksi="auto-cahaya">${ikon('auto')} ${tr('Auto')}</button>` : ''}
      ${daftar.map(p => {
        const v = sesi.resep[p.id] ?? 0;
        return `<button type="button" class="ft-pill${p.id === def.id ? ' on' : ''}${v !== 0 ? ' berubah' : ''}" data-ft-param="${p.id}" aria-pressed="${p.id === def.id}">${tr(p.label)}</button>`;
      }).join('')}
    </div>
    <div class="ft-slider-grup">
      <div class="ft-slider-kepala">
        <span class="ft-slider-nama">${tr(def.label)}</span>
        <button type="button" class="ft-nilai-reset" data-ft-reset-param="${def.id}" title="${tr('Ketuk untuk reset ke 0')}">
          <span data-ft-slider-val>${val > 0 ? '+' : ''}${val}</span>
        </button>
      </div>
      <input class="ft-slider${def.kelas ? ' ' + def.kelas : ''}" type="range" data-ft-slider="${def.id}"
        min="${min}" max="${max}" step="1" value="${val}"
        aria-label="${esc(tr(def.label))}">
    </div>
  </div>`;
}

function renderPanelAktif() {
  if (tabAktif === 'crop') return renderPanelPotong();
  if (tabAktif === 'preset') return renderPanelPreset();
  if (tabAktif === 'hsl') return renderPanelHsl(sesi.resep, uiPro);
  if (tabAktif === 'kurva') return renderPanelKurva(sesi.resep, uiPro);
  if (tabAktif === 'teks') return renderPanelTeks(sesi.resep, uiPro);
  if (tabAktif === 'coret') return renderPanelCoret(sesi.resep, uiPro);
  if (tabAktif === 'bingkai') return renderPanelBingkai(sesi.resep);
  return renderPanelSliderTab(tabAktif);
}

function renderEditorHtml() {
  const sedangCrop = tabAktif === 'crop';
  const sedangGambar = tabAktif === 'coret';
  const sedangTeks = tabAktif === 'teks';
  const adaEdit = adaPerubahanResep(sesi.resep);

  return `<section class="ft-studio" data-ft-drop>
    <header class="ft-topbar">
      <div class="ft-topbar-kiri">
        <button type="button" class="ft-btn-ikon" data-ft-aksi="proyek" title="${tr('Proyek & Buka foto lain')}" aria-label="${tr('Proyek & Buka foto lain')}">${ikon('proyek')}</button>
        <button type="button" class="ft-btn-ikon" data-ft-aksi="undo" ${sesi.riwayat.bisaUndo() ? '' : 'disabled'} title="${tr('Urungkan (Ctrl+Z)')}" aria-label="${tr('Urungkan')}">${ikon('undo')}</button>
        <button type="button" class="ft-btn-ikon" data-ft-aksi="redo" ${sesi.riwayat.bisaRedo() ? '' : 'disabled'} title="${tr('Ulangi (Ctrl+Shift+Z)')}" aria-label="${tr('Ulangi')}">${ikon('redo')}</button>
      </div>
      <div class="ft-topbar-kanan">
        <button type="button" class="ft-btn-ikon${modeSplit ? ' on' : ''}" data-ft-aksi="split" ${sedangCrop ? 'disabled' : ''} title="${tr('Bandingkan Sebelum/Sesudah')}" aria-label="${tr('Bandingkan Sebelum/Sesudah')}" aria-pressed="${modeSplit}">${ikon('banding')}</button>
        <button type="button" class="ft-btn-ikon${tampilHistogram ? ' on' : ''}" data-ft-aksi="histogram" title="${tr('Histogram RGB')}" aria-label="${tr('Histogram RGB')}" aria-pressed="${tampilHistogram}">${ikon('hist')}</button>
        <div class="ft-menu-wrap">
          <button type="button" class="ft-btn-ikon${menuAksiTerbuka ? ' on' : ''}" data-ft-aksi="menu" title="${tr('Opsi lainnya')}" aria-label="${tr('Opsi lainnya')}" aria-expanded="${menuAksiTerbuka}">${ikon('lebih')}</button>
          ${menuAksiTerbuka ? `<div class="ft-menu-pop" role="menu">
            <button type="button" role="menuitem" data-ft-aksi="salin-resep">${ikon('salin')} ${tr('Salin setelan edit')}</button>
            <button type="button" role="menuitem" data-ft-aksi="tempel-resep" ${adaResepTersalin() ? '' : 'disabled'}>${ikon('tempel')} ${tr('Tempel setelan edit')}</button>
            <button type="button" role="menuitem" data-ft-aksi="kolase">${ikon('kolase')} ${tr('Buat Kolase')}</button>
            <button type="button" role="menuitem" data-ft-aksi="pilih-file">${ikon('buka')} ${tr('Ganti foto')}</button>
            <button type="button" role="menuitem" class="bahaya" data-ft-aksi="reset-semua" ${adaEdit ? '' : 'disabled'}>${ikon('reset')} ${tr('Reset semua editan')}</button>
          </div>` : ''}
        </div>
        <button type="button" class="ft-btn-utama ft-btn-simpan" data-ft-aksi="ekspor">
          ${ikon(sesi.modeCatatan ? 'centang' : 'ekspor')}
          <span>${tr(sesi.modeCatatan ? 'Simpan' : 'Ekspor')}</span>
        </button>
      </div>
    </header>

    <div class="ft-kanvas-area${sedangGambar ? ' mode-coret' : ''}${sedangTeks ? ' mode-teks' : ''}" id="ft-viewport">
      ${tampilHistogram ? `<canvas id="ft-hist" class="ft-hist" width="160" height="68" aria-label="${tr('Histogram RGB')}"></canvas>` : ''}
      <span id="ft-badge-asli" class="ft-badge-asli" hidden>${tr('ASLI')}</span>

      <div class="ft-kanvas-bingkai" id="ft-bingkai">
        <canvas id="ft-kanvas" class="ft-kanvas"></canvas>
        <canvas id="ft-kanvas-asli" class="ft-kanvas ft-kanvas-asli" hidden style="display:none"></canvas>

        <span id="ft-snap-x" class="ft-snap-garis x" hidden></span>
        <span id="ft-snap-y" class="ft-snap-garis y" hidden></span>

        <div id="ft-split-garis" class="ft-split-garis" hidden style="display:none">
          <span class="ft-split-label kiri">${tr('Sebelum')}</span>
          <span class="ft-split-label kanan">${tr('Sesudah')}</span>
          <span class="ft-split-pegangan" data-ft-split-drag aria-label="${tr('Geser perbandingan')}">↔</span>
        </div>

        ${sedangCrop ? `<div class="ft-crop-lapis" id="ft-crop-lapis">
          <div class="ft-crop-kotak" id="ft-crop-kotak" data-ft-crop-peg="move">
            <span class="ft-grid-v g1"></span><span class="ft-grid-v g2"></span>
            <span class="ft-grid-h g1"></span><span class="ft-grid-h g2"></span>
            <span class="ft-peg nw" data-ft-crop-peg="nw"></span>
            <span class="ft-peg ne" data-ft-crop-peg="ne"></span>
            <span class="ft-peg sw" data-ft-crop-peg="sw"></span>
            <span class="ft-peg se" data-ft-crop-peg="se"></span>
            <span class="ft-peg n" data-ft-crop-peg="n"></span>
            <span class="ft-peg s" data-ft-crop-peg="s"></span>
            <span class="ft-peg w" data-ft-crop-peg="w"></span>
            <span class="ft-peg e" data-ft-crop-peg="e"></span>
          </div>
        </div>` : ''}
      </div>

      <div class="ft-zoom-bar">
        <button type="button" data-ft-aksi="zoom-out" aria-label="${tr('Perkecil')}">${ikon('zoomOut')}</button>
        <button type="button" data-ft-aksi="zoom-fit" data-ft-zoom-label>${zoom <= 1.01 ? tr('Pas') : Math.round(zoom * 100) + '%'}</button>
        <button type="button" data-ft-aksi="zoom-in" aria-label="${tr('Perbesar')}">${ikon('zoomIn')}</button>
      </div>
    </div>

    <footer class="ft-dok">
      <div class="ft-panel" id="ft-panel">${renderPanelAktif()}</div>
      <nav class="ft-tabs" role="tablist" aria-label="${tr('Kategori alat edit')}">
        ${TAB_ALAT.map(t => `<button type="button" class="ft-tab${tabAktif === t.id ? ' on' : ''}" role="tab"
          aria-selected="${tabAktif === t.id}" data-ft-tab="${t.id}">
          ${ikon(t.ikon)}<span>${tr(t.label)}</span>
        </button>`).join('')}
      </nav>
    </footer>
  </section>`;
}

export function fotoView() {
  return `<div class="ft-root" id="ft-root">
    <input type="file" id="ft-file-input" accept="image/*" hidden>
    ${sesi ? renderEditorHtml() : renderBerandaHtml()}
  </div>`;
}

function gambarUlangLayar() {
  const root = akarEl();
  if (!root) return;
  const inputHtml = '<input type="file" id="ft-file-input" accept="image/*" hidden>';
  root.innerHTML = inputHtml + (sesi ? renderEditorHtml() : renderBerandaHtml());
  if (sesi) {
    terapkanTransformViewport();
    renderKanvasSekarang();
    if (tabAktif === 'preset') isiThumbPresetBertahap();
    /* Pastikan tab aktif tetap terlihat saat layar HP sempit */
    const tabEl = root.querySelector(`.ft-tab[data-ft-tab="${tabAktif}"]`);
    tabEl?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }
}

function gambarUlangPanelSaja() {
  const panel = document.getElementById('ft-panel');
  if (!panel || !sesi) return;
  panel.innerHTML = renderPanelAktif();
  if (tabAktif === 'preset') isiThumbPresetBertahap();
}

export function segarkanSesudahRender() {
  if (sesi) {
    terapkanTransformViewport();
    renderKanvasSekarang();
    if (tabAktif === 'preset') isiThumbPresetBertahap();
  }
}

export function saatMeninggalkanFoto() {
  tutupDialogFoto();
  menuAksiTerbuka = false;
  clearTimeout(timerTahanAsli);
  if (sesi && sesi.proyekId && !sesi.modeCatatan) {
    clearTimeout(timerSimpan);
    const thumb = buatThumbDataUrl(sesi.previewThumb, sesi.resep, 240, 0.72);
    P.perbaruiProyek(sesi.proyekId, { resep: sesi.resep, thumb });
  }
}

/* ── Membuka Foto / Proyek ── */

export async function bukaBlobKeStudio(blob, opsi = {}) {
  if (!blob) return false;
  try {
    const hasil = await muatGambarDariBlob(blob);
    lepasSumberSesi();
    const previewThumb = buatSumberPreview(hasil.preview, 220);
    const resepMulai = normalisasiResep(opsi.resep || resepAwal());
    let proyekId = opsi.proyekId || null;

    if (!proyekId && !opsi.modeCatatan) {
      const thumb = buatThumbDataUrl(previewThumb, resepMulai, 240, 0.72);
      const entri = await P.buatProyek({
        nama: opsi.nama || blob.name || tr('Foto baru'),
        blob,
        lebar: hasil.lebar,
        tinggi: hasil.tinggi,
        resep: resepMulai,
        thumb,
      });
      proyekId = entri.id;
    }

    sesi = {
      proyekId,
      nama: opsi.nama || blob.name || 'foto.jpg',
      asli: hasil.asli,
      preview: hasil.preview,
      previewThumb,
      lebar: hasil.lebar,
      tinggi: hasil.tinggi,
      url: hasil.url,
      resep: resepMulai,
      riwayat: buatRiwayat(resepMulai, 60),
      modeCatatan: !!opsi.modeCatatan,
      onTerapkanCatatan: opsi.onTerapkanCatatan || null,
    };
    tabAktif = 'cahaya';
    konfirmasiHapusId = '';
    if (resepMulai.teks?.length) uiPro.teksId = resepMulai.teks[0].id;
    gambarUlangLayar();
    /* Jadwalkan satu frame tambahan setelah WebView layout settle agar ukuran kanvas pasti pas */
    requestAnimationFrame(() => { if (sesi) renderKanvasSekarang(); });
    return true;
  } catch {
    toast(tr('Gagal membuka berkas gambar'));
    return false;
  }
}

export async function bukaProyekFoto(id) {
  const meta = P.ambilProyek(id);
  if (!meta) { toast(tr('Proyek tidak ditemukan')); return false; }
  const blob = await P.ambilBlobFoto(id);
  if (!blob) {
    toast(tr('Berkas gambar proyek tidak tersedia'));
    return false;
  }
  return bukaBlobKeStudio(blob, { proyekId: meta.id, nama: meta.nama, resep: meta.resep });
}

async function simpanKeCatatanBaru(blob, namaFile) {
  try {
    const idBlob = 'ftimg_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    await simpanBlob(idBlob, blob);
    const { newNote, openNote } = await import('../notes/model.js?v=20261212033629');
    const { state } = await import('../core/store.js?v=20261212033629');
    const { save } = await import('../core/autosave.js?v=20261212033629');
    const { makeBlock } = await import('../notes/note-model.js?v=20261212033629');
    const note = newNote();
    const n = state.notes.find(x => x.id === (note?.id || state.openId));
    if (n) {
      n.title = namaFile.replace(/\.[^.]+$/, '');
      n.blocks = [
        makeBlock('image', '', { blob: idBlob, alt: n.title }),
        makeBlock('p', ''),
      ];
      n.updated = Date.now();
      save();
      openNote(n.id);
      toast(tr('Foto dimasukkan ke catatan baru'));
    }
  } catch {
    toast(tr('Gagal memasukkan foto ke catatan'));
  }
}

/* ── Logika Interaksi Crop Pointer ── */
function terapkanSeretCrop(awal, peg, dxNorm, dyNorm) {
  const { w: imgW, h: imgH } = dimensiSetelahRotasi(sesi.lebar, sesi.tinggi, sesi.resep.rotasi);
  const rasioGambar = imgW / imgH;
  const def = RASIO_CROP.find(x => x.id === awal.rasio);
  const kunciRasio = def && def.nilai !== null ? (def.nilai === 0 ? rasioGambar : def.nilai) : null;

  let { x, y, w, h } = awal;
  const MIN = 0.08;

  if (peg === 'move') {
    x = jepit(awal.x + dxNorm, 0, 1 - awal.w);
    y = jepit(awal.y + dyNorm, 0, 1 - awal.h);
    return jepitCrop({ x, y, w, h, rasio: awal.rasio });
  }

  let kiri = awal.x;
  let atas = awal.y;
  let kanan = awal.x + awal.w;
  let bawah = awal.y + awal.h;

  if (peg.includes('w')) kiri = jepit(awal.x + dxNorm, 0, kanan - MIN);
  if (peg.includes('e')) kanan = jepit(awal.x + awal.w + dxNorm, kiri + MIN, 1);
  if (peg.includes('n')) atas = jepit(awal.y + dyNorm, 0, bawah - MIN);
  if (peg.includes('s')) bawah = jepit(awal.y + awal.h + dyNorm, atas + MIN, 1);

  w = kanan - kiri;
  h = bawah - atas;

  if (kunciRasio) {
    const faktor = kunciRasio / rasioGambar;
    if (peg === 'n' || peg === 's') {
      const targetW = h * faktor;
      const cx = (kiri + kanan) / 2;
      w = Math.min(1, Math.max(MIN, targetW));
      h = w / faktor;
      kiri = jepit(cx - w / 2, 0, 1 - w);
      if (peg === 'n') atas = bawah - h;
    } else {
      let targetH = w / faktor;
      if (peg.includes('n')) {
        if (bawah - targetH < 0) { targetH = bawah; w = targetH * faktor; }
        atas = bawah - targetH;
      } else {
        if (atas + targetH > 1) { targetH = 1 - atas; w = targetH * faktor; }
      }
      if (peg.includes('w')) kiri = kanan - w;
      h = targetH;
    }
  }

  return jepitCrop({ x: kiri, y: atas, w, h, rasio: awal.rasio });
}

/* Helper teks aktif */
function ambilTeksAktif() {
  if (!sesi || !sesi.resep.teks?.length) return null;
  let t = sesi.resep.teks.find(x => x.id === uiPro.teksId);
  if (!t) {
    t = sesi.resep.teks[sesi.resep.teks.length - 1];
    uiPro.teksId = t.id;
  }
  return t;
}

/* Koordinat pointer ternormalisasi 0..1 terhadap kanvas aktif */
function koordinatKanvasNorm(e) {
  const c = document.getElementById('ft-kanvas');
  if (!c) return null;
  const r = c.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  return {
    x: jepit((e.clientX - r.left) / r.width, 0, 1),
    y: jepit((e.clientY - r.top) / r.height, 0, 1),
    rect: r,
  };
}

/* ── Event Handler Global Modul Studio Foto ── */

function onClick(e) {
  if (cur !== 'foto') return;
  const root = akarEl();
  if (!root || !root.contains(e.target)) return;

  if (menuAksiTerbuka && !e.target.closest('.ft-menu-wrap')) {
    menuAksiTerbuka = false;
    gambarUlangLayar();
    return;
  }

  const bukaP = e.target.closest('[data-ft-buka-proyek]');
  if (bukaP) { bukaProyekFoto(bukaP.dataset.ftBukaProyek); return; }

  const hapusP = e.target.closest('[data-ft-hapus-proyek]');
  if (hapusP) {
    const id = hapusP.dataset.ftHapusProyek;
    if (konfirmasiHapusId === id) {
      konfirmasiHapusId = '';
      P.hapusProyek(id).then(() => { toast(tr('Proyek dihapus')); gambarUlangLayar(); });
    } else {
      konfirmasiHapusId = id;
      gambarUlangLayar();
    }
    return;
  }

  const tabBtn = e.target.closest('[data-ft-tab]');
  if (tabBtn && sesi) {
    const baru = tabBtn.dataset.ftTab;
    if (baru !== tabAktif) {
      tabAktif = baru;
      menuAksiTerbuka = false;
      if (tabAktif === 'crop') { modeSplit = false; resetZoomPan(); }
      gambarUlangLayar();
    }
    return;
  }

  /* ── Handler Fase 2: HSL & Color Grading ── */
  const hslMode = e.target.closest('[data-ft-hsl-mode]');
  if (hslMode && sesi) {
    uiPro.hslMode = hslMode.dataset.ftHslMode;
    gambarUlangPanelSaja();
    return;
  }
  const hslSal = e.target.closest('[data-ft-hsl-sal]');
  if (hslSal && sesi) {
    uiPro.hslSaluran = hslSal.dataset.ftHslSal;
    gambarUlangPanelSaja();
    return;
  }
  const hslReset = e.target.closest('[data-ft-hsl-reset]');
  if (hslReset && sesi) {
    const id = hslReset.dataset.ftHslReset;
    if (sesi.resep.hsl[id]) {
      sesi.resep.hsl[id] = { h: 0, s: 0, l: 0 };
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }
  const gradZona = e.target.closest('[data-ft-grading-zona]');
  if (gradZona && sesi) {
    uiPro.gradingZona = gradZona.dataset.ftGradingZona;
    gambarUlangPanelSaja();
    return;
  }
  if (e.target.closest('[data-ft-grading-reset]') && sesi) {
    sesi.resep.grading = {
      bayangan: { h: 220, s: 0 },
      tengah:   { h: 40,  s: 0 },
      sorot:    { h: 40,  s: 0 },
      imbang: 0,
    };
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }

  /* ── Handler Fase 2: Tone Curve ── */
  const kurvaSal = e.target.closest('[data-ft-kurva-sal]');
  if (kurvaSal && sesi) {
    uiPro.kurvaSaluran = kurvaSal.dataset.ftKurvaSal;
    uiPro.kurvaTitikIdx = -1;
    gambarUlangPanelSaja();
    return;
  }
  const kurvaPr = e.target.closest('[data-ft-kurva-preset]');
  if (kurvaPr && sesi) {
    const pr = KURVA_PRESET.find(x => x.id === kurvaPr.dataset.ftKurvaPreset);
    if (pr) {
      sesi.resep.kurva[uiPro.kurvaSaluran] = normalisasiTitikKurva(pr.titik);
      uiPro.kurvaTitikIdx = -1;
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }
  if (e.target.closest('[data-ft-kurva-hapus-pt]') && sesi) {
    const ch = uiPro.kurvaSaluran;
    const pts = sesi.resep.kurva[ch];
    if (uiPro.kurvaTitikIdx > 0 && uiPro.kurvaTitikIdx < pts.length - 1) {
      pts.splice(uiPro.kurvaTitikIdx, 1);
      uiPro.kurvaTitikIdx = -1;
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }
  if (e.target.closest('[data-ft-kurva-reset]') && sesi) {
    sesi.resep.kurva[uiPro.kurvaSaluran] = [[0, 0], [1, 1]];
    uiPro.kurvaTitikIdx = -1;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }

  /* ── Handler Fase 2: Teks & Tipografi ── */
  const teksAksi = e.target.closest('[data-ft-teks-aksi]');
  if (teksAksi && sesi) {
    const a = teksAksi.dataset.ftTeksAksi;
    if (a === 'tambah') {
      if (sesi.resep.teks.length >= MAKS_TEKS) { toast(tr('Maksimal 20 lapisan teks')); return; }
      const baru = buatLapisanTeks({ isi: tr('Teks Baru') });
      sesi.resep.teks.push(baru);
      uiPro.teksId = baru.id;
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    } else if (a === 'duplikat') {
      const t = ambilTeksAktif();
      if (!t || sesi.resep.teks.length >= MAKS_TEKS) return;
      const salinan = buatLapisanTeks({ ...t, id: undefined, x: jepit(t.x + 0.05, 0.05, 0.95), y: jepit(t.y + 0.05, 0.05, 0.95) });
      sesi.resep.teks.push(salinan);
      uiPro.teksId = salinan.id;
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    } else if (a === 'hapus') {
      const t = ambilTeksAktif();
      if (!t) return;
      sesi.resep.teks = sesi.resep.teks.filter(x => x.id !== t.id);
      uiPro.teksId = sesi.resep.teks[sesi.resep.teks.length - 1]?.id || '';
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }
  const teksPilih = e.target.closest('[data-ft-teks-pilih]');
  if (teksPilih && sesi) {
    uiPro.teksId = teksPilih.dataset.ftTeksPilih;
    gambarUlangPanelSaja();
    return;
  }
  const teksToggle = e.target.closest('[data-ft-teks-toggle]');
  if (teksToggle && sesi) {
    const t = ambilTeksAktif();
    if (t) {
      const k = teksToggle.dataset.ftTeksToggle;
      t[k] = !t[k];
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }
  const teksFont = e.target.closest('[data-ft-teks-font]');
  if (teksFont && sesi) {
    const t = ambilTeksAktif();
    if (t) { t.font = teksFont.dataset.ftTeksFont; komitResep(); gambarUlangPanelSaja(); jadwalkanRenderKanvas(); }
    return;
  }
  const teksWarna = e.target.closest('[data-ft-teks-warna]');
  if (teksWarna && sesi) {
    const t = ambilTeksAktif();
    if (t) { t.warna = teksWarna.dataset.ftTeksWarna; komitResep(); gambarUlangPanelSaja(); jadwalkanRenderKanvas(); }
    return;
  }
  const teksLatar = e.target.closest('[data-ft-teks-latar]');
  if (teksLatar && sesi) {
    const t = ambilTeksAktif();
    if (t) { t.latar = teksLatar.dataset.ftTeksLatar; komitResep(); gambarUlangPanelSaja(); jadwalkanRenderKanvas(); }
    return;
  }

  /* ── Handler Fase 2: Coret & Sensor Privasi ── */
  const coretAlat = e.target.closest('[data-ft-coret-alat]');
  if (coretAlat && sesi) {
    uiPro.coretAlat = coretAlat.dataset.ftCoretAlat;
    gambarUlangPanelSaja();
    return;
  }
  const sensorMode = e.target.closest('[data-ft-sensor-mode]');
  if (sensorMode && sesi) {
    uiPro.sensorMode = sensorMode.dataset.ftSensorMode;
    gambarUlangPanelSaja();
    return;
  }
  const coretWarna = e.target.closest('[data-ft-coret-warna]');
  if (coretWarna && sesi) {
    uiPro.coretWarna = coretWarna.dataset.ftCoretWarna;
    gambarUlangPanelSaja();
    return;
  }
  const coretAksi = e.target.closest('[data-ft-coret-aksi]');
  if (coretAksi && sesi) {
    const a = coretAksi.dataset.ftCoretAksi;
    if (a === 'urungkan' && sesi.resep.goresan.length) {
      sesi.resep.goresan.pop();
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    } else if (a === 'bersihkan' && sesi.resep.goresan.length) {
      sesi.resep.goresan = [];
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }

  /* ── Handler Fase 2: Bingkai Estetik ── */
  const bingkaiJenis = e.target.closest('[data-ft-bingkai-jenis]');
  if (bingkaiJenis && sesi) {
    sesi.resep.bingkai.jenis = bingkaiJenis.dataset.ftBingkaiJenis;
    if (sesi.resep.bingkai.jenis === 'polaroid') {
      sesi.resep.bingkai.latarBuram = false;
      if (sesi.resep.bingkai.tebal < 15) sesi.resep.bingkai.tebal = 28;
    }
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const bingkaiWarna = e.target.closest('[data-ft-bingkai-warna]');
  if (bingkaiWarna && sesi) {
    sesi.resep.bingkai.warna = bingkaiWarna.dataset.ftBingkaiWarna;
    sesi.resep.bingkai.latarBuram = false;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  if (e.target.closest('[data-ft-bingkai-buram]') && sesi) {
    sesi.resep.bingkai.latarBuram = !sesi.resep.bingkai.latarBuram;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }

  /* ── Handler Fase 1 (Crop, Preset, Parameter, Aksi Umum) ── */
  const rasioBtn = e.target.closest('[data-ft-rasio]');
  if (rasioBtn && sesi) {
    const rId = rasioBtn.dataset.ftRasio;
    sesi.resep.crop = hitungKotakCropRasio(sesi.lebar, sesi.tinggi, rId, sesi.resep.rotasi);
    komitResep();
    gambarUlangPanelSaja();
    segarkanKotakCrop();
    return;
  }

  const cropSub = e.target.closest('[data-ft-crop-sub]');
  if (cropSub && sesi) {
    paramAktif.crop = cropSub.dataset.ftCropSub;
    gambarUlangPanelSaja();
    return;
  }

  const cropAksi = e.target.closest('[data-ft-crop-aksi]');
  if (cropAksi && sesi) {
    const a = cropAksi.dataset.ftCropAksi;
    if (a === 'rot-kiri') sesi.resep.rotasi = (sesi.resep.rotasi + 270) % 360;
    else if (a === 'rot-kanan') sesi.resep.rotasi = (sesi.resep.rotasi + 90) % 360;
    else if (a === 'balik-h') sesi.resep.balikH = !sesi.resep.balikH;
    else if (a === 'balik-v') sesi.resep.balikV = !sesi.resep.balikV;
    else if (a === 'reset-crop') {
      sesi.resep.rotasi = 0; sesi.resep.lurus = 0;
      sesi.resep.balikH = false; sesi.resep.balikV = false;
      sesi.resep.perspektifH = 0; sesi.resep.perspektifV = 0;
      sesi.resep.crop = { x: 0, y: 0, w: 1, h: 1, rasio: 'bebas' };
    }
    komitResep();
    gambarUlangPanelSaja();
    renderKanvasSekarang();
    return;
  }

  const pg = e.target.closest('[data-ft-preset-grup]');
  if (pg && sesi) {
    grupPresetAktif = pg.dataset.ftPresetGrup;
    gambarUlangPanelSaja();
    return;
  }

  const hapusPr = e.target.closest('[data-ft-hapus-preset]');
  if (hapusPr && sesi) {
    const id = hapusPr.dataset.ftHapusPreset;
    if (hapusPresetKustom(id)) {
      if (sesi.resep.presetId === id) sesi.resep.presetId = 'asli';
      cacheThumbPreset.delete(id);
      toast(tr('Preset dihapus'));
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }

  const prBtn = e.target.closest('[data-ft-preset]');
  if (prBtn && sesi) {
    const id = prBtn.dataset.ftPreset;
    sesi.resep.presetId = id;
    if (id !== 'asli' && sesi.resep.presetIntensitas === 0) sesi.resep.presetIntensitas = 100;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }

  const paramBtn = e.target.closest('[data-ft-param]');
  if (paramBtn && sesi) {
    paramAktif[tabAktif] = paramBtn.dataset.ftParam;
    gambarUlangPanelSaja();
    return;
  }

  const resetParam = e.target.closest('[data-ft-reset-param]');
  if (resetParam && sesi) {
    const k = resetParam.dataset.ftResetParam;
    if (k in sesi.resep && sesi.resep[k] !== 0) {
      sesi.resep[k] = 0;
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }

  const aksi = e.target.closest('[data-ft-aksi]');
  if (!aksi) return;
  const k = aksi.dataset.ftAksi;

  if (k === 'pilih-file') {
    menuAksiTerbuka = false;
    document.getElementById('ft-file-input')?.click();
    return;
  }
  if (k === 'kolase') {
    menuAksiTerbuka = false;
    bukaDialogKolase({
      onLanjutEdit: async (blob, nama) => {
        await bukaBlobKeStudio(blob, { nama });
      },
    });
    return;
  }
  if (!sesi) return;

  if (k === 'proyek') {
    saatMeninggalkanFoto();
    lepasSumberSesi();
    gambarUlangLayar();
  } else if (k === 'undo') {
    const prev = sesi.riwayat.undo();
    if (prev) { sesi.resep = prev; jadwalkanSimpanProyek(); gambarUlangLayar(); }
  } else if (k === 'redo') {
    const next = sesi.riwayat.redo();
    if (next) { sesi.resep = next; jadwalkanSimpanProyek(); gambarUlangLayar(); }
  } else if (k === 'split') {
    modeSplit = !modeSplit;
    gambarUlangLayar();
  } else if (k === 'histogram') {
    tampilHistogram = !tampilHistogram;
    gambarUlangLayar();
  } else if (k === 'menu') {
    menuAksiTerbuka = !menuAksiTerbuka;
    gambarUlangLayar();
  } else if (k === 'salin-resep') {
    salinResep(sesi.resep);
    menuAksiTerbuka = false;
    toast(tr('Setelan edit disalin'));
    gambarUlangLayar();
  } else if (k === 'tempel-resep') {
    const disalin = ambilResepTersalin();
    menuAksiTerbuka = false;
    if (disalin) {
      sesi.resep = normalisasiResep({ ...sesi.resep, ...disalin });
      komitResep();
      toast(tr('Setelan edit ditempel'));
      gambarUlangLayar();
    }
  } else if (k === 'reset-semua') {
    menuAksiTerbuka = false;
    sesi.resep = resepAwal();
    uiPro.teksId = '';
    komitResep();
    toast(tr('Semua editan direset'));
    gambarUlangLayar();
  } else if (k === 'auto-cahaya') {
    const tmp = document.createElement('canvas');
    renderKeKanvas(sesi.preview, sesi.resep, tmp, { tanpaWarna: true, maksSisi: 240 });
    const saran = hitungAutoCahaya(ambilHistogramDariKanvas(tmp, 64));
    Object.assign(sesi.resep, saran);
    komitResep();
    toast(tr('Auto cahaya diterapkan'));
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
  } else if (k === 'simpan-preset') {
    bukaDialogSimpanPreset(sesi.resep, presetBaru => {
      if (presetBaru) {
        grupPresetAktif = 'kustom';
        gambarUlangPanelSaja();
      }
    });
  } else if (k === 'zoom-in') {
    zoom = jepit(zoom * 1.35, 1, 5);
    terapkanTransformViewport();
  } else if (k === 'zoom-out') {
    zoom = jepit(zoom / 1.35, 1, 5);
    if (zoom <= 1.02) { zoom = 1; panX = 0; panY = 0; }
    terapkanTransformViewport();
  } else if (k === 'zoom-fit') {
    resetZoomPan();
  } else if (k === 'ekspor') {
    bukaDialogEkspor({
      sumberAsli: sesi.asli,
      lebarAsli: sesi.lebar,
      tinggiAsli: sesi.tinggi,
      nama: sesi.nama,
      resep: sesi.resep,
      modeCatatan: sesi.modeCatatan,
      onTerapkanCatatan: async (blob, info) => {
        if (typeof sesi.onTerapkanCatatan === 'function') {
          await sesi.onTerapkanCatatan(blob, info);
          kembali();
        }
      },
      onSimpanCatatanBaru: simpanKeCatatanBaru,
    });
  }
}

function onInput(e) {
  if (cur !== 'foto' || !sesi) return;
  const el = e.target;

  /* Slider Fase 1 */
  const sl = el?.closest?.('[data-ft-slider]');
  if (sl) {
    const k = sl.dataset.ftSlider;
    const v = Number(sl.value);
    if (!Number.isFinite(v)) return;
    sesi.resep[k] = v;
    const labelVal = sl.closest('.ft-slider-grup, .ft-intensitas-bar')?.querySelector('[data-ft-slider-val]');
    if (labelVal) {
      const unit = k === 'lurus' ? '°' : (k === 'presetIntensitas' ? '%' : '');
      const tanda = (v > 0 && k !== 'presetIntensitas') ? '+' : '';
      labelVal.textContent = `${tanda}${v}${unit}`;
    }
    const pill = document.querySelector(`[data-ft-param="${k}"], [data-ft-crop-sub="${k}"]`);
    if (pill) pill.classList.toggle('berubah', v !== 0);
    jadwalkanRenderKanvas();
    return;
  }

  /* Slider HSL 8-Saluran */
  const hslSl = el?.closest?.('[data-ft-hsl]');
  if (hslSl) {
    const k = hslSl.dataset.ftHsl;
    const v = Number(hslSl.value) || 0;
    const sal = sesi.resep.hsl[uiPro.hslSaluran];
    if (sal) {
      sal[k] = v;
      const b = document.querySelector(`[data-ft-val-hsl="${k}"]`);
      if (b) b.textContent = `${v > 0 ? '+' : ''}${v}`;
      const bola = document.querySelector(`[data-ft-hsl-sal="${uiPro.hslSaluran}"]`);
      if (bola) bola.classList.toggle('berubah', !!(sal.h || sal.s || sal.l));
      jadwalkanRenderKanvas();
    }
    return;
  }

  /* Slider Color Grading 3-zona */
  const gradSl = el?.closest?.('[data-ft-grading]');
  if (gradSl) {
    const k = gradSl.dataset.ftGrading;
    const v = Number(gradSl.value) || 0;
    if (k === 'imbang') {
      sesi.resep.grading.imbang = v;
      const b = document.querySelector('[data-ft-val-gi]');
      if (b) b.textContent = `${v > 0 ? '+' : ''}${v}`;
    } else {
      const z = sesi.resep.grading[uiPro.gradingZona];
      if (z) {
        z[k] = v;
        const b = document.querySelector(k === 'h' ? '[data-ft-val-gh]' : '[data-ft-val-gs]');
        if (b) b.textContent = k === 'h' ? `${v}°` : `${v}%`;
      }
    }
    jadwalkanRenderKanvas();
    return;
  }

  /* Input Teks */
  if (el?.matches?.('[data-ft-teks-isi]')) {
    const t = ambilTeksAktif();
    if (t) {
      t.isi = el.value.slice(0, 240);
      const pill = document.querySelector(`[data-ft-teks-pilih="${CSS.escape(t.id)}"]`);
      if (pill) pill.textContent = t.isi.slice(0, 12) || tr('Teks');
      jadwalkanRenderKanvas();
    }
    return;
  }
  if (el?.matches?.('[data-ft-teks-warna-pick]')) {
    const t = ambilTeksAktif();
    if (t) { t.warna = el.value; jadwalkanRenderKanvas(); }
    return;
  }
  const teksSl = el?.closest?.('[data-ft-teks-sl]');
  if (teksSl) {
    const t = ambilTeksAktif();
    if (t) {
      const k = teksSl.dataset.ftTeksSl;
      const v = Number(teksSl.value);
      t[k] = v;
      const b = teksSl.closest('label')?.querySelector('b');
      if (b) b.textContent = k === 'rotasi' ? `${v}°` : (k === 'opasitas' ? `${v}%` : String(v));
      jadwalkanRenderKanvas();
    }
    return;
  }

  /* Input Coret & Sensor */
  if (el?.matches?.('[data-ft-coret-warna-pick]')) {
    uiPro.coretWarna = el.value;
    return;
  }
  const coretSl = el?.closest?.('[data-ft-coret-sl]');
  if (coretSl) {
    const k = coretSl.dataset.ftCoretSl;
    const v = Number(coretSl.value) || 0;
    if (k === 'tebal') {
      uiPro.coretTebal = v;
      const b = document.querySelector('[data-ft-val-ctebal]');
      if (b) b.textContent = String(v);
    } else if (k === 'kuat') {
      uiPro.sensorKuat = v;
      const b = document.querySelector('[data-ft-val-ckuat]');
      if (b) b.textContent = `${v}%`;
    } else if (k === 'opasitas') {
      uiPro.coretOpasitas = v;
      const b = document.querySelector('[data-ft-val-copas]');
      if (b) b.textContent = `${v}%`;
    }
    return;
  }

  /* Input Bingkai */
  if (el?.matches?.('[data-ft-bingkai-warna-pick]')) {
    sesi.resep.bingkai.warna = el.value;
    sesi.resep.bingkai.latarBuram = false;
    jadwalkanRenderKanvas();
    return;
  }
  const bingkaiSl = el?.closest?.('[data-ft-bingkai-sl]');
  if (bingkaiSl) {
    const k = bingkaiSl.dataset.ftBingkaiSl;
    const v = Number(bingkaiSl.value) || 0;
    sesi.resep.bingkai[k] = v;
    const b = document.querySelector(k === 'tebal' ? '[data-ft-val-btebal]' : '[data-ft-val-bsudut]');
    if (b) b.textContent = `${v}%`;
    jadwalkanRenderKanvas();
    return;
  }
  if (el?.matches?.('[data-ft-bingkai-teks]')) {
    sesi.resep.bingkai.teksBawah = el.value.slice(0, 64);
    jadwalkanRenderKanvas();
  }
}

function onChange(e) {
  if (cur !== 'foto') return;
  if (e.target && e.target.id === 'ft-file-input') {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) bukaBlobKeStudio(file, { nama: file.name });
    return;
  }
  if (sesi && e.target?.matches?.('[data-ft-slider], [data-ft-hsl], [data-ft-grading], [data-ft-teks-isi], [data-ft-teks-sl], [data-ft-teks-warna-pick], [data-ft-bingkai-sl], [data-ft-bingkai-teks], [data-ft-bingkai-warna-pick]')) {
    komitResep();
  }
}

/* ── Pointer Gestures: Kurva SVG, Teks Drag, Coret/Sensor, Crop, Split, Pinch/Pan ── */
function onPointerDown(e) {
  if (cur !== 'foto' || !sesi) return;

  /* 0. Editor Kurva SVG Interaktif (F2.1) */
  const padKurva = e.target.closest?.('[data-ft-kurva-pad]');
  if (padKurva && tabAktif === 'kurva') {
    e.preventDefault();
    const rect = padKurva.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ch = uiPro.kurvaSaluran || 'rgb';
    const pts = sesi.resep.kurva[ch];
    const nx = jepit((e.clientX - rect.left) / rect.width, 0, 1);
    const ny = jepit(1 - (e.clientY - rect.top) / rect.height, 0, 1);

    let idx = -1;
    const ptEl = e.target.closest('[data-ft-kurva-pt]');
    if (ptEl) {
      idx = Number(ptEl.dataset.ftKurvaPt);
    } else {
      /* Cek jarak ke titik yang sudah ada */
      let minD = 0.085;
      pts.forEach((p, i) => {
        const d = Math.hypot(p[0] - nx, p[1] - ny);
        if (d < minD) { minD = d; idx = i; }
      });
      /* Kalau kosong dan titik < 8, tambah titik baru */
      if (idx === -1 && pts.length < 8) {
        const baru = [jepit(nx, 0.03, 0.97), ny];
        pts.push(baru);
        pts.sort((a, b) => a[0] - b[0]);
        idx = pts.indexOf(baru);
        uiPro.kurvaTitikIdx = idx;
        gambarUlangPanelSaja();
      }
    }
    if (idx >= 0) {
      uiPro.kurvaTitikIdx = idx;
      gestur = { jenis: 'kurva', id: e.pointerId, rect, ch, idx };
      padKurva.setPointerCapture?.(e.pointerId);
      segarkanSvgKurvaSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }

  const vp = document.getElementById('ft-viewport');
  if (!vp || !vp.contains(e.target) || e.target.closest('.ft-zoom-bar')) return;

  /* 1. Seret pegangan Split Compare */
  if (e.target.closest('[data-ft-split-drag]')) {
    e.preventDefault();
    const bingkai = document.getElementById('ft-bingkai');
    const rect = bingkai?.getBoundingClientRect();
    if (!rect) return;
    gestur = { jenis: 'split', id: e.pointerId, rect };
    e.target.setPointerCapture?.(e.pointerId);
    return;
  }

  /* 2. Seret pegangan / kotak Crop */
  const pegEl = e.target.closest('[data-ft-crop-peg]');
  if (pegEl && tabAktif === 'crop') {
    e.preventDefault();
    const lapis = document.getElementById('ft-crop-lapis');
    const rect = lapis?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    gestur = {
      jenis: 'crop',
      id: e.pointerId,
      peg: pegEl.dataset.ftCropPeg,
      rect,
      startX: e.clientX,
      startY: e.clientY,
      awalCrop: { ...sesi.resep.crop },
    };
    pegEl.setPointerCapture?.(e.pointerId);
    return;
  }

  /* 2b. Seret Teks langsung di Kanvas dengan Center Snap Guides (F2.4) */
  if (tabAktif === 'teks' && sesi.resep.teks.length && !modeSplit) {
    const pos = koordinatKanvasNorm(e);
    if (pos) {
      e.preventDefault();
      /* Pilih teks terdekat dari titik sentuh jika ada dalam radius wajar, atau gunakan teks aktif */
      let target = ambilTeksAktif();
      let minD = 0.16;
      for (const t of sesi.resep.teks) {
        const d = Math.hypot(t.x - pos.x, t.y - pos.y);
        if (d < minD) { minD = d; target = t; }
      }
      if (target) {
        if (uiPro.teksId !== target.id) {
          uiPro.teksId = target.id;
          gambarUlangPanelSaja();
        }
        gestur = {
          jenis: 'teks',
          id: e.pointerId,
          teksId: target.id,
          rect: pos.rect,
          startX: e.clientX,
          startY: e.clientY,
          awalX: target.x,
          awalY: target.y,
        };
        return;
      }
    }
  }

  /* 2c. Gambar Kuas, Bentuk, & Sensor Privasi langsung di Kanvas (F2.5) */
  if (tabAktif === 'coret' && !modeSplit) {
    const pos = koordinatKanvasNorm(e);
    if (pos) {
      e.preventDefault();
      if (sesi.resep.goresan.length >= MAKS_GORESAN) {
        toast(tr('Batas maksimal goresan tercapai'));
        return;
      }
      const alat = uiPro.coretAlat || 'kuas';
      const adalahSensor = alat === 'sensor-mosaic' || alat === 'sensor-blur';
      const modeBentuk = !adalahSensor ? (alat === 'kuas' ? 'kuas' : 'kotak') : (uiPro.sensorMode || 'kotak');
      const baru = {
        id: 'g_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
        jenis: alat,
        mode: modeBentuk,
        warna: uiPro.coretWarna || '#ef4444',
        tebal: uiPro.coretTebal || 12,
        opasitas: uiPro.coretOpasitas || 100,
        kuat: uiPro.sensorKuat || 60,
        titik: [[pos.x, pos.y]],
        x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y,
      };
      sesi.resep.goresan.push(baru);
      gestur = { jenis: 'coret', id: e.pointerId, goresan: baru };
      jadwalkanRenderKanvas();
      return;
    }
  }

  /* 3. Multitouch Pinch Zoom / Single-touch Pan / Double-tap / Long-press Before-After */
  pointersAktif.set(e.pointerId, { x: e.clientX, y: e.clientY });
  clearTimeout(timerTahanAsli);

  if (pointersAktif.size === 2) {
    const [a, b] = [...pointersAktif.values()];
    const jarak = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    gestur = { jenis: 'pinch', jarakAwal: jarak, zoomAwal: zoom };
    return;
  }

  if (pointersAktif.size === 1) {
    const kini = Date.now();
    if (kini - ketukTerakhirMs < 280 && tabAktif !== 'crop') {
      ketukTerakhirMs = 0;
      if (zoom > 1.05) resetZoomPan();
      else { zoom = 2; panX = 0; panY = 0; terapkanTransformViewport(); }
      return;
    }
    ketukTerakhirMs = kini;

    gestur = { jenis: 'pan', id: e.pointerId, startX: e.clientX, startY: e.clientY, panAwalX: panX, panAwalY: panY, gerak: false };

    if (tabAktif !== 'crop' && !modeSplit) {
      timerTahanAsli = setTimeout(() => {
        if (gestur && gestur.jenis === 'pan' && !gestur.gerak && pointersAktif.size === 1) {
          tahanAsli = true;
          renderKanvasSekarang();
        }
      }, 220);
    }
  }
}

function onPointerMove(e) {
  if (!gestur || cur !== 'foto' || !sesi) return;

  if (gestur.jenis === 'kurva' && e.pointerId === gestur.id) {
    const pts = sesi.resep.kurva[gestur.ch];
    const i = gestur.idx;
    if (!pts || !pts[i]) return;
    const nx = jepit((e.clientX - gestur.rect.left) / gestur.rect.width, 0, 1);
    const ny = jepit(1 - (e.clientY - gestur.rect.top) / gestur.rect.height, 0, 1);
    if (i === 0) {
      pts[0] = [0, ny];
    } else if (i === pts.length - 1) {
      pts[i] = [1, ny];
    } else {
      const minX = pts[i - 1][0] + 0.03;
      const maxX = pts[i + 1][0] - 0.03;
      pts[i] = [jepit(nx, minX, maxX), ny];
    }
    segarkanSvgKurvaSaja();
    jadwalkanRenderKanvas();
    return;
  }

  if (gestur.jenis === 'teks' && e.pointerId === gestur.id) {
    const t = sesi.resep.teks.find(x => x.id === gestur.teksId);
    if (!t) return;
    const dx = (e.clientX - gestur.startX) / gestur.rect.width;
    const dy = (e.clientY - gestur.startY) / gestur.rect.height;
    let nx = jepit(gestur.awalX + dx, 0.03, 0.97);
    let ny = jepit(gestur.awalY + dy, 0.03, 0.97);
    const snapX = Math.abs(nx - 0.5) < 0.025;
    const snapY = Math.abs(ny - 0.5) < 0.025;
    if (snapX) nx = 0.5;
    if (snapY) ny = 0.5;
    t.x = nx;
    t.y = ny;
    aturSnapGuides(snapX, snapY);
    jadwalkanRenderKanvas();
    return;
  }

  if (gestur.jenis === 'coret' && e.pointerId === gestur.id) {
    const pos = koordinatKanvasNorm(e);
    if (!pos) return;
    const g = gestur.goresan;
    if (g.mode === 'kuas') {
      const last = g.titik[g.titik.length - 1];
      if (!last || Math.hypot(pos.x - last[0], pos.y - last[1]) > 0.006) {
        if (g.titik.length < 300) g.titik.push([pos.x, pos.y]);
      }
    } else {
      g.x2 = pos.x;
      g.y2 = pos.y;
    }
    jadwalkanRenderKanvas();
    return;
  }

  if (gestur.jenis === 'split' && e.pointerId === gestur.id) {
    const pct = ((e.clientX - gestur.rect.left) / Math.max(1, gestur.rect.width)) * 100;
    splitPosisi = jepit(pct, 2, 98);
    segarkanSplitUI();
    return;
  }

  if (gestur.jenis === 'crop' && e.pointerId === gestur.id) {
    const dx = (e.clientX - gestur.startX) / gestur.rect.width;
    const dy = (e.clientY - gestur.startY) / gestur.rect.height;
    sesi.resep.crop = terapkanSeretCrop(gestur.awalCrop, gestur.peg, dx, dy);
    segarkanKotakCrop();
    return;
  }

  if (pointersAktif.has(e.pointerId)) {
    pointersAktif.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  if (gestur.jenis === 'pinch' && pointersAktif.size === 2) {
    const [a, b] = [...pointersAktif.values()];
    const jarak = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    zoom = jepit(gestur.zoomAwal * (jarak / gestur.jarakAwal), 1, 5);
    if (zoom <= 1.02) { panX = 0; panY = 0; }
    terapkanTransformViewport();
    return;
  }

  if (gestur.jenis === 'pan' && e.pointerId === gestur.id) {
    const dx = e.clientX - gestur.startX;
    const dy = e.clientY - gestur.startY;
    if (Math.hypot(dx, dy) > 6) {
      gestur.gerak = true;
      clearTimeout(timerTahanAsli);
    }
    if (zoom > 1.02 && !tahanAsli) {
      const batas = 180 * zoom;
      panX = jepit(gestur.panAwalX + dx, -batas, batas);
      panY = jepit(gestur.panAwalY + dy, -batas, batas);
      terapkanTransformViewport();
    }
  }
}

function onPointerUp(e) {
  pointersAktif.delete(e.pointerId);
  clearTimeout(timerTahanAsli);
  if (tahanAsli) {
    tahanAsli = false;
    segarkanSplitUI();
  }
  if (!gestur) return;
  if (gestur.jenis === 'crop' && e.pointerId === gestur.id) {
    komitResep();
  } else if (gestur.jenis === 'kurva' && e.pointerId === gestur.id) {
    komitResep();
    gambarUlangPanelSaja();
  } else if (gestur.jenis === 'teks' && e.pointerId === gestur.id) {
    aturSnapGuides(false, false);
    komitResep();
  } else if (gestur.jenis === 'coret' && e.pointerId === gestur.id) {
    komitResep();
    gambarUlangPanelSaja();
  }
  if (pointersAktif.size === 0) gestur = null;
}

function onWheel(e) {
  if (cur !== 'foto' || !sesi) return;
  const vp = document.getElementById('ft-viewport');
  if (!vp || !vp.contains(e.target)) return;
  e.preventDefault();
  const faktor = e.deltaY < 0 ? 1.12 : 0.89;
  zoom = jepit(zoom * faktor, 1, 5);
  if (zoom <= 1.02) { zoom = 1; panX = 0; panY = 0; }
  terapkanTransformViewport();
}

function onKeyDown(e) {
  if (cur !== 'foto' || !sesi) return;
  if (document.getElementById('ft-modal')) {
    if (e.key === 'Escape') { e.preventDefault(); tutupDialogFoto(); }
    return;
  }
  if (e.target && e.target.matches?.('input[type=text], textarea')) return;

  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    const hasil = e.shiftKey ? sesi.riwayat.redo() : sesi.riwayat.undo();
    if (hasil) { sesi.resep = hasil; jadwalkanSimpanProyek(); gambarUlangLayar(); }
  } else if (mod && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    const hasil = sesi.riwayat.redo();
    if (hasil) { sesi.resep = hasil; jadwalkanSimpanProyek(); gambarUlangLayar(); }
  } else if (mod && e.key.toLowerCase() === 's') {
    e.preventDefault();
    document.querySelector('[data-ft-aksi="ekspor"]')?.click();
  } else if (e.key === '\\' && !tahanAsli && tabAktif !== 'crop') {
    tahanAsli = true;
    renderKanvasSekarang();
  } else if (e.key === '0') {
    resetZoomPan();
  } else if (e.key === '+' || e.key === '=') {
    zoom = jepit(zoom * 1.25, 1, 5); terapkanTransformViewport();
  } else if (e.key === '-') {
    zoom = jepit(zoom / 1.25, 1, 5);
    if (zoom <= 1.02) { zoom = 1; panX = 0; panY = 0; }
    terapkanTransformViewport();
  }
}

function onKeyUp(e) {
  if (e.key === '\\' && tahanAsli) {
    tahanAsli = false;
    segarkanSplitUI();
  }
}

function onDragOver(e) {
  if (cur !== 'foto') return;
  const drop = e.target?.closest?.('[data-ft-drop]');
  if (!drop) return;
  e.preventDefault();
  drop.classList.add('ft-drop-aktif');
}

function onDragLeave(e) {
  const drop = e.target?.closest?.('[data-ft-drop]');
  if (drop) drop.classList.remove('ft-drop-aktif');
}

function onDrop(e) {
  if (cur !== 'foto') return;
  const drop = e.target?.closest?.('[data-ft-drop]');
  if (!drop) return;
  e.preventDefault();
  drop.classList.remove('ft-drop-aktif');
  const file = [...(e.dataTransfer?.files || [])].find(f => f.type.startsWith('image/'));
  if (file) bukaBlobKeStudio(file, { nama: file.name });
}

function onPaste(e) {
  if (cur !== 'foto') return;
  if (e.target && e.target.matches?.('input[type=text], textarea')) return;
  const item = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
  const file = item?.getAsFile?.();
  if (file) {
    e.preventDefault();
    bukaBlobKeStudio(file, { nama: 'tempel-' + new Date().toISOString().slice(11, 19).replace(/:/g, '') + '.png' });
  }
}

export function pasangEventFoto() {
  if (terpasang) return;
  terpasang = true;
  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onChange);
  document.addEventListener('pointerdown', onPointerDown);
  document.addEventListener('pointermove', onPointerMove);
  document.addEventListener('pointerup', onPointerUp);
  document.addEventListener('pointercancel', onPointerUp);
  document.addEventListener('wheel', onWheel, { passive: false });
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  document.addEventListener('dragover', onDragOver);
  document.addEventListener('dragleave', onDragLeave);
  document.addEventListener('drop', onDrop);
  document.addEventListener('paste', onPaste);
}

/* Helper uji & inspeksi keadaan */
export function keadaanStudio() {
  return sesi ? {
    proyekId: sesi.proyekId,
    nama: sesi.nama,
    lebar: sesi.lebar,
    tinggi: sesi.tinggi,
    resep: klonResep(sesi.resep),
    tabAktif,
    tampilHistogram,
    modeSplit,
    zoom,
    bisaUndo: sesi.riwayat.bisaUndo(),
    bisaRedo: sesi.riwayat.bisaRedo(),
    modeCatatan: sesi.modeCatatan,
    uiPro: { ...uiPro },
  } : null;
}

export function tutupSesiStudio() {
  lepasSumberSesi();
}
