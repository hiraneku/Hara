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

import { esc } from '../core/dom.js?v=20261216024527';
import { t as tr } from '../core/i18n.js?v=20261216024527';
import { toast } from '../core/toast.js?v=20261216024527';
import { cur, kembali } from '../core/router.js?v=20261216024527';
import { simpanBerkasPerangkat } from '../core/unduh-berkas.js?v=20261216024527';
import { simpanBlob } from '../core/blobs.js?v=20261216024527';
import {
  resepAwal, normalisasiResep, klonResep, adaPerubahanResep,
  keystoneAwal, adaKeystoneAktif, kalibrasiAwal, bwAwal, KALIBRASI_PRESET,
  RASIO_CROP, BATAS_ATUR, KURVA_PRESET, MAKS_TEKS, MAKS_GORESAN,
  MAKS_LAPISAN, MAKS_MASKER, MAKS_RETOUCH, MAKS_LIQUIFY, PANDUAN_KOMPOSISI,
  jepit, jepitCrop, dimensiSetelahRotasi,
  hitungKotakCropRasio, hitungAutoCahaya, buatRiwayat,
  buatLapisanTeks, buatTeksDariTemplat, terapkanTemplatKeTeks, normalisasiTitikKurva,
  buatLapisanOverlay, buatAdjustmentLayer, buatMasker, buatGoresanRetouch, buatGoresanLiquify, pilihOffsetHealOtomatis, ringkasResep,
  tabAktifBerisiEdit, resetBagianResep, hitungWhiteBalanceDariRgb,
  buatPointColor, MAKS_POINT_COLOR,
} from './logika.js?v=20261216024527';
import { ambilStikerDenganId } from './stiker.js?v=20261216024527';
import {
  GRUP_PRESET, semuaPreset, hapusPresetKustom,
  daftarFavoritPreset, toggleFavoritPreset,
  salinResep, ambilResepTersalin, adaResepTersalin,
  eksporPresetKustomJson, imporPresetKustomJson,
} from './preset.js?v=20261216024527';
import { daftarLut, simpanLutDariTeks, hapusLut } from './lut.js?v=20261216024527';
import {
  muatGambarDariBlob, buatSumberPreview, renderKeKanvas, buatThumbDataUrl,
  ambilHistogramDariKanvas, muatOverlayDataUrl, hitungKotakItem, ambilSampelRgbDasar,
  hitungStatistikReferensiDariBlob, deteksiWarnaLatarDariKanvas, lepasCacheRender,
} from './mesin.js?v=20261216024527';
import { bukaDialogPasFoto, bukaDialogCarousel } from './alat-cerdas.js?v=20261216024527';
import { hitungParadeDanWaveform, rgbKeInfoWarna } from './darkroom-pro.js?v=20261216024527';
import {
  kanvasKeLokalLapisan, buatDataUrlBentukVektor, buatDataUrlQrCode,
  inisialisasiFontKustom, simpanFontKustom, ratakanItem6Arah, hitungSnapPosisi,
  adalahJenisMockup,
} from './desain-pro.js?v=20261216024527';
import {
  nomorLangkahBerikutnya, deteksiSudutHorizon,
  bukaDialogStitcher, bukaDialogRiwayatSnapshot,
} from './produksi-pro.js?v=20261216024527';
import { bukaDialogPusatAi, buatOverlayProgresAi } from './ai-manajer.js?v=20261216024527';
import { deteksiSubjekCerdas } from './ai-subjek.js?v=20261216024527';
import {
  deteksiWajahDanPotret, buatGoresanSensorWajah, deteksiTitikRedEyePadaWajah,
  deteksiObjekDanSmartCrop,
} from './ai-wajah-objek.js?v=20261216024527';
import { prosesMagicEraserAi, perbesarGambarAi } from './ai-restorasi.js?v=20261216024527';
import { deteksiDepth3d, deteksiLangitAi } from './ai-kreatif.js?v=20261216024527';
import { bukaDialogMultiFrame } from './multi-frame.js?v=20261216024527';
import { EKSTENSI_PRO_ACCEPT, muatGambarFormatPro } from './format-pro.js?v=20261216024527';
import {
  hitungMaskerMagicWandLab, hitungMaskerLassoPoligon, perbaikiMaskerSeleksi,
  potongKeLayerBaru, GAYA_STIKER_PRESET, gayaLayerAwal, WARP_PRESET,
} from './komposit-pro.js?v=20261216024527';
import { RELIGHT_PRESET } from './ai-lanjut.js?v=20261216024527';
import { FILTER_CEPAT_GALERI, analisisSemantikFoto, cariProyekSemantik } from './ai-cari-galeri.js?v=20261216024527';
import { PROFIL_CETAK_CMYK, ambilProfilCmyk } from './produksi-cetak.js?v=20261216024527';
import { bacaExifDariBlob } from './exif.js?v=20261216024527';
import * as P from './simpan.js?v=20261216024527';
import { bukaDialogEkspor, bukaDialogSimpanPreset, tutupDialogFoto } from './panel-ekspor.js?v=20261216024527';
import {
  renderPanelHsl, renderPanelKurva, bangunPathKurvaSvg,
  renderPanelTeks, renderPanelCoret, renderPanelBingkai,
} from './panel-pro.js?v=20261216024527';
import {
  renderPanelLapisan, renderPanelMasker, renderPanelRetouch,
} from './panel-fase3.js?v=20261216024527';
import { renderPanelEfek, bukaDialogInfoFoto } from './panel-fase4.js?v=20261216024527';
import { bukaDialogKolase } from './kolase.js?v=20261216024527';
import { bukaDialogBatch } from './batch.js?v=20261216024527';
import { bukaDialogMotionLab } from './panel-motion.js?v=20261216024527';
import { gambarVectorscopeKeKanvas, gambarFalseColorKeKanvas } from './studio-pro-f10.js?v=20261216024527';
import { bukaDialogStudioProF10 } from './panel-pro-f10.js?v=20261216024527';
import { ikon } from './ikon.js?v=20261216024527';

/* 14 Tab Alat (Fase 1 + Fase 2 + Fase 3 + Fase 4) */
const TAB_ALAT = [
  { id: 'crop',    label: 'Potong',   ikon: 'crop' },
  { id: 'preset',  label: 'Filter',   ikon: 'filter' },
  { id: 'cahaya',  label: 'Cahaya',   ikon: 'cahaya' },
  { id: 'warna',   label: 'Warna',    ikon: 'warna' },
  { id: 'hsl',     label: 'HSL',      ikon: 'hsl' },
  { id: 'kurva',   label: 'Kurva',    ikon: 'kurva' },
  { id: 'detail',  label: 'Detail',   ikon: 'detail' },
  { id: 'efek',    label: 'Efek',     ikon: 'efek' },
  { id: 'masker',  label: 'Selektif', ikon: 'masker' },
  { id: 'retouch', label: 'Retouch',  ikon: 'retouch' },
  { id: 'lapisan', label: 'Lapisan',  ikon: 'lapisan' },
  { id: 'teks',    label: 'Teks',     ikon: 'teks' },
  { id: 'coret',   label: 'Coret',    ikon: 'coret' },
  { id: 'bingkai', label: 'Bingkai',  ikon: 'bingkai' },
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
    { id: 'clarity',       label: 'Kejelasan' },
    { id: 'dehaze',        label: 'Dehaze' },
    { id: 'denoise',       label: 'Denoise' },
    { id: 'sharpen',       label: 'Tajamkan' },
    { id: 'sharpenRadius', label: 'Radius Tajam' },
    { id: 'sharpenMask',   label: 'Masking Tajam' },
    { id: 'vignette',      label: 'Vignette' },
    { id: 'grain',         label: 'Grain' },
    { id: 'fade',          label: 'Fade' },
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
let cariProyek = '';
let ubahNamaProyekId = '';
let zoom = 1;
let panX = 0;
let panY = 0;

/* State UI Fase 2 & Fase 3 */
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
  /* Fase 3 */
  lapisanId: '',
  maskerId: '',
  maskerParam: 'exposure',
  tampilOverlayMasker: true,
  retouchMode: 'heal',    /* 'heal' | 'clone' */
  retouchUkuran: 7,
  retouchLembut: 65,
  retouchOpasitas: 100,
  retouchPilihSumber: false,
  retouchSrcX: 0.35,
  retouchSrcY: 0.35,
  /* Fase 4 Bagian 2 & Fase 5B/C */
  efekSub: 'bokeh',       /* 'bokeh' | 'leak' | 'distorsi' | 'artistik' | 'cerdas' | 'tanggal' */
  pipetWbAktif: false,
  stikerTerbuka: false,
  stikerGrup: 'kilau',
  stikerWarna: '#ffffff',
  panduanCrop: '3x3',     /* '3x3' | '4x4' | 'golden' | 'spiral' | 'diagonal' | 'safe' */
  modeKeystone: false,    /* F5.8: mode tarik 4-sudut homografi */
  snapshotA: null,        /* F5.10: A/B Snapshot perbandingan 2 versi edit */
  lihatSnapA: false,
  /* Fase 6 Gelombang 1 & 2: Darkroom Pro + Masking & Retouch Studio */
  kalPrimer: 'b',         /* 'shadow' | 'r' | 'g' | 'b' */
  bwSaluran: 'biru',
  tampilClipping: false,
  scopeMode: 'hist',      /* 'hist' | 'parade' | 'waveform' */
  inspektorAktif: false,
  inspektorWarna: null,
  maskerPipetWarna: false,
  retouchSub: 'retouch',  /* 'retouch' | 'liquify' */
  liquifyMode: 'push',    /* 'push' | 'bloat' | 'pinch' | 'reconstruct' */
  liquifyUkuran: 16,
  liquifyKuat: 55,
  /* Fase 6 Gelombang 3: Komposit, Mockup, Bentuk Vektor, QR Code, & Alignment Pro */
  bentukTerbuka: false,
  bentukIsi: '#3b82f6',
  bentukGaris: '#ffffff',
  /* Fase 7A: Point Color Pro */
  pointColorId: '',
  pcPipet: false,
  /* Fase 7B: Smart Selection, Layer Styles, & Warp 3D */
  lapisanGayaBuka: false,
  lapisanWarpBuka: false,
  seleksiTerbuka: false,
  seleksiMode: 'wand',    /* 'wand' | 'lasso' */
  seleksiTol: 28,
  seleksiContig: true,
  seleksiExpand: 0,
  seleksiFeather: 2,
  seleksiBalik: false,
  seleksiTitik: [],
  seleksiSeed: null,
  seleksiMask: null,
  seleksiW: 0,
  seleksiH: 0,
  seleksiSiap: false,
  qrTerbuka: false,
  qrTeks: 'https://hara.app',
  qrDepan: '#111827',
  qrLatar: '#ffffff',
  qrBulat: false,
  lapisanMaskerBuka: false,
  lapisanKuasMode: 'hapus',
  /* Fase 6 Gelombang 4: Multi-Snapshot (A/B/C/D) & History Timeline Visual */
  snapshots: { A: null, B: null, C: null, D: null },
  slotLihat: '',
  /* Fase 7D (F7.16): Soft Proofing CMYK & Out-of-Gamut Warning */
  softProofProfil: 'tanpa',
  tampilGamut: false,
  softProofOog: 0,
};

let cacheThumbPreset = new Map();
let rafRender = 0;
let rafThumb = 0;
let timerSimpan = null;
let timerDraftPenuh = 0;
let timerKuasPreview = 0;
let antreDraft = false;
let lastRenderDraft = false;
let sedangSeretRange = false;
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
  clearTimeout(timerDraftPenuh);
  clearTimeout(timerKuasPreview);
  cancelAnimationFrame(rafRender);
  cancelAnimationFrame(rafThumb);
  clearTimeout(timerTahanAsli);
  if (sesi?.url) {
    try { URL.revokeObjectURL(sesi.url); } catch {}
  }
  cacheThumbPreset.clear();
  lepasCacheRender();
  sedangSeretRange = false;
  sesi = null;
  zoom = 1; panX = 0; panY = 0;
  modeSplit = false; tahanAsli = false; menuAksiTerbuka = false;
  uiPro.teksId = '';
  uiPro.kurvaTitikIdx = -1;
  uiPro.lapisanId = '';
  uiPro.maskerId = '';
  uiPro.retouchPilihSumber = false;
  uiPro.pipetWbAktif = false;
  uiPro.modeKeystone = false;
  uiPro.snapshotA = null;
  uiPro.lihatSnapA = false;
  uiPro.snapshots = { A: null, B: null, C: null, D: null };
  uiPro.slotLihat = '';
  uiPro.tampilClipping = false;
  uiPro.inspektorAktif = false;
  uiPro.inspektorWarna = null;
  uiPro.maskerPipetWarna = false;
  uiPro.pointColorId = '';
  uiPro.pcPipet = false;
  uiPro.lapisanGayaBuka = false;
  uiPro.lapisanWarpBuka = false;
  uiPro.lapisanMaskerBuka = false;
  uiPro.qrTerbuka = false;
  uiPro.seleksiTerbuka = false;
  uiPro.softProofProfil = 'tanpa';
  uiPro.tampilGamut = false;
  uiPro.softProofOog = 0;
  bersihkanSeleksiAktif();
}

function bersihkanSeleksiAktif() {
  uiPro.seleksiTitik = [];
  uiPro.seleksiSeed = null;
  uiPro.seleksiMask = null;
  uiPro.seleksiW = 0;
  uiPro.seleksiH = 0;
  uiPro.seleksiSiap = false;
}

function gambarPratinjauSeleksiDiKanvas() {
  if (!uiPro.seleksiTerbuka || !uiPro.seleksiMask || !uiPro.seleksiW || !uiPro.seleksiH) return;
  const k = document.getElementById('ft-kanvas');
  if (!k || k.width !== uiPro.seleksiW || k.height !== uiPro.seleksiH) return;
  const ctx = k.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  let img;
  try { img = ctx.getImageData(0, 0, k.width, k.height); } catch { return; }
  const d = img.data;
  const m = uiPro.seleksiMask;
  for (let p = 0, i = 0; p < m.length; p++, i += 4) {
    if (m[p] > 16) {
      const a = (m[p] / 255) * 0.34;
      d[i]     = Math.round(d[i] * (1 - a) + 56 * a);
      d[i + 1] = Math.round(d[i + 1] * (1 - a) + 189 * a);
      d[i + 2] = Math.round(d[i + 2] * (1 - a) + 248 * a);
    }
  }
  ctx.putImageData(img, 0, 0);
}

function jalankanSeleksiDanPratinjau() {
  if (!sesi) return;
  const k = document.getElementById('ft-kanvas');
  if (!k || !k.width || !k.height) return;
  renderKeKanvas(sesi.preview, sesi.resep, k, { daftarPreset: semuaPreset() });
  const ctx = k.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  let raw = null;
  if (uiPro.seleksiMode === 'wand' && uiPro.seleksiSeed) {
    const data = ctx.getImageData(0, 0, k.width, k.height).data;
    raw = hitungMaskerMagicWandLab(data, k.width, k.height, uiPro.seleksiSeed.x, uiPro.seleksiSeed.y, uiPro.seleksiTol, uiPro.seleksiContig !== false);
  } else if (uiPro.seleksiMode === 'lasso' && uiPro.seleksiTitik.length >= 3) {
    raw = hitungMaskerLassoPoligon(uiPro.seleksiTitik, k.width, k.height);
  }
  if (!raw) {
    uiPro.seleksiMask = null;
    uiPro.seleksiSiap = false;
    return;
  }
  const rapi = perbaikiMaskerSeleksi(raw, k.width, k.height, {
    expand: uiPro.seleksiExpand,
    feather: uiPro.seleksiFeather,
    balik: uiPro.seleksiBalik,
  });
  uiPro.seleksiMask = rapi;
  uiPro.seleksiW = k.width;
  uiPro.seleksiH = k.height;
  uiPro.seleksiSiap = rapi.some(v => v > 16);
  gambarPratinjauSeleksiDiKanvas();
  gambarUlangPanelSaja();
}

function potongSeleksiKeLayer(jadikanStiker = false) {
  if (!sesi || !uiPro.seleksiMask || !uiPro.seleksiSiap) return;
  if (sesi.resep.lapisan.length >= MAKS_LAPISAN) { toast(tr('Maksimal 12 lapisan')); return; }
  const c = document.createElement('canvas');
  c.width = uiPro.seleksiW;
  c.height = uiPro.seleksiH;
  renderKeKanvas(sesi.preview, sesi.resep, c, { daftarPreset: semuaPreset() });
  const pot = potongKeLayerBaru(c, uiPro.seleksiMask, {
    nama: jadikanStiker ? tr('Stiker Potongan') : tr('Potongan Seleksi'),
  });
  if (!pot) { toast(tr('Area seleksi kosong')); return; }
  const baru = buatLapisanOverlay({
    nama: pot.nama,
    dataUrl: pot.dataUrl,
    x: pot.x,
    y: pot.y,
    skala: pot.skala,
    rasio: pot.rasio,
    gaya: jadikanStiker ? { ...GAYA_STIKER_PRESET } : gayaLayerAwal(),
  });
  sesi.resep.lapisan.push(baru);
  uiPro.lapisanId = baru.id;
  uiPro.seleksiTerbuka = false;
  bersihkanSeleksiAktif();
  if (jadikanStiker) uiPro.lapisanGayaBuka = true;
  komitResep(jadikanStiker ? tr('Stiker WA dibuat') : tr('Potongan Layer'));
  gambarUlangPanelSaja();
  renderKanvasSekarang(false);
  toast(tr(jadikanStiker ? 'Potongan Stiker WA ditambahkan ke Layer!' : 'Potongan ditambahkan sebagai Layer baru'));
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
  const adaX = snapX !== false && snapX !== null && snapX !== undefined;
  const adaY = snapY !== false && snapY !== null && snapY !== undefined;
  if (gx) {
    gx.hidden = !adaX;
    gx.style.display = adaX ? 'block' : 'none';
    if (adaX) gx.style.left = `${(typeof snapX === 'number' ? snapX : 0.5) * 100}%`;
  }
  if (gy) {
    gy.hidden = !adaY;
    gy.style.display = adaY ? 'block' : 'none';
    if (adaY) gy.style.top = `${(typeof snapY === 'number' ? snapY : 0.5) * 100}%`;
  }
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

/* F6.6 + F10.1: Scope Analisis 5-Mode (Histogram / RGB Parade / Waveform / Vectorscope / False Color) */
function gambarScopeAnalisis(kanvasSumber) {
  const c = document.getElementById('ft-hist');
  if (!c || !tampilHistogram || !kanvasSumber) return;
  if (uiPro.scopeMode === 'hist') {
    gambarHistogram(ambilHistogramDariKanvas(kanvasSumber, 64));
    return;
  }
  if (uiPro.scopeMode === 'vectorscope') {
    gambarVectorscopeKeKanvas(c, kanvasSumber);
    return;
  }
  if (uiPro.scopeMode === 'falsecolor') {
    gambarFalseColorKeKanvas(c, kanvasSumber);
    return;
  }
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const data = hitungParadeDanWaveform(kanvasSumber, 54, 34);
  if (!data) return;
  const w = c.width, h = c.height;
  ctx.clearRect(0, 0, w, h);

  if (uiPro.scopeMode === 'parade') {
    const pitaW = w / 3;
    const cellW = pitaW / data.kolom;
    const cellH = h / data.baris;
    const kanal = [
      [data.rGrid, 239, 68, 68],
      [data.gGrid, 34, 197, 94],
      [data.bGrid, 59, 130, 246],
    ];
    for (let k = 0; k < 3; k++) {
      const [grid, cr, cg, cb] = kanal[k];
      const ox = k * pitaW;
      for (let row = 0; row < data.baris; row++) {
        const py = h - (row + 1) * cellH;
        for (let col = 0; col < data.kolom; col++) {
          const v = grid[row * data.kolom + col];
          if (!v) continue;
          const a = Math.min(1, 0.22 + (v / data.maxRgb) * 1.4);
          ctx.fillStyle = `rgba(${cr},${cg},${cb},${a.toFixed(2)})`;
          ctx.fillRect(ox + col * cellW, py, Math.ceil(cellW), Math.ceil(cellH));
        }
      }
    }
  } else {
    const cellW = w / data.kolom;
    const cellH = h / data.baris;
    for (let row = 0; row < data.baris; row++) {
      const py = h - (row + 1) * cellH;
      for (let col = 0; col < data.kolom; col++) {
        const v = data.lGrid[row * data.kolom + col];
        if (!v) continue;
        const a = Math.min(1, 0.2 + (v / data.maxL) * 1.5);
        ctx.fillStyle = `rgba(226,232,240,${a.toFixed(2)})`;
        ctx.fillRect(col * cellW, py, Math.ceil(cellW), Math.ceil(cellH));
      }
    }
  }
}

/* F6.6: Baca nilai warna piksel pada kanvas untuk Color Inspector (update DOM langsung 60 FPS) */
function bacaWarnaInspektorDi(nx, ny) {
  const c = document.getElementById('ft-kanvas');
  if (!c || !c.width || !c.height) return;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const px = jepit(Math.round(nx * (c.width - 1)), 0, c.width - 1);
  const py = jepit(Math.round(ny * (c.height - 1)), 0, c.height - 1);
  try {
    const d = ctx.getImageData(px, py, 1, 1).data;
    const info = rgbKeInfoWarna(d[0], d[1], d[2]);
    uiPro.inspektorWarna = info;
    const kartu = document.getElementById('ft-inspektor-warna');
    if (kartu) {
      const sw = kartu.querySelector('.ft-inspektor-swatch');
      if (sw) sw.style.background = info.hex;
      const st = kartu.querySelector('strong');
      if (st) st.textContent = info.hex;
      const sm = kartu.querySelector('small');
      if (sm) sm.textContent = `${info.rgbTeks} · ${info.hslTeks}`;
      if (!kartu.querySelector('.ft-inspektor-salin')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ft-inspektor-salin';
        btn.dataset.ftAksi = 'salin-hex';
        btn.textContent = tr('Salin');
        kartu.appendChild(btn);
      }
    }
  } catch {}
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
    if (badge) { badge.textContent = tr('ASLI'); badge.hidden = false; badge.style.display = 'inline-block'; }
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
    if (badge && !uiPro.lihatSnapA && !uiPro.slotLihat) { badge.hidden = true; badge.style.display = 'none'; }
  } else {
    asliCanvas.hidden = true;
    asliCanvas.style.display = 'none';
    if (garis) { garis.hidden = true; garis.style.display = 'none'; }
    if (badge && !uiPro.lihatSnapA && !uiPro.slotLihat) { badge.hidden = true; badge.style.display = 'none'; }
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

export function jadwalkanRenderKanvas(opsi = {}) {
  if (!sesi) return;
  if (opsi && opsi.draft) antreDraft = true;
  else antreDraft = false;
  cancelAnimationFrame(rafRender);
  rafRender = requestAnimationFrame(() => {
    rafRender = 0;
    const pakaiDraft = antreDraft;
    antreDraft = false;
    renderKanvasSekarang(pakaiDraft);
  });
}

function renderKanvasSekarang(pakaiDraft = false) {
  if (!sesi) return;
  const kanvas = document.getElementById('ft-kanvas');
  const asliCanvas = document.getElementById('ft-kanvas-asli');
  if (!kanvas) return;

  clearTimeout(timerDraftPenuh);
  const sedangCrop = tabAktif === 'crop';
  const sedangKeystone = sedangCrop && uiPro.modeKeystone;
  const snapSlotAktif = uiPro.slotLihat && uiPro.snapshots?.[uiPro.slotLihat]?.resep
    ? uiPro.snapshots[uiPro.slotLihat].resep
    : ((uiPro.lihatSnapA && uiPro.snapshotA) ? uiPro.snapshotA : null);
  const resepAktifRender = snapSlotAktif || sesi.resep;
  const presetList = (resepAktifRender.presetId && resepAktifRender.presetId !== 'asli') ? semuaPreset() : [];
  const overlayMaskerId = (tabAktif === 'masker' && uiPro.tampilOverlayMasker)
    ? (ambilMaskerAktif()?.id || '')
    : '';
  const infoRender = renderKeKanvas(sesi.preview, resepAktifRender, kanvas, {
    abaikanCrop: sedangCrop,
    abaikanKeystone: sedangKeystone,
    tampilClipping: uiPro.tampilClipping && !tahanAsli,
    softProofProfil: tahanAsli ? 'tanpa' : uiPro.softProofProfil,
    tampilGamut: uiPro.tampilGamut && !tahanAsli,
    daftarPreset: presetList,
    overlayMaskerId,
    draft: !!pakaiDraft,
    draftMaksSisi: 480,
    pakaiCacheGeo: true,
    onAssetSiap: () => jadwalkanRenderKanvas(),
  });
  if (infoRender?.softProof) {
    uiPro.softProofOog = infoRender.softProof.persenOog || 0;
    const oogEl = document.getElementById('ft-sp-oog');
    if (oogEl) oogEl.textContent = `${uiPro.softProofOog.toFixed(1)}% OOG`;
  }
  const badgeSnap = document.getElementById('ft-badge-asli');
  if (badgeSnap && !tahanAsli) {
    if (snapSlotAktif) {
      const namaSlot = uiPro.slotLihat || 'A';
      const teksSnap = `${tr('SNAPSHOT')} ${namaSlot}`;
      if (badgeSnap.textContent !== teksSnap) badgeSnap.textContent = teksSnap;
      badgeSnap.hidden = false;
      badgeSnap.style.display = 'inline-block';
    } else {
      const teksAsli = tr('ASLI');
      if (badgeSnap.textContent !== teksAsli) badgeSnap.textContent = teksAsli;
    }
  }
  lastRenderDraft = !!(infoRender && infoRender.draft);

  /* F4.1: Otomatis render tajam resolusi penuh sesaat setelah interaksi draft berhenti
     (ditunda selama jari/pointer masih menahan slider agar tidak patah di tengah seretan). */
  if (lastRenderDraft && !sedangSeretRange) {
    timerDraftPenuh = setTimeout(() => {
      timerDraftPenuh = 0;
      if (sesi && !sedangSeretRange) renderKanvasSekarang(false);
    }, 140);
  }

  if (asliCanvas && (modeSplit || tahanAsli)) {
    renderKeKanvas(sesi.preview, sesi.resep, asliCanvas, {
      abaikanCrop: sedangCrop,
      tanpaWarna: true,
      pakaiCacheGeo: true,
      draft: !!pakaiDraft,
    });
  }

  if (!lastRenderDraft) {
    segarkanSplitUI();
    segarkanPenandaClone();
    segarkanKotakSeleksi();
    segarkanIndikatorTab();
  } else if (modeSplit || tahanAsli) {
    segarkanSplitUI();
  }
  if (sedangKeystone) segarkanOverlayKeystone();
  else if (sedangCrop) segarkanKotakCrop();
  if (tampilHistogram && !lastRenderDraft) {
    gambarScopeAnalisis(kanvas);
  }
  if (uiPro.seleksiTerbuka && uiPro.seleksiSiap && !tahanAsli && !lastRenderDraft) {
    gambarPratinjauSeleksiDiKanvas();
  }
}

/* F4.2: Kotak seleksi interaktif di kanvas untuk Teks & Lapisan Overlay */
function segarkanKotakSeleksi() {
  const box = document.getElementById('ft-sel-box');
  const kanvas = document.getElementById('ft-kanvas');
  if (!box || !kanvas || !sesi) return;

  let item = null;
  let terkunci = false;
  if (!modeSplit && !tahanAsli && tabAktif === 'teks') {
    item = ambilTeksAktif();
  } else if (!modeSplit && !tahanAsli && tabAktif === 'lapisan') {
    const l = ambilLapisanAktif();
    if (l && l.tampil) { item = l; terkunci = !!l.kunci; }
  }

  const kotak = item ? hitungKotakItem(kanvas, tabAktif, item) : null;
  if (!kotak) {
    box.hidden = true;
    box.style.display = 'none';
    return;
  }

  box.hidden = false;
  box.style.display = 'block';
  box.classList.toggle('terkunci', terkunci);
  box.style.left = `${(kotak.cx * 100).toFixed(2)}%`;
  box.style.top = `${(kotak.cy * 100).toFixed(2)}%`;
  box.style.width = `${(kotak.w * 100).toFixed(2)}%`;
  box.style.height = `${(kotak.h * 100).toFixed(2)}%`;
  box.style.transform = `translate(-50%, -50%) rotate(${kotak.rotasi || 0}deg)`;
}

/* F4.2: Lingkaran pratinjau ukuran kuas untuk Retouch, Kuas Masker, & Coret/Sensor */
function diameterKuasAktifPersen() {
  const kanvas = document.getElementById('ft-kanvas');
  if (!kanvas || !kanvas.width || !kanvas.height || !sesi) return null;
  const w = kanvas.width, h = kanvas.height;
  const basis = Math.min(w, h);
  let diamPx = 0;
  if (tabAktif === 'retouch') {
    if (uiPro.retouchSub === 'liquify') {
      diamPx = Math.max(12, (uiPro.liquifyUkuran || 14) * 0.011 * basis);
    } else {
      if (uiPro.retouchMode === 'clone' && uiPro.retouchPilihSumber) return null;
      diamPx = Math.max(8, uiPro.retouchUkuran * 0.01 * basis);
    }
  } else if (tabAktif === 'masker') {
    const m = ambilMaskerAktif();
    if (!m || m.jenis !== 'kuas') return null;
    diamPx = Math.max(10, (m.ukuran ?? 14) * 0.012 * basis);
  } else if (tabAktif === 'coret') {
    const isSensor = uiPro.coretAlat === 'sensor-mosaic' || uiPro.coretAlat === 'sensor-blur';
    const isKuas = uiPro.coretAlat === 'kuas' || (isSensor && uiPro.sensorMode === 'kuas');
    if (!isKuas) return null;
    diamPx = Math.max(6, (uiPro.coretTebal || 12) * 0.0044 * basis);
  } else {
    return null;
  }
  return {
    wPct: jepit((diamPx / w) * 100, 1.5, 85),
    hPct: jepit((diamPx / h) * 100, 1.5, 85),
  };
}

function tampilkanPratinjauKuas(nx, ny, durasiMs = 0) {
  const el = document.getElementById('ft-kuas-preview');
  if (!el) return;
  const dim = diameterKuasAktifPersen();
  if (!dim) { sembunyikanPratinjauKuas(); return; }
  clearTimeout(timerKuasPreview);
  el.hidden = false;
  el.style.display = 'block';
  el.style.left = `${(nx * 100).toFixed(2)}%`;
  el.style.top = `${(ny * 100).toFixed(2)}%`;
  el.style.width = `${dim.wPct.toFixed(2)}%`;
  el.style.height = `${dim.hPct.toFixed(2)}%`;
  if (durasiMs > 0) {
    timerKuasPreview = setTimeout(() => sembunyikanPratinjauKuas(), durasiMs);
  }
}

function sembunyikanPratinjauKuas() {
  clearTimeout(timerKuasPreview);
  const el = document.getElementById('ft-kuas-preview');
  if (el) { el.hidden = true; el.style.display = 'none'; }
}

/* F4.3 & F4.4: Sinkronkan titik indikator tab aktif & tombol Reset Per Tab tanpa rebuild DOM */
function segarkanIndikatorTab() {
  if (!sesi) return;
  const peta = tabAktifBerisiEdit(sesi.resep);
  document.querySelectorAll('.ft-tab[data-ft-tab]').forEach(btn => {
    const id = btn.dataset.ftTab;
    btn.classList.toggle('berubah', !!peta[id]);
  });
  const resetBtn = document.getElementById('ft-reset-tab-btn');
  if (resetBtn) {
    const aktifBerubah = !!peta[tabAktif];
    resetBtn.hidden = !aktifBerubah;
    resetBtn.style.display = aktifBerubah ? 'inline-flex' : 'none';
  }
}

/* F4.3: Perbarui efek gradasi tepi kiri/kanan pada bar 13 tab yang bisa digulir */
function segarkanIndikatorScrollTab() {
  const wrap = document.getElementById('ft-tabs-wrap');
  const nav = document.getElementById('ft-tabs');
  if (!wrap || !nav) return;
  const bisaKiri = nav.scrollLeft > 4;
  const bisaKanan = nav.scrollWidth - nav.clientWidth - nav.scrollLeft > 4;
  wrap.classList.toggle('ada-kiri', bisaKiri);
  wrap.classList.toggle('ada-kanan', bisaKanan);
}

function segarkanPenandaClone() {
  const penanda = document.getElementById('ft-clone-target');
  if (!penanda) return;
  const tampil = tabAktif === 'retouch' && uiPro.retouchSub !== 'liquify' && uiPro.retouchMode === 'clone';
  penanda.hidden = !tampil;
  penanda.style.display = tampil ? 'grid' : 'none';
  if (tampil) {
    penanda.style.left = `${(uiPro.retouchSrcX * 100).toFixed(2)}%`;
    penanda.style.top = `${(uiPro.retouchSrcY * 100).toFixed(2)}%`;
    penanda.classList.toggle('aktif', !!uiPro.retouchPilihSumber);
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

function komitResep(labelOpsional = '') {
  if (!sesi) return;
  sesi.resep = normalisasiResep(sesi.resep);
  const tabDef = TAB_ALAT.find(t => t.id === tabAktif);
  const label = labelOpsional || (tabDef ? tabDef.label : 'Edit');
  sesi.riwayat.dorong(sesi.resep, label);
  perbaruiTombolRiwayat();
  segarkanIndikatorTab();
  jadwalkanSimpanProyek();
}

/* F6.20: Deteksi subjek AI (otomatis unduh model ONNX RMBG-1.4 tanpa konfirmasi bila belum ada, atau fallback instan offline) */
let aiSedangProses = false;
async function pastikanMaskerSubjekAi({ paksaUlang = false } = {}) {
  if (!sesi) return false;
  if (sesi.resep.efek.aiSubjekMask && !paksaUlang) return true;
  if (aiSedangProses) return false;
  aiSedangProses = true;
  const prog = buatOverlayProgresAi(tr('Mendeteksi subjek AI...'));
  try {
    const sumber = document.createElement('canvas');
    renderKeKanvas(sesi.preview || sesi.asli, sesi.resep, sumber, {
      maksSisi: 768,
      tanpaKreatif: true,
      daftarPreset: semuaPreset(),
    });
    const hasil = await deteksiSubjekCerdas(sumber, {
      onProgress: p => prog.perbarui(p),
    });
    if (!sesi || !hasil?.maskKompak) return false;
    sesi.resep.efek.aiSubjekMask = hasil.maskKompak;
    sesi.resep.efek.aiSubjekMesin = hasil.mesin || 'lokal-saliency';
    toast(hasil.mesin === 'onnx-rmbg'
      ? tr('Subjek terdeteksi (AI RMBG-1.4 Offline)')
      : tr('Subjek terdeteksi (Mode Instan Offline)'));
    return true;
  } catch {
    toast(tr('Gagal mendeteksi subjek'));
    return false;
  } finally {
    aiSedangProses = false;
    prog.tutup();
  }
}

let aiWajahCache = null; /* { proyekKey, daftarWajah } */
async function pastikanPotretAi({ paksaUlang = false } = {}) {
  if (!sesi) return null;
  const sudahAda = !!(sesi.resep.efek.aiKulitMask || sesi.resep.efek.aiWajahMask);
  if (sudahAda && aiWajahCache && !paksaUlang) return aiWajahCache;
  if (aiSedangProses) return null;
  aiSedangProses = true;
  const prog = buatOverlayProgresAi(tr('Mendeteksi wajah AI...'));
  try {
    const sumber = document.createElement('canvas');
    renderKeKanvas(sesi.preview || sesi.asli, sesi.resep, sumber, {
      maksSisi: 768,
      tanpaKreatif: true,
      daftarPreset: semuaPreset(),
    });
    const hasil = await deteksiWajahDanPotret(sumber, { onProgress: p => prog.perbarui(p) });
    if (!sesi || !hasil) return null;
    sesi.resep.efek.aiKulitMask = hasil.maskKulit || '';
    sesi.resep.efek.aiWajahMask = hasil.maskWajah || '';
    sesi.resep.efek.aiRambutMask = hasil.maskRambut || '';
    aiWajahCache = { daftarWajah: hasil.daftarWajah || [], sumber, mesin: hasil.mesin };
    const jml = aiWajahCache.daftarWajah.length;
    toast(jml > 0
      ? `${jml} ${tr('wajah terdeteksi')}`
      : tr('Area kulit dianalisis (tidak ada wajah tegas ditemukan)'));
    return aiWajahCache;
  } catch {
    toast(tr('Gagal mendeteksi wajah'));
    return null;
  } finally {
    aiSedangProses = false;
    prog.tutup();
  }
}

async function pastikanDepth3dAi({ paksaUlang = false } = {}) {
  if (!sesi) return false;
  if (sesi.resep.efek.aiDepthMask && !paksaUlang) return true;
  if (aiSedangProses) return false;
  aiSedangProses = true;
  const prog = buatOverlayProgresAi(tr('Membuat peta kedalaman 3D AI...'));
  try {
    const sumber = document.createElement('canvas');
    renderKeKanvas(sesi.preview || sesi.asli, sesi.resep, sumber, {
      maksSisi: 768,
      tanpaKreatif: true,
      daftarPreset: semuaPreset(),
    });
    const hasil = await deteksiDepth3d(sumber, {
      onProgress: p => prog.perbarui(p),
      aiSubjekMask: sesi.resep.efek.aiSubjekMask || '',
    });
    if (!sesi || !hasil?.maskKompak) return false;
    sesi.resep.efek.aiDepthMask = hasil.maskKompak;
    toast(tr('Peta kedalaman 3D siap!'));
    return true;
  } catch {
    toast(tr('Gagal membuat peta kedalaman 3D'));
    return false;
  } finally {
    aiSedangProses = false;
    prog.tutup();
  }
}

async function pastikanLangitAi({ paksaUlang = false } = {}) {
  if (!sesi) return false;
  if (sesi.resep.efek.aiLangitMask && !paksaUlang) return true;
  if (aiSedangProses) return false;
  aiSedangProses = true;
  const prog = buatOverlayProgresAi(tr('Mendeteksi langit AI...'));
  try {
    const sumber = document.createElement('canvas');
    renderKeKanvas(sesi.preview || sesi.asli, sesi.resep, sumber, {
      maksSisi: 768,
      tanpaKreatif: true,
      daftarPreset: semuaPreset(),
    });
    const hasil = await deteksiLangitAi(sumber, { onProgress: p => prog.perbarui(p) });
    if (!sesi || !hasil?.maskKompak) return false;
    sesi.resep.efek.aiLangitMask = hasil.maskKompak;
    toast(tr('Area langit terdeteksi!'));
    return true;
  } catch {
    toast(tr('Gagal mendeteksi langit'));
    return false;
  } finally {
    aiSedangProses = false;
    prog.tutup();
  }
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
  const semua = P.daftarProyek();
  const q = cariProyek.trim().toLowerCase();
  const proyek = q ? cariProyekSemantik(semua, cariProyek) : semua;

  return `<section class="ft-beranda" data-ft-drop>
    <div class="ft-hero">
      <div class="ft-hero-lencana">${ikon('filter')} ${tr('Studio Foto')}</div>
      <h2>${tr('Edit foto cepat, presisi, dan 100% offline')}</h2>
      <p>${tr('Cahaya, warna, HSL, kurva, masker selektif, retouch, multi-layer, tipografi, bingkai, kolase, hingga batch edit tanpa meninggalkan perangkat.')}</p>
      <div class="ft-hero-aksi">
        <button type="button" class="ft-btn-utama ft-btn-besar" data-ft-aksi="pilih-file">
          ${ikon('buka')} ${tr('Buka Foto')}
        </button>
        <button type="button" class="ft-btn-sekunder ft-btn-besar" data-ft-aksi="kamera">
          ${ikon('kamera')} ${tr('Kamera')}
        </button>
        <button type="button" class="ft-btn-sekunder ft-btn-besar" data-ft-aksi="kolase">
          ${ikon('kolase')} ${tr('Buat Kolase')}
        </button>
        <button type="button" class="ft-btn-sekunder ft-btn-besar" data-ft-aksi="photobooth">
          ${ikon('bingkai')} ${tr('Photobooth')}
        </button>
        <button type="button" class="ft-btn-sekunder ft-btn-besar" data-ft-aksi="stitcher">
          ${ikon('kolase')} ${tr('Gabung Panjang')}
        </button>
        <button type="button" class="ft-btn-sekunder ft-btn-besar" data-ft-aksi="multi-frame">
          ${ikon('lapisan')} ${tr('Tumpuk HDR / Stack')}
        </button>
        <button type="button" class="ft-btn-sekunder ft-btn-besar" data-ft-aksi="motion-lab">
          ${ikon('gerak')} ${tr('Motion & 3D Lab')}
        </button>
        <button type="button" class="ft-btn-sekunder ft-btn-besar" data-ft-aksi="studio-pro-f10">
          ${ikon('inspektor')} ${tr('Studio Pro Lab')}
        </button>
        <button type="button" class="ft-btn-sekunder ft-btn-besar" data-ft-aksi="pusat-ai">
          ${ikon('efek')} ${tr('Pusat Model AI')}
        </button>
        <button type="button" class="ft-btn-sekunder ft-btn-besar" data-ft-aksi="batch">
          ${ikon('batch')} ${tr('Batch Edit')}
        </button>
      </div>
      <span class="ft-hero-tip">${tr('Atau seret foto ke sini / tekan Ctrl+V untuk menempel gambar.')}</span>
    </div>

    <div class="ft-proyek-bagian">
      <div class="ft-bagian-kepala">
        <div class="ft-bagian-judul">
          <h3>${tr('Proyek terakhir')}</h3>
          <span class="ft-hitung">${proyek.length}${q ? '/' + semua.length : ''}</span>
        </div>
        ${semua.length ? `<label class="ft-cari-wrap">
          ${ikon('cari')}
          <input type="search" class="ft-cari-input" data-ft-cari-proyek value="${esc(cariProyek)}"
            placeholder="${esc(tr('Cari proyek atau isi foto (senja, struk, potret)…'))}" aria-label="${tr('Cari proyek')}">
        </label>` : ''}
      </div>
      ${semua.length ? `<div class="ft-strip-chip" style="margin-bottom:10px">
        ${FILTER_CEPAT_GALERI.map(f => `<button type="button" class="ft-chip${q === f.id ? ' on' : ''}" data-ft-galeri-tag="${f.id}">${tr(f.label)}</button>`).join('')}
      </div>` : ''}
      ${proyek.length ? `<div class="ft-proyek-grid">
        ${proyek.map(p => {
          const konf = konfirmasiHapusId === p.id;
          const sedangRename = ubahNamaProyekId === p.id;
          const ringkas = ringkasResep(p.resep);
          const lencana = [];
          if (ringkas.total > 0) lencana.push(`${ringkas.total} ${tr('edit')}`);
          if (ringkas.lapisan > 0) lencana.push(`${ringkas.lapisan} ${tr('layer')}`);
          if (ringkas.masker > 0) lencana.push(`${ringkas.masker} ${tr('masker')}`);
          if (Array.isArray(p.semantik?.tag) && p.semantik.tag.length) {
            lencana.push('#' + p.semantik.tag[0]);
          }
          return `<article class="ft-proyek-kartu" data-ft-proyek="${esc(p.id)}">
            <button type="button" class="ft-proyek-buka" data-ft-buka-proyek="${esc(p.id)}">
              <span class="ft-proyek-thumb">
                ${p.thumb ? `<img src="${p.thumb}" alt="" loading="lazy">` : ikon('buka')}
              </span>
              <span class="ft-proyek-info">
                <b>${esc(p.nama)}</b>
                <small>${p.lebar}×${p.tinggi}${p.ukuran ? ' · ' + formatUkuran(p.ukuran) : ''}</small>
                ${lencana.length ? `<em class="ft-proyek-meta">${esc(lencana.join(' · '))}</em>` : ''}
              </span>
            </button>
            ${sedangRename ? `<form class="ft-proyek-rename" data-ft-rename-form="${esc(p.id)}">
              <input type="text" class="ft-input-mini" data-ft-rename-input value="${esc(p.nama)}" maxlength="120" aria-label="${tr('Nama proyek baru')}">
              <button type="submit" class="ft-chip on" aria-label="${tr('Simpan')}">${ikon('centang')}</button>
              <button type="button" class="ft-chip" data-ft-rename-batal aria-label="${tr('Batal')}">${ikon('tutup')}</button>
            </form>` : ''}
            <div class="ft-proyek-aksi-bar">
              <button type="button" class="ft-proyek-ikon" data-ft-dup-proyek="${esc(p.id)}" title="${tr('Duplikat proyek')}" aria-label="${tr('Duplikat proyek')}">${ikon('salin')}</button>
              <button type="button" class="ft-proyek-ikon" data-ft-nama-proyek="${esc(p.id)}" title="${tr('Ubah nama proyek')}" aria-label="${tr('Ubah nama proyek')}">${ikon('editNama')}</button>
              <button type="button" class="ft-proyek-ikon ft-proyek-hapus${konf ? ' konf' : ''}" data-ft-hapus-proyek="${esc(p.id)}"
                aria-label="${esc(konf ? tr('Konfirmasi hapus proyek') : tr('Hapus proyek'))}"
                title="${esc(konf ? tr('Ketuk lagi untuk menghapus') : tr('Hapus proyek'))}">
                ${konf ? tr('Hapus?') : ikon('hapus')}
              </button>
            </div>
          </article>`;
        }).join('')}
      </div>` : `<div class="ft-kosong">
        ${ikon('proyek')}
        <p>${q ? tr('Tidak ada proyek yang cocok dengan pencarian.') : tr('Belum ada proyek tersimpan. Buka foto pertama untuk mulai mengedit.')}</p>
      </div>`}
    </div>
  </section>`;
}

function renderPanduanCropHtml(mode) {
  if (mode === '4x4') {
    return `<svg class="ft-guide-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
      <line x1="25" y1="0" x2="25" y2="100"/><line x1="50" y1="0" x2="50" y2="100"/><line x1="75" y1="0" x2="75" y2="100"/>
      <line x1="0" y1="25" x2="100" y2="25"/><line x1="0" y1="50" x2="100" y2="50"/><line x1="0" y1="75" x2="100" y2="75"/>
    </svg>`;
  }
  if (mode === 'golden') {
    return `<svg class="ft-guide-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
      <line x1="38.2" y1="0" x2="38.2" y2="100"/><line x1="61.8" y1="0" x2="61.8" y2="100"/>
      <line x1="0" y1="38.2" x2="100" y2="38.2"/><line x1="0" y1="61.8" x2="100" y2="61.8"/>
    </svg>`;
  }
  if (mode === 'spiral') {
    return `<svg class="ft-guide-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
      <line x1="61.8" y1="0" x2="61.8" y2="100"/><line x1="61.8" y1="61.8" x2="100" y2="61.8"/>
      <line x1="76.4" y1="61.8" x2="76.4" y2="100"/>
      <path d="M 0 100 A 61.8 61.8 0 0 1 61.8 38.2 A 38.2 38.2 0 0 1 100 76.4 A 23.6 23.6 0 0 1 76.4 100 A 14.6 14.6 0 0 1 61.8 85.4 A 9 9 0 0 1 70.8 76.4"/>
    </svg>`;
  }
  if (mode === 'diagonal') {
    return `<svg class="ft-guide-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
      <line x1="0" y1="0" x2="100" y2="100"/><line x1="100" y1="0" x2="0" y2="100"/>
      <line x1="50" y1="0" x2="50" y2="100"/><line x1="0" y1="50" x2="100" y2="50"/>
    </svg>`;
  }
  if (mode === 'safe') {
    return `<svg class="ft-guide-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
      <rect class="safe" x="8" y="14" width="84" height="68" rx="2"/>
      <line x1="50" y1="14" x2="50" y2="82"/><line x1="8" y1="48" x2="92" y2="48"/>
    </svg>`;
  }
  return '<span class="ft-grid-v g1"></span><span class="ft-grid-v g2"></span><span class="ft-grid-h g1"></span><span class="ft-grid-h g2"></span>';
}

function hitungGarisKeystone(ks) {
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const { tl, tr: trP, br, bl } = ks;
  const pts = `${tl[0] * 100},${tl[1] * 100} ${trP[0] * 100},${trP[1] * 100} ${br[0] * 100},${br[1] * 100} ${bl[0] * 100},${bl[1] * 100}`;
  const garis = [];
  for (const t of [1 / 3, 2 / 3]) {
    const a = lerp(tl, trP, t), b = lerp(bl, br, t);
    const c = lerp(tl, bl, t), d = lerp(trP, br, t);
    garis.push([a[0] * 100, a[1] * 100, b[0] * 100, b[1] * 100]);
    garis.push([c[0] * 100, c[1] * 100, d[0] * 100, d[1] * 100]);
  }
  return { pts, garis };
}

function renderOverlayKeystoneHtml(ks) {
  const k = ks || keystoneAwal();
  const { pts, garis } = hitungGarisKeystone(k);
  return `<div class="ft-ks-overlay" id="ft-ks-overlay">
    <svg class="ft-ks-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
      <polygon class="ft-ks-poly" id="ft-ks-poly" points="${pts}"/>
      ${garis.map((g, i) => `<line class="ft-ks-grid" data-ft-ks-g="${i}" x1="${g[0]}" y1="${g[1]}" x2="${g[2]}" y2="${g[3]}"/>`).join('')}
    </svg>
    ${['tl', 'tr', 'br', 'bl'].map(id => `<button type="button" class="ft-ks-pt" data-ft-ks-pt="${id}"
      style="left:${k[id][0] * 100}%;top:${k[id][1] * 100}%" aria-label="${tr('Sudut')} ${id.toUpperCase()}"></button>`).join('')}
  </div>`;
}

function segarkanOverlayKeystone() {
  const ov = document.getElementById('ft-ks-overlay');
  if (!ov || !sesi) return;
  const k = sesi.resep.keystone || keystoneAwal();
  const { pts, garis } = hitungGarisKeystone(k);
  const poly = document.getElementById('ft-ks-poly');
  if (poly) poly.setAttribute('points', pts);
  garis.forEach((g, i) => {
    const ln = ov.querySelector(`[data-ft-ks-g="${i}"]`);
    if (ln) {
      ln.setAttribute('x1', String(g[0])); ln.setAttribute('y1', String(g[1]));
      ln.setAttribute('x2', String(g[2])); ln.setAttribute('y2', String(g[3]));
    }
  });
  for (const id of ['tl', 'tr', 'br', 'bl']) {
    const pt = ov.querySelector(`[data-ft-ks-pt="${id}"]`);
    if (pt) {
      pt.style.left = `${k[id][0] * 100}%`;
      pt.style.top = `${k[id][1] * 100}%`;
    }
  }
}

function renderPanelPotong() {
  const r = sesi.resep;
  if (uiPro.modeKeystone) {
    return `<div class="ft-panel-isi">
      <div class="ft-baris-cepat">
        <button type="button" class="ft-tombol-mini on" data-ft-crop-aksi="keystone-terapkan">${ikon('centang')}<span>${tr('Terapkan 4-Sudut')}</span></button>
        <button type="button" class="ft-tombol-mini" data-ft-crop-aksi="keystone-reset">${ikon('reset')}<span>${tr('Reset Sudut')}</span></button>
        <button type="button" class="ft-tombol-mini" data-ft-crop-aksi="keystone-batal">${ikon('tutup')}<span>${tr('Batal')}</span></button>
      </div>
      <p class="ft-catatan-kecil">${tr('Seret 4 titik biru ke sudut kertas atau objek miring untuk meluruskannya.')}</p>
    </div>`;
  }
  const sub = paramAktif.crop || 'lurus';
  const lensa = r.lensa || { distorsi: 0, defringe: 0 };
  const subDef = {
    lurus:       { label: tr('Luruskan'),       min: -45, max: 45, step: 0.5, val: r.lurus,       unit: '°', attr: 'data-ft-slider="lurus"' },
    perspektifH: { label: tr('Perspektif H'),   min: -30, max: 30, step: 1,   val: r.perspektifH, unit: '',  attr: 'data-ft-slider="perspektifH"' },
    perspektifV: { label: tr('Perspektif V'),   min: -30, max: 30, step: 1,   val: r.perspektifV, unit: '',  attr: 'data-ft-slider="perspektifV"' },
    distorsi:    { label: tr('Distorsi Lensa'), min: -50, max: 50, step: 1,   val: lensa.distorsi, unit: '', attr: 'data-ft-lensa="distorsi"' },
    defringe:    { label: tr('Defringe'),       min: 0,   max: 100, step: 1,  val: lensa.defringe, unit: '%', attr: 'data-ft-lensa="defringe"' },
  }[sub];
  const ksAktif = adaKeystoneAktif(r.keystone);
  const scanAktif = r.efek?.scanDokumen && r.efek.scanDokumen !== 'tanpa';

  return `<div class="ft-panel-isi">
    <div class="ft-baris-cepat">
      <button type="button" class="ft-tombol-mini" data-ft-crop-aksi="rot-kiri" aria-label="${tr('Putar kiri 90°')}">${ikon('rotKiri')}<span>-90°</span></button>
      <button type="button" class="ft-tombol-mini" data-ft-crop-aksi="rot-kanan" aria-label="${tr('Putar kanan 90°')}">${ikon('rotKanan')}<span>+90°</span></button>
      <button type="button" class="ft-tombol-mini${r.balikH ? ' on' : ''}" data-ft-crop-aksi="balik-h" aria-pressed="${r.balikH}">${ikon('balikH')}<span>${tr('Balik H')}</span></button>
      <button type="button" class="ft-tombol-mini${r.balikV ? ' on' : ''}" data-ft-crop-aksi="balik-v" aria-pressed="${r.balikV}">${ikon('balikV')}<span>${tr('Balik V')}</span></button>
      <button type="button" class="ft-tombol-mini" data-ft-crop-aksi="auto-lurus" title="${tr('Deteksi horizon & luruskan otomatis')}">${ikon('auto')}<span>${tr('Auto Lurus')}</span></button>
      <button type="button" class="ft-tombol-mini" data-ft-crop-aksi="smart-crop" title="${tr('Potong otomatis mengikuti posisi wajah/objek utama')}">${ikon('efek')}<span>${tr('Smart Crop AI')}</span></button>
      <button type="button" class="ft-tombol-mini${ksAktif ? ' on' : ''}" data-ft-crop-aksi="keystone" title="${tr('Koreksi perspektif 4-sudut')}">${ikon('potong')}<span>${tr('4-Sudut')}</span></button>
      <button type="button" class="ft-tombol-mini${scanAktif ? ' on' : ''}" data-ft-crop-aksi="scan-dok" title="${tr('Pindai dokumen anti-bayangan')}">${ikon('auto')}<span>${tr('Pindai')}</span></button>
      ${scanAktif && !sesi.modeCatatan ? `<button type="button" class="ft-tombol-mini on" data-ft-aksi="kirim-catatan" title="${tr('Kirim langsung ke Catatan Hara')}">${ikon('catatan')}<span>${tr('Ke Catatan')}</span></button>` : ''}
      <button type="button" class="ft-tombol-mini" data-ft-crop-aksi="reset-crop">${ikon('reset')}<span>${tr('Reset')}</span></button>
    </div>

    <div class="ft-strip-chip" role="group" aria-label="${tr('Rasio potong')}">
      ${RASIO_CROP.map(x => `<button type="button" class="ft-chip${r.crop.rasio === x.id ? ' on' : ''}" data-ft-rasio="${x.id}">${tr(x.label)}</button>`).join('')}
      <span class="ft-pemisah"></span>
      ${PANDUAN_KOMPOSISI.map(g => `<button type="button" class="ft-chip${uiPro.panduanCrop === g.id ? ' on' : ''}" data-ft-panduan="${g.id}" title="${tr('Pemandu komposisi')}">${tr(g.label)}</button>`).join('')}
    </div>

    <div class="ft-slider-grup">
      <div class="ft-param-strip">
        ${[
          { id: 'lurus',       label: 'Luruskan',       aktif: r.lurus !== 0 },
          { id: 'perspektifH', label: 'Perspektif H',   aktif: r.perspektifH !== 0 },
          { id: 'perspektifV', label: 'Perspektif V',   aktif: r.perspektifV !== 0 },
          { id: 'distorsi',    label: 'Distorsi Lensa', aktif: (lensa.distorsi || 0) !== 0 },
          { id: 'defringe',    label: 'Defringe',       aktif: (lensa.defringe || 0) > 0 },
        ].map(p => `<button type="button" class="ft-pill${sub === p.id ? ' on' : ''}${p.aktif ? ' berubah' : ''}" data-ft-crop-sub="${p.id}">${tr(p.label)}</button>`).join('')}
        <button type="button" class="ft-nilai-reset" data-ft-reset-param="${sub}" title="${tr('Ketuk untuk reset ke 0')}">
          <span data-ft-slider-val>${subDef.val > 0 && sub !== 'defringe' ? '+' : ''}${subDef.val}${subDef.unit}</span>
        </button>
      </div>
      <input class="ft-slider" type="range" ${subDef.attr}
        min="${subDef.min}" max="${subDef.max}" step="${subDef.step}" value="${subDef.val}"
        aria-label="${esc(subDef.label)}">
    </div>
  </div>`;
}

function renderPanelPreset() {
  const r = sesi.resep;
  const semua = semuaPreset();
  const favSet = new Set(daftarFavoritPreset());
  const modeLut = grupPresetAktif === 'lut';
  const daftarLutAktif = modeLut ? daftarLut() : [];

  let saring = [];
  if (!modeLut) {
    if (grupPresetAktif === 'semua') {
      /* Urutkan: Asli paling kiri, lalu preset Favorit, lalu sisanya */
      const favItem = semua.filter(p => p.id !== 'asli' && favSet.has(p.id));
      const lain = semua.filter(p => p.id !== 'asli' && !favSet.has(p.id));
      saring = [semua[0], ...favItem, ...lain];
    } else if (grupPresetAktif === 'favorit') {
      saring = semua.filter(p => favSet.has(p.id));
    } else if (grupPresetAktif === 'kustom') {
      saring = semua.filter(p => p.kustom);
    } else {
      saring = [semua[0], ...semua.filter(p => p.grup === grupPresetAktif)];
    }
  }

  const pakaiPreset = r.presetId && r.presetId !== 'asli';
  const pakaiLut = !!r.lutId;

  return `<div class="ft-panel-isi">
    <div class="ft-strip-chip ft-preset-grup-bar">
      ${GRUP_PRESET.map(g => `<button type="button" class="ft-chip${grupPresetAktif === g.id ? ' on' : ''}" data-ft-preset-grup="${g.id}">${g.id === 'favorit' ? `${ikon('bintangPenuh')} ` : ''}${tr(g.label)}</button>`).join('')}
      <button type="button" class="ft-chip ft-chip-aksen" data-ft-aksi="simpan-preset">${ikon('tambah')} ${tr('Simpan')}</button>
      <button type="button" class="ft-chip" data-ft-aksi="impor-lut" title="${tr('Impor 3D LUT (.CUBE)')}">${ikon('lut')} ${tr('Impor .CUBE')}</button>
      <button type="button" class="ft-chip" data-ft-aksi="ekspor-preset" title="${tr('Ekspor preset kustom (.json)')}">${ikon('ekspor')} ${tr('Ekspor')}</button>
      <button type="button" class="ft-chip" data-ft-aksi="impor-preset" title="${tr('Impor preset kustom (.json)')}">${ikon('impor')} ${tr('Impor')}</button>
    </div>

    ${modeLut ? (pakaiLut ? `<div class="ft-intensitas-bar">
      <span>${tr('Intensitas LUT')}</span>
      <input class="ft-slider" type="range" data-ft-slider="lutIntensitas" min="0" max="100" step="1" value="${r.lutIntensitas}" aria-label="${tr('Intensitas LUT')}">
      <strong data-ft-slider-val>${r.lutIntensitas}%</strong>
    </div>` : '') : (pakaiPreset ? `<div class="ft-intensitas-bar">
      <span>${tr('Intensitas')}</span>
      <input class="ft-slider" type="range" data-ft-slider="presetIntensitas" min="0" max="100" step="1" value="${r.presetIntensitas}" aria-label="${tr('Intensitas filter')}">
      <strong data-ft-slider-val>${r.presetIntensitas}%</strong>
    </div>` : '')}

    ${modeLut ? `<div class="ft-lut-strip">
      <div class="ft-lut-kartu${!r.lutId ? ' on' : ''}">
        <button type="button" class="ft-lut-btn" data-ft-lut="">${ikon('lut')}<span><b>${tr('Tanpa LUT')}</b><small>${tr('Warna normal')}</small></span></button>
      </div>
      ${daftarLutAktif.map(l => `<div class="ft-lut-kartu${r.lutId === l.id ? ' on' : ''}">
        <button type="button" class="ft-lut-btn" data-ft-lut="${esc(l.id)}">${ikon('lut')}<span><b>${esc(l.nama)}</b><small>${l.ukuran}³ LUT</small></span></button>
        <button type="button" class="ft-lut-x" data-ft-hapus-lut="${esc(l.id)}" aria-label="${tr('Hapus LUT')}">${ikon('tutup')}</button>
      </div>`).join('')}
      ${!daftarLutAktif.length ? `<p class="ft-kosong-mini">${tr('Belum ada 3D LUT. Ketuk Impor .CUBE untuk memuat LUT dari Lightroom/DaVinci.')}</p>` : ''}
    </div>` : `<div class="ft-preset-strip">
      ${saring.length ? saring.map(p => {
        const aktif = r.presetId === p.id;
        const fav = favSet.has(p.id);
        const cached = cacheThumbPreset.get(p.id) || '';
        return `<div class="ft-preset-item${aktif ? ' on' : ''}">
          <button type="button" class="ft-preset-btn" data-ft-preset="${esc(p.id)}" aria-pressed="${aktif}">
            <span class="ft-preset-img-wrap">
              <img class="ft-preset-img" data-ft-preset-thumb="${esc(p.id)}"${cached ? ` src="${cached}"` : ''} alt="">
            </span>
            <span class="ft-preset-nama">${esc(p.kustom ? p.nama : tr(p.nama))}</span>
          </button>
          ${p.id !== 'asli' ? `<button type="button" class="ft-preset-fav${fav ? ' on' : ''}" data-ft-fav-preset="${esc(p.id)}" aria-pressed="${fav}" aria-label="${tr(fav ? 'Hapus dari favorit' : 'Simpan ke favorit')}" title="${tr(fav ? 'Hapus dari favorit' : 'Simpan ke favorit')}">${ikon(fav ? 'bintangPenuh' : 'bintang')}</button>` : ''}
          ${p.kustom ? `<button type="button" class="ft-preset-x" data-ft-hapus-preset="${esc(p.id)}" aria-label="${tr('Hapus preset')}">${ikon('tutup')}</button>` : ''}
        </div>`;
      }).join('') : `<p class="ft-kosong-mini">${grupPresetAktif === 'favorit'
        ? tr('Belum ada filter favorit. Ketuk ikon bintang pada filter untuk menyematkannya.')
        : tr('Belum ada preset kustom. Atur cahaya/warna lalu ketuk Simpan.')}</p>`}
    </div>`}
  </div>`;
}

function formatNilaiParam(id, val) {
  if (id === 'sharpenRadius') return `${(val / 10).toFixed(1)} px`;
  if (id === 'sharpenMask') return `${val}%`;
  return `${val > 0 ? '+' : ''}${val}`;
}

function renderPanelSliderTab(namaTab) {
  const daftar = PARAM_TAB[namaTab] || [];
  const aktifId = paramAktif[namaTab] || daftar[0]?.id;
  const def = daftar.find(x => x.id === aktifId) || daftar[0];
  const [min, max] = BATAS_ATUR[def.id] || [-100, 100];
  const val = sesi.resep[def.id] ?? (def.id === 'sharpenRadius' ? 10 : 0);

  return `<div class="ft-panel-isi">
    <div class="ft-param-strip">
      ${namaTab === 'cahaya' ? `<button type="button" class="ft-pill ft-pill-auto" data-ft-aksi="auto-cahaya">${ikon('auto')} ${tr('Auto')}</button>` : ''}
      ${namaTab === 'warna' ? `<button type="button" class="ft-pill ft-pill-auto${uiPro.pipetWbAktif ? ' on' : ''}" data-ft-aksi="pipet-wb" aria-pressed="${uiPro.pipetWbAktif}" title="${tr('Ketuk area putih/abu-abu di foto untuk kalibrasi White Balance')}">${ikon('pipet')} ${tr(uiPro.pipetWbAktif ? 'Ketuk foto…' : 'Pipet WB')}</button>
      <button type="button" class="ft-pill ft-pill-auto${uiPro.inspektorAktif ? ' on' : ''}" data-ft-aksi="inspektor" aria-pressed="${uiPro.inspektorAktif}" title="${tr('Inspektor Warna (HEX / RGB / HSL)')}">${ikon('inspektor')} ${tr('Inspektor')}</button>
      <button type="button" class="ft-pill ft-pill-auto${sesi.resep.efek?.matchStat ? ' on' : ''}" data-ft-aksi="match-color" title="${tr('Tiru mood warna dari foto referensi (Reinhard Lab)')}">${ikon('warna')} ${tr('Match Color')}</button>
      ${sesi.resep.efek?.matchStat ? `<button type="button" class="ft-chip ft-chip-bahaya" data-ft-aksi="hapus-match" title="${tr('Hapus Match Color')}">${ikon('tutup')}</button>` : ''}` : ''}
      ${daftar.map(p => {
        const fb = p.id === 'sharpenRadius' ? 10 : 0;
        const v = sesi.resep[p.id] ?? fb;
        return `<button type="button" class="ft-pill${p.id === def.id ? ' on' : ''}${v !== fb ? ' berubah' : ''}" data-ft-param="${p.id}" aria-pressed="${p.id === def.id}">${tr(p.label)}</button>`;
      }).join('')}
    </div>
    <div class="ft-slider-grup">
      <div class="ft-slider-kepala">
        <span class="ft-slider-nama">${tr(def.label)}</span>
        <button type="button" class="ft-nilai-reset" data-ft-reset-param="${def.id}" title="${tr('Ketuk untuk reset ke 0')}">
          <span data-ft-slider-val>${formatNilaiParam(def.id, val)}</span>
        </button>
      </div>
      <input class="ft-slider${def.kelas ? ' ' + def.kelas : ''}" type="range" data-ft-slider="${def.id}"
        min="${min}" max="${max}" step="1" value="${val}"
        aria-label="${esc(tr(def.label))}">
    </div>
    ${namaTab === 'warna' && sesi.resep.efek?.matchStat ? `<div class="ft-intensitas-bar">
      <span>${tr('Kekuatan Match Color')}</span>
      <input class="ft-slider" type="range" data-ft-efek-sl="matchKuat" min="0" max="100" step="1" value="${sesi.resep.efek.matchKuat}">
      <strong data-ft-val-mkuat>${sesi.resep.efek.matchKuat}%</strong>
    </div>` : ''}
  </div>`;
}

function renderPanelAktif() {
  if (tabAktif === 'crop') return renderPanelPotong();
  if (tabAktif === 'preset') return renderPanelPreset();
  if (tabAktif === 'hsl') return renderPanelHsl(sesi.resep, uiPro);
  if (tabAktif === 'kurva') return renderPanelKurva(sesi.resep, uiPro);
  if (tabAktif === 'efek') return renderPanelEfek(sesi.resep, uiPro);
  if (tabAktif === 'masker') return renderPanelMasker(sesi.resep, uiPro);
  if (tabAktif === 'retouch') return renderPanelRetouch(sesi.resep, uiPro);
  if (tabAktif === 'lapisan') return renderPanelLapisan(sesi.resep, uiPro);
  if (tabAktif === 'teks') return renderPanelTeks(sesi.resep, uiPro);
  if (tabAktif === 'coret') return renderPanelCoret(sesi.resep, uiPro);
  if (tabAktif === 'bingkai') return renderPanelBingkai(sesi.resep);
  return renderPanelSliderTab(tabAktif);
}

function renderEditorHtml() {
  const sedangCrop = tabAktif === 'crop';
  const sedangGambar = tabAktif === 'coret' || tabAktif === 'retouch' || tabAktif === 'masker';
  const sedangTeks = tabAktif === 'teks' || tabAktif === 'lapisan';
  const petaTab = tabAktifBerisiEdit(sesi.resep);
  const adaEdit = Object.values(petaTab).some(Boolean);
  const tabDef = TAB_ALAT.find(t => t.id === tabAktif) || TAB_ALAT[0];
  const tabBerubah = !!petaTab[tabAktif];

  return `<section class="ft-studio" data-ft-drop>
    <header class="ft-topbar">
      <div class="ft-topbar-kiri">
        <button type="button" class="ft-btn-ikon" data-ft-aksi="proyek" title="${tr('Proyek & Buka foto lain')}" aria-label="${tr('Proyek & Buka foto lain')}">${ikon('proyek')}</button>
        <button type="button" class="ft-btn-ikon" data-ft-aksi="undo" ${sesi.riwayat.bisaUndo() ? '' : 'disabled'} title="${tr('Urungkan (Ctrl+Z)')}" aria-label="${tr('Urungkan')}">${ikon('undo')}</button>
        <button type="button" class="ft-btn-ikon" data-ft-aksi="redo" ${sesi.riwayat.bisaRedo() ? '' : 'disabled'} title="${tr('Ulangi (Ctrl+Shift+Z)')}" aria-label="${tr('Ulangi')}">${ikon('redo')}</button>
      </div>
      <div class="ft-topbar-kanan">
        <button type="button" class="ft-btn-ikon${modeSplit ? ' on' : ''}" data-ft-aksi="split" ${sedangCrop ? 'disabled' : ''} title="${tr('Bandingkan Sebelum/Sesudah')}" aria-label="${tr('Bandingkan Sebelum/Sesudah')}" aria-pressed="${modeSplit}">${ikon('banding')}</button>
        <button type="button" class="ft-btn-ikon${uiPro.tampilClipping ? ' on' : ''}" data-ft-aksi="clipping" title="${tr('Peringatan Clipping (Zebra)')}" aria-label="${tr('Peringatan Clipping (Zebra)')}" aria-pressed="${uiPro.tampilClipping}">${ikon('zebra')}</button>
        <button type="button" class="ft-btn-ikon${tampilHistogram ? ' on' : ''}" data-ft-aksi="histogram" title="${tr('Histogram / Parade / Waveform')}" aria-label="${tr('Histogram / Parade / Waveform')}" aria-pressed="${tampilHistogram}">${ikon('hist')}</button>
        <div class="ft-menu-wrap">
          <button type="button" class="ft-btn-ikon${menuAksiTerbuka ? ' on' : ''}" data-ft-aksi="menu" title="${tr('Opsi lainnya')}" aria-label="${tr('Opsi lainnya')}" aria-expanded="${menuAksiTerbuka}">${ikon('lebih')}</button>
          ${menuAksiTerbuka ? `<div class="ft-menu-pop" role="menu">
            <button type="button" role="menuitem" data-ft-aksi="riwayat-snap">${ikon('proyek')} ${tr('Riwayat & Snapshot A–D')}</button>
            <button type="button" role="menuitem" data-ft-aksi="salin-resep">${ikon('salin')} ${tr('Salin setelan edit')}</button>
            <button type="button" role="menuitem" data-ft-aksi="tempel-resep" ${adaResepTersalin() ? '' : 'disabled'}>${ikon('tempel')} ${tr('Tempel setelan edit')}</button>
            <button type="button" role="menuitem" data-ft-aksi="simpan-snap-a">${ikon('salin')} ${tr('Simpan Snapshot A')}</button>
            ${uiPro.snapshotA ? `<button type="button" role="menuitem" data-ft-aksi="toggle-snap-a">${ikon('banding')} ${tr(uiPro.lihatSnapA ? 'Kembali ke Editan B' : 'Banding A / B')}</button>
            <button type="button" role="menuitem" data-ft-aksi="pulih-snap-a">${ikon('undo')} ${tr('Pulihkan Snapshot A')}</button>` : ''}
            <button type="button" role="menuitem" data-ft-aksi="pas-foto">${ikon('kamera')} ${tr('Pembuat Pas Foto')}</button>
            <button type="button" role="menuitem" data-ft-aksi="carousel">${ikon('kolase')} ${tr('Pemecah Carousel')}</button>
            <button type="button" role="menuitem" data-ft-aksi="stitcher">${ikon('kolase')} ${tr('Gabung Panjang')}</button>
            <button type="button" role="menuitem" data-ft-aksi="motion-lab">${ikon('gerak')} ${tr('Motion & 3D Lab')}</button>
            <button type="button" role="menuitem" data-ft-aksi="studio-pro-f10">${ikon('inspektor')} ${tr('Studio Pro Lab')}</button>
            <button type="button" role="menuitem" data-ft-aksi="pusat-ai">${ikon('efek')} ${tr('Pusat Model AI')}</button>
            ${!sesi.modeCatatan ? `<button type="button" role="menuitem" data-ft-aksi="kirim-catatan">${ikon('catatan')} ${tr('Kirim ke Catatan')}</button>` : ''}
            <button type="button" role="menuitem" data-ft-aksi="batch">${ikon('batch')} ${tr('Batch Edit')}</button>
            <button type="button" role="menuitem" data-ft-aksi="kolase">${ikon('kolase')} ${tr('Buat Kolase')}</button>
            <button type="button" role="menuitem" data-ft-aksi="soft-proof-toggle">${ikon('zebra')} ${tr(uiPro.softProofProfil !== 'tanpa' ? 'Matikan Soft Proof CMYK' : 'Soft Proof CMYK')}</button>
            <button type="button" role="menuitem" data-ft-aksi="info-foto">${ikon('info')} ${tr('Info Foto & EXIF')}</button>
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

    <div class="ft-kanvas-area${sedangGambar ? ' mode-coret' : ''}${sedangTeks ? ' mode-teks' : ''}${(tabAktif === 'warna' && (uiPro.pipetWbAktif || uiPro.pcPipet)) || uiPro.inspektorAktif || (tabAktif === 'masker' && uiPro.maskerPipetWarna) ? ' mode-pipet' : ''}" id="ft-viewport">
      ${tampilHistogram ? `<div class="ft-scope-wrap" id="ft-scope-wrap">
        <div class="ft-scope-head">
          <button type="button" class="ft-scope-mode-btn" data-ft-aksi="scope-mode" title="${tr('Ketuk untuk ganti mode grafik')}">${tr(
            uiPro.scopeMode === 'parade' ? 'RGB Parade'
              : (uiPro.scopeMode === 'waveform' ? 'Waveform'
                : (uiPro.scopeMode === 'vectorscope' ? 'Vectorscope'
                  : (uiPro.scopeMode === 'falsecolor' ? 'False Color' : 'Histogram')))
          )}</button>
        </div>
        <canvas id="ft-hist" class="ft-hist" data-ft-aksi="scope-mode" width="168" height="68" aria-label="${tr('Histogram RGB')}"></canvas>
      </div>` : ''}
      ${uiPro.inspektorAktif ? `<div class="ft-inspektor-kartu" id="ft-inspektor-warna">
        <span class="ft-inspektor-swatch" style="background:${uiPro.inspektorWarna ? uiPro.inspektorWarna.hex : 'rgba(255,255,255,.15)'}"></span>
        <div class="ft-inspektor-info">
          <strong>${uiPro.inspektorWarna ? uiPro.inspektorWarna.hex : tr('Ketuk foto…')}</strong>
          <small>${uiPro.inspektorWarna ? `${uiPro.inspektorWarna.rgbTeks} · ${uiPro.inspektorWarna.hslTeks}` : tr('Inspektor Warna (HEX / RGB / HSL)')}</small>
        </div>
        ${uiPro.inspektorWarna ? `<button type="button" class="ft-inspektor-salin" data-ft-aksi="salin-hex">${tr('Salin')}</button>` : ''}
      </div>` : ''}
      ${uiPro.softProofProfil !== 'tanpa' ? `<div class="ft-inspektor-kartu" id="ft-softproof-bar" style="bottom:52px;z-index:16;gap:6px;flex-wrap:wrap;justify-content:center;max-width:94%">
        <strong style="font-size:11px;letter-spacing:.03em">CMYK</strong>
        ${PROFIL_CETAK_CMYK.filter(p => p.id !== 'tanpa').map(p => `<button type="button" class="ft-inspektor-salin" style="${uiPro.softProofProfil === p.id ? 'background:#a78bfa;color:#0b0e14;font-weight:700' : ''}" data-ft-aksi="soft-proof-profil" data-ft-sp-id="${p.id}">${tr(p.nama)}</button>`).join('')}
        <button type="button" class="ft-inspektor-salin" style="${uiPro.tampilGamut ? 'background:#00e5ff;color:#081018;font-weight:700' : ''}" data-ft-aksi="soft-proof-gamut">${tr('Gamut')}</button>
        <small id="ft-sp-oog" style="font-size:11px;opacity:.88">${(uiPro.softProofOog || 0).toFixed(1)}% OOG</small>
        <button type="button" class="ft-inspektor-salin" data-ft-aksi="soft-proof-tutup" aria-label="${tr('Tutup')}">×</button>
      </div>` : ''}
      <span id="ft-badge-asli" class="ft-badge-asli" hidden>${tr('ASLI')}</span>

      <div class="ft-kanvas-bingkai" id="ft-bingkai">
        <canvas id="ft-kanvas" class="ft-kanvas"></canvas>
        <canvas id="ft-kanvas-asli" class="ft-kanvas ft-kanvas-asli" hidden style="display:none"></canvas>

        <span id="ft-snap-x" class="ft-snap-garis x" hidden></span>
        <span id="ft-snap-y" class="ft-snap-garis y" hidden></span>
        <span id="ft-clone-target" class="ft-clone-target" hidden style="display:none" title="${tr('Titik sumber Clone Stamp')}">${ikon('target')}</span>

        <div id="ft-sel-box" class="ft-sel-box" hidden style="display:none">
          <button type="button" class="ft-sel-peg putar" data-ft-sel-peg="putar" aria-label="${tr('Putar item')}" title="${tr('Putar item')}">${ikon('rotKanan')}</button>
          <button type="button" class="ft-sel-peg hapus" data-ft-sel-peg="hapus" aria-label="${tr('Hapus item')}" title="${tr('Hapus item')}">${ikon('tutup')}</button>
          <button type="button" class="ft-sel-peg skala" data-ft-sel-peg="skala" aria-label="${tr('Ubah ukuran item')}" title="${tr('Ubah ukuran item')}">⤢</button>
        </div>
        <span id="ft-kuas-preview" class="ft-kuas-preview" hidden style="display:none" aria-hidden="true"></span>

        <div id="ft-split-garis" class="ft-split-garis" hidden style="display:none">
          <span class="ft-split-label kiri">${tr('Sebelum')}</span>
          <span class="ft-split-label kanan">${tr('Sesudah')}</span>
          <span class="ft-split-pegangan" data-ft-split-drag aria-label="${tr('Geser perbandingan')}">↔</span>
        </div>

        ${sedangCrop && uiPro.modeKeystone ? renderOverlayKeystoneHtml(sesi.resep.keystone) : ''}
        ${sedangCrop && !uiPro.modeKeystone ? `<div class="ft-crop-lapis" id="ft-crop-lapis">
          <div class="ft-crop-kotak" id="ft-crop-kotak" data-ft-crop-peg="move">
            ${renderPanduanCropHtml(uiPro.panduanCrop)}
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
      <div class="ft-panel-bar">
        <span class="ft-panel-judul">${ikon(tabDef.ikon)}<span>${tr(tabDef.label)}</span></span>
        <button type="button" id="ft-reset-tab-btn" class="ft-btn-reset-tab" data-ft-aksi="reset-tab"
          ${tabBerubah ? '' : 'hidden style="display:none"'} aria-label="${esc(tr('Reset') + ' ' + tr(tabDef.label))}">
          ${ikon('reset')}<span>${tr('Reset')} ${tr(tabDef.label)}</span>
        </button>
      </div>
      <div class="ft-panel" id="ft-panel">${renderPanelAktif()}</div>
      <div class="ft-tabs-wrap" id="ft-tabs-wrap">
        <nav class="ft-tabs" id="ft-tabs" role="tablist" aria-label="${tr('Kategori alat edit')}">
          ${TAB_ALAT.map(t => `<button type="button" class="ft-tab${tabAktif === t.id ? ' on' : ''}${petaTab[t.id] ? ' berubah' : ''}" role="tab"
            aria-selected="${tabAktif === t.id}" data-ft-tab="${t.id}">
            <span class="ft-tab-ico-wrap">${ikon(t.ikon)}<i class="ft-tab-dot" aria-hidden="true"></i></span>
            <span>${tr(t.label)}</span>
          </button>`).join('')}
        </nav>
      </div>
    </footer>
  </section>`;
}

export function fotoView() {
  inisialisasiFontKustom();
  return `<div class="ft-root" id="ft-root">
    <input type="file" id="ft-file-input" accept="${EKSTENSI_PRO_ACCEPT}" hidden>
    <input type="file" id="ft-kamera-input" accept="image/*" capture="environment" hidden>
    <input type="file" id="ft-overlay-input" accept="image/*" hidden>
    <input type="file" id="ft-preset-import-input" accept=".json,application/json" hidden>
    <input type="file" id="ft-lut-import-input" accept=".cube,.CUBE,text/plain" hidden>
    <input type="file" id="ft-match-input" accept="image/*" hidden>
    <input type="file" id="ft-font-input" accept=".ttf,.otf,.woff2,.woff" hidden>
    ${sesi ? renderEditorHtml() : renderBerandaHtml()}
  </div>`;
}

/* Gulir HANYA bilah #ft-tabs agar tab aktif nyaman terlihat — TANPA scrollIntoView()
   yang pada WebView Android ikut menggeser ancestor .ft-studio ke kiri! */
function gulirTabAktifDalamNav(nav, tabEl) {
  if (!nav || !tabEl) return;
  const maxScroll = Math.max(0, nav.scrollWidth - nav.clientWidth);
  if (maxScroll <= 0) return;
  const target = Math.max(0, Math.min(maxScroll,
    tabEl.offsetLeft - (nav.clientWidth - tabEl.offsetWidth) * 0.5
  ));
  if (typeof nav.scrollTo === 'function') {
    try { nav.scrollTo({ left: target, behavior: 'smooth' }); } catch { nav.scrollLeft = target; }
  } else {
    nav.scrollLeft = target;
  }
}

function gambarUlangLayar() {
  const root = akarEl();
  if (!root) return;
  const navLama = document.getElementById('ft-tabs');
  const scrollTabsLama = navLama ? navLama.scrollLeft : 0;
  const inputHtml = `<input type="file" id="ft-file-input" accept="${EKSTENSI_PRO_ACCEPT}" hidden>`
    + '<input type="file" id="ft-kamera-input" accept="image/*" capture="environment" hidden>'
    + '<input type="file" id="ft-overlay-input" accept="image/*" hidden>'
    + '<input type="file" id="ft-preset-import-input" accept=".json,application/json" hidden>'
    + '<input type="file" id="ft-lut-import-input" accept=".cube,.CUBE,text/plain" hidden>'
    + '<input type="file" id="ft-match-input" accept="image/*" hidden>'
    + '<input type="file" id="ft-font-input" accept=".ttf,.otf,.woff2,.woff" hidden>';
  root.innerHTML = inputHtml + (sesi ? renderEditorHtml() : renderBerandaHtml());
  if (sesi) {
    terapkanTransformViewport();
    renderKanvasSekarang(false);
    if (tabAktif === 'preset') isiThumbPresetBertahap();
    const navTabs = document.getElementById('ft-tabs');
    if (navTabs) {
      if (scrollTabsLama > 0) navTabs.scrollLeft = scrollTabsLama;
      const tabEl = navTabs.querySelector(`.ft-tab[data-ft-tab="${tabAktif}"]`);
      gulirTabAktifDalamNav(navTabs, tabEl);
      navTabs.addEventListener('scroll', segarkanIndikatorScrollTab, { passive: true });
    }
    segarkanIndikatorScrollTab();
  }
}

function gambarUlangPanelSaja() {
  const panel = document.getElementById('ft-panel');
  if (!panel || !sesi) return;
  panel.innerHTML = renderPanelAktif();
  if (tabAktif === 'preset') isiThumbPresetBertahap();
  segarkanIndikatorTab();
  segarkanKotakSeleksi();
}

export function segarkanSesudahRender() {
  if (sesi) {
    terapkanTransformViewport();
    renderKanvasSekarang(false);
    if (tabAktif === 'preset') isiThumbPresetBertahap();
    const navTabs = document.getElementById('ft-tabs');
    navTabs?.addEventListener('scroll', segarkanIndikatorScrollTab, { passive: true });
    segarkanIndikatorScrollTab();
  }
}

let urutanBukaFoto = 0;
export function saatMeninggalkanFoto() {
  urutanBukaFoto++;
  tutupDialogFoto();
  menuAksiTerbuka = false;
  clearTimeout(timerTahanAsli);
  clearTimeout(timerDraftPenuh);
  clearTimeout(timerKuasPreview);
  if (sesi && sesi.proyekId && !sesi.modeCatatan) {
    clearTimeout(timerSimpan);
    const thumb = buatThumbDataUrl(sesi.previewThumb, sesi.resep, 240, 0.72);
    P.perbaruiProyek(sesi.proyekId, { resep: sesi.resep, thumb });
  }
}

/* ── Membuka Foto / Proyek ── */

export async function bukaBlobKeStudio(blob, opsi = {}) {
  if (!blob) return false;
  const urutan = ++urutanBukaFoto;
  try {
    const namaAwal = opsi.nama || blob.name || 'foto.jpg';
    const pro = await muatGambarFormatPro(blob, namaAwal);
    const blobSiap = pro.blob || blob;
    if (pro.pesan) toast(tr(pro.pesan));
    const hasil = await muatGambarDariBlob(blobSiap);
    if (urutan !== urutanBukaFoto) {
      if (hasil.url) URL.revokeObjectURL(hasil.url);
      return false;
    }
    lepasSumberSesi();
    const previewThumb = buatSumberPreview(hasil.preview, 220);
    const resepMulai = normalisasiResep(opsi.resep || resepAwal());
    let proyekId = opsi.proyekId || null;

    if (!proyekId && !opsi.modeCatatan) {
      const thumb = buatThumbDataUrl(previewThumb, resepMulai, 240, 0.72);
      const semantik = analisisSemantikFoto(previewThumb);
      const entri = await P.buatProyek({
        nama: opsi.nama || blob.name || tr('Foto baru'),
        blob: blobSiap,
        lebar: hasil.lebar,
        tinggi: hasil.tinggi,
        resep: resepMulai,
        thumb,
        semantik,
      });
      proyekId = entri.id;
    }

    sesi = {
      proyekId,
      nama: namaAwal,
      ukuran: blobSiap.size || blob.size || 0,
      exif: null,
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
    uiPro.pipetWbAktif = false;
    uiPro.pcPipet = false;
    uiPro.pointColorId = resepMulai.efek?.pointColor?.[0]?.id || '';
    const sesiRef = sesi;
    bacaExifDariBlob(blob).then(ex => {
      if (sesi === sesiRef) sesiRef.exif = ex;
    }).catch(() => {});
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
  const urutan = ++urutanBukaFoto;
  const blob = await P.ambilBlobFoto(id);
  if (urutan !== urutanBukaFoto) return false;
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
    const { newNote, openNote } = await import('../notes/model.js?v=20261216024527');
    const { state } = await import('../core/store.js?v=20261216024527');
    const { save } = await import('../core/autosave.js?v=20261216024527');
    const { makeBlock } = await import('../notes/note-model.js?v=20261216024527');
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

/* Helper teks, lapisan, & masker aktif */
function ambilTeksAktif() {
  if (!sesi || !sesi.resep.teks?.length) return null;
  let t = sesi.resep.teks.find(x => x.id === uiPro.teksId);
  if (!t) {
    t = sesi.resep.teks[sesi.resep.teks.length - 1];
    uiPro.teksId = t.id;
  }
  return t;
}

function ambilLapisanAktif() {
  if (!sesi || !sesi.resep.lapisan?.length) return null;
  let l = sesi.resep.lapisan.find(x => x.id === uiPro.lapisanId);
  if (!l) {
    l = sesi.resep.lapisan[sesi.resep.lapisan.length - 1];
    uiPro.lapisanId = l.id;
  }
  return l;
}

function ambilMaskerAktif() {
  if (!sesi || !sesi.resep.masker?.length) return null;
  let m = sesi.resep.masker.find(x => x.id === uiPro.maskerId);
  if (!m) {
    m = sesi.resep.masker[sesi.resep.masker.length - 1];
    uiPro.maskerId = m.id;
  }
  return m;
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

  const dupP = e.target.closest('[data-ft-dup-proyek]');
  if (dupP) {
    P.duplikatProyek(dupP.dataset.ftDupProyek, `(${tr('Salinan')})`).then(baru => {
      if (baru) { toast(tr('Proyek diduplikat')); gambarUlangLayar(); }
    });
    return;
  }

  const namaP = e.target.closest('[data-ft-nama-proyek]');
  if (namaP) {
    ubahNamaProyekId = ubahNamaProyekId === namaP.dataset.ftNamaProyek ? '' : namaP.dataset.ftNamaProyek;
    konfirmasiHapusId = '';
    gambarUlangLayar();
    document.querySelector('[data-ft-rename-input]')?.focus();
    return;
  }

  if (e.target.closest('[data-ft-rename-batal]')) {
    ubahNamaProyekId = '';
    gambarUlangLayar();
    return;
  }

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
      uiPro.pipetWbAktif = false;
      uiPro.pcPipet = false;
      uiPro.maskerPipetWarna = false;
      uiPro.modeKeystone = false;
      if (uiPro.seleksiTerbuka) {
        uiPro.seleksiTerbuka = false;
        bersihkanSeleksiAktif();
      }
      if (tabAktif === 'crop') { modeSplit = false; resetZoomPan(); }
      gambarUlangLayar();
    }
    return;
  }

  /* ── Handler Fase 4 Bagian 2: Efek Optik & Analog (F4.5) ── */
  const efekSub = e.target.closest('[data-ft-efek-sub]');
  if (efekSub && sesi) {
    uiPro.efekSub = efekSub.dataset.ftEfekSub;
    gambarUlangPanelSaja();
    return;
  }
  const efekBokeh = e.target.closest('[data-ft-efek-bokeh]');
  if (efekBokeh && sesi) {
    sesi.resep.efek.bokehJenis = efekBokeh.dataset.ftEfekBokeh;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const efekLeak = e.target.closest('[data-ft-efek-leak]');
  if (efekLeak && sesi) {
    sesi.resep.efek.leakJenis = efekLeak.dataset.ftEfekLeak;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const efekFlare = e.target.closest('[data-ft-efek-flare]');
  if (efekFlare && sesi) {
    sesi.resep.efek.flareJenis = efekFlare.dataset.ftEfekFlare;
    if (sesi.resep.efek.flareJenis !== 'tanpa' && sesi.resep.efek.flareKuat === 0) sesi.resep.efek.flareKuat = 55;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const efekCermin = e.target.closest('[data-ft-efek-cermin]');
  if (efekCermin && sesi) {
    sesi.resep.efek.cermin = efekCermin.dataset.ftEfekCermin;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const efekAnamorf = e.target.closest('[data-ft-efek-anamorf]');
  if (efekAnamorf && sesi) {
    sesi.resep.efek.anamorfWarna = efekAnamorf.dataset.ftEfekAnamorf;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const efekManga = e.target.closest('[data-ft-efek-manga]');
  if (efekManga && sesi) {
    sesi.resep.efek.mangaMode = efekManga.dataset.ftEfekManga;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const efekVisi = e.target.closest('[data-ft-efek-visi]');
  if (efekVisi && sesi) {
    sesi.resep.efek.visiMode = efekVisi.dataset.ftEfekVisi;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  if (e.target.closest('[data-ft-efek-pop]') && sesi) {
    sesi.resep.efek.colorPopAktif = !sesi.resep.efek.colorPopAktif;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const efekPopHue = e.target.closest('[data-ft-efek-pophue]');
  if (efekPopHue && sesi) {
    sesi.resep.efek.colorPopHue = Number(efekPopHue.dataset.ftEfekPophue) || 0;
    sesi.resep.efek.colorPopAktif = true;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const efekGaya = e.target.closest('[data-ft-efek-gaya]');
  if (efekGaya && sesi) {
    sesi.resep.efek.gayaJenis = efekGaya.dataset.ftEfekGaya;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const efekScan = e.target.closest('[data-ft-efek-scan]');
  if (efekScan && sesi) {
    sesi.resep.efek.scanDokumen = efekScan.dataset.ftEfekScan;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  /* ── F6.20: AI Subjek & Latar (On-Demand ONNX RMBG-1.4 + Cadangan Instan) ── */
  const aiSubjekBtn = e.target.closest('[data-ft-ai-subjek]');
  if (aiSubjekBtn && sesi) {
    const act = aiSubjekBtn.dataset.ftAiSubjek;
    if (act === 'hapus-mask') {
      sesi.resep.efek.aiSubjekMask = '';
      sesi.resep.efek.aiSubjekMesin = '';
      sesi.resep.efek.aiSubjekMode = 'asli';
      komitResep(tr('Reset AI'));
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
      return;
    }
    if (act === 'deteksi') {
      pastikanMaskerSubjekAi({ paksaUlang: !!sesi.resep.efek.aiSubjekMask }).then(ok => {
        if (!ok || !sesi) return;
        if (sesi.resep.efek.aiSubjekMode === 'asli') sesi.resep.efek.aiSubjekMode = 'hapus';
        komitResep(tr('Subjek AI'));
        gambarUlangPanelSaja();
        jadwalkanRenderKanvas();
      });
      return;
    }
    if (act === 'color-pop') {
      pastikanMaskerSubjekAi().then(ok => {
        if (!ok || !sesi) return;
        let msk = sesi.resep.masker.find(m => m.jenis === 'latar' && m.nama === 'Color Pop Subjek');
        if (!msk) {
          if (sesi.resep.masker.length >= MAKS_MASKER) { toast(tr('Maksimal 10 masker')); return; }
          msk = buatMasker('latar', { nama: 'Color Pop Subjek', saturation: -100 });
          sesi.resep.masker.push(msk);
        } else {
          msk.tampil = true;
          msk.saturation = -100;
        }
        komitResep(tr('Color Pop Subjek'));
        gambarUlangPanelSaja();
        jadwalkanRenderKanvas();
        toast(tr('Color Pop Subjek diterapkan'));
      });
      return;
    }
  }
  const aiModeBtn = e.target.closest('[data-ft-ai-mode]');
  if (aiModeBtn && sesi) {
    sesi.resep.efek.aiSubjekMode = aiModeBtn.dataset.ftAiMode;
    komitResep(tr('Subjek AI'));
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const aiWarnaBtn = e.target.closest('[data-ft-ai-warna]');
  if (aiWarnaBtn && sesi) {
    sesi.resep.efek.aiSubjekWarna = aiWarnaBtn.dataset.ftAiWarna;
    komitResep(tr('Subjek AI'));
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const aiGradBtn = e.target.closest('[data-ft-ai-gradien]');
  if (aiGradBtn && sesi) {
    sesi.resep.efek.aiSubjekGradien = aiGradBtn.dataset.ftAiGradien;
    komitResep(tr('Subjek AI'));
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  /* ── AI Batch 2: Potret & Wajah AI ── */
  const aiPotretBtn = e.target.closest('[data-ft-ai-potret]');
  if (aiPotretBtn && sesi) {
    const act = aiPotretBtn.dataset.ftAiPotret;
    if (act === 'reset') {
      sesi.resep.efek.aiKulitMask = '';
      sesi.resep.efek.aiWajahMask = '';
      sesi.resep.efek.aiRambutMask = '';
      sesi.resep.efek.aiSoftSkin = 0;
      sesi.resep.efek.aiTerangWajah = 0;
      sesi.resep.efek.aiRambutKuat = 0;
      aiWajahCache = null;
      komitResep(tr('Reset AI'));
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
      return;
    }
    pastikanPotretAi({ paksaUlang: act === 'deteksi' && !!sesi.resep.efek.aiWajahMask }).then(res => {
      if (!res || !sesi) return;
      if (act === 'deteksi') {
        if (!sesi.resep.efek.aiSoftSkin) sesi.resep.efek.aiSoftSkin = 35;
        komitResep(tr('Wajah AI'));
      } else if (act === 'sensor-mosaic' || act === 'sensor-blur') {
        const gores = buatGoresanSensorWajah(res.daftarWajah, act, 72);
        if (!gores.length) { toast(tr('Tidak ada wajah terdeteksi untuk disensor')); return; }
        sesi.resep.goresan.push(...gores);
        komitResep(tr('Sensor Wajah AI'));
        toast(`${gores.length} ${tr('wajah disensor')}`);
      } else if (act === 'auto-redeye') {
        const titikRe = deteksiTitikRedEyePadaWajah(res.sumber, res.daftarWajah);
        if (!titikRe.length) { toast(tr('Tidak ditemukan mata merah')); return; }
        sesi.resep.retouch.push(...titikRe);
        komitResep(tr('Auto Red-Eye'));
        toast(`${titikRe.length} ${tr('mata merah dikoreksi')}`);
      }
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    });
    return;
  }
  const aiRambutWarna = e.target.closest('[data-ft-ai-rambut-warna]');
  if (aiRambutWarna && sesi) {
    sesi.resep.efek.aiRambutWarna = aiRambutWarna.dataset.ftAiRambutWarna;
    if (!sesi.resep.efek.aiRambutKuat) sesi.resep.efek.aiRambutKuat = 55;
    komitResep(tr('Warna Rambut'));
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  /* ── AI Batch 3: Perbesar AI 2× / 4× ── */
  const aiUpBtn = e.target.closest('[data-ft-ai-upscale]');
  if (aiUpBtn && sesi) {
    const faktor = Number(aiUpBtn.dataset.ftAiUpscale) || 2;
    const prog = buatOverlayProgresAi(`${tr('Perbesar AI')} ${faktor}×...`);
    const cSrc = document.createElement('canvas');
    renderKeKanvas(sesi.asli || sesi.preview, sesi.resep, cSrc, { daftarPreset: semuaPreset() });
    perbesarGambarAi(cSrc, faktor, { onProgress: p => prog.perbarui(p) }).then(res => {
      if (!res?.canvas) return;
      res.canvas.toBlob(async blob => {
        if (!blob) return;
        const nama = `${(sesi?.nama || 'foto').replace(/\.[^.]+$/, '')}_${faktor}x.png`;
        await bukaBlobKeStudio(blob, { nama });
        toast(`${tr('Foto diperbesar')} ${faktor}× (${res.canvas.width}×${res.canvas.height})`);
      }, 'image/png');
    }).catch(() => toast(tr('Gagal memperbesar foto'))).finally(() => prog.tutup());
    return;
  }
  /* ── Fase 7C: AI 3D Relight, Auto Sudut Deblur, & Filter Cepat Galeri Semantik ── */
  const relPreset = e.target.closest('[data-ft-ai-relight-preset]');
  if (relPreset && sesi) {
    const p = RELIGHT_PRESET.find(x => x.id === relPreset.dataset.ftAiRelightPreset);
    if (p) {
      sesi.resep.efek.aiRelightX = p.x;
      sesi.resep.efek.aiRelightY = p.y;
      sesi.resep.efek.aiRelightZ = p.z;
      sesi.resep.efek.aiRelightWarna = p.warna;
      sesi.resep.efek.aiRelightAmbient = p.ambient;
      if ((sesi.resep.efek.aiRelightKuat || 0) < 20) sesi.resep.efek.aiRelightKuat = 68;
      komitResep(tr('AI 3D Relight'));
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }
  if (e.target.closest('[data-ft-ai-deblur-auto]') && sesi) {
    sesi.resep.efek.aiDeblurSudut = -1;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    toast(tr('Sudut goyang diatur otomatis'));
    return;
  }
  const galeriTag = e.target.closest('[data-ft-galeri-tag]');
  if (galeriTag && !sesi) {
    cariProyek = galeriTag.dataset.ftGaleriTag || '';
    gambarUlangLayar();
    return;
  }

  /* ── AI Batch 4: Depth 3D, Langit AI, & Gaya Ilustrasi AI ── */
  if (e.target.closest('[data-ft-ai-depth]') && sesi) {
    pastikanDepth3dAi({ paksaUlang: !!sesi.resep.efek.aiDepthMask }).then(ok => {
      if (!ok || !sesi) return;
      if ((sesi.resep.efek.aiDepthBlur || 0) === 0 && (sesi.resep.efek.aiDepthKabut || 0) === 0) {
        sesi.resep.efek.aiDepthBlur = 45;
      }
      komitResep(tr('Depth 3D AI'));
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    });
    return;
  }
  if (e.target.closest('[data-ft-ai-langit]') && sesi) {
    pastikanLangitAi({ paksaUlang: !!sesi.resep.efek.aiLangitMask }).then(ok => {
      if (!ok || !sesi) return;
      if (sesi.resep.efek.aiLangitPreset === 'asli') sesi.resep.efek.aiLangitPreset = 'biru';
      komitResep(tr('Langit AI'));
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    });
    return;
  }
  const aiLangitPresetBtn = e.target.closest('[data-ft-ai-langit-preset]');
  if (aiLangitPresetBtn && sesi) {
    sesi.resep.efek.aiLangitPreset = aiLangitPresetBtn.dataset.ftAiLangitPreset;
    komitResep(tr('Langit AI'));
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const aiIlusBtn = e.target.closest('[data-ft-ai-ilustrasi]');
  if (aiIlusBtn && sesi) {
    sesi.resep.efek.aiIlustrasiJenis = aiIlusBtn.dataset.ftAiIlustrasi;
    komitResep(tr('Gaya Ilustrasi AI'));
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const efekChroma = e.target.closest('[data-ft-efek-chroma]');
  if (efekChroma && sesi) {
    const modeC = efekChroma.dataset.ftEfekChroma;
    if (modeC === 'toggle') {
      sesi.resep.efek.chromaAktif = !sesi.resep.efek.chromaAktif;
      if (sesi.resep.efek.chromaAktif) {
        const c = document.getElementById('ft-kanvas');
        if (c) sesi.resep.efek.chromaTarget = deteksiWarnaLatarDariKanvas(c);
      }
    } else if (modeC === 'auto') {
      const c = document.getElementById('ft-kanvas');
      if (c) sesi.resep.efek.chromaTarget = deteksiWarnaLatarDariKanvas(c);
      sesi.resep.efek.chromaAktif = true;
      toast(tr('Warna latar tepi terdeteksi'));
    }
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const efekChromaGanti = e.target.closest('[data-ft-efek-chroma-ganti]');
  if (efekChromaGanti && sesi) {
    sesi.resep.efek.chromaGanti = efekChromaGanti.dataset.ftEfekChromaGanti;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  if (e.target.closest('[data-ft-efek-tgl]') && sesi) {
    sesi.resep.efek.tanggalAktif = !sesi.resep.efek.tanggalAktif;
    if (sesi.resep.efek.tanggalAktif && !sesi.resep.efek.tanggalTeks && sesi.exif?.tanggalStempel) {
      sesi.resep.efek.tanggalTeks = sesi.exif.tanggalStempel;
    }
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const efekTglPos = e.target.closest('[data-ft-efek-tgl-pos]');
  if (efekTglPos && sesi) {
    sesi.resep.efek.tanggalPosisi = efekTglPos.dataset.ftEfekTglPos;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const efekTglWarna = e.target.closest('[data-ft-efek-tgl-warna]');
  if (efekTglWarna && sesi) {
    sesi.resep.efek.tanggalWarna = efekTglWarna.dataset.ftEfekTglWarna;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }

  /* ── Handler Fase 4 Bagian 2: Watermark Preset 1-Ketuk (F4.7) ── */
  const wmAksi = e.target.closest('[data-ft-wm-aksi]');
  if (wmAksi && sesi) {
    const a = wmAksi.dataset.ftWmAksi;
    if (a === 'toggle') {
      sesi.resep.watermark.aktif = !sesi.resep.watermark.aktif;
      if (sesi.resep.watermark.aktif && !sesi.resep.watermark.teks.trim()) {
        const def = P.muatWatermarkTersimpan();
        if (def) sesi.resep.watermark = { ...def, aktif: true };
        else sesi.resep.watermark.teks = '© Studio Hara';
      }
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    } else if (a === 'terapkan-default') {
      const def = P.muatWatermarkTersimpan();
      if (def) {
        sesi.resep.watermark = { ...def, aktif: true };
        komitResep();
        gambarUlangPanelSaja();
        jadwalkanRenderKanvas();
        toast(tr('Watermark default diterapkan'));
      }
    } else if (a === 'simpan-default') {
      const disimpan = P.simpanWatermarkTersimpan(sesi.resep.watermark);
      if (disimpan) {
        gambarUlangPanelSaja();
        toast(tr('Watermark default disimpan'));
      }
    }
    return;
  }
  const wmPos = e.target.closest('[data-ft-wm-pos]');
  if (wmPos && sesi) {
    sesi.resep.watermark.posisi = wmPos.dataset.ftWmPos;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const wmWarna = e.target.closest('[data-ft-wm-warna]');
  if (wmWarna && sesi) {
    sesi.resep.watermark.warna = wmWarna.dataset.ftWmWarna;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }

  /* ── Handler Fase 2 & Fase 7A: HSL, Point Color Pro, & Color Grading ── */
  const hslMode = e.target.closest('[data-ft-hsl-mode]');
  if (hslMode && sesi) {
    uiPro.hslMode = hslMode.dataset.ftHslMode;
    uiPro.pcPipet = false;
    document.getElementById('ft-viewport')?.classList.remove('mode-pipet');
    gambarUlangPanelSaja();
    return;
  }
  const pcTambah = e.target.closest('[data-ft-pc-tambah]');
  if (pcTambah && sesi) {
    const daftar = sesi.resep.efek.pointColor || (sesi.resep.efek.pointColor = []);
    if (daftar.length >= MAKS_POINT_COLOR) {
      toast(`${tr('Maksimal')} ${MAKS_POINT_COLOR} Point Color`);
      return;
    }
    const palet = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#06b6d4'];
    const baru = buatPointColor(palet[daftar.length % palet.length]);
    daftar.push(baru);
    uiPro.pointColorId = baru.id;
    komitResep();
    gambarUlangPanelSaja();
    return;
  }
  const pcPilih = e.target.closest('[data-ft-pc-pilih]');
  if (pcPilih && sesi) {
    uiPro.pointColorId = pcPilih.dataset.ftPcPilih;
    uiPro.pcPipet = false;
    document.getElementById('ft-viewport')?.classList.remove('mode-pipet');
    gambarUlangPanelSaja();
    return;
  }
  const pcPipet = e.target.closest('[data-ft-pc-pipet]');
  if (pcPipet && sesi) {
    uiPro.pcPipet = !uiPro.pcPipet;
    document.getElementById('ft-viewport')?.classList.toggle('mode-pipet', uiPro.pcPipet);
    gambarUlangPanelSaja();
    if (uiPro.pcPipet) toast(tr('Ketuk warna pada foto untuk memilih target Point Color'));
    return;
  }
  const pcHapus = e.target.closest('[data-ft-pc-hapus]');
  if (pcHapus && sesi) {
    const id = pcHapus.dataset.ftPcHapus;
    sesi.resep.efek.pointColor = (sesi.resep.efek.pointColor || []).filter(p => p.id !== id);
    uiPro.pointColorId = sesi.resep.efek.pointColor[0]?.id || '';
    uiPro.pcPipet = false;
    document.getElementById('ft-viewport')?.classList.remove('mode-pipet');
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const pcReset = e.target.closest('[data-ft-pc-reset]');
  if (pcReset && sesi) {
    sesi.resep.efek.pointColor = [];
    uiPro.pointColorId = '';
    uiPro.pcPipet = false;
    document.getElementById('ft-viewport')?.classList.remove('mode-pipet');
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const fsSeluruh = e.target.closest('[data-ft-fs-seluruh]');
  if (fsSeluruh && sesi) {
    sesi.resep.efek.fsSeluruh = !sesi.resep.efek.fsSeluruh;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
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

  /* ── Handler Fase 6.1 & 6.3: Color Calibration & B&W Pro ── */
  const kalPreset = e.target.closest('[data-ft-kal-preset]');
  if (kalPreset && sesi) {
    const p = KALIBRASI_PRESET.find(x => x.id === kalPreset.dataset.ftKalPreset);
    if (p) {
      sesi.resep.kalibrasi = { ...p.nilai };
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }
  const kalPrim = e.target.closest('[data-ft-kal-prim]');
  if (kalPrim && sesi) {
    uiPro.kalPrimer = kalPrim.dataset.ftKalPrim;
    gambarUlangPanelSaja();
    return;
  }
  if (e.target.closest('[data-ft-kal-reset]') && sesi) {
    sesi.resep.kalibrasi = kalibrasiAwal();
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  if (e.target.closest('[data-ft-bw-toggle]') && sesi) {
    sesi.resep.bw.aktif = !sesi.resep.bw.aktif;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const bwToning = e.target.closest('[data-ft-bw-toning]');
  if (bwToning && sesi) {
    sesi.resep.bw.toning = bwToning.dataset.ftBwToning;
    if (!sesi.resep.bw.aktif && sesi.resep.bw.toning !== 'netral') sesi.resep.bw.aktif = true;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const bwSal = e.target.closest('[data-ft-bw-sal]');
  if (bwSal && sesi) {
    uiPro.bwSaluran = bwSal.dataset.ftBwSal;
    gambarUlangPanelSaja();
    return;
  }
  if (e.target.closest('[data-ft-bw-reset]') && sesi) {
    sesi.resep.bw = bwAwal();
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
    } else if (a === 'impor-font') {
      document.getElementById('ft-font-input')?.click();
    }
    return;
  }
  const teksRata = e.target.closest('[data-ft-teks-rata]');
  if (teksRata && sesi) {
    const t = ambilTeksAktif();
    if (t) {
      const k = document.getElementById('ft-kanvas');
      const kotak = hitungKotakItem(t, 'teks', k?.width || 800, k?.height || 800);
      const pos = ratakanItem6Arah(t, teksRata.dataset.ftTeksRata, kotak);
      t.x = pos.x; t.y = pos.y;
      komitResep();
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
      if (k === 'belakangSubjek' && t[k] && !sesi.resep.efek.aiSubjekMask) {
        pastikanMaskerSubjekAi().then(ok => {
          if (!sesi) return;
          if (!ok) t.belakangSubjek = false;
          komitResep(tr('Belakang Subjek'));
          gambarUlangPanelSaja();
          jadwalkanRenderKanvas();
        });
        return;
      }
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
  const teksTemplat = e.target.closest('[data-ft-teks-templat]');
  if (teksTemplat && sesi) {
    const idTpl = teksTemplat.dataset.ftTeksTemplat;
    const aktif = ambilTeksAktif();
    if (!aktif) {
      if (sesi.resep.teks.length >= MAKS_TEKS) { toast(tr('Maksimal 20 lapisan teks')); return; }
      const baru = buatTeksDariTemplat(idTpl);
      sesi.resep.teks.push(baru);
      uiPro.teksId = baru.id;
    } else {
      const idx = sesi.resep.teks.findIndex(x => x.id === aktif.id);
      if (idx >= 0) sesi.resep.teks[idx] = terapkanTemplatKeTeks(aktif, idTpl);
    }
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const teksWarna = e.target.closest('[data-ft-teks-warna]');
  if (teksWarna && sesi) {
    const t = ambilTeksAktif();
    if (t) { t.warna = teksWarna.dataset.ftTeksWarna; t.gradien = ''; komitResep(); gambarUlangPanelSaja(); jadwalkanRenderKanvas(); }
    return;
  }
  const teksGrad = e.target.closest('[data-ft-teks-gradien]');
  if (teksGrad && sesi) {
    const t = ambilTeksAktif();
    if (t) {
      const idG = teksGrad.dataset.ftTeksGradien;
      t.gradien = t.gradien === idG ? '' : idG;
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }
  const teksLatar = e.target.closest('[data-ft-teks-latar]');
  if (teksLatar && sesi) {
    const t = ambilTeksAktif();
    if (t) {
      const val = teksLatar.dataset.ftTeksLatar;
      if (val === 'glass') {
        t.latar = '#0f1115';
        t.gayaLatar = 'glass';
        t.latarAlpha = 48;
      } else if (val === 'garis') {
        t.latar = t.warna || '#ffffff';
        t.gayaLatar = 'garis';
        t.latarAlpha = 88;
      } else {
        t.latar = val;
        t.gayaLatar = 'solid';
        t.latarAlpha = 72;
      }
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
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

  /* ── Handler Fase 2 + Fase 5A: Bingkai Estetik ── */
  const bingkaiJenis = e.target.closest('[data-ft-bingkai-jenis]');
  if (bingkaiJenis && sesi) {
    const jenisBaru = bingkaiJenis.dataset.ftBingkaiJenis;
    const b = sesi.resep.bingkai;
    b.jenis = jenisBaru;
    if (jenisBaru === 'polaroid' || jenisBaru === 'instax-mini') {
      b.latarBuram = false;
      if (b.tebal < 15) b.tebal = 28;
    } else if (jenisBaru === 'film-35mm') {
      b.latarBuram = false;
      b.gradien = '';
      if (b.warna.toLowerCase() === '#ffffff') b.warna = '#111214';
    } else if (jenisBaru === 'exif-kamera') {
      /* Auto-isi metadata EXIF kamera & lensa bila tersedia */
      const ex = sesi.exif;
      if (ex && !b.teksJudul) {
        const kam = [ex.merk, ex.model].filter(Boolean).join(' ').trim();
        if (kam) b.teksJudul = kam.slice(0, 48);
      }
      if (ex && !b.teksSub) {
        const det = [ex.fokal, ex.bukaan, ex.rana, ex.iso ? `ISO ${ex.iso}` : ''].filter(Boolean).join(' · ');
        if (det) b.teksSub = det.slice(0, 64);
      }
    } else if (adalahJenisMockup(jenisBaru)) {
      b.latarBuram = false;
      b.isianPerluas = 'standar';
      if (!b.mesh) b.mesh = 'aurora';
      if (!b.noise) b.noise = 16;
      if (!b.bayangan) b.bayangan = 60;
      if (!b.sudut) b.sudut = 12;
    }
    if (!jenisBaru.startsWith('rasio-')) b.isianPerluas = 'standar';
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const bingkaiPerluas = e.target.closest('[data-ft-bingkai-perluas]');
  if (bingkaiPerluas && sesi) {
    const b = sesi.resep.bingkai;
    b.jenis = bingkaiPerluas.dataset.ftBingkaiPerluas;
    b.isianPerluas = 'cermin';
    b.tebal = 0;
    b.latarBuram = false;
    b.mesh = '';
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const bingkaiOutpaint = e.target.closest('[data-ft-bingkai-outpaint]');
  if (bingkaiOutpaint && sesi) {
    const b = sesi.resep.bingkai;
    b.isianPerluas = bingkaiOutpaint.dataset.ftBingkaiOutpaint;
    if (b.isianPerluas !== 'standar') { b.mesh = ''; b.gradien = ''; b.latarBuram = false; }
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const bingkaiMesh = e.target.closest('[data-ft-bingkai-mesh]');
  if (bingkaiMesh && sesi) {
    const idM = bingkaiMesh.dataset.ftBingkaiMesh;
    const b = sesi.resep.bingkai;
    b.mesh = (b.mesh === idM && !adalahJenisMockup(b.jenis)) ? '' : idM;
    if (b.mesh) {
      b.gradien = '';
      b.latarBuram = false;
      b.isianPerluas = 'standar';
    }
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const bingkaiWarna = e.target.closest('[data-ft-bingkai-warna]');
  if (bingkaiWarna && sesi) {
    sesi.resep.bingkai.warna = bingkaiWarna.dataset.ftBingkaiWarna;
    sesi.resep.bingkai.gradien = '';
    sesi.resep.bingkai.mesh = '';
    sesi.resep.bingkai.latarBuram = false;
    sesi.resep.bingkai.isianPerluas = 'standar';
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const bingkaiGrad = e.target.closest('[data-ft-bingkai-gradien]');
  if (bingkaiGrad && sesi) {
    const idG = bingkaiGrad.dataset.ftBingkaiGradien;
    sesi.resep.bingkai.gradien = sesi.resep.bingkai.gradien === idG ? '' : idG;
    sesi.resep.bingkai.mesh = '';
    sesi.resep.bingkai.latarBuram = false;
    sesi.resep.bingkai.isianPerluas = 'standar';
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  if (e.target.closest('[data-ft-bingkai-buram]') && sesi) {
    sesi.resep.bingkai.latarBuram = !sesi.resep.bingkai.latarBuram;
    if (sesi.resep.bingkai.latarBuram) {
      sesi.resep.bingkai.gradien = '';
      sesi.resep.bingkai.mesh = '';
      sesi.resep.bingkai.isianPerluas = 'standar';
    }
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  if (e.target.closest('[data-ft-bingkai-garis]') && sesi) {
    sesi.resep.bingkai.garisDalam = !sesi.resep.bingkai.garisDalam;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }

  /* ── Handler Fase 5B: Stiker Vektor SVG & Hamoji (F5.6) ── */
  const stkGrup = e.target.closest('[data-ft-stiker-grup]');
  if (stkGrup && sesi) {
    uiPro.stikerGrup = stkGrup.dataset.ftStikerGrup;
    gambarUlangPanelSaja();
    return;
  }
  const stkWarna = e.target.closest('[data-ft-stiker-warna]');
  if (stkWarna && sesi) {
    uiPro.stikerWarna = stkWarna.dataset.ftStikerWarna;
    gambarUlangPanelSaja();
    return;
  }
  const stkPilih = e.target.closest('[data-ft-stiker-pilih]');
  if (stkPilih && sesi) {
    if (sesi.resep.lapisan.length >= MAKS_LAPISAN) { toast(tr('Maksimal 12 lapisan')); return; }
    const stiker = ambilStikerDenganId(stkPilih.dataset.ftStikerPilih, uiPro.stikerWarna || '#ffffff');
    if (stiker) {
      const adalahHamoji = stiker.id.startsWith('hm-');
      const baru = buatLapisanOverlay({
        nama: stiker.nama,
        dataUrl: stiker.dataUrl,
        rasio: adalahHamoji ? 2.8 : 1,
        skala: adalahHamoji ? 0.44 : 0.34,
        opasitas: 100,
      });
      sesi.resep.lapisan.push(baru);
      uiPro.lapisanId = baru.id;
      uiPro.stikerTerbuka = false;
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
      toast(`${tr('Stiker ditambahkan')}: ${tr(stiker.nama)}`);
    }
    return;
  }

  /* ── Handler Fase 6.13: Bentuk Vektor Kustom & Generator QR Code Offline ── */
  const bentukPilih = e.target.closest('[data-ft-bentuk-pilih]');
  if (bentukPilih && sesi) {
    if (sesi.resep.lapisan.length >= MAKS_LAPISAN) { toast(tr('Maksimal 12 lapisan')); return; }
    const jenis = bentukPilih.dataset.ftBentukPilih;
    const hasil = buatDataUrlBentukVektor({
      jenis,
      warnaIsi: uiPro.bentukIsi || '#3b82f6',
      warnaGaris: uiPro.bentukGaris || '#ffffff',
      tebalGaris: 4,
    });
    const baru = buatLapisanOverlay({
      nama: `${tr('Bentuk')} ${jenis}`,
      dataUrl: hasil.dataUrl,
      rasio: hasil.rasio,
      skala: jenis === 'garis' || jenis === 'panah' ? 0.5 : 0.34,
      opasitas: 100,
    });
    sesi.resep.lapisan.push(baru);
    uiPro.lapisanId = baru.id;
    uiPro.bentukTerbuka = false;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    toast(tr('Bentuk vektor ditambahkan'));
    return;
  }
  if (e.target.closest('[data-ft-qr-bulat]') && sesi) {
    uiPro.qrBulat = !uiPro.qrBulat;
    gambarUlangPanelSaja();
    return;
  }
  if (e.target.closest('[data-ft-qr-tempel]') && sesi) {
    if (sesi.resep.lapisan.length >= MAKS_LAPISAN) { toast(tr('Maksimal 12 lapisan')); return; }
    const teksQr = (uiPro.qrTeks || '').trim() || 'https://hara.app';
    const hasil = buatDataUrlQrCode(teksQr, {
      warnaDepan: uiPro.qrDepan || '#111827',
      warnaLatar: uiPro.qrLatar || '#ffffff',
      bulat: !!uiPro.qrBulat,
    });
    const baru = buatLapisanOverlay({
      nama: `QR ${teksQr.slice(0, 12)}`,
      dataUrl: hasil.dataUrl,
      rasio: 1,
      skala: 0.32,
      opasitas: 100,
    });
    sesi.resep.lapisan.push(baru);
    uiPro.lapisanId = baru.id;
    uiPro.qrTerbuka = false;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    toast(tr('QR Code ditempel ke foto'));
    return;
  }

  /* ── Handler Fase 3.1 + F6.10 + F6.14: Multi-Layer, Layer Masking, Double Exposure, & Perataan 6-Arah ── */
  const layPilih = e.target.closest('[data-ft-lay-pilih]');
  if (layPilih && sesi) {
    uiPro.lapisanId = layPilih.dataset.ftLayPilih;
    gambarUlangPanelSaja();
    return;
  }
  const layBlend = e.target.closest('[data-ft-lay-blend]');
  if (layBlend && sesi) {
    const l = ambilLapisanAktif();
    if (l) { l.blend = layBlend.dataset.ftLayBlend; komitResep(); gambarUlangPanelSaja(); jadwalkanRenderKanvas(); }
    return;
  }
  const layMJenis = e.target.closest('[data-ft-lay-mjenis]');
  if (layMJenis && sesi) {
    const l = ambilLapisanAktif();
    if (l) {
      l.maskerJenis = layMJenis.dataset.ftLayMjenis;
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }
  const layMKuas = e.target.closest('[data-ft-lay-mkuas]');
  if (layMKuas && sesi) {
    uiPro.lapisanKuasMode = layMKuas.dataset.ftLayMkuas === 'pulih' ? 'pulih' : 'hapus';
    gambarUlangPanelSaja();
    return;
  }
  const layRata = e.target.closest('[data-ft-lay-rata]');
  if (layRata && sesi) {
    const l = ambilLapisanAktif();
    if (l && !l.kunci) {
      const k = document.getElementById('ft-kanvas');
      const kotak = hitungKotakItem(l, 'lapisan', k?.width || 800, k?.height || 800);
      const pos = ratakanItem6Arah(l, layRata.dataset.ftLayRata, kotak);
      l.x = pos.x; l.y = pos.y;
      komitResep();
      jadwalkanRenderKanvas();
    }
    return;
  }
  const layAksi = e.target.closest('[data-ft-lay-aksi]');
  if (layAksi && sesi) {
    const a = layAksi.dataset.ftLayAksi;
    if (a === 'toggle-stiker') {
      uiPro.stikerTerbuka = !uiPro.stikerTerbuka;
      if (uiPro.stikerTerbuka) { uiPro.bentukTerbuka = false; uiPro.qrTerbuka = false; uiPro.seleksiTerbuka = false; bersihkanSeleksiAktif(); }
      gambarUlangPanelSaja();
      return;
    }
    if (a === 'toggle-bentuk') {
      uiPro.bentukTerbuka = !uiPro.bentukTerbuka;
      if (uiPro.bentukTerbuka) { uiPro.stikerTerbuka = false; uiPro.qrTerbuka = false; uiPro.seleksiTerbuka = false; bersihkanSeleksiAktif(); }
      gambarUlangPanelSaja();
      return;
    }
    if (a === 'toggle-qr') {
      uiPro.qrTerbuka = !uiPro.qrTerbuka;
      if (uiPro.qrTerbuka) { uiPro.stikerTerbuka = false; uiPro.bentukTerbuka = false; uiPro.seleksiTerbuka = false; bersihkanSeleksiAktif(); }
      gambarUlangPanelSaja();
      return;
    }
    if (a === 'toggle-seleksi') {
      uiPro.seleksiTerbuka = !uiPro.seleksiTerbuka;
      if (uiPro.seleksiTerbuka) {
        uiPro.stikerTerbuka = false; uiPro.bentukTerbuka = false; uiPro.qrTerbuka = false;
      } else {
        bersihkanSeleksiAktif();
        renderKanvasSekarang(false);
      }
      gambarUlangPanelSaja();
      return;
    }
    if (a === 'toggle-masker') {
      uiPro.lapisanMaskerBuka = !uiPro.lapisanMaskerBuka;
      gambarUlangPanelSaja();
      return;
    }
    if (a === 'toggle-gaya') {
      uiPro.lapisanGayaBuka = !uiPro.lapisanGayaBuka;
      if (uiPro.lapisanGayaBuka) uiPro.lapisanWarpBuka = false;
      gambarUlangPanelSaja();
      return;
    }
    if (a === 'toggle-warp') {
      uiPro.lapisanWarpBuka = !uiPro.lapisanWarpBuka;
      if (uiPro.lapisanWarpBuka) uiPro.lapisanGayaBuka = false;
      gambarUlangPanelSaja();
      return;
    }
    if (a === 'tambah-adj') {
      if (sesi.resep.lapisan.length >= MAKS_LAPISAN) { toast(tr('Maksimal 12 lapisan')); return; }
      const baru = buatAdjustmentLayer('warna', { adj: { jenis: 'warna', contrast: 15, saturation: 12 } });
      sesi.resep.lapisan.push(baru);
      uiPro.lapisanId = baru.id;
      uiPro.lapisanGayaBuka = false;
      uiPro.lapisanWarpBuka = false;
      komitResep(tr('Adjustment Layer'));
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
      toast(tr('Adjustment Layer ditambahkan'));
      return;
    }
    if (a === 'tambah') {
      if (sesi.resep.lapisan.length >= MAKS_LAPISAN) { toast(tr('Maksimal 12 lapisan')); return; }
      document.getElementById('ft-overlay-input')?.click();
      return;
    }
    const daftar = sesi.resep.lapisan;
    const l = ambilLapisanAktif();
    if (!l) return;
    const idx = daftar.findIndex(x => x.id === l.id);
    if (a === 'tampil') l.tampil = !l.tampil;
    else if (a === 'kunci') l.kunci = !l.kunci;
    else if (a === 'preset-stiker') {
      l.gaya = { ...GAYA_STIKER_PRESET };
      toast(tr('Gaya Stiker WA diterapkan'));
    } else if (a === 'reset-gaya') {
      l.gaya = gayaLayerAwal();
    } else if (a === 'double-exp') {
      l.blend = 'screen';
      l.opasitas = 82;
      l.maskerJenis = 'radial';
      l.maskerHalus = 65;
      l.maskerBalik = false;
      l.skala = Math.max(l.skala, 1.05);
      uiPro.lapisanMaskerBuka = true;
      toast(tr('Double Exposure diterapkan'));
    } else if (a === 'mbalik') {
      l.maskerBalik = !l.maskerBalik;
    } else if (a === 'mreset') {
      l.maskerTitik = [];
    } else if (a === 'naik' && idx < daftar.length - 1) {
      [daftar[idx], daftar[idx + 1]] = [daftar[idx + 1], daftar[idx]];
    } else if (a === 'turun' && idx > 0) {
      [daftar[idx], daftar[idx - 1]] = [daftar[idx - 1], daftar[idx]];
    } else if (a === 'duplikat') {
      if (daftar.length >= MAKS_LAPISAN) { toast(tr('Maksimal 12 lapisan')); return; }
      const sal = buatLapisanOverlay({
        ...l,
        id: undefined,
        gaya: l.gaya ? { ...l.gaya } : undefined,
        warpSudut: Array.isArray(l.warpSudut) ? l.warpSudut.map(p => ({ ...p })) : undefined,
        adj: l.adj ? { ...l.adj } : undefined,
        maskerTitik: Array.isArray(l.maskerTitik) ? l.maskerTitik.map(p => [...p]) : [],
        x: jepit(l.x + 0.04, 0.05, 0.95),
        y: jepit(l.y + 0.04, 0.05, 0.95),
      });
      daftar.push(sal);
      uiPro.lapisanId = sal.id;
    } else if (a === 'hapus') {
      sesi.resep.lapisan = daftar.filter(x => x.id !== l.id);
      uiPro.lapisanId = sesi.resep.lapisan[sesi.resep.lapisan.length - 1]?.id || '';
    }
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }

  /* ── Handler Fase 7B: Smart Selection (F7.6), Warp 3D (F7.9), & Adjustment Layers (F7.10) ── */
  const selMode = e.target.closest('[data-ft-sel-mode]');
  if (selMode && sesi) {
    uiPro.seleksiMode = selMode.dataset.ftSelMode === 'lasso' ? 'lasso' : 'wand';
    bersihkanSeleksiAktif();
    renderKanvasSekarang(false);
    gambarUlangPanelSaja();
    return;
  }
  const selAksi = e.target.closest('[data-ft-sel-aksi]');
  if (selAksi && sesi) {
    const a = selAksi.dataset.ftSelAksi;
    if (a === 'contig') {
      uiPro.seleksiContig = !(uiPro.seleksiContig !== false);
      jalankanSeleksiDanPratinjau();
      gambarUlangPanelSaja();
    } else if (a === 'balik') {
      uiPro.seleksiBalik = !uiPro.seleksiBalik;
      jalankanSeleksiDanPratinjau();
      gambarUlangPanelSaja();
    } else if (a === 'bersihkan') {
      bersihkanSeleksiAktif();
      renderKanvasSekarang(false);
      gambarUlangPanelSaja();
    } else if (a === 'cutout') {
      potongSeleksiKeLayer(false);
    } else if (a === 'cutout-stiker') {
      potongSeleksiKeLayer(true);
    }
    return;
  }
  const layWarpPreset = e.target.closest('[data-ft-lay-warp-preset]');
  if (layWarpPreset && sesi) {
    const l = ambilLapisanAktif();
    const p = WARP_PRESET.find(x => x.id === layWarpPreset.dataset.ftLayWarpPreset);
    if (l && p) {
      l.warpMode = p.mode;
      l.warpSudut = p.sudut.map(pt => ({ ...pt }));
      l.warpLengkung = p.lengkung;
      l.warpArah = p.arah;
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }
  const layWarpArah = e.target.closest('[data-ft-lay-warp-arah]');
  if (layWarpArah && sesi) {
    const l = ambilLapisanAktif();
    if (l) {
      l.warpArah = layWarpArah.dataset.ftLayWarpArah === 'vertikal' ? 'vertikal' : 'horizontal';
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }
  const layAdjJenis = e.target.closest('[data-ft-lay-adj-jenis]');
  if (layAdjJenis && sesi) {
    const l = ambilLapisanAktif();
    if (l && l.tipe === 'penyesuaian') {
      l.adj = l.adj || {};
      l.adj.jenis = layAdjJenis.dataset.ftLayAdjJenis;
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }

  /* ── Handler Fase 3.2 + F6.20: Selective Edit & Masking (termasuk Subjek AI & Latar AI) ── */
  const mskTambah = e.target.closest('[data-ft-msk-tambah]');
  if (mskTambah && sesi) {
    if (sesi.resep.masker.length >= MAKS_MASKER) { toast(tr('Maksimal 10 masker')); return; }
    const jenis = mskTambah.dataset.ftMskTambah;
    const tambahMaskerSekarang = () => {
      if (!sesi) return;
      const baru = buatMasker(jenis, { exposure: jenis === 'linear' || jenis === 'latar' || jenis === 'langit' ? -25 : 20 });
      sesi.resep.masker.push(baru);
      uiPro.maskerId = baru.id;
      uiPro.tampilOverlayMasker = true;
      komitResep(tr(jenis === 'subjek' ? 'Subjek AI' : (jenis === 'latar' ? 'Latar AI' : (jenis === 'langit' ? 'Langit AI' : 'Selektif'))));
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    };
    if ((jenis === 'subjek' || jenis === 'latar') && !sesi.resep.efek.aiSubjekMask) {
      pastikanMaskerSubjekAi().then(ok => { if (ok) tambahMaskerSekarang(); });
      return;
    }
    if (jenis === 'langit' && !sesi.resep.efek.aiLangitMask) {
      pastikanLangitAi().then(ok => { if (ok) tambahMaskerSekarang(); });
      return;
    }
    tambahMaskerSekarang();
    return;
  }
  const mskPilih = e.target.closest('[data-ft-msk-pilih]');
  if (mskPilih && sesi) {
    uiPro.maskerId = mskPilih.dataset.ftMskPilih;
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const mskParam = e.target.closest('[data-ft-msk-param]');
  if (mskParam && sesi) {
    uiPro.maskerParam = mskParam.dataset.ftMskParam;
    gambarUlangPanelSaja();
    return;
  }
  const mskAksi = e.target.closest('[data-ft-msk-aksi]');
  if (mskAksi && sesi) {
    const a = mskAksi.dataset.ftMskAksi;
    const m = ambilMaskerAktif();
    if (a === 'overlay') {
      uiPro.tampilOverlayMasker = !uiPro.tampilOverlayMasker;
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
      return;
    }
    if (!m) return;
    if (a === 'pipet-warna') {
      uiPro.maskerPipetWarna = !uiPro.maskerPipetWarna;
      document.getElementById('ft-viewport')?.classList.toggle('mode-pipet', uiPro.maskerPipetWarna);
      gambarUlangPanelSaja();
      if (uiPro.maskerPipetWarna) toast(tr('Ketuk warna di foto untuk target masker'));
      return;
    }
    if (a === 'balik') m.balik = !m.balik;
    else if (a === 'tampil') m.tampil = !m.tampil;
    else if (a === 'bersih-kuas') m.titik = [];
    else if (a === 'hapus') {
      sesi.resep.masker = sesi.resep.masker.filter(x => x.id !== m.id);
      uiPro.maskerId = sesi.resep.masker[sesi.resep.masker.length - 1]?.id || '';
    }
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const mskLPreset = e.target.closest('[data-ft-msk-lpreset]');
  if (mskLPreset && sesi) {
    const m = ambilMaskerAktif();
    if (m && m.jenis === 'luminance') {
      const p = mskLPreset.dataset.ftMskLpreset;
      if (p === 'bayangan') { m.lMin = 0; m.lMax = 35; m.lHalus = 15; }
      else if (p === 'tengah') { m.lMin = 30; m.lMax = 70; m.lHalus = 18; }
      else { m.lMin = 65; m.lMax = 100; m.lHalus = 15; }
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }

  /* ── Handler Fase 3.3, F6.8, & F6.9: Retouch Pro & Liquify Warp ── */
  const rtSub = e.target.closest('[data-ft-rt-sub]');
  if (rtSub && sesi) {
    uiPro.retouchSub = rtSub.dataset.ftRtSub;
    gambarUlangPanelSaja();
    segarkanPenandaClone();
    return;
  }
  const lqMode = e.target.closest('[data-ft-lq-mode]');
  if (lqMode && sesi) {
    uiPro.liquifyMode = lqMode.dataset.ftLqMode;
    gambarUlangPanelSaja();
    return;
  }
  const lqAksi = e.target.closest('[data-ft-lq-aksi]');
  if (lqAksi && sesi) {
    const a = lqAksi.dataset.ftLqAksi;
    if (a === 'urungkan' && sesi.resep.liquify.length) sesi.resep.liquify.pop();
    else if (a === 'bersihkan' && sesi.resep.liquify.length) sesi.resep.liquify = [];
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }
  const rtMode = e.target.closest('[data-ft-rt-mode]');
  if (rtMode && sesi) {
    uiPro.retouchMode = rtMode.dataset.ftRtMode;
    uiPro.retouchPilihSumber = uiPro.retouchMode === 'clone';
    gambarUlangPanelSaja();
    segarkanPenandaClone();
    return;
  }
  const rtAksi = e.target.closest('[data-ft-rt-aksi]');
  if (rtAksi && sesi) {
    const a = rtAksi.dataset.ftRtAksi;
    if (a === 'pilih-sumber') {
      uiPro.retouchPilihSumber = !uiPro.retouchPilihSumber;
      gambarUlangPanelSaja();
      segarkanPenandaClone();
    } else if (a === 'urungkan' && sesi.resep.retouch.length) {
      sesi.resep.retouch.pop();
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    } else if (a === 'bersihkan' && sesi.resep.retouch.length) {
      sesi.resep.retouch = [];
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    } else if (a === 'magic-lama') {
      const daftarMagic = sesi.resep.retouch.filter(x => x.jenis === 'magic');
      if (!daftarMagic.length) return;
      const prog = buatOverlayProgresAi(tr('Memproses Magic Eraser AI...'));
      const resepTanpaMagic = klonResep(sesi.resep);
      resepTanpaMagic.retouch = resepTanpaMagic.retouch.filter(x => x.jenis !== 'magic');
      const cSrc = document.createElement('canvas');
      renderKeKanvas(sesi.asli || sesi.preview, resepTanpaMagic, cSrc, { daftarPreset: semuaPreset() });
      prosesMagicEraserAi(cSrc, daftarMagic, { onProgress: p => prog.perbarui(p) }).then(res => {
        if (!res?.canvas) return;
        res.canvas.toBlob(async blob => {
          if (!blob) return;
          const nama = `${(sesi?.nama || 'foto').replace(/\.[^.]+$/, '')}_clean.png`;
          await bukaBlobKeStudio(blob, { nama });
          toast(res.mesin === 'onnx-lama' ? tr('Objek dihapus (AI LaMa HD)') : tr('Objek dihapus (Mode Instan)'));
        }, 'image/png');
      }).catch(() => toast(tr('Gagal memproses Magic Eraser'))).finally(() => prog.tutup());
    }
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

  const panduanBtn = e.target.closest('[data-ft-panduan]');
  if (panduanBtn && sesi) {
    uiPro.panduanCrop = panduanBtn.dataset.ftPanduan;
    gambarUlangLayar();
    return;
  }

  const cropAksi = e.target.closest('[data-ft-crop-aksi]');
  if (cropAksi && sesi) {
    const a = cropAksi.dataset.ftCropAksi;
    if (a === 'rot-kiri') sesi.resep.rotasi = (sesi.resep.rotasi + 270) % 360;
    else if (a === 'rot-kanan') sesi.resep.rotasi = (sesi.resep.rotasi + 90) % 360;
    else if (a === 'balik-h') sesi.resep.balikH = !sesi.resep.balikH;
    else if (a === 'balik-v') sesi.resep.balikV = !sesi.resep.balikV;
    else if (a === 'auto-lurus') {
      const h = deteksiSudutHorizon(sesi.preview);
      sesi.resep.lurus = h.sudutKoreksi;
      komitResep('Auto Lurus');
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
      toast(h.sudutKoreksi === 0
        ? tr('Horizon sudah lurus')
        : `${tr('Auto Lurus')}: ${h.sudutKoreksi > 0 ? '+' : ''}${h.sudutKoreksi}°`);
      return;
    }
    else if (a === 'smart-crop') {
      const rDef = RASIO_CROP.find(x => x.id === sesi.resep.crop.rasio && x.nilai > 0) || RASIO_CROP.find(x => x.id === '4:5');
      const prog = buatOverlayProgresAi(tr('Menghitung Smart Crop AI...'));
      deteksiObjekDanSmartCrop(sesi.preview, rDef.id, rDef.nilai, {
        onProgress: p => prog.perbarui(p),
      }).then(res => {
        if (!sesi || !res?.crop) return;
        sesi.resep.crop = res.crop;
        komitResep(tr('Smart Crop AI'));
        gambarUlangPanelSaja();
        jadwalkanRenderKanvas();
        toast(`${tr('Smart Crop AI')} (${rDef.label})`);
      }).finally(() => prog.tutup());
      return;
    }
    else if (a === 'keystone') {
      uiPro.modeKeystone = true;
      if (!sesi.resep.keystone) sesi.resep.keystone = keystoneAwal();
      /* Jika belum pernah diatur, mulai sedikit masuk (8%) agar pegangan 4 sudut langsung mudah disentuh */
      if (!adaKeystoneAktif(sesi.resep.keystone)) {
        sesi.resep.keystone = { aktif: false, tl: [0.08, 0.08], tr: [0.92, 0.08], br: [0.92, 0.92], bl: [0.08, 0.92] };
      }
      resetZoomPan();
      gambarUlangLayar();
      return;
    } else if (a === 'keystone-terapkan') {
      sesi.resep.keystone.aktif = true;
      uiPro.modeKeystone = false;
      komitResep();
      gambarUlangLayar();
      toast(tr('Perspektif 4-sudut diterapkan'));
      return;
    } else if (a === 'keystone-reset') {
      sesi.resep.keystone = { aktif: false, tl: [0.08, 0.08], tr: [0.92, 0.08], br: [0.92, 0.92], bl: [0.08, 0.92] };
      segarkanOverlayKeystone();
      return;
    } else if (a === 'keystone-batal') {
      uiPro.modeKeystone = false;
      if (!sesi.resep.keystone.aktif) sesi.resep.keystone = keystoneAwal();
      gambarUlangLayar();
      return;
    } else if (a === 'scan-dok') {
      sesi.resep.efek.scanDokumen = sesi.resep.efek.scanDokumen === 'tanpa' ? 'bersih' : 'tanpa';
      toast(tr(sesi.resep.efek.scanDokumen === 'tanpa' ? 'Mode Pindai Dokumen dimatikan' : 'Mode Pindai Dokumen aktif'));
    } else if (a === 'reset-crop') {
      sesi.resep.rotasi = 0; sesi.resep.lurus = 0;
      sesi.resep.balikH = false; sesi.resep.balikV = false;
      sesi.resep.perspektifH = 0; sesi.resep.perspektifV = 0;
      sesi.resep.keystone = keystoneAwal();
      sesi.resep.crop = { x: 0, y: 0, w: 1, h: 1, rasio: 'bebas' };
      uiPro.modeKeystone = false;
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

  const favPr = e.target.closest('[data-ft-fav-preset]');
  if (favPr && sesi) {
    const id = favPr.dataset.ftFavPreset;
    const sekarangFav = toggleFavoritPreset(id);
    toast(tr(sekarangFav ? 'Ditambahkan ke filter favorit' : 'Dihapus dari filter favorit'));
    gambarUlangPanelSaja();
    return;
  }

  const lutBtn = e.target.closest('[data-ft-lut]');
  if (lutBtn && sesi) {
    const id = lutBtn.dataset.ftLut || '';
    sesi.resep.lutId = id;
    if (id && sesi.resep.lutIntensitas === 0) sesi.resep.lutIntensitas = 100;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    return;
  }

  const hapusLutBtn = e.target.closest('[data-ft-hapus-lut]');
  if (hapusLutBtn && sesi) {
    const id = hapusLutBtn.dataset.ftHapusLut;
    if (hapusLut(id)) {
      if (sesi.resep.lutId === id) sesi.resep.lutId = '';
      toast(tr('LUT dihapus'));
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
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
    if (k === 'distorsi' || k === 'defringe') {
      if (sesi.resep.lensa && sesi.resep.lensa[k] !== 0) {
        sesi.resep.lensa[k] = 0;
        komitResep();
        gambarUlangPanelSaja();
        jadwalkanRenderKanvas();
      }
      return;
    }
    const defVal = k === 'sharpenRadius' ? 10 : 0;
    if (k in sesi.resep && sesi.resep[k] !== defVal) {
      sesi.resep[k] = defVal;
      komitResep();
      gambarUlangPanelSaja();
      jadwalkanRenderKanvas();
    }
    return;
  }

  /* F4.2: Tombol hapus cepat langsung di kotak seleksi kanvas */
  const selHapus = e.target.closest('[data-ft-sel-peg="hapus"]');
  if (selHapus && sesi) {
    if (tabAktif === 'teks') {
      const t = ambilTeksAktif();
      if (t) {
        sesi.resep.teks = sesi.resep.teks.filter(x => x.id !== t.id);
        uiPro.teksId = sesi.resep.teks[sesi.resep.teks.length - 1]?.id || '';
        komitResep();
        gambarUlangPanelSaja();
        jadwalkanRenderKanvas();
      }
    } else if (tabAktif === 'lapisan') {
      const l = ambilLapisanAktif();
      if (l) {
        sesi.resep.lapisan = sesi.resep.lapisan.filter(x => x.id !== l.id);
        uiPro.lapisanId = sesi.resep.lapisan[sesi.resep.lapisan.length - 1]?.id || '';
        komitResep();
        gambarUlangPanelSaja();
        jadwalkanRenderKanvas();
      }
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
  if (k === 'kamera') {
    menuAksiTerbuka = false;
    document.getElementById('ft-kamera-input')?.click();
    return;
  }
  if (k === 'ekspor-preset') {
    const json = eksporPresetKustomJson();
    let jumlah = 0;
    try { jumlah = JSON.parse(json).preset?.length || 0; } catch {}
    if (!jumlah) { toast(tr('Belum ada preset kustom untuk diekspor')); return; }
    simpanBerkasPerangkat('hara-preset-foto.json', json, 'application/json')
      .then(() => toast(`${jumlah} ${tr('preset kustom diekspor')}`))
      .catch(() => toast(tr('Gagal mengekspor foto')));
    return;
  }
  if (k === 'impor-preset') {
    document.getElementById('ft-preset-import-input')?.click();
    return;
  }
  if (k === 'impor-lut') {
    document.getElementById('ft-lut-import-input')?.click();
    return;
  }
  if (k === 'kolase' || k === 'photobooth') {
    menuAksiTerbuka = false;
    bukaDialogKolase({
      modeAwal: k === 'photobooth' ? 'photobooth' : 'grid',
      onLanjutEdit: async (blob, nama) => {
        await bukaBlobKeStudio(blob, { nama });
      },
    });
    return;
  }
  if (k === 'match-color' && sesi) {
    document.getElementById('ft-match-input')?.click();
    return;
  }
  if (k === 'hapus-match' && sesi) {
    sesi.resep.efek.matchStat = null;
    komitResep();
    gambarUlangPanelSaja();
    jadwalkanRenderKanvas();
    toast(tr('Match Color dihapus'));
    return;
  }
  if (k === 'multi-frame') {
    menuAksiTerbuka = false;
    bukaDialogMultiFrame({
      onHasil: async (blob, nama) => {
        await bukaBlobKeStudio(blob, { nama });
      },
    });
    return;
  }
  if (k === 'motion-lab') {
    menuAksiTerbuka = false;
    let sumberCanvas = null;
    if (sesi) {
      const c = document.createElement('canvas');
      renderKeKanvas(sesi.preview || sesi.asli, sesi.resep, c, { daftarPreset: semuaPreset() });
      sumberCanvas = c;
    }
    bukaDialogMotionLab({
      sumberCanvas,
      resep: sesi?.resep || null,
      nama: sesi?.nama || 'hara-motion',
      onToast: toast,
    });
    return;
  }
  if (k === 'studio-pro-f10') {
    menuAksiTerbuka = false;
    let sumberCanvas = null;
    if (sesi) {
      const c = document.createElement('canvas');
      renderKeKanvas(sesi.preview || sesi.asli, sesi.resep, c, { daftarPreset: semuaPreset() });
      sumberCanvas = c;
    }
    bukaDialogStudioProF10({
      sumberCanvas,
      resep: sesi?.resep || null,
      nama: sesi?.nama || 'hara-foto',
      onTerapkanResep: rBaru => {
        if (!sesi) return;
        sesi.resep = normalisasiResep(rBaru);
        komitResep();
        gambarUlangLayar();
      },
      onBukaBlob: async (blob, nm) => {
        await bukaBlobKeStudio(blob, { nama: nm });
      },
      onToast: toast,
    });
    return;
  }
  if (k === 'stitcher') {
    menuAksiTerbuka = false;
    let gambarAwal = null;
    if (sesi) {
      const c = document.createElement('canvas');
      renderKeKanvas(sesi.asli || sesi.preview, sesi.resep, c, { daftarPreset: semuaPreset() });
      gambarAwal = c;
    }
    bukaDialogStitcher({
      gambarAwal,
      onEditHasil: async (blob, nama) => {
        await bukaBlobKeStudio(blob, { nama });
      },
    });
    return;
  }
  if (k === 'pusat-ai') {
    menuAksiTerbuka = false;
    bukaDialogPusatAi({ onToast: toast });
    return;
  }
  if (k === 'riwayat-snap' && sesi) {
    menuAksiTerbuka = false;
    bukaDialogRiwayatSnapshot({
      daftarRiwayat: sesi.riwayat.daftar ? sesi.riwayat.daftar() : [],
      indeksAktif: sesi.riwayat.indeks ? sesi.riwayat.indeks() : 0,
      snapshots: uiPro.snapshots,
      slotLihat: uiPro.slotLihat,
      onLompatRiwayat: idx => {
        const res = sesi.riwayat.lompatKe?.(idx);
        if (res) {
          sesi.resep = res;
          uiPro.slotLihat = '';
          uiPro.lihatSnapA = false;
          gambarUlangLayar();
          toast(`${tr('Melompat ke langkah')} #${idx + 1}`);
        }
      },
      onSimpanSlot: slot => {
        const klon = klonResep(sesi.resep);
        const tabDef = TAB_ALAT.find(t => t.id === tabAktif);
        uiPro.snapshots[slot] = { resep: klon, label: tabDef ? tr(tabDef.label) : 'Edit', waktu: Date.now() };
        if (slot === 'A') uiPro.snapshotA = klon;
        toast(`${tr('Snapshot')} ${slot} ${tr('tersimpan')}`);
        gambarUlangLayar();
      },
      onLihatSlot: slot => {
        if (uiPro.slotLihat === slot) {
          uiPro.slotLihat = '';
          uiPro.lihatSnapA = false;
        } else if (uiPro.snapshots[slot]) {
          uiPro.slotLihat = slot;
          uiPro.lihatSnapA = slot === 'A';
        }
        gambarUlangLayar();
      },
      onTerapkanSlot: slot => {
        const ent = uiPro.snapshots[slot];
        if (!ent) return;
        sesi.resep = klonResep(ent.resep);
        uiPro.slotLihat = '';
        uiPro.lihatSnapA = false;
        komitResep(`Snapshot ${slot}`);
        gambarUlangLayar();
        toast(`${tr('Snapshot')} ${slot} ${tr('dipulihkan')}`);
      },
      onHapusSlot: slot => {
        uiPro.snapshots[slot] = null;
        if (slot === 'A') uiPro.snapshotA = null;
        if (uiPro.slotLihat === slot) { uiPro.slotLihat = ''; uiPro.lihatSnapA = false; }
        gambarUlangLayar();
      },
    });
    return;
  }
  if (k === 'simpan-snap-a' && sesi) {
    menuAksiTerbuka = false;
    const klon = klonResep(sesi.resep);
    uiPro.snapshotA = klon;
    uiPro.snapshots.A = { resep: klon, label: tr('Snapshot A'), waktu: Date.now() };
    uiPro.lihatSnapA = false;
    uiPro.slotLihat = '';
    toast(tr('Snapshot A tersimpan'));
    gambarUlangLayar();
    return;
  }
  if (k === 'toggle-snap-a' && sesi && uiPro.snapshotA) {
    menuAksiTerbuka = false;
    uiPro.lihatSnapA = !uiPro.lihatSnapA;
    uiPro.slotLihat = uiPro.lihatSnapA ? 'A' : '';
    toast(tr(uiPro.lihatSnapA ? 'Menampilkan Snapshot A' : 'Kembali ke Editan B'));
    gambarUlangLayar();
    return;
  }
  if (k === 'pulih-snap-a' && sesi && uiPro.snapshotA) {
    menuAksiTerbuka = false;
    sesi.resep = klonResep(uiPro.snapshotA);
    uiPro.lihatSnapA = false;
    uiPro.slotLihat = '';
    komitResep('Snapshot A');
    toast(tr('Snapshot A dipulihkan'));
    gambarUlangLayar();
    return;
  }
  if (k === 'pas-foto' && sesi) {
    menuAksiTerbuka = false;
    const c = document.createElement('canvas');
    renderKeKanvas(sesi.asli || sesi.preview, sesi.resep, c, { daftarPreset: semuaPreset() });
    bukaDialogPasFoto({ sumber: c, nama: sesi.nama });
    return;
  }
  if (k === 'carousel' && sesi) {
    menuAksiTerbuka = false;
    const c = document.createElement('canvas');
    renderKeKanvas(sesi.asli || sesi.preview, sesi.resep, c, { daftarPreset: semuaPreset() });
    bukaDialogCarousel({ sumber: c, nama: sesi.nama });
    return;
  }
  if (k === 'clipping') {
    uiPro.tampilClipping = !uiPro.tampilClipping;
    toast(tr(uiPro.tampilClipping ? 'Zebra Clipping aktif (Merah=terang, Biru=gelap)' : 'Zebra Clipping dimatikan'));
    gambarUlangLayar();
    return;
  }
  if (k === 'soft-proof-toggle') {
    menuAksiTerbuka = false;
    if (uiPro.softProofProfil === 'tanpa') {
      uiPro.softProofProfil = 'coated-fogra39';
      toast(tr('Soft Proofing CMYK aktif (pratinjau kertas cetak)'));
    } else {
      uiPro.softProofProfil = 'tanpa';
      uiPro.tampilGamut = false;
      toast(tr('Soft Proofing CMYK dimatikan'));
    }
    gambarUlangLayar();
    return;
  }
  if (k === 'soft-proof-profil') {
    const pid = aksi?.dataset?.ftSpId || 'coated-fogra39';
    uiPro.softProofProfil = ambilProfilCmyk(pid).id;
    gambarUlangLayar();
    return;
  }
  if (k === 'soft-proof-gamut') {
    uiPro.tampilGamut = !uiPro.tampilGamut;
    toast(tr(uiPro.tampilGamut ? 'Peringatan Out-of-Gamut aktif (area cyan di luar gamut cetak)' : 'Peringatan Out-of-Gamut dimatikan'));
    gambarUlangLayar();
    return;
  }
  if (k === 'soft-proof-tutup') {
    uiPro.softProofProfil = 'tanpa';
    uiPro.tampilGamut = false;
    gambarUlangLayar();
    return;
  }
  if (k === 'scope-mode') {
    const urutan = ['hist', 'parade', 'waveform', 'vectorscope', 'falsecolor'];
    uiPro.scopeMode = urutan[(urutan.indexOf(uiPro.scopeMode) + 1) % urutan.length];
    gambarUlangLayar();
    return;
  }
  if (k === 'inspektor') {
    uiPro.inspektorAktif = !uiPro.inspektorAktif;
    if (uiPro.inspektorAktif) {
      uiPro.pipetWbAktif = false;
      toast(tr('Ketuk atau geser di foto untuk membaca nilai warna'));
    } else {
      uiPro.inspektorWarna = null;
    }
    gambarUlangLayar();
    return;
  }
  if (k === 'salin-hex' && uiPro.inspektorWarna?.hex) {
    try { navigator.clipboard?.writeText(uiPro.inspektorWarna.hex); } catch {}
    toast(`${uiPro.inspektorWarna.hex} ${tr('disalin')}`);
    return;
  }
  if (k === 'kirim-catatan' && sesi) {
    menuAksiTerbuka = false;
    gambarUlangLayar();
    eksporGambar(sesi.asli || sesi.preview, sesi.resep, {
      format: 'image/jpeg',
      kualitas: 0.92,
      maksSisi: 1920,
      daftarPreset: semuaPreset(),
    }).then(res => {
      if (res?.blob) return simpanKeCatatanBaru(res.blob, sesi.nama || 'dokumen-foto.jpg');
    }).catch(() => toast(tr('Gagal memasukkan foto ke catatan')));
    return;
  }
  if (k === 'batch') {
    menuAksiTerbuka = false;
    bukaDialogBatch({
      resepAktif: sesi ? sesi.resep : null,
      onSelesaiProyek: () => { if (!sesi) gambarUlangLayar(); },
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
  } else if (k === 'info-foto') {
    menuAksiTerbuka = false;
    bukaDialogInfoFoto(sesi);
  } else if (k === 'pipet-wb') {
    uiPro.pipetWbAktif = !uiPro.pipetWbAktif;
    const vp = document.getElementById('ft-viewport');
    if (vp) vp.classList.toggle('mode-pipet', uiPro.pipetWbAktif);
    gambarUlangPanelSaja();
    if (uiPro.pipetWbAktif) toast(tr('Ketuk area putih atau abu-abu di foto'));
  } else if (k === 'reset-tab') {
    const tabDef = TAB_ALAT.find(t => t.id === tabAktif);
    sesi.resep = resetBagianResep(sesi.resep, tabAktif);
    if (tabAktif === 'teks') uiPro.teksId = '';
    else if (tabAktif === 'lapisan') uiPro.lapisanId = '';
    else if (tabAktif === 'masker') uiPro.maskerId = '';
    else if (tabAktif === 'kurva') uiPro.kurvaTitikIdx = -1;
    komitResep();
    gambarUlangPanelSaja();
    renderKanvasSekarang(false);
    toast(`${tr(tabDef?.label || tabAktif)} ${tr('direset')}`);
  } else if (k === 'reset-semua') {
    menuAksiTerbuka = false;
    sesi.resep = resepAwal();
    uiPro.teksId = '';
    uiPro.lapisanId = '';
    uiPro.maskerId = '';
    uiPro.pointColorId = '';
    uiPro.kurvaTitikIdx = -1;
    uiPro.modeKeystone = false;
    uiPro.pcPipet = false;
    uiPro.pipetWbAktif = false;
    uiPro.maskerPipetWarna = false;
    uiPro.lapisanGayaBuka = false;
    uiPro.lapisanWarpBuka = false;
    uiPro.lapisanMaskerBuka = false;
    uiPro.seleksiTerbuka = false;
    uiPro.softProofProfil = 'tanpa';
    uiPro.tampilGamut = false;
    uiPro.softProofOog = 0;
    bersihkanSeleksiAktif();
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
      exifAsli: sesi.exif,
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
  if (cur !== 'foto') return;
  const el = e.target;

  /* Pencarian galeri proyek di Beranda (F3.4) */
  if (!sesi && el?.matches?.('[data-ft-cari-proyek]')) {
    cariProyek = el.value || '';
    const pos = el.selectionStart;
    gambarUlangLayar();
    const inp = document.querySelector('[data-ft-cari-proyek]');
    if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch {} }
    return;
  }
  if (!sesi) return;

  /* Slider Fase 1 & 6 Detail Pro */
  const sl = el?.closest?.('[data-ft-slider]');
  if (sl) {
    const k = sl.dataset.ftSlider;
    const v = Number(sl.value);
    if (!Number.isFinite(v)) return;
    sesi.resep[k] = v;
    const labelVal = sl.closest('.ft-slider-grup, .ft-intensitas-bar')?.querySelector('[data-ft-slider-val]');
    if (labelVal) {
      const adalahPersen = k === 'presetIntensitas' || k === 'lutIntensitas' || k === 'sharpenMask';
      if (k === 'sharpenRadius') labelVal.textContent = `${(v / 10).toFixed(1)} px`;
      else {
        const unit = k === 'lurus' ? '°' : (adalahPersen ? '%' : '');
        const tanda = (v > 0 && !adalahPersen) ? '+' : '';
        labelVal.textContent = `${tanda}${v}${unit}`;
      }
    }
    const pill = document.querySelector(`[data-ft-param="${k}"], [data-ft-crop-sub="${k}"]`);
    const fb = k === 'sharpenRadius' ? 10 : 0;
    if (pill) pill.classList.toggle('berubah', v !== fb);
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

  /* F6.5: Slider Koreksi Lensa (Distorsi & Defringe) */
  const lensaSl = el?.closest?.('[data-ft-lensa]');
  if (lensaSl) {
    const k = lensaSl.dataset.ftLensa;
    const v = Number(lensaSl.value) || 0;
    if (!sesi.resep.lensa) sesi.resep.lensa = { distorsi: 0, defringe: 0 };
    sesi.resep.lensa[k] = v;
    const labelVal = lensaSl.closest('.ft-slider-grup')?.querySelector('[data-ft-slider-val]');
    if (labelVal) labelVal.textContent = k === 'defringe' ? `${v}%` : `${v > 0 ? '+' : ''}${v}`;
    const pill = document.querySelector(`[data-ft-crop-sub="${k}"]`);
    if (pill) pill.classList.toggle('berubah', v !== 0);
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

  /* F6.1: Slider Color Calibration */
  const kalSl = el?.closest?.('[data-ft-kal]');
  if (kalSl) {
    const k = kalSl.dataset.ftKal;
    const v = Number(kalSl.value) || 0;
    sesi.resep.kalibrasi[k] = v;
    const b = document.querySelector(`[data-ft-val-kal="${k}"]`);
    if (b) b.textContent = `${v > 0 ? '+' : ''}${v}`;
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

  /* F6.3: Slider B&W Channel Mixer Pro */
  const bwSl = el?.closest?.('[data-ft-bw-sl]');
  if (bwSl) {
    const k = bwSl.dataset.ftBwSl;
    const v = Number(bwSl.value) || 0;
    sesi.resep.bw[k] = v;
    if (!sesi.resep.bw.aktif) sesi.resep.bw.aktif = true;
    const b = document.querySelector(`[data-ft-val-bw="${k}"]`);
    if (b) b.textContent = k === 'toningKuat' ? `${v}%` : `${v > 0 ? '+' : ''}${v}`;
    jadwalkanRenderKanvas({ draft: true });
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
      jadwalkanRenderKanvas({ draft: true });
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
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

  /* Input Teks */
  if (el?.matches?.('[data-ft-teks-isi]')) {
    const t = ambilTeksAktif();
    if (t) {
      t.isi = el.value.slice(0, 240);
      const idAman = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
        ? CSS.escape(t.id)
        : String(t.id).replace(/["\\]/g, '\\$&');
      const pill = document.querySelector(`[data-ft-teks-pilih="${idAman}"]`);
      if (pill) pill.textContent = t.isi.slice(0, 12) || tr('Teks');
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }
  if (el?.matches?.('[data-ft-teks-warna-pick]')) {
    const t = ambilTeksAktif();
    if (t) { t.warna = el.value; t.gradien = ''; jadwalkanRenderKanvas({ draft: true }); }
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
      if (b) {
        b.textContent = k === 'rotasi' ? `${v}°`
          : (k === 'opasitas' ? `${v}%` : (k === 'lengkung' && v > 0 ? `+${v}` : String(v)));
      }
      jadwalkanRenderKanvas({ draft: true });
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
      tampilkanPratinjauKuas(0.5, 0.5, 750);
    } else if (k === 'kuat') {
      uiPro.sensorKuat = v;
      const b = document.querySelector('[data-ft-val-ckuat]');
      if (b) {
        b.textContent = uiPro.coretAlat === 'loupe'
          ? `${(2 + (v / 100) * 2).toFixed(1)}×`
          : `${v}%`;
      }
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
    sesi.resep.bingkai.gradien = '';
    sesi.resep.bingkai.mesh = '';
    sesi.resep.bingkai.latarBuram = false;
    sesi.resep.bingkai.isianPerluas = 'standar';
    jadwalkanRenderKanvas({ draft: true });
    return;
  }
  const bingkaiSl = el?.closest?.('[data-ft-bingkai-sl]');
  if (bingkaiSl) {
    const k = bingkaiSl.dataset.ftBingkaiSl;
    const v = Number(bingkaiSl.value) || 0;
    sesi.resep.bingkai[k] = v;
    const sel = k === 'tebal' ? '[data-ft-val-btebal]'
      : (k === 'sudut' ? '[data-ft-val-bsudut]' : (k === 'noise' ? '[data-ft-val-bnoise]' : '[data-ft-val-bbay]'));
    const b = document.querySelector(sel);
    if (b) b.textContent = `${v}%`;
    jadwalkanRenderKanvas({ draft: true });
    return;
  }
  if (el?.matches?.('[data-ft-bingkai-teks]')) {
    sesi.resep.bingkai.teksBawah = el.value.slice(0, 64);
    jadwalkanRenderKanvas({ draft: true });
    return;
  }
  if (el?.matches?.('[data-ft-bingkai-judul]')) {
    sesi.resep.bingkai.teksJudul = el.value.slice(0, 48);
    jadwalkanRenderKanvas({ draft: true });
    return;
  }
  if (el?.matches?.('[data-ft-bingkai-sub]')) {
    sesi.resep.bingkai.teksSub = el.value.slice(0, 64);
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

  /* Input Bentuk Vektor & Generator QR (F6.13) */
  if (el?.matches?.('[data-ft-bentuk-isi]')) { uiPro.bentukIsi = el.value; return; }
  if (el?.matches?.('[data-ft-bentuk-garis]')) { uiPro.bentukGaris = el.value; return; }
  if (el?.matches?.('[data-ft-qr-teks]')) { uiPro.qrTeks = el.value.slice(0, 100); return; }
  if (el?.matches?.('[data-ft-qr-depan]')) { uiPro.qrDepan = el.value; return; }
  if (el?.matches?.('[data-ft-qr-latar]')) { uiPro.qrLatar = el.value; return; }

  /* Slider Masker Lapisan (F6.10) */
  const layMsl = el?.closest?.('[data-ft-lay-msl]');
  if (layMsl) {
    const l = ambilLapisanAktif();
    if (l) {
      const k = layMsl.dataset.ftLayMsl;
      const v = Number(layMsl.value) || 0;
      l[k] = v;
      const b = document.querySelector(k === 'maskerHalus' ? '[data-ft-val-lmhalus]' : '[data-ft-val-lmuk]');
      if (b) b.textContent = `${v}%`;
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }

  /* Slider Lapisan Overlay (F3.1) */
  const laySl = el?.closest?.('[data-ft-lay-sl]');
  if (laySl) {
    const l = ambilLapisanAktif();
    if (l) {
      const k = laySl.dataset.ftLaySl;
      const v = Number(laySl.value);
      l[k] = v;
      if (k === 'skala') {
        const b = document.querySelector('[data-ft-val-lskala]');
        if (b) b.textContent = `${Math.round(v * 100)}%`;
      } else if (k === 'rotasi') {
        const b = document.querySelector('[data-ft-val-lrot]');
        if (b) b.textContent = `${v}°`;
      } else if (k === 'opasitas') {
        const b = document.querySelector('[data-ft-val-lopas]');
        if (b) b.textContent = `${v}%`;
      }
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }

  /* Slider & Warna Gaya Lapisan / Stiker (F7.7), Warp 3D (F7.9), Adjustment Layers (F7.10), & Seleksi (F7.6) */
  const layGayaSl = el?.closest?.('[data-ft-lay-gaya-sl]');
  if (layGayaSl && sesi) {
    const l = ambilLapisanAktif();
    if (l) {
      l.gaya = l.gaya || gayaLayerAwal();
      const k = layGayaSl.dataset.ftLayGayaSl;
      const v = Number(layGayaSl.value) || 0;
      l.gaya[k] = v;
      const petaG = {
        strokeLebar: ['[data-ft-val-lgstroke]', `${v}px`],
        shadowKuat:  ['[data-ft-val-lgsh]', `${v}%`],
        shadowBlur:  ['[data-ft-val-lgshb]', String(v)],
        shadowY:     ['[data-ft-val-lgshy]', String(v)],
        glowKuat:    ['[data-ft-val-lgglow]', `${v}%`],
        glowRadius:  ['[data-ft-val-lgglowr]', String(v)],
      };
      const ent = petaG[k];
      if (ent) { const b = document.querySelector(ent[0]); if (b) b.textContent = ent[1]; }
      if ((k === 'shadowKuat' && !document.querySelector('[data-ft-val-lgshb]') && v > 0)
        || (k === 'glowKuat' && !document.querySelector('[data-ft-val-lgglowr]') && v > 0)) {
        gambarUlangPanelSaja();
      }
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }
  const layGayaWarna = el?.closest?.('[data-ft-lay-gaya-warna]');
  if (layGayaWarna && sesi) {
    const l = ambilLapisanAktif();
    if (l) {
      l.gaya = l.gaya || gayaLayerAwal();
      l.gaya[layGayaWarna.dataset.ftLayGayaWarna] = layGayaWarna.value;
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }
  const layWarpSl = el?.closest?.('[data-ft-lay-warp-sl]');
  if (layWarpSl && sesi) {
    const l = ambilLapisanAktif();
    if (l) {
      const v = Number(layWarpSl.value) || 0;
      l.warpMode = 'lengkung';
      l.warpLengkung = v;
      const b = document.querySelector('[data-ft-val-lwk]');
      if (b) b.textContent = String(v);
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }
  const layWarpS = el?.closest?.('[data-ft-lay-warp-s]');
  if (layWarpS && sesi) {
    const l = ambilLapisanAktif();
    if (l) {
      const [idxStr, axis] = layWarpS.dataset.ftLayWarpS.split(':');
      const idx = Number(idxStr);
      const v = Number(layWarpS.value) || 0;
      l.warpMode = 'perspektif';
      if (!Array.isArray(l.warpSudut) || l.warpSudut.length !== 4) {
        l.warpSudut = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
      }
      l.warpSudut[idx][axis] = v / 100;
      const b = document.querySelector(`[data-ft-val-lws${idx}]`);
      if (b) b.textContent = `${v}%`;
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }
  const layAdjSl = el?.closest?.('[data-ft-lay-adj-sl]');
  if (layAdjSl && sesi) {
    const l = ambilLapisanAktif();
    if (l && l.tipe === 'penyesuaian') {
      const k = layAdjSl.dataset.ftLayAdjSl;
      const v = Number(layAdjSl.value) || 0;
      l.adj = l.adj || {};
      l.adj[k] = v;
      const petaA = {
        exposure: '[data-ft-val-adjexp]',
        contrast: '[data-ft-val-adjcon]',
        saturation: '[data-ft-val-adjsat]',
        temperature: '[data-ft-val-adjtmp]',
      };
      const b = document.querySelector(petaA[k]);
      if (b) b.textContent = String(v);
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }
  const layAdjWarna = el?.closest?.('[data-ft-lay-adj-warna]');
  if (layAdjWarna && sesi) {
    const l = ambilLapisanAktif();
    if (l && l.tipe === 'penyesuaian') {
      l.adj = l.adj || {};
      l.adj[layAdjWarna.dataset.ftLayAdjWarna] = layAdjWarna.value;
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }
  const selSl = el?.closest?.('[data-ft-sel-sl]');
  if (selSl && sesi) {
    const k = selSl.dataset.ftSelSl;
    const v = Number(selSl.value) || 0;
    uiPro[k] = v;
    if (k === 'seleksiTol') { const b = document.querySelector('[data-ft-val-seltol]'); if (b) b.textContent = String(v); }
    else if (k === 'seleksiExpand') { const b = document.querySelector('[data-ft-val-selexp]'); if (b) b.textContent = `${v > 0 ? `+${v}` : v}px`; }
    else if (k === 'seleksiFeather') { const b = document.querySelector('[data-ft-val-selfth]'); if (b) b.textContent = `${v}px`; }
    if (uiPro.seleksiSeed || uiPro.seleksiTitik.length >= 3) jalankanSeleksiDanPratinjau();
    return;
  }

  /* Slider Masker Selektif (F3.2) */
  const mskSl = el?.closest?.('[data-ft-msk-sl]');
  if (mskSl) {
    const m = ambilMaskerAktif();
    if (m) {
      const k = mskSl.dataset.ftMskSl;
      const v = Number(mskSl.value) || 0;
      m[k] = v;
      if (k === 'ukuran') {
        const b = document.querySelector('[data-ft-val-muk]');
        if (b) b.textContent = `${v}%`;
        tampilkanPratinjauKuas(0.5, 0.5, 750);
      } else if (k === 'feather') {
        const b = document.querySelector('[data-ft-val-mfth]');
        if (b) b.textContent = `${v}%`;
      } else if (k === 'lMin') {
        if (v > m.lMax) m.lMax = v;
        const b = document.querySelector('[data-ft-val-mlmin]');
        if (b) b.textContent = `${v}%`;
      } else if (k === 'lMax') {
        if (v < m.lMin) m.lMin = v;
        const b = document.querySelector('[data-ft-val-mlmax]');
        if (b) b.textContent = `${v}%`;
      } else if (k === 'cRentang') {
        const b = document.querySelector('[data-ft-val-mcren]');
        if (b) b.textContent = String(v);
      } else if (k === 'cHalus') {
        const b = document.querySelector('[data-ft-val-mchal]');
        if (b) b.textContent = String(v);
      } else {
        const b = document.querySelector('[data-ft-val-mparam]');
        if (b) b.textContent = `${v > 0 ? '+' : ''}${v}`;
        const pill = document.querySelector(`[data-ft-msk-param="${k}"]`);
        if (pill) pill.classList.toggle('berubah', v !== 0);
      }
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }
  if (el?.matches?.('[data-ft-msk-warna]')) {
    const m = ambilMaskerAktif();
    if (m && m.jenis === 'color') {
      m.cTarget = el.value;
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }

  /* F6.9: Slider Liquify Warp */
  const lqSl = el?.closest?.('[data-ft-lq-sl]');
  if (lqSl) {
    const k = lqSl.dataset.ftLqSl;
    const v = Number(lqSl.value) || 0;
    if (k === 'ukuran') {
      uiPro.liquifyUkuran = v;
      const b = document.querySelector('[data-ft-val-lquk]');
      if (b) b.textContent = `${v}%`;
      tampilkanPratinjauKuas(0.5, 0.5, 750);
    } else if (k === 'kuat') {
      uiPro.liquifyKuat = v;
      const b = document.querySelector('[data-ft-val-lqkuat]');
      if (b) b.textContent = `${v}%`;
    }
    return;
  }

  /* Slider Retouch Lokal (F3.3) */
  const rtSl = el?.closest?.('[data-ft-rt-sl]');
  if (rtSl) {
    const k = rtSl.dataset.ftRtSl;
    const v = Number(rtSl.value) || 0;
    if (k === 'ukuran') {
      uiPro.retouchUkuran = v;
      const b = document.querySelector('[data-ft-val-ruk]');
      if (b) b.textContent = `${v}%`;
      tampilkanPratinjauKuas(0.5, 0.5, 750);
    } else if (k === 'lembut') {
      uiPro.retouchLembut = v;
      const b = document.querySelector('[data-ft-val-rlem]');
      if (b) b.textContent = `${v}%`;
    } else if (k === 'opasitas') {
      uiPro.retouchOpasitas = v;
      const b = document.querySelector('[data-ft-val-ropas]');
      if (b) b.textContent = `${v}%`;
    }
    return;
  }

  /* Input Efek Optik, Analog, Distorsi, & Artistik (F4.5 + F5.5) */
  const efekSl = el?.closest?.('[data-ft-efek-sl]');
  if (efekSl) {
    const k = efekSl.dataset.ftEfekSl;
    const v = Number(efekSl.value) || 0;
    sesi.resep.efek[k] = (k === 'aiRelightX' || k === 'aiRelightY') ? (v / 100) : v;
    const petaEfek = {
      bokehKuat:       ['[data-ft-val-bkuat]', `${v}%`],
      bokehUkuran:     ['[data-ft-val-buk]',   `${v}%`],
      bokehSudut:      ['[data-ft-val-bsud]',  `${v}°`],
      leakKuat:        ['[data-ft-val-lkuat]', `${v}%`],
      bloomKuat:       ['[data-ft-val-bloom]', `${v}%`],
      debuKuat:        ['[data-ft-val-debu]',  `${v}%`],
      flareKuat:       ['[data-ft-val-fkuat]', `${v}%`],
      rgbSplit:        ['[data-ft-val-rgb]',   `${v}%`],
      colorPopRentang: ['[data-ft-val-popr]',  `${v}°`],
      gayaKuat:        ['[data-ft-val-gkuat]', `${v}%`],
      matchKuat:       ['[data-ft-val-mkuat]', `${v}%`],
      chromaToleransi: ['[data-ft-val-ctol]',  String(v)],
      aiSubjekBokeh:   ['[data-ft-val-aibokeh]',   `${v}%`],
      aiSubjekFeather: ['[data-ft-val-aifeather]', String(v)],
      aiSubjekKoreksi: ['[data-ft-val-aikor]',     v > 0 ? `+${v}` : String(v)],
      aiSoftSkin:      ['[data-ft-val-aiskin]',    `${v}%`],
      aiTerangWajah:   ['[data-ft-val-aiterang]',  v > 0 ? `+${v}` : String(v)],
      aiRambutKuat:    ['[data-ft-val-airambut]',  `${v}%`],
      aiMalamKuat:     ['[data-ft-val-aimalam]',   `${v}%`],
      aiRestorasiWajah:['[data-ft-val-airest]',    `${v}%`],
      aiDepthBlur:     ['[data-ft-val-aidblur]',   `${v}%`],
      aiDepthFokus:    ['[data-ft-val-aidfok]',    `${v}%`],
      aiDepthKabut:    ['[data-ft-val-aidkab]',    `${v}%`],
      aiLangitKuat:    ['[data-ft-val-ailangit]',  `${v}%`],
      aiWarnaBwKuat:   ['[data-ft-val-aibw]',      `${v}%`],
      aiIlustrasiKuat: ['[data-ft-val-aiilus]',    `${v}%`],
      halasiKuat:      ['[data-ft-val-halasi]',    `${v}%`],
      halasiAmbang:    ['[data-ft-val-halamb]',    String(v)],
      halasiRadius:    ['[data-ft-val-halrad]',    String(v)],
      grainFilmKuat:   ['[data-ft-val-gfilm]',     `${v}%`],
      grainFilmUkuran: ['[data-ft-val-gfilmuk]',   String(v)],
      grainFilmWarna:  ['[data-ft-val-gfilmwr]',   `${v}%`],
      fsRatakan:       ['[data-ft-val-fsrata]',    `${v}%`],
      fsTekstur:       ['[data-ft-val-fstek]',     `${v > 0 ? '+' : ''}${v}%`],
      aiBayanganKuat:  ['[data-ft-val-aibay]',     `${v}%`],
      aiBayanganSudut: ['[data-ft-val-aibaysud]',  `${v > 0 ? '+' : ''}${v}°`],
      aiBayanganPanjang:['[data-ft-val-aibaypj]',  `${v}%`],
      aiBayanganLembut:['[data-ft-val-aibaylmb]',  String(v)],
      aiRelightKuat:   ['[data-ft-val-airelk]',    `${v}%`],
      aiRelightAmbient:['[data-ft-val-airelamb]',  `${v}%`],
      aiRelightX:      ['[data-ft-val-airelx]',    `${v}%`],
      aiRelightY:      ['[data-ft-val-airely]',    `${v}%`],
      aiDeblurKuat:    ['[data-ft-val-aideb]',     `${v}%`],
      aiDeblurPanjang: ['[data-ft-val-aidebpj]',   `${v}px`],
      aiDeblurSudut:   ['[data-ft-val-aidebsud]',  `${v}°`],
      aiGlareKuat:     ['[data-ft-val-aiglare]',   `${v}%`],
      aiMoireKuat:     ['[data-ft-val-aimoire]',   `${v}%`],
      anamorfKuat:     ['[data-ft-val-anamorf]',   `${v}%`],
      ortonKuat:       ['[data-ft-val-orton]',     `${v}%`],
      airKuat:         ['[data-ft-val-airk]',      `${v}%`],
      airHorizon:      ['[data-ft-val-airh]',      `${v}%`],
      tinyPlanetKuat:  ['[data-ft-val-tpk]',       `${v}%`],
      tinyPlanetPutar: ['[data-ft-val-tpp]',       `${v}°`],
      vhsKuat:         ['[data-ft-val-vhs]',       `${v}%`],
      glitchKuat:      ['[data-ft-val-glitch]',    `${v}%`],
      mangaKuat:       ['[data-ft-val-mangak]',    `${v}%`],
      visiKuat:        ['[data-ft-val-visik]',     `${v}%`],
    };
    const entri = petaEfek[k];
    if (entri) { const b = document.querySelector(entri[0]); if (b) b.textContent = entri[1]; }
    if (k === 'halasiKuat' || k === 'grainFilmKuat' || k === 'aiBayanganKuat' || k === 'aiRelightKuat' || k === 'aiDeblurKuat'
      || k === 'anamorfKuat' || k === 'airKuat' || k === 'tinyPlanetKuat') {
      const perluSub = (k === 'halasiKuat' && !document.querySelector('[data-ft-val-halamb]') && v > 0)
        || (k === 'grainFilmKuat' && !document.querySelector('[data-ft-val-gfilmuk]') && v > 0)
        || (k === 'aiBayanganKuat' && !document.querySelector('[data-ft-val-aibaysud]') && v > 0)
        || (k === 'aiRelightKuat' && !document.querySelector('[data-ft-val-airelx]') && v > 0)
        || (k === 'aiDeblurKuat' && !document.querySelector('[data-ft-val-aidebpj]') && v > 0)
        || (k === 'anamorfKuat' && !document.querySelector('[data-ft-efek-anamorf]') && v > 0)
        || (k === 'airKuat' && !document.querySelector('[data-ft-val-airh]') && v > 0)
        || (k === 'tinyPlanetKuat' && !document.querySelector('[data-ft-val-tpp]') && v > 0);
      if (perluSub) gambarUlangPanelSaja();
    }
    jadwalkanRenderKanvas({ draft: true });
    return;
  }
  if (el?.matches?.('[data-ft-ai-relight-warna]') && sesi) {
    sesi.resep.efek.aiRelightWarna = el.value;
    if (!sesi.resep.efek.aiRelightKuat) sesi.resep.efek.aiRelightKuat = 60;
    jadwalkanRenderKanvas({ draft: true });
    return;
  }
  const pcSl = el?.closest?.('[data-ft-pc-sl]');
  if (pcSl && sesi) {
    const daftar = sesi.resep.efek.pointColor || [];
    const target = daftar.find(p => p.id === uiPro.pointColorId) || daftar[0];
    if (target) {
      const k = pcSl.dataset.ftPcSl;
      const v = Number(pcSl.value) || 0;
      target[k] = v;
      const b = document.querySelector(`[data-ft-val-pc="${k}"]`);
      if (b) b.textContent = k === 'rentang' ? String(v) : `${v > 0 ? '+' : ''}${v}${k === 'hue' ? '°' : ''}`;
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }
  if (el?.matches?.('[data-ft-pc-warna]') && sesi) {
    const daftar = sesi.resep.efek.pointColor || [];
    const target = daftar.find(p => p.id === uiPro.pointColorId) || daftar[0];
    if (target) {
      target.target = el.value;
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }
  if (el?.matches?.('[data-ft-ai-warna-pick]')) {
    sesi.resep.efek.aiSubjekWarna = el.value;
    jadwalkanRenderKanvas({ draft: true });
    return;
  }
  if (el?.matches?.('[data-ft-ai-rambut-pick]')) {
    sesi.resep.efek.aiRambutWarna = el.value;
    if (!sesi.resep.efek.aiRambutKuat) sesi.resep.efek.aiRambutKuat = 55;
    jadwalkanRenderKanvas({ draft: true });
    return;
  }
  if (el?.matches?.('[data-ft-efek-chroma-target]')) {
    sesi.resep.efek.chromaTarget = el.value;
    jadwalkanRenderKanvas({ draft: true });
    return;
  }
  if (el?.matches?.('[data-ft-efek-tgl-teks]')) {
    sesi.resep.efek.tanggalTeks = el.value.slice(0, 24);
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

  /* Input Watermark 1-Ketuk (F4.7) */
  if (el?.matches?.('[data-ft-wm-teks]')) {
    sesi.resep.watermark.teks = el.value.slice(0, 64);
    jadwalkanRenderKanvas({ draft: true });
    return;
  }
  const wmSl = el?.closest?.('[data-ft-wm-sl]');
  if (wmSl) {
    const k = wmSl.dataset.ftWmSl;
    const v = Number(wmSl.value) || 0;
    sesi.resep.watermark[k] = v;
    if (k === 'ukuran') { const b = document.querySelector('[data-ft-val-wmuk]'); if (b) b.textContent = `${v}%`; }
    else if (k === 'opasitas') { const b = document.querySelector('[data-ft-val-wmop]'); if (b) b.textContent = `${v}%`; }
    jadwalkanRenderKanvas({ draft: true });
  }
}

function onChange(e) {
  if (cur !== 'foto') return;
  if (e.target && (e.target.id === 'ft-file-input' || e.target.id === 'ft-kamera-input')) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) bukaBlobKeStudio(file, { nama: file.name || `kamera-${Date.now()}.jpg` });
    return;
  }
  if (e.target && e.target.id === 'ft-preset-import-input') {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      const baca = typeof file.text === 'function'
        ? file.text()
        : new Promise((res, rej) => {
            const fr = new FileReader();
            fr.onload = () => res(String(fr.result || ''));
            fr.onerror = () => rej(fr.error);
            fr.readAsText(file);
          });
      baca.then(txt => {
        const hasil = imporPresetKustomJson(txt);
        if (hasil.ok) {
          cacheThumbPreset.clear();
          grupPresetAktif = 'kustom';
          if (sesi) gambarUlangPanelSaja();
          toast(`${hasil.ditambah} ${tr('preset kustom diimpor')}`);
        } else {
          toast(tr(hasil.galat || 'Gagal mengimpor preset'));
        }
      }).catch(() => toast(tr('Gagal mengimpor preset')));
    }
    return;
  }
  if (e.target && e.target.id === 'ft-lut-import-input') {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      const baca = typeof file.text === 'function'
        ? file.text()
        : new Promise((res, rej) => {
            const fr = new FileReader();
            fr.onload = () => res(String(fr.result || ''));
            fr.onerror = () => rej(fr.error);
            fr.readAsText(file);
          });
      baca.then(txt => {
        const hasil = simpanLutDariTeks(txt, file.name);
        if (hasil.ok) {
          grupPresetAktif = 'lut';
          if (sesi) {
            sesi.resep.lutId = hasil.lut.id;
            sesi.resep.lutIntensitas = 100;
            komitResep();
            gambarUlangPanelSaja();
            jadwalkanRenderKanvas();
          }
          toast(`${tr('3D LUT dimuat')}: ${hasil.lut.nama}`);
        } else {
          toast(tr(hasil.alasan || 'Gagal memuat berkas .CUBE'));
        }
      }).catch(() => toast(tr('Gagal memuat berkas .CUBE')));
    }
    return;
  }
  if (e.target && e.target.id === 'ft-match-input' && sesi) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      hitungStatistikReferensiDariBlob(file).then(stat => {
        if (!stat || !sesi) { toast(tr('Gagal membaca warna foto referensi')); return; }
        sesi.resep.efek.matchStat = stat;
        if (!sesi.resep.efek.matchKuat) sesi.resep.efek.matchKuat = 80;
        komitResep();
        gambarUlangPanelSaja();
        jadwalkanRenderKanvas();
        toast(tr('Mood warna foto referensi diterapkan'));
      }).catch(() => toast(tr('Gagal membaca warna foto referensi')));
    }
    return;
  }
  if (e.target && e.target.id === 'ft-overlay-input' && sesi) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      muatOverlayDataUrl(file).then(info => {
        if (!sesi) return;
        const baru = buatLapisanOverlay({
          nama: info.nama,
          dataUrl: info.dataUrl,
          rasio: info.rasio,
        });
        sesi.resep.lapisan.push(baru);
        uiPro.lapisanId = baru.id;
        komitResep();
        gambarUlangPanelSaja();
        jadwalkanRenderKanvas();
        toast(tr('Lapisan overlay ditambahkan'));
      }).catch(() => toast(tr('Gagal memuat gambar overlay')));
    }
    return;
  }
  if (e.target && e.target.id === 'ft-font-input' && sesi) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const entri = await simpanFontKustom(file.name, String(reader.result || ''));
          if (!sesi) return;
          const t = ambilTeksAktif();
          if (t) {
            t.font = entri.id;
            komitResep();
          }
          gambarUlangPanelSaja();
          jadwalkanRenderKanvas();
          toast(`${tr('Font dimuat')}: ${entri.nama}`);
        } catch (err) {
          toast(tr(err?.message || 'Gagal memuat font lokal'));
        }
      };
      reader.readAsDataURL(file);
    }
    return;
  }
  if (sesi && e.target?.matches?.('[data-ft-slider], [data-ft-lensa], [data-ft-kal], [data-ft-bw-sl], [data-ft-hsl], [data-ft-pc-sl], [data-ft-pc-warna], [data-ft-grading], [data-ft-teks-isi], [data-ft-teks-sl], [data-ft-teks-warna-pick], [data-ft-bingkai-sl], [data-ft-bingkai-teks], [data-ft-bingkai-judul], [data-ft-bingkai-sub], [data-ft-bingkai-warna-pick], [data-ft-lay-sl], [data-ft-lay-msl], [data-ft-lay-gaya-sl], [data-ft-lay-gaya-warna], [data-ft-lay-warp-sl], [data-ft-lay-warp-s], [data-ft-lay-adj-sl], [data-ft-lay-adj-warna], [data-ft-msk-sl], [data-ft-msk-warna], [data-ft-efek-sl], [data-ft-ai-relight-warna], [data-ft-efek-chroma-target], [data-ft-efek-tgl-teks], [data-ft-wm-teks], [data-ft-wm-sl]')) {
    sedangSeretRange = false;
    komitResep();
    if (e.target.matches('[data-ft-pc-warna]')) gambarUlangPanelSaja();
    if (lastRenderDraft) renderKanvasSekarang(false);
  }
}

function onSubmit(e) {
  if (cur !== 'foto') return;
  const form = e.target?.closest?.('[data-ft-rename-form]');
  if (!form) return;
  e.preventDefault();
  const id = form.dataset.ftRenameForm;
  const val = form.querySelector('[data-ft-rename-input]')?.value?.trim();
  ubahNamaProyekId = '';
  if (val && P.ubahNamaProyek(id, val)) {
    toast(tr('Nama proyek diperbarui'));
  }
  gambarUlangLayar();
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
  if (!vp || !vp.contains(e.target) || e.target.closest('.ft-zoom-bar, .ft-scope-wrap, .ft-inspektor-kartu')) return;

  /* 0a. Color Inspector (F6.6): ketuk/geser di foto untuk baca HEX / RGB / HSL */
  if (uiPro.inspektorAktif && !modeSplit) {
    const pos = koordinatKanvasNorm(e);
    if (pos) {
      e.preventDefault();
      bacaWarnaInspektorDi(pos.x, pos.y);
      gestur = { jenis: 'inspektor', id: e.pointerId };
      return;
    }
  }

  /* 0b. Pipet White Balance (Eyedropper) di tab Warna (F4.6) */
  if (tabAktif === 'warna' && uiPro.pipetWbAktif && !modeSplit) {
    const pos = koordinatKanvasNorm(e);
    if (pos) {
      e.preventDefault();
      const rgb = ambilSampelRgbDasar(sesi.preview, sesi.resep, pos.x, pos.y);
      uiPro.pipetWbAktif = false;
      vp.classList.remove('mode-pipet');
      if (rgb) {
        const wb = hitungWhiteBalanceDariRgb(rgb.r, rgb.g, rgb.b);
        sesi.resep.temperature = wb.temperature;
        sesi.resep.tint = wb.tint;
        komitResep();
        gambarUlangPanelSaja();
        renderKanvasSekarang(false);
        toast(`${tr('White Balance dikalibrasi')} (${wb.temperature >= 0 ? '+' : ''}${wb.temperature} / ${wb.tint >= 0 ? '+' : ''}${wb.tint})`);
      } else {
        gambarUlangPanelSaja();
      }
      return;
    }
  }

  /* 0c. Pipet Point Color Pro di tab HSL (F7.1) */
  if (tabAktif === 'hsl' && uiPro.hslMode === 'point' && uiPro.pcPipet && !modeSplit) {
    const pos = koordinatKanvasNorm(e);
    if (pos) {
      e.preventDefault();
      const rgb = ambilSampelRgbDasar(sesi.preview, sesi.resep, pos.x, pos.y);
      uiPro.pcPipet = false;
      vp.classList.remove('mode-pipet');
      if (rgb) {
        const info = rgbKeInfoWarna(rgb.r, rgb.g, rgb.b);
        const daftar = sesi.resep.efek.pointColor || (sesi.resep.efek.pointColor = []);
        let target = daftar.find(p => p.id === uiPro.pointColorId) || daftar[0];
        if (!target && daftar.length < MAKS_POINT_COLOR) {
          target = buatPointColor(info.hex.toLowerCase());
          daftar.push(target);
          uiPro.pointColorId = target.id;
        } else if (target) {
          target.target = info.hex.toLowerCase();
        }
        komitResep();
        gambarUlangPanelSaja();
        renderKanvasSekarang(false);
        toast(`${tr('Point Color dipilih')}: ${info.hex}`);
      } else {
        gambarUlangPanelSaja();
      }
      return;
    }
  }

  /* 0c. Pindahkan pusat fokus Bokeh / Tilt-Shift atau posisi Rainbow Flare langsung di kanvas (F4.5 + F5.5) */
  if (tabAktif === 'efek' && uiPro.efekSub === 'bokeh' && sesi.resep.efek.bokehJenis !== 'tanpa' && !modeSplit) {
    const pos = koordinatKanvasNorm(e);
    if (pos) {
      e.preventDefault();
      sesi.resep.efek.bokehCx = pos.x;
      sesi.resep.efek.bokehCy = pos.y;
      gestur = { jenis: 'bokeh-fokus', id: e.pointerId };
      jadwalkanRenderKanvas({ draft: true });
      return;
    }
  }
  if (tabAktif === 'efek' && uiPro.efekSub === 'leak' && sesi.resep.efek.flareJenis !== 'tanpa' && !modeSplit) {
    const pos = koordinatKanvasNorm(e);
    if (pos) {
      e.preventDefault();
      sesi.resep.efek.flareX = pos.x;
      sesi.resep.efek.flareY = pos.y;
      gestur = { jenis: 'flare-fokus', id: e.pointerId };
      jadwalkanRenderKanvas({ draft: true });
      return;
    }
  }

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

  /* 2. Seret pegangan 4-Sudut Keystone (F5.8) */
  const ksPt = e.target.closest('[data-ft-ks-pt]');
  if (ksPt && tabAktif === 'crop' && uiPro.modeKeystone) {
    e.preventDefault();
    const ov = document.getElementById('ft-ks-overlay');
    const rect = ov?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    gestur = {
      jenis: 'keystone',
      id: e.pointerId,
      pt: ksPt.dataset.ftKsPt,
      rect,
    };
    ksPt.setPointerCapture?.(e.pointerId);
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

  /* 2a. Pegangan Kotak Seleksi Interaktif (Putar / Skala / Hapus) untuk Teks & Lapisan (F4.2) */
  const selPeg = e.target.closest('[data-ft-sel-peg]');
  if (selPeg && (tabAktif === 'teks' || tabAktif === 'lapisan')) {
    const mode = selPeg.dataset.ftSelPeg;
    if (mode === 'hapus') return; /* ditangani oleh onClick agar aksesibel via keyboard & sentuh */
    const item = tabAktif === 'teks' ? ambilTeksAktif() : ambilLapisanAktif();
    const kanvas = document.getElementById('ft-kanvas');
    if (!item || !kanvas || (tabAktif === 'lapisan' && item.kunci)) return;
    const rect = kanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    e.preventDefault();
    const cxPx = rect.left + item.x * rect.width;
    const cyPx = rect.top + item.y * rect.height;
    const sudutAwal = Math.atan2(e.clientY - cyPx, e.clientX - cxPx);
    const jarakAwal = Math.max(12, Math.hypot(e.clientX - cxPx, e.clientY - cyPx));
    gestur = {
      jenis: mode === 'putar' ? 'sel-putar' : 'sel-skala',
      id: e.pointerId,
      tab: tabAktif,
      itemId: item.id,
      cxPx,
      cyPx,
      sudutAwal,
      jarakAwal,
      rotasiAwal: item.rotasi || 0,
      nilaiAwal: tabAktif === 'teks' ? (item.ukuran ?? 7) : (item.skala ?? 0.4),
    };
    selPeg.setPointerCapture?.(e.pointerId);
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
      if (alat === 'langkah') {
        const nomor = nomorLangkahBerikutnya(sesi.resep.goresan);
        sesi.resep.goresan.push({
          id: 'g_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
          jenis: 'langkah',
          mode: 'kotak',
          warna: uiPro.coretWarna || '#ef4444',
          tebal: Math.max(14, uiPro.coretTebal || 18),
          opasitas: uiPro.coretOpasitas || 100,
          kuat: 60,
          nomor,
          x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y,
        });
        komitResep('Nomor Langkah');
        gambarUlangPanelSaja();
        jadwalkanRenderKanvas();
        return;
      }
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

  /* 2d0. Smart Selection: Magic Wand CIE Lab & Lasso Bebas di tab Lapisan (F7.6) */
  if (tabAktif === 'lapisan' && uiPro.seleksiTerbuka && !modeSplit) {
    const pos = koordinatKanvasNorm(e);
    if (pos) {
      e.preventDefault();
      if (uiPro.seleksiMode === 'wand') {
        uiPro.seleksiSeed = { x: pos.x, y: pos.y };
        uiPro.seleksiTitik = [];
        jalankanSeleksiDanPratinjau();
        return;
      }
      uiPro.seleksiSeed = null;
      uiPro.seleksiTitik = [{ x: pos.x, y: pos.y }];
      gestur = { jenis: 'seleksi-lasso', id: e.pointerId };
      return;
    }
  }

  /* 2d. Seret Lapisan Overlay atau Kuas Masker Lapisan langsung di Kanvas (F3.1 + F6.10) */
  if (tabAktif === 'lapisan' && sesi.resep.lapisan.length && !modeSplit) {
    const pos = koordinatKanvasNorm(e);
    if (pos) {
      const aktifLay = ambilLapisanAktif();
      if (aktifLay && aktifLay.tipe !== 'penyesuaian' && !aktifLay.kunci && aktifLay.tampil && aktifLay.maskerJenis === 'kuas') {
        e.preventDefault();
        const k = document.getElementById('ft-kanvas');
        const loc = kanvasKeLokalLapisan(pos.x, pos.y, aktifLay, k?.width || 800, k?.height || 800);
        if (!Array.isArray(aktifLay.maskerTitik)) aktifLay.maskerTitik = [];
        const modeBit = uiPro.lapisanKuasMode === 'pulih' ? 1 : 0;
        if (aktifLay.maskerTitik.length < 240) {
          aktifLay.maskerTitik.push([jepit(loc.lx, 0, 1), jepit(loc.ly, 0, 1), modeBit]);
        }
        gestur = { jenis: 'lapisan-masker-kuas', id: e.pointerId, lapisan: aktifLay, modeBit };
        jadwalkanRenderKanvas({ draft: true });
        return;
      }
      let target = aktifLay && aktifLay.tipe !== 'penyesuaian' ? aktifLay : null;
      let minD = 0.22;
      for (const l of sesi.resep.lapisan) {
        if (!l.tampil || l.tipe === 'penyesuaian') continue;
        const d = Math.hypot(l.x - pos.x, l.y - pos.y);
        if (d < minD) { minD = d; target = l; }
      }
      if (target && !target.kunci) {
        e.preventDefault();
        if (uiPro.lapisanId !== target.id) {
          uiPro.lapisanId = target.id;
          gambarUlangPanelSaja();
        }
        gestur = {
          jenis: 'lapisan',
          id: e.pointerId,
          lapisanId: target.id,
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

  /* 2e. Interaksi Masker Selektif langsung di Kanvas: Linear, Radial, Kuas, & Pipet Warna (F3.2 / F6.7) */
  if (tabAktif === 'masker' && sesi.resep.masker.length && !modeSplit) {
    const m = ambilMaskerAktif();
    const pos = koordinatKanvasNorm(e);
    if (m && pos) {
      if (m.jenis === 'color' && uiPro.maskerPipetWarna) {
        e.preventDefault();
        const rgb = ambilSampelRgbDasar(sesi.preview, sesi.resep, pos.x, pos.y);
        uiPro.maskerPipetWarna = false;
        vp.classList.remove('mode-pipet');
        if (rgb) {
          const info = rgbKeInfoWarna(rgb.r, rgb.g, rgb.b);
          m.cTarget = info.hex.toLowerCase();
          komitResep();
          gambarUlangPanelSaja();
          renderKanvasSekarang(false);
          toast(`${tr('Warna masker dipilih')}: ${info.hex}`);
        }
        return;
      }
      if (m.jenis !== 'luminance' && m.jenis !== 'color') {
        e.preventDefault();
        if (m.jenis === 'linear') {
          m.x1 = pos.x; m.y1 = pos.y;
          m.x2 = jepit(pos.x, 0, 1); m.y2 = jepit(pos.y + 0.05, 0, 1);
          gestur = { jenis: 'masker-linear', id: e.pointerId, masker: m };
        } else if (m.jenis === 'radial') {
          const d = Math.hypot((pos.x - m.cx) / Math.max(0.05, m.rx), (pos.y - m.cy) / Math.max(0.05, m.ry));
          if (d > 0.65 && d < 1.35) {
            gestur = { jenis: 'masker-radial-ukuran', id: e.pointerId, masker: m };
          } else {
            gestur = {
              jenis: 'masker-radial-geser',
              id: e.pointerId,
              masker: m,
              rect: pos.rect,
              startX: e.clientX,
              startY: e.clientY,
              awalCx: m.cx,
              awalCy: m.cy,
            };
          }
        } else if (m.jenis === 'kuas') {
          if (m.titik.length < 260) m.titik.push([pos.x, pos.y]);
          gestur = { jenis: 'masker-kuas', id: e.pointerId, masker: m };
          tampilkanPratinjauKuas(pos.x, pos.y);
        }
        jadwalkanRenderKanvas({ draft: true });
        return;
      }
    }
  }

  /* 2f. Retouch Lokal & Liquify Warp langsung di Kanvas (F3.3 / F6.8 / F6.9) */
  if (tabAktif === 'retouch' && !modeSplit) {
    const pos = koordinatKanvasNorm(e);
    if (pos) {
      e.preventDefault();
      if (uiPro.retouchSub === 'liquify') {
        if (sesi.resep.liquify.length >= MAKS_LIQUIFY) {
          toast(tr('Batas maksimal sapuan Liquify tercapai'));
          return;
        }
        const baruLq = buatGoresanLiquify({
          mode: uiPro.liquifyMode || 'push',
          ukuran: uiPro.liquifyUkuran || 14,
          kuat: uiPro.liquifyKuat ?? 55,
          titik: [[pos.x, pos.y]],
        });
        sesi.resep.liquify.push(baruLq);
        gestur = { jenis: 'liquify', id: e.pointerId, goresan: baruLq };
        tampilkanPratinjauKuas(pos.x, pos.y);
        jadwalkanRenderKanvas({ draft: true });
        return;
      }
      if (uiPro.retouchMode === 'clone' && (uiPro.retouchPilihSumber || e.altKey)) {
        uiPro.retouchSrcX = pos.x;
        uiPro.retouchSrcY = pos.y;
        uiPro.retouchPilihSumber = false;
        segarkanPenandaClone();
        gambarUlangPanelSaja();
        toast(tr('Titik sumber Clone ditetapkan'));
        return;
      }
      if (sesi.resep.retouch.length >= MAKS_RETOUCH) {
        toast(tr('Batas maksimal sapuan retouch tercapai'));
        return;
      }
      const mode = uiPro.retouchMode || 'heal';
      const autoSrc = pilihOffsetHealOtomatis(pos.x, pos.y, uiPro.retouchUkuran);
      const baru = buatGoresanRetouch({
        jenis: mode,
        ukuran: uiPro.retouchUkuran,
        lembut: uiPro.retouchLembut,
        opasitas: uiPro.retouchOpasitas,
        sx: mode === 'clone' ? uiPro.retouchSrcX : autoSrc.sx,
        sy: mode === 'clone' ? uiPro.retouchSrcY : autoSrc.sy,
        dx: pos.x,
        dy: pos.y,
        titik: [[pos.x, pos.y]],
      });
      sesi.resep.retouch.push(baru);
      gestur = { jenis: 'retouch', id: e.pointerId, goresan: baru };
      tampilkanPratinjauKuas(pos.x, pos.y);
      jadwalkanRenderKanvas({ draft: true });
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
  if (cur !== 'foto' || !sesi) return;

  /* F4.2: Pratinjau lingkaran ukuran kuas mengikuti pointer pada tab Retouch / Liquify / Kuas Masker / Coret */
  if (!gestur || gestur.jenis === 'retouch' || gestur.jenis === 'liquify' || gestur.jenis === 'masker-kuas' || gestur.jenis === 'coret') {
    const vp = document.getElementById('ft-viewport');
    if (vp && vp.contains(e.target) && (tabAktif === 'retouch' || tabAktif === 'masker' || tabAktif === 'coret')) {
      const posKuas = koordinatKanvasNorm(e);
      if (posKuas) tampilkanPratinjauKuas(posKuas.x, posKuas.y);
      else sembunyikanPratinjauKuas();
    } else if (!gestur) {
      sembunyikanPratinjauKuas();
    }
  }

  if (!gestur) return;

  /* F4.2: Putar / Skala langsung dari pegangan kotak seleksi Teks & Lapisan */
  if ((gestur.jenis === 'sel-putar' || gestur.jenis === 'sel-skala') && e.pointerId === gestur.id) {
    const daftar = gestur.tab === 'teks' ? sesi.resep.teks : sesi.resep.lapisan;
    const item = daftar.find(x => x.id === gestur.itemId);
    if (!item) return;
    if (gestur.jenis === 'sel-putar') {
      const sudutKini = Math.atan2(e.clientY - gestur.cyPx, e.clientX - gestur.cxPx);
      let deg = gestur.rotasiAwal + ((sudutKini - gestur.sudutAwal) * 180) / Math.PI;
      while (deg > 180) deg -= 360;
      while (deg < -180) deg += 360;
      /* Snap lembut ke 0° / ±90° / ±180° */
      for (const target of [0, 90, -90, 180, -180]) {
        if (Math.abs(deg - target) < 3) { deg = target; break; }
      }
      item.rotasi = Math.round(jepit(deg, -180, 180));
      const slRot = document.querySelector(gestur.tab === 'teks' ? '[data-ft-teks-sl="rotasi"]' : '[data-ft-lay-sl="rotasi"]');
      if (slRot) slRot.value = String(item.rotasi);
      const bRot = gestur.tab === 'lapisan'
        ? document.querySelector('[data-ft-val-lrot]')
        : slRot?.closest('label')?.querySelector('b');
      if (bRot) bRot.textContent = `${item.rotasi}°`;
    } else {
      const jarakKini = Math.max(8, Math.hypot(e.clientX - gestur.cxPx, e.clientY - gestur.cyPx));
      const rasio = jarakKini / gestur.jarakAwal;
      if (gestur.tab === 'teks') {
        item.ukuran = Math.round(jepit(gestur.nilaiAwal * rasio, 2, 22) * 10) / 10;
        const slUk = document.querySelector('[data-ft-teks-sl="ukuran"]');
        if (slUk) slUk.value = String(item.ukuran);
        const bUk = slUk?.closest('label')?.querySelector('b');
        if (bUk) bUk.textContent = String(item.ukuran);
      } else {
        item.skala = Math.round(jepit(gestur.nilaiAwal * rasio, 0.08, 2.2) * 100) / 100;
        const slSk = document.querySelector('[data-ft-lay-sl="skala"]');
        if (slSk) slSk.value = String(item.skala);
        const bSk = document.querySelector('[data-ft-val-lskala]');
        if (bSk) bSk.textContent = `${Math.round(item.skala * 100)}%`;
      }
    }
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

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
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

  if (gestur.jenis === 'teks' && e.pointerId === gestur.id) {
    const t = sesi.resep.teks.find(x => x.id === gestur.teksId);
    if (!t) return;
    const dx = (e.clientX - gestur.startX) / gestur.rect.width;
    const dy = (e.clientY - gestur.startY) / gestur.rect.height;
    const nxRaw = jepit(gestur.awalX + dx, 0.03, 0.97);
    const nyRaw = jepit(gestur.awalY + dy, 0.03, 0.97);
    const semua = [...(sesi.resep.teks || []), ...(sesi.resep.lapisan || [])];
    const snap = hitungSnapPosisi(nxRaw, nyRaw, t.id, semua, 0.02);
    t.x = snap.x;
    t.y = snap.y;
    aturSnapGuides(snap.snapX, snap.snapY);
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

  if (gestur.jenis === 'coret' && e.pointerId === gestur.id) {
    const pos = koordinatKanvasNorm(e);
    if (!pos) return;
    const g = gestur.goresan;
    if (g.mode === 'kuas') {
      const last = g.titik[g.titik.length - 1];
      if (!last || Math.hypot(pos.x - last[0], pos.y - last[1]) > 0.01) {
        if (g.titik.length < 300) g.titik.push([pos.x, pos.y]);
        else return;
      } else {
        return;
      }
    } else {
      g.x2 = pos.x;
      g.y2 = pos.y;
    }
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

  if (gestur.jenis === 'lapisan-masker-kuas' && e.pointerId === gestur.id) {
    const pos = koordinatKanvasNorm(e);
    if (!pos) return;
    const l = gestur.lapisan;
    const k = document.getElementById('ft-kanvas');
    const loc = kanvasKeLokalLapisan(pos.x, pos.y, l, k?.width || 800, k?.height || 800);
    const lx = jepit(loc.lx, 0, 1), ly = jepit(loc.ly, 0, 1);
    const last = l.maskerTitik[l.maskerTitik.length - 1];
    if (!last || Math.hypot(lx - last[0], ly - last[1]) > 0.015) {
      if (l.maskerTitik.length < 240) l.maskerTitik.push([lx, ly, gestur.modeBit]);
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }

  if (gestur.jenis === 'lapisan' && e.pointerId === gestur.id) {
    const l = sesi.resep.lapisan.find(x => x.id === gestur.lapisanId);
    if (!l) return;
    const dx = (e.clientX - gestur.startX) / gestur.rect.width;
    const dy = (e.clientY - gestur.startY) / gestur.rect.height;
    const nxRaw = jepit(gestur.awalX + dx, -0.3, 1.3);
    const nyRaw = jepit(gestur.awalY + dy, -0.3, 1.3);
    const semua = [...(sesi.resep.teks || []), ...(sesi.resep.lapisan || [])];
    const snap = hitungSnapPosisi(nxRaw, nyRaw, l.id, semua, 0.02);
    l.x = snap.x;
    l.y = snap.y;
    aturSnapGuides(snap.snapX, snap.snapY);
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

  if (gestur.jenis === 'masker-linear' && e.pointerId === gestur.id) {
    const pos = koordinatKanvasNorm(e);
    if (!pos) return;
    gestur.masker.x2 = pos.x;
    gestur.masker.y2 = pos.y;
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

  if (gestur.jenis === 'masker-radial-geser' && e.pointerId === gestur.id) {
    const dx = (e.clientX - gestur.startX) / gestur.rect.width;
    const dy = (e.clientY - gestur.startY) / gestur.rect.height;
    gestur.masker.cx = jepit(gestur.awalCx + dx, 0.02, 0.98);
    gestur.masker.cy = jepit(gestur.awalCy + dy, 0.02, 0.98);
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

  if (gestur.jenis === 'masker-radial-ukuran' && e.pointerId === gestur.id) {
    const pos = koordinatKanvasNorm(e);
    if (!pos) return;
    gestur.masker.rx = jepit(Math.max(0.05, Math.abs(pos.x - gestur.masker.cx)), 0.05, 1.1);
    gestur.masker.ry = jepit(Math.max(0.05, Math.abs(pos.y - gestur.masker.cy)), 0.05, 1.1);
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

  if (gestur.jenis === 'masker-kuas' && e.pointerId === gestur.id) {
    const pos = koordinatKanvasNorm(e);
    if (!pos) return;
    const m = gestur.masker;
    const last = m.titik[m.titik.length - 1];
    if (!last || Math.hypot(pos.x - last[0], pos.y - last[1]) > 0.012) {
      if (m.titik.length < 260) m.titik.push([pos.x, pos.y]);
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }

  if (gestur.jenis === 'seleksi-lasso' && e.pointerId === gestur.id) {
    const pos = koordinatKanvasNorm(e);
    if (!pos) return;
    const pts = uiPro.seleksiTitik;
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(pos.x - last.x, pos.y - last.y) > 0.01) {
      if (pts.length < 360) pts.push({ x: pos.x, y: pos.y });
      const k = document.getElementById('ft-kanvas');
      const ctx = k?.getContext('2d');
      if (ctx && last) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(2, Math.round(Math.min(k.width, k.height) * 0.004));
        ctx.beginPath();
        ctx.moveTo(last.x * k.width, last.y * k.height);
        ctx.lineTo(pos.x * k.width, pos.y * k.height);
        ctx.stroke();
        ctx.restore();
      }
    }
    return;
  }

  if (gestur.jenis === 'bokeh-fokus' && e.pointerId === gestur.id) {
    const pos = koordinatKanvasNorm(e);
    if (!pos) return;
    sesi.resep.efek.bokehCx = jepit(pos.x, 0.02, 0.98);
    sesi.resep.efek.bokehCy = jepit(pos.y, 0.02, 0.98);
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

  if (gestur.jenis === 'flare-fokus' && e.pointerId === gestur.id) {
    const pos = koordinatKanvasNorm(e);
    if (!pos) return;
    sesi.resep.efek.flareX = jepit(pos.x, 0.02, 0.98);
    sesi.resep.efek.flareY = jepit(pos.y, 0.02, 0.98);
    jadwalkanRenderKanvas({ draft: true });
    return;
  }

  if ((gestur.jenis === 'retouch' || gestur.jenis === 'liquify') && e.pointerId === gestur.id) {
    const pos = koordinatKanvasNorm(e);
    if (!pos) return;
    const g = gestur.goresan;
    const last = g.titik[g.titik.length - 1];
    if (!last || Math.hypot(pos.x - last[0], pos.y - last[1]) > 0.012) {
      if (g.titik.length < 130) g.titik.push([pos.x, pos.y]);
      jadwalkanRenderKanvas({ draft: true });
    }
    return;
  }

  if (gestur.jenis === 'split' && e.pointerId === gestur.id) {
    const pct = ((e.clientX - gestur.rect.left) / Math.max(1, gestur.rect.width)) * 100;
    splitPosisi = jepit(pct, 2, 98);
    segarkanSplitUI();
    return;
  }

  if (gestur.jenis === 'inspektor' && e.pointerId === gestur.id) {
    const pos = koordinatKanvasNorm(e);
    if (pos) bacaWarnaInspektorDi(pos.x, pos.y);
    return;
  }

  if (gestur.jenis === 'keystone' && e.pointerId === gestur.id) {
    const nx = jepit((e.clientX - gestur.rect.left) / gestur.rect.width, 0, 1);
    const ny = jepit((e.clientY - gestur.rect.top) / gestur.rect.height, 0, 1);
    if (!sesi.resep.keystone) sesi.resep.keystone = keystoneAwal();
    sesi.resep.keystone[gestur.pt] = [Math.round(nx * 1000) / 1000, Math.round(ny * 1000) / 1000];
    segarkanOverlayKeystone();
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
  } else if ((gestur.jenis === 'sel-putar' || gestur.jenis === 'sel-skala') && e.pointerId === gestur.id) {
    komitResep();
    if (lastRenderDraft) renderKanvasSekarang(false);
  } else if (gestur.jenis === 'teks' && e.pointerId === gestur.id) {
    aturSnapGuides(false, false);
    komitResep();
    if (lastRenderDraft) renderKanvasSekarang(false);
  } else if (gestur.jenis === 'coret' && e.pointerId === gestur.id) {
    sembunyikanPratinjauKuas();
    komitResep();
    gambarUlangPanelSaja();
    if (lastRenderDraft) renderKanvasSekarang(false);
  } else if (gestur.jenis === 'lapisan-masker-kuas' && e.pointerId === gestur.id) {
    komitResep();
    renderKanvasSekarang(false);
  } else if (gestur.jenis === 'lapisan' && e.pointerId === gestur.id) {
    aturSnapGuides(false, false);
    komitResep();
    if (lastRenderDraft) renderKanvasSekarang(false);
  } else if ((gestur.jenis === 'masker-linear' || gestur.jenis === 'masker-radial-geser' || gestur.jenis === 'masker-radial-ukuran' || gestur.jenis === 'masker-kuas') && e.pointerId === gestur.id) {
    sembunyikanPratinjauKuas();
    komitResep();
    renderKanvasSekarang(false);
  } else if (gestur.jenis === 'seleksi-lasso' && e.pointerId === gestur.id) {
    jalankanSeleksiDanPratinjau();
  } else if ((gestur.jenis === 'bokeh-fokus' || gestur.jenis === 'flare-fokus') && e.pointerId === gestur.id) {
    komitResep();
    renderKanvasSekarang(false);
  } else if ((gestur.jenis === 'retouch' || gestur.jenis === 'liquify') && e.pointerId === gestur.id) {
    sembunyikanPratinjauKuas();
    komitResep();
    gambarUlangPanelSaja();
    renderKanvasSekarang(false);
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
  document.addEventListener('pointerdown', e => {
    if (cur === 'foto' && sesi && e.target?.matches?.('input[type="range"]')) {
      sedangSeretRange = true;
      clearTimeout(timerDraftPenuh);
    }
  }, { capture: true, passive: true });
  document.addEventListener('touchstart', e => {
    if (cur === 'foto' && sesi && e.target?.matches?.('input[type="range"]')) {
      sedangSeretRange = true;
      clearTimeout(timerDraftPenuh);
    }
  }, { capture: true, passive: true });
  const lepasSeretRange = () => {
    if (!sedangSeretRange) return;
    sedangSeretRange = false;
    if (cur === 'foto' && sesi && lastRenderDraft) {
      clearTimeout(timerDraftPenuh);
      timerDraftPenuh = setTimeout(() => {
        timerDraftPenuh = 0;
        if (sesi && !sedangSeretRange && lastRenderDraft) renderKanvasSekarang(false);
      }, 30);
    }
  };
  document.addEventListener('pointerup', lepasSeretRange, { capture: true, passive: true });
  document.addEventListener('pointercancel', lepasSeretRange, { capture: true, passive: true });
  document.addEventListener('touchend', lepasSeretRange, { capture: true, passive: true });
  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onChange);
  document.addEventListener('submit', onSubmit);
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
  window.addEventListener('resize', segarkanIndikatorScrollTab);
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
    lastRenderDraft,
    uiPro: { ...uiPro },
  } : null;
}

export function tutupSesiStudio() {
  lepasSumberSesi();
}

/* Penangan tombol Back perangkat khusus layar Studio Foto:
   1. Tutup modal Studio Foto (#ft-modal) jika terbuka.
   2. Tutup menu overflow aksi jika terbuka.
   3. Jika sedang mengedit foto (bukan modeCatatan), simpan proyek & pulang ke Beranda Studio Foto. */
export function tanganiKembaliStudioFoto() {
  if (cur !== 'foto') return false;
  if (document.getElementById('ft-modal')) {
    tutupDialogFoto();
    return true;
  }
  if (menuAksiTerbuka) {
    menuAksiTerbuka = false;
    gambarUlangLayar();
    return true;
  }
  if (uiPro.modeKeystone) {
    uiPro.modeKeystone = false;
    if (sesi?.resep?.keystone && !sesi.resep.keystone.aktif) sesi.resep.keystone = keystoneAwal();
    gambarUlangLayar();
    return true;
  }
  if (sesi && !sesi.modeCatatan) {
    saatMeninggalkanFoto();
    lepasSumberSesi();
    gambarUlangLayar();
    return true;
  }
  return false;
}
